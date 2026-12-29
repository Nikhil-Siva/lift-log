/* Skip or Go: what to do about one bad day. Keep Mode: a smaller plan for a bad spell. Neither ever edits the person's own plan. */
import { addDays, dayKey, fromKey, inWeek, liftMinutes, roundTo, startSession, weekday, weekStart, workSets } from './engine';
import { warnFor, yours } from './pain';
import { DAY_NAMES } from './templates';
import type { Day, Exercise, Keep, Move, Muscle, PainLog, PlanItem, Program, Session, Source, Why } from './types';

type Lookup = (id: string) => Exercise | undefined;
export const isRest = (d: Day) => d.rest || !d.items.length;
export const MIN_DOSE: Source = { label: 'Maintaining strength on less training, 2021 review', url: 'https://pubmed.ncbi.nlm.nih.gov/33629972/' };
export const ILLNESS: Source = { label: 'Exercise after flu, Harvard Health', url: 'https://www.health.harvard.edu/exercise-and-fitness/recovery-time-after-flu' };

/* ---------- muscle groups ---------- */
export type Group = 'quads' | 'hamstrings' | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps';
const GROUPS: Record<Group, Muscle[]> = { quads: ['quads'], hamstrings: ['hamstrings', 'glutes'], chest: ['chest'], back: ['lats', 'upper_back'], shoulders: ['front_delts', 'side_delts', 'rear_delts'], biceps: ['biceps'], triceps: ['triceps'] };
const ALL = Object.keys(GROUPS) as Group[], BIG: Group[] = ['quads', 'hamstrings', 'chest', 'back', 'shoulders'];
const groupsOf = (ex: Exercise | undefined) => ALL.filter((g) => ex?.primary.some((m) => GROUPS[g].includes(m)));
type Tally = Record<Group, number>;
/** Hard sets per group. Assisting work counts half, as it does everywhere else in the app. */
function tally(rows: { exId: string; sets: number }[], ex: Lookup, direct = false): Tally {
  const t = Object.fromEntries(ALL.map((g) => [g, 0])) as Tally;
  for (const r of rows) { const e = ex(r.exId); for (const g of ALL) t[g] += e?.primary.some((m) => GROUPS[g].includes(m)) ? r.sets : !direct && e?.secondary.some((m) => GROUPS[g].includes(m)) ? r.sets / 2 : 0; }
  return t;
}
const planned = (ds: Day[]) => ds.flatMap((d) => (isRest(d) ? [] : d.items));
const logged = (ss: Session[]) => ss.flatMap((s) => s.entries.map((e) => ({ exId: e.exId, sets: workSets(e).length })));
export const and = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/* ---------- Keep Mode ---------- */
export const WHY_KEEP: Record<Keep['why'], string> = { exams: 'Exams', travel: 'Travelling', ill: 'Ill', busy: 'Busy' };
export const keepOn = (keeps: Keep[], key: string) => keeps.find((k) => k.from <= key && (k.to == null || key <= k.to)) ?? null;
/** The spell that is on now, or else the next one planned. */
export const keepNow = (keeps: Keep[], now: number) => { const k = dayKey(now); return keepOn(keeps, k) ?? [...keeps].filter((x) => x.from > k).sort((a, b) => a.from.localeCompare(b.from))[0] ?? null; };
export const daysBetween = (a: string, b: string) => Math.round((+fromKey(b) - +fromKey(a)) / 864e5);
export const MAX_KEEP = 32 * 7;
/** Ends a spell from today on. One that started today, or hasn't started, disappears as if it was never set. */
export function endKeep(keeps: Keep[], id: string, now: number): Keep[] { const today = dayKey(now), y = dayKey(addDays(+fromKey(today), -1)); return keeps.flatMap((k) => (k.id !== id ? [k] : k.from >= today ? [] : [{ ...k, to: y }])); }
/** Adds or replaces a spell. Two spells never overlap: an older one stops the day before. */
export function putKeep(keeps: Keep[], k: Keep): Keep[] {
  const rest = keeps.filter((x) => x.id !== k.id).flatMap((x) => { if ((x.to != null && x.to < k.from) || (k.to != null && x.from > k.to)) return [x]; return x.from < k.from ? [{ ...x, to: dayKey(addDays(+fromKey(k.from), -1)) }] : []; });
  return [...rest, k].sort((a, b) => a.from.localeCompare(b.from));
}
const NONE: Partial<Record<Group, [string, string]>> = { quads: ['x-Bodyweight_Walking_Lunge', 'x-Bodyweight_Squat'], hamstrings: ['sliding-leg-curl', 'x-Single_Leg_Glute_Bridge'], chest: ['push-up', 'x-Push-Ups_With_Feet_Elevated'], back: ['pull-up', 'x-Chin-Up'], triceps: ['x-Push-Ups_-_Close_Triceps_Position', 'x-Push-Ups_-_Close_Triceps_Position'] };
/** One whole-body workout from the person's own exercises: one hard set each, at their usual weights. which picks a second set of lifts when there are two a week. */
export function keepDay(p: Program, k: Pick<Keep, 'gear' | 'perWeek'>, which: 0 | 1, ex: Lookup, all: Exercise[]): Day {
  const own = planned(p.days), used = new Set<string>(), items: PlanItem[] = [];
  for (const g of ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'biceps', 'triceps'] as Group[]) {
    const seen = new Set<string>(), mine = own.filter((i) => { const e = ex(i.exId); return !!e && GROUPS[g].includes(e.primary[0]) && !seen.has(i.exId) && !!seen.add(i.exId); });
    if (!mine.length) continue; mine.sort((a, b) => +!!ex(b.exId)!.compound - +!!ex(a.exId)!.compound); // stable, so plan order decides ties
    const pick = mine[which] ?? mine[0]; let id: string | undefined = pick.exId;
    if (k.gear === 'none') id = NONE[g]?.[which]; else if (k.gear === 'dumbbells') id = [pick, ...mine].map((i) => toDumbbells(ex(i.exId)!, ex, all, used)).find(Boolean);
    if (!id || used.has(id) || !ex(id)) continue; used.add(id); const e = ex(id)!, body = e.equipment === 'bodyweight';
    items.push({ ...pick, id: `keep-${which}-${g}`, exId: id, sets: 1, warmups: body ? 0 : e.compound ? Math.max(1, Math.min(2, pick.warmups)) : 1, technique: 'none', rest: Math.min(pick.rest, 120), link: false, note: undefined, ...(body && k.gear !== 'gym' ? { repMin: 8, repMax: 20 } : {}) });
  }
  const at = (g: Group) => items.findIndex((i) => i.id.endsWith('-' + g)); for (const [a, b] of [['chest', 'back'], ['biceps', 'triceps']] as [Group, Group][]) if (at(a) >= 0 && at(b) === at(a) + 1) items[at(a)].link = true;
  return { id: `keep-${'AB'[which]}`, name: k.perWeek === 2 ? `Whole body ${'AB'[which]}` : 'Whole body', rest: !items.length, cardioMin: 0, items };
}
const homey = (e?: Exercise) => !!e && ['dumbbell', 'bodyweight'].includes(e.equipment);
function toDumbbells(e: Exercise, ex: Lookup, all: Exercise[], used: Set<string>): string | undefined {
  if (homey(e) && !used.has(e.id)) return e.id; if (e.alt && homey(ex(e.alt)) && !used.has(e.alt)) return e.alt;
  return all.filter((x) => homey(x) && !x.cardio && !used.has(x.id) && !!x.sources?.length && x.primary[0] === e.primary[0]).sort((a, b) => +(b.compound === e.compound) - +(a.compound === e.compound))[0]?.id;
}

