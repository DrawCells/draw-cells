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

// Room kept past the furthest sprite outside the margin, in canvas units.
export const SPRITE_ROOM = 100;

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

type Box = {
  position: { x: number; y: number };
  width: number;
  height: number;
  rotation: number;
};

// The box around every sprite, in canvas units, or null when there are none.
// Sprites are placed by their centre and rotate about it.
export function spriteBounds(sprites: Iterable<Box>): Bounds | null {
  let bounds: Bounds | null = null;
  for (const s of sprites) {
    const a = ((s.rotation || 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(a));
    const sin = Math.abs(Math.sin(a));
    const hw = (s.width * cos + s.height * sin) / 2;
    const hh = (s.width * sin + s.height * cos) / 2;
    const { x, y } = s.position;
    if (![x, y, hw, hh].every(Number.isFinite)) continue;
    bounds = bounds
      ? {
          minX: Math.min(bounds.minX, x - hw),
          minY: Math.min(bounds.minY, y - hh),
          maxX: Math.max(bounds.maxX, x + hw),
          maxY: Math.max(bounds.maxY, y + hh),
        }
      : { minX: x - hw, minY: y - hh, maxX: x + hw, maxY: y + hh };
  }
  return bounds;
}

// Padding before and after the canvas on one axis, in screen pixels: the
// zoomed margin, grown on either side to reach sprites past it (`min` and
// `max`, in canvas units), and more when needed to centre the canvas in the
// visible area.
export function canvasPadding(
  canvasLength: number,
  scale: number,
  viewLength: number,
  content?: { min: number; max: number },
): { before: number; after: number } {
  const margin = canvasMargin(canvasLength);
  const before = content ? Math.max(margin, SPRITE_ROOM - content.min) : margin;
  const after = content
    ? Math.max(margin, content.max - canvasLength + SPRITE_ROOM)
    : margin;
  const centring = (viewLength - canvasLength * scale) / 2;
  return {
    before: Math.max(before * scale, centring),
    after: Math.max(after * scale, centring),
  };
}

// Size of the scrollable area on one axis.
export function scrollLength(
  canvasLength: number,
  scale: number,
  padding: { before: number; after: number },
): number {
  return padding.before + canvasLength * scale + padding.after;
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
