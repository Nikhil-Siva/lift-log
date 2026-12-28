import { ExternalLink, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { allExercises, exercise, remove, save, toast, useStore } from '../lib/store';
import { bestE1rm, exerciseHistory, topKg, workSets } from '../lib/engine';
import { EQUIPMENT, GRADES, MUSCLES, RESEARCH } from '../lib/exercises';
import { date, toUnit, useUnits } from '../lib/format';
import { uid } from '../lib/templates';
import type { Equipment, Exercise, Grade, Muscle } from '../lib/types';
import { Body } from '../ui/Body';
import { LineChart } from '../ui/charts';
import { Pick, Sheet } from '../ui/kit';

const GROUPS: [string, string, Muscle[]][] = [['all', 'All', []], ['chest', 'Chest', ['chest']], ['back', 'Back', ['lats', 'upper_back', 'traps', 'lower_back']], ['delts', 'Shoulders', ['front_delts', 'side_delts', 'rear_delts']], ['biceps', 'Biceps', ['biceps']], ['triceps', 'Triceps', ['triceps']], ['forearms', 'Forearms', ['forearms']], ['abs', 'Abs', ['abs']], ['legs', 'Legs', ['quads', 'hamstrings', 'glutes', 'calves', 'adductors']]];
const BRIEF: Record<Grade, string> = { direct: 'Study', indirect: 'Indirect', coach: 'Coach' };
export function GradeTag({ g, brief }: { g?: Grade; brief?: boolean }) { return g ? <span className={`tag ${g}`} title={GRADES[g].label}><i />{brief ? BRIEF[g] : GRADES[g].label}</span> : null; }

function List({ onPick, like }: { onPick: (id: string) => void; like?: string }) {
  const custom = useStore((s) => s.custom), used = useStore((s) => s.sessions), src = like ? exercise(like) : undefined;
  const [q, setQ] = useState(''), [g, setG] = useState(src ? GROUPS.find((x) => x[2].includes(src.primary[0]))?.[0] ?? 'all' : 'all'), [eq, setEq] = useState<Equipment | ''>(''), [only, setOnly] = useState(false), [n, setN] = useState(40), [make, setMake] = useState(false);
  const freq = useMemo(() => { const m = new Map<string, number>(); used.forEach((s) => s.entries.forEach((e) => m.set(e.exId, (m.get(e.exId) ?? 0) + 1))); return m; }, [used]);
  const found = useMemo(() => {
    const words = q.toLowerCase().split(/[\s-]+/).filter(Boolean), ms = GROUPS.find((x) => x[0] === g)![2];
    const hit = allExercises().filter((e) => (!ms.length || e.primary.some((m) => ms.includes(m))) && (!eq || e.equipment === eq) && (!only || e.sources?.length) && e.id !== like && words.every((w) => (e.name + ' ' + e.primary.map((m) => MUSCLES[m]).join(' ') + ' ' + EQUIPMENT[e.equipment]).toLowerCase().includes(w)));
    const score = (e: Exercise) => (src && e.primary[0] === src.primary[0] ? 40 : 0) + (src?.alt === e.id ? 100 : 0) + (e.custom ? 30 : 0) + (e.sources?.length ? 20 : 0) + Math.min(15, freq.get(e.id) ?? 0) + (words.length && e.name.toLowerCase().startsWith(words[0]) ? 5 : 0);
    return hit.map((e, i) => ({ e, i, s: score(e) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.e);
  }, [q, g, eq, only, custom, freq, like]);
  return <div className="col"><div className="search"><Search size={19} /><input type="search" aria-label="Search exercises" placeholder="Search exercises" value={q} onChange={(e) => { setQ(e.target.value); setN(40); }} /></div>
    <div className="scroll" role="group" aria-label="Muscle">{GROUPS.map(([k, t]) => <button key={k} className="chip" aria-pressed={g === k} onClick={() => { setG(k); setN(40); }}>{t}</button>)}</div>
    <div className="scroll"><button className="chip" aria-pressed={only} onClick={() => setOnly(!only)}>With sources</button><Pick className="chip" aria-label="Equipment" value={eq} onChange={(e) => setEq(e.target.value as Equipment | '')}><option value="">Any equipment</option>{Object.entries(EQUIPMENT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Pick><button className="chip" onClick={() => setMake(true)}><Plus size={15} />Create</button></div>
    <p className="sm dim">{found.length} exercises</p>
    <div className="list card" style={{ paddingBlock: 4 }}>{found.slice(0, n).map((e) => <button className="lrow" key={e.id} onClick={() => onPick(e.id)}><span className="grow"><h3>{e.name}</h3><span className="sm dim">{e.primary.map((m) => MUSCLES[m]).join(', ')} · {EQUIPMENT[e.equipment]}</span></span>{e.custom ? <span className="tag">Yours</span> : <GradeTag g={e.grade} brief />}</button>)}</div>
    {!found.length && <div className="card empty"><p>Nothing matches. Clear a filter or create your own.</p></div>}{found.length > n && <button className="btn ghost" onClick={() => setN(n + 60)}>Show more</button>}
    {make && <CustomSheet name={q} onClose={() => setMake(false)} onDone={(id) => { setMake(false); onPick(id); }} />}</div>;
}
export const Picker = ({ title, onPick, onClose, like }: { title: string; onPick: (id: string) => void; onClose: () => void; like?: string }) => <Sheet title={title} onClose={onClose}><List onPick={onPick} like={like} /></Sheet>;
export function Library() {
  const [open, setOpen] = useState<string | null>(null), [why, setWhy] = useState(false);
  return <div className="col gap20"><div className="row between"><h1>Exercises</h1><button className="btn ghost small" onClick={() => setWhy(true)}>The research</button></div><List onPick={setOpen} />{open && <ExerciseSheet id={open} onClose={() => setOpen(null)} />}{why && <ResearchSheet onClose={() => setWhy(false)} />}</div>;
}
export function ResearchSheet({ onClose }: { onClose: () => void }) {
  return <Sheet title="The research behind the plan" onClose={onClose}><div className="list">{RESEARCH.map((r) => <div key={r.claim} style={{ padding: '14px 0' }} className="col gap6"><h3>{r.claim}</h3><p className="dim">{r.detail}</p><a className="sm row gap6" href={r.source.url} target="_blank" rel="noreferrer">{r.source.label}<ExternalLink size={14} /></a></div>)}<div style={{ padding: '14px 0' }} className="col">{(Object.keys(GRADES) as Grade[]).map((g) => <p key={g} className="sm"><GradeTag g={g} /> <span className="dim">{GRADES[g].about}</span></p>)}<p className="sm dim">General training information, not medical advice. Stop if something hurts.</p></div></div></Sheet>;
}
export function ExerciseSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const e = exercise(id), sessions = useStore((s) => s.sessions), fig = useStore((s) => s.settings.figure), { w, u, big } = useUnits(), h = useMemo(() => exerciseHistory(sessions, id), [sessions, id]), [edit, setEdit] = useState(false);
  if (!e) return <Sheet title="Exercise removed" onClose={onClose}><p className="dim">This custom exercise was deleted. Your logged sets are still saved.</p></Sheet>;
  const pts = h.filter((x) => bestE1rm(x.entry) > 0).map((x) => ({ t: x.at, v: Math.round(toUnit(bestE1rm(x.entry), u)), note: workSets(x.entry).map((s) => `${toUnit(s.kg ?? 0, u)}×${s.reps}`).join(' ') }));
  return <Sheet title={e.name} onClose={onClose}><div className="col gap20">
    <div className="bodies stage"><Body side="front" primary={e.primary} secondary={e.secondary} figure={fig} label={`Front: works ${e.primary.map((m) => MUSCLES[m]).join(', ')}`} /><Body side="back" primary={e.primary} secondary={e.secondary} figure={fig} /></div>
    <div className="row wrap gap6"><GradeTag g={e.grade} />{e.primary.map((m) => <span className="tag" key={m}>{MUSCLES[m]}</span>)}<span className="tag">{EQUIPMENT[e.equipment]}</span></div>
    {e.why && <div className="col gap6"><h3>Why it’s here</h3><p>{e.why}</p>{e.sources?.map((s) => <a key={s.url} className="sm row gap6" href={s.url} target="_blank" rel="noreferrer">{s.label}<ExternalLink size={14} /></a>)}</div>}
    {!!e.cues?.length && <div className="col gap6"><h3>How to do it</h3><ul className="list">{e.cues.map((c) => <li key={c} style={{ padding: '9px 0' }}>{c}</li>)}</ul></div>}
    {!e.sources && !e.custom && <p className="sm dim">From an open exercise list. No evidence review yet for this one.</p>}
    <div className="col"><h3>Your history</h3>{h.length ? <><div className="stats"><div className="stat"><b>{w(Math.max(...h.map((x) => topKg(x.entry))))}</b><span>heaviest</span></div><div className="stat"><b>{big(Math.max(...h.map((x) => bestE1rm(x.entry))))}</b><span>est. max, {u}</span></div><div className="stat"><b>{h.length}</b><span>sessions</span></div></div>{pts.length > 1 && <><p className="sm dim">Estimated one-rep max, {u}</p><LineChart data={pts} unit={u} label={`Estimated max for ${e.name}`} /></>}
      <table><thead><tr><th>Date</th><th>Sets</th></tr></thead><tbody>{[...h].reverse().slice(0, 8).map((x) => <tr key={x.entry.id}><td>{date(x.at, { day: 'numeric', month: 'short' })}</td><td>{workSets(x.entry).map((s) => `${toUnit(s.kg ?? 0, u)} × ${s.reps}`).join(', ')}</td></tr>)}</tbody></table></> : <p className="dim">Log it once and your progress shows here.</p>}</div>
    {e.custom && <div className="row"><button className="btn ghost grow" onClick={() => setEdit(true)}>Edit</button><button className="btn danger grow" onClick={() => { remove('exercise', e.id); onClose(); toast('Exercise deleted.', () => save('exercise', e)); }}>Delete</button></div>}
    {edit && <CustomSheet from={e} onClose={() => setEdit(false)} onDone={() => setEdit(false)} />}</div></Sheet>;
}
function CustomSheet({ from, name = '', onClose, onDone }: { from?: Exercise; name?: string; onClose: () => void; onDone: (id: string) => void }) {
  const [n, setN] = useState(from?.name ?? name), [p, setP] = useState<Muscle[]>(from?.primary ?? []), [s, setS] = useState<Muscle[]>(from?.secondary ?? []), [eq, setEq] = useState<Equipment>(from?.equipment ?? 'machine'), [c, setC] = useState(from?.cues?.join('\n') ?? '');
  const flip = (m: Muscle) => (p.includes(m) ? (setP(p.filter((x) => x !== m)), setS([...s, m])) : s.includes(m) ? setS(s.filter((x) => x !== m)) : setP([...p, m]));
  return <Sheet title={from ? 'Edit exercise' : 'New exercise'} onClose={onClose}><form className="col gap20" onSubmit={(e) => { e.preventDefault(); const id = from?.id ?? 'c-' + uid(); save('exercise', { id, name: n.trim(), primary: p, secondary: s, equipment: eq, compound: p.length + s.length > 1, cues: c.split('\n').map((x) => x.trim()).filter(Boolean), custom: true } satisfies Exercise); onDone(id); }}>
    <label className="field">Name<input id="cxname" value={n} maxLength={60} onChange={(e) => setN(e.target.value)} required /></label><label className="field">Equipment<Pick id="cxeq" value={eq} onChange={(e) => setEq(e.target.value as Equipment)}>{Object.entries(EQUIPMENT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Pick></label>
    <div className="col gap6"><p className="sm dim">Muscles. Tap once for main, twice for assisting.</p><div className="row wrap gap6">{(Object.keys(MUSCLES) as Muscle[]).map((m) => <button type="button" key={m} className="chip" aria-pressed={p.includes(m)} style={s.includes(m) ? { borderColor: 'var(--mag)' } : undefined} onClick={() => flip(m)}>{MUSCLES[m]}{s.includes(m) ? ' (assist)' : ''}</button>)}</div></div>
    <label className="field">Cues, one per line<textarea id="cxcues" rows={3} maxLength={600} value={c} onChange={(e) => setC(e.target.value)} /></label><button className="btn full" disabled={!n.trim() || !p.length}>Save exercise</button></form></Sheet>;
}
