"use client";

import React, { RefObject } from "react";
import { Shape } from "react-konva";
import { color } from "../../ui/tokens";
import { GUIDE_COLOR } from "./AlignmentGuides";

// Sizes in screen pixels.
const HEIGHT = 22;
const FONT_SIZE = 12;
// From the rotate handle to the middle of the label, away from the object.
const DISTANCE = 36;
// Kept clear of the visible area's edges.
const EDGE = 28;

// "45°", from -180 to 180 as in the properties bar.
function angleLabel(rotation: number) {
  const turn = ((Math.round(rotation) % 360) + 360) % 360;
  const angle = turn > 180 ? turn - 360 : turn;
  return `${angle < 0 ? "−" : ""}${Math.abs(angle)}°`;
}

// The angle, beside the rotate handle while it's dragged. It turns pink, like
// the alignment guides, when the rotation has snapped. A multi-selection shows
// how far it has been turned.
//
// Everything is read when the layer redraws, which rotating already causes.
export default function RotationLabel({
  rotatingRef,
  trRef,
}: {
  rotatingRef: RefObject<{ snapped: boolean } | null>;
  trRef: RefObject<any>;
}) {
  return (
    <Shape
      listening={false}
      sceneFunc={(ctx: any, shape) => {
        const rotating = rotatingRef.current;
        const tr = trRef.current;
        const stage = shape.getStage();
        if (!rotating || !tr || !stage) return;

        const centre = tr.getAbsoluteTransform().point({ x: tr.width() / 2, y: tr.height() / 2 });
        const handle = tr.findOne(".rotater").getAbsolutePosition();
        const reach = Math.hypot(handle.x - centre.x, handle.y - centre.y) || 1;
        const clamp = (v: number, size: number) => Math.min(Math.max(v, EDGE), size - EDGE);
        const at = shape.getAbsoluteTransform().copy().invert().point({
          x: clamp(handle.x + ((handle.x - centre.x) / reach) * DISTANCE, stage.width()),
          y: clamp(handle.y + ((handle.y - centre.y) / reach) * DISTANCE, stage.height()),
        });

        const text = angleLabel(tr.rotation());
        // Drawn in screen pixels around the label's middle.
        ctx.translate(at.x, at.y);
        ctx.scale(1 / stage.scaleX(), 1 / stage.scaleY());
        ctx.font = `600 ${FONT_SIZE}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        // The pill is a thick line with round ends.
        const half = ctx.measureText(text).width / 2;
        ctx.strokeStyle = rotating.snapped ? GUIDE_COLOR : color.ink;
        ctx.lineWidth = HEIGHT;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.lineTo(half, 0);
        ctx.stroke();

        ctx.fillStyle = "#fff";
        ctx.fillText(text, 0, 1);
      }}
    />
  );
}
