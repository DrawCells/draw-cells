import assert from "node:assert/strict";
import { test } from "node:test";
import { weightedTokens } from "./pricing";

const usage = (u: Partial<Parameters<typeof weightedTokens>[0]>) => ({
  input_tokens: 0,
  output_tokens: 0,
  ...u,
});

test("Opus 5 tokens count one unit each, as before the models changed", () => {
  assert.equal(
    weightedTokens(
      usage({
        input_tokens: 1000,
        output_tokens: 100,
        cache_read_input_tokens: 10_000,
        cache_creation_input_tokens: 400,
      }),
      "claude-opus-5",
    ),
    1000 + 100 * 5 + 10_000 * 0.1 + 400 * 1.25,
  );
});

test("Sonnet 5.5 is cheaper than Opus 5.5 for the same usage", () => {
  const u = usage({ input_tokens: 10_000, output_tokens: 2_000 });
  const opus = weightedTokens(u, "claude-opus-5-5");
  const sonnet = weightedTokens(u, "claude-sonnet-5-5");
  assert.equal(opus, 10_000 * 0.8 + 2_000 * 4);
  assert.equal(sonnet, opus / 2);
});

test("cache reads are priced per model", () => {
  const u = usage({ cache_read_input_tokens: 100_000 });
  assert.equal(weightedTokens(u, "claude-opus-5-5"), 4_000);
  assert.equal(weightedTokens(u, "claude-sonnet-5-5"), 2_000);
});

test("an unknown model is charged at the most expensive rate", () => {
  const u = usage({ input_tokens: 1000, output_tokens: 1000 });
  assert.equal(
    weightedTokens(u, "claude-opus-4-8"),
    weightedTokens(u, "claude-opus-5"),
  );
  assert.equal(weightedTokens(u, undefined), weightedTokens(u, "claude-opus-5"));
});

test("rounds up so a tiny request is never free", () => {
  assert.equal(
    weightedTokens(usage({ cache_read_input_tokens: 1 }), "claude-sonnet-5-5"),
    1,
  );
});
