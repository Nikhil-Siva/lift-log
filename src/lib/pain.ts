import { dayKey, fromKey, roundTo } from './engine';
import type { Entry, Exercise, Muscle, Pain, PainLog, Side, Session, Source, Spot } from './types';

/* ---------- where it hurts ---------- */
export const SPOTS: Record<Spot, { name: string; pair: boolean; many?: string; joint?: boolean; muscles?: Muscle[] }> = {
  neck: { name: 'Neck', pair: false, joint: true, muscles: ['neck', 'traps'] }, shoulder: { name: 'Shoulder', pair: true, many: 'shoulders', joint: true }, elbow: { name: 'Elbow', pair: true, many: 'elbows', joint: true }, wrist: { name: 'Wrist or hand', pair: true, many: 'wrists or hands', joint: true },
  chest: { name: 'Chest', pair: false, muscles: ['chest'] }, upper_back: { name: 'Upper back', pair: false, muscles: ['upper_back', 'lats', 'traps'] }, upper_arm: { name: 'Upper arm', pair: true, many: 'upper arms', muscles: ['biceps', 'triceps'] }, forearm: { name: 'Forearm', pair: true, many: 'forearms', muscles: ['forearms'] },
  stomach: { name: 'Stomach or side', pair: false, muscles: ['abs'] }, lower_back: { name: 'Lower back', pair: false, joint: true }, hip: { name: 'Hip', pair: true, many: 'hips', joint: true }, glute: { name: 'Buttock', pair: true, many: 'buttocks', muscles: ['glutes'] },
  front_thigh: { name: 'Front of thigh', pair: true, many: 'front of both thighs', muscles: ['quads'] }, back_thigh: { name: 'Back of thigh', pair: true, many: 'back of both thighs', muscles: ['hamstrings'] }, inner_thigh: { name: 'Inner thigh', pair: true, many: 'inner thighs', muscles: ['adductors'] },
  knee: { name: 'Knee', pair: true, many: 'knees', joint: true }, calf: { name: 'Calf', pair: true, many: 'calves', muscles: ['calves'] }, ankle: { name: 'Ankle', pair: true, many: 'ankles', joint: true }, foot: { name: 'Foot', pair: true, many: 'feet' },
};
export const LEVELS: Record<1 | 2 | 3, { name: string; about: string }> = { 1: { name: 'Mild', about: 'I notice it' }, 2: { name: 'Moderate', about: 'It changes how I lift' }, 3: { name: 'Sharp', about: 'It makes me stop' } };
export const spotName = (p: Pick<Pain, 'spot' | 'side'>) => { const n = SPOTS[p.spot].name; if (!SPOTS[p.spot].pair || !p.side) return n; return p.side === 'both' ? `${n}, both sides` : `${p.side === 'left' ? 'Left' : 'Right'} ${n.toLowerCase()}`; };
/** "left knee" or "knees", to follow the word your. */
export const yours = (p: Pick<Pain, 'spot' | 'side'>) => 'your ' + (p.side === 'both' && SPOTS[p.spot].many ? SPOTS[p.spot].many! : spotName(p).toLowerCase());
/** Drawing shapes and their spots. */
export const PAIN_SHAPES: Record<'front' | 'back', Record<string, Spot>> = {
  front: { chest: 'chest', deltoids: 'shoulder', trapezius: 'neck', neck: 'neck', biceps: 'upper_arm', triceps: 'upper_arm', forearm: 'forearm', hands: 'wrist', abs: 'stomach', obliques: 'stomach', quadriceps: 'front_thigh', adductors: 'inner_thigh', knees: 'knee', calves: 'calf', tibialis: 'calf', ankles: 'ankle', feet: 'foot' },
  back: { deltoids: 'shoulder', trapezius: 'upper_back', neck: 'neck', 'upper-back': 'upper_back', 'lower-back': 'lower_back', triceps: 'upper_arm', forearm: 'forearm', hands: 'wrist', gluteal: 'glute', hamstring: 'back_thigh', adductors: 'inner_thigh', calves: 'calf', ankles: 'ankle', feet: 'foot' },
};

