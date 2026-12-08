"use client";

import { Box, IconButton, Tooltip } from "@mui/material";
import React from "react";
import { useDispatch } from "react-redux";
import Icon, { IconName } from "../../ui/Icon";
import { setActiveTool } from "../actions";
import { CanvasTool } from "../tools";

const BORDER = "#E2E7E4";

const TOOLS: { tool: CanvasTool; label: string; icon: IconName }[][] = [
  [
    { tool: "select", label: "Select (V)", icon: "select" },
    { tool: "pan", label: "Pan (H, or hold Space)", icon: "pan" },
  ],
  [
    { tool: "text", label: "Text (T)", icon: "text" },
    { tool: "arrow", label: "Arrow (A)", icon: "arrow" },
  ],
];

// The tool bar floating at the top of the canvas. `mode` is the tool in
// effect, which is Pan while Space is held whatever tool is picked.
export default function CanvasToolbar({ mode }: { mode: CanvasTool }) {
  const dispatch = useDispatch();

  return (
    <Box
      role="toolbar"
      aria-label="Canvas tools"
      data-canvas-toolbar
      sx={{
        position: "absolute",
        top: 16,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 10,
        display: "flex",
        alignItems: "center",
        gap: "2px",
        p: "4px",
        bgcolor: "#fff",
        border: `1px solid ${BORDER}`,
        borderRadius: "12px",
        boxShadow: "0 4px 16px rgba(23,34,29,.08)",
      }}
    >
      {TOOLS.map((group, i) => (
        <React.Fragment key={i}>
          {i > 0 && (
            <Box aria-hidden sx={{ width: "1px", height: 20, bgcolor: BORDER, mx: "4px" }} />
          )}
          {group.map(({ tool, label, icon }) => {
            const on = mode === tool;
            return (
              <Tooltip key={tool} title={label}>
                <IconButton
                  onClick={() => dispatch(setActiveTool(tool))}
                  aria-label={label}
                  aria-pressed={on}
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: "8px",
                    color: on ? "#1C5A40" : "#3E4A45",
                    bgcolor: on ? "#E3F1E9" : "transparent",
                    "&:hover": on
                      ? { bgcolor: "#D3EBDD" }
                      : { bgcolor: "#EEF2F0", color: "#17221D" },
                  }}
                >
                  <Icon name={icon} size={18} />
                </IconButton>
              </Tooltip>
            );
          })}
        </React.Fragment>
      ))}
    </Box>
  );
}
