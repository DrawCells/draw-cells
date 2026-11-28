"use server";

import { getAdminUser } from "../../lib/auth";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { FEEDBACK_STATUSES, FeedbackStatus } from "../Feedback/types";
import { isFeatureFlag } from "../FeatureFlags/flags";

// The feedback table is RLS deny-all, so these go through the secret-key
// client — the admin check here is the only thing guarding them.
export async function updateFeedback(
  id: string,
  changes: { status?: FeedbackStatus; adminNotes?: string },
) {
  const admin = await getAdminUser();
  if (!admin) return { success: false };

  const update: Record<string, string | null> = {};
  if (changes.status !== undefined) {
    if (!FEEDBACK_STATUSES.includes(changes.status)) return { success: false };
    update.status = changes.status;
  }
  if (changes.adminNotes !== undefined) {
    update.admin_notes = changes.adminNotes.trim() || null;
  }
  if (Object.keys(update).length === 0) return { success: true };

  const { error } = await supabaseAdmin.from("feedback").update(update).eq("id", id);
  if (error) {
    console.error("Failed to update feedback", error);
    return { success: false };
  }
  return { success: true };
}

// ---------------------------------------------------------------------------
// Feature flags (/admin/flags). The flag tables are server-only, so as above
// the admin check is the only guard. Only keys the app knows (FEATURE_FLAGS)
// are accepted; a flag's row is created on its first change.
// ---------------------------------------------------------------------------

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function setFlagAudience(
  key: string,
  changes: { enabled?: boolean; admins?: boolean },
) {
  const admin = await getAdminUser();
  if (!admin || !isFeatureFlag(key)) return { success: false };

  const update: { enabled?: boolean; admins?: boolean } = {};
  if (typeof changes.enabled === "boolean") update.enabled = changes.enabled;
  if (typeof changes.admins === "boolean") update.admins = changes.admins;
  if (Object.keys(update).length === 0) return { success: true };

  // Upsert so a flag without a row yet gets one; on conflict only the given
  // columns change.
  const { error } = await supabaseAdmin
    .from("feature_flags")
    .upsert({ key, ...update }, { onConflict: "key" });
  if (error) {
    console.error("Failed to update feature flag", error);
    return { success: false };
  }
  return { success: true };
}

export async function grantFlagToUser(key: string, userId: string) {
  const admin = await getAdminUser();
  if (!admin || !isFeatureFlag(key) || !UUID_RE.test(userId)) {
    return { success: false };
  }

  // The grant references the flag row, so make sure it exists (as off).
  const { error: flagError } = await supabaseAdmin
    .from("feature_flags")
    .upsert({ key }, { onConflict: "key", ignoreDuplicates: true });
  if (flagError) {
    console.error("Failed to create feature flag", flagError);
    return { success: false };
  }

  const { error } = await supabaseAdmin
    .from("feature_flag_users")
    .upsert(
      { flag_key: key, user_id: userId, created_by: admin.uid },
      { onConflict: "flag_key,user_id", ignoreDuplicates: true },
    );
  if (error) {
    console.error("Failed to grant feature flag", error);
    return { success: false };
  }
  return { success: true };
}

export async function revokeFlagFromUser(key: string, userId: string) {
  const admin = await getAdminUser();
  if (!admin || !isFeatureFlag(key) || !UUID_RE.test(userId)) {
    return { success: false };
  }

  const { error } = await supabaseAdmin
    .from("feature_flag_users")
    .delete()
    .eq("flag_key", key)
    .eq("user_id", userId);
  if (error) {
    console.error("Failed to revoke feature flag", error);
    return { success: false };
  }
  return { success: true };
}
