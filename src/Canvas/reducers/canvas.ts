import { Actions } from '../actions'
import { Actions as FramesActions } from '../../Frames/actions'
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH } from '../../constants'
import { DEFAULT_GRID_SIZE } from '../grid'
import { clampScale } from '../viewport'

const initialState: CanvasState = {
  scale: 1,
  width: DEFAULT_CANVAS_WIDTH,
  height: DEFAULT_CANVAS_HEIGHT,
  showGrid: false,
  gridSize: DEFAULT_GRID_SIZE,
  gridSnap: true,
  loadedPresentationId: null,
  textToEdit: null,
  deleteNotice: null,
  firstRun: false,
}

// What the toast after a delete says, and what it can still do.
export interface DeleteNotice {
  ids: Array<number | string>
  // "1.5 ml tube", "“50 µL per well”", "3 items".
  name: string
  // Removed from every frame, or only from frame `frameNo`.
  everywhere: boolean
  frameNo: number
  // How many frames it was removed from.
  frameCount: number
  // Other frames that still have it, after a delete from this frame only.
  inOtherFrames: number
  // Undo steps the toast's Undo takes back.
  steps: number
}

interface Action {
  type: string,
  payload: any,
}

export interface CanvasState {
  scale: number
  // Size of the presentation's canvas (the white viewport), in canvas units.
  width: number
  height: number
  // Grid overlay on the canvas; objects snap to it while it shows.
  showGrid: boolean
  // Grid spacing, in canvas units.
  gridSize: number
  // Whether objects snap to the grid while it shows.
  gridSnap: boolean
  // The presentation whose load last landed in the store. Until it equals the
  // open presentation's id, the frames may still be another one's.
  loadedPresentationId: string | null
  // A text box whose in-place editor should open, set when the Text tab
  // adds one; CanvasText opens it and clears this.
  textToEdit: number | string | null
  // The toast offering to undo the last delete, while it shows.
  deleteNotice: DeleteNotice | null
  // This is the owner's only presentation, so an empty first frame teaches
  // how the editor works.
  firstRun: boolean
}

export const canvas = (state: CanvasState = initialState, action: Action): CanvasState => {
  const {type, payload} = action
  switch(type){
    case Actions.SET_CANVAS_SIZE: {
      return {
        ...state,
        width: payload.width,
        height: payload.height,
      }
    }
    case Actions.SET_SHOW_GRID: {
      return {
        ...state,
        showGrid: payload.show,
      }
    }
    case Actions.SET_CANVAS_SCALE_TO: {
      return {
        ...state,
        scale: clampScale(payload.scale),
      }
    }
    case Actions.EDIT_TEXT_ON_CANVAS: {
      return {
        ...state,
        textToEdit: payload.spriteId,
      }
    }
    case Actions.SET_DELETE_NOTICE: {
      return {
        ...state,
        deleteNotice: payload.notice,
      }
    }
    case Actions.SET_GRID_SNAP: {
      return {
        ...state,
        gridSnap: payload.snap,
      }
    }
    case Actions.SET_GRID_SIZE: {
      return {
        ...state,
        gridSize: payload.size,
      }
    }
    case Actions.END_FIRST_RUN: {
      return state.firstRun ? { ...state, firstRun: false } : state
    }
    case Actions.PRESENTATION_LOADED: {
      return {
        ...state,
        loadedPresentationId: payload.presentationId,
      }
    }
    // The presentation load carries its canvas size alongside the frames.
    case FramesActions.SET_INITIAL_DATA: {
      const data = payload || {}
      return {
        ...state,
        width: data.canvasWidth || DEFAULT_CANVAS_WIDTH,
        height: data.canvasHeight || DEFAULT_CANVAS_HEIGHT,
        firstRun: Boolean(data.firstRun),
      }
    }
    default:
      return state
  }
}
