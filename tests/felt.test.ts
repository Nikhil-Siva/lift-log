import { describe, expect, it } from 'vitest';
import { makeEntry } from '../src/lib/engine';
import { BUILT_IN, builtIn, CURATED } from '../src/lib/exercises';
import { answers, finished, FIXES, fixFor, GENERAL, instead, isRight, likely, missesInRow, placeName, PLACES, SHAPES, shouldAsk, suits, tip } from '../src/lib/felt';
import { buildProgram, item } from '../src/lib/templates';
import raw from '../src/data/bodies.json';
import type { Felt, Place, Session } from '../src/lib/types';

const DAY = 864e5, T0 = new Date(2026, 9, 5, 18).getTime(), ex = (id: string) => builtIn(id)!;
const plan = [...new Set(buildProgram('hit5').days.flatMap((d) => d.items.map((i) => i.exId)))];
/** One session per answer. undefined: never asked. null: asked and ignored. */
const past = (id: string, list: (Place | 'none' | null | undefined)[], note?: (string | undefined)[]): Session[] => list.map((p, n) => {
  const e = makeEntry(item(`${id} 0+1 8-12`), 0, ex(id), null, 2.5); e.sets.forEach((s) => Object.assign(s, { kg: 20, reps: 10, done: true }));
  if (p !== undefined) { const ok = p !== null && isRight(ex(id), p); e.felt = { at: 1, place: p, ok, fix: ok || !p ? undefined : fixFor(ex(id), p).text } satisfies Felt; } e.note = note?.[n];
  return { id: 's' + n, name: 'x', startedAt: T0 + n * 7 * DAY, endedAt: 1, capMin: 90, cardioTarget: 0, entries: [e], cardio: null };
});

