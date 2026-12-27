"use client";

import { Box, ButtonBase } from "@mui/material";
import { useEffect, useRef } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { removeSpritesByIdsFromAllFrames, undo } from "../../Frames/actions";
import State from "../../stateInterface";
import { cssVar } from "../../ui/tokens";
import { setDeleteNotice } from "../actions";

const SHOWS_FOR_MS = 6000;

// The toast at the bottom of the canvas after a delete: what went, Undo, and
// after a delete from this frame of something other frames still have, an
// offer to remove it from those too. It goes after a few seconds, or as soon
// as another edit (or an undo) moves the undo history, since its Undo would
// then take back something else.
export default function DeleteToast() {
  const dispatch = useDispatch();
  const store = useStore<State>();
  const notice = useSelector((state: State) => state.canvas.deleteNotice);
  const history = useSelector((state: State) => state.frames._past);
  // The undo history as the toast's own delete left it. Set before the check
  // below runs (effects run in order), so the delete itself doesn't count.
  const historyAfter = useRef<State["frames"]["_past"] | null>(null);

  useEffect(() => {
    if (!notice) return;
    historyAfter.current = store.getState().frames._past;
    const timer = setTimeout(() => dispatch(setDeleteNotice(null)), SHOWS_FOR_MS);
    return () => clearTimeout(timer);
  }, [notice, dispatch, store]);

  useEffect(() => {
    if (notice && historyAfter.current && history !== historyAfter.current) dispatch(setDeleteNotice(null));
  }, [history, notice, dispatch]);

  if (!notice) return null;

  const text = notice.everywhere
    ? `Deleted ${notice.name} from ${notice.frameCount === 1 ? "its frame" : `all ${notice.frameCount} frames`}`
    : `Removed ${notice.name} from frame ${notice.frameNo}`;

  const removeFromOthers = () => {
    dispatch(removeSpritesByIdsFromAllFrames(notice.ids));
    dispatch(
      setDeleteNotice({
        ...notice,
        everywhere: true,
        frameCount: notice.inOtherFrames + 1,
        inOtherFrames: 0,
        steps: notice.steps + 1,
      }),
    );
  };

  const undoDelete = () => {
    for (let i = 0; i < notice.steps; i++) dispatch(undo());
    dispatch(setDeleteNotice(null));
  };

  return (
    <Box
      role="status"
      sx={{
        position: "absolute",
        left: "50%",
        bottom: 18,
        transform: "translateX(-50%)",
        zIndex: 9,
        display: "flex",
        alignItems: "center",
        gap: "14px",
        p: "10px 12px 10px 16px",
        bgcolor: cssVar("ink"),
        color: "#fff",
        borderRadius: cssVar("radius-lg"),
        boxShadow: "0 12px 28px rgba(23,34,29,.3)",
        font: `500 13px ${cssVar("font-sans")}`,
        whiteSpace: "nowrap",
        maxWidth: "calc(100% - 32px)",
      }}
    >
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{text}</Box>
      {notice.inOtherFrames > 0 && (
        <ToastButton onClick={removeFromOthers} underline>
          Remove from other frames too
        </ToastButton>
      )}
      <ToastButton onClick={undoDelete} color={cssVar("mint")}>
        Undo
      </ToastButton>
    </Box>
  );
}

function ToastButton({
  onClick,
  children,
  color = "#fff",
  underline = false,
}: {
  onClick: () => void;
  children: React.ReactNode;
  color?: string;
  underline?: boolean;
}) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        p: "4px",
        borderRadius: cssVar("radius-sm"),
        color,
        font: `600 13px ${cssVar("font-sans")}`,
        textDecoration: underline ? "underline" : "none",
        flexShrink: 0,
        "&.Mui-focusVisible": { outline: `2px solid ${cssVar("mint")}`, outlineOffset: 1 },
      }}
    >
      {children}
    </ButtonBase>
  );
}
