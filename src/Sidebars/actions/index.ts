export const Actions = {
  TOGGLE_SPRITES: "TOGGLE_SPRITES",
  SET_LEFT_PANEL: "SET_LEFT_PANEL",
  TOGGLE_FRAMES: "TOGGLE_FRAMES",
  TOGGLE_PROPERTIES: "TOGGLE_PROPERTIES",
  SET_RIGHT_PANEL_TAB: "SET_RIGHT_PANEL_TAB",
  OPEN_RIGHT_PANEL: "OPEN_RIGHT_PANEL",
  SET_SELECTION_TAB: "SET_SELECTION_TAB",
  SET_AI_BUSY: "SET_AI_BUSY",
  LOAD_BACKGROUNDS: "LOAD_BACKGROUNDS",
  LOAD_SPRITES: "LOAD_SPRITES",
};

export type LeftPanel = "sprites" | "backgrounds";

// The right sidebar's tabs: the selection's properties, or the AI assistant.
export type RightPanelTab = "properties" | "assistant";

export const toggleSprites = () => ({
  type: Actions.TOGGLE_SPRITES,
});

// Opens the given left-rail panel, or closes it if it is already active.
export const setLeftPanel = (panel: LeftPanel) => ({
  type: Actions.SET_LEFT_PANEL,
  payload: panel,
});

export const toggleFrames = () => ({
  type: Actions.TOGGLE_FRAMES,
});

export const toggleProperties = () => ({
  type: Actions.TOGGLE_PROPERTIES,
});

export const setRightPanelTab = (tab: RightPanelTab) => ({
  type: Actions.SET_RIGHT_PANEL_TAB,
  payload: tab,
});

// The collapsed right rail's icons: expand the sidebar on that tab.
export const openRightPanel = (tab: RightPanelTab) => ({
  type: Actions.OPEN_RIGHT_PANEL,
  payload: tab,
});

// The selection's properties: Design or Animate.
export type SelectionTab = "design" | "animate";

// Switches the selection's properties to that tab. With `open`, also expands
// the right sidebar on Properties (the object toolbar's name and Animate
// buttons).
export const setSelectionTab = (tab: SelectionTab, open = false) => ({
  type: Actions.SET_SELECTION_TAB,
  payload: { tab, open },
});

// True while an AI turn is editing the presentation. The editor locks while it
// is set: the turn reads the canvas between tool calls, and a user edit landing
// mid-turn would also be folded into the turn's single undo step.
export const setAiBusy = (busy: boolean) => ({
  type: Actions.SET_AI_BUSY,
  payload: busy,
});

export const loadBackgrounds = (payload: {
  backgrounds: Array<any>;
  nextPageToken: string | null;
}) => ({
  type: Actions.LOAD_BACKGROUNDS,
  payload,
});

export const loadSprites = (payload: {
  sprites: Array<any>;
  hasEnded?: boolean;
}) => ({
  type: Actions.LOAD_SPRITES,
  payload,
});
