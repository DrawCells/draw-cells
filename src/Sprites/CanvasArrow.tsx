"use client";

import React from "react";
import { Shape } from "react-konva";
import type { ArrowSprite } from "../Frames/reducers/frames";
import { arrowShapeConfig, drawingOf } from "./arrowShape";

// An arrow on the editor canvas. It is box-based like an image sprite, so the
// Transformer and dragging work the same way; what's drawn in the box comes
// from arrowDrawing.
const CanvasArrow = React.forwardRef(
  ({ sprite, spriteId, onSelect, ...shapeProps }: any, ref: any) => {
    // Its selection box and alignment go by what's drawn, which can be outside
    // the sprite's own box.
    const setNode = (node: any) => {
      if (node) node.getSelfRect = () => drawingOf(node).bounds;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };

    return (
      <Shape
        {...arrowShapeConfig(sprite as ArrowSprite)}
        ref={setNode}
        spriteId={spriteId}
        spriteKind="arrow"
        onClick={onSelect}
        onTap={onSelect}
        {...shapeProps}
      />
    );
  },
);

CanvasArrow.displayName = "CanvasArrow";

export default CanvasArrow;
