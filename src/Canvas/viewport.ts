// Zoom and scroll maths for the editor canvas, kept free of Konva and the DOM
// so it can be unit-tested.
//
// Layout: the scroll container holds a "large container" sized to the zoomed
// canvas plus padding on every side. The Konva stage is only as big as the
// visible area and stays pinned in view; scrolling moves what it draws. A
// canvas point p (canvas units) therefore appears at
//   pad + p * scale - scroll
// pixels from the visible area's edge, on each axis.

export const MIN_SCALE = 0.25;
export const MAX_SCALE = 4;

// The levels the zoom buttons step through.
export const ZOOM_LEVELS = [0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4];

// Grey space kept around the canvas, in canvas units, so it scales with the
// zoom: half the canvas plus 200 on each side, as before zoom went past 100%.
// Sprites parked there (half shown, or waiting to slide in) stay reachable at
// any zoom.
export const MARGIN_EXTRA = 200;

export const canvasMargin = (canvasLength: number) =>
  canvasLength / 2 + MARGIN_EXTRA;

const EPSILON = 1e-6;

export const clampScale = (s: number) =>
  Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

// The next zoom level past the current scale in that direction. A scale
// between levels (after a pinch or Cmd+scroll) goes to the neighbouring one.
export function zoomStep(scale: number, direction: 1 | -1): number {
  if (direction > 0) {
    return ZOOM_LEVELS.find((l) => l > scale + EPSILON) ?? MAX_SCALE;
  }
  return [...ZOOM_LEVELS].reverse().find((l) => l < scale - EPSILON) ?? MIN_SCALE;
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

// Cmd+scroll and trackpad pinch: a smooth, proportional zoom. Mouse wheels
// send large deltas (about 100 per notch, or 3 lines in Firefox), pinches
// small ones, so deltas are capped to keep one notch to about a 20% step.
export function wheelZoom(scale: number, deltaY: number, deltaMode = 0): number {
  const pixels = deltaMode === 1 ? deltaY * 33 : deltaY;
  const capped = Math.max(-50, Math.min(50, pixels));
  return clampScale(scale * Math.exp(-capped * 0.005));
}

// Padding before the canvas on one axis, in screen pixels: the zoomed margin,
// or more when that is needed to centre the canvas in the visible area.
export function canvasPadding(
  canvasLength: number,
  scale: number,
  viewLength: number,
): number {
  return Math.max(
    canvasMargin(canvasLength) * scale,
    (viewLength - canvasLength * scale) / 2,
  );
}

// Size of the scrollable area on one axis.
export function scrollLength(
  canvasLength: number,
  scale: number,
  padding: number,
): number {
  return canvasLength * scale + 2 * padding;
}

// The scroll position that puts the canvas's centre in the middle of the view.
export function centredScroll(
  canvasLength: number,
  scale: number,
  padding: number,
  viewLength: number,
): number {
  return padding + (canvasLength * scale) / 2 - viewLength / 2;
}

// After a zoom, the scroll position that keeps the canvas point under
// `anchor` (pixels from the view's edge) where it was.
export function scrollAfterZoom(z: {
  scroll: number;
  anchor: number;
  padBefore: number;
  scaleBefore: number;
  padAfter: number;
  scaleAfter: number;
}): number {
  const point = (z.scroll + z.anchor - z.padBefore) / z.scaleBefore;
  return z.padAfter + point * z.scaleAfter - z.anchor;
}
