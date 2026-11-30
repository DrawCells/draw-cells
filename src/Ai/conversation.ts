import type Anthropic from "@anthropic-ai/sdk";
import { SubmitPlanInput } from "./tools";

// Pure helpers for the chat's two conversations (planner and builder), kept
// apart from the hook so they can be tested without React or a store. Types
// come from the SDK as type-only imports; nothing from it ships to the browser.

export type MessageParam = Anthropic.Beta.BetaMessageParam;
export type ContentBlock = Anthropic.Beta.BetaContentBlock;
export type ToolUseBlock = Anthropic.Beta.BetaToolUseBlock;
export type ToolResultBlock = Anthropic.Beta.BetaToolResultBlockParam;
export type TextBlock = Anthropic.Beta.BetaTextBlockParam;
export type ContentBlockParam = Anthropic.Beta.BetaContentBlockParam;

// The presentation state rides in the conversation as user content, appended
// once and never rewritten. Two reasons:
// - Opus 5.5 and Sonnet 5.5 tie their reasoning to the exact history it was
//   written against. Swapping a per-request state block in and out would
//   invalidate it on every request.
// - Sprite labels and captions are text the user wrote. As user content they
//   can't pose as operator instructions.
export function stateBlock(state: string): TextBlock {
  return {
    type: "text",
    text: `<presentation_state>\n${state}\n</presentation_state>`,
  };
}

// Validates a submit_plan call. Strict tool use isn't on, so the input is
// checked here before it is shown to the user or handed to the builder.
export function parsePlan(input: unknown): SubmitPlanInput | null {
  const p = input as Partial<SubmitPlanInput> | null;
  if (!p || typeof p !== "object") return null;
  if (typeof p.summary !== "string" || !p.summary.trim()) return null;
  if (typeof p.builder_notes !== "string") return null;
  if (!Array.isArray(p.steps)) return null;
  const steps = p.steps
    .filter((s): s is string => typeof s === "string")
    .map((s) => s.trim())
    .filter(Boolean);
  if (steps.length === 0) return null;
  return {
    summary: p.summary.trim(),
    steps,
    builder_notes: p.builder_notes.trim(),
  };
}

// The builder's first message: everything it needs, since it doesn't see the
// planner's conversation.
export function builderBrief(plan: SubmitPlanInput, requests: string[]): string {
  const asked = requests.length
    ? requests.map((r) => `> ${r.replace(/\n/g, "\n> ")}`).join("\n\n")
    : "(not recorded)";
  return [
    "The user approved this plan. Carry it out.",
    `## What the user asked for\n\n${asked}`,
    `## Plan\n\n${plan.summary}\n\n${plan.steps
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}`,
    `## Builder notes\n\n${plan.builder_notes || "(none)"}`,
  ].join("\n\n");
}

export type BuildOutcome =
  | { kind: "done"; report: string }
  | { kind: "stopped"; report: string }
  | { kind: "failed"; error: string };

// What the planner is told about its plan once the user has acted on it. Sent
// as the submit_plan tool_result, at the start of the next planner message.
export function planResult(outcome: BuildOutcome): string {
  switch (outcome.kind) {
    case "done":
      return `The user approved the plan and the builder carried it out. Builder's report: ${
        outcome.report || "(no report)"
      }`;
    case "stopped":
      return `The user approved the plan, then stopped the builder part-way. What was done stays on the canvas. Builder's report: ${
        outcome.report || "(none)"
      }`;
    case "failed":
      return `The user approved the plan, but the build failed: ${outcome.error}. Check the presentation state for what was done.`;
  }
}

export const PLAN_NOT_APPROVED =
  "The user didn't approve this plan. Their reply follows.";

export const isToolUse = (b: ContentBlock): b is ToolUseBlock =>
  b.type === "tool_use";

export const textOf = (blocks: ContentBlock[]): string =>
  blocks
    .map((b) => (b.type === "text" ? b.text.trim() : ""))
    .filter(Boolean)
    .join("\n\n");
