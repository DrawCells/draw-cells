"use client";

import {
  Avatar,
  Chip,
  Container,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import React, { useMemo, useState } from "react";
import LocalDateTime from "./LocalDateTime";

export interface AdminUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  disabled: boolean;
  emailVerified: boolean;
  providerIds: string[];
  creationTime: string | null;
  lastSignInTime: string | null;
  // From user_activity_days (app pings), or the sign-in time if later.
  lastActiveTime: string | null;
  activeDays30d: number;
  // Approximate time in the app over the last 30 days.
  activeSeconds30d: number;
}

interface UsersListProps {
  users: AdminUser[];
}

// Timestamps arrive as ISO 8601 strings; parse for sorting, treating
// unknown values as oldest.
function toMillis(value: string | null): number {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

// "2h 15m", "40m", "<1m"; "—" for users with no tracked time.
function formatDuration(seconds: number): string {
  if (seconds <= 0) return "—";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return "<1m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export default function UsersList({ users }: UsersListProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? users.filter(
          (u) =>
            u.email?.toLowerCase().includes(q) ||
            u.displayName?.toLowerCase().includes(q) ||
            u.uid.toLowerCase().includes(q),
        )
      : users;
    // Most recently active first.
    return [...list].sort(
      (a, b) => toMillis(b.lastActiveTime) - toMillis(a.lastActiveTime),
    );
  }, [users, query]);

  return (
    <Container maxWidth={false} sx={{ mt: 3, mb: 4 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        sx={{ mb: 2 }}
      >
        <Typography variant="h5">
          Users{" "}
          <Typography component="span" variant="h6" color="GrayText">
            ({users.length})
          </Typography>
        </Typography>
        <TextField
          size="small"
          placeholder="Search email, name, or UID"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{ minWidth: 280 }}
        />
      </Stack>

      <TableContainer component={Paper}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>User</TableCell>
              <TableCell>Providers</TableCell>
              <TableCell>Created</TableCell>
              <TableCell>Last active</TableCell>
              <TableCell align="right">Days active (30d)</TableCell>
              <TableCell align="right">Time in app (30d)</TableCell>
              <TableCell>Last signed in</TableCell>
              <TableCell>User UID</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((u) => (
              <TableRow key={u.uid} hover>
                <TableCell>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Avatar
                      src={u.photoURL ?? undefined}
                      sx={{ width: 32, height: 32 }}
                    >
                      {(u.displayName || u.email || "?")
                        .charAt(0)
                        .toUpperCase()}
                    </Avatar>
                    <Stack>
                      <Typography variant="body2">
                        {u.displayName || "—"}
                      </Typography>
                      <Stack
                        direction="row"
                        spacing={0.5}
                        alignItems="center"
                      >
                        <Typography variant="caption" color="GrayText">
                          {u.email || "no email"}
                        </Typography>
                        {u.disabled && (
                          <Chip label="disabled" size="small" color="error" />
                        )}
                      </Stack>
                    </Stack>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.5} flexWrap="wrap">
                    {u.providerIds.length > 0 ? (
                      u.providerIds.map((p) => (
                        <Chip
                          key={p}
                          label={p.replace(".com", "")}
                          size="small"
                          variant="outlined"
                        />
                      ))
                    ) : (
                      <Typography variant="caption" color="GrayText">
                        —
                      </Typography>
                    )}
                  </Stack>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    <LocalDateTime value={u.creationTime} />
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    <LocalDateTime value={u.lastActiveTime} />
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="body2">
                    {u.activeDays30d || "—"}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="body2">
                    {formatDuration(u.activeSeconds30d)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    <LocalDateTime value={u.lastSignInTime} />
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="caption" color="GrayText">
                    {u.uid}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={8}>
                  <Typography
                    variant="body2"
                    color="GrayText"
                    align="center"
                    sx={{ py: 3 }}
                  >
                    No users match your search.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
}
