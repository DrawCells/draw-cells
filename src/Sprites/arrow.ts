// What an arrow looks like and where it runs. The editor, playback,
// thumbnails, video export and the drag preview all draw from arrowDrawing, so
// they can't disagree. No React and no Konva here, so it is tested without a
// browser.
//
// `Sprite` is imported as a type only: the frames module pulls in Konva at
// runtime.
import type { ArrowSprite, Position, Sprite } from "../Frames/reducers/frames";

export type ArrowCap = "none" | "arrow" | "bar" | "dot";
export type ArrowDash = "solid" | "dashed" | "dotted";
export type ArrowPath = "straight" | "curved" | "elbow" | "reversible" | "cycle" | "block";

// An arrow end's place on an object: from the object's centre, in fractions of
// its width and height, turning with it. Resizing the object keeps the place.
export interface ArrowTarget {
  id: Sprite["id"];
  x: number;
  y: number;
}

// How an arrow is drawn. Everything is optional: arrows saved before these
// existed are a solid line with a filled head sized by the box's height, and
// keep that look (see `classic` below) until they're given a width.
export interface ArrowStyle {
  stroke?: string;
  strokeWidth?: number;
  startCap?: ArrowCap;
  endCap?: ArrowCap;
  dash?: ArrowDash;
  path?: ArrowPath;
  // How far a curved arrow bows out at its middle, as a fraction of its
  // length: to the left of the way it points when positive (up, when it points
  // right), to the right when negative. Half its length is a half circle.
  bend?: number;
  // How far a curved arrow's middle is from halfway between its ends, along
  // the way it points, as a fraction of its length: towards its end when
  // positive.
  lean?: number;
  // Where an elbow's middle stretch is. Until it's set, halfway between the
  // ends.
  elbow?: ArrowElbow;
}

// An elbow leaves its start along `axis`, for `at` canvas units (to the left or
// up when negative), then crosses over and carries on along the axis to its
// end. A distance rather than a fraction, so that the end's first stretch keeps
// its length when the other end moves.
export interface ArrowElbow {
  axis: "x" | "y";
  at: number;
}

// The middle of a curved arrow's line, as its bend and lean.
export interface ArrowBow {
  bend: number;
  lean: number;
}

export const DEFAULT_ARROW_COLOR = "#000000";
// A new arrow's box height. Arrows that run between two points only use it for
// their old look; a cycle's or block arrow's height is its own.
export const ARROW_HEIGHT = 24;
export const DEFAULT_ARROW_LENGTH = 120;
// Shorter than this, an arrow has no clear direction and is hard to pick up.
export const MIN_ARROW_LENGTH = 8;

export const arrowPath = (s: ArrowStyle): ArrowPath => s.path ?? "straight";
export const arrowStartCap = (s: ArrowStyle): ArrowCap => s.startCap ?? "none";
export const arrowEndCap = (s: ArrowStyle): ArrowCap => s.endCap ?? "arrow";
export const arrowDash = (s: ArrowStyle): ArrowDash => s.dash ?? "solid";
// How much the arrow bends as it's drawn: a straight one not at all.
export const DEFAULT_BEND = 0.225;
// The furthest the middle goes, either way.
export const MAX_BOW = 1;
export const arrowBow = (s: ArrowStyle): ArrowBow =>
  arrowPath(s) === "curved" ? { bend: s.bend ?? DEFAULT_BEND, lean: s.lean ?? 0 } : { bend: 0, lean: 0 };
// Whether the arrow can be bent by its middle, which turns a straight one into
// a curve.
export const isBendable = (s: ArrowStyle): boolean => {
  const path = arrowPath(s);
  return path === "straight" || path === "curved";
};
export const arrowStrokeWidth = (s: ArrowStyle & { height: number }): number =>
  s.strokeWidth ?? Math.max(2, s.height * 0.18);

// Connectors run from one point to another, so they're edited by their ends
// and can be connected to objects. Cycles and block arrows are boxes, resized
// and turned like an illustration.
export const isConnector = (s: ArrowStyle): boolean => {
  const path = arrowPath(s);
  return path !== "cycle" && path !== "block";
};

// Whether the arrow's ends can be chosen. The others have heads of their own.
export const hasCaps = (s: ArrowStyle): boolean => {
  const path = arrowPath(s);
  return path !== "reversible" && path !== "block";
};

export interface ArrowPart {
  // An SVG path, for an SVG element or a canvas Path2D.
  d: string;
  // Missing on parts that are only filled.
  strokeWidth?: number;
  dash?: number[];
  fill?: string;
  // Old arrows have square corners and line ends.
  square?: boolean;
}

