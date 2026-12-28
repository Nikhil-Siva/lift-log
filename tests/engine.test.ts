import { describe, expect, it } from 'vitest';
import { carry, dayKey, dayMinutes, findPRs, groups, liftMinutes, nextStep, plates, programVolume, queue, startSession, streak, suggest, warmupKg, weekday, weekStart, addDays } from '../src/lib/engine';
import { BUILT_IN, builtIn, CURATED } from '../src/lib/exercises';
import { buildProgram, item, TEMPLATES } from '../src/lib/templates';
import type { Entry, Session } from '../src/lib/types';

const hit = buildProgram('hit5'), entry = (sets: [number, number][]): Entry => ({ id: 'e', exId: 'lat-pulldown', plan: item('lat-pulldown 0+2 8-12'), group: 0, sets: sets.map(([kg, reps], i) => ({ id: '' + i, kind: 'work', kg, reps, rir: 0, done: true })) });
const doAll = (s: Session, kg = 40, reps = 10) => { for (const q of queue(s)) Object.assign(s.entries[q.entry].sets[q.set], { kg, reps, done: true }); s.endedAt = s.startedAt + 1; return s; };

describe('the requested split', () => {
  const train = hit.days.filter((d) => !d.rest);
  it('has 5 workouts, 2 rest days and exactly one leg day', () => { expect(train).toHaveLength(5); expect(hit.days.filter((d) => d.rest)).toHaveLength(2); expect(train.filter((d) => d.items.some((i) => builtIn(i.exId)!.primary.some((m) => ['quads', 'hamstrings', 'calves'].includes(m))))).toHaveLength(1); });
  it('keeps every exercise to 1–2 working sets, near failure', () => { for (const d of train) for (const i of d.items) { expect(i.sets).toBeGreaterThanOrEqual(1); expect(i.sets).toBeLessThanOrEqual(2); expect(i.rir).toBeLessThanOrEqual(1); } });
  it('has 30 min cardio, 30–60 min lifting and at most 90 min in total', () => { for (const d of train) { expect(d.cardioMin).toBe(30); expect(liftMinutes(d), d.name).toBeGreaterThanOrEqual(30); expect(liftMinutes(d), d.name).toBeLessThanOrEqual(60); expect(dayMinutes(d)).toBeLessThanOrEqual(90); } });
  it('trains upper-body muscles and abs on two days each', () => { for (const m of ['chest', 'lats', 'upper_back', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs'] as const) expect(train.filter((d) => d.items.some((i) => builtIn(i.exId)!.primary.includes(m))).length, m).toBe(2); });
  it('has no pressing the day before shoulders and arms B', () => { expect(hit.days[4].items.some((i) => builtIn(i.exId)!.primary.includes('chest') && builtIn(i.exId)!.compound)).toBe(false); });
});
describe('library', () => {
  it('has unique ids, valid alternatives and a source for every reviewed exercise', () => { expect(new Set(BUILT_IN.map((e) => e.id)).size).toBe(BUILT_IN.length); for (const e of CURATED) { expect(e.sources!.length).toBeGreaterThan(0); expect(e.primary.length).toBeGreaterThan(0); if (e.alt) expect(builtIn(e.alt), e.alt).toBeTruthy(); } });
  it('dumbbell plans never need a machine, cable or barbell', () => { for (const t of TEMPLATES) for (const d of buildProgram(t.id, { equipment: 'dumbbells' }).days) for (const i of d.items) expect(['dumbbell', 'bodyweight'], `${t.id}: ${i.exId}`).toContain(builtIn(i.exId)!.equipment); });
  it('beginners keep reps in reserve and skip finishers', () => { for (const d of buildProgram('hit5', { level: 'new' }).days) for (const i of d.items) { expect(i.rir).toBeGreaterThanOrEqual(2); expect(i.technique).toBe('none'); } });
});
describe('live order', () => {
  const s = startSession(hit, hit.days[0], builtIn, [], 2.5), q = queue(s), tag = q.slice(0, 7).map((x) => `${x.entry}${s.entries[x.entry].sets[x.set].kind[0]}`);
  it('alternates supersets, warm-ups first', () => { expect(tag).toEqual(['0w', '0w', '1w', '0w', '1w', '0w', '1w']); expect(s.entries[0].sets[q[3].set].kind).toBe('work'); });
  it('rests only at the end of a round', () => { expect(q[3].restAfter).toBe(0); expect(q[4].restAfter).toBe(150); });
  it('puts the drop set straight after its working set', () => { const i = q.findIndex((x) => s.entries[x.entry].sets[x.set].kind === 'drop'); expect(q[i - 1].entry).toBe(q[i].entry); expect(q[i - 1].restAfter).toBe(0); });
  it('covers every set once', () => { expect(q).toHaveLength(s.entries.reduce((a, e) => a + e.sets.length, 0)); expect(new Set(q.map((x) => `${x.entry}:${x.set}`)).size).toBe(q.length); });
  it('finishes', () => expect(nextStep(doAll(startSession(hit, hit.days[1], builtIn, [], 2.5)))).toBeNull());
  it('carries weight to later sets and lightens the drop', () => { const e = startSession(hit, hit.days[2], builtIn, [], 2.5).entries.find((x) => x.plan.technique === 'drop')!; const w = e.sets.findIndex((x) => x.kind === 'work'); e.sets[w].kg = 20; const c = carry(e, w, 2.5); expect(c.sets[w + 1].kg).toBe(20); expect(c.sets.find((x) => x.kind === 'drop')!.kg).toBe(15); });
});
describe('progression', () => {
  const i = item('lat-pulldown 0+2 8-12'), x = builtIn('lat-pulldown');
  it('adds weight after topping the range', () => expect(suggest(i, x, entry([[60, 12], [60, 12]]))).toMatchObject({ kg: 62.5, reps: 8, move: 'up' }));
  it('holds and adds a rep inside the range', () => expect(suggest(i, x, entry([[60, 10], [60, 9]]))).toMatchObject({ kg: 60, reps: 11, move: 'hold' }));
  it('backs off when under the range', () => expect(suggest(i, x, entry([[60, 6], [60, 5]]))).toMatchObject({ move: 'down', kg: 55 }));
  it('starts empty, or at bodyweight', () => { expect(suggest(i, x, null).kg).toBeNull(); expect(suggest(i, builtIn('pull-up'), null).kg).toBe(0); });
  it('keeps a weight pending for a light warm-up', () => { expect(warmupKg(100, 0, 2, 2.5)).toBe(50); expect(warmupKg(null, 0, 1, 2.5)).toBeNull(); });
});
describe('records and calendar', () => {
  it('does not call a first session a record, then finds real ones', () => { const a = doAll(startSession(hit, hit.days[0], builtIn, [], 2.5, 1000), 40), b = doAll(startSession(hit, hit.days[0], builtIn, [], 2.5, 2000), 42.5); expect(findPRs(a, [])).toEqual([]); expect(findPRs(b, [a]).length).toBe(6); expect(findPRs(b, [a])[0]).toMatchObject({ type: 'weight', value: 42.5, prev: 40 }); });
  it('weeks start on Monday', () => { const mon = new Date(2026, 11, 28, 10).getTime(); expect(weekday(mon)).toBe(0); expect(dayKey(weekStart(new Date(2027, 0, 3, 23)))).toBe('2026-12-28'); });
  it('counts a streak without punishing the current week', () => { const now = new Date(2026, 11, 28, 10).getTime(), at = (w: number, d: number) => ({ startedAt: addDays(weekStart(now), -7 * w + d) + 1 }) as Session; expect(streak([at(1, 0), at(1, 2), at(2, 0), at(2, 3), at(3, 1)], 2, now)).toBe(2); });
  it('loads plates', () => { expect(plates(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25])).toEqual({ side: [25, 15], left: 0 }); expect(plates(21, 20, [1.25]).left).toBe(0.5); });
  it('groups supersets and counts indirect work as half', () => { expect(groups(hit.days[0].items).map((g) => g.length)).toEqual([2, 2, 2]); const v = programVolume(hit, builtIn); expect(v.biceps).toBeGreaterThan(4); });
});
