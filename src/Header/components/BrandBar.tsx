"use client";

import { Box } from "@mui/material";
import React from "react";
import { cssVar } from "../../ui/tokens";

// The brand-green bar at the top of every page (home, editor). Both headers
// draw it through here, so its height, gutters and logo stay the same.
export function BrandBar({
  maxWidth,
  gap = "12px",
  children,
}: {
  // Caps the content's width and centres it, as full pages (home) do.
  maxWidth?: number;
  gap?: string;
  children: React.ReactNode;
}) {
  return (
    <Box
      component="header"
      sx={{
        height: 56,
        flexShrink: 0,
        bgcolor: cssVar("brand"),
        color: cssVar("surface"),
        position: "relative",
        zIndex: 25,
      }}
    >
      <Box
        sx={{
          height: "100%",
          width: "100%",
          maxWidth,
          mx: "auto",
          px: 3,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

export function BrandLogo({ alt = "Scillustrate" }: { alt?: string }) {
  return (
    <img
      src="/assets/logo/scillustrate-logo-white-no-padding.png"
      alt={alt}
      style={{ height: 28, marginBottom: 6, display: "block" }}
    />
  );
}
