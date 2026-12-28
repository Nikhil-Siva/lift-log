import { builtIn } from './exercises';
import { addDays, findPRs, startSession, queue, weekStart, carry } from './engine';
import { getState, remove, save, activeProgram } from './store';
import type { BodyLog, Session } from './types';
import { dayKey } from './engine';

/** Ten believable weeks, marked sample: true, never synced, removable in one tap. */
export function addSample() {
  const p = activeProgram(); if (!p) return; const out: Session[] = [], body: BodyLog[] = [], start: Record<string, number> = {}; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const base = (id: string) => { const e = builtIn(id)!; const big = e.primary[0] === 'quads' || e.primary[0] === 'hamstrings'; return e.equipment === 'bodyweight' ? 0 : e.compound ? (big ? 80 : e.equipment === 'dumbbell' ? 22.5 : 45) : e.equipment === 'dumbbell' ? 10 : 20; };
  const w0 = weekStart(Date.now()), step = 2.5;
  for (let wk = 10; wk >= 1; wk--) {
    p.days.forEach((d, i) => {
      if (d.rest || !d.items.length || (wk * 7 + i * 3) % 13 === 5) return; const at = addDays(w0, -7 * wk + i) + (17.5 + rnd()) * 3600e3; let s = startSession(p, d, (x) => builtIn(x), out, step, at);
      for (const q of queue(s)) { const e = s.entries[q.entry], x = e.sets[q.set]; if (x.kg == null) x.kg = x.kind === 'work' ? (start[e.exId] ??= base(e.exId)) : Math.round((base(e.exId) * 0.6) / step) * step; const { repMin: a, repMax: b } = e.plan; x.reps = x.kind === 'warmup' ? 6 : x.kind === 'work' ? Math.min(b, Math.max(a, (x.reps ?? a) + (rnd() < 0.45 ? 1 : rnd() < 0.3 ? -1 : 0))) : 5; x.done = true; x.rir = x.kind === 'work' ? e.plan.rir : null; s = { ...s, entries: s.entries.map((y, n) => (n === q.entry ? carry(y, q.set, step) : y)) }; }
      s.endedAt = at + (72 + rnd() * 16) * 60000; s.cardio = d.cardioMin ? { type: 'Incline walk', min: d.cardioMin, km: 2.6, bpm: 128 } : null; s.sample = true; s.prs = findPRs(s, out); out.push(s);
    });
    const dk = dayKey(addDays(w0, -7 * wk)); body.push({ id: 'sample-' + dk, date: dk, kg: Math.round((76 + (10 - wk) * 0.18 + rnd() * 0.5) * 10) / 10, sample: true });
  }
  save('session', out); save('body', body);
}
export const hasSample = () => getState().sessions.some((s) => s.sample) || getState().body.some((b) => b.sample);
export function clearSample() { const s = getState(); remove('session', s.sessions.filter((x) => x.sample).map((x) => x.id)); remove('body', s.body.filter((x) => x.sample).map((x) => x.id)); }
