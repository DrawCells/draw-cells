import { RefObject, UIEvent, useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { BACKGROUNDS_PREFIX } from "../../lib/backgrounds";
import State from "../stateInterface";
import { loadBackgrounds } from "./actions";

// One library image, as /api/storage lists it.
export interface LibraryBackground {
  // Its storage key, which frames store.
  path: string;
  url: string;
  // A small WebP copy; may not exist yet, so fall back to `url`.
  thumbUrl?: string;
}

const PAGE_SIZE = 20;

// Shared by every panel showing the library, so two can't ask for the same
// page at once and add it twice.
let inFlight = false;

// The backgrounds library, paged in 20 at a time and kept in the store, so
// the left panel and the properties panel share one list. One page is asked
// for at a time.
//
// `fillTo(el)` keeps loading while `el` is too short to scroll (the first
// page, plus more on tall screens), and `onScroll` loads the next page near
// the bottom.
export function useBackgroundLibrary() {
  const dispatch = useDispatch();
  const backgrounds = useSelector((state: State) => state.sidebars.backgrounds);
  const list = backgrounds.list as LibraryBackground[];
  const [error, setError] = useState(false);

  const loadMore = useCallback(async () => {
    if (inFlight || backgrounds.hasEnded) return;
    inFlight = true;
    setError(false);
    try {
      const params = new URLSearchParams({
        prefix: BACKGROUNDS_PREFIX,
        maxResults: String(PAGE_SIZE),
      });
      if (backgrounds.nextPageToken) params.set("pageToken", backgrounds.nextPageToken);
      const res = await fetch(`/api/storage?${params}`);
      if (!res.ok) throw new Error(`Listing backgrounds failed: ${res.status}`);
      const data = await res.json();
      dispatch(
        loadBackgrounds({
          backgrounds: data.files || [],
          nextPageToken: data.nextPageToken ?? null,
        }),
      );
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      inFlight = false;
    }
  }, [dispatch, backgrounds.hasEnded, backgrounds.nextPageToken]);

  const hasMore = !backgrounds.hasEnded && !error;

  return {
    list,
    hasMore,
    error,
    loadMore,
    // Call from an effect while the list shows.
    fillTo: (el: HTMLElement | null) => {
      if (el && hasMore && el.scrollHeight <= el.clientHeight + 1) void loadMore();
    },
    onScroll: (e: UIEvent<HTMLElement>) => {
      const el = e.currentTarget;
      if (hasMore && el.scrollTop + el.clientHeight >= el.scrollHeight - 200) void loadMore();
    },
  };
}

// Keeps a scrolling list topped up while it's shown: loads until it can
// scroll, and again after each page if it still can't.
export function useFillLibrary(
  library: ReturnType<typeof useBackgroundLibrary>,
  ref: RefObject<HTMLElement | null>,
  active: boolean,
) {
  const { fillTo, list, hasMore } = library;
  useEffect(() => {
    if (active) fillTo(ref.current);
    // fillTo is new each render; the list length and hasMore are what change.
  }, [active, list.length, hasMore]);
}
