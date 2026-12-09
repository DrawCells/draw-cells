"use client";

import { Box, ButtonBase } from "@mui/material";
import { MouseEvent, useEffect, useRef } from "react";
import { useDrag, useDrop } from "react-dnd";
import { getEmptyImage } from "react-dnd-html5-backend";
import { useDispatch, useSelector, useStore } from "react-redux";
import {
  addCurrentSprite,
  beginUndoGroup,
  endUndoGroup,
  moveSpriteInStack,
  setCurrentSprite,
  unselectAllSprites,
} from "../../Frames/actions";
import { getFrameLabel, isImageSprite, isTextSprite, Sprite } from "../../Frames/reducers/frames";
import { resolveSpriteUrl } from "../../helpers";
import State from "../../stateInterface";
import { isStorageKey } from "../../Sprites/catalogue";
import { useSignedUrls } from "../../Sprites/useCatalogueMatch";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { useSelectionTitle } from "./properties/selectionTitle";

export const LAYER_DRAG_TYPE = "LAYER";
// What a dragged layer carries; the drag layer draws it at the row's width.
export interface LayerDragItem {
  id: Sprite["id"];
  width: number;
}

// The left sidebar's Layers tab: the current frame's objects, front to back.
// Click one to select it (Shift or ⌘ adds to the selection), or drag it up or
// down to restack it.
export default function LayersPanel() {
  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);
  const caption = useSelector((state: State) => {
    const { frames, currentFrame } = state.frames;
    const index = frames.findIndex((f) => f.id === currentFrame.id);
    const position = getFrameLabel(null, index);
    const label = getFrameLabel(currentFrame, index);
    return label === position ? position : `${position} · ${label}`;
  });
  // Sprites are stored back to front; the list shows the front first.
  const rows = [...sprites].reverse();

  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: "12px", display: "flex", flexDirection: "column", gap: "2px" }}>
      <Box
        component="h3"
        sx={{
          m: "4px 10px 8px",
          font: `600 11px ${cssVar("font-sans")}`,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: cssVar("muted"),
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {caption}
      </Box>
      {rows.length === 0 ? (
        <Box component="p" sx={{ m: "4px 10px", font: `500 12px/1.45 ${cssVar("font-sans")}`, color: cssVar("muted") }}>
          Nothing on this frame yet. Add illustrations from the Library, or text and arrows from the tool bar.
        </Box>
      ) : (
        <>
          <Box role="list" aria-label="Layers, front to back" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {rows.map((s) => (
              <LayerRow key={s.id} sprite={s} />
            ))}
          </Box>
          <Box component="p" sx={{ m: "10px 10px 0", font: `500 11px/1.45 ${cssVar("font-sans")}`, color: cssVar("muted") }}>
            The top of the list is in front. Drag a layer to restack it.
          </Box>
        </>
      )}
    </Box>
  );
}

