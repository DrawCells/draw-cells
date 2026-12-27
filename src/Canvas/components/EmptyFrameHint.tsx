"use client";

import { Box, ButtonBase } from "@mui/material";
import { ReactNode, Suspense, useEffect } from "react";
import { useDragLayer } from "react-dnd";
import { useDispatch, useSelector } from "react-redux";
import FeatureGate from "../../FeatureFlags/FeatureGate";
import { useFeatureFlag } from "../../FeatureFlags/FeatureFlagsProvider";
import { frameHasContent, isNoBackground } from "../../Frames/background";
import { useCurrentFrameBackground } from "../../Frames/useCurrentFrameBackground";
import { openRightPanel } from "../../Sidebars/actions";
import { PRESET_DRAG_TYPE } from "../../Sidebars/presets";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { endFirstRun } from "../actions";
import { CANVAS_X, CANVAS_Y } from "../hooks/useCanvasViewport";

// The hints are laid out at the design's size, a canvas 720 px wide, then
// scaled to the canvas as drawn, so they zoom with it like anything on it.
const LAYOUT_WIDTH = 720;

export type EmptyFrameKind = "first-run" | "new-presentation" | "blank";

// Which hint an empty frame shows, if any. Only a frame with nothing on it
// and no background has one. Frame 1 of the owner's first presentation
// teaches how the editor works; frame 1 of any other offers ways to start;
// later frames get a quiet line.
export function useEmptyFrameKind(): EmptyFrameKind | null {
  useEndFirstRunOnContent();
  const empty = useSelector(
    (state: State) => state.frames.currentFrame.sprites.length === 0,
  );
  const first = useSelector(
    (state: State) =>
      state.frames.frames.findIndex(
        (f) => f.id === state.frames.currentFrame.id,
      ) <= 0,
  );
  const firstRun = useSelector((state: State) => state.canvas.firstRun);
  const plain = isNoBackground(useCurrentFrameBackground());
  if (!empty || !plain) return null;
  if (!first) return "blank";
  return firstRun ? "first-run" : "new-presentation";
}

// Ends first run as soon as any frame has something on it, so emptying the
// frame again shows the new-presentation hint rather than the teaching.
function useEndFirstRunOnContent() {
  const dispatch = useDispatch();
  const firstRun = useSelector((state: State) => state.canvas.firstRun);
  const started = useSelector(
    (state: State) =>
      state.canvas.firstRun &&
      (frameHasContent(state.frames.currentFrame) || state.frames.frames.some(frameHasContent)),
  );
  useEffect(() => {
    if (firstRun && started) dispatch(endFirstRun());
  }, [firstRun, started, dispatch]);
}

// An empty frame's hint, over the canvas. It sits in the pinned layer over
// the stage, placed by the scroll handler's variables, so it moves with the
// canvas. Only its buttons take the mouse, so drops, clicks and panning
// reach the stage beneath.
export default function EmptyFrameHint({ kind }: { kind: EmptyFrameKind }) {
  const scale = useSelector((state: State) => state.canvas.scale);
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);

  return (
    <Box
      sx={{
        position: "absolute",
        left: `var(${CANVAS_X}, 0)`,
        top: `var(${CANVAS_Y}, 0)`,
        width: LAYOUT_WIDTH,
        height: (LAYOUT_WIDTH * canvasHeight) / canvasWidth,
        transform: `scale(${(canvasWidth * scale) / LAYOUT_WIDTH})`,
        transformOrigin: "0 0",
        boxSizing: "border-box",
        pointerEvents: "none",
        zIndex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
      }}
    >
      {kind === "first-run" && <FirstRun />}
      {kind === "new-presentation" && (
        <Suspense fallback={null}>
          <NewPresentation />
        </Suspense>
      )}
      {kind === "blank" && <Blank />}
    </Box>
  );
}

// A library illustration, served from public/.
const TUBE_SRC = `/assets/cells/${encodeURIComponent("Laboratory materials")}/${encodeURIComponent(
  "1.5ml tube (sample) - blue.svg",
)}`;

