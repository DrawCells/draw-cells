"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import React from "react";
import { useDispatch } from "react-redux";
import { setCurrentFrame } from "../../../Frames/actions";
import { getFrameLabel } from "../../../Frames/reducers/frames";
import { cssVar } from "../../../ui/tokens";
import { toggleFrames } from "../../actions";
import { SectionTitle } from "../properties/controls";
import { Caption, StripIconButton } from "./controls";
import { useFrames } from "./useFrames";

// The collapsed strip: a numbered button per frame and the current frame's
// caption.
export default function CollapsedStrip() {
  const dispatch = useDispatch();
  const { frames, currentFrame, caption } = useFrames();

  return (
    <Box sx={{ height: "100%", display: "flex", alignItems: "center", gap: "8px", p: "0 12px 0 16px" }}>
      <Box sx={{ mr: "4px", flexShrink: 0 }}>
        <SectionTitle>Frames</SectionTitle>
      </Box>
      <Box sx={{ display: "flex", gap: "8px", overflowX: "auto", minWidth: 0, py: "4px" }}>
        {frames.map((frame, i) => {
          const isCurrent = frame.id === currentFrame.id;
          const label = getFrameLabel(frame, i);
          return (
            <Tooltip key={String(frame.id)} title={label}>
              <ButtonBase
                aria-label={`Frame ${i + 1}: ${label}`}
                aria-current={isCurrent ? "true" : undefined}
                onClick={() => dispatch(setCurrentFrame(frame.id))}
                sx={{
                  width: 28,
                  height: 28,
                  flexShrink: 0,
                  boxSizing: "border-box",
                  borderRadius: cssVar("radius-sm"),
                  font: `600 12px ${cssVar("font-sans")}`,
                  border: isCurrent ? `2px solid ${cssVar("accent")}` : `1px solid ${cssVar("line")}`,
                  bgcolor: isCurrent ? cssVar("tint") : cssVar("surface"),
                  color: isCurrent ? cssVar("brand-ink") : cssVar("ink-3"),
                  "&:hover": isCurrent ? undefined : { borderColor: cssVar("line-accent") },
                  "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
                }}
              >
                {i + 1}
              </ButtonBase>
            </Tooltip>
          );
        })}
      </Box>
      <Box sx={{ ml: "4px", minWidth: 0 }}>
        <Caption>{caption}</Caption>
      </Box>
      <Box sx={{ flex: 1 }} />
      <StripIconButton label="Expand frames" icon="chevron-up" onClick={() => dispatch(toggleFrames())} />
    </Box>
  );
}
