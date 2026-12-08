"use client";

import { Box } from "@mui/material";
import React from "react";
import { useSelector } from "react-redux";
import State from "../../../stateInterface";
import { cssVar } from "../../../ui/tokens";
import { usePanelLayout } from "../../usePanelLayout";
import CollapsedStrip from "./CollapsedStrip";
import OpenStrip from "./OpenStrip";

// The frames along the bottom of the editor, between the side panels. Open, a
// row of thumbnails with the transition time between each pair, and a tile
// that continues from the last frame; collapsed, a rail of frame numbers.
export default function FramesStrip() {
  const isOpen = useSelector((state: State) => state.sidebars.isFramesOpen);
  const { leftWidth, rightWidth, framesHeight } = usePanelLayout();

  return (
    <Box
      component="section"
      aria-label="Frames"
      sx={{
        position: "absolute",
        bottom: 0,
        left: leftWidth,
        right: rightWidth,
        height: framesHeight,
        boxSizing: "border-box",
        bgcolor: cssVar("surface"),
        borderTop: `1px solid ${cssVar("line")}`,
        display: "flex",
        flexDirection: "column",
        transition: "height 0.3s ease-out, left 0.3s ease-out, right 0.3s ease-out",
        zIndex: 1,
      }}
    >
      {isOpen ? <OpenStrip /> : <CollapsedStrip />}
    </Box>
  );
}
