import { useCallback, useEffect, useRef, useState } from "react";
import { debounce } from "../lib/debounce";

export function useLive<T>(
  key: string,
  load: (key: string) => Promise<T>,
  subscribe: (key: string, onChange: () => void) => (() => void)[]
) {
  const [loaded, setLoaded] = useState<{ key: string; data: T } | null>(null);
  const [failed, setFailed] = useState(false);

  const latest = useRef(0);
  const reload = useCallback(async () => {
    const request = ++latest.current;
    const data = await load(key).catch(() => null);
    if (request !== latest.current) return;
    setFailed(!data);
    if (data) setLoaded({ key, data });
  }, [key, load]);

  useEffect(() => {
    setFailed(false);
    void reload();
    const later = debounce(() => void reload());
    const stops = subscribe(key, later);
    return () => {
      later.cancel();
      stops.forEach((stop) => stop());
    };
  }, [key, reload, subscribe]);

  return { data: loaded?.key === key ? loaded.data : null, failed, reload };
}
