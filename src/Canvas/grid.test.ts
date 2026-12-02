import assert from "node:assert/strict";
import { test } from "node:test";
import { gridLines, snapBoxOffset, snapToGrid } from "./grid";

test("values round to the nearest grid line", () => {
  assert.equal(snapToGrid(0, 20), 0);
  assert.equal(snapToGrid(9, 20), 0);
  assert.equal(snapToGrid(10, 20), 20);
  assert.equal(snapToGrid(31, 20), 40);
  assert.equal(snapToGrid(-11, 20), -20);
});

test("a box moves so its top-left corner sits on an intersection", () => {
  assert.deepEqual(
    snapBoxOffset({ x: 47, y: 112, width: 50, height: 30 }, 20),
    { dx: -7, dy: 8 },
  );
});

test("a box already on an intersection does not move", () => {
  assert.deepEqual(
    snapBoxOffset({ x: 40, y: 100, width: 33, height: 17 }, 20),
    { dx: 0, dy: 0 },
  );
});

test("grid lines fill the canvas without doubling its edges", () => {
  assert.deepEqual(gridLines(100, 20), [20, 40, 60, 80]);
  assert.deepEqual(gridLines(90, 20), [20, 40, 60, 80]);
  assert.deepEqual(gridLines(15, 20), []);
});
