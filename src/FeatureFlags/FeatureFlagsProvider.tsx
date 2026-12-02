"use client";

import React, { createContext, use, useContext } from "react";
import type { FeatureFlag, FeatureFlags } from "./flags";

// Flags are evaluated on the server (lib/featureFlags.ts) and handed down by
// the page as a promise, so the page can render before the session is read.
// There's no client fetch, and no flash of a feature that's off: a component
// that reads a flag waits for the real value. Outside a provider every flag
// reads as off.
const NO_FLAGS: Promise<Partial<FeatureFlags>> = Promise.resolve({});
const FeatureFlagsContext = createContext<Promise<Partial<FeatureFlags>>>(NO_FLAGS);

export function FeatureFlagsProvider({
  flags,
  children,
}: {
  flags: Promise<FeatureFlags>;
  children: React.ReactNode;
}) {
  return (
    <FeatureFlagsContext.Provider value={flags}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}

// Suspends until the flags arrive, so callers need a <Suspense> boundary
// around them (PropertiesSidebar has one in AnimationCanvas).
//
// UI gating only. Anything that costs money or touches data must also check
// isFeatureEnabled on the server, as /api/chat does.
export function useFeatureFlag(flag: FeatureFlag): boolean {
  const flagsPromise = useContext(FeatureFlagsContext);
  const flags = use(flagsPromise);
  return flags[flag] ?? false;
}
