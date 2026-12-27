"use client";

import { Box, ButtonBase, Menu, MenuItem, Popover, Tooltip } from "@mui/material";
import React, { ReactNode, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { backgroundLabel } from "../../Frames/background";
import { ArrowSprite, getFrameLabel, isArrowSprite, isImageSprite, isTextSprite, TextSprite } from "../../Frames/reducers/frames";
import { useCurrentFrameBackground } from "../../Frames/useCurrentFrameBackground";
import { setSelectionTab } from "../../Sidebars/actions";
import { arrowControls, ArrowGlyph } from "../../Sidebars/components/properties/arrowControls";
import { BackgroundChoices, BackgroundSettings, BackgroundSwatch, useBackgroundTab } from "../../Sidebars/components/properties/BackgroundPicker";
import { OptionTile, PaletteSwatches } from "../../Sidebars/components/properties/controls";
import { useSelectionTitle } from "../../Sidebars/components/properties/selectionTitle";
import { Selection, useSelection } from "../../Sidebars/components/properties/useSelection";
import { useVariantChoice, VariantChoice, VariantPreview } from "../../Sidebars/components/properties/VariantSection";
import { useBackgroundLibrary } from "../../Sidebars/useBackgroundLibrary";
import { canvasFontFamily, TEXT_FONTS } from "../../Sprites/fonts";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";

// The bar across the top of the canvas: shortcuts to the selection's most
// used properties, with More opening all of them in the right panel. With
// nothing selected it shows the frame, its background and the grid.
export default function PropertiesBar() {
  const selection = useSelection();
  return (
    <Box
      role="toolbar"
      aria-label={selection.first ? "Selection properties" : "Frame properties"}
      sx={{
        position: "absolute",
        top: 14,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 10,
        display: "flex",
        alignItems: "center",
        gap: "4px",
        p: "5px 6px",
        maxWidth: "calc(100% - 32px)",
        boxSizing: "border-box",
        overflowX: "auto",
        scrollbarWidth: "none",
        bgcolor: cssVar("surface"),
        border: `1px solid ${cssVar("line")}`,
        borderRadius: "12px",
        boxShadow: "0 4px 16px rgba(23,34,29,.08)",
        whiteSpace: "nowrap",
      }}
    >
      {selection.first ? <SelectionBar selection={selection} /> : <FrameBar />}
    </Box>
  );
}

// How far down the canvas the bar reaches, so the object toolbar keeps below it.
export const PROPERTIES_BAR_BOTTOM = 14 + 42;

// ── Nothing selected ────────────────────────────────────────────────────────

function FrameBar() {
  const label = useSelector((state: State) => {
    const { frames, currentFrame } = state.frames;
    const index = frames.findIndex((f) => f.id === currentFrame.id);
    const position = getFrameLabel(null, index);
    const name = getFrameLabel(currentFrame, index);
    return name === position ? position : `${position} · ${name}`;
  });

  return (
    <>
      <Name>{label}</Name>
      <BarDivider />
      <BackgroundDropdown />
      <BarDivider />
      <Box component="span" sx={{ font: `500 12px ${cssVar("font-sans")}`, color: cssVar("muted"), px: "6px" }}>
        Select an object to edit it here
      </Box>
    </>
  );
}

// The frame's background: its swatch on the button, and the same picker and
// settings as the properties panel in a menu below.
function BackgroundDropdown() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const background = useCurrentFrameBackground();
  const library = useBackgroundLibrary();
  const name = backgroundLabel(background);

  return (
    <>
      <Tooltip title="Background">
        <DropdownButton label={`Background: ${name}`} open={!!anchor} onClick={(e) => setAnchor(e.currentTarget)}>
          <Box component="span" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}>Background</Box>
          <BackgroundSwatch background={background} thumb={library.list.find((b) => b.path === background.url)} width={22} height={14} />
        </DropdownButton>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "Background",
            sx: { ...menuPaperSx, width: 304, p: "10px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "10px" },
          },
        }}
      >
        <BackgroundMenu />
      </Popover>
    </>
  );
}

// The Background menu's contents. Its own component so the tab starts on the
// frame's kind of background each time the menu opens.
function BackgroundMenu() {
  const [tab, setTab] = useBackgroundTab();
  return (
    <>
      <BackgroundChoices tab={tab} onTabChange={setTab} />
      <BackgroundSettings labelWidth={40} actionsInset={0} imageSettings={tab === "library"} />
    </>
  );
}

// ── Something selected ──────────────────────────────────────────────────────

const OPACITIES = [100, 90, 75, 50, 25];
const ROTATIONS = [0, 15, 45, 90, 180, -90];
const FONT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64];

