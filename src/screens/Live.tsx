import { Activity, ArrowLeftRight, Bandage, Check, Lightbulb, ChevronDown, Circle, MoreHorizontal, Pause, Play, Plus, SkipForward, Trash2, Minus, Calculator, Pencil } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { exercise, getState, patch, save, setLive, setRest, toast, useStore } from '../lib/store';
import { carry, findPRs, lastEntry, makeEntry, nextStep, plates, queue, suggest, tonnage, workSets } from '../lib/engine';
import { clock, fromUnit, plural, range, toUnit, useUnits } from '../lib/format';
import { finished, shouldAsk, tip } from '../lib/felt';
import { warnFor } from '../lib/pain';
import { uid } from '../lib/templates';
import type { Cardio, Entry, LoggedSet, Session } from '../lib/types';
import { Confirm, NumInput, Sheet, Switch, useNow } from '../ui/kit';
import { FeltBox, FeltSheet, hurtLine, PainSheet } from './Feel';
import { ExerciseSheet, Picker } from './Library';

let ctx: AudioContext | null = null;
const wake = () => { try { ctx ??= new AudioContext(); ctx.resume(); } catch { /* no audio */ } };
function beep() { try { navigator.vibrate?.([180, 90, 180]); } catch { /* unsupported */ } if (!getState().settings.sound || !ctx) return; [0, 0.18, 0.36].forEach((d, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(); o.frequency.value = i === 2 ? 990 : 660; g.gain.setValueAtTime(0.0001, ctx!.currentTime + d); g.gain.exponentialRampToValueAtTime(0.25, ctx!.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx!.currentTime + d + 0.16); o.connect(g).connect(ctx!.destination); o.start(ctx!.currentTime + d); o.stop(ctx!.currentTime + d + 0.17); }); }
const KIND = { warmup: 'Warm-up', work: 'Working set', drop: 'Drop set', restpause: 'Rest-pause' } as const;

const short = (n = 'Exercise') => { const t = n.split(' ').slice(-2).join(' '); return t[0].toUpperCase() + t.slice(1); };
const tap = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };

