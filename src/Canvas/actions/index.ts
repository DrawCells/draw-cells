export const Actions = {
  SET_CANVAS_SCALE: 'SET_CANVAS_SCALE',
  SET_CANVAS_SIZE: 'SET_CANVAS_SIZE',
  SET_SHOW_GRID: 'SET_SHOW_GRID',
  SET_GRID_SIZE: 'SET_GRID_SIZE',
  SET_GRID_SNAP: 'SET_GRID_SNAP',
  SET_CANVAS_SCALE_TO: 'SET_CANVAS_SCALE_TO',
}

export const zoomIn = () => ({
  type: Actions.SET_CANVAS_SCALE,
  payload: {scaleIncrease: 0.01},
})

export const zoomOut = () => ({
  type: Actions.SET_CANVAS_SCALE,
  payload: {scaleIncrease: -0.01},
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
