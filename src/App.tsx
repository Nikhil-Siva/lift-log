import { CalendarDays, ChartNoAxesColumn, Dumbbell, House, LayoutList, RefreshCw, User } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getState, patch, useStore } from './lib/store';
import { claudeHost } from './lib/sync';
import { makeGrain, paint } from './lib/thermal';
import { applyUpdate } from './lib/update';
import { Backdrop } from './ui/Backdrop';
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
export const Mark = () => <span className="mark word" aria-hidden="true">XRT</span>;
export const Brand = () => <span className="brand" role="img" aria-label="XRT/EXERT"><Mark /><span className="word name" aria-hidden="true">/EXERT</span></span>;
export function App() {
  const [view, setView] = useState(read), ready = useStore((s) => s.ready), on = useStore((s) => s.settings.onboarded), theme = useStore((s) => s.settings.theme), live = useStore((s) => !!s.live), update = useStore((s) => !!s.update), toast = useStore((s) => s.toast), sync = useStore((s) => s.sync), recovery = useStore((s) => s.recovery), [wait, setWait] = useState(!!claudeHost());
  useEffect(() => { const f = () => { setView(read()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const look = useStore((s) => `${s.settings.temperature}|${s.settings.gradient}|${s.settings.motion}|${s.settings.glass}|${s.settings.grain}`);
  useLayoutEffect(() => { makeGrain(); const f = () => { makeGrain(); paint(getState().settings); }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); // zooming changes the pixel size
  useLayoutEffect(() => { const f = () => paint(getState().settings), m = matchMedia('(prefers-reduced-transparency:reduce)'); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [look]);
  useLayoutEffect(() => { const m = matchMedia('(prefers-color-scheme:dark)'), root = document.documentElement, f = () => { const host = root.dataset.theme, mode = theme !== 'auto' ? theme : host === 'dark' || host === 'light' ? host : m.matches ? 'dark' : 'light'; root.dataset.mode = mode; document.querySelectorAll('meta[name=theme-color]').forEach((x) => { x.removeAttribute('media'); x.setAttribute('content', mode === 'dark' ? '#0b0910' : '#f1edf4'); }); }; f(); m.addEventListener('change', f); const o = new MutationObserver(f); o.observe(root, { attributeFilter: ['data-theme'] }); return () => { m.removeEventListener('change', f); o.disconnect(); }; }, [theme]);
  useEffect(() => { const t = setTimeout(() => setWait(false), 5000); return () => clearTimeout(t); }, []); // a new device may still be fetching saved data
  if (!ready || (!on && wait && !sync.at)) return <div className="onb"><Backdrop view="welcome" /><Mark /><p className="dim" role="status">{ready ? 'Checking for saved workouts' : ''}</p></div>;
  const T = <>{recovery && <NewPassword />}{toast && <Toast key={toast.id} text={toast.text} undo={toast.undo} />}<Embers /></>;
  if (!on) return <><Backdrop view="welcome" /><Onboarding />{T}</>;
  if (view === 'workout') return <><Backdrop view={view} /><Live />{T}</>;
  const n = TABS.findIndex((t) => t[0] === view);
  return <><Backdrop view={view} /><main className="app"><header className={`top ${live && view !== 'today' ? 'live-on' : ''}`}><Brand /><div className="row">{live && view !== 'today' && <a className="chip on" href="#workout">Back to workout</a>}<a className={`round ${view === 'you' ? 'on' : ''}`} href="#you" aria-label="You and settings"><User size={20} /></a></div></header>
    {update && !live && <button className="fresh" onClick={applyUpdate}><RefreshCw size={18} aria-hidden /><span className="grow">New version ready</span><b>Update</b></button>}
    <div className="view" key={view}>{view === 'plan' ? <Plan /> : view === 'library' ? <Library /> : view === 'history' ? <History /> : view === 'progress' ? <Progress /> : view === 'you' ? <You /> : <Today />}</div></main><div className="fade" />
    <nav className="nav" aria-label="Main">{n >= 0 && <i style={{ ['--n' as string]: n }} />}{TABS.map(([k, t, I]) => <a key={k} href={'#' + k} aria-current={view === k ? 'page' : undefined}><I size={22} strokeWidth={1.8} aria-hidden />{t}</a>)}</nav>{T}</>;
}
/** Shown in the browser's top layer, so an open sheet can never cover it. */
function Toast({ text, undo }: { text: string; undo?: () => void }) {
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { try { ref.current?.showPopover?.(); } catch { /* older browsers: normal stacking */ } }, []);
  return <div ref={ref} popover="manual" className="toast" role="status"><span>{text}</span>{undo && <button onClick={() => { undo(); patch({ toast: null }); }}>Undo</button>}</div>;
}
/** Sparks after a finished workout. More of them for a new record. */
function Embers() {
  const n = useStore((s) => s.burst ?? 0); useEffect(() => { if (!n) return; const t = setTimeout(() => patch({ burst: 0 }), 3400); return () => clearTimeout(t); }, [n]);
  return n ? <div className="embers" aria-hidden="true">{Array.from({ length: n }, (_, i) => { const r = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, z = 4 + r(1) * 9; return <i key={i} style={{ left: `${r(2) * 100}%`, width: z, height: z, background: ['var(--ha)', 'var(--hb)', 'var(--hc)'][i % 3], ['--x' as string]: `${(r(3) - 0.5) * 160}px`, ['--t' as string]: `${1.5 + r(4) * 1.3}s`, ['--w' as string]: `${r(5) * 0.5}s` }} />; })}</div> : null;
}
