"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import FeedbackButton from "../../Feedback/components/FeedbackButton";
import { redo, undo, updatePresentationTitle } from "../../Frames/actions";
import { toggleModal } from "../../Presentation/actions";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { renamePresentation } from "../actions";
import ExportVideo from "./ExportVideo";
import { headerButtonSx, HeaderIconButton } from "./headerControls";
import SaveIndicator from "./SaveIndicator";

// The editor's top bar: home, the presentation's name and save status on the
// left; undo/redo, Present, Share and Export on the right.
const CanvasHeader = () => {
  const dispatch = useDispatch();
  const { id: presentationId } = useParams<{ id: string }>();
  // Undo is off while an AI turn runs: the turn is being recorded as one undo
  // step, and undoing underneath it would pull the canvas out from under the
  // model's next tool call.
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy);
  const canUndo = useSelector(
    (state: State) => state.frames._past.length > 0 && !state.sidebars.isAiBusy,
  );
  const canRedo = useSelector(
    (state: State) => state.frames._future.length > 0 && !state.sidebars.isAiBusy,
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (isAiBusy) return;
      const isMac = navigator.platform.toUpperCase().includes("MAC");
      const modifier = isMac ? e.metaKey : e.ctrlKey;
      if (modifier && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        dispatch(undo());
      } else if (modifier && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        dispatch(redo());
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, isAiBusy]);

  return (
    <Box
      component="header"
      sx={{
        height: 56,
        flexShrink: 0,
        bgcolor: cssVar("brand"),
        display: "flex",
        alignItems: "center",
        gap: "12px",
        p: "0 12px 0 16px",
        position: "relative",
        zIndex: 25,
      }}
    >
      <Tooltip title="All presentations">
        <Link href="/" aria-label="Scillustrate home" style={{ display: "flex", alignItems: "center" }}>
          <img
            src="/assets/logo/scillustrate-logo-white-no-padding.png"
            alt=""
            style={{ height: 24, marginBottom: 6, display: "block" }}
          />
        </Link>
      </Tooltip>
      <Divider />
      <Box sx={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
        <PresentationTitle presentationId={presentationId} />
        <SaveIndicator />
      </Box>
      <Box sx={{ flex: 1 }} />
      <Box sx={{ display: "flex", alignItems: "center", gap: "2px" }}>
        <HeaderIconButton label="Undo (⌘Z)" onClick={() => dispatch(undo())} disabled={!canUndo}>
          <Icon name="undo" size={18} />
        </HeaderIconButton>
        <HeaderIconButton label="Redo (⌘⇧Z)" onClick={() => dispatch(redo())} disabled={!canRedo}>
          <Icon name="redo" size={18} />
        </HeaderIconButton>
        <FeedbackButton
          renderTrigger={(open) => (
            <HeaderIconButton label="Send feedback" onClick={open}>
              <Icon name="feedback" size={18} />
            </HeaderIconButton>
          )}
        />
      </Box>
      <Divider />
      <ButtonBase
        onClick={() => dispatch(toggleModal(true))}
        sx={{
          ...headerButtonSx,
          color: "#E6F2EB",
          border: "1px solid rgba(255,255,255,.25)",
          "&:hover": { bgcolor: "rgba(255,255,255,.08)" },
        }}
      >
        <Icon name="play" size={14} strokeWidth={0} />
        Present
      </ButtonBase>
      <ShareButton presentationId={presentationId} />
      <ExportVideo presentationId={presentationId} />
    </Box>
  );
};

function Divider() {
  return <Box aria-hidden="true" sx={{ width: "1px", height: 24, flexShrink: 0, bgcolor: "rgba(255,255,255,.18)" }} />;
}

// The presentation's name, edited in place: click it, type, then Enter or
// click away to save; Escape puts the old name back. An empty name isn't
// saved. The rename shows straight away and is rolled back if it fails.
function PresentationTitle({ presentationId }: { presentationId: string }) {
  const dispatch = useDispatch();
  const title = useSelector((state: State) => state.frames.title);
  const [draft, setDraft] = useState(title);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Escape blurs the input too; this stops that blur from saving.
  const cancelled = useRef(false);

  useEffect(() => setDraft(title), [title]);

  const commit = async () => {
    const next = draft.trim();
    if (cancelled.current || !next || next === title) {
      cancelled.current = false;
      setDraft(title);
      return;
    }
    const previous = title;
    setFailed(false);
    dispatch(updatePresentationTitle(next));
    const { success } = await renamePresentation(presentationId, next);
    if (!success) {
      dispatch(updatePresentationTitle(previous));
      setFailed(true);
    }
  };

  return (
    <Tooltip title={failed ? "Couldn't rename the presentation. Please try again." : "Rename"}>
      {/* The hidden copy of the text sizes the input to its content. */}
      <Box
        data-value={draft || " "}
        sx={{
          display: "inline-grid",
          minWidth: 0,
          maxWidth: 360,
          "&::after": {
            gridArea: "1 / 1",
            font: `600 14px ${cssVar("font-sans")}`,
            p: "6px 8px",
            minWidth: "2ch",
            content: "attr(data-value)",
            visibility: "hidden",
            whiteSpace: "pre",
            overflow: "hidden",
          },
          "& input": {
            gridArea: "1 / 1",
            font: `600 14px ${cssVar("font-sans")}`,
            p: "6px 8px",
            width: "100%",
            boxSizing: "border-box",
            border: 0,
            borderRadius: "6px",
            color: "#fff",
            textOverflow: "ellipsis",
            bgcolor: "rgba(255,255,255,.06)",
            outline: failed ? "1px solid #F4A39B" : 0,
            "&:hover": { bgcolor: "rgba(255,255,255,.1)" },
            "&:focus": { bgcolor: "rgba(255,255,255,.12)", outline: `2px solid ${cssVar("mint")}`, textOverflow: "clip" },
          },
        }}
      >
        <input
          ref={inputRef}
          aria-label="Presentation name"
          value={draft}
          size={1}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") inputRef.current?.blur();
            if (e.key === "Escape") {
              cancelled.current = true;
              inputRef.current?.blur();
            }
          }}
        />
      </Box>
    </Tooltip>
  );
}

// Copies the link viewers open the presentation with, and says so for a
// couple of seconds.
function ShareButton({ presentationId }: { presentationId: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const share = async () => {
    const url = `${window.location.origin}/presentations/${presentationId}/present`;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2500);
  };

  return (
    <Tooltip title={status === "failed" ? "Couldn't copy the link. Please try again." : "Copy a link to the presentation"}>
      <ButtonBase
        onClick={share}
        sx={{
          ...headerButtonSx,
          bgcolor: cssVar("mint"),
          color: cssVar("mint-ink"),
          "&:hover": { bgcolor: "#93DCB5" },
        }}
      >
        <Icon name={status === "copied" ? "check" : "link"} size={16} />
        <Box component="span" role="status" aria-live="polite">
          {status === "copied" ? "Link copied" : "Share"}
        </Box>
      </ButtonBase>
    </Tooltip>
  );
}

export default CanvasHeader;
