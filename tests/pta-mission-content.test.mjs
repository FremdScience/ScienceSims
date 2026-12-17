import {investigations} from '../pta-ii-final-test/activities/index.js';
// PTA II unit missions (Content): structure, answer keys, chemistry and iPad fit for dist/units/u1–u7.
import test from 'node:test';import assert from 'node:assert/strict';
import {UNITS} from '../pta-ii-final-test/units/index.js';
import {ELEMENTS,MASS,orbitalsOf,configOf,fullConfigOf,shellsOf} from '../pta-ii-final-test/elements.js';
import {buildings,DISTRICTS,WATER_SITES} from '../pta-ii-final-test/city.js';
import {gradeNumeric,gradeGauge,gradeAtom,atomAnswer,electronAnswer,gradeElectrons,gradeLewis,lewisTotal,gradeSort,gradeOrder,gradeChoice,isInteractive} from '../pta-ii-final-test/missions.js';

// ---------------------------------------------------------------- helpers
const el=s=>ELEMENTS.find(e=>e.symbol===s);
const byName=n=>ELEMENTS.find(e=>e.name.toLowerCase()===String(n).toLowerCase());
const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹',SUB='₀₁₂₃₄₅₆₇₈₉';
/** Superscripts/subscripts → ASCII ('³³S²⁻' → '33S2-', 'H₃O⁺' → 'H3O+'). */
const norm=t=>String(t).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>SUP.indexOf(c)).replace(/[₀₁₂₃₄₅₆₇₈₉]/g,c=>SUB.indexOf(c)).replace(/⁺/g,'+').replace(/[⁻−]/g,'-');
const words=t=>String(t).trim().split(/\s+/).length;
const isMetal=s=>!['nonmetal','halogen','noble','metalloid'].includes(el(s).category);
/** Main-group valence electrons from the group number (He = 2). */
const valence=s=>{const e=el(s);if(s==='He')return 2;if(e.group<=2)return e.group;if(e.group>=13)return e.group-10;return null};
/** Atom counts in a formula: 'H3O+' → {H:3,O:1}. */
const atomsOf=f=>{const out={};for(const [,s,n] of norm(f).matchAll(/([A-Z][a-z]?)(\d*)/g))out[s]=(out[s]||0)+(n?Number(n):1);return out};
/** Sig figs of a written number, class rules (trailing zeros count only with a decimal point). */
const sigFigs=text=>{const m=String(text).replace(/,/g,'');const point=m.includes('.');let d=m.replace('.','').replace(/^0+/,'');if(!point)d=d.replace(/0+$/,'');return d.length};
const roundSig=(v,n)=>{const p=Math.pow(10,n-1-Math.floor(Math.log10(Math.abs(v))));return Math.round(v*p)/p};
const decimals=x=>{const s=String(x);return s.includes('.')?s.split('.')[1].length:0};
const near=(a,b,rel=.005)=>Math.abs(a-b)<=Math.abs(b)*rel+1e-12;
const AUFBAU=['1s','2s','2p','3s','3p','4s','3d','4p','5s','4d','5p','6s','4f','5d','6p','7s','5f','6d','7p'];
const CAP={s:2,p:6,d:10,f:14};
const aufbau=Z=>{const out=[];let left=Z;for(const o of AUFBAU){if(left<=0)break;const k=Math.min(CAP[o[1]],left);out.push([o,k]);left-=k}return out};
/** Atoms the mission engine's Lewis grader knows (missions.js VALENCE). */
const LEWIS_OK=new Set(['H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca','Br','I','Se','Rb','Sr','Cs','Ba']);
const INTERACTIVE=['choice','numeric','sort','order','gate','collect','deliver','build'];
const all=UNITS.flatMap(u=>u.steps.map(s=>({u,s})));
const step=id=>{const f=all.find(x=>x.s.id===id);assert.ok(f,'missing step '+id);return f.s};
const interactive=u=>u.steps.filter(s=>INTERACTIVE.includes(s.type));
const marks=buildings.map(b=>b.mark);
/** Classify one particle box: 'el' | 'cmp' | 'mixE' | 'mixC' | 'mixEC'. */
function classify(box){const kinds=[...new Set(box.map(p=>[...p].sort().join('')))],isEl=k=>new Set(k).size===1;
  if(kinds.length===1)return isEl(kinds[0])?'el':'cmp';const e=kinds.filter(isEl).length,c=kinds.length-e;return c===0?'mixE':e===0?'mixC':'mixEC'}
