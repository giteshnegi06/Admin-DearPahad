import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";

export type Toast = { id: string; text: string; title?: string; link?: string | null; kind: "good" | "bad" | "news" | "stock" };
export const toasts = createSlice({
  name: "toasts",
  initialState: [] as Toast[],
  reducers: {
    show: {
      prepare: (toast: Omit<Toast, "id">) => ({ payload: { ...toast, id: nanoid() } }),
      reducer: (state, { payload }: PayloadAction<Toast>) => [...state.slice(-3), payload],
    },
    hide: (state, { payload }: PayloadAction<string>) => state.filter(({ id }) => id !== payload),
  },
});
export const { show, hide } = toasts.actions;
