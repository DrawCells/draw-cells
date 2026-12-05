import { Box, Skeleton } from "@mui/material";
import React from "react";
import { presentationGridSx } from "../presentationGrid";

const PLACEHOLDER_CARDS = 4;

// Stand-in for PresentationsList while the user's presentations stream in.
// Mirrors a PresentationCard (16:9 thumbnail, title and edited lines) on the same grid so
// the page doesn't jump when the real cards replace it.
export default function PresentationsSkeleton() {
  return (
    <Box sx={presentationGridSx} aria-busy="true" aria-label="Loading presentations">
      {Array.from({ length: PLACEHOLDER_CARDS }, (_, i) => (
        <Box
          key={i}
          sx={{
            bgcolor: "var(--surface)",
            border: "1px solid var(--line)",
            borderRadius: "var(--radius-xl)",
            overflow: "hidden",
          }}
        >
          <Skeleton variant="rectangular" sx={{ aspectRatio: "16 / 9", height: "auto" }} />
          <Box sx={{ p: "12px 14px 14px" }}>
            <Skeleton variant="text" width="60%" height={20} />
            <Skeleton variant="text" width="35%" height={16} sx={{ mt: 0.5 }} />
          </Box>
        </Box>
      ))}
    </Box>
  );
}
