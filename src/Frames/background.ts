// A frame's background: a plain colour, or an image from the backgrounds
// library drawn over white, with how it fits the slide and how much it's
// dimmed. Frames store it in flat fields (backgroundUrl and friends), so
// presentations saved before colours, fit and dim existed load unchanged.

export type BackgroundFit = "fill" | "fit" | "tile";

export interface FrameBackground {
  // The library image's storage key ("backgrounds/…"), if there is one.
  url?: string;
  // The colour, as #RRGGBB. Only used without an image; absent means white.
  color?: string;
  // How the image fits the slide. Absent means fill.
  fit?: BackgroundFit;
  // How much the image is faded towards white, 0–MAX_BACKGROUND_DIM percent.
  dim?: number;
}

// The fields a frame keeps its background in.
export interface FrameBackgroundFields {
  backgroundUrl?: string;
  backgroundColor?: string;
  backgroundFit?: BackgroundFit;
  backgroundDim?: number;
}

export const DEFAULT_BACKGROUND_COLOR = "#FFFFFF";
export const MAX_BACKGROUND_DIM = 80;
// A tile's width with Tile, in canvas units.
export const BACKGROUND_TILE_WIDTH = 200;

// The preset colours. Plain white isn't one: it's no background ("None"),
// which Clear goes back to.
export const BACKGROUND_COLOURS: { name: string; value: string }[] = [
  { name: "Mist", value: "#F2F5F4" },
  { name: "Cream", value: "#FBF7EE" },
  { name: "Ice", value: "#EEF4FA" },
  { name: "Slate", value: "#26302C" },
];

export const BACKGROUND_FITS: { value: BackgroundFit; label: string }[] = [
  { value: "fill", label: "Fill" },
  { value: "fit", label: "Fit" },
  { value: "tile", label: "Tile" },
];

export function frameBackground(frame: FrameBackgroundFields): FrameBackground {
  return {
    url: frame.backgroundUrl || undefined,
    color: frame.backgroundColor,
    fit: frame.backgroundFit,
    dim: frame.backgroundDim,
  };
}

// The fields to set on a frame for each kind of change. Every field is named,
// so applying a patch also clears what no longer applies.

// A library image. Its fit and dim carry over from the image before.
export const imageBackground = (
  url: string,
  current: FrameBackground = {},
): FrameBackgroundFields => ({
  backgroundUrl: url,
  backgroundColor: undefined,
  backgroundFit: current.url ? current.fit : undefined,
  backgroundDim: current.url ? current.dim : undefined,
});

// A plain colour, in place of any image. White is the default, so it's stored
// as no colour at all.
export const colorBackground = (color: string): FrameBackgroundFields => ({
  backgroundUrl: undefined,
  backgroundColor:
    color.toUpperCase() === DEFAULT_BACKGROUND_COLOR ? undefined : color.toUpperCase(),
  backgroundFit: undefined,
  backgroundDim: undefined,
});

// Back to plain white.
export const noBackground = (): FrameBackgroundFields => colorBackground(DEFAULT_BACKGROUND_COLOR);

// The fields that store `bg`, normalised: defaults (white, fill, no dim) are
// left unset, and a colour is dropped when there's an image.
export const backgroundFields = (bg: FrameBackground): FrameBackgroundFields =>
  bg.url
    ? {
        ...imageBackground(bg.url),
        backgroundFit: bg.fit && bg.fit !== "fill" ? bg.fit : undefined,
        backgroundDim: bg.dim ? bg.dim : undefined,
      }
    : colorBackground(bg.color ?? DEFAULT_BACKGROUND_COLOR);

// Copies a frame with `fields` applied, leaving out the ones set to
// undefined so the saved frame doesn't carry empty keys.
export function withBackground<T extends FrameBackgroundFields>(
  frame: T,
  fields: FrameBackgroundFields,
): T {
  const next: any = { ...frame, ...fields };
  for (const key of Object.keys(fields) as (keyof FrameBackgroundFields)[]) {
    if (next[key] === undefined) delete next[key];
  }
  return next;
}

