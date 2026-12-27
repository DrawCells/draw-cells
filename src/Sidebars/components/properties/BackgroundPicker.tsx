"use client";

import { Box, ButtonBase } from "@mui/material";
import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { applyBackgroundToAllFrames, setCurrentFrameBackground } from "../../../Frames/actions";
import {
  BACKGROUND_COLOURS,
  BACKGROUND_FITS,
  backdropColor,
  BackgroundFit,
  backgroundLabel,
  colorBackground,
  DEFAULT_BACKGROUND_COLOR,
  FrameBackground,
  imageBackground,
  isNoBackground,
  MAX_BACKGROUND_DIM,
  noBackground,
  sameBackground,
} from "../../../Frames/background";
import { Frame } from "../../../Frames/reducers/frames";
import { useCurrentFrameBackground } from "../../../Frames/useCurrentFrameBackground";
import State from "../../../stateInterface";
import Icon from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import { LibraryBackground, useBackgroundLibrary, useFillLibrary } from "../../useBackgroundLibrary";
import BackgroundTile, { BackgroundTileSkeleton } from "../BackgroundTile";
import { CustomColourSwatch, Row, Segmented, SliderRow, swatchSx } from "./controls";

export type BackgroundTab = "colours" | "library";

// Which of the picker's tabs is open, Colours or Images: to begin with, the
// kind of background the frame has. Held by whatever shows the picker, since
// the settings below it hide Fit and Dim on Colours.
export function useBackgroundTab() {
  const background = useCurrentFrameBackground();
  return useState<BackgroundTab>(background.url ? "library" : "colours");
}

// The current frame's background, in the properties panel: a row showing it
// that opens a picker (colours, or the backgrounds library), then Fit and Dim
// for an image, and Apply to all frames. The properties bar's Background
// menu shows the same picker and settings.
export default function BackgroundPicker() {
  const background = useCurrentFrameBackground();
  const library = useBackgroundLibrary();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useBackgroundTab();

  return (
    <>
      <Row label="Background">
        <ButtonBase
          onClick={() => {
            // Opens on the kind of background the frame has.
            if (!open) setTab(background.url ? "library" : "colours");
            setOpen(!open);
          }}
          aria-expanded={open}
          sx={{
            flex: 1,
            minWidth: 0,
            height: 34,
            p: "0 8px 0 4px",
            gap: 1,
            justifyContent: "flex-start",
            border: `1px solid ${cssVar("line")}`,
            borderRadius: cssVar("radius-sm"),
            bgcolor: cssVar("surface"),
            font: `500 12px ${cssVar("font-sans")}`,
            color: cssVar("ink"),
            "&:hover": { borderColor: cssVar("line-accent") },
            "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
          }}
        >
          <BackgroundSwatch background={background} thumb={library.list.find((b) => b.path === background.url)} />
          <Box component="span" sx={{ flex: 1, minWidth: 0, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {backgroundLabel(background)}
          </Box>
          <Icon name={open ? "chevron-up" : "chevron-down"} size={13} strokeWidth={2.4} />
        </ButtonBase>
      </Row>

      {open && (
        <Box
          sx={{
            border: `1px solid ${cssVar("line")}`,
            borderRadius: cssVar("radius-lg"),
            p: "10px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            bgcolor: "#FAFBFA",
          }}
        >
          <BackgroundChoices tab={tab} onTabChange={setTab} />
        </Box>
      )}

      {/* With the picker closed there's no tab, so Fit and Dim show for an
          image either way. */}
      <BackgroundSettings labelWidth={76} imageSettings={!open || tab === "library"} />
    </>
  );
}

// Which frame it's for, with Clear (back to no background), then Colours or
// Images and the choices under the one picked (`tab`, from useBackgroundTab).
// With `fill` (the left panel's Backgrounds tab) the images take the height
// they're given, two to a row, and scroll there.
export function BackgroundChoices({
  tab,
  onTabChange,
  fill = false,
}: {
  tab: BackgroundTab;
  onTabChange: (tab: BackgroundTab) => void;
  fill?: boolean;
}) {
  const dispatch = useDispatch();
  const background = useCurrentFrameBackground();
  const library = useBackgroundLibrary();
  const frameNo = useSelector(
    (state: State) => state.frames.frames.findIndex((f) => f.id === state.frames.currentFrame.id) + 1,
  );
  const set = (fields: Parameters<typeof setCurrentFrameBackground>[0]) =>
    dispatch(setCurrentFrameBackground(fields));

  return (
    <>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1, px: "2px" }}>
        <Box
          component="span"
          sx={{ font: `600 11px ${cssVar("font-sans")}`, letterSpacing: ".06em", textTransform: "uppercase", color: cssVar("muted") }}
        >
          Background · frame {frameNo}
        </Box>
        {isNoBackground(background) ? (
          <Box component="span" sx={{ font: `500 12px ${cssVar("font-sans")}`, color: cssVar("faint") }}>
            None
          </Box>
        ) : (
          <ButtonBase
            onClick={() => set(noBackground())}
            title="Remove the background (back to white)"
            sx={{
              p: "2px 4px",
              m: "-2px -4px",
              borderRadius: cssVar("radius-xs"),
              font: `600 12px ${cssVar("font-sans")}`,
              color: cssVar("accent"),
              "&:hover": { bgcolor: cssVar("tint-soft"), color: cssVar("brand-ink"), textDecoration: "underline" },
              "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
            }}
          >
            Clear
          </ButtonBase>
        )}
      </Box>
      {/* In a row of its own, so it fills the width but not the height of a
          column that gives the images the rest (the Backgrounds tab). */}
      <Box sx={{ display: "flex", flexShrink: 0 }}>
        <Segmented<BackgroundTab>
          role="tablist"
          ariaLabel="Background type"
          value={tab}
          onChange={onTabChange}
          options={[
            { value: "colours", label: "Colours" },
            { value: "library", label: "Images" },
          ]}
        />
      </Box>
      {tab === "colours" ? (
        <Colours background={background} onPick={(color) => set(colorBackground(color))} onClear={() => set(noBackground())} />
      ) : (
        <Library
          fill={fill}
          library={library}
          current={background.url}
          onPick={(path) => set(imageBackground(path, background))}
          onClear={() => set(noBackground())}
        />
      )}
    </>
  );
}

