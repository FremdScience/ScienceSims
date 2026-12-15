/** PTA II: The Final Test — app shell: HUD, phone, saving, input wiring and the seven unit missions (run by mission-ui.js). */
import {mountCalculator} from './calculator.js';
import {attachTabletControls,InputMixer} from './controls.js?v=2.0.0';
import {CityWorld as FlatWorld,DOORSTEPS as WORLD_DOORSTEPS} from './world.js?v=2.0.0';
import * as flatMod from './world.js?v=2.0.0';
import * as world3d from './world3d.js?v=2.1.0';
import * as cityMod from './city.js?v=2.0.0';
import {ELEMENTS,CATEGORIES,TABLE_NOTE,REFERENCE_CONDITIONS,MASS,EN_ALL,configOf,fullConfigOf,shellsOf} from './elements.js?v=2.0.0';
import {Radio,STATIONS,Sfx} from './radio.js?v=2.0.0';
import {ThemeSong} from './theme.js?v=2.0.0';
import {SAVE_KEY,freshState,readSave,writeSave,UNITS,pickTouch,toastMs,pushBrief,repFor,rankFor,COIN_TOTAL,reportText,totals} from './core.js?v=2.1.0';
import {MissionRunner} from './mission-ui.js?v=2.1.0';

const {stations,buildings,DISTRICTS,START,WORLD}=cityMod,ELEMENT_COINS=cityMod.ELEMENT_COINS||[];
const toKmh=world3d.toKmh||(v=>v*.36);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const DEBUG=new URLSearchParams(location.search).has('debug');
let storage;try{storage=window.localStorage}catch{}
const storageOK=(()=>{try{storage.setItem('pta-probe','1');storage.removeItem('pta-probe');return true}catch{return false}})();
let state=readSave(storage),modal=null,returnTo=null,worldInfo={},lastSave=0,toastTimer,selectedElement=26,tabletControls=null,allInputs=null,nearPoint=null,bannerTimer,popTimer,
  lastInput=matchMedia('(pointer:coarse)').matches?'touch':'keys',brief=[],toastHeld=null,toastEnd=0,staleTab=false,lastDrop=0,notesUnit=null,photoMode=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const colors={alkali:'#694f37',alkaline:'#655b34',transition:'#285264','post-transition':'#3d5162',metalloid:'#4b5269',nonmetal:'#2e6359',halogen:'#5f4663',noble:'#5a506d',lanthanide:'#4e5157',actinide:'#615150',unknown:'#38484f'};
const unitById=id=>UNITS.find(u=>u.id===id);
const districtOf=u=>DISTRICTS.find(d=>d.id===u?.district)||{name:'',color:'#ffc46a'};
const stationOf=id=>stations.find(s=>s.id===id);
const suggested=()=>UNITS.find(u=>!state.completed.includes(u.id)&&state.paused?.[u.id])||UNITS.find(u=>!state.completed.includes(u.id))||null;// a unit left partway first
const unitNo=u=>String(u.unit).padStart(2,'0');
const el=s=>ELEMENTS.find(e=>e.symbol===s);
const valence=s=>{const e=el(s);if(!e||!e.group)return null;if(s==='He')return 2;if(e.group<=2)return e.group;if(e.group>=13)return e.group-10;return null};
function touchUI(){return pickTouch(state.settings.touch,lastInput)}
const kb=k=>touchUI()?'':k+' · ';
/** Doorsteps for delivery steps: one ring per building, keyed by its rooftop element tile. */
let DOORSTEPS=[];
const GROUP_FACTS=['Group 1 (1A): 1 valence electron. The alkali metals form +1 ions (hydrogen sits here but is a nonmetal).','Group 2 (2A): 2 valence electrons. The alkaline earth metals form +2 ions.',
 'Group 3: the first column of the d block. Across Period 4 the 3d sublevel fills from Sc to Zn.','Group 4: a transition metal family. Titanium is strong and light.','Group 5: a transition metal family. In Period 4 the 3d sublevel keeps filling.',
 'Group 6: chromium’s real configuration is an exception, but your class uses the regular filling order.','Group 7: a transition metal family. Manganese ends in 4s² 3d⁵ in the filling order.','Group 8: iron, [Ar] 4s² 3d⁶.',
 'Group 9: cobalt ends in 3d⁷. The d block holds up to 10 electrons per energy level.','Group 10: nickel ends in 3d⁸.','Group 11: copper is an excellent conductor of electricity.','Group 12: zinc fills the 3d sublevel: [Ar] 4s² 3d¹⁰.',
 'Group 13 (3A): 3 valence electrons; aluminum forms Al³⁺.','Group 14 (4A): 4 valence electrons; carbon usually makes 4 bonds.','Group 15 (5A): 5 valence electrons; nitrogen makes 3 bonds and keeps 1 lone pair.',
 'Group 16 (6A): 6 valence electrons; oxygen makes 2 bonds and keeps 2 lone pairs.','Group 17 (7A): 7 valence electrons. Halogens form −1 ions and make 1 bond.','Group 18 (8A): noble gases have a full outer energy level (8 valence electrons; helium has 2).'];

// ------------------------------------------------------------------ world
const callbacks={
  onQuality:q=>toast(`Graphics set to ${q==='low'?'Battery saver':'Balanced'} for smoother play. You can change this in Settings.`),
  onContextLost:()=>openModal('recovery','<h2>Graphics paused</h2><p>Your device paused the 3D view. Reload to restore your saved game.</p><div class="actions"><button class="primary" data-act="reload">Reload game</button><button data-act="use-2d">Use the simpler 2D view</button></div>'),
  onWorldAction:id=>worldAction(id),
  onPickup:id=>{if(runner.active())runner.onPickup(String(id))},
  onGate:c=>{if(runner.active())runner.onGate(c)},
  onInteract:id=>interactStation(id),
  onChange:info=>{try{if(info.district&&worldInfo.district&&info.district!==worldInfo.district&&state.started&&!modal&&!photoMode)districtPop(info.district);worldInfo=info;
    state.walked=Math.max(state.walked,info.walked||0);state.driven=Math.max(state.driven,info.driven||0);
    if(info.inVehicle&&info.vehicle==='boat'&&!state.seenBoat&&state.started){state.seenBoat=true;toast('Harbor launch H-1: W / GAS to throttle, A/D to steer. It drifts, so ease off before turns. Step off at the seawall (E).',8000);save()}// seenBoat: not in freshState; undefined on old saves = not seen
    if(info.inVehicle&&info.vehicle!=='boat'&&info.carType==='cs55'&&!state.cs55Found&&state.started){state.cs55Found=true;banner('NEW RIDE','Cesium Cs-55','Fastest car in Isotope Bay','passed');sfx.jingle();save()}
    if(state.started&&!modal){checkTutorial();nearPoint=findNearPoint()}
    updateHUD();updateEngineSound();updateRadio();if(Date.now()-lastSave>7000&&state.started){save();lastSave=Date.now()}}catch(err){console.error(err)}},
  onDiscover:id=>{if(state.discoveries.includes(id))return;state.discoveries.push(id);const c=ELEMENT_COINS.find(x=>x.id===id),n=Math.min(COIN_TOTAL,state.discoveries.length),fact=c?GROUP_FACTS[c.group-1]:'';
    record(`Element coin: ${c?`${c.symbol} · Group ${c.group}`:id}`,fact||'You found an element coin.');sfx.coin();
    if(n>=COIN_TOTAL)banner('ALL 18 ELEMENT COINS','Collection complete','+90 REP','passed');toast(`Element coin ${n}/${COIN_TOTAL}${fact?' · '+fact:''} · +5 REP`,6500);save()},
  onImpact:k=>sfx.thud(k),
  onVehicleBlocked:k=>{if(k==='dock')toast('Bring the launch alongside the seawall and slow down to step off.',4500)},
  onHonk:()=>sfx.honk(),
  onWaypointReached:()=>{state.waypoint=null;sfx.chime(true);toast('Waypoint reached.',3000);save()}
};
let world;
try{if(new URLSearchParams(location.search).has('2d'))throw new Error('2D view requested');world=new world3d.CityWorld($('#world'),$('#minimap'),callbacks)}
catch(error){console.warn('3D unavailable; using overhead view.',error);const old=$('#world'),replacement=old.cloneNode();old.replaceWith(replacement);world=new FlatWorld(replacement,$('#minimap'),callbacks)}
world.onQuality=callbacks.onQuality;
window.addEventListener('error',e=>{console.error(e.error);const b=$('#boot-error');if(!b)return;b.innerHTML='<span>Something interrupted the game. Reload to return to your last saved progress.</span><button onclick="location.reload()">Reload</button><button onclick="this.parentNode.classList.add(\'hidden\')">Dismiss</button>';b.classList.remove('hidden')});
// another tab saved this game: stop saving here so the two tabs don't overwrite each other
window.addEventListener('storage',e=>{if(e.key!==SAVE_KEY||staleTab||!state.started)return;staleTab=true;openModal('stale','<h2>This game is open in another tab</h2><p>Progress was just saved from another tab or window. To keep it safe, this tab has stopped saving. Reload here to pick up the latest progress, or keep playing in the other tab.</p><div class="actions"><button class="primary" data-act="reload">Reload here</button></div>','narrow')});
if(state.position)world.loadPosition(state.position);
world.setTimeMode?.(state.settings.timeOfDay||'auto');world.setCityProgress?.(state.completed.length);if(state.waypoint)world.setWaypoint?.(state.waypoint.x,state.waypoint.y);

