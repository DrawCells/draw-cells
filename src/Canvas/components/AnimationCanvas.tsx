"use client";

import { Box, CircularProgress } from "@mui/material";
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { Group, Layer, Rect, Shape, Stage, Transformer } from "react-konva";
import { useDispatch, useSelector } from "react-redux";
import { useParams } from "next/navigation";
import { usePanelLayout } from "../../Sidebars/usePanelLayout";
import { unselectAllSprites } from "../../Frames/actions";
import { backdropColor } from "../../Frames/background";
import { isArrowSprite, Sprite } from "../../Frames/reducers/frames";
import { useCurrentFrameBackground } from "../../Frames/useCurrentFrameBackground";
import { arrowDrawing, isConnector } from "../../Sprites/arrow";
import Header from "../../Header/components/CanvasHeader";
import PresentationModal from "../../Presentation/components/PresentationModal";
import FramesStrip from "../../Sidebars/components/frames/FramesStrip";
import PropertiesSidebar, {
  PropertiesSidebarPlaceholder,
} from "../../Sidebars/components/PropertiesSidebar";
import LeftSidebar from "../../Sidebars/components/LeftSidebar";
import State from "../../stateInterface";
import { gridLines } from "../grid";
import { useArrowFollowing } from "../hooks/useArrowFollowing";
import { useAutosave } from "../hooks/useAutosave";
import { useCanvasShortcuts } from "../hooks/useCanvasShortcuts";
import { CANVAS_X, CANVAS_Y, useCanvasViewport } from "../hooks/useCanvasViewport";
import { useContextMenu } from "../hooks/useContextMenu";
import { useDragSelect } from "../hooks/useDragSelect";
import { useFramePreview } from "../hooks/useFramePreview";
import { useGridSettingsStorage } from "../hooks/useGridSettingsStorage";
import { useMissingThumbnails } from "../hooks/useMissingThumbnails";
import { useOpenAssistantFromUrl } from "../hooks/useOpenAssistantFromUrl";
import { usePanning } from "../hooks/usePanning";
import { usePresentationLoader } from "../hooks/usePresentationLoader";
import { useSidebarDrop } from "../hooks/useSidebarDrop";
import { ROTATION_SNAPS, useSnapping } from "../hooks/useSnapping";
import { useSpriteEditing } from "../hooks/useSpriteEditing";
import AlignmentGuides from "./AlignmentGuides";
import ArrowEnds from "./ArrowEnds";
import CanvasControls from "./CanvasControls";
import CanvasSpriteNode from "./CanvasSpriteNode";
import { color, cssVar } from "../../ui/tokens";
import ContextMenu from "./ContextMenu";
import DeleteToast from "./DeleteToast";
import EmptyFrameHint, { StartHereCallout, useEmptyFrameKind } from "./EmptyFrameHint";
import FrameBackdrop from "./FrameBackdrop";
import FrameTitle from "./FrameTitle";
import ObjectToolbar, { ROTATE_ANCHOR_OFFSET } from "./ObjectToolbar";
import { CustomDragLayer } from "./CustomDragLayer";
import PropertiesBar from "./PropertiesBar";
import RotationLabel from "./RotationLabel";

export default function AnimationCanvasContainer() {
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);
  useOpenAssistantFromUrl();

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
          <LeftSidebar />
          <FramesStrip />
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

// The canvas's corners, in screen pixels.
const SLIDE_RADIUS = 4;

// A rounded rectangle from 0,0 as a clip path (Konva's context has no
// roundRect).
function roundedRect(ctx: any, width: number, height: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(width, 0, width, height, r);
  ctx.arcTo(width, height, 0, height, r);
  ctx.arcTo(0, height, 0, 0, r);
  ctx.arcTo(0, 0, width, 0, r);
  ctx.closePath();
}

