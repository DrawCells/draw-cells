import assert from "node:assert/strict";
import { test } from "node:test";
import {
  builderBrief,
  parsePlan,
  planResult,
  stateBlock,
  textOf,
} from "./conversation";

test("stateBlock wraps the projection in tags", () => {
  assert.deepEqual(stateBlock("Canvas: 800x600"), {
    type: "text",
    text: "<presentation_state>\nCanvas: 800x600\n</presentation_state>",
  });
});

test("parsePlan accepts a well-formed plan and trims it", () => {
  assert.deepEqual(
    parsePlan({
      summary: " A neuron, labelled. ",
      steps: [" Add a neuron ", "", 3, "Label it"],
      builder_notes: " url: x ",
    }),
    {
      summary: "A neuron, labelled.",
      steps: ["Add a neuron", "Label it"],
      builder_notes: "url: x",
    },
  );
});

test("parsePlan rejects plans the user couldn't review", () => {
  assert.equal(parsePlan(null), null);
  assert.equal(parsePlan({ summary: "", steps: ["a"], builder_notes: "" }), null);
  assert.equal(parsePlan({ summary: "s", steps: [], builder_notes: "" }), null);
  assert.equal(parsePlan({ summary: "s", steps: [" "], builder_notes: "" }), null);
  assert.equal(parsePlan({ summary: "s", steps: "a", builder_notes: "" }), null);
  assert.equal(parsePlan({ summary: "s", steps: ["a"] }), null);
});

test("builderBrief carries the request, numbered steps and notes", () => {
  const brief = builderBrief(
    { summary: "Two cells.", steps: ["Add a T cell", "Add a cancer cell"], builder_notes: "urls…" },
    ["Add a T cell\nand a cancer cell", "make them big"],
  );
  assert.match(brief, /> Add a T cell\n> and a cancer cell/);
  assert.match(brief, /> make them big/);
  assert.match(brief, /1\. Add a T cell\n2\. Add a cancer cell/);
  assert.match(brief, /## Builder notes\n\nurls…/);
});

test("planResult tells the planner what happened", () => {
  assert.match(planResult({ kind: "done", report: "Added both." }), /carried it out.*Added both\./);
  assert.match(planResult({ kind: "stopped", report: "" }), /stopped the builder/);
  assert.match(planResult({ kind: "failed", error: "rate limited" }), /failed: rate limited/);
});

test("textOf joins only the text blocks", () => {
  assert.equal(
    textOf([
      { type: "text", text: " One. ", citations: null },
      { type: "tool_use", id: "t", name: "x", input: {} },
      { type: "text", text: "Two.", citations: null },
    ] as any),
    "One.\n\nTwo.",
  );
});
