import { Check, ExternalLink, MapPin, Phone, Plus, Trash2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { activeProgram, allExercises, exercise, getState, remove, save, toast, useStore } from '../lib/store';
import { answers, fixFor, instead, isLegs, isRight, likely, missesInRow, placeName, PLACES, SHAPES, suits, SWAP_AFTER, targetName, tip } from '../lib/felt';
import { alsoLoads, easier, FIND, LEVELS, lightenEntry, load, makeLog, MEDICAL, mustAnswer, PAIN_SHAPES, recurring, signsFor, SPOTS, spotName, stopEntry, verdict, yours, type Verdict } from '../lib/pain';
import { ago, date, plural } from '../lib/format';
import { uid } from '../lib/templates';
import type { Entry, Exercise, Pain, PainLog, Place, Session, Side, Source, Spot } from '../lib/types';
import { Confirm, Pick, Seg, Sheet } from '../ui/kit';
import { TapMap } from '../ui/TapMap';

const From = ({ s }: { s: Source }) => <a className="sm row gap6 from" href={s.url} target="_blank" rel="noreferrer">{s.label}<ExternalLink size={14} /></a>;
const low = (t: string) => t[0].toLowerCase() + t.slice(1);
export type Edit = (f: (e: Entry) => Entry) => void;

/* ---------- Felt It ---------- */
/** Asks where an exercise was felt, then shows what that means. */
export function FeltBox({ e, edit, onHurts, onClose, onDone }: { e: Entry; edit: Edit; onHurts: () => void; onClose?: () => void; onDone: () => void }) {
  const { sessions, settings, programs } = useStore((x) => x), ex = exercise(e.exId), [again, setAgain] = useState(false); if (!ex) return null;
  const view = isLegs(ex) ? 'lower' : 'upper', chips = likely(ex), f = again ? undefined : e.felt?.place ? e.felt : undefined;
  const answer = (place: Place | 'none') => {
    const ok = isRight(ex, place), past = answers(sessions, ex.id); let same = 0; for (let i = past.length - 1; i >= 0 && !past[i].felt.ok && past[i].felt.place === place; i--) same++;
    edit((d) => ({ ...d, felt: { at: Date.now(), place, ok, fix: ok ? undefined : fixFor(ex, place, same).text } })); setAgain(false);
  };
  if (!f) return <div className="col feltbox"><div className="row between"><div><h2>Where did you feel it most?</h2><p className="sm dim">{ex.name}</p></div>{onClose && <button className="round sm" aria-label="Skip this question" onClick={onClose}><X size={18} /></button>}</div>
    <TapMap figure={settings.figure} view={view} shapes={SHAPES} onPick={answer} height={view === 'upper' ? 176 : 250} />
    <div className="scroll">{chips.map((p) => <button key={p} className="chip" onClick={() => answer(p)}>{placeName(p, ex)}</button>)}
      <Pick className="chip" aria-label="Somewhere else" value="" onChange={(ev) => ev.target.value && answer(ev.target.value as Place)}><option value="">Somewhere else</option>{(Object.keys(PLACES) as Place[]).filter((p) => !chips.includes(p)).map((p) => <option key={p} value={p}>{PLACES[p].name}</option>)}</Pick></div>
    <div className="row between last"><button className="btn plain small" onClick={() => answer('none')}>Nowhere really</button><button className="btn plain small" onClick={onHurts}>Something hurts</button></div></div>;
  const place = f.place as Place | 'none', misses = f.ok ? 0 : missesInRow(sessions, ex.id) + 1, today = getState().live?.entries.map((x) => x.exId) ?? [], fix = fixFor(ex, place), saved = tip(sessions, ex.id);
  const other = misses >= SWAP_AFTER ? instead(ex, allExercises(), sessions, { avoid: today, dumbbells: settings.equipment === 'dumbbells' }) : null, prog = programs.find((p) => p.id === getState().live?.programId) ?? activeProgram(), inPlan = !!prog?.days.some((d) => d.items.some((i) => i.exId === ex.id));
  const change = () => { if (!other || !prog) return; save('program', { ...prog, days: prog.days.map((d) => ({ ...d, items: d.items.map((i) => (i.exId === ex.id ? { ...i, exId: other.id } : i)) })) }); edit((d) => ({ ...d, next: other.id })); toast(`${other.name} is in your plan.`, () => { save('program', prog); edit((d) => ({ ...d, next: undefined })); }); };
  return <div className="col feltbox" role="status"><div className="row result"><TapMap figure={settings.figure} view={view} shapes={SHAPES} hot={(p) => PLACES[p].muscles.some((m) => ex.primary.includes(m)) || (f.ok && p === place)} cool={(p) => !f.ok && p === place} height={86} />
    <div className="grow"><h2>{f.ok ? 'Right place' : place === 'none' ? 'No clear feeling yet' : `Mostly ${low(placeName(place, ex))}`}</h2><p className="sm dim">{f.ok ? `Your ${targetName(ex)} did the work.` : place === 'none' ? 'That’s common, especially with a new exercise.' : ex.secondary.some((m) => PLACES[place].muscles.includes(m)) ? `Some work there is normal, but your ${targetName(ex)} should lead.` : `This one is for your ${targetName(ex)}.`}</p></div></div>
    {f.ok ? <label className="field">Setup to remember<input id="setup" maxLength={200} defaultValue={e.note ?? (saved?.kind === 'setup' ? saved.text : '')} placeholder="Seat 4, elbows low" onChange={(ev) => { const v = ev.target.value; edit((d) => ({ ...d, note: v })); }} /></label>
      : <div className="trybox"><p className="sm dim">Try this next time</p><p>{f.fix}</p>{fix.source && <From s={fix.source} />}</div>}
    {misses >= SWAP_AFTER && <div className="col gap6"><p>Wrong place {misses} times in a row. {other ? `${other.name} trains the same muscle and may suit you better.` : 'A coach watching one set could spot why.'}</p>{other && inPlan && !e.next && <button className="btn ghost" onClick={change}>Use it in my plan</button>}{e.next && <p className="row gap6"><Check size={18} />In your plan from now on.</p>}</div>}
    <div className="row"><button className="btn grow" onClick={onDone}>Done</button><button className="btn plain small" onClick={() => setAgain(true)}>Change answer</button></div></div>;
}
export function FeltSheet(p: { e: Entry; edit: Edit; onHurts: () => void; onClose: () => void }) { return <Sheet title="Felt It" onClose={p.onClose}><FeltBox e={p.e} edit={p.edit} onHurts={p.onHurts} onDone={p.onClose} /></Sheet>; }

/* ---------- Pain Watch ---------- */
export interface During { s: Session; entry: number; edit: (i: number, f: (e: Entry) => Entry) => void; swap: (i: number, id: string) => void; finish: () => void }
export function PainSheet({ during, onClose }: { during?: During; onClose: () => void }) {
  const { settings, pain } = useStore((x) => x), e = during?.s.entries[during.entry], ex = e ? exercise(e.exId) : undefined;
  const [spot, setSpot] = useState<Spot | null>(null), [side, setSide] = useState<Side>('both'), [level, setLevel] = useState<1 | 2 | 3 | null>(null), [signs, setSigns] = useState<string[]>([]), [none, setNone] = useState(false), [saved, setSaved] = useState<{ p: Pain; v: Verdict } | null>(null);
  const choose = (s: Spot, d: Side) => { setSpot(s); setSide(d); setSigns([]); setNone(false); };
  const list = spot ? signsFor(spot) : [], need = !!spot && !!level && mustAnswer(spot, level) && !signs.length && !none;
  const done = () => {
    if (!spot || !level || need) return; const p: Pain = { at: Date.now(), spot, side: SPOTS[spot].pair ? side : undefined, level, signs, exId: e?.exId }, l = makeLog(uid(), p), v = verdict(p, [l, ...pain]);
    save('body', l); if (during && (v.action === 'stop' || v.action === 'end')) during.edit(during.entry, stopEntry); setSaved({ p, v });
  };
  if (saved) return <Sheet title={saved.v.alert === 'emergency' ? 'Get help now' : 'What to do'} onClose={onClose}><Advice {...saved} ex={ex} during={during} onClose={onClose} /></Sheet>;
  return <Sheet title="What hurts?" onClose={onClose}><div className="col gap20">
    <p className="sm dim">Tired, burning muscles are normal. This is for pain that isn’t.</p>
    <div className="stage paintap"><TapMap figure={settings.figure} shapes={PAIN_SHAPES} dots={spot ? { spot, side: SPOTS[spot].pair ? side : undefined } : true} hot={(p, d) => p === spot && (!SPOTS[p].pair || side === 'both' || side === d)} onPick={choose} height={300} /></div>
    <div className="row wrap"><Pick className="chip" aria-label="Where it hurts" value={spot ?? ''} onChange={(ev) => ev.target.value && choose(ev.target.value as Spot, 'both')}><option value="">Choose from a list</option>{(Object.keys(SPOTS) as Spot[]).map((s) => <option key={s} value={s}>{SPOTS[s].name}</option>)}</Pick>{spot && SPOTS[spot].pair && <Seg label="Side" value={side} set={setSide} options={[['left', 'Left'], ['both', 'Both'], ['right', 'Right']]} />}</div>
    <div className="col gap6"><h3>How bad is it?</h3><div className="levels" role="radiogroup" aria-label="How bad is it">{([1, 2, 3] as const).map((n) => <button key={n} className="opt" role="radio" aria-checked={level === n} onClick={() => setLevel(n)}>{LEVELS[n].name}<span className="sm dim">{LEVELS[n].about}</span></button>)}</div></div>
      {spot && level && <div className="col gap6"><h3>Is any of this true?</h3><div className="list">{list.map((s) => <Tick key={s.id} on={signs.includes(s.id)} set={(on) => { setNone(false); setSigns(on ? [...signs, s.id] : signs.filter((x) => x !== s.id)); }}>{s.text}</Tick>)}<Tick on={none} set={(on) => { setNone(on); setSigns([]); }}>None of these</Tick></div></div>}
    <button className="btn cta full" disabled={!spot || !level || need} onClick={done}>Save and see what to do</button>{need && <p className="sm dim center">Answer the questions above first.</p>}
    <p className="sm dim">Other people using XRT can’t see your pain notes. XRT can’t diagnose an injury.</p></div></Sheet>;
}
const Tick = ({ on, set, children }: { on: boolean; set: (b: boolean) => void; children: ReactNode }) => <button className="lrow tick" role="checkbox" aria-checked={on} onClick={() => set(!on)}><i>{on && <Check size={16} strokeWidth={3} />}</i><span className="grow">{children}</span></button>;
const Go = ({ to, icon, children }: { to: string; icon?: ReactNode; children: ReactNode }) => <a className="btn ghost full" href={to} target="_blank" rel="noreferrer">{icon ?? <MapPin size={18} />}{children}</a>;
export const Finders = ({ spot }: { spot: Spot }) => spot === 'chest' || spot === 'stomach' ? <Go to={FIND.doctor}>Find a doctor nearby</Go> : <><Go to={FIND.ortho}>Find an orthopaedic doctor</Go><Go to={FIND.physio}>Find a physiotherapist</Go></>;
const sourceFor = (s: Spot) => MEDICAL[s === 'chest' ? 3 : s === 'lower_back' || s === 'upper_back' ? 2 : s === 'calf' ? 4 : SPOTS[s].joint ? 0 : 1];

function Advice({ p, v, ex, during, onClose }: { p: Pain; v: Verdict; ex?: Exercise; during?: During; onClose: () => void }) {
  const { settings } = useStore((x) => x), your = yours(p), e = during?.s.entries[during.entry], left = e?.sets.filter((s) => !s.done && !s.skipped) ?? [];
  if (v.alert === 'emergency') return <div className="col gap20" role="alert"><div className="alarm"><h2>Stop training. Call 112 or your local emergency number.</h2><p>What you ticked can be serious. Don’t drive yourself, and tell someone near you what’s happening.</p></div>
    <a className="btn cta full" href="tel:112"><Phone size={18} />Call 112</a><Go to={FIND.hospital}>Find a hospital nearby</Go>{during && <button className="btn plain" onClick={during.finish}>Finish this workout</button>}<From s={sourceFor(p.spot)} /></div>;
  const alt = ex && during && v.action === 'swap' && left.length ? easier(ex, p.spot, allExercises(), { avoid: during.s.entries.map((x) => x.exId), dumbbells: settings.equipment === 'dumbbells' }) : null;
  const more = during && e && v.action === 'stop' ? alsoLoads(during.s, p.spot, e.id, exercise) : [], weighted = left.some((s) => s.kg), ids = during ? more.map((m) => during.s.entries.findIndex((x) => x.id === m.id)) : [];
  const lighter = () => { during!.edit(during!.entry, (d) => lightenEntry(d, settings.step)); onClose(); toast('The sets left are about 20% lighter.'); };
  return <div className="col gap20">
    {v.alert === 'urgent' && <div className="alarm soft" role="alert"><h2>Stop for today and see a doctor today</h2><p>What you ticked can need treatment quickly. If you also get chest pain or can’t catch your breath, call 112 or your local emergency number.</p></div>}
    {v.alert === 'doctor' && <div className="alarm soft" role="alert"><h2>Worth getting checked</h2><p>{v.why === 'back' ? `Pain here has come back on ${v.days} days over at least 2 weeks. A doctor or physiotherapist can find out why.` : v.why === 'chest' ? 'Any chest pain is worth getting checked, even if it feels like a pulled muscle.' : 'Pain that gets in the way of normal life or sleep is worth a doctor’s time.'}</p></div>}
    {v.alert && (v.alert === 'urgent' ? <div className="col"><Go to={FIND.doctor}>Find a doctor nearby</Go><Go to={FIND.hospital}>Find a hospital nearby</Go></div> : <div className="col"><Finders spot={p.spot} /></div>)}
    {v.alert === 'urgent' ? during && <button className="btn full" onClick={during.finish}>Finish this workout</button> : !during ? <p>Saved. For the next 2 weeks, XRT will remind you before exercises that load {your}.</p>
      : v.action === 'stop' ? <div className="col"><h2>{ex?.name} is done for today</h2><p>The sets you hadn’t done are skipped. Rest {your} and don’t test it with more weight.</p>{more.length > 0 && <><p>{more.map((m) => exercise(m.exId)?.name).join(', ')} {more.length === 1 ? 'also loads' : 'also load'} it today.</p><button className="btn full" onClick={() => { ids.forEach((i) => during.edit(i, stopEntry)); onClose(); toast(`${plural(ids.length, 'exercise')} skipped.`); }}>Skip {more.length === 1 ? 'it' : 'them'} too</button></>}</div>
      : !left.length ? <p>Noted. XRT will remind you next time an exercise loads {your}.</p>
      : v.action === 'swap' ? <div className="col">{alt ? <><h2>Switch to {alt.name}</h2><p>It trains the same muscle and usually puts less load on {your}. Start light, and stop if it hurts too.</p><button className="btn full" onClick={() => { during.swap(during.entry, alt.id); onClose(); }}>Switch now</button></> : <><h2>Leave this one out today</h2><p>{load(ex, p.spot) ? `There’s no good stand-in that puts less load on ${your}.` : 'It isn’t an exercise that usually loads that spot, so stop and see how it settles.'}</p></>}
        <button className={alt ? 'btn ghost full' : 'btn full'} onClick={() => { during.edit(during.entry, stopEntry); onClose(); toast('Skipped for today.'); }}>Skip the rest of it</button>{weighted && <button className="btn plain" onClick={lighter}>Carry on about 20% lighter</button>}</div>
      : <div className="col"><h2>Carry on, but lighter</h2><p>Stop if it gets worse or turns sharp.</p>{weighted && <button className="btn full" onClick={lighter}>Take 20% off the sets left</button>}</div>}
    <From s={sourceFor(p.spot)} /><button className="btn plain" onClick={onClose}>Close</button></div>;
}

/* ---------- Progress ---------- */
export function FeelCard() {
  const sessions = useStore((s) => s.sessions), all = suits(sessions), good = all.filter((x) => x.ok), bad = all.filter((x) => !x.ok), [full, setFull] = useState(false);
  const row = (x: (typeof all)[number]) => { const e = exercise(x.exId), t = tip(sessions, x.exId); return <div className="lrow" key={x.exId}><span className="grow">{e?.name ?? 'Removed exercise'}<br /><span className="sm dim">{x.ok ? t?.text ?? `Right place ${x.right} of ${x.total} times` : `${x.last === 'none' ? 'No clear feeling' : `Felt in ${low(placeName(x.last, e))}`}. ${t?.text ?? ''}`}</span></span>{x.ok && <span className="tag"><Check size={14} />{x.right}/{x.total}</span>}</div>; };
  return <section className="card"><h2>Works for you</h2><p className="sm dim">Exercises you feel in the right muscle</p>
    {!all.length ? <p className="dim" style={{ marginTop: 12 }}>After an exercise, tap where you felt it. Your best ones collect here.</p> : <>{good.length ? <div className="list" style={{ marginTop: 6 }}>{good.slice(0, full ? 99 : 6).map(row)}</div> : <p className="dim" style={{ marginTop: 12 }}>None yet. The tips below should help.</p>}{good.length > 6 && !full && <button className="btn plain small" onClick={() => setFull(true)}>Show all {good.length}</button>}
      {bad.length > 0 && <><h3 style={{ marginTop: 16 }}>Still finding it</h3><div className="list">{bad.map(row)}</div></>}<p className="sm dim" style={{ marginTop: 8 }}>Feeling a muscle is a useful clue, not proof that it will grow more. <a href="https://pubmed.ncbi.nlm.nih.gov/29533715/" target="_blank" rel="noreferrer">The study</a></p></>}</section>;
}
export function PainCard() {
  const logs = useStore((s) => s.pain), [add, setAdd] = useState(false), [ask, setAsk] = useState(false), [n, setN] = useState(6), back = recurring(logs, Date.now());
  const drop = (l: PainLog) => { remove('body', l.id); toast('Pain note deleted.', () => save('body', l)); };
  return <section className="card"><div className="row between"><div><h2>Pain notes</h2><p className="sm dim">Hidden from other people using XRT</p></div><button className="btn ghost small" onClick={() => setAdd(true)}><Plus size={16} />Add</button></div>
    {back.map((b) => <div className="alarm soft" key={b.spot + b.side} style={{ marginTop: 12 }}><h3>{spotName(b)} keeps hurting</h3><p className="sm">{b.days} days in the last 6 weeks. That’s worth getting checked.</p><div className="col" style={{ marginTop: 10 }}><Finders spot={b.spot} /></div></div>)}
    {!logs.length ? <p className="dim" style={{ marginTop: 12 }}>Nothing noted. If something hurts, add it and XRT will tell you what to do.</p> : <><div className="list" style={{ marginTop: 6 }}>{logs.slice(0, n).map((l) => <div className="lrow" key={l.id}><span className="grow">{spotName(l.pain)}<br /><span className="sm dim">{LEVELS[l.pain.level].name}, {date(l.pain.at, { day: 'numeric', month: 'short' })}{l.pain.exId ? `, ${exercise(l.pain.exId)?.name ?? 'removed exercise'}` : ''}</span></span><button className="round sm" aria-label={`Delete note: ${spotName(l.pain)}, ${date(l.pain.at)}`} onClick={() => drop(l)}><Trash2 size={16} /></button></div>)}</div>
      <div className="row wrap">{logs.length > n && <button className="btn plain small" onClick={() => setN(n + 20)}>Show more</button>}<button className="btn plain small danger" onClick={() => setAsk(true)}>Delete all</button></div></>}
    {add && <PainSheet onClose={() => setAdd(false)} />}{ask && <Confirm title="Delete all pain notes?" text="XRT will forget every pain note, on all your devices. This can’t be undone." yes="Delete all" danger onClose={() => setAsk(false)} onYes={() => { remove('body', logs.map((l) => l.id)); setAsk(false); toast('Pain notes deleted.'); }} />}</section>;
}
export const hurtLine = (l: PainLog, exId: string) => { const n = spotName(l.pain), when = ago(l.pain.at); return l.pain.exId === exId ? `${n} hurt here ${when}. Start light and stop if it comes back.` : `This loads ${yours(l.pain)}, which hurt ${when}. Start light.`; };
