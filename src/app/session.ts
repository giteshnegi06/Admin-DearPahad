import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "./types";

/** "checking" until the refresh cookie was tried. The access token is kept in memory only, never in localStorage. */
type Session = { state: "checking" | "in" | "out"; token: string | null; user: User | null };

export const session = createSlice({
  name: "session",
  initialState: { state: "checking", token: null, user: null } as Session,
  reducers: {
    signedIn: (_, { payload }: PayloadAction<{ accessToken: string; user: User }>) => ({
      state: "in" as const,
      token: payload.accessToken,
      user: payload.user,
    }),
    userChanged: (state, { payload }: PayloadAction<User>) => ({ ...state, user: payload }),
    signedOut: () => ({ state: "out" as const, token: null, user: null }),
  },
});
export const { signedIn, signedOut, userChanged } = session.actions;
