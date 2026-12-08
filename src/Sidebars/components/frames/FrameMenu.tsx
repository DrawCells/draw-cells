"use client";

import { Divider, Menu, MenuItem } from "@mui/material";
import React from "react";
import { useDispatch } from "react-redux";
import { addFrame, removeFrameById } from "../../../Frames/actions";
import { Frame } from "../../../Frames/reducers/frames";
import Icon, { IconName } from "../../../ui/Icon";
import { cssVar } from "../../../ui/tokens";
import { blankFrame, duplicateOf } from "./helpers";

// Where the menu opens: under the frame's ⋯ button, or at the pointer for a
// right-click.
export type FrameMenuAnchor = { el: HTMLElement } | { x: number; y: number };

// A frame's actions: Rename, Duplicate, New blank frame after, Delete.
export default function FrameMenu({
  frame,
  anchor,
  onClose,
  onRename,
}: {
  frame: Frame;
  anchor: FrameMenuAnchor | null;
  onClose: () => void;
  onRename: () => void;
}) {
  const dispatch = useDispatch();
  const fromButton = !!anchor && "el" in anchor;
  const run = (action: () => void) => {
    onClose();
    action();
  };

  return (
    <Menu
      open={!!anchor}
      onClose={onClose}
      anchorEl={anchor && "el" in anchor ? anchor.el : undefined}
      anchorReference={fromButton ? "anchorEl" : "anchorPosition"}
      anchorPosition={anchor && "x" in anchor ? { top: anchor.y, left: anchor.x } : undefined}
      // The strip sits at the bottom of the window, so the menu opens upwards.
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
      transformOrigin={{ vertical: "bottom", horizontal: fromButton ? "right" : "left" }}
      slotProps={{ paper: { sx: { minWidth: 200 } }, list: { dense: true } }}
    >
      <FrameMenuItem icon="edit" label="Rename" onClick={() => run(onRename)} />
      <FrameMenuItem
        icon="duplicate"
        label="Duplicate"
        onClick={() => run(() => dispatch(addFrame(duplicateOf(frame), frame.id)))}
      />
      <FrameMenuItem
        icon="plus"
        label="New blank frame after"
        onClick={() => run(() => dispatch(addFrame(blankFrame(), frame.id)))}
      />
      <Divider />
      <FrameMenuItem
        icon="trash"
        label="Delete frame"
        danger
        onClick={() => run(() => dispatch(removeFrameById({ id: frame.id })))}
      />
    </Menu>
  );
}

function FrameMenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <MenuItem
      onClick={onClick}
      sx={{
        gap: "10px",
        font: `500 13px ${cssVar("font-sans")}`,
        color: danger ? cssVar("danger") : cssVar("ink-2"),
      }}
    >
      <Icon name={icon} size={15} />
      {label}
    </MenuItem>
  );
}