const radio=new Radio();radio.volume=state.settings.musicVolume??.6;
const theme=new ThemeSong(radio);theme.onStop=()=>musicButton();
const sfx=new Sfx(radio);Object.defineProperty(sfx,'volume',{get:()=>Number(state.settings.volume)||0});

// ------------------------------------------------------------------ mission runner
const runner=new MissionRunner({
  openModal:(type,html,cls)=>openModal(type,(['mission','talk'].includes(type)?closeButton():'')+html,cls),closeModal,toast,banner,save,sync,record,
  sfx:{chime:ok=>sfx.chime(ok),click:()=>sfx.click()},
  getState:()=>state,getWorld:()=>world,units:UNITS,
  onCleared:(unit,stats,first)=>unitCleared(unit,stats,first),table:()=>table('mission'),pause:()=>pause(),modalOpen:()=>!!modal,rekeyToast:()=>{toastKey=stepKey();if(toastHeld)toastHeld.key=toastKey},
  clearWaypoint:()=>{if(state.waypoint)setWaypoint(null)}});
runner.resume();
// the same doorstep spots the world draws its rings at (24 out from the building, clear of cars and contacts)
DOORSTEPS=WORLD_DOORSTEPS.map(d=>({mark:d.symbol,name:d.name,x:d.x,y:d.y}));

function save(){if(staleTab)return false;runner?.tick?.();state.position=world.getState();return writeSave(storage,state)}
/** A Unit Cleared card the student hasn't seen yet, or the finale they haven't opened. */
const resultsWaiting=()=>!!runner.cleared||(state.completed.length>=UNITS.length&&!state.finishedAt);
function openResults(){if(runner.cleared)return runner.reopen();if(state.completed.length>=UNITS.length)return finale();phone()}
/** The contact the gold route points at when no mission step has its own target. */
function trackedTarget(){if(runner.active())return runner.unit.id;return suggested()?.id||'hq'}
function radioWanted(){return state.started&&modal!=='title'&&(state.settings.station??-1)>=0&&(!!worldInfo.inVehicle||!!state.settings.radioOnFoot)&&!document.hidden}
function updateRadio(){const st=state.settings.station??-1;radio.station=st;radio.setDuck(modal?.3:1);if(radioWanted()){if(!radio.playing&&radio.ctx)radio.start()}else if(radio.playing)radio.stop();
  const chip=$('#radio');chip.classList.toggle('hidden',!state.started||modal==='title'||photoMode||!(worldInfo.inVehicle||state.settings.radioOnFoot));chip.classList.toggle('on',st>=0);chip.style.setProperty('--station',STATIONS[st]?.color||'#ffffff55');$('#radio-label').textContent=st>=0?STATIONS[st].name:'RADIO OFF'}
function cycleRadio(){const s=state.settings;s.station=((s.station??-1)+2)%(STATIONS.length+1)-1;radio.volume=s.musicVolume??.6;radio.tune(s.station);if(!radioWanted())radio.stop();const st=STATIONS[s.station];toast(st?`📻 ${st.name} · ${st.tag}`:'📻 Radio off',2600);updateRadio();save()}
function sync(){if(modal!=='finale'&&world.finaleOn)world.endFinale?.();if(theme.playing&&!['splash','title','guide','newplayer'].includes(modal))theme.stop(1.6);document.body.classList.toggle('finale-on',modal==='finale');document.body.classList.toggle('photo-mode',photoMode&&!modal);
  world.updateConfig({returnCargo:runner.unit?.id==='u3' && (runner.step?.water==='docks' || runner.step?.id==='u3-masses' || (runner.step?.prelab==='cooling' && !runner.run.bench?.passed)),scene:runner.active()?runner.scene():null,cameraSensitivity:state.settings.cameraSensitivity||1,autoCamera:state.settings.autoCamera!==false,
  paused:!!modal||!state.started,reducedMotion:state.settings.reducedMotion,completed:state.completed,activeMission:trackedTarget(),touchMode:touchUI(),skin:'teal',
  quality:state.settings.quality||'auto',guideLine:state.settings.guideLine!==false&&!photoMode,titleCam:modal==='title'||modal==='splash'});
  document.body.classList.toggle('playing',state.started&&!modal);updateHUD();updateEngineSound();updateRadio()}

// ------------------------------------------------------------------ feedback helpers
/** Toasts last long enough to read (about 55 ms per character), can be tapped away, pause while a panel is open, and go to the Recent messages log. */
// hoisted on purpose: toast() can run before the runner exists
function stepKey(){try{return runner?.run?`${runner.unit?.id}:${runner.run.step}`:'-'}catch(e){return '-'}}var toastKey='-';
function toast(s,ms=4500){const t=$('#toast');t.textContent=s;toastKey=stepKey();t.classList.remove('hidden');placeToast();clearTimeout(toastTimer);toastHeld=null;ms=toastMs(s,ms);toastEnd=Date.now()+ms;toastTimer=setTimeout(hideToast,ms);if(!String(s).startsWith('📻'))logBrief(s)}
/** Sit just under the objective panel so the instruction and its buttons stay visible. */
function placeToast(){const t=$('#toast'),o=$('#objective'),r=o.getBoundingClientRect(),top=!o.classList.contains('hidden')&&r.height&&r.top<innerHeight/3?Math.round(r.bottom+8)+'px':'';if(t.style.top!==top)t.style.top=top}
function hideToast(){clearTimeout(toastTimer);toastHeld=null;$('#toast').classList.add('hidden')}
function holdToast(){const t=$('#toast');if(t.classList.contains('hidden'))return;toastHeld={text:t.textContent,ms:Math.max(2000,toastEnd-Date.now()),key:toastKey};clearTimeout(toastTimer);t.classList.add('hidden')}
function resumeToast(){const h=toastHeld;toastHeld=null;if(!h||h.key!==stepKey())return;const t=$('#toast');t.textContent=h.text;t.classList.remove('hidden');placeToast();toastEnd=Date.now()+h.ms;toastTimer=setTimeout(hideToast,h.ms)}
function logBrief(text){const u=runner?.unit;pushBrief(brief,{text:String(text),tag:u?`UNIT ${unitNo(u)}`:'ISOTOPE BAY'})}
function banner(kicker,title,sub='',cls=''){const b=$('#banner');$('#banner-kicker').textContent=kicker;$('#banner-title').textContent=title;$('#banner-sub').textContent=sub;b.className='banner '+cls;void b.offsetWidth;clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>b.classList.add('hidden'),state.settings.reducedMotion?4300:3300);logBrief([kicker,title,sub].filter(Boolean).join(' · '))}
function districtPop(name){const d=$('#district-pop');d.textContent=name;d.classList.remove('hidden');d.style.animation='none';void d.offsetWidth;d.style.animation='';clearTimeout(popTimer);popTimer=setTimeout(()=>d.classList.add('hidden'),3100)}
function record(title,text){state.journal.push({title,text});if(state.journal.length>80)state.journal.shift()}

// ------------------------------------------------------------------ modal shell
const INERT=['hud','objective','tools','context','touch','radio','photo-exit'];
function setInert(on){for(const id of INERT){const e=document.getElementById(id);if(e&&e.inert!==on)e.inert=on}}
/** A selector for the focused control, so a same-panel re-render can put keyboard focus back on it. */
function focusKey(a){if(!a||!a.closest?.('.dialog'))return null;const d=Object.entries(a.dataset||{})[0];if(d)return `${a.tagName.toLowerCase()}[data-${d[0].replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${CSS.escape(d[1])}"]`;return a.id?'#'+CSS.escape(a.id):null}
function openModal(type,html,cls=''){const same=!!modal&&type===modal,key=same?focusKey(document.activeElement):null;if(!modal||modal==='celebrate')holdToast();modal=type;clearInputs();
  $('#modal-root').innerHTML=`<div class="scrim ${type==='title'||type==='splash'?'title-screen':type==='finale'?'finale-screen':type==='phone'?'phone-screen':''}"><section role="dialog" aria-modal="true" class="dialog ${cls}" tabindex="-1">${html}</section></div>`;
  const d=$('.dialog');
  if(type==='mission' && runner.run)mountCalculator(d,runner.run.calculator||={});
  const h=d.querySelector('h1,h2,h3');if(h){h.id||='dialog-title';d.setAttribute('aria-labelledby',h.id)}else d.setAttribute('aria-label',type);setInert(true);sync();
  setTimeout(()=>{if(!d.isConnected)return;const t=key&&d.querySelector(key);(t&&!t.disabled?t:d).focus({preventScroll:true})})}
function closeModal(){const was=modal;modal=null;$('#modal-root').innerHTML='';setInert(false);if(was==='offer')world.endCinematic?.();sync();save();resumeToast();
  // the last Unit Cleared card closed any other way than its main button: the finale still comes up
  if(was==='cleared'&&state.completed.length>=UNITS.length&&!state.finishedAt)setTimeout(()=>{if(!modal)finale()},350)}
const closeButton=()=>'<button class="close" data-act="close" aria-label="Close panel">×</button>';

