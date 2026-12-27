"use client";

import { Box, ButtonBase } from "@mui/material";
import { ReactNode, useEffect } from "react";
import { useDrag } from "react-dnd";
import { getEmptyImage } from "react-dnd-html5-backend";
import { useSelector } from "react-redux";
import { arrowDrawing } from "../../Sprites/arrow";
import { canvasFontFamily } from "../../Sprites/fonts";
import State from "../../stateInterface";
import { cssVar } from "../../ui/tokens";
import { ARROW_PRESETS, ArrowPreset, PRESET_DRAG_TYPE, PresetDragItem, PresetId, presetSprite, TEXT_PRESETS } from "../presets";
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

// Each arrow preset's picture, from the design.
const ARROW_PICTURES: Record<ArrowPreset["id"], ReactNode> = {
  "arrow-activation": <path d="M10 20h72M74 13l8 7-8 7" />,
  "arrow-inhibition": (
    <>
      <path d="M10 20h70" />
      <path d="M81 11v18" strokeWidth="3" />
    </>
  ),
  "arrow-reversible": <path d="M10 15h72M76 10l6 5M86 25H14M20 30l-6-5" />,
  "arrow-curved": <path d="M10 30C30 4 62 4 82 24M73 22l9 2-1-9" />,
  "arrow-dashed": (
    <>
      <path d="M10 20h72" strokeDasharray="5 6" />
      <path d="M74 13l8 7-8 7" />
    </>
  ),
  "arrow-double": <path d="M14 20h68M74 13l8 7-8 7M22 13l-8 7 8 7" />,
  "arrow-elbow": <path d="M10 30h34V10h38M74 3l8 7-8 7" />,
  "arrow-cycle": <path d="M60 9a14 14 0 1 1-24 2M30 6l6 5-7 3" />,
  "arrow-block": <path d="M10 14h54V6l22 14-22 14v-8H10z" fill="#E3F1E9" stroke="#1C5A40" />,
};

// The left panel's Arrows tab: the kinds of arrow to click onto the slide or
// drag where they should go.
export function ArrowsPanel() {
  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: "12px 12px 24px" }}>
      <Intro>Drag onto the slide, then drag either end onto an object to connect it.</Intro>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, mt: "10px" }}>
        {ARROW_PRESETS.map((p) => (
          <PresetButton key={p.id} preset={p.id} label={`Add ${p.label}`} variant="tile">
            <svg width="96" height="40" viewBox="0 0 96 40" fill="none" stroke="#17221D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {ARROW_PICTURES[p.id]}
            </svg>
            <span>{p.label}</span>
          </PresetButton>
        ))}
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
    // Drawn in canvas units and scaled, turned about the middle of its box.
    const { color, parts } = arrowDrawing(sprite);
    return (
      <svg width={width} height={height} viewBox={`0 0 ${sprite.width} ${sprite.height}`} style={{ display: "block", overflow: "visible", opacity: 0.85 }} aria-hidden="true">
        <g transform={`rotate(${sprite.rotation} ${sprite.width / 2} ${sprite.height / 2})`}>
          {parts.map((part) => (
            <path
              key={part.d}
              d={part.d}
              fill={part.fill ?? "none"}
              stroke={part.strokeWidth ? color : "none"}
              strokeWidth={part.strokeWidth}
              strokeDasharray={part.dash?.join(" ")}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </g>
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
