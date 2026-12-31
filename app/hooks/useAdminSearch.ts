"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type Fuse from "fuse.js";
import type { AdminSearchItem } from "@/app/types/search";

type Status = "idle" | "loading" | "ready" | "error";

const compact = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

const codeRank = (item: AdminSearchItem, query: string) => {
  let best = 0;
  for (const code of item.codes ?? []) {
    const c = compact(code);
    if (c === query) return 3;
    if (c.startsWith(query)) best = Math.max(best, 2);
    else if (c.includes(query)) best = Math.max(best, 1);
  }
  return best;
};

export function useAdminSearch(
  query: string,
  {
    endpoint = "/api/admin/search-index",
    limit = 12,
  }: { endpoint?: string; limit?: number } = {},
) {
  const [index, setIndex] = useState<{
    fuse: Fuse<AdminSearchItem>;
    items: AdminSearchItem[];
  } | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const loading = useRef<Promise<void> | null>(null);

  const load = useCallback(
    (refresh = false) => {
      if (loading.current && !refresh) return loading.current;
      setStatus((prev) => (prev === "ready" ? prev : "loading"));
      loading.current = Promise.all([
        import("fuse.js"),
        fetch(endpoint, { cache: "no-store" }).then((res) => {
          if (!res.ok) throw new Error(`Search index ${res.status}`);
          return res.json() as Promise<AdminSearchItem[]>;
        }),
      ])
        .then(([{ default: FuseCtor }, items]) => {
          setIndex({
            items,
            fuse: new FuseCtor(items, {
              keys: [
                { name: "title", weight: 0.55 },
                { name: "codes", weight: 0.2 },
                { name: "keywords", weight: 0.15 },
                { name: "description", weight: 0.1 },
              ],
              threshold: 0.35,
              ignoreLocation: true,
              minMatchCharLength: 2,
            }),
          });
          setStatus("ready");
        })
        .catch(() => {
          loading.current = null;
          setStatus("error");
        });
      return loading.current;
    },
    [endpoint],
  );

  const results = useMemo(() => {
    const q = query.trim();
    if (!index || q.length < 2) return [];
    const code = compact(q);
    const byCode =
      code.length >= 2
        ? index.items
            .map((item) => ({ item, rank: codeRank(item, code) }))
            .filter((hit) => hit.rank > 0)
            .sort((a, b) => b.rank - a.rank)
            .map((hit) => hit.item)
        : [];
    const byText = index.fuse.search(q, { limit }).map((r) => r.item);
    return [...new Set([...byCode, ...byText])].slice(0, limit);
  }, [index, query, limit]);

  return { results, status, load };
}
