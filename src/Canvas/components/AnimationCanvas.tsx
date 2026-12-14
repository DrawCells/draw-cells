"use client";

import { Box, CircularProgress } from "@mui/material";
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { Layer, Rect, Shape, Stage, Transformer } from "react-konva";
import { useDispatch, useSelector } from "react-redux";
import { useParams } from "next/navigation";
import { usePanelLayout } from "../../Sidebars/usePanelLayout";
import { unselectAllSprites } from "../../Frames/actions";
import { backdropColor } from "../../Frames/background";
import { Sprite } from "../../Frames/reducers/frames";
import { useCurrentFrameBackground } from "../../Frames/useCurrentFrameBackground";
import Header from "../../Header/components/CanvasHeader";
import PresentationModal from "../../Presentation/components/PresentationModal";
import FramesStrip from "../../Sidebars/components/frames/FramesStrip";
import PropertiesSidebar, {
  PropertiesSidebarPlaceholder,
} from "../../Sidebars/components/PropertiesSidebar";
import LeftSidebar from "../../Sidebars/components/LeftSidebar";
import State from "../../stateInterface";
import { gridLines } from "../grid";
import { useAutosave } from "../hooks/useAutosave";
import { useCanvasShortcuts } from "../hooks/useCanvasShortcuts";
import { useCanvasViewport } from "../hooks/useCanvasViewport";
import { useContextMenu } from "../hooks/useContextMenu";
import { useDragSelect } from "../hooks/useDragSelect";
import { useFramePreview } from "../hooks/useFramePreview";
import { useGridSettingsStorage } from "../hooks/useGridSettingsStorage";
import { useGridSnapping } from "../hooks/useGridSnapping";
import { useMissingThumbnails } from "../hooks/useMissingThumbnails";
import { useOpenAssistantFromUrl } from "../hooks/useOpenAssistantFromUrl";
import { usePanning } from "../hooks/usePanning";
import { usePresentationLoader } from "../hooks/usePresentationLoader";
import { useSidebarDrop } from "../hooks/useSidebarDrop";
import { useSpriteEditing } from "../hooks/useSpriteEditing";
import CanvasControls from "./CanvasControls";
import CanvasSpriteNode from "./CanvasSpriteNode";
import { cssVar } from "../../ui/tokens";
import ContextMenu from "./ContextMenu";
import DeleteToast from "./DeleteToast";
import FrameBackdrop from "./FrameBackdrop";
import ObjectToolbar, { ROTATE_ANCHOR_OFFSET } from "./ObjectToolbar";
import { FeatureFlagListener } from "../../FeatureFlags/FeatureGate";
import { CustomDragLayer } from "./CustomDragLayer";
import PropertiesBar from "./PropertiesBar";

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

function AnimationCanvas() {
  const dispatch = useDispatch();
  const { id } = useParams();
  const presentationId = id as string;

  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);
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
  const snapping = useGridSnapping(editing.trRef);
  const dragSelect = useDragSelect({ stageRef, viewportRef });
  const contextMenu = useContextMenu(stageRef);
  const drop = useSidebarDrop(stageRef);
  const tools = usePanning(scrollContainerRef);
  useCanvasShortcuts();

  // The pointer shape over a sprite.
  const [cursor, setCursor] = useState("default");
  // Holding Space stops objects taking the mouse, so the cursor a sprite last
  // set would linger.
  useEffect(() => {
    if (!tools.objectsInteractive) setCursor("default");
  }, [tools.objectsInteractive]);
  // The floating toolbar over the selection, behind the object_toolbar flag.
  const [objectToolbar, setObjectToolbar] = useState(false);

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
              backgroundColor: "#f0f0f0",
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
                      fill={backdropColor(background)}
                    />
                    {/* Doesn't take the mouse, so presses on the background
                        still count as empty canvas. */}
                    <FrameBackdrop
                      background={background}
                      width={canvasWidth}
                      height={canvasHeight}
                      withoutColor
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
                      const id = s.id.toString();
                      editing.shapeRefs.current[s.id] = React.createRef();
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
                          onDragMove={snapping.onDragMove}
                          onDragEnd={editing.onDragEnd}
                          onCursor={setCursor}
                        />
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
                    {dragSelect.selectionRect.visible && (
                      <Rect
                        x={dragSelect.selectionRect.x}
                        y={dragSelect.selectionRect.y}
                        width={dragSelect.selectionRect.width}
                        height={dragSelect.selectionRect.height}
                        fill="rgba(0, 161, 255, 0.1)"
                        stroke="rgba(0, 161, 255, 0.8)"
                        strokeWidth={1 / scale}
                        listening={false}
                      />
                    )}
                    {selectedSprites.length > 0 && (
                      <Transformer
                        ref={editing.trRef}
                        boundBoxFunc={(oldBox, newBox) => {
                          // limit resize
                          if (newBox.width < 5 || newBox.height < 5) {
                            return oldBox;
                          }
                          return newBox;
                        }}
                        anchorDragBoundFunc={snapping.snapAnchor}
                        onTransformEnd={editing.onTransformEnd}
                        // With the object toolbar, the rotate handle hangs
                        // below the selection and leaves the space above to it.
                        {...(objectToolbar && {
                          rotateAnchorAngle: 180,
                          rotateAnchorOffset: ROTATE_ANCHOR_OFFSET,
                        })}
                      />
                    )}
                  </Layer>
                </Stage>
              </React.Suspense>
              )}
              <FeatureFlagListener flag="object_toolbar" onChange={setObjectToolbar} />
              {viewport.stageReady && objectToolbar && (
                <ObjectToolbar shapeRefs={editing.shapeRefs} trRef={editing.trRef} />
              )}
            </div>
          </div>
        </div>
      </div>
      {sprites?.length === 0 && (
        // An empty frame says where things come from. Doesn't take the mouse.
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            pointerEvents: "none",
            zIndex: 1,
          }}
        >
          <Box component="p" sx={{ m: 0, font: `700 18px ${cssVar("font-display")}`, color: cssVar("ink") }}>
            Blank frame
          </Box>
          <Box component="p" sx={{ m: 0, font: `500 13px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
            Add illustrations, text or arrows from the left panel
          </Box>
        </Box>
      )}
      <PropertiesBar />
      <DeleteToast />
      <CanvasControls onFit={viewport.fitToScreen} />
    </div>
  );
}
