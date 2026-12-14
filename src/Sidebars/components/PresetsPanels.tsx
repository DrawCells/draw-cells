"use client";

import { Box, ButtonBase } from "@mui/material";
import { ReactNode, useEffect } from "react";
import { useDrag } from "react-dnd";
import { getEmptyImage } from "react-dnd-html5-backend";
import { useSelector } from "react-redux";
import { arrowGeometry } from "../../helpers";
import { canvasFontFamily } from "../../Sprites/fonts";
import State from "../../stateInterface";
import { cssVar } from "../../ui/tokens";
import { PRESET_DRAG_TYPE, PresetDragItem, PresetId, presetSprite, TEXT_PRESETS } from "../presets";
import { usePlacePreset } from "../usePlacePreset";

const FONT_STACK = {
  Inter: cssVar("font-sans"),
  Nunito: cssVar("font-display"),
};

// The left panel's Text tab: type styles to click onto the slide or drag
// where they should go.
export function TextPanel() {
  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: "12px 12px 24px", display: "flex", flexDirection: "column", gap: 1 }}>
      <Intro>Click to add to the slide, or drag it where you want it.</Intro>
      {TEXT_PRESETS.map((p) => (
        <PresetButton key={p.id} preset={p.id} label={`Add ${p.label}`} variant="text">
          <Box
            component="span"
            sx={{
              font: `${p.bold ? 700 : 500} ${p.fontSize}px/1.25 ${FONT_STACK[p.fontFamily]}`,
              color: p.fill,
              ...(p.id === "overline" ? { fontWeight: 600, letterSpacing: ".08em" } : {}),
            }}
          >
            {p.label}
          </Box>
          <Box component="span" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
            {p.hint}
          </Box>
        </PresetButton>
      ))}
    </Box>
  );
}

// The left panel's Arrows tab. For now a plain arrow; its ends, line and
// colour are set on the canvas once it's there.
export function ArrowsPanel() {
  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: "12px 12px 24px" }}>
      <Intro>Click to add to the slide, or drag it where you want it.</Intro>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, mt: "10px" }}>
        <PresetButton preset="arrow" label="Add Arrow" variant="tile">
          <svg width="96" height="40" viewBox="0 0 96 40" fill="none" stroke="#17221D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 20h72" />
            <path d="M74 13l8 7-8 7" />
          </svg>
          <span>Arrow</span>
        </PresetButton>
      </Box>
    </Box>
  );
}

function Intro({ children }: { children: ReactNode }) {
  return (
    <Box component="p" sx={{ m: "0 2px 4px", font: `500 12px/1.45 ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
      {children}
    </Box>
  );
}

// A preset: a click adds it in the middle of the slide, a drag drops it
// under the pointer (see useSidebarDrop). The drag shows PresetDragPreview
// in place of the browser's picture of the tile.
function PresetButton({
  preset,
  label,
  variant,
  children,
}: {
  preset: PresetId;
  label: string;
  variant: "text" | "tile";
  children: ReactNode;
}) {
  const place = usePlacePreset();
  const [, drag, preview] = useDrag(
    () => ({ type: PRESET_DRAG_TYPE, item: { preset } satisfies PresetDragItem }),
    [preset],
  );
  useEffect(() => {
    preview(getEmptyImage(), { captureDraggingState: true });
  }, [preview]);

  return (
    <ButtonBase
      ref={drag as any}
      aria-label={label}
      onClick={() => place(preset)}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        ...(variant === "text"
          ? { alignItems: "flex-start", width: "100%", p: "10px 12px", textAlign: "left" }
          : { alignItems: "center", p: "8px 4px", font: `500 11px/1.25 ${cssVar("font-sans")}`, color: cssVar("ink-2"), textAlign: "center" }),
        border: `1px solid ${cssVar("line")}`,
        borderRadius: cssVar("radius-lg"),
        bgcolor: cssVar("surface"),
        cursor: "grab",
        "&:hover": { borderColor: cssVar("accent"), bgcolor: cssVar("tint-soft") },
        "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 2 },
      }}
    >
      {children}
    </ButtonBase>
  );
}

// What follows the pointer while a preset is dragged: the text or arrow as it
// will land, at the canvas's zoom, centred on the pointer as the drop is.
export function PresetDragPreview({ preset }: { preset: PresetId }) {
  const scale = useSelector((state: State) => state.canvas.scale);
  const sprite = presetSprite(preset, { x: 0, y: 0 });
  const width = sprite.width * scale;
  const height = sprite.height * scale;

  if (sprite.kind === "arrow") {
    const { strokeWidth, pointerWidth, pointerLength } = arrowGeometry(width, height);
    const mid = height / 2;
    const colour = sprite.stroke || "#000000";
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: "block", overflow: "visible", opacity: 0.85 }} aria-hidden="true">
        <line x1={0} y1={mid} x2={width - pointerLength} y2={mid} stroke={colour} strokeWidth={strokeWidth} />
        <polygon
          points={`${width - pointerLength},${mid - pointerWidth / 2} ${width},${mid} ${width - pointerLength},${mid + pointerWidth / 2}`}
          fill={colour}
          stroke={colour}
          strokeWidth={strokeWidth}
        />
      </svg>
    );
  }

  if (sprite.kind !== "text") return null;
  return (
    <Box
      sx={{
        width,
        height,
        display: "flex",
        alignItems: "center",
        boxSizing: "border-box",
        outline: `1px dashed ${cssVar("accent")}`,
        bgcolor: "rgba(255,255,255,.7)",
        opacity: 0.9,
        whiteSpace: "nowrap",
        font: `${(sprite.fontStyle ?? "").includes("bold") ? 700 : 400} ${sprite.fontSize * scale}px/1 ${canvasFontFamily(sprite.fontFamily)}`,
        color: sprite.fill || "#000000",
      }}
    >
      {sprite.text}
    </Box>
  );
}
