import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  duplicateSpritesByIds,
  groupSpritesByIds,
  ungroupSpritesByIds,
} from "../../Frames/actions";
import { LeftPanelTab, openLeftPanel } from "../../Sidebars/actions";
import { LIBRARY_SEARCH_ID } from "../../Sidebars/components/SpritesSection";
import State from "../../stateInterface";
import { setShowGrid } from "../actions";
import { useDeleteSprites } from "../deleteSelection";

// Single keys that open a left panel tab.
const TAB_SHORTCUTS: Record<string, LeftPanelTab> = {
  t: "text",
  a: "arrows",
};

// Canvas keyboard shortcuts: / opens the library and puts the cursor in its
// search box; T and A open the Text and Arrows tabs; ⌘' shows
// or hides the grid, ⌘G groups the selection and ⌘⇧G ungroups it, ⌘D
// duplicates it, Delete or Backspace removes it from the current frame and
// with Shift from every frame (Ctrl on other platforms). Ignored while typing
// in a field and while a dialog or menu is open.
export function useCanvasShortcuts() {
  const dispatch = useDispatch();
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);
  const selectedSprites = useSelector((state: State) => state.frames.currentSprites);
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const { deleteHere, deleteEverywhere } = useDeleteSprites();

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
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isAiBusy) {
        e.preventDefault();
        dispatch(openLeftPanel("library"));
        // The library may only mount on this render.
        requestAnimationFrame(() => document.getElementById(LIBRARY_SEARCH_ID)?.focus());
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !isAiBusy) {
        const tab = TAB_SHORTCUTS[e.key.toLowerCase()];
        if (tab) {
          e.preventDefault();
          dispatch(openLeftPanel(tab));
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
        if (e.shiftKey) deleteEverywhere(ids);
        else deleteHere(ids);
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
  }, [dispatch, selectedSprites, isAiBusy, showGrid, deleteHere, deleteEverywhere]);
}
