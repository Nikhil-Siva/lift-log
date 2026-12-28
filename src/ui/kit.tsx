import { ChevronDown, Minus, Plus, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type SelectHTMLAttributes } from 'react';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), close = useRef(onClose), drag = useRef<{ y: number; t: number } | null>(null), gone = useRef(false); close.current = onClose;
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); document.documentElement.style.overflow = 'hidden'; return () => { d.close(); if (!document.querySelector('dialog[open]')) document.documentElement.style.overflow = ''; }; }, []);
  const shut = () => { if (gone.current) return; gone.current = true; const d = ref.current; if (!d || document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion:reduce)').matches) return close.current(); d.classList.add('shut'); setTimeout(() => close.current(), 200); };
  const move = (e: PointerEvent<HTMLElement>) => { if (!drag.current) return; const y = Math.max(0, e.clientY - drag.current.y); ref.current!.style.transform = y ? `translateY(${y}px)` : ''; };
  const drop = (e: PointerEvent<HTMLElement>) => { const s = drag.current, d = ref.current!; drag.current = null; if (!s) return; const y = e.clientY - s.y; if (y > 110 || (y > 30 && y / (e.timeStamp - s.t) > 0.6)) return shut(); d.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; d.style.transform = ''; setTimeout(() => (d.style.transition = ''), 300); };
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); shut(); }} onClick={(e) => { if (e.target === ref.current) { const r = ref.current!.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) shut(); } }}>
      <header onPointerDown={(e) => { if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button')) return; drag.current = { y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}><h2 id={id}>{title}</h2><button className="round" aria-label="Close" onClick={shut}><X size={20} /></button></header>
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
  const box = useRef<HTMLDivElement>(null), thumb = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const put = () => { const b = box.current?.querySelector<HTMLElement>('[aria-checked=true]'); if (b && thumb.current) { thumb.current.style.width = b.offsetWidth + 'px'; thumb.current.style.translate = b.offsetLeft + 'px 0'; } }; put(); const ro = new ResizeObserver(put); ro.observe(box.current!); return () => ro.disconnect(); }, [value, options.length]);
  return <div className="seg" role="radiogroup" aria-label={label} ref={box}><i ref={thumb} />{options.map(([v, t]) => <button key={v} role="radio" aria-checked={v === value} onClick={() => set(v)}>{t}</button>)}</div>;
}
/** A dropdown with its own arrow, so it looks the same on every phone. */
export const Pick = ({ className = '', ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <span className="pick"><select className={className} {...p} /><ChevronDown size={17} /></span>;
/** Rolls a number up to its new value. */
export function Count({ v, fmt }: { v: number; fmt: (n: number) => string }) {
  const [n, setN] = useState(v), from = useRef(0);
  useEffect(() => { if (document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion:reduce)').matches) { setN(v); return; } const a = from.current, t0 = performance.now(); let id = 0; const f = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 700)), x = a + (v - a) * (1 - (1 - k) ** 3); from.current = x; setN(k < 1 ? x : v); if (k < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [v]);
  return <>{fmt(n)}</>;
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
