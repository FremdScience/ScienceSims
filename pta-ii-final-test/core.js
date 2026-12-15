/** PTA II: progress, saving and shared helpers. Unit content lives in units/. */
import {UNITS} from './units/index.js?v=2.0.0';
export {UNITS};
export const UNIT_IDS=UNITS.map(u=>u.id);
export const SAVE_KEY='pta2-final-test-v1';
export const freshState=()=>({version:1,started:false,tutorial:0,completed:[],active:null,run:null,journal:[],revisions:0,firstTry:0,discoveries:[],walked:0,driven:0,position:null,
 settings:{volume:.6,sfxChosen:false,engineSound:true,reducedMotion:false,touch:"auto",controlStyle:"stick",controlSize:1,cameraSensitivity:1,autoCamera:true,quality:"auto",guideLine:true,station:-1,musicVolume:.6,radioOnFoot:false,timeOfDay:"auto",units:"mph"},
 stats:{},confidence:{},replays:{},waypoint:null,rankSeen:null,cs55Found:false,cs55Told:false,seenBoat:false,paused:{},photos:0});
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
/** A saved mid-mission run is kept only if it still matches a unit and a step that exists. */
/** A unit left partway: its run, kept so the student picks up at the same step (see MissionRunner.park). */
function okPaused(r,id){const u=UNITS.find(x=>x.id===id);return !!(r&&u&&typeof r==='object'&&r.unit===id&&Number.isInteger(r.step)&&r.step>=0&&r.step<u.steps.length&&r.tries&&typeof r.tries==='object')}
function validRun(s){const r=s.run,u=UNITS.find(x=>x.id===s.active);return !!(r&&u&&typeof r==="object"&&r.unit===u.id&&Number.isInteger(r.step)&&r.step>=0&&r.step<=u.steps.length&&r.tries&&typeof r.tries==='object')}
export function readSave(storage){try{const s=JSON.parse(storage.getItem(SAVE_KEY));if(!s||s.version!==1)return freshState();const b=freshState();
 const out={...b,...s,settings:{...b.settings,...obj(s.settings)},journal:Array.isArray(s.journal)?s.journal:[],discoveries:Array.isArray(s.discoveries)?s.discoveries:[],stats:obj(s.stats),confidence:obj(s.confidence),replays:obj(s.replays),
  firstTry:Number.isFinite(s.firstTry)?s.firstTry:0,revisions:Number.isFinite(s.revisions)?s.revisions:0,completed:Array.isArray(s.completed)?s.completed.filter(x=>UNIT_IDS.includes(x)):[],
  waypoint:s.waypoint&&Number.isFinite(s.waypoint.x)&&Number.isFinite(s.waypoint.y)?{x:s.waypoint.x,y:s.waypoint.y}:null};
 if(!validRun(out)){out.active=null;out.run=null}
 out.paused=Object.fromEntries(Object.entries(obj(s.paused)).filter(([id,r])=>id!==out.active&&okPaused(r,id)));
 if(!out.settings.sfxChosen&&!(Number(out.settings.volume)>0))out.settings.volume=.6;return out}catch{return freshState()}}
export function writeSave(storage,state){try{if(state.started)state.savedAt=new Date().toISOString();storage.setItem(SAVE_KEY,JSON.stringify(state));return true}catch{return false}}
/** Touch layout: an explicit setting wins; otherwise follow the input the student used last ('touch' or 'keys'). */
export function pickTouch(setting,lastInput){return setting===true||setting===false?setting:lastInput==='touch'}
/** Toasts stay up long enough to read: at least 3 s plus about 55 ms per character. */
export function toastMs(text,ms=4500){return Math.max(ms,3000+String(text||'').length*55)}
/** Keep the newest `cap` messages for the Recent messages log (skips an exact repeat of the newest one). */
export function pushBrief(list,item,cap=12){if(!item?.text)return list;if(list[0]?.text!==item.text)list.unshift(item);if(list.length>cap)list.length=cap;return list}
// ------------------------------------------------------------------ REP and ranks (display only)
export const COIN_TOTAL=18;
/** First-try answers and revisions: the sum of each unit's saved result (its best run, see keepBest in missions.js), so they always equal
 * the per-unit lines. A unit's first run counts live (also while it is paused); a replay changes nothing until it finishes, and only if it beats the saved run. */
export function totals(state){let firstTry=0,revisions=0;const run=state.run,paused=state.paused||{};
 for(const id of UNIT_IDS){const s=state.stats?.[id];
  if(s){firstTry+=s.firstRight||0;revisions+=s.wrong||0}else{const r=run&&run.unit===id?run:paused[id];if(r){firstTry+=r.firstRight||0;revisions+=r.wrong||0}}}
 return {firstTry,revisions}}
export function repFor(state){const done=(state.completed||[]).filter(id=>UNIT_IDS.includes(id)).length;return done*100+totals(state).firstTry*10+Math.min(COIN_TOTAL,state.discoveries?.length||0)*5}
export const RANKS=[[0,'Freshman Driver'],[150,'Study Crew'],[350,'Lab Regular'],[600,'Unit Closer'],[850,'Final Test Ready']];
export function rankFor(rep){let i=0;RANKS.forEach((r,k)=>{if(rep>=r[0])i=k});return {index:i,title:RANKS[i][1],min:RANKS[i][0],next:RANKS[i+1]||null}}
/** Plain-text progress report: no names or identifying information. */
export function reportText(state,now=new Date()){const done=state.completed.length,lines=[`PTA II: THE FINAL TEST · FINAL EXAM REVIEW`,`Progress report (no identifying information) · saved ${now.toLocaleString()}`,`${done} of ${UNITS.length} unit missions cleared`,''];
 for(const u of UNITS){const s=state.stats?.[u.id],c=state.confidence?.[u.id],ok=state.completed.includes(u.id);
  const r=!ok?(state.run?.unit===u.id?state.run:state.paused?.[u.id]):null;
  lines.push(`Unit ${u.unit} · ${u.title} ${ok?'[Cleared]':r?'[In progress]':'[Not cleared yet]'}`);
  if(r)lines.push(`  At step ${Math.min(r.step+1,u.steps.length)} of ${u.steps.length} · ${r.firstRight||0} right on the first try so far · ${r.wrong||0} revision${r.wrong===1?'':'s'}`);
  if(s)lines.push(`  ${s.firstRight}/${s.asked} right on the first try · ${s.wrong} revision${s.wrong===1?'':'s'} · ${s.hints} hint${s.hints===1?'':'s'} · about ${s.minutes} min${state.replays?.[u.id]?` in all · best of ${state.replays[u.id]+1} runs`:''}`);
  if(c)lines.push(`  Self-rated confidence: ${['','Still shaky','Getting there','Ready for the final'][c]||c}`);
  const weak=s&&s.asked?s.firstRight/s.asked:null;if(ok&&weak!==null&&weak<.7)lines.push('  Suggestion: replay this mission and review its Lab Notes before the final.');lines.push('')}
 const tt=totals(state);lines.push(`First-try answers: ${tt.firstTry} · Revisions: ${tt.revisions} · Element coins: ${Math.min(COIN_TOTAL,state.discoveries.length)}/${COIN_TOTAL}`,'','Records in-game practice only; it is not a grade or an independent measure of mastery.');
 return lines.join('\n')}
