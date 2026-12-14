"use client";

import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import StopIcon from "@mui/icons-material/Stop";
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputBase,
  Tooltip,
  Typography,
} from "@mui/material";
import { useParams } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { takePendingPrompt } from "../pendingPrompt";
import { ChatPhase, PlanView, TranscriptEntry, useAiChat } from "../useAiChat";

// The Assistant tab of the right sidebar. It fills whatever holds it. The
// conversation lives in this component's state, so the sidebar keeps it
// mounted (hidden) while it shows the Properties tab or is collapsed. It is
// also saved per presentation in the browser, so it survives a reload.

const SUGGESTIONS = [
  "Add a neuron in the middle and label it",
  "Place a T cell and a cancer cell side by side",
  "Add a title at the top of the frame",
];

const BORDER = "solid 1px #ddd";

const PHASE_LABEL: Record<ChatPhase, string> = {
  planning: "Planning…",
  building: "Building…",
};

const PLAN_STATUS_LABEL: Record<PlanView["status"], string> = {
  pending: "Proposed plan",
  approved: "Approved plan",
  revised: "Plan — changes requested",
};

// The planner's proposal. Only the open plan gets the Approve button; typing a
// reply instead asks for changes.
function PlanCard({
  plan,
  canApprove,
  onApprove,
}: {
  plan: PlanView;
  canApprove: boolean;
  onApprove: () => void;
}) {
  const isPending = plan.status === "pending";
  return (
    <Box
      sx={{
        mb: 2,
        border: BORDER,
        borderColor: isPending ? "primary.main" : "#ddd",
        borderRadius: "12px",
        px: 1.5,
        py: 1.25,
        fontSize: 14,
        lineHeight: 1.5,
        opacity: plan.status === "revised" ? 0.6 : 1,
      }}
    >
      <Typography
        variant="overline"
        sx={{ display: "block", lineHeight: 1.6, color: "#8a8f98" }}
      >
        {PLAN_STATUS_LABEL[plan.status]}
      </Typography>
      <Box sx={{ color: "#1a1c1f", mb: 0.75, wordBreak: "break-word" }}>
        {plan.summary}
      </Box>
      <Box
        component="ol"
        sx={{ m: 0, pl: 2.5, color: "#333", fontSize: 13.5, wordBreak: "break-word" }}
      >
        {plan.steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </Box>
      {isPending && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1.25 }}>
          <Button
            size="small"
            variant="contained"
            disableElevation
            onClick={onApprove}
            disabled={!canApprove}
          >
            Approve and build
          </Button>
          <Typography variant="caption" sx={{ color: "#8a8f98" }}>
            or reply with changes
          </Typography>
        </Box>
      )}
    </Box>
  );
}

function Entry({
  entry,
  canApprove,
  onApprove,
}: {
  entry: TranscriptEntry;
  canApprove: boolean;
  onApprove: () => void;
}) {
  if (entry.role === "plan" && entry.plan) {
    return (
      <PlanCard plan={entry.plan} canApprove={canApprove} onApprove={onApprove} />
    );
  }


  if (entry.role === "user") {
    return (
      <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 2 }}>
        <Box
          sx={{
            maxWidth: "88%",
            px: 1.5,
            py: 1,
            borderRadius: "14px",
            bgcolor: "#f1f2f4",
            color: "#111",
            fontSize: 14,
            lineHeight: 1.5,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {entry.text}
        </Box>
      </Box>
    );
  }

  if (entry.role === "tool") {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.75,
          mb: 1,
          color: "#8a8f98",
          fontSize: 12.5,
        }}
      >
        <Box
          sx={{
            width: 5,
            height: 5,
            borderRadius: "50%",
            bgcolor: "#c3c7ce",
            flexShrink: 0,
          }}
        />
        <Box sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {entry.text}
        </Box>
      </Box>
    );
  }

  if (entry.role === "error") {
    return (
      <Box
        sx={{
          mb: 2,
          px: 1.5,
          py: 1,
          borderRadius: "12px",
          bgcolor: "#fdecea",
          color: "#611a15",
          fontSize: 13.5,
          lineHeight: 1.5,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {entry.text}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        mb: 2,
        color: "#1a1c1f",
        fontSize: 14,
        lineHeight: 1.6,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
      }}
    >
      {entry.text}
    </Box>
  );
}

export default function ChatPanel() {
  const { id } = useParams<{ id: string }>();
  // Keyed so another presentation starts from its own saved conversation
  // rather than carrying this one's state over.
  return <Chat key={id} presentationId={id} />;
}

