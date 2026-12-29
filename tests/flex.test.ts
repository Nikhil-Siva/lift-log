import { describe, expect, it } from 'vitest';
import { addDays, dayKey, inWeek, liftMinutes, planEntry, startSession, streak, weekStart } from '../src/lib/engine';
import { BUILT_IN, builtIn } from '../src/lib/exercises';
import { begin, comeback, decide, dropMove, easeKg, endKeep, freeDay, isRest, keepDay, keepNow, missed, putKeep, putMove, weekGoal, weekSlots, type Ask, type Ctx } from '../src/lib/flex';
import { makeLog, warnFor } from '../src/lib/pain';
import { buildProgram } from '../src/lib/templates';
import type { Keep, Move, Pain, PainLog, Program, Session, Spot } from '../src/lib/types';

/* Monday 4 January 2027. at(2) is Wednesday that week, at(-7) the Monday before. */
const MON = new Date(2027, 0, 4).getTime(), at = (d: number, h = 18) => { const x = new Date(addDays(MON, d)); x.setHours(h); return x.getTime(); }, key = (d: number) => dayKey(at(d)), WEEK = key(0);
const progs = Object.fromEntries(['hit5', 'ul4', 'fb3', 'ppl6'].map((t) => { const p = buildProgram(t); p.createdAt = at(-400); return [t, p]; })) as Record<string, Program>;
let n = 0; const trained = (p: Program, slot: number, d = slot, kg = 40): Session => { const s = startSession(p, p.days[slot], builtIn, [], 2.5, at(d)); s.id = 's' + n++; s.endedAt = at(d) + 1; s.entries.forEach((e) => e.sets.forEach((x) => Object.assign(x, { kg, reps: 8, done: true }))); return s; };
const hurt = (spot: Spot, d: number, o: Partial<Pain> = {}): PainLog => makeLog('p' + n++, { at: at(d), spot, side: undefined, level: 2, signs: [], ...o });
const ctx = (p: Program, o: Partial<Ctx> = {}): Ctx => ({ p, keeps: [], moves: [], sessions: [], ex: builtIn, all: BUILT_IN, ...o });
const skipped = (p: Program, slot: number, why: Move['why'] = 'tired', to: number | null = null): Move => ({ week: WEEK, day: p.days[slot].id, to, why, at: at(slot) });
const ask = (p: Program, wd: number, why: Ask['why'], done: number[] = [], o: Partial<Ask> = {}) => decide({ ...ctx(p), why, pain: [], now: at(wd), ...o, sessions: [...done.map((d) => trained(p, d)), ...(o.sessions ?? [])] });
const H = progs.hit5, U = progs.ul4, F = progs.fb3, P = progs.ppl6;

