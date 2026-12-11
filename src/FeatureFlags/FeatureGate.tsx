"use client";

import React, { Suspense } from "react";
import type { FeatureFlag } from "./flags";
import { useFeatureFlag } from "./FeatureFlagsProvider";

// Renders its children only when `flag` is on for this user. Nothing shows
// while the flags stream in, or when the flag is off.
export default function FeatureGate({
  flag,
  children,
}: {
  flag: FeatureFlag;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <Gate flag={flag}>{children}</Gate>
    </Suspense>
  );
}

function Gate({ flag, children }: { flag: FeatureFlag; children: React.ReactNode }) {
  return useFeatureFlag(flag) ? <>{children}</> : null;
}
