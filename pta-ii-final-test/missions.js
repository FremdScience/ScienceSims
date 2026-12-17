/** PTA II mission engine: pure step logic and grading (no DOM, no three.js), shared by the app and the tests.
 * Unit data lives in units/*.js (format in DESIGN.md). */
import {ELEMENTS} from './elements.js?v=2.0.0';

export const INTERACTIVE=['choice','numeric','sort','order','gate','collect','deliver','build'];
export const isInteractive=step=>INTERACTIVE.includes(step?.type);
export const elementOf=sym=>ELEMENTS.find(e=>e.symbol===sym)||null;

// ------------------------------------------------------------------ numbers, sig figs, scientific notation
/** Parse what a student typed: "0.00376", "3.76e-3", "3.76×10^-3", "3.76 x 10-3", "1,500", "−2.5". Returns NaN when unreadable. */
export function parseNumber(text){
 let t=String(text??'').trim().replace(/[\s,]/g,'').replace(/[−–]/g,'-').replace(/⁻/g,'-');
 if(!t)return NaN;
 // superscript digits → normal digits
 t=t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c));
 const m=t.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:(?:[x×*]10\^?|e)([+-]?\d+))?$/i);
 if(!m)return NaN;
 return Number(m[1])*(m[2]!==undefined?Math.pow(10,Number(m[2])):1);
}
/** The mantissa digits a student typed (before any ×10ⁿ / e part). */
function mantissa(text){const t=String(text??'').trim().replace(/[\s,]/g,'').replace(/[−–]/g,'-');return (t.match(/^[+-]?(\d+\.?\d*|\.\d+)/)||[''])[0].replace(/^[+-]/,'')}
/** Count significant figures in a typed number. Class conventions: leading zeros never count; trailing zeros count
 * only with a decimal point ("150." → 3, "150" → 2, "79,850" → 4); scientific notation counts the mantissa digits. */
export function countSigFigs(text){
 const m=mantissa(text);if(!m||!/\d/.test(m))return 0;
 const hasPoint=m.includes('.'),digits=m.replace('.','');
 let s=digits.replace(/^0+/,'');                       // leading zeros
 if(!s)return hasPoint?Math.max(1,(m.split('.')[1]||'').length):1; // "0.00" style
 if(!hasPoint)s=s.replace(/0+$/,'');                  // ambiguous trailing zeros don't count
 return s.length||1;
}
/** Round a value to n significant figures (as a number). */
export function roundSig(v,n){if(!v||!Number.isFinite(v))return v;const p=Math.pow(10,n-1-Math.floor(Math.log10(Math.abs(v))));return Math.round(v*p)/p}
/** Format a value with n significant figures for display ("0.000565", "254.0", "1.5 × 10⁵" for very big/small). */
export function formatSig(v,n){if(!Number.isFinite(v))return '—';if(v===0)return n>1?'0.'+'0'.repeat(n-1):'0';
 const e=Math.floor(Math.log10(Math.abs(v)));if(e>=6||e<=-5||(e>=n&&e>=3)){const mnt=v/Math.pow(10,e);return `${mnt.toFixed(Math.max(0,n-1))} × 10${sup(e)}`}
 const decimals=Math.max(0,n-1-e);let s=roundSig(v,n).toFixed(decimals);
 if(decimals===0&&String(Math.round(Math.abs(roundSig(v,n)))).replace(/0+$/,'').length<n&&/0$/.test(s))s+='.';  // "150." keeps its zero
 return s}
export const sup=n=>String(n).replace(/[-−]/g,'⁻').replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);

/** Grade a numeric entry. Returns {ok, kind, text}.
 * kind: 'ok' | 'empty' | 'unreadable' | 'format' | 'tip' | 'sigfigs' | 'kilo' | 'sign' | 'close' | 'wrong'. 'empty', 'unreadable' and 'format' are not attempts.
 * Optional step fields: form 'standard' | 'sci' (how the number must be written); rule 'muldiv' (the × ÷ sig-fig rule applies). */
