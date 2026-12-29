import { workSets } from './engine';
import { MUSCLES } from './exercises';
import type { Entry, Exercise, Felt, Muscle, Place, Session, Source } from './types';

/* ---------- the map ---------- */
export const PLACES: Record<Place, { name: string; muscles: Muscle[] }> = {
  chest: { name: 'Chest', muscles: ['chest'] }, front_delt: { name: 'Front of shoulder', muscles: ['front_delts', 'side_delts'] }, rear_delt: { name: 'Back of shoulder', muscles: ['rear_delts', 'side_delts'] },
  traps: { name: 'Top of shoulders', muscles: ['traps'] }, mid_back: { name: 'Between shoulder blades', muscles: ['upper_back', 'traps'] }, lats: { name: 'Sides of back', muscles: ['lats', 'upper_back'] }, lower_back: { name: 'Lower back', muscles: ['lower_back'] },
  biceps: { name: 'Biceps', muscles: ['biceps'] }, triceps: { name: 'Triceps', muscles: ['triceps'] }, forearms: { name: 'Forearms', muscles: ['forearms'] }, abs: { name: 'Abs', muscles: ['abs'] },
  glutes: { name: 'Glutes', muscles: ['glutes'] }, quads: { name: 'Front of thighs', muscles: ['quads'] }, hamstrings: { name: 'Back of thighs', muscles: ['hamstrings'] }, adductors: { name: 'Inner thighs', muscles: ['adductors'] },
  calves: { name: 'Calves', muscles: ['calves'] }, shins: { name: 'Shins', muscles: [] }, neck: { name: 'Neck', muscles: ['neck'] },
};
/** Which place each shape on the drawing belongs to. Shapes left out (head, hands, joints) don't count as a muscle. */
export const SHAPES: Record<'front' | 'back', Record<string, Place>> = {
  front: { chest: 'chest', deltoids: 'front_delt', trapezius: 'traps', neck: 'neck', biceps: 'biceps', triceps: 'triceps', forearm: 'forearms', abs: 'abs', obliques: 'abs', quadriceps: 'quads', adductors: 'adductors', calves: 'calves', tibialis: 'shins' },
  back: { deltoids: 'rear_delt', trapezius: 'mid_back', neck: 'neck', 'upper-back': 'lats', 'lower-back': 'lower_back', triceps: 'triceps', forearm: 'forearms', gluteal: 'glutes', hamstring: 'hamstrings', adductors: 'adductors', calves: 'calves' },
};
/** Assisting muscles that are a fine place to feel these lifts most. */
const ALSO: Record<string, Place[]> = { rdl: ['glutes'], 'db-rdl': ['glutes'], deadlift: ['glutes', 'lower_back'], 'back-squat': ['glutes'], 'bulgarian-split': ['glutes'], 'hammer-curl': ['forearms'], 'face-pull': ['mid_back'], 'pull-up': ['mid_back'] };
const LEGS: Muscle[] = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors'];
export const isLegs = (ex?: Exercise) => !!ex?.primary.some((m) => LEGS.includes(m));
export const isRight = (ex: Exercise, p: Place | 'none') => p !== 'none' && (PLACES[p].muscles.some((m) => ex.primary.includes(m)) || !!ALSO[ex.id]?.includes(p));
export const targetName = (ex: Exercise) => ex.primary.map((m) => MUSCLES[m].toLowerCase()).join(' and ');
/** Hip flexors sit at the top of the thigh, so ab exercises call that spot by a clearer name. */
export const placeName = (p: Place | 'none', ex?: Exercise) => (p === 'none' ? 'Nowhere in particular' : p === 'quads' && ex?.primary.includes('abs') ? 'Front of hips' : PLACES[p].name);

