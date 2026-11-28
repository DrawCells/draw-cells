"use client";

import Close from "@mui/icons-material/Close";
import {
  Alert,
  Avatar,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import React from "react";

// A flag as the admin users page sees it: its row in feature_flags (or the
// defaults, if it has none yet).
export interface AdminFlagInfo {
  key: string;
  description: string;
  // On for everyone.
  enabled: boolean;
  // On for ADMIN_EMAILS.
  admins: boolean;
}

export interface FlagsDialogUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAdmin: boolean;
}

interface UserFlagsDialogProps {
  user: FlagsDialogUser | null;
  flags: AdminFlagInfo[];
  // Flag keys granted to this user individually.
  grantedKeys: string[];
  error: string | null;
  onToggle: (flagKey: string, on: boolean) => void;
  onDismissError: () => void;
  onClose: () => void;
}

// Why a flag is already on for this user regardless of their own grant, if
// it is. The switch only controls the individual grant.
function inheritedReason(flag: AdminFlagInfo, user: FlagsDialogUser) {
  if (flag.enabled) return "On for everyone";
  if (flag.admins && user.isAdmin) return "On for admins";
  return null;
}

export default function UserFlagsDialog({
  user,
  flags,
  grantedKeys,
  error,
  onToggle,
  onDismissError,
  onClose,
}: UserFlagsDialogProps) {
  const label = user?.email || user?.displayName || user?.uid || "";

  return (
    <Dialog open={user !== null} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pr: 6 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar src={user?.photoURL ?? undefined} sx={{ width: 32, height: 32 }}>
            {label.charAt(0).toUpperCase()}
          </Avatar>
          <Stack>
            <Typography variant="subtitle1">Feature flags</Typography>
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
          </Stack>
        </Stack>
        <IconButton
          aria-label="Close"
          onClick={onClose}
          sx={{ position: "absolute", right: 8, top: 8 }}
        >
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" onClose={onDismissError} sx={{ mb: 1 }}>
            {error}
          </Alert>
        )}

        {flags.length === 0 && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            Feature flags couldn&apos;t be loaded. Check that the feature_flags
            migration has been applied to this project.
          </Alert>
        )}

        <List disablePadding>
          {user &&
            flags.map((flag) => {
              const reason = inheritedReason(flag, user);
              const granted = grantedKeys.includes(flag.key);
              return (
                <ListItem
                  key={flag.key}
                  disableGutters
                  secondaryAction={
                    <Switch
                      edge="end"
                      checked={granted}
                      onChange={(e) => onToggle(flag.key, e.target.checked)}
                      slotProps={{ input: { "aria-label": `Enable ${flag.key}` } }}
                    />
                  }
                >
                  <ListItemText
                    primary={
                      <Typography sx={{ fontFamily: "monospace", fontWeight: 600 }}>
                        {flag.key}
                      </Typography>
                    }
                    secondary={
                      <>
                        {flag.description}
                        {reason && (
                          <Typography
                            component="span"
                            variant="caption"
                            sx={{ display: "block" }}
                          >
                            {reason} already
                            {granted ? "" : " — the switch adds a personal grant"}
                          </Typography>
                        )}
                      </>
                    }
                  />
                </ListItem>
              );
            })}
        </List>

        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          Changes apply on the user&apos;s next page load. Everyone/Admins are
          set per flag in the Supabase feature_flags table.
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
