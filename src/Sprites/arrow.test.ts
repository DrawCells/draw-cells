import assert from "node:assert/strict";
import { test } from "node:test";
import type { ArrowSprite, Sprite } from "../Frames/reducers/frames";
import {
  arrowDrawing,
  arrowElbow,
  arrowEnds,
  arrowFromPoints,
  arrowMiddle,
  bowTowards,
  elbowMiddle,
  elbowThrough,
  elbowWithEndMoved,
  fitElbow,
  followTargets,
  targetAt,
} from "./arrow";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-2, `${a} ≈ ${b}`);
const closePoint = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  close(a.x, b.x);
  close(a.y, b.y);
};

const drawn = (style: Record<string, any> = {}) =>
  arrowDrawing({ stroke: "#17221D", strokeWidth: 2, width: 120, height: 24, rotation: 0, ...style });

const object = (id: string, x: number, y: number, extra = {}): Sprite =>
  ({ id, position: { x, y }, width: 100, height: 50, rotation: 0, backgroundUrl: "a.svg", ...extra }) as Sprite;

const arrow = (extra: Partial<ArrowSprite> = {}): ArrowSprite => ({
  id: "arrow",
  kind: "arrow",
  strokeWidth: 2,
  ...arrowFromPoints({ x: 0, y: 0 }, { x: 100, y: 0 }),
  ...extra,
});

test("an arrow drawn left to right is a level box between the points", () => {
  assert.deepEqual(arrowFromPoints({ x: 10, y: 50 }, { x: 110, y: 50 }, 24), {
    position: { x: 60, y: 50 },
    width: 100,
    height: 24,
    rotation: 0,
  });
});

test("an arrow runs between its two points, at any angle", () => {
  for (const [start, end] of [
    [{ x: 0, y: 0 }, { x: 30, y: 40 }],
    [{ x: 200, y: 100 }, { x: 50, y: 20 }],
    [{ x: 5, y: 90 }, { x: 5, y: 10 }],
  ]) {
    const ends = arrowEnds(arrowFromPoints(start, end));
    closePoint(ends.start, start);
    closePoint(ends.end, end);
  }
});

test("an arrow saved before styles keeps its thick line and filled head", () => {
  const { parts } = arrowDrawing({ stroke: "#123456", width: 120, height: 24, rotation: 0 });
  assert.equal(parts.length, 2);
  close(parts[0].strokeWidth!, 24 * 0.18);
  assert.equal(parts[1].fill, "#123456");
  assert.match(parts[1].d, /^M96 0 L120 12 L96 24 Z$/);
});

test("each end has its own cap, and only the line is dashed", () => {
  const { parts } = drawn({ startCap: "dot", endCap: "bar", dash: "dashed" });
  const [line, dot, bar] = parts;
  assert.deepEqual(line.dash, [5, 5]);
  assert.equal(dot.fill, "#17221D");
  assert.equal(bar.d, "M120 4 L120 20");
  assert.equal(bar.strokeWidth, 3);
  assert.equal(dot.dash ?? bar.dash, undefined);
});

test("dots are heavier than the line's width, also on an arrow from before styles", () => {
  const [line, head] = drawn({ dash: "dotted" }).parts;
  assert.equal(line.strokeWidth, 3.5);
  assert.equal(head.strokeWidth, 2);
  // Square line ends would leave nothing of a dot.
  assert.equal(drawn({ dash: "dotted", strokeWidth: undefined }).parts[0].square, false);
});

test("a solid line and its arrowheads are one stroke, so they don't overlap when see-through", () => {
  assert.equal(drawn({ startCap: "arrow" }).parts.length, 1);
});

