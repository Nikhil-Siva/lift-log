import { beforeEach, describe, expect, it, vi } from 'vitest';
/** Two separate copies of the app talking to one pretend server that follows the same rules as the SQL. */
type Row = { kind: string; id: string; data: unknown; updated_at_ms: number; deleted: boolean; synced_at: string };
let rows: Map<string, Row>, tick: number, down: boolean;
const server = { async rpc(fn: string, a: Record<string, never>) {
  if (down) return { data: null, error: { message: 'offline' } };
  if (fn === 'push_records') { for (const r of (a as unknown as { p_records: Row[] }).p_records) { const k = r.kind + ':' + r.id, o = rows.get(k); if (!o || r.updated_at_ms > o.updated_at_ms) rows.set(k, { ...structuredClone(r), synced_at: new Date(++tick * 100_000).toISOString() }); } return { data: 1, error: null }; }
  const { p_since, p_after, p_limit } = a as unknown as { p_since: string; p_after: string; p_limit: number }, key = (r: Row) => r.kind + ':' + r.id;
  return { data: [...rows.values()].sort((x, y) => x.synced_at.localeCompare(y.synced_at) || key(x).localeCompare(key(y))).filter((r) => Date.parse(r.synced_at) > Date.parse(p_since) || (Date.parse(r.synced_at) === Date.parse(p_since) && key(r) > p_after)).slice(0, p_limit), error: null };
} };
async function device() { vi.resetModules(); const store = await import('../src/lib/store'), sync = await import('../src/lib/sync'), ad = sync.supabaseAdapter(server as never); await store.load(); return { ...store, async sync() { await ad.pull(); const d = store.dirtyRecords(); if (d.length) { await ad.push(d); store.markClean(d); } } }; }
const body = (id: string, kg: number) => ({ id, date: id, kg });
describe('sync between two devices', () => {
  beforeEach(() => { rows = new Map(); tick = 0; down = false; });
  it('copies changes both ways', async () => { const a = await device(), b = await device(); a.save('body', body('2026-01-01', 80)); await a.sync(); await b.sync(); b.save('body', body('2026-01-02', 81)); await b.sync(); await a.sync(); expect(a.getState().body.map((x) => x.kg)).toEqual([80, 81]); expect(b.getState().body).toEqual(a.getState().body); });
  it('keeps the latest edit when both change the same thing offline', async () => { const a = await device(), b = await device(); a.save('body', body('d', 80)); await a.sync(); await b.sync(); a.save('body', body('d', 70)); await new Promise((r) => setTimeout(r, 5)); b.save('body', body('d', 75)); await b.sync(); await a.sync(); await b.sync(); expect([a.getState().body[0].kg, b.getState().body[0].kg]).toEqual([75, 75]); });
  it('spreads deletes and undo', async () => { const a = await device(), b = await device(); a.save('body', body('d', 80)); await a.sync(); await b.sync(); b.remove('body', 'd'); await b.sync(); await a.sync(); expect(a.getState().body).toEqual([]); a.save('body', body('d', 80)); await a.sync(); await b.sync(); expect(b.getState().body).toHaveLength(1); });
  it('keeps unsent work when the server is down', async () => { const a = await device(); a.save('body', body('d', 80)); down = true; await expect(a.sync()).rejects.toBeTruthy(); expect(a.dirtyRecords()).toHaveLength(1); down = false; await a.sync(); expect(a.dirtyRecords()).toHaveLength(0); expect(rows.size).toBe(1); });
  it('an edit made while a push is running is still sent', async () => { const a = await device(); a.save('body', body('d', 80)); const d = a.dirtyRecords(); a.save('body', body('d', 82)); a.markClean(d); expect(a.dirtyRecords()).toHaveLength(1); });
  it('never uploads sample data', async () => { const a = await device(); a.save('body', { ...body('d', 80), sample: true }); expect(a.dirtyRecords()).toHaveLength(0); a.remove('body', 'd'); expect(a.dirtyRecords()).toHaveLength(0); });
  it('pages through a long history', async () => { const a = await device(), b = await device(); a.save('body', Array.from({ length: 1234 }, (_, i) => body('d' + String(i).padStart(5, '0'), i + 1))); await a.sync(); await b.sync(); expect(b.getState().body).toHaveLength(1234); });
  it('a signed-in new device takes the saved settings', async () => { const a = await device(), b = await device(); a.setSettings({ onboarded: true, name: 'Sam' }); await a.sync(); b.setSettings({ theme: 'dark' }); await b.sync(); expect(b.getState().settings.name).toBe('Sam'); });
});
