"use client";

import { Box } from "@mui/material";
import { ReactNode, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { bringSpritesToFront, sendSpritesToBack } from "../../../Frames/actions";
import {
  ArrowSprite,
  getFrameLabel,
  isArrowSprite,
  isImageSprite,
  isTextSprite,
  Sprite,
  TextSprite,
} from "../../../Frames/reducers/frames";
import { resolveSpriteUrl } from "../../../helpers";
import { isConnector } from "../../../Sprites/arrow";
import { isStorageKey } from "../../../Sprites/catalogue";
import { TEXT_FONTS } from "../../../Sprites/fonts";
import { useSignedUrls } from "../../../Sprites/useCatalogueMatch";
import { SelectionTab, setSelectionTab } from "../../actions";
import State from "../../../stateInterface";
import Icon from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import { arrowControls, ArrowGlyph } from "./arrowControls";
import { ColorField, Field, OptionTile, PaletteSwatches, Row, Section, Segmented, SelectField, SliderRow, Stepper, ToolButton } from "./controls";
import { kindLabel, useSelectionTitle } from "./selectionTitle";
import VariantSection from "./VariantSection";
import { Selection } from "./useSelection";

// The properties of the selected sprites: a header naming the selection, then
// a Design / Animate switch.
export default function SelectionPanel({ selection }: { selection: Selection }) {
  const dispatch = useDispatch();
  const tab = useSelector((state: State) => state.sidebars.selectionTab);
  const { sprites, first } = selection;
  if (!first) return null;

  return (
    <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <SelectionHeader sprites={sprites} />
      <Box sx={{ px: 2, pt: "10px", display: "flex" }}>
        <Segmented
          role="tablist"
          ariaLabel="Edit"
          value={tab}
          onChange={(next: SelectionTab) => dispatch(setSelectionTab(next))}
          options={[
            { value: "design", label: "Design" },
            { value: "animate", label: "Animate" },
          ]}
        />
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        {tab === "design" ? <DesignTab selection={selection} /> : <AnimateTab selection={selection} />}
      </Box>
    </Box>
  );
}

// ── Header ──────────────────────────────────────────────────────────────────

function useFrameNumberLabel() {
  const currentFrame = useSelector((state: State) => state.frames.currentFrame);
  const frames = useSelector((state: State) => state.frames.frames);
  const index = frames.findIndex((f) => f.id === currentFrame.id);
  return getFrameLabel(null, index);
}

function SelectionHeader({ sprites }: { sprites: Sprite[] }) {
  const first = sprites[0];
  const frameLabel = useFrameNumberLabel();
  const image = isImageSprite(first) ? first : null;
  const name = useSelectionTitle(sprites);
  const imageKey = image && isStorageKey(image.backgroundUrl) ? image.backgroundUrl.trim() : null;
  const signed = useSignedUrls(imageKey ? [imageKey] : []);
  const thumbSrc = imageKey ? signed[imageKey] : image ? resolveSpriteUrl(image.backgroundUrl) : "";

  const title = sprites.length > 1 ? `${name} selected` : name;
  const subtitle =
    sprites.length > 1 ? `Edits apply to all of them · ${frameLabel}` : `${kindLabel(first)} · ${frameLabel}`;

  return (
    <Box sx={{ p: "14px 16px 12px", display: "flex", alignItems: "center", gap: "10px", borderBottom: `1px solid ${cssVar("hairline")}` }}>
      <Box
        sx={{
          width: 36,
          height: 36,
          flexShrink: 0,
          borderRadius: cssVar("radius-md"),
          bgcolor: cssVar("fill"),
          color: cssVar("ink-3"),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          font: `600 13px ${cssVar("font-sans")}`,
        }}
      >
        {sprites.length > 1 ? (
          sprites.length
        ) : image ? (
          thumbSrc ? <Box component="img" src={thumbSrc} alt="" sx={{ width: 28, height: 28, objectFit: "contain" }} /> : null
        ) : (
          <Icon name={isTextSprite(first) ? "text" : "arrow"} size={18} />
        )}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box component="p" sx={{ m: 0, font: `600 14px ${cssVar("font-sans")}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {title}
        </Box>
        <Box component="p" sx={{ m: "2px 0 0", font: `500 12px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
          {subtitle}
        </Box>
      </Box>
    </Box>
  );
}

// ── Design ──────────────────────────────────────────────────────────────────

function DesignTab({ selection }: { selection: Selection }) {
  const { sprites, first } = selection;
  const allImages = sprites.every(isImageSprite);
  return (
    <>
      {allImages && <VariantSection selection={selection} />}
      {first && isTextSprite(first) && <TextSection selection={selection} sprite={first} />}
      {first && isArrowSprite(first) && (
        <ArrowSections selection={selection} sprite={first} />
      )}
      <LayoutSection selection={selection} />
      {sprites.length === 1 && first && (
        <Box component="details" sx={{ p: "14px 16px" }}>
          <Box
            component="summary"
            sx={{
              font: `600 11px ${cssVar("font-sans")}`,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: cssVar("muted"),
              cursor: "pointer",
            }}
          >
            Advanced
          </Box>
          <Box component="p" sx={{ m: "10px 0 0", font: `500 12px ${cssVar("font-mono")}`, color: cssVar("muted"), wordBreak: "break-all" }}>
            id {String(first.id)}
          </Box>
        </Box>
      )}
    </>
  );
}


function ArrowSections({ selection, sprite }: { selection: Selection; sprite: ArrowSprite }) {
  const { sprites, patchEach } = selection;
  const { ends, dash, width, path } = arrowControls(sprite, sprites.filter(isArrowSprite));
  // A mixed selection can hold objects these don't apply to.
  const update = (fields: Partial<ArrowSprite>) => patchEach((s) => (isArrowSprite(s) ? fields : null));

  return (
    <>
      {ends.length > 0 && (
        <Section title="Ends">
          {ends.map(({ field, title, value, options }) => (
            <Row key={field} label={title} labelWidth={56}>
              <Segmented
                iconOnly
                ariaLabel={`${title} of arrow`}
                value={value}
                onChange={(cap) => update({ [field]: cap })}
                options={options.map((o) => ({ value: o.value, label: o.label, icon: <ArrowGlyph glyph={o} /> }))}
              />
            </Row>
          ))}
        </Section>
      )}
      <Section title="Line">
        <Row label="Style" labelWidth={56}>
          <Segmented
            iconOnly
            ariaLabel="Line style"
            value={dash.value}
            onChange={(next) => update({ dash: next })}
            options={dash.options.map((o) => ({ value: o.value, label: o.label, icon: <ArrowGlyph glyph={o} /> }))}
          />
        </Row>
        <Row label="Width" labelWidth={56}>
          <Stepper label="width" value={width.value} min={1} max={width.max} format={(v) => `${v} px`} onChange={(strokeWidth) => update({ strokeWidth })} />
        </Row>
        <Row label="Path" labelWidth={56}>
          <Segmented
            iconOnly
            ariaLabel="Path"
            value={path.value}
            onChange={(next) => update({ path: next })}
            options={path.options.map((o) => ({ value: o.value, label: o.label, icon: <ArrowGlyph glyph={o} /> }))}
          />
        </Row>
        <Row label="Colour" labelWidth={56}>
          <PaletteSwatches value={sprite.stroke || "#000000"} onPick={(stroke) => update({ stroke })} />
        </Row>
      </Section>
    </>
  );
}

function TextSection({ selection, sprite }: { selection: Selection; sprite: TextSprite }) {
  const { update } = selection;
  const bold = (sprite.fontStyle ?? "").includes("bold");
  const italic = (sprite.fontStyle ?? "").includes("italic");
  const setStyle = (nextBold: boolean, nextItalic: boolean) =>
    update({ fontStyle: [nextItalic && "italic", nextBold && "bold"].filter(Boolean).join(" ") || "normal" });

  return (
    <Section title="Text">
      <Field
        multiline
        ariaLabel="Text"
        value={sprite.text ?? ""}
        onCommit={(text) => update({ text })}
        placeholder="Type some text"
      />
      <Row label="Font" labelWidth={64}>
        <SelectField
          ariaLabel="Font"
          value={sprite.fontFamily || "Arial"}
          options={TEXT_FONTS.map((f) => ({ value: f, label: f }))}
          onChange={(fontFamily) => update({ fontFamily })}
        />
      </Row>
      <Row label="Size" labelWidth={64}>
        <Box sx={{ width: 84 }}>
          <Field
            type="number"
            ariaLabel="Font size"
            value={sprite.fontSize ?? ""}
            min={1}
            suffix="px"
            invalid={(v) => !(Number(v) > 0)}
            onCommit={(v) => update({ fontSize: Math.round(Number(v)) })}
          />
        </Box>
        <ColorField ariaLabel="Text colour" value={sprite.fill || "#000000"} onChange={(fill) => update({ fill })} />
      </Row>
      <Box sx={{ display: "flex", gap: 1 }}>
        <Segmented
          ariaLabel="Alignment"
          value={(sprite.align as "left" | "center" | "right") || "left"}
          onChange={(align) => update({ align })}
          options={[
            { value: "left", label: "Left" },
            { value: "center", label: "Center" },
            { value: "right", label: "Right" },
          ]}
        />
        <ToolButton label="Bold" pressed={bold} onClick={() => setStyle(!bold, italic)}>
          <Box component="span" sx={{ font: `700 14px ${cssVar("font-sans")}` }}>B</Box>
        </ToolButton>
        <ToolButton label="Italic" pressed={italic} onClick={() => setStyle(bold, !italic)}>
          <Box component="span" sx={{ font: `italic 600 14px Georgia, serif` }}>I</Box>
        </ToolButton>
      </Box>
    </Section>
  );
}

const finite = (v: string) => v.trim() !== "" && Number.isFinite(Number(v));
const round = (n: number | undefined, digits = 0) => {
  const f = 10 ** digits;
  return Math.round((n ?? 0) * f) / f;
};

function LayoutSection({ selection }: { selection: Selection }) {
  const dispatch = useDispatch();
  const { sprites, first, update, patchEach } = selection;
  const [lockRatio, setLockRatio] = useState(true);
  if (!first) return null;
  const ids = sprites.map((s) => s.id);
  // A connector has a length and no height; its thickness is the line's width.
  const connectors = sprites.every((s) => isArrowSprite(s) && isConnector(s));

  // With the ratio locked each sprite keeps its own proportions.
  const setWidth = (w: number) =>
    patchEach((s) => ({
      width: w,
      ...(lockRatio && !connectors && s.width > 0 ? { height: Math.max(1, Math.round((w * s.height) / s.width)) } : {}),
    }));
  const setHeight = (h: number) =>
    patchEach((s) => ({
      height: h,
      ...(lockRatio && s.height > 0 ? { width: Math.max(1, Math.round((h * s.width) / s.height)) } : {}),
    }));

  return (
    <Section
      title="Layout"
      aside={connectors ? undefined : (
        <ToolButton
          bordered={false}
          label={lockRatio ? "Unlock aspect ratio" : "Lock aspect ratio"}
          pressed={lockRatio}
          onClick={() => setLockRatio((l) => !l)}
        >
          <Icon name="aspect-lock" size={15} />
        </ToolButton>
      )}
    >
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
        <Field prefix="X" ariaLabel="Position X" type="number" value={round(first.position.x)} invalid={(v) => !finite(v)} onCommit={(v) => update({ positionX: Number(v) })} />
        <Field prefix="Y" ariaLabel="Position Y" type="number" value={round(first.position.y)} invalid={(v) => !finite(v)} onCommit={(v) => update({ positionY: Number(v) })} />
        <Field prefix={connectors ? "L" : "W"} ariaLabel={connectors ? "Length" : "Width"} type="number" min={1} value={round(first.width)} invalid={(v) => !(Number(v) >= 1)} onCommit={(v) => setWidth(Math.round(Number(v)))} />
        {!connectors && (
          <Field prefix="H" ariaLabel="Height" type="number" min={1} value={round(first.height)} invalid={(v) => !(Number(v) >= 1)} onCommit={(v) => setHeight(Math.round(Number(v)))} />
        )}
        <Field
          prefix={<Icon name="rotate" size={13} strokeWidth={2.2} />}
          suffix="°"
          ariaLabel="Rotation in degrees"
          type="number"
          value={round(first.rotation, 1)}
          invalid={(v) => !finite(v)}
          onCommit={(v) => update({ rotation: ((Number(v) % 360) + 360) % 360 })}
        />
        <Field
          prefix={<Icon name="opacity" size={13} strokeWidth={2.2} />}
          suffix="%"
          ariaLabel="Opacity in percent"
          type="number"
          min={0}
          max={100}
          value={Math.round((first.opacity ?? 1) * 100)}
          invalid={(v) => !(finite(v) && Number(v) >= 0 && Number(v) <= 100)}
          onCommit={(v) => update({ opacity: Number(v) / 100 })}
        />
      </Box>
      <Box sx={{ display: "flex", gap: 0.5 }}>
        <ToolButton label="Bring to front" onClick={() => dispatch(bringSpritesToFront(ids))}>
          <Icon name="to-front" size={15} />
        </ToolButton>
        <ToolButton label="Send to back" onClick={() => dispatch(sendSpritesToBack(ids))}>
          <Icon name="to-back" size={15} />
        </ToolButton>
      </Box>
    </Section>
  );
}

// ── Animate ─────────────────────────────────────────────────────────────────

type Motion = "LINEAR" | "CHAOTIC" | "CIRCULAR";

// A tiny drawing of each motion's path, for its tile.
const MOTION_PATHS: Record<Motion, string> = {
  LINEAR: "M4 16 36 6",
  CHAOTIC: "M4 16c4-10 8 4 12-4s6-6 9 0 6 2 11-6",
  CIRCULAR: "M4 17C8 1 32 1 36 17",
};
const MOTIONS: { value: Motion; label: string }[] = [
  { value: "LINEAR", label: "Linear" },
  { value: "CHAOTIC", label: "Chaotic" },
  { value: "CIRCULAR", label: "Circular" },
];

function AnimateTab({ selection }: { selection: Selection }) {
  const { first, update } = selection;
  const motion = ((first?.animationType as Motion) || "LINEAR") as Motion;
  if (!first) return null;

  return (
    <>
      <Section title="To the next frame">
        <NextFrameNote sprite={first} />
        <Box role="radiogroup" aria-label="Motion" sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "6px" }}>
          {MOTIONS.map((m) => (
            <OptionTile key={m.value} label={m.label} selected={motion === m.value} onClick={() => update({ animationType: m.value })}>
              <svg width="40" height="22" viewBox="0 0 40 22" fill="none" aria-hidden="true">
                <path d={MOTION_PATHS[m.value]} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </OptionTile>
          ))}
        </Box>
      </Section>
      <Section title="Timing">
        <SliderRow
          label="Duration"
          ariaLabel="Duration in seconds"
          value={first.duration && first.duration > 0 ? first.duration : 1}
          min={0.1}
          max={Math.max(5, first.duration ?? 0)}
          step={0.1}
          format={(v) => `${v.toFixed(1)} s`}
          onCommit={(duration) => update({ duration: round(duration, 1) })}
        />
      </Section>
      {motion === "CHAOTIC" && (
        <Section title="Chaotic path">
          <SliderRow
            label="Range"
            ariaLabel="How far it strays from a straight line, in pixels"
            value={first.rangeOfMovement ?? 40}
            min={10}
            max={500}
            step={10}
            format={(v) => `${v} px`}
            onCommit={(rangeOfMovement) => update({ rangeOfMovement })}
          />
          <SliderRow
            label="Turns"
            ariaLabel="How many turns it takes on the way"
            value={first.nrOfIterations ?? 10}
            min={1}
            max={30}
            step={1}
            format={(v) => String(v)}
            onCommit={(nrOfIterations) => update({ nrOfIterations })}
          />
        </Section>
      )}
      {motion === "CIRCULAR" && (
        <Section title="Circular path">
          <Row label="Direction" labelWidth={64}>
            <Segmented
              ariaLabel="Arc direction"
              value={String(first.circleDirection ?? 1) as "1" | "-1"}
              onChange={(v) => update({ circleDirection: Number(v) })}
              options={[
                { value: "1", label: "Upwards" },
                { value: "-1", label: "Downwards" },
              ]}
            />
          </Row>
          <Row label="Angle" labelWidth={64}>
            <Box sx={{ width: 96 }}>
              <Field
                type="number"
                ariaLabel="Arc sweep in degrees"
                suffix="°"
                value={first.angle || 90}
                invalid={(v) => !(finite(v) && Number(v) > 0 && Number(v) < 360)}
                onCommit={(v) => update({ angle: Number(v) })}
              />
            </Box>
          </Row>
        </Section>
      )}
    </>
  );
}

// What happens to the sprite between this frame and the next: its motion is
// derived from where it is in each (see src/Animation/sample.ts).
function NextFrameNote({ sprite }: { sprite: Sprite }) {
  const frames = useSelector((state: State) => state.frames.frames);
  const currentFrame = useSelector((state: State) => state.frames.currentFrame);
  const index = frames.findIndex((f) => f.id === currentFrame.id);
  const next = index >= 0 ? frames[index + 1] : undefined;
  const nextLabel = next ? getFrameLabel(next, index + 1) : "";
  const inNext = next?.sprites.some((s) => s.id.toString() === sprite.id.toString());

  let text: ReactNode;
  if (!next) {
    text = "This is the last frame. Add a frame after it and move this item there to animate it.";
  } else if (inNext) {
    text = (
      <>
        Moves to where it is in <b>{nextLabel}</b>. Choose the path and how long it takes; Scillustrate animates the rest.
      </>
    );
  } else {
    text = (
      <>
        Isn&apos;t in <b>{nextLabel}</b>, so it fades out. Copy it there to make it move instead.
      </>
    );
  }

  return (
    <Box sx={{ display: "flex", gap: "10px", p: "10px", bgcolor: cssVar("fill"), borderRadius: cssVar("radius-lg"), alignItems: "flex-start" }}>
      <Box component="span" sx={{ color: cssVar("accent"), display: "inline-flex", flexShrink: 0, mt: "1px" }}>
        <Icon name="motion" size={18} />
      </Box>
      <Box component="p" sx={{ m: 0, font: `500 12px/1.45 ${cssVar("font-sans")}`, color: cssVar("ink-2") }}>
        {text}
      </Box>
    </Box>
  );
}

