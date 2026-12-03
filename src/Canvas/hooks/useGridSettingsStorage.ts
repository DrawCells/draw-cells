import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import State from "../../stateInterface";
import { setGridSize, setGridSnap, setShowGrid } from "../actions";
import { loadGridSettings, saveGridSettings } from "../grid";

// Grid settings are remembered per browser: read them once the editor mounts,
// then write back whatever the view controls or ⌘' change.
export function useGridSettingsStorage() {
  const dispatch = useDispatch();
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);
  const gridSnap = useSelector((state: State) => state.canvas.gridSnap);

  useEffect(() => {
    const { show, size, snap } = loadGridSettings();
    dispatch(setShowGrid(show));
    dispatch(setGridSize(size));
    dispatch(setGridSnap(snap));
  }, [dispatch]);

  // The first run still holds the store defaults (the load above lands on the
  // next render), so skip it rather than overwrite what was just read.
  const skipFirstSave = useRef(true);
  useEffect(() => {
    if (skipFirstSave.current) {
      skipFirstSave.current = false;
      return;
    }
    saveGridSettings({ show: showGrid, size: gridSize, snap: gridSnap });
  }, [showGrid, gridSize, gridSnap]);
}
