import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  addCurrentSprite,
  setCurrentSprite,
  SpritePatch,
  updateSprites,
} from "../../Frames/actions";
import { isArrowSprite, Sprite } from "../../Frames/reducers/frames";
import { fitElbow } from "../../Sprites/arrow";
import State from "../../stateInterface";

// Selecting, moving and resizing sprites on the canvas.
//
// `shapeRefs` holds each sprite's Konva node by id (filled while rendering),
// and the transformer in `trRef` is attached to the selected ones. It is
// reattached when the stage first mounts (`stageReady`), since it can't exist
// before then.
export function useSpriteEditing({ stageReady }: { stageReady: boolean }) {
  const dispatch = useDispatch();
  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);
  const selectedSprites = useSelector((state: State) => state.frames.currentSprites);

  const trRef = useRef<any>(null);
  const shapeRefs = useRef<Record<string, any>>({});

  // The transformer is attached by hand. A freshly added image sprite (a
  // duplicate, a paste) has no node until its image loads, so the nodes that
  // exist are attached now and the rest as they appear.
  useEffect(() => {
    if (selectedSprites.length === 0) return;
    let frame = 0;
    let tries = 120; // about 2s; an image that never loads stops the retries
    const attach = () => {
      const tr = trRef.current;
      if (!tr) return;
      const nodes = selectedSprites
        .map((s) => shapeRefs.current[s.id]?.current)
        .filter(Boolean);
      if (nodes.length !== tr.nodes().length || nodes.some((n, i) => tr.nodes()[i] !== n)) {
        tr.nodes(nodes);
        tr.getLayer()?.batchDraw();
      }
      if (nodes.length < selectedSprites.length && tries-- > 0) frame = requestAnimationFrame(attach);
    };
    attach();
    return () => cancelAnimationFrame(frame);
  }, [selectedSprites, stageReady]);

  // Cmd/Shift/Ctrl-click adds to the selection; a plain click on a grouped
  // sprite selects its whole group.
  const selectSprite = (e: any, id: number | string) => {
    if (e.evt.metaKey || e.evt.shiftKey || e.evt.ctrlKey) {
      dispatch(addCurrentSprite(id));
    } else {
      const sprite = sprites?.find((s: Sprite) => s.id.toString() === id.toString());
      if (sprite?.groupId) {
        const group = sprites?.filter((s: Sprite) => s.groupId === sprite.groupId) || [];
        dispatch(setCurrentSprite(group[0].id));
        for (let i = 1; i < group.length; i++) dispatch(addCurrentSprite(group[i].id));
      } else {
        dispatch(setCurrentSprite(id));
      }
    }
  };

  // Konva resizes by scaling. An arrow takes that into its size at every step
  // instead, so its line and head don't stretch meanwhile.
  const onTransform = () => {
    for (const n of trRef.current?.nodes() ?? []) {
      if (n.attrs.spriteKind !== "arrow") continue;
      const width = Math.max(5, n.width() * Math.abs(n.scaleX()));
      const height = Math.max(5, n.height() * Math.abs(n.scaleY()));
      n.setAttrs({ width, height, offsetX: width / 2, offsetY: height / 2, scaleX: 1, scaleY: 1 });
      const sprite = selectedSprites.find((s) => s.id === n.attrs.spriteId);
      if (sprite && isArrowSprite(sprite) && sprite.elbow) {
        const elbow = fitElbow(sprite.elbow, sprite, { width, rotation: n.rotation() });
        n.setAttr("arrowStyle", { ...n.getAttr("arrowStyle"), elbow });
      }
    }
  };

  // Every transformed node is collected into one dispatch so resizing a
  // multi-selection is a single frame recompute and a single undo entry.
  const onTransformEnd = (e: any) => {
    const transformerNode = e.currentTarget;
    const patches: SpritePatch[] = [];

    for (let n of transformerNode.nodes()) {
      const scaleX = n.scaleX();
      const scaleY = n.scaleY();
      n.scaleX(1);
      n.scaleY(1);

      const common = {
        positionX: n.x(),
        positionY: n.y(),
        // Konva works in radians, so 45° comes back as 44.99999999999996.
        rotation: Math.round(n.rotation() * 1000) / 1000,
      };

      patches.push({
        id: n.attrs.spriteId,
        fields:
          n.attrs.spriteKind === "text"
            ? {
                ...common,
                width: Math.max(20, n.width() * scaleX),
                height: Math.max(5, n.height() * scaleY),
                fontSize: Math.max(4, n.fontSize() * scaleY),
              }
            : {
                ...common,
                width: Math.max(5, n.width() * scaleX),
                height: Math.max(5, n.height() * scaleY),
              },
      });
    }

    if (patches.length > 0) dispatch(updateSprites(patches));
  };

  // Dragging one sprite of a multi-selection moves the whole selection by the
  // same delta — as one dispatch, so undo puts them all back together.
  const onDragEnd = (e: any, originalPos: { x: number; y: number }) => {
    const node = e.target;
    const dx = node.x() - originalPos.x;
    const dy = node.y() - originalPos.y;
    dispatch(
      updateSprites(
        selectedSprites.map((sel) => ({
          id: sel.id,
          fields: {
            positionX: sel.position.x + dx,
            positionY: sel.position.y + dy,
          },
        })),
      ),
    );
  };

  return { trRef, shapeRefs, selectSprite, onTransform, onTransformEnd, onDragEnd };
}
