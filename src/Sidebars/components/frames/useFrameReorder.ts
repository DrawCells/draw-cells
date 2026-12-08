import { RefObject } from "react";
import { useDrag, useDrop } from "react-dnd";
import { useDispatch } from "react-redux";
import { reorderFrames } from "../../../Frames/actions";
import { FRAME_DRAG_TYPE } from "./constants";

// Makes the element in `ref` a frame that can be dragged along the strip; the
// frames reorder as it passes over the others. Returns whether it's the one
// being dragged.
export function useFrameReorder(
  ref: RefObject<HTMLElement | null>,
  index: number,
  enabled: boolean,
): boolean {
  const dispatch = useDispatch();

  const [{ isDragging }, drag] = useDrag({
    type: FRAME_DRAG_TYPE,
    item: { index },
    canDrag: enabled,
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  });
  const [, drop] = useDrop<{ index: number }, void, unknown>({
    accept: FRAME_DRAG_TYPE,
    hover(item) {
      if (item.index === index) return;
      dispatch(reorderFrames(item.index, index));
      item.index = index;
    },
  });
  drag(drop(ref));

  return isDragging;
}
