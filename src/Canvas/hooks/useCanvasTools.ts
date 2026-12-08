import { RefObject, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { addSpriteAndGetId } from "../../Ai/dispatch";
import { setCurrentSprite } from "../../Frames/actions";
import State from "../../stateInterface";
import { editTextOnCanvas, setActiveTool } from "../actions";
import { snapToGrid } from "../grid";
import {
  CanvasTool,
  constrainToAngle,
  DEFAULT_ARROW_LENGTH,
  newArrowSprite,
  newTextSprite,
} from "../tools";

type Point = { x: number; y: number };

// A drag shorter than this, in screen pixels, places an arrow as a click does.
const CLICK_DISTANCE = 4;

// Keys typed here belong to the field, not the canvas.
function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

// What the canvas tool bar's tools do on the stage.
//
// - Pan (or holding Space, or dragging with the middle button) scrolls the
//   canvas by dragging it.
// - Text places a text box with its top-left corner at the click and opens
//   its editor.
// - Arrow draws an arrow from where the drag starts to where it ends (Shift
//   keeps it to 45° steps); a click places a default-length arrow.
//
// Text and Arrow go back to Select once they've placed something. Positions
// snap to the grid like dragged objects do (Alt/Option places freely).
//
// Wire `onMouseDown` in before drag-select and skip it when it returns true;
// `consumeClick` tells the stage's click handler that the click ended a tool
// gesture, so it doesn't deselect what the tool just made.
export function useCanvasTools({
  stageRef,
  scrollContainerRef,
}: {
  stageRef: RefObject<any>;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
}) {
  const dispatch = useDispatch();
  const store = useStore<State>();
  const activeTool = useSelector((state: State) => state.canvas.activeTool);
  const scale = useSelector((state: State) => state.canvas.scale);
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSnap = useSelector((state: State) => state.canvas.gridSnap);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);

  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [arrowDraft, setArrowDraft] = useState<{ start: Point; end: Point } | null>(null);
  const suppressClick = useRef(false);
  // Removes the window listeners of the gesture under way, if any.
  const endGesture = useRef<(() => void) | null>(null);

  const mode: CanvasTool = spaceHeld ? "pan" : activeTool;

  // HOLD SPACE TO PAN
  // Space is left to fields, and to buttons outside the tool bar so it still
  // presses them from the keyboard. On the tool bar's own buttons it pans
  // instead of pressing the button again.
  useEffect(() => {
    const handles = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isTypingTarget(e.target)) return false;
      const el = e.target instanceof HTMLElement ? e.target : null;
      const interactive = el?.closest("button, a[href], [role='button'], [role='menuitem'], [role='tab']");
      return !interactive || !!el?.closest("[data-canvas-toolbar]");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!handles(e)) return;
      e.preventDefault();
      if (!e.repeat) setSpaceHeld(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      if (handles(e)) e.preventDefault();
      setSpaceHeld(false);
    };
    const release = () => setSpaceHeld(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
    };
  }, []);

  useEffect(() => () => endGesture.current?.(), []);

  // The pointer in canvas units, from any mouse event (also ones off the stage).
  const toCanvas = (evt: MouseEvent): Point => {
    const stage = stageRef.current;
    stage.setPointersPositions(evt);
    return stage.getRelativePointerPosition();
  };

  const snap = (p: Point, evt: MouseEvent): Point =>
    showGrid && gridSnap && !evt.altKey
      ? { x: snapToGrid(p.x, gridSize), y: snapToGrid(p.y, gridSize) }
      : p;

  // Follows the mouse until the button comes up (or Escape cancels), wherever
  // the pointer goes.
  const track = (handlers: {
    move?: (evt: MouseEvent) => void;
    up: (evt: MouseEvent) => void;
    cancel?: () => void;
  }) => {
    endGesture.current?.();
    const onMove = (evt: MouseEvent) => handlers.move?.(evt);
    const onUp = (evt: MouseEvent) => {
      stop();
      handlers.up(evt);
    };
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key !== "Escape") return;
      stop();
      handlers.cancel?.();
    };
    const stop = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("keydown", onKey);
      endGesture.current = null;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("keydown", onKey);
    endGesture.current = stop;
  };

  const startPan = (evt: MouseEvent) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const from = { x: evt.clientX, y: evt.clientY };
    const scroll = { left: el.scrollLeft, top: el.scrollTop };
    setIsPanning(true);
    const done = () => setIsPanning(false);
    track({
      move: (e) => {
        el.scrollLeft = scroll.left - (e.clientX - from.x);
        el.scrollTop = scroll.top - (e.clientY - from.y);
      },
      up: done,
      cancel: done,
    });
  };

  // Adds what a tool made, selects it, and goes back to the Select tool.
  const place = (sprite: Parameters<typeof addSpriteAndGetId>[1]) => {
    const id = addSpriteAndGetId(store, sprite);
    if (id !== null) dispatch(setCurrentSprite(id));
    dispatch(setActiveTool("select"));
    return id;
  };

  const startText = (evt: MouseEvent) => {
    const at = snap(toCanvas(evt), evt);
    track({
      up: () => {
        const id = place(newTextSprite(at));
        if (id !== null) dispatch(editTextOnCanvas(id));
      },
    });
  };

  const startArrow = (evt: MouseEvent) => {
    const start = snap(toCanvas(evt), evt);
    let end = start;
    setArrowDraft({ start, end });
    track({
      move: (e) => {
        end = snap(toCanvas(e), e);
        if (e.shiftKey) end = constrainToAngle(start, end);
        setArrowDraft({ start, end });
      },
      up: () => {
        setArrowDraft(null);
        const dragged = Math.hypot(end.x - start.x, end.y - start.y) * scale;
        if (dragged < CLICK_DISTANCE) end = { x: start.x + DEFAULT_ARROW_LENGTH, y: start.y };
        place(newArrowSprite(start, end));
      },
      cancel: () => setArrowDraft(null),
    });
  };

  const onMouseDown = (e: any): boolean => {
    suppressClick.current = false;
    const evt: MouseEvent = e.evt;
    const middle = evt.button === 1;
    if (evt.button !== 0 && !middle) return false;
    if (mode === "select" && !middle) return false;
    // Keeps focus where it is (the text editor this may open takes it) and
    // stops the middle button's autoscroll.
    evt.preventDefault();
    suppressClick.current = true;
    if (mode === "pan" || middle) startPan(evt);
    else if (mode === "text") startText(evt);
    else if (mode === "arrow") startArrow(evt);
    return true;
  };

  const consumeClick = () => {
    const suppressed = suppressClick.current;
    suppressClick.current = false;
    return suppressed;
  };

  const cursor =
    isPanning ? "grabbing"
    : mode === "pan" ? "grab"
    : mode === "text" ? "text"
    : mode === "arrow" ? "crosshair"
    : null;

  return {
    mode,
    // Objects on the canvas take the mouse only with the Select tool.
    objectsInteractive: mode === "select" && !isPanning,
    cursor,
    arrowDraft,
    onMouseDown,
    consumeClick,
  };
}