/* ---------- warning signs, from NHS advice ---------- */
export type Alert = 'emergency' | 'urgent' | 'doctor';
const LEG: Spot[] = ['hip', 'knee', 'ankle', 'foot', 'calf', 'front_thigh', 'back_thigh', 'inner_thigh', 'glute'], ARM: Spot[] = ['shoulder', 'elbow', 'wrist', 'upper_arm', 'forearm'], TRUNK: Spot[] = ['chest', 'neck', 'shoulder', 'upper_back', 'upper_arm', 'stomach'];
export const SIGNS: { id: string; text: string; alert: Alert; on: Spot[] | 'all' }[] = [
  { id: 'heart', text: 'My chest feels tight, heavy or squeezed, or pain is spreading to my arm, neck, jaw, stomach or back', alert: 'emergency', on: TRUNK },
  { id: 'breath', text: 'I feel faint, sick or sweaty with it, or can’t get my breath back after resting', alert: 'emergency', on: [...TRUNK, 'calf', 'front_thigh', 'back_thigh'] },
  { id: 'injury', text: 'I heard a crack, or it’s very bad pain after a fall or injury', alert: 'emergency', on: 'all' },
  { id: 'shape', text: 'It looks out of place or bent at an odd angle', alert: 'emergency', on: [...LEG, ...ARM].filter((s) => s !== 'glute') },
  { id: 'numb', text: 'It’s numb or tingling after an injury, or the skin is blue, grey or cold', alert: 'emergency', on: [...LEG, ...ARM, 'neck', 'upper_back'] },
  { id: 'stand', text: 'I can’t put weight on it or walk', alert: 'emergency', on: LEG },
  { id: 'nerve', text: 'Both legs feel weak, numb or tingly, I’m numb around my genitals or bottom, or my bladder or bowels have changed', alert: 'emergency', on: ['lower_back', 'upper_back', 'glute', 'hip'] },
  { id: 'hot', text: 'It’s hot and swollen, or I feel feverish, shivery or unwell', alert: 'urgent', on: 'all' },
  { id: 'clot', text: 'One leg is swollen, throbbing, or red or darker than usual', alert: 'urgent', on: ['calf', 'front_thigh', 'back_thigh', 'knee', 'ankle'] },
  { id: 'swell', text: 'The swelling or bruise is large or growing', alert: 'urgent', on: [...LEG, ...ARM] },
  { id: 'daily', text: 'It stops me doing normal things or sleeping', alert: 'doctor', on: 'all' },
];
export const signsFor = (spot: Spot) => SIGNS.filter((s) => s.on === 'all' || s.on.includes(spot));
/** Sharp pain, and any chest pain, can't be saved until the warning signs have been answered. */
export const mustAnswer = (spot: Spot, level: number) => level === 3 || spot === 'chest';
export const MEDICAL: Source[] = [
  { label: 'NHS: joint pain', url: 'https://www.nhs.uk/symptoms/joint-pain/' }, { label: 'NHS: sprains and strains', url: 'https://www.nhs.uk/conditions/sprains-and-strains/' }, { label: 'NHS: back pain', url: 'https://www.nhs.uk/conditions/back-pain/' },
  { label: 'NHS: chest pain', url: 'https://www.nhs.uk/symptoms/chest-pain' }, { label: 'NHS: blood clots in the leg', url: 'https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/' },
];

/* ---------- pain that keeps coming back ---------- */
export const WINDOW_DAYS = 42, REPEATS = 3, SPAN_DAYS = 14, RECENT_DAYS = 14;
const meets = (a?: Side, b?: Side) => !a || !b || a === b || a === 'both' || b === 'both';
const gap = (from: number, to: number) => Math.round((+fromKey(dayKey(to)) - +fromKey(dayKey(from))) / 864e5);
/** Notes about the same place (and side) in the last six weeks, newest first. */
export const sameSpot = (logs: PainLog[], p: Pick<Pain, 'spot' | 'side'>, now: number) => logs.filter((l) => l.pain.spot === p.spot && meets(l.pain.side, p.side) && l.pain.at <= now && gap(l.pain.at, now) <= WINDOW_DAYS).sort((a, b) => b.pain.at - a.pain.at);
/** Hurt on 3 or more different days, with at least 2 weeks between the first and the last. */
export function comesBack(logs: PainLog[], p: Pick<Pain, 'spot' | 'side'>, now: number): { days: number; span: number } | null {
  const h = sameSpot(logs, p, now), days = new Set(h.map((l) => dayKey(l.pain.at))).size; if (days < REPEATS) return null;
  const span = gap(h[h.length - 1].pain.at, h[0].pain.at); return span >= SPAN_DAYS ? { days, span } : null;
}
/** Every place that currently meets the rule, one line each. */
export function recurring(logs: PainLog[], now: number): { spot: Spot; side?: Side; days: number }[] {
  const out: { spot: Spot; side?: Side; days: number }[] = [], seen = new Set<string>();
  for (const l of [...logs].sort((a, b) => b.pain.at - a.pain.at)) { const k = l.pain.spot + (l.pain.side ?? ''); if (seen.has(k)) continue; seen.add(k); if (out.some((o) => o.spot === l.pain.spot && meets(o.side, l.pain.side))) continue; const r = comesBack(logs, l.pain, now); if (r) out.push({ spot: l.pain.spot, side: l.pain.side, days: r.days }); }
  return out;
}

