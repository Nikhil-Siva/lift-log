import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowUp, Check, Copy, Link2, Moon, MoreHorizontal, Plus, Trash2, Unlink2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { activeProgram, exercise, getState, patch, remove, save, setSettings, toast, useStore } from '../lib/store';
import { dayMinutes, groups, liftMinutes, programVolume } from '../lib/engine';
import { MUSCLES } from '../lib/exercises';
import { plural, scheme, TECH } from '../lib/format';
import { buildProgram, DAY_NAMES, TEMPLATES, uid } from '../lib/templates';
import type { Day, Muscle, PlanItem, Program, Technique } from '../lib/types';
import { VolumeBars } from '../ui/charts';
import { Confirm, Pick, Sheet, Stepper, Switch } from '../ui/kit';
import { keepNow } from '../lib/flex';
import { KeepCard, KeepSheet } from './Flex';
import { ExerciseSheet, Picker, ResearchSheet } from './Library';

const copyDay = (d: Day): Day => ({ ...d, id: uid(), items: d.items.map((i) => ({ ...i, id: uid() })) });
export function Plan() {
  const s = useStore((x) => x), p = activeProgram(s), [day, setDay] = useState<number | null>(() => getState().planDay ?? null), [pick, setPick] = useState(false), [opts, setOpts] = useState(false), [why, setWhy] = useState(false), [quiet, setQuiet] = useState(false), k = keepNow(s.settings.keeps, Date.now());
  useEffect(() => { patch({ planDay: null }); }, []);
  if (!p) return <div className="col gap20"><h1>Plan</h1><Templates onDone={() => {}} /></div>;
  const put = (f: Partial<Program>) => save('program', { ...p, ...f });
  if (day != null && p.days[day]) return <DayEditor p={p} n={day} back={() => { setDay(null); window.scrollTo(0, 0); }} put={put} />;
  const vol = programVolume(p, exercise), low = (['chest', 'lats', 'side_delts', 'biceps', 'triceps', 'quads', 'hamstrings'] as Muscle[]).filter((m) => (vol[m] ?? 0) < 4), train = p.days.filter((d) => !d.rest && d.items.length);
  return <div className="col gap20">
    <div className="row between"><div><p className="dim">Your split</p><h1>{p.name}</h1></div><button className="round" aria-label="Program options" onClick={() => setOpts(true)}><MoreHorizontal size={20} /></button></div>
    <div className="row wrap"><button className="btn small" onClick={() => setPick(true)}><ArrowLeftRight size={16} />Change program</button><button className="btn ghost small" onClick={() => setWhy(true)}>Why this works</button>{!k && <button className="btn ghost small" onClick={() => setQuiet(true)}>Keep Mode</button>}</div>
    {k && <><KeepCard k={k} now={Date.now()} change={() => setQuiet(true)} /><p className="sm dim">Your full plan is below, unchanged. It comes back when Keep Mode ends.</p></>}
    <div className="days">{p.days.map((d, i) => { const r = d.rest || !d.items.length, m = dayMinutes(d); return <button className={`daycard ${r ? 'rest' : ''}`} key={d.id} onClick={() => setDay(i)}><span className="d">{DAY_NAMES[i].slice(0, 3)}</span><span><h3>{r ? (d.rest ? 'Rest' : `${d.name}: empty`) : d.name}</h3>{!r && <span className="sm dim">{plural(d.items.length, 'exercise')}, {d.items.reduce((a, x) => a + x.sets, 0)} hard sets</span>}</span>{r ? <Moon size={18} opacity={.5} /> : <span className="num" style={m > p.capMin ? { color: 'var(--mag)', fontWeight: 600 } : undefined}>{m} min</span>}</button>; })}</div>
    <section className="card"><h2>Weekly sets per muscle</h2><p className="sm dim" style={{ margin: '6px 0 14px' }}>{train.length ? `${plural(train.length, 'session')} a week. ` : ''}{low.length && train.length ? `Below the floor: ${low.map((m) => MUSCLES[m].toLowerCase()).join(', ')}. They’ll grow more slowly.` : train.length ? 'Every main muscle gets enough work.' : 'Add exercises to see your balance.'}</p><VolumeBars v={vol} /></section>
    {pick && <Sheet title="Programs" onClose={() => setPick(false)}><Templates onDone={() => setPick(false)} /></Sheet>}{opts && <Options p={p} put={put} onClose={() => setOpts(false)} />}{quiet && <KeepSheet keep={k} now={Date.now()} onClose={() => setQuiet(false)} />}{why && <ResearchSheet onClose={() => setWhy(false)} />}
  </div>;
}
function Templates({ onDone }: { onDone: () => void }) {
  const s = useStore((x) => x), act = activeProgram(s), use = (id: string) => { const q = buildProgram(id, s.settings, act?.capMin ?? 90); save('program', q); setSettings({ activeProgramId: q.id }); toast(`${q.name} is now your program.`); onDone(); };
  return <div className="col gap20">{s.programs.length > 0 && <div className="col"><h3>Yours</h3>{s.programs.map((p) => <button key={p.id} className="opt" aria-checked={act?.id === p.id} role="radio" onClick={() => { setSettings({ activeProgramId: p.id }); onDone(); }}><span className="row between"><b style={{ fontWeight: 500 }}>{p.name}</b>{act?.id === p.id && <Check size={18} />}</span><span className="sm dim">{plural(p.days.filter((d) => !d.rest && d.items.length).length, 'day')} a week</span></button>)}</div>}
    <div className="col"><h3>Start from a template</h3>{TEMPLATES.map((t) => <button key={t.id} className="opt" onClick={() => use(t.id)}><b style={{ fontWeight: 500 }}>{t.name}{t.days ? `, ${t.days} days` : ''}</b><span className="sm dim">{t.about}</span></button>)}</div></div>;
}
function Options({ p, put, onClose }: { p: Program; put: (f: Partial<Program>) => void; onClose: () => void }) {
  const [del, setDel] = useState(false), [code, setCode] = useState(''), [err, setErr] = useState('');
  const share = async () => { const t = JSON.stringify({ liftlog: 1, name: p.name, about: p.about, capMin: p.capMin, days: p.days }); try { await navigator.clipboard.writeText(t); toast('Program copied. Send it to a friend to paste here.'); onClose(); } catch { setCode(t); setErr('Copy this text by hand.'); } };
  const load = () => { const q = parseProgram(code); if (!q) return setErr('That text isn’t a valid program. Copy all of it and try again.'); save('program', q); setSettings({ activeProgramId: q.id }); toast(`${q.name} imported.`); onClose(); };
  if (del) return <Confirm title={`Delete ${p.name}?`} text="Your workout history stays. Only the plan is removed." yes="Delete program" danger onClose={() => setDel(false)} onYes={() => { remove('program', p.id); onClose(); toast('Program deleted.', () => { save('program', p); setSettings({ activeProgramId: p.id }); }); }} />;
  return <Sheet title="Program options" onClose={onClose}><div className="col gap20"><label className="field">Name<input id="pname" value={p.name} maxLength={50} onChange={(e) => put({ name: e.target.value })} /></label><Stepper label="Time limit per session" value={p.capMin} set={(capMin) => put({ capMin })} min={20} max={180} by={5} fmt={(n) => `${n} min`} />
    <div className="list"><button className="lrow" onClick={() => { const q = { ...p, id: uid(), name: p.name + ' copy', createdAt: Date.now(), days: p.days.map(copyDay) }; save('program', q); setSettings({ activeProgramId: q.id }); onClose(); toast('Copied. You’re editing the copy.'); }}><Copy size={19} />Duplicate</button><button className="lrow" onClick={share}><Link2 size={19} />Copy to share</button><button className="lrow" style={{ color: '#c0384f' }} onClick={() => setDel(true)}><Trash2 size={19} />Delete</button></div>
    <label className="field">Paste a shared program<textarea id="pcode" rows={3} value={code} onChange={(e) => { setCode(e.target.value); setErr(''); }} /></label>{err && <p role="alert">{err}</p>}<button className="btn ghost" disabled={!code.trim()} onClick={load}>Import</button></div></Sheet>;
}
/** Rebuilds an imported program field by field, so pasted text can never inject bad data. */
export function parseProgram(text: string): Program | null {
  try {
    const j = JSON.parse(text), int = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : d), str = (v: unknown, n: number) => String(v ?? '').slice(0, n);
    if (!j || j.liftlog !== 1 || !Array.isArray(j.days) || j.days.length !== 7) return null;
    return { id: uid(), name: str(j.name, 50) || 'Imported program', about: str(j.about, 200) || undefined, capMin: int(j.capMin, 20, 180, 90), createdAt: Date.now(), days: j.days.map((d: Record<string, unknown>): Day => {
      const items = (Array.isArray(d.items) ? d.items : []).slice(0, 30).filter((i) => typeof i?.exId === 'string' && exercise(i.exId)).map((i): PlanItem => { const lo = int(i.repMin, 1, 100, 8); return { id: uid(), exId: i.exId, warmups: int(i.warmups, 0, 6, 1), sets: int(i.sets, 1, 12, 2), repMin: lo, repMax: Math.max(lo, int(i.repMax, 1, 100, 12)), rir: int(i.rir, 0, 5, 0), rest: int(i.rest, 0, 600, 90), technique: (['drop', 'restpause'].includes(i.technique) ? i.technique : 'none') as Technique, link: !!i.link }; });
      return { id: uid(), name: str(d.name, 40) || 'Workout', rest: !!d.rest, cardioMin: int(d.cardioMin, 0, 120, 0), items }; }) };
  } catch { return null; }
}
function DayEditor({ p, n, back, put }: { p: Program; n: number; back: () => void; put: (f: Partial<Program>) => void }) {
  const d = p.days[n], [pick, setPick] = useState<string | 'add' | null>(null), [open, setOpen] = useState<string | null>(null), [info, setInfo] = useState<string | null>(null), [move, setMove] = useState(false);
  const day = (f: Partial<Day>) => put({ days: p.days.map((x, i) => (i === n ? { ...x, ...f } : x)) }), items = (it: PlanItem[]) => day({ items: it.map((x, i) => (i === it.length - 1 ? { ...x, link: false } : x)) }), upd = (id: string, f: Partial<PlanItem>) => items(d.items.map((x) => (x.id === id ? { ...x, ...f } : x)));
  const shift = (i: number, by: number) => { const a = [...d.items], [x] = a.splice(i, 1); a.splice(i + by, 0, x); items(a); };
  const total = dayMinutes(d), lift = liftMinutes(d), over = total - p.capMin, scale = Math.max(p.capMin, total) * 1.05, letters = new Map<string, string>(); let g = 0;
  groups(d.items).forEach((x) => { g++; x.forEach((i, k) => letters.set(i.id, x.length > 1 ? `${g}${'ABCDEF'[k]}` : `${g}`)); });
  return <div className="col gap20">
    <div className="row between"><button className="btn ghost small" onClick={back}><ArrowLeft size={16} />Week</button><button className="btn ghost small" onClick={() => setMove(true)}><ArrowLeftRight size={16} />Move day</button></div>
    <div><p className="dim">{DAY_NAMES[n]}</p>{d.rest ? <h1>Rest day</h1> : <input id="dname" className="disp" aria-label="Workout name" value={d.name} maxLength={40} onChange={(e) => day({ name: e.target.value })} style={{ width: '100%', border: 0, borderBottom: '1px solid var(--line)', background: 'none', fontSize: 'clamp(22px,4.4vw,32px)', letterSpacing: '-.02em', padding: '0 0 4px', borderRadius: 0 }} />}</div>
    <div className="card row between"><span>Rest day</span><Switch label="Rest day" on={d.rest} set={(rest) => day({ rest, name: !rest && d.name === 'Rest' ? 'Workout' : d.name })} /></div>
    {!d.rest && <><section className="card budget" aria-label="Time budget"><div className="row between"><h3>About {total} min</h3><span className="sm dim">limit {p.capMin}</span></div><div className="track"><i style={{ width: `${(lift / scale) * 100}%` }} /><i style={{ left: `${(lift / scale) * 100}%`, width: `${(d.cardioMin / scale) * 100}%`, }} /><u style={{ left: `${(p.capMin / scale) * 100}%` }} /></div><p className="sm dim">{lift} lifting, {d.cardioMin} cardio after. {over > 0 ? `${over} min over your limit. Cut a set, a rest or an exercise.` : `${-over} min spare.`}</p><Stepper label="Cardio after lifting" value={d.cardioMin} set={(cardioMin) => day({ cardioMin })} max={120} by={5} fmt={(x) => `${x} min`} /></section>
      <div className="col">{d.items.map((i, k) => { const e = exercise(i.exId), on = open === i.id; return <div key={i.id} className="col"><div className="edit">
        <button className="row" aria-expanded={on} onClick={() => setOpen(on ? null : i.id)}><span className="round sm">{letters.get(i.id)}</span><span className="grow"><h3>{e?.name ?? 'Removed exercise'}</h3><span className="sm dim">{i.warmups ? `${plural(i.warmups, 'warm-up')}, ` : ''}{scheme(i)}<br />{i.rir ? `Stop with ${i.rir} left` : 'To failure'}, rest {i.rest}s</span></span><span className="sm" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{on ? 'Close' : 'Edit'}</span></button>
        {on && <><div className="g"><Stepper label="Warm-up sets" value={i.warmups} set={(warmups) => upd(i.id, { warmups })} max={6} /><Stepper label="Working sets" value={i.sets} set={(sets) => upd(i.id, { sets })} min={1} max={12} /><Stepper label="Reps from" value={i.repMin} set={(repMin) => upd(i.id, { repMin, repMax: Math.max(repMin, i.repMax) })} min={1} max={100} /><Stepper label="Reps to" value={i.repMax} set={(repMax) => upd(i.id, { repMax, repMin: Math.min(repMax, i.repMin) })} min={1} max={100} /><Stepper label="Reps left in tank" value={i.rir} set={(rir) => upd(i.id, { rir })} max={5} fmt={(x) => (x ? String(x) : 'Failure')} /><Stepper label="Rest" value={i.rest} set={(rest) => upd(i.id, { rest })} max={600} by={15} fmt={(x) => `${x}s`} /></div>
          <label className="field">Finisher on the last set<Pick value={i.technique} onChange={(ev) => upd(i.id, { technique: ev.target.value as Technique })}>{Object.entries(TECH).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</Pick></label>
          <div className="acts"><button className="round" aria-label="Move up" disabled={!k} onClick={() => shift(k, -1)}><ArrowUp size={18} /></button><button className="round" aria-label="Move down" disabled={k === d.items.length - 1} onClick={() => shift(k, 1)}><ArrowDown size={18} /></button><button className="chip" onClick={() => setPick(i.id)}><ArrowLeftRight size={15} />Swap</button><button className="chip" onClick={() => setInfo(i.exId)}>Details</button><button className="danger" onClick={() => { const b = d.items; items(d.items.filter((x) => x.id !== i.id)); toast('Exercise removed.', () => items(b)); }}>Remove exercise</button></div></>}
      </div>{k < d.items.length - 1 && <div className="linker"><button aria-pressed={i.link} onClick={() => upd(i.id, { link: !i.link })}>{i.link ? <Link2 size={14} /> : <Unlink2 size={14} />}{i.link ? 'Superset' : 'Pair as superset'}</button></div>}</div>; })}</div>
      <button className="btn full" onClick={() => setPick('add')}><Plus size={18} />Add exercise</button></>}
    {pick && <Picker title={pick === 'add' ? 'Add exercise' : 'Swap exercise'} like={pick === 'add' ? undefined : d.items.find((x) => x.id === pick)?.exId} onClose={() => setPick(null)} onPick={(id) => { if (pick === 'add') { const i: PlanItem = { id: uid(), exId: id, warmups: 1, sets: 2, repMin: 8, repMax: 12, rir: 0, rest: exercise(id)?.compound ? 120 : 75, technique: 'none', link: false }; items([...d.items, i]); setOpen(i.id); } else upd(pick, { exId: id }); setPick(null); }} />}
    {info && <ExerciseSheet id={info} onClose={() => setInfo(null)} />}
    {move && <Sheet title={`Swap ${DAY_NAMES[n]} with`} onClose={() => setMove(false)}><div className="list">{p.days.map((x, i) => i !== n && <button className="lrow" key={x.id} onClick={() => { const a = [...p.days]; [a[n], a[i]] = [a[i], a[n]]; put({ days: a }); setMove(false); back(); toast(`Swapped with ${DAY_NAMES[i]}.`); }}><span className="dim" style={{ width: 96 }}>{DAY_NAMES[i]}</span><span>{x.rest ? 'Rest' : x.name}</span></button>)}</div></Sheet>}
  </div>;
}
