import { Box, InputBase } from "@mui/material";
import InfiniteScroll from "react-infinite-scroll-component";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { loadSprites } from "../actions";
import State from "../../stateInterface";
import { libraryEntry } from "../../Sprites/libraryEntry";
import { LibraryTile, LibraryTileSkeleton, VariantPanel } from "../../Sprites/LibraryTile";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { useKeepScroll } from "../useKeepScroll";

interface SpriteInfo {
  id?: string;
  name: string;
  tags?: string[];
  baseImageUrl: string;
  previewImageUrl?: string;
  variants?: string[];
}

const PAGE_SIZE = 20;

// The search box's id, for the canvas's / shortcut to focus it.
export const LIBRARY_SEARCH_ID = "library-search";
// One page request at a time, even across a remount, so a page can't be
// asked for twice and added twice.
let pageInFlight = false;

// Signs the preview of the tile's default image (its first variant).
async function resolveSpriteImageUrl(id: string, sprite: SpriteInfo): Promise<SpriteInfo> {
  const { defaultKey } = libraryEntry(sprite.baseImageUrl, sprite.variants);
  let imageUrl = defaultKey;
  if (defaultKey) {
    try {
      const res = await fetch(
        `/api/storage?path=${encodeURIComponent(defaultKey)}`,
      );
      const data = await res.json();
      if (data.url) imageUrl = data.url;
    } catch (error) {
      console.error("Failed to load sprite URL", error);
    }
  }
  return {
    id,
    name: sprite.name,
    tags: Array.isArray(sprite.tags) ? sprite.tags : [],
    baseImageUrl: sprite.baseImageUrl,
    previewImageUrl: imageUrl,
    variants: Array.isArray(sprite.variants) ? sprite.variants : [],
  };
}