/* ---------- the week as it really is ---------- */
export interface Slot { day: Day; keep?: Keep; skipped?: Move; /** The workout that was here and moved away. */ gone?: { day: Day; move: Move } }
export interface Ctx { p: Program; keeps: Keep[]; moves: Move[]; sessions: Session[]; ex: Lookup; all: Exercise[] }
const blank = (i: number): Day => ({ id: `free-${i}`, name: 'Rest', rest: true, cardioMin: 0, items: [] });
/** The plan for one week, with Keep Mode and any moved or skipped workouts applied. */
export function weekSlots(c: Ctx, start: number): Slot[] {
  const keys = Array.from({ length: 7 }, (_, i) => dayKey(addDays(start, i))), slots: Slot[] = c.p.days.map((day, i) => { const keep = keepOn(c.keeps, keys[i]); return keep ? { day: blank(i), keep } : { day }; });
  for (const k of new Set(slots.flatMap((s) => (s.keep && s.keep.why !== 'ill' ? [s.keep] : [])))) {
    const D = keys.flatMap((_, i) => (slots[i].keep === k ? [i] : [])), normal = slots.some((s) => !s.keep && !isRest(s.day)), before = k.from >= keys[0] ? inWeek(c.sessions, start).filter((s) => s.part !== 'keep' && dayKey(s.startedAt) <= k.from).length : 0; // work already done this week counts
    const n = Math.max(0, (D.length < 4 ? (normal ? 0 : 1) : k.perWeek) - before);
    const like = D.filter((i) => !isRest(c.p.days[i])), a = like[0] ?? D[0], b = like.find((i) => i >= a + 2) ?? D.find((i) => i >= a + 2);
    if (n >= 1) slots[a] = { ...slots[a], day: keepDay(c.p, k, 0, c.ex, c.all) }; if (n === 2 && b != null) slots[b] = { ...slots[b], day: keepDay(c.p, k, 1, c.ex, c.all) };
  }
  for (const m of c.moves.filter((x) => x.week === keys[0])) {
    const from = slots.findIndex((s) => s.day.id === m.day); if (from < 0 || isRest(slots[from].day)) continue;
    if (m.to == null) { slots[from] = { ...slots[from], skipped: m }; continue; }
    const to = slots[m.to]; if (!to || m.to === from || !isRest(to.day) || to.keep?.id !== slots[from].keep?.id) continue; // the plan changed since, so leave it where it is
    const day = slots[from].day; slots[from] = { ...slots[from], day: blank(from), gone: { day, move: m } }; slots[m.to] = { ...to, day };
  }
  return slots;
}
export const isDone = (week: Session[], d: Day) => week.some((s) => s.dayId === d.id);
const small: Muscle[] = ['abs', 'calves', 'forearms', 'neck', 'traps'];
const mains = (d: Day, ex: Lookup) => new Set(isRest(d) ? [] : d.items.flatMap((i) => (ex(i.exId)?.primary ?? []).filter((m) => !small.includes(m))));
/** The first free day that doesn't put the same muscles on back-to-back days. next is the following week. */
export function freeDay(slots: Slot[], next: Slot[], src: number, from: number, today: number, week: Session[], ex: Lookup): number | null {
  const mine = mains(slots[src].day, ex), clash = (s: Slot | undefined, i: number) => !!s && i !== src && !s.skipped && (i >= today || isDone(week, s.day)) && [...mains(s.day, ex)].some((m) => mine.has(m));
  for (let j = from; j < 7; j++) { if (j === src || !isRest(slots[j].day) || slots[j].keep?.id !== slots[src].keep?.id || slots[j].keep?.why === 'ill') continue; if (!clash(slots[j - 1], j - 1) && !clash(slots[j + 1] ?? next[0], j + 1)) return j; }
  return null;
}
/** A workout from earlier this week that wasn't done, moved or skipped, and the day it could go to. */
export function missed(slots: Slot[], next: Slot[], today: number, week: Session[], p: Program, start: number, ex: Lookup): { from: number; to: number | null } | null {
  for (let i = 0; i < today; i++) { const s = slots[i]; if (isRest(s.day) || s.skipped || isDone(week, s.day) || dayKey(addDays(start, i)) < dayKey(p.createdAt)) continue; return { from: i, to: freeDay(slots, next, i, today, today, week, ex) }; }
  return null;
}

