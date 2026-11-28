"use client";

import dynamic from "next/dynamic";

// The editor reads window/DOM APIs at import time, so it only renders in the
// browser. ssr: false must live in a Client Component, hence this file.
const AnimationCanvasContainer = dynamic(
  () => import("../../../src/Canvas/components/AnimationCanvas"),
  { ssr: false },
);

export default function CanvasPageClient() {
  return <AnimationCanvasContainer />;
}
