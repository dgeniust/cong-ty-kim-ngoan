"use client";

/**
 * Admin-side resolver of Image Common keys (lib/image-common/keys.ts) for thumbnails and live previews.
 * The public website never needs it: its pages get links already resolved on the server.
 *
 * Every key asked for during the same moment (one form, one preview) is fetched in ONE batched
 * `GET /api/v1/image_common?keys=…` request, then kept for the session; `forget` drops a key after its image
 * was replaced (new url).
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { browserApi } from "@/lib/api/browser";
import { chunkKeys, KEYS_PER_REQUEST } from "@/lib/image-common/keys";

type Resolver = {
  /** link of `key`: string = found, null = no such key, undefined = loading */
  resolve: (key: string) => string | null | undefined;
  /** re-read `key` next time (after an upload/replace) */
  forget: (key: string) => void;
};

const Ctx = createContext<Resolver | null>(null);

export function useImageKeyResolver() {
  return useContext(Ctx);
}

export function ImageKeyProvider({ children }: { children: React.ReactNode }) {
  const [urls, setUrls] = useState<ReadonlyMap<string, string | null>>(() => new Map());
  const requested = useRef(new Set<string>());
  const queue = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    timer.current = null;
    const keys = [...queue.current];
    queue.current.clear();
    for (const chunk of chunkKeys(keys)) {
      browserApi.imageCommon
        .list({ keys: chunk.join(","), per_page: KEYS_PER_REQUEST }, { fresh: true })
        .then((page) => {
          const found = new Map(page.items.map((i) => [i.key, i.image_url]));
          setUrls((prev) => {
            const next = new Map(prev);
            for (const k of chunk) next.set(k, found.get(k) ?? null);
            return next;
          });
        })
        .catch(() => {
          // allow a later retry (e.g. after a network hiccup)
          for (const k of chunk) requested.current.delete(k);
        });
    }
  }, []);

  const resolve = useCallback(
    (key: string) => {
      if (urls.has(key)) return urls.get(key);
      if (!requested.current.has(key)) {
        requested.current.add(key);
        queue.current.add(key);
        // batch every key asked for during this render pass into one request (no state update during render)
        timer.current ??= setTimeout(flush, 0);
      }
      return undefined;
    },
    [urls, flush],
  );

  const forget = useCallback((key: string) => {
    requested.current.delete(key);
    setUrls((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ resolve, forget }), [resolve, forget]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
