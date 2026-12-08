import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  duplicateSpritesByIds,
  groupSpritesByIds,
  removeSpritesByIds,
  ungroupSpritesByIds,
} from "../../Frames/actions";
import State from "../../stateInterface";
import { setShowGrid } from "../actions";

// Canvas keyboard shortcuts: ⌘' shows or hides the grid, ⌘G groups the
// selection and ⌘⇧G ungroups it, ⌘D duplicates it, and Delete or Backspace
// removes it from the current frame (Ctrl on other platforms). Ignored while
// typing in a field.
export function useCanvasShortcuts() {
  const dispatch = useDispatch();
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);
  const selectedSprites = useSelector((state: State) => state.frames.currentSprites);
  const showGrid = useSelector((state: State) => state.canvas.showGrid);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "'") {
        // Showing the grid edits nothing, so it stays available while the AI works.
        e.preventDefault();
        dispatch(setShowGrid(!showGrid));
        return;
      }
      if (isAiBusy) return;
      const ids = selectedSprites.map((s) => s.id);
      if ((e.key === "Delete" || e.key === "Backspace") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (ids.length === 0) return;
        e.preventDefault();
        dispatch(removeSpritesByIds(ids));
        return;
      }
      if (e.metaKey || e.ctrlKey) {
        if (e.key === "d" && !e.shiftKey) {
          // Also keeps the browser from bookmarking the page.
          e.preventDefault();
          if (ids.length > 0) dispatch(duplicateSpritesByIds(ids));
        } else if (e.key === "g" && e.shiftKey) {
          e.preventDefault();
          dispatch(ungroupSpritesByIds(ids));
        } else if (e.key === "g") {
          e.preventDefault();
          dispatch(groupSpritesByIds(ids));
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, selectedSprites, isAiBusy, showGrid]);
}
