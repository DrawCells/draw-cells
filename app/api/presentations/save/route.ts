import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "../../../../lib/auth";
import { createSupabaseServerClient } from "../../../../lib/supabaseServer";
import { frameHasContent } from "../../../../src/Frames/background";

// Status codes matter here: the editor retries 5xx, asks the user to sign in
// on 401, and reports anything else as a save that won't go through (see
// src/Canvas/autosave.ts). Never answer success for a save that didn't happen.
export async function POST(req: NextRequest) {
  // Checked explicitly: without a session, RLS would quietly match no rows
  // and the update would "succeed" without saving anything.
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  // The presentation preview has its own route ([id]/preview), which stores
  // it in S3. A previewImage sent by an editor from before that is ignored.
  const { presentationId, frames } = body ?? {};

  if (!presentationId || !frames) {
    return NextResponse.json(
      { error: "presentationId and frames are required" },
      { status: 400 },
    );
  }

  // Authenticated client — RLS ensures only the owner can update this row.
  const supabase = await createSupabaseServerClient();

  try {
    // Defense-in-depth guard against the empty-state-overwrite bug: refuse to
    // replace an existing multi-frame presentation with a single empty frame.
    // This can only be a stray save fired before the client finished loading.
    const isEmptyFrame = (f: any) => !f?.sprites || f.sprites.length === 0;
    const incomingIsEmpty =
      Array.isArray(frames) &&
      frames.length <= 1 &&
      frames.every(isEmptyFrame);

    if (incomingIsEmpty) {
      const { data: existing } = await supabase
        .from("presentations")
        .select("frames")
        .eq("id", presentationId)
        .single();
      const existingFrames = existing?.frames;
      const existingHasContent =
        Array.isArray(existingFrames) &&
        (existingFrames.length > 1 ||
          existingFrames.some((f: any) => !isEmptyFrame(f)));

      if (existingHasContent) {
        console.warn(
          `Blocked empty-frame overwrite for presentation ${presentationId} ` +
            `(existing frames: ${existingFrames.length})`,
        );
        return NextResponse.json(
          { error: "Refusing to overwrite existing frames with empty state" },
          { status: 409 },
        );
      }
    }

    const update = { frames };

    // Ask for the updated row back: RLS filters an update to rows the user
    // owns, so zero rows means not found or not theirs, not an error.
    const { data: updated, error } = await supabase
      .from("presentations")
      .update(update)
      .eq("id", presentationId)
      .select("id");

    if (error) throw error;
    if (!updated?.length) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // The first save with something on a slide marks the user as started,
    // which ends the editor's first-run teaching for good. Only matches while
    // it's unset; a failure here doesn't fail the save.
    if (Array.isArray(frames) && frames.some((f: any) => f && frameHasContent(f))) {
      const { error: startedError } = await supabase
        .from("profiles")
        .update({ started_at: new Date().toISOString() })
        .eq("id", user.uid)
        .is("started_at", null);
      if (startedError) console.error("Failed to mark the user as started", startedError);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to save presentation", error);
    return NextResponse.json(
      { error: "Failed to save presentation" },
      { status: 500 },
    );
  }
}