function AnimationCanvas() {
  const dispatch = useDispatch();
  const { id } = useParams();
  const presentationId = id as string;

  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);
  const emptyKind = useEmptyFrameKind();
  const selectedSprites = useSelector((state: State) => state.frames.currentSprites);
  const nextFrame = useSelector((state: State) => state.frames.nextFrame);
  const framesList = useSelector((state: State) => state.frames.frames);
  const background = useCurrentFrameBackground();
  const scale = useSelector((state: State) => state.canvas.scale);
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const viewportRef = useRef<any>(null);

  // LOADING AND SAVING
  const { isLoading, hasLoadedRef } = usePresentationLoader(presentationId);
  const canvasSize = useMemo(
    () => ({ width: canvasWidth, height: canvasHeight }),
    [canvasWidth, canvasHeight],
  );
  // Debounced save to the DB, with retries and a sign-in prompt when it fails.
  useAutosave(presentationId, framesList, canvasSize, hasLoadedRef);
  useMissingThumbnails(presentationId, framesList, canvasSize, hasLoadedRef);
  useFramePreview();
  useGridSettingsStorage();

  // CANVAS BEHAVIOUR
  const viewport = useCanvasViewport({ scrollContainerRef, stageRef, isLoading });
  const editing = useSpriteEditing({ stageReady: viewport.stageReady });
  const snapping = useSnapping(editing.trRef, editing.shapeRefs);
  const followArrows = useArrowFollowing(editing.shapeRefs);
  const dragSelect = useDragSelect({ stageRef, viewportRef });
  const contextMenu = useContextMenu(stageRef);
  const drop = useSidebarDrop(stageRef);
  const tools = usePanning(scrollContainerRef);
  useCanvasShortcuts();

  // One arrow that runs between two points is edited by its ends instead of a
  // box around it.
  const only = selectedSprites.length === 1 ? selectedSprites[0] : null;
  const connector = only && isArrowSprite(only) && isConnector(only) ? only : null;

  // The pointer shape over a sprite.
  const [cursor, setCursor] = useState("default");
  // Holding Space stops objects taking the mouse, so the cursor a sprite last
  // set would linger.
  useEffect(() => {
    if (!tools.objectsInteractive) setCursor("default");
  }, [tools.objectsInteractive]);

  // STYLING
  // Percentages resolve against #editor-workspace (the card's body row), not
  // the viewport. The panels take their space from the canvas area rather
  // than lying over it, so nothing hides behind them.
  const { leftWidth, rightWidth, framesHeight } = usePanelLayout();
  const containerStyle: React.CSSProperties = {
    height: `calc(100% - ${framesHeight}px)`,
    display: "flex",
    flexDirection: "column",
    marginLeft: leftWidth,
    marginRight: rightWidth,
    width: `calc(100% - ${rightWidth + leftWidth}px)`,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    transition: "all 0.3s ease-out",
  };

  // LOADING SCREEN
  if (isLoading) {
    return <CircularProgress />;
  }

  // CANVAS COMPONENT
  return (
    <div style={containerStyle} id="main-canvas">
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
        <ContextMenu
          menuState={contextMenu.menuState}
          setMenuState={contextMenu.setMenuState}
        />
        <div
          id="scroll-container"
          // Scrollbars always show, so the visible size doesn't change when
          // content starts or stops overflowing (which would move the
          // padding, and back).
          style={{ width: "100%", height: "100%", overflow: "scroll" }}
          ref={scrollContainerRef}
          onScroll={viewport.positionStage}
        >
          <div
            id="large-container"
            style={{
              position: "relative",
              width: viewport.scrollWidth,
              height: viewport.scrollHeight,
              backgroundColor: cssVar("canvas"),
            }}
            ref={(el) => {
              drop(el);
            }}
          >
            <div
              id="container"
              style={{
                position: "sticky",
                top: 0,
                left: 0,
                width: viewport.viewSize.width,
                height: viewport.viewSize.height,
                cursor: tools.cursor ?? cursor,
                // The workspace's dots, moved with the canvas (see CANVAS_X).
                backgroundImage: `radial-gradient(${cssVar("canvas-dot")} 1px, transparent 1px)`,
                backgroundSize: "20px 20px",
                backgroundPosition: `var(${CANVAS_X}, 0) var(${CANVAS_Y}, 0)`,
              }}
            >
              {viewport.stageReady && (
              <React.Suspense>
                <Stage
                  width={viewport.viewSize.width}
                  height={viewport.viewSize.height}
                  ref={stageRef}
                  onClick={(e: any) => {
                    if (tools.consumeClick()) return;
                    if (dragSelect.didDragSelect.current) {
                      dragSelect.didDragSelect.current = false;
                      return;
                    }
                    const emptySpace =
                      e.target === e.target.getStage() ||
                      e.target === viewportRef.current;
                    if (!emptySpace) return;

                    dispatch(unselectAllSprites());
                  }}
                  onMouseDown={(e: any) => {
                    if (tools.onMouseDown(e)) return;
                    dragSelect.onMouseDown(e);
                  }}
                  onMouseMove={dragSelect.onMouseMove}
                  onMouseUp={dragSelect.onMouseUp}
                  onContextMenu={contextMenu.onContextMenu}
                  // x/y are set by positionStage from the scroll position.
                  scale={{ x: scale, y: scale }}
                >
                  {/* While Space is held the stage takes every press, to pan,
                      and objects can't be picked up or dragged. */}
                  <Layer listening={tools.objectsInteractive}>
                    {/* The canvas lifts off the workspace on two shadows, a
                        soft wide one and a tight one along its edge. Konva
                        scales shadows and corners with the zoom, so they're
                        divided by it to stay the same on screen. */}
                    <Rect
                      x={0}
                      y={0}
                      width={canvasWidth}
                      height={canvasHeight}
                      cornerRadius={SLIDE_RADIUS / scale}
                      fill={backdropColor(background)}
                      shadowColor={color.ink}
                      shadowBlur={32 / scale}
                      shadowOffset={{ x: 0, y: 12 / scale }}
                      shadowOpacity={0.1}
                      listening={false}
                    />
                    <Rect
                      ref={viewportRef}
                      x={0}
                      y={0}
                      width={canvasWidth}
                      height={canvasHeight}
                      cornerRadius={SLIDE_RADIUS / scale}
                      fill={backdropColor(background)}
                      shadowColor={color.ink}
                      shadowBlur={2 / scale}
                      shadowOffset={{ x: 0, y: 1 / scale }}
                      shadowOpacity={0.06}
                    />
                    {/* Neither takes the mouse, so presses on the background
                        still count as empty canvas. Clipped to the canvas's
                        rounded corners. */}
                    <Group
                      listening={false}
                      clipFunc={(ctx: any) => roundedRect(ctx, canvasWidth, canvasHeight, SLIDE_RADIUS / scale)}
                    >
                      <FrameBackdrop
                        background={background}
                        width={canvasWidth}
                        height={canvasHeight}
                        withoutColor
                      />
                    </Group>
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
                      const id = s.id.toString();
                      // Kept between renders: React can render without
                      // applying the result, and a new ref would stay empty.
                      editing.shapeRefs.current[s.id] ??= React.createRef();
                      return (
                        <CanvasSpriteNode
                          key={s.id}
                          sprite={s}
                          nextFrameSprite={nextFrame?.sprites.find(
                            (s2) => s2.id.toString() === id,
                          )}
                          isSelected={selectedSprites.some(
                            (s2) => s2.id.toString() === id,
                          )}
                          nodeRef={editing.shapeRefs.current[s.id]}
                          onSelect={editing.selectSprite}
                          onDragMove={(e) => {
                            snapping.onDragMove(e);
                            followArrows();
                          }}
                          onDragEnd={(e, originalPos) => {
                            snapping.clearGuides();
                            editing.onDragEnd(e, originalPos);
                          }}
                          onCursor={setCursor}
                        />
                      );
                    })}
                    {selectedSprites.length > 1 &&
                      selectedSprites.map((s: Sprite) => {
                        // An arrow can reach outside its own box.
                        const box = isArrowSprite(s)
                          ? arrowDrawing(s).bounds
                          : { x: 0, y: 0, width: s.width, height: s.height };
                        return (
                          <Rect
                            key={`sprite-highlight-${s.id}`}
                            x={s.position.x}
                            y={s.position.y}
                            width={box.width}
                            height={box.height}
                            offsetX={s.width / 2 - box.x}
                            offsetY={s.height / 2 - box.y}
                            rotation={s.rotation}
                            stroke={color.accent}
                            strokeWidth={1.5 / scale}
                            fill="rgba(46, 125, 91, 0.06)"
                            listening={false}
                          />
                        );
                      })}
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
                          stroke="rgba(46, 125, 91, 0.55)"
                          strokeWidth={1 / scale}
                          dash={[6 / scale, 3 / scale]}
                          fill="transparent"
                          listening={false}
                        />
                      );
                    })}
                    {dragSelect.selectionRect.visible && (
                      <Rect
                        x={dragSelect.selectionRect.x}
                        y={dragSelect.selectionRect.y}
                        width={dragSelect.selectionRect.width}
                        height={dragSelect.selectionRect.height}
                        fill="rgba(46, 125, 91, 0.08)"
                        stroke={color.accent}
                        strokeWidth={1 / scale}
                        listening={false}
                      />
                    )}
                    {selectedSprites.length > 0 && (
                      <Transformer
                        ref={editing.trRef}
                        // Still attached to a connector, for dragging it.
                        resizeEnabled={!connector}
                        rotateEnabled={!connector}
                        borderEnabled={!connector}
                        // Small white square handles on a green outline.
                        borderStroke={color.accent}
                        borderStrokeWidth={1.5}
                        anchorStroke={color.accent}
                        anchorStrokeWidth={1.5}
                        anchorFill="#fff"
                        anchorSize={8}
                        anchorCornerRadius={2}
                        boundBoxFunc={(oldBox, newBox) => {
                          // limit resize
                          if (newBox.width < 5 || newBox.height < 5) {
                            return oldBox;
                          }
                          return newBox;
                        }}
                        anchorDragBoundFunc={snapping.snapAnchor}
                        rotationSnaps={ROTATION_SNAPS}
                        onTransform={(e) => {
                          editing.onTransform();
                          snapping.onTransform(e);
                          followArrows();
                        }}
                        onTransformEnd={(e) => {
                          snapping.clearGuides();
                          editing.onTransformEnd(e);
                        }}
                        // The rotate handle hangs below the selection and
                        // leaves the space above to the object toolbar.
                        rotateAnchorAngle={180}
                        rotateAnchorOffset={ROTATE_ANCHOR_OFFSET}
                      />
                    )}
                    {connector && (
                      <ArrowEnds
                        key={connector.id}
                        arrow={connector}
                        shapeRefs={editing.shapeRefs}
                        scale={scale}
                        onCursor={setCursor}
                      />
                    )}
                    <AlignmentGuides guidesRef={snapping.guidesRef} scale={scale} />
                    <RotationLabel rotatingRef={snapping.rotatingRef} trRef={editing.trRef} />
                  </Layer>
                </Stage>
              </React.Suspense>
              )}
              {viewport.stageReady && (
                <ObjectToolbar shapeRefs={editing.shapeRefs} trRef={editing.trRef} />
              )}
              {viewport.stageReady && emptyKind && <EmptyFrameHint kind={emptyKind} />}
              {viewport.stageReady && <FrameTitle />}
            </div>
          </div>
        </div>
      </div>
      {emptyKind === "first-run" && <StartHereCallout />}
      <PropertiesBar />
      <DeleteToast />
      <CanvasControls onFit={viewport.fitToScreen} />
    </div>
  );
}
