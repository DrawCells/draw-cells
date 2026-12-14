"use client";

import { Box, ButtonBase } from "@mui/material";
import { ReactNode } from "react";
import { useDrag } from "react-dnd";
import { cssVar } from "../../ui/tokens";
import { PRESET_DRAG_TYPE, PresetDragItem, PresetId, TEXT_PRESETS } from "../presets";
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
// under the pointer (see useSidebarDrop).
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
  const [, drag] = useDrag(
    () => ({ type: PRESET_DRAG_TYPE, item: { preset } satisfies PresetDragItem }),
    [preset],
  );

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
