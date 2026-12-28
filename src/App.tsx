import { CalendarDays, ChartNoAxesColumn, Dumbbell, House, LayoutList, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { patch, useStore } from './lib/store';
import { claudeHost } from './lib/sync';
import { History } from './screens/History';
import { Library } from './screens/Library';
import { Live } from './screens/Live';
import { Onboarding } from './screens/Onboarding';
import { Plan } from './screens/Plan';
import { Progress } from './screens/Progress';
import { Today } from './screens/Today';
import { NewPassword, You } from './screens/You';

const TABS = [['today', 'Today', House], ['plan', 'Plan', LayoutList], ['library', 'Exercises', Dumbbell], ['history', 'History', CalendarDays], ['progress', 'Progress', ChartNoAxesColumn]] as const;
const read = () => { const h = location.hash.slice(1); return [...TABS.map((t) => t[0] as string), 'you', 'workout'].includes(h) ? h : 'today'; };
export const Mark = () => <span className="mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 8.5v5M5.5 5v12M16.5 5v12M20 8.5v5M5.5 11h11" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></span>;
export function App() {
  const [view, setView] = useState(read), ready = useStore((s) => s.ready), on = useStore((s) => s.settings.onboarded), theme = useStore((s) => s.settings.theme), live = useStore((s) => !!s.live), toast = useStore((s) => s.toast), sync = useStore((s) => s.sync), recovery = useStore((s) => s.recovery), [wait, setWait] = useState(!!claudeHost());
  useEffect(() => { const f = () => { setView(read()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { const m = matchMedia('(prefers-color-scheme:dark)'), root = document.documentElement, f = () => { const host = root.dataset.theme; root.dataset.mode = theme !== 'auto' ? theme : host === 'dark' || host === 'light' ? host : m.matches ? 'dark' : 'light'; }; f(); m.addEventListener('change', f); const o = new MutationObserver(f); o.observe(root, { attributeFilter: ['data-theme'] }); return () => { m.removeEventListener('change', f); o.disconnect(); }; }, [theme]);
  useEffect(() => { const t = setTimeout(() => setWait(false), 5000); return () => clearTimeout(t); }, []); // a new device may still be fetching saved data
  if (!ready || (!on && wait && !sync.at)) return <div className="onb"><Mark /><p className="dim" role="status">{ready ? 'Checking for saved workouts' : ''}</p></div>;
  const T = <>{recovery && <NewPassword />}{toast && <div className="toast" role="status" key={toast.id}><span>{toast.text}</span>{toast.undo && <button onClick={() => { toast.undo!(); patch({ toast: null }); }}>Undo</button>}</div>}</>;
  if (!on) return <><Onboarding />{T}</>;
  if (view === 'workout') return <><Live />{T}</>;
  return <><main className="app"><header className="top"><Mark /><div className="row">{live && view !== 'today' && <a className="chip on" href="#workout" style={{ textDecoration: 'none' }}>Back to workout</a>}<a className={`round ${view === 'you' ? 'on' : ''}`} href="#you" aria-label="You and settings"><User size={20} /></a></div></header>
    {view === 'plan' ? <Plan /> : view === 'library' ? <Library /> : view === 'history' ? <History /> : view === 'progress' ? <Progress /> : view === 'you' ? <You /> : <Today />}</main>
    <nav className="nav" aria-label="Main">{TABS.map(([k, t, I]) => <a key={k} href={'#' + k} aria-label={t} title={t} aria-current={view === k ? 'page' : undefined}><I size={22} strokeWidth={1.7} /></a>)}</nav>{T}</>;
}
