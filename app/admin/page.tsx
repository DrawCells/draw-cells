import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSessionUser, getAdminUser, isAdminEmail } from "../../lib/auth";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { avatarUrlOf, displayNameOf, listAuthUsers } from "../../lib/adminUsers";
import UsersList, { AdminUser } from "../../src/Admin/components/UsersList";
import AdminNav from "../../src/Admin/components/AdminNav";
import ActivityStats, {
  DailyActivity,
} from "../../src/Admin/components/ActivityStats";
import { AdminFlagInfo } from "../../src/Admin/components/UserFlagsDialog";
import { FEATURE_FLAGS } from "../../src/FeatureFlags/flags";

const PER_PAGE = 1000;
// Enough history for a week-over-week comparison on the stats tiles.
const STATS_DAYS = 8;

interface UserActivity {
  user_id: string;
  last_active_at: string;
  active_days_30d: number;
  active_seconds_30d: number;
}

// Per-user activity from user_activity_days, keyed by user id.
async function listActivity(): Promise<Map<string, UserActivity>> {
  const activity = new Map<string, UserActivity>();

  // The Data API caps a response at 1000 rows, same as listUsers.
  for (let from = 0; ; from += PER_PAGE) {
    const { data, error } = await supabaseAdmin
      .rpc("admin_users_activity")
      .order("user_id")
      .range(from, from + PER_PAGE - 1);
    if (error) throw error;

    const rows = (data ?? []) as UserActivity[];
    for (const row of rows) activity.set(row.user_id, row);

    if (rows.length < PER_PAGE) break;
  }

  return activity;
}

// DAU / WAU / MAU per day for the last STATS_DAYS days, oldest first.
async function listActivityStats(): Promise<DailyActivity[]> {
  const { data, error } = await supabaseAdmin.rpc("admin_activity_stats", {
    p_days: STATS_DAYS,
  });
  if (error) throw error;
  return (data ?? []) as DailyActivity[];
}

// The later of two ISO timestamps, either of which may be missing.
function latest(a: string | null, b: string | null): string | null {
  if (!a || !b) return a ?? b;
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}

async function listAllUsers(): Promise<AdminUser[]> {
  const [authUsers, activity] = await Promise.all([
    listAuthUsers(),
    listActivity(),
  ]);

  return authUsers.map((u) => {
    const act = activity.get(u.id);
    // app_metadata.providers is the aggregated list; fall back to identities
    // for users created before it was populated (e.g. the migration import).
    const providerIds =
      (u.app_metadata?.providers as string[] | undefined) ??
      u.identities?.map((i) => i.provider) ??
      [];

    return {
      uid: u.id,
      email: u.email ?? null,
      displayName: displayNameOf(u),
      photoURL: avatarUrlOf(u),
      // Supabase bans rather than disables; treat a future ban as disabled.
      disabled: Boolean(
        u.banned_until && new Date(u.banned_until).getTime() > Date.now(),
      ),
      emailVerified: Boolean(u.email_confirmed_at),
      providerIds,
      creationTime: u.created_at ?? null,
      lastSignInTime: u.last_sign_in_at ?? null,
      // A sign-in always comes with a ping, but take the later of the two
      // in case the ping didn't land.
      lastActiveTime: latest(
        act?.last_active_at ?? null,
        u.last_sign_in_at ?? null,
      ),
      activeDays30d: Number(act?.active_days_30d ?? 0),
      activeSeconds30d: Number(act?.active_seconds_30d ?? 0),
      isAdmin: isAdminEmail(u.email),
    };
  });
}

// Every flag the code knows about, with its feature_flags row (or defaults if
// it has none yet), and the per-user grants keyed by user id. If the flag
// tables can't be read (e.g. the migration isn't applied yet), returns no
// flags so the users list still loads and the dialog says so.
async function listFlags(): Promise<{
  flags: AdminFlagInfo[];
  grants: Record<string, string[]>;
}> {
  const [flagsRes, grantsRes] = await Promise.all([
    supabaseAdmin.from("feature_flags").select("key, description, enabled, admins"),
    supabaseAdmin.from("feature_flag_users").select("flag_key, user_id"),
  ]);
  const error = flagsRes.error ?? grantsRes.error;
  if (error) {
    console.error("Feature flags unavailable on the admin page", error);
    return { flags: [], grants: {} };
  }

  const rows = new Map((flagsRes.data ?? []).map((r) => [r.key as string, r]));
  const flags = FEATURE_FLAGS.map((key) => {
    const row = rows.get(key);
    return {
      key,
      description: (row?.description as string | undefined) ?? "",
      enabled: Boolean(row?.enabled),
      admins: Boolean(row?.admins),
    };
  });

  const grants: Record<string, string[]> = {};
  for (const g of grantsRes.data ?? []) {
    (grants[g.user_id as string] ??= []).push(g.flag_key as string);
  }
  return { flags, grants };
}

// Reads the session before rendering anything, so there is no static shell
// to prerender: render the whole page per request, as before Cache
// Components. app/page.tsx shows the streaming alternative.
export const instant = false;

export default async function AdminPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/login");

  const adminUser = await getAdminUser();
  // Signed in but not an admin: don't reveal the page exists.
  if (!adminUser) redirect("/");

  const [users, stats, { flags, grants }] = await Promise.all([
    listAllUsers(),
    listActivityStats(),
    listFlags(),
  ]);

  return (
    <Suspense>
      <AdminNav />
      <ActivityStats stats={stats} />
      <UsersList users={users} flags={flags} grants={grants} />
    </Suspense>
  );
}
