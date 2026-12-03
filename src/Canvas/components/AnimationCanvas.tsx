"use client";

import { Box, CircularProgress, useTheme } from "@mui/material";
import React, {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { DndProvider, useDrop, XYCoord } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { Layer, Rect, Shape, Stage, Transformer } from "react-konva";
import { useDispatch, useSelector } from "react-redux";
import { leftDrawerWidth } from "../../constants";
import {
  addCurrentSprite,
  addSprite,
  groupSpritesByIds,
  loadInitialData,
  setCurrentSprite,
  setFramePreview,
  SpritePatch,
  ungroupSpritesByIds,
  unselectAllSprites,
  updateSpriteById,
  updateSprites,
} from "../../Frames/actions";
import { Sprite } from "../../Frames/reducers/frames";
import Header from "../../Header/components/CanvasHeader";
import PresentationModal from "../../Presentation/components/PresentationModal";
import FramesSidebar from "../../Sidebars/components/FramesSidebar";
import PropertiesSidebar, {
  PropertiesSidebarPlaceholder,
} from "../../Sidebars/components/PropertiesSidebar";
import SpritesSidebar from "../../Sidebars/components/SpritesSidebar";
import CanvasSprite from "../../Sprites/CanvasSprite";
import CanvasText from "../../Sprites/CanvasText";
import CanvasArrow from "../../Sprites/CanvasArrow";
import State from "../../stateInterface";
import { renderFrameThumbnail, loadSpriteImage } from "../../helpers";
import {
  setCanvasScale,
  setGridSize,
  setGridSnap,
  setShowGrid,
} from "../actions";
import {
  gridLines,
  loadGridSettings,
  saveGridSettings,
  snapBoxOffset,
  snapToGrid,
} from "../grid";
import { useAutosave } from "../useAutosave";
import { useMissingThumbnails } from "../useMissingThumbnails";
import AnimationCanvasPreview from "./AnimationCanvasPreview";
import {
  canvasPadding,
  centredScroll,
  fitScale,
  scrollAfterZoom,
  scrollLength,
  wheelZoom,
} from "../viewport";
import CanvasControls from "./CanvasControls";
import ContextMenu from "./ContextMenu";
import { CustomDragLayer } from "./CustomDragLayer";
import { useParams } from "next/navigation";

export default function AnimationCanvasContainer() {
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);

  return (
    <DndProvider backend={HTML5Backend}>
      <Box
        sx={{
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          bgcolor: "#fff",
        }}
      >
        <Header />
        <div
          id="editor-workspace"
          className="App"
          style={{
            position: "relative",
            flexGrow: 1,
            minHeight: 0,
            overflow: "hidden",
          }}
        >
          <CustomDragLayer />
          <AnimationCanvas />
          <SpritesSidebar />
          <FramesSidebar />
          {/* Reads the ai_agent flag, which streams in after the page shell:
              only this sidebar waits for it, not the whole editor. */}
          <Suspense fallback={<PropertiesSidebarPlaceholder />}>
            <PropertiesSidebar />
          </Suspense>
          {isAiBusy && (
            // Locks the workspace — canvas, sidebars, drag-and-drop — while
            // an AI turn runs. The turn's edits still render through it; the
            // right sidebar is raised above it so the chat keeps its stop
            // button.
            <Box
              aria-live="polite"
              sx={{
                position: "absolute",
                inset: 0,
                zIndex: 1300,
                cursor: "progress",
                bgcolor: "rgba(255,255,255,0.25)",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "center",
                pt: 2,
              }}
            >
              <Box
                sx={{
                  px: 1.5,
                  py: 0.75,
                  borderRadius: 999,
                  bgcolor: "rgba(20,20,20,0.8)",
                  color: "#fff",
                  fontSize: 13,
                }}
              >
                The assistant is editing — stop it from the chat to take over
              </Box>
            </Box>
          )}
        </div>
      </Box>
      <PresentationModal />
    </DndProvider>
  );
}
interface StateProps {
  mouseX: number | null;
  mouseY: number | null;
}

const initialMenuState: StateProps = {
  mouseX: null,
  mouseY: null,
};

