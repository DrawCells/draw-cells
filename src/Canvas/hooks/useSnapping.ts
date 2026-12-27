import { RefObject, useRef } from "react";
import { useSelector } from "react-redux";
import State from "../../stateInterface";
import {
  ALIGN_DISTANCE,
  alignmentGuides,
  alignOffset,
  Guide,
  resizeOffset,
  stopFractions,
  unionBox,
} from "../alignment";
import { Box, snapBoxOffset, snapToGrid } from "../grid";

type Point = { x: number; y: number };

// A node's on-screen bounds in canvas units, so rotated objects work too.
const boxOf = (node: any) =>
  node.getClientRect({ relativeTo: node.getLayer(), skipShadow: true, skipStroke: true });

// Arrows take no part in alignment: they run between objects, so their edges
// and centres are rarely what anything should line up with.
const withoutArrows = (nodes: any[]) => nodes.filter((n) => n.attrs.spriteKind !== "arrow");

// Whether a rotation is at an angle, give or take full turns and rounding.
const isAtAngle = (rotation: number, angle: number) => {
  const turns = (rotation - angle) / 360;
  return Math.abs(turns - Math.round(turns)) * 360 < 0.01;
};

// Whether the transformer is upright, so that its handles move the left, right,
// top and bottom of what it holds. When it's turned they don't, and resizing
// doesn't align.
const isUpright = (tr: any) => isAtAngle(tr.rotation(), 0);

// The angles rotating snaps to: every multiple of 30° and of 45°.
export const ROTATION_SNAPS = Array.from({ length: 24 }, (_, i) => i * 15).filter(
  (angle) => angle % 30 === 0 || angle % 45 === 0,
);
// How close, in degrees, the rotation has to come before it snaps.
const ROTATION_SNAP_DISTANCE = 4;

