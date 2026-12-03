// Canvas grid: spacing and the snapping maths, kept free of Konva so it can be
// unit-tested. Coordinates are canvas units, with (0, 0) at the canvas's
// top-left corner, which is where the grid starts.

// Spacing choices offered in the canvas's view controls, in canvas units.
export const GRID_SIZES = [10, 20, 40];
export const DEFAULT_GRID_SIZE = 20;

const STORAGE_KEY = "scillustrate:grid";

export function snapToGrid(value: number, size: number = DEFAULT_GRID_SIZE): number {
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
  size: number = DEFAULT_GRID_SIZE,
): { dx: number; dy: number } {
  return {
    dx: snapToGrid(box.x, size) - box.x,
    dy: snapToGrid(box.y, size) - box.y,
  };
}

// Positions of the grid lines inside a canvas of the given size, edges left
// out: the canvas border already draws them.
export function gridLines(length: number, size: number = DEFAULT_GRID_SIZE): number[] {
  const lines: number[] = [];
  for (let p = size; p < length; p += size) lines.push(p);
  return lines;
}

export interface GridSettings {
  show: boolean;
  size: number;
  // Objects snap only while the grid shows; this lets it show without snapping.
  snap: boolean;
}

export const DEFAULT_GRID_SETTINGS: GridSettings = {
  show: false,
  size: DEFAULT_GRID_SIZE,
  snap: true,
};

// Reads stored settings, falling back field by field so a stale or hand-edited
// value can't put an unsupported size on the canvas.
export function parseGridSettings(raw: string | null): GridSettings {
  try {
    const parsed = JSON.parse(raw ?? "{}");
    return {
      show: parsed?.show === true,
      size: GRID_SIZES.includes(parsed?.size) ? parsed.size : DEFAULT_GRID_SIZE,
      snap: parsed?.snap !== false,
    };
  } catch {
    return DEFAULT_GRID_SETTINGS;
  }
}

// The grid is a per-browser preference, not part of the presentation.
export function loadGridSettings(): GridSettings {
  try {
    return parseGridSettings(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_GRID_SETTINGS;
  }
}

export function saveGridSettings(settings: GridSettings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode or storage disabled: the settings still apply this visit.
  }
}

// Zoom limits, kept from the Cmd+scroll zoom: past 100% the canvas outgrows
// the stage around it.
export const MIN_SCALE = 0.5;
export const MAX_SCALE = 1;

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

// The zoom buttons move to the next whole ten percent in that direction, so a
// Cmd+scroll zoom of 83% steps to 90% or 80% rather than 93% or 73%.
export function zoomStep(scale: number, direction: 1 | -1): number {
  const tenths = scale * 10;
  const next =
    direction > 0
      ? Math.floor(tenths + 1e-6) + 1
      : Math.ceil(tenths - 1e-6) - 1;
  return clampScale(next / 10);
}

// The largest zoom at which the whole canvas fits the visible area.
export function fitScale(
  canvas: { width: number; height: number },
  visible: { width: number; height: number },
): number {
  return clampScale(
    Math.min(visible.width / canvas.width, visible.height / canvas.height),
  );
}