/* ---------- Skip or Go ---------- */
export interface Answer {
  kind: 'skip' | 'short' | 'go'; reason: string; /** Weekday it moves to, if there is one. */ to: number | null;
  /** The two workouts on offer, with sore spots already left out. null if nothing is left. */ short: Day | null; full: Day | null; left: { exId: string; log: PainLog }[];
}
export interface Ask extends Ctx { why: Exclude<Why, 'missed'>; pain: PainLog[]; now: number }
/** 2 or 3 exercises, one hard set each, no cardio: the muscles that need it most first. */
export function shortDay(d: Day, first: Group[], ex: Lookup, gentle = false): Day | null {
  const rank = (i: PlanItem) => { const g = groupsOf(ex(i.exId)); return g.some((x) => first.includes(x)) ? 0 : g.length ? 1 : 2; }, list = d.items.map((i, n) => ({ i, n })).filter(({ i }) => ex(i.exId)).sort((a, b) => rank(a.i) - rank(b.i) || +!!ex(b.i.exId)!.compound - +!!ex(a.i.exId)!.compound || a.n - b.n).map((x) => x.i);
  const pick: PlanItem[] = [], had = new Set<string>(), key = (i: PlanItem) => groupsOf(ex(i.exId))[0] ?? ex(i.exId)!.primary[0] ?? i.exId;
  for (const i of list) if (pick.length < 3 && !had.has(key(i))) { had.add(key(i)); pick.push(i); }
  for (const i of list) if (pick.length < 2 && !pick.includes(i)) pick.push(i);
  if (!pick.length) return null;
  const make = (xs: PlanItem[]): Day => ({ ...d, name: `${d.name}, short`, cardioMin: 0, items: xs.map((i, n) => ({ ...i, sets: 1, warmups: ex(i.exId)!.compound && ex(i.exId)!.equipment !== 'bodyweight' ? 1 : 0, technique: 'none', rest: Math.min(i.rest, 90), rir: gentle ? Math.max(2, i.rir) : i.rir, link: n === 0 && xs.length > 1 })) });
  const three = make(pick); return pick.length === 3 && liftMinutes(three) > 20 ? make(pick.slice(0, 2)) : three;
}
export function decide(a: Ask): Answer {
  const { ex, now, why } = a, start = weekStart(now), wd = weekday(now), slots = weekSlots(a, start), next = weekSlots(a, addDays(start, 7)), week = inWeek(a.sessions, start), day = slots[wd].day;
  const left = day.items.flatMap((i) => { const log = warnFor(ex(i.exId), a.pain, now); return log ? [{ exId: i.exId, log }] : []; }), sore = new Set(left.map((l) => l.exId));
  const items = day.items.filter((i) => !sore.has(i.exId)).map((i) => ({ ...i })); day.items.forEach((i, n) => { if (sore.has(i.exId) && n && !i.link) { const prev = items.find((x) => x.id === day.items[n - 1].id); if (prev) prev.link = false; } }); if (items.length) items[items.length - 1].link = false;
  const full: Day | null = items.length ? { ...day, items } : null, to = freeDay(slots, next, wd, wd + 1, wd, week, ex);
  const ahead = planned(slots.filter((s, i) => i > wd && !s.skipped && !isDone(week, s.day)).map((s) => s.day)), have = tally(logged(week), ex), later = tally(ahead, ex), real = tally([...logged(week), ...ahead], ex, true), plan = tally(planned(slots.map((s) => s.day)), ex);
  const today = ALL.filter((g) => items.some((i) => groupsOf(ex(i.exId)).includes(g))), zero = today.filter((g) => (BIG.includes(g) ? real[g] : have[g] + later[g]) < 1) /* a big muscle needs its own sets; helping out doesn't count */, low = today.filter((g) => have[g] + later[g] < plan[g] / 2), need = zero.length ? zero : low;
  const short = full && shortDay(full, need, ex, why === 'sore'), base = { to, short, full, left }, already = slots.some((s, i) => i !== wd && s.skipped && s.skipped.why !== 'ill');
  if (why === 'ill') return { ...base, to: null, kind: 'skip', reason: 'Rest is what helps now. Training while ill can make it worse and last longer.' };
  if (!full) return { ...base, kind: 'skip', reason: `Every exercise today loads ${yours(left[0].log.pain)}, which hurt recently. Give it time.` };
  if (to != null) return { ...base, kind: 'skip', reason: `${DAY_NAMES[to]} is free, and the days around it train other muscles. You lose nothing by waiting.` };
  if (!low.length && !already) { const got = today.filter((g) => have[g] >= 1), sets = Math.round(have[got[0]] ?? 0), later1 = today.filter((g) => !got.includes(g));
    return { ...base, kind: 'skip', reason: got.length ? `Your ${got[0]} already had ${sets} hard ${sets === 1 ? 'set' : 'sets'} this week${got.length > 1 ? `, and your ${and(got.slice(1))} got work too` : ''}. Missing today costs you very little.` : today.length ? `The rest of your week still trains your ${and(later1)}. Missing today costs you very little.` : 'Today is only small muscles. Missing it costs you very little.' }; }
  const days = [1, 2].map((n) => dayKey(addDays(+fromKey(dayKey(now)), -n))), worn = days.every((k) => a.sessions.some((s) => dayKey(s.startedAt) === k)), big = zero.filter((g) => BIG.includes(g));
  if (why === 'tired' && big.length && !worn) return { ...base, kind: 'go', reason: `This is your last chance this week to train your ${and(big)}. Start with the warm-up. If you still feel flat after it, stop there or do the short version.` };
  const gist = zero.length ? `Skipping would leave your ${and(zero)} without a proper set this week.` : low.length ? `Skipping would leave your ${and(low)} with less than half of this week’s sets.` : 'You’ve already skipped one workout this week.';
  return { ...base, kind: short ? 'short' : 'skip', reason: `${gist} ${why === 'sore' ? 'One easier set each keeps them moving without piling on.' : 'One hard set each is enough to hold on to what you have.'}` };
}

