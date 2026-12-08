"use client";

import { Box, useTheme } from "@mui/material";
import CategoryIcon from "@mui/icons-material/Category";
import WallpaperIcon from "@mui/icons-material/Wallpaper";
import { useDispatch, useSelector } from "react-redux";
import { leftDrawerWidth } from "../../constants";
import State from "../../stateInterface";
import { LeftPanel, setLeftPanel } from "../actions";
import RailButton from "./RailButton";
import SpritesSection from "./SpritesSection";
import BackgroundsSection from "./BackgroundsSection";

export default function SpritesSidebar() {
  const dispatch = useDispatch();
  const theme = useTheme();
  const activeLeftPanel = useSelector(
    (state: State) => state.sidebars.activeLeftPanel,
  );

  const railWidth = parseInt(theme.spacing(6).replace("px", ""));
  // Fills #editor-workspace, which already sits below the header inside the card.
  const verticalStyles = {
    top: 0,
    height: "100%",
    background: "#fff",
    borderRight: "solid 1px #ddd",
  } as const;

  return (
    <>
      <Box
        sx={{
          position: "absolute",
          left: 0,
          width: railWidth,
          zIndex: 6,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          pt: 1,
          gap: 0.5,
          ...verticalStyles,
        }}
      >
        <RailButton
          title="Library"
          icon={<CategoryIcon />}
          active={activeLeftPanel === "sprites"}
          onClick={() => dispatch(setLeftPanel("sprites" as LeftPanel))}
        />
        <RailButton
          title="Backgrounds"
          icon={<WallpaperIcon />}
          active={activeLeftPanel === "backgrounds"}
          onClick={() => dispatch(setLeftPanel("backgrounds" as LeftPanel))}
        />
      </Box>

      {/*
        Both sections stay mounted and are toggled with `display` rather than
        conditionally rendered, so their pagination state (page cursor, loaded
        flag) survives opening/closing the panel. Unmounting would reset that
        local state while the loaded list persists in Redux, causing duplicate
        re-fetches. Data loading is gated on the `active` prop instead.
      */}
      <Box
        sx={{
          position: "absolute",
          left: railWidth,
          width: leftDrawerWidth - railWidth,
          zIndex: 5,
          ...verticalStyles,
          display: activeLeftPanel ? "block" : "none",
        }}
      >
        <Box
          sx={{
            height: "100%",
            display: activeLeftPanel === "sprites" ? "block" : "none",
          }}
        >
          <SpritesSection active={activeLeftPanel === "sprites"} />
        </Box>
        <Box
          sx={{
            height: "100%",
            display: activeLeftPanel === "backgrounds" ? "block" : "none",
          }}
        >
          <BackgroundsSection active={activeLeftPanel === "backgrounds"} />
        </Box>
      </Box>
    </>
  );
}
