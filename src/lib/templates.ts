import { builtIn } from './exercises';
import type { Day, PlanItem, Program, Settings, Technique } from './types';

export const uid = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 20);
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** 'exercise warmups+sets reps [flags]'. Flags: & superset with next, drop, rp, rir1, r150 (rest seconds). */
export function item(line: string): PlanItem {
  const [exId, sets, reps, ...f] = line.split(' ');
  if (!builtIn(exId)) throw new Error('Unknown exercise ' + exId);
  const [warmups, work] = sets.split('+').map(Number), [repMin, repMax] = reps.split('-').map(Number);
  const technique: Technique = f.includes('drop') ? 'drop' : f.includes('rp') ? 'restpause' : 'none';
  const rest = f.find((x) => /^r\d/.test(x)), rir = f.find((x) => /^rir/.test(x));
  return { id: uid(), exId, warmups, sets: work, repMin, repMax, rir: rir ? +rir.slice(3) : 0, rest: rest ? +rest.slice(1) : builtIn(exId)!.compound ? 120 : 75, technique, link: f.includes('&') };
}
const day = (name: string, lines: string[] = [], cardioMin = 30): Day => ({ id: uid(), name, rest: !lines.length, cardioMin: lines.length ? cardioMin : 0, items: lines.map(item) });
const REST = () => day('Rest');

export interface Template { id: string; name: string; days: number; about: string; build: () => Day[] }
const CBA = ['incline-db-press 2+2 6-10 & r150', 'chest-supported-row 1+2 8-12 r150', 'machine-chest-press 1+2 8-12 & r120', 'lat-pulldown 1+2 8-12 r120', 'seated-cable-fly 0+1 12-15 drop & r60', 'cable-pullover 0+1 12-15 drop r60'];
const LEGS = ['hack-squat 3+2 6-10 rir1 r180', 'rdl 1+1 8-10 rir1 r150', 'seated-leg-curl 1+2 8-12 r90', 'leaned-leg-ext 1+1 12-15 rp r90', 'standing-calf 1+2 10-15 & r75', 'cable-crunch 0+2 10-15 r75'];
const SAA = ['machine-shoulder-press 2+2 6-10 & r150', 'reverse-pec-deck 1+2 10-15 r120', 'cable-lateral 1+2 10-15 drop r75', 'oh-triceps 1+2 10-15 & r90', 'incline-curl 1+2 8-12 r90', 'wrist-curl 0+2 12-20 & r60', 'reverse-curl 0+2 10-15 r60'];
const CBB = ['seated-cable-fly 1+2 10-15 rp & r90', 'wide-row 2+2 8-12 r120', 'low-high-fly 1+2 12-15 & r75', 'one-arm-pulldown 1+2 8-12 r90', 'cable-pullover 0+1 12-15 drop r60'];
const SAB = ['db-lateral 1+2 10-15 & r75', 'cable-rear-fly 1+2 10-15 r75', 'preacher-curl 1+2 8-12 & r90', 'pushdown 1+2 10-15 r90', 'hammer-curl 0+1 10-15 & r60', 'behind-wrist-curl 0+1 12-20 r60', 'hanging-knee-raise 0+2 10-15 r60'];

const UPPER1 = ['incline-db-press 2+2 6-10 & r150', 'chest-supported-row 1+2 8-12 r150', 'lat-pulldown 1+2 8-12 & r120', 'machine-shoulder-press 1+2 8-12 r120', 'cable-lateral 1+2 10-15 r60', 'oh-triceps 1+2 10-15 & r75', 'incline-curl 1+2 8-12 r75'];
const LOWER1 = ['hack-squat 3+2 6-10 rir1 r180', 'seated-leg-curl 1+2 8-12 r90', 'leaned-leg-ext 1+2 12-15 r90', 'standing-calf 1+2 10-15 & r75', 'cable-crunch 0+2 10-15 r75'];
const UPPER2 = ['machine-chest-press 2+2 8-12 & r150', 'lat-pulldown 2+2 8-12 r150', 'seated-cable-fly 1+2 12-15 & r75', 'wide-row 1+2 8-12 r90', 'db-lateral 1+2 10-15 & r60', 'reverse-pec-deck 1+2 10-15 r60', 'preacher-curl 1+2 8-12 & r75', 'pushdown 1+2 10-15 r75'];
const LOWER2 = ['rdl 3+2 6-10 rir1 r180', 'leg-press 2+2 8-12 rir1 r150', 'seated-leg-curl 1+2 10-15 r90', 'standing-calf 1+2 10-15 & r75', 'hanging-knee-raise 0+2 10-15 r75'];
const PUSH = ['machine-chest-press 2+2 6-10 r150', 'incline-db-press 1+2 8-12 r120', 'machine-shoulder-press 1+2 8-12 r120', 'cable-lateral 1+2 10-15 & r60', 'oh-triceps 1+2 10-15 r75', 'seated-cable-fly 0+1 12-15 drop r60'];
const PULL = ['lat-pulldown 2+2 8-12 r120', 'chest-supported-row 1+2 8-12 r120', 'cable-pullover 0+2 12-15 & r75', 'reverse-pec-deck 1+2 10-15 r75', 'incline-curl 1+2 8-12 r75', 'reverse-curl 0+1 10-15 r60'];
const FULL = (sq: string, pr: string, pl: string) => [sq, pr + ' & r120', pl + ' r120', 'seated-leg-curl 1+2 8-12 & r90', 'cable-lateral 1+2 10-15 r75', 'oh-triceps 1+1 10-15 & r75', 'incline-curl 1+1 8-12 r75', 'standing-calf 1+1 10-15 & r60', 'cable-crunch 0+1 10-15 r60'];

