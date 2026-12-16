"use client";

import Add from "@mui/icons-material/Add";
import ExpandLess from "@mui/icons-material/ExpandLess";
import FitScreen from "@mui/icons-material/FitScreen";
import GridOn from "@mui/icons-material/GridOn";
import Remove from "@mui/icons-material/Remove";
import {
  Box,
  IconButton,
  Popover,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import React, { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setPanelsOpen } from "../../Sidebars/actions";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import {
  setCanvasScale,
  setGridSize,
  setGridSnap,
  setShowGrid,
} from "../actions";
import { GRID_SIZES } from "../grid";
import { MAX_SCALE, MIN_SCALE, zoomStep } from "../viewport";

const BORDER = "#E2E7E4";

function Divider() {
  return (
    <Box
      aria-hidden
      sx={{ width: "1px", height: 18, bgcolor: BORDER, mx: "2px" }}
    />
  );
}

// The view controls floating at the bottom right of the canvas: focus mode,
// the grid and its settings, then zoom. They change how the canvas is shown, never the
// presentation, so none of this is saved or undoable.
export default function CanvasControls({ onFit }: { onFit: () => void }) {
  const dispatch = useDispatch();
  const theme = useTheme();
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);
  const gridSnap = useSelector((state: State) => state.canvas.gridSnap);
  const scale = useSelector((state: State) => state.canvas.scale);
  // Focus mode is on while every panel is closed.
  const focused = useSelector(
    (state: State) =>
      !state.sidebars.isSpritesOpen && !state.sidebars.isPropertiesOpen && !state.sidebars.isFramesOpen,
  );

  // The panels and the frames strip shrink the canvas area these controls
  // sit in, so they follow them on their own.
  const right = 16;
  const bottom = 16;

  const gridGroupRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const buttonSx = {
    width: 32,
    height: 32,
    borderRadius: "8px",
    color: "#3E4A45",
    "&:hover": { bgcolor: "#EEF2F0", color: "#17221D" },
  };
  const activeSx = {
    bgcolor: alpha(theme.palette.primary.main, 0.1),
    color: theme.palette.primary.main,
    "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.16) },
  };

  return (
    <Box
      sx={{
        position: "absolute",
        right,
        bottom,
        transition: "right 0.3s ease-out, bottom 0.3s ease-out",
        zIndex: 10,
        display: "flex",
        alignItems: "center",
        gap: "2px",
        p: "3px",
        bgcolor: "#fff",
        border: `1px solid ${BORDER}`,
        borderRadius: "10px",
        boxShadow: "0 1px 2px rgba(23,34,29,.06)",
      }}
    >
      <Tooltip title={focused ? "Show panels" : "Focus mode: hide all panels"}>
        <IconButton
          onClick={() => dispatch(setPanelsOpen(focused))}
          aria-pressed={focused}
          aria-label="Focus mode: hide all panels"
          sx={{ ...buttonSx, ...(focused ? activeSx : {}) }}
        >
          <Icon name="focus" size={16} />
        </IconButton>
      </Tooltip>
      <Divider />
      <Box ref={gridGroupRef} sx={{ display: "flex", alignItems: "center" }}>
        <Tooltip title={showGrid ? "Hide grid (⌘')" : "Show grid (⌘')"}>
          <IconButton
            onClick={() => dispatch(setShowGrid(!showGrid))}
            aria-pressed={showGrid}
            aria-label="Show grid"
            sx={{ ...buttonSx, ...(showGrid ? activeSx : {}) }}
          >
            <GridOn sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Grid settings">
          <IconButton
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            aria-label="Grid settings"
            sx={{ ...buttonSx, width: 18, color: "#5B6762" }}
          >
            <ExpandLess sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      </Box>
      <Popover
        open={menuOpen}
        anchorEl={gridGroupRef.current}
        onClose={() => setMenuOpen(false)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "bottom", horizontal: "right" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "Grid settings",
            sx: {
              mt: "-10px",
              width: 232,
              p: 1.5,
              display: "flex",
              flexDirection: "column",
              gap: 1.5,
              border: `1px solid ${BORDER}`,
              borderRadius: "10px",
              boxShadow: "0 14px 36px rgba(23,34,29,.18)",
            },
          },
        }}
      >
        <Box
          component="label"
          sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
        >
          <Typography variant="body2">Show grid</Typography>
          <Switch
            size="small"
            checked={showGrid}
            onChange={(e) => dispatch(setShowGrid(e.target.checked))}
          />
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
          <Typography variant="body2" id="grid-size-label">
            Size
          </Typography>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={gridSize}
            onChange={(_, size) => size && dispatch(setGridSize(size))}
            aria-labelledby="grid-size-label"
          >
            {GRID_SIZES.map((size) => (
              <ToggleButton
                key={size}
                value={size}
                sx={{ textTransform: "none", py: 0.5 }}
              >
                {size} px
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>
        <Box
          component="label"
          sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
        >
          <Typography variant="body2">Snap to grid</Typography>
          <Switch
            size="small"
            checked={gridSnap}
            onChange={(e) => dispatch(setGridSnap(e.target.checked))}
          />
        </Box>
        <Typography variant="caption" sx={{ color: "#5B6762", lineHeight: 1.4 }}>
          Objects snap while the grid shows. Hold Alt/Option to place freely ·
          ⌘' shows or hides
        </Typography>
      </Popover>
      <Divider />
      <Tooltip title="Zoom out">
        <span>
          <IconButton
            onClick={() => dispatch(setCanvasScale(zoomStep(scale, -1)))}
            disabled={scale <= MIN_SCALE + 1e-6}
            aria-label="Zoom out"
            sx={buttonSx}
          >
            <Remove sx={{ fontSize: 18 }} />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Reset to 100%">
        <Box
          component="button"
          onClick={() => dispatch(setCanvasScale(1))}
          aria-live="polite"
          aria-label={`Zoom ${Math.round(scale * 100)}%, reset to 100%`}
          sx={{
            width: 44,
            height: 32,
            border: 0,
            borderRadius: "8px",
            bgcolor: "transparent",
            cursor: "pointer",
            textAlign: "center",
            fontSize: 12,
            fontWeight: 600,
            fontFamily: "inherit",
            color: "#3E4A45",
            "&:hover": { bgcolor: "#EEF2F0", color: "#17221D" },
          }}
        >
          {Math.round(scale * 100)}%
        </Box>
      </Tooltip>
      <Tooltip title="Zoom in">
        <span>
          <IconButton
            onClick={() => dispatch(setCanvasScale(zoomStep(scale, 1)))}
            disabled={scale >= MAX_SCALE - 1e-6}
            aria-label="Zoom in"
            sx={buttonSx}
          >
            <Add sx={{ fontSize: 18 }} />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Fit to screen">
        <IconButton onClick={onFit} aria-label="Fit to screen" sx={buttonSx}>
          <FitScreen sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