const TIPS=['Sig figs: zeros between nonzero digits always count; leading zeros never do.','Q = m × SH × ΔT when the temperature changes; Q = m × Hf or m × Hv during a phase change.','Mass number = protons + neutrons. The atomic number is the number of protons.',
 'Across a period, protons win: atoms get smaller. Down a group, distance wins: atoms get bigger.','Electron filling order: 1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p…','A Lewis structure uses exactly the total valence electrons: add one per negative charge.','Kinetic energy ↑ when temperature ↑. Potential energy changes during a phase change.'];
const CAR_NAMES={boat:'Hydrogen H-1 harbor launch',c6:'Carbon C6',cs55:'Cesium Cs-55',compact:'City Share compact',sedan:'City Share sedan',suv:'City Share SUV',van:'City Share van'};
const soundButton=()=>{const on=sfx.volume>0;return `<button id="sound-toggle" data-act="sound-toggle" aria-pressed="${on}">${on?'Sound: on':'Sound: off'}</button>`};
const LOGO=`<h1 aria-label="PTA II: The Final Test">PTA <i class="numeral">II</i><span>THE FINAL TEST</span></h1><div class="subtitle">Periodic Table Auto</div>`;
function title(){openModal('title',`<span class="title-chip">ISOTOPE BAY · FINALS WEEK</span>${LOGO}<p class="lead">Seven units. Seven contacts across the bay. One final. Borrow a ride, clear every unit, and walk in ready.</p>${state.started?`<p class="save-line">Saved game on this device: <b>${savedSummary()}</b></p>`:''}<div class="actions"><button class="primary" data-act="start">${state.started?'Continue this game':'Start studying'}</button><button data-act="choose-unit">Choose a unit</button>${state.started?'<button data-act="new-player">New player</button>':''}<button data-act="guide">How to play</button>${soundButton()}<button id="music-toggle" data-act="music-toggle" aria-pressed="${theme.playing}">${theme.playing?'Music: on':'Music: off'}</button></div><p class="title-tip"><b>TIP</b>${TIPS[Math.floor(Math.random()*TIPS.length)]}</p><p class="byline">AN ORIGINAL CHEMISTRY REVIEW GAME · NO ACCOUNT NEEDED<br>Keyboard + touch · Progress stays in this browser</p>${storageOK?'':'<p class="save-warn" role="alert">This browser is not saving progress (private browsing or blocked storage). Tell your teacher before you start.</p>'}`,'title-card')}
function chooseUnit(){
  const rows=UNITS.map(unit=>{
    const saved=runner.unit?.id===unit.id?runner.run:state.paused?.[unit.id];
    const action=saved?'Resume':state.completed.includes(unit.id)?'Replay':'Start';
    return `<div class="unit-row" style="--c:${districtOf(unit).color}">
      <span class="unit-num" aria-hidden="true">${unitNo(unit)}</span><div><b>${esc(unit.title)}</b>${saved?`<small>Step ${saved.step+1} of ${unit.steps.length}</small>`:''}</div>
      <button data-choose-unit="${unit.id}" aria-label="${action} Unit ${unit.unit} · ${esc(unit.title)}">${action}</button></div>`;
  }).join('');
  openModal('choose-unit',`<h2>Choose a unit</h2><div class="unit-list">${rows}</div><div class="actions"><button data-act="title">Back to title</button></div>`,'narrow unit-picker');
}
function splash(){openModal('splash',`<button class="splash-start" data-act="splash-start"><span class="title-chip">ISOTOPE BAY · FINALS WEEK</span>${LOGO}<span class="tap-start">Tap to start</span><small class="splash-note">${songAllowed()?'♪ With the PTA theme · or press any key':'Sound is off · or press any key'}</small></button>`,'title-card splash-card')}
const songAllowed=()=>sfx.volume>0&&(state.settings.musicVolume??.6)>0;
/** Title screen Music button: the theme beat can be stopped without muting the game's sound effects. */
function musicButton(){const b=$('#music-toggle');if(b){b.textContent=theme.playing?'Music: on':'Music: off';b.setAttribute('aria-pressed',String(theme.playing))}}
function savedSummary(){const n=state.completed.length,when=state.savedAt?new Date(state.savedAt):null;return `${n} of ${UNITS.length} units cleared${when&&!isNaN(when)?` · last played ${when.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})} ${when.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}`:''}`}
function beginPlay(){const first=!state.started;state.started=true;if(!storageOK)setTimeout(()=>toast('Heads up: this browser is not saving progress. Tell your teacher.',7000),400);
  if(state.completed.includes('u1')&&!state.cs55Told)tellCs55();
  if(first)record('Welcome to Isotope Bay','Seven contacts each run a review mission for one unit. Hints are free; the last hint is a worked example.');
  return first;
}
function start(){const first=beginPlay();closeModal();
  if(first){state.tutorial=0;tutorialIntro()}
  else if(runner.active())setTimeout(()=>toast(`Unit ${runner.unit.unit} is in progress. ${touchUI()?'Tap':'Click'} Resume to pick up where you left off.`,5000),500);
  sync();save()}
function playChosenUnit(id){
  const station=stationOf(id);
  if(!station||!unitById(id))return;
  beginPlay();
  state.tutorial=3;
  if(runner.active()&&runner.unit.id===id){save();return runner.reopen()}
  if(!state.paused?.[id])moveToContact(station,true);
  runner.start(id);
}
function tellCs55(){state.cs55Told=true;record('New car unlocked','A blue Cesium Cs-55 is parked at the far south end of the Octet Beach boardwalk, past the marina.');setTimeout(()=>toast('New car unlocked: a blue Cesium Cs-55. Clue: follow the beach boardwalk south, past the marina, to the very end.',9000),900);save()}
function tutorialIntro(){const t=touchUI();openModal('tutorial',`${closeButton()}<div class="eyebrow">WELCOME / BAYVIEW RESEARCH CENTER</div><h2>Finals week in Isotope Bay.</h2><div class="call-who"><div class="portrait">IP</div><div><b>Dr. Imani Park</b><small>Study hall director</small></div></div><p class="quote">“Seven contacts across the bay each run a ten-minute review mission, one per unit. Do them in any order. Your phone tracks everything.”</p><div class="help-grid"><div><b>1 · Walk</b><p>${t?'Put your left thumb in the lower-left of the screen and slide.':'WASD or arrow keys. Shift jogs.'}</p></div><div><b>2 · Look around</b><p>${t?'Drag the city with your right thumb.':'Drag the city with the mouse. R recenters.'}</p></div><div><b>3 · Borrow the fleet car</b><p>${t?'Tap Borrow car. Hold GAS and steer with your left thumb. BRAKE stops, then reverses.':'Press E by the black Carbon C6. W drives, A/D steer, S brakes, then reverses. Space is the handbrake; H honks.'}</p></div><div><b>4 · Use your phone</b><p>${t?'Tap Phone':'Press P'} for missions, the map, Lab Notes, the periodic table and your progress report.</p></div></div><p class="small-note">Fleet cars are authorized city vehicles. Traffic and pedestrians always yield. Missions are never failed: wrong answers explain themselves. All chemistry is virtual.</p><div class="actions"><button class="primary" data-act="close">Step into the city</button><button data-act="skip-tutorial">Skip the driving lesson</button></div>`)}
function checkTutorial(){if(state.tutorial>=3||runner.active())return;const t=touchUI();
  if(state.tutorial===0&&state.walked>70){state.tutorial=1;toast(t?'Nice. Walk to the black Carbon C6 and tap Borrow car.':'Nice. Walk to the black Carbon C6 and press E.');save()}
  if(state.tutorial===1&&worldInfo.inVehicle&&worldInfo.vehicle!=='boat'){state.tutorial=2;toast(t?'Fleet car authorized. Hold GAS and steer with your left thumb.':'Fleet car authorized. W accelerates, A/D steer, S brakes.');save()}
  if(state.tutorial===2&&state.driven>180){state.tutorial=3;const u=suggested();toast(u?`Nice driving. Follow the gold route to ${u.contact?.name||'your first contact'} for Unit ${u.unit}, or open your phone to pick any unit.`:'Nice driving.');if(u)banner(`UNIT ${unitNo(u)}`,u.title,'Follow the gold route');save()}}