const countAtoms=box=>{const n={};for(const p of box)for(const a of p)n[a]=(n[a]||0)+1;return n};
function checkFigure(f,where){assert.ok(f&&typeof f==='object',where+' figure');
  if(f.kind==='particles'){assert.ok(Array.isArray(f.boxes)&&f.boxes.length>=1&&f.boxes.length<=2,where+' 1–2 boxes');
    for(const b of f.boxes){assert.ok(b.length>=1&&b.length<=8,where+' ≤ 8 particles per box');for(const p of b){assert.ok(p.length>=1&&p.length<=4);for(const a of p)assert.ok(['B','W','G'].includes(a),where+' atom colour '+a)}}
    if(f.labels)assert.equal(f.labels.length,f.boxes.length,where+' labels')}
  else if(f.kind==='bohr'){assert.ok(f.shells.length>=1&&f.shells[0]<=2&&f.shells.every(n=>n>=1&&n<=8),where+' shells')}
  else if(f.kind==='curve'){assert.ok(f.points.length>=2);for(let i=1;i<f.points.length;i++)assert.ok(f.points[i][0]>f.points[i-1][0],where+' time increases');if(f.labels)assert.equal(f.labels.length,f.points.length-1,where+' one label per segment')}
  else if(f.kind==='table'){assert.ok(f.head.length>=2&&f.head.length<=5);assert.ok(f.rows.length>=1&&f.rows.length<=6,where+' ≤ 6 rows');for(const r of f.rows)assert.equal(r.length,f.head.length,where+' row width')}
  else assert.fail(where+' unknown figure kind '+f.kind)}