const at = (m: Muscle): Place => ({ chest: 'chest', lats: 'lats', upper_back: 'mid_back', traps: 'traps', lower_back: 'lower_back', front_delts: 'front_delt', side_delts: 'front_delt', rear_delts: 'rear_delt', biceps: 'biceps', triceps: 'triceps', forearms: 'forearms', abs: 'abs', quads: 'quads', hamstrings: 'hamstrings', glutes: 'glutes', calves: 'calves', adductors: 'adductors', neck: 'neck' } as const)[m];
/** One-tap answers under the map: the target, its helpers and the usual wrong places, in body order so none looks like the right one. */
export function likely(ex: Exercise): Place[] {
  const s = new Set<Place>([...ex.primary, ...ex.secondary].map(at)); (Object.keys(FIXES[ex.id] ?? {}) as (Place | 'none')[]).forEach((p) => p !== 'none' && s.add(p));
  if (s.size < 3) (Object.keys(GENERAL[group(ex)] ?? {}) as (Place | 'none')[]).forEach((p) => p !== 'none' && s.size < 4 && s.add(p));
  return (Object.keys(PLACES) as Place[]).filter((p) => s.has(p)).slice(0, 7);
}

/* ---------- one fix at a time ---------- */
const SRC = {
  press: { label: 'Bench press form, Built With Science', url: 'https://builtwithscience.com/fitness-tips/barbell-bench-press/' },
  overhead: { label: 'Overhead press mistakes, BarBend', url: 'https://barbend.com/overhead-press-plateau' },
  pull: { label: 'Feeling your back, Generation Iron', url: 'https://generationiron.com/3-ways-to-feel-your-back/' },
  pullover: { label: 'Straight-arm pulldown, Athlean-X', url: 'https://learn.athleanx.com/articles/back-for-men/how-to-do-a-straight-arm-pulldown' },
  side: { label: 'Side delts and traps, Built With Science', url: 'https://builtwithscience.com/fitness-tips/how-to-build-shoulders/' },
  rear: { label: 'Rear delt exercises, Sweat', url: 'https://sweat.com/blogs/fitness/rear-delt-exercises' },
  triceps: { label: 'Triceps mistakes, Bodybuilding.com', url: 'https://www.bodybuilding.com/content/nice-tri-whats-really-wrong-with-your-triceps-training.html' },
  curl: { label: 'Curl mistakes, Livestrong', url: 'https://livestrong.com/article/13722123-biceps-curl-mistakes' },
  wrist: { label: 'Wrist curls, Athlean-X', url: 'https://learn.athleanx.com/articles/how-to-do-wrist-curls' },
  squat: { label: 'Hack squat foot position, Legion', url: 'https://legionathletics.com/hack-squat' },
  hinge: { label: 'Romanian deadlift, American Council on Exercise', url: 'https://www.acefitness.org/continuing-education/prosource/january-2016/5767/' },
  legcurl: { label: 'Seated leg curls, NFPT', url: 'https://www.nfpt.com/blog/how-to-do-seated-leg-curls/' },
  calf: { label: 'Calf raises, E3 Rehab', url: 'https://e3rehab.com/how-to-grow-your-calves/' },
  crunch: { label: 'Cable crunch mistakes, Legion', url: 'https://legionathletics.com/cable-crunches' },
  hang: { label: 'Hanging knee raises, Healthline', url: 'https://www.healthline.com/health/fitness/hanging-knee-raises' },
} satisfies Record<string, Source>;
type Fixes = Partial<Record<Place | 'none', string[]>>;
type Group = keyof typeof SRC | 'other';
const SLOW = 'Go about 10% lighter, take 3 seconds to lower, and pause where the muscle is stretched.';

