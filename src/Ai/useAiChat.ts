"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "react-redux";
import { beginUndoGroup, endUndoGroup } from "../Frames/actions";
import { setAiBusy } from "../Sidebars/actions";
import {
  builderBrief,
  BuildOutcome,
  ContentBlock,
  ContentBlockParam,
  isToolUse,
  MessageParam,
  parsePlan,
  PLAN_NOT_APPROVED,
  planResult,
  stateBlock,
  textOf,
  ToolResultBlock,
  ToolUseBlock,
} from "./conversation";
import {
  deleteChat,
  highestEntrySeq,
  loadChat,
  pruneChats,
  saveChat,
} from "./chatStorage";
import { StoreLike } from "./dispatch";
import { executeTool } from "./executor";
import { projectPresentation } from "./stateProjection";
import { SUBMIT_PLAN, SubmitPlanInput } from "./tools";

// The agent loops. They run here rather than on the server because the tools
// read and mutate the Redux store, which only exists in the browser — the
// server route is a stateless proxy that holds the API key and the prompts.
//
// A turn has two phases, each its own conversation:
// - Planner (Opus 5.5): one long-running conversation for the whole chat. It
//   looks things up with read-only tools and ends its turn by calling
//   submit_plan, which shows the plan to the user instead of running.
// - Builder (Sonnet 5.5): a fresh conversation per approved plan, briefed with
//   the request and the plan. It runs the editing tools.
// The planner learns what happened to its plan through the submit_plan
// tool_result, sent with the user's next message.
//
// Both histories are append-only: nothing already sent is edited or removed.
// The models tie their reasoning to the exact history it was written against.
//
// The planner's side of the chat is kept per presentation in the browser (see
// chatStorage), saved whenever the chat comes to rest. The builder's isn't: it
// only lives for one build.

export interface PlanView {
  summary: string;
  steps: string[];
  status: "pending" | "approved" | "revised";
}

export interface TranscriptEntry {
  id: string;
  role: "user" | "assistant" | "tool" | "error" | "plan";
  text: string;
  plan?: PlanView;
}

export type ChatPhase = "planning" | "building";

interface PendingPlan {
  entryId: string;
  toolUseId: string;
  plan: SubmitPlanInput;
}

// Turns are bounded runs, not open-ended ones. Hitting a limit stops cleanly
// with a message rather than looping on the user's budget. The planner only
// searches; the builder is sized for a short animation — place, then an
// add_frame + update_sprites round trip per extra frame, with room to recover
// from an error or two.
const MAX_PLANNER_ITERATIONS = 12;
const MAX_BUILDER_ITERATIONS = 25;

// What the planner is told about a build the page was reloaded in the middle
// of. Saved before the build starts and replaced once it ends, so a reload can
// never offer the same plan for approval twice.
const BUILD_INTERRUPTED =
  "The user approved the plan, but the page was reloaded while the builder was " +
  "carrying it out. Some of it may have been applied: check the presentation state.";

const TOO_MANY_STEPS =
  "That took more steps than I allow in one go. Tell me the next bit and I'll carry on.";

// Abort reason that tells the running turn its history was thrown away.
const RESET = "reset";

