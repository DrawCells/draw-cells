"use client";

import { Button, CircularProgress, Stack } from "@mui/material";
import React from "react";
import { useSelector } from "react-redux";
import FeatureGate from "../../FeatureFlags/FeatureGate";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { useCreatePresentation } from "../useCreatePresentation";

// The home page heading's actions: "New presentation" (the page's one primary
// button) and, behind the ai_agent flag, "Create with AI", which opens the new
// presentation with the assistant showing. Hidden when there are no
// presentations: the empty state (EmptyPresentations) offers both instead.
export default function HomeActions() {
  const { create, isPending } = useCreatePresentation();
  const presentationCount = useSelector((state: State) => state.home.presentationCount);

  if (presentationCount === 0) return null;

  return (
    <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
      <FeatureGate flag="ai_agent">
        <Button
          variant="outlined"
          disabled={isPending}
          onClick={() => create({ assistant: true })}
          startIcon={<Icon name="sparkle" />}
        >
          Create with AI
        </Button>
      </FeatureGate>
      <Button
        variant="contained"
        disabled={isPending}
        onClick={() => create()}
        startIcon={
          isPending ? <CircularProgress size={14} color="inherit" /> : <Icon name="plus" />
        }
      >
        New presentation
      </Button>
    </Stack>
  );
}
