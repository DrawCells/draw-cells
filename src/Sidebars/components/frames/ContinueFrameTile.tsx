"use client";

import { Box, ButtonBase } from "@mui/material";
import React from "react";
import { useDispatch } from "react-redux";
import { addFrame } from "../../../Frames/actions";
import Icon from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import { THUMB_HEIGHT, THUMB_WIDTH } from "./constants";
import { duplicateOf } from "./helpers";
import { useFrames } from "./useFrames";

// The dashed tile at the end of the strip: adds a frame after the last one,
// with its layout, so the story carries on from where it ends.
export default function ContinueFrameTile() {
  const dispatch = useDispatch();
  const { frames } = useFrames();
  const last = frames[frames.length - 1];

  return (
    <ButtonBase
      aria-label={`Continue from last frame: copies frame ${frames.length}`}
      onClick={() => dispatch(addFrame(duplicateOf(last), last.id))}
      sx={{
        ml: "20px",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "6px",
        borderRadius: cssVar("radius-md"),
        "&:hover > .tile": { borderColor: cssVar("accent"), bgcolor: cssVar("tint-soft") },
        "&.Mui-focusVisible > .tile": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 2 },
      }}
    >
      <Box
        className="tile"
        sx={{
          width: THUMB_WIDTH,
          height: THUMB_HEIGHT,
          boxSizing: "border-box",
          border: "1.5px dashed #B9C4BE",
          borderRadius: cssVar("radius-md"),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "6px",
          px: "10px",
          color: cssVar("accent"),
          font: `600 12px/1.3 ${cssVar("font-sans")}`,
          textAlign: "left",
        }}
      >
        <Icon name="plus" size={16} strokeWidth={2.2} style={{ flexShrink: 0 }} />
        Continue from last frame
      </Box>
      {/* The same line height as a frame's name, so the tile lines up with them. */}
      <Box component="span" sx={{ font: `500 12px/22px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
        Copies frame {frames.length}
      </Box>
    </ButtonBase>
  );
}