// ------------------------------------------------------------------ HUD
const put=(id,v)=>{const e=document.getElementById(id);if(e&&e.textContent!==v)e.textContent=v};
const flag=(id,cls,on)=>document.getElementById(id)?.classList.toggle(cls,on);
const speedText=v=>String(state.settings.units==='kmh'?toKmh(v):Math.round(toKmh(v)*.621));
function nearbyName(n){if(!n)return '';const u=unitById(n.id);return u?`${u.contact?.name||n.name} · Unit ${u.unit}${state.completed.includes(u.id)?' ✓':''}`:n.name||''}
/** HUD writes are change-guarded: this runs on every world update, so only changed text touches the DOM (and the live region). */
function updateHUD(){const visible=state.started&&modal!=='title'&&!photoMode,touch=touchUI(),inCar=!!worldInfo.inVehicle,boat=inCar&&worldInfo.vehicle==='boat',bc=document.body.classList;
  bc.toggle('touch-mode',touch);bc.toggle('driving',inCar&&visible);bc.toggle('button-controls',state.settings.controlStyle==='buttons');bc.toggle('reduced',!!state.settings.reducedMotion);
  const cs=String(state.settings.controlSize||1);if(document.body.style.getPropertyValue('--control-scale')!==cs)document.body.style.setProperty('--control-scale',cs);
  ['hud','objective','tools','context'].forEach(id=>flag(id,'hidden',!visible));flag('touch','hidden',!(state.started&&modal!=='title')||!touch);flag('speedo','hidden',!visible||!inCar);flag('photo-exit','hidden',!photoMode||!!modal);
  if(inCar){const v=worldInfo.speed||0;put('speed-value',speedText(v));put('speed-unit',state.settings.units==='kmh'?'KM/H':'MPH');put('gear',v<-1?'R':Math.abs(v)<1?'N':'D')}
  put('district',(worldInfo.district||cityMod.CITY_NAME||'Isotope Bay').toUpperCase());const rep=repFor(state),rank=rankFor(rep);put('rep',`${rep} REP`);put('rank',rank.title);put('ride',inCar?(CAR_NAMES[boat?'boat':worldInfo.carType]||'CITY FLEET').toUpperCase():'ON FOOT');
  // the launch: Board launch / Step off (dimmed away from the seawall; a tap still asks the world, which explains why)
  const veh=$('#vehicle'),bn=!inCar&&!!worldInfo.boatNearby,vd=!inCar&&!worldInfo.vehicleNearby&&!bn,dim=boat&&!worldInfo.canDock;put('vehicle',kb('E')+(boat?'Step off':inCar?'Exit car':bn?'Board launch':'Borrow car'));if(veh.disabled!==vd)veh.disabled=vd;if(veh.classList.contains('dim')!==dim)veh.classList.toggle('dim',dim);
  const np=nearPoint,it=$('#interact'),idis=!(np||worldInfo.nearby);if(it.disabled!==idis)it.disabled=idis;put('interact',kb('F')+(np?'Deliver here':worldInfo.nearby?'Talk':'Interact'));
  put('nearby',np?`${np.mark} · ${np.name}`:worldInfo.nearby?nearbyName(worldInfo.nearby):boat?(worldInfo.canDock?'Seawall · step off here':touch?'':'S brakes · Space reverses · H horn'):inCar?(touch?'':'S brakes · Space handbrake · H horn'):worldInfo.boatNearby?'Harbor launch H-1 · city fleet':worldInfo.vehicleNearby?(worldInfo.parkedType==='cs55'?'Cesium Cs-55 · unlocked for unit closers':worldInfo.parkedType?'City Share car · free for students':`${CAR_NAMES[worldInfo.carType]||'Fleet car'} · your car`):'');
  const done=state.completed.length,fill=Math.round(done/UNITS.length*100)+'%',f=$('#incident-fill');put('systems',`${done}/${UNITS.length} units cleared`);if(f&&f.style.width!==fill)f.style.width=fill;
  const o=objective();put('objective-eyebrow',o[0]);put('objective-title',o[1]);put('objective-text',o[2]);put('dispatch-btn',runner.active()||runner.cleared?'Resume ›':resultsWaiting()?'Results ›':'Phone ›');
  if(visible&&!modal)checkRank(rep,rank)}
/** Rank titles are display only. A rank-up gets a banner and the jingle once. */
function checkRank(rep,rank){if(state.rankSeen==null){state.rankSeen=rank.index;return}if(rank.index>state.rankSeen){state.rankSeen=rank.index;banner('RANK UP',rank.title,`${rep} REP`,'passed');sfx.jingle();save()}}
function objective(){const t=touchUI();
  if(runner.active()){const o=runner.objective();if(o){const st=runner.step,live=st.type==='drive'?!!runner.ui.site:!!(runner.ui.gate||runner.ui.rings||runner.ui.live);
    if(!['drive','gate','collect','deliver'].includes(st.type)||!live)o[2]=`The mission card is waiting. ${t?'Tap':'Click'} Resume to open it.`;return o}}
  if(runner.cleared){const u=runner.cleared.unit;return [`UNIT ${unitNo(u)} · CLEARED`,u.title,`Unit cleared! ${t?'Tap':'Click'} Resume to see how you did.`]}
  if(state.completed.length>=UNITS.length&&!state.finishedAt)return ['ALL SEVEN UNITS CLEARED','Final Test Ready.',`${t?'Tap':'Click'} Results to see your final scorecard.`];
  if(state.tutorial<3&&!state.completed.length)return ['GETTING STARTED','First, find your feet.',[t?'Touch the lower-left area and slide to walk. Drag elsewhere to look around.':'Walk with WASD or the arrow keys. Drag the city to look around.',t?'Walk to the black Carbon C6 and tap Borrow car.':'Walk to the black Carbon C6 and press E.',t?'Hold GAS and steer with your left thumb.':'Drive a short way: W accelerates, A/D steer, S brakes.'][state.tutorial]];
  const u=suggested();if(!u)return ['FREE ROAM','Final Test Ready.','All seven units cleared! Replay any mission from your phone, hunt element coins, or try photo mode.'];
  return [`NEXT UP · UNIT ${unitNo(u)} · ${districtOf(u).name.toUpperCase()}`,u.title,`Follow the gold route to ${u.contact?.name||'the contact'}. Or open your phone to pick any unit.`]}

// ------------------------------------------------------------------ world points: delivery doorsteps
function findNearPoint(){if(!runner.active()||runner.step?.type!=='deliver'||!runner.ui.live)return null;const car=!!worldInfo.inVehicle;if(car&&Math.abs(worldInfo.speed||0)>=25)return null;
  let best=null,bd=Infinity;for(const p of DOORSTEPS){const d=Math.hypot(p.x-worldInfo.x,p.y-worldInfo.y);if(d<(car?95:70)&&d<bd){best=p;bd=d}}return best}
function interactNow(){if(modal||!state.started)return;nearPoint=findNearPoint();if(nearPoint){worldAction('drop-'+nearPoint.mark);return}world.interact()}
function worldAction(id){id=String(id);if(id.startsWith('drop-')){if(Date.now()-lastDrop<1500)return;lastDrop=Date.now()}if(runner.active()&&runner.onWorldAction(id)){nearPoint=null;sync()}}

// ------------------------------------------------------------------ contacts and the mission flow
function interactStation(id){if(!runner.active()&&runner.cleared)return runner.reopen();if(id==='hq')return phone();const u=unitById(id);if(!u)return;
  if(runner.active()){if(runner.unit.id===id)return runner.reopen();const cur=runner.unit;
    return openModal('switch',`${closeButton()}<div class="eyebrow">UNIT ${unitNo(u)} · ${esc(u.contact?.name||'')}</div><h2>You’re in the middle of Unit ${cur.unit}.</h2><p>Finish <b>${esc(cur.title)}</b> first, or leave it and start <b>${esc(u.title)}</b>. Unit ${cur.unit} keeps your place, so you can pick it up later.</p><div class="actions"><button class="primary" data-act="resume">Keep going with Unit ${cur.unit}</button><button data-switch="${u.id}">Leave it and start Unit ${u.unit}</button></div>`,'narrow')}
  runner.offer(u)}
function unitCleared(unit,stats,firstClear){const first=firstClear??!state.cleared?.[unit.id];(state.cleared||={})[unit.id]=true;world.setCityProgress?.(state.completed.length);world.effect?.('confetti',worldInfo.x||0,worldInfo.y||0);if(sfx.fanfare)sfx.fanfare();else sfx.jingle();
  record(`Unit ${unit.unit} cleared: ${unit.title}`,`${stats.firstRight}/${stats.asked} right on the first try. ${unit.debrief||''}`);
  const all=state.completed.length>=UNITS.length,conf=state.confidence[unit.id]||0;
  openModal('cleared',`<div class="cleared"><div class="cleared-kicker" style="--c:${districtOf(unit).color}">UNIT ${unitNo(unit)} CLEARED</div><h2>${esc(unit.title)}</h2>
   <div class="cleared-stats"><span><b>${stats.firstRight}/${stats.asked}</b>first try</span><span><b>${stats.hints}</b>hint${stats.hints===1?'':'s'}</span><span><b>${stats.wrong}</b>revision${stats.wrong===1?'':'s'}</span><span><b>~${stats.minutes}</b>min</span>${first?'<span><b>+100</b>REP</span>':''}</div>
   <p>${esc(unit.debrief||'')}</p><div class="confidence" role="group" aria-label="How ready do you feel for this unit on the final?"><span>How ready do you feel for this unit?</span>${['Still shaky','Getting there','Ready for the final'].map((t,i)=>`<button data-conf="${unit.id}:${i+1}" class="${conf===i+1?'selected':''}" aria-pressed="${conf===i+1}">${t}</button>`).join('')}</div>
   <div class="actions"><button class="primary" data-act="${all&&!state.finishedAt?'finale':'close'}">${all&&!state.finishedAt?'See your results':'Back to the city'}</button><button data-notes="${unit.id}">Lab Notes</button><button data-act="download">Download progress report</button></div></div>`,'narrow cleared-card');
  if(unit.id==='u1'&&!state.cs55Told)tellCs55();save()}

