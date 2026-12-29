import { ArrowRight, Check, Flame, Moon, Play, SkipForward, Timer } from 'lucide-react';
import { useState } from 'react';
import { activeProgram, exercise, patch, setLive, setSettings, useStore } from '../lib/store';
import { addDays, dayMinutes, dayMuscles, groups, inWeek, liftMinutes, planEntry, streak, suggest, tonnage, weekday, weekStart } from '../lib/engine';
import { begin as start, comeback, easeKg, isDone, isRest, keepNow, missed, weekGoal, weekSlots } from '../lib/flex';
import { DAY_NAMES } from '../lib/templates';
import { ago, clock, plural, scheme, useUnits } from '../lib/format';
import type { Day, Session } from '../lib/types';
import { Body, bestSide, shows } from '../ui/Body';
import { Count, Sheet, useNow } from '../ui/kit';
import { bringBack, ctx, KeepCard, KeepSheet, setAside, SkipSheet } from './Flex';
import { SessionSheet } from './History';

export function Today() {
  const s = useStore((x) => x), p = activeProgram(s), { w, big } = useUnits(), now = useNow(30000), [open, setOpen] = useState<Session | null>(null), [clash, setClash] = useState(false);
  const wd = weekday(now), [sel, setSel] = useState<number | null>(null), [skip, setSkip] = useState(false), [keep, setKeep] = useState(false);
  if (!p) return <div className="card empty"><h2>No program yet</h2><p className="dim">Pick a split to get started.</p><a className="btn" href="#plan">Choose a program</a></div>;
  const c = ctx(s, p), w0 = weekStart(now), slots = weekSlots(c, w0), next = weekSlots(c, addDays(w0, 7)), week = inWeek(s.sessions, w0), planned = slots.filter((x) => !isRest(x.day) && (!x.skipped || isDone(week, x.day))).length;
  const pick = sel ?? wd, slot = slots[pick], d = slot.day, done = week.find((x) => x.dayId === d.id), rest = isRest(d), off = !!slot.skipped && !done, k = keepNow(s.settings.keeps, now), ease = comeback(s.sessions, s.settings.keeps, now, s.settings.easeOff), behind = s.live ? null : missed(slots, next, wd, week, p, w0, exercise), late = behind && slots[wd].keep?.id === slots[behind.from].keep?.id ? behind : null; // Keep Mode doesn't chase what came before it
  const upcoming = [...slots.map((x, i) => ({ x, i })).slice(wd + 1), ...next.map((x, i) => ({ x, i: i + 7 }))].find(({ x }) => !isRest(x.day) && !x.skipped);
  const mus = dayMuscles(d.items, exercise), side = bestSide(mus.primary), both = shows(mus.primary, side === 'front' ? 'back' : 'front'), last = s.sessions[0], run = streak(s.sessions, weekGoal(p, s.settings.keeps, s.settings.moves), now);
  const begin = (x: Day = d, part?: Session['part']) => { if (s.live) return setClash(true); if (slot.skipped) bringBack(d, now); setLive(start(p, x, exercise, s.sessions, s.settings.step, Date.now(), ease, part ?? (d.id.startsWith('keep-') ? 'keep' : undefined))); location.hash = 'workout'; };
  const excused = slot.skipped?.why === 'ill' || slots.filter((x) => x.skipped && x.skipped.why !== 'ill').length < 2;
  const title = pick === wd ? 'Today' : DAY_NAMES[pick];
  return (
    <div className="today">
      <section className="hero" aria-label={title}>
        <div className="fig">{rest ? <><Body side="front" primary={[]} figure={s.settings.figure} /></> : <><Body side={side} primary={mus.primary} secondary={mus.secondary} figure={s.settings.figure} label={`Muscles trained: ${mus.primary.join(', ').replace(/_/g, ' ')}`} />{both && <Body side={side === 'front' ? 'back' : 'front'} primary={mus.primary} secondary={mus.secondary} figure={s.settings.figure} />}</>}</div>
        <div className="say"><p className="dim">{s.settings.name && pick === wd ? `Hi ${s.settings.name}. ` : ''}{title}</p>
          {rest || off ? <p className="big">Rest</p> : <p className="big">{dayMinutes(d)}<small>min</small></p>}
        </div>
        <div className="week" role="group" aria-label="This week">
          {slots.map(({ day: x, skipped }, i) => { const r = isRest(x), ok = !r && isDone(week, x), gone = !!skipped && !ok; return (
            <button key={i} className={`${ok ? 'done ' : ''}${r ? 'rest ' : ''}${i === pick ? 'now' : ''}`} aria-pressed={i === pick} aria-label={`${DAY_NAMES[i]}: ${x.name}${ok ? ', done' : gone ? ', skipped' : ''}`} onClick={() => setSel(i)}>{DAY_NAMES[i].slice(0, 1)}{DAY_NAMES[i][0] === 'T' || DAY_NAMES[i][0] === 'S' ? DAY_NAMES[i][1] : ''}<i>{ok ? <Check size={13} strokeWidth={3} /> : gone ? <SkipForward size={12} /> : r ? <Moon size={13} /> : null}</i></button>); })}
        </div>
      </section>
      <div className="side">
        {k && <KeepCard k={k} now={now} change={() => setKeep(true)} />}
        {s.live ? <Resume live={s.live} /> : rest ? (
          <section className="sunny"><div className="col">{slot.gone ? <><h2>Moved to {DAY_NAMES[slot.gone.move.to!]}</h2><p>{slot.gone.day.name} is waiting for you there.</p><button className="btn" onClick={() => { bringBack(slot.gone!.day, now); }}>Move it back</button></>
            : slot.keep?.why === 'ill' ? <><h2>Rest up</h2><p>Nothing is planned until you’re better. Your weights will start lighter if you’ve been away a while.</p></>
            : <><h2>{slot.keep ? 'Nothing planned' : 'Recovery is part of the plan'}</h2><p>{slot.keep ? 'Keep Mode only needs a little each week. The rest of the time is yours.' : 'Muscle is built between sessions. Walk, stretch, eat and sleep.'}</p>{upcoming && (upcoming.i < 7 ? <button className="btn" onClick={() => setSel(upcoming.i)}>Next up: {upcoming.x.day.name}<ArrowRight size={18} /></button> : <p className="sm">Next up: {upcoming.x.day.name} on {DAY_NAMES[upcoming.i - 7]}</p>)}</>}</div></section>
        ) : off ? (
          <section className="sunny"><div className="col"><h2>Skipped, and that’s fine</h2><p>{excused ? 'Your streak is safe.' : 'One skip a week is free. This is your second, so this week may not add to your streak.'}</p><button className="btn" onClick={() => begin()}>Do it after all</button><button className="btn ghost" onClick={() => bringBack(d, now)}>Put it back</button></div></section>
        ) : (
          <section className="sunny start">
            <div className="orb"><span>{p.name}</span><span className="row gap6"><Timer size={16} />{liftMinutes(d)} lift + {d.cardioMin} cardio</span></div>
            <div className="row between" style={{ alignItems: 'end' }}><h1 style={{ fontSize: 'clamp(19px,5.6vw,27px)' }}>{d.name}</h1><p className="end sm nowrap">{plural(d.items.length, 'exercise')}<br />{d.items.reduce((a, i) => a + i.sets, 0)} hard sets</p></div>
            {dayMinutes(d) > p.capMin && <p className="sm">This day runs about {dayMinutes(d) - p.capMin} min over your {p.capMin}-minute limit. Trim it in Plan.</p>}
            {ease && !done && <p className="sm">{ease.ill ? 'Back from being ill' : `${ease.days} days away`}, so weights start about {Math.round(ease.cut * 100)}% lighter this week. <button style={{ textDecoration: 'underline' }} onClick={() => setSettings({ easeOff: Date.now() })}>Use my usual weights</button></p>}
            {done ? <div className="row wrap"><button className="btn grow" onClick={() => setOpen(done)}><Check size={18} />Done. See the log</button><button className="btn ghost" onClick={() => begin()}>Repeat</button></div>
              : <><button className="btn cta full" onClick={() => begin()}><Play size={18} fill="currentColor" />Start workout</button>{pick === wd && <button className="btn plain small nope" onClick={() => setSkip(true)}>Not feeling it?</button>}</>}
          </section>
        )}
        {late && <section className="card" aria-label="Missed workout"><h2>{slots[late.from].day.name} is still open</h2><p className="sm dim">{DAY_NAMES[late.from]} got away. {late.to == null ? 'No free day fits it this week, so let it go.' : late.to === wd ? 'Today is free and fits it well.' : `${DAY_NAMES[late.to]} is free and fits it well.`}</p><div className="row wrap" style={{ marginTop: 12 }}>{late.to != null && <button className="btn small" onClick={() => { setAside(slots[late.from].day, late.to, 'missed', now); setSel(null); }}>Move it to {late.to === wd ? 'today' : DAY_NAMES[late.to]}</button>}<button className="btn ghost small" onClick={() => setAside(slots[late.from].day, null, 'missed', now)}>Let it go</button></div></section>}
        <section className="card stats" aria-label="This week">
          <div className="stat"><b>{week.length}<span>/{planned}</span></b><span>this week</span></div>
          <div className="stat"><b><Count v={week.reduce((a, x) => a + tonnage(x), 0)} fmt={big} /></b><span>{s.settings.unit} lifted</span></div>
          <div className="stat"><b className="row gap6">{run}{run > 0 && <Flame size={20} className="flick" />}</b><span>week streak</span></div>
        </section>
        {last && <button className="card glow row between" onClick={() => setOpen(last)}><span><span className="dim sm">Last workout, {ago(last.startedAt)}</span><h2>{last.name}</h2></span><span className="end sm">{clock((last.endedAt ?? last.startedAt) - last.startedAt)}<br />{last.prs?.length ? plural(last.prs.length, 'record') : `${big(tonnage(last))} ${s.settings.unit}`}</span></button>}
        {!rest && !off && <section className="card"><div className="row between"><h2>What you’ll do</h2>{!slot.keep && <a href="#plan" className="btn plain small" onClick={() => patch({ planDay: Math.max(0, p.days.findIndex((x) => x.id === d.id)) })}>Edit</a>}</div>
          <div className="list">{groups(d.items).map((g) => <div key={g[0].id} className={g.length > 1 ? 'pair' : ''}>{g.map((i) => { const e = exercise(i.exId), sg0 = suggest(i, e, planEntry(s.sessions, i.exId)?.entry, s.settings.step), sg = ease && sg0.kg ? { ...sg0, kg: easeKg(sg0.kg, ease.cut, s.settings.step), move: 'ease' as const } : sg0; return <div className="ex" key={i.id}><span><h3>{e?.name ?? 'Removed exercise'}</h3><span className="sm dim">{scheme(i)}</span></span><span className="end sm">{sg.kg ? <><b style={{ fontWeight: 500 }}>{w(sg.kg)}</b><br /></> : null}<span className="dim">{sg.move === 'ease' ? 'ease in' : sg.move === 'up' ? 'go heavier' : sg.move === 'start' ? 'find weight' : sg.move === 'down' ? 'rebuild' : `aim ${sg.reps}`}</span></span></div>; })}</div>)}</div></section>}
      </div>
      {open && <SessionSheet id={open.id} onClose={() => setOpen(null)} />}
      {skip && <SkipSheet now={now} start={begin} keep={() => { setSkip(false); setKeep(true); }} onClose={() => setSkip(false)} />}{keep && <KeepSheet keep={k} now={now} onClose={() => setKeep(false)} />}
      {clash && <Sheet title="A workout is already running" onClose={() => setClash(false)}><div className="col"><p className="dim">Finish or discard it before you start another.</p><a className="btn" href="#workout">Open it</a></div></Sheet>}
    </div>
  );
}
function Resume({ live }: { live: Session }) {
  const now = useNow(), done = live.entries.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  return <section className="sunny start"><div className="orb"><span>In progress</span><span className="num">{clock(now - live.startedAt)}</span></div><div><h1 style={{ fontSize: 25 }}>{live.name}</h1><p className="sm">{plural(done, 'set')} logged</p></div><a className="btn cta full" href="#workout"><Play size={18} fill="currentColor" />Continue</a></section>;
}
