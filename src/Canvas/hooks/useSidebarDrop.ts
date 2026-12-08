import { RefObject } from "react";
import { useDrop, XYCoord } from "react-dnd";
import { useDispatch, useStore } from "react-redux";
import { addSprite, setCurrentFrameBackground } from "../../Frames/actions";
import { frameBackground, imageBackground } from "../../Frames/background";
import {
  BACKGROUND_DRAG_TYPE,
  BackgroundDragItem,
} from "../../Sidebars/components/BackgroundTile";
import State from "../../stateInterface";

// Handles what the left panel drops on the canvas: an illustration becomes a
// sprite under the pointer, and a background becomes the current frame's.
// Attach `drop` to the drop area; `backgroundDrag` says whether a background
// is being dragged (`active`) and is over the canvas (`over`).
export function useSidebarDrop(stageRef: RefObject<any>) {
  const dispatch = useDispatch();
  const store = useStore<State>();

  function createSprite(pos: XYCoord, backgroundUrl: string, ratio: number) {
    // ratio = naturalWidth / naturalHeight. Pin the shorter side to a base
    // size and let the longer side grow, so wide images get a wider width
    // (rather than a tiny height) just as tall images get a taller height.
    const BASE = 50;
    const r = ratio || 1;
    dispatch(
      addSprite({
        position: pos,
        backgroundUrl,
        width: r >= 1 ? BASE * r : BASE,
        height: r >= 1 ? BASE : BASE / r,
        rotation: 0,
      }),
    );
  }

  // Maps the current pointer position to canvas coordinates via the Konva
  // stage, so a dropped item lands exactly under the cursor regardless of
  // scroll, zoom, or stage offset.
  function pointerToCanvas(monitor: any): XYCoord | null {
    const stage = stageRef.current;
    const client = monitor.getClientOffset();
    if (!stage || !client) return null;
    stage.setPointersPositions({ clientX: client.x, clientY: client.y });
    return stage.getRelativePointerPosition();
  }

  const [backgroundDrag, drop] = useDrop({
    accept: ["SPRITE", BACKGROUND_DRAG_TYPE],
    collect: (monitor) => {
      const active = monitor.getItemType() === BACKGROUND_DRAG_TYPE;
      return { active, over: active && monitor.isOver() };
    },
    drop: (item: any, monitor) => {
      if (monitor.getItemType() === BACKGROUND_DRAG_TYPE) {
        const current = frameBackground(store.getState().frames.currentFrame);
        const { path } = item as BackgroundDragItem;
        dispatch(setCurrentFrameBackground(imageBackground(path, current)));
        return;
      }
      const pos = pointerToCanvas(monitor);
      if (!pos) return;
      if (item.type === "SIDEBAR_SPRITE") {
        createSprite(pos, item.storagePath || item.backgroundUrl, item.ratio);
      }
    },
  });

  return { drop, backgroundDrag };
}
