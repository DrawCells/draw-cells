"use client";

import { Box, ButtonBase, Menu, MenuItem, Popover, Tooltip } from "@mui/material";
import React, { RefObject, Suspense, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFeatureFlag } from "../../FeatureFlags/FeatureFlagsProvider";
import {
  bringSpritesToFront,
  copySpritesIntoFrame,
  duplicateSpritesByIds,
  groupSpritesByIds,
  removeSpritesByIds,
  removeSpritesByIdsFromAllFrames,
  sendSpritesToBack,
  ungroupSpritesByIds,
} from "../../Frames/actions";
import { getFrameLabel } from "../../Frames/reducers/frames";
import { openRightPanel, setSelectionTab } from "../../Sidebars/actions";
import { OptionTile } from "../../Sidebars/components/properties/controls";
import { useSelectionTitle } from "../../Sidebars/components/properties/selectionTitle";
import { useSelection } from "../../Sidebars/components/properties/useSelection";
import { useVariantChoice, VariantChoice, VariantPreview } from "../../Sidebars/components/properties/VariantSection";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";

// Space between the selection and the toolbar, in screen pixels.
const GAP = 12;
// How far the transformer's rotate handle hangs below the selection. It turns
// with the selection, so the toolbar keeps clear of wherever it is.
export const ROTATE_ANCHOR_OFFSET = 30;
// Kept clear of the visible area's edges.
const EDGE = 8;

// The dark toolbar that floats above the selection: what it is (opens the
// properties), its variant, Duplicate, Animate, Ask AI, a menu with the rest
// of the selection's actions, and Delete.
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
  const variants = useVariantChoice(selection);
  // Window space the variant popup needs above the toolbar to open upwards.
  const popupRoom = useRef(0);
  popupRoom.current = variants ? variantPopupHeight(variants.variants.length) + POPUP_MARGIN : 0;

  useEffect(() => {
    const el = ref.current;
    if (!el || !idsKey) return;
    const ids = idsKey.split(",");
    let frame = 0;
    let last = "";
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const nodes = ids.map((id) => shapeRefs.current?.[id]?.current).filter(Boolean);
      const busy = nodes.some((n) => n.isDragging?.()) || trRef.current?.isTransforming?.();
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
      // Above the selection, unless there's no room there for the toolbar,
      // or for the variant popup to open upwards without covering the
      // selection and the toolbar fits below instead.
      const areaTop = area.getBoundingClientRect().top;
      let y = top - GAP - h;
      const below = bottom + GAP;
      const noPopupRoom = areaTop + y < popupRoom.current && below + h + EDGE <= viewH;
      if (y < EDGE || noPopupRoom) y = below;
      y = Math.min(Math.max(y, EDGE), viewH - h - EDGE);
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
      <ToolbarContents selection={selection} variants={variants} />
    </Box>
  );
}

