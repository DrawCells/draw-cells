import { RefObject } from "react";
import { useDrop, XYCoord } from "react-dnd";
import { useDispatch } from "react-redux";
import { addSprite } from "../../Frames/actions";

// Creates a sprite, text box or arrow where an item from the sprites sidebar
// is dropped on the canvas. Attach the returned connector to the drop area.
export function useSidebarDrop(stageRef: RefObject<any>) {
  const dispatch = useDispatch();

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

  function createText(pos: XYCoord) {
    dispatch(
      addSprite({
        kind: "text",
        text: "Text",
        fontSize: 24,
        fontFamily: "Arial",
        fill: "#000000",
        align: "left",
        position: pos,
        width: 200,
        height: 50,
        rotation: 0,
      }),
    );
  }

  function createArrow(pos: XYCoord) {
    dispatch(
      addSprite({
        kind: "arrow",
        stroke: "#000000",
        position: pos,
        width: 120,
        height: 24,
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

  const [, drop] = useDrop({
    accept: "SPRITE",
    drop: (item: any, monitor) => {
      const pos = pointerToCanvas(monitor);
      if (!pos) return;
      if (item.type === "SIDEBAR_ARROW") {
        createArrow(pos);
      } else if (item.type === "SIDEBAR_TEXT") {
        createText(pos);
      } else if (item.type === "SIDEBAR_SPRITE") {
        createSprite(pos, item.storagePath || item.backgroundUrl, item.ratio);
      }
    },
  });

  return drop;
}
