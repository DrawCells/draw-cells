import { TokenUsage, weightedTokens } from "../src/Ai/pricing";
import { supabaseAdmin } from "./supabaseAdmin";

// Per-user daily limit on the AI chat, so one user (or one runaway loop) cannot
// run up an unbounded bill. Backed by the ai_usage_daily table (migration
// supabase/migrations/20261009120100_ai_usage_daily.sql); days are UTC.
//
// The limit is counted in Opus 5 input-token equivalents: each kind of token is
// weighted by its price on the model that served the request, so the number
// tracks cost (see src/Ai/pricing.ts). Counting raw tokens would mostly count
// cache reads — every iteration of the tool loop re-sends the whole history —
// which are the cheapest tokens billed.

// 2M units is about $10 per user per day — dozens of multi-frame builds.
// Override per environment with AI_DAILY_TOKEN_LIMIT (e.g. lower on staging).
const DEFAULT_DAILY_LIMIT = 2_000_000;

export function dailyTokenLimit(): number {
  const raw = process.env.AI_DAILY_TOKEN_LIMIT;
  if (!raw) return DEFAULT_DAILY_LIMIT;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    // A typo must not silently remove the limit.
    console.error(
      `AI_DAILY_TOKEN_LIMIT="${raw}" is not a positive number; using ${DEFAULT_DAILY_LIMIT}.`,
    );
    return DEFAULT_DAILY_LIMIT;
  }
  return Math.floor(parsed);
}

const todayUtc = () => new Date().toISOString().slice(0, 10);

// Today's weighted usage for the user. Throws on a database error: the caller
// decides whether to fail open or closed.
export async function usedToday(userId: string): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("ai_usage_daily")
    .select("weighted_tokens")
    .eq("user_id", userId)
    .eq("day", todayUtc())
    .maybeSingle();
  if (error) throw error;
  return Number(data?.weighted_tokens ?? 0);
}

export async function recordUsage(
  userId: string,
  usage: TokenUsage,
  model: string,
): Promise<void> {
  const { error } = await supabaseAdmin.rpc("record_ai_usage", {
    p_user_id: userId,
    p_input: usage.input_tokens,
    p_cache_read: usage.cache_read_input_tokens ?? 0,
    p_cache_write: usage.cache_creation_input_tokens ?? 0,
    p_output: usage.output_tokens,
    p_weighted: weightedTokens(usage, model),
  });
  if (error) throw error;
}
