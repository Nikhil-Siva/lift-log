import { ArrowRight, Check, Flame, Moon, Play, Timer } from 'lucide-react';
import { useState } from 'react';
import { activeProgram, exercise, setLive, useStore } from '../lib/store';
import { dayMinutes, dayMuscles, groups, inWeek, liftMinutes, startSession, streak, suggest, lastEntry, tonnage, weekday, weekStart } from '../lib/engine';
import { DAY_NAMES } from '../lib/templates';
import { ago, clock, plural, scheme, useUnits } from '../lib/format';
import type { Day, Session } from '../lib/types';
import { Body, bestSide, shows } from '../ui/Body';
import { Sheet, useNow } from '../ui/kit';
import { SessionSheet } from './History';

export const isDone = (ws: Session[], d: Day) => ws.some((s) => s.dayId === d.id);
export function Today() {
  const s = useStore((x) => x), p = activeProgram(s), { w, big } = useUnits(), now = useNow(30000), [open, setOpen] = useState<Session | null>(null), [clash, setClash] = useState(false);
  const wd = weekday(now), [sel, setSel] = useState<number | null>(null);
  if (!p) return <div className="card empty"><h2>No program yet</h2><p className="dim">Pick a split to get started.</p><a className="btn" href="#plan">Choose a program</a></div>;
  const week = inWeek(s.sessions, weekStart(now)), planned = p.days.filter((d) => !d.rest && d.items.length).length;
  const pick = sel ?? wd, d = p.days[pick], done = week.find((x) => x.dayId === d.id), rest = d.rest || !d.items.length;
  const upcoming = Array.from({ length: 7 }, (_, i) => (wd + 1 + i) % 7).find((i) => !p.days[i].rest && p.days[i].items.length);
  const mus = dayMuscles(d.items, exercise), side = bestSide(mus.primary), both = shows(mus.primary, side === 'front' ? 'back' : 'front'), last = s.sessions[0], run = streak(s.sessions, planned, now);
  const begin = () => { if (s.live) return setClash(true); setLive(startSession(p, d, exercise, s.sessions, s.settings.step)); location.hash = 'workout'; };
  const title = pick === wd ? 'Today' : DAY_NAMES[pick];
  return (
    <div className="today">
      <section className="hero" aria-label={title}>
        <div className="fig">{rest ? <><Body side="front" primary={[]} figure={s.settings.figure} /></> : <><Body side={side} primary={mus.primary} secondary={mus.secondary} figure={s.settings.figure} label={`Muscles trained: ${mus.primary.join(', ').replace(/_/g, ' ')}`} />{both && <span className="second"><Body side={side === 'front' ? 'back' : 'front'} primary={mus.primary} secondary={mus.secondary} figure={s.settings.figure} /></span>}</>}</div>
        <div className="say"><p className="dim">{s.settings.name && pick === wd ? `Hi ${s.settings.name}. ` : ''}{title}</p>
          {rest ? <p className="big">Rest</p> : <p className="big">{dayMinutes(d)}<small>min</small></p>}
        </div>
        <div className="week" role="group" aria-label="This week">
          {p.days.map((x, i) => { const r = x.rest || !x.items.length, ok = isDone(week, x); return (
            <button key={x.id} className={`${ok ? 'done ' : ''}${r ? 'rest ' : ''}${i === pick ? 'now' : ''}`} aria-pressed={i === pick} aria-label={`${DAY_NAMES[i]}: ${x.name}${ok ? ', done' : ''}`} onClick={() => setSel(i)}>{DAY_NAMES[i].slice(0, 1)}{DAY_NAMES[i][0] === 'T' || DAY_NAMES[i][0] === 'S' ? DAY_NAMES[i][1] : ''}<i>{ok ? <Check size={13} strokeWidth={3} /> : r ? <Moon size={13} /> : null}</i></button>); })}
        </div>
      </section>
      <div className="side">
        {s.live ? <Resume live={s.live} /> : rest ? (
          <section className="sunny"><div className="col"><h2>Recovery is part of the plan</h2><p>Muscle is built between sessions. Walk, stretch, eat and sleep.</p>{upcoming != null && <button className="btn" onClick={() => setSel(upcoming)}>Next up: {p.days[upcoming].name}<ArrowRight size={18} /></button>}</div></section>
        ) : (
          <section className="sunny start">
            <div className="orb"><span>{p.name}</span><span className="row gap6"><Timer size={16} />{liftMinutes(d)} lift + {d.cardioMin} cardio</span></div>
            <div className="row between" style={{ alignItems: 'end' }}><h1 style={{ fontSize: 'clamp(32px,9vw,42px)' }}>{d.name}</h1><p className="end sm nowrap">{plural(d.items.length, 'exercise')}<br />{d.items.reduce((a, i) => a + i.sets, 0)} hard sets</p></div>
            {dayMinutes(d) > p.capMin && <p className="sm">This day runs about {dayMinutes(d) - p.capMin} min over your {p.capMin}-minute limit. Trim it in Plan.</p>}
            {done ? <div className="row wrap"><button className="btn grow" onClick={() => setOpen(done)}><Check size={18} />Done. See the log</button><button className="btn ghost" style={{ background: 'rgba(255,255,255,.5)', color: '#1c1a10' }} onClick={begin}>Repeat</button></div>
              : <button className="btn full" onClick={begin}><Play size={18} fill="currentColor" />Start workout</button>}
          </section>
        )}
        <section className="card stats" aria-label="This week">
          <div className="stat"><b>{week.length}<span>/{planned}</span></b><span>this week</span></div>
          <div className="stat"><b>{big(week.reduce((a, x) => a + tonnage(x), 0))}</b><span>{s.settings.unit} lifted</span></div>
          <div className="stat"><b className="row gap6">{run}{run > 0 && <Flame size={20} />}</b><span>week streak</span></div>
        </section>
        {last && <button className="card glow row between" onClick={() => setOpen(last)}><span><span className="dim sm">Last workout, {ago(last.startedAt)}</span><h2>{last.name}</h2></span><span className="end sm">{clock((last.endedAt ?? last.startedAt) - last.startedAt)}<br />{last.prs?.length ? plural(last.prs.length, 'record') : `${big(tonnage(last))} ${s.settings.unit}`}</span></button>}
        {!rest && <section className="card"><div className="row between"><h2>What you’ll do</h2><a href="#plan" className="btn plain small">Edit</a></div>
          <div className="list">{groups(d.items).map((g) => <div key={g[0].id} className={g.length > 1 ? 'pair' : ''}>{g.map((i) => { const e = exercise(i.exId), sg = suggest(i, e, lastEntry(s.sessions, i.exId)?.entry, s.settings.step); return <div className="ex" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }} key={i.id}><span><h3>{e?.name ?? 'Removed exercise'}</h3><span className="sm dim">{scheme(i)}</span></span><span className="end sm">{sg.kg ? <><b style={{ fontWeight: 500 }}>{w(sg.kg)}</b><br /></> : null}<span className="dim">{sg.move === 'up' ? 'go heavier' : sg.move === 'start' ? 'find weight' : sg.move === 'down' ? 'rebuild' : `aim ${sg.reps}`}</span></span></div>; })}</div>)}</div></section>}
      </div>
      {open && <SessionSheet id={open.id} onClose={() => setOpen(null)} />}
      {clash && <Sheet title="A workout is already running" onClose={() => setClash(false)}><div className="col"><p className="dim">Finish or discard it before you start another.</p><a className="btn" href="#workout">Open it</a></div></Sheet>}
    </div>
  );
}
function Resume({ live }: { live: Session }) {
  const now = useNow(), done = live.entries.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  return <section className="sunny start"><div className="orb"><span>In progress</span><span className="num">{clock(now - live.startedAt)}</span></div><div><h1 style={{ fontSize: 38 }}>{live.name}</h1><p className="sm">{plural(done, 'set')} logged</p></div><a className="btn full" href="#workout"><Play size={18} fill="currentColor" />Continue</a></section>;
}
