"use client";

import { isArrowSprite, isImageSprite, isTextSprite, Sprite } from "../../../Frames/reducers/frames";
import { isStorageKey, stripImageExtension } from "../../../Sprites/catalogue";
import { useCatalogueMatch } from "../../../Sprites/useCatalogueMatch";

export const kindLabel = (s: Sprite) => (isTextSprite(s) ? "Text" : isArrowSprite(s) ? "Arrow" : "Illustration");

// A readable name from a storage key: "sprites/Lab/Tube - Open.svg" → "Tube - Open".
const fileTitle = (url: string | undefined) =>
  url && isStorageKey(url) ? stripImageExtension(url).split("/").pop() ?? "" : "";

// What the selection is called in the properties header and the object
// toolbar: a text's first line, "Arrow", an illustration's catalogue name, or
// "N items" for several.
export function useSelectionTitle(sprites: Sprite[]): string {
  const first = sprites[0];
  const image = first && isImageSprite(first) ? first : null;
  const match = useCatalogueMatch(sprites.length === 1 ? image?.backgroundUrl : undefined);
  if (!first) return "";
  if (sprites.length > 1) return `${sprites.length} items`;
  if (isTextSprite(first)) return first.text.split("\n")[0].trim() || "Text";
  if (isArrowSprite(first)) return "Arrow";
  return match?.sprite.name || image?.name || fileTitle(image?.backgroundUrl) || "Illustration";
}
