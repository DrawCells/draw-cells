import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { loadAiPrompts } from "../../../lib/aiPrompts";
import { getSessionUser } from "../../../lib/auth";
import { dailyTokenLimit, recordUsage, usedToday } from "../../../lib/aiUsage";
import { isFeatureEnabled } from "../../../lib/featureFlags";
import {
  AiPrompts,
  builderSystemPrompt,
  plannerSystemPrompt,
} from "../../../src/Ai/prompts";
import { AI_TOOLS, PLANNER_TOOLS } from "../../../src/Ai/tools";

// Thin authenticated proxy to the Messages API.
//
// The agent loop itself runs in the browser (see useAiChat), because that is
// where the Redux store lives and tools have to dispatch into it. This route
// exists to hold the API key and to own the models, system prompts and tool
// definitions, none of which the client is allowed to supply.
//
// A turn has two phases. The client only picks which one a request belongs to:
// - plan: Claude Opus 5.5 reads the request, looks up sprites and backgrounds
//   (read-only tools), and proposes a plan with submit_plan.
// - build: once the user approves, Claude Sonnet 5.5 carries the plan out with
//   the editing tools.

// Planner requests at high effort can think for a while.
export const maxDuration = 300;

type Phase = "plan" | "build";

const PHASES: Record<
  Phase,
  {
    model: string;
    effort: "medium" | "high";
    tools: Anthropic.Beta.BetaToolUnion[];
    system: (prompts: AiPrompts) => string;
  }
> = {
  plan: {
    model: "claude-opus-5-5",
    // Opus 5.5 defaults to medium. Planning is the step that decides the
    // quality of the result, and it's a few requests per turn, so pay for depth.
    effort: "high",
    tools: PLANNER_TOOLS,
    system: plannerSystemPrompt,
  },
  build: {
    model: "claude-sonnet-5-5",
    // Following a detailed plan is multi-step tool use, where medium is the
    // recommended starting point on Sonnet 5.5. Raise it if builds go wrong.
    effort: "medium",
    tools: AI_TOOLS,
    system: builderSystemPrompt,
  },
};

const isPhase = (p: unknown): p is Phase => p === "plan" || p === "build";

// Adaptive thinking shares this with the reply. Requests are streamed (and
// collected with finalMessage), so a large cap doesn't risk an HTTP timeout.
const MAX_TOKENS = 32000;

// Bounds what one request can send. The history grows with every turn (it
// carries a presentation state per message), but far more than this means
// something is wrong; the user can clear the conversation.
const MAX_BODY_CHARS = 2_000_000;

// Thinking blocks on Opus 5.5 and Sonnet 5.5 are tied to the conversation they
// were written in: if anything before one changes, it no longer validates. The
// client keeps the history append-only, so that only happens when an admin
// edits a prompt mid-conversation. "drop_block" makes the API drop the stale
// reasoning and carry on instead of rejecting the request. The SDK version in
// use predates the field, hence the cast.
const THINKING = {
  type: "adaptive",
  block_binding: { prefix_mismatch_behavior: "drop_block" },
} as unknown as Anthropic.Beta.BetaThinkingConfigParam;

