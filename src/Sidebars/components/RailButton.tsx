"use client";

import { ButtonBase, Tooltip } from "@mui/material";
import { ReactElement } from "react";
import { cssVar } from "../../ui/tokens";

// An icon on a sidebar's rail. It opens its tab's panel, or closes the panel
// when that tab is the one open; the open tab's icon is tinted.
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
        <ButtonBase
          onClick={onClick}
          disabled={disabled}
          aria-label={title}
          aria-pressed={active}
          sx={{
            width: 36,
            height: 36,
            borderRadius: cssVar("radius-md"),
            color: active ? cssVar("brand-ink") : cssVar("ink-3"),
            bgcolor: active ? cssVar("tint") : "transparent",
            "&:hover": active ? undefined : { bgcolor: "#EEF2F0", color: cssVar("ink") },
            "&.Mui-disabled": { opacity: 0.45 },
            "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
          }}
        >
          {icon}
        </ButtonBase>
      </span>
    </Tooltip>
  );
}
