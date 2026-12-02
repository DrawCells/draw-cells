import { getRequestFeatureFlags } from "../../../lib/featureFlags";
import { FeatureFlagsProvider } from "../../../src/FeatureFlags/FeatureFlagsProvider";
import CanvasPageClient from "./CanvasPageClient";

// The editor renders only in the browser, so the static shell (served from
// the CDN) holds its loading skeleton and the browser starts downloading the
// editor's code right away, instead of after a function cold start.
//
// Feature flags need the session, so they're started here but not awaited:
// the promise streams in and only the components that read a flag wait for
// it, behind their own <Suspense>. proxy.ts already redirects signed-out
// visitors away from /presentations/*.
export default function CanvasPage() {
  const flags = getRequestFeatureFlags();

  return (
    <FeatureFlagsProvider flags={flags}>
      <CanvasPageClient />
    </FeatureFlagsProvider>
  );
}
