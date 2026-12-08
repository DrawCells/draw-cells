import assert from "node:assert/strict";
import { test } from "node:test";
import { arrowGeometry } from "../helpers";
import { arrowFromPoints, constrainToAngle, newTextSprite } from "./tools";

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

test("Shift keeps the arrow's length and turns it to the nearest 45°", () => {
  const level = constrainToAngle({ x: 0, y: 0 }, { x: 100, y: 8 });
  assert.equal(level.y, 0);
  close(level.x, Math.round(Math.hypot(100, 8) * 1e6) / 1e6);
  const up = constrainToAngle({ x: 10, y: 10 }, { x: 12, y: -90 });
  assert.equal(up.x, 10);
  close(up.y, 10 - Math.hypot(2, 100));
  const diagonal = constrainToAngle({ x: 0, y: 0 }, { x: 70, y: 75 });
  close(diagonal.x, diagonal.y);
  close(Math.hypot(diagonal.x, diagonal.y), Math.hypot(70, 75));
});

test("a new text box's top-left corner is where it was placed", () => {
  const s = newTextSprite({ x: 40, y: 60 });
  assert.equal(s.position.x - s.width / 2, 40);
  assert.equal(s.position.y - s.height / 2, 60);
});
