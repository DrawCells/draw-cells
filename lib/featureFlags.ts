import { cache } from "react";
import {
  ALL_FLAGS_OFF,
  evaluateFlags,
  FeatureFlag,
  FeatureFlags,
  FlagRow,
} from "../src/FeatureFlags/flags";
import { isAdminEmail } from "./auth";
import { supabaseAdmin } from "./supabaseAdmin";

// The table is a handful of rows; read it once per request.
const loadFlagRows = cache(async (): Promise<FlagRow[]> => {
  const { data, error } = await supabaseAdmin
    .from("feature_flags")
    .select("key, enabled, admins, allowed_emails");
  if (error) throw error;
  return (data ?? []) as FlagRow[];
});

// Flags as they apply to this user (null when signed out). Fails closed: if
// the table can't be read, every flag is off, so an unreleased feature never
// leaks because the database hiccuped.
export async function getFeatureFlags(
  user: { email: string | null } | null,
): Promise<FeatureFlags> {
  let rows: FlagRow[];
  try {
    rows = await loadFlagRows();
  } catch (error) {
    console.error("Feature flags unavailable; treating all as off", error);
    return ALL_FLAGS_OFF;
  }

  const email = user?.email ?? null;
  return evaluateFlags(rows, email, isAdminEmail(email));
}

export async function isFeatureEnabled(
  flag: FeatureFlag,
  user: { email: string | null } | null,
): Promise<boolean> {
  return (await getFeatureFlags(user))[flag];
}
