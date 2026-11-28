import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSessionUser, getAdminUser } from "../../../lib/auth";
import { avatarUrlOf, displayNameOf, listAuthUsers } from "../../../lib/adminUsers";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { FEATURE_FLAGS } from "../../../src/FeatureFlags/flags";
import AdminNav from "../../../src/Admin/components/AdminNav";
import FeatureFlagsList, {
  AdminFlag,
  FlagUserOption,
} from "../../../src/Admin/components/FeatureFlagsList";

export default async function AdminFlagsPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/login");

  const adminUser = await getAdminUser();
  // Signed in but not an admin: don't reveal the page exists.
  if (!adminUser) redirect("/");

  const [flagsRes, grantsRes, authUsers] = await Promise.all([
    supabaseAdmin
      .from("feature_flags")
      .select("key, description, enabled, admins, updated_at"),
    supabaseAdmin
      .from("feature_flag_users")
      .select("flag_key, user_id, created_at")
      .order("created_at"),
    listAuthUsers(),
  ]);
  if (flagsRes.error) throw flagsRes.error;
  if (grantsRes.error) throw grantsRes.error;

  const rows = new Map((flagsRes.data ?? []).map((r) => [r.key as string, r]));

  // Every flag the code knows about, whether or not it has a row yet. Rows for
  // keys the code no longer has are left out: they do nothing.
  const flags: AdminFlag[] = FEATURE_FLAGS.map((key) => {
    const row = rows.get(key);
    return {
      key,
      description: (row?.description as string | undefined) ?? "",
      enabled: Boolean(row?.enabled),
      admins: Boolean(row?.admins),
      updatedAt: (row?.updated_at as string | undefined) ?? null,
      userIds: (grantsRes.data ?? [])
        .filter((g) => g.flag_key === key)
        .map((g) => g.user_id as string),
    };
  });

  const users: FlagUserOption[] = authUsers
    .map((u) => ({
      uid: u.id,
      email: u.email ?? null,
      displayName: displayNameOf(u),
      photoURL: avatarUrlOf(u),
    }))
    .sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));

  return (
    <Suspense>
      <AdminNav />
      <FeatureFlagsList flags={flags} users={users} />
    </Suspense>
  );
}
