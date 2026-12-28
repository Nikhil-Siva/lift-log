import type { SupabaseClient } from '@supabase/supabase-js';
import { kvGet, kvSet } from './idb';
import { dirtyRecords, getState, load, markClean, mergeRemote, onDirty, patch, wipe } from './store';
import type { Kind, Rec } from './types';

/** A place records can sync to. The app always works from the device; adapters only copy. */
interface Adapter { pull(): Promise<void>; push(rs: Rec[]): Promise<void> }
let adapter: Adapter | null = null, running = false, again = false, timer: ReturnType<typeof setTimeout>, tries = 0;
const status = (s: Partial<ReturnType<typeof getState>['sync']>) => patch({ sync: { ...getState().sync, ...s } });

export async function syncNow() {
  if (!adapter) return; if (running) { again = true; return; }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { status({ status: 'offline' }); return; }
  running = true; const a = adapter; status({ status: 'syncing', message: undefined });
  try {
    await a.pull(); const d = dirtyRecords();
    for (let i = 0; i < d.length && a === adapter; i += 50) { const b = d.slice(i, i + 50); await a.push(b); markClean(b); }
    tries = 0; status({ status: 'idle', at: Date.now() });
  } catch (e) {
    status({ status: 'error', message: (e as { message?: string })?.message ?? 'Could not sync' });
    if (tries < 6) { clearTimeout(timer); timer = setTimeout(syncNow, Math.min(60000, 2000 * 2 ** tries++)); }
  } finally { running = false; if (again) { again = false; syncNow(); } }
}
const soon = () => { clearTimeout(timer); timer = setTimeout(syncNow, 1200); };

/* ---------- Supabase ---------- */
const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env ?? {};
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY;
export const accountsEnabled = !!(URL_ && KEY), googleEnabled = env.VITE_GOOGLE_SIGN_IN === 'true';
let sb: SupabaseClient | null = null;
export async function client() { if (!accountsEnabled) return null; if (!sb) { const { createClient } = await import('@supabase/supabase-js'); sb = createClient(URL_!, KEY!, { auth: { flowType: 'pkce' } }); } return sb; }

type Row = { kind: Kind; id: string; data: unknown; updated_at_ms: number; deleted: boolean; synced_at: string };
const PAGE = 500;
export const supabaseAdapter = (c: SupabaseClient): Adapter => ({
  async pull() {
    // Re-read a short overlap so a slow, late-committing write from another device is never missed.
    const cur = await kvGet<string>('cursor'); let from = cur ? new Date(Date.parse(cur) - 60_000).toISOString() : '1970-01-01T00:00:00Z', lastId = '', newest = cur ?? '';
    for (;;) {
      const { data, error } = await c.rpc('pull_records', { p_since: from, p_after: lastId, p_limit: PAGE }); if (error) throw error;
      const rows = (data ?? []) as Row[]; mergeRemote(rows.map((r) => ({ kind: r.kind, id: r.id, data: r.data, updatedAt: Number(r.updated_at_ms), deleted: r.deleted })));
      if (rows.length) { const l = rows[rows.length - 1]; from = l.synced_at; lastId = `${l.kind}:${l.id}`; if (l.synced_at > newest) newest = l.synced_at; }
      if (rows.length < PAGE) break;
    }
    if (newest) await kvSet('cursor', newest);
  },
  async push(rs) {
    const { error } = await c.rpc('push_records', { p_records: rs.map((r) => ({ kind: r.kind, id: r.id, data: r.data, updated_at_ms: r.updatedAt, deleted: r.deleted })) }); if (error) throw error;
  },
});

/* ---------- Claude-hosted preview: private per-viewer storage ---------- */
interface ClaudeDoc { id: string; data(): Record<string, unknown> | undefined }
interface ClaudeDb { collection(p: string): { get(): Promise<{ docs: ClaudeDoc[] }>; doc(id: string): { set(d: object): Promise<void> } } }
const claudeAdapter = (db: ClaudeDb, uid: string): Adapter => {
  const col = db.collection(`data/users/${uid}`);
  return {
    async pull() { const s = await col.get(); mergeRemote(s.docs.map((d) => d.data()).filter((d): d is Record<string, unknown> => !!d?.kind).map((d) => ({ kind: d.kind as Kind, id: d.id as string, data: d.data ? JSON.parse(d.data as string) : null, updatedAt: d.updatedAt as number, deleted: !!d.deleted }))); },
    async push(rs) { for (const r of rs) await col.doc(`${r.kind}.${r.id}`).set({ kind: r.kind, id: r.id, data: r.data ? JSON.stringify(r.data) : null, updatedAt: r.updatedAt, deleted: r.deleted }); },
  };
};
type ClaudeHost = { use(n: string): Promise<unknown> };
export const claudeHost = () => (globalThis as { claude?: ClaudeHost }).claude;

export async function boot() {
  await load();
  onDirty(() => adapter && soon());
  if (typeof window !== 'undefined') { window.addEventListener('online', syncNow); window.addEventListener('offline', () => adapter && status({ status: 'offline' })); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && adapter) soon(); }); }
  const host = claudeHost();
  if (host) {
    const [db, user] = await Promise.all([host.use('db'), host.use('user')]) as [ClaudeDb | null, { id(): Promise<string | null> } | null];
    const id = await user?.id(); if (db && id) { adapter = claudeAdapter(db, id); status({ mode: 'claude' }); await syncNow(); } return;
  }
  const c = await client(); if (!c) return;
  c.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') patch({ recovery: true });
    if (s?.user) { if (!adapter) { adapter = supabaseAdapter(c); status({ mode: 'account', email: s.user.email }); setTimeout(syncNow, 0); } }
    else if (ev === 'SIGNED_OUT') { adapter = null; status({ mode: 'device', email: undefined, status: 'idle' }); }
  });
}
export async function signOut() { await syncNow(); if (dirtyRecords().length) throw new Error('Some changes have not synced yet. Connect to the internet, then sign out.'); adapter = null; await (await client())?.auth.signOut(); await wipe(); }
export async function deleteAccount() { const c = await client(); if (!c) return; const { error } = await c.rpc('delete_my_account'); if (error) throw error; adapter = null; await c.auth.signOut({ scope: 'local' }); await wipe(); }
