import { useCallback, useEffect, useRef, useState } from "react";

import type { WatchFilters, WatchPage } from "../api/watch";

const PAGE_SIZE = 20;

/** A list loaded page by page; changing the filters starts it over. */
export function useWatchPages<Item extends { source: { id: string } }, Extra = unknown>(
  load: (filters: WatchFilters, limit: number, offset: number) => Promise<WatchPage<Item> & Extra>,
  filters: WatchFilters,
) {
  const key = JSON.stringify(filters);
  const latest = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState<(WatchPage<Item> & Extra) | null>(null);
  const [next, setNext] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const fetchFrom = useCallback(async (offset: number) => {
    const request = ++latest.current;
    setLoading(true);
    setError(null);
    if (offset === 0) {
      setItems([]);
      setPage(null);
      setNext(0);
    }
    try {
      const answer = await load(JSON.parse(key) as WatchFilters, PAGE_SIZE, offset);
      // A slower answer to earlier filters must not replace the current list.
      if (request !== latest.current) return;
      setItems((current) => {
        if (offset === 0) return answer.items;
        const known = new Set(current.map((item) => item.source.id));
        return [...current, ...answer.items.filter((item) => !known.has(item.source.id))];
      });
      setPage(answer);
      setNext(offset + answer.items.length);
    } catch (failure) {
      if (request === latest.current) setError(failure);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [load, key]);

  useEffect(() => {
    void fetchFrom(0);
    return () => { latest.current += 1; };
  }, [fetchFrom]);

  return {
    items, page, loading, error,
    hasMore: page !== null && page.items.length > 0 && next < page.total,
    loadMore: () => fetchFrom(next),
  };
}
