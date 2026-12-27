"use client";

import { Box } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import ChatPanel from '../../Ai/components/ChatPanel';
import { panelRailWidth, rightPanelAssistantWidth, rightPanelWidth } from '../../constants';
import { useFeatureFlag } from '../../FeatureFlags/FeatureFlagsProvider';
import State from '../../stateInterface';
import Icon from '../../ui/Icon';
import { cssVar } from '../../ui/tokens';
import { RightPanelTab, toggleRightPanel } from '../actions';
import NothingSelectedPanel from './properties/NothingSelectedPanel';
import SelectionPanel from './properties/SelectionPanel';
import { useSelection } from './properties/useSelection';
import RailButton from './RailButton';

const sidebarSx = {
  position: 'absolute',
  top: 0,
  right: 0,
  height: '100%',
  bgcolor: cssVar('surface'),
  borderLeft: `1px solid ${cssVar('line')}`,
  overflow: 'hidden',
  display: 'flex',
} as const;

// Stands in for PropertiesSidebar while the feature flags stream in (they
// decide whether it has an Assistant tab). Same box, no contents, so nothing
// shifts when the real sidebar replaces it.
export function PropertiesSidebarPlaceholder() {
  const isOpen = useSelector((state: State) => state.sidebars.isPropertiesOpen)
  return (
    <Box
      aria-busy="true"
      sx={{...sidebarSx, width: panelRailWidth + (isOpen ? rightPanelWidth : 0), zIndex: 5}}
    />
  )
}

// The right sidebar: the open tab's panel, and a rail with an icon per tab
// along the window's edge that always shows. An icon opens its tab, or closes
// the panel when its tab is open. With the ai_agent flag off there is no
// Assistant tab.
export default function PropertiesSidebar() {
  const dispatch = useDispatch()
  const isOpen = useSelector((state: State) => state.sidebars.isPropertiesOpen)
  const storedTab = useSelector((state: State) => state.sidebars.rightPanelTab)
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy)
  const isAiAgentEnabled = useFeatureFlag('ai_agent')
  // While an AI turn runs the sidebar sits above the workspace lock so the
  // chat's stop button stays reachable, so it holds the Assistant tab: the
  // properties would otherwise let edits land in the middle of the turn.
  const tab: RightPanelTab = !isAiAgentEnabled ? 'properties' : isAiBusy ? 'assistant' : storedTab
  const panelWidth = tab === 'assistant' ? rightPanelAssistantWidth : rightPanelWidth

  return (
    <Box
      sx={{
        ...sidebarSx,
        width: panelRailWidth + (isOpen ? panelWidth : 0),
        transition: 'width 0.3s ease-out',
        // The panel comes before the rail, so while closed it overflows off
        // the left and the rail stays in view along the edge.
        justifyContent: 'flex-end',
        // The workspace lock sits at 1300.
        zIndex: isAiAgentEnabled && isAiBusy ? 1301 : 5,
      }}
    >
      {/* Stays mounted while closed: the chat keeps its conversation in
          component state. */}
      <Box
        sx={{
          width: panelWidth,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          borderRight: `1px solid ${cssVar('hairline')}`,
        }}
      >
        {isOpen && tab === 'properties' && <PropertiesPanel />}
        {isAiAgentEnabled && (
          <Box sx={{height: '100%', display: tab === 'assistant' ? 'block' : 'none'}}>
            <ChatPanel />
          </Box>
        )}
      </Box>
      <Box
        component="nav"
        aria-label="Right panel"
        sx={{
          width: panelRailWidth,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0.5,
          py: '10px',
          boxSizing: 'border-box',
        }}
      >
        <RailButton
          title="Properties"
          icon={<Icon name="sliders" size={18} />}
          active={isOpen && tab === 'properties'}
          disabled={isAiBusy && isAiAgentEnabled}
          onClick={() => dispatch(toggleRightPanel('properties'))}
          tooltipPlacement="left"
        />
        {isAiAgentEnabled && (
          <RailButton
            title="Assistant"
            icon={<Icon name="sparkle" size={18} />}
            active={isOpen && tab === 'assistant'}
            // Closing it mid-turn would hide the stop button.
            disabled={isAiBusy && isOpen}
            onClick={() => dispatch(toggleRightPanel('assistant'))}
            tooltipPlacement="left"
          />
        )}
      </Box>
    </Box>
  );
}

// The Properties tab: the selection's properties, or the frame's and the
// presentation's when nothing is selected.
function PropertiesPanel() {
  const selection = useSelection()
  return selection.first ? <SelectionPanel selection={selection} /> : <NothingSelectedPanel />
}