describe('fixes', () => {
  it('covers all 29 plan exercises, each with at least two places and a no-feeling fix', () => { expect(plan).toHaveLength(29); for (const id of plan) { expect(FIXES[id], id).toBeTruthy(); expect(FIXES[id].none, id).toBeTruthy(); expect(Object.keys(FIXES[id]).length, id).toBeGreaterThanOrEqual(3); } });
  it('never offers a fix for the right place', () => { for (const [id, f] of Object.entries(FIXES)) for (const p of Object.keys(f)) expect(isRight(ex(id), p as Place), `${id}: ${p}`).toBe(false); });
  it('covers every assisting muscle of the plan exercises', () => { for (const id of plan) for (const m of ex(id).secondary) { const ps = (Object.keys(PLACES) as Place[]).filter((p) => PLACES[p].muscles.includes(m)); expect(ps.some((p) => isRight(ex(id), p) || FIXES[id][p]), `${id}: ${m}`).toBe(true); } });
  it('is one short instruction, never a list', () => { for (const f of [...Object.values(FIXES), ...Object.values(GENERAL)]) for (const list of Object.values(f)) for (const t of list!) { expect(t.length, t).toBeLessThanOrEqual(115); expect(t, t).toMatch(/^[A-Z].*\.$/); expect(t, t).not.toMatch(/\n|;/); } });
  it('gives every exercise in the library an answer for every place', () => { let n = 0; for (const e of BUILT_IN) for (const p of [...Object.keys(PLACES), 'none'] as (Place | 'none')[]) { for (const k of [0, 1, 5]) { const f = fixFor(e, p, k); expect(f.text.length, `${e.id} ${p}`).toBeGreaterThan(15); if (f.source) expect(f.source.url).toMatch(/^https:/); } n++; } expect(n).toBeGreaterThan(15000); });
  it('tries something different the second time', () => { expect(fixFor(ex('lat-pulldown'), 'biceps', 1).text).not.toBe(fixFor(ex('lat-pulldown'), 'biceps', 0).text); });
});
describe('right or wrong place', () => {
  it('accepts the target from either side of the body', () => { expect(isRight(ex('db-lateral'), 'front_delt')).toBe(true); expect(isRight(ex('db-lateral'), 'rear_delt')).toBe(true); expect(isRight(ex('chest-supported-row'), 'mid_back')).toBe(true); expect(isRight(ex('chest-supported-row'), 'lats')).toBe(true); });
  it('rejects helpers and no feeling', () => { expect(isRight(ex('incline-db-press'), 'triceps')).toBe(false); expect(isRight(ex('lat-pulldown'), 'biceps')).toBe(false); expect(isRight(ex('rdl'), 'lower_back')).toBe(false); expect(isRight(ex('cable-crunch'), 'none')).toBe(false); });
  it('counts glutes as fine for a Romanian deadlift', () => expect(isRight(ex('rdl'), 'glutes')).toBe(true));
  it('can mark every exercise right somewhere on the drawing', () => { const onMap = new Set([...Object.values(SHAPES.front), ...Object.values(SHAPES.back)]); for (const e of BUILT_IN) expect([...onMap].some((p) => isRight(e, p)), e.name).toBe(true); });
  it('only names shapes that exist on all four drawings', () => { const b = raw as unknown as Record<string, Record<string, [string, string[]][]>>; for (const f of ['male', 'female']) for (const s of ['front', 'back'] as const) { const have = new Set(b[f][s].map((x) => x[0])); for (const k of Object.keys(SHAPES[s])) if (!['calves', 'adductors', 'deltoids', 'triceps'].includes(k)) expect(have.has(k), `${f} ${s} ${k}`).toBe(true); } });
  it('offers the target and the usual mistakes as buttons', () => { for (const e of CURATED) { const c = likely(e); expect(c.some((p) => isRight(e, p)), e.id).toBe(true); expect(c.length, e.id).toBeGreaterThanOrEqual(2); expect(c.length, e.id).toBeLessThanOrEqual(7); expect(new Set(c).size).toBe(c.length); } });
  it('calls the hip flexors by a clear name for ab work', () => { expect(placeName('quads', ex('cable-crunch'))).toBe('Front of hips'); expect(placeName('quads', ex('hack-squat'))).toBe('Front of thighs'); });
});
describe('when it asks', () => {
  const q = (list: Parameters<typeof past>[1]) => shouldAsk(ex('lat-pulldown'), past('lat-pulldown', list));
  it('asks the first three times', () => { expect(q([])).toBe(true); expect(q(['lats'])).toBe(true); expect(q(['lats', 'lats'])).toBe(true); expect(q(['lats', 'lats', 'lats'])).toBe(false); });
  it('starts at the beginning for people with old workouts', () => expect(q([undefined, undefined, undefined, undefined, undefined])).toBe(true));
  it('then asks every fourth time', () => { const r = ['lats', 'lats', 'lats'] as Place[]; expect(q([...r, undefined])).toBe(false); expect(q([...r, undefined, undefined])).toBe(false); expect(q([...r, undefined, undefined, undefined])).toBe(true); });
  it('asks again next time after a wrong place', () => expect(q(['lats', 'lats', 'lats', undefined, undefined, undefined, 'biceps'])).toBe(true));
  it('backs off when ignored twice in a row', () => { expect(q([null])).toBe(true); expect(q([null, null])).toBe(false); expect(q([null, null, undefined, undefined])).toBe(false); expect(q([null, null, undefined, undefined, undefined])).toBe(true); });
  it('stops backing off once it is answered', () => expect(q([null, null, undefined, undefined, undefined, 'lats'])).toBe(true));
  it('never asks about cardio or a missing exercise', () => { expect(shouldAsk(undefined, [])).toBe(false); expect(shouldAsk(BUILT_IN.find((e) => e.cardio), [])).toBe(false); });
  it('waits until every hard set is done, finishers included', () => { const e = makeEntry(item('seated-cable-fly 1+1 12-15 drop'), 0, ex('seated-cable-fly'), null, 2.5); expect(finished(e)).toBe(false); Object.assign(e.sets[1], { done: true, kg: 10, reps: 12 }); expect(finished(e)).toBe(false); e.sets[2].skipped = true; expect(finished(e)).toBe(true); });
  it('does not ask about an exercise that was skipped completely', () => { const e = makeEntry(item('rdl 1+2 8-10'), 0, ex('rdl'), null, 2.5); e.sets.forEach((s) => (s.skipped = true)); expect(finished(e)).toBe(false); });
});
describe('what it remembers', () => {
  it('shows the setup that worked, even if a later note is empty', () => expect(tip(past('lat-pulldown', ['lats', 'lats'], ['Seat 3', undefined]), 'lat-pulldown')).toEqual({ kind: 'setup', text: 'Seat 3' }));
  it('shows the change to try after a wrong place', () => { const t = tip(past('lat-pulldown', ['lats', 'biceps'], ['Seat 3']), 'lat-pulldown'); expect(t?.kind).toBe('try'); expect(t?.text).toMatch(/hooks/); });
  it('shows nothing when nothing is known', () => { expect(tip([], 'rdl')).toBeNull(); expect(tip(past('rdl', [null, undefined]), 'rdl')).toBeNull(); expect(tip(past('rdl', ['hamstrings']), 'rdl')).toBeNull(); });
  it('counts misses in a row, and a right answer resets them', () => { expect(missesInRow(past('rdl', ['lower_back', 'lower_back', 'none']), 'rdl')).toBe(3); expect(missesInRow(past('rdl', ['lower_back', 'hamstrings', 'none']), 'rdl')).toBe(1); expect(missesInRow(past('rdl', ['lower_back', null, undefined, 'quads']), 'rdl')).toBe(2); });
  it('lists what works first', () => { const s = suits([...past('rdl', ['lower_back']), ...past('lat-pulldown', ['biceps', 'lats', 'lats'])]); expect(s.map((x) => x.exId)).toEqual(['lat-pulldown', 'rdl']); expect(s[0]).toMatchObject({ right: 2, total: 3, ok: true }); expect(s[1]).toMatchObject({ ok: false, last: 'lower_back' }); });
  it('reads workouts saved before this feature', () => { const s = past('rdl', [undefined]); expect(answers(s, 'rdl')).toEqual([]); expect(suits(s)).toEqual([]); });
});
describe('a different exercise after three misses', () => {
  it('stays on the same muscle and never offers one already in today’s workout', () => { for (const id of plan) { const o = instead(ex(id), BUILT_IN, [], { avoid: plan }); if (o) { expect(o.primary[0], id).toBe(ex(id).primary[0]); expect(plan).not.toContain(o.id); } } });
  it('prefers one that already works for this person', () => expect(instead(ex('lat-pulldown'), BUILT_IN, past('pull-up', ['lats']))?.id).toBe('pull-up'));
  it('skips one that is also felt in the wrong place', () => { for (const id of plan) { const first = instead(ex(id), BUILT_IN, []); if (first) { const bad = (Object.keys(PLACES) as Place[]).find((p) => !isRight(first, p))!; expect(instead(ex(id), BUILT_IN, past(first.id, [bad]))?.id, id).not.toBe(first.id); } } });
  it('respects a dumbbell-only gym', () => { for (const id of plan) { const o = instead(ex(id), BUILT_IN, [], { dumbbells: true }); if (o) expect(['dumbbell', 'bodyweight']).toContain(o.equipment); } });
});