// Fit and Dim for an image, then Apply to all frames.
// `labelWidth` lines the rows up with whatever sits above them; the buttons
// line up with the controls unless `actionsInset` says otherwise. Fit and
// Dim show only with `imageSettings`, which the picker's Colours tab turns off.
export function BackgroundSettings({
  labelWidth,
  actionsInset = labelWidth + 10,
  imageSettings,
}: {
  labelWidth: number;
  actionsInset?: number;
  imageSettings: boolean;
}) {
  const dispatch = useDispatch();
  const background = useCurrentFrameBackground();
  const frameId = useSelector((state: State) => state.frames.currentFrame.id);
  const frameCount = useSelector((state: State) => state.frames.frames.length);
  // The background just applied to every frame, for the note saying so.
  const [appliedAll, setAppliedAll] = useState<{ frameId: Frame["id"]; background: FrameBackground } | null>(null);

  const set = (fields: Parameters<typeof setCurrentFrameBackground>[0]) =>
    dispatch(setCurrentFrameBackground(fields));

  const showsAppliedNote =
    appliedAll !== null &&
    appliedAll.frameId === frameId &&
    sameBackground(appliedAll.background, background);

  // Nothing to show: one frame, and a colour.
  const showsImageSettings = imageSettings && !!background.url;
  if (frameCount < 2 && !showsImageSettings) return null;

  return (
    <>
      {showsImageSettings && (
        <>
          <Row label="Fit" labelWidth={labelWidth}>
            <Segmented<BackgroundFit>
              ariaLabel="How the background fits the slide"
              value={background.fit ?? "fill"}
              onChange={(fit) => set({ backgroundFit: fit === "fill" ? undefined : fit })}
              options={BACKGROUND_FITS}
            />
          </Row>
          <SliderRow
            label="Dim"
            labelWidth={labelWidth}
            ariaLabel="Dim background"
            value={background.dim ?? 0}
            min={0}
            max={MAX_BACKGROUND_DIM}
            step={5}
            format={(v) => `${v}%`}
            onCommit={(dim) => set({ backgroundDim: dim || undefined })}
          />
        </>
      )}

      <Box sx={{ display: "flex", alignItems: "center", gap: 1, pl: `${actionsInset}px`, flexWrap: "wrap" }}>
        {frameCount > 1 && (
          <ButtonBase
            onClick={() => {
              dispatch(applyBackgroundToAllFrames());
              setAppliedAll({ frameId, background });
            }}
            sx={{
              height: 30,
              px: "10px",
              borderRadius: cssVar("radius-md"),
              bgcolor: cssVar("tint"),
              color: cssVar("brand-ink"),
              font: `600 12px ${cssVar("font-sans")}`,
              "&:hover": { bgcolor: cssVar("focus-halo") },
              "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
            }}
          >
            Apply to all frames
          </ButtonBase>
        )}
        {showsAppliedNote && (
          <Box component="span" role="status" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("accent") }}>
            Applied to all {frameCount} frames
          </Box>
        )}
      </Box>
    </>
  );
}