const normalise = (deg: number) => ((Math.round(deg) % 360) + 360) % 360;
const degrees = (deg: number) => `${deg < 0 ? "−" : ""}${Math.abs(deg)}°`;

function SelectionBar({ selection }: { selection: Selection }) {
  const dispatch = useDispatch();
  const { sprites, first, update } = selection;
  const title = useSelectionTitle(sprites);
  const variants = useVariantChoice(selection);
  if (!first) return null;

  const allText = sprites.every(isTextSprite);
  const allArrows = sprites.every(isArrowSprite);
  const allImages = sprites.every(isImageSprite);

  return (
    <>
      <Name>{title}</Name>
      <BarDivider />
      {allText && isTextSprite(first) && <TextControls sprite={first} update={update} />}
      {allArrows && isArrowSprite(first) && (
        <ArrowBarControls sprite={first} arrows={sprites as ArrowSprite[]} update={update} />
      )}
      {!allText && !allArrows && (
        <>
          {allImages && variants && <VariantDropdown choice={variants} />}
          <Dropdown
            title="Opacity"
            prefix="Opacity"
            value={`${Math.round((first.opacity ?? 1) * 100)}%`}
            options={OPACITIES.map((n) => ({ label: `${n}%`, selected: Math.round((first.opacity ?? 1) * 100) === n, pick: () => update({ opacity: n / 100 }) }))}
          />
          <Dropdown
            title="Rotation"
            prefix="Rotate"
            value={degrees(Math.round(first.rotation > 180 ? first.rotation - 360 : first.rotation))}
            options={ROTATIONS.map((n) => ({ label: degrees(n), selected: normalise(first.rotation) === normalise(n), pick: () => update({ rotation: normalise(n) }) }))}
          />
        </>
      )}
      <BarDivider />
      <Tooltip title="All properties in the right panel">
        <ButtonBase
          onClick={() => dispatch(setSelectionTab("design", true))}
          sx={{
            height: 30,
            p: "0 6px 0 8px",
            gap: "2px",
            borderRadius: cssVar("radius-md"),
            font: `600 12px ${cssVar("font-sans")}`,
            color: cssVar("accent"),
            "&:hover": { bgcolor: cssVar("tint-soft") },
            "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
          }}
        >
          More
          <Icon name="chevron-right" size={12} strokeWidth={2.4} />
        </ButtonBase>
      </Tooltip>
    </>
  );
}

function TextControls({ sprite, update }: { sprite: TextSprite; update: Selection["update"] }) {
  const font = sprite.fontFamily || "Arial";
  const bold = (sprite.fontStyle ?? "").includes("bold");
  const italic = (sprite.fontStyle ?? "").includes("italic");
  const setStyle = (nextBold: boolean, nextItalic: boolean) =>
    update({ fontStyle: [nextItalic && "italic", nextBold && "bold"].filter(Boolean).join(" ") || "normal" });

  return (
    <>
      <Dropdown
        title="Font"
        value={font}
        valueFont={canvasFontFamily(font)}
        options={TEXT_FONTS.map((f) => ({ label: f, font: canvasFontFamily(f), selected: f === font, pick: () => update({ fontFamily: f }) }))}
      />
      <Dropdown
        title="Size"
        value={`${sprite.fontSize} px`}
        options={FONT_SIZES.map((n) => ({ label: `${n} px`, selected: sprite.fontSize === n, pick: () => update({ fontSize: n }) }))}
      />
      <BarButton label="Bold (⌘B)" pressed={bold} onClick={() => setStyle(!bold, italic)}>
        <Box component="b" sx={{ font: `800 14px ${cssVar("font-sans")}` }}>B</Box>
      </BarButton>
      <BarButton label="Italic (⌘I)" pressed={italic} onClick={() => setStyle(bold, !italic)}>
        <Box component="i" sx={{ font: "italic 600 14px Georgia, serif" }}>I</Box>
      </BarButton>
      <ColourDropdown value={sprite.fill || "#000000"} onPick={(fill) => update({ fill })} />
    </>
  );
}

