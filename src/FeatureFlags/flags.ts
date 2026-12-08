// Every flag the app knows about. A key here with no row in feature_flags is
// off; the flags dialog on /admin lists these, and granting one to a user
// creates its row.
export const FEATURE_FLAGS = ["ai_agent", "object_toolbar"] as const;
export type FeatureFlag = (typeof FEATURE_FLAGS)[number];
export type FeatureFlags = Record<FeatureFlag, boolean>;

export function isFeatureFlag(key: string): key is FeatureFlag {
  return (FEATURE_FLAGS as readonly string[]).includes(key);
}

// A row of public.feature_flags, as read by lib/featureFlags.ts.
export interface FlagRow {
  key: string;
  enabled: boolean;
  admins: boolean;
}

export const ALL_FLAGS_OFF = Object.fromEntries(
  FEATURE_FLAGS.map((f) => [f, false]),
) as FeatureFlags;

// A flag is on when it's enabled for everyone, when it's on for admins and
// this user is one, or when it's been granted to this user individually
// (userFlagKeys: the flag keys in feature_flag_users for them). No row means
// off.
export function evaluateFlags(
  rows: FlagRow[],
  userFlagKeys: readonly string[],
  isAdmin: boolean,
): FeatureFlags {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const granted = new Set(userFlagKeys);

  const isOn = (key: FeatureFlag): boolean => {
    const row = byKey.get(key);
    if (!row) return false;
    return row.enabled || (row.admins && isAdmin) || granted.has(key);
  };

  return Object.fromEntries(
    FEATURE_FLAGS.map((f) => [f, isOn(f)]),
  ) as FeatureFlags;
}
