import assert from "node:assert/strict";
import { test } from "node:test";
import { Frame, Sprite } from "../../../Frames/reducers/frames";
import { blankFrame, customName, duplicateOf, formatSeconds, frameCaption } from "./helpers";

const frame = (title: string, extra: Partial<Frame> = {}): Frame => ({ id: "f", title, sprites: [], ...extra });

test("customName is the frame's own name, not its position", () => {
  assert.equal(customName(frame("Seed plate"), 1), "Seed plate");
  assert.equal(customName(frame(""), 1), null);
  // Old frames stored an automatic "Frame N" title.
  assert.equal(customName(frame("Frame 7"), 1), null);
});

test("frameCaption adds the name only when there is one", () => {
  assert.equal(frameCaption(frame("Seed plate"), 1, 4), "Frame 2 of 4 · Seed plate");
  assert.equal(frameCaption(frame(""), 0, 1), "Frame 1 of 1");
});

test("formatSeconds keeps one decimal", () => {
  assert.equal(formatSeconds(1), "1.0 s");
  assert.equal(formatSeconds(0.65), "0.7 s");
});

test("duplicateOf copies the layout, keeping sprite ids, as a new untitled frame", () => {
  const sprite = { id: "s1", position: { x: 1, y: 2 }, width: 3, height: 4, rotation: 0 } as Sprite;
  const original = frame("Seed plate", { id: "f1", sprites: [sprite], backgroundUrl: "bg.png" });
  const copy = duplicateOf(original);
  assert.equal(copy.id, "");
  assert.equal(copy.title, "");
  assert.equal(copy.backgroundUrl, "bg.png");
  assert.deepEqual(copy.sprites, [sprite]);
  assert.notEqual(copy.sprites[0], sprite);
});

test("duplicateOf keeps the whole background: colour, or image with its fit and dim", () => {
  const image = duplicateOf(frame("A", { backgroundUrl: "bg.png", backgroundFit: "tile", backgroundDim: 30 }));
  assert.equal(image.backgroundFit, "tile");
  assert.equal(image.backgroundDim, 30);
  const colour = duplicateOf(frame("B", { backgroundColor: "#26302C" }));
  assert.equal(colour.backgroundColor, "#26302C");
  assert.equal("backgroundUrl" in colour, false);
});

test("blankFrame is empty", () => {
  assert.deepEqual(blankFrame(), { id: "", title: "", sprites: [] });
});
