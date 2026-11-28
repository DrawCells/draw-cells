// Every flag the app knows about. A key here with no row in feature_flags is
// off, so adding a flag is: add it here, then insert its row in each project
// (see the feature_flags migration).
export const FEATURE_FLAGS = ["ai_agent"] as const;
export type FeatureFlag = (typeof FEATURE_FLAGS)[number];
export type FeatureFlags = Record<FeatureFlag, boolean>;

// A row of public.feature_flags, as read by lib/featureFlags.ts.
export interface FlagRow {
  key: string;
  enabled: boolean;
  admins: boolean;
  allowed_emails: string[];
}

export const ALL_FLAGS_OFF = Object.fromEntries(
  FEATURE_FLAGS.map((f) => [f, false]),
) as FeatureFlags;

// A flag is on when it's enabled for everyone, when it's on for admins and
// this user is one, or when this user's email is allow-listed. No row, or no
// signed-in user (for anything but enabled), means off.
export function evaluateFlags(
  rows: FlagRow[],
  email: string | null,
  isAdmin: boolean,
): FeatureFlags {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const lower = email?.trim().toLowerCase() ?? null;

  const isOn = (row: FlagRow | undefined): boolean => {
    if (!row) return false;
    if (row.enabled) return true;
    if (!lower) return false;
    if (row.admins && isAdmin) return true;
    return row.allowed_emails.some((e) => e.trim().toLowerCase() === lower);
  };

  return Object.fromEntries(
    FEATURE_FLAGS.map((f) => [f, isOn(byKey.get(f))]),
  ) as FeatureFlags;
}
