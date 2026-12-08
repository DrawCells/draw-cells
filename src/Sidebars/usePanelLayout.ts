import { useSelector } from "react-redux";
import {
  framesRailHeight,
  framesStripHeight,
  leftDrawerWidth,
  panelRailWidth,
  rightDrawerAssistantWidth,
  rightDrawerWidth,
} from "../constants";
import State from "../stateInterface";

// How much of the workspace each panel takes: the left panel and the right
// panel on either side, the frames strip along the bottom between them. The
// canvas takes what's left, so nothing lies over it.
export function usePanelLayout() {
  const isLeftOpen = useSelector((state: State) => state.sidebars.isSpritesOpen);
  const isRightOpen = useSelector((state: State) => state.sidebars.isPropertiesOpen);
  const rightPanelTab = useSelector((state: State) => state.sidebars.rightPanelTab);
  const isFramesOpen = useSelector((state: State) => state.sidebars.isFramesOpen);

  return {
    leftWidth: isLeftOpen ? leftDrawerWidth : panelRailWidth,
    rightWidth: isRightOpen
      ? rightPanelTab === "assistant"
        ? rightDrawerAssistantWidth
        : rightDrawerWidth
      : panelRailWidth,
    framesHeight: isFramesOpen ? framesStripHeight : framesRailHeight,
  };
}
