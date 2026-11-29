/**
 * One-off: slims stored presentations now that frame thumbnails aren't saved
 * with the frames and presentation previews live in S3.
 *
 * - Removes `preview` from every frame in `frames`. The editor rebuilds frame
 *   thumbnails on load, and these base64 PNGs were ~99% of the column.
 * - Moves `preview_image` (the home page card image, an inline data URL) to
 *   S3 as a 1280px JPEG, matching what the editor now uploads, and stores its
 *   key in `preview_key`. See lib/presentationPreviews.ts.
 *
 *   npm run slim:presentations            # dry run: report only
 *   npm run slim:presentations -- --apply # upload and write the changes
 *   npm run slim:presentations -- --env-file .env [--apply]
 *
 * Runs against the Supabase project in the env file (NEXT_PUBLIC_SUPABASE_URL,
 * SUPABASE_SECRET_KEY) and the S3 bucket in it (AWS_*). The env file is
 * .env.local unless --env-file names another one. Needs the
 * preview_key migration applied first. Safe to re-run: rows already slim are
 * skipped. A row edited while the script runs is skipped rather than
 * overwritten (the write is conditional on updated_at); run it again to pick
 * it up.
 */
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import path from "path";
import sharp from "sharp";

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const envFile = argValue("--env-file") ?? ".env.local";
// override: the env file decides the target, not whatever the shell exported.
const loaded = dotenv.config({ path: path.resolve(envFile), override: true });
if (loaded.error) {
  console.error(`Couldn't read ${envFile}: ${loaded.error.message}`);
  process.exit(1);
}

// Keep in step with PRESENTATION_PREVIEW_WIDTH and _QUALITY in src/helpers.ts.
const PREVIEW_WIDTH = 1280;
const JPEG_QUALITY = 85;

const apply = process.argv.includes("--apply");

const DATA_URL = /^data:image\/[a-z+]+;base64,/;

async function toPreviewJpeg(dataUrl: string): Promise<Buffer> {
  const input = Buffer.from(dataUrl.replace(DATA_URL, ""), "base64");
  return sharp(input)
    // Frames have a white backdrop; flatten anything transparent onto white.
    .flatten({ background: "#ffffff" })
    .resize({ width: PREVIEW_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
}

const kb = (n: number) => `${Math.round(n / 1000)} KB`;

async function run() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set.");
  }
  if (!process.env.AWS_S3_BUCKET_NAME) {
    throw new Error("AWS_S3_BUCKET_NAME (and the other AWS_* vars) must be set.");
  }
  // Imported after dotenv has run: lib/s3 reads its env when it loads.
  const { previewKeyFor, uploadPreview } = await import(
    "../lib/presentationPreviews"
  );
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  console.log(
    `${apply ? "APPLYING" : "Dry run"} against ${url} (from ${envFile}),` +
      ` bucket ${process.env.AWS_S3_BUCKET_NAME}\n`,
  );

  const { data: ids, error } = await supabase
    .from("presentations")
    .select("id")
    .order("created_at");
  if (error) throw error;

  let rowBytesBefore = 0;
  let rowBytesAfter = 0;
  let previewBytes = 0;
  let changed = 0;
  let moved = 0;
  let skipped = 0;

  // One row at a time: some are several MB.
  for (const { id } of ids ?? []) {
    const { data: row, error: readError } = await supabase
      .from("presentations")
      .select("id, frames, preview_image, preview_key, updated_at")
      .eq("id", id)
      .single();
    if (readError) throw readError;

    const frames: any[] = Array.isArray(row.frames) ? row.frames : [];
    const hadFramePreviews = frames.some(
      (f) => f && typeof f === "object" && "preview" in f,
    );
    const slimFrames = frames.map((f) => {
      if (!f || typeof f !== "object") return f;
      const { preview, ...rest } = f;
      return rest;
    });

    // A data URL with no key yet moves to S3. With a key already set, the
    // inline copy is just dropped.
    const inline: string | null = row.preview_image;
    const toMove = !row.preview_key && !!inline && DATA_URL.test(inline);
    const jpeg = toMove ? await toPreviewJpeg(inline!) : null;
    const dropInline = !!inline && (!!jpeg || !!row.preview_key);

    const before = JSON.stringify(row.frames).length + (inline?.length ?? 0);
    const after =
      JSON.stringify(slimFrames).length + (dropInline ? 0 : inline?.length ?? 0);
    rowBytesBefore += before;
    rowBytesAfter += after;
    if (jpeg) previewBytes += jpeg.length;

    if (!hadFramePreviews && !dropInline) continue;
    changed++;
    if (jpeg) moved++;
    console.log(
      `${id}: row ${kb(before)} -> ${kb(after)}` +
        (jpeg ? `, preview to S3 (${kb(jpeg.length)})` : ""),
    );

    if (!apply) continue;
    const update: Record<string, unknown> = { frames: slimFrames };
    if (jpeg) {
      const previewKey = previewKeyFor(id, jpeg);
      await uploadPreview(previewKey, jpeg);
      update.preview_key = previewKey;
    }
    if (dropInline) update.preview_image = null;

    const { data: written, error: writeError } = await supabase
      .from("presentations")
      .update(update)
      .eq("id", id)
      .eq("updated_at", row.updated_at)
      .select("id");
    if (writeError) throw writeError;
    if (!written?.length) {
      // An uploaded preview is content-addressed, so the re-run reuses it.
      skipped++;
      console.log(`  skipped: edited while the script ran`);
    }
  }

  console.log(
    `\n${ids?.length ?? 0} presentations, ${changed} to slim, ${moved} previews to move to S3.` +
      `\nDatabase: ${kb(rowBytesBefore)} -> ${kb(rowBytesAfter)}.` +
      ` S3: ${kb(previewBytes)} of previews.`,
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
