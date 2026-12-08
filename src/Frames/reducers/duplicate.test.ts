import assert from "node:assert/strict";
import { test } from "node:test";
import { duplicateSpritesByIds, loadInitialData, undo } from "../actions";
import { DUPLICATE_OFFSET, Frame, frames, FramesState, Sprite } from "./frames";

const sprite = (id: string, extra: Partial<Sprite> = {}): Sprite =>
  ({ id, position: { x: 100, y: 50 }, width: 40, height: 30, rotation: 0, backgroundUrl: `${id}.svg`, ...extra }) as Sprite;

const load = (sprites: Sprite[], others: Frame[] = []): FramesState =>
  frames(undefined, loadInitialData({ title: "t", frames: [{ id: "f1", title: "", sprites }, ...others] }));

test("duplicates within the current frame, offset, with new ids, and selects the copies", () => {
  const state = frames(load([sprite("a"), sprite("b")]), duplicateSpritesByIds(["a"]));
  const spritesNow = state.currentFrame.sprites;
  assert.equal(spritesNow.length, 3);
  const copy = spritesNow[2];
  assert.notEqual(copy.id, "a");
  assert.deepEqual(copy.position, { x: 100 + DUPLICATE_OFFSET, y: 50 + DUPLICATE_OFFSET });
  assert.equal((copy as any).backgroundUrl, "a.svg");
  assert.deepEqual(state.currentSprites.map((s) => s.id), [copy.id]);
  // The frames list holds the same current frame.
  assert.equal(state.frames[0].sprites.length, 3);
});

test("copies keep their originals' stacking order, on top", () => {
  const state = frames(load([sprite("a"), sprite("b"), sprite("c")]), duplicateSpritesByIds(["c", "a"]));
  const urls = state.currentFrame.sprites.map((s) => (s as any).backgroundUrl);
  assert.deepEqual(urls, ["a.svg", "b.svg", "c.svg", "a.svg", "c.svg"]);
});

test("a duplicated group becomes a new group", () => {
  const start = load([sprite("a", { groupId: "g1" }), sprite("b", { groupId: "g1" })]);
  const state = frames(start, duplicateSpritesByIds(["a", "b"]));
  const [, , c1, c2] = state.currentFrame.sprites;
  assert.ok(c1.groupId && c1.groupId !== "g1");
  assert.equal(c1.groupId, c2.groupId);
});

test("other frames are untouched and undo removes the copies", () => {
  const other: Frame = { id: "f2", title: "", sprites: [sprite("a")] };
  const start = load([sprite("a")], [other]);
  const state = frames(start, duplicateSpritesByIds(["a"]));
  assert.equal(state.frames[1].sprites.length, 1);
  const undone = frames(state, undo());
  assert.equal(undone.currentFrame.sprites.length, 1);
});

test("unknown ids change nothing", () => {
  const start = load([sprite("a")]);
  assert.equal(frames(start, duplicateSpritesByIds(["zzz"])), start);
});