function Chat({ presentationId }: { presentationId: string }) {
  const [draft, setDraft] = useState("");
  const {
    transcript,
    phase,
    isBusy,
    isReady,
    hasPendingPlan,
    send,
    approve,
    stop,
    reset,
  } = useAiChat(presentationId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const loadedPresentationId = useSelector(
    (state: State) => state.canvas.loadedPresentationId,
  );
  const frameNo = useSelector(
    (state: State) =>
      state.frames.frames.findIndex((f) => f.id === state.frames.currentFrame.id) + 1,
  );

  // A prompt typed on the home page ("Generate") is sent as the first message,
  // once the chat is restored and the presentation's own frames are in the
  // store (before that the planner could read another presentation's).
  useEffect(() => {
    if (!isReady || isBusy || loadedPresentationId !== presentationId) return;
    const prompt = takePendingPrompt(presentationId);
    if (prompt) void send(prompt);
  }, [isReady, isBusy, loadedPresentationId, presentationId, send]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [transcript, isBusy]);

  const submit = () => {
    const text = draft.trim();
    if (!text || isBusy || !isReady) return;
    setDraft("");
    void send(text);
  };

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
      }}
    >
      {/* The panel's heading, now that the sidebar has no tab bar above it. */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          p: "12px 10px 12px 16px",
          borderBottom: `1px solid ${cssVar("hairline")}`,
          flexShrink: 0,
        }}
      >
        <Box
          component="span"
          sx={{
            width: 32,
            height: 32,
            borderRadius: "9px",
            bgcolor: cssVar("brand"),
            color: cssVar("mint"),
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Icon name="sparkle" size={16} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box component="h2" sx={{ m: 0, font: `600 14px ${cssVar("font-sans")}`, color: cssVar("ink") }}>
            Assistant
          </Box>
          <Box component="p" sx={{ m: "2px 0 0", font: `500 12px ${cssVar("font-sans")}`, color: cssVar("muted") }}>
            Sees frame {frameNo} and your selection
          </Box>
        </Box>
        {transcript.length > 0 && (
          <Tooltip title="New conversation">
            <span style={{ display: "inline-flex" }}>
              <IconButton
                aria-label="New conversation"
                onClick={reset}
                disabled={isBusy}
                sx={{ width: 32, height: 32, borderRadius: cssVar("radius-md"), color: cssVar("ink-3") }}
              >
                <RestartAltIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Box>

      <Box
        ref={scrollRef}
        sx={{ flexGrow: 1, minHeight: 0, overflowY: "auto", px: 2, py: 1.5 }}
      >
        {isReady && transcript.length === 0 && (
          <>
            <Typography
              variant="body2"
              sx={{ color: "#777", fontSize: 13.5, mb: 1.5 }}
            >
              Describe what you want on this frame. I&apos;ll propose a
              plan, and build it once you approve.
            </Typography>
            {SUGGESTIONS.map((s) => (
              <Box
                key={s}
                onClick={() => setDraft(s)}
                sx={{
                  mb: 1,
                  px: 1.25,
                  py: 0.75,
                  border: BORDER,
                  borderRadius: "10px",
                  fontSize: 13,
                  color: "#444",
                  cursor: "pointer",
                  "&:hover": { bgcolor: "#f7f7f8", color: "#111" },
                }}
              >
                {s}
              </Box>
            ))}
          </>
        )}
        {transcript.map((entry) => (
          <Entry
            key={entry.id}
            entry={entry}
            canApprove={!isBusy}
            onApprove={() => void approve()}
          />
        ))}
        {phase && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1 }}>
            <CircularProgress size={14} />
            <Typography variant="caption" sx={{ color: "#777" }}>
              {PHASE_LABEL[phase]}
            </Typography>
          </Box>
        )}
      </Box>

      <Box sx={{ p: 1.5, flexShrink: 0 }}>
        <Box
          sx={{
            border: BORDER,
            borderRadius: "14px",
            px: 1.5,
            pt: 1.25,
            pb: 1,
            "&:focus-within": { borderColor: "primary.main" },
          }}
        >
          <InputBase
            multiline
            maxRows={8}
            value={draft}
            disabled={isBusy || !isReady}
            placeholder={
              hasPendingPlan
                ? "Suggest changes to the plan…"
                : "Describe what you'd like to create…"
            }
            onChange={(e) => setDraft(e.target.value)}
            // The object toolbar's Ask AI focuses it by id.
            inputProps={{ id: "assistant-input", "aria-label": "Message the assistant" }}
            onKeyDown={(e) => {
              // Enter sends, Shift+Enter newlines. The canvas has global key
              // handlers (⌘G grouping, delete); stopping propagation keeps
              // typing in here from triggering them.
              e.stopPropagation();
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            sx={{ width: "100%", fontSize: 14 }}
          />
          <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 0.5 }}>
            {/*
              Same button, two jobs: while a turn is running it stops it, so
              the control the user reaches for is always in the same place.
            */}
            <IconButton
              size="small"
              aria-label={isBusy ? "Stop" : "Send"}
              title={isBusy ? "Stop" : undefined}
              disabled={!isBusy && (!draft.trim() || !isReady)}
              onClick={isBusy ? stop : submit}
              sx={{
                bgcolor: "primary.main",
                color: "#fff",
                "&:hover": { bgcolor: "primary.dark" },
                "&.Mui-disabled": { bgcolor: "#e8e8ea", color: "#b0b0b4" },
              }}
            >
              {isBusy ? (
                <StopIcon fontSize="small" />
              ) : (
                <ArrowUpwardIcon fontSize="small" />
              )}
            </IconButton>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
