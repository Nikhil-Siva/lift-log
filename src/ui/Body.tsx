import { memo } from 'react';
import raw from '../data/bodies.json';
import type { Muscle } from '../lib/types';
// Anatomy paths: react-native-body-highlighter by Hicham ELABBASSI, MIT licence (see THIRD_PARTY.md).
type Parts = [string, string[]][];
const BODIES = raw as unknown as Record<'male' | 'female', Record<'front' | 'back', Parts>>;
const BOX = { male: { front: '0 0 724 1448', back: '724 0 724 1448' }, female: { front: '-50 -40 734 1538', back: '756 0 774 1448' } };
const FRONT: Partial<Record<Muscle, string[]>> = { chest: ['chest'], front_delts: ['deltoids'], side_delts: ['deltoids'], biceps: ['biceps'], triceps: ['triceps'], forearms: ['forearm'], abs: ['abs', 'obliques'], quads: ['quadriceps'], adductors: ['adductors'], calves: ['calves'], traps: ['trapezius'], neck: ['neck'] };
const BACK: Partial<Record<Muscle, string[]>> = { lats: ['upper-back'], upper_back: ['upper-back', 'trapezius'], traps: ['trapezius'], rear_delts: ['deltoids'], side_delts: ['deltoids'], triceps: ['triceps'], forearms: ['forearm'], lower_back: ['lower-back'], glutes: ['gluteal'], hamstrings: ['hamstring'], calves: ['calves'], adductors: ['adductors'], neck: ['neck'] };
export const bestSide = (m: Muscle[]) => (m.filter((x) => BACK[x]).length > m.filter((x) => FRONT[x]).length ? 'back' : 'front');

/** True when this side shows a main muscle the other side can't. */
export const shows = (m: Muscle[], side: 'front' | 'back') => m.some((x) => (side === 'front' ? FRONT[x] && !BACK[x] : BACK[x] && !FRONT[x]));

export const Body = memo(function Body({ side, primary, secondary = [], figure = 'male', label }: { side: 'front' | 'back'; primary: Muscle[]; secondary?: Muscle[]; figure?: 'male' | 'female'; label?: string }) {
  const map = side === 'front' ? FRONT : BACK, hit = (m: Muscle[]) => new Set(m.flatMap((x) => map[x] ?? []));
  const p = hit(primary), s = hit(secondary);
  return (
    <svg viewBox={BOX[figure][side]} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {BODIES[figure][side].map(([slug, ds]) => (
        <path key={slug} d={ds.join(' ')} fill={p.has(slug) ? 'var(--mag)' : s.has(slug) ? 'var(--mag2)' : slug === 'head' || slug === 'hair' ? 'var(--bone2)' : 'var(--bone)'} />
      ))}
    </svg>
  );
});
