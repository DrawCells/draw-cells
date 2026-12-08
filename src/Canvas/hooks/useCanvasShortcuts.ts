import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  duplicateSpritesByIds,
  groupSpritesByIds,
  removeSpritesByIds,
  ungroupSpritesByIds,
} from "../../Frames/actions";
import State from "../../stateInterface";
import { setActiveTool, setShowGrid } from "../actions";
import { TOOL_SHORTCUTS } from "../tools";

// Canvas keyboard shortcuts: V, H, T and A pick a tool and Escape goes back to
// Select; ⌘' shows or hides the grid, ⌘G groups the selection and ⌘⇧G
// ungroups it, ⌘D duplicates it, and Delete or Backspace removes it from the
// current frame (Ctrl on other platforms). Ignored while typing in a field and
// while a dialog or menu is open.
export function useCanvasShortcuts() {
  const dispatch = useDispatch();
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);
  const selectedSprites = useSelector((state: State) => state.frames.currentSprites);
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const activeTool = useSelector((state: State) => state.canvas.activeTool);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("[role='dialog'], [role='menu'], [role='listbox']")
      ) {
        return;
      }
      // Picking a tool edits nothing, so it stays available while the AI works.
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        const tool = TOOL_SHORTCUTS[e.key.toLowerCase()];
        if (tool) {
          e.preventDefault();
          dispatch(setActiveTool(tool));
          return;
        }
        if (e.key === "Escape" && activeTool !== "select") {
          dispatch(setActiveTool("select"));
          return;
        }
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
  }, [dispatch, selectedSprites, isAiBusy, showGrid, activeTool]);
}
