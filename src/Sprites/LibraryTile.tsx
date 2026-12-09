"use client";

import { Box, ButtonBase } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { useDrag } from "react-dnd";
import { getEmptyImage } from "react-dnd-html5-backend";
import { resolveSpriteUrl } from "../helpers";
import Icon from "../ui/Icon";
import { cssVar } from "../ui/tokens";
import { LibraryVariant } from "./libraryEntry";
import { useSignedUrls } from "./useCatalogueMatch";

// Drags an illustration onto the canvas (see useSidebarDrop). The image's
// proportions are read when it loads, so the drop keeps them.
function useLibraryDrag(previewUrl: string, storagePath: string, name: string) {
  const [ratio, setRatio] = useState(1);
  useEffect(() => setRatio(1), [previewUrl]);

  const [{ isDragging }, drag, preview] = useDrag(
    () => ({
      type: "SPRITE",
      item: { type: "SIDEBAR_SPRITE", backgroundUrl: previewUrl, storagePath: storagePath || previewUrl, ratio, name },
      canDrag: !!(storagePath || previewUrl),
      collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    }),
    [previewUrl, storagePath, ratio, name],
  );
  useEffect(() => {
    preview(getEmptyImage(), { captureDraggingState: true });
  }, [preview]);

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth > 0 && naturalHeight > 0) setRatio(naturalWidth / naturalHeight);
  };

  return { drag, isDragging, onImageLoad };
}

// A picture placeholder for a tile whose image hasn't signed yet.
function ImagePlaceholder({ height }: { height: number }) {
  return (
    <Box component="span" sx={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "#B9C4BE" }}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <circle cx="9" cy="10" r="2" />
        <path d="m21 16-5-5-9 9" />
      </svg>
    </Box>
  );
}

const STACK_SHADOW = `4px 4px 0 -1px #fff, 4px 4px 0 0 ${cssVar("canvas-dot")}`;
const STACK_SHADOW_HOVER = `4px 4px 0 -1px #fff, 4px 4px 0 0 ${cssVar("line-accent")}, 0 2px 8px rgba(28,58,45,.08)`;

// A library illustration: its picture over its name, dragged onto the slide.
// One with variants is drawn as a little stack, with a count that opens them.
export function LibraryTile({
  name,
  previewUrl,
  storagePath,
  variantCount,
  open,
  onToggleVariants,
}: {
  name: string;
  previewUrl: string;
  storagePath: string;
  variantCount: number;
  open: boolean;
  onToggleVariants: () => void;
}) {
  const { drag, isDragging, onImageLoad } = useLibraryDrag(previewUrl, storagePath, name);
  const stacked = variantCount > 1;

  return (
    <Box sx={{ position: "relative", display: "flex", minWidth: 0 }}>
      <Box
        ref={drag as any}
        role="img"
        aria-label={`${name}, drag onto canvas`}
        title={name}
        sx={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "6px",
          p: "10px 4px 8px",
          border: `1px solid ${open ? cssVar("accent") : "transparent"}`,
          borderRadius: cssVar("radius-lg"),
          bgcolor: open ? cssVar("surface") : cssVar("fill"),
          cursor: "grab",
          opacity: isDragging ? 0.5 : 1,
          font: `500 12px/1.25 ${cssVar("font-sans")}`,
          color: cssVar("ink-2"),
          textAlign: "center",
          boxShadow: stacked ? STACK_SHADOW : "none",
          m: stacked ? "0 4px 4px 0" : 0,
          "&:hover": {
            borderColor: open ? cssVar("accent") : cssVar("line-accent"),
            bgcolor: cssVar("surface"),
            boxShadow: stacked ? STACK_SHADOW_HOVER : "0 2px 8px rgba(28,58,45,.08)",
          },
        }}
      >
        {previewUrl ? (
          <Box
            component="img"
            src={resolveSpriteUrl(previewUrl)}
            alt=""
            draggable={false}
            onLoad={onImageLoad}
            sx={{ height: 52, width: 56, objectFit: "contain" }}
          />
        ) : (
          <ImagePlaceholder height={52} />
        )}
        <Box
          component="span"
          sx={{
            maxWidth: "100%",
            overflow: "hidden",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            wordBreak: "break-word",
          }}
        >
          {name}
        </Box>
      </Box>
      {stacked && (
        <ButtonBase
          onClick={onToggleVariants}
          aria-expanded={open}
          aria-label={`Show ${variantCount} variants of ${name}`}
          title={`${variantCount} variants`}
          sx={{
            position: "absolute",
            top: "5px",
            right: "9px",
            height: 20,
            px: "6px",
            gap: "2px",
            borderRadius: cssVar("radius-full"),
            bgcolor: open ? cssVar("brand-ink") : cssVar("tint"),
            color: open ? "#fff" : cssVar("brand-ink"),
            font: `600 10px ${cssVar("font-sans")}`,
            "&:hover": { bgcolor: cssVar("brand-ink"), color: "#fff" },
            "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
          }}
        >
          {variantCount}
          <Icon name="chevron-down" size={9} strokeWidth={3} />
        </ButtonBase>
      )}
    </Box>
  );
}

