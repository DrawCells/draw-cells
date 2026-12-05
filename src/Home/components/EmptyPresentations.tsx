"use client";

import { Box, Button, CircularProgress, Typography } from "@mui/material";
import React, { useState } from "react";
import FeatureGate from "../../FeatureFlags/FeatureGate";
import Icon from "../../ui/Icon";
import { color } from "../../ui/tokens";
import { useCreatePresentation } from "../useCreatePresentation";

// Library illustrations for the picture at the top (served from public/).
const illustration = (path: string) =>
  `/assets/cells/${path.split("/").map(encodeURIComponent).join("/")}`;

const SAMPLE_SPRITES = [
  {
    src: illustration("Laboratory materials/1.5ml tube (sample) - blue.svg"),
    style: { left: "16%", top: "24%", height: "52%" },
  },
  {
    src: illustration("Lab icons/Pipette.svg"),
    style: { left: "38%", top: "14%", height: "66%", transform: "rotate(22deg)" },
  },
  {
    src: illustration("Laboratory materials/24-well plate (superior view, sample) - pink.svg"),
    style: { left: "56%", top: "42%", height: "36%" },
  },
];

// The home page when there are no presentations yet: start one from scratch,
// open one with the assistant, or (ai_agent) describe it and have the
// assistant build it.
export default function EmptyPresentations() {
  const { create, isPending } = useCreatePresentation();
  const [prompt, setPrompt] = useState("");
  const [submitted, setSubmitted] = useState<"blank" | "ai" | "prompt" | null>(null);

  const start = (kind: "blank" | "ai" | "prompt") => {
    if (isPending) return;
    if (kind === "prompt" && !prompt.trim()) return;
    setSubmitted(kind);
    create(
      kind === "blank" ? {} : kind === "ai" ? { assistant: true } : { prompt },
    );
  };

  const spinner = <CircularProgress size={14} color="inherit" />;

  return (
    <Box
      component="section"
      aria-labelledby="empty-presentations-title"
      sx={{
        bgcolor: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: "var(--radius-2xl)",
        p: { xs: "40px 16px 32px", sm: "48px 24px 40px" },
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        gap: 2.5,
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          position: "relative",
          width: 360,
          maxWidth: "100%",
          aspectRatio: "16 / 9",
          borderRadius: "12px",
          bgcolor: "var(--page)",
          backgroundImage: `radial-gradient(${color["canvas-dot"]} 1px, transparent 1px)`,
          backgroundSize: "16px 16px",
          "& img": { position: "absolute" },
        }}
      >
        <Box
          sx={{
            position: "absolute",
            inset: "12% 9%",
            border: "1.5px dashed #9FCBB3",
            borderRadius: "var(--radius-md)",
            bgcolor: "rgba(255,255,255,.75)",
          }}
        />
        {SAMPLE_SPRITES.map((sprite) => (
          <img key={sprite.src} src={sprite.src} alt="" style={sprite.style} />
        ))}
        <FeatureGate flag="ai_agent">
          <Box
            component="span"
            sx={{
              position: "absolute",
              right: "7%",
              top: "8%",
              width: 30,
              height: 30,
              borderRadius: "50%",
              bgcolor: "var(--brand)",
              color: "var(--mint)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 6px 14px rgba(23,34,29,.25)",
            }}
          >
            <Icon name="sparkle" />
          </Box>
        </FeatureGate>
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, maxWidth: 520 }}>
        <Typography
          id="empty-presentations-title"
          variant="h5"
          component="h2"
          sx={{ fontSize: 24, lineHeight: 1.2, fontWeight: 800 }}
        >
          Make your first presentation
        </Typography>
        <Typography sx={{ fontSize: 15, lineHeight: 1.55, color: "var(--ink-3)" }}>
          Drag lab and biology illustrations onto a slide, add a frame for each
          step, and Scillustrate animates the changes between them.
        </Typography>
      </Box>

      <Box sx={{ display: "flex", gap: 1.25, flexWrap: "wrap", justifyContent: "center" }}>
        <Button
          variant="contained"
          disabled={isPending}
          onClick={() => start("blank")}
          startIcon={isPending && submitted === "blank" ? spinner : <Icon name="plus" />}
        >
          New presentation
        </Button>
        <FeatureGate flag="ai_agent">
          <Button
            variant="outlined"
            disabled={isPending}
            onClick={() => start("ai")}
            startIcon={
              isPending && submitted === "ai" ? (
                spinner
              ) : (
                <Icon name="sparkle" style={{ color: color.accent }} />
              )
            }
          >
            Create with AI
          </Button>
        </FeatureGate>
      </Box>

      <FeatureGate flag="ai_agent">
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            start("prompt");
          }}
          sx={{
            width: "100%",
            maxWidth: 560,
            boxSizing: "border-box",
            display: "flex",
            gap: 1.25,
            p: 1.5,
            mt: 0.5,
            borderRadius: "12px",
            bgcolor: "var(--fill)",
            textAlign: "left",
            alignItems: "flex-end",
          }}
        >
          <Box component="label" sx={{ flex: 1, display: "flex", flexDirection: "column", gap: 0.75 }}>
            <Typography component="span" sx={{ fontSize: 12, fontWeight: 600, color: "var(--ink-3)" }}>
              Or describe it and the assistant builds the frames
            </Typography>
            <Box
              component="textarea"
              rows={2}
              value={prompt}
              disabled={isPending}
              placeholder="e.g. 4 frames showing how a virus enters a cell"
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setPrompt(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
                // Enter generates, Shift+Enter starts a new line (as in the
                // assistant's own message box).
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  start("prompt");
                }
              }}
              sx={{
                resize: "none",
                border: "1px solid var(--line)",
                borderRadius: "var(--radius-md)",
                p: 1.25,
                bgcolor: "var(--surface)",
                color: "var(--ink)",
                font: "500 13px/1.45 var(--font-sans)",
                outline: 0,
                "&::placeholder": { color: "var(--muted)", opacity: 1 },
                "&:focus": {
                  borderColor: "var(--accent)",
                  boxShadow: "0 0 0 3px var(--focus-halo)",
                },
              }}
            />
          </Box>
          <Button
            type="submit"
            variant="contained"
            color="success"
            disabled={isPending || !prompt.trim()}
            startIcon={isPending && submitted === "prompt" ? spinner : undefined}
            sx={{ height: 38, fontSize: 13 }}
          >
            Generate
          </Button>
        </Box>
      </FeatureGate>
    </Box>
  );
}
