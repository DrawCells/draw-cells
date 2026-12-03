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
    // The presentation load carries its canvas size alongside the frames.
    case FramesActions.SET_INITIAL_DATA: {
      const data = payload || {}
      return {
        ...state,
        width: data.canvasWidth || DEFAULT_CANVAS_WIDTH,
        height: data.canvasHeight || DEFAULT_CANVAS_HEIGHT,
      }
    }
    default:
      return state
  }
}
