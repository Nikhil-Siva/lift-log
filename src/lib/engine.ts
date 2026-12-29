import type { Day, Entry, Exercise, LoggedSet, Muscle, PlanItem, PR, Program, Session, SetKind } from './types';
import { uid } from './templates';

type Lookup = (id: string) => Exercise | undefined;

/* ---------- plan maths ---------- */
/** Splits items into superset groups using the link flag. */
export function groups<T extends { link: boolean }>(items: T[]): T[][] {
  const out: T[][] = []; let cur: T[] = [];
  items.forEach((i, n) => { cur.push(i); if (!i.link || n === items.length - 1) { out.push(cur); cur = []; } });
  return out;
}
/** Estimated lifting minutes: getting started, station changes, time under the bar, loading, and one shared rest per round. */
export function liftMinutes(day: Day): number {
  let sec = day.items.length ? 180 : 0;
  for (const g of groups(day.items)) {
    sec += 90 + g.length * 45; // set up the station(s)
    const warm = Math.max(...g.map((i) => i.warmups)), work = Math.max(...g.map((i) => i.sets)), rest = Math.max(...g.map((i) => i.rest));
    for (const i of g) {
      const reps = (i.repMin + i.repMax) / 2;
      sec += i.warmups * 40 + i.sets * (reps * 4 + 15) + (i.technique === 'none' ? 0 : 35) + (g.length > 1 ? (i.warmups + i.sets) * 12 : 0);
    }
    sec += warm * 40 + Math.max(0, work - 1) * rest + rest * 0.6;
  }
  return Math.round(sec / 60);
}
export const dayMinutes = (d: Day) => (d.rest ? 0 : liftMinutes(d) + d.cardioMin);

export type Volume = Partial<Record<Muscle, number>>;
const add = (v: Volume, ex: Exercise | undefined, n: number) => {
  ex?.primary.forEach((m) => (v[m] = (v[m] ?? 0) + n));
  ex?.secondary.forEach((m) => (v[m] = (v[m] ?? 0) + n / 2)); // indirect work counts half
};
export function programVolume(p: Program, ex: Lookup): Volume {
  const v: Volume = {}; for (const d of p.days) if (!d.rest) for (const i of d.items) add(v, ex(i.exId), i.sets); return v;
}
export function sessionVolume(ss: Session[], ex: Lookup): Volume {
  const v: Volume = {}; for (const s of ss) for (const e of s.entries) add(v, ex(e.exId), workSets(e).length); return v;
}
export function dayMuscles(items: { exId: string }[], ex: Lookup): { primary: Muscle[]; secondary: Muscle[] } {
  const p = new Set<Muscle>(), s = new Set<Muscle>();
  items.forEach((i) => { ex(i.exId)?.primary.forEach((m) => p.add(m)); ex(i.exId)?.secondary.forEach((m) => s.add(m)); });
  return { primary: [...p], secondary: [...s].filter((m) => !p.has(m)) };
}

/* ---------- history ---------- */
export const workSets = (e: Entry) => e.sets.filter((s) => s.done && s.kind === 'work' && s.reps);
export const tonnage = (s: Session) => s.entries.reduce((t, e) => t + e.sets.reduce((a, x) => a + (x.done && x.kind !== 'warmup' ? (x.kg ?? 0) * (x.reps ?? 0) : 0), 0), 0);
/** Epley estimate. Reliable up to about 12 reps, so counts above 15 are capped. */
export const e1rm = (kg: number, reps: number) => (reps <= 0 ? 0 : reps === 1 ? kg : kg * (1 + Math.min(reps, 15) / 30));
export const bestE1rm = (e: Entry) => Math.max(0, ...workSets(e).map((s) => e1rm(s.kg ?? 0, s.reps!)));
export const topKg = (e: Entry) => Math.max(0, ...workSets(e).map((s) => s.kg ?? 0));

