"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import React from "react";
import Icon, { IconName } from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";

// Small pieces both states of the strip share.

// Muted one-line text that shortens with an ellipsis.
export function Caption({ children }: { children: React.ReactNode }) {
  return (
    <Box
      component="span"
      sx={{
        font: `500 12px ${cssVar("font-sans")}`,
        color: cssVar("muted"),
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        minWidth: 0,
        display: "block",
      }}
    >
      {children}
    </Box>
  );
}

// A 30px icon button with its label as tooltip and accessible name.
export function StripIconButton({ label, icon, onClick }: { label: string; icon: IconName; onClick: () => void }) {
  return (
    <Tooltip title={label}>
      <ButtonBase
        aria-label={label}
        onClick={onClick}
        sx={{
          width: 30,
          height: 30,
          flexShrink: 0,
          borderRadius: cssVar("radius-md"),
          color: cssVar("ink-3"),
          "&:hover": { bgcolor: cssVar("hover"), color: cssVar("ink") },
          "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
        }}
      >
        <Icon name={icon} size={16} />
      </ButtonBase>
    </Tooltip>
  );
}
