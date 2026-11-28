import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSessionUser, getAdminUser } from "../../lib/auth";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import UsersList, { AdminUser } from "../../src/Admin/components/UsersList";
import AdminNav from "../../src/Admin/components/AdminNav";
import ActivityStats, {
  DailyActivity,
} from "../../src/Admin/components/ActivityStats";

const PER_PAGE = 1000;
// Enough history for a week-over-week comparison on the stats tiles.
const STATS_DAYS = 8;

function displayNameOf(meta: Record<string, unknown>): string | null {
  const first = meta.first_name as string | undefined;
  const last = meta.last_name as string | undefined;
  if (first && last) return `${first} ${last}`;
  return (meta.full_name as string) || (meta.name as string) || null;
}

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

// Supabase caps a page at 1000 users; page through them all so the list matches
// what the Supabase dashboard shows.
async function listAllUsers(): Promise<AdminUser[]> {
  const users: AdminUser[] = [];
  const activity = await listActivity();

  for (let page = 1; ; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: PER_PAGE,
    });
    if (error) throw error;

    for (const u of data.users) {
      const act = activity.get(u.id);
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      // app_metadata.providers is the aggregated list; fall back to identities
      // for users created before it was populated (e.g. the migration import).
      const providerIds =
        (u.app_metadata?.providers as string[] | undefined) ??
        u.identities?.map((i) => i.provider) ??
        [];

      users.push({
        uid: u.id,
        email: u.email ?? null,
        displayName: displayNameOf(meta),
        photoURL:
          (meta.avatar_url as string) ?? (meta.picture as string) ?? null,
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
      });
    }

    if (data.users.length < PER_PAGE) break;
  }

  return users;
}

export default async function AdminPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/login");

  const adminUser = await getAdminUser();
  // Signed in but not an admin: don't reveal the page exists.
  if (!adminUser) redirect("/");

  const [users, stats] = await Promise.all([
    listAllUsers(),
    listActivityStats(),
  ]);

  return (
    <Suspense>
      <AdminNav />
      <ActivityStats stats={stats} />
      <UsersList users={users} />
    </Suspense>
  );
}
