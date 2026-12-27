import { PayloadAction } from "@reduxjs/toolkit";
import { Actions, LeftPanelTab, RightPanelTab, SelectionTab } from "../actions";

const initialState: SidebarsState = {
  isSpritesOpen: false,
  leftPanelTab: "library",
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
  // Whether the left sidebar's panel is open beside its rail, whichever tab
  // it shows.
  isSpritesOpen: boolean;
  leftPanelTab: LeftPanelTab;
  isFramesOpen: boolean;
  // Whether the right sidebar's panel is open beside its rail, whichever tab
  // it shows.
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
    case Actions.TOGGLE_LEFT_PANEL:
      return state.isSpritesOpen && state.leftPanelTab === action.payload
        ? { ...state, isSpritesOpen: false }
        : { ...state, isSpritesOpen: true, leftPanelTab: action.payload };
    case Actions.OPEN_LEFT_PANEL:
      return {
        ...state,
        isSpritesOpen: true,
        leftPanelTab: action.payload,
      };
    case Actions.TOGGLE_RIGHT_PANEL:
      return state.isPropertiesOpen && state.rightPanelTab === action.payload
        ? { ...state, isPropertiesOpen: false }
        : { ...state, isPropertiesOpen: true, rightPanelTab: action.payload };
    case Actions.TOGGLE_FRAMES:
      return {
        ...state,
        isFramesOpen: !state.isFramesOpen,
      };
    case Actions.SET_PANELS_OPEN:
      return {
        ...state,
        isSpritesOpen: action.payload,
        isFramesOpen: action.payload,
        // During an AI turn the right panel holds the chat's stop button, so
        // it stays open.
        isPropertiesOpen: action.payload || (state.isAiBusy && state.isPropertiesOpen),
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
