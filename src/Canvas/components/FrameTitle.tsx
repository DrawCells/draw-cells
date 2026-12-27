"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setFrameTitle } from "../../Frames/actions";
import { getFrameLabel } from "../../Frames/reducers/frames";
import RenameInput from "../../Sidebars/components/frames/RenameInput";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { CANVAS_X, CANVAS_Y } from "../hooks/useCanvasViewport";

// The current frame's title just above the canvas's top left corner ("Frame
// 2 · Seed plate"). It sits in the pinned layer over the stage, placed by the
// variables the scroll handler sets, so it moves in step with the canvas.
// Double-click it, or its pencil, to rename the frame.
export default function FrameTitle() {
  const dispatch = useDispatch();
  const { id, position, name } = useSelector((state: State) => {
    const { frames, currentFrame } = state.frames;
    const index = frames.findIndex((f) => f.id === currentFrame.id);
    const position = getFrameLabel(null, index);
    const label = getFrameLabel(currentFrame, index);
    // An unnamed frame is just "Frame N".
    return { id: currentFrame.id, position, name: label === position ? "" : label };
  }, (a, b) => a.id === b.id && a.position === b.position && a.name === b.name);
  const [renaming, setRenaming] = useState(false);

  const finishRename = (value: string | null) => {
    setRenaming(false);
    if (value !== null && value.trim() !== name) dispatch(setFrameTitle(id, value.trim()));
  };

  return (
    <Box
      sx={{
        position: "absolute",
        left: `var(${CANVAS_X}, 0)`,
        top: `var(${CANVAS_Y}, 0)`,
        transform: "translateY(calc(-100% - 6px))",
        zIndex: 2,
        display: "flex",
        alignItems: "center",
        gap: "4px",
        font: `600 12px ${cssVar("font-sans")}`,
        color: cssVar("ink-3"),
        whiteSpace: "nowrap",
      }}
    >
      {renaming ? (
        <>
          <span>{position} ·</span>
          <Box sx={{ width: 160 }}>
            <RenameInput initial={name} ariaLabel={`Name of ${position.toLowerCase()}`} onDone={finishRename} />
          </Box>
        </>
      ) : (
        <>
          <Box component="span" onDoubleClick={() => setRenaming(true)} title="Double-click to rename" sx={{ cursor: "text" }}>
            {name ? `${position} · ${name}` : position}
          </Box>
          <Tooltip title="Rename frame">
            <ButtonBase
              onClick={() => setRenaming(true)}
              aria-label={`Rename ${position.toLowerCase()}`}
              sx={{
                width: 22,
                height: 22,
                borderRadius: cssVar("radius-sm"),
                color: cssVar("muted"),
                "&:hover": { bgcolor: cssVar("hover"), color: cssVar("ink") },
                "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
              }}
            >
              <Icon name="edit" size={12} strokeWidth={2.2} />
            </ButtonBase>
          </Tooltip>
        </>
      )}
    </Box>
  );
}
