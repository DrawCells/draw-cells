"use client";

import { Box, ButtonBase, Tooltip, useTheme } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import ChatPanel from '../../Ai/components/ChatPanel';
import { rightDrawerAssistantWidth, rightDrawerWidth } from '../../constants';
import { useFeatureFlag } from '../../FeatureFlags/FeatureFlagsProvider';
import State from '../../stateInterface';
import Icon from '../../ui/Icon';
import { cssVar } from '../../ui/tokens';
import { openRightPanel, RightPanelTab, setRightPanelTab, toggleProperties } from '../actions';
import { Segmented } from './properties/controls';
import NothingSelectedPanel from './properties/NothingSelectedPanel';
import SelectionPanel from './properties/SelectionPanel';
import { useSelection } from './properties/useSelection';
import RailButton from './RailButton';

// Stands in for PropertiesSidebar while the feature flags stream in (they
// decide whether it has an Assistant tab). Same box, no contents, so nothing
// shifts when the real sidebar replaces it.
export function PropertiesSidebarPlaceholder() {
  const theme = useTheme()
  const isOpen = useSelector((state: State) => state.sidebars.isPropertiesOpen)
  const railWidth = parseInt(theme.spacing(6).replace('px', ''))

  return (
    <Box
      aria-busy="true"
      sx={{
        position: 'absolute',
        top: 0,
        right: 0,
        height: '100%',
        width: isOpen ? rightDrawerWidth : railWidth,
        bgcolor: cssVar('surface'),
        borderLeft: `1px solid ${cssVar('line')}`,
        zIndex: 5,
      }}
    />
  )
}

// The right sidebar. Collapsed it is a narrow rail with one icon per tab;
// expanded it shows a collapse chevron beside the tab selector. With the
// ai_agent flag off there is no Assistant tab: one icon, and a plain heading in
// place of the tabs.
export default function PropertiesSidebar() {
  const dispatch = useDispatch()
  const theme = useTheme()
  const isOpen = useSelector((state: State) => state.sidebars.isPropertiesOpen)
  const storedTab = useSelector((state: State) => state.sidebars.rightPanelTab)
  const isAiBusy = useSelector((state: State) => state.sidebars.isAiBusy)
  const isAiAgentEnabled = useFeatureFlag('ai_agent')
  // While an AI turn runs the sidebar sits above the workspace lock so the
  // chat's stop button stays reachable, so it holds the Assistant tab: the
  // properties would otherwise let edits land in the middle of the turn.
  const tab: RightPanelTab = !isAiAgentEnabled ? 'properties' : isAiBusy ? 'assistant' : storedTab

  // Matches the canvas's right margin, so the collapsed rail never covers it.
  const railWidth = parseInt(theme.spacing(6).replace('px', ''))
  const openWidth = tab === 'assistant' ? rightDrawerAssistantWidth : rightDrawerWidth

  return (
    <Box
      sx={{
        position: 'absolute',
        top: 0,
        right: 0,
        height: '100%',
        width: isOpen ? openWidth : railWidth,
        transition: 'width 0.3s ease-out',
        bgcolor: cssVar('surface'),
        borderLeft: `1px solid ${cssVar('line')}`,
        // The workspace lock sits at 1300.
        zIndex: isAiAgentEnabled && isAiBusy ? 1301 : 5,
        overflow: 'hidden',
      }}
    >
      {!isOpen && (
        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', pt: '10px', gap: 0.5}}>
          <RailButton
            title="Properties"
            icon={<Icon name="sliders" size={18} />}
            active={tab === 'properties'}
            disabled={isAiBusy && isAiAgentEnabled}
            onClick={() => dispatch(openRightPanel('properties'))}
            tooltipPlacement="left"
          />
          {isAiAgentEnabled && (
            <RailButton
              title="Assistant"
              icon={<Icon name="sparkle" size={18} />}
              active={tab === 'assistant'}
              onClick={() => dispatch(openRightPanel('assistant'))}
              tooltipPlacement="left"
            />
          )}
        </Box>
      )}

      {/* Stays mounted while collapsed: the chat keeps its conversation in
          component state. */}
      <Box
        sx={{
          height: '100%',
          width: openWidth,
          display: isOpen ? 'flex' : 'none',
          flexDirection: 'column',
          minHeight: 0,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            p: '10px 12px 10px 8px',
            minHeight: 54,
            boxSizing: 'border-box',
            borderBottom: `1px solid ${cssVar('hairline')}`,
            flexShrink: 0,
          }}
        >
          <Tooltip title="Collapse panel" placement="bottom">
            <ButtonBase
              aria-label="Collapse right panel"
              onClick={() => dispatch(toggleProperties())}
              sx={{
                width: 30,
                height: 30,
                flexShrink: 0,
                borderRadius: cssVar('radius-md'),
                color: cssVar('ink-3'),
                '&:hover': {bgcolor: cssVar('hover'), color: cssVar('ink')},
                '&.Mui-focusVisible': {outline: `2px solid ${cssVar('accent')}`, outlineOffset: 1},
              }}
            >
              <Icon name="chevron-right" size={16} />
            </ButtonBase>
          </Tooltip>
          {isAiAgentEnabled ? (
            <Segmented
              role="tablist"
              ariaLabel="Right panel"
              value={tab}
              onChange={(value: RightPanelTab) => dispatch(setRightPanelTab(value))}
              options={[
                {value: 'properties', label: 'Properties', icon: <Icon name="sliders" size={14} />, disabled: isAiBusy},
                {value: 'assistant', label: 'Assistant', icon: <Icon name="sparkle" size={14} />},
              ]}
            />
          ) : (
            <Box component="h2" sx={{m: 0, pl: 0.5, font: `600 14px ${cssVar('font-sans')}`, color: cssVar('ink')}}>
              Properties
            </Box>
          )}
        </Box>
        <Box sx={{flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column'}}>
          {isOpen && tab === 'properties' && <PropertiesPanel />}
          {isAiAgentEnabled && (
            <Box sx={{height: '100%', display: tab === 'assistant' ? 'block' : 'none'}}>
              <ChatPanel />
            </Box>
          )}
        </Box>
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
