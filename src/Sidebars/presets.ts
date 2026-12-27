import type { NewSprite } from "../Frames/actions";
import { newArrowSprite, DEFAULT_ARROW_LENGTH } from "../Canvas/tools";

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

export type PresetId = TextPreset["id"] | "arrow";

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
  if (id === "arrow") {
    const half = DEFAULT_ARROW_LENGTH / 2;
    return newArrowSprite({ x: at.x - half, y: at.y }, { x: at.x + half, y: at.y });
  }
  const preset = TEXT_PRESETS.find((p) => p.id === id) ?? TEXT_PRESETS[2];
  return textSprite(preset, at);
}