export interface ArrowDrawing {
  color: string;
  parts: ArrowPart[];
  // The box around the arrow, in the same coordinates as the parts: from the
  // top-left corner of the sprite's own box, before it is turned.
  bounds: { x: number; y: number; width: number; height: number };
}

const n = (v: number) => Math.round(v * 1000) / 1000;
const pt = (p: Position) => `${n(p.x)} ${n(p.y)}`;

// The colour mixed into white, for a block arrow's inside.
function tint(hex: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return "#FFFFFF";
  const channels = [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16));
  return `#${channels.map((c) => Math.round(255 - (255 - c) * 0.125).toString(16).padStart(2, "0")).join("")}`;
}

// How the line itself is stroked. Dots are heavier than a solid line of the
// same width, or they'd be too faint to see: 3.5 across at the default of 2.
function lineStroke(dash: ArrowDash, width: number): Pick<ArrowPart, "strokeWidth" | "dash"> {
  if (dash === "dashed") return { strokeWidth: width, dash: [width * 2.5, width * 2.5] };
  if (dash === "dotted") {
    const dot = width * 1.5 + 0.5;
    // Round line ends make a dot of each near-empty dash.
    return { strokeWidth: dot, dash: [0.1, dot * 2] };
  }
  return { strokeWidth: width };
}

// An end of the line: where it is and which way it points (radians).
interface End {
  at: Position;
  angle: number;
}

// A point given relative to an end, with +x the way it points.
const fromEnd = ({ at, angle }: End, x: number, y: number): Position => ({
  x: at.x + x * Math.cos(angle) - y * Math.sin(angle),
  y: at.y + x * Math.sin(angle) + y * Math.cos(angle),
});

const angleBetween = (a: Position, b: Position) => Math.atan2(b.y - a.y, b.x - a.x);

// The line of an arrow with caps, its two ends, and the points it reaches.
interface Line {
  d: string;
  start: End;
  end: End;
  reach: Position[];
}

function lineOf(path: ArrowPath, width: number, height: number, rotation: number, { bend, lean }: ArrowBow, elbow: ArrowElbow): Line {
  const mid = height / 2;
  const start = { x: 0, y: mid };
  const end = { x: width, y: mid };

  if (path === "curved") {
    // A circle's arc, as near as one curve gets to it. Leaning shifts both
    // of its control points, so the middle moves by three quarters of that.
    const lift = (width * bend * 4) / 3;
    const inset = (width * (1 - 4 * bend * bend)) / 3;
    const shift = (width * lean * 4) / 3;
    const c1 = { x: inset + shift, y: mid - lift };
    const c2 = { x: width - inset + shift, y: mid - lift };
    const on = (t: number, a: number, b: number, c: number, d: number) =>
      (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
    return {
      d: `M${pt(start)} C${pt(c1)} ${pt(c2)} ${pt(end)}`,
      start: { at: start, angle: angleBetween(c1, start) },
      end: { at: end, angle: angleBetween(c2, end) },
      // Past a half circle it's wider than the distance between its ends.
      reach: Array.from({ length: 21 }, (_, i) => ({
        x: on(i / 20, start.x, c1.x, c2.x, end.x),
        y: on(i / 20, start.y, c1.y, c2.y, end.y),
      })),
    };
  }

  if (path === "elbow") {
    // The corners are square to the canvas whatever the arrow's angle, so
    // they're worked out along the canvas's axes and turned back into the box.
    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = width * cos;
    const dy = width * sin;
    const local = (x: number, y: number) => ({ x: x * cos + y * sin, y: mid - x * sin + y * cos });
    const sideways = elbow.axis === "x";
    const c1 = sideways ? local(elbow.at, 0) : local(0, elbow.at);
    const c2 = sideways ? local(elbow.at, dy) : local(dx, elbow.at);
    // With a corner on an end, the next stretch of the line says where it points.
    const onEnd = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;
    return {
      d: `M${pt(start)} L${pt(c1)} L${pt(c2)} L${pt(end)}`,
      start: { at: start, angle: angleBetween(onEnd(c1, start) ? c2 : c1, start) },
      end: { at: end, angle: angleBetween(onEnd(c2, end) ? c1 : c2, end) },
      reach: [start, c1, c2, end],
    };
  }

  if (path === "cycle") {
    // Clockwise round the box, open at the top.
    const rx = width / 2;
    const ry = height / 2;
    const from = (-40 * Math.PI) / 180;
    const to = (215 * Math.PI) / 180;
    const on = (a: number) => ({ x: rx + rx * Math.cos(a), y: ry + ry * Math.sin(a) });
    const along = (a: number) => Math.atan2(ry * Math.cos(a), -rx * Math.sin(a));
    return {
      d: `M${pt(on(from))} A${n(rx)} ${n(ry)} 0 1 1 ${pt(on(to))}`,
      start: { at: on(from), angle: along(from) + Math.PI },
      end: { at: on(to), angle: along(to) },
      reach: [{ x: 0, y: 0 }, { x: width, y: height }],
    };
  }

  return {
    d: `M${pt(start)} L${pt(end)}`,
    start: { at: start, angle: Math.PI },
    end: { at: end, angle: 0 },
    reach: [start, end],
  };
}

function boundsOf(points: Position[], minHeight: number) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const width = Math.max(...xs) - x;
  let y = Math.min(...ys);
  let height = Math.max(...ys) - y;
  // A bare level line still has a thickness to get hold of.
  if (height < minHeight) {
    y -= (minHeight - height) / 2;
    height = minHeight;
  }
  return { x, y, width, height };
}