// ------------------------------------------------------------------ the phone
const APPS=[['missions','Missions','◎','#ffc46a'],['map','Map','⌖','#7cc4ff'],['notes','Lab Notes','✎','#6ee7cf'],['table','Table','▦','#bcacf4'],['progress','Progress','★','#ff9a6a'],['photo','Photo','◉','#ff6f61'],['radio','Radio','♫','#ffd84a'],['settings','Settings','⚙','#9fb7c4']];
function phoneFrame(inner,titleText){const now=new Date();return `${closeButton()}<div class="phone"><div class="phone-bar"><span>${now.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</span><b>${esc(titleText||'ISOTOPE BAY')}</b><span>${state.completed.length}/${UNITS.length} ✓</span></div>${inner}</div>`}
function phone(){const u=runner.active()?runner.unit:null;
  openModal('phone',phoneFrame(`${u?`<button class="phone-resume" data-act="resume"><small>IN PROGRESS · UNIT ${unitNo(u)}</small><b>${esc(u.title)}</b><span>Step ${runner.run.step+1} of ${u.steps.length} · tap to resume</span></button>`:''}
   <div class="phone-apps">${APPS.map(([id,name,glyph,c])=>`<button data-app="${id}" style="--app:${c}"><i aria-hidden="true">${glyph}</i><span>${name}</span></button>`).join('')}</div>
   <p class="phone-foot">${repFor(state)} REP · ${rankFor(repFor(state)).title}</p>`),'phone-card')}
function missionsApp(){const sug=suggested();
  openModal('phone',phoneFrame(`<div class="app-head"><button data-act="phone" aria-label="Back to the phone home screen">‹</button><b>Missions</b></div><div class="unit-list">${UNITS.map(u=>{const done=state.completed.includes(u.id),s=state.stats[u.id],cur=(runner.active()&&runner.unit.id===u.id),d=districtOf(u);
    return `<div class="unit-row ${done?'done':''}" style="--c:${d.color}"><span class="unit-num">${unitNo(u)}</span><div><b>${esc(u.title)}</b><small>${esc(u.contact?.name||'')} · ${esc(d.name)}${done&&s?` · ${s.firstRight}/${s.asked} first try`:''}</small></div><span class="unit-state">${cur?'IN PROGRESS':done?'✓ CLEARED':state.paused?.[u.id]?'PAUSED':u.id===sug?.id?'NEXT UP':''}</span><span class="unit-btns"><button data-route="${u.id}">Route</button><button data-travel="${u.id}">Go now</button></span></div>`}).join('')}</div>
   <p class="small-note">Do the units in any order. <b>Route</b> sets the gold GPS line; <b>Go now</b> drops you at the contact.</p>`,'MISSIONS'),'phone-card phone-wide')}
function notesApp(id){notesUnit=id||notesUnit||runner.unit?.id||suggested()?.id||UNITS[0].id;const u=unitById(notesUnit);
  openModal('phone',phoneFrame(`<div class="app-head"><button data-act="phone" aria-label="Back to the phone home screen">‹</button><b>Lab Notes</b></div><div class="notes-tabs" role="tablist">${UNITS.map(x=>`<button role="tab" aria-selected="${x.id===u.id}" data-notes="${x.id}" class="${x.id===u.id?'selected':''}">${x.unit}</button>`).join('')}</div>
   <h3>Unit ${u.unit} · ${esc(u.title)}</h3><ul class="notes-list">${(u.notes||[]).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>${state.completed.includes(u.id)&&u.debrief?`<p class="small-note">${esc(u.debrief)}</p>`:''}`,'LAB NOTES'),'phone-card phone-wide')}
function progressApp(){const rep=repFor(state),rk=rankFor(rep);
  openModal('phone',phoneFrame(`<div class="app-head"><button data-act="phone" aria-label="Back to the phone home screen">‹</button><b>Progress</b></div><p class="rank-line">${rep} REP · <b>${rk.title}</b>${rk.next?` · next rank at ${rk.next[0]} REP`:''}</p>
   <div class="progress-grid">${UNITS.map(u=>{const s=state.stats[u.id],c=state.confidence[u.id];return `<div class="${state.completed.includes(u.id)?'done':''}"><b>${u.unit}</b><span>${esc(u.title)}</span><small>${s?`${s.firstRight}/${s.asked} first try · ${s.hints} hints`:'Not cleared yet'}${c?` · ${['','shaky','getting there','ready'][c]}`:''}</small></div>`}).join('')}</div>
   <p class="small-note">${totals(state).firstTry} first-try answers · ${totals(state).revisions} revisions · ${Math.min(COIN_TOTAL,state.discoveries.length)}/${COIN_TOTAL} element coins. The report has no names: save it and turn it in if your teacher asks.</p>
   <div class="actions">${state.completed.length>=UNITS.length?'<button class="primary" data-act="finale">See your results</button><button data-act="download">Download progress report</button>':'<button class="primary" data-act="download">Download progress report</button>'}<button data-act="brief">Recent messages</button></div>`,'PROGRESS'),'phone-card phone-wide')}
function radioApp(){const cur=state.settings.station??-1;openModal('phone',phoneFrame(`<div class="app-head"><button data-act="phone" aria-label="Back to the phone home screen">‹</button><b>Radio</b></div><div class="radio-list"><button data-station="-1" class="${cur<0?'selected':''}">Radio off</button>${STATIONS.map((s,i)=>`<button data-station="${i}" class="${cur===i?'selected':''}" style="--app:${s.color}"><b>${esc(s.name)}</b><small>${esc(s.tag)}</small></button>`).join('')}</div><label class="radio-foot"><input id="radio-foot" type="checkbox" ${state.settings.radioOnFoot?'checked':''}> Keep playing on foot</label>`,'RADIO'),'phone-card')}
function openApp(id){({missions:missionsApp,map:cityMap,notes:()=>notesApp(),table:()=>table('phone'),progress:progressApp,photo:startPhoto,radio:radioApp,settings:pause})[id]?.()}
function startPhoto(){photoMode=true;closeModal();toast(`Photo mode: the HUD is hidden. ${touchUI()?'Drag to frame your shot and take an iPad screenshot.':'Drag to frame your shot.'} Tap Exit photo mode when you’re done.`,4500)}
function endPhoto(){photoMode=false;sync()}
/** Place the player on the contact's street, 95 out (inside talk range, 115), facing the contact, with the camera behind on the
 * street's centre line, where no palm or lamp can block the view. The side nearer the middle of the city wins. */
function moveToContact(s,inCar=false){const {ROAD_Y,BOUNDS,circleCollides,WORLD}=cityMod,ew=ROAD_Y.some(y=>Math.abs(y-s.y)<40),mid={x:WORLD.width/2,y:WORLD.height/2};
  const spots=[-95,95].map(d=>ew?{x:s.x+d,y:s.y}:{x:s.x,y:s.y+d}),inside=q=>q.x>BOUNDS.minX+60&&q.x<BOUNDS.maxX-60&&q.y>BOUNDS.minY+60&&q.y<BOUNDS.maxY-60&&!circleCollides(q.x,q.y,20);
  const p=(spots.filter(inside).length?spots.filter(inside):[{x:s.x+40,y:s.y+80}]).sort((a,b)=>Math.hypot(a.x-mid.x,a.y-mid.y)-Math.hypot(b.x-mid.x,b.y-mid.y))[0];
  world.loadPosition({...world.getState(),x:p.x,y:p.y,angle:Math.atan2(s.y-p.y,s.x-p.x),inVehicle:inCar,vehicle:inCar?'car':null,speed:0});world.recenterCamera?.();world.notify?.();if(state.waypoint)setWaypoint(null);
}
function travelTo(id){const station=stationOf(id);if(!station)return;
  moveToContact(station);closeModal();toast(`You’re at ${unitById(id)?.contact?.name||station.name}. ${touchUI()?'Tap Talk':'Press F'} to start.`,4000)}

// ------------------------------------------------------------------ map, table, settings
function setWaypoint(p,label=''){if(p){state.waypoint={x:Math.round(p.x),y:Math.round(p.y)};wpLabel=label;world.setWaypoint?.(state.waypoint.x,state.waypoint.y)}else{state.waypoint=null;wpLabel='';world.clearWaypoint?.()}save()}
let wpLabel='';
const wpText=()=>state.waypoint?`Waypoint set${wpLabel?': '+wpLabel:''}. The gold route leads there; ${touchUI()?'tap':'click'} it again to clear.`:`${touchUI()?'Tap':'Click'} a street on the map to set a GPS waypoint.`;
const MAP_AREA=flatMod.MAP_AREA||WORLD,MAP_W=1200,MAP_H=Math.round(1200*MAP_AREA.height/MAP_AREA.width);// the full map covers the bay too (no letterbox)
function drawMap(){const cv=$('#large-map');if(!cv)return;const c=cv.getContext('2d');if(world.drawFullMap)world.drawFullMap(c,cv.width,cv.height);else{c.imageSmoothingEnabled=false;c.drawImage($('#minimap'),0,0,cv.width,cv.height)}
  const t=$('#map-way-text');if(t)t.textContent=wpText();const b=$('#map-way-clear');if(b)b.hidden=!state.waypoint}