export const TEMPLATES: Template[] = [
  { id: 'hit5', name: 'HIT upper focus', days: 5, about: 'Five short sessions to failure. Chest, back, shoulders and arms twice a week, legs once, abs twice.',
    build: () => [day('Chest & back A', CBA), day('Legs & abs', LEGS), day('Shoulders & arms A', SAA), REST(), day('Chest & back B', CBB), day('Shoulders & arms B', SAB), REST()] },
  { id: 'ul4', name: 'Upper / lower', days: 4, about: 'Everything twice a week. The most balanced choice for four days.',
    build: () => [day('Upper A', UPPER1, 20), day('Lower A', LOWER1, 20), REST(), day('Upper B', UPPER2, 20), day('Lower B', LOWER2, 20), REST(), REST()] },
  { id: 'fb3', name: 'Full body', days: 3, about: 'Three sessions that each train everything. A strong place to start.',
    build: () => [day('Full body A', FULL('hack-squat 2+2 6-10 rir1 r180', 'machine-chest-press 1+2 8-12', 'lat-pulldown 1+2 8-12'), 20), REST(), day('Full body B', FULL('rdl 2+2 6-10 rir1 r180', 'incline-db-press 1+2 8-12', 'chest-supported-row 1+2 8-12'), 20), REST(), day('Full body C', FULL('leg-press 2+2 8-12 rir1 r150', 'machine-shoulder-press 1+2 8-12', 'seated-cable-row 1+2 8-12'), 20), REST(), REST()] },
  { id: 'ppl6', name: 'Push / pull / legs', days: 6, about: 'Six focused sessions. Best if you like training often.',
    build: () => [day('Push A', PUSH, 20), day('Pull A', PULL, 20), day('Legs A', LOWER1, 20), day('Push B', PUSH, 20), day('Pull B', PULL, 20), day('Legs B', LOWER2, 20), REST()] },
  { id: 'blank', name: 'Blank week', days: 0, about: 'Start empty and build your own split.', build: () => Array.from({ length: 7 }, REST) },
];

/** Adapts a template to equipment, experience and goal. */
export function buildProgram(templateId: string, s?: Partial<Settings>, capMin = 90): Program {
  const t = TEMPLATES.find((x) => x.id === templateId) ?? TEMPLATES[0];
  const days = t.build();
  for (const d of days) for (const i of d.items) {
    const ex = builtIn(i.exId)!;
    if (s?.equipment === 'dumbbells' && ex.alt && !['dumbbell', 'bodyweight'].includes(ex.equipment)) i.exId = ex.alt;
    if (s?.level === 'new') { i.rir = Math.max(i.rir, 2); i.technique = 'none'; }
    if (s?.goal === 'strength' && ex.compound && i.repMin === 6) { i.repMin = 4; i.repMax = 6; i.rest = Math.max(i.rest, 180); i.rir = Math.max(i.rir, 1); }
  }
  if (s?.equipment === 'dumbbells') for (const d of days) { // swaps can collide, so keep the first of each
    const seen = new Set<string>(); d.items = d.items.filter((i) => !seen.has(i.exId) && seen.add(i.exId));
    if (d.items.length) d.items[d.items.length - 1].link = false;
  }
  return { id: uid(), name: t.name, about: t.about, capMin, days, createdAt: Date.now() };
}
