import { PayloadAction } from "@reduxjs/toolkit";
import { Actions, LeftPanel, RightPanelTab, SelectionTab } from "../actions";

const initialState: SidebarsState = {
  isSpritesOpen: false,
  activeLeftPanel: null,
  isFramesOpen: false,
  isPropertiesOpen: false,
  rightPanelTab: "properties",
  selectionTab: "design",
  isAiBusy: false,
  backgrounds: {
    list: [],
    hasEnded: false,
    nextPageToken: null,
  },
  sprites: {
    list: [],
    hasEnded: false,
  },
};

export interface SidebarsState {
  // True when any left-rail panel is open. Kept in sync with activeLeftPanel so
  // the canvas/frames layout (which only needs a boolean) stays unchanged.
  isSpritesOpen: boolean;
  activeLeftPanel: LeftPanel | null;
  isFramesOpen: boolean;
  // Whether the right sidebar is expanded, whichever tab it shows.
  isPropertiesOpen: boolean;
  rightPanelTab: RightPanelTab;
  // Kept here rather than in the panel so the object toolbar can open it on
  // Animate, and so it holds while the selection changes.
  selectionTab: SelectionTab;
  // An AI turn is running; the editor is locked until it ends.
  isAiBusy: boolean;
  backgrounds: {
    list: Array<any>;
    hasEnded: boolean;
    // S3 continuation token for the next page. Kept in the store (not in the
    // component) so a remounted sidebar continues where it left off instead of
    // re-fetching page one.
    nextPageToken: string | null;
  };
  sprites: {
    list: Array<any>;
    hasEnded: boolean;
  };
}

export const sidebars = (
  state: SidebarsState = initialState,
  action: PayloadAction<any>,
): SidebarsState => {
  const { type } = action;
  switch (type) {
    case Actions.TOGGLE_SPRITES:
      return {
        ...state,
        isSpritesOpen: !state.isSpritesOpen,
      };
    case Actions.SET_LEFT_PANEL: {
      const nextPanel =
        state.activeLeftPanel === action.payload ? null : action.payload;
      return {
        ...state,
        activeLeftPanel: nextPanel,
        isSpritesOpen: nextPanel !== null,
      };
    }
    case Actions.TOGGLE_PROPERTIES:
      return {
        ...state,
        isPropertiesOpen: !state.isPropertiesOpen,
      };
    case Actions.TOGGLE_FRAMES:
      return {
        ...state,
        isFramesOpen: !state.isFramesOpen,
      };
    case Actions.SET_RIGHT_PANEL_TAB:
      return {
        ...state,
        rightPanelTab: action.payload,
      };
    case Actions.OPEN_RIGHT_PANEL:
      return {
        ...state,
        isPropertiesOpen: true,
        rightPanelTab: action.payload,
      };
    case Actions.SET_SELECTION_TAB:
      return {
        ...state,
        selectionTab: action.payload.tab,
        ...(action.payload.open ? { isPropertiesOpen: true, rightPanelTab: "properties" as const } : {}),
      };
    case Actions.SET_AI_BUSY:
      return {
        ...state,
        isAiBusy: !!action.payload,
      };
    case Actions.LOAD_BACKGROUNDS:
      return {
        ...state,
        backgrounds: {
          list: [
            ...(state.backgrounds?.list || []),
            ...(action.payload.backgrounds || []),
          ],
          hasEnded: !action.payload.nextPageToken,
          nextPageToken: action.payload.nextPageToken ?? null,
        },
      };
    case Actions.LOAD_SPRITES:
      return {
        ...state,
        sprites: {
          list: [
            ...(state.sprites?.list || []),
            ...(action.payload.sprites || []),
          ],
          hasEnded: action.payload.hasEnded,
        },
      };
    default:
      return state;
  }
};
