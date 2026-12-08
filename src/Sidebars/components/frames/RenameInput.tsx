"use client";

import { Box } from "@mui/material";
import React, { useRef, useState } from "react";
import { cssVar } from "../../../ui/tokens";

// The frame name being edited: Enter or leaving the field saves it, Escape
// keeps the old one. An empty name goes back to "Frame N".
export default function RenameInput({
  initial,
  ariaLabel,
  onDone,
}: {
  initial: string;
  ariaLabel: string;
  // The new name, or null to keep the old one.
  onDone: (value: string | null) => void;
}) {
  const [value, setValue] = useState(initial);
  const done = useRef(false);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    onDone(save ? value : null);
  };

  return (
    <Box
      component="input"
      autoFocus
      value={value}
      aria-label={ariaLabel}
      onFocus={(e: React.FocusEvent<HTMLInputElement>) => e.target.select()}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Enter") finish(true);
        if (e.key === "Escape") finish(false);
      }}
      onBlur={() => finish(true)}
      sx={{
        height: 22,
        width: "100%",
        boxSizing: "border-box",
        p: "2px 6px",
        font: `600 12px ${cssVar("font-sans")}`,
        color: cssVar("ink"),
        border: `1px solid ${cssVar("accent")}`,
        borderRadius: "5px",
        outline: 0,
        boxShadow: `0 0 0 3px ${cssVar("focus-halo")}`,
      }}
    />
  );
}
