"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "./api";

type Query = Record<string, string | number | boolean | undefined | null>;

/**
 * Load data with a GET request and keep loading / error state.
 *
 *   const { data, loading, error, reload } = useApi<Paginated<Post>>("/posts", { page });
 *
 * Pass `null` as the path to skip loading (e.g. while waiting for an id).
 */
export function useApi<T>(path: string | null, query?: Query) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [error, setError] = useState<string | null>(null);
  const queryKey = JSON.stringify(query ?? {});

  const load = useCallback(async () => {
    if (path === null) return;
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<T>(path, JSON.parse(queryKey)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [path, queryKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading data on mount is the point of this hook
    void load();
  }, [load]);

  return { data, setData, loading, error, reload: load };
}
