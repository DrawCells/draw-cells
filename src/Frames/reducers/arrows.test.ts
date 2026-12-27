import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleFrames } from "../../Animation/sample";
import { arrowElbow, arrowEnds, arrowFromPoints } from "../../Sprites/arrow";
import { copySpritesIntoFrame, duplicateSpritesByIds, loadInitialData, setCurrentSprite, undo, updateSprites } from "../actions";
import { ArrowSprite, Frame, frames, Sprite } from "./frames";

const object = (id: string, x: number, y: number): Sprite =>
  ({ id, position: { x, y }, width: 40, height: 40, rotation: 0, backgroundUrl: `${id}.svg` }) as Sprite;

// From the middle of a (0, 0) to the middle of b (100, 0).
const connected = {
  id: "arrow",
  kind: "arrow",
  strokeWidth: 2,
  ...arrowFromPoints({ x: 0, y: 0 }, { x: 100, y: 0 }),
  startTarget: { id: "a", x: 0, y: 0 },
  endTarget: { id: "b", x: 0, y: 0 },
} as ArrowSprite;

const free = { ...connected, startTarget: undefined, endTarget: undefined };

const load = (others: Frame[] = []) =>
  frames(
    undefined,
    loadInitialData({
      title: "t",
      frames: [{ id: "f1", title: "", sprites: [object("a", 0, 0), object("b", 100, 0), connected] }, ...others],
    }),
  );
const find = (sprites: Sprite[], id: string) => sprites.find((s) => s.id === id) as ArrowSprite;
const near = (p: { x: number; y: number }, x: number, y: number) =>
  assert.ok(Math.hypot(p.x - x, p.y - y) < 0.01, `${p.x}, ${p.y} ≈ ${x}, ${y}`);

test("moving an object takes the arrow along, in the frame and the selection, as one undo step", () => {
  const selected = frames(load(), setCurrentSprite("arrow"));
  const state = frames(selected, updateSprites([{ id: "b", fields: { positionX: 100, positionY: 80 } }]));
  near(arrowEnds(find(state.currentFrame.sprites, "arrow")).end, 100, 80);
  near(arrowEnds(state.currentSprites[0]).end, 100, 80);
  near(arrowEnds(find(frames(state, undo()).currentFrame.sprites, "arrow")).end, 100, 0);
});

test("moving the arrow alone disconnects it; restyling it doesn't", () => {
  const styled = frames(load(), updateSprites([{ id: "arrow", fields: { dash: "dotted" } }]));
  assert.ok(find(styled.currentFrame.sprites, "arrow").endTarget);
  const moved = frames(styled, updateSprites([{ id: "arrow", fields: { positionX: 50, positionY: 30 } }]));
  const arrow = find(moved.currentFrame.sprites, "arrow");
  assert.equal(arrow.startTarget ?? arrow.endTarget, undefined);
  near(arrow.position, 50, 30);
});

test("moving the arrow with an object keeps it connected", () => {
  const state = frames(
    load(),
    updateSprites([
      { id: "a", fields: { positionY: 60 } },
      { id: "arrow", fields: { positionY: 60 } },
    ]),
  );
  const ends = arrowEnds(find(state.currentFrame.sprites, "arrow"));
  near(ends.start, 0, 60);
  near(ends.end, 100, 0);
});

test("a duplicated arrow connects to the copies, and lets go of what wasn't copied", () => {
  const state = frames(load(), duplicateSpritesByIds(["a", "arrow"]));
  const [a, arrow] = state.currentSprites as ArrowSprite[];
  assert.equal(arrow.startTarget?.id, a.id);
  assert.equal(arrow.endTarget, undefined);
});

test("copied into a frame, the arrow goes to where its objects are there", () => {
  const other: Frame = { id: "f2", title: "", sprites: [object("a", 0, 200), object("b", 300, 200)] };
  const state = frames(load([other]), copySpritesIntoFrame(["arrow"], "f2"));
  const ends = arrowEnds(find(state.frames[1].sprites, "arrow"));
  near(ends.start, 0, 200);
  near(ends.end, 300, 200);
});

test("during a transition the arrow stays on objects that take different times", () => {
  const start = load().currentFrame.sprites;
  const later = frames(load(), updateSprites([{ id: "b", fields: { positionX: 300 } }])).currentFrame.sprites;
  const earlier = start.map((s) => (s.id === "b" ? { ...s, duration: 4 } : s));
  const pose = sampleFrames(earlier, later, 1);
  near(arrowEnds(find(pose, "arrow")).end, 150, 0);
});

test("bending a connected arrow keeps it connected, and the curve tweens from straight", () => {
  const before = load();
  const after = frames(before, updateSprites([{ id: "arrow", fields: { path: "curved", bend: -0.4, lean: 0.2 } }]));
  assert.ok(find(after.currentFrame.sprites, "arrow").endTarget);
  const pose = find(sampleFrames(before.currentFrame.sprites, after.currentFrame.sprites, 0.5), "arrow");
  assert.equal(pose.path, "curved");
  assert.equal(pose.bend, -0.2);
  assert.equal(pose.lean, 0.1);
});

test("an arrow turning past 180° goes the short way", () => {
  const at = (rotation: number) => ({ ...free, rotation }) as Sprite;
  const [pose] = sampleFrames([at(170)], [at(-170)], 0.5);
  assert.ok(Math.abs(Math.abs(pose.rotation) - 180) < 0.01);
  // Turned right round it spins, rather than shrinking to nothing.
  assert.equal(sampleFrames([at(0)], [at(180)], 0.5)[0].width, 100);
});

test("an end that's in the same place in both frames stays there in between", () => {
  for (const path of ["straight", "curved", "elbow"] as const) {
    // A small turn, and one far enough to spin.
    for (const end of [{ x: 60, y: 280 }, { x: -90, y: 40 }]) {
      const from = { ...free, path } as Sprite;
      const to = { ...free, path, ...arrowFromPoints({ x: 0, y: 0 }, end) } as Sprite;
      for (const t of [0.25, 0.5, 0.75]) near(arrowEnds(sampleFrames([from], [to], t)[0]).start, 0, 0);
      near(arrowEnds(sampleFrames([from], [to], 1)[0]).end, end.x, end.y);
    }
  }
});

test("an elbow that turns the other way gets there without a jump", () => {
  const elbow = (x: number, y: number) =>
    ({ ...free, path: "elbow", ...arrowFromPoints({ x: 0, y: 0 }, { x, y }) }) as Sprite;
  // The corners halfway through, from either side: both are the same L.
  const corners = (t: number) => {
    const pose = sampleFrames([elbow(200, 80)], [elbow(60, 300)], t)[0] as ArrowSprite;
    const { end } = arrowEnds(pose);
    const { axis, at } = arrowElbow(pose);
    return axis === "x" ? [at, 0, at, end.y] : [0, at, end.x, at];
  };
  const [before, after] = [corners(0.49999), corners(0.5)];
  // Leaving sideways to the end's x, then up to it.
  near({ x: before[0], y: before[1] }, 130, 0);
  near({ x: after[2], y: after[3] }, 130, 0);
});
