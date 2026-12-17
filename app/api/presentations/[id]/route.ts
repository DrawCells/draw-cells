import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getSessionUser } from "../../../../lib/auth";

// Read a presentation by id. Uses the admin client (bypasses RLS) so shared
// "/present" links work for any signed-in viewer, not just the owner — the
// capability is knowing the (unguessable) uuid. Still requires a session, which
// matches the middleware gate on /presentations/*.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { data, error } = await supabaseAdmin
    .from("presentations")
    .select("id, user_id, title, frames, canvas_width, canvas_height")
    .eq("id", id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // The editor teaches its owner how it works until they first put something
  // on a slide (profiles.started_at, set by the save route). A viewer of a
  // shared link never sees it.
  let firstRun = false;
  if (data.user_id === user.uid) {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("started_at")
      .eq("id", user.uid)
      .maybeSingle();
    firstRun = Boolean(profile) && !profile?.started_at;
  }

  return NextResponse.json({
    id: data.id,
    firstRun,
    title: data.title,
    frames: data.frames ?? [],
    canvasWidth: data.canvas_width,
    canvasHeight: data.canvas_height,
  });
}
