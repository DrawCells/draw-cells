"use client";

import { Box, ButtonBase } from "@mui/material";
import { useState } from "react";
import { isImageSprite } from "../../../Frames/reducers/frames";
import { loadSpriteImage } from "../../../helpers";
import { variantStorageKey } from "../../../Sprites/catalogue";
import { useCatalogueMatch, useSignedUrls } from "../../../Sprites/useCatalogueMatch";
import { cssVar } from "../../../ui/tokens";
import { OptionTile, Section } from "./controls";
import { Selection } from "./useSelection";

// Three rows of tiles before the rest fold away; some sprites come in dozens.
const FOLDED_COUNT = 9;

// The variants the selection can switch between, or null when there's no
// choice: shown only when every selected sprite is the same catalogue sprite
// and it comes in more than one variant. `pick` swaps all of them.
export function useVariantChoice({ sprites, patchEach }: Selection) {
  const first = sprites[0] && isImageSprite(sprites[0]) ? sprites[0] : null;
  const match = useCatalogueMatch(first?.backgroundUrl);

  const variants = match?.sprite.variants ?? [];
  const keyOf = (variant: string) => variantStorageKey(match!.sprite.baseImageUrl, variant);
  const hasChoice = !!match && variants.length > 1 && sprites.every(isImageSprite);
  const urls = useSignedUrls(hasChoice ? variants.map(keyOf) : []);

  if (!hasChoice) return null;

  const keys = new Set(variants.map(keyOf));
  const selectedKeys = new Set(sprites.map((s) => (isImageSprite(s) ? s.backgroundUrl?.trim() ?? "" : "")));
  if ([...selectedKeys].some((k) => !keys.has(k))) return null;
  // Several sprites in different variants: none is the current one.
  const currentKey = selectedKeys.size === 1 ? [...selectedKeys][0] : null;

  const pick = async (variant: string) => {
    const key = keyOf(variant);
    if (key === currentKey) return;
    // Variants can differ in shape (an open tube is wider than a closed one).
    // Keep each sprite's height and take the new image's proportions, as if it
    // had been dropped at this size. If the image can't be read, keep the box.
    const img = await loadSpriteImage(key);
    const ratio = img && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : null;
    patchEach((s) =>
      ratio ? { backgroundUrl: key, width: Math.round(s.height * ratio) } : { backgroundUrl: key },
    );
  };

  return { name: match!.sprite.name, variants, keyOf, urls, currentKey, pick };
}

export type VariantChoice = NonNullable<ReturnType<typeof useVariantChoice>>;

// A variant's preview, or a grey placeholder while it signs.
export function VariantPreview({ src, size }: { src: string | undefined; size: number }) {
  return (
    <Box sx={{ height: size, width: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {src ? (
        <Box component="img" src={src} alt="" sx={{ maxHeight: size, maxWidth: size + 8, objectFit: "contain" }} />
      ) : (
        <Box sx={{ width: size * 0.7, height: size * 0.7, borderRadius: cssVar("radius-sm"), bgcolor: cssVar("fill") }} />
      )}
    </Box>
  );
}

// Swaps the selected illustration for another variant of the same catalogue
// sprite (another colour, an open or closed tube).
export default function VariantSection({ selection }: { selection: Selection }) {
  const choice = useVariantChoice(selection);
  const [expanded, setExpanded] = useState(false);
  if (!choice) return null;
  const { variants, keyOf, urls, currentKey, pick } = choice;

  const currentIndex = variants.findIndex((v) => keyOf(v) === currentKey);
  const folded = !expanded && variants.length > FOLDED_COUNT;
  // Keep the current variant visible even when it sits past the fold.
  const shown = folded
    ? variants.filter((v, i) => i < FOLDED_COUNT - 1 || i === currentIndex).slice(0, FOLDED_COUNT)
    : variants;

  return (
    <Section title="Variant" aside={<VariantCount count={variants.length} />}>
      <Box
        role="radiogroup"
        aria-label="Variant"
        sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1 }}
      >
        {shown.map((variant) => {
          const key = keyOf(variant);
          return (
            <OptionTile
              key={variant}
              label={variant}
              selected={key === currentKey}
              onClick={() => pick(variant)}
              showCheck
            >
              <VariantPreview src={urls[key]} size={44} />
            </OptionTile>
          );
        })}
      </Box>
      {variants.length > FOLDED_COUNT && (
        <ButtonBase
          onClick={() => setExpanded((e) => !e)}
          sx={{
            alignSelf: "flex-start",
            font: `600 12px ${cssVar("font-sans")}`,
            color: cssVar("accent"),
            borderRadius: cssVar("radius-xs"),
            "&:hover": { color: cssVar("brand-ink") },
          }}
        >
          {expanded ? "Show fewer" : `Show all ${variants.length}`}
        </ButtonBase>
      )}
    </Section>
  );
}

function VariantCount({ count }: { count: number }) {
  return <Box component="span" sx={{ font: `500 11px ${cssVar("font-sans")}`, color: cssVar("muted") }}>{count} styles</Box>;
}