// ---------------------------------------------------------------- structure
test('seven unit missions in order, each in its own district with an original contact, notes and debrief',()=>{
  assert.equal(UNITS.length,7);
  assert.deepEqual(UNITS.map(u=>u.id),['u1','u2','u3','u4','u5','u6','u7']);
  assert.deepEqual(UNITS.map(u=>u.district),['metric','mixture','heatwave','nucleus','orbital','trend','octet']);
  UNITS.forEach((u,i)=>{assert.equal(u.unit,i+1);assert.equal(u.minutes,10);const d=DISTRICTS.find(x=>x.id===u.district);assert.ok(d,u.id+' district exists');assert.equal(d.unit,u.unit,u.id+' district unit');
    for(const k of ['title','brief','debrief'])assert.ok(typeof u[k]==='string'&&u[k].length>10,u.id+' '+k);
    assert.ok(u.contact&&u.contact.name&&u.contact.role&&/^[A-Z]{2}$/.test(u.contact.initials),u.id+' contact');
    assert.ok(u.intro.length>=2&&u.intro.length<=4,u.id+' intro 2–4 lines');assert.ok(u.notes.length>=3&&u.notes.length<=6,u.id+' notes 3–6');
    assert.ok(words(u.brief)<=30,u.id+' brief is short')});
  assert.equal(new Set(UNITS.map(u=>u.contact.name)).size,7,'seven different contacts');
  assert.equal(new Set(UNITS.map(u=>u.title)).size,7);
});
test('every mission is about ten minutes: 8–12 interactive steps (U3: 13), 2–3 drives (U3: 1 land + 3 on the water), 1–3 talks; drives have sites and short labels',()=>{
  for(const u of UNITS){const n=interactive(u).length,drives=u.steps.filter(s=>s.type==='drive'),talks=u.steps.filter(s=>s.type==='talk'),u3=u.id==='u3';
    assert.ok(n>=8&&n<=(u3?13:12),`${u.id}: ${n} interactive steps`);assert.ok(drives.length>=2&&drives.length<=(u3?4:3),u.id+' drives');assert.ok(talks.length>=1&&talks.length<=3,u.id+' talks');
    assert.equal(u.steps[0].type,'talk',u.id+' opens with the contact');
    for(const s of u.steps)assert.ok(['talk','drive',...INTERACTIVE].includes(s.type),u.id+' unsupported type '+s.type);
    for(const t of talks){assert.ok(['contact','hq'].includes(t.who));assert.ok(t.text&&words(t.text)<=30,u.id+' talk is short')}
    for(const d of drives){if(d.water!==undefined){assert.equal(u.id,'u3','only Unit 3 goes on the water');assert.ok(WATER_SITES[d.water],u.id+' water site '+d.water);assert.ok(!('site' in d),u.id+' a water drive has no land site')}else assert.ok(Number.isInteger(d.site)&&d.site>=1&&d.site<=4,u.id+' site 1–4');assert.ok(d.label&&d.label.length<=24,u.id+' drive label fits the marker: '+d.label);assert.ok(d.text);
      if(d.timer!==undefined){assert.equal(u.id,'u3','only the heat-wave mission has a timer');assert.ok(d.timer>=30&&d.timer<=180)}}
    assert.equal(new Set(drives.map(d=>d.water||d.site)).size,drives.length,u.id+' each drive goes to a different site')}
  const n=UNITS.map(u=>interactive(u).length);assert.ok(n[2]>=n[6]&&n[5]>=n[6],'U3 and U6 are at least as dense as U7');
});
test('every interactive step has an id, a short prompt, a why and a 3-step hint ladder ending in a worked example',()=>{
  const ids=new Set();
  for(const {u,s} of all){if(!INTERACTIVE.includes(s.type))continue;const w=`${u.id} ${s.id}`;
    assert.ok(s.id&&s.id.startsWith(u.id+'-'),w+' id');assert.ok(!ids.has(s.id),'duplicate id '+s.id);ids.add(s.id);
    assert.ok(typeof s.prompt==='string'&&words(s.prompt)<=32,w+' prompt ≤ 32 words');
    assert.ok(typeof s.why==='string'&&s.why.length>15,w+' why');
    assert.ok(Array.isArray(s.hints)&&s.hints.length===3&&s.hints.every(h=>typeof h==='string'&&h.length>8),w+' 3 hints');
    assert.match(s.hints[2],/^Worked example/,w+' third hint is a worked example');
    if(s.type==='build')assert.ok((['atom','electrons','lewis','gauge'].includes(s.kind)||s.kind in investigations),w+' build kind')}
});
test('choice, gate, sort, order, collect and deliver answers are well-formed; wrong tips point at real wrong answers',()=>{
  const answers=[];
  for(const {u,s} of all){const w=`${u.id} ${s.id}`;
    if(s.figure)checkFigure(s.figure,w);
    if(s.type==='choice'){assert.ok(s.options.length>=2&&s.options.length<=4,w+' ≤ 4 options');assert.equal(new Set(s.options).size,s.options.length,w+' unique options');
      for(const o of s.options)assert.ok(words(o)<=13,w+' option ≤ 13 words: '+o);
      assert.ok(Number.isInteger(s.answer)&&s.answer>=0&&s.answer<s.options.length,w+' answer in range');answers.push(s.answer);
      assert.ok(s.wrong&&Object.keys(s.wrong).length>=1,w+' has wrong tips');
      for(const k of Object.keys(s.wrong||{})){const i=Number(k);assert.ok(Number.isInteger(i)&&i>=0&&i<s.options.length&&i!==s.answer,w+' wrong key '+k)}}
    if(s.type==='gate'){assert.ok(typeof s.a==='string'&&typeof s.b==='string'&&s.a!==s.b,w+' two arches');assert.ok(s.a.length<=28&&s.b.length<=28,w+' arch text fits');
      assert.ok(s.answer==='a'||s.answer==='b',w+' answer a|b');assert.ok(!('options' in s),w+' gates use a/b only');
      for(const k of Object.keys(s.wrong||{}))assert.ok((k==='a'||k==='b')&&k!==s.answer,w+' wrong key '+k);assert.ok(s.wrong?.[s.answer==='a'?'b':'a'],w+' tip for the wrong arch')}
    if(s.type==='sort'){const bins=s.bins.map(b=>b.id);assert.ok(bins.length>=2&&bins.length<=5,w+' 2–5 bins');assert.equal(new Set(bins).size,bins.length,w+' unique bins');
      assert.ok(s.items.length>=2&&s.items.length<=8,w+' ≤ 8 items');assert.equal(new Set(s.items.map(i=>i.label)).size,s.items.length,w+' unique labels');
      for(const it of s.items){assert.ok(bins.includes(it.bin),w+' item bin '+it.bin);assert.ok(it.why,w+' item why');if(it.figure)checkFigure(it.figure,w)}
      for(const b of bins)assert.ok(s.items.some(it=>it.bin===b),w+' bin used '+b);
      for(const k of Object.keys(s.wrong||{}))assert.ok(bins.includes(k),w+' wrong key is a bin: '+k)}
    if(s.type==='order'){assert.ok(s.items.length>=3&&s.items.length<=8,w+' 3–8 items');assert.deepEqual([...s.answer].sort(),[...s.items].sort(),w+' answer is a permutation');
      assert.equal(new Set(s.items).size,s.items.length);assert.ok(s.items.join()!==s.answer.join(),w+' not pre-solved')}
    if(s.type==='collect'){assert.ok(s.pickups.length>=4&&s.pickups.length<=6,w+' 4–6 pickups');assert.ok(s.need>=2&&s.need<=3,w+' need 2–3');
      assert.ok(s.pickups.filter(p=>p.ok).length>=s.need,w+' enough right rings');assert.ok(s.pickups.some(p=>!p.ok),w+' has wrong rings');
      for(const p of s.pickups){assert.equal(typeof p.ok,'boolean');assert.ok(p.label.length<=24,w+' ring label fits the marker: '+p.label);assert.ok(p.why,w+' ring why')}}
    if(s.type==='deliver'){assert.ok(el(s.answer),w+' real element');assert.ok(marks.includes(s.answer),w+' rooftop tile exists: '+s.answer);
      assert.ok(buildings.some(b=>b.mark===s.answer&&b.district===u.district),w+' tile is in the unit district');
      for(const k of Object.keys(s.wrong||{}))assert.ok(el(k)&&k!==s.answer,w+' wrong key '+k)}
    if(s.type==='numeric'){assert.ok(Number.isFinite(s.answer),w+' answer');assert.ok((s.sigfigs!==undefined)!==(s.tolerance!==undefined),w+' sigfigs XOR tolerance');
      if(s.sigfigs!==undefined){assert.equal(sigFigs(String(s.answer)),s.sigfigs,w+' answer has the stated sig figs');assert.ok(!/^\d*[1-9]0+$/.test(String(s.answer)),w+' no ambiguous trailing zeros')}
      else assert.ok(s.tolerance>=0&&s.tolerance<=.05,w+' tolerance');
      const tol=s.tolerance??0;for(const k of Object.keys(s.wrong||{})){const v=Number(k);assert.ok(Number.isFinite(v)&&(Math.abs(v-s.answer)>Math.abs(s.answer)*Math.max(tol,.001)||(s.sigfigs&&sigFigs(k)!==s.sigfigs)),w+' wrong value is really wrong: '+k)}}}
  for(let i=0;i<4;i++)assert.ok(answers.filter(a=>a===i).length<=answers.length*.5,'choice answers are spread across positions');
});