// The arrow's ends, line style, width, path and colour.
function ArrowBarControls({ sprite, arrows, update }: { sprite: ArrowSprite; arrows: ArrowSprite[]; update: Selection["update"] }) {
  const { ends, dash, width, path } = arrowControls(sprite, arrows);
  return (
    <>
      {ends.map(({ field, title, value, options }) => (
        <Dropdown
          key={field}
          title={title}
          prefix={title}
          glyphOnly
          value={options.find((o) => o.value === value)?.label ?? ""}
          options={options.map((o) => ({ label: o.label, glyph: <ArrowGlyph glyph={o} />, selected: o.value === value, pick: () => update({ [field]: o.value }) }))}
        />
      ))}
      <Dropdown
        title="Line style"
        glyphOnly
        value={dash.options.find((o) => o.value === dash.value)?.label ?? ""}
        options={dash.options.map((o) => ({ label: o.label, glyph: <ArrowGlyph glyph={o} />, selected: o.value === dash.value, pick: () => update({ dash: o.value }) }))}
      />
      <Dropdown
        title="Width"
        value={`${width.value} px`}
        glyph={<ArrowGlyph glyph={{ d: "M3 12h18", strokeWidth: Math.min(width.value, 8) }} />}
        options={width.options.map((n) => ({ label: `${n} px`, glyph: <ArrowGlyph glyph={{ d: "M3 12h18", strokeWidth: n }} />, selected: n === width.value, pick: () => update({ strokeWidth: n }) }))}
      />
      <Dropdown
        title="Path"
        glyphOnly
        value={path.options.find((o) => o.value === path.value)?.label ?? ""}
        options={path.options.map((o) => ({ label: o.label, glyph: <ArrowGlyph glyph={o} />, selected: o.value === path.value, pick: () => update({ path: o.value }) }))}
      />
      <ColourDropdown value={sprite.stroke || "#000000"} onPick={(stroke) => update({ stroke })} />
    </>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────────────

function Name({ children }: { children: ReactNode }) {
  return (
    <Box
      component="span"
      sx={{ font: `600 12px ${cssVar("font-sans")}`, color: cssVar("ink"), px: "6px", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", flexShrink: 0 }}
    >
      {children}
    </Box>
  );
}

function BarDivider() {
  return <Box aria-hidden sx={{ width: "1px", height: 20, bgcolor: cssVar("line"), mx: "3px", flexShrink: 0 }} />;
}

const focusRing = { "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 } };

function BarButton({ label, pressed, onClick, children }: { label: string; pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip title={label}>
      <ButtonBase
        aria-label={label.replace(/ \(.*\)$/, "")}
        aria-pressed={pressed}
        onClick={onClick}
        sx={{
          width: 28,
          height: 28,
          flexShrink: 0,
          borderRadius: "6px",
          color: pressed ? cssVar("brand-ink") : cssVar("ink-3"),
          bgcolor: pressed ? cssVar("tint") : "transparent",
          "&:hover": pressed ? undefined : { bgcolor: "#E8EDEA", color: cssVar("ink") },
          ...focusRing,
        }}
      >
        {children}
      </ButtonBase>
    </Tooltip>
  );
}

// The button that opens one of the bar's menus: the current value, then a
// chevron. Tinted while its menu is open. Passes the rest of its props on to
// the button, since a Tooltip around it hands it its hover and focus handlers.
const DropdownButton = React.forwardRef<
  HTMLButtonElement,
  { label: string; open: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; children: ReactNode } & Omit<
    React.ComponentProps<typeof ButtonBase>,
    "onClick" | "children"
  >
>(function DropdownButton({ label, open, onClick, children, sx: _sx, ...rest }, ref) {
  return (
    <ButtonBase
      {...rest}
      ref={ref}
      aria-label={label}
      aria-haspopup="true"
      aria-expanded={open}
      onClick={onClick}
      sx={{
        height: 30,
        p: "0 6px 0 7px",
        gap: "5px",
        flexShrink: 0,
        border: "1px solid transparent",
        borderRadius: cssVar("radius-md"),
        color: open ? cssVar("brand-ink") : cssVar("ink"),
        ...(open ? { bgcolor: cssVar("tint"), borderColor: cssVar("line-accent") } : {}),
        "&:hover": open ? undefined : { bgcolor: cssVar("hover") },
        ...focusRing,
      }}
    >
      {children}
      <Box component="span" sx={{ display: "inline-flex", color: cssVar("faint") }}>
        <Icon name="chevron-down" size={10} strokeWidth={2.8} />
      </Box>
    </ButtonBase>
  );
});

const menuPaperSx = {
  mt: "10px",
  minWidth: 172,
  p: "6px",
  borderRadius: cssVar("radius-lg"),
  border: `1px solid ${cssVar("line")}`,
  boxShadow: "0 14px 36px rgba(23,34,29,.18)",
};

function MenuHeading({ children }: { children: ReactNode }) {
  return (
    <Box
      component="p"
      sx={{ m: "2px 6px 6px", font: `600 11px ${cssVar("font-sans")}`, letterSpacing: ".06em", textTransform: "uppercase", color: cssVar("muted") }}
    >
      {children}
    </Box>
  );
}

interface DropdownOption {
  label: string;
  // Shows the option in its own font (the Font menu).
  font?: string;
  // A small drawing of the option, before its label.
  glyph?: ReactNode;
  selected: boolean;
  pick: () => void;
}

// A property with a short list of values: the current one on the button,
// the list in a menu below it.
function Dropdown({
  title,
  prefix,
  value,
  valueFont,
  glyph,
  glyphOnly = false,
  options,
}: {
  title: string;
  prefix?: string;
  value: string;
  valueFont?: string;
  // Drawn on the button before the value; the selected option's by default.
  glyph?: ReactNode;
  // Leaves the value's text off the button.
  glyphOnly?: boolean;
  options: DropdownOption[];
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Tooltip title={title}>
        <DropdownButton label={`${title}: ${value}`} open={!!anchor} onClick={(e) => setAnchor(e.currentTarget)}>
          {prefix && <Box component="span" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}>{prefix}</Box>}
          {glyph ?? options.find((o) => o.selected)?.glyph}
          {!glyphOnly && <Box component="span" sx={{ font: `600 12px ${valueFont ?? cssVar("font-sans")}`, color: "inherit" }}>{value}</Box>}
        </DropdownButton>
      </Tooltip>
      <Menu
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: menuPaperSx }, list: { dense: true, sx: { p: 0 } } }}
      >
        <MenuHeading>{title}</MenuHeading>
        {options.map((o) => (
          <MenuItem
            key={o.label}
            selected={o.selected}
            onClick={() => {
              o.pick();
              setAnchor(null);
            }}
            sx={{
              gap: "10px",
              minHeight: 34,
              px: 1,
              borderRadius: "7px",
              font: `500 13px ${o.font ?? cssVar("font-sans")}`,
              color: cssVar("ink"),
              "&.Mui-selected": { bgcolor: cssVar("tint-soft") },
            }}
          >
            {o.glyph}
            <Box component="span" sx={{ flex: 1 }}>{o.label}</Box>
            <Box component="span" sx={{ width: 14, display: "inline-flex", color: cssVar("accent") }}>
              {o.selected && <Icon name="check" size={14} strokeWidth={2.6} />}
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

// A text's or an arrow's colour: the current one, and the palette below with
// a custom colour at the end.
function ColourDropdown({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Tooltip title="Colour">
        <DropdownButton label="Colour" open={!!anchor} onClick={(e) => setAnchor(e.currentTarget)}>
          <Box component="span" sx={{ width: 16, height: 16, borderRadius: "50%", boxShadow: "0 0 0 1px #D5DCD8", bgcolor: value }} />
        </DropdownButton>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { ...menuPaperSx, minWidth: 0 } } }}
      >
        <MenuHeading>Colour</MenuHeading>
        <Box sx={{ p: "2px 6px 6px" }}>
          <PaletteSwatches
            value={value}
            onPick={(hex) => {
              onPick(hex);
              setAnchor(null);
            }}
          />
        </Box>
      </Popover>
    </>
  );
}

// The illustration's variant: its preview and name, and a grid of the others.
function VariantDropdown({ choice }: { choice: VariantChoice }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { variants, keyOf, urls, currentKey, pick } = choice;
  const current = variants.find((v) => keyOf(v) === currentKey);

  return (
    <>
      <Tooltip title="Variant">
        <DropdownButton label={current ? `Variant: ${current}` : "Variant"} open={!!anchor} onClick={(e) => setAnchor(e.currentTarget)}>
          <Box
            component="span"
            sx={{
              width: 22,
              height: 22,
              borderRadius: "6px",
              border: `1px solid ${cssVar("line")}`,
              bgcolor: cssVar("surface"),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              boxSizing: "border-box",
            }}
          >
            {currentKey && urls[currentKey] ? (
              <Box component="img" src={urls[currentKey]} alt="" sx={{ maxWidth: 18, maxHeight: 18, objectFit: "contain" }} />
            ) : null}
          </Box>
          <Box component="span" sx={{ font: `500 12px ${cssVar("font-sans")}`, maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis" }}>
            {current ?? "Mixed"}
          </Box>
        </DropdownButton>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { ...menuPaperSx, width: 300, boxSizing: "border-box" } } }}
      >
        <MenuHeading>Variant · {variants.length}</MenuHeading>
        <Box
          role="radiogroup"
          aria-label="Variant"
          sx={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "6px", p: "2px 4px 4px", maxHeight: 280, overflowY: "auto" }}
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
