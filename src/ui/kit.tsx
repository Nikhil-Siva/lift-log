import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), close = useRef(onClose); close.current = onClose;
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); document.documentElement.style.overflow = 'hidden'; return () => { d.close(); if (!document.querySelector('dialog[open]')) document.documentElement.style.overflow = ''; }; }, []);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); close.current(); }} onClick={(e) => { if (e.target === ref.current) { const r = ref.current!.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) close.current(); } }}>
      <header><h2 id={id}>{title}</h2><button className="round" aria-label="Close" onClick={onClose}><X size={20} /></button></header>
      {children}
    </dialog>
  );
}
export function Confirm({ title, text, yes, danger, onYes, onClose, extra }: { title: string; text: string; yes: string; danger?: boolean; onYes: () => void; onClose: () => void; extra?: ReactNode }) {
  return <Sheet title={title} onClose={onClose}><div className="col gap20"><p className="dim">{text}</p><div className="col"><button className={'btn full' + (danger ? ' danger' : '')} onClick={onYes}>{yes}</button>{extra}<button className="btn ghost full" onClick={onClose}>Go back</button></div></div></Sheet>;
}
export function Stepper({ label, value, set, min = 0, max = 99, by = 1, fmt = String }: { label: string; value: number; set: (n: number) => void; min?: number; max?: number; by?: number; fmt?: (n: number) => string }) {
  return <div className="lab"><span>{label}</span><div className="step" role="group" aria-label={label}><button aria-label={`${label}: less`} disabled={value <= min} onClick={() => set(Math.max(min, value - by))}><Minus size={17} /></button><output>{fmt(value)}</output><button aria-label={`${label}: more`} disabled={value >= max} onClick={() => set(Math.min(max, value + by))}><Plus size={17} /></button></div></div>;
}
export function Seg<T extends string>({ label, value, set, options }: { label: string; value: T; set: (v: T) => void; options: [T, string][] }) {
  return <div className="seg" role="radiogroup" aria-label={label}>{options.map(([v, t]) => <button key={v} role="radio" aria-checked={v === value} onClick={() => set(v)}>{t}</button>)}</div>;
}
export const Switch = ({ label, on, set }: { label: string; on: boolean; set: (b: boolean) => void }) => <button className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} />;
/** Text number field that tolerates commas and half-typed values, and commits clean numbers. */
export function NumInput({ value, set, ...p }: { value: number | null | undefined; set: (n: number | null) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const show = value == null ? '' : String(value), [t, setT] = useState(show), [focus, setFocus] = useState(false);
  const parsed = t === '' ? null : Number(t.replace(',', '.'));
  return <input {...p} inputMode="decimal" autoComplete="off" value={focus && parsed === (value ?? null) ? t : show} onFocus={(e) => { setT(show); setFocus(true); const el = e.target; requestAnimationFrame(() => { if (document.activeElement === el) el.select(); }); }} onBlur={() => setFocus(false)}
    onChange={(e) => { const v = e.target.value.replace(/[^\d.,]/g, '').slice(0, 7), n = Number(v.replace(',', '.')); if (!Number.isFinite(n)) return; setT(v); set(v === '' ? null : n); }} />;
}
export function useNow(ms = 1000, on = true) { const [n, setN] = useState(Date.now()); useEffect(() => { if (!on) return; setN(Date.now()); const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms, on]); return n; }
