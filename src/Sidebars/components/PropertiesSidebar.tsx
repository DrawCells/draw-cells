import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import TuneIcon from '@mui/icons-material/Tune';
import { Box, IconButton, Input, MenuItem, Select, Slider, Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, Tooltip, Typography, useTheme } from '@mui/material';
import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'next/navigation';
import ChatPanel from '../../Ai/components/ChatPanel';
import { setCanvasSize, setGridSize, setShowGrid } from '../../Canvas/actions';
import { GRID_SIZES } from '../../Canvas/grid';
import { CANVAS_MAX_SIZE, CANVAS_MIN_SIZE, CANVAS_SIZE_PRESETS, rightDrawerAssistantWidth, rightDrawerWidth } from '../../constants';
import { useFeatureFlag } from '../../FeatureFlags/FeatureFlagsProvider';
import { setFrameTitle, updateSpritesByIds } from '../../Frames/actions';
import { resizePresentationCanvas } from '../../Header/actions';
import { getFrameLabel, isArrowSprite, isTextSprite } from '../../Frames/reducers/frames';
import State from '../../stateInterface';
import { openRightPanel, RightPanelTab, setRightPanelTab, toggleProperties } from '../actions';
import RailButton from './RailButton';

// The sidebar displays the first selected sprite's values but applies edits to
// every selected sprite. Sprite mutations are id-addressed, so this reads the
// selection here and passes the ids down to the action. `currentSprites` is
// selected (rather than a derived id array) so the reference stays stable and
// useSelector doesn't re-render on every unrelated store change.
function useUpdateSelectedSprites() {
  const dispatch = useDispatch();
  const currentSprites = useSelector((state: State) => state.frames.currentSprites);
  return (fields: Record<string, any>) =>
    dispatch(updateSpritesByIds({ ids: currentSprites.map((s) => s.id), fields }));
}

function ColorInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <Input
      type="color"
      disableUnderline
      value={value}
      onChange={onChange}
      sx={{
        '& input[type=color]': {
          width: 56,
          height: 28,
          padding: 0,
          cursor: 'pointer',
        },
        '& input[type=color]::-webkit-color-swatch-wrapper': { padding: 0 },
        '& input[type=color]::-webkit-color-swatch': {
          border: '1px solid #ccc',
          borderRadius: '4px',
        },
        '& input[type=color]::-moz-color-swatch': {
          border: '1px solid #ccc',
          borderRadius: '4px',
        },
      }}
    />
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <TableRow>
      <TableCell colSpan={2}>
        <Typography align="center" variant="body2" style={{ fontWeight: 'bold' }}>{title}</Typography>
      </TableCell>
    </TableRow>
  );
}

// The current frame's title. Like the canvas size it commits on Enter or blur,
// so a rename is one undo entry rather than one per keystroke. Clearing the
// field removes the custom title and the frame falls back to "Frame N".
function FrameProperties() {
  const dispatch = useDispatch();
  const currentFrame = useSelector((state: State) => state.frames.currentFrame);
  const frames = useSelector((state: State) => state.frames.frames);
  const index = frames.findIndex((f) => f.id === currentFrame.id);
  const positionLabel = getFrameLabel(null, index);
  const savedTitle = getFrameLabel(currentFrame, index) === positionLabel ? '' : currentFrame.title.trim();

  const [draft, setDraft] = useState(savedTitle);

  // Follow the store when switching frames, undoing, or loading.
  useEffect(() => {
    setDraft(savedTitle);
  }, [currentFrame.id, savedTitle]);

  const commit = () => {
    if (draft.trim() !== savedTitle) {
      dispatch(setFrameTitle(currentFrame.id, draft));
    }
  };

  return (
    <>
      <SectionHeader title="Frame" />
      <TableRow key="frameTitle">
        <TableCell>Title</TableCell>
        <TableCell>
          <Input
            value={draft}
            placeholder={positionLabel}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') {
                setDraft(savedTitle);
                (e.target as HTMLInputElement).blur();
              }
            }}
          />
        </TableCell>
      </TableRow>
    </>
  );
}

const isValidCanvasSize = (n: number) =>
  Number.isInteger(n) && n >= CANVAS_MIN_SIZE && n <= CANVAS_MAX_SIZE;

