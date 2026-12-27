export const Actions = {
  TOGGLE_LEFT_PANEL: "TOGGLE_LEFT_PANEL",
  OPEN_LEFT_PANEL: "OPEN_LEFT_PANEL",
  TOGGLE_FRAMES: "TOGGLE_FRAMES",
  SET_PANELS_OPEN: "SET_PANELS_OPEN",
  TOGGLE_RIGHT_PANEL: "TOGGLE_RIGHT_PANEL",
  OPEN_RIGHT_PANEL: "OPEN_RIGHT_PANEL",
  SET_SELECTION_TAB: "SET_SELECTION_TAB",
  SET_AI_BUSY: "SET_AI_BUSY",
  LOAD_BACKGROUNDS: "LOAD_BACKGROUNDS",
  LOAD_SPRITES: "LOAD_SPRITES",
};

// The left sidebar's tabs, one per icon on its rail: the illustrations, text
// and arrows to add, frame backgrounds, and the current frame's layers.
export type LeftPanelTab = "library" | "text" | "arrows" | "backgrounds" | "layers";

// The right sidebar's tabs: the selection's properties, or the AI assistant.
export type RightPanelTab = "properties" | "assistant";

// A rail icon: opens the panel on that tab, or closes it when that tab is
// already open.
export const toggleLeftPanel = (tab: LeftPanelTab) => ({
  type: Actions.TOGGLE_LEFT_PANEL,
  payload: tab,
});

// Opens the left panel on a tab (or keeps it open there).
export const openLeftPanel = (tab: LeftPanelTab) => ({
  type: Actions.OPEN_LEFT_PANEL,
  payload: tab,
});

export const toggleFrames = () => ({
  type: Actions.TOGGLE_FRAMES,
});

// Focus mode: closes both side panels and the frames strip, or opens them
// all again (each on the tab it last showed).
export const setPanelsOpen = (open: boolean) => ({
  type: Actions.SET_PANELS_OPEN,
  payload: open,
});

// A right rail icon: opens the panel on that tab, or closes it when that tab
// is already open.
export const toggleRightPanel = (tab: RightPanelTab) => ({
  type: Actions.TOGGLE_RIGHT_PANEL,
  payload: tab,
});

// Opens the right panel on a tab (or keeps it open there).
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