/** The 29 exercises in the 5-day plan. The first fix is tried first; the second only if the first didn't work. */
export const FIXES: Record<string, Fixes> = {
  'incline-db-press': { front_delt: ['Lower the bench one notch, to about 30°.', 'Pin your shoulder blades back and tuck your elbows to about 45–60° from your sides.'], triceps: ['Start with your hands a little wider and stop just short of locking out.', 'Lower deeper, until your chest stretches, and don’t rush the turnaround.'], traps: ['Pull your shoulders down, away from your ears, before the first rep.'], none: [SLOW] },
  'machine-chest-press': { front_delt: ['Raise the seat so the handles line up with the middle of your chest.', 'Pin your shoulder blades against the pad and keep them there as you push.'], triceps: ['Use the wider handles if there are any, and stop just short of locking out.', 'Pause for a second in the stretch before you push.'], traps: ['Drop your shoulders away from your ears before you push.'], none: [SLOW] },
  'seated-cable-fly': { front_delt: ['Pin your shoulder blades back and keep your hands below shoulder height.', 'Stop the stretch when your elbows are level with your body, not behind it.'], biceps: ['Keep the same soft bend in your elbows for the whole rep, as if hugging a barrel.'], triceps: ['Don’t press the handles. Keep your elbow bend fixed and sweep in a wide arc.'], forearms: ['Hold the handles loosely and push with the inside of your upper arms.'], none: [SLOW] },
  'low-high-fly': { front_delt: ['Go lighter and think of bringing your upper arms together, not lifting your hands.', 'Finish at chin height and squeeze your chest for a second.'], biceps: ['Keep your elbow bend fixed. If your forearms curl in, the weight is too heavy.'], traps: ['Keep your shoulders down as your hands come up.'], none: [SLOW] },
  'chest-supported-row': { biceps: ['Think of your hands as hooks and drive your elbows back.', 'Go about 10% lighter and hold each rep for a second with your elbows back.'], forearms: ['Use lifting straps, or loosen your grip a little.'], rear_delt: ['Bring your elbows a little closer to your sides.'], traps: ['Keep your shoulders away from your ears as you pull.'], lower_back: ['Keep your chest on the pad. If it lifts off, the weight is too heavy.'], none: ['Let your shoulder blades spread at the bottom, then squeeze them together at the top.'] },
  'wide-row': { biceps: ['Lead with your elbows, not your hands, and keep them wide.', 'Go about 10% lighter and hold each rep for a second at the top.'], rear_delt: ['Let your shoulder blades spread at the bottom, then squeeze them together at the top.'], forearms: ['Use lifting straps, or loosen your grip a little.'], traps: ['Pull your elbows back, not up, and keep your shoulders low.'], lower_back: ['Keep your chest on the pad. If it lifts off, the weight is too heavy.'], none: ['Hold each rep for a second with your shoulder blades together.'] },
  'lat-pulldown': { biceps: ['Think of your hands as hooks and drive your elbows down to your ribs.', 'Go about 10% lighter and start each rep by pulling your shoulders down.'], forearms: ['Use lifting straps, or loosen your grip a little.'], mid_back: ['Lean back less and pull your elbows down in front of you, not behind.'], rear_delt: ['Keep your elbows slightly in front of your body as they come down.'], traps: ['Start each rep by pulling your shoulders down, before your elbows bend.'], lower_back: ['Sit tall with your thighs locked under the pad, and stop swinging back.'], none: ['Reach up to a full stretch for a second, then pull slowly.'] },
  'one-arm-pulldown': { biceps: ['Drive your elbow toward your back pocket and let your hand just hold on.', 'Go about 10% lighter and pause with your elbow at your side.'], forearms: ['Use a lifting strap, or loosen your grip a little.'], mid_back: ['Pull your elbow down to your hip, not behind your back.'], traps: ['Start each rep by pulling your shoulder down, before your elbow bends.'], abs: ['Go lighter and hold your body still, so only your arm moves.'], none: ['Reach up tall until you feel your side stretch, then pull slowly.'] },
  'cable-pullover': { triceps: ['Keep a small, fixed bend in your elbows. Only your shoulders should move.', 'Go lighter. If your elbows bend and straighten, your triceps are doing the work.'], abs: ['Go lighter and keep your ribs still, so you sweep the bar instead of crunching.'], chest: ['Keep your chest up and finish with your hands beside your thighs.'], mid_back: ['Keep your shoulder blades still and sweep only your arms.'], forearms: ['Loosen your grip and press down with your palms.'], none: ['Lean forward a little and feel the stretch overhead before each rep.'] },
  'machine-shoulder-press': { traps: ['Lower the seat so the handles start by your ears, and press without shrugging.', 'Go about 10% lighter and keep your shoulders away from your ears.'], triceps: ['Lower the handles further and stop just short of locking out.'], chest: ['Sit upright with your back flat on the pad. Leaning back turns this into a chest press.'], lower_back: ['Put your feet flat, pull your ribs down and keep your lower back on the pad.'], neck: ['Look straight ahead and press without shrugging.'], none: [SLOW] },
  'reverse-pec-deck': { mid_back: ['Go lighter and sweep your hands out wide. Don’t squeeze your shoulder blades together.', 'Stop when your arms are in line with your shoulders.'], lats: ['Raise the seat or handles so your hands move at shoulder height.'], traps: ['Go lighter and keep your shoulders low.'], triceps: ['Keep a small, fixed bend in your elbows and push out with your elbows.'], forearms: ['Loosen your grip and push the handles with the edge of your hands.'], none: [SLOW] },
  'cable-rear-fly': { mid_back: ['Go lighter and sweep your hands out wide. Don’t squeeze your shoulder blades together.', 'Stop when your arms are in line with your shoulders.'], lats: ['Set the pulleys at shoulder height or a little above.'], traps: ['Go lighter and keep your shoulders low.'], triceps: ['Keep a small, fixed bend in your elbows for the whole sweep.'], forearms: ['Hold the ball at the end of the cable instead of a handle.'], none: [SLOW] },
  'cable-lateral': { traps: ['Go lighter and push your hand out toward the wall, not up.', 'Stop just below shoulder height and keep your shoulder down.'], neck: ['Go lighter, drop your shoulder and relax your neck before each rep.'], forearms: ['Loosen your grip and lead with your elbow.'], biceps: ['Keep your elbow almost straight and lead with it.'], mid_back: ['Raise your arm slightly in front of your body, not behind it.'], none: [SLOW] },
  'db-lateral': { traps: ['Go lighter and push your hands out toward the walls, not up.', 'Stop just below shoulder height and keep your shoulders down.'], neck: ['Go lighter, drop your shoulders and relax your neck before each rep.'], forearms: ['Loosen your grip and lead with your elbows.'], biceps: ['Keep your elbows almost straight and lead with them.'], mid_back: ['Raise your arms slightly in front of your body, not behind it.'], none: [SLOW] },
  'oh-triceps': { front_delt: ['Keep your upper arms still beside your ears. Only your forearms move.', 'Go about 10% lighter and stop your elbows drifting forward.'], rear_delt: ['Keep your upper arms still beside your ears. Only your forearms move.'], chest: ['Keep your elbows pointing forward. If they flare out, your chest helps.'], lats: ['Keep your upper arms still, so you bend and straighten only at the elbow.'], abs: ['Step one foot forward and go a little lighter, so holding still is easier.'], lower_back: ['Step one foot forward, squeeze your glutes and pull your ribs down.'], forearms: ['Keep your wrists straight and hold the rope loosely.'], none: ['Bend your elbows fully at the bottom and pause in the stretch.'] },
  pushdown: { front_delt: ['Pin your elbows to your sides and keep your shoulders back.', 'Go about 10% lighter. Your shoulders help when it is too heavy.'], chest: ['Stand more upright and stop leaning over the bar.'], lats: ['Start with your elbows already at your sides, so your upper arms never move.'], abs: ['Stand upright and go lighter, so you don’t crunch the weight down.'], forearms: ['Keep your wrists straight, in line with your forearms.'], none: ['Lock your arms out fully and squeeze for a second.'] },
  'incline-curl': { front_delt: ['Keep your elbows pointing at the floor. If they swing forward, your shoulders take over.', 'Go about 10% lighter and let your arms hang straight down before each rep.'], forearms: ['Keep your wrists straight. Don’t curl your hands toward you.', 'Go about 10% lighter and hold the dumbbells more loosely.'], traps: ['Keep your shoulders on the bench and stop shrugging the weight up.'], none: ['Straighten your arms fully at the bottom of each rep.'] },
  'preacher-curl': { forearms: ['Keep your wrists straight. Don’t curl your hands toward you.', 'Loosen your grip and press the back of your arms into the pad.'], front_delt: ['Lower the seat so your armpits sit over the pad and your upper arms stay flat.', 'Go about 10% lighter and keep your chest against the pad.'], traps: ['Go lighter and keep your shoulders down.'], none: ['Lower until your arms are almost straight, without bouncing.'] },
  'hammer-curl': { front_delt: ['Keep your elbows by your sides. Don’t let them swing forward.', 'Go about 10% lighter and stop the swing.'], traps: ['Keep your shoulders down and stop shrugging the weight up.'], lower_back: ['Stand tall, squeeze your glutes and go lighter.'], none: ['Lower for 3 seconds with your thumbs pointing up.'] },
  'wrist-curl': { biceps: ['Rest your whole forearm on the bench so only your wrist moves.', 'Go lighter. Your elbows should not bend at all.'], front_delt: ['Rest your forearms on the bench and relax your shoulders.'], none: ['Let the weight roll to your fingertips, then curl it all the way up.'] },
  'behind-wrist-curl': { biceps: ['Keep your arms straight and curl only your wrists.'], triceps: ['Let your arms hang and curl only your wrists.'], traps: ['Let your shoulders hang. Don’t shrug the bar up.'], none: ['Let the bar roll to your fingertips, then curl it all the way up.'] },
  'reverse-curl': { biceps: ['Keep your palms facing down and your wrists straight the whole way up.', 'Go about 10% lighter and lower for 3 seconds.'], front_delt: ['Keep your elbows by your sides. Don’t let them swing forward.'], traps: ['Go lighter and keep your shoulders down.'], none: ['Lower for 3 seconds, with your knuckles facing up.'] },
  'hack-squat': { glutes: ['Move your feet a little lower on the platform, keeping your heels down.', 'Bring your feet to hip width and let your knees travel forward.'], lower_back: ['Keep your hips flat on the pad and stop before they tuck under.', 'Go about 10% lighter and brace before every rep.'], hamstrings: ['Move your feet a little lower on the platform, keeping your heels down.'], adductors: ['Bring your feet to hip width with your toes only slightly out.'], calves: ['Push through your whole foot and keep your heels down.'], none: ['Go deeper if you can control it, and take 3 seconds to lower.'] },
  rdl: { lower_back: ['Keep the bar touching your legs, and stop when your hips can’t go further back.', 'Go about 20% lighter and brace before every rep.'], quads: ['Push your hips back instead of bending your knees. Your shins stay upright.'], calves: ['Keep your weight over the middle of your feet and soften your knees.'], forearms: ['Use lifting straps, so your grip isn’t what gives out.'], mid_back: ['Keep the bar touching your legs, so it can’t pull you forward.'], none: ['Lower for 3 seconds until you feel the backs of your thighs stretch.'] },
  'seated-leg-curl': { calves: ['Point your toes slightly and relax your feet, so your calves help less.', 'Go about 10% lighter. Straining calves mean it is too heavy.'], glutes: ['Tighten the thigh pad so your hips can’t lift off the seat.'], quads: ['Line your knees up with the machine’s hinge and tighten the thigh pad.'], lower_back: ['Keep your back on the pad and don’t arch to finish the rep.'], none: ['Lean slightly forward and take 3 seconds on the way back.'] },
  'leaned-leg-ext': { glutes: ['Hold the handles so your hips stay down on the seat.'], adductors: ['Keep your feet hip width and point your toes straight up.'], shins: ['Relax your feet and push the pad with your shins.'], abs: ['Hold the handles and rest your back, so your middle doesn’t brace so hard.'], lower_back: ['Go lighter and put a pad or towel behind your lower back.'], none: ['Hold your legs straight for a second and take 3 seconds to lower.'] },
  'standing-calf': { quads: ['Keep your knees straight but not forced. Only your ankles move.'], hamstrings: ['Stand tall and move only your ankles.'], lower_back: ['Go lighter and stand tall under the pads.'], shins: ['Rise onto the balls of your feet and relax your toes.'], none: ['Pause for 2 seconds in the bottom stretch, then rise slowly.', 'Go lighter and rise as high as you can on every rep.'] },
  'cable-crunch': { quads: ['Keep your hips still and round your back, bringing your ribs to your hips.', 'Go about 20% lighter. If your hips move, it is too heavy.'], lower_back: ['Round your back as you come down. Don’t fold with a flat back.'], lats: ['Fix the rope beside your head. Your arms only hold it.'], triceps: ['Fix the rope beside your head. Your arms only hold it.'], biceps: ['Fix the rope beside your head. Your arms only hold it.'], neck: ['Look at your knees and let your head follow your ribs.'], none: ['Breathe out hard at the bottom and hold for a second.'] },
  'hanging-knee-raise': { quads: ['Tuck your tailbone under first, then curl your hips up toward your ribs.', 'Do it slowly from a captain’s chair, and only count reps where your hips curl up.'], forearms: ['Use lifting straps, or a captain’s chair with arm pads.'], lats: ['Use a captain’s chair with arm pads, so hanging isn’t the hard part.'], front_delt: ['Pull your shoulders down before you lift your knees.'], lower_back: ['Stop the swing and tuck your tailbone under before each rep.'], none: ['Curl your hips up at the top instead of stopping when your knees are level.'] },
};
const G = (id: string): Group => ({ 'incline-db-press': 'press', 'machine-chest-press': 'press', 'seated-cable-fly': 'press', 'low-high-fly': 'press', 'cable-pullover': 'pullover', 'wrist-curl': 'wrist', 'behind-wrist-curl': 'wrist', 'cable-crunch': 'crunch', 'hanging-knee-raise': 'hang' } as Record<string, Group>)[id];
/** Which family an exercise belongs to, for general advice and its source. */
export function group(ex: Exercise): Group {
  const g = G(ex.id); if (g) return g;
  switch (ex.primary[0]) {
    case 'chest': return 'press'; case 'front_delts': return 'overhead'; case 'side_delts': return 'side'; case 'rear_delts': return 'rear'; case 'lats': case 'upper_back': return 'pull'; case 'triceps': return 'triceps'; case 'biceps': return 'curl'; case 'forearms': return /wrist/i.test(ex.name) ? 'wrist' : 'curl';
    case 'quads': return 'squat'; case 'hamstrings': return /curl/i.test(ex.name) ? 'legcurl' : 'hinge'; case 'glutes': return /deadlift|good.?morning|pull.?through|swing/i.test(ex.name) ? 'hinge' : 'other'; case 'calves': return 'calf'; case 'abs': return /hang|raise/i.test(ex.name) ? 'hang' : 'crunch'; default: return 'other';
  }
}
/** Advice for every other exercise, worded so it holds for the whole family. */
export const GENERAL: Record<Group, Fixes> = {
  press: { front_delt: ['Pin your shoulder blades back and keep them there as you push.', 'Tuck your elbows to about 45–60° from your sides.'], triceps: ['Go a little wider with your hands and stop just short of locking out.'], traps: ['Pull your shoulders down, away from your ears.'], biceps: ['Keep your elbow bend fixed for the whole rep.'] },
  overhead: { traps: ['Go lighter and press without shrugging.'], triceps: ['Lower further and stop just short of locking out.'], chest: ['Stay upright. Leaning back turns this into a chest press.'], lower_back: ['Squeeze your glutes and pull your ribs down.'] },
  pull: { biceps: ['Think of your hands as hooks and pull with your elbows.', 'Go about 10% lighter and pause at the end of each rep.'], forearms: ['Use lifting straps, or loosen your grip a little.'], traps: ['Keep your shoulders away from your ears as you pull.'], lower_back: ['Go lighter and keep your body still.'] },
  pullover: { triceps: ['Keep a small, fixed bend in your elbows. Only your shoulders should move.'] },
  side: { traps: ['Go lighter and push your hands out toward the walls, not up.'], neck: ['Go lighter, drop your shoulders and relax your neck.'], forearms: ['Loosen your grip and lead with your elbows.'] },
  rear: { mid_back: ['Go lighter and sweep your arms out wide. Don’t squeeze your shoulder blades together.'], traps: ['Go lighter and keep your shoulders low.'], lats: ['Move your hands out at shoulder height, not down by your ribs.'] },
  triceps: { front_delt: ['Keep your upper arms still. Only your forearms move.'], chest: ['Keep your elbows tucked. If they flare out, your chest helps.'], forearms: ['Keep your wrists straight, in line with your forearms.'] },
  curl: { front_delt: ['Keep your elbows still. If they swing forward, your shoulders take over.'], forearms: ['Keep your wrists straight. Don’t curl your hands toward you.'], biceps: ['Keep your palms facing down and your wrists straight.'], traps: ['Go lighter and keep your shoulders down.'], lower_back: ['Stand tall, squeeze your glutes and go lighter.'] },
  wrist: { biceps: ['Rest your forearms so only your wrists move.'] },
  squat: { glutes: ['Let your knees travel forward and stay more upright.'], lower_back: ['Go lighter, brace before every rep and stop before your hips tuck under.'], hamstrings: ['Let your knees travel forward and keep your heels down.'], adductors: ['Bring your feet a little closer together.'] },
  hinge: { lower_back: ['Keep the weight close to your legs, and stop when your hips can’t go further back.', 'Go about 20% lighter and brace before every rep.'], quads: ['Push your hips back instead of bending your knees.'], forearms: ['Use lifting straps, so your grip isn’t what gives out.'] },
  legcurl: { calves: ['Point your toes slightly and relax your feet, so your calves help less.'], lower_back: ['Keep your hips down and don’t arch to finish the rep.'], glutes: ['Keep your hips pressed down and move only your lower legs.'] },
  calf: { quads: ['Move only your ankles.'], shins: ['Rise onto the balls of your feet and relax your toes.'], none: ['Pause for 2 seconds in the bottom stretch, then rise slowly.'] },
  crunch: { quads: ['Curl your ribs toward your hips instead of folding at the hips.'], lower_back: ['Round your back as you curl and go lighter.'], neck: ['Look at your knees and let your head follow your ribs.'] },
  hang: { quads: ['Tuck your tailbone under first, then curl your hips up toward your ribs.'], forearms: ['Use lifting straps, or arm pads if there are any.'], lower_back: ['Stop the swing and tuck your tailbone under before each rep.'] },
  other: { lower_back: ['Go lighter, squeeze your glutes and pull your ribs down.'], quads: ['Push through your heels.'], hamstrings: ['Bring your heels a little closer to you.'] },
};
/** One change to try. The second time in a row it is felt in the same wrong place, a different one. */
export function fixFor(ex: Exercise, p: Place | 'none', before = 0): { text: string; source?: Source } {
  const g = group(ex), own = FIXES[ex.id]?.[p], list = own ?? GENERAL[g][p], text = list?.[Math.min(before, list.length - 1)];
  if (text) return { text, source: g === 'other' || p === 'none' ? undefined : SRC[g] };
  return { text: before ? 'Do one light set before your working sets, thinking only about the ' + targetName(ex) + '.' : SLOW };
}

