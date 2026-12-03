import { RefObject, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { addCurrentSprite, setCurrentSprite } from "../../Frames/actions";
import { Sprite } from "../../Frames/reducers/frames";
import State from "../../stateInterface";

const HIDDEN = { x: 0, y: 0, width: 0, height: 0, visible: false };

// Rubber-band selection: dragging from empty canvas draws a rectangle and
// selects every sprite it touches, widened to whole groups.
//
// `didDragSelect` is set when a drag ends, so the stage's click handler can
// tell the click that ends a drag-select from one that should deselect.
export function useDragSelect({
  stageRef,
  viewportRef,
}: {
  stageRef: RefObject<any>;
  viewportRef: RefObject<any>;
}) {
  const dispatch = useDispatch();
  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);

  const [selectionRect, setSelectionRect] = useState(HIDDEN);
  const selectionRectRef = useRef(HIDDEN);
  const isSelecting = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });
  const didDragSelect = useRef(false);

  const onMouseDown = (e: any) => {
    const emptySpace = e.target === e.target.getStage() || e.target === viewportRef.current;
    if (!emptySpace) return;
    isSelecting.current = true;
    startPos.current = stageRef.current.getRelativePointerPosition();
  };

  const onMouseMove = () => {
    if (!isSelecting.current) return;
    const pos = stageRef.current.getRelativePointerPosition();
    const newRect = {
      x: Math.min(pos.x, startPos.current.x),
      y: Math.min(pos.y, startPos.current.y),
      width: Math.abs(pos.x - startPos.current.x),
      height: Math.abs(pos.y - startPos.current.y),
      visible: true,
    };
    selectionRectRef.current = newRect;
    setSelectionRect(newRect);
  };

  const onMouseUp = () => {
    if (!isSelecting.current) return;
    isSelecting.current = false;
    const sel = selectionRectRef.current;
    if (!sel.visible) return;
    didDragSelect.current = true;
    selectionRectRef.current = { ...sel, visible: false };
    setSelectionRect((prev) => ({ ...prev, visible: false }));
    let selected: Sprite[] = sprites?.filter((s: Sprite) => {
      const sl = s.position.x - s.width / 2;
      const sr = s.position.x + s.width / 2;
      const st = s.position.y - s.height / 2;
      const sb = s.position.y + s.height / 2;
      return sl < sel.x + sel.width && sr > sel.x && st < sel.y + sel.height && sb > sel.y;
    }) || [];
    // Expand to full groups for any sprite that belongs to a group
    const hitGroupIds = new Set(selected.map((s) => s.groupId).filter(Boolean));
    if (hitGroupIds.size > 0) {
      const existingIds = new Set(selected.map((s) => s.id));
      const extra = sprites?.filter((s: Sprite) => s.groupId && hitGroupIds.has(s.groupId) && !existingIds.has(s.id)) || [];
      selected = [...selected, ...extra];
    }
    if (selected.length > 0) {
      dispatch(setCurrentSprite(selected[0].id));
      for (let i = 1; i < selected.length; i++) {
        dispatch(addCurrentSprite(selected[i].id));
      }
    }
  };

  return { selectionRect, didDragSelect, onMouseDown, onMouseMove, onMouseUp };
}
