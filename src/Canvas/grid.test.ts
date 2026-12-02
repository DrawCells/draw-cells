import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_GRID_SETTINGS,
  fitScale,
  gridLines,
  parseGridSettings,
  snapBoxOffset,
  snapToGrid,
  zoomStep,
} from "./grid";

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

test("stored grid settings are read back", () => {
  assert.deepEqual(parseGridSettings('{"show":true,"size":40,"snap":false}'), {
    show: true,
    size: 40,
    snap: false,
  });
});

test("missing or broken grid settings fall back to the defaults", () => {
  assert.deepEqual(parseGridSettings(null), DEFAULT_GRID_SETTINGS);
  assert.deepEqual(parseGridSettings("not json"), DEFAULT_GRID_SETTINGS);
  assert.deepEqual(parseGridSettings('{"show":true,"size":7}'), {
    show: true,
    size: 20,
    snap: true,
  });
});

test("zoom steps land on whole tens of percent within 50–100%", () => {
  assert.equal(zoomStep(0.8, 1), 0.9);
  assert.equal(zoomStep(0.83, 1), 0.9);
  assert.equal(zoomStep(0.83, -1), 0.8);
  assert.equal(zoomStep(0.8, -1), 0.7);
  assert.equal(zoomStep(1, 1), 1);
  assert.equal(zoomStep(0.5, -1), 0.5);
});

test("fit picks the largest zoom that shows the whole canvas, within limits", () => {
  assert.equal(fitScale({ width: 800, height: 600 }, { width: 1000, height: 700 }), 1);
  assert.equal(fitScale({ width: 800, height: 600 }, { width: 600, height: 700 }), 0.75);
  assert.equal(fitScale({ width: 2000, height: 2000 }, { width: 600, height: 600 }), 0.5);
});
