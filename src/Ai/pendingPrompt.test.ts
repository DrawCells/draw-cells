import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { stashPendingPrompt, takePendingPrompt } from "./pendingPrompt";

beforeEach(() => {
  const items = new Map<string, string>();
  (globalThis as any).sessionStorage = {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  };
});

test("a stashed prompt is taken once, for its presentation only", () => {
  stashPendingPrompt("p1", "4 frames showing how a virus enters a cell");
  assert.equal(takePendingPrompt("p2"), null);
  assert.equal(takePendingPrompt("p1"), "4 frames showing how a virus enters a cell");
  assert.equal(takePendingPrompt("p1"), null);
});

test("no storage means no prompt, not an error", () => {
  (globalThis as any).sessionStorage = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("denied");
    },
    removeItem: () => {},
  };
  stashPendingPrompt("p1", "x");
  assert.equal(takePendingPrompt("p1"), null);
});