/* ---------- what to do ---------- */
export type Action = 'lighter' | 'swap' | 'stop' | 'end';
export interface Verdict { alert: Alert | null; why: 'sign' | 'back' | 'chest' | null; action: Action; days?: number }
/** logs should already include this note. The most serious reason always wins. */
export function verdict(p: Pain, logs: PainLog[], now = p.at): Verdict {
  const found = SIGNS.filter((s) => p.signs.includes(s.id)).map((s) => s.alert), back = comesBack(logs, p, now);
  if (found.includes('emergency')) return { alert: 'emergency', why: 'sign', action: 'end' };
  if (found.includes('urgent')) return { alert: 'urgent', why: 'sign', action: 'end' };
  const action: Action = p.level === 3 ? 'stop' : p.level === 2 ? 'swap' : 'lighter';
  if (found.includes('doctor')) return { alert: 'doctor', why: 'sign', action: p.level === 1 ? 'swap' : action };
  if (back) return { alert: 'doctor', why: 'back', action: p.level === 1 ? 'swap' : action, days: back.days };
  if (p.spot === 'chest') return { alert: 'doctor', why: 'chest', action: p.level === 1 ? 'swap' : action }; // the NHS says to get any chest pain checked
  return { alert: null, why: null, action };
}
const maps = (q: string) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
export const FIND = { ortho: maps('orthopaedic doctor near me'), physio: maps('physiotherapist near me'), hospital: maps('hospital near me'), doctor: maps('doctor near me') };
export const JOINTY = (s: Spot) => s !== 'chest' && s !== 'stomach';

