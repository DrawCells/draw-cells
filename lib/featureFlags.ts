import { cache } from "react";
import {
  ALL_FLAGS_OFF,
  evaluateFlags,
  FeatureFlag,
  FeatureFlags,
  FlagRow,
} from "../src/FeatureFlags/flags";
import { getSessionUser, isAdminEmail } from "./auth";
import { supabaseAdmin } from "./supabaseAdmin";

type FlagUser = { uid: string; email: string | null } | null;

// Both reads are tiny; do each once per request.
const loadFlagRows = cache(async (): Promise<FlagRow[]> => {
  const { data, error } = await supabaseAdmin
    .from("feature_flags")
    .select("key, enabled, admins");
  if (error) throw error;
  return (data ?? []) as FlagRow[];
});

const loadUserFlagKeys = cache(async (uid: string): Promise<string[]> => {
  const { data, error } = await supabaseAdmin
    .from("feature_flag_users")
    .select("flag_key")
    .eq("user_id", uid);
  if (error) throw error;
  return (data ?? []).map((r) => r.flag_key as string);
});

// Flags as they apply to this user (null when signed out). Fails closed: if
// the tables can't be read, every flag is off, so an unreleased feature never
// leaks because the database hiccuped.
export async function getFeatureFlags(user: FlagUser): Promise<FeatureFlags> {
  try {
    const [rows, userFlagKeys] = await Promise.all([
      loadFlagRows(),
      user ? loadUserFlagKeys(user.uid) : Promise.resolve([]),
    ]);
    return evaluateFlags(rows, userFlagKeys, isAdminEmail(user?.email));
  } catch (error) {
    console.error("Feature flags unavailable; treating all as off", error);
    return ALL_FLAGS_OFF;
  }
}

// Flags for the signed-in user of the current request, for a page to hand to
// the client as a promise without awaiting it. A missing or invalid session
// isn't an error (getSessionUser returns null), and getFeatureFlags fails
// closed. Don't wrap the session read in try/catch: while prerendering,
// Next.js deliberately rejects connection() once the shell is done.
export async function getRequestFeatureFlags(): Promise<FeatureFlags> {
  return getFeatureFlags(await getSessionUser());
}

export async function isFeatureEnabled(
  flag: FeatureFlag,
  user: FlagUser,
): Promise<boolean> {
  return (await getFeatureFlags(user))[flag];
}