/** Everything to draw for an arrow, in its own box's coordinates. */
export function arrowDrawing(
  s: ArrowStyle & { width: number; height: number; rotation: number },
): ArrowDrawing {
  const color = s.stroke || DEFAULT_ARROW_COLOR;
  const { width, height } = s;
  const path = arrowPath(s);
  const w = arrowStrokeWidth(s);
  const stroke = lineStroke(arrowDash(s), w);

  if (path === "block") {
    const head = Math.min(width * 0.5, height * 0.8);
    const shaft = height * 0.215;
    const mid = height / 2;
    const neck = width - head;
    const outline = [
      { x: 0, y: mid - shaft },
      { x: neck, y: mid - shaft },
      { x: neck, y: 0 },
      { x: width, y: mid },
      { x: neck, y: height },
      { x: neck, y: mid + shaft },
      { x: 0, y: mid + shaft },
    ];
    return {
      color,
      parts: [{ d: `M${outline.map(pt).join(" L")} Z`, ...stroke, fill: tint(color) }],
      bounds: { x: 0, y: 0, width, height },
    };
  }

  // Heads grow with the line: 9 by 12 at the default width of 2.
  const headLength = Math.min(5 + 2 * w, width / 2);
  const headHalf = (headLength * 2) / 3;

  if (path === "reversible") {
    // One line each way, each with the outer half of a head.
    const mid = height / 2;
    const gap = 1 + 2 * w;
    const top = mid - gap;
    const bottom = mid + gap;
    const barbs = [
      { x: width - headLength, y: top - headHalf },
      { x: headLength, y: bottom + headHalf },
    ];
    return {
      color,
      parts: [
        { d: `M0 ${n(top)} L${n(width)} ${n(top)} M${n(width)} ${n(bottom)} L0 ${n(bottom)}`, ...stroke },
        { d: `M${pt(barbs[0])} L${n(width)} ${n(top)} M${pt(barbs[1])} L0 ${n(bottom)}`, strokeWidth: w },
      ],
      bounds: boundsOf([{ x: 0, y: mid }, { x: width, y: mid }, ...barbs], w),
    };
  }

  const line = lineOf(path, width, height, s.rotation, arrowBow(s), arrowElbow(s));
  const classic = s.strokeWidth === undefined;
  const heads: ArrowPart[] = [];
  const reach = [...line.reach];
  for (const [cap, end] of [
    [arrowStartCap(s), line.start],
    [arrowEndCap(s), line.end],
  ] as const) {
    if (cap === "arrow" && classic) {
      const length = Math.min(width * 0.5, height);
      const corners = [fromEnd(end, -length, -height / 2), fromEnd(end, -length, height / 2)];
      heads.push({ d: `M${pt(corners[0])} L${pt(end.at)} L${pt(corners[1])} Z`, strokeWidth: w, fill: color, square: true });
      reach.push(...corners);
    } else if (cap === "arrow") {
      const corners = [fromEnd(end, -headLength, -headHalf), fromEnd(end, -headLength, headHalf)];
      heads.push({ d: `M${pt(corners[0])} L${pt(end.at)} L${pt(corners[1])}`, strokeWidth: w });
      reach.push(...corners);
    } else if (cap === "bar") {
      const half = 4 + 2 * w;
      const corners = [fromEnd(end, 0, -half), fromEnd(end, 0, half)];
      heads.push({ d: `M${pt(corners[0])} L${pt(corners[1])}`, strokeWidth: w + 1 });
      reach.push(...corners);
    } else if (cap === "dot") {
      const r = 1.5 + w;
      const left = fromEnd(end, -r, 0);
      const right = fromEnd(end, r, 0);
      heads.push({ d: `M${pt(left)} A${n(r)} ${n(r)} 0 1 1 ${pt(right)} A${n(r)} ${n(r)} 0 1 1 ${pt(left)} Z`, fill: color });
      reach.push(fromEnd(end, 0, -r), fromEnd(end, 0, r));
    }
  }

  const parts: ArrowPart[] = [{ d: line.d, ...stroke, square: classic && arrowDash(s) !== "dotted" }, ...heads];
  return {
    color,
    parts: joined(parts),
    // A cycle is resized by its box, so its heads don't count.
    bounds: path === "cycle" ? { x: 0, y: 0, width, height } : boundsOf(reach, w),
  };
}

