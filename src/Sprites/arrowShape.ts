import type { ArrowSprite } from "../Frames/reducers/frames";
import { arrowDrawing, ArrowStyle } from "./arrow";

// How close to an arrow's line a press counts as on it, in canvas units.
const HIT_WIDTH = 14;

// The drawing for a Konva node made with arrowShapeConfig, from its attributes
// as they are now, so it stays right while the node is moved by hand.
export const drawingOf = (node: any) =>
  arrowDrawing({
    ...(node.getAttr("arrowStyle") as ArrowStyle),
    width: node.width(),
    height: node.height(),
    rotation: node.rotation(),
  });

// What makes a Konva Shape an arrow. Its place and size are the node's own.
export function arrowShapeConfig(s: ArrowSprite) {
  const { stroke, strokeWidth, startCap, endCap, dash, path, bend, lean, elbow } = s;
  const arrowStyle: ArrowStyle = { stroke, strokeWidth, startCap, endCap, dash, path, bend, lean, elbow };
  return {
    arrowStyle,
    sceneFunc: (ctx: any, shape: any) => {
      const { color, parts } = drawingOf(shape);
      for (const part of parts) {
        const outline = new Path2D(part.d);
        if (part.fill) {
          ctx.setAttr("fillStyle", part.fill);
          ctx.fill(outline);
        }
        if (part.strokeWidth) {
          ctx.setAttr("strokeStyle", color);
          ctx.setAttr("lineWidth", part.strokeWidth);
          ctx.setAttr("lineCap", part.square ? "butt" : "round");
          ctx.setAttr("lineJoin", part.square ? "miter" : "round");
          ctx.setLineDash(part.dash ?? []);
          ctx.stroke(outline);
        }
      }
    },
    // Gaps between dashes count too.
    hitFunc: (ctx: any, shape: any) => {
      ctx.setAttr("strokeStyle", shape.colorKey);
      ctx.setAttr("fillStyle", shape.colorKey);
      for (const part of drawingOf(shape).parts) {
        const outline = new Path2D(part.d);
        if (part.fill) ctx.fill(outline);
        ctx.setAttr("lineWidth", Math.max(part.strokeWidth ?? 0, HIT_WIDTH));
        ctx.stroke(outline);
      }
    },
  };
}
