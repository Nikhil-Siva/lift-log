import type { Rec } from './types';
/** Tiny IndexedDB wrapper. Falls back to memory if storage is blocked (private mode, sandboxed frames). */
const mem = new Map<string, unknown>(); let dbp: Promise<IDBDatabase | null> | null = null, ready: IDBDatabase | null = null;
export let persistent = true;
function open() {
  return (dbp ??= new Promise((res) => {
    try {
      const r = indexedDB.open('lift-log', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('records', { keyPath: 'key' }); r.result.createObjectStore('kv'); };
      r.onsuccess = () => { ready = r.result; ready.onclose = () => { ready = null; dbp = null; }; res(r.result); };
      r.onerror = () => { persistent = false; res(null); };
    } catch { persistent = false; res(null); }
  }));
}
/** Once the database is open, a write is handed over at once, without waiting a turn. Closing the app right after a tap must not lose it. */
function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return ready ? run(ready, store, mode, fn) : open().then((db) => (db ? run(db, store, mode, fn) : undefined));
}
function run<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((res, rej) => { const t = db.transaction(store, mode); const r = fn(t.objectStore(store)); if (mode === 'readwrite') t.commit?.(); t.oncomplete = () => res(r ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
}
export const allRecords = async (): Promise<Rec[]> => (await tx<Rec[]>('records', 'readonly', (s) => s.getAll() as IDBRequest<Rec[]>)) ?? [];
export const putRecords = (rs: Rec[]) => tx('records', 'readwrite', (s) => { rs.forEach((r) => s.put(r)); });
export const clearRecords = () => tx('records', 'readwrite', (s) => { s.clear(); });
export const kvGet = async <T,>(k: string): Promise<T | undefined> => (await tx<T>('kv', 'readonly', (s) => s.get(k) as IDBRequest<T>)) ?? (mem.get(k) as T | undefined);
export const kvSet = (k: string, v: unknown) => { mem.set(k, v); return tx('kv', 'readwrite', (s) => { v === undefined ? s.delete(k) : s.put(v, k); }); };
