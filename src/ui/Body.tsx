import { memo, useId } from 'react';
import raw from '../data/bodies.json';
import type { Muscle } from '../lib/types';
// Anatomy paths: react-native-body-highlighter by Hicham ELABBASSI, MIT licence (see THIRD_PARTY.md).
type Parts = [string, string[]][];
type Bodies = Record<'male' | 'female', Record<'front' | 'back', Parts>>;
/** Some shapes start with a relative move ("m"). Alone that is fine, but joined to another shape it would start from where that one ended, and the body falls apart. This makes every start absolute without changing the shape. */
export const anchor = (d: string) => d.replace(/^\s*m\s*([-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?)[\s,]*([-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?)([\s,]*)(?=(\S?))/i, (all, x, y, _gap, next) => (all.trim()[0] === 'M' ? all : `M${x} ${y}${/[-+.\d]/.test(next) ? 'l' : ''}`));
export const BODIES = Object.fromEntries(Object.entries(raw as unknown as Bodies).map(([f, sides]) => [f, Object.fromEntries(Object.entries(sides).map(([k, parts]) => [k, parts.map(([slug, ds]) => [slug, ds.map(anchor)])]))])) as Bodies;
export const BOX = { male: { front: '0 0 724 1448', back: '724 0 724 1448' }, female: { front: '-50 -40 734 1538', back: '756 0 774 1448' } };
const FRONT: Partial<Record<Muscle, string[]>> = { chest: ['chest'], front_delts: ['deltoids'], side_delts: ['deltoids'], biceps: ['biceps'], triceps: ['triceps'], forearms: ['forearm'], abs: ['abs', 'obliques'], quads: ['quadriceps'], adductors: ['adductors'], calves: ['calves'], traps: ['trapezius'], neck: ['neck'] };
const BACK: Partial<Record<Muscle, string[]>> = { lats: ['upper-back'], upper_back: ['upper-back', 'trapezius'], traps: ['trapezius'], rear_delts: ['deltoids'], side_delts: ['deltoids'], triceps: ['triceps'], forearms: ['forearm'], lower_back: ['lower-back'], glutes: ['gluteal'], hamstrings: ['hamstring'], calves: ['calves'], adductors: ['adductors'], neck: ['neck'] };
export const bestSide = (m: Muscle[]) => (m.filter((x) => BACK[x]).length > m.filter((x) => FRONT[x]).length ? 'back' : 'front');

export const Heat = ({ id }: { id: string }) => <defs><radialGradient id={'h' + id} cx=".5" cy=".42" r=".62"><stop offset="0" stopColor="#ffd65a" /><stop offset=".42" stopColor="#ff9330" /><stop offset="1" stopColor="#ff4a34" /></radialGradient>
  <radialGradient id={'c' + id} cx=".5" cy=".42" r=".65"><stop offset="0" stopColor="#6fdcff" /><stop offset="1" stopColor="#5a63f2" /></radialGradient></defs>;
/** True when this side shows a main muscle the other side can't. */
export const shows = (m: Muscle[], side: 'front' | 'back') => m.some((x) => (side === 'front' ? FRONT[x] && !BACK[x] : BACK[x] && !FRONT[x]));

export const Body = memo(function Body({ side, primary, secondary = [], figure = 'male', label }: { side: 'front' | 'back'; primary: Muscle[]; secondary?: Muscle[]; figure?: 'male' | 'female'; label?: string }) {
  const map = side === 'front' ? FRONT : BACK, hit = (m: Muscle[]) => new Set(m.flatMap((x) => map[x] ?? []));
  const p = hit(primary), s = hit(secondary), id = useId().replace(/\W/g, '');
  return (
    <svg viewBox={BOX[figure][side]} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {/* A thermal picture: main muscles run hot, assisting muscles stay cool. Fixed colours, so the meaning never changes with the temperature setting. */}
      <Heat id={id} />
      {BODIES[figure][side].map(([slug, ds]) => <path key={slug} d={ds.join(' ')} fill={slug === 'head' || slug === 'hair' ? 'var(--bone2)' : 'var(--bone)'} stroke="var(--boneline)" strokeWidth="2" />)}
      {BODIES[figure][side].map(([slug, ds]) => (p.has(slug) || s.has(slug)) && <path key={slug + [...p].join()} className={p.has(slug) ? 'mus' : 'mus two2'} d={ds.join(' ')} fill={`url(#${p.has(slug) ? 'h' : 'c'}${id})`} />)}
    </svg>
  );
});
