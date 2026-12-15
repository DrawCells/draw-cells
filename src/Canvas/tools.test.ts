import assert from "node:assert/strict";
import { test } from "node:test";
import { arrowGeometry } from "../helpers";
import { arrowFromPoints } from "./tools";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, `${a} ≈ ${b}`);

// Where an arrow sprite's line starts and ends on the canvas, worked out the
// way Konva draws it: the box's points, offset to its centre, then rotated.
function drawnEnds(box: ReturnType<typeof arrowFromPoints>) {
  const [x1, y1, x2, y2] = arrowGeometry(box.width, box.height).points;
  const rad = (box.rotation * Math.PI) / 180;
  const place = (x: number, y: number) => {
    const lx = x - box.width / 2;
    const ly = y - box.height / 2;
    return {
      x: box.position.x + lx * Math.cos(rad) - ly * Math.sin(rad),
      y: box.position.y + lx * Math.sin(rad) + ly * Math.cos(rad),
    };
  };
  return [place(x1, y1), place(x2, y2)];
}

test("an arrow drawn left to right is a level box between the points", () => {
  assert.deepEqual(arrowFromPoints({ x: 10, y: 50 }, { x: 110, y: 50 }, 24), {
    position: { x: 60, y: 50 },
    width: 100,
    height: 24,
    rotation: 0,
  });
});

test("an arrow runs from where the drag starts to where it ends, at any angle", () => {
  for (const [start, end] of [
    [{ x: 0, y: 0 }, { x: 30, y: 40 }],
    [{ x: 200, y: 100 }, { x: 50, y: 20 }],
    [{ x: 5, y: 90 }, { x: 5, y: 10 }],
  ]) {
    const [from, to] = drawnEnds(arrowFromPoints(start, end));
    close(from.x, start.x);
    close(from.y, start.y);
    close(to.x, end.x);
    close(to.y, end.y);
  }
});

test("an arrow drawn right to left points left", () => {
  close(arrowFromPoints({ x: 100, y: 0 }, { x: 0, y: 0 }).rotation, 180);
});
