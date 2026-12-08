"use client";

import React from "react";
import { Image as KonvaImage, Rect } from "react-konva";
import { backdropShapes, FrameBackground } from "../../Frames/background";
import { useFrameBackground } from "../hooks/useFrameBackground";

// A frame's background on a react-konva layer, drawn as thumbnails and export
// draw it (see backdropShapes). None of it takes the mouse. `withoutColor`
// leaves out the bottom colour, for the editor, whose canvas rectangle paints
// it.
export default function FrameBackdrop({
  background,
  width,
  height,
  withoutColor = false,
}: {
  background: FrameBackground;
  width: number;
  height: number;
  withoutColor?: boolean;
}) {
  const image = useFrameBackground(background.url);
  const shapes = backdropShapes(background, image, { width, height });
  return (
    <>
      {shapes.slice(withoutColor ? 1 : 0).map((shape, i) =>
        shape.kind === "Image" ? (
          <KonvaImage key={i} {...(shape.attrs as any)} />
        ) : (
          <Rect key={i} {...shape.attrs} />
        ),
      )}
    </>
  );
}
