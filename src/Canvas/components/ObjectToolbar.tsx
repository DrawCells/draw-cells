"use client";

import { Box, ButtonBase, Menu, MenuItem, Tooltip } from "@mui/material";
import React, { RefObject, Suspense, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFeatureFlag } from "../../FeatureFlags/FeatureFlagsProvider";
import {
  bringSpritesToFront,
  copySpritesIntoFrame,
  duplicateSpritesByIds,
  groupSpritesByIds,
  sendSpritesToBack,
  ungroupSpritesByIds,
} from "../../Frames/actions";
import { getFrameLabel } from "../../Frames/reducers/frames";
import { openLeftPanel, openRightPanel, setSelectionTab } from "../../Sidebars/actions";
import { useSelection } from "../../Sidebars/components/properties/useSelection";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { framesWith, useDeleteSprites } from "../deleteSelection";
import { PROPERTIES_BAR_BOTTOM } from "./PropertiesBar";

// Space between the selection and the toolbar, in screen pixels.
const GAP = 12;
// How far the transformer's rotate handle hangs below the selection. It turns
// with the selection, so the toolbar keeps clear of wherever it is.
export const ROTATE_ANCHOR_OFFSET = 30;
// Kept clear of the visible area's edges.
const EDGE = 8;
// Kept below the properties bar across the top of the canvas.
const TOP_EDGE = PROPERTIES_BAR_BOTTOM + EDGE;

// The dark toolbar that floats above the selection: Duplicate, Show in
// Layers, Animate, Ask AI, Delete (from this frame, and from every frame when
// other frames have it too), and a menu with the rest of the selection's
// actions. Its properties are in the bar across the top of the canvas.
//
// It follows the selection on screen through scrolling, zoom and the panels
// opening by reading the selected Konva nodes' boxes every animation frame,
// writing the position straight to the element rather than re-rendering. It
// hides while the selection is dragged or resized.
export default function ObjectToolbar({
  shapeRefs,
  trRef,
}: {
  shapeRefs: RefObject<Record<string, any>>;
  trRef: RefObject<any>;
}) {
  const selection = useSelection();
  const { sprites } = selection;
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);
  const ref = useRef<HTMLDivElement>(null);
  const idsKey = sprites.map((s) => s.id).join(",");

  useEffect(() => {
    const el = ref.current;
    if (!el || !idsKey) return;
    const ids = idsKey.split(",");
    let frame = 0;
    let last = "";
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const nodes = ids.map((id) => shapeRefs.current?.[id]?.current).filter(Boolean);
      const busy = nodes.some((n) => n.isDragging?.() || n.attrs.endDragged) || trRef.current?.isTransforming?.();
      const area = el.parentElement;
      if (nodes.length === 0 || busy || !area) {
        if (last !== "hidden") el.style.visibility = "hidden";
        last = "hidden";
        return;
      }
      // The selection's box, plus the rotate handle so the toolbar never
      // covers it, even when a rotated selection brings it to the top.
      const rotater = trRef.current?.nodes().length ? trRef.current.findOne(".rotater") : null;
      const rects = nodes.map((n) => n.getClientRect({ skipShadow: true }));
      if (rotater?.isVisible()) rects.push(rotater.getClientRect());
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const r of rects) {
        left = Math.min(left, r.x);
        top = Math.min(top, r.y);
        right = Math.max(right, r.x + r.width);
        bottom = Math.max(bottom, r.y + r.height);
      }
      const viewW = area.clientWidth;
      const viewH = area.clientHeight;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      // Off screen, the toolbar would only be clamped onto unrelated content.
      const offScreen = right < 0 || bottom < 0 || left > viewW || top > viewH;
      // Above the selection, unless there's no room there for the toolbar.
      let y = top - GAP - h;
      if (y < TOP_EDGE) y = bottom + GAP;
      y = Math.min(Math.max(y, TOP_EDGE), viewH - h - EDGE);
      const x = Math.min(Math.max((left + right) / 2 - w / 2, EDGE), Math.max(EDGE, viewW - w - EDGE));
      // Which side of the selection it's on; its popups open the other way.
      const side = y + h / 2 < (top + bottom) / 2 ? "above" : "below";
      const next = offScreen ? "hidden" : `${Math.round(x)},${Math.round(y)},${side}`;
      if (next === last) return;
      last = next;
      if (offScreen) {
        el.style.visibility = "hidden";
      } else {
        el.style.visibility = "visible";
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        el.dataset.side = side;
      }
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [idsKey, shapeRefs, trRef]);

  if (sprites.length === 0 || isAiBusy) return null;

  return (
    <Box
      ref={ref}
      role="toolbar"
      aria-label="Selected object"
      // Positioned by the effect above; hidden until it has a place.
      style={{ visibility: "hidden" }}
      sx={{
        position: "absolute",
        left: 0,
        top: 0,
        zIndex: 4,
        display: "flex",
        alignItems: "center",
        gap: "2px",
        p: "4px",
        bgcolor: cssVar("brand"),
        borderRadius: cssVar("radius-lg"),
        boxShadow: "0 6px 18px rgba(23,34,29,.25)",
        whiteSpace: "nowrap",
      }}
    >
      <ToolbarContents selection={selection} />
    </Box>
  );
}

