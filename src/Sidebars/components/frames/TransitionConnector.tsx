"use client";

import { Box, Tooltip } from "@mui/material";
import React from "react";
import { cssVar } from "../../../ui/tokens";
import { formatSeconds } from "./helpers";

// The arrow between two frames' thumbnails, with how long the transition
// from one to the other takes.
export default function TransitionConnector({ seconds }: { seconds: number }) {
  const label = formatSeconds(seconds);
  return (
    <Tooltip title={`Transition: ${label}`}>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "2px",
          width: 52,
          flexShrink: 0,
          // Centred on the thumbnails rather than on thumbnail and name.
          mb: "18px",
        }}
      >
        <svg width="24" height="10" viewBox="0 0 24 10" fill="none" aria-hidden="true">
          <path
            d="M1 5h20M17 1l4 4-4 4"
            stroke={cssVar("faint")}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <Box component="span" sx={{ font: `600 10px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
          {label}
        </Box>
      </Box>
    </Tooltip>
  );
}