// One variant in the open panel; dragging it places that variant.
function VariantTile({ name, variant, url }: { name: string; variant: LibraryVariant; url: string }) {
  const { drag, isDragging, onImageLoad } = useLibraryDrag(url, variant.key, name);
  return (
    <Box
      ref={drag as any}
      role="img"
      aria-label={`${name}, ${variant.label}, drag onto canvas`}
      title={variant.label}
      sx={{
        position: "relative",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        p: "10px 2px 6px",
        border: `1px solid ${cssVar("line")}`,
        borderRadius: cssVar("radius-md"),
        bgcolor: cssVar("surface"),
        cursor: "grab",
        opacity: isDragging ? 0.5 : 1,
        font: `500 11px/1.25 ${cssVar("font-sans")}`,
        color: cssVar("ink-2"),
        textAlign: "center",
        "&:hover": { borderColor: cssVar("accent") },
      }}
    >
      {variant.isDefault && (
        <Box
          component="span"
          sx={{
            position: "absolute",
            top: "3px",
            left: "50%",
            transform: "translateX(-50%)",
            font: `600 9px ${cssVar("font-sans")}`,
            color: cssVar("brand-ink"),
            bgcolor: cssVar("tint"),
            borderRadius: cssVar("radius-full"),
            px: "5px",
            whiteSpace: "nowrap",
          }}
        >
          Default
        </Box>
      )}
      {url ? (
        <Box component="img" src={url} alt="" draggable={false} onLoad={onImageLoad} sx={{ height: 40, width: 44, objectFit: "contain" }} />
      ) : (
        <Box component="span" sx={{ display: "block", height: 40, width: 32, borderRadius: "6px", bgcolor: "#E8EDEA" }} />
      )}
      <Box component="span" sx={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {variant.label}
      </Box>
    </Box>
  );
}

// The variants of one illustration, opened under its row of the grid (the
// grid places it on the next row and lets later tiles fill in around it).
export function VariantPanel({
  name,
  variants,
  onClose,
}: {
  name: string;
  variants: LibraryVariant[];
  onClose: () => void;
}) {
  const urls = useSignedUrls(variants.map((v) => v.key));
  const panelRef = useRef<HTMLDivElement>(null);
  // Bring the panel into view when it opens below the fold.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  const defaultLabel = variants.find((v) => v.isDefault)?.label ?? variants[0]?.label;

  return (
    <Box
      ref={panelRef}
      role="group"
      aria-label={`${name} variants`}
      sx={{
        gridColumn: "1 / -1",
        border: `1px solid ${cssVar("line-accent")}`,
        bgcolor: cssVar("tint-soft"),
        borderRadius: cssVar("radius-lg"),
        p: "10px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Box component="span" sx={{ font: `600 12px ${cssVar("font-sans")}`, color: cssVar("brand-ink"), minWidth: 0 }}>
          {name} · {variants.length} variants
        </Box>
        <ButtonBase
          onClick={onClose}
          aria-label="Close variants"
          sx={{
            width: 24,
            height: 24,
            flexShrink: 0,
            borderRadius: cssVar("radius-md"),
            color: cssVar("brand-ink"),
            "&:hover": { bgcolor: cssVar("tint") },
            "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}` },
          }}
        >
          <Icon name="close" size={12} strokeWidth={2.6} />
        </ButtonBase>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "6px" }}>
        {variants.map((v) => (
          <VariantTile key={v.key} name={name} variant={v} url={urls[v.key] ?? ""} />
        ))}
      </Box>
      <Box component="p" sx={{ m: 0, font: `500 11px/1.4 ${cssVar("font-sans")}`, color: cssVar("ink-3") }}>
        Drag any variant onto the slide. Dragging the tile itself uses <b>{defaultLabel}</b>.
      </Box>
    </Box>
  );
}

// A grey tile in the shape of a library tile, while more load.
export function LibraryTileSkeleton() {
  return (
    <Box
      aria-hidden="true"
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "8px",
        p: "12px 6px 10px",
        borderRadius: cssVar("radius-lg"),
        bgcolor: cssVar("fill"),
      }}
    >
      <Box component="span" sx={{ width: 44, height: 44, borderRadius: cssVar("radius-md"), bgcolor: "#E8EDEA" }} />
      <Box component="i" sx={{ width: "70%", height: 8, borderRadius: "4px", bgcolor: "#E8EDEA" }} />
    </Box>
  );
}
