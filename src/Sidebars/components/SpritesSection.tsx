import { Box, ButtonBase, InputBase } from "@mui/material";
import InfiniteScroll from "react-infinite-scroll-component";
import { Fragment, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { LibraryGroup, loadSprites, setLibraryGroup } from "../actions";
import State from "../../stateInterface";
import { libraryEntry } from "../../Sprites/libraryEntry";
import { LibraryTile, LibraryTileSkeleton, VariantPanel } from "../../Sprites/LibraryTile";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import BackgroundsSection from "./BackgroundsSection";

interface SpriteInfo {
  id?: string;
  name: string;
  tags?: string[];
  baseImageUrl: string;
  previewImageUrl?: string;
  variants?: string[];
}

const PAGE_SIZE = 20;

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

const GROUPS: { value: LibraryGroup; label: string }[] = [
  { value: "objects", label: "Objects" },
  { value: "backgrounds", label: "Backgrounds" },
];

// The left sidebar's Library tab: the search bar, the Objects / Backgrounds
// pills, then the illustrations or the backgrounds library. Searching looks
// through the illustrations, so it switches to Objects.
export default function SpritesSection({ active }: { active: boolean }) {
  const group = useSelector((state: State) => state.sidebars.libraryGroup);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<SpriteInfo[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const dispatch = useDispatch();
  const sprites = useSelector((state: State) => state.sidebars.sprites);
  const hasLoadedOnceRef = useRef(false);
  const searchIdRef = useRef(0);
  const [page, setPage] = useState(0);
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

  // Paginated fetch — only runs when there is no active search term.
  useEffect(() => {
    if (
      debouncedSearchTerm ||
      !active ||
      sprites.hasEnded ||
      (hasLoadedOnceRef.current && page === 0)
    ) {
      return;
    }

    const getSprites = async () => {
      if (page === 0) hasLoadedOnceRef.current = true;

      const res = await fetch(
        `/api/sprites?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`,
      );
      const data = await res.json();
      const entries = (data.sprites || []) as SpriteInfo[];

      const list = await Promise.all(
        entries.map((sprite) => resolveSpriteImageUrl(sprite.id ?? "", sprite)),
      );

      dispatch(
        loadSprites({
          sprites: list,
          hasEnded: data.hasEnded ?? entries.length < PAGE_SIZE,
        }),
      );
    };

    getSprites();
  }, [dispatch, active, sprites.hasEnded, page, debouncedSearchTerm]);

  const handleNext = () => setPage((prev) => prev + 1);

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
            onChange={(e) => {
              setSearchTerm(e.target.value);
              if (e.target.value && group !== "objects") dispatch(setLibraryGroup("objects"));
            }}
            autoComplete="off"
            inputProps={{ "aria-label": "Search library" }}
            sx={{ flex: 1, font: `500 12px ${cssVar("font-sans")}`, color: cssVar("ink"), "& input": { p: 0 } }}
          />
        </Box>
        <Box role="radiogroup" aria-label="Library" sx={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {GROUPS.map((g) => {
            const on = g.value === group;
            return (
              <ButtonBase
                key={g.value}
                role="radio"
                aria-checked={on}
                onClick={() => dispatch(setLibraryGroup(g.value))}
                sx={{
                  p: "6px 12px",
                  borderRadius: "999px",
                  border: `1px solid ${on ? cssVar("brand") : cssVar("line")}`,
                  bgcolor: on ? cssVar("brand") : cssVar("surface"),
                  color: on ? "#fff" : cssVar("ink-3"),
                  font: `500 12px ${cssVar("font-sans")}`,
                  whiteSpace: "nowrap",
                  "&:hover": on ? undefined : { borderColor: cssVar("line-accent") },
                  "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 2 },
                }}
              >
                {g.label}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>
      <Box
        id="sprites-scroll"
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: group === "objects" ? "block" : "none",
        }}
      >
        <InfiniteScroll
          dataLength={displaySprites.length}
          next={handleNext}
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
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: group === "backgrounds" ? "block" : "none",
        }}
      >
        <BackgroundsSection active={active && group === "backgrounds"} />
      </Box>
    </Box>
  );
}
