import { BatteryLow, Bandage, BookOpen, BriefcaseBusiness, Check, Clock, ExternalLink, Play, Plane, Shield, Thermometer } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { activeProgram, allExercises, exercise, getState, setSettings, toast, useStore, type State } from '../lib/store';
import { addDays, dayKey, fromKey, liftMinutes, weekStart, weekday } from '../lib/engine';
import { and, daysBetween, decide, dropMove, endKeep, ILLNESS, isRest, keepDay, MAX_KEEP, MIN_DOSE, putKeep, putMove, weekSlots, WHY_KEEP, type Ask, type Ctx } from '../lib/flex';
import { spotName } from '../lib/pain';
import { date, plural } from '../lib/format';
import { DAY_NAMES, uid } from '../lib/templates';
import type { Day, Keep, Program, Session, Source, Why } from '../lib/types';
import { Seg, Sheet } from '../ui/kit';
import { PainSheet } from './Feel';

export const ctx = (s: State, p: Program): Ctx => ({ p, keeps: s.settings.keeps, moves: s.settings.moves, sessions: s.sessions, ex: exercise, all: allExercises() });
const From = ({ s }: { s: Source }) => <a className="sm row gap6 from" href={s.url} target="_blank" rel="noreferrer">{s.label}<ExternalLink size={14} /></a>;
const day = (k: string) => date(fromKey(k), { day: 'numeric', month: 'short' });

/* ---------- Skip or Go ---------- */
/** Moves or skips a workout, with an Undo that puts everything back. */
export function setAside(d: Day, to: number | null, why: Why, now: number) {
  const before = getState().settings.moves; setSettings({ moves: putMove(before, { week: dayKey(weekStart(now)), day: d.id, to, why, at: now }) });
  toast(to == null ? `${d.name} skipped.` : `${d.name} moved to ${DAY_NAMES[to]}.`, () => setSettings({ moves: before }));
}
export function bringBack(d: Day, now: number) { setSettings({ moves: dropMove(getState().settings.moves, dayKey(weekStart(now)), d.id) }); }
const REASONS: [Ask['why'], string, string, ReactNode][] = [['tired', 'Tired', 'Low energy or bad sleep', <BatteryLow key="a" size={22} />], ['time', 'Short on time', 'Can’t fit the whole thing in', <Clock key="b" size={22} />], ['sore', 'Sore', 'Muscles still aching', <Bandage key="c" size={22} />], ['ill', 'Ill', 'Cold, flu, fever or stomach bug', <Thermometer key="d" size={22} />]];
const TITLE = { skip: 'Skip it', short: 'Do the short version', go: 'Go' } as const;
export function SkipSheet({ now, start, keep, onClose }: { now: number; start: (d: Day, part?: Session['part']) => void; keep: () => void; onClose: () => void }) {
  const s = useStore((x) => x), p = activeProgram(s)!, [why, setWhy] = useState<Ask['why'] | null>(null), [pick, setPick] = useState<'skip' | 'short' | 'go' | null>(null), [pain, setPain] = useState(false), c = ctx(s, p), d = weekSlots(c, weekStart(now))[weekday(now)].day;
  if (pain) return <PainSheet onClose={onClose} />;
  if (!why) return <Sheet title="Not feeling it?" onClose={onClose}><div className="col"><p className="dim">Say why, and XRT checks your week before it answers.</p>{REASONS.map(([k, t, about, icon]) => <button key={k} className="opt row" onClick={() => setWhy(k)}>{icon}<span className="grow"><b style={{ fontWeight: 500 }}>{t}</b><br /><span className="sm dim">{about}</span></span></button>)}
    <button className="btn plain" onClick={keep}>It’s more than one day</button></div></Sheet>;
  const a = decide({ ...c, why, pain: s.pain, now }), kind = pick ?? a.kind, own = kind === a.kind, done = (f: () => void) => { f(); onClose(); }, others = (['go', 'short', 'skip'] as const).filter((k) => k !== kind && (k === 'skip' || (why !== 'ill' && (k === 'go' ? a.full : a.short))));
  const run = kind === 'go' ? a.full : a.short, trimmed = run && kind === 'go' && a.left.length > 0;
  return <Sheet title={d.name} onClose={onClose}><div className="col gap20">
    <div className="verdict" role="status"><p className="sm">{own ? 'XRT says' : 'You chose'}</p><p className="disp">{why === 'ill' ? 'Rest' : TITLE[kind]}</p>{own ? <p>{a.reason}</p> : kind === 'skip' ? <p>{a.to != null ? `${DAY_NAMES[a.to]} is free, so it can go there.` : 'That’s your call. One missed day won’t undo your work.'}</p> : <p>{kind === 'go' ? 'The full workout, as planned.' : 'One hard set each, and no cardio.'}</p>}</div>
    {kind === 'skip' ? <>{a.to != null ? <button className="btn cta full" onClick={() => done(() => setAside(d, a.to, why, now))}>Move it to {DAY_NAMES[a.to]}</button> : <button className="btn cta full" onClick={() => done(() => setAside(d, null, why, now))}>{why === 'ill' ? 'Rest today' : 'Skip today'}</button>}
      {why === 'ill' && <><button className="btn ghost full" onClick={() => done(() => pauseIll(now))}>Pause my plan until I’m better</button><p className="sm dim">Come back once any fever has been gone for at least a day, and ease in. See a doctor if you’re getting worse, or have chest pain or trouble breathing.</p><From s={ILLNESS} /></>}</>
      : run && <><div className="list">{run.items.map((i) => <div className="lrow" key={i.id}><span className="grow">{exercise(i.exId)?.name}</span><span className="sm dim">{plural(i.sets, 'hard set')}</span></div>)}</div>{a.left.length > 0 && <p className="sm dim">Left out for your {and([...new Set(a.left.map((l) => spotName(l.log.pain).toLowerCase()))])}: {a.left.map((l) => exercise(l.exId)?.name).join(', ')}.</p>}
        <button className="btn cta full" onClick={() => done(() => start(run, kind === 'short' ? 'short' : trimmed ? 'trim' : undefined))}><Play size={18} fill="currentColor" />Start, about {liftMinutes(run) + run.cardioMin} min</button></>}
    {others.length > 0 && why !== 'ill' && <div className="row wrap"><span className="sm dim">Or</span>{others.map((k) => <button key={k} className="chip" onClick={() => setPick(k)}>{k === 'skip' ? (a.to != null ? `Move it to ${DAY_NAMES[a.to]}` : 'Skip it') : k === 'go' ? 'Full workout' : 'Short version'}</button>)}</div>}
    {why === 'sore' && <button className="btn plain" onClick={() => setPain(true)}>It’s pain, not soreness</button>}
    <button className="btn plain" onClick={() => { setPick(null); setWhy(null); }}>Change my reason</button></div></Sheet>;
}

