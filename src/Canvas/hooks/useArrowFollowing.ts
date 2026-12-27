import { RefObject } from "react";
import { useSelector } from "react-redux";
import { isArrowSprite, Sprite } from "../../Frames/reducers/frames";
import { followTargets } from "../../Sprites/arrow";
import State from "../../stateInterface";

// A sprite where its node is now, partway through a drag or a resize.
export const liveSprite = (sprite: Sprite, node: any): Sprite =>
  node
    ? {
        ...sprite,
        position: { x: node.x(), y: node.y() },
        width: node.width() * node.scaleX(),
        height: node.height() * node.scaleY(),
        rotation: node.rotation(),
      }
    : sprite;

// Moves an arrow's node to a place worked out by arrowFromPoints.
export const placeArrowNode = (
  node: any,
  { position, width, rotation }: Pick<Sprite, "position" | "width" | "rotation">,
) => node.setAttrs({ x: position.x, y: position.y, width, offsetX: width / 2, rotation });

// Keeps connected arrows on their objects while those are dragged, resized or
// turned. Returns the step to run on every move. It only moves the arrows'
// nodes: the store does the same to the sprites when the change is saved.
export function useArrowFollowing(shapeRefs: RefObject<Record<string, any>>) {
  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);
  const selected = useSelector((state: State) => state.frames.currentSprites);

  return () => {
    if (!sprites?.some((s) => isArrowSprite(s) && (s.startTarget || s.endTarget))) return;
    const nodeOf = (s: Sprite) => shapeRefs.current?.[s.id]?.current;
    // Arrows in the selection are being moved themselves.
    const moving = new Set(selected.map((s) => s.id.toString()));
    const live = sprites.map((s) => liveSprite(s, nodeOf(s)));
    followTargets(live).forEach((s, i) => {
      if (s === live[i] || moving.has(s.id.toString())) return;
      const node = nodeOf(s);
      if (node) placeArrowNode(node, s);
    });
  };
}
