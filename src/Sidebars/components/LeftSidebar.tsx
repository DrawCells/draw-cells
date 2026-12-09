"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { leftDrawerWidth, panelRailWidth } from "../../constants";
import State from "../../stateInterface";
import Icon from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { LeftPanelTab, openLeftPanel, setLeftPanelTab, toggleSprites } from "../actions";
import LayersPanel from "./LayersPanel";
import { Segmented } from "./properties/controls";
import RailButton from "./RailButton";
import SpritesSection from "./SpritesSection";

// The left sidebar, after the design. Collapsed it is a narrow rail with an
// icon per tab; expanded it shows the Library / Layers switch beside a
// collapse chevron.
export default function LeftSidebar() {
  const dispatch = useDispatch();
  const isOpen = useSelector((state: State) => state.sidebars.isSpritesOpen);
  const tab = useSelector((state: State) => state.sidebars.leftPanelTab);

  return (
    <Box
      sx={{
        position: "absolute",
        top: 0,
        left: 0,
        height: "100%",
        width: isOpen ? leftDrawerWidth : panelRailWidth,
        transition: "width 0.3s ease-out",
        bgcolor: cssVar("surface"),
        borderRight: `1px solid ${cssVar("line")}`,
        zIndex: 6,
        overflow: "hidden",
      }}
    >
      {!isOpen && (
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", pt: "10px", gap: 0.5 }}>
          <RailButton
            title="Library"
            icon={<Icon name="library" size={18} />}
            active={tab === "library"}
            onClick={() => dispatch(openLeftPanel("library"))}
          />
          <RailButton
            title="Layers"
            icon={<Icon name="layers" size={18} />}
            active={tab === "layers"}
            onClick={() => dispatch(openLeftPanel("layers"))}
          />
        </Box>
      )}

      {/* The library stays mounted while collapsed or on Layers, so its
          search and scroll position survive. Loading is gated on `active`. */}
      <Box
        sx={{
          height: "100%",
          width: leftDrawerWidth,
          display: isOpen ? "flex" : "none",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            p: "10px 8px 10px 12px",
            minHeight: 54,
            boxSizing: "border-box",
            borderBottom: `1px solid ${cssVar("hairline")}`,
            flexShrink: 0,
          }}
        >
          <Segmented<LeftPanelTab>
            role="tablist"
            ariaLabel="Left panel"
            value={tab}
            onChange={(value) => dispatch(setLeftPanelTab(value))}
            options={[
              { value: "library", label: "Library", icon: <Icon name="library" size={14} /> },
              { value: "layers", label: "Layers", icon: <Icon name="layers" size={14} /> },
            ]}
          />
          <Tooltip title="Collapse panel" placement="bottom">
            <ButtonBase
              aria-label="Collapse left panel"
              onClick={() => dispatch(toggleSprites())}
              sx={{
                width: 30,
                height: 30,
                flexShrink: 0,
                borderRadius: cssVar("radius-md"),
                color: cssVar("ink-3"),
                "&:hover": { bgcolor: cssVar("hover"), color: cssVar("ink") },
                "&.Mui-focusVisible": { outline: `2px solid ${cssVar("accent")}`, outlineOffset: 1 },
              }}
            >
              <Icon name="chevron-left" size={16} />
            </ButtonBase>
          </Tooltip>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, display: tab === "library" ? "flex" : "none", flexDirection: "column" }}>
          <SpritesSection active={isOpen && tab === "library"} />
        </Box>
        {isOpen && tab === "layers" && <LayersPanel />}
      </Box>
    </Box>
  );
}
