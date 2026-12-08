import assert from "node:assert/strict";
import { test } from "node:test";
import { applyBackgroundToAllFrames, loadInitialData, setCurrentFrameBackground, undo } from "../actions";
import { colorBackground, imageBackground } from "../background";
import { Frame, frames, FramesState } from "./frames";

const load = (list: Frame[]): FramesState =>
  frames(undefined, loadInitialData({ title: "t", frames: list }));

const frame = (id: string, extra: Partial<Frame> = {}): Frame => ({ id, title: "", sprites: [], preview: `${id}.png`, ...extra });

test("setting the background changes the current frame in both places, as one undo step", () => {
  const start = load([frame("f1"), frame("f2")]);
  const state = frames(start, setCurrentFrameBackground(imageBackground("backgrounds/a.svg")));
  assert.equal(state.currentFrame.backgroundUrl, "backgrounds/a.svg");
  assert.equal(state.frames[0].backgroundUrl, "backgrounds/a.svg");
  assert.equal(state.frames[1].backgroundUrl, undefined);
  assert.equal(frames(state, undo()).currentFrame.backgroundUrl, undefined);
});

test("a colour replaces an image without leaving empty keys behind", () => {
  const start = load([frame("f1", { backgroundUrl: "backgrounds/a.svg", backgroundFit: "fit", backgroundDim: 20 })]);
  const state = frames(start, setCurrentFrameBackground(colorBackground("#26302C")));
  const { id, title, sprites, preview, ...background } = state.currentFrame;
  assert.deepEqual(background, { backgroundColor: "#26302C" });
});

test("fit and dim change on their own", () => {
  const start = load([frame("f1", { backgroundUrl: "backgrounds/a.svg" })]);
  const state = frames(start, setCurrentFrameBackground({ backgroundDim: 40 }));
  assert.equal(state.currentFrame.backgroundUrl, "backgrounds/a.svg");
  assert.equal(state.currentFrame.backgroundDim, 40);
});

test("apply to all copies the background to every frame and redraws only their thumbnails", () => {
  const start = load([
    frame("f1", { backgroundUrl: "backgrounds/a.svg", backgroundFit: "tile" }),
    frame("f2", { backgroundColor: "#26302C" }),
    frame("f3", { backgroundUrl: "backgrounds/a.svg", backgroundFit: "tile" }),
  ]);
  const state = frames(start, applyBackgroundToAllFrames());
  for (const f of state.frames) {
    assert.equal(f.backgroundUrl, "backgrounds/a.svg");
    assert.equal(f.backgroundFit, "tile");
    assert.equal("backgroundColor" in f, false);
  }
  // f2 changed, so its thumbnail goes; f1 (current) and f3 already matched.
  assert.deepEqual(state.frames.map((f) => f.preview), ["f1.png", undefined, "f3.png"]);
  const undone = frames(state, undo());
  assert.equal(undone.frames[1].backgroundColor, "#26302C");
});