/** Map tap → world position. The canvas uses object-fit:contain, so letterboxing is removed first. Taps near a building snap to its doorstep. */
function mapTap(e){const cv=$('#large-map'),r=cv.getBoundingClientRect(),k=Math.min(r.width/cv.width,r.height/cv.height),ox=(r.width-cv.width*k)/2,oy=(r.height-cv.height*k)/2,w2=world.fullMapToWorld?.((e.clientX-r.left-ox)/k,(e.clientY-r.top-oy)/k,cv.width,cv.height);
  if(!w2||!w2.inside)return;const {x,y}=w2;
  if(state.waypoint&&Math.hypot(x-state.waypoint.x,y-state.waypoint.y)<120){setWaypoint(null);sfx.click();drawMap();return}
  let best=null,bd=160;for(const z of DOORSTEPS){const d=Math.hypot(z.x-x,z.y-y);if(d<bd){bd=d;best=z}}
  setWaypoint(best||{x,y},best?`${best.mark} · ${best.name}`:'');sfx.click();drawMap()}
function cityMap(){const delivering=runner.active()&&runner.step?.type==='deliver',tiles=delivering?DOORSTEPS.filter(d=>el(d.mark)).sort((a,b)=>el(a.mark).number-el(b.mark).number):[];
  openModal('map',`${closeButton()}<div class="eyebrow">${esc((cityMod.CITY_NAME||'Isotope Bay').toUpperCase())} / MAP</div><canvas class="map-large" id="large-map" width="${MAP_W}" height="${MAP_H}" aria-label="City map. ${touchUI()?'Tap':'Click'} a street to set a GPS waypoint."></canvas><div class="map-way"><span id="map-way-text" role="status"></span><button id="map-way-clear" data-act="waypoint-clear" hidden>Clear waypoint</button></div>${tiles.length?`<div class="tile-list" role="group" aria-label="Route to an element tile"><b>Route to a rooftop tile</b>${tiles.map(b=>`<button data-waypoint="${b.mark}" aria-label="Route to ${el(b.mark).name}, ${b.mark}"><b>${b.mark}</b><small>${el(b.mark).name}</small></button>`).join('')}</div>`:''}<div class="map-legend">${UNITS.map(u=>`<div style="--c:${districtOf(u).color}">${state.completed.includes(u.id)?'✓':'◆'} ${unitNo(u)} · ${esc(u.title)}${(runner.active()&&runner.unit.id===u.id)?' · <b style="color:var(--gold)">in progress</b>':''}</div>`).join('')}<div class="map-key"><i style="--c:#3fd6c4">▲</i> Harbor launch <i style="--c:#b9b2a0">▬</i> Marina</div></div>`,tiles.length?'wide map-tiles':'wide map-card');
  $('#large-map').addEventListener('pointerdown',mapTap);drawMap()}
function table(from=null){returnTo=from;const relevant=[];
  const A={1:'1A',2:'2A',13:'3A',14:'4A',15:'5A',16:'6A',17:'7A',18:'8A'};let cells=Array.from({length:18},(_,i)=>`<span class="element group-label" style="grid-column:${i+1};grid-row:1">${i+1}${A[i+1]?`<small>${A[i+1]}</small>`:''}</span>`).join('');
  for(const e of ELEMENTS){let col=e.group,row=e.period+1;if(e.number>=58&&e.number<=71){col=e.number-54;row=10}if(e.number>=90&&e.number<=103){col=e.number-86;row=11}
    cells+=`<button class="element ${relevant.includes(e.group)?'pattern':''}" data-element="${e.number}" style="grid-column:${col};grid-row:${row};--ec:${colors[e.category]}" aria-label="${e.number}, ${e.name}, ${e.symbol}, ${CATEGORIES[e.category]}"><small>${e.number}</small><strong>${e.symbol}</strong></button>`}
  openModal('table',`${closeButton()}<div class="eyebrow">REFERENCE / ALL 118 ELEMENTS</div><h2>The periodic table</h2><div class="tool-row"><input id="element-search" type="search" placeholder="Search name, symbol, or atomic number" aria-label="Search periodic table"><button data-act="table-back">${returnTo==='mission'?'Back to the mission':returnTo==='phone'?'Back to the phone':'Back to city'}</button></div><p class="small-note">Groups run across the top (1–18; main groups also 1A–8A); periods run down.</p><div class="table-scroll"><div class="periodic-grid">${cells}</div></div><div class="legend">${Object.entries(CATEGORIES).map(([k,v])=>`<span style="--ec:${colors[k]}">${v}</span>`).join('')}</div><div class="element-details" id="element-details" aria-live="polite"></div><p class="small-note">${TABLE_NOTE} ${REFERENCE_CONDITIONS}</p>`,'wide');elementDetails(selectedElement)}
function elementDetails(n){selectedElement=n;const e=ELEMENTS.find(x=>x.number===n);$('#element-details').innerHTML=`<div class="big-symbol">${e.symbol}</div><b>${e.name} · atomic number ${e.number}</b><p>${e.number} proton${e.number>1?'s':''} per atom · ${e.group?'Group '+e.group+({1:' (1A)',2:' (2A)',13:' (3A)',14:' (4A)',15:' (5A)',16:' (6A)',17:' (7A)',18:' (8A)'}[e.group]||''):'Detached series'} · Period ${e.period} (${e.period} occupied energy level${e.period>1?'s':''}) · ${CATEGORIES[e.category]}</p>${elementNumbers(e)}<p>Elemental substance: ${esc(e.state)} at reference conditions. ${esc(e.notes||'')}</p>`}
function elementNumbers(e){const n=e.number,v=n<104?valence(e.symbol):null,m=MASS[n-1],en=EN_ALL[e.symbol];
  return `<p>Average atomic mass: ${m==='—'?'— (no standard value; no stable isotopes)':m+' amu'}${v!=null?` · ${v} valence electron${v>1?'s':''}`:''}${n<=36?` · Electrons per energy level: ${shellsOf(n).join(', ')}`:''}${en!=null?` · Electronegativity (Pauling): ${en.toFixed(2)}`:''}</p><p>Electron configuration: ${n<=36&&n>2?`${fullConfigOf(n)} <span class="mini-label">(noble-gas shorthand ${configOf(n)})</span>`:configOf(n)}</p>`}
function backToTask(){const r=returnTo;returnTo=null;if(r==='mission'&&runner.active())return runner.reopen();if(r==='phone')return phone();closeModal()}
function briefLog(){openModal('brief',`${closeButton()}<div class="eyebrow">PHONE / RECENT MESSAGES</div><h2>Recent</h2>${brief.length?`<ol class="brief-list">${brief.map(b=>`<li><small>${esc(b.tag)}</small>${esc(b.text)}</li>`).join('')}</ol>`:'<p>No messages yet. Instructions and feedback will collect here.</p>'}<div class="actions"><button class="primary" data-act="close">Back to city</button><button data-act="phone">Phone</button></div>`,'narrow')}

// ------------------------------------------------------------------ finale (all seven units)
function finaleHTML(){const rep=repFor(state),rk=rankFor(rep),coins=Math.min(COIN_TOTAL,state.discoveries.length),metric=state.settings.units==='kmh',dist=state.driven/15/(metric?1000:1609.34);
  const date=new Date(state.finishedAt||Date.now()).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
  const tiles=UNITS.map((u,i)=>{const d=districtOf(u),s=state.stats[u.id];return `<div class="ftile" style="--c:${d.color};--cg:${d.color}55;--d:${(.35+i*.14).toFixed(2)}s"><span class="fnum">${unitNo(u)}</span><b>${esc(u.title)}</b><small>${esc(d.name)}</small><em>${s&&s.asked?`${s.firstRight}/${s.asked} first try`:'cleared'}</em></div>`}).join('');
  const shaky=UNITS.filter(u=>state.confidence[u.id]===1||(state.stats[u.id]&&state.stats[u.id].asked&&state.stats[u.id].firstRight/state.stats[u.id].asked<.7));
  return `<div class="finale"><div class="fin-kicker">ALL SEVEN UNITS CLEARED · ${esc(date)}</div><h1 class="fin-title">Final Test <span>Ready.</span></h1>
  <p class="fin-lead">Seven contacts, seven units, every one cleared. Walk into that final like you own the bay.</p>
  <div class="finale-grid">${tiles}</div>
  <div class="frow"><div class="frank"><div class="frank-badge" aria-hidden="true">★</div><div><small>FINAL RANK</small><b>${rk.title}</b><span>${rep} REP</span></div></div>
  <div class="fstats"><span><b>${totals(state).firstTry}</b> first-try answers</span><span><b>${totals(state).revisions}</b> revisions<i class="fx"> (that’s how you learn)</i></span><span><b>${coins}/${COIN_TOTAL}</b> element coins</span><span><b>${dist<10?dist.toFixed(1):Math.round(dist)}</b> ${metric?'km':'miles'} driven</span></div></div>
  <p class="fin-next">${shaky.length?`Before the final, replay: <b>${shaky.map(u=>`Unit ${u.unit} (${esc(u.title)})`).join(', ')}</b>.`:'Want more practice? Replay any unit from your phone: field investigations offer another set of readings or cargo to practice.'}</p>
  <div class="actions"><button class="primary" data-act="finale-explore">Explore the bay</button><button data-act="download">Download progress report</button></div></div>`}
