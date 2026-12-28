import type { Session, Settings } from './types';

/** Accent colours at five temperatures, cold to hot: glow, main, deep, shadow. The whole interface takes its colour from these. */
const STOPS: [number, string, string, string, string][] = [
  [0, '#a6eeff', '#45b4ff', '#4a5bff', '#251f80'],
  [0.25, '#cfd2ff', '#9c8cff', '#6f42f0', '#35208f'],
  [0.4, '#ffc2dd', '#ff7fb0', '#c23fe6', '#4a2595'],
  [0.55, '#ffd65a', '#ff9330', '#ff4a34', '#5b2a9e'],
  [0.8, '#ffe066', '#ff8420', '#f42d2c', '#86183f'],
  [1, '#fff0a6', '#ffa726', '#ff3f1c', '#8f1418'],
];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export function accents(temp: number): [string, string, string, string] {
  const t = Math.min(1, Math.max(0, temp)), i = Math.max(1, STOPS.findIndex((s) => s[0] >= t)), a = STOPS[i - 1], b = STOPS[i], k = (t - a[0]) / (b[0] - a[0]);
  return [1, 2, 3, 4].map((n) => mix(a[n] as string, b[n] as string, k)) as [string, string, string, string];
}
export const tempName = (t: number) => (t < 20 ? 'Ice' : t < 42 ? 'Cool' : t < 66 ? 'Thermal' : t < 86 ? 'Hot' : 'Furnace');

/** 0 = resting, 1 = flat out. Training warms the room, resting cools it. */
export function energy(o: { live: Session | null; rest: { until: number; total: number } | null; week: number; now: number }): number {
  if (!o.live) return 0.5 + 0.35 * Math.min(1, o.week);
  let done = 0, all = 0; for (const e of o.live.entries) for (const s of e.sets) if (s.kind === 'work') { all++; if (s.done) done++; }
  const base = 0.5 + 0.5 * (all ? done / all : 0), left = o.rest ? Math.max(0, (o.rest.until - o.now) / (o.rest.total * 1000)) : 1;
  return base - (o.rest ? 0.38 * (1 - Math.min(1, left)) : 0);
}
/** Writes the accent colours and one shared grain tile where CSS can use them. */
export function paint(s: Settings) {
  const root = document.documentElement, [a, b, c, d] = accents(s.temperature / 100);
  root.style.setProperty('--ha', a); root.style.setProperty('--hb', b); root.style.setProperty('--hc', c); root.style.setProperty('--hd', d);
  root.toggleAttribute('data-still', !s.motion); root.toggleAttribute('data-plain', !s.gradient);
}
export function makeGrain() {
  try {
    const n = 180, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, d = x.createImageData(n, n);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(), w = v > 0.5 ? 255 : 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = w; d.data[i + 3] = Math.pow(Math.random(), 1.6) * (w ? 46 : 74); }
    x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
  } catch { /* no canvas: the interface is simply smooth */ }
}
