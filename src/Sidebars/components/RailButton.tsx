"use client";

import { IconButton, Tooltip } from "@mui/material";
import { ReactElement } from "react";

// An icon on a sidebar's narrow rail that opens one of its panels. The active
// one is tinted so the rail shows which panel is (or will be) open.
export default function RailButton({
  title,
  icon,
  active,
  onClick,
  disabled,
  tooltipPlacement = "right",
}: {
  title: string;
  icon: ReactElement;
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  tooltipPlacement?: "left" | "right";
}) {
  return (
    <Tooltip title={title} placement={tooltipPlacement}>
      {/* The span keeps the tooltip working while the button is disabled. */}
      <span style={{ display: "inline-flex" }}>
        <IconButton
          onClick={onClick}
          disabled={disabled}
          aria-label={title}
          sx={{
            borderRadius: 1.5,
            color: active ? "primary.main" : "text.secondary",
            bgcolor: active ? "action.selected" : "transparent",
          }}
        >
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  );
}
