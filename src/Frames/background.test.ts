import assert from "node:assert/strict";
import { test } from "node:test";
import {
  backdropShapes,
  backgroundLabel,
  backgroundName,
  colorBackground,
  frameBackground,
  frameHasContent,
  imageBackground,
  sameBackground,
  withBackground,
} from "./background";

const slide = { width: 900, height: 600 };

test("frames saved before colours and fit read as their image or white", () => {
  assert.deepEqual(frameBackground({ backgroundUrl: "backgrounds/a.svg" }), {
    url: "backgrounds/a.svg",
    color: undefined,
    fit: undefined,
    dim: undefined,
  });
  assert.equal(frameBackground({}).url, undefined);
  assert.equal(frameBackground({ backgroundUrl: "" }).url, undefined);
});

test("picking a colour drops the image and its settings, and white is stored as nothing", () => {
  const frame = { title: "x", backgroundUrl: "backgrounds/a.svg", backgroundFit: "tile" as const, backgroundDim: 40 };
  assert.deepEqual(withBackground(frame, colorBackground("#26302c")), { title: "x", backgroundColor: "#26302C" });
  assert.deepEqual(withBackground(frame, colorBackground("#ffffff")), { title: "x" });
});

test("swapping one image for another keeps its fit and dim; an image after a colour starts fresh", () => {
  const fromImage = imageBackground("backgrounds/b.svg", { url: "backgrounds/a.svg", fit: "fit", dim: 20 });
  assert.equal(fromImage.backgroundFit, "fit");
  assert.equal(fromImage.backgroundDim, 20);
  const fromColour = imageBackground("backgrounds/b.svg", { color: "#26302C" });
  assert.deepEqual(withBackground({ backgroundColor: "#26302C" }, fromColour), { backgroundUrl: "backgrounds/b.svg" });
});

test("backgrounds compare equal when they draw the same", () => {
  assert.ok(sameBackground({}, { color: "#FFFFFF" }));
  assert.ok(sameBackground({ url: "a", fit: "fill", dim: 0 }, { url: "a" }));
  assert.ok(sameBackground({ url: "a", color: "#000000" }, { url: "a" }));
  assert.ok(!sameBackground({ url: "a" }, { url: "a", dim: 10 }));
  assert.ok(!sameBackground({ color: "#26302C" }, {}));
});

test("library images are named from their file", () => {
  assert.equal(backgroundName("backgrounds/cell_culture-dark.svg"), "Cell culture dark");
  assert.equal(backgroundName("backgrounds/nested/Tissue.png?x=1"), "Tissue");
  assert.equal(backgroundLabel({ color: "#fbf7ee" }), "Cream");
  assert.equal(backgroundLabel({ color: "#123456" }), "Custom");
  assert.equal(backgroundLabel({}), "None");
  assert.equal(backgroundLabel({ color: "#ffffff" }), "None");
});

test("a colour background is one rectangle of that colour", () => {
  const shapes = backdropShapes({ color: "#26302C" }, null, slide);
  assert.equal(shapes.length, 1);
  assert.equal(shapes[0].attrs.fill, "#26302C");
  assert.equal(shapes[0].attrs.width, 900);
});

test("Fill covers the slide and crops the image's overflow evenly", () => {
  // A 3:1 image on a 3:2 slide: the sides are cropped.
  const image = { width: 3000, height: 1000 };
  const [white, img] = backdropShapes({ url: "a" }, image, slide);
  assert.equal(white.attrs.fill, "#FFFFFF");
  assert.equal(img.kind, "Image");
  assert.deepEqual(
    { x: img.attrs.x, y: img.attrs.y, width: img.attrs.width, height: img.attrs.height },
    { x: 0, y: 0, width: 900, height: 600 },
  );
  assert.deepEqual(img.attrs.crop, { x: 750, y: 0, width: 1500, height: 1000 });
});

test("Fit shows the whole image, centred, on white", () => {
  const [, img] = backdropShapes({ url: "a", fit: "fit" }, { width: 3000, height: 1000 }, slide);
  assert.deepEqual(
    { x: img.attrs.x, y: img.attrs.y, width: img.attrs.width, height: img.attrs.height },
    { x: 0, y: 150, width: 900, height: 300 },
  );
  assert.equal(img.attrs.crop, undefined);
});

test("Tile repeats the image at a fixed tile width", () => {
  const [, tile] = backdropShapes({ url: "a", fit: "tile" }, { width: 400, height: 300 }, slide);
  assert.equal(tile.kind, "Rect");
  assert.equal(tile.attrs.fillPatternRepeat, "repeat");
  assert.deepEqual(tile.attrs.fillPatternScale, { x: 0.5, y: 0.5 });
});

test("Dim washes the image with white, capped at 80%", () => {
  const image = { width: 900, height: 600 };
  const dimmed = backdropShapes({ url: "a", dim: 30 }, image, slide);
  assert.equal(dimmed.length, 3);
  assert.equal(dimmed[2].attrs.opacity, 0.3);
  assert.equal(backdropShapes({ url: "a", dim: 200 }, image, slide)[2].attrs.opacity, 0.8);
  assert.equal(backdropShapes({ url: "a", dim: 0 }, image, slide).length, 2);
});

test("an image that hasn't loaded yet draws as white", () => {
  const shapes = backdropShapes({ url: "a", color: "#26302C" }, null, slide);
  assert.equal(shapes.length, 1);
  assert.equal(shapes[0].attrs.fill, "#FFFFFF");
});

test("a frame has content once it has an object or a background", () => {
  assert.equal(frameHasContent({ sprites: [] }), false);
  assert.equal(frameHasContent({ sprites: [], backgroundColor: "#ffffff" }), false);
  assert.equal(frameHasContent({}), false);
  assert.equal(frameHasContent({ sprites: [{}] }), true);
  assert.equal(frameHasContent({ sprites: [], backgroundColor: "#F4EFE6" }), true);
  assert.equal(frameHasContent({ sprites: [], backgroundUrl: "backgrounds/lab.png" }), true);
});
