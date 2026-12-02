// Canvas grid: spacing and the snapping maths, kept free of Konva so it can be
// unit-tested. Coordinates are canvas units, with (0, 0) at the canvas's
// top-left corner, which is where the grid starts.

export const GRID_SIZE = 20;

const STORAGE_KEY = "scillustrate:showGrid";

export function snapToGrid(value: number, size: number = GRID_SIZE): number {
  return Math.round(value / size) * size;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

// How far to move a box so its top-left corner lands on the nearest grid
// intersection. A box, not a centre point, so the edges of objects line up
// with grid lines whatever their size.
export function snapBoxOffset(
  box: Box,
  size: number = GRID_SIZE,
): { dx: number; dy: number } {
  return {
    dx: snapToGrid(box.x, size) - box.x,
    dy: snapToGrid(box.y, size) - box.y,
  };
}

// Positions of the grid lines inside a canvas of the given size, edges left
// out: the canvas border already draws them.
export function gridLines(length: number, size: number = GRID_SIZE): number[] {
  const lines: number[] = [];
  for (let p = size; p < length; p += size) lines.push(p);
  return lines;
}

// The grid toggle is a per-browser preference, not part of the presentation.
export function loadShowGrid(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveShowGrid(show: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, show ? "1" : "0");
  } catch {
    // Private mode or storage disabled: the toggle still works for this visit.
  }
}
