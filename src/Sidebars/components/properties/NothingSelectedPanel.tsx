"use client";

import { Box, Tooltip } from "@mui/material";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setCanvasSize } from "../../../Canvas/actions";
import { CANVAS_MAX_SIZE, CANVAS_MIN_SIZE, CANVAS_SIZE_PRESETS } from "../../../constants";
import { setFrameTitle } from "../../../Frames/actions";
import { getFrameLabel } from "../../../Frames/reducers/frames";
import { resizePresentationCanvas } from "../../../Header/actions";
import State from "../../../stateInterface";
import Icon from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import BackgroundPicker from "./BackgroundPicker";
import { Field, Hint, OptionTile, Row, Section } from "./controls";

// With nothing selected the panel edits the current frame and the presentation.
export default function NothingSelectedPanel() {
  const currentFrame = useSelector((state: State) => state.frames.currentFrame);
  const frames = useSelector((state: State) => state.frames.frames);
  const index = frames.findIndex((f) => f.id === currentFrame.id);
  const positionLabel = getFrameLabel(null, index);
  const label = getFrameLabel(currentFrame, index);

  return (
    <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <Box sx={{ p: "14px 16px 12px", display: "flex", alignItems: "center", gap: "10px", borderBottom: `1px solid ${cssVar("hairline")}` }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            flexShrink: 0,
            borderRadius: cssVar("radius-md"),
            bgcolor: cssVar("fill"),
            color: cssVar("ink-3"),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="frame" size={18} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box component="p" sx={{ m: 0, font: `600 14px ${cssVar("font-sans")}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {label === positionLabel ? positionLabel : `${positionLabel} · ${label}`}
          </Box>
          <Box component="p" sx={{ m: "2px 0 0", font: `500 12px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
            Nothing selected · click an object to edit it
          </Box>
        </Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        <FrameSection />
        <PresentationSection />
        <Box sx={{ p: "14px 16px", display: "flex", gap: "10px", alignItems: "flex-start", color: cssVar("muted") }}>
          <Box component="span" sx={{ display: "inline-flex", flexShrink: 0, mt: "1px" }}>
            <Icon name="grid" size={16} />
          </Box>
          <Box component="p" sx={{ m: 0, font: `500 12px/1.45 ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
            The grid and snapping are in the view controls at the bottom right of the canvas.
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

// The current frame's title and background. Clearing the title removes the
// custom one and the frame falls back to "Frame N".
function FrameSection() {
  const dispatch = useDispatch();
  const currentFrame = useSelector((state: State) => state.frames.currentFrame);
  const frames = useSelector((state: State) => state.frames.frames);
  const index = frames.findIndex((f) => f.id === currentFrame.id);
  const positionLabel = getFrameLabel(null, index);
  const savedTitle = getFrameLabel(currentFrame, index) === positionLabel ? "" : currentFrame.title.trim();

  return (
    <Section title="This frame">
      <Row label="Name">
        <Field
          ariaLabel="Frame name"
          value={savedTitle}
          placeholder={positionLabel}
          onCommit={(title) => {
            if (title.trim() !== savedTitle) dispatch(setFrameTitle(currentFrame.id, title));
          }}
        />
      </Row>
      <BackgroundPicker />
    </Section>
  );
}

const isValidCanvasSize = (n: number) => Number.isInteger(n) && n >= CANVAS_MIN_SIZE && n <= CANVAS_MAX_SIZE;

// The presentation's canvas size. A preset applies on pick; typed sizes apply
// on Enter or blur, since each apply is a database write and a half-typed
// value (1200 passes through 120) would resize the canvas. Sprites keep their
// coordinates, so shrinking the canvas can leave some outside it.
function PresentationSection() {
  const dispatch = useDispatch();
  const { id: presentationId } = useParams<{ id: string }>();
  const width = useSelector((state: State) => state.canvas.width);
  const height = useSelector((state: State) => state.canvas.height);
  const [saveError, setSaveError] = useState(false);

  const applySize = async (newWidth: number, newHeight: number) => {
    if (!isValidCanvasSize(newWidth) || !isValidCanvasSize(newHeight)) return;
    if (newWidth === width && newHeight === height) return;
    const previous = { width, height };
    setSaveError(false);
    dispatch(setCanvasSize(newWidth, newHeight));
    const { success } = await resizePresentationCanvas(presentationId, newWidth, newHeight);
    if (!success) {
      dispatch(setCanvasSize(previous.width, previous.height));
      setSaveError(true);
    }
  };

  const invalid = (v: string) => !isValidCanvasSize(Number(v));

  return (
    <Section
      title="Presentation"
      aside={<Box component="span" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}>Applies to all frames</Box>}
    >
      <Box role="radiogroup" aria-label="Slide size" sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "6px" }}>
        {CANVAS_SIZE_PRESETS.map((p) => {
          // The slide's shape, fitted in a 30px box.
          const scale = 30 / Math.max(p.width, p.height);
          return (
            <Tooltip key={p.label} title={`${p.label} · ${p.width} × ${p.height}`} placement="top">
              {/* Tooltip needs a child that takes a ref; the span fills the grid cell. */}
              <Box component="span" sx={{ display: "grid", minWidth: 0 }}>
              <OptionTile
                label={p.short}
                selected={p.width === width && p.height === height}
                onClick={() => applySize(p.width, p.height)}
              >
                <Box sx={{ height: 34, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Box
                    sx={{
                      width: Math.round(p.width * scale),
                      height: Math.round(p.height * scale),
                      border: "1.5px solid currentColor",
                      borderRadius: "3px",
                      boxSizing: "border-box",
                    }}
                  />
                </Box>
              </OptionTile>
              </Box>
            </Tooltip>
          );
        })}
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
        <Field
          prefix="W"
          type="number"
          ariaLabel="Width in pixels"
          value={width}
          min={CANVAS_MIN_SIZE}
          max={CANVAS_MAX_SIZE}
          invalid={invalid}
          onCommit={(v) => applySize(Number(v), height)}
        />
        <Field
          prefix="H"
          type="number"
          ariaLabel="Height in pixels"
          value={height}
          min={CANVAS_MIN_SIZE}
          max={CANVAS_MAX_SIZE}
          invalid={invalid}
          onCommit={(v) => applySize(width, Number(v))}
        />
      </Box>
      <Hint tone={saveError ? "danger" : "muted"}>
        {saveError
          ? "Couldn't save the new size. Please try again."
          : `${CANVAS_MIN_SIZE}–${CANVAS_MAX_SIZE} px, whole numbers · content keeps its position`}
      </Hint>
    </Section>
  );
}
