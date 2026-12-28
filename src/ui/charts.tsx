import { useEffect, useRef, useState } from 'react';
import { addDays, dayKey, weekStart, type Volume } from '../lib/engine';
import { MUSCLES } from '../lib/exercises';
import { date } from '../lib/format';
import type { Muscle } from '../lib/types';

export interface Pt { t: number; v: number; note?: string }
const nice = (lo: number, hi: number) => { const span = hi - lo || Math.max(1, hi * 0.1), raw = span / 3, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= raw)!; const a = Math.max(0, Math.floor((lo - span * 0.1) / s) * s), out: number[] = []; for (let v = a; v < hi + s * 0.99; v += s) out.push(Math.round(v * 100) / 100); if (out.length < 2) out.push(a + s); return out; };

export function LineChart({ data, unit, label, h = 190 }: { data: Pt[]; unit: string; label: string; h?: number }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(320), [at, setAt] = useState<number | null>(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => e.contentRect.width > 0 && setW(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  if (!data.length) return null;
  const vs = data.map((d) => d.v), ticks = nice(Math.min(...vs), Math.max(...vs)), lo = ticks[0], hi = ticks[ticks.length - 1], L = 38, R = 14, T = 14, B = 26;
  const t0 = data[0].t, t1 = data[data.length - 1].t, x = (t: number) => (t1 === t0 ? (L + w - R) / 2 : L + ((t - t0) / (t1 - t0)) * (w - L - R)), y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (h - T - B);
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.t).toFixed(1)} ${y(d.v).toFixed(1)}`).join(''), last = data.length - 1, cur = at == null ? null : data[Math.min(at, last)];
  const pick = (cx: number) => { const px = cx - box.current!.getBoundingClientRect().left; let b = 0; data.forEach((d, i) => { if (Math.abs(x(d.t) - px) < Math.abs(x(data[b].t) - px)) b = i; }); setAt(b); };
  return (
    <div className="chart" ref={box} tabIndex={0} role="img" aria-label={`${label}. Latest ${data[last].v} ${unit}, first ${data[0].v} ${unit}.`} onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setAt((a) => Math.max(0, Math.min(last, (a ?? last) + (e.key === 'ArrowLeft' ? -1 : 1)))); } }}>
      <svg height={h} viewBox={`0 0 ${w} ${h}`}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 8} y={y(t) + 4} textAnchor="end">{t.toLocaleString('en')}</text></g>)}
        <text x={x(t0)} y={h - 5} textAnchor={t1 === t0 ? 'middle' : 'start'}>{date(t0, { day: 'numeric', month: 'short' })}</text>{t1 !== t0 && <text x={x(t1)} y={h - 5} textAnchor="end">{date(t1, { day: 'numeric', month: 'short' })}</text>}
        {data.length > 1 && <><path d={`${path}L${x(t1)} ${y(lo)}L${x(t0)} ${y(lo)}Z`} fill="var(--mag)" opacity=".14" className="ar" /><path className="ln" pathLength={1} key={path.length + label} d={path} fill="none" stroke="var(--mag)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /></>}
        {cur && <line x1={x(cur.t)} x2={x(cur.t)} y1={T} y2={h - B} stroke="var(--ink2)" />}
        <circle cx={x((cur ?? data[last]).t)} cy={y((cur ?? data[last]).v)} r="5" fill="var(--mag)" stroke="var(--bg)" strokeWidth="2" />
      </svg>
      {cur && <div className="tip" style={{ left: Math.max(60, Math.min(w - 60, x(cur.t))), top: y(cur.v) - 12 }}><b>{cur.v.toLocaleString('en')} {unit}</b>{cur.note ? cur.note + ', ' : ''}{date(cur.t, { day: 'numeric', month: 'short', year: '2-digit' })}</div>}
    </div>
  );
}
export function Columns({ data, unit, label, h = 170 }: { data: Pt[]; unit: string; label: string; h?: number }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(320), [at, setAt] = useState<number | null>(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => e.contentRect.width > 0 && setW(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const ticks = nice(0, Math.max(1, ...data.map((d) => d.v))), hi = ticks[ticks.length - 1], L = 44, T = 12, B = 26, band = (w - L) / data.length, bw = Math.min(24, band - 4), y = (v: number) => T + (1 - v / hi) * (h - T - B), k = (n: number) => (hi >= 10000 ? n / 1000 + 'K' : n.toLocaleString('en'));
  return (
    <div className="chart" ref={box} role="img" aria-label={label} onPointerLeave={() => setAt(null)}>
      <svg height={h} viewBox={`0 0 ${w} ${h}`}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={w} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 8} y={y(t) + 4} textAnchor="end">{k(t)}</text></g>)}
        {data.map((d, i) => { const X = L + band * i + (band - bw) / 2, Y = y(d.v), H = h - B - Y, r = Math.min(4, H); return <g key={d.t} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
          <rect x={L + band * i} y={T} width={band} height={h - T - B} fill="transparent" />{H > 0 && <path className="colm" style={{ animationDelay: `${i * 18}ms` }} d={`M${X} ${h - B}V${Y + r}Q${X} ${Y} ${X + r} ${Y}H${X + bw - r}Q${X + bw} ${Y} ${X + bw} ${Y + r}V${h - B}Z`} fill={`color-mix(in oklab, var(--hb) ${Math.round(100 * Math.max(0, d.v / hi * 2 - 1))}%, var(--hc))`} opacity={at == null || at === i ? 1 : 0.5} />}
          {(i === 0 || i === data.length - 1) && <text x={i ? w : L} y={h - 5} textAnchor={i ? 'end' : 'start'}>{date(d.t, { day: 'numeric', month: 'short' })}</text>}</g>; })}
      </svg>
      {at != null && data[at] && <div className="tip" style={{ left: Math.max(70, Math.min(w - 70, L + band * (at + 0.5))), top: Math.max(44, y(data[at].v) - 8) }}><b>{data[at].v.toLocaleString('en')} {unit}</b>week of {date(data[at].t, { day: 'numeric', month: 'short' })}</div>}
    </div>
  );
}
const ORDER: Muscle[] = ['chest', 'lats', 'upper_back', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'quads', 'hamstrings', 'glutes', 'calves'];
export function VolumeBars({ v, floor = 4 }: { v: Volume; floor?: number }) {
  const max = Math.max(floor * 1.5, ...ORDER.map((m) => v[m] ?? 0));
  return <div role="list" aria-label="Weekly sets per muscle">{ORDER.map((m) => { const n = v[m] ?? 0; return <div className="vol" role="listitem" key={m}><span>{MUSCLES[m]}</span><div className="bar">{n > 0 && <i style={{ width: `${(n / max) * 100}%` }} />}<u style={{ left: `${(floor / max) * 100}%` }} /></div><span className="num end">{n % 1 ? n.toFixed(1) : n}</span></div>; })}
    <p className="sm dim" style={{ marginTop: 10 }}>Dashed line: {floor} sets, a sensible weekly floor. Indirect work counts as half a set.</p></div>;
}
export function Heat({ days, weeks = 18 }: { days: Set<string>; weeks?: number }) {
  const start = addDays(weekStart(Date.now()), -7 * (weeks - 1)), today = dayKey(Date.now()), cells = Array.from({ length: weeks * 7 }, (_, i) => dayKey(addDays(start, i))), n = cells.filter((c) => days.has(c)).length;
  return <div className="heat" role="img" aria-label={`${n} training days in the last ${weeks} weeks`} style={{ gridTemplateColumns: `repeat(${weeks},1fr)` }}>{cells.map((c) => <i key={c} title={c} className={c > today ? 'off' : days.has(c) ? 'on' : ''} />)}</div>;
}
