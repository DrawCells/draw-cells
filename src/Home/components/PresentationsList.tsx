"use client";

import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { deletePresentation as deletePresentationAction } from "../../Header/actions";
import { presentationGridSx } from "../presentationGrid";
import { setPresentationCount } from "../reducers";
import type { HomePresentation } from "../types";
import { useRefreshWhenRestored } from "../useRefreshWhenRestored";
import EmptyPresentations from "./EmptyPresentations";
import PresentationCard from "./PresentationCard";

interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
}

interface PresentationsListProps {
  user: User;
  initialPresentations: Record<string, HomePresentation>;
}

export default function PresentationsList({
  user,
  initialPresentations,
}: PresentationsListProps) {
  const [presentations, setPresentations] =
    useState<Record<string, HomePresentation>>(initialPresentations);
  // Follow the server's list whenever it sends a new one. With
  // cacheComponents this page is kept alive between visits (React state
  // intact), so returning from the editor brings fresh props into the old
  // state: without this, new, renamed or re-previewed presentations would
  // only appear after a reload. Local deletions stand until then. Browser
  // Back sends no new list on its own; useRefreshWhenRestored asks for one.
  const [prevInitial, setPrevInitial] = useState(initialPresentations);
  if (initialPresentations !== prevInitial) {
    setPrevInitial(initialPresentations);
    setPresentations(initialPresentations);
  }
  useRefreshWhenRestored();
  const dispatch = useDispatch();
  const count = Object.keys(presentations).length;
  // "Edited 3 days ago" is relative to the viewer's clock and timezone, so
  // it's worked out after mount, not in the server render.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), [initialPresentations]);

  // The heading's create buttons give way to the empty state at 0.
  useEffect(() => {
    dispatch(setPresentationCount(count));
  }, [dispatch, count]);

  // Deleting is permanent, so it asks first (from the card's ⋯ menu). The
  // presentation it asks about outlives `isDeleteOpen` until the dialog has
  // faded out (onExited), so the closing dialog still shows its name.
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const askToDelete = (id: string, title: string) => {
    setPendingDelete({ id, title });
    setDeleteError(null);
    setIsDeleteOpen(true);
  };

  const closeDeleteDialog = () => {
    if (isDeleting) return;
    setIsDeleteOpen(false);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    const presId = pendingDelete.id;
    // A network failure (or the preview cleanup) throws rather than returning
    // success: false; both leave the dialog open with the message.
    const res = await deletePresentationAction(presId).catch(() => ({ success: false }));
    setIsDeleting(false);
    if (!res.success) {
      setDeleteError("Couldn't delete the presentation. Please try again.");
      return;
    }
    setPresentations(({ [presId]: _, ...rest }) => rest);
    setIsDeleteOpen(false);
  };

  return (
    <>
      {count > 0 && (
        <Box sx={presentationGridSx}>
          {Object.entries(presentations).map(([id, val]) => (
            <PresentationCard
              key={id}
              id={id}
              title={val.title}
              previewImage={val.previewImage}
              editedAt={val.updatedAt}
              now={now}
              onDelete={() => askToDelete(id, val.title)}
            />
          ))}
        </Box>
      )}
      {count === 0 && <EmptyPresentations />}
      <Dialog
        open={isDeleteOpen}
        onClose={closeDeleteDialog}
        slotProps={{
          transition: {
            onExited: () => {
              setPendingDelete(null);
              setDeleteError(null);
            },
          },
        }}
        maxWidth="xs"
        fullWidth
        aria-labelledby="delete-presentation-title"
      >
        <DialogTitle id="delete-presentation-title">Delete presentation?</DialogTitle>
        <DialogContent>
          <Typography variant="body1" sx={{ color: "var(--ink-3)" }}>
            <Box component="strong" sx={{ color: "var(--ink)", fontWeight: 600 }}>
              {pendingDelete?.title.trim() || "Untitled presentation"}
            </Box>{" "}
            and all its frames will be deleted. This can&apos;t be undone.
          </Typography>
          {deleteError && (
            <Typography variant="body2" role="alert" sx={{ mt: 1.5, color: "var(--danger)" }}>
              {deleteError}
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={closeDeleteDialog} disabled={isDeleting} sx={{ color: "var(--ink-3)" }}>
            Cancel
          </Button>
          <Button
            onClick={confirmDelete}
            disabled={isDeleting}
            startIcon={isDeleting ? <CircularProgress size={14} color="inherit" /> : undefined}
            sx={{
              // Button "danger": only in confirmations.
              color: "var(--danger)",
              bgcolor: "var(--surface)",
              border: "1px solid var(--line)",
              "&:hover": { bgcolor: "#FEF3F2", borderColor: "#F3C5C0" },
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
