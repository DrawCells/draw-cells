"use client";

import Flag from "@mui/icons-material/Flag";
import MoreVert from "@mui/icons-material/MoreVert";
import {
  Avatar,
  Chip,
  IconButton,
  Container,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import React, { useMemo, useState, useTransition } from "react";
import { grantFlagToUser, revokeFlagFromUser } from "../actions";
import LocalDateTime from "./LocalDateTime";
import UserFlagsDialog, { AdminFlagInfo } from "./UserFlagsDialog";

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
  // In ADMIN_EMAILS, so flags with "admins" set are on for them.
  isAdmin: boolean;
}

interface UsersListProps {
  users: AdminUser[];
  // Every flag the app knows about, for the per-user flags dialog.
  flags: AdminFlagInfo[];
  // Flag keys granted individually, by user id.
  grants: Record<string, string[]>;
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

export default function UsersList({
  users,
  flags,
  grants: initialGrants,
}: UsersListProps) {
  const [query, setQuery] = useState("");
  const [grants, setGrants] = useState(initialGrants);
  const [flagsUser, setFlagsUser] = useState<AdminUser | null>(null);
  const [flagsError, setFlagsError] = useState<string | null>(null);
  // The row whose actions menu is open, and the button it hangs from.
  const [menu, setMenu] = useState<{
    anchor: HTMLElement;
    user: AdminUser;
  } | null>(null);
  const [, startSaving] = useTransition();

  const menuGrantCount = menu ? (grants[menu.user.uid] ?? []).length : 0;

  const closeFlags = () => {
    setFlagsUser(null);
    setFlagsError(null);
  };

  // Optimistic: flip the grant locally, save, and roll back if it fails.
  const toggleFlag = (userId: string, flagKey: string, on: boolean) => {
    const previous = grants[userId] ?? [];
    const next = on
      ? [...previous.filter((k) => k !== flagKey), flagKey]
      : previous.filter((k) => k !== flagKey);
    setGrants((g) => ({ ...g, [userId]: next }));
    setFlagsError(null);
    startSaving(async () => {
      const res = on
        ? await grantFlagToUser(flagKey, userId)
        : await revokeFlagFromUser(flagKey, userId);
      if (!res.success) {
        setGrants((g) => ({ ...g, [userId]: previous }));
        setFlagsError("Could not save the change.");
      }
    });
  };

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
              <TableCell align="right">Actions</TableCell>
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
                <TableCell align="right">
                  <Tooltip title="Actions">
                    <IconButton
                      size="small"
                      aria-label={`Actions for ${u.email ?? u.uid}`}
                      aria-haspopup="menu"
                      aria-expanded={menu?.user.uid === u.uid}
                      onClick={(e) =>
                        setMenu({ anchor: e.currentTarget, user: u })
                      }
                    >
                      <MoreVert fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={9}>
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

      <Menu
        anchorEl={menu?.anchor}
        open={menu !== null}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem
          onClick={() => {
            if (menu) setFlagsUser(menu.user);
            setMenu(null);
          }}
        >
          <ListItemIcon>
            <Flag fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Edit feature flags"
            secondary={
              menuGrantCount > 0
                ? `${menuGrantCount} granted to this user`
                : undefined
            }
          />
        </MenuItem>
      </Menu>

      <UserFlagsDialog
        user={flagsUser}
        flags={flags}
        grantedKeys={flagsUser ? (grants[flagsUser.uid] ?? []) : []}
        error={flagsError}
        onToggle={(flagKey, on) => {
          if (flagsUser) toggleFlag(flagsUser.uid, flagKey, on);
        }}
        onDismissError={() => setFlagsError(null)}
        onClose={closeFlags}
      />
    </Container>
  );
}
