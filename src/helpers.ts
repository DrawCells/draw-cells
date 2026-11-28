import Konva from "konva";
import { isArrowSprite, isTextSprite, Sprite } from "./Frames/reducers/frames";

// Generates a globally-unique, opaque id for sprites and frames. Using a UUID
// (instead of a monotonic counter derived from array order or the max existing
// id) means ids never collide regardless of reordering, deletion, cloning, or
// how many entities are created between renders. Ids are treated as opaque
// strings everywhere (compared via toString), so they never need to be parsed.
export function generateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID (e.g. older test envs).
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Derives the Konva Arrow geometry for an arrow sprite from its bounding box:
// a horizontal arrow across the box with the head sized to the box height.
export function arrowGeometry(width: number, height: number) {
  return {
    points: [0, height / 2, width, height / 2],
    strokeWidth: Math.max(2, height * 0.18),
    pointerWidth: height,
    pointerLength: Math.min(width * 0.5, height),
  };
}

// App-wide cache of loaded source images keyed by their original sprite URL, so
// each image is signed and downloaded once and the resulting HTMLImageElement is
// reused everywhere it is rendered (editing canvas, frame thumbnails, video
// export). Without this the video export re-signs and re-downloads each image on
// every one of its thousands of interpolated frames, which makes export appear
// to hang while it floods the network with requests.
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

export function loadSpriteImage(
  url: string,
): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);

  const cached = imageCache.get(url);
  if (cached) return cached;

  const promise = (async () => {
    const src = await resolveImageUrl(url);
    if (!src) return null;
    return new Promise<HTMLImageElement | null>((resolve) => {
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  })().catch(() => null);

  // If loading ultimately fails, drop the entry so a later render can retry.
  promise.then((img) => {
    if (!img) imageCache.delete(url);
  });

  imageCache.set(url, promise);
  return promise;
}

// Adds a single sprite (image or text) to a Konva layer, mirroring how the
// editing canvas renders it. Used for frame thumbnails and video export so the
// rendering stays in one place.
// Builds the Konva node for a sprite. Image sprites resolve asynchronously
// (their bitmap has to load), so this is separated from adding the node to the
// layer: callers await all nodes in parallel, then add them in array order so
// z-ordering (bring-to-front / send-to-back) is preserved. Adding directly here
// would place synchronously-created text/arrow nodes before images that finish
// loading later, silently reordering the stack.
export async function createSpriteNode(s: Sprite): Promise<Konva.Shape | null> {
  if (isTextSprite(s)) {
    return new Konva.Text({
      x: s.position.x,
      y: s.position.y,
      text: s.text,
      fontSize: s.fontSize,
      fontFamily: s.fontFamily || "Arial",
      fontStyle: s.fontStyle || "normal",
      fill: s.fill || "#000000",
      align: s.align || "left",
      verticalAlign: "middle",
      wrap: "word",
      width: s.width,
      height: s.height,
      offsetX: s.width / 2,
      offsetY: s.height / 2,
      rotation: s.rotation,
      opacity: s.opacity ?? 1,
    });
  }

  if (isArrowSprite(s)) {
    const geom = arrowGeometry(s.width, s.height);
    return new Konva.Arrow({
      x: s.position.x,
      y: s.position.y,
      points: geom.points,
      stroke: s.stroke || "#000000",
      fill: s.stroke || "#000000",
      strokeWidth: geom.strokeWidth,
      pointerWidth: geom.pointerWidth,
      pointerLength: geom.pointerLength,
      offsetX: s.width / 2,
      offsetY: s.height / 2,
      rotation: s.rotation,
      opacity: s.opacity ?? 1,
    });
  }

  const img = await loadSpriteImage(s.backgroundUrl || "");
  if (!img) return null;
  return new Konva.Image({
    x: s.position.x,
    y: s.position.y,
    image: img,
    width: s.width,
    height: s.height,
    rotation: s.rotation,
    offsetX: s.width / 2,
    offsetY: s.height / 2,
    opacity: s.opacity ?? 1,
  });
}

// Adds sprites to the layer preserving their array order (= z-order). Nodes are
// created/loaded in parallel, then added sequentially so images that load later
// don't jump above earlier text/arrow sprites.
export async function addSpritesToLayer(
  layer: Konva.Layer,
  sprites: Sprite[],
): Promise<void> {
  const nodes = await Promise.all(sprites.map((s) => createSpriteNode(s)));
  for (const node of nodes) {
    if (node) layer.add(node);
  }
}

// Adds the frame's backdrop to the layer: white, with the frame's background
// image (if any) stretched over the viewport, matching the editing canvas.
export async function addBackgroundToLayer(
  layer: Konva.Layer,
  size: CanvasSize,
  backgroundUrl?: string,
): Promise<void> {
  const { width, height } = size;
  layer.add(new Konva.Rect({ x: 0, y: 0, width, height, fill: "white" }));
  const img = await loadSpriteImage(backgroundUrl || "");
  if (img) {
    layer.add(new Konva.Image({ x: 0, y: 0, image: img, width, height }));
  }
}

export interface CanvasSize {
  width: number;
  height: number;
}

// Draws a frame on an offscreen Konva stage and hands the stage to `output`,
// then cleans up.
async function withFrameStage<T>(
  sprites: Sprite[],
  size: CanvasSize,
  backgroundUrl: string | undefined,
  output: (stage: Konva.Stage) => T,
): Promise<T> {
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "-9999px";
  document.body.appendChild(container);
  const stage = new Konva.Stage({ container, width: size.width, height: size.height });
  try {
    const layer = new Konva.Layer();
    stage.add(layer);
    await addBackgroundToLayer(layer, size, backgroundUrl);
    await addSpritesToLayer(layer, sprites);
    stage.draw();
    return output(stage);
  } finally {
    stage.destroy();
    container.remove();
  }
}

// Full resolution (pixelRatio 2, PNG), for video export.
export async function renderFrameToDataUrl(
  sprites: Sprite[],
  size: CanvasSize,
  backgroundUrl?: string,
): Promise<string> {
  return withFrameStage(sprites, size, backgroundUrl, (stage) =>
    stage.toDataURL({ pixelRatio: 2 }),
  );
}

// Frame thumbnails, for the frames sidebar. They're never saved or sent
// anywhere (see useAutosave), so they're tuned for looks: PNG, so text has no
// compression artifacts, 800px wide to stay sharp at the sidebar's 233px on
// high-density screens.
export const THUMBNAIL_WIDTH = 800;

export function renderFrameThumbnail(
  sprites: Sprite[],
  size: CanvasSize,
  backgroundUrl?: string,
): Promise<string> {
  return withFrameStage(sprites, size, backgroundUrl, (stage) => {
    // Drawn at twice the thumbnail width, then scaled down. Letting Konva
    // draw straight at a small scale renders text at a tiny font size, which
    // comes out jagged.
    const source = stage.toCanvas({ pixelRatio: (2 * THUMBNAIL_WIDTH) / size.width });
    return downscaleToDataUrl(source, THUMBNAIL_WIDTH, "image/png");
  });
}

// The presentation preview: the home page card image, saved with the
// presentation as preview_image. Made from the first frame's thumbnail and
// tuned for size, since the home page loads one per presentation: 640px wide
// JPEG, about 20-30 KB, for cards up to ~450px wide. Frames have a white
// backdrop, so JPEG loses no transparency. Keep in step with
// scripts/slimPresentations.ts.
export const PRESENTATION_PREVIEW_WIDTH = 640;
const PRESENTATION_PREVIEW_QUALITY = 0.8;

export async function presentationPreviewFrom(
  frameThumbnail: string,
): Promise<string> {
  const img = new window.Image();
  img.src = frameThumbnail;
  await img.decode();
  return downscaleToDataUrl(
    img,
    PRESENTATION_PREVIEW_WIDTH,
    "image/jpeg",
    PRESENTATION_PREVIEW_QUALITY,
  );
}

function downscaleToDataUrl(
  source: HTMLCanvasElement | HTMLImageElement,
  width: number,
  mimeType: string,
  quality?: number,
): string {
  const isImage = source instanceof HTMLImageElement;
  const sourceWidth = isImage ? source.naturalWidth : source.width;
  const sourceHeight = isImage ? source.naturalHeight : source.height;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(width, sourceWidth);
  canvas.height = Math.round((canvas.width * sourceHeight) / sourceWidth);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(mimeType, quality);
}

export function getRndInteger(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min)) + min;
}

