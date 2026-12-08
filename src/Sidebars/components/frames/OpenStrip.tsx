"use client";

import { Box, ButtonBase } from "@mui/material";
import React from "react";
import { useDispatch } from "react-redux";
import { transitionSeconds } from "../../../Animation/sample";
import { toggleModal } from "../../../Presentation/actions";
import Icon from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import { toggleFrames } from "../../actions";
import { SectionTitle } from "../properties/controls";
import ContinueFrameTile from "./ContinueFrameTile";
import FrameTile from "./FrameTile";
import { Caption, StripIconButton } from "./controls";
import TransitionConnector from "./TransitionConnector";
import { useFrames } from "./useFrames";

// The open strip: a header with the current frame and Play, and the row of
// frames with the transitions between them.
export default function OpenStrip() {
  const dispatch = useDispatch();
  const { frames, currentFrame, index, caption } = useFrames();

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: "10px", p: "10px 16px 8px" }}>
        <SectionTitle>Frames</SectionTitle>
        <Caption>{caption}</Caption>
        <Box sx={{ flex: 1 }} />
        <ButtonBase
          onClick={() => dispatch(toggleModal(true))}
          sx={{
            height: 30,
            px: "10px",
            gap: "8px",
            flexShrink: 0,
            borderRadius: cssVar("radius-md"),
            bgcolor: cssVar("tint"),
            color: cssVar("brand-ink"),
            font: `600 12px ${cssVar("font-sans")}`,
            whiteSpace: "nowrap",
            "&:hover": { bgcolor: cssVar("focus-halo") },
            "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
          }}
        >
          <Icon name="play" size={12} />
          Play from frame {index + 1}
        </ButtonBase>
        <StripIconButton label="Collapse frames" icon="chevron-down" onClick={() => dispatch(toggleFrames())} />
      </Box>
      <Box
        role="list"
        sx={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", px: "16px", overflowX: "auto" }}
      >
        {frames.map((frame, i) => (
          <React.Fragment key={String(frame.id)}>
            {i > 0 && <TransitionConnector seconds={transitionSeconds(frames[i - 1].sprites, frame.sprites)} />}
            <FrameTile frame={frame} index={i} isCurrent={frame.id === currentFrame.id} />
          </React.Fragment>
        ))}
        <ContinueFrameTile />
      </Box>
    </Box>
  );
}
