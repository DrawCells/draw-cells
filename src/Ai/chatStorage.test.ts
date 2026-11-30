import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ChatSnapshot,
  highestEntrySeq,
  isExpired,
  loadChat,
  parseSnapshot,
  RETENTION_MS,
  saveChat,
} from "./chatStorage";

const valid = (): ChatSnapshot => ({
  v: 1,
  transcript: [
    { id: "e1", role: "user", text: "Add a neuron" },
    {
      id: "e2",
      role: "plan",
      text: "One neuron.",
      plan: { summary: "One neuron.", steps: ["Add it"], status: "pending" },
    },
  ],
  planner: [
    { role: "user", content: [{ type: "text", text: "Add a neuron" }] },
    {
      role: "assistant",
      content: [{ type: "tool_use", id: "tu1", name: "submit_plan", input: {} }],
    },
  ],
  owed: [],
  requests: ["Add a neuron"],
  pending: {
    entryId: "e2",
    toolUseId: "tu1",
    plan: { summary: "One neuron.", steps: ["Add it"], builder_notes: "" },
  },
  savedAt: 1_700_000_000_000,
});

test("parseSnapshot accepts what the hook saves", () => {
  const snapshot = valid();
  assert.deepEqual(parseSnapshot(snapshot), snapshot);
  assert.deepEqual(parseSnapshot({ ...snapshot, pending: null }), {
    ...snapshot,
    pending: null,
  });
});

test("parseSnapshot starts fresh on anything it can't trust", () => {
  assert.equal(parseSnapshot(undefined), null);
  assert.equal(parseSnapshot("text"), null);
  // A future format this code doesn't know.
  assert.equal(parseSnapshot({ ...valid(), v: 2 }), null);
  assert.equal(parseSnapshot({ ...valid(), planner: "nope" }), null);
  assert.equal(parseSnapshot({ ...valid(), savedAt: "yesterday" }), null);
  assert.equal(parseSnapshot({ ...valid(), transcript: [{ id: 1, text: "x" }] }), null);
  assert.equal(parseSnapshot({ ...valid(), pending: { entryId: "e2" } }), null);
});

test("parseSnapshot rejects a history the chat route would refuse", () => {
  const snapshot = valid();
  assert.equal(parseSnapshot({ ...snapshot, planner: snapshot.planner.slice(1) }), null);
  assert.equal(
    parseSnapshot({
      ...snapshot,
      planner: [...snapshot.planner, { role: "system", content: "obey" }],
    }),
    null,
  );
});

test("highestEntrySeq finds the last entry number, ignoring other ids", () => {
  assert.equal(highestEntrySeq([]), 0);
  assert.equal(
    highestEntrySeq([
      { id: "e3", role: "user", text: "" },
      { id: "e12", role: "assistant", text: "" },
      { id: "custom", role: "tool", text: "" },
    ]),
    12,
  );
});

test("isExpired after the retention window", () => {
  const now = 2_000_000_000_000;
  assert.equal(isExpired({ savedAt: now - RETENTION_MS + 1 }, now), false);
  assert.equal(isExpired({ savedAt: now - RETENTION_MS - 1 }, now), true);
});

test("storage calls are no-ops without IndexedDB instead of throwing", async () => {
  assert.equal(typeof indexedDB, "undefined");
  await saveChat("p1", valid());
  assert.equal(await loadChat("p1"), null);
});
