import { useSyncExternalStore } from 'react';
import { allRecords, clearRecords, kvGet, kvSet, putRecords } from './idb';
import { builtIn, BUILT_IN } from './exercises';
import type { BodyLog, Exercise, Kind, PainLog, Program, Rec, Session, Settings } from './types';

export const DEFAULTS: Settings = { id: 'me', onboarded: false, name: '', unit: 'kg', theme: 'auto', figure: 'male', activeProgramId: null, goal: 'muscle', level: 'some', equipment: 'gym', sound: true, barKg: 20, step: 2.5, askFelt: true, moves: [], keeps: [], easeOff: 0, gradient: true, temperature: 58, glass: null, grain: 40, reactive: true, motion: true };
export interface State {
  ready: boolean; settings: Settings; programs: Program[]; sessions: Session[]; body: BodyLog[]; pain: PainLog[]; custom: Exercise[];
  live: Session | null; rest: { until: number; total: number } | null; toast: { id: number; text: string; undo?: () => void } | null;
  recovery?: boolean; burst?: number; update?: boolean; planDay?: number | null;
  sync: { mode: 'device' | 'account' | 'claude'; status: 'idle' | 'syncing' | 'offline' | 'error'; email?: string; at?: number; message?: string };
}
let recs = new Map<string, Rec>();
let state: State = { ready: false, settings: DEFAULTS, programs: [], sessions: [], body: [], pain: [], custom: [], live: null, rest: null, toast: null, sync: { mode: 'device', status: 'idle' } };
const subs = new Set<() => void>(), dirtySubs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const getState = () => state;
export const patch = (p: Partial<State>) => { state = { ...state, ...p }; emit(); };
export const useStore = <T,>(sel: (s: State) => T): T => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => sel(state), () => sel(state));
export const onDirty = (f: () => void) => { dirtySubs.add(f); return () => { dirtySubs.delete(f); }; };

/** A damaged backup or an old copy must never be able to break the week view. */
const day10 = (v: unknown) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
export const tidy = (s: Settings): Settings => ({ ...s, easeOff: Number(s.easeOff) || 0,
  moves: (Array.isArray(s.moves) ? s.moves : []).filter((m) => m && day10(m.week) && typeof m.day === 'string' && (m.to === null || (Number.isInteger(m.to) && m.to >= 0 && m.to < 7))),
  keeps: (Array.isArray(s.keeps) ? s.keeps : []).filter((k) => k && typeof k.id === 'string' && ['exams', 'travel', 'ill', 'busy'].includes(k.why) && day10(k.from) && (day10(k.to) || (k.to === null && k.why === 'ill')) && [1, 2].includes(k.perWeek) && ['gym', 'dumbbells', 'none'].includes(k.gear)) });
