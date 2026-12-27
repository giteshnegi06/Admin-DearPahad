import { useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { api } from "./api";
import type { Notice } from "./types";

const placeOf = (link: string) => new URL(link, location.origin);

/** What this person has not looked at yet. Of several messages about one thing only the newest counts. */
export function useNews() {
  const { data } = api.useNoticesQuery({ unread: "true", limit: 100 });
  const news = new Map<string, Notice>();
  for (const notice of data?.items ?? []) if (notice.link && !news.has(notice.link)) news.set(notice.link, notice);
  return {
    /** The number of new things in a section such as /orders. */
    countIn: (section: string) => [...news.keys()].filter((link) => placeOf(link).pathname.split("/")[1] === section.slice(1)).length,
    /** The message about a page such as /orders/123. */
    of: (link: string) => news.get(link),
    list: [...news.values()],
  };
}

/** Whoever opens the page of a message has seen it. The stock list shows all its news at once. */
export function useReadOnVisit() {
  const { data } = api.useNoticesQuery({ unread: "true", limit: 100 });
  const [read] = api.useReadNoticeMutation();
  const { pathname, search } = useLocation();
  const sent = useRef(new Set<string>());
  useEffect(() => {
    const view = new URLSearchParams(search).get("view");
    for (const { id, link } of data?.items ?? []) {
      if (!link || sent.current.has(id)) continue;
      const place = placeOf(link);
      if (place.pathname !== pathname) continue;
      if (pathname !== "/inventory" && place.searchParams.get("view") !== view) continue;
      sent.current.add(id);
      void read(id);
    }
  }, [data, pathname, search, read]);
}
