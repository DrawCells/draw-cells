"use client";

import { Box, ButtonBase } from "@mui/material";
import { useSelector } from "react-redux";
import { backgroundName } from "../../Frames/background";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { LibraryBackground } from "../useBackgroundLibrary";

// A library background: its thumbnail, cropped to the slide's shape as Fill
// draws it, over its name, with a tick when the current frame uses it.
export default function BackgroundTile({
  background,
  current,
  onPick,
  small = false,
}: {
  background: LibraryBackground;
  current: boolean;
  onPick: () => void;
  small?: boolean;
}) {
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);
  const name = backgroundName(background.path);

  return (
    <ButtonBase
      onClick={onPick}
      aria-label={`Background: ${name}`}
      aria-pressed={current}
      title={name}
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        gap: small ? "4px" : "6px",
        minWidth: 0,
        textAlign: "left",
        font: `500 ${small ? 10 : 12}px ${cssVar("font-sans")}`,
        color: cssVar("ink-2"),
        "&:hover .bg-thumb, &.Mui-focusVisible .bg-thumb": {
          outline: `2px solid ${cssVar("accent")}`,
          outlineOffset: "1px",
        },
      }}
    >
      <Box
        className="bg-thumb"
        sx={{
          position: "relative",
          aspectRatio: `${canvasWidth} / ${canvasHeight}`,
          borderRadius: cssVar("radius-md"),
          border: `1px solid ${cssVar("line")}`,
          overflow: "hidden",
          bgcolor: cssVar("fill"),
        }}
      >
        <img
          src={background.thumbUrl || background.url}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          // No thumbnail generated yet: fall back to the full image.
          onError={(e) => {
            if (e.currentTarget.src !== background.url) e.currentTarget.src = background.url;
          }}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
        {current && (
          <Box
            component="span"
            sx={{
              position: "absolute",
              top: small ? 3 : 5,
              right: small ? 3 : 5,
              width: 16,
              height: 16,
              borderRadius: "50%",
              bgcolor: cssVar("accent"),
              color: "#fff",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 0 2px #fff",
            }}
          >
            <Icon name="check" size={10} strokeWidth={3.5} />
          </Box>
        )}
      </Box>
      <Box component="span" sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {name}
      </Box>
    </ButtonBase>
  );
}

// A grey placeholder the size of a tile, while the next page loads.
export function BackgroundTileSkeleton({ small = false }: { small?: boolean }) {
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);
  return (
    <Box aria-hidden sx={{ display: "flex", flexDirection: "column", gap: small ? "4px" : "6px" }}>
      <Box sx={{ aspectRatio: `${canvasWidth} / ${canvasHeight}`, borderRadius: cssVar("radius-md"), bgcolor: "#E8EDEA" }} />
      <Box sx={{ width: "70%", height: small ? 6 : 8, borderRadius: "4px", bgcolor: "#E8EDEA" }} />
    </Box>
  );
}