export function Live() {
  const live = useStore((s) => s.live); if (!live) return <div className="live"><div className="card empty span"><h2>No workout running</h2><a className="btn" href="#today">Go to today</a></div></div>;
  return <Running s={live} />;
}
function Running({ s }: { s: Session }) {
  const { settings, sessions, pain } = useStore((x) => x), { w, show, u } = useUnits(), now = useNow();
  const [focus, setFocus] = useState<{ entry: number; set: number } | null>(null), [cardio, setCardio] = useState(false), [ask, setAsk] = useState(false), [menu, setMenu] = useState<number | null>(null), [swap, setSwap] = useState<number | 'add' | null>(null), [info, setInfo] = useState<string | null>(null), [calc, setCalc] = useState(false), [beat, setBeat] = useState(0);
  /** Felt It: ready is false between the two halves of a superset. shown is the answer on screen. */
  const [ready, setReady] = useState(true), [shown, setShown] = useState<string | null>(null), [hurts, setHurts] = useState<number | null>(null), [feel, setFeel] = useState<number | null>(null), resting = useStore((x) => !!x.rest);
  const q = useMemo(() => queue(s), [s]), nxt = nextStep(s), fEntry = focus && s.entries[focus.entry]?.sets[focus.set] ? focus : null, at = fEntry ?? nxt, showCardio = cardio || !at;
  const cur = at ? s.entries[at.entry] : null, set = cur && at ? cur.sets[at.set] : null, ex = cur ? exercise(cur.exId) : undefined, last = useMemo(() => (cur ? lastEntry(sessions, cur.exId) : null), [cur?.exId, sessions]);
  const up = (f: (d: Session) => Session) => { const l = getState().live; if (l) setLive(f(l)); };
  const edit = (ei: number, f: (e: Entry) => Entry) => up((d) => ({ ...d, entries: d.entries.map((e, i) => (i === ei ? f(e) : e)) }));
  const editSet = (ei: number, si: number, p: Partial<LoggedSet>) => edit(ei, (e) => ({ ...e, sets: e.sets.map((x, i) => (i === si ? { ...x, ...p } : x)) }));
  useEffect(() => { let l: { release(): Promise<void> } | null = null, off = false; const get = () => (navigator as unknown as { wakeLock?: { request(t: string): Promise<typeof l> } }).wakeLock?.request('screen').then((x) => { if (off) x?.release(); else l = x; }).catch(() => {}); get(); const v = () => document.visibilityState === 'visible' && get(); document.addEventListener('visibilitychange', v); return () => { off = true; l?.release().catch(() => {}); document.removeEventListener('visibilitychange', v); }; }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [at?.entry]);

  const elapsed = now - s.startedAt, liftBudget = (s.capMin - s.cardioTarget) * 60000, late = !showCardio && elapsed > liftBudget && s.cardioTarget > 0;
  const gids = [...new Set(s.entries.map((e) => e.group))], group = cur ? s.entries.map((e, i) => ({ e, i })).filter((x) => x.e.group === cur.group) : [];
  const left = s.entries.reduce((a, e) => a + e.sets.filter((x) => x.kind === 'work' && !x.done && !x.skipped).length, 0);

  const asking = settings.askFelt ? s.entries.filter((e) => !e.felt && finished(e) && shouldAsk(exercise(e.exId), sessions)) : [];
  const box = s.entries.find((e) => e.id === shown) ?? (ready ? asking[0] : undefined), boxAt = box ? s.entries.indexOf(box) : -1;
  const pass = (ids: string[]) => up((d) => ({ ...d, entries: d.entries.map((e) => (ids.includes(e.id) && !e.felt ? { ...e, felt: { at: Date.now(), place: null, ok: false } } : e)) }));
  const trick = cur ? (cur.felt?.fix ? { kind: 'try' as const, text: cur.felt.fix } : tip(sessions, cur.exId)) : null, sore = warnFor(ex, pain, now);
  const swapTo = (i: number, id: string) => { // keeps what is already logged, and gives the rest of the sets to the new exercise
    const e = s.entries[i], x = exercise(id), old = lastEntry(sessions, id)?.entry, rest = e.sets.filter((y) => y.kind === 'work' && !y.done && !y.skipped).length, logged = e.sets.some((y) => y.done);
    const n = makeEntry({ ...e.plan, id: logged ? uid() : e.plan.id, exId: id, sets: Math.max(1, rest), warmups: Math.max(1, e.plan.warmups), technique: 'none' }, e.group, x, old, settings.step);
    up((d) => ({ ...d, entries: d.entries.flatMap((y, j) => (j !== i ? [y] : logged ? [{ ...y, sets: y.sets.filter((z) => z.done) }, n] : [n])) })); setFocus(null); toast(`Switched to ${x?.name}.`);
  };
  const log = () => {
    if (!at || !set || !cur) return; wake();
    if (set.reps == null || set.reps <= 0) return toast('Add your reps first.');
    if (set.kg == null) return toast('Add a weight. Use 0 for bodyweight.');
    if (!set.done) { if (ready && !shown) pass(asking.map((e) => e.id)); setShown(null); setFeel(null); }
    const was = set.done, step = q.find((x) => x.entry === at.entry && x.set === at.set);
    edit(at.entry, (e) => { const n = { ...e, sets: e.sets.map((x, j) => (j === at.set ? { ...x, done: true, skipped: false, at: x.at ?? Date.now(), rir: x.kind === 'work' ? x.rir ?? e.plan.rir : null } : x)) }; return was ? n : carry(n, at.set, settings.step); });
    setFocus(null); setBeat((n) => n + 1); tap(set.kind === 'work' ? 18 : 8);
    if (!was) { const more = nextStep(getState().live!); setReady(!more || !!step?.restAfter); setRest(more && step?.restAfter ? { until: Date.now() + step.restAfter * 1000, total: step.restAfter } : null); }
  };
  const skip = () => { if (at) { editSet(at.entry, at.set, { skipped: true, done: false }); setFocus(null); setRest(null); } };
  const jump = (g: number) => { const t = q.find((x) => s.entries[x.entry].group === g && !s.entries[x.entry].sets[x.set].done) ?? q.find((x) => s.entries[x.entry].group === g); setCardio(false); if (t) setFocus({ entry: t.entry, set: t.set }); };
  const bump = (k: 'kg' | 'reps', d: number) => { if (!at || !set) return; if (k === 'reps') editSet(at.entry, at.set, { reps: Math.max(0, (set.reps ?? cur!.plan.repMin) + d) }); else editSet(at.entry, at.set, { kg: Math.max(0, Math.round(((set.kg ?? 0) + d * settings.step) * 1000) / 1000) }); };
  const num = cur && set ? cur.sets.filter((x) => x.kind === set.kind).indexOf(set) + 1 : 0, of = cur && set ? cur.sets.filter((x) => x.kind === set.kind).length : 0;
  const sg = cur ? suggest(cur.plan, ex, last?.entry, settings.step) : null;

  return (
    <div className="live">
      <div className="bar span">
        <a className="round" href="#today" aria-label="Minimise workout"><ChevronDown size={20} /></a>
        <div><div className="row between sm" style={{ marginBottom: 6 }}><span className="clip">{s.name}</span><span className="num nowrap">{clock(elapsed)} / {s.capMin}:00</span></div>
          <div className="track" role="img" aria-label={`${Math.round(elapsed / 60000)} of ${s.capMin} minutes used`}><i style={{ width: `${Math.min(100, elapsed / (s.capMin * 600))}%` }} />{s.cardioTarget > 0 && <u style={{ left: `${(liftBudget / (s.capMin * 60000)) * 100}%` }} />}</div></div>
        <button className="btn ghost small" onClick={() => setAsk(true)}>Finish</button>
      </div>
      <nav className="scroll jump span" aria-label="Exercises">
        {gids.map((g) => { const es = s.entries.filter((e) => e.group === g), ok = es.every((e) => e.sets.every((x) => x.done || x.skipped || x.kind === 'drop' || x.kind === 'restpause')); return <button key={g} className={`chip ${ok ? 'past' : ''} ${!showCardio && cur?.group === g ? 'on' : ''}`} onClick={() => jump(g)}>{ok && <Check size={15} />}<span className="clip" style={{ maxWidth: 210 }}>{es.map((e) => short(exercise(e.exId)?.name)).join(' + ')}</span></button>; })}
        <button className={`chip ${showCardio ? 'on' : ''}`} onClick={() => { setFocus(null); setCardio(true); setRest(null); }}>{s.cardio && <Check size={15} />}Cardio</button>
        <button className="chip" onClick={() => setSwap('add')}><Plus size={15} />Add</button>
      </nav>
      {late && <div className="card row between span"><p><b style={{ fontWeight: 500 }}>Lifting time is up.</b> Start cardio now to stay near {s.capMin} minutes.</p><button className="btn small" onClick={() => { setFocus(null); setCardio(true); setRest(null); }}>Cardio</button></div>}

      {box && <section className="card span felt" aria-label="Felt It">{resting || !nxt || shown || feel === -1 ? <FeltBox key={box.id} e={box} edit={(f) => { edit(boxAt, f); setShown(box.id); }} onHurts={() => setHurts(boxAt)} onClose={() => pass([box.id])} onDone={() => setShown(null)} />
        : <button className="row full" onClick={() => setFeel(-1)}><Activity size={20} /><span className="grow">Where did you feel {short(exercise(box.exId)?.name).toLowerCase()}?</span><b>Answer</b></button>}</section>}
      {showCardio ? <CardioPanel s={s} now={now} up={up} finish={() => setAsk(true)} back={at ? () => setCardio(false) : undefined} /> : cur && set && at && <>
        <section className={`panel ${set.kind === 'warmup' ? 'warm' : set.kind === 'work' ? '' : 'hot'}`} aria-label="Current set">
          {beat > 0 && <span className="ring" key={beat} />}
          <div className="row between"><span className="tag">{KIND[set.kind]}{of > 1 ? ` ${num} of ${of}` : ''}{set.done ? ', editing' : ''}</span><button className="round sm" aria-label="Exercise options" onClick={() => setMenu(at.entry)}><MoreHorizontal size={19} /></button></div>
          <div className="now" key={`${at.entry}-${at.set}`}><div className="col gap6"><button onClick={() => setInfo(cur.exId)}><h1>{ex?.name ?? 'Exercise'}</h1></button>
            <p className="sm dim">{set.kind === 'warmup' ? 'Easy and controlled. Save your energy.' : set.kind === 'drop' ? 'About 25% lighter, straight in. Go to failure.' : set.kind === 'restpause' ? 'Same weight. Breathe for 20 seconds, then go again.' : `${range(cur.plan)} reps, ${cur.plan.rir ? `stop with ${cur.plan.rir} left` : 'to failure'}. ${sg!.reason}`}</p>
            {last && set.kind === 'work' && <p className="sm">Last time: {workSets(last.entry).map((x) => `${show(x.kg)} × ${x.reps}`).join(', ')} {u}</p>}
            {sore ? <p className="hint sore"><Bandage size={17} /><span>{hurtLine(sore, cur.exId)}</span></p> : trick && <p className="hint"><Lightbulb size={17} /><span>{trick.kind === 'try' ? 'Try: ' : 'What worked: '}{trick.text}</span></p>}</div>
          <div className="dials">
            <div className="dial"><label className="sm" htmlFor="kg">Weight, {u}</label><NumInput id="kg" data-long={[undefined, 'yes', 'max'][Math.min(2, Math.max(0, String(set.kg == null ? '' : toUnit(set.kg, u)).length - 4))]} placeholder="0" value={set.kg == null ? null : toUnit(set.kg, u)} set={(n) => editSet(at.entry, at.set, { kg: n == null ? null : fromUnit(n, u) })} /><div className="pm"><button aria-label="Less weight" onClick={() => bump('kg', -1)}><Minus size={20} /></button><button aria-label="More weight" onClick={() => bump('kg', 1)}><Plus size={20} /></button></div></div>
            <div className="dial"><label className="sm" htmlFor="reps">Reps</label><NumInput id="reps" placeholder={String(cur.plan.repMin)} value={set.reps} set={(n) => editSet(at.entry, at.set, { reps: n == null ? null : Math.round(n) })} /><div className="pm"><button aria-label="Fewer reps" onClick={() => bump('reps', -1)}><Minus size={20} /></button><button aria-label="More reps" onClick={() => bump('reps', 1)}><Plus size={20} /></button></div></div>
          </div>
          {set.kind === 'work' && <div className="rir" role="radiogroup" aria-label="Reps left in the tank">{[0, 1, 2, 3].map((r) => <button key={r} role="radio" aria-checked={(set.rir ?? cur.plan.rir) === r} onClick={() => editSet(at.entry, at.set, { rir: r })}>{r === 0 ? 'Failure' : r === 3 ? '3+ left' : `${r} left`}</button>)}</div>}
          </div><button className="btn cta full log" onClick={log}><Check size={22} />{set.done ? 'Save set' : 'Log set'}</button>
          <div className="row between wrap foot"><button className="btn plain small" onClick={skip}><SkipForward size={16} />Skip</button><button className="btn plain small" onClick={() => setHurts(at.entry)}><Bandage size={16} />Hurts</button>{ex?.equipment === 'barbell' && <button className="btn plain small" onClick={() => setCalc(true)}><Calculator size={16} />Plates</button>}{fEntry && <button className="btn plain small" onClick={() => setFocus(null)}>Back to next set</button>}</div>
        </section>
        <section className="col">
          {group.map(({ e, i }) => { const x = exercise(e.exId); return (
            <div className="card" key={e.id}><div className="row between"><button className="grow" onClick={() => setInfo(e.exId)}><h3>{x?.name ?? 'Exercise'}</h3></button><button className="round sm" aria-label={`Options for ${x?.name}`} onClick={() => setMenu(i)}><MoreHorizontal size={18} /></button></div>
              <div className="sets" style={{ marginTop: 6 }}>{e.sets.map((y, j) => <button key={y.id} className={`setrow ${y.done ? 'done' : ''} ${at.entry === i && at.set === j ? 'cur' : ''}`} onClick={() => setFocus({ entry: i, set: j })}><span className="k">{y.kind === 'warmup' ? 'W' : y.kind === 'drop' ? 'D' : y.kind === 'restpause' ? 'R' : e.sets.slice(0, j + 1).filter((z) => z.kind === 'work').length}</span><span className="num">{y.kg == null ? 'Set weight' : y.kg === 0 && x?.equipment === 'bodyweight' ? 'Bodyweight' : w(y.kg)}{y.reps ? ` × ${y.reps}` : ''}</span><span className="sm dim">{y.skipped ? 'skipped' : y.done && y.kind === 'work' ? (y.rir ? `${y.rir} left` : 'failure') : ''}</span>{y.done ? <Check size={18} /> : <Circle size={16} opacity={.35} />}</button>)}</div>
              {e.note && <p className="sm dim" style={{ padding: '8px 8px 0' }}>{e.note}</p>}</div>); })}
          {group.length > 1 && <p className="sm dim center">Superset: alternate these, then rest.</p>}
        </section></>}

      <RestDock now={now} />
      {menu != null && s.entries[menu] && <EntryMenu e={s.entries[menu]} onClose={() => setMenu(null)} edit={(f) => edit(menu, f)} swap={() => { setSwap(menu); setMenu(null); }} info={() => { setInfo(s.entries[menu].exId); setMenu(null); }} feel={() => { setFeel(menu); setMenu(null); }} hurts={() => { setHurts(menu); setMenu(null); }}
        remove={() => { const before = getState().live; up((d) => ({ ...d, entries: d.entries.filter((_, i) => i !== menu) })); setMenu(null); setFocus(null); toast('Exercise removed.', () => setLive(before)); }} />}
      {swap != null && <Picker title={swap === 'add' ? 'Add exercise' : 'Swap exercise'} like={typeof swap === 'number' ? s.entries[swap]?.exId : undefined} onClose={() => setSwap(null)} onPick={(id) => {
        const x = exercise(id), old = lastEntry(sessions, id)?.entry;
        if (swap === 'add') { up((d) => ({ ...d, entries: [...d.entries, makeEntry({ id: uid(), exId: id, warmups: 1, sets: 2, repMin: 8, repMax: 12, rir: 0, rest: x?.compound ? 120 : 75, technique: 'none', link: false }, Math.max(-1, ...d.entries.map((e) => e.group)) + 1, x, old, settings.step)] })); setCardio(false); }
        else edit(swap, (e) => makeEntry({ ...e.plan, exId: id }, e.group, x, old, settings.step));
        setSwap(null); setFocus(null); }} />}
      {feel != null && s.entries[feel] && <FeltSheet e={s.entries[feel]} edit={(f) => edit(feel, f)} onHurts={() => { setHurts(feel); setFeel(null); }} onClose={() => setFeel(null)} />}
      {hurts != null && s.entries[hurts] && <PainSheet during={{ s, entry: hurts, edit, swap: swapTo, finish: () => { setHurts(null); setAsk(true); } }} onClose={() => { setHurts(null); setFocus(null); }} />}
      {info && <ExerciseSheet id={info} onClose={() => setInfo(null)} />}
      {calc && set && <PlateSheet kg={set.kg ?? 0} onClose={() => setCalc(false)} />}
      {ask && <Finish s={s} left={left} onClose={() => setAsk(false)} />}
    </div>
  );
}
function RestDock({ now }: { now: number }) {
  const rest = useStore((x) => x.rest), fired = useRef(0), t = useNow(250, !!rest), left = rest ? rest.until - Math.max(t, now) : 0;
  useEffect(() => { if (rest && left <= 0 && fired.current !== rest.until) { fired.current = rest.until; if (left > -5000) beep(); setTimeout(() => { if (getState().rest?.until === rest.until) setRest(null); }, 1500); } }, [rest, left]);
  if (!rest) return null; const move = (d: number) => setRest({ until: rest.until + d * 1000, total: Math.max(5, rest.total + d) });
  return <div className="dock" role="timer" aria-label="Rest timer"><div className="fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, left / (rest.total * 1000)))})`, backgroundColor: `color-mix(in oklab, var(--hc) ${Math.round(100 * Math.max(0, Math.min(1, left / (rest.total * 1000))))}%, #1f7fe0)` }} /><span className="t">{left > 0 ? clock(left + 999) : 'Go'}</span><span className="grow sm">{left > 0 ? 'Rest' : 'Next set'}</span><button aria-label="15 seconds less" onClick={() => move(-15)}>−15</button><button aria-label="15 seconds more" onClick={() => move(15)}>+15</button><button className="skip" onClick={() => setRest(null)}>Skip</button></div>;
}
function EntryMenu({ e, onClose, edit, swap, info, remove, feel, hurts }: { e: Entry; onClose: () => void; edit: (f: (e: Entry) => Entry) => void; swap: () => void; info: () => void; remove: () => void; feel: () => void; hurts: () => void }) {
  const x = exercise(e.exId), addSet = (kind: 'warmup' | 'work' | 'drop' | 'restpause') => { edit((d) => { const ref = [...d.sets].reverse().find((y) => y.kind === 'work'); const n: LoggedSet = { id: uid(), kind, kg: ref?.kg == null ? null : kind === 'work' || kind === 'restpause' ? ref.kg : Math.round(ref.kg * (kind === 'drop' ? 0.75 : 0.6)), reps: kind === 'work' ? ref?.reps ?? d.plan.repMin : null, rir: null, done: false }; const i = d.sets.findIndex((y) => y.kind !== 'warmup'); return { ...d, sets: kind === 'warmup' ? [...d.sets.slice(0, i < 0 ? d.sets.length : i), n, ...d.sets.slice(i < 0 ? d.sets.length : i)] : [...d.sets, n] }; }); onClose(); };
  const open = [...e.sets].reverse().find((y) => !y.done);
  return <Sheet title={x?.name ?? 'Exercise'} onClose={onClose}><div className="list">
    {x && !x.cardio && <button className="lrow" onClick={feel}><Activity size={19} />Where do I feel it?</button>}<button className="lrow" onClick={hurts}><Bandage size={19} />Something hurts</button>
    <button className="lrow" onClick={() => addSet('work')}><Plus size={19} />Add a working set</button><button className="lrow" onClick={() => addSet('warmup')}><Plus size={19} />Add a warm-up set</button><button className="lrow" onClick={() => addSet('drop')}><Plus size={19} />Add a drop set</button><button className="lrow" onClick={() => addSet('restpause')}><Plus size={19} />Add a rest-pause set</button>
    {open && <button className="lrow" onClick={() => { edit((d) => ({ ...d, sets: d.sets.filter((y) => y.id !== open.id) })); onClose(); }}><Minus size={19} />Remove the last open set</button>}
    <button className="lrow" onClick={swap}><ArrowLeftRight size={19} />Swap for another exercise{e.sets.some((y) => y.done) ? ' (clears logged sets)' : ''}</button><button className="lrow" onClick={info}><Pencil size={19} />How to do it, history and sources</button>
    <div style={{ padding: '14px 0' }}><label className="field">Note<textarea rows={2} maxLength={500} defaultValue={e.note} placeholder="Seat height, grip, how it felt" onChange={(ev) => { const v = ev.target.value; edit((d) => ({ ...d, note: v })); }} /></label></div>
    <button className="lrow" style={{ color: '#c0384f' }} onClick={remove}><Trash2 size={19} />Remove from this workout</button></div></Sheet>;
}
const TYPES = ['Incline walk', 'Bike', 'Elliptical', 'Rower', 'Stairs', 'Run'];
function CardioPanel({ s, now, up, finish, back }: { s: Session; now: number; up: (f: (d: Session) => Session) => void; finish: () => void; back?: () => void }) {
  const [c, setC] = useState<Cardio>(s.cardio ?? { type: TYPES[0], min: s.cardioTarget || 30, km: null, bpm: null }), t0 = s.cardioStartedAt, left = t0 ? s.cardioTarget * 60000 - (now - t0) : null, rang = useRef(false);
  useEffect(() => { if (left != null && left <= 0 && left > -5000 && !rang.current) { rang.current = true; beep(); } }, [left]);
  const put = (p: Partial<Cardio>) => setC((x) => ({ ...x, ...p }));
  return <section className="panel span" aria-label="Cardio"><div className="row between"><span className="tag">After lifting</span>{s.cardio && <span className="tag"><Check size={14} />Logged</span>}</div><h1>{s.cardioTarget ? `${s.cardioTarget} minutes of cardio` : 'Cardio, if you like'}</h1><p className="sm dim">Keep a pace where you can still talk in short sentences. Hard intervals can cut into recovery from failure training.</p>
    <div className="row wrap gap6">{TYPES.map((t) => <button key={t} className="chip" aria-pressed={c.type === t} onClick={() => put({ type: t })}>{t}</button>)}</div>
    {s.cardioTarget > 0 && <div className="row between"><span className="big num" style={{ fontSize: 'clamp(40px,12.5vw,54px)' }}>{left == null ? clock(s.cardioTarget * 60000) : left > 0 ? clock(left) : `+${clock(-left)}`}</span><button className="round" style={{ width: 64, height: 64, background: 'var(--btn)', color: 'var(--btnink)' }} aria-label={t0 ? 'Stop timer' : 'Start timer'} onClick={() => { wake(); if (t0) put({ min: Math.max(1, Math.round((now - t0) / 60000)) }); else rang.current = false; up((d) => ({ ...d, cardioStartedAt: t0 ? null : Date.now() })); }}>{t0 ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}</button></div>}
    <div className="stats"><label className="field">Minutes<NumInput id="cmin" value={c.min} set={(n) => put({ min: n ?? 0 })} /></label><label className="field">Distance, km<NumInput id="ckm" value={c.km} set={(n) => put({ km: n })} /></label><label className="field">Heart rate<NumInput id="cbpm" value={c.bpm} set={(n) => put({ bpm: n })} /></label></div>
    <button className="btn cta full log" disabled={!c.min} onClick={() => { up((d) => ({ ...d, cardio: c, cardioStartedAt: null })); finish(); }}><Check size={22} />Log cardio and finish</button>{back && <button className="btn plain small" onClick={back}>Back to lifting</button>}</section>;
}
function PlateSheet({ kg, onClose }: { kg: number; onClose: () => void }) {
  const { settings } = useStore((x) => x), u = settings.unit, lb = u === 'lb', [total, setTotal] = useState(toUnit(kg, u) || (lb ? 135 : 60)), [bar, setBar] = useState(lb ? 45 : settings.barKg), r = plates(total, bar, lb ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25]);
  return <Sheet title="Plate calculator" onClose={onClose}><div className="col gap20"><div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}><label className="field">Total, {u}<NumInput id="ptotal" value={total} set={(n) => setTotal(n ?? 0)} /></label><label className="field">Bar, {u}<NumInput id="pbar" value={bar} set={(n) => setBar(n ?? 0)} /></label></div>
    <div><p className="sm dim">On each side</p><div className="row wrap" style={{ marginTop: 10, minHeight: 74 }}>{r.side.length ? r.side.map((p, i) => <span key={i} style={{ height: 74 - i * 5, minWidth: 48, borderRadius: 12, background: 'var(--btn)', color: 'var(--btnink)', display: 'grid', placeItems: 'center', padding: '0 8px' }}>{p}</span>) : <p>Just the bar.</p>}</div>{r.left > 0 && <p className="sm dim">Short by {r.left * 2} {u}. Add smaller plates or change the weight.</p>}</div></div></Sheet>;
}
function Finish({ s, left, onClose }: { s: Session; left: number; onClose: () => void }) {
  const { sessions, programs } = useStore((x) => x), { big, u, w } = useUnits(), [note, setNote] = useState(s.note ?? ''), [drop, setDrop] = useState(false), [keep, setKeep] = useState(false);
  const clean: Session = { ...s, endedAt: Date.now(), note: note.trim() || undefined, cardioStartedAt: null, entries: s.entries.map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) })).filter((e) => e.sets.length) };
  const prs = findPRs(clean, sessions), sets = clean.entries.reduce((a, e) => a + workSets(e).length, 0), any = clean.entries.length > 0 || !!s.cardio, prog = programs.find((p) => p.id === s.programId), day = prog?.days.find((d) => d.id === s.dayId);
  const changed = !!day && !s.part && s.entries.map((e) => e.next ?? e.exId).join() !== day.items.map((i) => i.exId).join();
  const done = () => {
    save('session', { ...clean, prs });
    if (keep && prog && day) save('program', { ...prog, days: prog.days.map((d) => (d.id !== day.id ? d : { ...d, items: s.entries.map((e, i) => ({ ...e.plan, id: uid(), exId: e.next ?? e.exId, link: s.entries[i + 1]?.group === e.group })) })) });
    setLive(null); setRest(null); patch({ burst: prs.length ? 42 : 16 }); location.hash = 'today'; toast(prs.length ? `Saved with ${plural(prs.length, 'new record')}.` : 'Workout saved.');
  };
  if (drop) return <Confirm title="Discard this workout?" text="Everything logged in this session will be lost." yes="Discard workout" danger onClose={() => setDrop(false)} onYes={() => { const b = getState().live; setLive(null); setRest(null); location.hash = 'today'; toast('Workout discarded.', () => { setLive(b); location.hash = 'workout'; }); }} />;
  return <Sheet title={any ? 'Finish workout' : 'Nothing logged yet'} onClose={onClose}><div className="col gap20">
    {any && <><div className="stats"><div className="stat"><b>{clock(Date.now() - s.startedAt)}</b><span>total</span></div><div className="stat"><b>{sets}</b><span>hard sets</span></div><div className="stat"><b>{big(tonnage(clean))}</b><span>{u} lifted</span></div></div>
      {left > 0 && <p>{plural(left, 'working set')} not done. That’s fine, they just won’t be saved.</p>}{!s.cardio && s.cardioTarget > 0 && <p className="dim">Cardio isn’t logged yet.</p>}
      {prs.length > 0 && <div className="card glow"><h3>New records</h3>{prs.map((p) => <p key={p.exId} className="row between"><span>{exercise(p.exId)?.name}</span><span className="num">{p.type === 'weight' ? w(p.value) : `${big(p.value)} ${u} est. max`}</span></p>)}</div>}
      <label className="field">Note<textarea id="snote" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="How did it go?" /></label>
      {changed && <div className="row between"><span>Keep today’s exercise changes in the plan</span><Switch label="Keep changes in the plan" on={keep} set={setKeep} /></div>}
      <button className="btn cta full" onClick={done}>Save workout</button></>}
    <button className="btn danger full" onClick={() => setDrop(true)}>Discard workout</button></div></Sheet>;
}
