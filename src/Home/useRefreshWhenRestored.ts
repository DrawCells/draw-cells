"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Refetches the page's server data when Next.js shows it again from its
// back/forward cache.
//
// With cacheComponents, a visited page stays alive (hidden) and browser Back
// restores it as it was, without asking the server: the presentations list
// came back without a presentation just made or renamed in the editor. A push
// navigation (the editor's home button, a link) already fetches fresh data,
// so only a restore needs the refresh. bfcacheId tells them apart: it changes
// on a push or replace, and stays the same on back/forward.
//
// Activity tears effects down when it hides the page and runs them again
// when it shows it, so this effect runs on every return.
//
// The effect depends on bfcacheId alone: if the router object changed identity
// on a re-render, the refresh's own re-render would otherwise look like a
// return and refresh again.
export function useRefreshWhenRestored() {
  const router = useRouter();
  const { bfcacheId } = router;
  const routerRef = useRef(router);
  routerRef.current = router;
  const shownWith = useRef<string | null>(null);

  useEffect(() => {
    const restored = shownWith.current === bfcacheId;
    shownWith.current = bfcacheId;
    if (restored) routerRef.current.refresh();
  }, [bfcacheId]);
}
