import { connection } from "next/server";
import { cache } from "react";
import { createSupabaseServerClient } from "./supabaseServer";

// The signed-in user, from the session cookie.
//
// getClaims() verifies the access token's signature locally against the
// project's public signing key (fetched once, cached by the library for 10
// minutes), so it costs no request to Supabase Auth, where getUser() costs a
// round trip every time. The trade-off: a session ended on the server (sign
// out everywhere, a banned user) stays valid here until its access token
// expires, an hour at most. Projects still on a legacy shared-secret key fall
// back to getUser() inside getClaims(), so they stay correct, just not faster.
//
// cache() makes repeated calls within one render (getSessionUser, then
// getAdminUser) share a single lookup.
//
// connection(): validating the session compares the token's expiry with the
// clock (supabase-js calls Date.now()), which Cache Components forbids before
// a real request arrives, e.g. while prefetching a page per session. Waiting
// for the request also makes everything after a session read (date ranges,
// signed URLs) request-time. In route handlers and server actions, which
// always run per request, it resolves at once.
export const getSessionUser = cache(async () => {
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const meta = claims.user_metadata ?? {};
  const displayName =
    meta.first_name && meta.last_name
      ? `${meta.first_name} ${meta.last_name}`
      : meta.full_name || meta.name || null;

  return {
    uid: claims.sub,
    email: claims.email ?? null,
    displayName,
  };
});

// Comma-separated allowlist of admin emails, e.g. "a@x.com, b@y.com".
function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.toLowerCase());
}

// Returns the current session user only if they are an admin, otherwise null.
export async function getAdminUser() {
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email)) return null;
  return user;
}