/* ---------- Keep Mode ---------- */
const swapKeeps = (keeps: Keep[], text: string) => { const before = getState().settings.keeps; setSettings({ keeps }); toast(text, () => setSettings({ keeps: before })); };
const pauseIll = (now: number) => swapKeeps(putKeep(getState().settings.keeps, { id: uid(), why: 'ill', from: dayKey(now), to: null, perWeek: 1, gear: 'gym' }), 'Plan paused. Get well soon.');
export const back = (k: Keep, now: number) => swapKeeps(endKeep(getState().settings.keeps, k.id, now), k.from > dayKey(now) ? 'Keep Mode cancelled.' : 'Welcome back. Your full plan is on again.');
const WHY: [Keep['why'], string, ReactNode][] = [['exams', 'Little time, full head', <BookOpen key="a" size={20} />], ['travel', 'Away from your gym', <Plane key="b" size={20} />], ['busy', 'Work, family or life', <BriefcaseBusiness key="c" size={20} />], ['ill', 'Full pause until you’re better', <Thermometer key="d" size={20} />]];
export function KeepSheet({ keep, now, onClose }: { keep?: Keep | null; now: number; onClose: () => void }) {
  const s = useStore((x) => x), p = activeProgram(s), today = dayKey(now), [k, setK] = useState<Keep>(keep ?? { id: uid(), why: 'exams', from: today, to: dayKey(addDays(now, 13)), perWeek: 1, gear: 'gym' }), ill = k.why === 'ill', began = !!keep && keep.from <= today;
  if (!p) return null; const set = (f: Partial<Keep>) => setK((x) => ({ ...x, ...f })), a = keepDay(p, k, 0, exercise, allExercises()), len = k.to ? daysBetween(k.from, k.to) + 1 : 0, bad = !ill && (!k.to || k.to < k.from || k.to < today || len > MAX_KEEP);
  const why = (w: Keep['why']) => set({ why: w, gear: w === 'travel' ? 'dumbbells' : 'gym', to: w === 'ill' ? null : k.to ?? dayKey(addDays(+fromKey(k.from), 13)) });
  const turnOn = () => { swapKeeps(putKeep(s.settings.keeps, k), keep ? 'Keep Mode updated.' : k.from > today ? `Keep Mode starts on ${day(k.from)}.` : ill ? 'Plan paused. Get well soon.' : 'Keep Mode is on.'); onClose(); };
  return <Sheet title="Keep Mode" onClose={onClose}><div className="col gap20"><p className="dim">For when life gets in the way. Your plan shrinks to the least that protects your progress, and your streak freezes.</p>
    <div className="whys" role="radiogroup" aria-label="Reason">{WHY.map(([w, about, icon]) => <button key={w} className="opt" role="radio" aria-checked={k.why === w} onClick={() => why(w)}>{icon}<span>{WHY_KEEP[w]}</span><span className="sm dim">{about}</span></button>)}</div>
    {ill ? <p>Nothing is planned until you say you’re better.</p> : <><div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}><label className="field">First day<input id="kfrom" type="date" min={began ? keep!.from : today} disabled={began} value={k.from} onChange={(e) => e.target.value && set({ from: e.target.value })} /></label><label className="field">Last day<input id="kto" type="date" min={k.from > today ? k.from : today} value={k.to ?? ''} onChange={(e) => e.target.value && set({ to: e.target.value })} /></label></div>
      {bad && <p role="alert">{len > MAX_KEEP ? 'Keep Mode can last up to 32 weeks. After that, a smaller regular plan suits you better.' : 'The last day has to come after the first.'}</p>}
      {k.why === 'travel' && <div className="col gap6"><h3>What will you have?</h3><Seg label="Equipment" value={k.gear} set={(gear) => set({ gear })} options={[['dumbbells', 'Dumbbells'], ['none', 'Nothing'], ['gym', 'A gym']]} /></div>}
      <div className="col gap6"><h3>Workouts a week</h3><Seg label="Workouts a week" value={String(k.perWeek) as '1' | '2'} set={(v) => set({ perWeek: v === '2' ? 2 : 1 })} options={[['1', 'One'], ['2', 'Two']]} /><p className="sm dim">One was enough to keep strength and muscle in younger adults. Older adults may need two.</p></div>
      {!bad && len < 4 ? <p>That’s short enough to just rest. No workout is needed, and your streak stays frozen.</p> : isRest(a) ? <p>Your plan has no exercises to build this from yet.</p> : <div className="col gap6"><h3>{a.name}, about {liftMinutes(a)} min</h3><div className="list">{a.items.map((i) => <div className="lrow" key={i.id}><span className="grow">{exercise(i.exId)?.name}</span><span className="sm dim">1 hard set</span></div>)}</div><p className="sm dim">{k.gear === 'none' ? 'With no weights, take each set close to the last rep you can do. Pull-ups need a bar.' : k.gear === 'dumbbells' ? 'Go as heavy as the dumbbells allow. Heavy sets are what make so little work enough.' : 'Keep your usual weights. That’s what makes so little work enough.'}</p></div>}</>}
    <From s={ill ? ILLNESS : MIN_DOSE} /><button className="btn cta full" disabled={bad} onClick={turnOn}>{keep ? 'Save changes' : ill ? 'Pause my plan' : 'Turn on Keep Mode'}</button>{keep && <button className="btn plain" onClick={() => { back(keep, now); onClose(); }}>{keep.from > today ? 'Cancel it' : 'Turn it off'}</button>}</div></Sheet>;
}
export function KeepCard({ k, now, change }: { k: Keep; now: number; change: () => void }) {
  const later = k.from > dayKey(now), ill = k.why === 'ill';
  return <section className="card" aria-label="Keep Mode"><div className="row"><Shield size={22} aria-hidden /><div className="grow"><h2>{ill ? 'Plan paused' : `Keep Mode, ${WHY_KEEP[k.why].toLowerCase()}`}</h2><p className="sm dim">{later ? `Starts ${day(k.from)}, ends ${day(k.to!)}` : k.to ? `Until ${day(k.to)}. Your streak is frozen.` : 'Your streak is frozen.'}</p></div></div>
    <div className="row wrap" style={{ marginTop: 12 }}>{!later && <button className="btn small" onClick={() => back(k, now)}><Check size={16} />{ill ? 'I’m better' : 'I’m back'}</button>}{!ill && <button className="btn ghost small" onClick={change}>Change</button>}</div></section>;
}