// The left sidebar's Library tab: the search bar over the illustrations.
export default function SpritesSection({ active }: { active: boolean }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<SpriteInfo[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const dispatch = useDispatch();
  const sprites = useSelector((state: State) => state.sidebars.sprites);
  const store = useStore<State>();
  const searchIdRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const keepScroll = useKeepScroll(scrollRef, active);
  // The one illustration whose variants are open, by id.
  const [openVariants, setOpenVariants] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchTerm(searchTerm), 400);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // When a search term is active, query the server route. Substring filtering
  // (name/tags) and name-first relevance ordering happen server-side in Postgres.
  useEffect(() => {
    if (!debouncedSearchTerm || !active) {
      setSearchResults([]);
      return;
    }

    const currentId = ++searchIdRef.current;
    setIsSearching(true);

    const runSearch = async () => {
      const res = await fetch(
        `/api/sprites?search=${encodeURIComponent(debouncedSearchTerm)}`,
      );
      const data = await res.json();
      const matching = (data.sprites || []) as SpriteInfo[];

      const list = await Promise.all(
        matching.map((sprite) => resolveSpriteImageUrl(sprite.id ?? "", sprite)),
      );

      if (currentId !== searchIdRef.current) return;
      setSearchResults(list);
      setIsSearching(false);
    };

    runSearch();
  }, [debouncedSearchTerm, active]);

  // Loads the next page of the library onto the end of the stored list. The
  // offset is the list's length, so the list survives the panel being hidden
  // or the editor being left, and a page is never added twice.
  const loadNextPage = useCallback(async () => {
    const { list, hasEnded } = store.getState().sidebars.sprites;
    if (pageInFlight || hasEnded) return;
    pageInFlight = true;
    try {
      const res = await fetch(`/api/sprites?limit=${PAGE_SIZE}&offset=${list.length}`);
      if (!res.ok) throw new Error(`Loading sprites failed: ${res.status}`);
      const data = await res.json();
      const entries = (data.sprites || []) as SpriteInfo[];
      const resolved = await Promise.all(
        entries.map((sprite) => resolveSpriteImageUrl(sprite.id ?? "", sprite)),
      );
      dispatch(loadSprites({ sprites: resolved, hasEnded: data.hasEnded ?? entries.length < PAGE_SIZE }));
    } catch (error) {
      console.error(error);
    } finally {
      pageInFlight = false;
    }
  }, [dispatch, store]);

  // While the illustrations show, keep loading until the list can scroll;
  // after that, InfiniteScroll asks for more near the bottom.
  const browsing = active && !debouncedSearchTerm;
  useEffect(() => {
    const el = scrollRef.current;
    if (!browsing || sprites.hasEnded || !el) return;
    if (el.scrollHeight <= el.clientHeight + 1) void loadNextPage();
  }, [browsing, sprites.list.length, sprites.hasEnded, loadNextPage]);

  const displaySprites = debouncedSearchTerm ? searchResults : sprites.list;
  const hasMore = !debouncedSearchTerm && !sprites.hasEnded;
  const loading = isSearching || hasMore;
  const searching = !!debouncedSearchTerm;
  const label = searching
    ? isSearching
      ? "Searching…"
      : `${searchResults.length} ${searchResults.length === 1 ? "result" : "results"} · names and tags`
    : "All illustrations";

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <Box
        sx={{
          p: "12px 12px 10px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          flexShrink: 0,
          borderBottom: `1px solid ${cssVar("hairline")}`,
        }}
      >
        <Box
          component="label"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            height: 38,
            px: "8px",
            boxSizing: "border-box",
            borderRadius: "9px",
            border: `1px solid ${cssVar("fill")}`,
            bgcolor: cssVar("fill"),
            color: cssVar("muted"),
            "&:focus-within": { borderColor: cssVar("line-accent"), bgcolor: cssVar("surface") },
          }}
        >
          <Icon name="search" size={16} />
          <InputBase
            type="search"
            placeholder="Search illustrations or tags"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoComplete="off"
            inputProps={{ "aria-label": "Search library", id: LIBRARY_SEARCH_ID }}
            sx={{ flex: 1, font: `500 12px ${cssVar("font-sans")}`, color: cssVar("ink"), "& input": { p: 0 } }}
          />
        </Box>
      </Box>
      <Box
        id="sprites-scroll"
        ref={scrollRef}
        onScroll={keepScroll}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
        }}
      >
        <InfiniteScroll
          dataLength={displaySprites.length}
          next={loadNextPage}
          hasMore={hasMore}
          loader={null}
          scrollableTarget="sprites-scroll"
          style={{ overflow: "visible" }}
        >
          <Box sx={{ p: "0 12px 24px" }}>
            <Box
              component="p"
              sx={{
                m: "14px 2px 8px",
                font: `600 11px ${cssVar("font-sans")}`,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: cssVar("muted"),
              }}
            >
              {label}
            </Box>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gridAutoFlow: "row dense",
                gap: "8px",
              }}
            >
              {displaySprites.map((sprite, i) => {
                const id = sprite.id ?? `sprite-${i}`;
                const { defaultKey, variants } = libraryEntry(sprite.baseImageUrl, sprite.variants);
                const open = openVariants === id && variants.length > 0;
                return (
                  <Fragment key={id}>
                    <LibraryTile
                      name={sprite.name}
                      previewUrl={sprite.previewImageUrl ?? ""}
                      storagePath={defaultKey}
                      variantCount={variants.length}
                      open={open}
                      onToggleVariants={() => setOpenVariants(open ? null : id)}
                    />
                    {open && <VariantPanel name={sprite.name} variants={variants} onClose={() => setOpenVariants(null)} />}
                  </Fragment>
                );
              })}
              {loading && Array.from({ length: displaySprites.length === 0 ? 9 : 3 }, (_, i) => <LibraryTileSkeleton key={`skeleton-${i}`} />)}
            </Box>
            {loading && displaySprites.length > 0 && (
              <Box
                component="p"
                aria-live="polite"
                sx={{ m: "10px 0 0", textAlign: "center", font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}
              >
                Loading more…
              </Box>
            )}
            {searching && !isSearching && searchResults.length === 0 && (
              <Box
                component="p"
                sx={{ m: "32px 0", textAlign: "center", font: `500 13px ${cssVar("font-sans")}`, color: cssVar("muted") }}
              >
                No matches. Try “cell”, “receptor” or “tube”.
              </Box>
            )}
          </Box>
        </InfiniteScroll>
      </Box>
    </Box>
  );
}