describe('made-up weeks', () => {
  /* name, plan, weekday, reason, days done, expected answer, expected move, extra */
  const W: [string, Program, number, Ask['why'], number[], 'skip' | 'short' | 'go', number | null, Partial<Ask>?][] = [
    ['HIT: tired on leg day, Thursday is free', H, 1, 'tired', [0], 'skip', 3],
    ['HIT: short on time on leg day', H, 1, 'time', [0], 'skip', 3],
    ['HIT: sore on leg day', H, 1, 'sore', [0], 'skip', 3],
    ['HIT: ill on leg day rests and moves nothing', H, 1, 'ill', [0], 'skip', null],
    ['HIT: arm day can go to Thursday', H, 2, 'tired', [0, 1], 'skip', 3],
    ['HIT: Thursday already taken by legs, but Saturday’s arms still cover it', H, 2, 'tired', [0], 'skip', null, { moves: [skipped(H, 1, 'tired', 3), skipped(H, 5, 'tired', 6)] }],
    ['HIT: chest and back on Monday would clash with Friday', H, 0, 'tired', [], 'short', null],
    ['HIT: chest and back on Friday, after a good Monday', H, 4, 'tired', [0, 1, 2], 'skip', null],
    ['HIT: chest and back on Friday, Monday was missed', H, 4, 'tired', [], 'go', null],
    ['HIT: same, but only 15 minutes', H, 4, 'time', [], 'short', null],
    ['HIT: same, but sore', H, 4, 'sore', [], 'short', null],
    ['HIT: same, but trained hard the last two days', H, 4, 'tired', [2], 'short', null, { sessions: [trained(H, 1, 3)] }],
    ['HIT: Saturday arms can go to Sunday', H, 5, 'tired', [0, 1, 2, 4], 'skip', 6],
    ['HIT: ill on the last training day', H, 5, 'ill', [0, 1, 2, 4], 'skip', null],
    ['HIT: legs moved to Sunday, tired after two days in a row', H, 6, 'tired', [0, 2, 4, 5], 'short', null, { moves: [skipped(H, 1, 'tired', 6)] }],
    ['HIT: legs moved to Sunday, tired but rested', H, 6, 'tired', [0, 2, 4], 'go', null, { moves: [skipped(H, 1, 'tired', 6)] }],
    ['HIT: legs moved to Sunday, no time', H, 6, 'time', [0, 2, 4, 5], 'short', null, { moves: [skipped(H, 1, 'tired', 6)] }],
    ['HIT: a second skip in one week becomes a short one', H, 4, 'tired', [0, 1], 'short', null, { moves: [skipped(H, 2)] }],
    ['HIT: a day off ill doesn’t use up the free skip', H, 4, 'tired', [0, 1], 'skip', null, { moves: [skipped(H, 2, 'ill')] }],
    ['Upper/lower: Monday can wait for Saturday', U, 0, 'tired', [], 'skip', 5],
    ['Upper/lower: legs on Tuesday go to Wednesday', U, 1, 'tired', [0], 'skip', 2],
    ['Upper/lower: upper on Thursday goes to Saturday', U, 3, 'tired', [0, 1], 'skip', 5],
    ['Upper/lower: legs on Friday go to Saturday', U, 4, 'time', [0, 1, 3], 'skip', 5],
    ['Upper/lower: ill on Friday', U, 4, 'ill', [0, 1, 3], 'skip', null],
    ['Upper/lower: nothing done until Friday', U, 4, 'sore', [], 'skip', 5],
    ['Upper/lower: legs on Sunday are the last chance', U, 6, 'tired', [0, 3], 'go', null, { moves: [skipped(U, 4, 'tired', 6)] }],
    ['Full body: Wednesday skipped, Monday and Friday cover it', F, 2, 'tired', [0], 'skip', null],
    ['Full body: Friday can wait a day', F, 4, 'time', [0, 2], 'skip', 5],
    ['Full body: Saturday skipped after two good days, Sunday is too close to Monday', F, 5, 'time', [0, 2], 'skip', null, { moves: [skipped(F, 4, 'time', 5)] }],
    ['Full body: Saturday is all that is left', F, 5, 'tired', [], 'go', null, { moves: [skipped(F, 4, 'time', 5)] }],
    ['Full body: Saturday is all that is left, no time', F, 5, 'time', [], 'short', null, { moves: [skipped(F, 4, 'time', 5)] }],
    ['Push/pull/legs: push on Monday, repeated on Thursday', P, 0, 'tired', [], 'skip', null],
    ['Push/pull/legs: pull on Friday goes to Sunday', P, 4, 'tired', [0, 1, 2, 3], 'skip', 6],
    ['Push/pull/legs: legs on Saturday, Wednesday done', P, 5, 'tired', [0, 1, 2, 3, 4], 'skip', 6],
    ['Push/pull/legs: legs on Saturday, Sunday taken', P, 5, 'time', [0, 1, 3], 'short', null, { moves: [skipped(P, 4, 'tired', 6)] }],
    ['pain: knee hurts, short version on Sunday', H, 6, 'time', [0, 2, 4, 5], 'short', null, { moves: [skipped(H, 1, 'tired', 6)], pain: [hurt('knee', 4)] }],
    ['pain: everything today loads the sore shoulder', P, 5, 'tired', [0, 1, 2, 4], 'skip', null, { moves: [skipped(P, 3, 'tired', 6)], pain: [hurt('front_thigh', 4), hurt('back_thigh', 4), hurt('calf', 4), hurt('stomach', 4), hurt('knee', 4), hurt('lower_back', 4)] }],
    ['pain: older than two weeks no longer matters', H, 4, 'tired', [], 'go', null, { pain: [hurt('shoulder', -12)] }],
    ['a skipped day later in the week frees the day before it', F, 2, 'tired', [], 'skip', 3, { moves: [skipped(F, 4)] }],
    ['a skipped day later in the week doesn’t count as cover', P, 0, 'time', [], 'short', null, { moves: [skipped(P, 3, 'ill')] }],
    ['a workout from last week doesn’t count for this one', F, 5, 'tired', [], 'go', null, { sessions: [trained(F, 2, -3)], moves: [skipped(F, 4, 'time', 5)] }],
    ['extra workouts this week count as cover', H, 4, 'tired', [], 'skip', null, { sessions: [trained(H, 0, 2)] }],
    ['Keep Mode: the only workout moves to a later day', H, 0, 'tired', [], 'skip', 1, { keeps: [{ id: 'k', why: 'exams', from: key(0), to: key(13), perWeek: 1, gear: 'gym' }] }],
    ['Keep Mode: ill still means rest', H, 0, 'ill', [], 'skip', null, { keeps: [{ id: 'k', why: 'exams', from: key(0), to: key(13), perWeek: 1, gear: 'gym' }] }],
    ['Keep Mode: last day of the week, no time', H, 6, 'time', [], 'short', null, { keeps: [{ id: 'k', why: 'busy', from: key(0), to: key(6), perWeek: 1, gear: 'gym' }], moves: [{ week: WEEK, day: 'keep-A', to: 6, why: 'tired', at: 1 }] }],
  ];
  it('covers at least 30', () => expect(W.length).toBeGreaterThanOrEqual(30));
  it.each(W)('%s', (_n, p, wd, why, done, kind, to, o) => { const a = ask(p, wd, why, done, o); expect({ kind: a.kind, to: a.to, reason: a.reason }).toMatchObject({ kind, to }); expect(a.reason).toMatch(/^[A-Z].+[.]$/); });
});
describe('what the answer says', () => {
  it('shows its working', () => { expect(ask(H, 4, 'tired', [0, 1, 2]).reason).toMatch(/^Your chest already had 5 hard sets this week, and your back got work too\./); expect(ask(H, 4, 'tired', []).reason).toContain('last chance this week to train your chest and back'); expect(ask(H, 1, 'tired', [0]).reason).toMatch(/^Thursday is free/); });
  it('never pushes someone who is ill', () => { for (const p of Object.values(progs)) p.days.forEach((d, i) => { if (isRest(d)) return; const a = ask(p, i, 'ill'); expect(a.kind).toBe('skip'); expect(a.to).toBeNull(); }); });
  it('names what was left out and why', () => { const a = ask(H, 6, 'time', [0, 2, 4, 5], { moves: [skipped(H, 1, 'tired', 6)], pain: [hurt('knee', 4)] }); expect(a.left.map((l) => l.exId)).toEqual(['hack-squat', 'seated-leg-curl', 'leaned-leg-ext']); expect(a.short!.items.map((i) => i.exId)).not.toContain('hack-squat'); expect(a.full!.items.map((i) => i.exId)).toEqual(['rdl', 'standing-calf', 'cable-crunch']); });
  it('leaving one half of a superset out doesn’t join its partner to the next exercise', () => { const a = ask(H, 0, 'tired', [], { pain: [hurt('shoulder', -1, { exId: 'incline-db-press' })] }); a.full!.items.forEach((i, k, all) => { if (i.link) { const was = H.days[0].items.findIndex((x) => x.id === i.id); expect(H.days[0].items[was + 1].id).toBe(all[k + 1].id); } }); });
});
describe('details that are easy to break', () => {
  it('unlinks a superset when its second half is left out', () => { const a = ask(H, 5, 'tired', [], { pain: [hurt('ankle', 3, { exId: 'pushdown' })] }), i = a.full!.items.find((x) => x.exId === 'preacher-curl')!; expect(a.left.map((l) => l.exId)).toEqual(['pushdown']); expect(H.days[5].items.find((x) => x.exId === 'preacher-curl')!.link).toBe(true); expect(i.link).toBe(false); expect(a.full!.items.find((x) => x.exId === 'hammer-curl')!.link).toBe(true); });
  it('drops to two exercises when three would take too long', () => { const slow = { ...F, days: F.days.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i, repMin: 30, repMax: 60 })) })) }, d = ask(slow, 0, 'time').short!; expect(d.items).toHaveLength(2); });
  it('uses higher reps when there are no weights', () => { for (const i of keepDay(H, { gear: 'none', perWeek: 1 }, 0, builtIn, BUILT_IN).items) expect([i.repMin, i.repMax]).toEqual([8, 20]); const g = keepDay(H, { gear: 'gym', perWeek: 1 }, 0, builtIn, BUILT_IN).items.find((i) => i.exId === 'hack-squat')!; expect([g.repMin, g.repMax]).toEqual([6, 10]); });
});
describe('the short version', () => {
  it('is 2 or 3 exercises, one hard set each, no cardio, about 20 minutes at most', () => { for (const p of Object.values(progs)) p.days.forEach((d, i) => { if (isRest(d)) return; const s = ask(p, i, 'time').short!; expect(s.items.length).toBeGreaterThanOrEqual(2); expect(s.items.length).toBeLessThanOrEqual(3); expect(s.items.every((x) => x.sets === 1 && x.technique === 'none')).toBe(true); expect(s.cardioMin).toBe(0); expect(liftMinutes(s), d.name).toBeLessThanOrEqual(20); expect(s.id).toBe(d.id); }); });
  it('covers different muscles and starts with the big lifts', () => { expect(ask(H, 0, 'time').short!.items.map((i) => i.exId)).toEqual(['incline-db-press', 'chest-supported-row']); expect(ask(H, 1, 'time').short!.items.slice(0, 2).map((i) => i.exId)).toEqual(['hack-squat', 'rdl']); });
  it('eases off for sore muscles', () => { expect(ask(H, 4, 'sore').short!.items.every((i) => i.rir >= 2)).toBe(true); expect(ask(H, 4, 'time').short!.items.some((i) => i.rir === 0)).toBe(true); });
  it('counts as that day’s workout, with its own time limit', () => { const s = begin(H, ask(H, 0, 'time').short!, builtIn, [], 2.5, at(0), null, 'short'); expect(s.dayId).toBe(H.days[0].id); expect(s.part).toBe('short'); expect(s.capMin).toBeLessThanOrEqual(25); expect(s.cardioTarget).toBe(0); });
});
describe('thousands of random weeks', () => {
  it('always keeps its promises', () => {
    let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, some = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)], kinds = { skip: 0, short: 0, go: 0, moved: 0 }, before = JSON.stringify(progs);
    for (let t = 0; t < 4000; t++) {
      const p = some(Object.values(progs)), wd = Math.floor(rnd() * 7), why = some(['tired', 'time', 'sore', 'ill'] as const), done = p.days.flatMap((d, i) => (i < wd && !isRest(d) && rnd() < 0.6 ? [trained(p, i)] : [])), pain = rnd() < 0.3 ? [hurt(some(['knee', 'shoulder', 'elbow', 'lower_back', 'chest', 'wrist'] as Spot[]), wd - Math.floor(rnd() * 20))] : [];
      const keeps: Keep[] = rnd() < 0.25 ? [{ id: 'k', why: some(['exams', 'travel', 'ill', 'busy'] as const), from: key(Math.floor(rnd() * 10) - 5), to: key(3 + Math.floor(rnd() * 20)), perWeek: some([1, 2] as const), gear: some(['gym', 'dumbbells', 'none'] as const) }] : [], moves: Move[] = [];
      for (let i = 0; i < 7; i++) if (rnd() < 0.12) moves.push(skipped(p, i, some(['tired', 'ill', 'missed'] as const), rnd() < 0.6 ? Math.floor(rnd() * 7) : null));
      const c = ctx(p, { sessions: done, keeps, moves }), slots = weekSlots(c, at(0, 0)); expect(slots).toHaveLength(7);
      const ids = slots.filter((s) => !isRest(s.day)).map((s) => s.day.id); expect(new Set(ids).size).toBe(ids.length); // nothing is ever doubled up
      const day = slots[wd].day; if (isRest(day) || slots[wd].skipped) continue; const a = decide({ ...c, why, pain, now: at(wd) }); kinds[a.kind]++;
      expect(a.reason).toMatch(/^[A-Z].{20,}[.]$/); expect(a.reason).not.toMatch(/undefined|NaN|null|\bInfinity|  |your \.|your ,| 0 hard/);
      if (why === 'ill') { expect(a.kind).toBe('skip'); expect(a.to).toBeNull(); }
      if (a.to != null) { kinds.moved++; expect(a.to).toBeGreaterThan(wd); expect(isRest(slots[a.to].day)).toBe(true); expect(slots[a.to].keep?.why).not.toBe('ill'); const after = weekSlots({ ...c, moves: putMove(moves, { week: WEEK, day: day.id, to: a.to, why, at: 1 }) }, at(0, 0)); expect(after[a.to].day.id).toBe(day.id); expect(isRest(after[wd].day)).toBe(true); expect(after.filter((s) => !isRest(s.day))).toHaveLength(ids.length); }
      if (a.kind === 'go') expect(why).toBe('tired'); if (a.kind !== 'skip') expect(a.kind === 'go' ? a.full : a.short).toBeTruthy();
      for (const d of [a.short, a.full]) if (d) for (const i of d.items) expect(warnFor(builtIn(i.exId), pain, at(wd))).toBeNull();
      if (a.short) { expect(a.short.items.length).toBeLessThanOrEqual(3); expect(a.short.items[a.short.items.length - 1].link).toBe(false); }
    }
    expect(JSON.stringify(progs)).toBe(before); for (const [k, v] of Object.entries(kinds)) expect(v, k).toBeGreaterThan(20);
  });
});
describe('moving and skipping', () => {
  const c = (moves: Move[], o: Partial<Ctx> = {}) => weekSlots(ctx(H, { moves, ...o }), at(0, 0));
  it('swaps the workout with the rest day, for this week only', () => { const m = [skipped(H, 1, 'tired', 3)], s = c(m); expect(s[3].day.id).toBe(H.days[1].id); expect(isRest(s[1].day)).toBe(true); expect(s[1].gone!.day.name).toBe('Legs & abs'); expect(weekSlots(ctx(H, { moves: m }), at(7, 0))[1].day.id).toBe(H.days[1].id); });
  it('ignores a move that no longer fits the plan', () => { expect(c([skipped(H, 1, 'tired', 4)])[1].day.id).toBe(H.days[1].id); expect(c([{ ...skipped(H, 1), day: 'gone' }]).every((s) => !s.skipped)).toBe(true); expect(c([skipped(H, 1, 'tired', 9)])[1].day.id).toBe(H.days[1].id); });
  it('can move twice, and be put back', () => { let m = putMove([], skipped(H, 1, 'tired', 3)); m = putMove(m, skipped(H, 1, 'time', 6)); expect(m).toHaveLength(1); expect(c(m)[6].day.id).toBe(H.days[1].id); expect(c(dropMove(m, WEEK, H.days[1].id))[1].day.id).toBe(H.days[1].id); });
  it('forgets old moves but remembers skips for a year', () => { const old = (d: number, to: number | null): Move => ({ week: key(d), day: 'x' + d, to, why: 'tired', at: 1 }); expect(putMove([old(-7, 3), old(-14, null), old(-399, null)], skipped(H, 1)).map((x) => x.week)).toEqual([key(-14), WEEK]); });
  it('avoids the same muscles on back-to-back days, next Monday included', () => { const s = c([]), nx = weekSlots(ctx(H), at(7, 0)); expect(freeDay(s, nx, 0, 1, 0, [], builtIn)).toBeNull(); expect(freeDay(s, nx, 1, 2, 1, [], builtIn)).toBe(3); expect(freeDay(s, nx, 5, 6, 5, [], builtIn)).toBe(6); });
});
describe('missed workouts', () => {
  const m = (wd: number, done: number[], o: Partial<Ctx> = {}, p = H) => { const c = ctx(p, { sessions: done.map((d) => trained(p, d)), ...o }); return missed(weekSlots(c, at(0, 0)), weekSlots(c, at(7, 0)), wd, inWeek(c.sessions, at(0, 0)), p, at(0, 0), builtIn); };
  it('offers the first one a free day, today included', () => { expect(m(3, [0, 2])).toEqual({ from: 1, to: 3 }); expect(m(2, [0])).toEqual({ from: 1, to: 3 }); expect(m(6, [0, 1, 2, 4])).toEqual({ from: 5, to: 6 }); });
  it('says so when nothing fits', () => expect(m(1, [])).toEqual({ from: 0, to: null }));
  it('is quiet when the week is on track, skipped, or moved', () => { expect(m(3, [0, 1, 2])).toBeNull(); expect(m(2, [0], { moves: [skipped(H, 1)] })).toBeNull(); expect(m(2, [0], { moves: [skipped(H, 1, 'missed', 3)] })).toBeNull(); expect(m(0, [])).toBeNull(); });
  it('doesn’t blame a new user for days before they joined', () => { const p = { ...H, createdAt: at(2) }; expect(m(2, [], {}, p)).toBeNull(); expect(m(3, [], {}, p)).toEqual({ from: 2, to: 3 }); });
});
describe('Keep Mode', () => {
  const K = (o: Partial<Keep> = {}): Keep => ({ id: 'k', why: 'exams', from: key(0), to: key(13), perWeek: 1, gear: 'gym', ...o }), wk = (k: Keep, d = 0, s: Session[] = [], p = H) => weekSlots(ctx(p, { keeps: [k], sessions: s }), at(d, 0)), days = (x: ReturnType<typeof wk>) => x.flatMap((s, i) => (isRest(s.day) ? [] : [i]));
  it('shrinks the week to one or two whole-body workouts', () => { expect(days(wk(K()))).toEqual([0]); expect(days(wk(K({ perWeek: 2 })))).toEqual([0, 2]); expect(days(wk(K({ perWeek: 2 }), 0, [], F))).toEqual([0, 2]); });
  it('uses one hard set of the person’s own exercises, covering every big muscle', () => { for (const p of Object.values(progs)) for (const w of [0, 1] as const) { const d = keepDay(p, { gear: 'gym', perWeek: 2 }, w, builtIn, BUILT_IN), own = new Set(p.days.flatMap((x) => x.items.map((i) => i.exId))); expect(d.items.every((i) => own.has(i.exId) && i.sets === 1 && i.technique === 'none')).toBe(true); const m = new Set(d.items.flatMap((i) => builtIn(i.exId)!.primary)); for (const x of ['quads', 'chest', 'hamstrings'] as const) expect(m.has(x), `${p.name} ${x}`).toBe(true); expect(m.has('lats') || m.has('upper_back')).toBe(true); expect(new Set(d.items.map((i) => i.exId)).size).toBe(d.items.length); expect(liftMinutes(d)).toBeLessThanOrEqual(45); } });
  it('keeps the usual weights', () => { const old = trained(H, 1, -3, 100), d = keepDay(H, K(), 0, builtIn, BUILT_IN), s = begin(H, d, builtIn, [old], 2.5, at(0), null, 'keep'); expect(s.entries.find((e) => e.exId === 'hack-squat')!.sets.find((x) => x.kind === 'work')!.kg).toBe(100); expect(s.cardioTarget).toBe(0); expect(s.part).toBe('keep'); });
  it('swaps to dumbbells or no equipment when travelling', () => { for (const p of Object.values(progs)) for (const w of [0, 1] as const) { const d = keepDay(p, { gear: 'dumbbells', perWeek: 2 }, w, builtIn, BUILT_IN); expect(d.items.length).toBeGreaterThanOrEqual(5); for (const i of d.items) expect(['dumbbell', 'bodyweight'], i.exId).toContain(builtIn(i.exId)!.equipment); const z = keepDay(p, { gear: 'none', perWeek: 2 }, w, builtIn, BUILT_IN); expect(z.items.length).toBeGreaterThanOrEqual(3); for (const i of z.items) { expect(builtIn(i.exId)!.equipment, i.exId).toBe('bodyweight'); expect(i.warmups).toBe(0); } } });
  it('stops completely when ill, for as long as it takes', () => { const k = K({ why: 'ill', to: null }); expect(days(wk(k))).toEqual([]); expect(days(wk(k, 70))).toEqual([]); });
  it('gives the plan back exactly, without ever touching it', () => { const was = JSON.stringify(H), k = K({ to: key(9) }); wk(k); expect(JSON.stringify(H)).toBe(was); expect(wk(k, 14).map((s) => s.day)).toEqual(H.days); const mid = wk(k, 7); expect(mid[4].day).toBe(H.days[4]); expect(mid[5].day).toBe(H.days[5]); expect(days(mid)).toEqual([4, 5]); expect(weekSlots(ctx(H, { keeps: endKeep([K()], 'k', at(0)) }), at(0, 0)).map((s) => s.day)).toEqual(H.days); });
  it('starts mid-week without asking for more than needed', () => { const k = K({ from: key(2) }); expect(days(wk(k, 0, [trained(H, 0), trained(H, 1)]))).toEqual([0, 1]); expect(days(wk(k))).toEqual([0, 1, 2]); expect(days(wk(K({ from: key(2) }), 0, [trained(H, 1, 2)]))).toEqual([0, 1]); });
  it('needs nothing for a spell of under 4 days', () => expect(days(wk(K({ from: key(1), to: key(3) })))).toEqual([0, 4, 5]));
  it('doing the keep workout doesn’t make it disappear', () => { const s0 = wk(K())[0], done = begin(H, s0.day, builtIn, [], 2.5, at(0), null, 'keep'); expect(days(wk(K(), 0, [done]))).toEqual([0]); expect(done.dayId).toBe('keep-A'); });
  it('ends cleanly, and one that started today leaves no trace', () => { expect(endKeep([K()], 'k', at(4))).toEqual([K({ to: key(3) })]); expect(endKeep([K()], 'k', at(0))).toEqual([]); expect(endKeep([K({ from: key(3) })], 'k', at(0))).toEqual([]); expect(endKeep([K({ why: 'ill', to: null })], 'k', at(5))[0].to).toBe(key(4)); });
  it('never lets two spells overlap', () => { const l = putKeep([K({ id: 'a', to: key(20) })], K({ id: 'b', why: 'ill', from: key(5), to: null })); expect(l.map((x) => [x.id, x.from, x.to])).toEqual([['a', key(0), key(4)], ['b', key(5), null]]); expect(putKeep(l, K({ id: 'b', from: key(5), to: key(9) }))).toHaveLength(2); expect(putKeep([K({ id: 'z', from: key(30), to: key(40) })], K())).toHaveLength(2); });
  it('knows what is on now and what is next', () => { const l = [K({ id: 'a', to: key(2) }), K({ id: 'b', from: key(9), to: key(12) })]; expect(keepNow(l, at(1))!.id).toBe('a'); expect(keepNow(l, at(5))!.id).toBe('b'); expect(keepNow(l, at(20))).toBeNull(); });
  it('copes with an empty or tiny plan', () => { const e = buildProgram('blank'); expect(isRest(keepDay(e, K(), 0, builtIn, BUILT_IN))).toBe(true); expect(days(wk(K(), 0, [], e))).toEqual([]); const one = { ...e, days: e.days.map((d, i) => (i ? d : { ...d, rest: false, items: [H.days[2].items[4]] })) }; expect(keepDay(one, K({ gear: 'none' }), 0, builtIn, BUILT_IN).items).toHaveLength(0); expect(keepDay(one, K(), 1, builtIn, BUILT_IN).items).toHaveLength(1); });
});
describe('streaks', () => {
  const full = (w: number, k = 5) => [0, 1, 2, 4, 5].slice(0, k).map((d) => trained(H, d, w * 7 + d)), run = (ss: Session[], keeps: Keep[] = [], moves: Move[] = [], d = 7) => streak(ss, weekGoal(H, keeps, moves), at(d)), sk = (w: number, why: Move['why'], day = '1'): Move => ({ week: key(w * 7), day, to: null, why, at: 1 });
  it('counts full weeks, and breaks on a short one', () => { expect(run([...full(0), ...full(-1)])).toBe(2); expect(run([...full(0), ...full(-1, 4), ...full(-2)])).toBe(1); });
  it('allows one skip a week, not two', () => { expect(run([...full(0, 4), ...full(-1)], [], [sk(0, 'tired')])).toBe(2); expect(run([...full(0, 3), ...full(-1)], [], [sk(0, 'tired'), sk(0, 'missed', '2')])).toBe(0); });
  it('never counts days off ill against you', () => { expect(run([...full(0, 2), ...full(-1)], [], [sk(0, 'ill'), sk(0, 'ill', '2'), sk(0, 'ill', '3')])).toBe(2); expect(run(full(-1), [], ['1', '2', '3', '4', '5'].map((d) => sk(0, 'ill', d)))).toBe(1); });
  it('freezes in Keep Mode, then carries on', () => { const k: Keep = { id: 'k', why: 'exams', from: key(-7), to: key(6), perWeek: 1, gear: 'gym' }; expect(run([...full(1), ...full(-2), ...full(-3)], [k], [], 14)).toBe(3); expect(run([...full(-2), ...full(-3)], [k])).toBe(2); expect(run([...full(-2), ...full(-3)], [])).toBe(0); });
  it('an open-ended pause freezes every week since', () => expect(run(full(-10), [{ id: 'k', why: 'ill', from: key(-63), to: null, perWeek: 1, gear: 'gym' }])).toBe(1));
  it('works for someone with no history or no plan', () => { expect(run([])).toBe(0); expect(streak(full(0), weekGoal(buildProgram('blank'), [], []), at(7))).toBe(0); });
});
describe('coming back', () => {
  const s = (...d: number[]) => d.map((x) => trained(H, 0, x, 100)), ill = (from: number, to: number): Keep => ({ id: 'k', why: 'ill', from: key(from), to: key(to), perWeek: 1, gear: 'gym' });
  it('starts lighter after 2, 4 and 8 weeks away', () => { expect(comeback(s(0), [], at(13))).toBeNull(); expect(comeback(s(0), [], at(14))!.cut).toBe(0.1); expect(comeback(s(0), [], at(28))!.cut).toBe(0.2); expect(comeback(s(0), [], at(56))!.cut).toBe(0.3); });
  it('lasts one week, or two after a very long break', () => { expect(comeback(s(0, 20), [], at(26))!.cut).toBe(0.1); expect(comeback(s(0, 20), [], at(27))).toBeNull(); expect(comeback(s(0, 60, 64), [], at(70))!.cut).toBe(0.3); expect(comeback(s(0, 60, 64, 70), [], at(74))).toBeNull(); });
  it('eases in after 5 days ill, but not after 2', () => { expect(comeback(s(0), [ill(1, 6)], at(7))).toMatchObject({ cut: 0.1, ill: true }); expect(comeback(s(0), [ill(1, 2)], at(3))).toBeNull(); expect(comeback(s(0, 8), [ill(1, 6)], at(14))).toBeNull(); });
  it('eases in after 2 weeks away from the usual weights', () => { const k: Keep = { ...ill(0, 14), why: 'travel', gear: 'dumbbells' }; expect(comeback(s(0, 7, 13), [k], at(15))!.cut).toBe(0.1); expect(comeback(s(0, 7, 13), [{ ...k, gear: 'gym' }], at(15))).toBeNull(); expect(comeback(s(0, 7, 13), [{ ...k, why: 'exams', gear: 'gym' }], at(15))).toBeNull(); });
  it('can be turned off, for that break only', () => { expect(comeback(s(0), [], at(20), at(20, 9))).toBeNull(); expect(comeback(s(0, 20), [], at(22), at(20, 9))).toBeNull(); expect(comeback(s(0, 20), [], at(40), at(20, 9))!.cut).toBe(0.1); expect(comeback(s(0), [ill(1, 6)], at(7), at(7, 9))).toBeNull(); });
  it('is quiet for new users', () => expect(comeback([], [], at(0))).toBeNull());
  it('takes the weight off, stops short of failure, then returns to the old weights', () => { const old = trained(H, 0, 0, 100), e = comeback([old], [], at(28)), b = begin(H, H.days[0], builtIn, [old], 2.5, at(28), e); const w = b.entries[0].sets.filter((x) => x.kind === 'work'); expect(w.map((x) => x.kg)).toEqual([80, 80]); expect(b.ease).toBe(0.2); expect(b.entries.every((x) => x.plan.rir >= 2 && x.sets.every((y) => y.kind === 'warmup' || y.kind === 'work'))).toBe(true); b.entries.forEach((x) => x.sets.forEach((y) => Object.assign(y, { done: true, reps: 8 }))); expect(planEntry([b, old], 'incline-db-press')!.entry).toBe(old.entries[0]); const next = begin(H, H.days[0], builtIn, [b, old], 2.5, at(35), comeback([b, old], [], at(35))); expect(next.ease).toBeUndefined(); expect(next.entries[0].sets.find((x) => x.kind === 'work')!.kg).toBe(100); });
  it('uses a lighter workout’s weights only when there is nothing else', () => { const b = { ...trained(H, 0, 0, 60), ease: 0.1 }; expect(planEntry([b], 'incline-db-press')!.entry).toBe(b.entries[0]); });
  it('rounds to real weights and never reaches zero', () => { expect(easeKg(100, 0.1, 2.5)).toBe(90); expect(easeKg(5, 0.1, 2.5)).toBe(2.5); expect(easeKg(2.5, 0.1, 2.5)).toBeGreaterThan(0); expect(easeKg(0, 0.1, 2.5)).toBe(0); expect(easeKg(null, 0.1, 2.5)).toBeNull(); });
});
describe('clocks', () => { it('works across a daylight saving change', () => { const tz = process.env.TZ; process.env.TZ = 'Europe/London'; try { const w = weekStart(new Date(2027, 2, 24, 12)), k: Keep = { id: 'k', why: 'busy', from: dayKey(w), to: dayKey(addDays(w, 13)), perWeek: 1, gear: 'gym' }; for (const s of [0, 7]) expect(weekSlots(ctx(H, { keeps: [k] }), addDays(w, s)).filter((x) => !isRest(x.day))).toHaveLength(1); expect(weekSlots(ctx(H, { keeps: [k] }), addDays(w, 14)).map((x) => x.day)).toEqual(H.days); } finally { process.env.TZ = tz; } }); });