// Parts drawn alike become one path, stroked once: where separate strokes
// overlap, a see-through arrow would show darker patches.
function joined(parts: ArrowPart[]): ArrowPart[] {
  const out: ArrowPart[] = [];
  for (const part of parts) {
    const same = out.find(
      (o) =>
        !o.fill && !part.fill && !o.dash && !part.dash &&
        o.strokeWidth === part.strokeWidth && !!o.square === !!part.square,
    );
    if (same) same.d += ` ${part.d}`;
    else out.push({ ...part });
  }
  return out;
}

// ── Ends ────────────────────────────────────────────────────────────────────

type Box = Pick<Sprite, "position" | "width" | "height" | "rotation">;

// The box an arrow needs to run from `start` to `end`: centred between them,
// as long as the distance between them, and turned to their angle.
export function arrowFromPoints(start: Position, end: Position, height = ARROW_HEIGHT) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return {
    position: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
    width: Math.hypot(dx, dy),
    height,
    rotation: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

// Where a connector starts and ends on the canvas.
export function arrowEnds({ position, width, rotation }: Pick<Box, "position" | "width" | "rotation">) {
  const rad = (rotation * Math.PI) / 180;
  const x = (Math.cos(rad) * width) / 2;
  const y = (Math.sin(rad) * width) / 2;
  return {
    start: { x: position.x - x, y: position.y - y },
    end: { x: position.x + x, y: position.y + y },
  };
}

type Placed = Pick<Box, "position" | "width" | "rotation">;

// How far an arrow's end is from its start, along the canvas's axes.
const spanOf = ({ width, rotation }: Pick<Placed, "width" | "rotation">): Position => turned({ x: width, y: 0 }, rotation);

// An arrow's elbow. By default it leaves along the longer side of the box
// between its ends, so neither gets a stub, and crosses over halfway.
export function arrowElbow(s: ArrowStyle & Pick<Placed, "width" | "rotation">): ArrowElbow {
  if (s.elbow) return s.elbow;
  const span = spanOf(s);
  const axis = Math.abs(span.x) >= Math.abs(span.y) ? "x" : "y";
  return { axis, at: span[axis] / 2 };
}

// The elbow with its middle stretch at a place on the canvas, along its axis.
export const elbowThrough = (placed: Placed, axis: ArrowElbow["axis"], place: number): ArrowElbow => ({
  axis,
  at: place - arrowEnds(placed).start[axis],
});

// The elbow of an arrow that's been resized, turned, or carried along by the
// objects it connects. Between the ends its middle stays in proportion; out
// past one of them it stays as far out.
export function fitElbow(
  { axis, at }: ArrowElbow,
  before: Pick<Placed, "width" | "rotation">,
  after: Pick<Placed, "width" | "rotation">,
): ArrowElbow {
  const from = spanOf(before)[axis];
  const to = spanOf(after)[axis];
  if (Math.abs(from) < 0.01) return { axis, at: Math.abs(at) < 0.01 ? to / 2 : at };
  const part = at / from;
  const turn = from * to < 0 ? -1 : 1;
  if (part < 0) return { axis, at: at * turn };
  if (part > 1) return { axis, at: to + (at - from) * turn };
  return { axis, at: part * to };
}

// The elbow after one end is moved by hand. Its middle stays where it is on the
// canvas, so the stretch at the other end keeps its length, until the end goes
// past it.
export function elbowWithEndMoved(elbow: ArrowElbow, before: Placed, after: Placed): ArrowElbow {
  const { axis } = elbow;
  const place = elbowMiddle(before, elbow)[axis];
  const isBetween = (placed: Placed) => {
    const { start, end } = arrowEnds(placed);
    return place >= Math.min(start[axis], end[axis]) - 0.01 && place <= Math.max(start[axis], end[axis]) + 0.01;
  };
  return isBetween(before) && !isBetween(after)
    ? fitElbow(elbow, before, after)
    : elbowThrough(after, axis, place);
}

// The middle of an elbow's middle stretch on the canvas.
export function elbowMiddle(placed: Placed, { axis, at }: ArrowElbow): Position {
  return { ...placed.position, [axis]: arrowEnds(placed).start[axis] + at };
}

// Whether an elbow has a middle stretch to take hold of: not when it's shorter
// than `room`, unless it sticks out past the ends.
export function hasElbowRoom(placed: Placed, { axis, at }: ArrowElbow, room: number): boolean {
  const span = spanOf(placed);
  const along = span[axis];
  return Math.abs(span[axis === "x" ? "y" : "x"]) >= room || Math.min(0, along) > at || Math.max(0, along) < at;
}

// The middle of a straight or curved arrow's line on the canvas.
export function arrowMiddle({ position, width, rotation }: Placed, { bend, lean }: ArrowBow): Position {
  const offset = turned({ x: lean * width, y: -bend * width }, rotation);
  return { x: position.x + offset.x, y: position.y + offset.y };
}

// The bow that brings the arrow's middle to a canvas point, or as near as it gets.
export function bowTowards({ position, width, rotation }: Placed, point: Position): ArrowBow {
  const local = turned({ x: point.x - position.x, y: point.y - position.y }, -rotation);
  const limit = (v: number) => Math.min(MAX_BOW, Math.max(-MAX_BOW, v));
  return { bend: limit(-local.y / width), lean: limit(local.x / width) };
}

// ── Connections ─────────────────────────────────────────────────────────────

const turned = (p: Position, degrees: number): Position => {
  const rad = (degrees * Math.PI) / 180;
  return {
    x: p.x * Math.cos(rad) - p.y * Math.sin(rad),
    y: p.x * Math.sin(rad) + p.y * Math.cos(rad),
  };
};

// The canvas point as a place on the object, or null when it's outside it.
export function targetAt(object: Sprite, point: Position): ArrowTarget | null {
  if (!(object.width > 0 && object.height > 0)) return null;
  const local = turned(
    { x: point.x - object.position.x, y: point.y - object.position.y },
    -object.rotation,
  );
  const x = local.x / object.width;
  const y = local.y / object.height;
  return Math.abs(x) <= 0.5 && Math.abs(y) <= 0.5 ? { id: object.id, x, y } : null;
}

function targetPoint(object: Box, target: ArrowTarget): Position {
  const offset = turned({ x: target.x * object.width, y: target.y * object.height }, object.rotation);
  return { x: object.position.x + offset.x, y: object.position.y + offset.y };
}

const isArrow = (s: Sprite): s is ArrowSprite => s.kind === "arrow";

/**
 * The sprites with every connected arrow's ends back on their objects. An end
 * whose object isn't among the sprites stays where it is. Sprites that don't
 * change are the same objects, as is the array when none do.
 */
export function followTargets(sprites: Sprite[]): Sprite[] {
  if (!sprites.some((s) => isArrow(s) && (s.startTarget || s.endTarget))) return sprites;
  const byId = new Map(sprites.map((s) => [s.id.toString(), s]));
  let changed = false;

  const next = sprites.map((s) => {
    if (!isArrow(s) || !isConnector(s)) return s;
    const place = (target: ArrowTarget | undefined, free: Position) => {
      const object = target && byId.get(target.id.toString());
      return object ? targetPoint(object, target) : free;
    };
    const now = arrowEnds(s);
    const start = place(s.startTarget, now.start);
    const end = place(s.endTarget, now.end);
    const moved = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y) > 0.01;
    if (!moved(start, now.start) && !moved(end, now.end)) return s;
    // Two objects on top of each other leave the arrow no length to have.
    if (Math.hypot(end.x - start.x, end.y - start.y) < 1) return s;
    changed = true;
    const placed = arrowFromPoints(start, end, s.height);
    const elbow = s.elbow && fitElbow(s.elbow, s, placed);
    return { ...s, ...placed, ...(elbow ? { elbow } : {}) };
  });
  return changed ? next : sprites;
}
