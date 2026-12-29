import { describe, expect, it } from 'vitest';
import raw from '../src/data/bodies.json';
import { anchor, BODIES } from '../src/ui/Body';

describe('body drawings', () => {
  it('every shape starts at an absolute point, so shapes can be joined', () => { let n = 0; for (const f of Object.values(BODIES)) for (const s of Object.values(f)) for (const [slug, ds] of s) for (const d of ds) { n++; expect(d.startsWith('M'), slug).toBe(true); } expect(n).toBeGreaterThan(300); });
  it('leaves shapes that were already absolute alone', () => { for (const s of ['front', 'back'] as const) (raw as unknown as typeof BODIES).male[s].forEach(([, ds], i) => expect(BODIES.male[s][i][1]).toEqual(ds)); });
  it('keeps the lines that follow a relative start relative', () => { expect(anchor('m10.5.25 3-4c1 1 2 2 3 3z')).toBe('M10.5 .25l3-4c1 1 2 2 3 3z'); expect(anchor('m 10,-20c1 1 2 2 3 3z')).toBe('M10 -20c1 1 2 2 3 3z'); expect(anchor('M1 2 3 4z')).toBe('M1 2 3 4z'); });
});
