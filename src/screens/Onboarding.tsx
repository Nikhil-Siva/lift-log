import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { save, setSettings, useStore } from '../lib/store';
import { accountsEnabled } from '../lib/sync';
import { buildProgram, TEMPLATES } from '../lib/templates';
import { dayMinutes } from '../lib/engine';
import { LBKG } from '../lib/format';
import type { Settings } from '../lib/types';
import { Mark } from '../App';
import { Body } from '../ui/Body';
import { Seg, Stepper } from '../ui/kit';
import { Auth } from './You';

const Opts = <T extends string>({ label, v, set, o }: { label: string; v: T; set: (x: T) => void; o: [T, string, string][] }) => <div className="col" role="radiogroup" aria-label={label}>{o.map(([k, t, d]) => <button key={k} className="opt" role="radio" aria-checked={v === k} onClick={() => set(k)}><b style={{ fontWeight: 500 }}>{t}</b><span className="sm dim">{d}</span></button>)}</div>;
export function Onboarding() {
  const s = useStore((x) => x.settings), [n, setN] = useState(0), [auth, setAuth] = useState(false), [a, setA] = useState<Pick<Settings, 'name' | 'unit' | 'figure' | 'goal' | 'level' | 'equipment'>>({ name: '', unit: 'kg', figure: 'male', goal: 'muscle', level: 'some', equipment: 'gym' }), [days, setDays] = useState(5), [cap, setCap] = useState(90), [t, setT] = useState<string | null>(null);
  const put = (p: Partial<typeof a>) => setA({ ...a, ...p }), rec = days <= 3 ? 'fb3' : days === 4 ? 'ul4' : days === 5 ? 'hit5' : 'ppl6', pick = t ?? rec, prog = buildProgram(pick, a, cap), longest = Math.max(0, ...prog.days.map(dayMinutes));
  const done = () => { save('program', prog); setSettings({ ...s, ...a, name: a.name.trim(), step: a.unit === 'kg' ? 2.5 : 5 * LBKG, activeProgramId: prog.id, onboarded: true }); location.hash = 'today'; };
  const steps = [
    <div className="col gap20" key="0" style={{ alignContent: 'end' }}><div className="bodies" style={{ filter: 'drop-shadow(0 0 16px rgba(255,255,255,.7))' }}><Body side="front" primary={['chest', 'biceps', 'side_delts', 'abs']} secondary={['forearms']} /></div><h1>Lift hard. Finish on time.</h1><p className="dim">A workout tracker that knows your last set, picks your next weight and watches the clock.</p></div>,
    <div className="col gap20" key="1"><h1>About you</h1><label className="field">First name (optional)<input id="oname" maxLength={30} value={a.name} onChange={(e) => put({ name: e.target.value })} autoComplete="given-name" /></label><div className="lab">Units<Seg label="Units" value={a.unit} set={(unit) => put({ unit })} options={[['kg', 'Kilograms'], ['lb', 'Pounds']]} /></div><div className="lab">Body map<Seg label="Body map" value={a.figure} set={(figure) => put({ figure })} options={[['male', 'Male'], ['female', 'Female']]} /></div><h3>Main goal</h3><Opts label="Goal" v={a.goal} set={(goal) => put({ goal })} o={[['muscle', 'Build muscle', 'Moderate reps, close to failure'], ['strength', 'Get stronger', 'Heavier main lifts, longer rests'], ['general', 'Stay fit', 'A balanced mix']]} /></div>,
    <div className="col gap20" key="2"><h1>Your training</h1><h3>Lifting experience</h3><Opts label="Experience" v={a.level} set={(level) => put({ level })} o={[['new', 'New to lifting', 'We’ll keep 2 reps in reserve while you learn'], ['some', 'A year or so', 'Sets close to failure'], ['advanced', 'Several years', 'Failure, drop sets and rest-pause']]} /><h3>Equipment</h3><Opts label="Equipment" v={a.equipment} set={(equipment) => put({ equipment })} o={[['gym', 'Full gym', 'Machines, cables and free weights'], ['dumbbells', 'Dumbbells and a bench', 'We swap in dumbbell versions']]} /></div>,
    <div className="col gap20" key="3"><h1>Your week</h1><Stepper label="Training days" value={days} set={(d) => { setDays(d); setT(null); }} min={2} max={6} /><Stepper label="Time limit per session, cardio included" value={cap} set={setCap} min={30} max={150} by={5} fmt={(x) => `${x} min`} /><h3>Program</h3><Opts label="Program" v={pick} set={setT} o={TEMPLATES.map((x) => [x.id, x.name + (x.id === rec ? ' (suggested)' : ''), x.about])} />{longest > cap && <p className="card">The longest day is about {longest} min, over your {cap}. You can trim sets or cardio in Plan.</p>}<p className="sm dim">Training to failure is demanding. If you have an injury or health condition, check with a professional first.</p></div>];
  return <div className="onb"><div className="row between">{n ? <button className="round" aria-label="Back" onClick={() => setN(n - 1)}><ArrowLeft size={20} /></button> : <Mark />}{n === 0 && accountsEnabled ? <button className="btn ghost small" onClick={() => setAuth(true)}>I have an account</button> : n > 0 && <span className="dim">{n} of 3</span>}</div>{steps[n]}<button className="btn full" style={{ minHeight: 58 }} onClick={() => { n < 3 ? setN(n + 1) : done(); window.scrollTo(0, 0); }}>{n === 0 ? 'Get started' : n < 3 ? 'Continue' : 'Start training'}</button>{auth && <Auth onClose={() => setAuth(false)} />}</div>;
}
