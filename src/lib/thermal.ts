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
/** How see-through the glass is. Untouched, it is solid for people whose device asks for less transparency. */
export const GLASS = 55;
const lessClear = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-transparency:reduce)').matches;
export const glassLevel = (s: Pick<Settings, 'glass'>) => s.glass ?? (lessClear() ? 0 : GLASS);
export const glassName = (n: number) => (n < 5 ? 'Solid' : n < 40 ? 'Frosted' : n < 75 ? 'Glass' : 'Liquid');
/** Clearer glass blurs less and shows more colour. In dark mode it also dims what is behind, so white text stays readable. */
export function frost(level: number, dark: boolean): string {
  const g = Math.min(1, Math.max(0, level / 100)), over = Math.max(0, g - 0.55);
  return `blur(${(44 - 33 * g).toFixed(1)}px) saturate(${(dark ? 1 + 0.9 * g : 1.5 - over * 0.5).toFixed(2)}) brightness(${(dark ? 1 - over * 0.9 : 1 + over * 0.2).toFixed(2)})`;
}
export const GRAIN = 40;
export const grainName = (n: number) => (n < 3 ? 'None' : n < 25 ? 'Faint' : n < 55 ? 'Fine' : n < 80 ? 'Frosted' : 'Coarse');
/** Up to the usual level only the strength changes. Past it, specks also grow and start to frost the glass itself.
    speck: size in CSS pixels, never smaller than the screen can draw. strength: 1 is the usual look. frost: grain on the cards. */
export function grit(level: number, dpr: number) {
  const n = Math.min(100, Math.max(0, level)), over = Math.max(0, n - GRAIN) / (100 - GRAIN);
  return { speck: Math.max(1 / dpr, 0.5) * (1 + over * 1.7), strength: n < 3 ? 0 : Math.min(1, n / GRAIN) + over * 0.7, frost: over * 0.55 };
}
/** Writes the accent colours, the grain and the glass where CSS can use them. */
export function paint(s: Settings) {
  const root = document.documentElement, [a, b, c, d] = accents(s.temperature / 100), n = glassLevel(s), put = (k: string, v: string) => root.style.setProperty(k, v);
  put('--ha', a); put('--hb', b); put('--hc', c); put('--hd', d); put('--g', String(n / 100)); put('--frostd', frost(n, true)); put('--frostl', frost(n, false));
  const g = grit(s.grain, devicePixelRatio || 1); put('--gs', `${(TILE * g.speck).toFixed(2)}px`); put('--gk', g.strength.toFixed(3)); put('--gf', g.frost.toFixed(3));
  root.toggleAttribute('data-still', !s.motion); root.toggleAttribute('data-plain', !s.gradient); root.toggleAttribute('data-solid', n < 3);
}
const TILE = 192; let ratio = 0;
/** One shared tile of fine film grain. Specks are as small as the screen allows, and neighbours are pushed apart so they don't clump into blotches. Sharper screens show smaller specks, so those get a little more strength. */
export function makeGrain() {
  const dpr = devicePixelRatio || 1; if (dpr === ratio) return; ratio = dpr;
  try {
    const n = TILE, strong = Math.min(1.6, 0.95 + Math.max(0, dpr - 1.5) * 0.5), at = (x: number, y: number) => ((y + n) % n) * n + ((x + n) % n), v = Float32Array.from({ length: n * n }, () => Math.random());
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, d = x.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let near = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) near += v[at(i + p, j + q)];
      const e = (v[at(i, j)] - 0.5 - (near / 9 - 0.5) * 0.8) * strong, k = at(i, j) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = e > 0 ? 255 : 0; d.data[k + 3] = Math.min(110, Math.abs(e) * (e > 0 ? 50 : 80));
    }
    x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
  } catch { /* no canvas: the interface is simply smooth */ }
}
