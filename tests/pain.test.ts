import { describe, expect, it } from 'vitest';
import { makeEntry, nextStep, startSession } from '../src/lib/engine';
import { BUILT_IN, builtIn, CURATED } from '../src/lib/exercises';
import { alsoLoads, comesBack, easier, FIND, lightenEntry, load, makeLog, MEDICAL, mustAnswer, PAIN_SHAPES, recurring, SIGNS, signsFor, SPOTS, spotName, stopEntry, verdict, warnFor, yours } from '../src/lib/pain';
import { buildProgram, item } from '../src/lib/templates';
import type { Pain, PainLog, Side, Spot } from '../src/lib/types';

const D0 = new Date(2026, 9, 1, 18).getTime(), day = (n: number, h = 0) => { const d = new Date(D0); d.setDate(d.getDate() + n); d.setHours(18 + h); return d.getTime(); }, ex = (id: string) => builtIn(id)!;
let k = 0; const log = (n: number, spot: Spot = 'knee', side: Side | undefined = 'left', level: 1 | 2 | 3 = 1, o: Partial<Pain> = {}): PainLog => makeLog('t' + k++, { at: day(n), spot, side, level, signs: [], ...o });
const say = (p: Partial<Pain>, before: PainLog[] = []) => { const l = log(o(p), p.spot, 'side' in p ? p.side : 'left', p.level, p); return verdict(l.pain, [l, ...before]); }, o = (p: Partial<Pain>) => (p.at ? 0 : 30);
const spots = Object.keys(SPOTS) as Spot[];