export const sameBackground = (a: FrameBackground, b: FrameBackground) =>
  JSON.stringify(backgroundFields(a)) === JSON.stringify(backgroundFields(b));

// A library image's display name, from its key:
// "backgrounds/cell_culture-dark.svg" -> "Cell culture dark".
export function backgroundName(key: string): string {
  const base = key.split("?")[0].split("/").pop() ?? "";
  const words = base.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Background";
}

// Whether a frame has no background: plain white, no image.
export const isNoBackground = (bg: FrameBackground) =>
  !bg.url && (bg.color ?? DEFAULT_BACKGROUND_COLOR).toUpperCase() === DEFAULT_BACKGROUND_COLOR;

// Whether a frame has anything on it: an object, or a background.
export const frameHasContent = (frame: FrameBackgroundFields & { sprites?: unknown[] | null }) =>
  (frame.sprites?.length ?? 0) > 0 || !isNoBackground(frameBackground(frame));

// What the panels call a frame's background: the image's name, the colour's
// name, "Custom" for a colour picked by hand, or "None".
export function backgroundLabel(bg: FrameBackground): string {
  if (bg.url) return backgroundName(bg.url);
  if (isNoBackground(bg)) return "None";
  const color = (bg.color ?? DEFAULT_BACKGROUND_COLOR).toUpperCase();
  return BACKGROUND_COLOURS.find((c) => c.value === color)?.name ?? "Custom";
}

// The colour under everything: an image always sits on white.
export const backdropColor = (bg: FrameBackground) =>
  bg.url ? DEFAULT_BACKGROUND_COLOR : (bg.color ?? DEFAULT_BACKGROUND_COLOR);

type Size = { width: number; height: number };

// The shapes that draw a background, bottom to top, in canvas units: the
// colour over the whole slide, then the image (placed by its fit), then a
// white wash for the dim. Konva attributes, so the editor (react-konva) and
// the offscreen renders (thumbnails, export) draw it the same way.
export type BackdropShape =
  | { kind: "Rect"; attrs: Record<string, any> }
  | { kind: "Image"; attrs: Record<string, any> };

export function backdropShapes(
  bg: FrameBackground,
  image: (Size & object) | null,
  size: Size,
): BackdropShape[] {
  const { width, height } = size;
  const whole = { x: 0, y: 0, width, height, listening: false };
  const shapes: BackdropShape[] = [
    {
      kind: "Rect",
      attrs: { ...whole, fill: backdropColor(bg) },
    },
  ];
  if (!bg.url || !image || !image.width || !image.height) return shapes;

  const fit = bg.fit ?? "fill";
  if (fit === "tile") {
    const scale = BACKGROUND_TILE_WIDTH / image.width;
    shapes.push({
      kind: "Rect",
      attrs: {
        ...whole,
        fillPatternImage: image,
        fillPatternRepeat: "repeat",
        fillPatternScale: { x: scale, y: scale },
      },
    });
  } else if (fit === "fit") {
    const scale = Math.min(width / image.width, height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    shapes.push({
      kind: "Image",
      attrs: { image, x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, listening: false },
    });
  } else {
    // Fill: cover the slide, cropping the image's overflow evenly.
    const scale = Math.max(width / image.width, height / image.height);
    const cropWidth = width / scale;
    const cropHeight = height / scale;
    shapes.push({
      kind: "Image",
      attrs: {
        ...whole,
        image,
        crop: {
          x: (image.width - cropWidth) / 2,
          y: (image.height - cropHeight) / 2,
          width: cropWidth,
          height: cropHeight,
        },
      },
    });
  }

  const dim = Math.min(Math.max(bg.dim ?? 0, 0), MAX_BACKGROUND_DIM);
  if (dim > 0) {
    shapes.push({ kind: "Rect", attrs: { ...whole, fill: "#FFFFFF", opacity: dim / 100 } });
  }
  return shapes;
}
