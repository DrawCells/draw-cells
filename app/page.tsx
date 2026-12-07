import { Box, Typography } from "@mui/material";
import { redirect } from "next/navigation";
import React, { Suspense } from "react";
import { getSessionUser, isAdminEmail } from "../lib/auth";
import { signPreviewUrl } from "../lib/presentationPreviews";
import { getRequestFeatureFlags } from "../lib/featureFlags";
import { createSupabaseServerClient } from "../lib/supabaseServer";
import { FeatureFlagsProvider } from "../src/FeatureFlags/FeatureFlagsProvider";
import HomeHeader from "../src/Header/components/HomeHeader";
import Home from "../src/Home/components/Home";
import HomeActions from "../src/Home/components/HomeActions";
import HomeGreeting from "../src/Home/components/HomeGreeting";
import PresentationsSkeleton from "../src/Home/components/PresentationsSkeleton";
import { PAGE_MAX_WIDTH } from "../src/ui/tokens";

// Everything outside the <Suspense> is prerendered at build time into a static
// shell that the CDN serves right away, even while the function cold-starts.
// The user's presentations need the session cookie, so they render per request
// and stream into the same response, replacing the skeleton. Feature flags
// stream in the same way: started here, not awaited, read behind their own
// <Suspense> (HomeActions' "Create with AI").
export default function HomePage() {
  const flags = getRequestFeatureFlags();

  return (
    <FeatureFlagsProvider flags={flags}>
      <HomeHeader />
      <Box
        component="main"
        sx={{
          maxWidth: PAGE_MAX_WIDTH,
          mx: "auto",
          px: 3,
          pt: 4,
          pb: 8,
          boxSizing: "border-box",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 2,
            mb: 4,
          }}
        >
          <div>
            <HomeGreeting />
            <Typography variant="h4" component="h1" sx={{ mt: 0.5 }}>
              My presentations
            </Typography>
          </div>
          <HomeActions />
        </Box>
        <Suspense fallback={<PresentationsSkeleton />}>
          <UserPresentations />
        </Suspense>
      </Box>
    </FeatureFlagsProvider>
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
    .select("id, title, preview_key, preview_image, updated_at")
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
      return [p.id, { title: p.title, previewImage, updatedAt: p.updated_at }] as const;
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
