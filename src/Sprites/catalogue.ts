// Finds the catalogue sprite a placed image came from, so the properties panel
// can offer its other variants.
//
// A placed sprite stores only its image's storage key. Variants live in their
// own files, "<base> - <variant>.svg", and a sprite without variants is
// "<base>.svg" (see SidebarSpriteWithVariants). Both the base name and the
// variant name can contain " - ", so a key can't be split reliably on its own.
// Instead every split point gives a candidate base, and the catalogue decides
// which one is real.

export interface CatalogueSprite {
  name: string;
  baseImageUrl: string;
  variants: string[];
}

export interface CatalogueMatch {
  sprite: CatalogueSprite;
  // The variant the key points at; null for a sprite without variants.
  variant: string | null;
}

const IMAGE_FILE = /\.(svg|png|jpe?g|webp|gif)$/i;
const NOT_A_STORAGE_KEY = /^(https?:|data:|blob:|gs:|\/)/;
const SEPARATOR = " - ";

export const stripImageExtension = (path: string) => path.trim().replace(IMAGE_FILE, "");

// Whether `url` is a storage key that could name a catalogue file (sprites
// placed from a URL, an upload or a local asset can't have variants).
export const isStorageKey = (url: string | undefined): url is string =>
  !!url && url.trim() !== "" && !NOT_A_STORAGE_KEY.test(url.trim());

// The storage key of one variant (or of the sprite itself, with no variant).
export const variantStorageKey = (baseImageUrl: string, variant: string | null) => {
  const base = stripImageExtension(baseImageUrl);
  return variant ? `${base}${SEPARATOR}${variant}.svg` : `${base}.svg`;
};

// Every base a key could have, longest first: the whole key (a sprite without
// variants), then the key cut at each " - ", from the right.
export function baseCandidates(key: string): string[] {
  const path = stripImageExtension(key);
  const candidates = [path];
  let at = path.lastIndexOf(SEPARATOR);
  while (at > 0) {
    candidates.push(path.slice(0, at));
    at = path.lastIndexOf(SEPARATOR, at - 1);
  }
  return candidates;
}

// Picks the catalogue row that really produced `key`, among rows whose base is
// one of its candidates. A row counts only if rebuilding the key from it gives
// `key` back, so a base that merely shares a prefix is never matched.
export function matchCatalogue(key: string, rows: CatalogueSprite[]): CatalogueMatch | null {
  const path = stripImageExtension(key);
  for (const base of baseCandidates(key)) {
    for (const row of rows) {
      if (stripImageExtension(row.baseImageUrl) !== base) continue;
      if (base === path) {
        if (row.variants.length === 0) return { sprite: row, variant: null };
        continue;
      }
      const variant = path.slice(base.length + SEPARATOR.length);
      if (row.variants.includes(variant)) return { sprite: row, variant };
    }
  }
  return null;
}
