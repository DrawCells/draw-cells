"use client";

import { Box, Button } from "@mui/material";
import { useRef } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { setCurrentFrameBackground } from "../../Frames/actions";
import { frameBackground, imageBackground } from "../../Frames/background";
import { useCurrentFrameBackground } from "../../Frames/useCurrentFrameBackground";
import State from "../../stateInterface";
import { cssVar } from "../../ui/tokens";
import { useBackgroundLibrary, useFillLibrary } from "../useBackgroundLibrary";
import BackgroundTile, { BackgroundTileSkeleton } from "./BackgroundTile";

// The left panel's backgrounds library. Click a background to use it on the
// current frame, or drag it onto the canvas.
function BackgroundsSection({ active }: { active: boolean }) {
  const dispatch = useDispatch();
  const store = useStore<State>();
  const library = useBackgroundLibrary();
  const scrollRef = useRef<HTMLDivElement>(null);
  useFillLibrary(library, scrollRef, active);

  const background = useCurrentFrameBackground();
  const frameNo = useSelector((state: State) => {
    const i = state.frames.frames.findIndex((f) => f.id === state.frames.currentFrame.id);
    return i + 1;
  });

  const pick = (path: string) => {
    const current = frameBackground(store.getState().frames.currentFrame);
    dispatch(setCurrentFrameBackground(imageBackground(path, current)));
  };

  return (
    <Box
      ref={scrollRef}
      onScroll={library.onScroll}
      sx={{ height: "100%", overflowY: "auto", p: "12px 12px 24px", boxSizing: "border-box" }}
    >
      <Box component="h2" sx={{ m: "2px 2px 6px", font: `600 13px ${cssVar("font-sans")}`, color: cssVar("ink") }}>
        Backgrounds
      </Box>
      <Box component="p" sx={{ m: "0 2px 10px", font: `500 12px/1.45 ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
        Drag a background onto the slide, or click one to use it on frame {frameNo}.
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
        {library.list.map((bg) => (
          <BackgroundTile
            key={bg.path}
            background={bg}
            current={background.url === bg.path}
            onPick={() => pick(bg.path)}
            draggable
          />
        ))}
        {library.hasMore && (
          <>
            <BackgroundTileSkeleton />
            <BackgroundTileSkeleton />
          </>
        )}
      </Box>
      {library.hasMore && (
        <Box
          component="p"
          aria-live="polite"
          sx={{ m: "10px 0 0", textAlign: "center", font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}
        >
          Loading more…
        </Box>
      )}
      {library.error && (
        <Box sx={{ textAlign: "center", py: 2 }}>
          <Box component="p" sx={{ m: "0 0 8px", font: `500 12px ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
            Couldn&apos;t load backgrounds.
          </Box>
          <Button size="small" variant="outlined" onClick={library.loadMore}>
            Retry
          </Button>
        </Box>
      )}
    </Box>
  );
}

export default BackgroundsSection;
