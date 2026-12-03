import { RefObject } from "react";
import { useSelector } from "react-redux";
import State from "../../stateInterface";
import { snapBoxOffset, snapToGrid } from "../grid";

type Point = { x: number; y: number };

// Snapping to the grid while it shows (and snapping is on). Holding
// Alt/Option moves freely.
//
// - `onDragMove`: a dragged object's top-left corner (of its on-screen
//   bounds, so rotated objects work too) jumps to the nearest intersection.
// - `snapAnchor`: the transformer's `anchorDragBoundFunc`, so resize handles
//   snap the same way. Konva hands them over in stage pixels, so they are
//   mapped into canvas units and back. Rotation is left alone.
export function useGridSnapping(trRef: RefObject<any>) {
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);
  const gridSnap = useSelector((state: State) => state.canvas.gridSnap);
  const active = showGrid && gridSnap;

  const onDragMove = (e: any) => {
    if (!active || e.evt?.altKey) return;
    const node = e.target;
    const box = node.getClientRect({
      relativeTo: node.getLayer(),
      skipShadow: true,
      skipStroke: true,
    });
    const { dx, dy } = snapBoxOffset(box, gridSize);
    if (dx || dy) node.position({ x: node.x() + dx, y: node.y() + dy });
  };

  const snapAnchor = (_oldPos: Point, newPos: Point, evt: MouseEvent) => {
    const tr = trRef.current;
    if (!active || evt?.altKey || !tr) return newPos;
    if (tr.getActiveAnchor() === "rotater") return newPos;
    const toScreen = tr.getLayer().getAbsoluteTransform().copy();
    const local = toScreen.copy().invert().point(newPos);
    return toScreen.point({
      x: snapToGrid(local.x, gridSize),
      y: snapToGrid(local.y, gridSize),
    });
  };

  return { onDragMove, snapAnchor };
}
