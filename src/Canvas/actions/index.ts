import type { DeleteNotice } from '../reducers/canvas'

export const Actions = {
  EDIT_TEXT_ON_CANVAS: 'EDIT_TEXT_ON_CANVAS',
  SET_DELETE_NOTICE: 'SET_DELETE_NOTICE',
  SET_CANVAS_SIZE: 'SET_CANVAS_SIZE',
  SET_SHOW_GRID: 'SET_SHOW_GRID',
  SET_GRID_SIZE: 'SET_GRID_SIZE',
  SET_GRID_SNAP: 'SET_GRID_SNAP',
  SET_CANVAS_SCALE_TO: 'SET_CANVAS_SCALE_TO',
  PRESENTATION_LOADED: 'PRESENTATION_LOADED',
  END_FIRST_RUN: 'END_FIRST_RUN',
}

// The user has put something on a slide, so the first-run teaching is done
// for good (the save records it on their profile too).
export const endFirstRun = () => ({
  type: Actions.END_FIRST_RUN,
  payload: null,
})

export const setCanvasSize = (width: number, height: number) => ({
  type: Actions.SET_CANVAS_SIZE,
  payload: {width, height},
})

export const setShowGrid = (show: boolean) => ({
  type: Actions.SET_SHOW_GRID,
  payload: {show},
})

export const setGridSize = (size: number) => ({
  type: Actions.SET_GRID_SIZE,
  payload: {size},
})

export const setGridSnap = (snap: boolean) => ({
  type: Actions.SET_GRID_SNAP,
  payload: {snap},
})

export const setCanvasScale = (scale: number) => ({
  type: Actions.SET_CANVAS_SCALE_TO,
  payload: {scale},
})

// The editor's load of this presentation has landed in the store, so its
// frames are the ones on screen (usePresentationLoader).
export const presentationLoaded = (presentationId: string) => ({
  type: Actions.PRESENTATION_LOADED,
  payload: {presentationId},
})

// Opens the in-place editor on a text box on the canvas, as a double-click
// does; null once it's open.
export const editTextOnCanvas = (spriteId: number | string | null) => ({
  type: Actions.EDIT_TEXT_ON_CANVAS,
  payload: {spriteId},
})

// Shows the toast after a delete, or hides it (null).
export const setDeleteNotice = (notice: DeleteNotice | null) => ({
  type: Actions.SET_DELETE_NOTICE,
  payload: {notice},
})