test("an elbow's corners stay square to the canvas at any angle", () => {
  for (const end of [{ x: 100, y: -40 }, { x: 30, y: 90 }, { x: -80, y: 50 }]) {
    const box = arrowFromPoints({ x: 0, y: 0 }, end);
    const { parts } = arrowDrawing({ path: "elbow", strokeWidth: 2, endCap: "none", ...box });
    const rad = (box.rotation * Math.PI) / 180;
    const points = parts[0].d.split(/[ML]/).filter(Boolean).map((p) => {
      const [x, y] = p.trim().split(" ").map(Number);
      return { x: x * Math.cos(rad) - (y - 12) * Math.sin(rad), y: x * Math.sin(rad) + (y - 12) * Math.cos(rad) };
    });
    assert.equal(points.length, 4);
    closePoint(points[3], end);
    for (let i = 1; i < 4; i++) {
      const dx = Math.abs(points[i].x - points[i - 1].x);
      const dy = Math.abs(points[i].y - points[i - 1].y);
      close(Math.min(dx, dy), 0);
    }
  }
});

test("an elbow leaves along its longer side and crosses halfway, until it's set", () => {
  const wide = arrowFromPoints({ x: 10, y: 10 }, { x: 210, y: 90 });
  const { axis, at } = arrowElbow(wide);
  assert.equal(axis, "x");
  close(at, 100);
  closePoint(elbowMiddle(wide, { axis, at }), { x: 110, y: 50 });
  assert.equal(arrowElbow(arrowFromPoints({ x: 0, y: 0 }, { x: -60, y: 200 })).axis, "y");
  close(elbowMiddle(wide, elbowThrough(wide, "x", 150)).x, 150);
});

test("resizing or turning a whole elbow moves its middle in proportion", () => {
  const box = arrowFromPoints({ x: 0, y: 0 }, { x: 200, y: 80 });
  close(fitElbow({ axis: "x", at: 50 }, box, { ...box, width: box.width * 2 }).at, 100);
  close(fitElbow({ axis: "x", at: 50 }, box, { ...box, rotation: box.rotation + 180 }).at, -50);
});

test("an elbow out past an end stays as far out when the arrow is resized", () => {
  const wide = (x: number) => arrowFromPoints({ x: 0, y: 0 }, { x, y: 80 });
  close(fitElbow({ axis: "x", at: -30 }, wide(10), wide(200)).at, -30);
  close(fitElbow({ axis: "x", at: 40 }, wide(10), wide(200)).at, 230);
  // Ends that were level and come apart again.
  close(fitElbow({ axis: "x", at: 0 }, wide(0), wide(200)).at, 100);
});

test("dragging one end leaves an elbow's middle in place until the end passes it", () => {
  const before = arrowFromPoints({ x: 0, y: 0 }, { x: 200, y: 80 });
  const elbow = { axis: "x" as const, at: 100 };
  const middle = (start: number, end: number) => {
    const after = arrowFromPoints({ x: start, y: 0 }, { x: end, y: 80 });
    return elbowMiddle(after, elbowWithEndMoved(elbow, before, after)).x;
  };
  close(middle(0, 300), 100);
  close(middle(-50, 200), 100);
  close(middle(400, 200), 300);
});

test("an elbow keeps its shape when both its objects move, one after the other", () => {
  for (const elbow of [undefined, { axis: "x" as const, at: 50 }]) {
    const w = arrow({
      path: "elbow",
      ...arrowFromPoints({ x: 0, y: 0 }, { x: 200, y: 80 }),
      startTarget: { id: "a", x: 0, y: 0 },
      endTarget: { id: "b", x: 0, y: 0 },
      ...(elbow ? { elbow } : {}),
    });
    for (const by of [80, 200, 300]) {
      const [half] = followTargets([w, object("a", by, 0), object("b", 200, 80)]) as ArrowSprite[];
      const [done] = followTargets([half, object("a", by, 0), object("b", 200 + by, 80)]) as ArrowSprite[];
      // Left level in between (at 200), a middle set by hand goes to halfway.
      close(elbowMiddle(done, arrowElbow(done)).x, by + (by === 200 ? 100 : elbow?.at ?? 100));
    }
  }
});