export function gradeNumeric(step,input){
 const v=parseNumber(input),raw=String(input??'').trim();
 if(raw==='')return {ok:false,kind:'empty',text:'Type your answer on the keypad first.'};
 if(!Number.isFinite(v))return {ok:false,kind:'unreadable',text:'That number could not be read. Use digits, a decimal point and, if needed, ×10ⁿ.'};
 const sci=/e/i.test(raw);
 if(step.form==='standard'&&sci)return {ok:false,kind:'format',text:'Write it in standard form: all the digits, with no ×10ⁿ.'};
 if(step.form==='sci'&&!sci)return {ok:false,kind:'format',text:'Write it in scientific notation: a number from 1 to 10, then ×10ⁿ.'};
 const a=Number(step.answer),unit=step.unit?` ${step.unit}`:'';
 let near=false,n=0;
 if(step.sigfigs){const target=roundSig(a,step.sigfigs);n=countSigFigs(input);
  const valueOK=Math.abs(v-target)<=Math.abs(target)*1e-9+1e-12;
  if(valueOK&&n===step.sigfigs)return {ok:true,kind:'ok',text:''};
  near=Math.abs(v-a)<=Math.abs(a)*.02;
 }else{const tol=Number.isFinite(step.tolerance)?step.tolerance:.02;
  if(Math.abs(v-a)<=Math.abs(a)*tol+1e-12)return {ok:true,kind:'ok',text:''};}
 // a tip written for a likely wrong entry (keys are typed values, e.g. '31380'). Authored tips beat the generic messages.
 // Sig-fig steps: the keys are specific rounding mistakes ('2.6' and '2.60' are different mistakes, '2.58' is neither), so the typed value AND
 // its sig-fig count must match the key exactly. Other steps: the CLOSEST key within 0.5 % (so 13.36 still finds the '13.4' tip).
 let tip=null;
 for(const [k,text] of Object.entries(step.wrong||{})){if(k==='default')continue;const w=parseNumber(k);if(!Number.isFinite(w))continue;const d=Math.abs(v-w);
  const hit=step.sigfigs?d<=Math.abs(w)*1e-9+1e-12&&countSigFigs(k)===n:d<=Math.abs(w)*.005+1e-12;if(hit&&(!tip||d<tip.d))tip={d,text}}
 if(tip)return {ok:false,kind:'tip',text:tip.text};
 if(near&&n!==step.sigfigs)return {ok:false,kind:'sigfigs',text:`Your value is right, but it has ${n} significant figure${n===1?'':'s'}. This answer needs ${step.sigfigs}.${step.rule==='muldiv'?' For × and ÷, keep the fewest sig figs of the numbers you started with.':''}`};
 if(near)return {ok:false,kind:'sigfigs',text:`Right number of significant figures, but check the last digit: round the full calculator value (don't just cut it off).`};
 const energy=/^k?J$/.test(String(step.unit||'').trim());
 if(a&&Math.abs(v/a-1000)<20||a&&Math.abs(v/a-.001)<.00002)return {ok:false,kind:'kilo',text:energy?`Check your units: your answer is about 1,000 times off. 1 kJ = 1,000 J.${unit?` The answer is in${unit}.`:''}`:'Your digits look right, but the answer is about 1,000 times off. Check the decimal point (or the power of ten).'};
 if(a&&Math.abs(v+a)<=Math.abs(a)*.02)return {ok:false,kind:'sign',text:'Check the sign (positive or negative).'};
 if(a&&Math.abs(v-a)<=Math.abs(a)*.15)return {ok:false,kind:'close',text:'Close, but not quite. Recheck your arithmetic and rounding.'};
 return {ok:false,kind:'wrong',text:''};
}

// ------------------------------------------------------------------ gauge (graduated cylinder, ruler)
/** Precision of a reading: one digit past the smallest marks. */
export const gaugePrecision=step=>step.minor/10;
export function decimalsOf(x){const s=String(x);return s.includes('.')?s.split('.')[1].length:0}
/** Accept ±1 in the estimated digit, and require that digit to be written (e.g. 27.0 not 27 on a 1 mL scale). */
export function gradeGauge(step,input){
 const v=parseNumber(input),p=gaugePrecision(step),need=Math.max(0,decimalsOf(p.toFixed(6).replace(/0+$/,'')));
 if(!Number.isFinite(v))return {ok:false,kind:'unreadable',text:'Type the reading on the keypad.'};
 const typed=(mantissa(input).split('.')[1]||'').length;
 if(Math.abs(v-step.value)<=p*1.0001+1e-9){if(typed===need)return {ok:true,kind:'ok',text:''};
  return {ok:false,kind:'precision',text:typed<need?`Good value, but read one digit past the smallest marks: the marks are every ${step.minor} ${step.unit}, so estimate to the ${placeName(p)}.`:`Too many digits: you can only estimate one digit past the smallest marks (the ${placeName(p)}).`}}
 if(typed<need&&Math.abs(v-step.value)<step.minor*1.0001)return {ok:false,kind:'precision',text:`Close, but read one digit past the smallest marks: the marks are every ${step.minor} ${step.unit}, so estimate to the ${placeName(p)}.`};
 return {ok:false,kind:'wrong',text:`Look again where the ${step.tool==='ruler'?'bar ends':'bottom of the curved surface (meniscus) sits'}. The marks are every ${step.minor} ${step.unit}.`};
}
const placeName=p=>p>=1?'ones place':p>=.1?'tenths place':p>=.01?'hundredths place':'thousandths place';

