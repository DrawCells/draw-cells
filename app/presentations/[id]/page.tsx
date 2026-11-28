import { getSessionUser } from "../../../lib/auth";
import { getFeatureFlags } from "../../../lib/featureFlags";
import { FeatureFlagsProvider } from "../../../src/FeatureFlags/FeatureFlagsProvider";
import CanvasPageClient from "./CanvasPageClient";

// Server Component so feature flags are evaluated before the editor loads.
// proxy.ts already redirects signed-out visitors away from /presentations/*.
export default async function CanvasPage() {
  const user = await getSessionUser();
  const flags = await getFeatureFlags(user);

  return (
    <FeatureFlagsProvider flags={flags}>
      <CanvasPageClient />
    </FeatureFlagsProvider>
  );
}
