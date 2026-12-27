"use client";

import { Box } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { leftPanelWidth, panelRailWidth } from "../../constants";
import State from "../../stateInterface";
import Icon, { IconName } from "../../ui/Icon";
import { cssVar } from "../../ui/tokens";
import { LeftPanelTab, toggleLeftPanel } from "../actions";
import LayersPanel from "./LayersPanel";
import { BackgroundChoices, BackgroundSettings, useBackgroundTab } from "./properties/BackgroundPicker";
import { ArrowsPanel, TextPanel } from "./PresetsPanels";
import RailButton from "./RailButton";
import SpritesSection from "./SpritesSection";

const TABS: { tab: LeftPanelTab; title: string; rail: string; icon: IconName }[] = [
  { tab: "library", title: "Library", rail: "Library", icon: "library" },
  { tab: "text", title: "Text", rail: "Text (T)", icon: "text" },
  { tab: "arrows", title: "Arrows", rail: "Arrows (A)", icon: "arrow" },
  { tab: "backgrounds", title: "Backgrounds", rail: "Backgrounds", icon: "image" },
  { tab: "layers", title: "Layers", rail: "Layers", icon: "layers" },
];

// The left sidebar, after the design: a rail with an icon per tab that always
// shows, and the open tab's panel beside it. An icon opens its tab, or closes
// the panel when its tab is open.
export default function LeftSidebar() {
  const dispatch = useDispatch();
  const isOpen = useSelector((state: State) => state.sidebars.isSpritesOpen);
  const tab = useSelector((state: State) => state.sidebars.leftPanelTab);
  const title = TABS.find((t) => t.tab === tab)?.title ?? "";

  return (
    <Box
      sx={{
        position: "absolute",
        top: 0,
        left: 0,
        height: "100%",
        width: panelRailWidth + (isOpen ? leftPanelWidth : 0),
        transition: "width 0.3s ease-out",
        bgcolor: cssVar("surface"),
        borderRight: `1px solid ${cssVar("line")}`,
        zIndex: 6,
        overflow: "hidden",
        display: "flex",
      }}
    >
      <Box
        component="nav"
        aria-label="Left panel"
        sx={{
          width: panelRailWidth,
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 0.5,
          py: "10px",
          boxSizing: "border-box",
        }}
      >
        {TABS.map((t) => (
          <Box key={t.tab} sx={{ display: "contents" }}>
            {t.tab === "layers" && <Box aria-hidden sx={{ width: 24, height: "1px", bgcolor: cssVar("line"), my: 0.5 }} />}
            <RailButton
              title={t.rail}
              icon={<Icon name={t.icon} size={18} />}
              active={isOpen && tab === t.tab}
              onClick={() => dispatch(toggleLeftPanel(t.tab))}
            />
          </Box>
        ))}
      </Box>

      {/* The library stays mounted while hidden, so its search and scroll
          position survive. Loading is gated on `active`. */}
      <Box
        sx={{
          width: leftPanelWidth,
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          borderLeft: `1px solid ${cssVar("hairline")}`,
        }}
      >
        <Box sx={{ p: "14px 12px 0 14px", flexShrink: 0 }}>
          <Box component="h2" sx={{ m: 0, font: `700 16px ${cssVar("font-display")}`, color: cssVar("ink") }}>
            {title}
          </Box>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, display: tab === "library" ? "flex" : "none", flexDirection: "column" }}>
          <SpritesSection active={isOpen && tab === "library"} />
        </Box>
        {tab === "text" && <TextPanel />}
        {tab === "arrows" && <ArrowsPanel />}
        {isOpen && tab === "backgrounds" && <BackgroundsPanel />}
        {isOpen && tab === "layers" && <LayersPanel />}
      </Box>
    </Box>
  );
}

// The Backgrounds tab: the same picker as the properties panel and the
// properties bar's Background menu, with the images filling the panel.
function BackgroundsPanel() {
  const [tab, setTab] = useBackgroundTab();
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: "10px", p: "12px 12px 16px" }}>
      <BackgroundChoices tab={tab} onTabChange={setTab} fill />
      <BackgroundSettings labelWidth={40} actionsInset={0} imageSettings={tab === "library"} />
    </Box>
  );
}