describe('the pain table', () => {
  it('mild: carry on lighter', () => expect(say({ level: 1 })).toMatchObject({ alert: null, action: 'lighter' }));
  it('moderate: offer an easier exercise', () => expect(say({ level: 2 })).toMatchObject({ alert: null, action: 'swap' }));
  it('sharp: stop the exercise', () => expect(say({ level: 3 })).toMatchObject({ alert: null, action: 'stop' }));
  it('same place on 3 days over 2 weeks: see someone', () => expect(say({ level: 1, at: day(14) }, [log(0), log(7)])).toMatchObject({ alert: 'doctor', why: 'back', action: 'swap', days: 3 }));
  it('sharp and coming back: stop and see someone', () => expect(say({ level: 3, at: day(14) }, [log(0), log(7)])).toMatchObject({ alert: 'doctor', action: 'stop' }));
  it.each(SIGNS.filter((s) => s.alert === 'emergency').map((s) => [s.id]))('emergency at any level: %s', (id) => { for (const level of [1, 2, 3] as const) expect(say({ level, signs: [id] })).toMatchObject({ alert: 'emergency', action: 'end' }); });
  it.each(SIGNS.filter((s) => s.alert === 'urgent').map((s) => [s.id]))('see a doctor today at any level: %s', (id) => { for (const level of [1, 2, 3] as const) expect(say({ level, signs: [id] })).toMatchObject({ alert: 'urgent', action: 'end' }); });
  it('stops normal life or sleep: see someone', () => { expect(say({ level: 1, signs: ['daily'] })).toMatchObject({ alert: 'doctor', why: 'sign', action: 'swap' }); expect(say({ level: 3, signs: ['daily'] })).toMatchObject({ alert: 'doctor', action: 'stop' }); });
  it('chest pain is always worth checking', () => { for (const level of [1, 2, 3] as const) expect(say({ spot: 'chest', side: undefined, level }).alert).toBe('doctor'); });
  it('the most serious answer wins, in any order', () => { const ids = SIGNS.map((s) => s.id); expect(say({ signs: ids }).alert).toBe('emergency'); expect(say({ signs: [...ids].reverse() }).alert).toBe('emergency'); expect(say({ signs: ['daily', 'hot'] }).alert).toBe('urgent'); });
});
describe('warning signs', () => {
  it('asks every place about injury, heat and daily life', () => { for (const s of spots) { const ids = signsFor(s).map((x) => x.id); expect(ids, s).toEqual(expect.arrayContaining(['injury', 'hot', 'daily'])); expect(ids.length, s).toBeLessThanOrEqual(9); } });
  it('asks about the heart for the chest, arms, neck, back and stomach', () => { for (const s of ['chest', 'neck', 'shoulder', 'upper_back', 'upper_arm', 'stomach'] as Spot[]) expect(signsFor(s).map((x) => x.id), s).toEqual(expect.arrayContaining(['heart', 'breath'])); expect(signsFor('ankle').map((x) => x.id)).not.toContain('heart'); });
  it('asks about nerves for the lower back, and clots for the calf', () => { expect(signsFor('lower_back').map((x) => x.id)).toContain('nerve'); expect(signsFor('calf').map((x) => x.id)).toEqual(expect.arrayContaining(['clot', 'breath'])); });
  it('asks about standing for the leg joints', () => { for (const s of ['hip', 'knee', 'ankle', 'foot'] as Spot[]) expect(signsFor(s).map((x) => x.id)).toContain('stand'); expect(signsFor('wrist').map((x) => x.id)).not.toContain('stand'); });
  it('must be answered for sharp pain and any chest pain', () => { for (const s of spots) expect(mustAnswer(s, 3), s).toBe(true); expect(mustAnswer('chest', 1)).toBe(true); expect(mustAnswer('knee', 2)).toBe(false); });
  it('links only to the NHS and Google Maps, with nothing personal in the link', () => { for (const m of MEDICAL) expect(m.url).toMatch(/^https:\/\/www\.nhs\.uk\//); for (const u of Object.values(FIND)) expect(u).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[a-z%0-9]+$/i); });
});
describe('pain that comes back', () => {
  const p = { spot: 'knee' as Spot, side: 'left' as Side };
  it('needs the full 14 days', () => { expect(comesBack([log(0), log(7), log(13)], p, day(13))).toBeNull(); expect(comesBack([log(0), log(7), log(14)], p, day(14))).toEqual({ days: 3, span: 14 }); });
  it('counts calendar days, not hours', () => expect(comesBack([log(0, 'knee', 'left', 1, { at: day(0, 5) }), log(7), log(14, 'knee', 'left', 1, { at: day(14, -12) })], p, day(14))).not.toBeNull());
  it('needs 3 different days', () => { expect(comesBack([log(0), log(14)], p, day(14))).toBeNull(); expect(comesBack([log(0), log(14), log(14), log(14)], p, day(14))).toBeNull(); });
  it('forgets pain older than 6 weeks', () => { expect(comesBack([log(0), log(20), log(42)], p, day(42))).not.toBeNull(); expect(comesBack([log(0), log(30), log(43)], p, day(43))).toBeNull(); });
  it('keeps left and right apart, and counts both sides with either', () => { expect(comesBack([log(0, 'knee', 'right'), log(7, 'knee', 'right'), log(14)], p, day(14))).toBeNull(); expect(comesBack([log(0, 'knee', 'both'), log(7, 'knee', 'both'), log(14)], p, day(14))).not.toBeNull(); });
  it('keeps different places apart', () => expect(comesBack([log(0, 'hip'), log(7, 'ankle'), log(14)], p, day(14))).toBeNull());
  it('ignores notes from the future, such as a wrong clock', () => expect(comesBack([log(0), log(7), log(30)], p, day(10))).toBeNull());
  it('does not care what order notes arrive in after a sync', () => { const l = [log(14), log(0), log(7)]; expect(comesBack(l, p, day(14))).toEqual({ days: 3, span: 14 }); });
  it('works across a daylight saving change', () => { const tz = process.env.TZ; process.env.TZ = 'Europe/London'; const at = (d: number) => new Date(2026, 9, d, 18).getTime(), l = [18, 25, 32].map((d) => log(0, 'knee', 'left', 1, { at: at(d) })); expect(comesBack(l, p, at(32))).toEqual({ days: 3, span: 14 }); process.env.TZ = tz; });
  it('lists each place once, and clears when notes are deleted', () => { const l = [log(0), log(7), log(14), log(1, 'shoulder', 'right'), log(9, 'shoulder', 'both'), log(16, 'shoulder', 'right'), log(16, 'hip')]; expect(recurring(l, day(16)).map((x) => x.spot).sort()).toEqual(['knee', 'shoulder']); expect(recurring(l.slice(1), day(16)).map((x) => x.spot)).toEqual(['shoulder']); expect(recurring([], day(1))).toEqual([]); });
  it('goes quiet once 6 weeks pass without it', () => { const l = [log(0), log(7), log(14)]; expect(recurring(l, day(42))).toHaveLength(1); expect(recurring(l, day(43))).toEqual([]); });
});
describe('easier exercises', () => {
  it('train the same muscle with clearly less load on the sore place', () => { let n = 0; for (const e of CURATED) for (const s of spots) { const a = easier(e, s, BUILT_IN); if (a) { n++; expect(a.primary[0]).toBe(e.primary[0]); expect(load(a, s), `${e.id} to ${a.id} for ${s}`).toBeLessThan(load(e, s)); } } expect(n).toBeGreaterThan(80); });
  it('gives sensible answers', () => { expect(load(easier(ex('rdl'), 'lower_back', BUILT_IN)!, 'lower_back')).toBe(0); expect(easier(ex('incline-db-press'), 'shoulder', BUILT_IN)!.primary[0]).toBe('chest'); expect(easier(ex('oh-triceps'), 'elbow', BUILT_IN)?.id).toBe('db-kickback'); });
  it('offers nothing when the sore muscle is the target, or nothing is loaded', () => { expect(easier(ex('incline-curl'), 'upper_arm', BUILT_IN)).toBeNull(); expect(easier(ex('incline-curl'), 'ankle', BUILT_IN)).toBeNull(); });
  it('avoids today’s exercises and respects a dumbbell-only gym', () => { const a = easier(ex('rdl'), 'lower_back', BUILT_IN)!; expect(easier(ex('rdl'), 'lower_back', BUILT_IN, { avoid: [a.id] })?.id).not.toBe(a.id); for (const e of CURATED) for (const s of spots) { const d = easier(e, s, BUILT_IN, { dumbbells: true }); if (d) expect(['dumbbell', 'bodyweight']).toContain(d.equipment); } });
  it('rates every exercise 0 to 3 for every place', () => { for (const e of BUILT_IN) for (const s of spots) { const v = load(e, s); expect([0, 1, 2, 3], `${e.id} ${s}`).toContain(v); } expect(load(undefined, 'knee')).toBe(0); });
  it('knows the big ones', () => { expect(load(ex('back-squat'), 'knee')).toBe(3); expect(load(ex('deadlift'), 'lower_back')).toBe(3); expect(load(ex('seated-leg-curl'), 'lower_back')).toBe(0); expect(load(ex('bench-press'), 'shoulder')).toBe(3); expect(load(ex('wrist-curl'), 'wrist')).toBe(3); expect(load(ex('standing-calf'), 'ankle')).toBe(3); expect(load(ex('lat-pulldown'), 'knee')).toBe(0); });
});
describe('changing the workout', () => {
  it('stopping skips what is left and keeps what is done', () => { const e = makeEntry(item('rdl 1+2 8-10'), 0, ex('rdl'), null, 2.5); Object.assign(e.sets[0], { done: true, kg: 40, reps: 8 }); const s = stopEntry(e); expect(s.sets.map((x) => [x.done, !!x.skipped])).toEqual([[true, false], [false, true], [false, true]]); });
  it('the workout moves on after a stop', () => { const p = buildProgram('hit5'), s = startSession(p, p.days[1], builtIn, [], 2.5); s.entries[0] = stopEntry(s.entries[0]); expect(nextStep(s)!.entry).toBe(1); });
  it('lighter means about 20% off the sets left, in real weight steps', () => { const e = makeEntry(item('rdl 0+3 8-10'), 0, ex('rdl'), null, 2.5); [100, 100, 100].forEach((kg, i) => (e.sets[i].kg = kg)); e.sets[0].done = true; expect(lightenEntry(e, 2.5).sets.map((x) => x.kg)).toEqual([100, 80, 80]); });
  it('light weights still go down, but never to nothing', () => { const e = makeEntry(item('db-lateral 0+1 8-10'), 0, ex('db-lateral'), null, 2.5); for (const [kg, step] of [[5, 2.5], [2.5, 2.5], [1, 2.5], [7.5, 5], [6, 5 / 2.2046226]]) { e.sets[0].kg = kg; const n = lightenEntry(e, step).sets[0].kg!; expect(n, `${kg}`).toBeGreaterThan(0); expect(n, `${kg}`).toBeLessThan(kg); } });
  it('leaves bodyweight and empty weights alone', () => { const e = makeEntry(item('pull-up 0+2 8-10'), 0, ex('pull-up'), null, 2.5); e.sets[0].kg = 0; e.sets[1].kg = null; expect(lightenEntry(e, 2.5).sets.map((x) => x.kg)).toEqual([0, null]); });
  it('finds the other exercises today that load the same place', () => { const p = buildProgram('hit5'), s = startSession(p, p.days[1], builtIn, [], 2.5), a = alsoLoads(s, 'knee', s.entries[0].id, builtIn).map((e) => e.exId); expect(a).toEqual(['seated-leg-curl', 'leaned-leg-ext']); s.entries = s.entries.map(stopEntry); expect(alsoLoads(s, 'knee', '', builtIn)).toEqual([]); });
});
describe('reminders', () => {
  it('last 2 weeks, for the same exercise or one that loads the place', () => { const l = [log(0, 'knee', 'left', 1, { exId: 'lat-pulldown' })]; expect(warnFor(ex('lat-pulldown'), l, day(3))).toBe(l[0]); expect(warnFor(ex('hack-squat'), l, day(14))).toBe(l[0]); expect(warnFor(ex('hack-squat'), l, day(15))).toBeNull(); expect(warnFor(ex('pushdown'), l, day(3))).toBeNull(); expect(warnFor(undefined, l, day(3))).toBeNull(); });
  it('names sides properly', () => { expect(spotName({ spot: 'knee', side: 'left' })).toBe('Left knee'); expect(spotName({ spot: 'knee', side: 'both' })).toBe('Knee, both sides'); expect(spotName({ spot: 'lower_back' })).toBe('Lower back'); expect(yours({ spot: 'calf', side: 'both' })).toBe('your calves'); expect(yours({ spot: 'wrist', side: 'right' })).toBe('your right wrist or hand'); for (const s of spots) if (SPOTS[s].pair) expect(SPOTS[s].many, s).toBeTruthy(); });
  it('can reach every place by tapping or from the list', () => { const on = new Set([...Object.values(PAIN_SHAPES.front), ...Object.values(PAIN_SHAPES.back), 'elbow', 'hip']); for (const s of spots) expect(on.has(s), s).toBe(true); });
});