// The presentation's canvas size. A preset applies on pick; typed width/height
// apply on Enter or blur rather than per keystroke, since each apply is a DB
// write and intermediate values (typing 1200 passes through 120) would resize
// the canvas. Sprites keep their coordinates, so shrinking the canvas can leave
// some outside it.
function CanvasProperties() {
  const dispatch = useDispatch();
  const { id: presentationId } = useParams<{ id: string }>();
  const width = useSelector((state: State) => state.canvas.width);
  const height = useSelector((state: State) => state.canvas.height);

  const [draftWidth, setDraftWidth] = useState(String(width));
  const [draftHeight, setDraftHeight] = useState(String(height));
  const [saveError, setSaveError] = useState(false);

  // Follow the store when the size changes underneath (presentation load, or a
  // failed save rolling back).
  useEffect(() => {
    setDraftWidth(String(width));
    setDraftHeight(String(height));
  }, [width, height]);

  const parsedWidth = Number(draftWidth);
  const parsedHeight = Number(draftHeight);
  const widthValid = isValidCanvasSize(parsedWidth);
  const heightValid = isValidCanvasSize(parsedHeight);
  const matchingPreset = CANVAS_SIZE_PRESETS.find(
    (p) => p.width === width && p.height === height,
  );

  const applySize = async (newWidth: number, newHeight: number) => {
    if (!isValidCanvasSize(newWidth) || !isValidCanvasSize(newHeight)) return;
    if (newWidth === width && newHeight === height) return;
    const previous = { width, height };
    setSaveError(false);
    dispatch(setCanvasSize(newWidth, newHeight));
    const { success } = await resizePresentationCanvas(presentationId, newWidth, newHeight);
    if (!success) {
      dispatch(setCanvasSize(previous.width, previous.height));
      setSaveError(true);
    }
  };

  // Commit typed values; an invalid field snaps back to the current size.
  const commitDraft = () => {
    if (widthValid && heightValid) {
      applySize(parsedWidth, parsedHeight);
    } else {
      setDraftWidth(String(width));
      setDraftHeight(String(height));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
  };

  return (
    <>
      <SectionHeader title="Canvas" />
      <TableRow key="canvasPreset">
        <TableCell>Preset</TableCell>
        <TableCell>
          <Select
            value={matchingPreset?.label ?? 'custom'}
            onChange={(e) => {
              const preset = CANVAS_SIZE_PRESETS.find((p) => p.label === e.target.value);
              if (preset) applySize(preset.width, preset.height);
            }}
            size="small"
            fullWidth
          >
            {CANVAS_SIZE_PRESETS.map((p) => (
              <MenuItem key={p.label} value={p.label}>
                {p.label}
              </MenuItem>
            ))}
            <MenuItem value="custom" disabled>Custom</MenuItem>
          </Select>
        </TableCell>
      </TableRow>
      <TableRow key="canvasWidth">
        <TableCell>Width</TableCell>
        <TableCell>
          <Input
            type="number"
            value={draftWidth}
            error={!widthValid}
            onChange={(e) => setDraftWidth(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={handleKeyDown}
            inputProps={{ min: CANVAS_MIN_SIZE, max: CANVAS_MAX_SIZE }}
          />
        </TableCell>
      </TableRow>
      <TableRow key="canvasHeight">
        <TableCell>Height</TableCell>
        <TableCell>
          <Input
            type="number"
            value={draftHeight}
            error={!heightValid}
            onChange={(e) => setDraftHeight(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={handleKeyDown}
            inputProps={{ min: CANVAS_MIN_SIZE, max: CANVAS_MAX_SIZE }}
          />
        </TableCell>
      </TableRow>
      <TableRow key="canvasHint">
        <TableCell colSpan={2}>
          <Typography
            variant="caption"
            color={saveError ? 'error' : 'text.secondary'}
            component="p"
          >
            {saveError
              ? "Couldn't save the new size. Please try again."
              : `Whole numbers from ${CANVAS_MIN_SIZE}–${CANVAS_MAX_SIZE}. Content keeps its position.`}
          </Typography>
        </TableCell>
      </TableRow>
    </>
  );
}

// Grid overlay settings. They're a per-browser preference rather than part of
// the presentation, so they change the store only (no save, no undo entry);
// the canvas writes them to localStorage.
function GridProperties() {
  const dispatch = useDispatch();
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);

  return (
    <>
      <SectionHeader title="Grid" />
      <TableRow key="gridShow">
        <TableCell>Show grid</TableCell>
        <TableCell>
          <Switch
            checked={showGrid}
            onChange={(e) => dispatch(setShowGrid(e.target.checked))}
            size="small"
            inputProps={{ 'aria-label': 'Show grid' }}
          />
        </TableCell>
      </TableRow>
      <TableRow key="gridSize">
        <TableCell>Size</TableCell>
        <TableCell>
          <Select
            value={gridSize}
            onChange={(e) => dispatch(setGridSize(Number(e.target.value)))}
            size="small"
            fullWidth
          >
            {GRID_SIZES.map((size) => (
              <MenuItem key={size} value={size}>
                {size} px
              </MenuItem>
            ))}
          </Select>
        </TableCell>
      </TableRow>
      <TableRow key="gridHint">
        <TableCell colSpan={2}>
          <Typography variant="caption" color="text.secondary" component="p">
            Objects snap to the grid while it shows. Hold Alt/Option to place
            them freely. ⌘' shows or hides it.
          </Typography>
        </TableCell>
      </TableRow>
    </>
  );
}

function TextProperties({ currentSprite }: any) {
  const updateSelected = useUpdateSelectedSprites();

  // Local state so the field stays responsive while typing; the store update
  // (which is undo-tracked) is debounced so a burst of typing is one undo entry.
  const [textValue, setTextValue] = useState(currentSprite?.text ?? '');
  const timer = useRef<any>(null);
  const spriteId = currentSprite?.id;

  // Reset to the store value when a different sprite is selected, and drop any
  // pending debounced dispatch so it can't land on the newly selected sprite.
  useEffect(() => {
    setTextValue(currentSprite?.text ?? '');
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spriteId]);

  const commit = (value: string) => {
    if (value !== (currentSprite?.text ?? '')) {
      updateSelected({ text: value });
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    const value = e.target.value;
    setTextValue(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(value), 400);
  };

  // Flush immediately on blur (e.g. clicking another sprite) so we don't lose
  // the last keystrokes still inside the debounce window.
  const handleBlur = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    commit(textValue);
  };

  return (
    <>
      <SectionHeader title="Text" />
      <TableRow key="text">
        <TableCell>Text</TableCell>
        <TableCell>
          <Input
            multiline
            value={textValue}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </TableCell>
      </TableRow>
      <TableRow key="fontSize">
        <TableCell>Font Size</TableCell>
        <TableCell>
          <Input
            type="number"
            value={currentSprite?.fontSize ?? ''}
            onChange={(e) => updateSelected({ fontSize: parseInt(e.target.value) || 0 })}
          />
        </TableCell>
      </TableRow>
      <TableRow key="fill">
        <TableCell>Color</TableCell>
        <TableCell>
          <ColorInput
            value={currentSprite?.fill || '#000000'}
            onChange={(e) => updateSelected({ fill: e.target.value })}
          />
        </TableCell>
      </TableRow>
      <TableRow key="fontFamily">
        <TableCell>Font</TableCell>
        <TableCell>
          <Select
            size="small"
            value={currentSprite?.fontFamily || 'Arial'}
            onChange={(e) => updateSelected({ fontFamily: e.target.value })}
          >
            <MenuItem value="Arial">Arial</MenuItem>
            <MenuItem value="Times New Roman">Times New Roman</MenuItem>
            <MenuItem value="Courier New">Courier New</MenuItem>
            <MenuItem value="Georgia">Georgia</MenuItem>
            <MenuItem value="Verdana">Verdana</MenuItem>
          </Select>
        </TableCell>
      </TableRow>
      <TableRow key="align">
        <TableCell>Align</TableCell>
        <TableCell>
          <Select
            size="small"
            value={currentSprite?.align || 'left'}
            onChange={(e) => updateSelected({ align: e.target.value })}
          >
            <MenuItem value="left">Left</MenuItem>
            <MenuItem value="center">Center</MenuItem>
            <MenuItem value="right">Right</MenuItem>
          </Select>
        </TableCell>
      </TableRow>
      <TableRow key="fontStyle">
        <TableCell>Style</TableCell>
        <TableCell>
          <Select
            size="small"
            value={currentSprite?.fontStyle || 'normal'}
            onChange={(e) => updateSelected({ fontStyle: e.target.value })}
          >
            <MenuItem value="normal">Normal</MenuItem>
            <MenuItem value="bold">Bold</MenuItem>
            <MenuItem value="italic">Italic</MenuItem>
            <MenuItem value="italic bold">Bold Italic</MenuItem>
          </Select>
        </TableCell>
      </TableRow>
    </>
  );
}

function ArrowProperties({ currentSprite }: any) {
  const updateSelected = useUpdateSelectedSprites();
  return (
    <>
      <SectionHeader title="Arrow" />
      <TableRow key="stroke">
        <TableCell>Color</TableCell>
        <TableCell>
          <ColorInput
            value={currentSprite?.stroke || '#000000'}
            onChange={(e) => updateSelected({ stroke: e.target.value })}
          />
        </TableCell>
      </TableRow>
    </>
  );
}

function ChaoticAnimationProperties({currentSprite}: any) {
  const updateSelected = useUpdateSelectedSprites()
  const [rangeOfMovementSlider, setRangeOfMovementSlider] = useState(currentSprite.rangeOfMovement)
  const [nrOfIterationsSlider, setNrOfIterationsSlider] = useState(currentSprite.nrOfIterations)

  useEffect(() => {
    setRangeOfMovementSlider(currentSprite.rangeOfMovement)
    setNrOfIterationsSlider(currentSprite.nrOfIterations)
  }, [currentSprite])

  return (
    <>
      {/* <TableRow key="minTravelDistance">
        <TableCell>Min. Travel Distance</TableCell>
        <TableCell>
          <Input
            type="number"
            value={currentSprite?.minTravelDistance || ''}
            onChange={(e) => updateSelected({ minTravelDistance: parseInt(e.target.value) })}
          />
        </TableCell>
      </TableRow> */}
      <TableRow key="rangeOfMovement">
        <TableCell>Narrow/Wide</TableCell>
        <TableCell>
          {/* <Input
            type="number"
            value={currentSprite?.rangeOfMovement || ''}
            onChange={(e) => updateSelected({ rangeOfMovement: parseInt(e.target.value) })}
          /> */}
          <Slider
            step={10}
            min={10}
            max={500}
            valueLabelDisplay="auto"
            onChange={(e, newValue) => setRangeOfMovementSlider(newValue)}
            onChangeCommitted={(e, newValue) => updateSelected({ rangeOfMovement: newValue })}
            value={rangeOfMovementSlider}
          />
        </TableCell>
      </TableRow>
      <TableRow key="nrOfIterations">
        <TableCell>Slow/Fast</TableCell>
        <TableCell>
          {/* <Input
            type="number"
            value={currentSprite?.nrOfIterations || ''}
            onChange={(e) => updateSelected({ nrOfIterations: parseInt(e.target.value || '0') })}
          /> */}
          <Slider
            step={1}
            min={1}
            max={30}
            valueLabelDisplay="auto"
            onChange={(e, newValue) => setNrOfIterationsSlider(newValue)}
            onChangeCommitted={(e, newValue) => updateSelected({ nrOfIterations: newValue })}
            value={nrOfIterationsSlider}
          />
        </TableCell>
      </TableRow>
    </>
  )
}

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
        bgcolor: '#fff',
        borderLeft: 'solid 1px #ddd',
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
        bgcolor: '#fff',
        borderLeft: 'solid 1px #ddd',
        // The workspace lock sits at 1300.
        zIndex: isAiAgentEnabled && isAiBusy ? 1301 : 5,
        overflow: 'hidden',
      }}
    >
      {!isOpen && (
        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 1, gap: 0.5}}>
          <RailButton
            title="Properties"
            icon={<TuneIcon />}
            active={tab === 'properties'}
            disabled={isAiBusy && isAiAgentEnabled}
            onClick={() => dispatch(openRightPanel('properties'))}
            tooltipPlacement="left"
          />
          {isAiAgentEnabled && (
            <RailButton
              title="Assistant"
              icon={<AutoAwesomeIcon />}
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
            pl: 0.5,
            pr: 1,
            borderBottom: 'solid 1px #e2e7e4',
            flexShrink: 0,
          }}
        >
          <Tooltip title="Collapse panel" placement="bottom">
            <IconButton size="small" aria-label="Collapse right panel" onClick={() => dispatch(toggleProperties())}>
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {isAiAgentEnabled ? (
            <Tabs
              value={tab}
              onChange={(_, value: RightPanelTab) => dispatch(setRightPanelTab(value))}
              variant="fullWidth"
              aria-label="Right panel"
              sx={{flexGrow: 1, minHeight: 48}}
            >
              <Tab
                value="properties"
                label="Properties"
                icon={<TuneIcon sx={{fontSize: 18}} />}
                iconPosition="start"
                disabled={isAiBusy}
                sx={{minHeight: 48, textTransform: 'none', fontSize: 14}}
              />
              <Tab
                value="assistant"
                label="Assistant"
                icon={<AutoAwesomeIcon sx={{fontSize: 18}} />}
                iconPosition="start"
                sx={{minHeight: 48, textTransform: 'none', fontSize: 14}}
              />
            </Tabs>
          ) : (
            <Typography variant="subtitle1" sx={{lineHeight: '48px'}}>Properties</Typography>
          )}
        </Box>
        <Box sx={{flexGrow: 1, minHeight: 0}}>
          {isOpen && tab === 'properties' && <PropertiesTable />}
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

function PropertiesTable() {
  const updateSelected = useUpdateSelectedSprites()
  const currentSprites = useSelector((state: State) => state.frames.currentSprites)
  const currentSprite = currentSprites.length <= 0 ? null : currentSprites[0]

  return (
      <div style={{height: '100%', overflowY: 'auto'}}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Propety</TableCell>
              <TableCell>Value</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {currentSprite ? (
              <>
                <TableRow>
                  <TableCell colSpan={2}>
                    <Typography align="center" variant="body2" style={{fontWeight: 'bold'}}>Display</Typography>
                  </TableCell>
                </TableRow>
                <TableRow key="id">
                  <TableCell>id</TableCell>
                  <TableCell>
                    <Input
                      value={currentSprite?.id || ''}
                      onChange={(e) => updateSelected({ id: e.target.value })}
                    />
                  </TableCell>
                </TableRow>
                <TableRow key="positionX">
                  <TableCell>Position X</TableCell>
                  <TableCell>
                    <Input
                      value={currentSprite?.position.x || ''}
                      onChange={(e) => updateSelected({ positionX: e.target.value })}
                    />
                  </TableCell>
                </TableRow>
                <TableRow key="positionY">
                  <TableCell>Position Y</TableCell>
                  <TableCell>
                    <Input
                      value={currentSprite?.position.y || ''}
                      onChange={(e) => updateSelected({ positionY: e.target.value })}
                    />
                  </TableCell>
                </TableRow>
                <TableRow key="zIndex">
                  <TableCell>z-index</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      value={currentSprite?.zIndex || ''}
                      onChange={(e) => updateSelected({ zIndex: e.target.value })}
                    />
                  </TableCell>
                </TableRow>
                {currentSprite && isTextSprite(currentSprite) && (
                  <TextProperties currentSprite={currentSprite} />
                )}
                {currentSprite && isArrowSprite(currentSprite) && (
                  <ArrowProperties currentSprite={currentSprite} />
                )}
                <TableRow>
                  <TableCell colSpan={2}>
                    <Typography align="center" variant="body2" style={{fontWeight: 'bold'}}>Animation</Typography>
                  </TableCell>
                </TableRow>
                <TableRow key="duration">
                  <TableCell>Duration</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      value={currentSprite?.duration || ''}
                      onChange={(e) => updateSelected({ duration: parseInt(e.target.value) })}
                    />
                  </TableCell>
                </TableRow>
                <TableRow key="animationType">
                  <TableCell>Animation Type</TableCell>
                  <TableCell>
                    <Select
                      value={currentSprite?.animationType || ''}
                      onChange={(e) => updateSelected({ animationType: e.target.value })}
                      size="small"
                    >
                      <MenuItem value="LINEAR">Linear</MenuItem>
                      <MenuItem value="CHAOTIC">Chaotic</MenuItem>
                      <MenuItem value="CIRCULAR">Circular</MenuItem>
                    </Select>
                  </TableCell>
                </TableRow>
                {currentSprite?.animationType === 'CHAOTIC' && (
                  <ChaoticAnimationProperties currentSprite={currentSprite} />
                )}
                {currentSprite?.animationType === 'CIRCULAR' && (<TableRow key="circleDirection">
                  <TableCell>Circle Direction</TableCell>
                  <TableCell>
                    <Select
                      value={currentSprite?.circleDirection || 1}
                      onChange={(e) => updateSelected({ circleDirection: e.target.value })}
                      size="small"
                    >
                      <MenuItem value={1}>Upwards</MenuItem>
                      <MenuItem value={-1}>Downwards</MenuItem>
                    </Select>
                  </TableCell>
                </TableRow>)}
                {currentSprite?.animationType === 'CIRCULAR' && (<TableRow key="angle">
                  <TableCell>Angle</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      value={currentSprite?.angle || ''}
                      onChange={(e) => updateSelected({ angle: e.target.value })}
                    />
                  </TableCell>
                </TableRow>)}
              </>
            ) : (
              <>
                <FrameProperties />
                <CanvasProperties />
                <GridProperties />
              </>
            )}
          </TableBody>
        </Table>
      </div>
  );
}