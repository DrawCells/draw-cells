import {
  RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDispatch, useSelector } from "react-redux";
import State from "../../stateInterface";
import { setCanvasScale } from "../actions";
import {
  canvasPadding,
  centredScroll,
  fitScale,
  scrollAfterZoom,
  scrollLength,
  spriteBounds,
  wheelZoom,
} from "../viewport";

// Space left around the canvas by Fit to screen, in screen pixels. More at
// the top, for the properties bar and the frame's title above the canvas.
const FIT_MARGIN = 48;
const FIT_MARGIN_TOP = 104;
// How far below the middle of the view a centred canvas sits, so it centres
// in the space those margins leave.
const CENTRE_OFFSET_Y = (FIT_MARGIN_TOP - FIT_MARGIN) / 2;

// CSS variables, set on the scroll container, holding where the canvas's top
// left corner is in the visible area. What's drawn beside the canvas in the
// pinned layer (the workspace's dots, the frame's title) is placed with them,
// so it moves in the same step as the stage. Content that scrolls natively
// would run a frame ahead of the stage, which is only moved once the scroll
// event arrives.
export const CANVAS_X = "--canvas-x";
export const CANVAS_Y = "--canvas-y";

// Scrolling and zoom for the editor canvas.
//
// The stage is only as big as the visible area and stays pinned in view
// (position: sticky) while the large container behind it scrolls; scrolling
// moves what the stage draws instead (see src/Canvas/viewport.ts). That keeps
// the drawing surface small at any zoom: a stage sized to the whole zoomed
// area would be tens of millions of pixels at 400%.
//
// The scroll container is replaced when loading finishes, so effects that
// attach to it re-run on `isLoading`.
export function useCanvasViewport({
  scrollContainerRef,
  stageRef,
  isLoading,
}: {
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<any>;
  isLoading: boolean;
}) {
  const dispatch = useDispatch();
  const scale = useSelector((state: State) => state.canvas.scale);
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);

  const frames = useSelector((state: State) => state.frames.frames);
  const currentFrame = useSelector((state: State) => state.frames.currentFrame);

  // The scrollable area grows to reach sprites parked past the margin, in any
  // frame, so it stays the same while moving between frames.
  const bounds = useMemo(
    () =>
      spriteBounds(
        [currentFrame, ...frames].flatMap((f) => f?.sprites ?? []),
      ),
    [frames, currentFrame],
  );

  const [viewSize, setViewSize] = useState({ width: 0, height: 0 });
  const padX = canvasPadding(
    canvasWidth,
    scale,
    viewSize.width,
    bounds ? { min: bounds.minX, max: bounds.maxX } : undefined,
  );
  const padY = canvasPadding(
    canvasHeight,
    scale,
    viewSize.height,
    bounds ? { min: bounds.minY, max: bounds.maxY } : undefined,
  );
  // Konva can't draw a 0 × 0 stage (drawImage rejects its empty layer
  // canvases), so the stage waits for the visible area to be measured.
  const stageReady = viewSize.width > 0 && viewSize.height > 0;

  // Set to centre the canvas on the next layout pass: after a load or a fit.
  const pendingCentre = useRef(false);
  // Where the next zoom should be anchored, in pixels from the view's edge.
  // Unset means the middle of the view (the zoom buttons).
  const pendingAnchor = useRef<{ x: number; y: number } | null>(null);

  // ZOOM BY CMD + SCROLL OR PINCH
  // Trackpad pinches arrive as wheel events with ctrlKey set. The zoom keeps
  // the point under the pointer still. scaleRef runs ahead of the store so a
  // burst of events before the next render compounds rather than repeats.
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.metaKey && !e.ctrlKey) return;
      e.preventDefault();
      const next = wheelZoom(scaleRef.current, e.deltaY, e.deltaMode);
      // At a limit nothing changes, and no render would clear the anchor.
      if (next === scaleRef.current) return;
      const box = el.getBoundingClientRect();
      pendingAnchor.current = { x: e.clientX - box.left, y: e.clientY - box.top };
      scaleRef.current = next;
      dispatch(setCanvasScale(next));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scrollContainerRef, isLoading, dispatch]);

  // Follow the visible area's size: window resizes and the sidebars sliding
  // open or shut.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const measure = () =>
      setViewSize((prev) =>
        prev.width === el.clientWidth && prev.height === el.clientHeight
          ? prev
          : { width: el.clientWidth, height: el.clientHeight },
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollContainerRef, isLoading]);

  // Places what the stage draws for the current scroll position. Also the
  // scroll container's onScroll handler.
  // What the last layout pass used: the zoom and the padding before the
  // canvas (left and top), in screen pixels.
  const layoutRef = useRef<{ scale: number; padX: number; padY: number } | null>(
    null,
  );
  const scrollRef = useRef({ left: 0, top: 0 });
  const positionStage = () => {
    const el = scrollContainerRef.current;
    const layout = layoutRef.current;
    if (!el || !layout) return;
    scrollRef.current = { left: el.scrollLeft, top: el.scrollTop };
    const x = layout.padX - el.scrollLeft;
    const y = layout.padY - el.scrollTop;
    el.style.setProperty(CANVAS_X, `${x}px`);
    el.style.setProperty(CANVAS_Y, `${y}px`);
    const stage = stageRef.current;
    if (!stage) return;
    stage.position({ x, y });
    stage.batchDraw();
  };

  // LAYOUT PASS, after every render and before paint: centre the canvas when
  // asked (or just loaded), otherwise keep the anchor point still across a
  // zoom or a change of padding (the area growing to fit a sprite, or the
  // view resizing), then place the stage. It waits until the measured view size has
  // caught up, since the padding and scroll range depend on it.
  const wasLoading = useRef(isLoading);
  useLayoutEffect(() => {
    if (wasLoading.current && !isLoading) pendingCentre.current = true;
    wasLoading.current = isLoading;

    const el = scrollContainerRef.current;
    if (!el) return;
    if (
      el.clientWidth !== viewSize.width ||
      el.clientHeight !== viewSize.height
    ) {
      return;
    }
    const prev = layoutRef.current;
    if (pendingCentre.current) {
      el.scrollLeft = centredScroll(
        canvasWidth,
        scale,
        padX.before,
        viewSize.width,
      );
      el.scrollTop =
        centredScroll(canvasHeight, scale, padY.before, viewSize.height) -
        CENTRE_OFFSET_Y;
      pendingCentre.current = false;
      pendingAnchor.current = null;
    } else if (
      prev &&
      (prev.scale !== scale ||
        prev.padX !== padX.before ||
        prev.padY !== padY.before)
    ) {
      const anchor = pendingAnchor.current ?? {
        x: viewSize.width / 2,
        y: viewSize.height / 2,
      };
      // The scroll from before this render: the browser may already have
      // clamped el.scrollLeft to a shrunken container.
      el.scrollLeft = scrollAfterZoom({
        scroll: scrollRef.current.left,
        anchor: anchor.x,
        padBefore: prev.padX,
        scaleBefore: prev.scale,
        padAfter: padX.before,
        scaleAfter: scale,
      });
      el.scrollTop = scrollAfterZoom({
        scroll: scrollRef.current.top,
        anchor: anchor.y,
        padBefore: prev.padY,
        scaleBefore: prev.scale,
        padAfter: padY.before,
        scaleAfter: scale,
      });
      pendingAnchor.current = null;
    }
    layoutRef.current = { scale, padX: padX.before, padY: padY.before };
    positionStage();
  });

  // FIT TO SCREEN: zoom so the whole canvas shows, then centre it.
  const [, forceRender] = useState(0);
  const fitToScreen = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    dispatch(
      setCanvasScale(
        fitScale(
          { width: canvasWidth, height: canvasHeight },
          {
            width: el.clientWidth - 2 * FIT_MARGIN,
            height: el.clientHeight - FIT_MARGIN_TOP - FIT_MARGIN,
          },
        ),
      ),
    );
    pendingCentre.current = true;
    // Re-render even when the zoom is already right, so the centring runs.
    forceRender((n) => n + 1);
  };

  return {
    viewSize,
    stageReady,
    // Size of the scrollable area behind the stage.
    scrollWidth: scrollLength(canvasWidth, scale, padX),
    scrollHeight: scrollLength(canvasHeight, scale, padY),
    positionStage,
    fitToScreen,
  };
}
