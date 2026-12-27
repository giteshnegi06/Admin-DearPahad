import { useEffect } from "react";
import { io } from "socket.io-client";
import { apiUrl } from "../lib/format";
import { api, orderTags } from "./api";
import { store, useAppDispatch, useAppSelector } from "./store";
import { show } from "./toasts";
import type { Notice } from "./types";

/** Keeps every open page up to date: the server says what has changed, and only that is loaded again. */
export function useLive() {
  const dispatch = useAppDispatch();
  const signedIn = useAppSelector(({ session }) => session.state === "in");

  useEffect(() => {
    if (!signedIn) return;
    const socket = io(apiUrl, {
      // Asked again for every connection, so a renewed token is used.
      auth: (send) => send({ token: store.getState().session.token, audience: "admin" }),
    });
    let first = true;
    socket.on("connect", () => {
      // Something may have happened while the connection was gone.
      if (!first) dispatch(api.util.invalidateTags(["Notice", ...orderTags]));
      first = false;
    });
    // The server ends the connection when the access token expires. Any request renews the token.
    const reconnect = async () => {
      await dispatch(api.endpoints.unread.initiate(undefined, { forceRefetch: true, subscribe: false }));
      if (store.getState().session.state === "in") socket.connect();
    };
    let retry: ReturnType<typeof setTimeout>;
    socket.on("disconnect", (reason) => {
      if (reason === "io server disconnect") void reconnect();
    });
    socket.on("connect_error", () => {
      if (!socket.active) retry = setTimeout(reconnect, 5000);
    });
    socket.on("notification:new", ({ title, body, link }: Notice) => {
      dispatch(api.util.invalidateTags(["Notice"]));
      dispatch(show({ kind: "news", title, text: body, link }));
    });
    socket.on("notification:unread", () => dispatch(api.util.invalidateTags(["Notice"])));
    socket.on("order:updated", () => dispatch(api.util.invalidateTags([...orderTags])));
    socket.on("inventory:changed", () => dispatch(api.util.invalidateTags(["Stock", "Product", "Dashboard"])));
    return () => {
      clearTimeout(retry);
      socket.disconnect();
    };
  }, [signedIn, dispatch]);
}