const BETAS = [
  // Safety classifiers occasionally decline benign life-sciences wording.
  // fallbacks: "default" re-runs the request on Anthropic's recommended
  // fallback model server-side instead of failing the turn.
  "server-side-fallback-2026-07-01",
  // Lets the request set thinking.block_binding (above).
  "thinking-binding-controls-2026-08-01",
];

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Hiding the button isn't enough: this route spends API credit, so the
  // ai_agent flag is enforced here too. 404 so it doesn't advertise itself.
  if (!(await isFeatureEnabled("ai_agent", user))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "The AI chat is not configured: ANTHROPIC_API_KEY is not set." },
      { status: 503 },
    );
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_CHARS) {
    return NextResponse.json(
      {
        error:
          "This conversation has grown too long. Clear it to start a new one.",
      },
      { status: 413 },
    );
  }
  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { phase, messages, turnId, iteration } = body ?? {};
  if (!isPhase(phase)) {
    return NextResponse.json({ error: "Unknown phase" }, { status: 400 });
  }
  // Only user and assistant turns. A client-supplied system message would carry
  // operator authority, which is the server's alone.
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages[0]?.role !== "user" ||
    !messages.every((m) => m?.role === "user" || m?.role === "assistant")
  ) {
    return NextResponse.json(
      { error: "messages must be user and assistant turns, starting with user" },
      { status: 400 },
    );
  }

  // Checked before every request rather than once per turn, so a long turn
  // stops at the limit instead of overrunning it. One request can still take a
  // user slightly past it — usage is only known once the request has run.
  // Fails closed: a cost limit that lapses whenever the database is unreachable
  // (or the table has not been created yet) is not a limit.
  let used: number;
  let prompts: AiPrompts;
  try {
    [used, prompts] = await Promise.all([usedToday(user.uid), loadAiPrompts()]);
  } catch (error) {
    console.error("AI usage check failed", error);
    return NextResponse.json(
      { error: "The assistant is unavailable right now. Try again shortly." },
      { status: 503 },
    );
  }
  if (used >= dailyTokenLimit()) {
    return NextResponse.json(
      {
        error:
          "You've reached today's limit for the assistant. It resets at midnight UTC.",
      },
      { status: 429 },
    );
  }

  const config = PHASES[phase];
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const startedAt = Date.now();
  try {
    const response = await client.beta.messages
      .stream({
        model: config.model,
        max_tokens: MAX_TOKENS,
        betas: BETAS,
        fallbacks: "default",
        thinking: THINKING,
        output_config: { effort: config.effort },
        // Two cache breakpoints: the system prompt (shared by every
        // conversation in this phase) and, via the top-level one, the end of
        // the history, so each tool-loop iteration re-reads the conversation
        // so far from cache.
        cache_control: { type: "ephemeral" },
        system: [
          {
            type: "text",
            text: config.system(prompts),
            cache_control: { type: "ephemeral" },
          },
        ],
        tools: config.tools,
        messages: messages as Anthropic.Beta.BetaMessageParam[],
      })
      .finalMessage();

    // Recorded before anything else reads the response, refusals included —
    // a refused request is still billed. A failure to record is logged rather
    // than surfaced: the user already has their answer.
    try {
      await recordUsage(user.uid, response.usage, response.model);
    } catch (error) {
      console.error("AI usage recording failed", error);
    }

    logUsage({
      userId: user.uid,
      phase,
      turnId,
      iteration,
      latencyMs: Date.now() - startedAt,
      response,
    });

    // Check stop_reason before reading content: a refusal can arrive with an
    // empty content array, so anything indexing content[0] breaks here.
    if (response.stop_reason === "refusal") {
      return NextResponse.json({
        refusal: true,
        message:
          "I can't help with that request. Try rephrasing what you'd like on the canvas.",
      });
    }

    return NextResponse.json({
      content: response.content,
      stop_reason: response.stop_reason,
    });
  } catch (error: any) {
    // Surface the model's own error text for 4xx (bad request, rate limit) so
    // the client can show something actionable, but never leak internals.
    const status = error?.status ?? 500;
    console.error("AI chat request failed", error);
    return NextResponse.json(
      {
        error:
          status === 429
            ? "The assistant is rate limited right now. Try again shortly."
            : "The assistant failed to respond.",
      },
      { status: status >= 400 && status < 500 ? status : 500 },
    );
  }
}

// One structured line per model request, for cost and latency tracking. A turn
// is several requests; group them by turnId. Watch cacheHitRate: from the
// second iteration of a phase on, the tools + system + history prefix should be
// served from cache, so a rate near 0 there means something is invalidating
// the prefix. thinkingDropped above 0 outside a prompt edit means the client
// changed history it should only append to.
function logUsage({
  userId,
  phase,
  turnId,
  iteration,
  latencyMs,
  response,
}: {
  userId: string;
  phase: Phase;
  turnId: unknown;
  iteration: unknown;
  latencyMs: number;
  response: Anthropic.Beta.BetaMessage;
}) {
  const usage = response.usage;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  const promptTokens = usage.input_tokens + cacheRead + cacheWrite;
  const transformations: Array<{ type?: string; reason?: string }> =
    (response as any).input_transformations ?? [];
  console.info(
    JSON.stringify({
      event: "ai_chat_request",
      userId,
      phase,
      turnId: typeof turnId === "string" ? turnId.slice(0, 40) : null,
      iteration: typeof iteration === "number" ? iteration : null,
      model: response.model,
      // A refusal rescued by the fallback model shows up here.
      fallback: (usage.iterations ?? []).some(
        (entry) => entry.type === "fallback_message",
      ),
      thinkingDropped: transformations.filter(
        (t) =>
          t.type === "thinking_dropped" &&
          t.reason === "prefix_binding_mismatch",
      ).length,
      stopReason: response.stop_reason,
      latencyMs,
      inputTokens: usage.input_tokens,
      cacheReadTokens: cacheRead,
      cacheWriteTokens: cacheWrite,
      outputTokens: usage.output_tokens,
      cacheHitRate:
        promptTokens > 0 ? Number((cacheRead / promptTokens).toFixed(3)) : 0,
    }),
  );
}
