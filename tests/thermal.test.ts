import { describe, expect, it } from 'vitest';
import { accents, energy, frost, GLASS, glassLevel, glassName, GRAIN, grainName, grit } from '../src/lib/thermal';
import { startSession } from '../src/lib/engine';
import { builtIn } from '../src/lib/exercises';
import { buildProgram } from '../src/lib/templates';
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
describe('temperature', () => {
  it('keeps button text readable at every setting', () => { for (let t = 0; t <= 100; t++) { const [a, b, c, d] = accents(t / 100); expect(contrast(a, '#1d0b06'), `glow ${t}`).toBeGreaterThan(4.5); expect(contrast(b, '#1d0b06'), `main ${t}`).toBeGreaterThan(4.5); expect(contrast(d, '#ffffff'), `shadow ${t}`).toBeGreaterThan(4.5); for (const x of [a, b, c, d]) expect(x).toMatch(/^#[0-9a-f]{6}$/); } });
  it('runs from blue to orange', () => { const [, cold] = accents(0), [, hot] = accents(1); expect(parseInt(cold.slice(5), 16)).toBeGreaterThan(parseInt(cold.slice(1, 3), 16)); expect(parseInt(hot.slice(1, 3), 16)).toBeGreaterThan(parseInt(hot.slice(5), 16)); });
  it('warms with every set and cools during rest', () => { const p = buildProgram('hit5'), s = startSession(p, p.days[0], builtIn, [], 2.5), at = (rest: { until: number; total: number } | null) => energy({ live: s, rest, week: 0, now: 0 }), cold = at(null); s.entries.forEach((e) => e.sets.forEach((x) => (x.done = true))); expect(at(null)).toBeGreaterThan(cold); expect(at({ until: 0, total: 60 })).toBeLessThan(at({ until: 60000, total: 60 })); expect(at({ until: -9e6, total: 60 })).toBeGreaterThanOrEqual(0); });
});
describe('glass', () => {
  it('uses the normal look until someone moves the slider', () => { expect(glassLevel({ glass: null })).toBe(GLASS); expect(glassLevel({ glass: 0 })).toBe(0); expect(glassLevel({ glass: 100 })).toBe(100); });
  it('names every part of the slider', () => expect([0, 20, 55, 90].map(glassName)).toEqual(['Solid', 'Frosted', 'Glass', 'Liquid']));
  it('gets clearer step by step, and never leaves the safe range', () => { const read = (n: number, dark: boolean) => frost(n, dark).match(/[\d.]+/g)!.map(Number); for (const dark of [true, false]) for (let n = 1; n <= 100; n++) { const [b, s, l] = read(n, dark); expect(b).toBeLessThan(read(n - 1, dark)[0]); expect(b).toBeGreaterThan(10); expect(s).toBeGreaterThanOrEqual(1); expect(l).toBeGreaterThan(0.5); } expect(frost(-5, true)).toBe(frost(0, true)); expect(frost(400, true)).toBe(frost(100, true)); });
});
describe('grain', () => {
  it('leaves the usual look alone in the middle', () => { const g = grit(GRAIN, 2); expect(g).toEqual({ speck: 0.5, strength: 1, frost: 0 }); expect(grainName(GRAIN)).toBe('Fine'); });
  it('is gone at the bottom and only ever grows', () => { expect(grit(0, 2).strength).toBe(0); for (const dpr of [1, 1.5, 3]) for (let n = 1; n <= 100; n++) { const a = grit(n - 1, dpr), b = grit(n, dpr); expect(b.speck).toBeGreaterThanOrEqual(a.speck); expect(b.strength).toBeGreaterThanOrEqual(a.strength); expect(b.frost).toBeGreaterThanOrEqual(a.frost); expect(b.speck).toBeGreaterThanOrEqual(1 / dpr); } });
});
