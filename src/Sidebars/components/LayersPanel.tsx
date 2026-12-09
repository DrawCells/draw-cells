"use client";

import { Box, ButtonBase } from "@mui/material";
import { MouseEvent, useRef } from "react";
import { useDrag, useDrop } from "react-dnd";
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

const LAYER_DRAG_TYPE = "LAYER";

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
  const name = useSelectionTitle([sprite]);

  const image = isImageSprite(sprite) ? sprite : null;
  const imageKey = image && isStorageKey(image.backgroundUrl) ? image.backgroundUrl.trim() : null;
  const signed = useSignedUrls(imageKey ? [imageKey] : []);
  const thumbSrc = imageKey ? signed[imageKey] : image ? resolveSpriteUrl(image.backgroundUrl) : "";

  const stackIndex = (spriteId: Sprite["id"]) =>
    store.getState().frames.currentFrame.sprites.findIndex((s) => s.id.toString() === spriteId.toString());

  // The whole drag is one undo step.
  const [{ isDragging }, drag] = useDrag(
    () => ({
      type: LAYER_DRAG_TYPE,
      item: () => {
        dispatch(beginUndoGroup());
        return { id };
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
          width: "100%",
          height: 36,
          px: "10px",
          gap: "10px",
          justifyContent: "flex-start",
          borderRadius: cssVar("radius-md"),
          font: `${isSelected ? 600 : 500} 13px ${cssVar("font-sans")}`,
          color: isSelected ? cssVar("brand-ink") : cssVar("ink-2"),
          bgcolor: isSelected ? cssVar("tint") : "transparent",
          cursor: "grab",
          "&:hover": { bgcolor: isSelected ? cssVar("tint") : cssVar("hover") },
          "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: -2 },
        }}
      >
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
      </ButtonBase>
    </Box>
  );
}
