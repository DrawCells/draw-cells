import { variantStorageKey } from "./catalogue";

export interface LibraryVariant {
  label: string;
  /** The storage key a placed sprite keeps ("<base> - <variant>.svg"). */
  key: string;
  isDefault: boolean;
}

// What a library tile drags and offers. The first variant is the default (it
// is the one the tile shows and drags); a sprite without variants drags its
// base file. There is only a choice when there are two or more variants.
export function libraryEntry(baseImageUrl: string, variants: string[] | undefined) {
  const list: LibraryVariant[] = (variants ?? []).map((label, i) => ({
    label,
    key: variantStorageKey(baseImageUrl, label),
    isDefault: i === 0,
  }));
  const defaultKey = baseImageUrl ? (list[0]?.key ?? variantStorageKey(baseImageUrl, null)) : "";
  return { defaultKey, variants: list.length > 1 ? list : [] };
}