// ------------------------------------------------------------------ atoms and ions
export function atomAnswer(target){const Z=target.Z,A=target.A,charge=target.charge||0;return {p:Z,n:A-Z,e:Z-charge}}
export function gradeAtom(step,s){const a=atomAnswer(step.target),out=[];
 if(s.p!==a.p)out.push(s.p<a.p?'Too few protons: the atomic number sets the number of protons.':'Too many protons: the atomic number sets the number of protons.');
 if(s.p===a.p&&s.n!==a.n)out.push('Check the neutrons: neutrons = mass number − protons.');
 if(s.p===a.p&&s.e!==a.e)out.push((step.target.charge||0)===0?'A neutral atom has as many electrons as protons.':`Check the electrons: a ${step.target.charge>0?'positive':'negative'} ion has ${step.target.charge>0?'lost':'gained'} ${Math.abs(step.target.charge)} electron${Math.abs(step.target.charge)===1?'':'s'}.`);
 return {ok:!out.length,text:out[0]||''}}

// ------------------------------------------------------------------ electron configurations (Aufbau, as taught)
export const AUFBAU=['1s','2s','2p','3s','3p','4s','3d','4p','5s','4d','5p','6s','4f','5d','6p','7s','5f','6d','7p'];
export const CAP={s:2,p:6,d:10,f:14};
export const ORBITALS={s:1,p:3,d:5,f:7};
const NOBLE=[[2,'He'],[10,'Ne'],[18,'Ar'],[36,'Kr'],[54,'Xe'],[86,'Rn']];
/** Filling-order configuration for Z electrons: [['1s',2],['2s',2],…]. */
export function aufbau(Z){const out=[];let left=Z;for(const sl of AUFBAU){if(left<=0)break;const n=Math.min(CAP[sl.at(-1)],left);out.push([sl,n]);left-=n}return out}
/** Noble-gas core for an element (largest noble gas with fewer electrons), or null for H/He. */
export function nobleCore(Z){let core=null;for(const [z,s] of NOBLE)if(z<Z)core={Z:z,symbol:s};return core}
/** Expected answer for the parking garage: {core:'Ar'|null, fill:[[sl,n],…]} for the chosen notation. */
export function electronAnswer(symbol,notation='full'){const el=elementOf(symbol);if(!el)return null;const all=aufbau(el.number);
 if(notation!=='noble')return {core:null,fill:all};const core=nobleCore(el.number);if(!core)return {core:null,fill:all};
 return {core:core.symbol,fill:all.slice(aufbau(core.Z).length)}}  // the core is always the first full sublevels in filling order
export const configText=ans=>(ans.core?`[${ans.core}] `:'')+ans.fill.map(([sl,n])=>`${sl}${sup(n)}`).join(' ');
/** Grade a garage state {core, fill:{'4s':2,…}} against the element. */
export function gradeElectrons(step,state){const ans=electronAnswer(step.element,step.notation);if(!ans)return {ok:false,text:'Unknown element.'};
 if(step.notation==='noble'&&(state.core||null)!==ans.core)return {ok:false,text:ans.core?`Start from the noble gas core: the noble gas just before ${step.element} in the table.`:`${step.element} has no noble-gas core; write its full configuration.`};
 const want=Object.fromEntries(ans.fill),got=state.fill||{};
 const total=Object.values(got).reduce((a,b)=>a+(b||0),0),wantTotal=ans.fill.reduce((a,[,n])=>a+n,0);
 if(total<wantTotal)return {ok:false,text:`Keep parking: ${wantTotal-total} more electron${wantTotal-total===1?'':'s'} to place.`};
 if(total>wantTotal)return {ok:false,text:`Too many electrons: a neutral ${step.element} atom${ans.core?' (after the core)':''} has ${wantTotal}.`};
 for(const sl of AUFBAU){const g=got[sl]||0,w=want[sl]||0;if(g!==w){
   if(g>CAP[sl.at(-1)])return {ok:false,text:`A ${sl.at(-1)} sublevel holds at most ${CAP[sl.at(-1)]} electrons.`};
   const i=AUFBAU.indexOf(sl),prev=AUFBAU[i-1];
   return {ok:false,text:g>w?`Check ${sl}: you placed electrons there too early or too many. Fill in order (use the table as the map): ${AUFBAU.slice(0,Math.min(AUFBAU.length,i+2)).join(' → ')}.`:`Check ${sl}: ${prev?`after ${prev}, `:''}${sl} fills before any later sublevel. The order is ${AUFBAU.slice(0,Math.min(AUFBAU.length,i+2)).join(' → ')}.`}}}
 return {ok:true,text:''}}