function AnimationCanvas() {
  const dispatch = useDispatch();
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);

  const sprites = useSelector(
    (state: State) => state.frames.currentFrame.sprites,
  );
  const selectedSprites = useSelector(
    (state: State) => state.frames.currentSprites,
  );
  const isSpritesSidebarOpen = useSelector(
    (state: State) => state.sidebars.isSpritesOpen,
  );
  const scale = useSelector((state: State) => state.canvas.scale);
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);
  const gridSnap = useSelector((state: State) => state.canvas.gridSnap);
  const canvasContainer = useRef<any>(null);
  const dndContainerRef = useRef<any>(null);

  const currentFrameId = useSelector(
    (state: State) => state.frames.currentFrame.id,
  );
  const currentFrameBgUrl = useSelector(
    (state: State) => state.frames.currentFrame.backgroundUrl,
  );
  const framesList = useSelector((state: State) => state.frames.frames);
  const nextFrame = useSelector((state: State) => state.frames.nextFrame);

  const isAnimationPreviewModalOpen = useSelector(
    (state: State) => state.presentations.isModalOpen,
  );

  const theme = useTheme();
  const smallDrawerWidth: number = parseInt(theme.spacing(6).replace("px", ""));

  const { id: presentationId } = useParams();

  const viewportRef: any = useRef(null);

  // Guards the debounced save so it can never overwrite the DB with the
  // default (empty) state before the initial load for this presentation
  // has completed. Reset on every presentation change.
  const hasLoadedRef = useRef(false);

  // LOADING FROM DB
  const [isLoading, setIsLoading] = useState(false);
  // Set to centre the canvas on the next layout pass: after a load or a fit.
  const pendingCentre = useRef(false);
  useEffect(() => {
    hasLoadedRef.current = false;
    setIsLoading(true);
    const getData = async () => {
      const res = await fetch(`/api/presentations/${presentationId}`);
      const data = await res.json();
      dispatch(loadInitialData(data));
      hasLoadedRef.current = true;
      // The canvas only mounts once the spinner goes, on the next render, so
      // centring is left to the layout pass below rather than done here.
      pendingCentre.current = true;
      setIsLoading(false);
    };
    getData();
  }, [presentationId, dispatch]);

  // Grid settings are remembered per browser: read them once the editor
  // mounts, then write back whatever the view controls or ⌘' change.
  useEffect(() => {
    const { show, size, snap } = loadGridSettings();
    dispatch(setShowGrid(show));
    dispatch(setGridSize(size));
    dispatch(setGridSnap(snap));
  }, [dispatch]);
  // The first run still holds the store defaults (the load above lands on the
  // next render), so skip it rather than overwrite what was just read.
  const skipFirstGridSave = useRef(true);
  useEffect(() => {
    if (skipFirstGridSave.current) {
      skipFirstGridSave.current = false;
      return;
    }
    saveGridSettings({ show: showGrid, size: gridSize, snap: gridSnap });
  }, [showGrid, gridSize, gridSnap]);

  // DEBOUNCED SAVE TO DB, with retries and a sign-in prompt when it fails.
  const canvasSize = React.useMemo(
    () => ({ width: canvasWidth, height: canvasHeight }),
    [canvasWidth, canvasHeight],
  );
  useAutosave(presentationId as string, framesList, canvasSize, hasLoadedRef);
  useMissingThumbnails(
    presentationId as string,
    framesList,
    canvasSize,
    hasLoadedRef,
  );

  // FRAME BACKGROUND
  // Held in state and passed to the canvas rect as props, since the stage
  // only mounts once the visible area has been measured and may not exist
  // yet when the image arrives.
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!currentFrameBgUrl) {
      // Drop the previous frame's image so it can't linger under the white fill.
      setBgImage(null);
      return;
    }
    let cancelled = false;
    loadSpriteImage(currentFrameBgUrl).then((img) => {
      if (!cancelled && img) setBgImage(img);
    });
    return () => {
      cancelled = true;
    };
  }, [currentFrameBgUrl]);

  // SAVE FRAME PREVIEW
  useEffect(() => {
    console.log("Saving frame preview");
    if (isAnimationPreviewModalOpen) return;
    let cancelled = false;
    console.log("Start debounced preview save");
    const t = setTimeout(async () => {
      console.log("Debounced preview save triggered");
      if (!currentFrameId) return;
      console.log("Rendering frame to data URL");
      const dataUrl = await renderFrameThumbnail(
        sprites,
        { width: canvasWidth, height: canvasHeight },
        currentFrameBgUrl,
      );
      console.log("Data URL generated, dispatching setFramePreview");
      if (!cancelled) dispatch(setFramePreview(currentFrameId, dataUrl));
    }, 200);

    return () => {
      clearTimeout(t);
      cancelled = true;
    };
  }, [
    sprites,
    currentFrameId,
    currentFrameBgUrl,
    canvasWidth,
    canvasHeight,
    isAnimationPreviewModalOpen,
    dispatch,
  ]);

  // STYLING
  // Percentages resolve against #editor-workspace (the card's body row), not the
  // viewport: the header is a sibling of the workspace, so only the collapsed
  // frames rail at the bottom has to be subtracted here.
  const containerWidth = `calc(100% - ${
    smallDrawerWidth +
    (isSpritesSidebarOpen ? leftDrawerWidth : smallDrawerWidth)
  }px)`;

  const containerStyle: any = {
    height: `calc(100% - ${smallDrawerWidth}px)`,
    display: "flex",
    flexDirection: "column",
    marginLeft: isSpritesSidebarOpen ? leftDrawerWidth : smallDrawerWidth,
    marginRight: smallDrawerWidth,
    width: containerWidth,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  };

  // VIEWPORT
  // The stage is only as big as the visible area and stays pinned in view
  // (position: sticky) while the large container behind it scrolls; scrolling
  // moves what the stage draws instead (see src/Canvas/viewport.ts). That keeps
  // the drawing surface small at any zoom: a stage sized to the whole zoomed
  // area would be tens of millions of pixels at 400%.
  const [viewSize, setViewSize] = useState({ width: 0, height: 0 });
  const padX = canvasPadding(canvasWidth, scale, viewSize.width);
  const padY = canvasPadding(canvasHeight, scale, viewSize.height);

  const largeContainerStyle: React.CSSProperties = {
    position: "relative",
    width: scrollLength(canvasWidth, scale, padX),
    height: scrollLength(canvasHeight, scale, padY),
    backgroundColor: "#f0f0f0",
  };

  // Scrollbars always show, so the visible size doesn't change when content
  // starts or stops overflowing (which would move the padding, and back).
  const scrollContainerStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    overflow: "scroll",
  };

  // DRAG AND DROP FROM SIDEBAR
  function createSprite(
    pos: XYCoord | null,
    backgroundUrl: string,
    ratio: number,
  ) {
    if (pos) {
      // ratio = naturalWidth / naturalHeight. Pin the shorter side to a base
      // size and let the longer side grow, so wide images get a wider width
      // (rather than a tiny height) just as tall images get a taller height.
      const BASE = 50;
      const r = ratio || 1;
      const width = r >= 1 ? BASE * r : BASE;
      const height = r >= 1 ? BASE : BASE / r;
      dispatch(
        addSprite({
          position: pos,
          backgroundUrl,
          width,
          height,
          rotation: 0,
        }),
      );
    }
  }

  function createText(pos: XYCoord | null) {
    if (!pos) return;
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

  function createArrow(pos: XYCoord | null) {
    if (!pos) return;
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
      if (item.type === "SIDEBAR_ARROW") {
        createArrow(pointerToCanvas(monitor));
        return;
      }
      if (item.type === "SIDEBAR_TEXT") {
        createText(pointerToCanvas(monitor));
        return;
      }
      if (item.type === "SIDEBAR_SPRITE") {
        createSprite(
          pointerToCanvas(monitor),
          item.storagePath || item.backgroundUrl,
          item.ratio,
        );
      }
    },
  });
  drop(dndContainerRef);

  // ZOOM BY CMD + SCROLL OR PINCH
  // Trackpad pinches arrive as wheel events with ctrlKey set. The zoom keeps
  // the point under the pointer still. scaleRef runs ahead of the store so a
  // burst of events before the next render compounds rather than repeats.
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  // Where the next zoom should be anchored, in pixels from the view's edge.
  // Unset means the middle of the view (the zoom buttons).
  const pendingAnchor = useRef<{ x: number; y: number } | null>(null);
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
  }, [isLoading, dispatch]);

  // GRID / GROUP / UNGROUP KEYBOARD SHORTCUTS
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "'") {
        // Showing the grid edits nothing, so it stays available while the AI works.
        e.preventDefault();
        dispatch(setShowGrid(!showGrid));
        return;
      }
      if (isAiBusy) return;
      if (e.metaKey || e.ctrlKey) {
        const ids = selectedSprites.map((s) => s.id);
        if (e.key === "g" && e.shiftKey) {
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

  // SPRITE SELECTION
  const handleSelectSprite = (e: any, id: number | string) => {
    if (e.evt.metaKey || e.evt.shiftKey || e.evt.ctrlKey) {
      dispatch(addCurrentSprite(id));
    } else {
      const sprite = sprites?.find((s: Sprite) => s.id.toString() === id.toString());
      if (sprite?.groupId) {
        const group = sprites?.filter((s: Sprite) => s.groupId === sprite.groupId) || [];
        dispatch(setCurrentSprite(group[0].id));
        for (let i = 1; i < group.length; i++) dispatch(addCurrentSprite(group[i].id));
      } else {
        dispatch(setCurrentSprite(id));
      }
    }
  };

  const trRef: any = useRef(null);
  const shapeRefs: any = useRef({});

  // Konva can't draw a 0 × 0 stage (drawImage rejects its empty layer
  // canvases), so the stage waits for the visible area to be measured.
  const stageReady = viewSize.width > 0 && viewSize.height > 0;

  useEffect(() => {
    if (selectedSprites.length > 0 && trRef.current) {
      // we need to attach transformer manually
      trRef.current.nodes(
        selectedSprites.map((s) => shapeRefs.current[s.id].current),
      );
      trRef.current.getLayer().batchDraw();
    }
  }, [selectedSprites, stageReady]);

  // CANVAS SCROLLING
  // The stage is a plain element inside the scroll container and scrolls with
  // it; nothing needs to follow the scroll position.
  const scrollContainerRef: any = useRef(null);

  // DRAG SELECT
  const [selectionRect, setSelectionRect] = useState({ x: 0, y: 0, width: 0, height: 0, visible: false });
  const selectionRectRef = useRef({ x: 0, y: 0, width: 0, height: 0, visible: false });
  const isSelecting = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });
  const didDragSelect = useRef(false);

  const handleStageMouseDown = (e: any) => {
    const emptySpace = e.target === e.target.getStage() || e.target === viewportRef.current;
    if (!emptySpace) return;
    const pos = stageRef.current.getRelativePointerPosition();
    isSelecting.current = true;
    startPos.current = pos;
  };

  const handleStageMouseMove = () => {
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

  const handleStageMouseUp = () => {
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

  // CONTEXT MENU
  const stageRef: any = useRef(null);
  const [menuState, setMenuState] = useState(initialMenuState);
  const handleContextMenu = (e: any) => {
    // prevent default behavior
    e.evt.preventDefault();
    if (e.target === stageRef.current) {
      // if we are on empty place of the stage we will do nothing
      return;
    }
    // Anchor off the raw pointer event: MUI's anchorPosition is viewport-based,
    // and stage coordinates would need the workspace's own offset added back in
    // now that the editor is inset inside the card.
    setMenuState({ mouseX: e.evt.clientX, mouseY: e.evt.clientY });
  };

  // SPRITE TRANSFORMATIONS
  // Every transformed node is collected into one dispatch so resizing a
  // multi-selection is a single frame recompute and a single undo entry.
  const handleTransform = (e: any) => {
    const transformerNode = e.currentTarget;
    const patches: SpritePatch[] = [];

    for (let n of transformerNode.nodes()) {
      const scaleX = n.scaleX();
      const scaleY = n.scaleY();
      n.scaleX(1);
      n.scaleY(1);

      const common = {
        positionX: n.x(),
        positionY: n.y(),
        rotation: n.rotation(),
      };

      patches.push({
        id: n.attrs.spriteId,
        fields:
          n.attrs.spriteKind === "text"
            ? {
                ...common,
                width: Math.max(20, n.width() * scaleX),
                height: Math.max(5, n.height() * scaleY),
                fontSize: Math.max(4, n.fontSize() * scaleY),
              }
            : {
                ...common,
                width: Math.max(5, n.width() * scaleX),
                height: Math.max(5, n.height() * scaleY),
              },
      });
    }

    if (patches.length > 0) dispatch(updateSprites(patches));
  };

  // SPRITE DRAG AND DROP INSIDE CANVAS
  // Dragging one sprite of a multi-selection moves the whole selection by the
  // same delta — as one dispatch, so undo puts them all back together.
  const handleDrag = (e: any, originalPos: { x: number; y: number }) => {
    const node = e.target;
    const dx = node.x() - originalPos.x;
    const dy = node.y() - originalPos.y;
    dispatch(
      updateSprites(
        selectedSprites.map((sel) => ({
          id: sel.id,
          fields: {
            positionX: sel.position.x + dx,
            positionY: sel.position.y + dy,
          },
        })),
      ),
    );
  };

  // SNAP TO GRID
  // While the grid shows (and snapping is on), a dragged object's top-left corner (of its on-screen
  // bounds, so rotated objects work too) jumps to the nearest intersection.
  // Holding Alt/Option drags freely.
  const handleDragMove = (e: any) => {
    if (!showGrid || !gridSnap || e.evt?.altKey) return;
    const node = e.target;
    const box = node.getClientRect({
      relativeTo: node.getLayer(),
      skipShadow: true,
      skipStroke: true,
    });
    const { dx, dy } = snapBoxOffset(box, gridSize);
    if (dx || dy) node.position({ x: node.x() + dx, y: node.y() + dy });
  };

  // Resize handles snap to intersections the same way. Konva hands them over
  // in stage pixels, so map into canvas units and back.
  const snapAnchor = (
    _oldPos: { x: number; y: number },
    newPos: { x: number; y: number },
    evt: MouseEvent,
  ) => {
    const tr = trRef.current;
    if (!showGrid || !gridSnap || evt?.altKey || !tr) return newPos;
    if (tr.getActiveAnchor() === "rotater") return newPos;
    const toScreen = tr.getLayer().getAbsoluteTransform().copy();
    const local = toScreen.copy().invert().point(newPos);
    return toScreen.point({
      x: snapToGrid(local.x, gridSize),
      y: snapToGrid(local.y, gridSize),
    });
  };

  // FIT TO SCREEN
  // Zoom so the whole canvas shows, then centre it (below).
  const [, forceRender] = useState(0);
  const handleFit = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const MARGIN = 48;
    dispatch(
      setCanvasScale(
        fitScale(
          { width: canvasWidth, height: canvasHeight },
          {
            width: el.clientWidth - 2 * MARGIN,
            height: el.clientHeight - 2 * MARGIN,
          },
        ),
      ),
    );
    pendingCentre.current = true;
    // Re-render even when the zoom is already right, so the centring runs.
    forceRender((n) => n + 1);
  };

  // Follow the visible area's size: window resizes and the sidebars sliding
  // open or shut. The scroll container is replaced when loading finishes.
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
  }, [isLoading]);

  // Places what the stage draws for the current scroll position.
  const layoutRef = useRef<{ scale: number; padX: number; padY: number } | null>(null);
  const scrollRef = useRef({ left: 0, top: 0 });
  const positionStage = () => {
    const el = scrollContainerRef.current;
    const stage = stageRef.current;
    const layout = layoutRef.current;
    if (!el || !stage || !layout) return;
    scrollRef.current = { left: el.scrollLeft, top: el.scrollTop };
    stage.position({
      x: layout.padX - el.scrollLeft,
      y: layout.padY - el.scrollTop,
    });
    stage.batchDraw();
  };

  // LAYOUT PASS, after every render and before paint: centre the canvas when
  // asked, otherwise keep the anchor point still across a zoom, then place
  // the stage. It waits until the measured view size has caught up, since the
  // padding and scroll range depend on it.
  useLayoutEffect(() => {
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
      el.scrollLeft = centredScroll(canvasWidth, scale, padX, viewSize.width);
      el.scrollTop = centredScroll(canvasHeight, scale, padY, viewSize.height);
      pendingCentre.current = false;
      pendingAnchor.current = null;
    } else if (prev && prev.scale !== scale) {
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
        padAfter: padX,
        scaleAfter: scale,
      });
      el.scrollTop = scrollAfterZoom({
        scroll: scrollRef.current.top,
        anchor: anchor.y,
        padBefore: prev.padY,
        scaleBefore: prev.scale,
        padAfter: padY,
        scaleAfter: scale,
      });
      pendingAnchor.current = null;
    }
    layoutRef.current = { scale, padX, padY };
    positionStage();
  });

  // SET CURSOR
  const [cursor, setCursor] = useState("default");

  // LOADING SCREEN
  if (isLoading) {
    return <CircularProgress />;
  }

  // CANVAS COMPONENT
  return (
    <div
      ref={canvasContainer}
      style={{ ...containerStyle, transition: "all 0.3s ease-out" }}
      id="main-canvas"
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <ContextMenu menuState={menuState} setMenuState={setMenuState} />
        <div
          id="scroll-container"
          style={scrollContainerStyle}
          ref={scrollContainerRef}
          onScroll={positionStage}
        >
          <div
            id="large-container"
            style={largeContainerStyle}
            ref={dndContainerRef}
          >
            <div
              id="container"
              style={{
                position: "sticky",
                top: 0,
                left: 0,
                width: viewSize.width,
                height: viewSize.height,
                cursor: cursor,
              }}
            >
              {stageReady && (
              <React.Suspense>
                <Stage
                  width={viewSize.width}
                  height={viewSize.height}
                  ref={stageRef}
                  onClick={(e: any) => {
                    if (didDragSelect.current) {
                      didDragSelect.current = false;
                      return;
                    }
                    const emptySpace =
                      e.target === e.target.getStage() ||
                      e.target === viewportRef.current;
                    if (!emptySpace) return;

                    dispatch(unselectAllSprites());
                  }}
                  onMouseDown={handleStageMouseDown}
                  onMouseMove={handleStageMouseMove}
                  onMouseUp={handleStageMouseUp}
                  onContextMenu={handleContextMenu}
                  // x/y are set by positionStage from the scroll position.
                  scale={{ x: scale, y: scale }}
                >
                  <Layer>
                    <Rect
                      ref={viewportRef}
                      x={0}
                      y={0}
                      stroke={"#eaeaea"}
                      strokeWidth={1}
                      width={canvasWidth}
                      height={canvasHeight}
                      shadowColor="#555"
                      shadowBlur={90}
                      shadowOffset={{ x: 10, y: 10 }}
                      shadowOpacity={0.1}
                      fillPatternRepeat="no-repeat"
                      fillPatternImage={
                        currentFrameBgUrl && bgImage ? bgImage : undefined
                      }
                      fillPatternScale={
                        currentFrameBgUrl && bgImage
                          ? {
                              x: canvasWidth / bgImage.width,
                              y: canvasHeight / bgImage.height,
                            }
                          : undefined
                      }
                      fill={currentFrameBgUrl ? undefined : "white"}
                    />
                    {showGrid && (
                      <Shape
                        listening={false}
                        stroke="rgba(110, 120, 135, 0.22)"
                        strokeWidth={1 / scale}
                        sceneFunc={(ctx, shape) => {
                          ctx.beginPath();
                          for (const x of gridLines(canvasWidth, gridSize)) {
                            ctx.moveTo(x, 0);
                            ctx.lineTo(x, canvasHeight);
                          }
                          for (const y of gridLines(canvasHeight, gridSize)) {
                            ctx.moveTo(0, y);
                            ctx.lineTo(canvasWidth, y);
                          }
                          ctx.strokeShape(shape);
                        }}
                      />
                    )}
                    {sprites?.map((s: Sprite) => {
                      shapeRefs.current[s.id] = React.createRef();
                      const nextFrameSprite = nextFrame?.sprites.find(
                        (s2) => s2.id.toString() === s.id.toString(),
                      );
                      const isSelected = selectedSprites.find(
                        (s2) => s2.id.toString() === s.id.toString(),
                      );
                      return (
                        <React.Fragment key={s.id}>
                          {isSelected && nextFrameSprite && (
                            <AnimationCanvasPreview
                              from={s}
                              to={nextFrameSprite}
                            />
                          )}
                          {s.kind === "text" ? (
                            <CanvasText
                              text={s.text}
                              fontSize={s.fontSize}
                              fontFamily={s.fontFamily}
                              fill={s.fill}
                              align={s.align}
                              fontStyle={s.fontStyle}
                              x={s.position.x}
                              y={s.position.y}
                              width={s.width}
                              height={s.height}
                              rotation={s.rotation}
                              onSelect={(e: MouseEvent) => {
                                handleSelectSprite(e, s.id);
                              }}
                              ref={shapeRefs.current[s.id]}
                              spriteId={s.id}
                              onMouseEnter={() =>
                                setCursor(isSelected ? "move" : "pointer")
                              }
                              onMouseLeave={() => setCursor("default")}
                              offsetX={s.width / 2}
                              offsetY={s.height / 2}
                              draggable={!!isSelected}
                              onDragMove={handleDragMove}
                              onDragEnd={(e: any) => handleDrag(e, s.position)}
                              onCommit={(fields: Record<string, any>) =>
                                dispatch(
                                  updateSpriteById({ id: s.id, fields }),
                                )
                              }
                            />
                          ) : s.kind === "arrow" ? (
                            <CanvasArrow
                              stroke={s.stroke}
                              x={s.position.x}
                              y={s.position.y}
                              width={s.width}
                              height={s.height}
                              rotation={s.rotation}
                              onSelect={(e: MouseEvent) => {
                                handleSelectSprite(e, s.id);
                              }}
                              ref={shapeRefs.current[s.id]}
                              spriteId={s.id}
                              onMouseEnter={() =>
                                setCursor(isSelected ? "move" : "pointer")
                              }
                              onMouseLeave={() => setCursor("default")}
                              offsetX={s.width / 2}
                              offsetY={s.height / 2}
                              draggable={!!isSelected}
                              onDragMove={handleDragMove}
                              onDragEnd={(e: any) => handleDrag(e, s.position)}
                            />
                          ) : (
                            <CanvasSprite
                              backgroundUrl={s.backgroundUrl}
                              x={s.position.x}
                              y={s.position.y}
                              width={s.width}
                              height={s.height}
                              rotation={s.rotation}
                              onSelect={(e: MouseEvent) => {
                                handleSelectSprite(e, s.id);
                              }}
                              ref={shapeRefs.current[s.id]}
                              spriteId={s.id}
                              onMouseEnter={() =>
                                setCursor(isSelected ? "move" : "pointer")
                              }
                              onMouseLeave={() => setCursor("default")}
                              offsetX={s.width / 2}
                              offsetY={s.height / 2}
                              draggable={!!isSelected}
                              onDragMove={handleDragMove}
                              onDragEnd={(e: any) => handleDrag(e, s.position)}
                            />
                          )}
                        </React.Fragment>
                      );
                    })}
                    {selectedSprites.length > 1 &&
                      selectedSprites.map((s: Sprite) => (
                        <Rect
                          key={`sprite-highlight-${s.id}`}
                          x={s.position.x}
                          y={s.position.y}
                          width={s.width}
                          height={s.height}
                          offsetX={s.width / 2}
                          offsetY={s.height / 2}
                          rotation={s.rotation}
                          stroke="rgba(0, 161, 255, 0.9)"
                          strokeWidth={1 / scale}
                          fill="rgba(0, 161, 255, 0.08)"
                          listening={false}
                        />
                      ))}
                    {[...new Set(selectedSprites.map((s) => s.groupId).filter(Boolean))].map((gid) => {
                      const members = sprites?.filter((s: Sprite) => s.groupId === gid) || [];
                      if (members.length === 0) return null;
                      const pad = 8;
                      const bx = Math.min(...members.map((s: Sprite) => s.position.x - s.width / 2)) - pad;
                      const by = Math.min(...members.map((s: Sprite) => s.position.y - s.height / 2)) - pad;
                      const bw = Math.max(...members.map((s: Sprite) => s.position.x + s.width / 2)) + pad - bx;
                      const bh = Math.max(...members.map((s: Sprite) => s.position.y + s.height / 2)) + pad - by;
                      return (
                        <Rect
                          key={`group-bbox-${gid}`}
                          x={bx}
                          y={by}
                          width={bw}
                          height={bh}
                          stroke="rgba(0, 120, 255, 0.45)"
                          strokeWidth={1 / scale}
                          dash={[6 / scale, 3 / scale]}
                          fill="transparent"
                          listening={false}
                        />
                      );
                    })}
                    {selectionRect.visible && (
                      <Rect
                        x={selectionRect.x}
                        y={selectionRect.y}
                        width={selectionRect.width}
                        height={selectionRect.height}
                        fill="rgba(0, 161, 255, 0.1)"
                        stroke="rgba(0, 161, 255, 0.8)"
                        strokeWidth={1 / scale}
                        listening={false}
                      />
                    )}
                    {selectedSprites.length > 0 && (
                      <Transformer
                        ref={trRef}
                        boundBoxFunc={(oldBox, newBox) => {
                          // limit resize
                          if (newBox.width < 5 || newBox.height < 5) {
                            return oldBox;
                          }
                          return newBox;
                        }}
                        anchorDragBoundFunc={snapAnchor}
                        onTransformEnd={handleTransform}
                      />
                    )}
                  </Layer>
                </Stage>
              </React.Suspense>
              )}
            </div>
          </div>
        </div>
      </div>
      <CanvasControls onFit={handleFit} />
    </div>
  );
}
