"use client";

import { useEffect, useState } from "react";
import { CatalogueMatch, isStorageKey, variantStorageKey } from "./catalogue";

// Lookups and signed preview URLs are cached for the page's lifetime: the
// catalogue doesn't change while the editor is open, and re-selecting a sprite
// shouldn't refetch. A failed request is dropped from the cache so the next
// selection retries it.
const matches = new Map<string, Promise<CatalogueMatch | null>>();
const signed = new Map<string, Promise<string>>();
// The settled values, readable during render. Swapping a sprite's variant
// changes its key, and the panel must already know the answer for the new
// one: waiting for a promise would leave a render with nothing to show, and
// the variant section and header would blink out and back.
const knownMatches = new Map<string, CatalogueMatch | null>();
const knownUrls = new Map<string, string>();

// One lookup answers for every variant of the sprite, so picking another
// variant never needs a request.
function remember(key: string, match: CatalogueMatch | null) {
  knownMatches.set(key, match);
  if (!match) return;
  for (const variant of match.sprite.variants) {
    const siblingKey = variantStorageKey(match.sprite.baseImageUrl, variant);
    knownMatches.set(siblingKey, { sprite: match.sprite, variant });
  }
}

function fetchMatch(key: string): Promise<CatalogueMatch | null> {
  let pending = matches.get(key);
  if (!pending) {
    pending = fetch(`/api/sprites?image=${encodeURIComponent(key)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => {
        const match = (data?.match ?? null) as CatalogueMatch | null;
        remember(key, match);
        return match;
      })
      .catch(() => {
        matches.delete(key);
        return null;
      });
    matches.set(key, pending);
  }
  return pending;
}

// The catalogue sprite behind a placed image, or null while loading and for
// images that aren't from the catalogue.
export function useCatalogueMatch(backgroundUrl: string | undefined): CatalogueMatch | null {
  const key = isStorageKey(backgroundUrl) ? backgroundUrl.trim() : null;
  const [result, setResult] = useState<{ key: string; match: CatalogueMatch | null } | null>(null);

  useEffect(() => {
    if (!key || knownMatches.has(key)) return;
    let cancelled = false;
    fetchMatch(key).then((match) => {
      if (!cancelled) setResult({ key, match });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!key) return null;
  if (knownMatches.has(key)) return knownMatches.get(key) ?? null;
  // A result for a previous selection is never shown against the new one.
  return result && result.key === key ? result.match : null;
}

// Presigned URLs for storage keys, in one request for whichever aren't cached.
// Missing entries ("" while loading or on failure) render as an empty tile.
export function useSignedUrls(keys: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const joined = keys.join("\n");

  useEffect(() => {
    const wanted = joined ? joined.split("\n") : [];
    if (wanted.length === 0) return;
    if (wanted.every((k) => knownUrls.has(k))) return;
    const missing = wanted.filter((k) => !signed.has(k));
    if (missing.length > 0) {
      const batch = fetch("/api/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: missing }),
      })
        .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
        .then((data) => missing.map((_, i) => String(data?.urls?.[i]?.url ?? "")))
        .catch(() => missing.map(() => ""));
      missing.forEach((k, i) =>
        signed.set(
          k,
          batch.then((all) => {
            if (all[i]) knownUrls.set(k, all[i]);
            else signed.delete(k);
            return all[i];
          }),
        ),
      );
    }

    let cancelled = false;
    Promise.all(wanted.map((k) => signed.get(k)!)).then((resolved) => {
      if (cancelled) return;
      setUrls(Object.fromEntries(wanted.map((k, i) => [k, resolved[i]])));
    });
    return () => {
      cancelled = true;
    };
  }, [joined]);

  // Already-signed keys are filled in during render, so a newly wanted key
  // that was signed earlier (a variant's tile) shows at once.
  const wanted = joined ? joined.split("\n") : [];
  return Object.fromEntries(wanted.map((k) => [k, knownUrls.get(k) ?? urls[k] ?? ""]));
}
