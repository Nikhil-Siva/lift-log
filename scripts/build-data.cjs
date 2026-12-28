// Rebuilds src/data/catalog.json (facts only: name, muscles, equipment, level) and src/data/bodies.json.
// Usage: node scripts/build-data.cjs <free-exercise-db/dist/exercises.json> <react-native-body-highlighter/dist/assets>
const fs=require('fs'),path=require('path');const [,,ex,assets]=process.argv;
const M={abdominals:'abs',lats:'lats','middle back':'upper_back','lower back':'lower_back',quadriceps:'quads',shoulders:'delts',traps:'traps',calves:'calves',hamstrings:'hamstrings',glutes:'glutes',chest:'chest',triceps:'triceps',biceps:'biceps',forearms:'forearms',adductors:'adductors',abductors:'glutes',neck:'neck'};
const Q={'body only':'bodyweight','e-z curl bar':'barbell','medicine ball':'other','exercise ball':'other','foam roll':'other',kettlebells:'kettlebell',barbell:'barbell',dumbbell:'dumbbell',cable:'cable',machine:'machine',bands:'bands',other:'other'};
const d=JSON.parse(fs.readFileSync(ex));
const delt=n=>/rear|reverse fl|face pull|bent[- ]over.*(raise|lateral)/i.test(n)?'rear_delts':/lateral|side raise|side lat|upright/i.test(n)?'side_delts':'front_delts';
const seen=new Set();const out=[];
for(const x of d){if(x.category==='stretching'||/foam|smr/i.test(x.name+x.equipment))continue;const m=k=>M[k]==='delts'?delt(x.name):M[k];
 const p=[...new Set(x.primaryMuscles.map(m))],s=[...new Set(x.secondaryMuscles.map(m))].filter(y=>!p.includes(y));
 const k=x.name.toLowerCase();if(seen.has(k))continue;seen.add(k);
 out.push([x.id,x.name,p.join(','),s.join(','),Q[x.equipment]||'other',x.mechanic==='compound'?1:0,x.level[0],x.category==='cardio'?1:0]);}
out.sort((a,b)=>a[1].localeCompare(b[1]));
fs.writeFileSync('src/data/catalog.json','[\n'+out.map(r=>JSON.stringify(r)).join(',\n')+'\n]');
const g=f=>Object.values(require(path.resolve(assets,f))).find(Array.isArray).map(p=>[p.slug,Object.values(p.path||{}).flat()]);
const bod={male:{front:g('bodyFront.js'),back:g('bodyBack.js')},female:{front:g('bodyFemaleFront.js'),back:g('bodyFemaleBack.js')}};
fs.writeFileSync('src/data/bodies.json',JSON.stringify(bod));console.log(out.length);
