import { getSessionUser } from "../../../lib/auth";
import { getFeatureFlags } from "../../../lib/featureFlags";
import { FeatureFlagsProvider } from "../../../src/FeatureFlags/FeatureFlagsProvider";
import CanvasPageClient from "./CanvasPageClient";

// Server Component so feature flags are evaluated before the editor loads.
// proxy.ts already redirects signed-out visitors away from /presentations/*.
// Reads the session before rendering anything, so there is no static shell
// to prerender: render the whole page per request, as before Cache
// Components. app/page.tsx shows the streaming alternative.
export const instant = false;

export default async function CanvasPage() {
  const user = await getSessionUser();
  const flags = await getFeatureFlags(user);

  return (
    <FeatureFlagsProvider flags={flags}>
      <CanvasPageClient />
    </FeatureFlagsProvider>
  );
}
