import { AppBar, Box, CircularProgress, Toolbar } from "@mui/material";
import React from "react";

const RAIL = 6; // theme spacing units: the collapsed sidebars' 48px rails

// Shown while the editor's code downloads. It's in the page's static shell,
// so it appears as soon as the page is requested. Mirrors the editor's
// first-load layout (header bar, collapsed sidebar rails, canvas area) so the
// real editor replaces it without things jumping around.
export default function EditorSkeleton() {
  return (
    <Box
      aria-busy="true"
      aria-label="Loading editor"
      sx={{ height: "100vh", display: "flex", flexDirection: "column", bgcolor: "#fff" }}
    >
      <AppBar position="static" style={{ zIndex: 25 }}>
        <Toolbar sx={{ px: 7 }}>
          <img
            src="/assets/logo/scillustrate-logo-white-no-padding.png"
            alt="Scillustrate"
            style={{ height: 24, marginBottom: 9 }}
          />
        </Toolbar>
      </AppBar>
      <Box sx={{ position: "relative", flexGrow: 1, minHeight: 0 }}>
        {/* Sprites (left), properties (right) and frames (bottom) rails. */}
        <Box sx={{ position: "absolute", top: 0, bottom: 0, left: 0, width: (t) => t.spacing(RAIL), borderRight: "solid 1px #ddd" }} />
        <Box sx={{ position: "absolute", top: 0, bottom: 0, right: 0, width: (t) => t.spacing(RAIL), borderLeft: "solid 1px #ddd" }} />
        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: (t) => t.spacing(RAIL), borderTop: "solid 1px #ddd" }} />
        <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <CircularProgress />
        </Box>
      </Box>
    </Box>
  );
}
