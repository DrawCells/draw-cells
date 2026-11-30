import { Container, Typography } from "@mui/material";
import { redirect } from "next/navigation";
import React, { Suspense } from "react";
import { getSessionUser, isAdminEmail } from "../lib/auth";
import { signPreviewUrl } from "../lib/presentationPreviews";
import { createSupabaseServerClient } from "../lib/supabaseServer";
import HomeHeader from "../src/Header/components/HomeHeader";
import Home from "../src/Home/components/Home";
import PresentationsSkeleton from "../src/Home/components/PresentationsSkeleton";

// Everything outside the <Suspense> is prerendered at build time into a static
// shell that the CDN serves right away, even while the function cold-starts.
// The user's presentations need the session cookie, so they render per request
// and stream into the same response, replacing the skeleton.
export default function HomePage() {
  return (
    <>
      <HomeHeader />
      <Container maxWidth={false} sx={{ mt: 3 }}>
        <Typography variant="h5" sx={{ mb: 2 }}>
          My Presentations
        </Typography>
        <Suspense fallback={<PresentationsSkeleton />}>
          <UserPresentations />
        </Suspense>
      </Container>
    </>
  );
}

async function UserPresentations() {
  // getSessionUser() waits for the real request (see lib/auth.ts), so the
  // clock-based preview signing below is request-time too.
  const user = await getSessionUser();
  // proxy.ts redirects signed-out visitors before the page is served; this
  // only catches a session that expired in between.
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
    <Home
      user={{ ...user, isAdmin: isAdminEmail(user.email) }}
      presentations={presentations}
    />
  );
}