// First run: a dashed drop zone that explains frames and points to the
// library and (ai_agent) the assistant, with a tube shown mid-drag onto it. While
// something from the left panel is really being dragged, the zone lights up
// and the pretend drag goes.
function FirstRun() {
  const dragging = useDragLayer(
    (monitor) =>
      monitor.isDragging() &&
      (monitor.getItemType() === "SPRITE" ||
        monitor.getItemType() === PRESET_DRAG_TYPE),
  );
  return (
    <>
      <Box
        sx={{
          position: "absolute",
          inset: "20px",
          border: `2px dashed ${dragging ? cssVar("accent") : "#9FCBB3"}`,
          borderRadius: "12px",
          bgcolor: dragging ? cssVar("tint") : "rgba(244,250,246,.92)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px",
          transition: "border-color .12s, background-color .12s",
        }}
      >
        <Box
          aria-hidden
          sx={{
            width: 52,
            height: 52,
            borderRadius: "14px",
            bgcolor: cssVar("tint"),
            color: cssVar("accent"),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="drop" size={26} />
        </Box>
        <Box
          component="p"
          sx={{
            m: 0,
            font: `800 21px ${cssVar("font-display")}`,
            color: cssVar("ink"),
          }}
        >
          Drop illustrations here
        </Box>
        <Box
          component="p"
          sx={{
            m: 0,
            maxWidth: 380,
            font: `500 13px/1.5 ${cssVar("font-sans")}`,
            color: cssVar("ink-3"),
          }}
        >
          Drag anything from the library on the left. Each frame is one step;
          objects that appear in two frames animate between them.
        </Box>
        <FeatureGate flag="ai_agent">
          <Box sx={{ display: "flex", gap: "8px", mt: "6px" }}>
            <DescribeButton>Describe it to the assistant</DescribeButton>
          </Box>
        </FeatureGate>
        <Box
          component="p"
          sx={{
            m: "2px 0 0",
            font: `500 12px ${cssVar("font-sans")}`,
            color: cssVar("muted"),
          }}
        >
          Tip: press{" "}
          <Box
            component="kbd"
            sx={{
              font: `700 12px ${cssVar("font-mono")}`,
              bgcolor: cssVar("surface"),
              border: "1px solid #DCE2DF",
              borderRadius: "4px",
              px: "5px",
            }}
          >
            /
          </Box>{" "}
          to search the library from anywhere
        </Box>
      </Box>
      {!dragging && <PretendDrag />}
    </>
  );
}

// A library tile for a 1.5 ml tube, tilted as if picked up, with the pointer
// on it: what dragging from the library looks like.
function PretendDrag() {
  return (
    <Box aria-hidden sx={{ position: "absolute", left: 470, top: "52.8%" }}>
      <Box
        sx={{
          width: 86,
          p: "8px 0 6px",
          boxSizing: "border-box",
          borderRadius: "10px",
          bgcolor: cssVar("surface"),
          border: `1.5px solid ${cssVar("accent")}`,
          boxShadow: "0 12px 28px rgba(23,34,29,.22)",
          transform: "rotate(-4deg)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "4px",
        }}
      >
        <Box
          component="img"
          src={TUBE_SRC}
          alt=""
          sx={{ height: 52, width: 40, objectFit: "contain" }}
        />
        <Box
          component="span"
          sx={{
            font: `600 11px ${cssVar("font-sans")}`,
            color: cssVar("brand-ink"),
          }}
        >
          1.5 ml tube
        </Box>
      </Box>
      <Box
        component="svg"
        width={22}
        height={26}
        viewBox="0 0 22 26"
        sx={{ position: "absolute", left: 70, top: 52 }}
      >
        <path
          d="M2 2 L2 20 L7 15.5 L10.5 23 L13.5 21.6 L10 14.5 L17 14.5 Z"
          fill={cssVar("ink")}
          stroke="#fff"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </Box>
    </Box>
  );
}

// A new presentation's empty first frame: ways to start, no teaching. With
// the ai_agent flag off, dragging is the only one.
function NewPresentation() {
  const isAiAgentEnabled = useFeatureFlag("ai_agent");
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "12px",
      }}
    >
      {isAiAgentEnabled && (
        <Box sx={{ display: "flex", gap: "8px" }}>
          <DescribeButton>Describe it</DescribeButton>
        </Box>
      )}
      <Box
        component="p"
        sx={{
          m: 0,
          font: `500 12px ${cssVar("font-sans")}`,
          color: cssVar("faint"),
        }}
      >
        {isAiAgentEnabled
          ? "or drag anything from the left panel"
          : "Drag anything from the left panel"}
      </Box>
    </Box>
  );
}