test("an elbow with its corner on the end still points the way it arrives", () => {
  const box = arrowFromPoints({ x: 0, y: 0 }, { x: 200, y: 80 });
  const { parts } = arrowDrawing({ path: "elbow", elbow: { axis: "x", at: 200 }, dash: "dashed", strokeWidth: 2, ...box });
  // The head's two corners, back on the canvas: both above the end.
  const rad = (box.rotation * Math.PI) / 180;
  const [x1, y1, , , x2, y2] = parts[1].d.match(/-?[\d.]+/g)!.map(Number);
  const canvasY = (x: number, y: number) => x * Math.sin(rad) + (y - 12) * Math.cos(rad);
  close(canvasY(x1, y1), 80 - 9);
  close(canvasY(x2, y2), 80 - 9);
});

test("a curve's bounds cover its bow", () => {
  const { bounds } = drawn({ path: "curved" });
  close(bounds.y, 12 - 120 * 0.225);
});

test("a curve can bow to either side, and past a half circle reaches beyond its ends", () => {
  close(drawn({ path: "curved", bend: -0.4, endCap: "none" }).bounds.height, 48);
  assert.ok(drawn({ path: "curved", bend: -0.4, endCap: "none" }).bounds.y >= 12);
  const { bounds } = drawn({ path: "curved", bend: 0.9, endCap: "none" });
  assert.ok(bounds.x < -10 && bounds.x + bounds.width > 130);
});

test("bending towards a point beside the middle brings the middle there, at any angle", () => {
  for (const rotation of [0, 35, 90, 180, -120]) {
    const box = { position: { x: 50, y: 80 }, width: 200, rotation };
    for (const bow of [{ bend: 0.3, lean: 0 }, { bend: -0.5, lean: 0.4 }]) {
      const back = bowTowards(box, arrowMiddle(box, bow));
      close(back.bend, bow.bend);
      close(back.lean, bow.lean);
    }
  }
  // Up is a positive bend for an arrow that points right, and it has a limit.
  close(bowTowards({ position: { x: 0, y: 0 }, width: 100, rotation: 0 }, { x: 0, y: -900 }).bend, 1);
});

test("the line passes through the arrow's middle when it leans", () => {
  const { parts } = drawn({ path: "curved", bend: 0.4, lean: 0.25, endCap: "none" });
  const [x0, y0, x1, y1, x2, y2, x3, y3] = parts[0].d.match(/-?[\d.]+/g)!.map(Number);
  close((x0 + 3 * x1 + 3 * x2 + x3) / 8, 60 + 0.25 * 120);
  close((y0 + 3 * y1 + 3 * y2 + y3) / 8, 12 - 0.4 * 120);
});

test("a point is on an object only inside its box, turned with it", () => {
  const upright = object("a", 100, 100);
  assert.deepEqual(targetAt(upright, { x: 125, y: 100 }), { id: "a", x: 0.25, y: 0 });
  assert.equal(targetAt(upright, { x: 100, y: 140 }), null);
  assert.ok(targetAt(object("a", 100, 100, { rotation: 90 }), { x: 100, y: 140 }));
});

test("connected ends follow their objects, and free ends stay", () => {
  const start = arrow({ endTarget: { id: "b", x: -0.5, y: 0 } });
  const [moved] = followTargets([start, object("b", 250, 80)]);
  const ends = arrowEnds(moved);
  closePoint(ends.start, { x: 0, y: 0 });
  closePoint(ends.end, { x: 200, y: 80 });
});

test("an end keeps its place on an object that's resized and turned", () => {
  const start = arrow({ endTarget: { id: "b", x: 0.5, y: 0 } });
  const [moved] = followTargets([start, object("b", 200, 0, { width: 60, rotation: 90 })]);
  closePoint(arrowEnds(moved).end, { x: 200, y: 30 });
});

test("nothing changes when the object is missing or hasn't moved", () => {
  const missing = [arrow({ endTarget: { id: "gone", x: 0, y: 0 } })];
  assert.equal(followTargets(missing), missing);
  const still = [arrow({ endTarget: { id: "b", x: 0, y: 0 } }), object("b", 100, 0)];
  assert.equal(followTargets(still), still);
});