export function resolveSpriteUrl(url?: string): string {
  if (!url) return "";
  const normalized = url.trim();
  if (
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("data:") ||
    normalized.startsWith("blob:") ||
    normalized.startsWith("gs:")
  ) {
    return normalized;
  }
  return `/assets/cells/${normalized}`;
}

// Returns the object storage key extracted from `url`, or null if not applicable.
// Normally a bare path (e.g. "sprites/Brain/Neuron.svg"), which is now an S3 key.
// The storage.googleapis.com branch is a legacy fallback: migrateSignedUrlsToStoragePaths
// rewrote stored GCS signed URLs to bare paths, so it only catches stragglers.
function extractStoragePath(url: string): string | null {
  if (
    !url.startsWith("http://") &&
    !url.startsWith("https://") &&
    !url.startsWith("data:") &&
    !url.startsWith("blob:") &&
    !url.startsWith("gs:") &&
    !url.startsWith("/")
  ) {
    return decodeURIComponent(url);
  }
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "storage.googleapis.com") {
      const parts = parsed.pathname.split("/").filter(Boolean);
      return decodeURIComponent(parts.slice(1).join("/"));
    }
  } catch {}
  return null;
}

// Resolves a sprite URL to a usable image src.
// For stored object keys, fetches a fresh presigned S3 URL via /api/storage.
// Falls back to resolveSpriteUrl for local assets.
export async function resolveImageUrl(url: string): Promise<string> {
  if (!url) return "";
  const storagePath = extractStoragePath(url);
  if (storagePath) {
    try {
      const res = await fetch(
        `/api/storage?path=${encodeURIComponent(storagePath)}`,
      );
      const data = await res.json();
      if (data.url) return data.url;
    } catch {}
  }
  return resolveSpriteUrl(url);
}