// ------------------------------------------------------------------ Lewis structures
export const VALENCE={H:1,He:2,Li:1,Be:2,B:3,C:4,N:5,O:6,F:7,Ne:8,Na:1,Mg:2,Al:3,Si:4,P:5,S:6,Cl:7,Ar:8,K:1,Ca:2,Br:7,I:7,Se:6,Rb:1,Sr:2,Cs:1,Ba:2,Ga:3};
export function lewisTotal(step){return step.atoms.reduce((a,s)=>a+(VALENCE[s]||0),0)-(step.charge||0)}
/** Electrons around atom i (lone pairs ×2 + 2 per bond order). */
export function electronsAround(step,bonds,lone,i){return 2*(lone[i]||0)+bonds.reduce((a,[x,y,o])=>a+(x===i||y===i?2*o:0),0)}
/** state = {bonds:[orders in key order], lone:[pairs per atom]} */
export function gradeLewis(step,state){const bonds=step.bonds.map(([x,y],k)=>[x,y,state.bonds?.[k]||1]),lone=state.lone||[];
 const used=2*bonds.reduce((a,b)=>a+b[2],0)+2*lone.reduce((a,b)=>a+(b||0),0),total=lewisTotal(step);
 if(used!==total)return {ok:false,text:`Count electrons: your drawing uses ${used}, but ${step.formula}${step.charge?` (charge ${step.charge>0?'+':''}${step.charge})`:''} has ${total} valence electrons.`};
 for(let i=0;i<step.atoms.length;i++){const n=electronsAround(step,bonds,lone,i),need=step.atoms[i]==='H'?2:8;
  if(n!==need)return {ok:false,text:step.atoms[i]==='H'?'Hydrogen only needs 2 electrons (one bond, no lone pairs).':`${step.atoms[i]} has ${n} electrons around it; it needs an octet (8). Try ${n<8?'a double or triple bond':'fewer lone pairs'}.`}}
 const okKey=step.bonds.every(([, ,o],k)=>(state.bonds?.[k]||1)===o)&&step.lone.every((l,i)=>(lone[i]||0)===l);
 return okKey?{ok:true,text:''}:{ok:true,text:'Valid structure.'}}

// ------------------------------------------------------------------ sort / order / choice helpers
export function gradeSort(step,itemIndex,bin){const it=step.items[itemIndex];if(!it)return {ok:false,text:''};
 return it.bin===bin?{ok:true,text:it.why||''}:{ok:false,text:step.wrong?.[bin]||it.wrongTip||`Not ${step.bins.find(b=>b.id===bin)?.label.toLowerCase()||'that bin'}. Look again.`}}
export function gradeOrder(step,order){if(order.length!==step.answer.length)return {ok:false,text:'Place every item exactly once.'};
 const bad=order.findIndex((s,i)=>s!==step.answer[i]);return bad<0?{ok:true,text:step.why||''}:{ok:false,text:`Not quite: position ${bad+1} is off. Recheck the trend and try again.`}}
export function gradeChoice(step,i){return i===step.answer?{ok:true,text:step.why||''}:{ok:false,text:step.wrong?.[i]||'Not that one. Use a hint if you are stuck.'}}

// ------------------------------------------------------------------ mission progress (pure)
/** Fresh run state for a unit. */
export const newRun=unit=>({unit:unit.id,step:0,tries:{},firstRight:0,wrong:0,hints:0,startedAt:Date.now(),activeMs:0,lastAt:Date.now(),picked:[]});
/** Add play time since the last tick. A gap over a minute (iPad asleep, tab closed overnight) counts as one minute. */
export function tickRun(run,now=Date.now()){if(!run)return;const last=Number.isFinite(run.lastAt)?run.lastAt:now;run.activeMs=(run.activeMs||0)+Math.max(0,Math.min(60000,now-last));run.lastAt=now}
/** Record one attempt on the current step. Returns {first} (true when this was the first try). */
export function recordAttempt(run,ok){const k=run.step;const first=!run.tries[k];run.tries[k]=(run.tries[k]||0)+1;if(ok&&first)run.firstRight++;if(!ok)run.wrong++;return {first}}
/** Summary for the progress report. */
export function runStats(run,unit){const asked=unit.steps.filter(isInteractive).length;return {asked,firstRight:run.firstRight,wrong:run.wrong,hints:run.hints,minutes:Math.max(1,Math.round((Number.isFinite(run.activeMs)?run.activeMs:Date.now()-run.startedAt)/60000))}}
/** A unit's saved result after a run: the BEST run (most first-try answers; on a tie fewer revisions, then the latest), so every
 * per-unit line, the totals and REP agree. Minutes add up across runs (total practice time). */
export function keepBest(prev,stats){const pb=prev?(Number.isFinite(prev.best)?prev.best:prev.firstRight||0):-1,
 better=!prev||stats.firstRight>pb||(stats.firstRight===pb&&stats.wrong<=(prev.wrong??Infinity));
 const keep={...(better?stats:prev)};keep.best=keep.firstRight;keep.minutes=(prev?.minutes||0)+(stats.minutes||0);return keep}
