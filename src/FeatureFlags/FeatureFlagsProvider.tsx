"use client";

import React, { createContext, useContext } from "react";
import type { FeatureFlag, FeatureFlags } from "./flags";

// Flags are evaluated on the server (lib/featureFlags.ts) and handed down by
// the page, so there's no client fetch and no flash of a hidden feature.
// Outside a provider every flag reads as off.
const FeatureFlagsContext = createContext<Partial<FeatureFlags>>({});

export function FeatureFlagsProvider({
  flags,
  children,
}: {
  flags: FeatureFlags;
  children: React.ReactNode;
}) {
  return (
    <FeatureFlagsContext.Provider value={flags}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}

// UI gating only. Anything that costs money or touches data must also check
// isFeatureEnabled on the server, as /api/chat does.
export function useFeatureFlag(flag: FeatureFlag): boolean {
  return useContext(FeatureFlagsContext)[flag] ?? false;
}
