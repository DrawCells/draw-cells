"use client";

import { ButtonBase, Tooltip } from "@mui/material";
import React from "react";
import { cssVar } from "../../ui/tokens";

// The editor top bar's labelled buttons (Present, Share, Export): 36px tall,
// 13px semibold. Each adds its own colours.
export const headerButtonSx = {
  height: 36,
  px: "14px",
  gap: "8px",
  flexShrink: 0,
  borderRadius: cssVar("radius-md"),
  font: `600 13px ${cssVar("font-sans")}`,
  whiteSpace: "nowrap",
  "&.Mui-focusVisible": { outline: `2px solid ${cssVar("mint")}`, outlineOffset: 2 },
  "&.Mui-disabled": { opacity: 0.6 },
} as const;

// A 36px icon button on the dark top bar, with its label as tooltip and
// accessible name.
export function HeaderIconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip title={label}>
      {/* A disabled button gets no pointer events; the span keeps the tooltip. */}
      <span style={{ display: "inline-flex" }}>
        <ButtonBase
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          sx={{
            width: 36,
            height: 36,
            borderRadius: cssVar("radius-md"),
            color: cssVar("on-brand-muted"),
            "&:hover": { bgcolor: "rgba(255,255,255,.1)", color: "#fff" },
            "&.Mui-focusVisible": { outline: `2px solid ${cssVar("mint")}`, outlineOffset: 1 },
            "&.Mui-disabled": { color: "rgba(255,255,255,.3)" },
          }}
        >
          {children}
        </ButtonBase>
      </span>
    </Tooltip>
  );
}
