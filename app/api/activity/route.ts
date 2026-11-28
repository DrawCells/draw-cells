import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabaseServer";

// Activity heartbeat from useActivityHeartbeat. record_activity() takes the
// user from the session JWT and the time from the database clock, and is a
// no-op for anonymous callers. See the user_activity_days migration.
export async function POST() {
  // Signed-out visitors ping too (the hook can't tell); skip the database call
  // when there's no Supabase session cookie at all.
  const cookieStore = await cookies();
  const hasSession = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  if (!hasSession) return new NextResponse(null, { status: 204 });

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("record_activity");
  if (error) {
    // Tracking is best-effort; never surface it to the user.
    console.error("record_activity failed", error);
  }

  return new NextResponse(null, { status: 204 });
}