function finale(){if(state.completed.length<UNITS.length)return;state.finishedAt||=new Date().toISOString();save();world.startFinale?.();sfx.fanfare?.();openModal('finale',finaleHTML(),'finale-card')}
function download(){const now=new Date(),text=reportText(state,now),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
  a.download=`pta-ii-progress-${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}-${state.completed.length}of${UNITS.length}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),90000);toast('Progress report saved to your downloads.',3500)}
function guide(){openModal('guide',`${closeButton()}<div class="eyebrow">HOW TO PLAY</div><h2>Drive. Review. Clear all seven.</h2><div class="help-grid"><div><b>Touch · Move & steer</b><p>Touch anywhere in the lower-left area and slide. In the car it steers.</p></div><div><b>Touch · Drive</b><p>Hold GAS (right). BRAKE stops the car; keep holding to reverse.</p></div><div><b>Touch · Look</b><p>Drag the city with your other thumb: sideways turns, up/down tilts.</p></div><div><b>Keyboard</b><p>WASD / arrows move or drive · S brakes, then reverses · Space handbrake · H horn · Shift jogs · E car / harbor launch · F talk / deliver · P phone · M map · T table · Q radio · C camera · R recenter · Esc settings.</p></div><div><b>Missions</b><p>Seven contacts, one per unit. Each mission takes about 10 minutes: drive to sites, answer on the mission cards, drive through answer arches and rings, and deliver to rooftop tiles.</p></div><div><b>Never failed</b><p>Wrong answers explain what to fix. Hints are free; the last one is a worked example with different numbers.</p></div></div><p class="small-note">A fictional city. All chemistry is virtual and is not instructions for real experiments. Fleet cars are authorized; nobody gets hurt.</p><div class="actions"><button class="primary" data-act="close-guide">${state.started?'Back to city':'Back to title'}</button><a href="teacher.html" target="_blank" rel="noopener">Teacher overview</a></div>`)}
function pause(){const q=state.settings.quality||'auto';openModal('pause',`${closeButton()}<div class="eyebrow">PAUSED · SETTINGS</div><h2>The bay can wait.</h2><div class="options"><label>Graphics quality <select id="quality"><option value="auto" ${q==='auto'?'selected':''}>Automatic (recommended)</option><option value="high" ${q==='high'?'selected':''}>High</option><option value="balanced" ${q==='balanced'?'selected':''}>Balanced</option><option value="low" ${q==='low'?'selected':''}>Battery saver</option></select></label><label>Time of day <select id="time-of-day">${[['auto','Auto cycle'],['day','Day'],['golden','Golden hour'],['night','Night']].map(([v,n])=>`<option value="${v}" ${(state.settings.timeOfDay||'auto')===v?'selected':''}>${n}</option>`).join('')}</select></label><label>Speed units <select id="units"><option value="mph" ${state.settings.units!=='kmh'?'selected':''}>MPH</option><option value="kmh" ${state.settings.units==='kmh'?'selected':''}>KM/H</option></select></label><label><input id="guide-line" type="checkbox" ${state.settings.guideLine!==false?'checked':''}>Show the gold route on the street</label><label>Music volume <input id="music-volume" type="range" min="0" max="1" step=".1" value="${state.settings.musicVolume??.6}"></label><label>Sound effects <input id="volume" type="range" min="0" max="1" step=".1" value="${state.settings.volume}"><span id="vol-label">${Math.round(state.settings.volume*100)}%</span></label><label><input id="engine-sound" type="checkbox" ${state.settings.engineSound!==false?'checked':''}>Engine sound</label><label><input id="reduced" type="checkbox" ${state.settings.reducedMotion?'checked':''}>Reduce camera motion and effects</label><label><input id="show-touch" type="checkbox" ${touchUI()?'checked':''}>Show on-screen touch controls</label><label>Touch movement <select id="control-style"><option value="stick" ${state.settings.controlStyle!=='buttons'?'selected':''}>Floating thumbstick</option><option value="buttons" ${state.settings.controlStyle==='buttons'?'selected':''}>Arrow buttons</option></select></label><label>Control size <input id="control-size" type="range" min="0.8" max="1.3" step=".1" value="${state.settings.controlSize||1}"></label><label>Camera sensitivity <input id="camera-sensitivity" type="range" min="0.5" max="1.5" step=".25" value="${state.settings.cameraSensitivity||1}"></label><label><input id="auto-camera" type="checkbox" ${state.settings.autoCamera!==false?'checked':''}>Ease the camera back behind me</label></div><p class="small-note">Missions are never timed out or failed.${world.canvas?.dataset?.renderFps?` Graphics: ${world.canvas.dataset.quality||''} · ~${world.canvas.dataset.renderFps} fps.`:''}</p><div class="actions"><button class="primary" data-act="close">Resume</button><button data-act="recenter">Recenter camera</button><button data-act="recover">Return to HQ</button>${runner.active()?`<button data-act="quit-mission">Leave Unit ${runner.unit.unit}</button>`:''}<button data-act="guide">Controls guide</button><button data-act="phone">Phone</button><button class="danger" data-act="reset-confirm">Reset all progress</button></div><p class="small-note">${save()?'Progress saved in this browser.':'Browser storage is unavailable. You can play, but progress will not survive reloading.'}</p>`,'narrow')}

// ------------------------------------------------------------------ actions
const actions={start,'choose-unit':chooseUnit,close:closeModal,finale,'finale-explore':()=>{closeModal();toast('Free roam! Replay any unit from your phone, and element coins are still out there.',5000)},guide,pause,table:()=>table(),summary:progressApp,map:cityMap,download,phone,reload:()=>location.reload(),
  'close-guide':()=>state.started?closeModal():title(),'table-back':backToTask,brief:briefLog,'waypoint-clear':()=>{setWaypoint(null);drawMap()},
  resume:()=>{if(runner.active()||runner.cleared)runner.reopen();else closeModal()},
  results:()=>openResults(),
  'quit-mission':()=>{const u=runner.unit;if(!u)return closeModal();runner.quit();toast(`You left Unit ${u.unit}. Your place is saved: talk to ${u.contact?.name||'the contact'} to pick it up.`,4500)},
  'sound-toggle':()=>{if(sfx.volume>0)theme.stop(.3);state.settings.volume=sfx.volume>0?0:.6;state.settings.sfxChosen=true;if(sfx.volume>0){radio.ensure();sfx.chime(true)}const b=$('#sound-toggle');if(b){b.textContent=sfx.volume>0?'Sound: on':'Sound: off';b.setAttribute('aria-pressed',String(sfx.volume>0))}save();musicButton()},
  'skip-tutorial':()=>{state.tutorial=3;closeModal();const u=suggested();toast(u?`Follow the gold route to ${u.contact?.name||'your contact'} for Unit ${u.unit}, or open your phone to pick any unit.`:'Open your phone to pick a unit.');save()},
  recover:()=>{world.recover();closeModal();toast('Returned safely to HQ.');save()},
  'new-player':()=>openModal('newplayer',`${closeButton()}<h2>Start a new game on this device?</h2><p>This erases the saved game here (<b>${savedSummary()}</b>). If it belongs to someone else, check with your teacher first. Sound and graphics settings are kept.</p><div class="actions"><button data-act="download">Download that progress first</button><button class="danger" data-act="new-player-go">Erase it and start fresh</button><button data-act="title">Cancel</button></div>`,'narrow'),
  'new-player-go':()=>{const keep=state.settings;actions.reset();state.settings={...state.settings,...keep,station:-1};save();title()},
  title:()=>title(),
  'splash-start':()=>{if(modal!=='splash')return;if(songAllowed()){theme.volume=state.settings.musicVolume??.6;theme.start()}title()},
  'music-toggle':()=>{if(theme.playing)theme.stop(.5);else{theme.volume=state.settings.musicVolume||.6;theme.start()}musicButton()},'use-2d':()=>{save();location.href=location.pathname+'?2d'},
  'reset-confirm':()=>openModal('reset',`${closeButton()}<h2>Start over?</h2><p>This clears all seven units, stats, coins and settings on this browser.</p><div class="actions"><button class="danger" data-act="reset">Reset all progress</button><button data-act="pause">Keep my progress</button></div>`,'narrow'),
  reset:()=>{runner.quit();state=freshState();setWaypoint(null);world.setTimeMode?.('auto');world.setCityProgress?.(0);world.resetCars?.();radio.tune(-1);world.loadPosition({x:START.player.x,y:START.player.y,walked:0,driven:0,discovered:[]});world.recover();writeSave(storage,state);title()},
  recenter:()=>{world.recenterCamera?.();toast('Camera centered behind you.');if(modal==='pause')closeModal()},
  camera:()=>{const mode=world.setCamera?.(world.viewMode==='overhead'?'chase':'overhead');toast(mode==='overhead'?'Overhead camera':'Follow camera')},
  'photo-exit':endPhoto
};

document.addEventListener('click',e=>{if(modal==='splash'){e.preventDefault();actions['splash-start']();return}const b=e.target.closest('button,[data-m]');if(!b)return;const d=b.dataset;if(!b.closest('#touch')&&d.act!=='sound-toggle')sfx.click();
  if(d.m){runner.handle(d.m);return}
  if(d.waypoint){const z=DOORSTEPS.find(q=>q.mark===d.waypoint);if(z){setWaypoint(z,`${z.mark} · ${z.name}`);closeModal();toast(`Route set to the ${z.mark} tile (${z.name}). Follow the gold route.`,3500)}return}
  if(d.act){actions[d.act]?.();return}if(d.tool){({table:()=>table(),phone,map:cityMap,guide})[d.tool]?.();return}
  if(d.app)return openApp(d.app);
  if(d.notes)return notesApp(d.notes);
  if(d.route){const s=stationOf(d.route),u=unitById(d.route);setWaypoint(s,`Unit ${u.unit} · ${u.contact?.name||''}`);closeModal();toast(`Route set to ${u.contact?.name||s.name} (Unit ${u.unit}). Follow the gold route.`,3500);return}
  if(d.chooseUnit&&modal==='choose-unit')return playChosenUnit(d.chooseUnit);
  if(d.travel)return travelTo(d.travel);
  if(d.switch){runner.quit();const u=unitById(d.switch);if(u)runner.offer(u);return}
  if(d.conf){const [id,v]=d.conf.split(':');state.confidence[id]=Number(v);save();b.parentNode.querySelectorAll('button').forEach(x=>{const on=x===b;x.classList.toggle('selected',on);x.setAttribute('aria-pressed',String(on))});return}
  if(d.station!==undefined){const s=state.settings;s.station=Number(d.station);radio.volume=s.musicVolume??.6;radio.tune(s.station);if(!radioWanted())radio.stop();updateRadio();save();radioApp();return}
  if(d.element)return elementDetails(Number(d.element));
});
document.addEventListener('input',e=>{if(e.target.id==='element-search'){const q=e.target.value.trim().toLowerCase();$$('[data-element]').forEach(b=>{const x=ELEMENTS[Number(b.dataset.element)-1];b.classList.toggle('dim',!!q&&!(x.name.toLowerCase().includes(q)||x.symbol.toLowerCase()===q||String(x.number)===q))})}
  if(e.target.id==='volume'){state.settings.volume=Number(e.target.value);state.settings.sfxChosen=true;$('#vol-label').textContent=Math.round(state.settings.volume*100)+'%';sfx.click();save()}});
document.addEventListener('change',e=>{const id=e.target.id,s=state.settings;if(id==='engine-sound'){s.engineSound=e.target.checked;updateEngineSound()}if(id==='reduced')s.reducedMotion=e.target.checked;if(id==='show-touch')s.touch=e.target.checked;if(id==='control-style'){s.controlStyle=e.target.value;clearInputs()}if(id==='control-size')s.controlSize=Number(e.target.value);
  if(id==='camera-sensitivity')s.cameraSensitivity=Number(e.target.value);if(id==='auto-camera')s.autoCamera=e.target.checked;if(id==='quality'){s.quality=e.target.value;if(e.target.value!=='auto')world.applyQuality?.(e.target.value)}if(id==='guide-line')s.guideLine=e.target.checked;if(id==='music-volume'){s.musicVolume=Number(e.target.value);radio.setVolume(s.musicVolume)}if(id==='radio-foot')s.radioOnFoot=e.target.checked;if(id==='time-of-day'){s.timeOfDay=e.target.value;world.setTimeMode?.(s.timeOfDay)}if(id==='units')s.units=e.target.value;sync();save()});

// ------------------------------------------------------------------ keyboard, sound, lifecycle
const motionKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '];
document.addEventListener('input',event=>{
  if(event.target.matches('.bench input[data-field]'))runner.setField(event.target.dataset.field,event.target.value);
});
document.addEventListener('change',event=>{
  if(event.target.matches('.bench select[data-field]'))runner.setField(event.target.dataset.field,event.target.value);
});
document.addEventListener('keydown',e=>{if(modal==='splash'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&e.key!=='Tab'){e.preventDefault();actions['splash-start']();return}
  if(e.key==='Tab'&&modal){const items=$$('.dialog button:not(:disabled),.dialog input,.dialog select,.dialog summary,.dialog a').filter(el=>el.getClientRects().length);if(items.length){const f=items[0],l=items.at(-1);if(e.shiftKey&&(document.activeElement===f||document.activeElement===$('.dialog'))){e.preventDefault();l.focus()}else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus()}}return}
  if(e.key==='Escape'){e.preventDefault();if(modal==='title'||modal==='stale')return;if(modal==='choose-unit')return title();if(photoMode&&!modal)return endPhoto();if(modal){if(modal==='table'&&returnTo)backToTask();else state.started?closeModal():title()}else pause();return}
  // number keys answer choice cards; Enter presses the card's main button
  if((modal==='mission'||modal==='talk')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){const k=e.key;
    // a held key must not answer twice
    if(e.target.closest?.('.pocket-calc')||e.target.matches?.('.bench select, .bench input'))return;
    if(/^[1-9]$/.test(k)){const b=$$('.dialog [data-m^="choice:"]')[Number(k)-1];if(b){e.preventDefault();if(!e.repeat)b.click();return}}
    if(runner.step?.type==='numeric'||runner.step?.kind==='gauge'){const map={'.':'.','-':'−',e:'E',E:'E',Backspace:'back'};if(/^[0-9]$/.test(k)||map[k]){e.preventDefault();runner.handle('key:'+(map[k]||k));return}}
    // Enter = the card's main button, also right after clicking a keypad key (which leaves that key focused)
    if(k==='Enter'&&(document.activeElement?.tagName!=='BUTTON'||document.activeElement.closest('.np'))){e.preventDefault();if(e.repeat)return;const p=$('.dialog .primary:not(:disabled)');if(p)p.click();return}}
  if(modal||!state.started)return;const key=e.key.toLowerCase();if(e.metaKey||e.ctrlKey||e.altKey){clearInputs();return}
  if(motionKeys.includes(key)){e.preventDefault();allInputs.set('keyboard-'+key,e.key,true);if(lastInput!=='keys'){lastInput='keys';sync()}}if(e.repeat)return;if(key==='h'&&worldInfo.inVehicle)sfx.horn();
  if(key==='q')cycleRadio();if(key==='e'){if((state.settings.station??-1)>=0)radio.ensure();if(worldInfo.inVehicle||worldInfo.vehicleNearby||worldInfo.boatNearby)sfx.door();world.toggleVehicle()}if(key==='f')interactNow();if(key==='t')table();if(key==='p')phone();if(key==='n')notesApp();if(key==='m')cityMap();if(key==='c')actions.camera();if(key==='r')actions.recenter()});
document.addEventListener('keyup',e=>allInputs?.set('keyboard-'+e.key.toLowerCase(),e.key,false));
function updateEngineSound(){sfx.engine(state.started&&!modal&&!!worldInfo.inVehicle&&sfx.volume>0&&state.settings.engineSound!==false,worldInfo.speed||0)}
function clearInputs(){tabletControls?.clear();allInputs?.clear();world?.setStick?.(0,0);for(const k of [...motionKeys,'up','down','left','right','space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])world.setInput(k,false);$$('[data-key]').forEach(b=>b.classList.remove('held'))}
window.addEventListener('blur',()=>{clearInputs();if(state.started&&!modal&&!DEBUG&&!photoMode)pause()});
document.addEventListener('visibilitychange',()=>{clearInputs();if(document.hidden){theme.stop(.2);radio.suspend()}else updateRadio();if(document.hidden&&state.started){save();if(!modal&&!DEBUG&&!photoMode)pause()}});
window.addEventListener('pagehide',()=>{clearInputs();save()});
window.addEventListener('pageshow',e=>{clearInputs();if(e.persisted&&state.started&&!modal)pause()});
// iOS only (re)starts audio inside a tap or key press: resume the radio on the next gesture after app switching.
for(const t of ['pointerdown','keydown'])document.addEventListener(t,()=>{if(radioWanted()){radio.unlock();if(!radio.playing)radio.start()}else if(sfx.volume>0&&(!radio.ctx||radio.ctx.state!=='running'))radio.ensure()},{capture:true,passive:true});
// Input modality: a touch on the screen switches to the touch layout; a motion key (keydown handler) switches back.
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&lastInput!=='touch'){lastInput='touch';sync()}},{capture:true,passive:true});
for(const t of ['gesturestart','gesturechange','gestureend'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
document.addEventListener('contextmenu',e=>{if(e.target.closest('#world,#touch'))e.preventDefault()});
document.addEventListener('dblclick',e=>{if(e.target.closest('#world,#touch'))e.preventDefault()},{passive:false});
allInputs=new InputMixer((key,held)=>world.setInput(key,held));
tabletControls=attachTabletControls($('#touch'),()=>world,()=>state.started&&!modal,allInputs);
$('#horn-btn')?.addEventListener('pointerdown',e=>{e.preventDefault();if(worldInfo.inVehicle)sfx.horn()});
$('#vehicle').onclick=()=>{if((state.settings.station??-1)>=0)radio.ensure();sfx.door();world.toggleVehicle()};$('#toast').onclick=hideToast;
$('#objective').addEventListener('click',e=>{if(!e.target.closest('button'))$('#objective').classList.toggle('expanded')});$('#radio').onclick=cycleRadio;$('#interact').onclick=interactNow;$('#pause').onclick=pause;
$('#dispatch-btn').onclick=()=>runner.active()?runner.reopen():resultsWaiting()?openResults():phone();$('#photo-exit')&&($('#photo-exit').onclick=endPhoto);
if(DEBUG)window.__ec={radio,theme,get world(){return world},get state(){return state},actions,sync,save,clearInputs,get modal(){return modal},runner,worldAction,interactStation,sfx,setWaypoint,cityMap,phone,openApp,unitCleared,finale,DOORSTEPS,get brief(){return brief}};
splash();sync();window.__ptaBooted=true;
