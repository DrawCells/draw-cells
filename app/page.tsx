import { redirect } from "next/navigation";
import React, { Suspense } from "react";
import { getSessionUser, isAdminEmail } from "../lib/auth";
import { signPreviewUrl } from "../lib/presentationPreviews";
import { createSupabaseServerClient } from "../lib/supabaseServer";
import Home from "../src/Home/components/Home";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  // RLS scopes this to the current user's presentations.
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("presentations")
    .select("id, title, preview_key, preview_image")
    .order("created_at", { ascending: false });

  // Previews live in S3 (preview_key); signing is local, no request per
  // card. preview_image is the inline fallback for rows from before the move.
  const rows = await Promise.all(
    (data ?? []).map(async (p) => {
      let previewImage: string | undefined = p.preview_image ?? undefined;
      if (p.preview_key) {
        try {
          previewImage = await signPreviewUrl(p.preview_key);
        } catch (error) {
          console.error("Failed to sign preview URL", p.preview_key, error);
        }
      }
      return [p.id, { title: p.title, previewImage }] as const;
    }),
  );

  // Keep the RTDB-era shape (a map keyed by id) so Home/PresentationsList are
  // unchanged.
  const presentations = Object.fromEntries(rows);

  return (
    <Suspense>
      <Home
        user={{ ...user, isAdmin: isAdminEmail(user.email) }}
        presentations={presentations}
      />
    </Suspense>
  );
}
