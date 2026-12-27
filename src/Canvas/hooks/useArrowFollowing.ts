import { RefObject } from "react";
import { useSelector } from "react-redux";
import { ArrowSprite, isArrowSprite, Sprite } from "../../Frames/reducers/frames";
import { followTargets } from "../../Sprites/arrow";
import State from "../../stateInterface";

// A sprite where its node is now, partway through a drag or a resize.
const liveSprite = (sprite: Sprite, node: any): Sprite =>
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
    const isConnected = (s: Sprite): s is ArrowSprite => isArrowSprite(s) && !!(s.startTarget || s.endTarget);
    if (!sprites?.some(isConnected)) return;
    const nodeOf = (s: Sprite) => shapeRefs.current?.[s.id]?.current;
    // Arrows in the selection are being moved themselves.
    const moving = new Set(selected.map((s) => s.id.toString()));
    const follows = (s: Sprite): s is ArrowSprite => isConnected(s) && !moving.has(s.id.toString());
    // Each step starts from where the arrows were before the drag, as the store
    // will, rather than from the step before.
    const live = sprites.map((s) => (follows(s) ? s : liveSprite(s, nodeOf(s))));
    for (const s of followTargets(live)) {
      const node = follows(s) && nodeOf(s);
      if (!node) continue;
      placeArrowNode(node, s);
      node.setAttr("arrowStyle", { ...node.getAttr("arrowStyle"), elbow: (s as ArrowSprite).elbow });
    }
  };
}