// The small preview of a background: the colour, or the image's thumbnail
// once the library has listed it.
export function BackgroundSwatch({
  background,
  thumb,
  width = 40,
  height = 24,
}: {
  background: FrameBackground;
  thumb?: LibraryBackground;
  width?: number;
  height?: number;
}) {
  return (
    <Box
      component="span"
      sx={{
        width,
        height,
        flexShrink: 0,
        borderRadius: height < 20 ? "3px" : "5px",
        border: "1px solid #D5DCD8",
        bgcolor: backdropColor(background),
        backgroundImage: thumb ? `url("${thumb.thumbUrl || thumb.url}")` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    />
  );
}

// The preset colours and a custom one. Clicking the current preset again
// clears the background.
function Colours({
  background,
  onPick,
  onClear,
}: {
  background: FrameBackground;
  onPick: (color: string) => void;
  onClear: () => void;
}) {
  const current = background.url ? null : (background.color ?? DEFAULT_BACKGROUND_COLOR).toUpperCase();
  const isPreset = BACKGROUND_COLOURS.some((c) => c.value === current);
  const custom = current && !isPreset && current !== DEFAULT_BACKGROUND_COLOR ? current : null;

  return (
    <Box role="group" aria-label="Background colour" sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
      {BACKGROUND_COLOURS.map((c) => (
        <ButtonBase
          key={c.value}
          aria-pressed={current === c.value}
          aria-label={`${c.name} background`}
          title={c.name}
          onClick={() => (current === c.value ? onClear() : onPick(c.value))}
          sx={swatchSx(c.value, current === c.value)}
        />
      ))}
      <CustomColourSwatch custom={custom} start={current ?? DEFAULT_BACKGROUND_COLOR} onPick={onPick} />
    </Box>
  );
}

// The library in a small scrolling grid. Clicking the current image again
// clears the background.
function Library({
  fill,
  library,
  current,
  onPick,
  onClear,
}: {
  fill: boolean;
  library: ReturnType<typeof useBackgroundLibrary>;
  current: string | undefined;
  onPick: (path: string) => void;
  onClear: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useFillLibrary(library, scrollRef, true);

  return (
    <>
      <Box
        ref={scrollRef}
        onScroll={library.onScroll}
        sx={{
          display: "grid",
          gridTemplateColumns: `repeat(${fill ? 2 : 3}, minmax(0, 1fr))`,
          alignContent: "start",
          gap: fill ? 1 : "6px",
          overflowY: "auto",
          p: "3px",
          ...(fill ? { flex: 1, minHeight: 0 } : { maxHeight: 220 }),
        }}
      >
        {library.list.map((bg) => (
          <BackgroundTile
            key={bg.path}
            background={bg}
            current={current === bg.path}
            onPick={() => (current === bg.path ? onClear() : onPick(bg.path))}
            small={!fill}
          />
        ))}
        {library.hasMore &&
          Array.from({ length: fill ? 2 : 3 }, (_, i) => <BackgroundTileSkeleton key={i} small={!fill} />)}
      </Box>
      {library.error && (
        <Box component="p" sx={{ m: 0, font: `500 11px ${cssVar("font-sans")}`, color: cssVar("danger") }}>
          Couldn&apos;t load backgrounds.{" "}
          <Box
            component="button"
            type="button"
            onClick={library.loadMore}
            sx={{ border: 0, p: 0, bgcolor: "transparent", font: "inherit", color: cssVar("accent"), textDecoration: "underline", cursor: "pointer" }}
          >
            Try again
          </Box>
        </Box>
      )}
    </>
  );
}