export function lastEntry(sessions: Session[], exId: string, before = Infinity): { entry: Entry; at: number } | null {
  let best: { entry: Entry; at: number } | null = null;
  for (const s of sessions) if (s.startedAt < before && (!best || s.startedAt > best.at))
    for (const entry of s.entries) if (entry.exId === exId && workSets(entry).length) best = { entry, at: s.startedAt };
  return best;
}
/** The entry to base new weights on. Lighter workouts from a first week back are passed over, so old weights return afterwards. */
export const planEntry = (sessions: Session[], exId: string) => lastEntry(sessions.filter((s) => !s.ease), exId) ?? lastEntry(sessions, exId);
export function exerciseHistory(sessions: Session[], exId: string) {
  return sessions.flatMap((s) => s.entries.filter((e) => e.exId === exId && workSets(e).length).map((entry) => ({ entry, at: s.startedAt, sessionId: s.id })))
    .sort((a, b) => a.at - b.at);
}
export function findPRs(done: Session, earlier: Session[]): PR[] {
  const out: PR[] = [];
  for (const exId of new Set(done.entries.map((e) => e.exId))) {
    const past = exerciseHistory(earlier.filter((s) => s.id !== done.id && s.startedAt < done.startedAt), exId); if (!past.length) continue; // first time is a baseline
    const now = done.entries.filter((e) => e.exId === exId);
    const pw = Math.max(...past.map((p) => topKg(p.entry))), nw = Math.max(...now.map(topKg));
    const pe = Math.max(...past.map((p) => bestE1rm(p.entry))), ne = Math.max(...now.map(bestE1rm));
    if (nw > pw) out.push({ exId, type: 'weight', value: nw, prev: pw });
    else if (ne > pe + 0.01) out.push({ exId, type: 'e1rm', value: ne, prev: pe });
  }
  return out;
}

/* ---------- progression ---------- */
export interface Suggestion { kg: number | null; reps: number; reason: string; move: 'start' | 'up' | 'hold' | 'down' }
export const roundTo = (kg: number, step: number) => Math.round(Math.round(kg / step) * step * 100) / 100;
/** Double progression: fill the rep range, then add weight. */
export function suggest(item: PlanItem, ex: Exercise | undefined, last: Entry | null | undefined, step = 2.5): Suggestion {
  if (!last) return { kg: ex?.equipment === 'bodyweight' ? 0 : null, reps: item.repMin, reason: `First time. Pick a weight you can lift ${item.repMin}–${item.repMax} times.`, move: 'start' };
  const ws = workSets(last), kg = Math.max(...ws.map((s) => s.kg ?? 0)), top = ws.filter((s) => (s.kg ?? 0) === kg);
  const best = Math.max(...top.map((s) => s.reps!)), worst = Math.min(...top.map((s) => s.reps!));
  const inc = ex?.compound && ex.primary.some((m) => ['quads', 'hamstrings', 'glutes'].includes(m)) ? step * 2 : step;
  if (worst >= item.repMax && top.length >= Math.min(item.sets, ws.length)) {
    if (kg === 0) return { kg: 0, reps: best + 1, reason: 'You topped the range. Add a rep, or add weight.', move: 'up' };
    return { kg: roundTo(kg + inc, step), reps: item.repMin, reason: `You hit ${item.repMax} on every set, so add weight.`, move: 'up' };
  }
  if (best < item.repMin && kg > 0) {
    const down = Math.min(roundTo(kg * 0.93, step), kg - step);
    if (down > 0) return { kg: down, reps: item.repMin, reason: `Last time fell under ${item.repMin} reps. Drop slightly and rebuild.`, move: 'down' };
  }
  return { kg, reps: Math.min(best + 1, item.repMax), reason: `Same weight. Beat last time’s ${best} reps.`, move: 'hold' };
}
const WARM: Record<number, number[]> = { 1: [0.6], 2: [0.5, 0.75], 3: [0.4, 0.6, 0.8], 4: [0.3, 0.5, 0.7, 0.85] };
export function warmupKg(work: number | null, n: number, total: number, step: number): number | null {
  if (work == null) return null; const pct = (WARM[Math.min(total, 4)] ?? WARM[4])[Math.min(n, 3)] ?? 0.85;
  return Math.max(0, roundTo(work * pct, step));
}

