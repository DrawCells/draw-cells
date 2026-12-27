import { RefObject } from "react";
import { useDrop, XYCoord } from "react-dnd";
import { useDispatch } from "react-redux";
import { addSprite } from "../../Frames/actions";
import { PRESET_DRAG_TYPE, PresetDragItem } from "../../Sidebars/presets";
import { usePlacePreset } from "../../Sidebars/usePlacePreset";

// Handles what the left panel drops on the canvas: an illustration, a text
// style or an arrow becomes a sprite under the pointer. Attach the returned
// `drop` to the drop area.
export function useSidebarDrop(stageRef: RefObject<any>) {
  const dispatch = useDispatch();
  const placePreset = usePlacePreset();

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

  const [, drop] = useDrop({
    accept: ["SPRITE", PRESET_DRAG_TYPE],
    drop: (item: any, monitor) => {
      const pos = pointerToCanvas(monitor);
      if (!pos) return;
      if (monitor.getItemType() === PRESET_DRAG_TYPE) {
        placePreset((item as PresetDragItem).preset, pos);
        return;
      }
      if (item.type === "SIDEBAR_SPRITE") {
        createSprite(pos, item.storagePath || item.backgroundUrl, item.ratio);
      }
    },
  });

  return drop;
}
