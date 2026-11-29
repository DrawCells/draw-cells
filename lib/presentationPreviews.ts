import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHash } from "crypto";
import { s3, S3_BUCKET } from "./s3";

// Presentation previews (the home page card images) live in S3; the
// presentations row only holds the object key, in preview_key.
//
// Keys look like presentation-previews/<project>/<presentation id>/<hash>.jpg:
// - <project> is the Supabase project ref. Staging and production share the
//   bucket, so this keeps each environment's files apart.
// - The content hash makes every version a new key, so a cached image is
//   never stale, and re-uploading the same image is a no-op.
// Everything under a presentation's prefix belongs to it: replacing a preview
// deletes the old one, and deleting the presentation deletes its prefix.

const ROOT = "presentation-previews";

export const MAX_PREVIEW_BYTES = 2 * 1024 * 1024;

function projectRef(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set");
  return new URL(url).hostname.split(".")[0];
}

export function previewPrefix(presentationId: string): string {
  return `${ROOT}/${projectRef()}/${presentationId}/`;
}

export function previewKeyFor(presentationId: string, bytes: Buffer): string {
  const view = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const hash = createHash("sha256").update(view).digest("hex").slice(0, 16);
  return `${previewPrefix(presentationId)}${hash}.jpg`;
}

// Only touch objects this presentation owns. A copied row could point at
// another presentation's preview.
export function ownsPreviewKey(presentationId: string, key: string): boolean {
  return key.startsWith(previewPrefix(presentationId));
}

export async function uploadPreview(key: string, bytes: Buffer): Promise<void> {
  await s3.send(
    new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: key,
      Body: bytes,
      ContentType: "image/jpeg",
      // Content-addressed: a key's bytes never change.
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
}

export async function copyPreview(
  fromKey: string,
  toPresentationId: string,
): Promise<string> {
  const toKey = `${previewPrefix(toPresentationId)}${fromKey.split("/").pop()}`;
  await s3.send(
    new CopyObjectCommand({
      Bucket: S3_BUCKET,
      CopySource: `${S3_BUCKET}/${fromKey}`,
      Key: toKey,
    }),
  );
  return toKey;
}

// Best effort: an orphaned preview costs a few KB of storage, never a
// failed request.
export async function deletePreview(key: string): Promise<void> {
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }));
  } catch (error) {
    console.error("Failed to delete presentation preview", key, error);
  }
}

const HOUR_MS = 60 * 60 * 1000;

// Signed with the start of the current hour as the signing time, so the URL
// for a key is the same for the whole hour and the browser can cache the
// image across page loads. Valid for two hours from that point, so a URL
// handed out late in the hour still has at least an hour left.
export function signPreviewUrl(key: string): Promise<string> {
  const signingDate = new Date(Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
  return getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }),
    { signingDate, expiresIn: (2 * HOUR_MS) / 1000 },
  );
}
