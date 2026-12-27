import type { NewSprite } from "../Frames/actions";

type Point = { x: number; y: number };

// A new arrow's thickness (its box height), and its length.
export const ARROW_HEIGHT = 24;
export const DEFAULT_ARROW_LENGTH = 120;

// The box an arrow sprite needs to run from `start` to `end`. Arrow sprites are
// a horizontal arrow across their box, rotated about its centre (see
// arrowGeometry), so the box is centred between the points, as long as the
// distance between them, and turned to their angle.
export function arrowFromPoints(start: Point, end: Point, height = ARROW_HEIGHT) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return {
    position: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
    width: Math.hypot(dx, dy),
    height,
    rotation: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

export function newArrowSprite(start: Point, end: Point): NewSprite {
  return { kind: "arrow", stroke: "#000000", ...arrowFromPoints(start, end) };
}