function ToolbarContents({ selection }: { selection: ReturnType<typeof useSelection> }) {
  const dispatch = useDispatch();
  const { deleteHere, deleteEverywhere } = useDeleteSprites();
  const ids = selection.sprites.map((s) => s.id);
  // How many frames have any of the selection; with more than one, a second
  // button deletes it from all of them.
  const frameCount = useSelector((state: State) => framesWith(state, ids).length);

  return (
    <>
      <CtxButton label="Duplicate (⌘D)" onClick={() => dispatch(duplicateSpritesByIds(ids))}>
        <Icon name="duplicate" size={16} />
      </CtxButton>
      <CtxButton label="Show in Layers" onClick={() => dispatch(openLeftPanel("layers"))}>
        <Icon name="layers" size={16} />
      </CtxButton>
      <CtxButton label="Animate" onClick={() => dispatch(setSelectionTab("animate", true))}>
        <Icon name="motion" size={16} />
      </CtxButton>
      <Suspense fallback={null}>
        <AskAiButton />
      </Suspense>
      <Divider />
      <CtxButton
        label={frameCount > 1 ? "Delete from this frame (⌫)" : "Delete (⌫)"}
        onClick={() => deleteHere(ids)}
      >
        <Icon name="trash" size={16} />
      </CtxButton>
      {frameCount > 1 && (
        <CtxButton label={`Delete from all ${frameCount} frames (⇧⌫)`} onClick={() => deleteEverywhere(ids)} danger>
          <Icon name="trash-all" size={18} />
        </CtxButton>
      )}
      <Divider />
      <MoreMenu />
    </>
  );
}

const ctxButtonSx = {
  width: 32,
  height: 32,
  flexShrink: 0,
  borderRadius: cssVar("radius-sm"),
  color: "#DDEBE3",
  "&:hover": { bgcolor: "rgba(255,255,255,.12)", color: "#fff" },
  "&.Mui-focusVisible": { outline: `2px solid ${cssVar("mint")}`, outlineOffset: 1 },
} as const;

function CtxButton({
  label,
  onClick,
  pressed,
  danger,
  children,
}: {
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  pressed?: boolean;
  // Turns red on hover: deletes from every frame.
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip title={label}>
      <ButtonBase
        aria-label={label.replace(/ \(.*\)$/, "")}
        aria-expanded={pressed}
        onClick={onClick}
        sx={{
          ...ctxButtonSx,
          ...(pressed ? { bgcolor: "rgba(255,255,255,.16)" } : {}),
          ...(danger ? { "&:hover": { bgcolor: "rgba(180,35,24,.35)", color: "#fff" } } : {}),
        }}
      >
        {children}
      </ButtonBase>
    </Tooltip>
  );
}

function Divider() {
  return <Box aria-hidden="true" sx={{ width: "1px", height: 18, mx: "2px", flexShrink: 0, bgcolor: "rgba(255,255,255,.2)" }} />;
}

// Whether a popup from a toolbar button opens upwards: away from the
// selection, unless that side of the window is too short for it (`room`
// px) and the other side has more room.
const POPUP_ROOM = 240;
function popupOpensUp(button: HTMLElement, needed = POPUP_ROOM) {
  const side = button.closest<HTMLElement>("[data-side]")?.dataset.side;
  const r = button.getBoundingClientRect();
  const above = r.top;
  const below = window.innerHeight - r.bottom;
  const up = side === "above";
  const room = up ? above : below;
  return room < needed && (up ? below : above) > room ? !up : up;
}

// Opens the assistant, which already sees the selection ("this", "the
// selected one"), ready to type. Only with the ai_agent flag.
function AskAiButton() {
  const dispatch = useDispatch();
  const enabled = useFeatureFlag("ai_agent");
  if (!enabled) return null;
  return (
    <Tooltip title="Ask AI">
      <ButtonBase
        aria-label="Ask the assistant about this object"
        onClick={() => {
          dispatch(openRightPanel("assistant"));
          // After the panel has rendered open.
          setTimeout(() => document.getElementById("assistant-input")?.focus(), 0);
        }}
        sx={{ ...ctxButtonSx, color: cssVar("mint"), "&:hover": { bgcolor: "rgba(255,255,255,.12)", color: cssVar("mint") } }}
      >
        <Icon name="sparkle" size={16} />
      </ButtonBase>
    </Tooltip>
  );
}

