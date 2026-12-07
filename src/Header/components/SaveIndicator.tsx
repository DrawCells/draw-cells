import CloudOff from "@mui/icons-material/CloudOff";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import { Box, Button, Tooltip } from "@mui/material";
import React from "react";
import { useSaveState } from "../../Canvas/hooks/useAutosave";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";

// Autosave status, next to the presentation title. Quiet while saves go
// through ("Saved", "Saving…"); says so plainly when they don't, because the
// canvas keeps working either way and a lost save is otherwise invisible
// until the next reload.
export default function SaveIndicator() {
  const state = useSaveState();

  if (state === "idle" || state === "saving") {
    return (
      <Box
        component="span"
        role="status"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: "5px",
          flexShrink: 0,
          font: `500 12px ${cssVar("font-sans")}`,
          color: "#A9CBB9",
          whiteSpace: "nowrap",
        }}
      >
        {state === "idle" && <Icon name="check" size={14} />}
        {state === "idle" ? "Saved" : "Saving…"}
      </Box>
    );
  }

  if (state === "signed_out") {
    return (
      <Notice
        icon={<CloudOff fontSize="small" />}
        label="Signed out. Changes aren't saved."
        tooltip="Your session ended. Sign in in the new tab, then come back here: your changes are kept in this tab and save as soon as you're signed in. Don't close or reload this tab until then."
        action={
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            href="/login"
            target="_blank"
            rel="noopener"
            sx={{ ml: 1, py: 0, minHeight: 0, font: `600 12px ${cssVar("font-sans")}`, textTransform: "none", borderColor: "rgba(255,255,255,0.6)" }}
          >
            Sign in
          </Button>
        }
      />
    );
  }

  if (state === "retrying") {
    return (
      <Notice
        icon={<CloudOff fontSize="small" />}
        label="Couldn't save. Retrying…"
        tooltip="Your changes are kept in this tab and save once the connection is back. Don't close or reload it until then."
      />
    );
  }

  return (
    <Notice
      icon={<ErrorOutline fontSize="small" />}
      label="Changes aren't saved."
      tooltip="The server didn't accept the last save. Make another change to try again. If it keeps happening, send feedback before closing this tab."
    />
  );
}

function Notice({
  icon,
  label,
  tooltip,
  action,
}: {
  icon: React.ReactNode;
  label: string;
  tooltip: string;
  action?: React.ReactNode;
}) {
  return (
    <Box
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        flexShrink: 0,
        px: 1,
        py: 0.5,
        borderRadius: cssVar("radius-sm"),
        bgcolor: "rgba(255,255,255,0.15)",
        color: "white",
      }}
    >
      <Tooltip title={tooltip}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, font: `500 12px ${cssVar("font-sans")}`, whiteSpace: "nowrap", "& svg": { fontSize: 16 } }}>
          {icon}
          {label}
        </Box>
      </Tooltip>
      {action}
    </Box>
  );
}
