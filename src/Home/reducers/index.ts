import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface HomeState {
  // undefined: not known yet (the home page's static shell renders before the
  // session is read); null: signed out; otherwise the signed-in user.
  user: any;
}

const initialState: HomeState = {
  user: undefined,
};

const setUserReducer = (state: HomeState, action: PayloadAction<any>) => {
  state.user = action.payload;
};

const homeSlice = createSlice({
  name: "home",
  initialState,
  reducers: {
    setUser: setUserReducer,
  },
});

export const { setUser } = homeSlice.actions;
export default homeSlice.reducer;
