import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

const STORAGE_KEY = 'zenkuri-backdrop';

interface BackdropValue {
  art: string | null;
  setArt: (url: string) => void;
  /** Drops an artwork that failed to load, falling back to the ambient background. */
  dropArt: (url: string) => void;
}

const BackdropContext = createContext<BackdropValue | null>(null);

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Holds the artwork shown behind the glass shell. Pages publish the art of the
 * game in focus; the last one is kept (and persisted) so navigating to a page
 * without art does not flash the background.
 */
export function BackdropProvider({ children }: { children: ReactNode }) {
  const [art, setArtState] = useState<string | null>(readStored);

  const setArt = useCallback((url: string) => {
    setArtState(url);
    try {
      localStorage.setItem(STORAGE_KEY, url);
    } catch {
      /* storage unavailable: keep it in memory only */
    }
  }, []);

  const dropArt = useCallback((url: string) => {
    setArtState((current) => (current === url ? null : current));
    try {
      if (localStorage.getItem(STORAGE_KEY) === url) localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => ({ art, setArt, dropArt }), [art, setArt, dropArt]);
  return <BackdropContext.Provider value={value}>{children}</BackdropContext.Provider>;
}

export function useBackdrop(): BackdropValue {
  const value = useContext(BackdropContext);
  if (!value) throw new Error('useBackdrop must be used inside BackdropProvider');
  return value;
}

/** Publishes `url` as the shell backdrop while it is set; null/undefined keeps the current one. */
export function useBackdropArt(url: string | null | undefined) {
  const { setArt } = useBackdrop();
  useEffect(() => {
    if (url) setArt(url);
  }, [url, setArt]);
}
