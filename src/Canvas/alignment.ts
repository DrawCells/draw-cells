// Lining a dragged object up with the others: the snapping maths and the guide
// lines to draw, kept free of Konva so it can be unit-tested. Coordinates are
// canvas units.
import type { Box } from "./grid";

// How close, in screen pixels, an object has to come before it snaps.
export const ALIGN_DISTANCE = 6;

// Positions closer than this count as aligned (they only differ by rounding).
const EPSILON = 0.01;

// A line showing an alignment: `axis: "x"` is a vertical line at x = `at`,
// running from y = `from` to y = `to`; `axis: "y"` is the horizontal equivalent.
export interface Guide {
  axis: "x" | "y";
  at: number;
  from: number;
  to: number;
}

type Axis = Guide["axis"];

// A box's start, centre and end along an axis: left, centre and right, or top,
// middle and bottom. Boxes align start to start, centre to centre, end to end.
function stops(box: Box, axis: Axis): number[] {
  const start = axis === "x" ? box.x : box.y;
  const size = axis === "x" ? box.width : box.height;
  return [start, start + size / 2, start + size];
}

// The smallest box around all the given ones.
export function unionBox(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

// How far to move a box along an axis to line it up with the closest of the
// others, or null when none is within `distance`.
export function alignOffset(
  box: Box,
  others: Box[],
  axis: Axis,
  distance: number,
): number | null {
  const own = stops(box, axis);
  let best: number | null = null;
  for (const other of others) {
    stops(other, axis).forEach((stop, i) => {
      const offset = stop - own[i];
      if (Math.abs(offset) > distance) return;
      if (best === null || Math.abs(offset) < Math.abs(best)) best = offset;
    });
  }
  return best;
}

// How far to move a resize handle along an axis so the object lines up with the
// closest of the others, or null when that takes more than `distance`.
//
// `fixed` is the side that stays put and `moving` the side under the handle.
// `fractions` says where the object's start, centre and end sit between them
// (0 on the fixed side, 1 on the moving one); they keep their place in between
// while the object is stretched.
export function resizeOffset(
  { fixed, moving, fractions }: { fixed: number; moving: number; fractions: number[] },
  others: Box[],
  axis: Axis,
  distance: number,
): number | null {
  let best: number | null = null;
  for (const other of others) {
    stops(other, axis).forEach((target, i) => {
      const t = fractions[i];
      // On the fixed side, where the handle barely moves it.
      if (t < 0.25) return;
      const offset = fixed + (target - fixed) / t - moving;
      if (Math.abs(offset) > distance) return;
      if (best === null || Math.abs(offset) < Math.abs(best)) best = offset;
    });
  }
  return best;
}

// Where a box's start, centre and end sit between two positions, as fractions.
export function stopFractions(box: Box, axis: Axis, from: number, to: number): number[] {
  return stops(box, axis).map((stop) => (stop - from) / (to - from));
}

// One guide for each line the box shares with any of the others, long enough
// to span every object on it.
export function alignmentGuides(box: Box, others: Box[]): Guide[] {
  const guides: Guide[] = [];
  for (const axis of ["x", "y"] as const) {
    const cross: Axis = axis === "x" ? "y" : "x";
    for (const [i, at] of stops(box, axis).entries()) {
      const aligned = others.filter((o) => Math.abs(stops(o, axis)[i] - at) < EPSILON);
      if (aligned.length === 0) continue;
      const spans = [box, ...aligned].map((b) => stops(b, cross));
      guides.push({
        axis,
        at,
        from: Math.min(...spans.map((s) => s[0])),
        to: Math.max(...spans.map((s) => s[2])),
      });
    }
  }
  return guides;
}
