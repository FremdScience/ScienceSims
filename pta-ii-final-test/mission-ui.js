/** PTA II mission runner + panels: figures (SVG), keypad, sort/order/choice cards, the atom builder, the
 * Electron Parking Garage, the Lewis builder, and the controller that walks a unit's steps and drives the
 * world scene. The app passes an adapter (see constructor) so this file never touches app internals. */
import {investigations} from './activities/index.js';
import {isInteractive,gradeNumeric,gradeGauge,gradeAtom,atomAnswer,gradeElectrons,electronAnswer,configText,AUFBAU,CAP,ORBITALS,nobleCore,
 gradeLewis,lewisTotal,electronsAround,gradeSort,gradeOrder,gradeChoice,newRun,recordAttempt,runStats,keepBest,tickRun,elementOf,sup,gaugePrecision,decimalsOf} from './missions.js?v=2.0.0';
/** Per-step card state. Kept in one place so a reload, a new step and a solved step all start from the same defaults. */
const freshUI=()=>({hint:0,seen:0,entry:'',placed:{},order:[],picked:new Set()});
import {buildings,DISTRICTS,ROAD_X,ROAD_Y,BOUNDS,stations,circleCollides,BEACH,PLAZAS,SEA_AREA,WATER_SITES,WATER_POINTS,waterClearance} from './city.js?v=2.0.0';
import {ELEMENTS} from './elements.js?v=2.0.0';
import {toastMs} from './core.js?v=2.1.0';
import {DOORSTEPS as WORLD_DOORSTEPS} from './world.js?v=2.0.0';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/** Turn plain chemistry text into nicer HTML: H2O → H₂O style subscripts are written by authors already; just escape. */
const txt=s=>esc(s);
const shuffleSeed=(arr,seed)=>{const a=[...arr];let s=seed>>>0||1;for(let i=a.length-1;i>0;i--){s=(s*1664525+1013904223)>>>0;const j=s%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};

// ================================================================== figures
export function figureHTML(f){if(!f)return '';
 if(f.kind==='particles')return particlesSVG(f);
 if(f.kind==='bohr')return bohrSVG(f);
 if(f.kind==='curve')return curveSVG(f);
 if(f.kind==='table')return `<table class="fig-table"><thead><tr>${f.head.map(h=>`<th>${txt(h)}</th>`).join('')}</tr></thead><tbody>${f.rows.map(r=>`<tr>${r.map(c=>`<td>${txt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
 if(f.kind==='cylinder')return cylinderSVG(f);
 if(f.kind==='ruler')return rulerSVG(f);
 return ''}
const ATOM={B:'#1f2328',W:'#f4f6f5',G:'#9aa3a8'};
function particlesSVG(f){const boxes=f.boxes||[],W=132,H=96,gap=12,lab=f.labels||[];
 const svg=boxes.map((parts,bi)=>{const x0=bi*(W+gap);let g=`<rect x="${x0+1}" y="1" width="${W-2}" height="${H-2}" rx="8" class="fig-box"/>`;
  const cols=Math.min(3,Math.max(1,Math.ceil(Math.sqrt(parts.length)))),rows=Math.ceil(parts.length/cols);
  parts.forEach((atoms,k)=>{const cx=x0+W*(k%cols+.5)/cols,cy=H*(Math.floor(k/cols)+.5)/rows,r=8.5,w=(atoms.length-1)*r*1.45;
   atoms.forEach((a,i)=>{g+=`<circle cx="${(cx-w/2+i*r*1.45).toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${ATOM[a]||ATOM.G}" stroke="#2b3236" stroke-width="1.6"/>`})});
  if(lab[bi])g+=`<text x="${x0+W/2}" y="${H+15}" class="fig-lab">${txt(lab[bi])}</text>`;return g}).join('');
 const w=boxes.length*(W+gap)-gap;return `<svg class="fig" viewBox="0 0 ${w} ${H+(lab.length?20:2)}" width="${w}" role="img" aria-label="Particle diagram">${svg}</svg>`}
function bohrSVG(f){const shells=f.shells||[],R0=16,step=15,size=2*(R0+step*shells.length)+12,c=size/2;
 let g=`<circle cx="${c}" cy="${c}" r="${R0-4}" class="fig-nucleus"/>`;
 shells.forEach((n,i)=>{const r=R0+step*(i+1);g+=`<circle cx="${c}" cy="${c}" r="${r}" class="fig-ring"/>`;
  for(let k=0;k<n;k++){const pairAngle=Math.floor(k/2)*(Math.PI*2/Math.min(4,Math.ceil(n/2))||0)+(k%2?.18:-.18)-Math.PI/2,a=n<=8?pairAngle:(k/n)*Math.PI*2;
   g+=`<circle cx="${(c+Math.cos(a)*r).toFixed(1)}" cy="${(c+Math.sin(a)*r).toFixed(1)}" r="3.2" class="${i===shells.length-1?'fig-val':'fig-e'}"/>`}});
 return `<svg class="fig" viewBox="0 0 ${size} ${size}" width="${Math.min(size,170)}" role="img" aria-label="Bohr model">${g}</svg>`}
function curveSVG(f){const P=f.points||[],W=320,H=170,L=40,B=26,T=10,R=12,xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs),ymin=Math.min(0,...ys),ymax=Math.max(...ys),span=(ymax-ymin)||1,stepY=span>100?20:span>40?10:5;
 const X=t=>L+(t-x0)/((x1-x0)||1)*(W-L-R),Yp=v=>H-B-(v-ymin)/span*(H-B-T);
 let g=`<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" class="fig-axis"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H-B}" class="fig-axis"/>`;
 for(let v=Math.ceil(ymin/stepY)*stepY;v<=ymax;v+=stepY*(span>100?1:2))g+=`<text x="${L-5}" y="${Yp(v)+4}" class="fig-tick" text-anchor="end">${v}</text><line x1="${L-3}" y1="${Yp(v)}" x2="${W-R}" y2="${Yp(v)}" class="fig-grid"/>`;
 g+=`<polyline points="${P.map(p=>`${X(p[0]).toFixed(1)},${Yp(p[1]).toFixed(1)}`).join(' ')}" class="fig-line"/>`;
 // segment numbers sit above flat or gentle parts, and beside steep ones, 10 px out so the digit clears the 3 px line (a label above a near-vertical line would sit on it)
 (f.labels||[]).forEach((lab,i)=>{if(!P[i+1])return;const ax=X(P[i][0]),bx=X(P[i+1][0]),ay=Yp(P[i][1]),by=Yp(P[i+1][1]),mx=(ax+bx)/2,my=(ay+by)/2,steep=Math.abs(by-ay)>Math.abs(bx-ax)*1.5;
  g+=`<text x="${(steep?(mx+16<W?mx+10:mx-12):mx).toFixed(1)}" y="${(steep?my+4:my-6).toFixed(1)}" class="fig-seg">${txt(lab)}</text>`});
 g+=`<text x="${(L+W-R)/2}" y="${H-5}" class="fig-tick" text-anchor="middle">${txt(f.x||'time (energy added at a steady rate) →')}</text><text x="10" y="${(T+H-B)/2}" class="fig-tick" transform="rotate(-90 10 ${(T+H-B)/2})" text-anchor="middle">${txt(f.y||'°C')}</text>`;
 return `<svg class="fig" viewBox="0 0 ${W} ${H}" width="${W}" role="img" aria-label="Temperature graph">${g}</svg>`}
function ticks(min,max,minor){const out=[];for(let v=min,i=0;v<=max+1e-9&&i<400;v=+(min+(++i)*minor).toFixed(6))out.push(+v.toFixed(6));return out}
/** Zoom window for a gauge: three smallest divisions around the reading (the inset magnifies it so the estimated digit can be judged). */
function zoomRange(f){const m=f.minor;let lo=+((Math.floor(f.value/m+1e-9)-1)*m).toFixed(6);lo=Math.max(f.min,Math.min(lo,+(f.max-3*m).toFixed(6)));return [lo,+(lo+3*m).toFixed(6)]}
const tickLabel=(v,f,fine=false)=>(+v).toFixed(fine?decimalsOf(f.minor):decimalsOf(f.major));
const isMajor=(v,f)=>Math.abs(v/f.major-Math.round(v/f.major))<1e-6;
function cylinderSVG(f){const H=262,top=14,bot=H-20,X=46,w=34,ys=v=>bot-(v-f.min)/(f.max-f.min)*(bot-top),[lo,hi]=zoomRange(f);
 let g=`<rect x="${X}" y="${top-6}" width="${w}" height="${bot-top+10}" rx="6" class="fig-glass"/>`;
 const lv=ys(f.value);g+=`<path d="M${X+2} ${lv-3} Q ${X+w/2} ${lv+3} ${X+w-2} ${lv-3} L ${X+w-2} ${bot+2} L ${X+2} ${bot+2} Z" class="fig-liquid"/>`;
 for(const v of ticks(f.min,f.max,f.minor)){const M=isMajor(v,f),y=ys(v);g+=`<line x1="${X}" y1="${y}" x2="${X+(M?15:8)}" y2="${y}" class="fig-tickline"/>`;if(M)g+=`<text x="${X-6}" y="${y+4}" class="fig-tick" text-anchor="end">${tickLabel(v,f)}</text>`}
 g+=`<text x="${X+w/2}" y="${H-3}" class="fig-tick" text-anchor="middle">${txt(f.unit||'mL')}</text>`;
 // magnified inset
 const IX=170,IW=92,yi=v=>bot-(v-lo)/(hi-lo)*(bot-top),zy0=ys(hi),zy1=ys(lo),yv=yi(f.value);
 g+=`<rect x="${X-4}" y="${zy0-2}" width="${w+8}" height="${zy1-zy0+4}" class="fig-zoomrect"/><line x1="${X+w+4}" y1="${zy0-2}" x2="${IX}" y2="${top-6}" class="fig-zoomline"/><line x1="${X+w+4}" y1="${zy1+2}" x2="${IX}" y2="${bot+4}" class="fig-zoomline"/>`;
 g+=`<clipPath id="cyl-zoom"><rect x="${IX}" y="${top-6}" width="${IW}" height="${bot-top+10}" rx="8"/></clipPath><g clip-path="url(#cyl-zoom)"><rect x="${IX}" y="${top-6}" width="${IW}" height="${bot-top+10}" class="fig-glass fig-inset"/>`;
 g+=`<path d="M${IX} ${yv-14} Q ${IX+IW/2} ${yv+14} ${IX+IW} ${yv-14} L ${IX+IW} ${bot+20} L ${IX} ${bot+20} Z" class="fig-liquid"/>`;
 for(const v of ticks(lo,hi,f.minor))g+=`<line x1="${IX}" y1="${yi(v)}" x2="${IX+(isMajor(v,f)?46:32)}" y2="${yi(v)}" class="fig-tickline fig-tickbig"/>`;
 g+=`</g><rect x="${IX}" y="${top-6}" width="${IW}" height="${bot-top+10}" rx="8" class="fig-zoomframe"/>`;
 for(const v of ticks(lo,hi,f.minor))g+=`<text x="${IX+IW+6}" y="${yi(v)+5}" class="fig-tick fig-tickbiglab">${tickLabel(v,f,true)}</text>`;
 g+=`<text x="${IX+IW/2}" y="${H-3}" class="fig-tick" text-anchor="middle">magnified</text>`;
 return `<svg class="fig fig-gauge" viewBox="0 0 312 ${H}" width="312" role="img" aria-label="Graduated cylinder with a magnified view of the meniscus">${g}</svg>`}
function rulerSVG(f){const W=420,L=16,R=14,xs=v=>L+(v-f.min)/(f.max-f.min)*(W-L-R),y0=40,[lo,hi]=zoomRange(f);
 let g=`<rect x="${xs(f.min)}" y="8" width="${xs(f.value)-xs(f.min)}" height="20" rx="3" class="fig-bar"/><rect x="${L-4}" y="${y0}" width="${W-L-R+8}" height="22" rx="3" class="fig-ruler"/>`;
 for(const v of ticks(f.min,f.max,f.minor)){const M=isMajor(v,f),half=!M&&f.minor*2<f.major&&Math.abs(v/(f.major/2)-Math.round(v/(f.major/2)))<1e-6;
  g+=`<line x1="${xs(v)}" y1="${y0}" x2="${xs(v)}" y2="${y0+(M?14:half?10:6)}" class="fig-tickline"/>`;if(M)g+=`<text x="${xs(v)}" y="${y0+34}" class="fig-tick" text-anchor="middle">${tickLabel(v,f)}</text>`}
 // magnified inset
 const IT=96,IL=L,IR=W-R,xi=v=>IL+(v-lo)/(hi-lo)*(IR-IL),zx0=xs(lo),zx1=xs(hi),yb=IT+10,yr=IT+40;
 g+=`<rect x="${zx0-2}" y="4" width="${zx1-zx0+4}" height="${y0+26}" class="fig-zoomrect"/><line x1="${zx0-2}" y1="${y0+30}" x2="${IL}" y2="${IT}" class="fig-zoomline"/><line x1="${zx1+2}" y1="${y0+30}" x2="${IR}" y2="${IT}" class="fig-zoomline"/>`;
 g+=`<clipPath id="ruler-zoom"><rect x="${IL}" y="${IT}" width="${IR-IL}" height="86" rx="8"/></clipPath><g clip-path="url(#ruler-zoom)"><rect x="${IL}" y="${IT}" width="${IR-IL}" height="86" class="fig-inset-bg"/>`;
 g+=`<rect x="${IL-10}" y="${yb}" width="${xi(f.value)-IL+10}" height="24" rx="3" class="fig-bar"/><rect x="${IL-10}" y="${yr}" width="${IR-IL+20}" height="34" class="fig-ruler"/>`;
 for(const v of ticks(lo,hi,f.minor))g+=`<line x1="${xi(v)}" y1="${yr}" x2="${xi(v)}" y2="${yr+(isMajor(v,f)?30:22)}" class="fig-tickline fig-tickbig"/>`;
 g+=`</g><rect x="${IL}" y="${IT}" width="${IR-IL}" height="86" rx="8" class="fig-zoomframe"/>`;
 for(const v of ticks(lo,hi,f.minor))g+=`<text x="${xi(v)}" y="${IT+104}" class="fig-tick fig-tickbiglab" text-anchor="middle">${tickLabel(v,f,true)}</text>`;
 g+=`<text x="${IR-8}" y="${IT+20}" class="fig-tick" text-anchor="end">magnified · ${txt(f.unit||'cm')}</text>`;
 return `<svg class="fig fig-gauge fig-ruler-svg" viewBox="0 0 ${W} ${IT+110}" width="${W}" role="img" aria-label="Ruler with a magnified view of the bar's end">${g}</svg>`}

// ================================================================== small widgets
const KEYS=['7','8','9','4','5','6','1','2','3','.','0','−'];
function keypadHTML(value,unit){return `<div class="np"><small class="answer-label">Mission answer</small><div class="np-display" aria-live="polite"><span>${esc(value||' ')}</span>${unit?`<small>${esc(unit)}</small>`:''}</div>
 <div class="np-keys">${KEYS.map(k=>`<button data-m="key:${k}">${k}</button>`).join('')}<button data-m="key:E" title="times ten to the power">×10ⁿ</button><button data-m="key:back" aria-label="Delete">⌫</button><button data-m="key:clear">Clear</button></div></div>`}
/** Show "3.5E-3" as "3.5 × 10⁻³" while typing. */
const prettyEntry=v=>{const [m,e]=String(v||'').split('E');return e===undefined?m:`${m} × 10${e?sup(e):'□'}`};
const entryToText=v=>{const [m,e]=String(v||'').replace(/−/g,'-').split('E');return e===undefined?m:`${m}e${e||'0'}`};

function stepper(label,key,val,big=false){return `<div class="stp">${label?`<span>${label}</span>`:''}${big?`<button class="ten" data-m="${key}:-10" aria-label="Ten fewer ${label}">−10</button>`:''}<button data-m="${key}:-1" aria-label="Fewer ${label}">−</button><b>${val}</b><button data-m="${key}:1" aria-label="More ${label}">+</button>${big?`<button class="ten" data-m="${key}:10" aria-label="Ten more ${label}">+10</button>`:''}</div>`}

// ================================================================== water placement (pure; tested in missions.test)
/** True when the step's target is out on the bay (needs the harbor launch). */
export const isWaterStep=st=>!!st&&(st.type==='drive'?!!WATER_SITES[st.water]:(st.type==='gate'||st.type==='collect')&&st.water===true);
/** A drive step's water site (marker r 80), or null for a land step. */
export function waterSiteFor(st){const s=WATER_SITES[st?.water];return s?{x:s.x,y:s.y,r:80,label:s.label}:null}
/** Open space at (x,y): the nearest obstacle, seawall or bay edge. */
const openAt=(x,y)=>Math.min(waterClearance(x,y),x-SEA_AREA.minX,SEA_AREA.maxX-x,y-SEA_AREA.minY,SEA_AREA.maxY-y);
/** Least open space for a buoy gate: both halves' sailing lanes (±47 across, ±240 along the travel line) and its end pontoons (±110). */
export function gateOpenness(q,axis){const [tx,ty]=axis==='x'?[1,0]:[0,1];let m=Infinity;
 for(const s of [-47,47])for(const t of [-240,-160,-80,0,80,160,240])m=Math.min(m,openAt(q.x+tx*t+ty*s,q.y+ty*t+tx*s));for(const s of [-110,110])m=Math.min(m,openAt(q.x+ty*s,q.y+tx*s)+30);return m}
/** The axis with more open water ('x' = sail east–west through it, 'y' = north–south); a tie faces the player. */
export function waterGateAxis(q,p){const ox=gateOpenness(q,'x'),oy=gateOpenness(q,'y');if(Math.abs(ox-oy)<1)return Math.abs(p.x-q.x)>=Math.abs(p.y-q.y)?'x':'y';return ox>oy?'x':'y'}
/** A buoy gate: the WATER_POINT nearest 340 from the player (≥250 from the previous gate after a wrong pass) with room to sail through (≥40 open), w 95. */
export function waterGateSlot(p,prev,step){const far=q=>!prev||Math.hypot(q.x-prev.x,q.y-prev.y)>=250,roomy=q=>Math.max(gateOpenness(q,'x'),gateOpenness(q,'y'))>=40;
 let pts=WATER_POINTS.filter(q=>far(q)&&roomy(q));if(!pts.length)pts=WATER_POINTS.filter(far);if(!pts.length)pts=WATER_POINTS;
 const d=q=>Math.abs(Math.hypot(q.x-p.x,q.y-p.y)-340);const q=pts.reduce((a,b)=>d(b)<d(a)?b:a);
 return {x:q.x,y:q.y,axis:waterGateAxis(q,p),a:step.a,b:step.b,w:95,water:true}}
/** Buoy-ring spots: WATER_POINTS nearest the player (not within 120), spaced ≥210 apart (relaxing to 160, 120 like ringsFor). */
export function waterRingPoints(p,want){const pts=[...WATER_POINTS].sort((q,r)=>Math.hypot(q.x-p.x,q.y-p.y)-Math.hypot(r.x-p.x,r.y-p.y));let chosen=[];
 for(const gap of [210,160,120]){chosen=[];for(const q of pts){if(Math.hypot(q.x-p.x,q.y-p.y)<120)continue;if(chosen.every(o=>Math.hypot(o.x-q.x,o.y-q.y)>gap))chosen.push(q);if(chosen.length>=want)break}if(chosen.length>=want)break}
 return chosen}

// ================================================================== the controller
export class MissionRunner{
 /** app: {openModal(type,html,cls), closeModal(), setFeedback(text,wrong), toast(text,ms), banner(k,t,s,cls), sfx, save(), sync(), record(title,text),
  *  getState(), getWorld(), onFirstTry(), onCleared(unit,stats), table(), notes(), units:[…] } */
 constructor(app){this.app=app;this.unit=null;this.run=null;this.ui=freshUI();this.timer=null;this.cleared=null}
 get state(){return this.app.getState()}
 get world(){return this.app.getWorld()}
 get step(){return this.unit&&this.run?this.unit.steps[this.run.step]:null}
 unitById(id){return this.app.units.find(u=>u.id===id)||null}
 contact(unit=this.unit){return stations.find(s=>s.id===unit?.id)||stations[0]}
 /** Resume after a reload (state.run saved). */
 resume(){const s=this.state;
  if(!s.active&&s.pendingCleared){const p=s.pendingCleared,u=this.unitById(p.unit);if(u)this.cleared={unit:u,stats:p.stats,first:!!p.first};else delete s.pendingCleared;return false}
  if(!s.active||!s.run)return false;this.unit=this.unitById(s.active);if(!this.unit){s.active=null;s.run=null;return false}this.run=s.run;
  this.run.lastAt=Date.now();this.run.picked||=[];this.ui=freshUI();
  // an old save that stopped right after the last answer: record the clear now
  if(this.run.step>=this.unit.steps.length){this.complete();this.unit=null;return false}
  // a drive step gets its marker back at once (no Resume tap needed)
  if(this.step?.type==='drive')this.ui.site=this.siteOf(this.step);
  return true}
 active(){return !!(this.unit&&this.run)}

 // ---------------------------------------------------------------- offering and starting
 offer(unit){const st=this.contact(unit),done=this.state.completed.includes(unit.id),c=unit.contact||{},kept=this.state.paused?.[unit.id];
  this.app.openModal('offer',`<div class="call"><div class="eyebrow">${done?'REPLAY':'INCOMING'} · UNIT ${String(unit.unit).padStart(2,'0')} · ${esc(DISTRICTS.find(d=>d.id===unit.district)?.name||'')}</div>
   <div class="call-who"><div class="portrait">${esc(c.initials||'??')}</div><div><b>${esc(c.name||'Contact')}</b><small>${esc(c.role||'')}</small></div></div>
   <h2>${esc(unit.title)}</h2><p class="lead">${esc(unit.brief||'')}</p>${(unit.intro||[]).length?`<div class="call-lines">${unit.intro.map(l=>`<p>“${esc(l)}”</p>`).join('')}</div>`:''}
   <p class="small-note">About ${unit.minutes||10} minutes · Unit ${unit.unit} of 7${kept?` · You left this at step ${kept.step+1} of ${unit.steps.length}: Resume picks up there.`:done?' · You already cleared this one: replay for extra practice.':''}</p>
   <div class="actions"><button class="primary" data-m="start:${unit.id}">${kept?'Resume mission':done?'Replay mission':'Start mission'}</button>${kept?`<button data-m="restart:${unit.id}">Start over</button>`:''}<button data-m="later">Not now</button></div></div>`,'narrow call-card');
  try{this.world.cinematic?.({x:st.x+38,y:st.y-25,yaw:Math.PI*.75,distance:90,height:40,duration:6})}catch{}}
 /** Start a unit, or pick up a unit the student left partway at the same step (fresh = start over). */
 start(id,fresh=false){const unit=this.unitById(id);if(!unit)return;const s=this.state;this.cancelBeat();this.clearTimer();if(this.unit&&this.run&&this.unit.id!==unit.id)this.park();
  this.cleared=null;delete s.pendingCleared;const kept=!fresh&&s.paused?.[unit.id];if(s.paused)delete s.paused[unit.id];
  this.unit=unit;this.run=kept||newRun(unit);if(kept){this.run.lastAt=Date.now();this.run.picked||=[]}s.active=unit.id;s.run=this.run;
  try{this.world.endCinematic?.()}catch{}if(!kept)this.app.record(`Unit ${unit.unit}: ${unit.title}`,unit.brief||'');this.app.banner(`UNIT ${String(unit.unit).padStart(2,'0')}`,unit.title,kept?`Mission resumed · step ${this.run.step+1} of ${unit.steps.length}`:'Mission started');this.app.save();this.enterStep()}
 /** Keep the current unit's place when the student leaves it after step 1, so starting it again resumes at the same step. */
 park(){const s=this.state,u=this.unit,r=this.run;if(u&&r&&r.step>0&&r.step<u.steps.length){tickRun(r);(s.paused||={})[u.id]=r}}
 quit(){const s=this.state;this.cancelBeat();this.clearTimer();this.park();this.unit=null;this.run=null;this.cleared=null;this.ui=freshUI();s.active=null;s.run=null;delete s.pendingCleared;this.app.closeModal();this.app.sync();this.app.save()}
 /** Time spent playing (called on every save). */
 tick(){if(this.run)tickRun(this.run)}

 // ---------------------------------------------------------------- step flow
 enterStep(){const st=this.step;this.ui=freshUI();this.clearTimer();if(!st)return this.finish();
  if(st.type==='talk')return this.showTalk(st);
  if(st.type==='drive'){this.app.closeModal();this.ui.site=this.siteOf(st);if(st.timer)this.startTimer(st.timer);this.app.sync();this.app.toast(st.text||`Drive to ${st.label}.`,4500);return}
  if(st.type==='gate'||st.type==='collect'||st.type==='deliver')return this.showBriefing(st);
  this.showCard()}
 next(){this.cancelBeat();if(!this.run)return this.finish();this.clearTimer();this.advance();if(!this.run)return this.finish();this.enterStep()}
 /** After a correct arch, ring run or delivery: record it and advance at once, then give the student a few seconds in the city to read the
  * ✓ explanation toast before the next card (or the Unit Cleared card) opens. Resume / F opens it sooner; it never pops over another card or the phone. */
 nextAfterBeat(text){this.cancelBeat();if(!this.run)return this.finish();this.clearTimer();this.advance();this.app.rekeyToast?.();this.ui={...freshUI(),beat:true};this.app.sync();
  const run=this.run,k=run?.step,ms=Math.min(10000,toastMs(text,5200));
  this.beat=setTimeout(()=>{this.beat=null;if(this.run!==run||(run&&run.step!==k))return;if(this.app.modalOpen?.())return;if(!this.run)return this.finish();this.enterStep()},ms)}
 cancelBeat(){if(this.beat)clearTimeout(this.beat);this.beat=null;if(this.ui)this.ui.beat=false}
 /** Move the run to the next step. After the last step the clear is recorded at once (see complete()). */
 advance(){delete this.run.calculator;delete this.run.bench;this.run.step++;this.run.picked=[];this.run.hintSeen=0;this.app.clearWaypoint?.();if(this.run.step>=this.unit.steps.length)this.complete();else this.app.save()}
 /** Re-open whatever the current step needs (after the student closed a card or reloaded). */
 reopen(){if(this.ui?.beat){this.cancelBeat();if(!this.run)return this.finish();return this.enterStep()}if(this.cleared&&!this.run)return this.finish();if(!this.run)return;if(this.ui?.solved||!this.step)return this.step?this.enterStep():this.finish();const st=this.step;
  if(st.type==='talk')return this.showTalk(st);
  if(st.type==='drive'){if(!this.ui.site)return this.enterStep();this.app.closeModal();this.app.toast(st.text||`Drive to ${st.label}.`,4000);return}
  if(st.type==='gate'||st.type==='collect'||st.type==='deliver')return this.showBriefing(st);
  this.showCard()}
 /** Record the clear: completed list, saved result, replay count. Runs the moment the last answer lands, so closing the ✓ card, leaving,
  * or reloading can never lose a finished unit. The saved result is the unit's BEST run (most first-try answers; on a tie fewer revisions,
  * then the latest), so every per-unit line, the totals and REP agree; minutes add up across runs (total practice time). The Unit Cleared
  * card shows THIS run; it waits in this.cleared and in state.pendingCleared (so a reload before it is seen can't lose it). */
 complete(){const unit=this.unit,run=this.run,s=this.state;if(!unit||!run)return null;this.clearTimer();tickRun(run);
  const stats=runStats(run,unit),prev=s.stats?.[unit.id],first=!s.completed.includes(unit.id);
  if(first)s.completed.push(unit.id);else(s.replays||={})[unit.id]=(s.replays[unit.id]||0)+1;
  (s.stats||={})[unit.id]=keepBest(prev,stats);if(s.paused)delete s.paused[unit.id];s.active=null;s.run=null;this.run=null;this.cleared={unit,stats,first};s.pendingCleared={unit:unit.id,stats,first};this.app.save();return this.cleared}
 /** Show the Unit Cleared card (recording the clear first if that hasn't happened yet). */
 finish(){if(this.run)this.complete();const c=this.cleared;this.cleared=null;this.unit=null;this.ui=freshUI();delete this.state.pendingCleared;
  this.app.closeModal();this.app.sync();this.app.save();if(c)this.app.onCleared(c.unit,c.stats,c.first)}

 // ---------------------------------------------------------------- world-side steps
 /** HUD objective [eyebrow, title, text] while a mission runs. */
 objective(){const st=this.step,u=this.unit;if(!st)return null;const eb=`UNIT ${String(u.unit).padStart(2,'0')} · STEP ${this.run.step+1} OF ${u.steps.length}${this.ui.left!=null?` · ${this.ui.left}s`:''}`;
  const wet=isWaterStep(st),aboard=this.aboard(),world=['drive','gate','collect','deliver'].includes(st.type);
  if(wet&&!aboard)return [eb,st.type==='drive'?st.label||'Drive':st.prompt,'Board the harbor launch H-1 at the marina (E / Board launch). The gold route leads there.'];
  if(!wet&&aboard&&world)return [eb,st.type==='drive'?st.label||'Drive':st.prompt,'Bring the launch to the seawall and step off (E).'];
  if(st.type==='drive')return [eb,st.label||'Drive',st.text||'Follow the gold route.'];
  if(st.type==='gate')return [eb,st.prompt,wet?`Steer through the buoy gate with the right answer: “${st.a}” or “${st.b}”.`:`Drive through the arch with the right answer: “${st.a}” or “${st.b}”.`];
  if(st.type==='collect')return [eb,st.prompt,`${wet?'Steer through the right buoys':'Drive through the right rings'}: ${this.ui.got||0} of ${st.need}.`];
  if(st.type==='deliver')return [eb,st.prompt,'Find the building with that rooftop tile (the map shows every tile) and stop at its doorstep ring.'];
  return [eb,u.title,'Mission card open.']}
 /** World scene for the current step (null when a card is up or nothing is needed). */
 scene(){const st=this.step;if(!st)return null;
  if(st.type==='drive'&&this.ui.site)return {markers:[{id:this.siteId(),x:this.ui.site.x,y:this.ui.site.y,label:(st.label||'Destination').slice(0,24),color:DISTRICTS.find(d=>d.id===this.unit.district)?.color||'#ffc46a',kind:'pickup',r:this.ui.site.r||70}],gate:null,deliver:false,target:{x:this.ui.site.x,y:this.ui.site.y},water:isWaterStep(st)};
  if(st.type==='gate'&&this.ui.gate)return {markers:[],gate:this.ui.gate,deliver:false,target:{x:this.ui.gate.x,y:this.ui.gate.y},water:!!this.ui.gate.water};
  if(st.type==='collect'&&this.ui.rings)return {markers:this.ui.rings.filter(r=>!this.ui.picked.has(r.id)).map(r=>({id:r.id,x:r.x,y:r.y,label:r.label.slice(0,24),color:'#7cc4ff',kind:'pickup',r:60})),gate:null,deliver:false,target:this.nearestRing(),water:isWaterStep(st)};
  if(st.type==='deliver'&&this.ui.live)return {markers:[],gate:null,deliver:true,target:null};
  return null}
 /** Marker ids are unique per unit and step: the world keeps "already collected" ids that reappear in the next scene. */
 siteId(){return `${this.unit?.id}-site-${this.run?.step}`}
 nearestRing(){const p=this.world?.player||{x:0,y:0};let best=null,bd=Infinity;for(const r of this.ui.rings||[]){if(this.ui.picked.has(r.id))continue;const d=Math.hypot(r.x-p.x,r.y-p.y);if(d<bd){bd=d;best={x:r.x,y:r.y}}}return best}
 onPickup(id){const st=this.step;if(!st)return;
  if(st.type==='drive'&&id===this.siteId()){this.app.sfx.chime?.(true);this.next();return}
  if(st.type==='collect'){const ring=this.ui.rings?.find(r=>r.id===id);if(!ring||this.ui.picked.has(id)||this.ui.done)return;this.ui.picked.add(id);
   (this.run.picked||=[]).push(ring.pi);// saved, so a reload keeps the rings already driven through
   if(ring.ok){this.ui.got=(this.ui.got||0)+1;this.app.sfx.chime?.(true);const last=this.ui.got>=st.need,msg=last&&st.why?`✓ ${ring.label}. ${st.why}`:`✓ ${ring.label}${ring.why?': '+ring.why:''}`;this.app.toast(msg,5200);
    if(last){this.ui.done=true;this.attempt(true);// one graded attempt per run: first-try only if no wrong ring came first
     this.app.banner('NICE DRIVING',`${this.ui.got} of ${st.need}`,'Collected','passed');const run=this.run,k=run.step;setTimeout(()=>{if(this.run===run&&run.step===k)this.nextAfterBeat(msg)},400);return}
    this.app.save()}
   else{this.attempt(false);this.app.sfx.chime?.(false);this.app.toast(`✗ ${ring.label}${ring.why?': '+ring.why:' does not fit.'}`,6500)}
   this.app.sync()}}
 onGate(choice){const st=this.step;if(st?.type!=='gate')return;const ok=choice===st.answer;this.attempt(ok);
  if(ok){this.app.sfx.chime?.(true);this.app.toast(`✓ ${st.why||''}`,5200);this.nextAfterBeat(st.why);return}
  this.app.sfx.chime?.(false);this.app.toast(`✗ ${st.wrong?.[choice]||'Not that arch.'} ${st.water?'The buoy gate moves: try again.':'The arch moves to the next block: try again.'}`,7000);
  this.ui.gate=this.gateSlot(true);this.app.sync()}
 onWorldAction(id){const st=this.step;if(st?.type!=='deliver'||!id.startsWith('drop-'))return false;const mark=id.slice(5),ok=mark===st.answer;this.attempt(ok);
  if(ok){this.app.sfx.chime?.(true);this.app.toast(`✓ Delivered to ${mark}. ${st.why||''}`,6000);this.nextAfterBeat(st.why)}
  else{this.app.sfx.chime?.(false);this.ui.wrongDrops=(this.ui.wrongDrops||0)+1;const tip=st.wrong?.[mark]||(this.ui.wrongDrops>=2&&st.hints?.[0]?st.hints[0]:st.wrong?.default||'Read the clue again and check the map.');this.app.toast(`✗ That doorstep is ${mark}. ${tip}`,7000)}
  return true}
 showBriefing(st){const tag={gate:'DRIVE-THROUGH QUESTION',collect:'COLLECTION RUN',deliver:'DELIVERY'}[st.type];
  const how=st.type==='gate'?`<div class="gate-opts"><span><b>A</b> ${esc(st.a)}</span><span><b>B</b> ${esc(st.b)}</span></div><p class="small-note">${st.water?'A buoy gate is out on the bay. Steer the launch through the half with the right answer.':'Two arches are set up on a street in this district. Drive through the one with the right answer.'}</p>`
   :st.type==='collect'?`<p class="small-note">${st.water?'Buoy rings are out on the bay':'Rings are on the streets nearby'}, each with a label. ${st.water?'Steer':'Drive'} through ${st.need} that fit. Wrong rings explain why.</p>`
   :`<p class="small-note">Every building has an element tile on its roof. Find the right one (tap Map) and stop at its doorstep ring.</p>`;
  const got=this.ui.rings?(this.ui.got||0):this.savedGot(st),live=!!(this.ui.gate||this.ui.rings||this.ui.live),prog=st.type==='collect'&&(this.ui.rings||got)?`<p class="small-note"><b>${got} of ${st.need}</b> collected so far.</p>`:'';
  this.app.openModal('mission',`${this.head()}<div class="eyebrow">${tag}</div><h3>${esc(st.prompt)}</h3>${figureHTML(st.figure)}${how}${prog}<div id="feedback" class="feedback" role="status">${esc(this.ui.fb||'')}</div>
   <div class="actions"><button class="primary" data-m="go">${live?'Back to driving':'Let’s go'}</button>${this.toolButtons()}</div>`,'mission-card');}
 go(){const st=this.step;if(st.type==='gate'&&!this.ui.gate)this.ui.gate=this.gateSlot();if(st.type==='collect'&&!this.ui.rings){this.ui.rings=this.ringsFor(st);this.ui.got=this.savedGot(st)}if(st.type==='deliver')this.ui.live=true;this.app.closeModal();this.app.sync()}
 /** Right rings already driven through in this step (saved in the run, so it survives a reload). */
 savedGot(st){return (this.run?.picked||[]).filter(i=>st.pickups?.[i]?.ok).length}

 // ---------------------------------------------------------------- placement in the unit's district
 districtRect(){return DISTRICTS.find(d=>d.id===this.unit.district)?.rect||[0,0,BOUNDS.maxX,BOUNDS.maxY]}
 inDistrict(x,y,pad=0){const [a,b,c,d]=this.districtRect();return x>=a-pad&&x<c+pad&&y>=b-pad&&y<d+pad}
 /** In the harbor launch right now? */
 aboard(){const p=this.world?.player;return !!(p?.inVehicle&&p.vehicle==='boat')}
 /** Where water placement starts: the player when aboard, else the launch (moored), else the Festival Buoys. */
 waterFrom(){const b=this.world?.boat;return this.aboard()?this.world.player:b&&Number.isFinite(b.x)?b:WATER_SITES.buoys}
 /** A drive step's destination: its water site, else site k of the district. */
 siteOf(st){return waterSiteFor(st)||this.siteFor(st.site||1)}
 /** Site k (1–4) of the unit's district: a building doorstep, nearest first; districts without buildings (the beach) use street points. */
 siteFor(k){const st=this.contact(),list=buildings.filter(b=>b.district===this.unit.district).map(b=>({b,p:this.doorstep(b)})).filter(o=>o.p);
  list.sort((a,b)=>Math.hypot(a.p.x-st.x,a.p.y-st.y)-Math.hypot(b.p.x-st.x,b.p.y-st.y));
  if(list.length<2){const pts=this.districtPoints(st).filter(q=>Math.hypot(q.x-st.x,q.y-st.y)>220);return pts[Math.min(pts.length-1,(k-1)*2)]||{x:st.x,y:st.y+300}}
  return list[Math.min(list.length-1,Math.floor((k-1)*list.length/4))].p}
 /** Street points (not at intersections or plazas), everywhere in the city. axis 'x' = an east–west street (ROAD_Y), 'y' = a north–south street (ROAD_X). */
 roadPoints(spacing=150){const out=[],clear=(x,y)=>!PLAZAS.some(p=>Math.hypot(p.x-x,p.y-y)<p.r+50);
  for(const x of ROAD_X)for(let y=BOUNDS.minY+120;y<BOUNDS.maxY-60;y+=spacing){if(ROAD_Y.some(r=>Math.abs(r-y)<130)||!clear(x,y))continue;out.push({x,y,axis:'y'})}
  for(const y of ROAD_Y)for(let x=BOUNDS.minX+120;x<Math.min(BEACH.x0,BOUNDS.maxX)-40;x+=spacing){if(ROAD_X.some(r=>Math.abs(r-x)<130)||!clear(x,y))continue;out.push({x,y,axis:'x'})}
  return out}
 /** Street points in (or within 150 of) the unit's district, nearest to `from` first; falls back to the whole city. */
 districtPoints(from){let pts=this.roadPoints().filter(q=>this.inDistrict(q.x,q.y,150));if(pts.length<4)pts=this.roadPoints();
  return pts.sort((q,r)=>Math.hypot(q.x-from.x,q.y-from.y)-Math.hypot(r.x-from.x,r.y-from.y))}
 /** A building's doorstep: the same spot the world uses for its delivery rings. */
 doorstep(b){const d=WORLD_DOORSTEPS.find(q=>q.symbol===b.mark);return d?{x:d.x,y:d.y}:null}
 /** The answer arches: a street point about 340 from the player (a new block after a wrong pass). */
 gateSlot(){const p=this.world?.player||this.contact(),prev=this.ui.gate;if(this.step?.water)return waterGateSlot(this.waterFrom(),prev,this.step);let pts=this.roadPoints().filter(q=>!prev||Math.hypot(q.x-prev.x,q.y-prev.y)>250);
  pts.sort((q,r)=>Math.abs(Math.hypot(q.x-p.x,q.y-p.y)-340)-Math.abs(Math.hypot(r.x-p.x,r.y-p.y)-340));const q=pts[0];
  return {x:q.x,y:q.y,axis:q.axis,a:this.step.a,b:this.step.b}}
 /** One ring per pickup on the nearest streets, at least ~200 apart (spacing relaxes if the city runs short). */
 ringsFor(st){const done=this.run.picked||[],order=shuffleSeed(st.pickups.map((x,i)=>i),this.run.step*31+7).filter(i=>!done.includes(i)),want=order.length;
  const p=this.world?.player||this.contact(),pts=this.roadPoints(120).sort((q,r)=>Math.hypot(q.x-p.x,q.y-p.y)-Math.hypot(r.x-p.x,r.y-p.y));let chosen=[];
  if(st.water)chosen=waterRingPoints(this.waterFrom(),want);
  else for(const gap of [210,160,120]){chosen=[];for(const q of pts){if(Math.hypot(q.x-p.x,q.y-p.y)<120)continue;if(chosen.every(o=>Math.hypot(o.x-q.x,o.y-q.y)>gap))chosen.push(q);if(chosen.length>=want)break}if(chosen.length>=want)break}
  return chosen.map((q,i)=>({id:`${this.unit.id}-pk-${this.run.step}-${order[i]}`,pi:order[i],x:q.x,y:q.y,...st.pickups[order[i]]}))}
 startTimer(sec){this.ui.left=sec;this.timer=setInterval(()=>{this.ui.left--;if(this.ui.left<=0){const st=this.step;this.app.toast(`Time! No problem: ${st?.hint||'take the most direct streets (follow the gold route).'} The timer restarts.`,5000);this.ui.left=sec}this.app.sync()},1000)}
 clearTimer(){if(this.timer)clearInterval(this.timer);this.timer=null;if(this.ui)this.ui.left=null}

 // ---------------------------------------------------------------- cards
 head(){const u=this.unit;return `<div class="eyebrow mission-eyebrow">UNIT ${String(u.unit).padStart(2,'0')} · ${esc(u.title.toUpperCase())} · STEP ${this.run.step+1} OF ${u.steps.length}</div>`}
 toolButtons(){return `<button data-m="hint">Hint</button><button data-m="table">Periodic table</button>`}
 showTalk(st){const c=this.unit.contact||{},who=st.who==='hq'?{name:'Bayview HQ',initials:'HQ'}:c;
  this.app.openModal('talk',`<div class="talk"><div class="portrait">${esc(who.initials||'??')}</div><div><b>${esc(who.name||'')}</b><p>${esc(st.text)}</p></div></div><div class="actions"><button class="primary" data-m="next">Continue</button></div>`,'narrow talk-card')}
 activeBench(){
  const st=this.step;
  if(!st || this.ui.solved)return null;
  return investigations[st.instrument||st.kind] || (st.prelab && !this.run.bench?.passed ? investigations[st.prelab] : null);
 }
 benchState(){
  const id=this.unit.id;
  return this.run.bench ||= {variant:this.state.completed.includes(id)?1+(this.state.replays?.[id]||0):0};
 }
 setField(key,value){
  if(!this.activeBench() || !/^[a-z][a-z0-9]*$/i.test(key))return;
  const state=this.benchState();
  state[key]=value.slice(0,30);
  // Only the preview is replaced, so typing keeps its caret and keyboard focus.
  if(['isotope','ionic'].includes(this.step.kind)){
   const template=document.createElement('template');
   template.innerHTML=this.activeBench().view(state,figureHTML);
   const target=document.querySelector('.bench-display');
   if(target)target.replaceChildren(...template.content.querySelector('.bench-display').childNodes);
  }
  this.app.save();
 }
 handleBench(action){
  const lab=this.activeBench();if(!lab)return;
  const state=this.benchState(),result=lab.act(state,action);
  if(!result)return;
  if(result.redrawWrong){this.attempt(false);this.ui.fb=result.redrawWrong;this.ui.fbWrong=true;this.app.sfx.chime?.(false);return this.showCard()}
  if(result.wrong){this.attempt(false);return this.wrong(result.wrong)}
  if(result.complete && !this.step.prelab){this.attempt(true);return this.correct(result.complete)}
  if(result.complete){state.passed=true;this.ui.hint=0;this.ui.seen=0;this.run.hintSeen=0}
  this.ui.fb=result.complete||result.note;this.ui.fbWrong=false;this.app.save();this.showCard();
 }
 showCard(){const st=this.step,ui=this.ui;let body='';
  const lab=this.activeBench();
  if(lab){
   const title=st.labPrompt||st.instrumentPrompt||st.prompt;
   return this.app.openModal('mission',this.head()+'<h3>'+esc(title)+'</h3>'+lab.view(this.benchState(),figureHTML)+
    '<div id="feedback" class="feedback '+(ui.fbWrong?'wrong':'')+'" role="status">'+esc(ui.fb||'')+'</div><div class="tool-row">'+this.toolButtons()+'<button data-m="pause">Pause</button></div>','mission-card bench-card');
  }
  if(st.type==='choice'){const opts=st.options.map((o,i)=>`<button data-m="choice:${i}" class="${ui.done===i?'selected':''}">${esc(o)}</button>`).join('');body=`<div class="choice-list">${opts}</div>`}
  else if(st.type==='numeric')body=keypadHTML(prettyEntry(ui.entry),st.unit)+`<div class="actions"><button class="primary" data-m="check">Check</button></div>`;
  else if(st.type==='sort')body=this.sortHTML(st);
  else if(st.type==='order')body=this.orderHTML(st);
  else if(st.type==='build')body=this.buildHTML(st);
  const fig=st.type==='build'&&st.kind==='gauge'?figureHTML({...st,kind:st.tool}):figureHTML(st.figure);
  const layout=fig?`<div class="card-cols"><div class="card-fig">${fig}</div><div class="card-work">${body}</div></div>`:body;
  this.app.openModal('mission',`${this.head()}<h3>${esc(st.prompt)}</h3>${layout}<div id="feedback" class="feedback ${ui.fbWrong?'wrong':''}" role="status">${esc(ui.fb||'')}</div><div class="tool-row">${this.toolButtons()}<button data-m="pause">Pause</button></div>`,`mission-card ${st.type==='build'?'build-'+st.kind:''}`)}
 sortHTML(st){const ui=this.ui,left=st.items.map((it,i)=>({it,i})).filter(o=>ui.placed[o.i]===undefined);
  return `<p class="small-note">${ui.pick!=null?`Selected <b>${esc(st.items[ui.pick].label)}</b>. Tap its bin.`:'Tap an item, then tap its bin.'}</p>
  <div class="sort-tray">${left.map(({it,i})=>`<button data-m="sort-item:${i}" class="sort-item ${ui.pick===i?'selected':''}">${it.figure?figureHTML(it.figure):''}<span>${esc(it.label)}</span></button>`).join('')||'<span class="small-note">All sorted!</span>'}</div>
  <div class="sort-bins" style="grid-template-columns:repeat(${Math.min(st.bins.length,st.bins.length>3?3:st.bins.length)},1fr)">${st.bins.map(b=>`<button data-m="sort-bin:${b.id}" class="sort-bin"><b>${esc(b.label)}</b><span>${st.items.map((it,i)=>ui.placed[i]===b.id?esc(it.label):'').filter(Boolean).join(' · ')||'—'}</span></button>`).join('')}</div>`}
 orderHTML(st){const ui=this.ui,pool=shuffleSeed(st.items,this.run.step*17+3);
  return `<div class="sort-tray">${pool.map(s=>`<button data-m="order:${st.items.indexOf(s)}" ${ui.order.includes(s)?'disabled':''}>${esc(s)}</button>`).join('')}</div>
  <div class="ranking">${st.items.map((_,i)=>`<div><small>${i===0?(st.first||'FIRST'):i===st.items.length-1?(st.last||'LAST'):'·'}</small><strong>${esc(ui.order[i]||'?')}</strong></div>`).join('')}</div>
  <div class="actions"><button data-m="order-clear">Clear</button><button class="primary" data-m="check" ${ui.order.length<st.items.length?'disabled':''}>Check order</button></div>`}
 buildHTML(st){const ui=this.ui;
  if(st.kind==='gauge')return keypadHTML(prettyEntry(ui.entry),st.unit)+`<p class="small-note">Read to one digit past the smallest marks.</p><div class="actions"><button class="primary" data-m="check">Check reading</button></div>`;
  if(st.kind==='atom'){ui.atom||={p:1,n:0,e:1};const a=ui.atom,el=ELEMENT_SYM(a.p),charge=a.p-a.e;
   return `<div class="atom-build"><div class="atom-steps">${stepper('Protons','atom-p',a.p,true)}${stepper('Neutrons','atom-n',a.n,true)}${stepper('Electrons','atom-e',a.e,true)}</div>
    <div class="atom-out"><div class="iso"><sup>${a.p+a.n}</sup><b>${el}</b><sup class="chg">${charge?(Math.abs(charge)>1?Math.abs(charge):'')+(charge>0?'+':'−'):''}</sup><sub>${a.p}</sub></div>
    <small>Mass number ${a.p+a.n} · charge ${charge>0?'+':''}${charge}</small></div></div><div class="actions"><button class="primary" data-m="check">Check</button></div>`}
  if(st.kind==='electrons')return this.garageHTML(st);
  if(st.kind==='lewis')return this.lewisHTML(st);
  return ''}
 garageHTML(st){const ui=this.ui,el=elementOf(st.element),ans=electronAnswer(st.element,st.notation);ui.garage||={core:null,fill:{}};const g=ui.garage;
  const coreZ=g.core?{He:2,Ne:10,Ar:18,Kr:36,Xe:54,Rn:86}[g.core]:0,coreRows=g.core?aufbauRows(coreZ):[];
  const endSl=el?.period>1?el.period+'p':'1s',idx=Math.min(AUFBAU.length-1,AUFBAU.indexOf(endSl)+1),rows=AUFBAU.slice(coreRows.length,idx+1);
  const coreBtns=st.notation==='noble'?`<div class="core-row"><span>Noble-gas core:</span>${['none','He','Ne','Ar','Kr','Xe'].map(c=>`<button data-m="core:${c}" class="${(g.core||'none')===c?'selected':''}">${c==='none'?'None':'['+c+']'}</button>`).join('')}</div>`:'';
  const cfg=(g.core?`[${g.core}] `:'')+AUFBAU.filter(sl=>g.fill[sl]).map(sl=>`${sl}${sup(g.fill[sl])}`).join(' ');
  const two=rows.length>9?` two" style="grid-template-rows:repeat(${Math.ceil(rows.length/2)},auto)"`:'"';
  return `${coreBtns}<div class="garage${two} role="group" aria-label="Electron parking garage">${rows.map(sl=>{const n=g.fill[sl]||0,orb=ORBITALS[sl.at(-1)];
   const spots=Array.from({length:orb},(_,k)=>{const a=n>k?1:0,b=n>orb+k?1:0;return `<i class="spot"><em class="${a?'on':''}"></em><em class="${b?'on dn':''}"></em></i>`}).join('');
   return `<div class="floor f-${sl.at(-1)}"><span class="fl-lab">${sl}</span><span class="spots">${spots}</span><button data-m="park:${sl}:-1" aria-label="Remove an electron from ${sl}">−</button><button data-m="park:${sl}:1" aria-label="Park an electron in ${sl}">+</button><button class="fill" data-m="park:${sl}:99" aria-label="Fill ${sl}">Fill</button></div>`}).join('')}</div>
   <div class="cfg-out">${esc(cfg||'—')}<small>${el?`${el.name}: ${el.number} electrons${g.core?` (core holds ${coreZ})`:''}`:''}</small></div><div class="actions"><button class="primary" data-m="check">Check</button></div>`}
 lewisHTML(st){const ui=this.ui;ui.lewis||={bonds:st.bonds.map(()=>1),lone:st.atoms.map(()=>0)};const L=ui.lewis,n=st.atoms.length;
  const deg=st.atoms.map((_,i)=>st.bonds.filter(([a,b])=>a===i||b===i).length),center=deg.indexOf(Math.max(...deg));
  const pos=[];if(n===2){pos[0]={x:110,y:90};pos[1]={x:210,y:90}}else{pos[center]={x:160,y:92};let k=0;const angs=[Math.PI,0,-Math.PI/2,Math.PI/2,-Math.PI/4,Math.PI*3/4];for(let i=0;i<n;i++){if(i===center)continue;const a=angs[k++%angs.length];pos[i]={x:160+Math.cos(a)*78,y:92+Math.sin(a)*62}}}
  // atoms that appear more than once are named by where they sit, so "H (left)" in the controls matches the drawing
  const where=i=>{if(n>2&&i===center)return 'center';const c=n===2?{x:160,y:90}:pos[center],dx=pos[i].x-c.x,dy=pos[i].y-c.y;
   const h=Math.abs(dx)>12?(dx<0?'left':'right'):'',v=Math.abs(dy)>12?(dy<0?'top':'bottom'):'';return v&&h?`${v} ${h}`:v||h||'center'};
  const name=i=>st.atoms.filter(x=>x===st.atoms[i]).length>1?`${st.atoms[i]} (${where(i)})`:st.atoms[i];
  const ORDER=['','single','double','triple'];
  let g='';st.bonds.forEach(([a,b],k)=>{const o=L.bonds[k],A=pos[a],B=pos[b],dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,ux=dx/len,uy=dy/len;
   for(let j=0;j<o;j++){const off=(j-(o-1)/2)*6;g+=`<line x1="${A.x+ux*14+nx*off}" y1="${A.y+uy*14+ny*off}" x2="${B.x-ux*14+nx*off}" y2="${B.y-uy*14+ny*off}" class="lw-bond"/>`}
   // a large invisible tap area on the bond itself (the buttons below do the same for keyboard and VoiceOver)
   g+=`<rect x="${(A.x+B.x)/2-22}" y="${(A.y+B.y)/2-20}" width="44" height="40" fill="transparent" data-m="bond:${k}" class="lw-hit"></rect>`});
  st.atoms.forEach((s,i)=>{const P=pos[i];g+=`<text x="${P.x}" y="${P.y+7}" class="lw-atom">${esc(s)}</text>`;
   const used=st.bonds.filter(([a,b])=>a===i||b===i).map(([a,b])=>{const o=pos[a===i?b:a];return Math.atan2(o.y-P.y,o.x-P.x)});
   const clear=a=>used.every(u=>Math.abs(Math.atan2(Math.sin(a-u),Math.cos(a-u)))>.7);
   // sides first, then the diagonals, so extra pairs never pile on top of each other
   const slots=[0,Math.PI/2,Math.PI,-Math.PI/2].filter(clear).concat([-Math.PI/4,Math.PI/4,Math.PI*3/4,-Math.PI*3/4].filter(clear));
   for(let k=0;k<L.lone[i];k++){const a=slots[k]??(Math.PI/4+k*Math.PI/2),r=slots[k]!=null&&k>=4?17:19,cx=P.x+Math.cos(a)*r,cy=P.y+Math.sin(a)*r,px=-Math.sin(a)*4,py=Math.cos(a)*4;
    g+=`<circle cx="${cx+px}" cy="${cy+py}" r="2.6" class="lw-dot"/><circle cx="${cx-px}" cy="${cy-py}" r="2.6" class="lw-dot"/>`}});
  // an ion goes in brackets with its charge outside: [ ]⁺, [ ]²⁻
  if(st.charge){const xs=pos.map(p=>p.x),ys=pos.map(p=>p.y),x0=Math.max(4,Math.min(...xs)-36),x1=Math.min(296,Math.max(...xs)+36),y0=Math.max(6,Math.min(...ys)-34),y1=Math.min(178,Math.max(...ys)+34),c=st.charge;
   g+=`<path d="M${x0+8} ${y0}H${x0}V${y1}H${x0+8}M${x1-8} ${y0}H${x1}V${y1}H${x1-8}" class="lw-brk"/><text x="${x1+4}" y="${y0+14}" class="lw-chg">${Math.abs(c)>1?Math.abs(c):''}${c>0?'+':'−'}</text>`}
  const used=2*L.bonds.reduce((a,b)=>a+b,0)+2*L.lone.reduce((a,b)=>a+b,0),total=lewisTotal(st);
  const chg=st.charge?` ${Math.abs(st.charge)>1?Math.abs(st.charge):''}${st.charge>0?'+':'−'} ion`:'';
  return `<div class="lewis-wrap"><div class="lewis-left"><svg class="fig lewis" viewBox="0 0 320 184" width="320" role="img" aria-label="Lewis structure${chg}">${g}</svg>
   <div class="bond-row" role="group" aria-label="Bonds">${st.bonds.map(([a,b],k)=>`<button data-m="bond:${k}" aria-label="Bond between ${esc(name(a))} and ${esc(name(b))}: ${ORDER[L.bonds[k]]}. Tap to change.">${esc(name(a))}–${esc(name(b))}: <b>${ORDER[L.bonds[k]]}</b></button>`).join('')}</div></div>
   <div class="lewis-ctl">${st.atoms.map((s,i)=>stepper(`${name(i)} lone pairs`,'lone-'+i,L.lone[i])).join('')}
   <p class="small-note">Tap a bond (or its button) to cycle single → double → triple. Electrons used: <b>${used}</b> of ${total}.</p></div></div>
   <div class="actions"><button class="primary" data-m="check">Check structure</button></div>`}

 // ---------------------------------------------------------------- input from the cards
 handle(action){const [k,a,b]=action.split(':'),st=this.step,ui=this.ui;
  if(k==='start')return this.start(a);
  if(k==='restart')return this.start(a,true);
  if(k==='later'){try{this.world.endCinematic?.()}catch{}return this.app.closeModal()}
  if(k==='quit')return this.quit();
  if(k==='next'){if(ui.solved)return this.step?this.enterStep():this.finish();return this.next()}
  if(!st)return;
  if(k==='go')return this.go();
  if(k==='hint')return this.hint();
  if(k==='bench')return this.handleBench(a);
  if(k==='table')return this.app.table();
  if(k==='pause')return this.app.pause?.();
  if(k==='choice'){const i=Number(a),r=gradeChoice(st,i);this.attempt(r.ok);if(r.ok){ui.done=i;return this.correct(r.text)}return this.wrong(r.text)}
  if(k==='key'){if(a==='back')ui.entry=ui.entry.slice(0,-1);else if(a==='clear')ui.entry='';else if(a==='E'){if(!ui.entry.includes('E')&&ui.entry)ui.entry+='E'}
   else if(a==='−'){if(ui.entry.includes('E')){const [m,e]=ui.entry.split('E');ui.entry=m+'E'+(e.startsWith('−')?e.slice(1):'−'+e)}else ui.entry=ui.entry.startsWith('−')?ui.entry.slice(1):'−'+ui.entry}
   else if(ui.entry.length<14){if(a==='.'&&/\.\d*$/.test(ui.entry.split('E')[0])&&!ui.entry.includes('E'))return;ui.entry+=a}
   const d=document.querySelector('.np-display span');if(d)d.textContent=prettyEntry(ui.entry)||' ';return}
  if(k==='check'){let r;
   if((st.type==='numeric'||st.kind==='gauge')&&/E−?$/.test(ui.entry))return this.feedback('Type the power of ten after ×10ⁿ (tap − first for a negative power).',true);
   if(st.type==='numeric')r=gradeNumeric(st,entryToText(ui.entry));
   else if(st.type==='order')r=gradeOrder(st,ui.order);
   else if(st.kind==='gauge')r=gradeGauge(st,entryToText(ui.entry));
   else if(st.kind==='atom')r=gradeAtom(st,ui.atom);
   else if(st.kind==='electrons')r=gradeElectrons(st,ui.garage);
   else if(st.kind==='lewis')r=gradeLewis(st,ui.lewis);
   if(!r)return;if(r.kind==='empty'||r.kind==='unreadable'||r.kind==='format')return this.feedback(r.text,true);
   this.attempt(r.ok);if(r.ok)return this.correct(st.why||r.text);
   this.wrong(r.text||st.wrong?.default||'Not yet. Try a hint.');
   // a wrong order starts over, so the card is redrawn (the message survives in ui.fb)
   if(st.type==='order'){ui.order=[];this.showCard()}
   return}
  if(k==='sort-item'){ui.pick=Number(a);return this.showCard()}
  if(k==='sort-bin'){if(ui.pick==null)return this.feedback('Tap an item first.',true);const i=ui.pick,r=gradeSort(st,i,a);
   // wrong placements count one by one; the step itself is graded once, when everything is placed
   if(r.ok){ui.placed[i]=a;ui.pick=null;ui.fb=r.text?`✓ ${r.text}`:'✓';ui.fbWrong=false;if(Object.keys(ui.placed).length===st.items.length){this.attempt(true);return this.correct(st.why||'All sorted.')}return this.showCard()}
   this.attempt(false);return this.wrong(r.text)}
  if(k==='order'){const s=st.items[Number(a)];if(!ui.order.includes(s))ui.order.push(s);return this.showCard()}
  if(k==='order-clear'){ui.order=[];return this.showCard()}
  if(k.startsWith('atom-')){const key=k.slice(5),v=Number(a);ui.atom[key]=Math.max(key==='p'?1:0,Math.min(key==='p'?118:200,(ui.atom[key]||0)+v));return this.showCard()}
  if(k==='core'){const g=ui.garage;g.core=a==='none'?null:a;// the core replaces its floors, so electrons parked there are removed
   if(g.core)for(const sl of aufbauRows({He:2,Ne:10,Ar:18,Kr:36,Xe:54,Rn:86}[g.core]))delete g.fill[sl];return this.showCard()}
  if(k==='park'){const sl=a,d=Number(b),g=ui.garage;g.fill[sl]=Math.max(0,Math.min(CAP[sl.at(-1)],(g.fill[sl]||0)+d));if(!g.fill[sl])delete g.fill[sl];return this.showCard()}
  if(k==='bond'){const i=Number(a);ui.lewis.bonds[i]=ui.lewis.bonds[i]%3+1;return this.showCard()}
  if(k.startsWith('lone-')){const i=Number(k.slice(5));ui.lewis.lone[i]=Math.max(0,Math.min(4,ui.lewis.lone[i]+Number(a)));return this.showCard()}
 }
 attempt(ok){const r=recordAttempt(this.run,ok);if(ok&&r.first)this.app.onFirstTry?.();if(!ok)this.app.onWrong?.();this.app.save()}
 hint(){const st=this.step,h=(this.activeBench()&&st.labHints)||st?.hints||[];if(!h.length)return this.feedback('No hint for this one.',false);const i=Math.min(this.ui.hint||0,h.length-1);this.ui.hint=Math.min(h.length-1,(this.ui.hint||0)+1);if(i+1>Math.max(this.ui.seen||0,this.run.hintSeen||0)){this.ui.seen=i+1;this.run.hintSeen=i+1;this.run.hints++}
  const text=`Hint ${i+1}/${h.length}: ${h[i]}`;if(document.getElementById('feedback'))this.feedback(text,false);else this.app.toast(text,8000)}
 feedback(text,wrong){this.ui.fb=text;this.ui.fbWrong=wrong;const f=document.getElementById('feedback');if(f){f.textContent=text;f.classList.toggle('wrong',!!wrong);f.classList.toggle('good',!wrong&&/^✓/.test(text))}}
 wrong(text){this.app.sfx.chime?.(false);this.feedback(text||'Not yet. Try a hint.',true)}
 /** Right answer: the run moves on at once (closing the card or reloading never loses it); Continue opens the next step. */
 correct(text){this.app.sfx.chime?.(true);const st=this.step,head=this.head();this.clearTimer();this.advance();this.ui={...freshUI(),solved:true};
  // the next step is a drive: its marker goes up now, so closing this card with × still leaves a route to follow
  if(this.step?.type==='drive')this.ui.site=this.siteOf(this.step);
  this.app.openModal('mission',`${head}<div class="right-card"><div class="right-badge">✓</div><h3>${esc(st.prompt||'Nice work')}</h3>${text?`<p>${esc(text)}</p>`:''}</div><div class="actions"><button class="primary" data-m="next">${this.run?'Continue':'Finish the unit'}</button></div>`,'mission-card narrow')}
}
const ELEMENT_SYM=n=>ELEMENTS.find(e=>e.number===n)?.symbol||'?';
function aufbauRows(Z){const rows=[];let left=Z;for(const sl of AUFBAU){if(left<=0)break;left-=CAP[sl.at(-1)];rows.push(sl)}return rows}
export {esc as escapeHTML};