// ---------------------------------------------------------------- builders
test('atom builds: real elements, A ≥ Z, electrons ≥ 0, and the prompt names the same isotope',()=>{
  const atoms=all.filter(x=>x.s.kind==='atom');assert.ok(atoms.length>=2);
  for(const {s} of atoms){const {Z,A,charge}=s.target;assert.ok([Z,A,charge].every(Number.isInteger));const e=ELEMENTS[Z-1];assert.ok(e,s.id);assert.ok(A>=Z&&Z-charge>=0,s.id);
    const p=norm(s.prompt);assert.ok(p.includes(String(A)),s.id+' mass number in prompt');assert.ok((new RegExp(`(?<![A-Za-z])${e.symbol}(?![a-z])`).test(p)||p.toLowerCase().includes(e.name.toLowerCase())),s.id+' element in prompt');
    if(charge)assert.ok(p.includes(`${Math.abs(charge)===1?'':Math.abs(charge)}${charge>0?'+':'-'}`),s.id+' charge in prompt')}
  assert.deepEqual(step('u4-cu65').target,{Z:29,A:65,charge:2});
});
test('electron garage builds name real elements that follow simple filling order (no Cr/Cu-type exceptions)',()=>{
  const g=all.filter(x=>x.s.kind==='electrons');assert.ok(g.length>=2);assert.ok(g.some(x=>x.s.notation==='full')&&g.some(x=>x.s.notation==='noble'));
  for(const {s} of g){const e=el(s.element);assert.ok(e,s.id);assert.ok(['full','noble'].includes(s.notation));assert.deepEqual(orbitalsOf(e.number),aufbau(e.number),s.id+' is not an exception');assert.ok(e.number<=86)}
  assert.equal(fullConfigOf(25),'1s² 2s² 2p⁶ 3s² 3p⁶ 4s² 3d⁵');assert.equal(configOf(50),'[Kr] 5s² 4d¹⁰ 5p²');
});
test('Lewis keys are electron-consistent: octets (H duets), totals match valence ± charge, formula and connectivity agree',()=>{
  const L=all.filter(x=>x.s.kind==='lewis');assert.ok(L.length>=3);
  for(const {s} of L){const n=s.atoms.length;for(const a of s.atoms)assert.ok(LEWIS_OK.has(a),s.id+' grader knows '+a);
    const want=atomsOf(s.formula.replace(/[+-]\d*$/,'')),got={};for(const a of s.atoms)got[a]=(got[a]||0)+1;assert.deepEqual(got,want,s.id+' atoms match formula');
    assert.equal(s.lone.length,n);assert.ok(Number.isInteger(s.charge));
    const total=s.atoms.reduce((t,a)=>t+valence(a),0)-s.charge;
    let used=0;const around=Array(n).fill(0);
    for(const [i,j,o] of s.bonds){assert.ok(i!==j&&i>=0&&j>=0&&i<n&&j<n&&[1,2,3].includes(o),s.id+' bond');used+=2*o;around[i]+=2*o;around[j]+=2*o}
    s.lone.forEach((k,i)=>{used+=2*k;around[i]+=2*k});
    assert.equal(used,total,`${s.id}: key uses ${used} electrons, valence count is ${total}`);
    s.atoms.forEach((a,i)=>assert.equal(around[i],a==='H'?2:8,`${s.id}: ${a}#${i} has ${around[i]}`));
    const seen=new Set([0]);let grew=true;while(grew){grew=false;for(const [i,j] of s.bonds)if(seen.has(i)!==seen.has(j)){seen.add(i);seen.add(j);grew=true}}assert.equal(seen.size,n,s.id+' one connected structure')}
  assert.ok(L.some(x=>x.s.bonds.some(b=>b[2]===2))&&L.some(x=>x.s.bonds.some(b=>b[2]===3))&&L.some(x=>x.s.charge!==0),'double, triple and ion keys are all practised');
});
test('gauges are read one digit past the smallest marks',()=>{
  const G=all.filter(x=>x.s.kind==='gauge');assert.ok(step('u1-cylinder').kind==='precision'&&G.some(x=>x.s.tool==='ruler'));
  for(const {s} of G){assert.ok(s.min<s.value&&s.value<s.max,s.id);assert.ok(Number.isInteger(Math.round(s.major/s.minor*1e6)/1e6),s.id+' major/minor');
    assert.ok(Number.isInteger(Math.round((s.max-s.min)/s.major*1e6)/1e6),s.id+' range/major');assert.equal(decimals(s.value),decimals(s.minor)+1,s.id+' one estimated digit');assert.ok(s.unit)}
});

