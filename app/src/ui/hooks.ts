import { useEffect, useState, useSyncExternalStore } from 'react';
import { store } from '../storage/store';

export const useApp = () => useSyncExternalStore(store.subscribe, store.get);
export const useSync = () => useSyncExternalStore(store.subscribe, store.sync);

export function useHash(): [string, (h: string) => void] {
  const read = () => decodeURIComponent(location.hash.replace(/^#/, ''));
  const [h, setH] = useState(read);
  useEffect(() => { const f = () => setH(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return [h, (n: string) => { if (read() !== n) location.hash = n; }];
}
/** Ders id'si ↔ hash: "1.1" ↔ "1-1" */
export const idToHash = (id: string) => id.replace('.', '-');
export const hashToId = (h: string) => h.replace('-', '.');
