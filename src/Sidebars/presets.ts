import type { NewSprite } from "../Frames/actions";
import { ARROW_HEIGHT, arrowFromPoints, ArrowStyle, DEFAULT_ARROW_LENGTH } from "../Sprites/arrow";

type Point = { x: number; y: number };

// What the Text and Arrows tabs carry while one of their presets is dragged
// onto the canvas.
export const PRESET_DRAG_TYPE = "PRESET";
export interface PresetDragItem {
  preset: PresetId;
}

export interface TextPreset {
  id: "title" | "subtitle" | "body" | "overline";
  label: string;
  // What the tile says about it: "Nunito 22 · bold".
  hint: string;
  text: string;
  fontFamily: "Inter" | "Nunito";
  fontSize: number;
  bold: boolean;
  fill: string;
}

// The Text tab's type styles, as the design sets them.
export const TEXT_PRESETS: TextPreset[] = [
  { id: "title", label: "Title", hint: "Nunito 22 · bold", text: "Title", fontFamily: "Nunito", fontSize: 22, bold: true, fill: "#17221D" },
  { id: "subtitle", label: "Subtitle", hint: "Nunito 16 · bold", text: "Subtitle", fontFamily: "Nunito", fontSize: 16, bold: true, fill: "#17221D" },
  { id: "body", label: "Body text", hint: "Inter 14", text: "Body text", fontFamily: "Inter", fontSize: 14, bold: false, fill: "#2B3631" },
  { id: "overline", label: "STEP OVERLINE", hint: "Inter 11 · caps", text: "STEP 1", fontFamily: "Inter", fontSize: 11, bold: true, fill: "#2E7D5B" },
];

export interface ArrowPreset {
  id: `arrow-${string}`;
  label: string;
  style: ArrowStyle;
  // How far the end is above the start; level when missing.
  rise?: number;
  // The box of an arrow that doesn't run between two points.
  size?: { width: number; height: number };
}

const INK = "#17221D";

// The Arrows tab's arrows, as the design names them. Each is a starting point:
// its ends, line, width, path and colour can all be changed once it's placed.
export const ARROW_PRESETS: ArrowPreset[] = [
  { id: "arrow-activation", label: "Activation", style: {} },
  { id: "arrow-inhibition", label: "Inhibition", style: { endCap: "bar" } },
  { id: "arrow-reversible", label: "Reversible", style: { path: "reversible" } },
  { id: "arrow-curved", label: "Curved", style: { path: "curved" } },
  { id: "arrow-dashed", label: "Dashed (translocation)", style: { dash: "dashed" } },
  { id: "arrow-double", label: "Double-headed", style: { startCap: "arrow" } },
  { id: "arrow-elbow", label: "Elbow", style: { path: "elbow" }, rise: 40 },
  { id: "arrow-cycle", label: "Cycle", style: { path: "cycle" }, size: { width: 72, height: 72 } },
  { id: "arrow-block", label: "Block arrow", style: { path: "block", stroke: "#1C5A40" }, size: { width: 120, height: 44 } },
];

export type PresetId = TextPreset["id"] | ArrowPreset["id"];

// A new arrow in the preset's style, centred on `at`.
function arrowSprite({ style, rise = 0, size }: ArrowPreset, at: Point): NewSprite {
  const half = { x: DEFAULT_ARROW_LENGTH / 2, y: rise / 2 };
  const box = size
    ? { position: { ...at }, ...size, rotation: 0 }
    : arrowFromPoints({ x: at.x - half.x, y: at.y + half.y }, { x: at.x + half.x, y: at.y - half.y }, ARROW_HEIGHT);
  return { kind: "arrow", stroke: INK, strokeWidth: 2, ...style, ...box };
}

// A new text box in the preset's style, centred on `at`. Sized to fit its
// text on one line with room to type more.
function textSprite(preset: TextPreset, at: Point): NewSprite {
  const width = Math.max(160, Math.round(preset.text.length * preset.fontSize * 0.62) + 24);
  const height = Math.round(preset.fontSize * 1.6);
  return {
    kind: "text",
    text: preset.text,
    fontSize: preset.fontSize,
    fontFamily: preset.fontFamily,
    fontStyle: preset.bold ? "bold" : "normal",
    fill: preset.fill,
    align: "left",
    position: { ...at },
    width,
    height,
    rotation: 0,
  };
}

// The sprite a preset adds, centred on `at`.
export function presetSprite(id: PresetId, at: Point): NewSprite {
  const arrow = ARROW_PRESETS.find((p) => p.id === id);
  if (arrow) return arrowSprite(arrow, at);
  const preset = TEXT_PRESETS.find((p) => p.id === id) ?? TEXT_PRESETS[2];
  return textSprite(preset, at);
}