function derive(kinds: Set<Kind>) {
  const of = <T,>(k: Kind) => [...recs.values()].filter((r) => r.kind === k && !r.deleted && r.data).map((r) => r.data as T);
  const p: Partial<State> = {};
  if (kinds.has('settings')) p.settings = tidy({ ...DEFAULTS, ...(of<Settings>('settings')[0] ?? {}) });
  if (kinds.has('program')) p.programs = of<Program>('program').sort((a, b) => a.createdAt - b.createdAt);
  if (kinds.has('session')) p.sessions = of<Session>('session').sort((a, b) => b.startedAt - a.startedAt);
  if (kinds.has('body')) { const all = of<BodyLog | PainLog>('body'), hurt = (x: BodyLog | PainLog): x is PainLog => 'pain' in x && !!x.pain; p.body = all.filter((x): x is BodyLog => !hurt(x)).sort((a, b) => a.date.localeCompare(b.date)); p.pain = all.filter(hurt).sort((a, b) => b.pain.at - a.pain.at); }
  if (kinds.has('exercise')) p.custom = of<Exercise>('exercise').sort((a, b) => a.name.localeCompare(b.name));
  patch(p);
}
const ALL = new Set<Kind>(['settings', 'program', 'session', 'body', 'exercise']);
export async function load() {
  let rs: Rec[] = []; try { rs = await allRecords(); } catch { /* storage blocked: start empty in memory */ }
  recs = new Map(rs.map((r) => [r.key, r])); derive(ALL);
  let live: Session | undefined, rest: State['rest'] | undefined; try { live = await kvGet<Session>('live'); rest = await kvGet<State['rest']>('rest'); } catch { /* same */ }
  patch({ ready: true, live: live ?? null, rest: rest && rest.until > Date.now() ? rest : null });
}
interface KindData { program: Program; session: Session; exercise: Exercise; body: BodyLog | PainLog; settings: Settings }
/** Every change goes through here: memory first, then disk, then the sync queue. */
export function save<K extends Kind>(kind: K, items: KindData[K] | KindData[K][]) {
  const now = Date.now();
  const rs = ((Array.isArray(items) ? items : [items]) as KindData[K][]).map((data): Rec => { const key = `${kind}:${data.id}`; return { key, kind, id: data.id, data, updatedAt: Math.max(now, (recs.get(key)?.updatedAt ?? 0) + 1), deleted: false, dirty: !(data as { sample?: boolean }).sample }; });
  commit(rs); if (rs.some((r) => r.dirty)) dirtySubs.forEach((f) => f());
}
export function remove(kind: Kind, ids: string | string[]) {
  const rs = (Array.isArray(ids) ? ids : [ids]).map((id) => recs.get(`${kind}:${id}`)).filter((r): r is Rec => !!r)
    .map((r): Rec => ({ ...r, data: null, deleted: true, dirty: !(r.data as { sample?: boolean } | null)?.sample, updatedAt: Math.max(Date.now(), r.updatedAt + 1) }));
  commit(rs); if (rs.some((r) => r.dirty)) dirtySubs.forEach((f) => f());
}
function commit(rs: Rec[]) {
  if (!rs.length) return; rs.forEach((r) => recs.set(r.key, r));
  putRecords(rs).catch(() => toast('This device is out of storage. Export a backup in Settings.')); // disk first, then redraw
  derive(new Set(rs.map((r) => r.kind)));
}
/* --- used by sync --- */
export const dirtyRecords = () => [...recs.values()].filter((r) => r.dirty);
export function markClean(rs: Rec[]) { const c = rs.map((r) => recs.get(r.key)).filter((r, i): r is Rec => !!r && r.updatedAt === rs[i].updatedAt).map((r) => ({ ...r, dirty: false })); c.forEach((r) => recs.set(r.key, r)); if (c.length) putRecords(c).catch(() => {}); }
/** Last writer wins, per record. */
export function mergeRemote(rs: Omit<Rec, 'dirty' | 'key'>[]) {
  const win = rs.map((r): Rec => ({ ...r, key: `${r.kind}:${r.id}`, dirty: false })).filter((r) => { const mine = recs.get(r.key); return !mine || r.updatedAt > mine.updatedAt || (r.kind === 'settings' && !(mine.data as Settings | null)?.onboarded); });
  commit(win); return win.length;
}
export async function wipe() { recs.clear(); await clearRecords(); await kvSet('live', undefined); await kvSet('cursor', undefined); derive(ALL); patch({ live: null, rest: null }); }

/* --- helpers --- */
export const setSettings = (p: Partial<Settings>) => save('settings', { ...state.settings, ...p });
export const setLive = (s: Session | null) => { kvSet('live', s ?? undefined).catch(() => {}); patch({ live: s }); };
export const setRest = (r: State['rest']) => { kvSet('rest', r ?? undefined).catch(() => {}); patch({ rest: r }); };
export const exercise = (id: string): Exercise | undefined => builtIn(id) ?? state.custom.find((e) => e.id === id);
export const allExercises = () => [...state.custom, ...BUILT_IN];
export const activeProgram = (s: State = state) => s.programs.find((p) => p.id === s.settings.activeProgramId) ?? s.programs[0] ?? null;
let tid = 0; let timer: ReturnType<typeof setTimeout>;
export function toast(text: string, undo?: () => void) { clearTimeout(timer); patch({ toast: { id: ++tid, text, undo } }); timer = setTimeout(() => patch({ toast: null }), undo ? 6000 : 3500); }
