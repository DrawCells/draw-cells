import { Container, Paper, Stack, Typography } from "@mui/material";
import React from "react";

// One row of admin_activity_stats: distinct active users on that UTC day, and
// over the rolling 7 / 30 days ending on it.
export interface DailyActivity {
  day: string;
  dau: number;
  wau: number;
  mau: number;
}

interface ActivityStatsProps {
  // Oldest first; the last row is today (UTC).
  stats: DailyActivity[];
}

const TILES: { key: keyof Omit<DailyActivity, "day">; label: string }[] = [
  { key: "dau", label: "Daily active users" },
  { key: "wau", label: "Weekly active users" },
  { key: "mau", label: "Monthly active users" },
];

function StatTile({
  label,
  value,
  previous,
}: {
  label: string;
  value: number;
  previous: number | null;
}) {
  const delta = previous === null ? null : value - previous;

  return (
    <Paper variant="outlined" sx={{ px: 2, py: 1.5, minWidth: 180, flex: 1 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" component="p" sx={{ fontWeight: 600 }}>
        {value.toLocaleString()}
      </Typography>
      {delta !== null && (
        <Typography variant="caption" color="text.secondary">
          {delta > 0 ? `↑ ${delta}` : delta < 0 ? `↓ ${-delta}` : "No change"}{" "}
          vs 7 days ago
        </Typography>
      )}
    </Paper>
  );
}

// Headline DAU / WAU / MAU for today (UTC), each against the same day a week
// earlier. Today's DAU is a partial day, so it grows as the day goes on.
export default function ActivityStats({ stats }: ActivityStatsProps) {
  if (stats.length === 0) return null;

  const today = stats[stats.length - 1];
  const weekAgo = stats.length >= 8 ? stats[stats.length - 8] : null;

  return (
    <Container maxWidth={false} sx={{ mt: 3 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        {TILES.map((t) => (
          <StatTile
            key={t.key}
            label={t.label}
            value={Number(today[t.key])}
            previous={weekAgo ? Number(weekAgo[t.key]) : null}
          />
        ))}
      </Stack>
    </Container>
  );
}