function ToolbarContents({
  selection,
  variants,
}: {
  selection: ReturnType<typeof useSelection>;
  variants: VariantChoice | null;
}) {
  const dispatch = useDispatch();
  const { sprites } = selection;
  const ids = sprites.map((s) => s.id);
  const title = useSelectionTitle(sprites);

  return (
    <>
      <Tooltip title="Open properties">
        <ButtonBase
          onClick={() => dispatch(setSelectionTab("design", true))}
          sx={{ ...ctxButtonSx, width: "auto", pl: "9px", pr: "6px", gap: "2px", font: `600 12px ${cssVar("font-sans")}`, color: "#fff" }}
        >
          <Box component="span" sx={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>
            {title}
          </Box>
          <Icon name="chevron-right" size={13} strokeWidth={2.4} />
        </ButtonBase>
      </Tooltip>
      <Divider />
      {variants && <VariantButton choice={variants} />}
      <CtxButton label="Duplicate (⌘D)" onClick={() => dispatch(duplicateSpritesByIds(ids))}>
        <Icon name="duplicate" size={16} />
      </CtxButton>
      <CtxButton label="Animate" onClick={() => dispatch(setSelectionTab("animate", true))}>
        <Icon name="motion" size={16} />
      </CtxButton>
      <Suspense fallback={null}>
        <AskAiButton />
      </Suspense>
      <Divider />
      <MoreMenu />
      <CtxButton label="Delete from this frame (⌫)" onClick={() => dispatch(removeSpritesByIds(ids))}>
        <Icon name="trash" size={16} />
      </CtxButton>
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
  children,
}: {
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip title={label}>
      <ButtonBase
        aria-label={label}
        aria-expanded={pressed}
        onClick={onClick}
        sx={{ ...ctxButtonSx, ...(pressed ? { bgcolor: "rgba(255,255,255,.16)" } : {}) }}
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
// The popup's gap from the toolbar plus the margin MUI keeps from the
// window's edge.
const POPUP_MARGIN = 8 + 16;
function popupOpensUp(button: HTMLElement, needed = POPUP_ROOM) {
  const side = button.closest<HTMLElement>("[data-side]")?.dataset.side;
  const r = button.getBoundingClientRect();
  const above = r.top;
  const below = window.innerHeight - r.bottom;
  const up = side === "above";
  const room = up ? above : below;
  return room < needed && (up ? below : above) > room ? !up : up;
}

// The variant popup's height for `count` variants: padding, the header and
// rows of five tiles, up to the grid's scrolling height.
const VARIANT_TILE = 66;
const VARIANT_GRID_MAX = 280;
function variantPopupHeight(count: number) {
  const rows = Math.ceil(count / 5);
  return 20 + 17 + 8 + Math.min(rows * VARIANT_TILE + (rows - 1) * 6, VARIANT_GRID_MAX);
}

// The current variant's preview; opens a grid of the others.
function VariantButton({ choice }: { choice: VariantChoice }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [opensUp, setOpensUp] = useState(false);
  const { name, variants, keyOf, urls, currentKey, pick } = choice;
  const current = variants.find((v) => keyOf(v) === currentKey);

  const open = (button: HTMLElement) => {
    setOpensUp(popupOpensUp(button, variantPopupHeight(variants.length) + POPUP_MARGIN));
    setAnchor(button);
  };

  return (
    <>
      <CtxButton
        label={current ? `Variant: ${current}` : "Variant"}
        pressed={!!anchor}
        onClick={(e) => open(e.currentTarget)}
      >
        <Box
          sx={{
            width: 22,
            height: 22,
            borderRadius: "6px",
            bgcolor: cssVar("surface"),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {currentKey && urls[currentKey] ? (
            <Box component="img" src={urls[currentKey]} alt="" sx={{ maxWidth: 18, maxHeight: 18, objectFit: "contain" }} />
          ) : null}
        </Box>
      </CtxButton>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: opensUp ? "top" : "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: opensUp ? "bottom" : "top", horizontal: "left" }}
        slotProps={{
          paper: {
            sx: { mt: opensUp ? -1 : 1, width: 300, p: "10px", display: "flex", flexDirection: "column", gap: 1 },
          },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
          <Box component="span" sx={{ font: `600 12px ${cssVar("font-sans")}`, color: cssVar("ink") }}>Variant</Box>
          <Box component="span" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted"), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {variants.length} for {name}
          </Box>
        </Box>
        <Box
          role="radiogroup"
          aria-label="Variant"
          sx={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "6px", maxHeight: VARIANT_GRID_MAX, overflowY: "auto" }}
        >
          {variants.map((variant) => {
            const key = keyOf(variant);
            return (
              <Tooltip key={variant} title={variant}>
                {/* Tooltip needs a child that takes a ref; the span fills the grid cell. */}
                <Box component="span" sx={{ display: "grid", minWidth: 0 }}>
                  <OptionTile label={variant} selected={key === currentKey} onClick={() => pick(variant)} showCheck>
                    <VariantPreview src={urls[key]} size={30} />
                  </OptionTile>
                </Box>
              </Tooltip>
            );
          })}
        </Box>
      </Popover>
    </>
  );
}

// Opens the assistant, which already sees the selection ("this", "the
// selected one"), ready to type. Only with the ai_agent flag.
function AskAiButton() {
  const dispatch = useDispatch();
  const enabled = useFeatureFlag("ai_agent");
  if (!enabled) return null;
  return (
    <Tooltip title="Ask the assistant about this object">
      <ButtonBase
        onClick={() => {
          dispatch(openRightPanel("assistant"));
          // After the panel has rendered open.
          setTimeout(() => document.getElementById("assistant-input")?.focus(), 0);
        }}
        sx={{ ...ctxButtonSx, width: "auto", px: "9px", gap: "5px", font: `600 12px ${cssVar("font-sans")}`, color: cssVar("mint"), "&:hover": { bgcolor: "rgba(255,255,255,.12)", color: cssVar("mint") } }}
      >
        <Icon name="sparkle" size={14} />
        Ask AI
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
        <MoreItem icon="trash" label="Remove from all frames" danger onClick={() => run(removeSpritesByIdsFromAllFrames(ids))} />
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
