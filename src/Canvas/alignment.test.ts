import assert from "node:assert/strict";
import { test } from "node:test";
import { alignmentGuides, alignOffset, resizeOffset, stopFractions, unionBox } from "./alignment";

const other = { x: 100, y: 100, width: 100, height: 50 };

test("a box snaps to the same left, centre or right", () => {
  const at = (x: number) => alignOffset({ x, y: 0, width: 40, height: 40 }, [other], "x", 6);
  assert.equal(at(104), -4); // left at 100
  assert.equal(at(127), 3); // centre at 150
  assert.equal(at(158), 2); // right at 200
});

test("a box snaps to the same top, middle or bottom", () => {
  const at = (y: number) => alignOffset({ x: 0, y, width: 20, height: 20 }, [other], "y", 6);
  assert.equal(at(97), 3);
  assert.equal(at(116), -1);
  assert.equal(at(134), -4);
});

test("a box too far from any alignment does not snap", () => {
  assert.equal(alignOffset({ x: 107, y: 0, width: 40, height: 40 }, [other], "x", 6), null);
  assert.equal(alignOffset(other, [], "x", 6), null);
});

test("different edges do not align with each other", () => {
  // Its left edge touches the other's right edge.
  assert.equal(alignOffset({ x: 200, y: 0, width: 40, height: 40 }, [other], "x", 6), null);
});

test("the closest alignment wins", () => {
  const near = { x: 106, y: 300, width: 300, height: 10 };
  assert.equal(alignOffset({ x: 105, y: 0, width: 40, height: 40 }, [other, near], "x", 6), 1);
});

test("a guide spans every object on its line", () => {
  const below = { x: 100, y: 400, width: 10, height: 20 };
  const box = { x: 100, y: 0, width: 30, height: 30 };
  assert.deepEqual(alignmentGuides(box, [other, below]), [
    { axis: "x", at: 100, from: 0, to: 420 },
  ]);
});

test("boxes of the same size in a row share three guides", () => {
  const box = { ...other, x: 300 };
  assert.deepEqual(alignmentGuides(box, [other]), [
    { axis: "y", at: 100, from: 100, to: 400 },
    { axis: "y", at: 125, from: 100, to: 400 },
    { axis: "y", at: 150, from: 100, to: 400 },
  ]);
});

test("objects that are not aligned have no guides", () => {
  assert.deepEqual(alignmentGuides({ x: 0, y: 0, width: 30, height: 30 }, [other]), []);
});

test("a selection is measured by the box around it", () => {
  assert.deepEqual(unionBox([other, { x: 50, y: 120, width: 20, height: 100 }]), {
    x: 50,
    y: 100,
    width: 150,
    height: 120,
  });
});

test("resizing lines up the moving side or the centre, not the fixed side", () => {
  const right = (moving: number, fixed = 20) =>
    resizeOffset({ fixed, moving, fractions: [0, 0.5, 1] }, [other], "x", 6);
  assert.equal(right(197), 3); // right at 200
  assert.equal(right(283), -3); // centre at 150, so right at 280
  assert.equal(right(240), null);
  assert.equal(right(400, 101), null); // the fixed left side is near 100
});

test("resizing from the left or top runs the other way", () => {
  const box = { x: 98, y: 0, width: 202, height: 10 };
  const fractions = stopFractions(box, "x", 300, 98);
  assert.deepEqual(fractions.map(Math.abs), [1, 0.5, 0]);
  assert.equal(resizeOffset({ fixed: 300, moving: 98, fractions }, [other], "x", 6), 2);
});

test("resizing allows for bounds set in from the handles", () => {
  // The object ends at 90% of the way to the handle.
  const fractions = [0.1, 0.5, 0.9];
  const offset = resizeOffset({ fixed: 0, moving: 220, fractions }, [other], "x", 6);
  assert.ok(Math.abs((220 + offset!) * 0.9 - 200) < 1e-9);
});
