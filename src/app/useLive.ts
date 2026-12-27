import { useEffect } from "react";
import { poll } from "../lib/poll";
import { api } from "./api";
import { useAppDispatch, useAppSelector } from "./store";
import { show } from "./toasts";
import type { Updates } from "./types";

/** What has to be loaded again when one of the marks is another than before. */
const affected = {
  orders: ["Order", "Dashboard", "Customer"],
  returns: ["Return", "Dashboard"],
  stock: ["Stock", "Product", "Dashboard"],
  products: ["Product", "Category", "Stock"],
  customers: ["Customer"],
} as const;

/** Keeps every open page up to date: it asks what has changed, and only that is loaded again. */
export function useLive() {
  const dispatch = useAppDispatch();
  const signedIn = useAppSelector(({ session }) => session.state === "in");

  useEffect(() => {
    if (!signedIn) return;
    let last: Updates | undefined;
    return poll(async () => {
      const before = last;
      const now = await dispatch(api.endpoints.updates.initiate(undefined, { forceRefetch: true, subscribe: false })).unwrap();
      last = now;
      if (!before) return;
      const names = (Object.keys(affected) as (keyof typeof affected)[]).filter((name) => now[name] !== before[name]);
      const tags = new Set(names.flatMap((name) => [...affected[name]]));
      if (tags.size) dispatch(api.util.invalidateTags([...tags]));
      if (now.unread !== before.unread || now.newest?.id !== before.newest?.id) dispatch(api.util.invalidateTags(["Notice"]));
      // A deleted one makes an older one the newest, which is no news.
      if (now.newest && now.newest.createdAt > (before.newest?.createdAt ?? "")) {
        // One order can bring several at once, such as "New order" and "Low stock".
        const { items } = await dispatch(api.endpoints.notices.initiate({ limit: 5 }, { forceRefetch: true, subscribe: false })).unwrap();
        const fresh = items.filter(({ createdAt }) => createdAt > (before.newest?.createdAt ?? ""));
        for (const { type, title, body, link } of fresh.slice(0, 4).reverse())
          dispatch(show({ kind: ["low_stock", "out_of_stock"].includes(type) ? "stock" : "news", title, text: body, link }));
      }
    }, 4);
  }, [signedIn, dispatch]);
}
