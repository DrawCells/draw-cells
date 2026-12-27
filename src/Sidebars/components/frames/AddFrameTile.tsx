"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import React from "react";
import { useDispatch } from "react-redux";
import { addFrame } from "../../../Frames/actions";
import Icon, { IconName } from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import { THUMB_HEIGHT, THUMB_WIDTH } from "./constants";
import { blankFrame, duplicateOf } from "./helpers";
import { useFrames } from "./useFrames";

// The dashed tile at the end of the strip, split in two: Continue adds a
// frame after the last one with its layout, so the story carries on from
// where it ends; Blank adds an empty one.
export default function AddFrameTile() {
  const dispatch = useDispatch();
  const { frames } = useFrames();
  const last = frames[frames.length - 1];

  return (
    <Box sx={{ ml: "20px", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "6px" }}>
      <Box
        role="group"
        aria-label="Add frame"
        sx={{
          width: THUMB_WIDTH,
          height: THUMB_HEIGHT,
          boxSizing: "border-box",
          border: "1.5px dashed #B9C4BE",
          borderRadius: cssVar("radius-md"),
          bgcolor: cssVar("surface"),
          display: "flex",
          alignItems: "stretch",
          overflow: "hidden",
        }}
      >
        <Half
          icon="duplicate"
          label="Continue"
          ariaLabel={`Add frame continuing from frame ${frames.length}`}
          tooltip={`Copies frame ${frames.length} so objects animate into the new frame`}
          onClick={() => dispatch(addFrame(duplicateOf(last), last.id))}
        />
        <Box aria-hidden sx={{ width: 0, borderLeft: "1.5px dashed #D5DCD8", my: "10px" }} />
        <Half
          icon="plus"
          label="Blank"
          ariaLabel="Add blank frame"
          tooltip="Start from an empty frame"
          onClick={() => dispatch(addFrame(blankFrame(), last.id))}
        />
      </Box>
      {/* The same line height as a frame's name, so the tile lines up with them. */}
      <Box component="span" sx={{ font: `500 12px/22px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
        Add frame
      </Box>
    </Box>
  );
}

function Half({
  icon,
  label,
  ariaLabel,
  tooltip,
  onClick,
}: {
  icon: IconName;
  label: string;
  ariaLabel: string;
  tooltip: string;
  onClick: () => void;
}) {
  return (
    <Tooltip title={tooltip}>
      <ButtonBase
        aria-label={ariaLabel}
        onClick={onClick}
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "4px",
          color: cssVar("accent"),
          font: `600 11px ${cssVar("font-sans")}`,
          "&:hover": { bgcolor: cssVar("tint-soft"), color: cssVar("brand-ink") },
          "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: -2 },
        }}
      >
        <Icon name={icon} size={16} strokeWidth={2.2} />
        {label}
      </ButtonBase>
    </Tooltip>
  );
}
