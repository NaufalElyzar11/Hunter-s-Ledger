import { useEffect, useState } from "react";

/** Paths (relative to /img/) built by scripts/assets/build_images.py from the MHWorldData image set. */
export interface ImageManifest {
  monsters: Record<string, string>;
  items: Record<string, string>;
  weapons: Record<string, string>;
  armor: Record<string, string>;
  ui: Record<string, string>;
  regions: Record<string, string>;
}

const EMPTY: ImageManifest = { monsters: {}, items: {}, weapons: {}, armor: {}, ui: {}, regions: {} };
let resolved: ImageManifest | null = null;
let pending: Promise<ImageManifest> | null = null;

export function loadImageManifest(): Promise<ImageManifest> {
  if (resolved) return Promise.resolve(resolved);
  pending ??= fetch("/img/manifest.json")
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<ImageManifest>;
    })
    .then((m) => {
      resolved = m;
      return m;
    })
    .catch(() => {
      pending = null;
      return EMPTY;
    });
  return pending;
}

/** Image manifest, loaded once per session and shared by every icon. */
export function useImages(): ImageManifest | null {
  const [m, setM] = useState<ImageManifest | null>(resolved);
  useEffect(() => {
    if (resolved) return;
    let alive = true;
    loadImageManifest().then((x) => alive && setM(x));
    return () => {
      alive = false;
    };
  }, []);
  return m;
}

export const imgUrl = (rel: string) => `/img/${rel}`;
