"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import React, { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { setCurrentFrame, setFrameTitle } from "../../../Frames/actions";
import { Frame, getFrameLabel } from "../../../Frames/reducers/frames";
import Icon from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import { THUMB_HEIGHT, THUMB_WIDTH } from "./constants";
import FrameMenu, { FrameMenuAnchor } from "./FrameMenu";
import RenameInput from "./RenameInput";
import { useFrameReorder } from "./useFrameReorder";

// One frame: its thumbnail (click to open it, drag to reorder) and its name
// (double-click to rename). Right-click, or its ⋯ button, for the rest.
export default function FrameTile({
  frame,
  index,
  isCurrent,
}: {
  frame: Frame;
  index: number;
  isCurrent: boolean;
}) {
  const dispatch = useDispatch();
  const ref = useRef<HTMLDivElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [menu, setMenu] = useState<FrameMenuAnchor | null>(null);
  const label = getFrameLabel(frame, index);
  const isDragging = useFrameReorder(ref, index, !renaming);

  // Keep the current frame in view as it changes (from the presentation, a
  // new frame at the end, the strip opening).
  useEffect(() => {
    if (isCurrent) ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [isCurrent]);

  const finishRename = (value: string | null) => {
    setRenaming(false);
    if (value !== null && value.trim() !== label) dispatch(setFrameTitle(frame.id, value.trim()));
  };

  return (
    <Box
      ref={ref}
      role="listitem"
      onContextMenu={(e) => {
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY });
      }}
      sx={{
        position: "relative",
        width: THUMB_WIDTH,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        opacity: isDragging ? 0.4 : 1,
        "&:hover .frame-more, &:focus-within .frame-more": { opacity: 1 },
      }}
    >
      <ButtonBase
        aria-label={`Frame ${index + 1}: ${label}`}
        aria-current={isCurrent ? "true" : undefined}
        onClick={() => dispatch(setCurrentFrame(frame.id))}
        sx={{
          position: "relative",
          width: THUMB_WIDTH,
          height: THUMB_HEIGHT,
          boxSizing: "border-box",
          overflow: "hidden",
          borderRadius: cssVar("radius-md"),
          bgcolor: cssVar("surface"),
          border: isCurrent ? `2px solid ${cssVar("accent")}` : `1px solid ${cssVar("line")}`,
          boxShadow: isCurrent ? `0 0 0 3px ${cssVar("focus-halo")}` : "none",
          "&:hover": isCurrent ? undefined : { borderColor: cssVar("line-accent") },
          "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 2 },
        }}
      >
        {frame.preview && (
          <Box
            component="img"
            src={frame.preview}
            alt=""
            draggable={false}
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
          />
        )}
        {/* On a white badge, so it reads over whatever the preview shows. */}
        <Box
          component="span"
          sx={{
            position: "absolute",
            left: 4,
            top: 4,
            minWidth: 16,
            height: 16,
            px: "4px",
            boxSizing: "border-box",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: cssVar("radius-xs"),
            bgcolor: isCurrent ? cssVar("accent") : "rgba(255,255,255,.92)",
            boxShadow: isCurrent ? "none" : `0 0 0 1px ${cssVar("line")}`,
            font: `700 10px ${cssVar("font-sans")}`,
            color: isCurrent ? cssVar("surface") : cssVar("ink-3"),
          }}
        >
          {index + 1}
        </Box>
      </ButtonBase>
      <Tooltip title="Frame options">
        <ButtonBase
          className="frame-more"
          aria-label={`Options for frame ${index + 1}`}
          aria-haspopup="menu"
          onClick={(e) => setMenu({ el: e.currentTarget })}
          sx={{
            position: "absolute",
            top: 5,
            right: 5,
            width: 22,
            height: 22,
            borderRadius: "6px",
            bgcolor: "rgba(255,255,255,.92)",
            border: `1px solid ${cssVar("line")}`,
            color: cssVar("ink-3"),
            opacity: menu ? 1 : 0,
            transition: "opacity .15s",
            "&:hover": { color: cssVar("ink"), bgcolor: cssVar("surface") },
            "&.Mui-focusVisible": { opacity: 1, outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
          }}
        >
          <Icon name="more" size={14} />
        </ButtonBase>
      </Tooltip>
      {renaming ? (
        <RenameInput initial={label} ariaLabel={`Name of frame ${index + 1}`} onDone={finishRename} />
      ) : (
        <Box
          component="span"
          onDoubleClick={() => setRenaming(true)}
          title="Double-click to rename"
          sx={{
            font: `${isCurrent ? 600 : 500} 12px ${cssVar("font-sans")}`,
            color: isCurrent ? cssVar("brand-ink") : cssVar("ink-3"),
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            // Matches the input's height, so renaming doesn't shift the row.
            lineHeight: "22px",
            cursor: "text",
          }}
        >
          {label}
        </Box>
      )}
      <FrameMenu frame={frame} anchor={menu} onClose={() => setMenu(null)} onRename={() => setRenaming(true)} />
    </Box>
  );
}
