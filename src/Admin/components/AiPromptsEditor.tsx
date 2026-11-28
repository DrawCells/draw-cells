"use client";

import History from "@mui/icons-material/History";
import {
  Alert,
  Box,
  Button,
  Container,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import React, { useState, useTransition } from "react";
import { saveAiPrompt } from "../actions";
import LocalDateTime from "./LocalDateTime";

export interface PromptVersionView {
  id: number;
  content: string;
  createdAt: string;
  author: string | null;
}

export interface PromptView {
  key: string;
  title: string;
  description: string;
  defaultContent: string;
  // Newest first.
  versions: PromptVersionView[];
}

interface AiPromptsEditorProps {
  prompts: PromptView[];
  // The ai_prompts table couldn't be read (migration not applied?).
  unavailable: boolean;
}

export default function AiPromptsEditor({
  prompts,
  unavailable,
}: AiPromptsEditorProps) {
  return (
    <Container maxWidth="lg" sx={{ mt: 3, mb: 6 }}>
      <Typography variant="h5" sx={{ mb: 1 }}>
        AI prompts
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        The instructions behind Build with AI. The planner gets the shared
        context and its own prompt, the builder gets the shared context and
        its own. Changes apply from the next message sent in the chat, in this
        environment only. After this text the app adds the presentation state
        format, and for the planner the list of builder tools; those follow
        the code and can&apos;t be edited here.
      </Typography>
      {unavailable && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Couldn&apos;t load saved prompts, so editing is off. The chat uses
          the defaults shown below. Check that the ai_prompts migration has
          been applied to this project.
        </Alert>
      )}
      <Stack spacing={3}>
        {prompts.map((p) => (
          <PromptCard key={p.key} prompt={p} disabled={unavailable} />
        ))}
      </Stack>
    </Container>
  );
}

function PromptCard({
  prompt,
  disabled,
}: {
  prompt: PromptView;
  disabled: boolean;
}) {
  const [versions, setVersions] = useState(prompt.versions);
  const current = versions[0]?.content ?? prompt.defaultContent;
  const [draft, setDraft] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSaving, startSaving] = useTransition();
  const [historyAnchor, setHistoryAnchor] = useState<HTMLElement | null>(null);

  const dirty = draft !== current;
  const latest = versions[0];

  const edit = (value: string) => {
    setDraft(value);
    setSaved(false);
    setError(null);
  };

  const save = () => {
    setError(null);
    startSaving(async () => {
      const res = await saveAiPrompt(prompt.key, draft);
      if (!res.success) {
        setError("Could not save the prompt.");
        return;
      }
      setVersions((v) => [res.version, ...v]);
      setSaved(true);
    });
  };

  return (
    <Paper sx={{ p: 2.5 }}>
      <Typography variant="h6">{prompt.title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        {prompt.description}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1.5 }}>
        {latest ? (
          <>
            Saved <LocalDateTime value={latest.createdAt} />
            {latest.author ? ` by ${latest.author}` : ""}
            {latest.content === prompt.defaultContent ? " (same as the default)" : ""}
          </>
        ) : (
          "Using the built-in default"
        )}
      </Typography>

      <TextField
        multiline
        fullWidth
        minRows={10}
        maxRows={30}
        value={draft}
        disabled={disabled}
        onChange={(e) => edit(e.target.value)}
        slotProps={{
          input: { sx: { fontFamily: "monospace", fontSize: 13, lineHeight: 1.5 } },
        }}
      />

      {error && (
        <Alert severity="error" sx={{ mt: 1.5 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 1,
          mt: 1.5,
        }}
      >
        <Button
          variant="contained"
          disableElevation
          onClick={save}
          disabled={disabled || !dirty || !draft.trim() || isSaving}
        >
          {isSaving ? "Saving…" : "Save"}
        </Button>
        <Button onClick={() => edit(current)} disabled={!dirty || isSaving}>
          Discard changes
        </Button>
        <Button
          onClick={() => edit(prompt.defaultContent)}
          disabled={disabled || draft === prompt.defaultContent || isSaving}
        >
          Use default
        </Button>
        <Button
          startIcon={<History />}
          onClick={(e) => setHistoryAnchor(e.currentTarget)}
          disabled={disabled || versions.length === 0 || isSaving}
        >
          History
        </Button>
        {saved && !dirty && (
          <Typography variant="caption" color="success.main">
            Saved
          </Typography>
        )}
        {dirty && (
          <Typography variant="caption" color="text.secondary">
            Unsaved changes
          </Typography>
        )}
      </Box>

      <Menu
        anchorEl={historyAnchor}
        open={historyAnchor !== null}
        onClose={() => setHistoryAnchor(null)}
      >
        {versions.map((v, i) => (
          <MenuItem
            key={v.id}
            onClick={() => {
              edit(v.content);
              setHistoryAnchor(null);
            }}
          >
            <ListItemText
              primary={
                <>
                  <LocalDateTime value={v.createdAt} />
                  {i === 0 ? " (current)" : ""}
                </>
              }
              secondary={v.author ?? undefined}
            />
          </MenuItem>
        ))}
      </Menu>
      {versions.length > 0 && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
          Picking a version from History loads it into the editor; save to make
          it current.
        </Typography>
      )}
    </Paper>
  );
}
