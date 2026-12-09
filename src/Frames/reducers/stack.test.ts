import assert from "node:assert/strict";
import { test } from "node:test";
import { beginUndoGroup, endUndoGroup, loadInitialData, moveSpriteInStack, undo } from "../actions";
import { Frame, frames, FramesState, Sprite } from "./frames";

const sprite = (id: string): Sprite =>
  ({ id, position: { x: 0, y: 0 }, width: 10, height: 10, rotation: 0 }) as Sprite;

const load = (ids: string[], others: Frame[] = []): FramesState =>
  frames(undefined, loadInitialData({ title: "t", frames: [{ id: "f1", title: "", sprites: ids.map(sprite) }, ...others] }));

const order = (state: FramesState) => state.currentFrame.sprites.map((s) => s.id);

test("a sprite moves to the given place in the stack and the rest shift along", () => {
  assert.deepEqual(order(frames(load(["a", "b", "c", "d"]), moveSpriteInStack("a", 2))), ["b", "c", "a", "d"]);
  assert.deepEqual(order(frames(load(["a", "b", "c", "d"]), moveSpriteInStack("d", 0))), ["d", "a", "b", "c"]);
});

test("the frames list holds the restacked current frame, and other frames are untouched", () => {
  const other: Frame = { id: "f2", title: "", sprites: [sprite("a"), sprite("b")] };
  const state = frames(load(["a", "b"], [other]), moveSpriteInStack("b", 0));
  assert.deepEqual(state.frames[0].sprites.map((s) => s.id), ["b", "a"]);
  assert.deepEqual(state.frames[1].sprites.map((s) => s.id), ["a", "b"]);
});

test("out-of-range places clamp, and unknown sprites or no-op moves change nothing", () => {
  const start = load(["a", "b", "c"]);
  assert.deepEqual(order(frames(start, moveSpriteInStack("a", 99))), ["b", "c", "a"]);
  assert.equal(frames(start, moveSpriteInStack("zz", 0)), start);
  assert.equal(frames(start, moveSpriteInStack("b", 1)), start);
});

test("a drag of several moves inside an undo group undoes in one step", () => {
  let state = load(["a", "b", "c"]);
  state = frames(state, beginUndoGroup());
  state = frames(state, moveSpriteInStack("a", 1));
  state = frames(state, moveSpriteInStack("a", 2));
  state = frames(state, endUndoGroup());
  assert.deepEqual(order(state), ["b", "c", "a"]);
  assert.deepEqual(order(frames(state, undo())), ["a", "b", "c"]);
});
