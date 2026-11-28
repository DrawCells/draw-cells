import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "../../../../../lib/auth";
import {
  deletePreview,
  MAX_PREVIEW_BYTES,
  ownsPreviewKey,
  previewKeyFor,
  uploadPreview,
} from "../../../../../lib/presentationPreviews";
import { createSupabaseServerClient } from "../../../../../lib/supabaseServer";

// Stores a presentation's preview (the home page card image) in S3 and its
// key on the row. The editor calls this after a successful save, when the
// first frame has changed; it's separate from the save so a failed upload
// never holds up saving the frames.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const match =
    typeof body?.image === "string"
      ? /^data:image\/jpeg;base64,(.+)$/.exec(body.image)
      : null;
  const bytes = match ? Buffer.from(match[1], "base64") : null;
  if (!bytes || bytes.length === 0) {
    return NextResponse.json(
      { error: "image must be a JPEG data URL" },
      { status: 400 },
    );
  }
  if (bytes.length > MAX_PREVIEW_BYTES) {
    return NextResponse.json({ error: "Image too large" }, { status: 413 });
  }

  // The RLS-scoped client only sees the user's own presentations, so this is
  // also the ownership check.
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from("presentations")
    .select("id, preview_key")
    .eq("id", id)
    .maybeSingle();
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const key = previewKeyFor(id, bytes);
  if (row.preview_key === key) {
    return NextResponse.json({ success: true });
  }

  try {
    await uploadPreview(key, bytes);
    const { data: updated, error } = await supabase
      .from("presentations")
      // The inline preview from before previews moved to S3 isn't needed
      // once there's a key.
      .update({ preview_key: key, preview_image: null })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (!updated?.length) {
      // Deleted in the meantime.
      await deletePreview(key);
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  } catch (error) {
    console.error("Failed to store presentation preview", error);
    return NextResponse.json(
      { error: "Failed to store preview" },
      { status: 500 },
    );
  }

  if (row.preview_key && ownsPreviewKey(id, row.preview_key)) {
    await deletePreview(row.preview_key);
  }
  return NextResponse.json({ success: true });
}
