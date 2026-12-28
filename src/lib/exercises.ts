import catalog from '../data/catalog.json';
import type { Equipment, Exercise, Grade, Muscle, Source } from './types';

export const MUSCLES: Record<Muscle, string> = {
  chest: 'Chest', lats: 'Lats', upper_back: 'Upper back', traps: 'Traps', lower_back: 'Lower back',
  front_delts: 'Front delts', side_delts: 'Side delts', rear_delts: 'Rear delts', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', abs: 'Abs', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves',
  adductors: 'Adductors', neck: 'Neck',
};
export const EQUIPMENT: Record<Equipment, string> = {
  barbell: 'Barbell', dumbbell: 'Dumbbell', cable: 'Cable', machine: 'Machine', bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell', bands: 'Bands', other: 'Other',
};
export const GRADES: Record<Grade, { label: string; about: string }> = {
  direct: { label: 'Direct study', about: 'A training study measured muscle growth from this exercise or this exact variation.' },
  indirect: { label: 'Indirect evidence', about: 'Supported by studies on similar exercises, muscle activation or training position, not this exact exercise.' },
  coach: { label: 'Coach consensus', about: 'Widely recommended by evidence-minded coaches. No direct growth study found.' },
};

const S = {
  triceps: { label: 'Maeo et al. 2023, Eur J Sport Sci', url: 'https://pubmed.ncbi.nlm.nih.gov/35819335/' },
  curls: { label: 'Preacher vs incline curls, Int J Sports Med 2025', url: 'https://pubmed.ncbi.nlm.nih.gov/39809454/' },
  bayesian: { label: 'Preacher vs Bayesian cable curls, 2025', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11906226/' },
  legcurl: { label: 'Maeo et al. 2021, Med Sci Sports Exerc', url: 'https://pubmed.ncbi.nlm.nih.gov/33009197/' },
  calf: { label: 'Kinoshita et al. 2023, Front Physiol', url: 'https://www.frontiersin.org/articles/10.3389/fphys.2023.1272106/full' },
  legext: { label: 'Hip angle in leg extensions, J Sports Sci 2025', url: 'https://pubmed.ncbi.nlm.nih.gov/39699974/' },
  lateral: { label: 'Larsen et al. 2025, Front Physiol', url: 'https://www.frontiersin.org/articles/10.3389/fphys.2025.1611468/full' },
  incline: { label: 'Horizontal vs incline press, 2020', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7449336' },
  machine: { label: 'Free weights vs machines meta-analysis, 2023', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10426227/' },
  glutes: { label: 'Hip thrust vs back squat, 2023', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10593473/' },
  lengthened: { label: 'Wolf et al. 2025, PeerJ', url: 'https://peerj.com/articles/18904' },
  nChest: { label: 'Jeff Nippard chest ranking (BarBend)', url: 'https://barbend.com/news/jeff-nippard-ranks-chest-exercises-for-hypertrophy/' },
  nBack: { label: 'Jeff Nippard back ranking (BarBend)', url: 'https://barbend.com/news/jeff-nippard-ranks-best-and-worst-back-exercises/' },
  nDelts: { label: 'Jeff Nippard shoulder ranking (BarBend)', url: 'https://barbend.com/news/best-worst-shoulder-exercises-tier-list/' },
  nAll: { label: 'Jeff Nippard, best exercise per muscle (YouTube)', url: 'https://www.youtube.com/watch?v=XFpT41748hM' },
  nQuads: { label: 'Jeff Nippard quad ranking (YouTube)', url: 'https://www.youtube.com/watch?v=kIXcoivzGf8' },
  forearm: { label: 'Jeremy Ethier forearm guide (Built With Science)', url: 'https://builtwithscience.com/fitness-tips/forearm-exercises/' },
  abs: { label: 'Legion ab training guide', url: 'https://legionathletics.com/best-ab-exercises/' },
} satisfies Record<string, Source>;

type Row = [string, string, string, string, Equipment, 0|1, Grade, string, (keyof typeof S)[], string, string?];
// id, name, primary, secondary, equipment, compound, grade, why, sources, cues separated by |, dumbbell alternative
const ROWS: Row[] = [
  ['incline-db-press','Incline dumbbell press','chest','front_delts,triceps','dumbbell',1,'indirect','Incline barbell pressing grew the upper chest more than flat pressing at one measured site in untrained men. Dumbbells use the same angle.',['incline'],'Set the bench to about 30–45°|Lower until you feel a stretch across the chest|Keep your shoulder blades pinned back'],
  ['smith-incline-press','Smith machine incline press','chest','front_delts,triceps','machine',1,'indirect','Same incline angle as the study, with a fixed path that makes failure safer. Machines and free weights build similar size.',['incline','machine'],'Set the safety stops just below chest height|Touch the upper chest under control|Drive up without locking hard','incline-db-press'],
  ['machine-chest-press','Machine chest press','chest','front_delts,triceps','machine',1,'indirect','Stable and safe to take to failure alone. Ranked in the top tier by Jeff Nippard; machines match free weights for size.',['nChest','machine'],'Handles level with mid-chest|Pause briefly in the stretch|Stop when the handles no longer move','flat-db-press'],
  ['flat-db-press','Flat dumbbell press','chest','front_delts,triceps','dumbbell',1,'coach','A deep stretch with simple equipment.',['nChest'],'Lower beside the chest, elbows about 45–60°|Keep wrists over elbows'],
  ['bench-press','Barbell bench press','chest','front_delts,triceps','barbell',1,'direct','Horizontal pressing reliably grows the chest and is easy to load.',['incline'],'Use a spotter or safeties near failure|Touch the lower chest|Feet planted, blades squeezed','flat-db-press'],
  ['seated-cable-fly','Seated cable fly','chest','front_delts','cable',0,'coach','Constant tension and a deep stretch without tiring the triceps. Top tier in Jeff Nippard’s ranking.',['nChest','nAll'],'Sit on a bench between the pulleys|Soft elbows, wide arc|Let the chest stretch for a moment each rep','db-fly'],
  ['low-high-fly','Low-to-high cable fly','chest','front_delts','cable',0,'coach','Moves the arm along the upper-chest fibres without pressing.',['nChest'],'Pulleys at the bottom|Sweep up and in to eye level|Keep the ribs down','incline-db-fly'],
  ['db-fly','Dumbbell fly','chest','front_delts','dumbbell',0,'indirect','Loads the chest hardest where it is stretched.',['lengthened'],'Light weight, soft elbows|Stop when your chest is fully stretched'],
  ['incline-db-fly','Incline dumbbell fly','chest','front_delts','dumbbell',0,'indirect','A stretched-position fly biased to the upper chest.',['lengthened'],'Bench at 30°|Slow on the way down'],
  ['pec-deck','Pec deck','chest','front_delts','machine',0,'coach','Easy to set up and safe to take to failure.',['nChest'],'Elbows just below shoulder height|Control the stretch','db-fly'],
  ['push-up','Push-up','chest','triceps,front_delts','bodyweight',1,'coach','A chest press you can do anywhere. Add load or raise your feet as it gets easier.',['nChest'],'Body in one line|Chest close to the floor'],
  ['chest-supported-row','Chest-supported row','upper_back','lats,rear_delts,biceps','machine',1,'coach','Named the best all-round back exercise by Jeff Nippard: stable, with a full stretch.',['nBack','nAll'],'Chest stays on the pad|Let the shoulder blades spread at the bottom|Drive elbows back','incline-db-row'],
  ['wide-row','Wide-elbow chest-supported row','upper_back','rear_delts,traps,biceps','machine',1,'coach','Flared elbows shift the work toward the upper back and rear delts.',['nBack'],'Elbows out at 60–80°|Squeeze the blades together|Slow return','incline-db-row'],
  ['incline-db-row','Incline dumbbell row','upper_back','lats,rear_delts,biceps','dumbbell',1,'coach','The dumbbell version of a chest-supported row.',['nBack'],'Lie chest-down on a 30–45° bench|Full reach at the bottom'],
  ['lat-pulldown','Lat pulldown','lats','upper_back,biceps','cable',1,'indirect','Studies on trained lifters support pulling with a full stretch, though they measured arm growth, not lats. All pulldown grips rank well with coaches.',['lengthened','nBack'],'Hands just outside shoulders|Full stretch overhead|Pull elbows to your ribs','one-arm-db-row'],
  ['one-arm-pulldown','Single-arm pulldown','lats','upper_back,biceps','cable',1,'coach','The half-kneeling version is a Nippard favourite for lat stretch.',['nBack'],'Half-kneel or sit side-on|Reach up tall|Drive the elbow to your hip','one-arm-db-row'],
  ['one-arm-db-row','One-arm dumbbell row','lats','upper_back,biceps','dumbbell',1,'coach','A simple, heavy lat builder.',['nBack'],'Brace on a bench|Pull toward the hip|Let the shoulder reach forward'],
  ['cable-pullover','Cable pullover','lats','triceps','cable',0,'coach','Works the lats while sparing the biceps, so arms stay fresh.',['nBack'],'Lean forward slightly|Arms long, sweep to your thighs|Feel the stretch overhead','db-pullover'],
  ['db-pullover','Dumbbell pullover','lats','chest,triceps','dumbbell',0,'coach','Lat work with no cable station.',['nBack'],'Lie across or along a bench|Lower behind your head under control'],
  ['pull-up','Pull-up','lats','upper_back,biceps','bodyweight',1,'coach','Add weight once you pass the rep target.',['nBack'],'Start from a dead hang|Chest toward the bar'],
  ['seated-cable-row','Seated cable row','upper_back','lats,biceps','cable',1,'coach','Horizontal cable rows sit in Nippard’s top tier.',['nBack'],'Reach forward at the start|Keep the torso mostly still','one-arm-db-row'],
  ['machine-shoulder-press','Machine shoulder press','front_delts','side_delts,triceps','machine',1,'indirect','Stable overhead pressing that is safe to fail alone. Machines match free weights for size.',['machine'],'Seat so handles start at ear height|Lower back against the pad|Press without shrugging','db-shoulder-press'],
  ['db-shoulder-press','Seated dumbbell shoulder press','front_delts','side_delts,triceps','dumbbell',1,'coach','A natural path that suits most shoulders.',['nDelts'],'Bench one notch back from upright|Lower to ear level'],
  ['overhead-press','Barbell overhead press','front_delts','triceps,side_delts','barbell',1,'coach','A strength staple that is simple to progress.',['nDelts'],'Squeeze glutes|Bar travels close to your face','db-shoulder-press'],
  ['cable-lateral','Cable lateral raise','side_delts','','cable',0,'direct','Built the side delt as well as dumbbells did in an 8-week study of trained lifters.',['lateral','nDelts'],'Pulley at about hand height|Lead with the elbow|Stop at shoulder height','db-lateral'],
  ['db-lateral','Dumbbell lateral raise','side_delts','','dumbbell',0,'direct','Matched cables for side-delt growth in an 8-week study of trained lifters.',['lateral'],'Slight forward lean|Raise out, not up|Lower for two seconds'],
  ['reverse-pec-deck','Reverse pec deck','rear_delts','upper_back','machine',0,'coach','Nippard’s pick for rear delts.',['nAll','nDelts'],'Handles at shoulder height|Sweep out wide|Don’t squeeze the blades early','rear-delt-db-fly'],
  ['cable-rear-fly','Cable rear-delt fly','rear_delts','upper_back','cable',0,'coach','Crossing the cables gives the rear delt a full stretch.',['nDelts'],'Cross the cables, no handles|Arms long, sweep out and back','rear-delt-db-fly'],
  ['rear-delt-db-fly','Chest-down rear-delt fly','rear_delts','upper_back','dumbbell',0,'coach','A strict rear-delt raise with dumbbells.',['nDelts'],'Lie chest-down on an incline bench|Thumbs neutral, sweep wide'],
  ['face-pull','Face pull','rear_delts','upper_back,traps','cable',0,'coach','Rear delts and upper back together.',['nDelts'],'Rope to eye level|Finish with hands beside your ears','rear-delt-db-fly'],
  ['oh-triceps','Overhead cable triceps extension','triceps','','cable',0,'direct','Grew the long head 28.5% against 19.6% for pushdown-style work over 12 weeks.',['triceps'],'Cable behind your head|Upper arms stay by your ears|Full bend at the bottom','oh-db-triceps'],
  ['oh-db-triceps','Overhead dumbbell extension','triceps','','dumbbell',0,'indirect','Same overhead position as the cable study.',['triceps'],'One or two hands on the dumbbell|Elbows point up'],
  ['pushdown','Triceps pushdown','triceps','','cable',0,'direct','Produced solid growth in the same study and is easy on the shoulders.',['triceps'],'Elbows pinned to your sides|Lock out fully','db-kickback'],
  ['db-kickback','Dumbbell kickback','triceps','','dumbbell',0,'coach','Trains the triceps where they are fully shortened.',['nAll'],'Upper arm parallel to the floor|Straighten fully'],
  ['skullcrusher','Skullcrusher','triceps','','barbell',0,'coach','Heavy long-head work.',['triceps'],'Lower just behind your head|Keep elbows narrow','oh-db-triceps'],
  ['incline-curl','Incline dumbbell curl','biceps','forearms','dumbbell',0,'direct','Grew the upper part of the biceps region more than preacher curls did.',['curls'],'Bench at about 45–60°|Let your arms hang behind you|Keep the elbows still'],
  ['preacher-curl','Preacher curl','biceps','forearms','machine',0,'direct','Grew the lower part of the biceps region more than incline curls did.',['curls','bayesian'],'Armpits over the pad|Don’t bounce out of the bottom','db-preacher'],
  ['db-preacher','Dumbbell preacher curl','biceps','forearms','dumbbell',0,'indirect','The preacher position using the back of an incline bench.',['curls'],'Upper arm flat on the bench back|One arm at a time'],
  ['bayesian-curl','Bayesian cable curl','biceps','forearms','cable',0,'direct','Trains the biceps with the arm behind the body.',['bayesian','nAll'],'Face away from a low pulley|Step forward until the arm trails','incline-curl'],
  ['hammer-curl','Hammer curl','biceps','forearms','dumbbell',0,'coach','The neutral grip brings in the brachialis and brachioradialis.',['forearm'],'Thumbs up throughout|No swinging'],
  ['reverse-curl','Reverse curl','forearms','biceps','barbell',0,'indirect','A palms-down grip shifts work from biceps to the brachioradialis.',['forearm'],'Overhand grip at shoulder width|Wrists straight','db-reverse-curl'],
  ['db-reverse-curl','Dumbbell reverse curl','forearms','biceps','dumbbell',0,'indirect','The dumbbell version of a reverse curl.',['forearm'],'Palms down|Elbows by your sides'],
  ['wrist-curl','Wrist curl','forearms','','dumbbell',0,'coach','Directly trains the wrist flexors through a full range.',['forearm'],'Forearms on a bench|Let the weight roll to your fingertips'],
  ['behind-wrist-curl','Behind-the-back wrist curl','forearms','','barbell',0,'coach','Easier to load than seated wrist curls.',['forearm'],'Bar behind your thighs|Curl only the wrists','wrist-curl'],
  ['hack-squat','Hack squat','quads','glutes','machine',1,'indirect','Top of Nippard’s quad ranking: deep, stable and safe near failure.',['nQuads','machine'],'Feet low to mid platform|As deep as you can control|Set the stops first','goblet-squat'],
  ['back-squat','Barbell back squat','quads','glutes,adductors,lower_back','barbell',1,'direct','Grew glutes as well as hip thrusts did, and thighs more.',['glutes'],'Set safeties at the bottom position|Brace before each rep|Stop 1–2 reps short','goblet-squat'],
  ['leg-press','Leg press','quads','glutes,adductors','machine',1,'indirect','Heavy quad work with little back demand.',['machine'],'Don’t let your hips roll up|Never lock hard','goblet-squat'],
  ['goblet-squat','Goblet squat','quads','glutes','dumbbell',1,'coach','A simple squat with one dumbbell.',['nQuads'],'Hold the weight at your chest|Elbows inside your knees'],
  ['bulgarian-split','Bulgarian split squat','quads','glutes,adductors','dumbbell',1,'coach','Hard on the legs with modest weight.',['nQuads'],'Back foot on a bench|Drop straight down'],
  ['rdl','Romanian deadlift','hamstrings','glutes,lower_back','barbell',1,'indirect','Loads the hamstrings while they are stretched. Stop one rep short to protect your form.',['legcurl'],'Push your hips back|Bar brushes your legs|Stop when your back wants to round','db-rdl'],
  ['db-rdl','Dumbbell Romanian deadlift','hamstrings','glutes,lower_back','dumbbell',1,'indirect','The dumbbell version of the hinge.',['legcurl'],'Dumbbells close to your shins|Soft knees'],
  ['deadlift','Deadlift','hamstrings','glutes,lower_back,traps','barbell',1,'coach','A strength lift. Too tiring to be a first choice for size.',['nBack'],'Bar over mid-foot|Brace, then push the floor away','db-rdl'],
  ['seated-leg-curl','Seated leg curl','hamstrings','','machine',0,'direct','Grew hamstrings 14% against 9% for lying curls over 12 weeks.',['legcurl'],'Lean slightly forward|Thigh pad tight|Slow return','sliding-leg-curl'],
  ['lying-leg-curl','Lying leg curl','hamstrings','','machine',0,'direct','Works well, but slightly behind the seated version for growth.',['legcurl'],'Hips stay down|Full stretch','sliding-leg-curl'],
  ['sliding-leg-curl','Sliding leg curl','hamstrings','glutes','bodyweight',0,'coach','A leg curl with towels or sliders at home.',['legcurl'],'Heels on sliders, hips high|Slide out slowly'],
  ['leaned-leg-ext','Leaned-back leg extension','quads','','machine',0,'direct','Leaning back grew the rectus femoris more than sitting upright.',['legext'],'Slide forward and lean back to about 40° at the hip|Hold the handles|Squeeze at the top','bulgarian-split'],
  ['standing-calf','Standing calf raise','calves','','machine',0,'direct','Grew the outer calf 12.4% against 1.7% seated over 12 weeks.',['calf'],'Knees straight|Pause in the deep stretch|Rise as high as you can','db-calf'],
  ['db-calf','Single-leg dumbbell calf raise','calves','','dumbbell',0,'indirect','A straight-knee calf raise on a step.',['calf'],'Ball of the foot on a step|Full stretch each rep'],
  ['seated-calf','Seated calf raise','calves','','machine',0,'direct','Fine for the soleus, weak for the larger calf muscle.',['calf'],'Pause at the bottom','db-calf'],
  ['hip-thrust','Barbell hip thrust','glutes','hamstrings','barbell',1,'direct','Matched squats for glute growth.',['glutes'],'Chin tucked|Finish with hips level','db-rdl'],
  ['cable-crunch','Cable crunch','abs','','cable',0,'coach','Easy to add weight to, which plain crunches lack.',['abs'],'Kneel, rope by your temples|Curl ribs to hips|Hips stay still','weighted-crunch'],
  ['weighted-crunch','Weighted crunch','abs','','dumbbell',0,'coach','Hold a dumbbell on your chest and progress it.',['abs'],'Curl up, don’t sit up|Lower slowly'],
  ['hanging-knee-raise','Hanging knee raise','abs','','bodyweight',0,'coach','Works the abs when you curl the pelvis, not just the knees.',['abs'],'Curl your hips toward your ribs|No swinging'],
  ['plank','Plank','abs','','bodyweight',0,'coach','A brace drill. Log seconds as reps.',['abs'],'Squeeze glutes|Ribs down'],
];

const split = (s: string) => (s ? s.split(',') : []) as Muscle[];
export const CURATED: Exercise[] = ROWS.map(([id, name, p, s, equipment, compound, grade, why, src, cues, alt]) => ({
  id, name, primary: split(p), secondary: split(s), equipment, compound: !!compound, grade, why,
  sources: src.map((k) => S[k]), cues: cues.split('|'), alt,
}));
const names = new Set(CURATED.map((e) => e.name.toLowerCase()));
const CATALOG: Exercise[] = (catalog as unknown as [string, string, string, string, Equipment, number, string, number][])
  .filter((r) => !names.has(r[1].toLowerCase()))
  .map(([id, name, p, s, equipment, c, , cardio]) => ({ id: 'x-' + id, name, primary: split(p), secondary: split(s), equipment, compound: !!c, cardio: !!cardio }));
export const BUILT_IN: Exercise[] = [...CURATED, ...CATALOG];
const MAP = new Map(BUILT_IN.map((e) => [e.id, e]));
export const builtIn = (id: string) => MAP.get(id);

export const RESEARCH: { claim: string; detail: string; source: Source }[] = [
  { claim: 'One hard set per exercise can still build muscle', detail: '42 trained lifters did nine exercises for a single set, twice a week for eight weeks, and still progressed. Going to failure helped some size measures slightly.', source: { label: 'Hermann et al. 2025', url: 'https://pubmed.ncbi.nlm.nih.gov/40249908/' } },
  { claim: 'More weekly sets build more, with diminishing returns', detail: 'Low volume saves time but leaves some growth on the table. Indirect work is best counted as half a set, which is how this app counts it.', source: { label: 'Pelland et al. meta-regression', url: 'https://sportrxiv.org/index.php/server/preprint/view/460' } },
  { claim: 'Four weekly sets per muscle is a sensible floor', detail: 'A review of time-efficient training suggests at least four, mostly from compound lifts in the 6–15 rep range.', source: { label: 'Iversen et al. 2021', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772' } },
  { claim: 'Supersets save time without costing size', detail: 'Across 19 studies there was no meaningful difference in growth. Pairing opposing muscles let people do more reps.', source: { label: 'Superset meta-analysis, 2025', url: 'https://eprints.leedsbeckett.ac.uk/id/eprint/11908' } },
  { claim: 'Drop sets match normal sets in less time', detail: 'Growth was similar, and some versions took a half to a third of the time.', source: { label: 'Sødal et al. 2023', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10390395/' } },
  { claim: 'Lift first, then do cardio', detail: 'Lifting before endurance work favours lower-body strength.', source: { label: 'Eddens et al. 2018', url: 'https://pubmed.ncbi.nlm.nih.gov/28917030/' } },
  { claim: 'Cardio has little effect on whole-muscle growth', detail: 'One large review found no interference. Another found a small negative effect at the muscle-fibre level, so the picture is not fully settled.', source: { label: 'Concurrent training review, 2022', url: 'https://link.springer.com/article/10.1007/s40279-021-01587-7' } },
];
