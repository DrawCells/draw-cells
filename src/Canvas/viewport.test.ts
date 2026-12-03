import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canvasPadding,
  centredScroll,
  fitScale,
  MAX_SCALE,
  MIN_SCALE,
  scrollAfterZoom,
  scrollLength,
  spriteBounds,
  SPRITE_ROOM,
  wheelZoom,
  zoomStep,
} from "./viewport";

test("zoom buttons step through the levels, past 100%", () => {
  assert.equal(zoomStep(1, 1), 1.25);
  assert.equal(zoomStep(2, 1), 3);
  assert.equal(zoomStep(1, -1), 0.75);
  assert.equal(zoomStep(0.25, -1), MIN_SCALE);
  assert.equal(zoomStep(4, 1), MAX_SCALE);
});

test("a scale between levels steps to the neighbouring level", () => {
  assert.equal(zoomStep(1.1, 1), 1.25);
  assert.equal(zoomStep(1.1, -1), 1);
});

test("fit picks the largest zoom that shows the whole canvas, within limits", () => {
  assert.equal(fitScale({ width: 800, height: 600 }, { width: 600, height: 700 }), 0.75);
  assert.equal(fitScale({ width: 200, height: 100 }, { width: 600, height: 600 }), 3);
  assert.equal(fitScale({ width: 100, height: 100 }, { width: 900, height: 900 }), MAX_SCALE);
  assert.equal(fitScale({ width: 4000, height: 4000 }, { width: 600, height: 600 }), MIN_SCALE);
});

test("wheel zoom is proportional and stays within limits", () => {
  assert.ok(wheelZoom(1, -10) > 1);
  assert.ok(wheelZoom(1, 10) < 1);
  // A mouse-wheel notch and a big pinch are capped to the same step.
  assert.equal(wheelZoom(1, -100), wheelZoom(1, -500));
  assert.equal(wheelZoom(MAX_SCALE, -100), MAX_SCALE);
  assert.equal(wheelZoom(MIN_SCALE, 100), MIN_SCALE);
});

test("the margin is half the canvas plus 200, in canvas units", () => {
  // 800 wide: 600 canvas units of margin, so 600 px at 100%, 1200 px at 200%.
  assert.deepEqual(canvasPadding(800, 1, 1000), { before: 600, after: 600 });
  assert.deepEqual(canvasPadding(800, 2, 1000), { before: 1200, after: 1200 });
  assert.deepEqual(canvasPadding(800, 0.5, 1000), { before: 300, after: 300 });
  assert.equal(scrollLength(800, 2, { before: 1200, after: 1200 }), 4000);
});

test("a zoomed-out canvas gets more padding to stay centred", () => {
  // At 25% the canvas is 200 px and its margin 150 px; centring needs 400.
  assert.deepEqual(canvasPadding(800, 0.25, 1000), { before: 400, after: 400 });
});

test("sprites inside the margin leave the padding alone", () => {
  // Within 0..800 plus the 600-unit margin.
  const content = { min: -500, max: 1300 };
  assert.deepEqual(canvasPadding(800, 1, 1000, content), {
    before: 600,
    after: 600,
  });
});

test("the padding grows to reach a sprite past the margin, on its side", () => {
  // A sprite reaching 1000 units left of the canvas, at 200%.
  const left = canvasPadding(800, 2, 1000, { min: -1000, max: 400 });
  assert.deepEqual(left, { before: (1000 + SPRITE_ROOM) * 2, after: 1200 });
  // One reaching 900 units past the right edge (x = 1700).
  const right = canvasPadding(800, 1, 1000, { min: 0, max: 1700 });
  assert.deepEqual(right, { before: 600, after: 900 + SPRITE_ROOM });
});

test("sprite bounds cover rotated boxes, placed by their centre", () => {
  assert.equal(spriteBounds([]), null);
  const square = { position: { x: 0, y: 0 }, width: 100, height: 100 };
  assert.deepEqual(
    spriteBounds([
      { ...square, rotation: 0 },
      { ...square, position: { x: 500, y: -50 }, rotation: 0 },
    ]),
    { minX: -50, minY: -100, maxX: 550, maxY: 50 },
  );
  // Turned 90°, a 200 × 100 box is 100 wide and 200 tall.
  const turned = spriteBounds([
    { position: { x: 0, y: 0 }, width: 200, height: 100, rotation: 90 },
  ])!;
  assert.ok(Math.abs(turned.maxX - 50) < 1e-9);
  assert.ok(Math.abs(turned.maxY - 100) < 1e-9);
});

test("centring puts the canvas's middle in the middle of the view", () => {
  const pad = canvasPadding(800, 2, 1000).before;
  const scroll = centredScroll(800, 2, pad, 1000);
  // The canvas centre (x = 400) lands at the view centre (500).
  assert.equal(pad + 400 * 2 - scroll, 500);
});

test("zooming keeps the point under the anchor in place", () => {
  const before = { scale: 1, pad: canvasPadding(800, 1, 1000).before };
  const after = { scale: 2, pad: canvasPadding(800, 2, 1000).before };
  const scroll = 150;
  const anchor = 320;
  const point = (scroll + anchor - before.pad) / before.scale;
  const next = scrollAfterZoom({
    scroll,
    anchor,
    padBefore: before.pad,
    scaleBefore: before.scale,
    padAfter: after.pad,
    scaleAfter: after.scale,
  });
  assert.equal(after.pad + point * after.scale - next, anchor);
});

test("padding growing on the left keeps the view still", () => {
  // Same zoom, 300 px more padding before the canvas: scroll 300 px further.
  const next = scrollAfterZoom({
    scroll: 150,
    anchor: 500,
    padBefore: 600,
    scaleBefore: 1,
    padAfter: 900,
    scaleAfter: 1,
  });
  assert.equal(next, 450);
});
