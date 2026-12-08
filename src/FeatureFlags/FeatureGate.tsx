"use client";

import React, { Suspense, useEffect } from "react";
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

// Reports `flag` to `onChange` once the flags arrive, for a component that
// can't suspend itself (the editor canvas). Renders nothing.
export function FeatureFlagListener({
  flag,
  onChange,
}: {
  flag: FeatureFlag;
  onChange: (on: boolean) => void;
}) {
  return (
    <Suspense fallback={null}>
      <Listener flag={flag} onChange={onChange} />
    </Suspense>
  );
}

function Listener({ flag, onChange }: { flag: FeatureFlag; onChange: (on: boolean) => void }) {
  const on = useFeatureFlag(flag);
  useEffect(() => onChange(on), [on, onChange]);
  return null;
}
