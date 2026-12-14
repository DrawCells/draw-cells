"use client";

import { Box, ButtonBase } from "@mui/material";
import { useEffect, useRef, useState } from "react";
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
import { Row, Segmented, SliderRow } from "./controls";

type Tab = "colours" | "library";

// The current frame's background, in the properties panel: a row showing it
// that opens a picker (colours, or the backgrounds library), then Fit and Dim
// for an image, and Apply to all frames. The properties bar's Background
// menu shows the same picker and settings.
export default function BackgroundPicker() {
  const background = useCurrentFrameBackground();
  const library = useBackgroundLibrary();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Row label="Background">
        <ButtonBase
          onClick={() => setOpen(!open)}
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
          <BackgroundChoices />
        </Box>
      )}

      <BackgroundSettings labelWidth={76} />
    </>
  );
}

// Which frame it's for, with Clear (back to no background), then Colours or
// Images and the choices under the one picked. Opens on the kind of
// background the frame has.
export function BackgroundChoices() {
  const dispatch = useDispatch();
  const background = useCurrentFrameBackground();
  const library = useBackgroundLibrary();
  const frameNo = useSelector(
    (state: State) => state.frames.frames.findIndex((f) => f.id === state.frames.currentFrame.id) + 1,
  );
  const [tab, setTab] = useState<Tab>(background.url ? "library" : "colours");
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
      <Segmented<Tab>
        role="tablist"
        ariaLabel="Background type"
        value={tab}
        onChange={setTab}
        options={[
          { value: "colours", label: "Colours" },
          { value: "library", label: "Images" },
        ]}
      />
      {tab === "colours" ? (
        <Colours background={background} onPick={(color) => set(colorBackground(color))} onClear={() => set(noBackground())} />
      ) : (
        <Library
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
// line up with the controls unless `actionsInset` says otherwise.
export function BackgroundSettings({ labelWidth, actionsInset = labelWidth + 10 }: { labelWidth: number; actionsInset?: number }) {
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
  if (frameCount < 2 && !background.url) return null;

  return (
    <>
      {background.url && (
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

const swatchSx = (color: string, selected: boolean) => ({
  width: 24,
  height: 24,
  borderRadius: "50%",
  bgcolor: color,
  border: "2px solid #fff",
  boxShadow: `0 0 0 ${selected ? `2px ${cssVar("accent")}` : "1px #D5DCD8"}`,
  "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 3 },
});

// The preset colours and a custom one. Clicking the current preset again
// clears the background; clicking the custom one opens the native picker, to
// change it. The custom colour commits when the picker closes, so trying
// colours out is one undo step.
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
  const inputRef = useRef<HTMLInputElement>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const onChange = () => onPickRef.current(input.value);
    input.addEventListener("change", onChange);
    return () => input.removeEventListener("change", onChange);
  }, []);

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
      <ButtonBase
        aria-pressed={!!custom}
        aria-label={custom ? `Custom colour ${custom}` : "Custom colour"}
        title={custom ?? "Custom colour"}
        onClick={() => {
          const input = inputRef.current;
          if (!input) return;
          input.value = (custom ?? current ?? DEFAULT_BACKGROUND_COLOR).toLowerCase();
          input.click();
        }}
        sx={
          custom
            ? swatchSx(custom, true)
            : {
                width: 24,
                height: 24,
                borderRadius: "50%",
                border: "1.5px dashed #B9C4BE",
                bgcolor: "#fff",
                color: cssVar("muted"),
                "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 3 },
              }
        }
      >
        {!custom && <Icon name="plus" size={11} strokeWidth={2.6} />}
      </ButtonBase>
      <input
        ref={inputRef}
        type="color"
        tabIndex={-1}
        aria-hidden
        style={{ position: "absolute", width: 0, height: 0, opacity: 0, pointerEvents: "none" }}
      />
    </Box>
  );
}

// The library in a small scrolling grid. Clicking the current image again
// clears the background.
function Library({
  library,
  current,
  onPick,
  onClear,
}: {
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
        sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "6px", maxHeight: 220, overflowY: "auto", p: "3px" }}
      >
        {library.list.map((bg) => (
          <BackgroundTile key={bg.path} background={bg} current={current === bg.path} onPick={() => (current === bg.path ? onClear() : onPick(bg.path))} small />
        ))}
        {library.hasMore && (
          <>
            <BackgroundTileSkeleton small />
            <BackgroundTileSkeleton small />
            <BackgroundTileSkeleton small />
          </>
        )}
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
