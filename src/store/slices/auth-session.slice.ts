import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface CustomerSessionUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

export type AuthSessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthSessionState {
  status: AuthSessionStatus;
  user: CustomerSessionUser | null;
}

const initialState: AuthSessionState = {
  status: 'loading',
  user: null,
};

const authSessionSlice = createSlice({
  name: 'authSession',
  initialState,
  reducers: {
    setAuthSession: (state, action: PayloadAction<CustomerSessionUser>) => {
      state.status = 'authenticated';
      state.user = action.payload;
    },
    clearAuthSession: (state) => {
      state.status = 'anonymous';
      state.user = null;
    },
    setAuthLoading: (state) => {
      state.status = 'loading';
    },
  },
});

export const { setAuthSession, clearAuthSession, setAuthLoading } = authSessionSlice.actions;
export default authSessionSlice.reducer;
