import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface HomeState {
  // undefined: not known yet (the home page's static shell renders before the
  // session is read); null: signed out; otherwise the signed-in user.
  user: any;
  // How many presentations the home page lists; undefined until they've
  // streamed in. The heading hides its create buttons at 0, where the empty
  // state offers them instead.
  presentationCount?: number;
}

const initialState: HomeState = {
  user: undefined,
};

const setUserReducer = (state: HomeState, action: PayloadAction<any>) => {
  state.user = action.payload;
};

const setPresentationCountReducer = (
  state: HomeState,
  action: PayloadAction<number>,
) => {
  state.presentationCount = action.payload;
};

const homeSlice = createSlice({
  name: "home",
  initialState,
  reducers: {
    setUser: setUserReducer,
    setPresentationCount: setPresentationCountReducer,
  },
});

export const { setUser, setPresentationCount } = homeSlice.actions;
export default homeSlice.reducer;