/* ---------- history ---------- */
export interface Answer { at: number; felt: Felt; note: string | undefined }
/** Every time this exercise was done, oldest first, with the answer if there was one. */
export const feltHistory = (ss: Session[], exId: string) => ss.flatMap((s) => s.entries.filter((e) => e.exId === exId && workSets(e).length).map((e) => ({ at: s.startedAt, felt: e.felt, note: e.note }))).sort((a, b) => a.at - b.at);
export const answers = (ss: Session[], exId: string) => feltHistory(ss, exId).filter((x): x is Answer => !!x.felt?.place);
const EVERY = 4;
/** First 3 times, always. After that every 4th time, or the next time if it was felt in the wrong place. Two ignored in a row also means every 4th time. */
export function shouldAsk(ex: Exercise | undefined, ss: Session[]): boolean {
  if (!ex || ex.cardio || !ex.primary.length) return false;
  const h = feltHistory(ss, ex.id), a = h.filter((x) => x.felt?.place), last = h.map((x) => !!x.felt).lastIndexOf(true), since = h.length - 1 - last;
  const ignored = h.filter((x) => x.felt).slice(-2); if (ignored.length === 2 && ignored.every((x) => x.felt!.place === null)) return since >= EVERY - 1;
  if (a.length < 3 || !a[a.length - 1].felt!.ok) return true;
  return since >= EVERY - 1;
}
/** How many times in a row, up to now, it was felt in the wrong place. */
export function missesInRow(ss: Session[], exId: string): number { const a = answers(ss, exId); let n = 0; for (let i = a.length - 1; i >= 0 && !a[i].felt.ok; i--) n++; return n; }
export const SWAP_AFTER = 3;
/** What to show at the start of this exercise: the setup that worked, or the change to try. */
export function tip(ss: Session[], exId: string): { kind: 'setup' | 'try'; text: string } | null {
  const a = answers(ss, exId), last = a[a.length - 1]; if (!last) return null;
  if (!last.felt.ok) return last.felt.fix ? { kind: 'try', text: last.felt.fix } : null;
  const good = [...a].reverse().find((x) => x.felt.ok && x.note?.trim()); return good ? { kind: 'setup', text: good.note!.trim() } : null;
}
export interface Suits { exId: string; right: number; total: number; ok: boolean; last: Place | 'none' }
/** One line per exercise with an answer. Those felt in the right place come first. */
export function suits(ss: Session[]): Suits[] {
  return [...new Set(ss.flatMap((s) => s.entries.filter((e) => e.felt?.place).map((e) => e.exId)))].map((exId) => { const a = answers(ss, exId).slice(-6); return { exId, right: a.filter((x) => x.felt.ok).length, total: a.length, ok: !!a[a.length - 1]?.felt.ok, last: a[a.length - 1]?.felt.place as Place | 'none' }; })
    .filter((x) => x.total).sort((a, b) => +b.ok - +a.ok || b.right / b.total - a.right / a.total || b.total - a.total);
}
/** A different exercise for the same muscle: one that already works for this person, or the usual stand-in. */
export function instead(ex: Exercise, all: Exercise[], ss: Session[], opts: { avoid?: string[]; dumbbells?: boolean } = {}): Exercise | null {
  const good = new Map(suits(ss).map((x) => [x.exId, x])), avoid = new Set([ex.id, ...(opts.avoid ?? [])]);
  const fits = all.filter((e) => !avoid.has(e.id) && !e.cardio && e.primary[0] === ex.primary[0] && good.get(e.id)?.ok !== false && (e.sources?.length || e.custom || good.has(e.id)) && (!opts.dumbbells || ['dumbbell', 'bodyweight'].includes(e.equipment)));
  const score = (e: Exercise) => (good.get(e.id)?.ok ? 100 : 0) + (e.id === ex.alt ? 5 : 0) + (e.compound === ex.compound ? 8 : 0) + (e.equipment === ex.equipment ? 3 : 0) + (e.grade === 'direct' ? 2 : e.grade === 'indirect' ? 1 : 0);
  return fits.sort((a, b) => score(b) - score(a))[0] ?? null;
}
/** Entries whose last hard set is done and that haven't been asked about yet. */
export const finished = (e: Entry) => { const w = e.sets.filter((s) => s.kind !== 'warmup'); return w.length > 0 && w.every((s) => s.done || s.skipped) && workSets(e).length > 0; };
