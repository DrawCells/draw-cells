// Converts a request's token usage into the unit the AI chat's daily limit is
// counted in (see lib/aiUsage.ts).
//
// The unit is "Opus 5 input-token equivalents": $5 per million. It was the
// only model when the limit was introduced, so keeping the unit means
// existing ai_usage_daily rows and AI_DAILY_TOKEN_LIMIT keep their meaning
// (2M units ≈ $10) now that the planner and builder run on different models.

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}

interface Price {
  input: number; // $ per million tokens
  output: number;
  cacheWrite: number; // 5-minute cache writes
  cacheRead: number;
}

const UNIT_PRICE = 5;

const PRICES: Record<string, Price> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  "claude-opus-5": { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 },
};

// A model missing from the table (a refusal fallback, say) is charged at
// Opus 5 / 4.x rates, the most expensive the chat can end up on, so the limit
// errs towards stopping early rather than late.
const FALLBACK_PRICE: Price = PRICES["claude-opus-5"];

export function priceFor(model: string | null | undefined): Price {
  return (model && PRICES[model]) || FALLBACK_PRICE;
}

export function weightedTokens(
  usage: TokenUsage,
  model: string | null | undefined,
): number {
  const p = priceFor(model);
  const dollarsPerMillion =
    usage.input_tokens * p.input +
    (usage.cache_creation_input_tokens ?? 0) * p.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * p.cacheRead +
    usage.output_tokens * p.output;
  return Math.ceil(dollarsPerMillion / UNIT_PRICE);
}