// ---------------------------------------------------------------- chemistry, recomputed
test('Unit 1: sig figs, scientific notation and the × / ÷ answers recompute',()=>{
  const sf=step('u1-sigfigs'),N={two:2,three:3,four:4};for(const it of sf.items)assert.equal(sigFigs(it.label),N[it.bin],it.label);
  const m=step('u1-multiply');assert.match(m.prompt,/4\.25 cm by 3\.1 cm/);assert.equal(roundSig(4.25*3.1,2),m.answer);assert.equal(m.sigfigs,Math.min(sigFigs('4.25'),sigFigs('3.1')));
  const d=step('u1-divide');assert.match(d.prompt,/25\.37 g.*9\.80 mL/);assert.equal(roundSig(25.37/9.80,3),d.answer);assert.equal(d.sigfigs,Math.min(sigFigs('25.37'),sigFigs('9.80')));
  const sn=step('u1-scinot'),[,c,e]=norm(sn.options[sn.answer]).match(/^([\d.]+) × 10(-?\d+)/);assert.ok(near(Number(c)*10**Number(e),0.0005090,1e-9));assert.equal(sigFigs(c),sigFigs('0.0005090'));
  for(const [i,o] of sn.options.entries())if(i!==sn.answer){const [,c2,e2]=norm(o).match(/^([\d.]+) × 10(-?\d+)/);assert.ok(!(near(Number(c2)*10**Number(e2),0.0005090,1e-9)&&Number(c2)>=1&&Number(c2)<10&&sigFigs(c2)===4),o)}
  const st=step('u1-standard');assert.match(st.prompt,/8\.15 × 10⁻³/);assert.ok(near(st.answer,8.15e-3,1e-9));
});
test('Unit 2: copies and atoms, particle diagrams, conservation and the fair test recompute',()=>{
  const cp=step('u2-copies'),terms=norm('5H₂ + 2NH₃').split(' + ');let copies=0,atoms=0;
  for(const t of terms){const [,k,f]=t.match(/^(\d*)(.*)$/),c=Number(k||1);copies+=c;atoms+=c*Object.values(atomsOf(f)).reduce((a,b)=>a+b,0)}
  assert.match(cp.prompt,/5H₂ \+ 2NH₃/);assert.equal(cp.options[cp.answer],`${copies} copies, ${atoms} atoms`);
  for(const it of step('u2-diagrams').items)assert.equal(classify(it.figure.boxes[0]),it.bin,it.label);
  for(const id of ['u2-model','u2-conserved']){const [before,after]=step(id).figure.boxes;assert.deepEqual(countAtoms(before),countAtoms(after),id+' atoms conserved');
    assert.ok(after.some(p=>!before.some(q=>q.join()===p.join())),id+' new copies form');assert.notEqual(before.length,after.length,id+' copy count changes')}
  const ft=step('u2-fairtest'),rows=ft.figure.rows,pairs=[];
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const diff=[1,2,3].filter(c=>rows[i][c]!==rows[j][c]);if(diff.length===1&&diff[0]===1)pairs.push(`Trials ${rows[i][0]} and ${rows[j][0]}`)}
  assert.deepEqual(pairs,[ft.options[ft.answer]],'exactly one fair pair for the tested variable (column 2)');
});
test('Unit 3: every energy answer recomputes from Q = m × SH × ΔT, Q = m × Hf and Q = m × Hv',()=>{
  const SH=4.184,HF=334,HV=2260;
  const melt=step('u3-melt');assert.match(melt.prompt,/120\. g/);assert.match(melt.prompt,/334/);assert.ok(near(melt.answer,120*HF/1000),'melt kJ');assert.equal(melt.unit,'kJ');
  const warm=step('u3-warm');assert.match(warm.prompt,/250\. g.*18\.0 °C to 30\.0 °C/);assert.ok(near(warm.answer,250*SH*(30.0-18.0)),'warm J');assert.equal(warm.unit,'J');
  const sh=step('u3-sh');assert.match(sh.prompt,/45\.0 g.*812 J.*20\.0 °C to 60\.0 °C/);assert.ok(near(sh.answer,812/(45.0*(60.0-20.0))),'solve for SH');
  const boil=step('u3-boil');assert.match(boil.prompt,/40\.0 g/);assert.ok(near(boil.answer,40.0*HV/1000),'boil kJ');
  const ms=step('u3-masses'),dT=m=>2000/(m*SH);assert.ok(near(dT(50.0)/dT(150),3));assert.match(ms.options[ms.answer],/^50\.0 g warms 3 times/);
  const ef=step('u3-efficiency');assert.ok(near(70.0/200*100,35));assert.match(ef.options[ef.answer],/^35\.0%.*130\. kJ/);
  const sand=step('u3-sand');assert.match(sand[sand.answer],/^Sand/,'lower SH warms more');
  const eq=step('u3-equilibrium'),rows=eq.figure.rows.map(r=>r.map(Number));const first=rows.find(r=>r[1]===r[2]);assert.equal(eq.options[eq.answer],`${first[0]} min`);
  for(const r of rows.slice(1))assert.ok(near((80-r[1])/(r[2]-20),4,1e-9),'egg data obey one energy balance');assert.ok(rows.at(-1)[1]===rows.at(-1)[2]);
  const P=step('u3-curve').figure.points,flats=[];for(let i=1;i<P.length;i++)if(P[i][1]===P[i-1][1])flats.push({seg:i,T:P[i][1],len:P[i][0]-P[i-1][0]});
  assert.deepEqual(flats.map(f=>[f.seg,f.T]),[[2,0],[4,100]],'flat segments: 2 = melting at 0 °C, 4 = boiling at 100 °C');assert.ok(near(flats[1].len/flats[0].len,HV/HF,.05),'boiling plateau is about Hv/Hf times the melting plateau');{const slope=i=>(P[i][1]-P[i-1][1])/(P[i][0]-P[i-1][0]);assert.ok(slope(3)<slope(1)*.7&&slope(3)<slope(5)*.7,'liquid water warms more slowly than ice or steam (higher SH)');
   // steady heating: width ∝ energy per gram, so melting : warming liquid : boiling = Hf : SH×100 : Hv (a long liquid section would read as more energy than melting needs)
   const w=i=>P[i][0]-P[i-1][0],liquid=SH*(P[3][1]-P[3-1][1]);assert.ok(near(w(3)/w(2),liquid/HF,.05),'liquid section vs melting plateau is to scale');assert.ok(near(w(4)/w(3),HV/liquid,.05),'boiling plateau vs liquid section is to scale')}
  assert.ok(HV>HF);assert.match(step('u3-curve').options[step('u3-curve').answer],/^Boiling/);
});
test('Unit 3 on the water: the harbor launch steps follow BOAT-DESIGN.md and use real bay sites',()=>{
  const u=UNITS.find(x=>x.id==='u3'),S=u.steps,key=s=>s.id||(s.type==='drive'?'drive:'+(s.water||s.site):s.type);
  assert.deepEqual(S.map(key),['talk','drive:1','u3-motion','u3-flow','u3-melt','u3-warm','u3-sh','talk','drive:buoys','u3-sand','u3-phase','drive:barge','talk','u3-curve','u3-boil','u3-masses','drive:docks','u3-exoendo','u3-efficiency','u3-equilibrium']);
  for(const s of S.filter(s=>s.type==='drive'&&s.water))assert.equal(s.label,WATER_SITES[s.water].label,'drive label matches the bay site');
  assert.equal(step('u3-sand').water,true,'sand vs water is a buoy gate');assert.match(step('u3-sand').prompt,/Steer the launch through the right buoy gate\.$/);
  assert.equal(step('u3-flow').water,undefined,'the hand/can arch stays on land');
  const ph=step('u3-phase');assert.equal(ph.type,'collect');assert.equal(ph.water,true);assert.equal(ph.need,3);
  assert.equal(ph.pickups.filter(p=>p.ok).length,3);assert.equal(ph.pickups.filter(p=>!p.ok).length,3);for(const p of ph.pickups)assert.ok(p.why&&p.why.length>15,'ring why: '+p.label);
  for(const p of ph.pickups)assert.equal(p.ok,!/→/.test(p.label),'a phase change holds one temperature; a range is warming or cooling: '+p.label);
  assert.match(u.brief,/harbor launch/);assert.ok(!JSON.stringify(u).includes('Steam Works'),'Steam Barge, not Steam Works');
  assert.ok(S.filter(s=>s.water).every(s=>['drive','gate','collect'].includes(s.type)),'only drive, gate and collect steps go on the water');
});
test('Unit 4: tiles, notation, isotopes and the delivery agree with the element data',()=>{
  assert.equal(MASS[30-1],'65.38');assert.match(step('u4-tile').prompt,/30 and 65\.38/);
  assert.equal(step('u4-notation').kind,'isotope');
  assert.equal(Number(MASS[31-1]).toFixed(2),'69.72');const cm=step('u4-common');assert.match(cm.options[cm.answer],/^Gallium-69/);assert.ok(Math.abs(69.72-69)<Math.abs(71-69.72));
  const dv=step('u4-ion'),[,pr]=dv.prompt.match(/(\d+) protons/);assert.equal(ELEMENTS[Number(pr)-1].symbol,dv.answer);
  for(const k of Object.keys(dv.wrong))assert.notEqual(el(k).number,Number(pr));
});
test('Unit 5: configurations, isoelectronic ions, the Bohr model and the filling map agree with the element data',()=>{
  assert.equal(step('u5-errors').kind,'repair');
  for(const pk of step('u5-argon').pickups){const [,s,k,sg]=norm(pk.label).match(/^([A-Z][a-z]?)(\d*)([+-])$/),q=(sg==='+'?1:-1)*Number(k||1);assert.equal(el(s).number-q===18,pk.ok,pk.label)}
  const bo=step('u5-bohr'),Z=bo.figure.shells.reduce((a,b)=>a+b,0),E=ELEMENTS[Z-1];assert.deepEqual(shellsOf(Z),bo.figure.shells);
  assert.ok(bo.options[bo.answer].startsWith(E.name)&&bo.options[bo.answer].includes(`${bo.figure.shells.at(-1)} valence`),'Bohr answer');
  const tk=step('u5-ticket');assert.ok(tk.prompt.includes(configOf(el(tk.answer).number)),'ticket shows the delivered element\'s configuration');
  const fl=step('u5-filling');for(let i=1;i<fl.answer.length;i++)assert.ok(AUFBAU.indexOf(fl.answer[i])>AUFBAU.indexOf(fl.answer[i-1]),'filling order');
  const db=step('u5-dblock');assert.equal(db[db.answer],`${el('Cd').period-1}d`);assert.equal(orbitalsOf(48).at(-1)[0],'4d');
  const va=step('u5-valence'),cfg=va.prompt.match(/1s².*?4p⁴/)[0],Zv=norm(cfg).split(' ').reduce((a,t)=>a+Number(t.slice(2)),0);assert.equal(cfg,fullConfigOf(Zv));
  const top=Math.max(...norm(cfg).split(' ').map(t=>Number(t[0]))),v=norm(cfg).split(' ').filter(t=>Number(t[0])===top).reduce((a,t)=>a+Number(t.slice(2)),0);
  assert.equal(va.options[va.answer],`Level ${top}; ${v} valence electrons`);
  const cap={s:[1,2],p:[3,6],d:[5,10],f:[7,14]};for(const it of step('u5-sublevels').items){const n=Number(it.label.match(/\d+/)[0]);assert.equal(/orbital/.test(it.label)?cap[it.bin][0]:cap[it.bin][1],n,it.label)}
});
test('Unit 6: trends, families, formulas and indicator colors agree with the element data',()=>{
  const IE={K:418.8,Na:495.8,Mg:737.7,P:1011.8};const ie=step('u6-ie').answer;for(let i=1;i<ie.length;i++)assert.ok(IE[ie[i]]>IE[ie[i-1]],'IE order');
  const G={alkali:1,alkearth:2,halogen:17,noble:18};for(const it of step('u6-families').items)assert.equal(el(it.label).group,G[it.bin],it.label);
  const dv=step('u6-period-group'),[,per,grp]=dv.prompt.match(/period (\d+), group (\d+)/).map(Number);assert.equal(el(dv.answer).period,per);assert.equal(el(dv.answer).group,grp);
  const wa=step('u6-water').answer;assert.ok(wa.every(s=>el(s).group===2));for(let i=1;i<wa.length;i++)assert.ok(el(wa[i]).period>el(wa[i-1]).period,'more reactive down group 2');
  assert.equal(el('Ge').group,el('Si').group);assert.equal(el('Ge').period,el('Si').period+1);
  assert.equal(el('S').group,el('Se').group);assert.equal(el('Na').period,el('Mg').period);const ac=step('u6-across');assert.equal(ac[ac.answer],'Sodium');
  const fo=step('u6-formula');assert.equal(el('In').group,el('Al').group);assert.equal(el('O').group,el('S').group);assert.match(fo.prompt,/Al₂S₃/);assert.equal(norm(fo.options[fo.answer]),'In2O3');
  assert.equal(step('u6-unknown').kind,'dispatch');
  for(const it of step('u6-indicator').items){const e=byName(it.label.split(' ')[0]);assert.ok(e,it.label);assert.equal(it.bin,isMetal(e.symbol)?'base':'acid',it.label)}
  assert.equal(step('u6-metals').kind,'samples');
});
test('Unit 7: dot counts, valence-electron totals and ionic/covalent sorting agree with the element data',()=>{
  const D={d2:2,d4:4,d5:5,d7:7};for(const it of step('u7-dots').items)assert.equal(valence(it.label),D[it.bin],it.label);
  const count=(f,q=0)=>Object.entries(atomsOf(f)).reduce((a,[s,k])=>a+k*valence(s),0)-q;
  assert.match(step('u7-pcl3').prompt,/PCl₃/);assert.equal(step('u7-pcl3').answer,count('PCl3'));
  assert.match(step('u7-nitrate').prompt,/NO₃⁻/);assert.equal(step('u7-nitrate').answer,count('NO3',-1));
  for(const it of step('u7-bonding').items){const syms=Object.keys(atomsOf(it.label));assert.equal(it.bin,syms.some(isMetal)?'ionic':'covalent',it.label)}
  assert.equal(step('u7-ionic-lewis').kind,'ionic');
});
test('the mission engine accepts every answer key exactly as written (and rejects a wrong one)',()=>{
  for(const {u,s} of all){const w=`${u.id} ${s.id}`;
    if(['talk','drive'].includes(s.type)){assert.equal(isInteractive(s),false);continue}assert.equal(isInteractive(s),true,w);
    if(s.type==='choice'){assert.equal(gradeChoice(s,s.answer).ok,true,w);for(const k of Object.keys(s.wrong))assert.equal(gradeChoice(s,Number(k)).text,s.wrong[k],w)}
    if(s.type==='numeric'){const r=gradeNumeric(s,String(s.answer));assert.equal(r.ok,true,`${w}: ${r.kind} ${r.text}`);assert.equal(gradeNumeric(s,String(s.answer*3)).ok,false,w)}
    if(s.type==='sort'){s.items.forEach((it,i)=>{assert.equal(gradeSort(s,i,it.bin).ok,true,w);const other=s.bins.find(b=>b.id!==it.bin).id;const r=gradeSort(s,i,other);assert.equal(r.ok,false);assert.ok(r.text.length>5,w+' wrong bin gets a tip')})}
    if(s.type==='order'){assert.equal(gradeOrder(s,s.answer).ok,true,w);assert.equal(gradeOrder(s,[...s.answer].reverse()).ok,false,w)}
    if(s.kind==='gauge'){const r=gradeGauge(s,s.value.toFixed(decimals(s.value)));assert.equal(r.ok,true,`${w}: ${r.text}`);assert.equal(gradeGauge(s,String(Math.round(s.value))).ok,false,w+' needs the estimated digit')}
    if(s.kind==='atom')assert.equal(gradeAtom(s,atomAnswer(s.target)).ok,true,w);
    if(s.kind==='electrons'){const a=electronAnswer(s.element,s.notation);assert.deepEqual(a.fill,s.notation==='full'?orbitalsOf(el(s.element).number):a.fill,w+' engine and element data agree');
      assert.equal(gradeElectrons(s,{core:a.core,fill:Object.fromEntries(a.fill)}).ok,true,w)}
    if(s.kind==='lewis'){assert.equal(lewisTotal(s),s.atoms.reduce((t,a)=>t+valence(a),0)-s.charge,w+' engine valence count');
      const r=gradeLewis(s,{bonds:s.bonds.map(b=>b[2]),lone:[...s.lone]});assert.equal(r.ok,true,`${w}: ${r.text}`);assert.equal(r.text,'',w+' key is the keyed structure');
      assert.equal(gradeLewis(s,{bonds:s.bonds.map(()=>1),lone:s.lone.map(()=>0)}).ok,false,w)}}
});
