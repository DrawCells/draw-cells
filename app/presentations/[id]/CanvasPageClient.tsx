"use client";

import dynamic from "next/dynamic";
import EditorSkeleton from "../../../src/Canvas/components/EditorSkeleton";

// The editor renders only in the browser. Its main content is the Konva
// canvas, which react-konva renders as an empty <div> on the server, so
// server-rendering the editor would add little but hydration risk (Redux
// defaults, an [id] unknown at build time, react-dnd). The skeleton is what
// the server (and the static shell) renders in its place. ssr: false must
// live in a Client Component, hence this file.
//
// History: it was added when Konva <= 9 broke server builds by requiring the
// Node "canvas" package. Konva 10 no longer does, so dropping ssr: false is an
// option if the editor's JS download proves to be the slow part: the chunk
// would then load from the first byte of the page instead of after hydration.
const AnimationCanvasContainer = dynamic(
  () => import("../../../src/Canvas/components/AnimationCanvas"),
  { ssr: false, loading: () => <EditorSkeleton /> },
);

export default function CanvasPageClient() {
  return <AnimationCanvasContainer />;
}
