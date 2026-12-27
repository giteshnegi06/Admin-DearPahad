import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { type TypedUseSelectorHook, useDispatch, useSelector } from "react-redux";
import { api } from "./api";
import { session } from "./session";
import { toasts } from "./toasts";

export const store = configureStore({
  reducer: { session: session.reducer, toasts: toasts.reducer, [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
setupListeners(store.dispatch);

type State = ReturnType<typeof store.getState>;
export const useAppSelector: TypedUseSelectorHook<State> = useSelector;
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useMe = () => useAppSelector(({ session }) => session.user);