let entrySeq = 0;
const nextEntryId = () => `e${++entrySeq}`;
const nextTurnId = () =>
  `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type ApiReply =
  | { ok: true; content: ContentBlock[]; stopReason: string }
  | { ok: false; message: string; isError: boolean };

export function useAiChat(presentationId: string) {
  const store = useStore() as unknown as StoreLike;
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [phase, setPhase] = useState<ChatPhase | null>(null);
  const [pendingPlan, setPendingPlan] = useState<PendingPlan | null>(null);
  // False until the saved conversation (if any) has been loaded. Sending before
  // then would build on an empty history and the restore would overwrite it.
  const [isReady, setIsReady] = useState(false);
  // The transcript as of the last update, readable synchronously when saving.
  const transcriptRef = useRef<TranscriptEntry[]>([]);

  // Not rendered directly, and read synchronously between iterations, so refs.
  const planner = useRef<MessageParam[]>([]);
  // tool_results owed to the planner: for submit_plan (decided once the user
  // acts on the plan) and anything it called alongside it. Every tool_use
  // needs a result, so they go at the start of its next user message.
  const owed = useRef<ToolResultBlock[]>([]);
  // What the user has asked for since the last build, for the builder's brief.
  const requests = useRef<string[]>([]);
  const pending = useRef<PendingPlan | null>(null);

  // Set while a phase runs so the stop button can abort the in-flight request
  // and short-circuit the loop.
  const abort = useRef<AbortController | null>(null);

  const updateTranscript = useCallback(
    (update: (t: TranscriptEntry[]) => TranscriptEntry[]) => {
      transcriptRef.current = update(transcriptRef.current);
      setTranscript(transcriptRef.current);
    },
    [],
  );

  const append = useCallback(
    (role: TranscriptEntry["role"], text: string, plan?: PlanView) => {
      const id = nextEntryId();
      updateTranscript((t) => [...t, { id, role, text, plan }]);
      return id;
    },
    [updateTranscript],
  );

  const setPlanStatus = useCallback(
    (entryId: string, status: PlanView["status"]) => {
      updateTranscript((t) =>
        t.map((e) =>
          e.id === entryId && e.plan
            ? { ...e, plan: { ...e.plan, status } }
            : e,
        ),
      );
    },
    [updateTranscript],
  );

  const setPending = useCallback((p: PendingPlan | null) => {
    pending.current = p;
    setPendingPlan(p);
  }, []);

  // Saves the conversation as it stands. Only called where it is consistent
  // (see chatStorage). `extra` adds to the saved copy without touching the live
  // one: the write-ahead record of a build in progress.
  const persist = useCallback(
    (extra?: { owed?: ToolResultBlock[]; transcript?: TranscriptEntry[] }) => {
      if (transcriptRef.current.length === 0) {
        void deleteChat(presentationId);
        return;
      }
      void saveChat(presentationId, {
        v: 1,
        transcript: [...transcriptRef.current, ...(extra?.transcript ?? [])],
        planner: planner.current,
        owed: [...owed.current, ...(extra?.owed ?? [])],
        requests: requests.current,
        pending: pending.current,
        savedAt: Date.now(),
      });
    },
    [presentationId],
  );

  // Restore this presentation's conversation once, on mount.
  useEffect(() => {
    let cancelled = false;
    void pruneChats();
    loadChat(presentationId).then((saved) => {
      if (cancelled) return;
      if (saved) {
        entrySeq = Math.max(entrySeq, highestEntrySeq(saved.transcript));
        planner.current = saved.planner;
        owed.current = saved.owed;
        requests.current = saved.requests;
        setPending(saved.pending);
        transcriptRef.current = saved.transcript;
        setTranscript(saved.transcript);
      }
      setIsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [presentationId, setPending]);

  const projectState = useCallback(
    () =>
      projectPresentation(store.getState().frames, {
        canvas: store.getState().canvas,
      }),
    [store],
  );

  // One model request. Never throws for an API error — the caller decides how
  // to end the turn — but an aborted fetch still rejects.
  const callModel = useCallback(
    async (
      apiPhase: "plan" | "build",
      messages: MessageParam[],
      signal: AbortSignal,
      turnId: string,
      iteration: number,
    ): Promise<ApiReply> => {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase: apiPhase, messages, turnId, iteration }),
        signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          ok: false,
          isError: true,
          message: data?.error ?? "The assistant failed to respond.",
        };
      }
      if (data?.refusal) {
        return { ok: false, isError: false, message: data.message };
      }
      return {
        ok: true,
        content: data?.content ?? [],
        stopReason: data?.stop_reason,
      };
    },
    [],
  );

  // Runs the tool calls of one assistant message in order: each may dispatch
  // into the store, and the next call's decisions depend on the result. Every
  // tool_use gets a result even if the user stops part-way — an unanswered one
  // makes the history invalid and the next request would be rejected.
  const runTools = useCallback(
    async (calls: ToolUseBlock[], stopped: () => boolean) => {
      const results: ToolResultBlock[] = [];
      for (const call of calls) {
        if (stopped()) {
          results.push({
            type: "tool_result",
            tool_use_id: call.id,
            content: "The user stopped the turn before this ran.",
            is_error: true,
          });
          continue;
        }
        append("tool", describeToolCall(call));
        const outcome = await executeTool(store, call.name, call.input);
        results.push({
          type: "tool_result",
          tool_use_id: call.id,
          content: outcome.content,
          ...(outcome.isError ? { is_error: true } : {}),
        });
      }
      return results;
    },
    [append, store],
  );

  // Starts a phase: one abort controller, the phase indicator, and cleanup.
  const runPhase = useCallback(
    async (
      which: ChatPhase,
      body: (ctx: {
        signal: AbortSignal;
        stopped: () => boolean;
        wasReset: () => boolean;
        turnId: string;
      }) => Promise<void>,
    ) => {
      const controller = new AbortController();
      abort.current = controller;
      setPhase(which);
      const stopped = () => controller.signal.aborted;
      // A reset aborts too, but it has already emptied the histories — writing
      // this turn's tail into them would leave orphaned tool results behind.
      const wasReset = () => controller.signal.reason === RESET;
      try {
        await body({
          signal: controller.signal,
          stopped,
          wasReset,
          turnId: nextTurnId(),
        });
      } catch (error: any) {
        // An aborted fetch is the stop button doing its job, not a failure.
        if (!stopped()) append("error", error?.message ?? "Something went wrong.");
      } finally {
        if (stopped() && !wasReset()) append("tool", "Stopped.");
        if (abort.current === controller) abort.current = null;
        setPhase(null);
      }
    },
    [append],
  );

  const runPlanner = useCallback(
    () =>
      runPhase("planning", async ({ signal, stopped, wasReset, turnId }) => {
        let lastState: string | null = null;
        for (let i = 0; i < MAX_PLANNER_ITERATIONS; i++) {
          const reply = await callModel(
            "plan",
            planner.current,
            signal,
            turnId,
            i,
          );
          if (wasReset()) return;
          if (!reply.ok) {
            append(reply.isError ? "error" : "assistant", reply.message);
            return;
          }

          planner.current = [
            ...planner.current,
            { role: "assistant", content: reply.content },
          ];
          const text = textOf(reply.content);
          if (text) append("assistant", text);

          const calls = reply.content.filter(isToolUse);
          if (reply.stopReason !== "tool_use" || calls.length === 0) return;

          const planCall = calls.find((c) => c.name === SUBMIT_PLAN);
          const plan = planCall ? parsePlan(planCall.input) : null;
          const lookups = calls.filter((c) => c !== planCall);
          const results = await runTools(lookups, stopped);
          if (wasReset()) return;

          if (planCall && plan && !stopped()) {
            // The plan's own result waits for the user; the lookups' results
            // go with it.
            owed.current = results;
            const entryId = append("plan", plan.summary, {
              summary: plan.summary,
              steps: plan.steps,
              status: "pending",
            });
            setPending({ entryId, toolUseId: planCall.id, plan });
            return;
          }
          if (planCall) {
            results.push({
              type: "tool_result",
              tool_use_id: planCall.id,
              content: stopped()
                ? "The user stopped the turn before the plan was shown."
                : "Invalid plan: it needs a summary, at least one step, and builder_notes.",
              is_error: true,
            });
          }

          if (stopped()) {
            // Sent with the user's next message.
            owed.current = results;
            return;
          }

          // Lookups don't change the canvas, but the user may have.
          const state = projectState();
          const content: ContentBlockParam[] = [...results];
          if (state !== lastState) {
            lastState = state;
            content.push(stateBlock(state));
          }
          planner.current = [...planner.current, { role: "user", content }];
        }
        append("error", TOO_MANY_STEPS);
      }),
    [append, callModel, projectState, runPhase, runTools, setPending],
  );

  const send = useCallback(
    async (userText: string) => {
      const trimmed = userText.trim();
      if (!trimmed || phase || !isReady) return;

      append("user", trimmed);

      // Typing instead of approving means "change the plan" (or "never mind").
      const open = pending.current;
      if (open) {
        owed.current = [
          ...owed.current,
          {
            type: "tool_result",
            tool_use_id: open.toolUseId,
            content: PLAN_NOT_APPROVED,
          },
        ];
        setPlanStatus(open.entryId, "revised");
        setPending(null);
      }

      requests.current = [...requests.current, trimmed];
      const state = projectState();
      planner.current = [
        ...planner.current,
        {
          role: "user",
          // Tool results first: they answer the planner's previous message.
          content: [
            ...owed.current,
            { type: "text", text: trimmed },
            stateBlock(state),
          ],
        },
      ];
      owed.current = [];

      await runPlanner();
      persist();
    },
    [append, isReady, persist, phase, projectState, runPlanner, setPending, setPlanStatus],
  );

  const approve = useCallback(async () => {
    const open = pending.current;
    if (!open || phase || !isReady) return;
    setPlanStatus(open.entryId, "approved");
    setPending(null);

    // Write-ahead: if the page goes away mid-build, what comes back is a plan
    // marked as interrupted, not one still waiting to be approved.
    persist({
      owed: [
        { type: "tool_result", tool_use_id: open.toolUseId, content: BUILD_INTERRUPTED },
      ],
      transcript: [
        {
          id: nextEntryId(),
          role: "error",
          text: "The page was reloaded during the build. Part of the plan may have been applied.",
        },
      ],
    });

    const brief = builderBrief(open.plan, requests.current);
    requests.current = [];

    let outcome: BuildOutcome = { kind: "failed", error: "it didn't start" };
    const reports: string[] = [];

    // The whole build is one undo step, and the editor stays locked for its
    // duration so the user's own edits cannot fold into that step or move
    // things between the model reading the canvas and acting on it.
    store.dispatch(setAiBusy(true));
    store.dispatch(beginUndoGroup());
    try {
      await runPhase("building", async ({ signal, stopped, wasReset, turnId }) => {
        // Overwritten below; this is what's left if a request throws.
        outcome = { kind: "failed", error: "the connection to the assistant failed" };
        let lastState = projectState();
        let builder: MessageParam[] = [
          {
            role: "user",
            content: [{ type: "text", text: brief }, stateBlock(lastState)],
          },
        ];
        try {
          for (let i = 0; i < MAX_BUILDER_ITERATIONS; i++) {
            const reply = await callModel("build", builder, signal, turnId, i);
            if (wasReset()) return;
            if (!reply.ok) {
              append(reply.isError ? "error" : "assistant", reply.message);
              outcome = { kind: "failed", error: reply.message };
              return;
            }

            builder = [...builder, { role: "assistant", content: reply.content }];
            const text = textOf(reply.content);
            if (text) {
              append("assistant", text);
              reports.push(text);
            }

            const calls = reply.content.filter(isToolUse);
            if (reply.stopReason !== "tool_use" || calls.length === 0) {
              outcome = { kind: "done", report: reports.join("\n\n") };
              return;
            }

            const results = await runTools(calls, stopped);
            if (wasReset() || stopped()) return;

            // A fresh state only when the canvas changed, so read-only calls
            // (searches) don't grow the history.
            const state = projectState();
            const content: ContentBlockParam[] = [...results];
            if (state !== lastState) {
              lastState = state;
              content.push(stateBlock(state));
            }
            builder = [...builder, { role: "user", content }];
          }
          append("error", TOO_MANY_STEPS);
          outcome = { kind: "stopped", report: reports.join("\n\n") };
        } finally {
          if (stopped()) outcome = { kind: "stopped", report: reports.join("\n\n") };
        }
      });
    } finally {
      store.dispatch(endUndoGroup());
      store.dispatch(setAiBusy(false));
    }

    // A reset has already thrown the planner's history away.
    if (planner.current.length === 0) return;
    owed.current = [
      ...owed.current,
      {
        type: "tool_result",
        tool_use_id: open.toolUseId,
        content: planResult(outcome),
      },
    ];
    persist();
  }, [
    append,
    callModel,
    isReady,
    persist,
    phase,
    projectState,
    runPhase,
    runTools,
    setPending,
    setPlanStatus,
    store,
  ]);

  // Ends the running phase where it stands. Tool calls that already ran stay
  // applied to the canvas — the user can undo them — and the histories are left
  // in a shape the next message can continue from.
  const stop = useCallback(() => {
    abort.current?.abort();
  }, []);

  const reset = useCallback(() => {
    abort.current?.abort(RESET);
    planner.current = [];
    owed.current = [];
    requests.current = [];
    setPending(null);
    updateTranscript(() => []);
    void deleteChat(presentationId);
  }, [presentationId, setPending, updateTranscript]);

  return {
    transcript,
    phase,
    isBusy: phase !== null,
    isReady,
    hasPendingPlan: pendingPlan !== null,
    send,
    approve,
    stop,
    reset,
  };
}

function describeToolCall(call: ToolUseBlock): string {
  const input = (call.input ?? {}) as Record<string, any>;
  switch (call.name) {
    case "search_sprites":
      return `Searching for “${input.query}”…`;
    case "add_sprite":
      return `Placing ${input.name ? `“${input.name}”` : "a sprite"}…`;
    case "add_text":
      return `Adding text “${input.text}”…`;
    case "update_sprites": {
      const n = Array.isArray(input.edits) ? input.edits.length : 0;
      return `Adjusting ${n === 1 ? "a sprite" : `${n} sprites`}…`;
    }
    case "delete_sprites":
      return "Removing sprites…";
    case "set_animation":
      return `Setting ${input.type ? input.type.toLowerCase() + " " : ""}animation…`;
    case "add_frame":
      return "Adding a frame…";
    case "switch_frame":
      return `Switching to frame ${input.frame}…`;
    case "copy_sprites_to_frame":
      return `Copying sprites to frame ${input.frame}…`;
    case "arrange_sprites":
      return input.to === "back"
        ? "Sending sprites to the back…"
        : "Bringing sprites to the front…";
    case "group_sprites":
      return "Grouping sprites…";
    case "ungroup_sprites":
      return "Ungrouping sprites…";
    case "list_backgrounds":
      return "Looking at backgrounds…";
    case "set_frame_background":
      return input.path ? "Setting the background…" : "Clearing the background…";
    default:
      return `Running ${call.name}…`;
  }
}
