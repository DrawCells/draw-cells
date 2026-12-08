import type { NewSprite } from "../Frames/actions";

// The canvas tool bar's tools. Select is the default; the others go back to it
// after one use (Pan stays until another tool is picked).
export type CanvasTool = "select" | "pan" | "text" | "arrow";

// Single-key shortcuts for the tools, as typed with no modifier.
export const TOOL_SHORTCUTS: Record<string, CanvasTool> = {
  v: "select",
  h: "pan",
  t: "text",
  a: "arrow",
};

type Point = { x: number; y: number };

// A new arrow's thickness (its box height), and its length when it's placed
// with a click rather than drawn.
export const ARROW_HEIGHT = 24;
export const DEFAULT_ARROW_LENGTH = 120;

const TEXT_WIDTH = 200;
const TEXT_HEIGHT = 50;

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

// Moves `end` to the nearest 45° line through `start`, keeping its distance:
// what holding Shift does while drawing an arrow.
export function constrainToAngle(start: Point, end: Point, stepDegrees = 45): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const step = (stepDegrees * Math.PI) / 180;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  // Rounded so that straight lines come out exactly straight.
  const round = (v: number) => Math.round(v * 1e6) / 1e6;
  return {
    x: round(start.x + length * Math.cos(angle)),
    y: round(start.y + length * Math.sin(angle)),
  };
}

export function newArrowSprite(start: Point, end: Point): NewSprite {
  return { kind: "arrow", stroke: "#000000", ...arrowFromPoints(start, end) };
}

// A text box whose top-left corner is at `topLeft`. Sprites are positioned by
// their centre.
export function newTextSprite(topLeft: Point): NewSprite {
  return {
    kind: "text",
    text: "Text",
    fontSize: 24,
    fontFamily: "Arial",
    fill: "#000000",
    align: "left",
    position: { x: topLeft.x + TEXT_WIDTH / 2, y: topLeft.y + TEXT_HEIGHT / 2 },
    width: TEXT_WIDTH,
    height: TEXT_HEIGHT,
    rotation: 0,
  };
}
