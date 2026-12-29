import { useId, useRef, type MouseEvent } from 'react';
import type { Side, Spot } from '../lib/types';
import { BODIES, BOX, Heat } from './Body';

type Fig = 'male' | 'female'; type Face = 'front' | 'back';
/** Closer views, so arms and shoulders are big enough to tap. */
const CROP: Record<'upper' | 'lower', Record<Fig, Record<Face, string>>> = {
  upper: { male: { front: '112 225 504 520', back: '831 215 504 520' }, female: { front: '66 245 508 520', back: '888 235 508 520' } },
  lower: { male: { front: '174 470 380 880', back: '893 470 380 880' }, female: { front: '128 500 380 920', back: '952 500 380 920' } },
};
/** Joints have no shape of their own, so they get a dot. [spot, x of the left one on screen, y, x of the right one] */
const DOTS: Record<Fig, Record<Face, [Spot, number, number, number?][]>> = {
  male: { front: [['shoulder', 232, 345, 496], ['elbow', 170, 508, 558], ['wrist', 118, 690, 610], ['hip', 266, 655, 462], ['knee', 288, 985, 440], ['ankle', 291, 1240, 437], ['neck', 364, 285]], back: [['neck', 1083, 262], ['shoulder', 950, 345, 1216], ['elbow', 912, 532, 1256], ['wrist', 856, 690, 1312], ['lower_back', 1083, 590], ['knee', 1006, 985, 1161], ['ankle', 1006, 1275, 1160]] },
  female: { front: [['shoulder', 205, 325, 440], ['elbow', 146, 503, 495], ['wrist', 78, 650, 564], ['hip', 222, 632, 420], ['knee', 258, 1012, 370], ['ankle', 264, 1345, 362], ['neck', 316, 285]], back: [['neck', 1142, 262], ['shoulder', 1024, 330, 1262], ['elbow', 985, 503, 1303], ['wrist', 905, 645, 1383], ['lower_back', 1142, 562], ['knee', 1072, 992, 1212], ['ankle', 1072, 1350, 1200]] },
};
const MID: Record<Fig, Record<Face, number>> = { male: { front: 364, back: 1083 }, female: { front: 319, back: 1142 } };
/** Which of the person's own sides an x position is on. The front view faces you, so it is mirrored. */
const sideAt = (x: number, fig: Fig, face: Face): Side => ((x < MID[fig][face]) === (face === 'back') ? 'left' : 'right');

/** A body drawing that takes taps. It picks the nearest part, so a thumb doesn't have to be exact.
 *  The drawing is hidden from screen readers: every use also offers the same choices as buttons or a list. */
export function TapMap<T extends string>({ figure, view = 'full', shapes, dots, hot, cool, onPick, height }: { figure: Fig; view?: 'upper' | 'lower' | 'full'; shapes: Record<Face, Record<string, T>>; dots?: { spot: Spot; side?: Side } | true; hot?: (p: T, side: Side) => boolean; cool?: (p: T, side: Side) => boolean; onPick?: (p: T, side: Side) => void; height: number }) {
  return <div className={`tapmap ${onPick ? 'live-map' : ''}`} style={{ ['--mh' as string]: `${height}px` }} aria-hidden="true">{(['front', 'back'] as const).map((f) => <One key={f} {...{ figure, view, face: f, map: shapes[f], dots, hot, cool, onPick }} />)}</div>;
}
function One<T extends string>({ figure, view, face, map, dots, hot, cool, onPick }: { figure: Fig; view: 'upper' | 'lower' | 'full'; face: Face; map: Record<string, T>; dots?: { spot: Spot; side?: Side } | true; hot?: (p: T, side: Side) => boolean; cool?: (p: T, side: Side) => boolean; onPick?: (p: T, side: Side) => void }) {
  const ref = useRef<SVGSVGElement>(null), id = useId().replace(/\W/g, ''), parts = BODIES[figure][face].flatMap(([slug, ds]) => ds.map((d, i) => ({ slug, d, key: slug + i, x: middle(d) })));
  const chosen = typeof dots === 'object' ? dots : null;
  const tap = (e: MouseEvent) => {
    const svg = ref.current!, m = svg.getScreenCTM(); if (!m || !onPick) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), reach = 30 / m.a, near = Math.max(34, 12 / m.a); let best: { p: T; d: number; x: number } | null = null;
    if (dots) for (const [spot, x1, y, x2] of DOTS[figure][face]) for (const x of [x1, x2]) if (x != null) { const d = Math.hypot(p.x - x, p.y - y); if (d <= near && (!best || d < best.d)) best = { p: spot as unknown as T, d, x }; }
    if (!best) svg.querySelectorAll<SVGPathElement>('path[data-p]').forEach((el) => {
      let d = Infinity; if (el.isPointInFill(p)) d = 0; else { const n = el.getTotalLength(); for (let i = 0; i < 24; i++) { const q = el.getPointAtLength((n * i) / 24); d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y)); } }
      if (d <= reach && (!best || d < best.d)) best = { p: el.dataset.p as T, d, x: p.x };
    });
    const b = best as { p: T; x: number } | null; if (b) onPick(b.p, sideAt(b.x, figure, face));
  };
  return <figure><svg ref={ref} viewBox={view === 'full' ? BOX[figure][face] : CROP[view][figure][face]} onClick={onPick ? tap : undefined}>
    <Heat id={id} />
    {parts.map(({ slug, d, key, x }) => { const p = map[slug], side = sideAt(x, figure, face), h = p && hot?.(p, side), c = !h && p && cool?.(p, side); return <path key={key} d={d} data-p={p} className={h || c ? 'mus' : undefined} fill={h ? `url(#h${id})` : c ? `url(#c${id})` : slug === 'head' || slug === 'hair' ? 'var(--bone2)' : 'var(--bone)'} stroke="var(--boneline)" strokeWidth="2" />; })}
    {dots && DOTS[figure][face].flatMap(([spot, x1, y, x2]) => [x1, x2].filter((x): x is number => x != null).map((x) => { const on = chosen?.spot === spot && (x2 == null || !chosen.side || chosen.side === 'both' || chosen.side === sideAt(x, figure, face)); return <circle key={spot + x} cx={x} cy={y} r={on ? 34 : 19} className={on ? 'jdot on' : 'jdot'} />; }))}
  </svg><figcaption>{face === 'front' ? 'Front' : 'Back'}</figcaption></figure>;
}
/** The horizontal start of a shape is enough to tell which half of the body it is on. */
const middle = (d: string) => Number(/-?\d*\.?\d+/.exec(d)?.[0] ?? 0);