// Snapping to the other objects and the canvas, and to the grid while it shows
// (and grid snapping is on). Holding Alt/Option moves freely. Arrows only snap
// to the grid, and nothing lines up with them.
//
// - `onDragMove`: the dragged selection lines up with the edges and centres of
//   the other objects and the canvas. On an axis where none is close, its
//   top-left corner jumps to the nearest grid line instead.
// - `snapAnchor`: the transformer's `anchorDragBoundFunc`, so resize handles
//   snap the same way. Konva hands them over in stage pixels, so they are
//   mapped into canvas units and back. For the rotate handle it only turns
//   Konva's own snapping to ROTATION_SNAPS on or off.
// - `guidesRef`: the alignment lines to draw meanwhile. A ref, as the canvas
//   already redraws on every move and needs no React render. `onTransform`
//   updates them after each resize step and `clearGuides` removes them.
// - `rotatingRef`: set while the rotate handle is dragged, for the angle label;
//   `snapped` when it's held at one of ROTATION_SNAPS.
export function useSnapping(
  trRef: RefObject<any>,
  shapeRefs: RefObject<Record<string, any>>,
) {
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);
  const gridSnap = useSelector((state: State) => state.canvas.gridSnap);
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);
  const gridActive = showGrid && gridSnap;

  const guidesRef = useRef<Guide[]>([]);
  const rotatingRef = useRef<{ snapped: boolean } | null>(null);
  const handledEvent = useRef<any>(null);

  // What the given nodes can line up with: every other object but arrows, and
  // the canvas.
  const boxesToAlignWith = (moving: any[]): Box[] => [
    { x: 0, y: 0, width: canvasWidth, height: canvasHeight },
    ...withoutArrows(Object.values(shapeRefs.current ?? {}).map((ref) => ref.current).filter(Boolean))
      .filter((n) => !moving.includes(n) && n.isVisible() && n.opacity() > 0)
      .map(boxOf),
  ];

  const onDragMove = (e: any) => {
    const selected: any[] = trRef.current?.nodes() ?? [];
    const dragged = selected.includes(e.target) ? selected : [e.target];
    // Konva starts the rest of a multi-selection from where the first object
    // is on its first move, so moving that one now would leave them apart.
    if (!dragged.every((n) => n.isDragging())) return;
    // It then places every object before reporting each one's move: the first
    // report snaps them all together, and the others have nothing left to do.
    if (e.evt && handledEvent.current === e.evt) return;
    handledEvent.current = e.evt;

    guidesRef.current = [];
    if (e.evt?.altKey) return;

    // Arrows dragged along with objects go where those line up.
    const objects = withoutArrows(dragged);
    const others = objects.length > 0 ? boxesToAlignWith(dragged) : [];
    const box = unionBox((objects.length > 0 ? objects : dragged).map(boxOf));
    const distance = ALIGN_DISTANCE / (e.target.getStage()?.scaleX() || 1);
    const grid = gridActive ? snapBoxOffset(box, gridSize) : { dx: 0, dy: 0 };
    const dx = alignOffset(box, others, "x", distance) ?? grid.dx;
    const dy = alignOffset(box, others, "y", distance) ?? grid.dy;

    if (dx || dy) {
      for (const n of dragged) n.position({ x: n.x() + dx, y: n.y() + dy });
    }
    guidesRef.current = alignmentGuides({ ...box, x: box.x + dx, y: box.y + dy }, others);
  };

  const clearGuides = () => {
    handledEvent.current = null;
    guidesRef.current = [];
    rotatingRef.current = null;
    trRef.current?.getLayer()?.batchDraw();
  };

  // Where a resize handle dragged to `point` (canvas units) should go to line
  // the selection up, axis by axis; null on an axis with nothing close.
  const alignAnchor = (tr: any, point: Point): { x: number | null; y: number | null } => {
    const none = { x: null, y: null };
    const nodes: any[] = tr.nodes();
    const objects = withoutArrows(nodes);
    if (objects.length === 0 || !isUpright(tr)) return none;

    const anchor: string = tr.getActiveAnchor();
    const toCanvas = tr.getLayer().getAbsoluteTransform().copy().invert();
    const start = toCanvas.point({ x: tr.x(), y: tr.y() });
    const end = toCanvas.point({ x: tr.x() + tr.width(), y: tr.y() + tr.height() });
    const width = end.x - start.x;
    const height = end.y - start.y;
    if (!(width > 0 && height > 0)) return none;

    // Which way each axis is stretched: 0 when this handle leaves it alone.
    const dirX = anchor.includes("right") ? 1 : anchor.includes("left") ? -1 : 0;
    const dirY = anchor.includes("bottom") ? 1 : anchor.includes("top") ? -1 : 0;
    const fixed = { x: dirX > 0 ? start.x : end.x, y: dirY > 0 ? start.y : end.y };
    // Pulled past the opposite side, which flips the selection.
    if (dirX && (point.x - fixed.x) * dirX <= 0) return none;
    if (dirY && (point.y - fixed.y) * dirY <= 0) return none;

    // Corners keep the proportions: Konva sizes the selection by the handle's
    // distance from the opposite corner, not by where it is on each axis.
    const isCorner = dirX !== 0 && dirY !== 0;
    const diagonal = Math.hypot(width, height);
    const reach = Math.hypot(point.x - fixed.x, point.y - fixed.y);
    const moving = isCorner
      ? {
          x: fixed.x + (dirX * reach * width) / diagonal,
          y: fixed.y + (dirY * reach * height) / diagonal,
        }
      : point;

    // The objects' bounds can sit inside the transformer's, which counts any
    // arrows selected with them.
    const box = unionBox(objects.map(boxOf));
    const others = boxesToAlignWith(nodes);
    const distance = ALIGN_DISTANCE / (tr.getStage()?.scaleX() || 1);
    const offset = (axis: "x" | "y", dir: number) => {
      if (!dir) return null;
      const current = axis === "x" ? (dir > 0 ? end.x : start.x) : dir > 0 ? end.y : start.y;
      const fractions = stopFractions(box, axis, fixed[axis], current);
      return resizeOffset(
        { fixed: fixed[axis], moving: moving[axis], fractions },
        others,
        axis,
        distance,
      );
    };
    const dx = offset("x", dirX);
    const dy = offset("y", dirY);
    if (!isCorner) {
      return {
        x: dx === null ? null : moving.x + dx,
        y: dy === null ? null : moving.y + dy,
      };
    }

    // Only one axis can be met exactly; the other follows along the diagonal.
    if (dx === null && dy === null) return none;
    const byX = dy === null || (dx !== null && Math.abs(dx) <= Math.abs(dy));
    const size = byX
      ? Math.abs(moving.x + dx! - fixed.x) / width
      : Math.abs(moving.y + dy! - fixed.y) / height;
    return { x: fixed.x + dirX * size * width, y: fixed.y + dirY * size * height };
  };

  const snapAnchor = (_oldPos: Point, newPos: Point, evt: MouseEvent) => {
    const tr = trRef.current;
    if (!tr) return newPos;
    if (tr.getActiveAnchor() === "rotater") {
      // Konva reads this right after, for the same mouse move.
      tr.rotationSnapTolerance(evt?.altKey ? 0 : ROTATION_SNAP_DISTANCE);
      return newPos;
    }
    if (evt?.altKey) return newPos;
    const toScreen = tr.getLayer().getAbsoluteTransform().copy();
    const local = toScreen.copy().invert().point(newPos);
    const aligned = alignAnchor(tr, local);
    const toGrid = (value: number) => (gridActive ? snapToGrid(value, gridSize) : value);
    return toScreen.point({
      x: aligned.x ?? toGrid(local.x),
      y: aligned.y ?? toGrid(local.y),
    });
  };

  const onTransform = (e: any) => {
    const tr = trRef.current;
    guidesRef.current = [];
    if (!tr) return;
    if (tr.getActiveAnchor() === "rotater") {
      const snapped =
        !e.evt?.altKey && ROTATION_SNAPS.some((angle) => isAtAngle(tr.rotation(), angle));
      rotatingRef.current = { snapped };
      return;
    }
    if (e.evt?.altKey || !isUpright(tr)) return;
    const nodes: any[] = tr.nodes();
    const objects = withoutArrows(nodes);
    if (objects.length === 0) return;
    guidesRef.current = alignmentGuides(unionBox(objects.map(boxOf)), boxesToAlignWith(nodes));
  };

  return { guidesRef, rotatingRef, onDragMove, snapAnchor, onTransform, clearGuides };
}
