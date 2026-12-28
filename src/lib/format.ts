import { useStore } from './store';
import type { PlanItem, Settings } from './types';
const LB = 2.2046226;
export const toUnit = (kg: number, u: Settings['unit']) => (u === 'kg' ? Math.round(kg * 100) / 100 : Math.round(kg * LB * 2) / 2);
export const fromUnit = (v: number, u: Settings['unit']) => (u === 'kg' ? v : v / LB);
export const LBKG = 1 / LB;
export function useUnits() {
  const u = useStore((s) => s.settings.unit);
  return { u, show: (kg: number | null | undefined) => (kg == null ? '–' : String(toUnit(kg, u))), w: (kg: number | null | undefined) => (kg == null ? '–' : `${toUnit(kg, u)} ${u}`), big: (kg: number) => Math.round(toUnit(kg, u)).toLocaleString('en') };
}
export const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0'); };
export const date = (t: number | Date, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('en-GB', o).format(t);
export const ago = (t: number) => { const a = new Date(t), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); const d = Math.round((+b - +a) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`; };
export const TECH = { none: 'Straight sets', drop: 'Drop set', restpause: 'Rest-pause' } as const;
export const range = (i: PlanItem) => (i.repMin === i.repMax ? `${i.repMin}` : `${i.repMin}–${i.repMax}`);
export const scheme = (i: PlanItem) => `${i.sets} × ${range(i)}${i.technique === 'none' ? '' : i.technique === 'drop' ? ', drop set' : ', rest-pause'}`;
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