// The selection's other actions: those the toolbar has no button for.
function MoreMenu() {
  const dispatch = useDispatch();
  const sprites = useSelector((state: State) => state.frames.currentSprites);
  const frames = useSelector((state: State) => state.frames.frames);
  const currentFrameId = useSelector((state: State) => state.frames.currentFrame.id);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [framesAnchor, setFramesAnchor] = useState<HTMLElement | null>(null);
  const [opensUp, setOpensUp] = useState(false);
  const ids = sprites.map((s) => s.id);
  const otherFrames = frames
    .map((f, index) => ({ frame: f, label: getFrameLabel(f, index) }))
    .filter(({ frame }) => frame.id?.toString() !== currentFrameId?.toString());

  const close = () => {
    setFramesAnchor(null);
    setAnchor(null);
  };
  const run = (action: { type: string }) => {
    dispatch(action);
    close();
  };

  return (
    <>
      <CtxButton
        label="More"
        pressed={!!anchor}
        onClick={(e) => {
          setOpensUp(popupOpensUp(e.currentTarget));
          setAnchor(e.currentTarget);
        }}
      >
        <Icon name="more" size={16} />
      </CtxButton>
      <Menu
        open={!!anchor}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: opensUp ? "top" : "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: opensUp ? "bottom" : "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: opensUp ? -1 : 1, width: 230 } }, list: { dense: true } }}
      >
        <MoreItem icon="sliders" label="Open properties" shortcut="Double-click" onClick={() => run(setSelectionTab("design", true))} />
        <Box component="li" role="separator" sx={{ height: "1px", bgcolor: cssVar("hairline"), my: 0.5 }} />
        <MoreItem icon="to-front" label="Bring to front" onClick={() => run(bringSpritesToFront(ids))} />
        <MoreItem icon="to-back" label="Send to back" onClick={() => run(sendSpritesToBack(ids))} />
        <MoreItem icon="group" label="Group" shortcut="⌘G" disabled={sprites.length < 2} onClick={() => run(groupSpritesByIds(ids))} />
        <MoreItem
          icon="ungroup"
          label="Ungroup"
          shortcut="⇧⌘G"
          disabled={!sprites.some((s) => !!s.groupId)}
          onClick={() => run(ungroupSpritesByIds(ids))}
        />
        <MoreItem
          icon="copy-to-frame"
          label="Copy to frame"
          trailing={<Icon name="chevron-right" size={14} />}
          disabled={otherFrames.length === 0}
          onClick={(e) => setFramesAnchor(e.currentTarget)}
        />
      </Menu>
      <Menu
        open={!!framesAnchor}
        anchorEl={framesAnchor}
        onClose={() => setFramesAnchor(null)}
        // Grows the same way as the menu, from its row.
        anchorOrigin={{ vertical: opensUp ? "bottom" : "top", horizontal: "left" }}
        transformOrigin={{ vertical: opensUp ? "bottom" : "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { maxHeight: 320, minWidth: 180 } }, list: { dense: true } }}
      >
        {otherFrames.map(({ frame, label }) => (
          <MenuItem key={String(frame.id)} onClick={() => run(copySpritesIntoFrame(ids, frame.id ?? ""))} sx={{ font: `500 13px ${cssVar("font-sans")}` }}>
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

function MoreItem({
  icon,
  label,
  shortcut,
  trailing,
  disabled,
  danger,
  onClick,
}: {
  icon: React.ComponentProps<typeof Icon>["name"];
  label: string;
  shortcut?: string;
  trailing?: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
  onClick: (e: React.MouseEvent<HTMLLIElement>) => void;
}) {
  return (
    <MenuItem
      disabled={disabled}
      onClick={onClick}
      sx={{
        gap: "10px",
        minHeight: 34,
        mx: "6px",
        px: "10px",
        borderRadius: cssVar("radius-sm"),
        font: `500 13px ${cssVar("font-sans")}`,
        color: danger ? cssVar("danger") : cssVar("ink"),
      }}
    >
      <Icon name={icon} size={15} />
      <Box component="span" sx={{ flex: 1 }}>{label}</Box>
      {shortcut && <Box component="span" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}>{shortcut}</Box>}
      {trailing}
    </MenuItem>
  );
}