/* ---------- streaks ---------- */
/** Workouts a week must reach. Keep Mode freezes the week. Days off ill never count against you, and neither does one skip a week. */
export function weekGoal(p: Program, keeps: Keep[], moves: Move[]) {
  const all = p.days.filter((d) => !isRest(d)).length;
  return (w: number): number | null => { const a = dayKey(w), b = dayKey(addDays(w, 6)); if (keeps.some((k) => k.from <= b && (k.to == null || k.to >= a))) return null; const off = moves.filter((m) => m.week === a && m.to == null), ill = off.filter((m) => m.why === 'ill').length, n = all - ill - Math.min(1, off.length - ill); return all && n > 0 ? n : null; };
}
/** Moves only matter this week; skips are kept for a year so old streaks still add up. */
export const putMove = (moves: Move[], m: Move): Move[] => [...moves.filter((x) => !(x.week === m.week && x.day === m.day) && (x.week >= m.week || (x.to == null && daysBetween(x.week, m.week) < 370))), m];
export const dropMove = (moves: Move[], week: string, day: string) => moves.filter((x) => !(x.week === week && x.day === day));

/* ---------- coming back ---------- */
export interface Ease { cut: number; days: number; ill: boolean }
const cutFor = (days: number) => (days >= 56 ? 0.3 : days >= 28 ? 0.2 : days >= 14 ? 0.1 : 0), BACK = 7;
/** Lighter weights for the first week back after 2 or more weeks off, 5 or more days ill, or 2 weeks away from the gym's weights. */
export function comeback(ss: Session[], keeps: Keep[], now: number, off = 0): Ease | null {
  const today = dayKey(now), t = ss.map((s) => s.startedAt).filter((x) => x <= now).sort((a, b) => b - a); if (!t.length) return null; let out: Ease | null = null;
  const take = (days: number, since: number, ill: boolean, cut: number) => { if (cut && since > off && (!out || cut > out.cut)) out = { cut, days, ill }; }, gap = (a: number, b: number) => daysBetween(dayKey(a), dayKey(b));
  const open = gap(t[0], now); if (open >= 14) take(open, t[0], false, cutFor(open)); // turning it off after the last workout covers this break only
  for (let i = 0; i + 1 < t.length && gap(t[i], now) < BACK * 2; i++) { const g = gap(t[i + 1], t[i]); if (g >= 14 && gap(t[i], now) < (g >= 56 ? BACK * 2 : BACK)) take(g, t[i + 1], false, cutFor(g)); }
  for (const k of keeps) if (k.to != null && k.to < today) { const len = daysBetween(k.from, k.to) + 1, back = daysBetween(k.to, today); if (back <= BACK && ((k.why === 'ill' && len >= 5) || (k.why === 'travel' && k.gear !== 'gym' && len >= 14))) take(len, +fromKey(k.to), k.why === 'ill', Math.max(0.1, k.why === 'ill' ? cutFor(len) : 0)); }
  return out;
}
/** Starts a workout, made lighter if this is the first week back. */
export function begin(p: Program, d: Day, ex: Lookup, ss: Session[], step: number, now: number, ease: Ease | null, part?: Session['part']): Session {
  const day: Day = ease ? { ...d, items: d.items.map((i) => ({ ...i, technique: 'none', rir: Math.max(2, i.rir) })) } : d, s = startSession(p, day, ex, ss, step, now), cap = part === 'short' || part === 'keep' ? Math.ceil((liftMinutes(day) + 5) / 5) * 5 : p.capMin;
  return { ...s, capMin: cap, ...(part ? { part } : {}), ...(ease ? { ease: ease.cut, entries: s.entries.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, kg: easeKg(x.kg, ease.cut, step) })) })) } : {}) };
}
export function easeKg(kg: number | null, cut: number, step: number): number | null { if (!kg) return kg; const r = Math.min(roundTo(kg * (1 - cut), step), roundTo(kg - step, step)); return r > 0 ? r : Math.round(kg * (1 - cut) * 10) / 10; }