function LayerRow({ sprite }: { sprite: Sprite }) {
  const dispatch = useDispatch();
  const store = useStore<State>();
  const ref = useRef<HTMLDivElement>(null);
  const id = sprite.id;
  const selection = useSelector((state: State) => state.frames.currentSprites);
  const isSelected = selection.some((s) => s.id.toString() === id.toString());

  const stackIndex = (spriteId: Sprite["id"]) =>
    store.getState().frames.currentFrame.sprites.findIndex((s) => s.id.toString() === spriteId.toString());

  // The whole drag is one undo step.
  const [{ isDragging }, drag, preview] = useDrag(
    () => ({
      type: LAYER_DRAG_TYPE,
      item: (): LayerDragItem => {
        dispatch(beginUndoGroup());
        return { id, width: ref.current?.offsetWidth ?? 0 };
      },
      end: () => dispatch(endUndoGroup()),
      collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    }),
    [id],
  );

  // Restacks as the dragged layer passes the middle of this one.
  const [, drop] = useDrop<{ id: Sprite["id"] }, void, unknown>(
    () => ({
      accept: LAYER_DRAG_TYPE,
      hover(item, monitor) {
        const el = ref.current;
        if (!el || item.id.toString() === id.toString()) return;
        const from = stackIndex(item.id);
        const to = stackIndex(id);
        if (from === -1 || to === -1) return;
        const box = el.getBoundingClientRect();
        const pointerY = (monitor.getClientOffset()?.y ?? 0) - box.top;
        const middle = box.height / 2;
        // The list runs front to back, so a higher stack index sits higher up.
        const movingDown = from > to;
        if (movingDown && pointerY < middle) return;
        if (!movingDown && pointerY > middle) return;
        dispatch(moveSpriteInStack(item.id, to));
      },
    }),
    [id],
  );
  drag(drop(ref));
  // The browser's own snapshot of the row picks up its neighbours, so the
  // drag layer draws the row instead (see LayerDragPreview).
  useEffect(() => {
    preview(getEmptyImage(), { captureDraggingState: true });
  }, [preview]);

  const select = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      dispatch(addCurrentSprite(id));
    } else if (!(isSelected && selection.length === 1)) {
      dispatch(unselectAllSprites());
      dispatch(setCurrentSprite(id));
    }
  };

  return (
    <Box ref={ref} role="listitem" sx={{ opacity: isDragging ? 0.4 : 1 }}>
      <ButtonBase
        onClick={select}
        aria-pressed={isSelected}
        sx={{
          ...rowSx(isSelected),
          width: "100%",
          justifyContent: "flex-start",
          cursor: "grab",
          "&:hover": { bgcolor: isSelected ? cssVar("tint") : cssVar("hover") },
          "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: -2 },
        }}
      >
        <LayerRowBody sprite={sprite} />
      </ButtonBase>
    </Box>
  );
}

const rowSx = (selected: boolean) => ({
  height: 36,
  px: "10px",
  gap: "10px",
  display: "flex",
  alignItems: "center",
  boxSizing: "border-box" as const,
  borderRadius: cssVar("radius-md"),
  font: `${selected ? 600 : 500} 13px ${cssVar("font-sans")}`,
  color: selected ? cssVar("brand-ink") : cssVar("ink-2"),
  bgcolor: selected ? cssVar("tint") : "transparent",
});

// A layer's thumbnail and name.
function LayerRowBody({ sprite }: { sprite: Sprite }) {
  const name = useSelectionTitle([sprite]);
  const image = isImageSprite(sprite) ? sprite : null;
  const imageKey = image && isStorageKey(image.backgroundUrl) ? image.backgroundUrl.trim() : null;
  const signed = useSignedUrls(imageKey ? [imageKey] : []);
  const thumbSrc = imageKey ? signed[imageKey] : image ? resolveSpriteUrl(image.backgroundUrl) : "";

  return (
    <>
      <Box
        component="span"
        sx={{
          width: 22,
          height: 22,
          flexShrink: 0,
          borderRadius: "5px",
          bgcolor: image ? "transparent" : "#EEF2F0",
          color: cssVar("ink-3"),
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {image ? (
          thumbSrc ? <Box component="img" src={thumbSrc} alt="" draggable={false} sx={{ width: 22, height: 22, objectFit: "contain" }} /> : null
        ) : (
          <Icon name={isTextSprite(sprite) ? "text" : "arrow"} size={13} />
        )}
      </Box>
      <Box component="span" sx={{ flex: 1, minWidth: 0, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {name}
      </Box>
    </>
  );
}

// The row under the pointer while a layer is dragged: just that layer, lifted
// off the list. Drawn by the canvas's drag layer.
export function LayerDragPreview({ item }: { item: LayerDragItem }) {
  const sprite = useSelector((state: State) =>
    state.frames.currentFrame.sprites.find((s) => s.id.toString() === item.id.toString()),
  );
  const selected = useSelector((state: State) =>
    state.frames.currentSprites.some((s) => s.id.toString() === item.id.toString()),
  );
  if (!sprite) return null;
  return (
    <Box
      sx={{
        ...rowSx(selected),
        width: item.width || 240,
        bgcolor: selected ? cssVar("tint") : cssVar("surface"),
        border: `1px solid ${cssVar("line-accent")}`,
        boxShadow: cssVar("shadow-menu"),
        cursor: "grabbing",
      }}
    >
      <LayerRowBody sprite={sprite} />
    </Box>
  );
}
