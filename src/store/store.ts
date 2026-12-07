import { configureStore } from '@reduxjs/toolkit';
import authSessionReducer from './slices/auth-session.slice';
import uiReducer from './slices/ui.slice';

export function makeStore() {
  return configureStore({
    reducer: {
      authSession: authSessionReducer,
      ui: uiReducer,
    },
    devTools: process.env.NODE_ENV !== 'production',
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
