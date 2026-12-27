"use client";

import React, { RefObject } from "react";
import { Shape } from "react-konva";
import { Guide } from "../alignment";

// Pink, to stand apart from the green selection outline and the grey grid.
export const GUIDE_COLOR = "#E5337E";

// The lines showing what the object being moved or resized is aligned with.
// They are read from the ref on each redraw of the layer, which moving and
// resizing already cause.
export default function AlignmentGuides({
  guidesRef,
  scale,
}: {
  guidesRef: RefObject<Guide[]>;
  scale: number;
}) {
  return (
    <Shape
      listening={false}
      stroke={GUIDE_COLOR}
      strokeWidth={1 / scale}
      sceneFunc={(ctx, shape) => {
        if (guidesRef.current.length === 0) return;
        ctx.beginPath();
        for (const { axis, at, from, to } of guidesRef.current) {
          if (axis === "x") {
            ctx.moveTo(at, from);
            ctx.lineTo(at, to);
          } else {
            ctx.moveTo(from, at);
            ctx.lineTo(to, at);
          }
        }
        ctx.strokeShape(shape);
      }}
    />
  );
}
