import type { Rec } from './types';
/** Tiny IndexedDB wrapper. Falls back to memory if storage is blocked (private mode, sandboxed frames). */
const mem = new Map<string, unknown>(); let dbp: Promise<IDBDatabase | null> | null = null;
export let persistent = true;
function open() {
  return (dbp ??= new Promise((res) => {
    try {
      const r = indexedDB.open('lift-log', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('records', { keyPath: 'key' }); r.result.createObjectStore('kv'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => { persistent = false; res(null); };
    } catch { persistent = false; res(null); }
  }));
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open(); if (!db) return undefined;
  return new Promise((res, rej) => { const t = db.transaction(store, mode); const r = fn(t.objectStore(store)); t.oncomplete = () => res(r ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
}
export const allRecords = async (): Promise<Rec[]> => (await tx<Rec[]>('records', 'readonly', (s) => s.getAll() as IDBRequest<Rec[]>)) ?? [];
export const putRecords = (rs: Rec[]) => tx('records', 'readwrite', (s) => { rs.forEach((r) => s.put(r)); });
export const clearRecords = () => tx('records', 'readwrite', (s) => { s.clear(); });
export const kvGet = async <T,>(k: string): Promise<T | undefined> => (await tx<T>('kv', 'readonly', (s) => s.get(k) as IDBRequest<T>)) ?? (mem.get(k) as T | undefined);
export const kvSet = (k: string, v: unknown) => { mem.set(k, v); return tx('kv', 'readwrite', (s) => { v === undefined ? s.delete(k) : s.put(v, k); }); };
