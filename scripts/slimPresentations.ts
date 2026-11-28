/**
 * One-off: shrinks stored presentations now that frame thumbnails aren't
 * saved with the frames and the presentation preview is small.
 *
 * - Removes `preview` from every frame in `frames`. The editor rebuilds frame
 *   thumbnails on load, and these base64 PNGs were ~99% of the column.
 * - Re-encodes `preview_image` (the home page thumbnail) as a 640px-wide
 *   JPEG, matching what the editor now saves.
 *
 *   npm run slim:presentations            # dry run: report only
 *   npm run slim:presentations -- --apply # write the changes
 *
 * Runs against the project in .env.local (NEXT_PUBLIC_SUPABASE_URL and
 * SUPABASE_SECRET_KEY). Safe to re-run: rows already slim are skipped. A row
 * edited while the script runs is skipped rather than overwritten (the write
 * is conditional on updated_at); run it again to pick it up.
 */
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import sharp from "sharp";

dotenv.config({ path: ".env.local" });

// Keep in step with PRESENTATION_PREVIEW_WIDTH and _QUALITY in src/helpers.ts.
const THUMBNAIL_WIDTH = 640;
const JPEG_QUALITY = 80;

const apply = process.argv.includes("--apply");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set.");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

const DATA_URL = /^data:image\/[a-z+]+;base64,/;

async function shrinkPreview(preview: string): Promise<string | null> {
  if (!DATA_URL.test(preview)) return null; // not a data URL: leave it
  const input = Buffer.from(preview.replace(DATA_URL, ""), "base64");
  const image = sharp(input);
  const { width } = await image.metadata();
  if (preview.startsWith("data:image/jpeg") && (width ?? 0) <= THUMBNAIL_WIDTH) {
    return null; // already a thumbnail
  }
  const out = await image
    // Frames have a white backdrop; flatten anything transparent onto white.
    .flatten({ background: "#ffffff" })
    .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

const kb = (n: number) => `${Math.round(n / 1000)} KB`;

async function run() {
  console.log(`${apply ? "APPLYING" : "Dry run"} against ${url}\n`);

  const { data: ids, error } = await supabase
    .from("presentations")
    .select("id")
    .order("created_at");
  if (error) throw error;

  let before = 0;
  let after = 0;
  let changed = 0;
  let skipped = 0;

  // One row at a time: some are several MB.
  for (const { id } of ids ?? []) {
    const { data: row, error: readError } = await supabase
      .from("presentations")
      .select("id, frames, preview_image, updated_at")
      .eq("id", id)
      .single();
    if (readError) throw readError;

    const frames: any[] = Array.isArray(row.frames) ? row.frames : [];
    const hadFramePreviews = frames.some((f) => f && "preview" in f);
    const slimFrames = frames.map((f) => {
      if (!f || typeof f !== "object") return f;
      const { preview, ...rest } = f;
      return rest;
    });
    const newPreview = row.preview_image
      ? await shrinkPreview(row.preview_image)
      : null;

    const sizeBefore =
      JSON.stringify(row.frames).length + (row.preview_image?.length ?? 0);
    const sizeAfter =
      JSON.stringify(slimFrames).length +
      (newPreview ?? row.preview_image ?? "").length;
    before += sizeBefore;
    after += sizeAfter;

    if (!hadFramePreviews && !newPreview) continue;
    changed++;
    console.log(`${id}: ${kb(sizeBefore)} -> ${kb(sizeAfter)}`);

    if (!apply) continue;
    const update: Record<string, unknown> = { frames: slimFrames };
    if (newPreview) update.preview_image = newPreview;
    const { data: written, error: writeError } = await supabase
      .from("presentations")
      .update(update)
      .eq("id", id)
      .eq("updated_at", row.updated_at)
      .select("id");
    if (writeError) throw writeError;
    if (!written?.length) {
      skipped++;
      console.log(`  skipped: edited while the script ran`);
    }
  }

  console.log(
    `\n${ids?.length ?? 0} presentations, ${changed} to slim. ` +
      `Total ${kb(before)} -> ${kb(after)}.`,
  );
  if (apply && skipped) {
    console.log(`${skipped} skipped because they changed; run again.`);
  }
  if (!apply && changed) console.log("Dry run: re-run with --apply to write.");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
