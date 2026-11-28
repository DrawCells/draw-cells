"use client";

import {
  Alert,
  Autocomplete,
  Avatar,
  Box,
  Chip,
  Container,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import React, { useState, useTransition } from "react";
import {
  grantFlagToUser,
  revokeFlagFromUser,
  setFlagAudience,
} from "../actions";
import LocalDateTime from "./LocalDateTime";

export interface AdminFlag {
  key: string;
  description: string;
  // On for everyone.
  enabled: boolean;
  // On for ADMIN_EMAILS.
  admins: boolean;
  updatedAt: string | null;
  // Users it's been granted to individually.
  userIds: string[];
}

export interface FlagUserOption {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

interface FeatureFlagsListProps {
  flags: AdminFlag[];
  users: FlagUserOption[];
}

function userLabel(u: FlagUserOption): string {
  return u.email ?? u.displayName ?? u.uid;
}

function audienceSummary(flag: AdminFlag): string {
  if (flag.enabled) return "On for everyone";
  const parts: string[] = [];
  if (flag.admins) parts.push("admins");
  if (flag.userIds.length > 0) {
    parts.push(
      `${flag.userIds.length} user${flag.userIds.length === 1 ? "" : "s"}`,
    );
  }
  return parts.length ? `On for ${parts.join(" and ")}` : "Off";
}

function UserAvatar({ user }: { user: FlagUserOption }) {
  return (
    <Avatar src={user.photoURL ?? undefined} sx={{ width: 24, height: 24 }}>
      {userLabel(user).charAt(0).toUpperCase()}
    </Avatar>
  );
}

export default function FeatureFlagsList({
  flags: initialFlags,
  users,
}: FeatureFlagsListProps) {
  const [flags, setFlags] = useState(initialFlags);
  const [error, setError] = useState<string | null>(null);
  const [, startSaving] = useTransition();
  const usersById = new Map(users.map((u) => [u.uid, u]));

  // Optimistic: apply locally, save, and roll back if the save fails.
  const change = (
    key: string,
    update: (f: AdminFlag) => AdminFlag,
    save: () => Promise<{ success: boolean }>,
  ) => {
    const previous = flags;
    setFlags((list) => list.map((f) => (f.key === key ? update(f) : f)));
    setError(null);
    startSaving(async () => {
      const res = await save();
      if (!res.success) {
        setFlags(previous);
        setError("Could not save the change.");
      }
    });
  };

  const setAudience = (
    flag: AdminFlag,
    audience: { enabled?: boolean; admins?: boolean },
  ) =>
    change(
      flag.key,
      (f) => ({ ...f, ...audience }),
      () => setFlagAudience(flag.key, audience),
    );

  const grant = (flag: AdminFlag, userId: string) =>
    change(
      flag.key,
      (f) => ({ ...f, userIds: [...f.userIds, userId] }),
      () => grantFlagToUser(flag.key, userId),
    );

  const revoke = (flag: AdminFlag, userId: string) =>
    change(
      flag.key,
      (f) => ({ ...f, userIds: f.userIds.filter((id) => id !== userId) }),
      () => revokeFlagFromUser(flag.key, userId),
    );

  return (
    <Container maxWidth="md" sx={{ mt: 3, mb: 4 }}>
      <Typography variant="h5" sx={{ mb: 0.5 }}>
        Feature flags
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Changes apply on the user&apos;s next page load. Each environment has
        its own settings.
      </Typography>

      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Stack spacing={2}>
        {flags.map((flag) => {
          const granted = flag.userIds.map(
            (id) =>
              usersById.get(id) ?? {
                uid: id,
                email: null,
                displayName: null,
                photoURL: null,
              },
          );
          const available = users.filter((u) => !flag.userIds.includes(u.uid));

          return (
            <Paper key={flag.key} variant="outlined" sx={{ p: 2 }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ xs: "flex-start", sm: "center" }}
                spacing={1}
              >
                <Box>
                  <Typography
                    variant="subtitle1"
                    sx={{ fontFamily: "monospace", fontWeight: 600 }}
                  >
                    {flag.key}
                  </Typography>
                  {flag.description && (
                    <Typography variant="body2" color="text.secondary">
                      {flag.description}
                    </Typography>
                  )}
                </Box>
                <Chip
                  size="small"
                  label={audienceSummary(flag)}
                  color={flag.enabled ? "success" : "default"}
                  variant={flag.enabled ? "filled" : "outlined"}
                />
              </Stack>

              <Stack direction="row" spacing={3} sx={{ mt: 1.5 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={flag.enabled}
                      onChange={(e) =>
                        setAudience(flag, { enabled: e.target.checked })
                      }
                    />
                  }
                  label="Everyone"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={flag.admins}
                      onChange={(e) =>
                        setAudience(flag, { admins: e.target.checked })
                      }
                    />
                  }
                  label="Admins"
                />
              </Stack>

              <Typography variant="body2" sx={{ mt: 1.5, mb: 1 }}>
                Individual users
                {flag.enabled && (
                  <Typography
                    component="span"
                    variant="caption"
                    color="text.secondary"
                  >
                    {" "}
                    — not needed while it&apos;s on for everyone
                  </Typography>
                )}
              </Typography>

              {granted.length > 0 && (
                <Stack
                  direction="row"
                  spacing={1}
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ mb: 1.5 }}
                >
                  {granted.map((u) => (
                    <Chip
                      key={u.uid}
                      avatar={<UserAvatar user={u} />}
                      label={
                        u.email || u.displayName ? userLabel(u) : `${u.uid} (deleted?)`
                      }
                      onDelete={() => revoke(flag, u.uid)}
                    />
                  ))}
                </Stack>
              )}

              <Autocomplete
                size="small"
                options={available}
                value={null}
                // Reset the input after each pick so several can be added in a row.
                blurOnSelect
                clearOnBlur
                getOptionLabel={userLabel}
                filterOptions={(options, { inputValue }) => {
                  const q = inputValue.trim().toLowerCase();
                  if (!q) return options;
                  return options.filter(
                    (u) =>
                      u.email?.toLowerCase().includes(q) ||
                      u.displayName?.toLowerCase().includes(q) ||
                      u.uid.toLowerCase().startsWith(q),
                  );
                }}
                renderOption={({ key, ...props }, u) => (
                  <li key={key} {...props}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <UserAvatar user={u} />
                      <Box>
                        <Typography variant="body2">{userLabel(u)}</Typography>
                        {u.displayName && u.email && (
                          <Typography variant="caption" color="text.secondary">
                            {u.displayName}
                          </Typography>
                        )}
                      </Box>
                    </Stack>
                  </li>
                )}
                onChange={(_, u) => {
                  if (u) grant(flag, u.uid);
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Add a user by email, name, or UID"
                  />
                )}
                sx={{ maxWidth: 420 }}
              />

              {flag.updatedAt && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 1.5 }}
                >
                  Everyone/Admins last changed{" "}
                  <LocalDateTime value={flag.updatedAt} />
                </Typography>
              )}
            </Paper>
          );
        })}
      </Stack>
    </Container>
  );
}