/* ---------- how much an exercise loads a place: 0 none, 1 a little, 2 some, 3 a lot ---------- */
type Loads = Partial<Record<Spot, number>>;
const OVER: Record<string, Loads> = {
  'incline-db-press': { shoulder: 3, wrist: 2, elbow: 2 }, 'smith-incline-press': { shoulder: 3, elbow: 2, wrist: 2 }, 'bench-press': { shoulder: 3, elbow: 2, wrist: 2 }, 'flat-db-press': { shoulder: 3, elbow: 2, wrist: 2 }, 'machine-chest-press': { shoulder: 2, elbow: 2, wrist: 1 }, 'push-up': { shoulder: 2, elbow: 2, wrist: 3 },
  'pec-deck': { shoulder: 2, elbow: 0, wrist: 0 }, 'seated-cable-fly': { shoulder: 2, elbow: 1, wrist: 1 }, 'low-high-fly': { shoulder: 2, elbow: 1, wrist: 1 }, 'db-fly': { shoulder: 3, elbow: 1, wrist: 1 }, 'incline-db-fly': { shoulder: 3, elbow: 1, wrist: 1 },
  'chest-supported-row': { shoulder: 1, elbow: 2, wrist: 1, lower_back: 0 }, 'wide-row': { shoulder: 2, elbow: 2, wrist: 1, lower_back: 0 }, 'incline-db-row': { shoulder: 1, elbow: 2, wrist: 1, lower_back: 0 }, 'one-arm-db-row': { shoulder: 1, elbow: 2, wrist: 2, lower_back: 2 }, 'seated-cable-row': { shoulder: 1, elbow: 2, wrist: 1, lower_back: 2 },
  'lat-pulldown': { shoulder: 2, elbow: 2, wrist: 1, lower_back: 1 }, 'one-arm-pulldown': { shoulder: 2, elbow: 2, wrist: 1, lower_back: 0 }, 'pull-up': { shoulder: 3, elbow: 3, wrist: 2, lower_back: 0 }, 'cable-pullover': { shoulder: 2, elbow: 1, wrist: 1, lower_back: 1 }, 'db-pullover': { shoulder: 3, elbow: 1, wrist: 1, lower_back: 1 },
  'machine-shoulder-press': { shoulder: 3, elbow: 2, wrist: 1, neck: 1, lower_back: 1 }, 'db-shoulder-press': { shoulder: 3, elbow: 2, wrist: 2, neck: 1, lower_back: 1 }, 'overhead-press': { shoulder: 3, elbow: 2, wrist: 2, neck: 2, lower_back: 3 },
  'oh-triceps': { elbow: 3, shoulder: 2, wrist: 1, lower_back: 1 }, 'oh-db-triceps': { elbow: 3, shoulder: 2, wrist: 2, lower_back: 1 }, pushdown: { elbow: 2, shoulder: 1, wrist: 1 }, 'db-kickback': { elbow: 1, shoulder: 1, wrist: 1, lower_back: 1 }, skullcrusher: { elbow: 3, shoulder: 1, wrist: 2 },
  'incline-curl': { elbow: 2, shoulder: 2, wrist: 2 }, 'preacher-curl': { elbow: 3, shoulder: 0, wrist: 2 }, 'db-preacher': { elbow: 3, shoulder: 0, wrist: 1 }, 'bayesian-curl': { elbow: 2, shoulder: 2, wrist: 1 }, 'hammer-curl': { elbow: 2, shoulder: 0, wrist: 1 },
  'hack-squat': { knee: 3, hip: 2, ankle: 2, lower_back: 1, shoulder: 1 }, 'back-squat': { knee: 3, hip: 3, ankle: 2, lower_back: 3, shoulder: 1, neck: 1 }, 'leg-press': { knee: 2, hip: 2, ankle: 1, lower_back: 1 }, 'goblet-squat': { knee: 2, hip: 2, ankle: 2, lower_back: 1, elbow: 1, wrist: 1 }, 'bulgarian-split': { knee: 3, hip: 3, ankle: 2, lower_back: 0 }, 'leaned-leg-ext': { knee: 3, hip: 1, ankle: 0, lower_back: 0 },
  rdl: { lower_back: 3, hip: 3, knee: 1, wrist: 1, ankle: 0 }, 'db-rdl': { lower_back: 2, hip: 3, knee: 1, wrist: 1 }, deadlift: { lower_back: 3, hip: 3, knee: 2, wrist: 2, shoulder: 1 }, 'seated-leg-curl': { knee: 2, hip: 1, lower_back: 0 }, 'lying-leg-curl': { knee: 2, hip: 1, lower_back: 1 }, 'sliding-leg-curl': { knee: 2, hip: 1, lower_back: 1 },
  'standing-calf': { ankle: 3, knee: 1, lower_back: 1, foot: 2 }, 'db-calf': { ankle: 3, knee: 1, foot: 2 }, 'seated-calf': { ankle: 2, knee: 0, foot: 1 }, 'hip-thrust': { hip: 2, lower_back: 1, knee: 1 },
  'cable-crunch': { lower_back: 2, neck: 1, knee: 1, hip: 1 }, 'weighted-crunch': { lower_back: 1, neck: 2 }, 'hanging-knee-raise': { shoulder: 2, hip: 2, lower_back: 1, wrist: 1, elbow: 1 }, plank: { lower_back: 1, shoulder: 1, elbow: 1 },
};
/** An estimate from the muscles, the joints they cross and the equipment. It ranks options; it can't say an exercise is safe. */
export function load(ex: Exercise | undefined, spot: Spot): number {
  if (!ex) return 0; const own = OVER[ex.id]?.[spot]; if (own != null) return own;
  const ms = SPOTS[spot].muscles; if (ms) { if (ex.primary.some((m) => ms.includes(m))) return 3; if (ex.secondary.some((m) => ms.includes(m))) return spot === 'neck' ? 1 : 2; }
  if (OVER[ex.id]) return 0; // rated by hand, and this place isn't on its list
  const has = (...m: Muscle[]) => ex.primary.some((x) => m.includes(x)), free = ['barbell', 'dumbbell', 'kettlebell', 'other'].includes(ex.equipment), n = ex.name.toLowerCase();
  switch (spot) {
    case 'shoulder': return has('front_delts') ? 3 : has('chest', 'side_delts', 'rear_delts') ? (ex.compound && free ? 3 : 2) : has('lats', 'upper_back') ? 2 : has('triceps') ? (/overhead|dip|behind|french/.test(n) ? 3 : 1) : has('traps', 'biceps') ? 1 : /hang|snatch|clean|jerk|swing/.test(n) ? 2 : 0;
    case 'elbow': return has('triceps', 'biceps') ? 3 : has('forearms') ? 2 : ex.compound && has('chest', 'front_delts', 'lats', 'upper_back') ? 2 : has('chest', 'side_delts', 'rear_delts', 'traps') ? 1 : 0;
    case 'wrist': return has('forearms') ? 3 : has('biceps', 'triceps') ? 2 : has('chest', 'front_delts') ? (free || ex.equipment === 'bodyweight' ? 2 : 1) : has('lats', 'upper_back', 'traps', 'side_delts', 'rear_delts') ? 1 : /deadlift|snatch|clean|farmer/.test(n) ? 2 : 0;
    case 'neck': return has('front_delts') ? 2 : /crunch|sit.?up/.test(n) ? 2 : has('side_delts') ? 1 : 0;
    case 'lower_back': return has('lower_back') || /deadlift|good.?morning|swing|clean|snatch/.test(n) ? 3 : has('quads', 'glutes') && ex.compound && ex.equipment === 'barbell' ? 3 : has('upper_back', 'lats') && ex.compound && free ? (/bench|chest|incline|support/.test(n) ? 1 : 3) : has('abs') ? 2 : has('front_delts') && free ? 2 : has('hamstrings') && ex.compound ? 3 : has('quads', 'glutes') && ex.compound ? 1 : 0;
    case 'hip': return has('glutes', 'adductors') ? 3 : has('quads', 'hamstrings') ? (ex.compound ? 2 : 1) : has('abs') ? (/raise|leg|knee|sit.?up/.test(n) ? 2 : 1) : 0;
    case 'knee': return has('quads') ? 3 : has('hamstrings', 'glutes', 'adductors') ? (ex.compound || has('hamstrings') ? 2 : 1) : has('calves') ? 1 : 0;
    case 'ankle': return has('calves') ? 3 : has('quads', 'glutes') && ex.compound ? 2 : /jump|run|skip|hop/.test(n) ? 3 : 0;
    case 'foot': return has('calves') ? 2 : has('quads', 'glutes') && ex.compound ? 1 : 0;
    default: return 0;
  }
}
/** A stand-in for the same muscle that puts clearly less load on the sore place, or null if there isn't one. */
export function easier(ex: Exercise, spot: Spot, all: Exercise[], opts: { avoid?: string[]; dumbbells?: boolean } = {}): Exercise | null {
  const now = load(ex, spot), avoid = new Set([ex.id, ...(opts.avoid ?? [])]); if (!now) return null;
  return all.filter((e) => !avoid.has(e.id) && !e.cardio && e.primary[0] === ex.primary[0] && !!e.sources?.length && load(e, spot) < now && (!opts.dumbbells || ['dumbbell', 'bodyweight'].includes(e.equipment)))
    .sort((a, b) => load(a, spot) - load(b, spot) || +(b.compound === ex.compound) - +(a.compound === ex.compound) || (b.grade === 'direct' ? 1 : 0) - (a.grade === 'direct' ? 1 : 0))[0] ?? null;
}
/** The most recent note, from the last 2 weeks, about a place this exercise loads. The same exercise counts even if it loads it lightly. */
export function warnFor(ex: Exercise | undefined, logs: PainLog[], now: number): PainLog | null {
  if (!ex) return null;
  return [...logs].sort((a, b) => b.pain.at - a.pain.at).find((l) => l.pain.at <= now && gap(l.pain.at, now) <= RECENT_DAYS && (l.pain.exId === ex.id || load(ex, l.pain.spot) >= 2)) ?? null;
}

/* ---------- changing the workout ---------- */
const open = (e: Entry) => e.sets.some((s) => !s.done && !s.skipped);
export const stopEntry = (e: Entry): Entry => ({ ...e, sets: e.sets.map((s) => (s.done ? s : { ...s, skipped: true })) });
/** Other exercises still to do today that load the same place. */
export const alsoLoads = (s: Session, spot: Spot, except: string, ex: (id: string) => Exercise | undefined) => s.entries.filter((e) => e.id !== except && open(e) && load(ex(e.exId), spot) >= 2);
const less = (kg: number, step: number) => { const r = Math.min(roundTo(kg * 0.8, step), roundTo(kg - step, step)); return r > 0 ? r : Math.round(kg * 8) / 10; };
/** Takes about 20% off the sets still to do. At least one step lighter, but never down to nothing. */
export const lightenEntry = (e: Entry, step: number): Entry => ({ ...e, sets: e.sets.map((s) => (s.done || s.skipped || !s.kg ? s : { ...s, kg: less(s.kg, step) })) });
export const makeLog = (id: string, pain: Pain): PainLog => ({ id: 'pain-' + id, date: dayKey(pain.at), kg: null, pain });