// Any later empty frame: a quiet line.
function Blank() {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "6px",
      }}
    >
      <Box
        component="p"
        sx={{
          m: 0,
          font: `700 18px ${cssVar("font-display")}`,
          color: cssVar("ink"),
        }}
      >
        Blank frame
      </Box>
      <Box
        component="p"
        sx={{
          m: 0,
          font: `500 13px ${cssVar("font-sans")}`,
          color: cssVar("muted"),
        }}
      >
        Add illustrations, text or arrows from the left panel
      </Box>
    </Box>
  );
}

// Opens the assistant, to describe the slide instead of building it. Only
// with the ai_agent flag.
function DescribeButton({ children }: { children: ReactNode }) {
  const dispatch = useDispatch();
  const busy = useSelector((state: State) => state.sidebars.isAiBusy);
  return (
    <ButtonBase
      onClick={() => dispatch(openRightPanel("assistant"))}
      disabled={busy}
      sx={{
        pointerEvents: "auto",
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        height: 34,
        px: "12px",
        border: `1px solid ${cssVar("line")}`,
        borderRadius: "8px",
        bgcolor: cssVar("surface"),
        font: `500 12px ${cssVar("font-sans")}`,
        color: cssVar("ink"),
        "&:hover": { borderColor: cssVar("line-accent") },
        "&.Mui-focusVisible": {
          outline: `2px solid ${cssVar("accent")}`,
          outlineOffset: 2,
        },
      }}
    >
      <Box
        component="span"
        sx={{ display: "inline-flex", color: cssVar("accent") }}
      >
        <Icon name="sparkle" size={15} />
      </Box>
      {children}
    </ButtonBase>
  );
}

// First run's "Start here" callout, pointing from the canvas's left edge at
// the library in the left panel. Shown while the library is open.
export function StartHereCallout() {
  const libraryOpen = useSelector(
    (state: State) =>
      state.sidebars.isSpritesOpen && state.sidebars.leftPanelTab === "library",
  );
  if (!libraryOpen) return null;
  return (
    <Box
      sx={{
        position: "absolute",
        left: 14,
        top: 92,
        zIndex: 7,
        display: "flex",
        alignItems: "center",
        pointerEvents: "none",
      }}
    >
      <Box
        component="span"
        sx={{
          width: 0,
          height: 0,
          borderTop: "7px solid transparent",
          borderBottom: "7px solid transparent",
          borderRight: `8px solid ${cssVar("brand")}`,
        }}
      />
      <Box
        component="span"
        sx={{
          maxWidth: 190,
          p: "10px 12px",
          borderRadius: "10px",
          bgcolor: cssVar("brand"),
          color: "#fff",
          font: `500 12px/1.4 ${cssVar("font-sans")}`,
          boxShadow: "0 8px 20px rgba(23,34,29,.25)",
        }}
      >
        <Box
          component="b"
          sx={{
            display: "block",
            mb: "2px",
            font: `700 13px ${cssVar("font-display")}`,
            color: cssVar("mint"),
          }}
        >
          Start here
        </Box>
        Drag an illustration from the library onto the slide.
      </Box>
    </Box>
  );
}