/* ---------- live session ---------- */
const mk = (kind: SetKind, kg: number | null, reps: number | null): LoggedSet => ({ id: uid(), kind, kg, reps, rir: null, done: false });
export function makeEntry(i: PlanItem, group: number, ex: Exercise | undefined, last: Entry | null | undefined, step: number): Entry {
  const s = suggest(i, ex, last, step), sets: LoggedSet[] = [];
  for (let n = 0; n < i.warmups; n++) sets.push(mk('warmup', warmupKg(s.kg, n, i.warmups, step), Math.max(3, Math.round(8 - n * 2))));
  for (let n = 0; n < i.sets; n++) sets.push(mk('work', s.kg, s.reps));
  if (i.technique !== 'none' && i.sets) sets.push(mk(i.technique === 'drop' ? 'drop' : 'restpause', s.kg == null ? null : i.technique === 'drop' ? roundTo(s.kg * 0.75, step) : s.kg, null));
  return { id: uid(), exId: i.exId, plan: { ...i }, group, sets };
}
export function startSession(p: Program, d: Day, ex: Lookup, sessions: Session[], step: number, now = Date.now()): Session {
  const entries = groups(d.items).flatMap((g, n) => g.map((i) => makeEntry(i, n, ex(i.exId), planEntry(sessions, i.exId)?.entry, step)));
  return { id: uid(), programId: p.id, dayId: d.id, name: d.name, startedAt: now, endedAt: null, capMin: p.capMin, cardioTarget: d.cardioMin, entries, cardio: null };
}
export interface Step { entry: number; set: number; restAfter: number }
/** The order sets are done in: warm-ups alternate, then working sets alternate, with a finisher right after its set. */
export function queue(s: Session): Step[] {
  const out: Step[] = []; const ids = [...new Set(s.entries.map((e) => e.group))];
  for (const g of ids) {
    const mem = s.entries.map((e, i) => ({ e, i })).filter((x) => x.e.group === g);
    const rest = Math.max(...mem.map((m) => m.e.plan.rest));
    for (const phase of ['warmup', 'work'] as const) {
      const lists = mem.map(({ e, i }) => {
        const rows: number[][] = [];
        e.sets.forEach((x, n) => { if (phase === 'warmup' ? x.kind === 'warmup' : x.kind === 'work') rows.push([n]); else if (phase === 'work' && x.kind !== 'warmup') rows.length ? rows[rows.length - 1].push(n) : rows.push([n]); });
        return { i, rows };
      });
      const max = Math.max(0, ...lists.map((l) => l.rows.length));
      for (let r = 0; r < max; r++) {
        const round: Step[] = [];
        for (const l of lists) { // line shorter lists up with the end, so the last warm-up sits next to the work
          const k = phase === 'warmup' ? r - (max - l.rows.length) : r; if (k < 0 || !l.rows[k]) continue;
          l.rows[k].forEach((n, z, a) => { const next = a[z + 1]; round.push({ entry: l.i, set: n, restAfter: next == null ? 0 : s.entries[l.i].sets[next].kind === 'restpause' ? 20 : 0 }); });
        }
        if (round.length) round[round.length - 1].restAfter = phase === 'warmup' ? 45 : rest;
        out.push(...round);
      }
    }
  }
  return out;
}
export const nextStep = (s: Session): Step | null => queue(s).find((q) => { const x = s.entries[q.entry].sets[q.set]; return !x.done && !x.skipped; }) ?? null;
/** After a weight is logged, carry it to the sets still to come. */
export function carry(e: Entry, setIdx: number, step: number): Entry {
  const cur = e.sets[setIdx]; if (cur.kg == null || cur.kind === 'restpause' || cur.kind === 'drop') return e;
  return { ...e, sets: e.sets.map((x, i) => {
    if (i <= setIdx || x.done) return x;
    if (cur.kind === 'warmup') return x;
    if (x.kind === 'work' || x.kind === 'restpause') return { ...x, kg: cur.kg };
    if (x.kind === 'drop') return { ...x, kg: roundTo(cur.kg! * 0.75, step) };
    return x;
  }) };
}

/* ---------- calendar ---------- */
export const dayKey = (t: number | Date) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const weekday = (t: number | Date) => (new Date(t).getDay() + 6) % 7;
export const weekStart = (t: number | Date) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - weekday(d)); return d.getTime(); };
export const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
export const inWeek = (ss: Session[], start: number) => ss.filter((s) => s.startedAt >= start && s.startedAt < addDays(start, 7));
/** Weeks in a row that reached the planned number of sessions. The current week only counts once it is complete.
 *  target can differ by week. null freezes a week: it neither adds to the streak nor breaks it. */
export function streak(ss: Session[], target: number | ((week: number) => number | null), now = Date.now()): number {
  if (!target || !ss.length) return 0; const goal = typeof target === 'function' ? target : () => target, first = weekStart(Math.min(...ss.map((s) => s.startedAt)));
  let w = weekStart(now), n = 0; const t = goal(w);
  if (t != null && t > 0 && inWeek(ss, w).length >= t) n++;
  for (w = addDays(w, -7); w >= first; w = addDays(w, -7)) { const g = goal(w); if (g == null) continue; if (g <= 0 || inWeek(ss, w).length < g) break; n++; }
  return n;
}
export function plates(total: number, bar: number, avail: number[]): { side: number[]; left: number } {
  let r = (total - bar) / 2; const side: number[] = []; if (r <= 0) return { side, left: Math.max(0, r) };
  for (const p of avail) while (r >= p - 1e-6) { side.push(p); r -= p; } return { side, left: Math.round(r * 100) / 100 };
}
