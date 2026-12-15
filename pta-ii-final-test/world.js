/** Isotope Bay (PTA II): movement engine, mission-scene logic, radar + full map, and the 2D fallback view.
 * Every coordinate and layout rule comes from city.js; the real-time 3D world (world3d.js) extends this class,
 * so both renderers share collisions, traffic, the mission scene API and the map drawing. Original art only. */
import {WORLD,ROAD_X,ROAD_Y,ROAD_HALF,SIDEWALK,BOUNDS,BEACH,SEA_X,MARINA,CITY_NAME,DISTRICTS,districtAt,stations,START,cityBlocks,buildings,circleCollides,
  PARKED_SPOTS,ELEMENT_COINS,TRAFFIC_LOOPS,TRAFFIC_COUNTS,pedestrianAt,
  SEA_AREA,FOUNTAIN,LIGHTHOUSE,BAY_BOATS,LAUNCH_BERTH,LAUNCH_BOARD,WATER_SITES,WATER_OBSTACLES,waterClearance,onWater} from './city.js?v=2.0.0';
import {routeTo,snapToRoad} from './navigation.js?v=2.0.0';
import {boatStep} from './driving.js?v=2.0.0';
export {WORLD,ROAD_X,ROAD_Y,ROAD_HALF,SIDEWALK,BOUNDS,BEACH,SEA_X,MARINA,CITY_NAME,DISTRICTS,districtAt,stations,START,buildings,circleCollides,PARKED_SPOTS,ELEMENT_COINS,pedestrianAt,
  SEA_AREA,LAUNCH_BERTH,LAUNCH_BOARD,WATER_SITES,WATER_OBSTACLES,onWater};

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const noop=()=>{};
/** Ocean Drive: the easternmost street; the beach starts at its east sidewalk. */
export const OCEAN_DRIVE=ROAD_X.at(-1);
export const COIN_PICKUP=55;
/** Street names (signs, full map). Original names honouring chemists; the last ROAD_X is Ocean Drive. */
const X_NAMES=['DALTON ST','CURIE AVE','MEITNER ST','MENDELEEV AVE','OCEAN DRIVE'],Y_NAMES=['AVOGADRO AVE','MOSELEY BLVD','LAVOISIER WAY','HARBOR ROAD'];
export const STREET_NAMES=Object.fromEntries([...ROAD_X.map((x,i)=>['x'+x,i===ROAD_X.length-1?'OCEAN DRIVE':X_NAMES[i]||`AVENUE ${i+1}`]),...ROAD_Y.map((y,i)=>['y'+y,Y_NAMES[i]||`STREET ${i+1}`])]);

// ------------------------------------------------------------------ collisions
export function moveWithCollisions(x,y,dx,dy,r=13,obstacles=buildings){
 let nx=x,ny=y,hit=false;const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/7));
 for(let i=0;i<steps;i++){if(!circleCollides(nx+dx/steps,ny,r,obstacles))nx+=dx/steps;else hit=true;if(!circleCollides(nx,ny+dy/steps,r,obstacles))ny+=dy/steps;else hit=true}
 return {x:nx,y:ny,hit};
}
/** How much of a blocked move survives (0 head-on … 1 grazing): probes which axis is blocked after the move. */
export function collisionKeep(moved,dx,dy,r=13,obstacles=buildings){
 const L=Math.hypot(dx,dy);if(!L)return {keep:1,dir:0,blocked:false};const ux=dx/L,uy=dy/L,px=Math.max(1.5,Math.min(7,Math.abs(dx))),py=Math.max(1.5,Math.min(7,Math.abs(dy)));
 const bx=!!dx&&circleCollides(moved.x+Math.sign(dx)*px,moved.y,r,obstacles),by=!!dy&&circleCollides(moved.x,moved.y+Math.sign(dy)*py,r,obstacles);
 return {keep:Math.hypot(bx?0:ux,by?0:uy),dir:Math.atan2(by?0:uy,bx?0:ux),blocked:bx||by};
}
// ------------------------------------------------------------------ the harbor launch H-1 (BOAT-DESIGN.md)
/** Hull radius; stepping off needs |speed| < DOCK_SPEED within DOCK_REACH of the seawall; WALKWAY_X = the seawall walkway. */
export const BOAT_R=26,DOCK_SPEED=70,DOCK_REACH=140,WALKWAY_X=BEACH.x1-22;
const berth=()=>({x:LAUNCH_BERTH.x,y:LAUNCH_BERTH.y,angle:LAUNCH_BERTH.angle});
/** True when the player is in the launch (old saves / plain inVehicle = the car). */
export const aboard=p=>!!p?.inVehicle&&p.vehicle==='boat';
/** Room left for a hull of radius r at (x,y): ≥ 0 exactly when onWater(x,y,r). */
const waterRoom=(x,y,r)=>Math.min(waterClearance(x,y)-r,x-SEA_AREA.minX,SEA_AREA.maxX-x,y-SEA_AREA.minY,SEA_AREA.maxY-y);
/** A step is blocked when it ends off open water, unless it gets the hull further out of trouble (never stuck). */
const wetBlocked=(x,y,nx,ny,r)=>{const q=waterRoom(nx,ny,r);return q<0&&q<=waterRoom(x,y,r)};
/** moveWithCollisions for the launch: stays inside SEA_AREA and clear of WATER_OBSTACLES, sliding along edges. */
export function moveOnWater(x,y,dx,dy,r=BOAT_R){
 let nx=x,ny=y,hit=false;const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/7));
 for(let i=0;i<steps;i++){if(dx){if(!wetBlocked(nx,ny,nx+dx/steps,ny,r))nx+=dx/steps;else hit=true}if(dy){if(!wetBlocked(nx,ny,nx,ny+dy/steps,r))ny+=dy/steps;else hit=true}}
 return {x:nx,y:ny,hit}}
/** collisionKeep for the launch: share of a blocked move that survives (0 head-on … 1 grazing) and which axes are blocked. */
export function waterKeep(moved,dx,dy,r=BOAT_R){
 const L=Math.hypot(dx,dy);if(!L)return {keep:1,blocked:false,bx:false,by:false};const ux=dx/L,uy=dy/L,px=Math.max(1.5,Math.min(7,Math.abs(dx))),py=Math.max(1.5,Math.min(7,Math.abs(dy)));
 const bx=!!dx&&wetBlocked(moved.x,moved.y,moved.x+Math.sign(dx)*px,moved.y,r),by=!!dy&&wetBlocked(moved.x,moved.y,moved.x,moved.y+Math.sign(dy)*py,r);
 return {keep:Math.hypot(bx?0:ux,by?0:uy),blocked:bx||by,bx,by}}
/** Where a launch can come alongside the seawall for a land point: (SEA_X+60, y) near the point's y, out of the pier zones. */
export function dockPoint(t){const x=SEA_X+60,y0=clamp(t.y,SEA_AREA.minY+BOAT_R+10,SEA_AREA.maxY-BOAT_R-10);
 for(let o=0;o<=600;o+=15)for(const y of [y0+o,y0-o])if(onWater(x,y,BOAT_R+12))return {x,y};
 return {x:LAUNCH_BERTH.x,y:LAUNCH_BERTH.y}}
const segDist=(a,b,p)=>{const dx=b.x-a.x,dy=b.y-a.y,L=dx*dx+dy*dy,t=L?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/L,0,1):0;return Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y)};

// ------------------------------------------------------------------ derived layout (no hard-coded coordinates)
/** Sidewalk spot where a station's contact stands: beside the station's street, on the side away from the start/parking. */
export function contactSpot(s){const vertical=ROAD_X.includes(s.x),off=74;
 const c=vertical?[{x:s.x-off,y:s.y-25},{x:s.x+off,y:s.y-25}]:[{x:s.x+38,y:s.y-off},{x:s.x+38,y:s.y+off}];
 const keep=[START.player,START.car,...PARKED_SPOTS],score=q=>circleCollides(q.x,q.y,10)?-1:Math.min(...keep.map(k=>dist(k,q)));
 return score(c[0])>=score(c[1])?c[0]:c[1]}
/** Contact positions, in station order. */
export const CONTACTS=stations.map(contactSpot);
const roadDist=(x,y)=>Math.min(...ROAD_X.map(r=>Math.abs(x-r)),...(x<=OCEAN_DRIVE+ROAD_HALF?ROAD_Y.map(r=>Math.abs(y-r)):[Infinity]));
/** Delivery doorsteps: one per building, on the side nearest a street, clear of walls, parked cars and stations.
 * id = 'drop-' + the building's rooftop element symbol. nx/ny = outward normal of the doorstep's wall. */
export const DOORSTEPS=buildings.map((b,i)=>{
 const sides=[{x:b.x+b.w/2,y:b.y-24,ax:'x',len:b.w,nx:0,ny:-1},{x:b.x+b.w/2,y:b.y+b.h+24,ax:'x',len:b.w,nx:0,ny:1},{x:b.x-24,y:b.y+b.h/2,ax:'y',len:b.h,nx:-1,ny:0},{x:b.x+b.w+24,y:b.y+b.h/2,ax:'y',len:b.h,nx:1,ny:0}];
 sides.sort((p,q)=>roadDist(p.x,p.y)-roadDist(q.x,q.y));
 const busy=(x,y)=>circleCollides(x,y,14)||PARKED_SPOTS.some(p=>Math.hypot(p.x-x,p.y-y)<52)||stations.some(s=>Math.hypot(s.x-x,s.y-y)<70)||CONTACTS.some(q=>Math.hypot(q.x-x,q.y-y)<40)||(START&&Math.hypot(START.player.x-x,START.player.y-y)<40);
 const make=(s,x,y)=>({id:'drop-'+b.mark,kind:'drop',symbol:b.mark,name:b.name,x:Math.round(x),y:Math.round(y),building:i,nx:s.nx,ny:s.ny});
 for(const s of sides)for(const f of [0,-.25,.25,-.38,.38]){const x=s.ax==='x'?s.x+f*s.len:s.x,y=s.ax==='y'?s.y+f*s.len:s.y;if(!busy(x,y))return make(s,x,y)}
 return make(sides[0],sides[0].x,sides[0].y)});
export const DROP_ZONES=DOORSTEPS; // older name, kept for the app's map-tap snapping
/** Open ground inside blocks (no building within `margin`): rectangles used for lawns, park trees and the 2D view. */
export function openLots(cell=30,margin=18,inset=14){const out=[];
 for(const B of cityBlocks()){const x0=B.x0+inset,y0=B.y0+inset,nx=Math.floor((B.x1-inset-x0)/cell),ny=Math.floor((B.y1-inset-y0)/cell);if(nx<2||ny<2)continue;
  const free=[];for(let j=0;j<ny;j++){free.push([]);for(let i=0;i<nx;i++){const cx0=x0+i*cell-margin,cy0=y0+j*cell-margin,cx1=cx0+cell+margin*2,cy1=cy0+cell+margin*2;
   free[j].push(!buildings.some(b=>b.x<cx1&&b.x+b.w>cx0&&b.y<cy1&&b.y+b.h>cy0))}}
  // greedy rectangles: widest run in a row, grown downward while the same run stays free
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!free[j][i])continue;let w=0;while(i+w<nx&&free[j][i+w])w++;let h=1;
   while(j+h<ny&&free[j+h].slice(i,i+w).every(Boolean))h++;for(let y=j;y<j+h;y++)for(let x=i;x<i+w;x++)free[y][x]=false;
   const r={x0:x0+i*cell,y0:y0+j*cell,x1:x0+(i+w)*cell,y1:y0+(j+h)*cell};if(r.x1-r.x0>=60&&r.y1-r.y0>=60)out.push(r)}}
 return out}
/** Did a move from p to q cross the gate line? Gate axis = the direction its street runs:
 * 'x' = an east–west street (cars travel along x; arches side by side across it): 'a' = north half, 'b' = south half;
 * 'y' = a north–south street: 'a' = west half, 'b' = east half. Returns 'a', 'b' or null.
 * g.w = the gate's half-width (default 62, a street; buoy gates on the water use 95). */
export function gateCrossing(p,q,g){const w=g.w>0?g.w:62;
 if(g.axis==='x'){if((p.x-g.x)*(q.x-g.x)>0||p.x===q.x)return null;const t=(g.x-p.x)/(q.x-p.x),y=p.y+(q.y-p.y)*t;if(Math.abs(y-g.y)>w)return null;return y<g.y?'a':'b'}
 if((p.y-g.y)*(q.y-g.y)>0||p.y===q.y)return null;const t=(g.y-p.y)/(q.y-p.y),x=p.x+(q.x-p.x)*t;if(Math.abs(x-g.x)>w)return null;return x<g.x?'a':'b'}
/** Validate a mission scene from the app (see DESIGN.md "World API"). Returns null or a clean copy. */
export function normalizeScene(sc){if(!sc||typeof sc!=='object')return null;const num=v=>Number.isFinite(Number(v))&&v!==null&&v!=='';
 const markers=(Array.isArray(sc.markers)?sc.markers:[]).filter(m=>m&&m.id!=null&&num(m.x)&&num(m.y)).map(m=>{const kind=m.kind==='pickup'?'pickup':'site';
  return {id:String(m.id),x:+m.x,y:+m.y,label:String(m.label??'').slice(0,40),color:typeof m.color==='string'&&m.color?m.color:'#ffcc33',kind,r:num(m.r)&&+m.r>0?+m.r:kind==='pickup'?40:70}});
 // gate.w (half-width) and gate.water (a buoy gate) are kept only when given, so land arches stay exactly as before
 const g=sc.gate,gate=g&&num(g.x)&&num(g.y)?{x:+g.x,y:+g.y,axis:g.axis==='y'?'y':'x',a:String(g.a??''),b:String(g.b??''),...(num(g.w)&&+g.w>0?{w:clamp(+g.w,20,200)}:{}),...(g.water?{water:true}:{})}:null;
 const t=sc.target,target=t&&num(t.x)&&num(t.y)?{x:+t.x,y:+t.y}:null;
 return {markers,gate,deliver:!!sc.deliver,target,water:!!sc.water}}

// ------------------------------------------------------------------ traffic
/** Traffic signal cycle shared by the 3D lamps and the cars: 16 s, no all-red phase. */
export function signalPhase(t){const c=((t%16)+16)%16;return c<6.5?{ns:'green',ew:'red'}:c<8?{ns:'amber',ew:'red'}:c<14.5?{ns:'red',ew:'green'}:{ns:'red',ew:'amber'}}
// Closed loops from city.js, right-hand lanes 26 units off the centreline, curved turns inside each intersection.
const LANE=26,CORNER=60,STOP_LINE=92;
function buildRoute(loop){
 const n=loop.length,pts=[],nodes=[],dir=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);return [dx/l,dy/l]};
 for(let k=0;k<n;k++){const C=loop[k],d1=dir(loop[(k+n-1)%n],C),d2=dir(C,loop[(k+1)%n]),n1=[-d1[1],d1[0]],n2=[-d2[1],d2[0]];
  const pin=[C[0]+LANE*n1[0]-d1[0]*CORNER,C[1]+LANE*n1[1]-d1[1]*CORNER],pout=[C[0]+LANE*n2[0]+d2[0]*CORNER,C[1]+LANE*n2[1]+d2[1]*CORNER],q=[C[0]+LANE*(n1[0]+n2[0]),C[1]+LANE*(n1[1]+n2[1])];
  const turn=Math.abs(d1[0]*d2[0]+d1[1]*d2[1])<.5,i0=pts.length;
  if(turn)for(let i=0;i<=6;i++){const t=i/6,a=(1-t)*(1-t),b=2*(1-t)*t,c=t*t;pts.push([a*pin[0]+b*q[0]+c*pout[0],a*pin[1]+b*q[1]+c*pout[1]])}else pts.push(pin,pout);
  nodes.push({x:C[0],y:C[1],axis:Math.abs(d1[0])>.5?'ew':'ns',turn,i0,i1:pts.length-1});
 }
 const cum=[0];for(let i=1;i<=pts.length;i++){const a=pts[i-1],b=pts[i%pts.length];cum.push(cum[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
 for(const nd of nodes){nd.enter=cum[nd.i0];nd.exit=cum[nd.i1]}
 return {pts,cum,len:cum[pts.length],nodes};
}
export const TRAFFIC_ROUTES=TRAFFIC_LOOPS.map(buildRoute);
export function trafficAt(progress,route=0){
 const R=TRAFFIC_ROUTES[route]||TRAFFIC_ROUTES[0],d=((progress%R.len)+R.len)%R.len,P=R.pts;let lo=0,hi=P.length-1;
 while(lo<hi){const mid=(lo+hi+1)>>1;if(R.cum[mid]<=d)lo=mid;else hi=mid-1}
 const a=P[lo],b=P[(lo+1)%P.length],f=(d-R.cum[lo])/((R.cum[lo+1]-R.cum[lo])||1);
 return {x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
}
const CAR_LEN={compact:58,sedan:68,suv:70,van:76};
const TRAFFIC_TYPES=['sedan','compact','suv','sedan','van','compact','sedan','suv'];
const TRAFFIC_PAINTS=['#f4f4f2','#1d3557','#a8adb3','#8b1e2b','#ffffff','#2f4f4f','#c9b28d','#111317','#5f8fb8','#7a1f1f','#d8d3c4','#3c5a78','#6b6f73','#b8862f','#e7e2d6','#4d2a3a'];
/** One car list for every loop (TRAFFIC_COUNTS per loop), evenly spaced, 31–42 km/h. */
export function spawnTraffic(){const out=[];TRAFFIC_COUNTS.forEach((count,route)=>{if(!TRAFFIC_ROUTES[route])return;const L=TRAFFIC_ROUTES[route].len;for(let k=0;k<count;k++){const i=out.length,cruise=130+(i*37)%46;
 out.push({route,progress:((k+.15+route*.13)/count%1)*L,speed:cruise*.6,cruise,type:TRAFFIC_TYPES[i%TRAFFIC_TYPES.length],paint:TRAFFIC_PAINTS[i%TRAFFIC_PAINTS.length],color:TRAFFIC_PAINTS[i%TRAFFIC_PAINTS.length]})}});
 // loops share lanes: nudge any car that would start on top of another one
 for(let i=0;i<out.length;i++)for(let tries=0;tries<16;tries++){const a=trafficAt(out[i].progress,out[i].route);if(!out.some((o,j)=>j<i&&dist(trafficAt(o.progress,o.route),a)<110))break;out[i].progress=(out[i].progress+120)%TRAFFIC_ROUTES[out[i].route].len}
 return out}

// ------------------------------------------------------------------ small drawing helpers (2D)
function rounded(ctx,x,y,w,h,r=5){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function ink(ctx,text,x,y,size=12,color='#d7eee9',align='left',weight=600){ctx.fillStyle=color;ctx.font=`${weight} ${size}px system-ui,sans-serif`;ctx.textAlign=align;ctx.fillText(text,x,y)}
function seedRandom(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
/** Area shown by the full map: the playable city plus the bay the harbor launch can reach (SEA_AREA). */
export const MAP_AREA={width:Math.max(WORLD.width,...MARINA.map(m=>m.x+m.len+60),SEA_AREA.maxX+40),height:WORLD.height};
/** Full-map fit: MAP_AREA, centred, for any canvas aspect. */
export function fullMapFit(w,h){const m=Math.max(4,Math.min(w,h)*.02),s=Math.max(1e-6,Math.min((w-2*m)/MAP_AREA.width,(h-2*m)/MAP_AREA.height));return {s,ox:(w-MAP_AREA.width*s)/2,oy:(h-MAP_AREA.height*s)/2}}
const FX_COLORS={fizz:['#e9fbff','#9fe7ff','#ffffff'],steam:['#ffffff','#e6eef2','#d4dde2'],frost:['#d8f3ff','#a8dcff','#ffffff'],sparkle:['#ffe27a','#fff6c8','#ffc93c'],confetti:['#ff5f7a','#ffd84a','#6ee7cf','#7cc4ff','#bcacf4','#ff9a6a']};
const SURF=.6;   // 2D fallback: the static city bitmap is drawn at 60 % scale (≈ 13 MB instead of 37 MB)

export class CityWorld{
 constructor(canvas,minimap,callbacks={}){
  const cb=callbacks||{};
  this.canvas=canvas;this.minimap=minimap;this.ctx=canvas.getContext('2d');this.mapCtx=minimap?.getContext('2d');
  this.onChange=cb.onChange||noop;this.onInteract=cb.onInteract||noop;this.onDiscover=cb.onDiscover||noop;
  this.onWorldAction=cb.onWorldAction||noop;this.onPickup=cb.onPickup||noop;this.onGate=cb.onGate||noop;
  // optional feedback hooks (the app may also assign them later)
  for(const k of ['onImpact','onHonk','onWaypointReached','onQuality','onContextLost','onVehicleBlocked'])if(cb[k])this[k]=cb[k];
  this.config={paused:true,reducedMotion:false,completed:[],activeMission:null,skin:'teal',scene:null};
  this.player={x:START.player.x,y:START.player.y,inVehicle:false,vehicle:null,speed:0,angle:START.player.angle};
  this.car={...START.car};this.boat=berth();this.camera={x:START.player.x,y:START.player.y};this.input={};this.walked=0;this.driven=0;
  this.time=0;this.last=0;this.notifyAt=0;this.bumpAt=-20;this.discovered=new Set();this.destroyed=false;this.route=[];this.routeKey='';
  this.mission=null;this.sceneKey='null';this.picked=new Set();this.arrived=new Set();this.fx=[];
  this.secretPoints=ELEMENT_COINS.map(c=>({...c}));
  this.traffic=spawnTraffic();
  this.pedestrians=Array.from({length:40},(_,i)=>({x:0,y:0,seed:i,color:['#f3bd77','#7ad1be','#c3a2de','#d3e2d9'][i%4]}));
  this.drawStatic();this.resize();this.resizeHandler=()=>this.resize();window.addEventListener('resize',this.resizeHandler);
  this.loop=this.loop.bind(this);this.frame=requestAnimationFrame(this.loop);
 }
 resize(){
  const rect=this.canvas.getBoundingClientRect();this.width=rect.width||window.innerWidth;this.height=rect.height||window.innerHeight;this.dpr=Math.min(window.devicePixelRatio||1,2);
  this.canvas.width=Math.round(this.width*this.dpr);this.canvas.height=Math.round(this.height*this.dpr);
  this.zoom=this.width<620?.76:1;
  if(this.minimap){const r=this.minimap.getBoundingClientRect();this.mapWidth=r.width||160;this.mapHeight=r.height||160;this.mapDpr=this.dpr;this.minimap.width=Math.round(this.mapWidth*this.dpr);this.minimap.height=Math.round(this.mapHeight*this.dpr)}
 }
 updateConfig(config={}){
  const old=JSON.stringify(this.config.completed);Object.assign(this.config,config);
  if('scene' in config)this.setScene(config.scene);
  if(old!==JSON.stringify(this.config.completed))this.staticDirty=true;
  if(config.paused)this.input={};
 }
 // ------------------------------------------------------------------ mission scene (shared by both renderers)
 /** Apply a scene from the app. Re-sending an identical scene changes nothing (pickups stay collected).
  * Returns true when the scene changed. */
 setScene(raw){const m=normalizeScene(raw),key=JSON.stringify(m);if(key===this.sceneKey)return false;this.sceneKey=key;
  // a new or moved arch is a fresh question: the 1 s anti-double-trigger cooldown (game time, which stops while cards are open) must not carry over
  if(JSON.stringify(m?.gate||null)!==JSON.stringify(this.mission?.gate||null))this.gateAt=-9;this.mission=m;
  const ids=new Set((m?.markers||[]).map(k=>k.id));this.picked=new Set([...(this.picked||[])].filter(id=>ids.has(id)));this.arrived=new Set([...(this.arrived||[])].filter(id=>ids.has(id)));
  this.dropLatch=null;this.dwell=0;this.routeKey='';this.sceneVersion=(this.sceneVersion||0)+1;return true}
 /** Markers still on show (collected pickups disappear). */
 liveMarkers(){return (this.mission?.markers||[]).filter(k=>k.kind!=='pickup'||!this.picked?.has(k.id))}
 /** Per-tick scene checks after the player moved from `before`: pickups, site arrival, gate crossing, doorstep stops. */
 sceneStep(before,dt=0){const m=this.mission;if(!m)return;const p=this.player,now=this.time||0;this.picked||=new Set();this.arrived||=new Set();
  for(const k of m.markers){if(k.kind!=='pickup'||this.picked.has(k.id))continue;if(segDist(before,p,k)<k.r+(p.inVehicle?12:0)){this.picked.add(k.id);this.sceneVersion=(this.sceneVersion||0)+1;this.onPickup?.(k.id)}}
  const slow=!p.inVehicle||Math.abs(p.speed||0)<70;
  for(const k of m.markers){if(k.kind!=='site')continue;const d=dist(k,p);if(this.arrived.has(k.id)){if(d>k.r+60)this.arrived.delete(k.id);continue}
   if(d<k.r&&slow){this.arrived.add(k.id);this.onWorldAction?.(k.id)}}
  if(m.gate&&now-(this.gateAt??-9)>1){const side=gateCrossing(before,p,m.gate);if(side){this.gateAt=now;this.onGate?.(side)}}
  if(m.deliver){if(this.dropLatch){const z=DOORSTEPS.find(q=>q.id===this.dropLatch);if(!z||dist(z,p)>75)this.dropLatch=null}
   let near=null,bd=34;for(const z of DOORSTEPS){const d=dist(z,p);if(d<bd){bd=d;near=z}}
   if(near&&near.id!==this.dropLatch&&Math.abs(p.speed||0)<12){this.dwell=(this.dwell||0)+dt;if(this.dwell>=.35){this.dwell=0;this.dropLatch=near.id;this.onWorldAction?.(near.id)}}else this.dwell=0}}
 /** The thing F / Interact would act on: a site marker or (in deliver mode) a doorstep, on foot or in a slow car. */
 nearbyWork(){const m=this.mission,p=this.player;if(!m||(p.inVehicle&&Math.abs(p.speed||0)>=70))return null;let best=null,bd=Infinity;
  for(const k of m.markers)if(k.kind==='site'){const d=dist(k,p);if(d<k.r+40&&d<bd){bd=d;best={id:k.id,kind:'site',name:k.label,x:k.x,y:k.y,color:k.color}}}
  if(m.deliver)for(const z of DOORSTEPS){const d=dist(z,p);if(d<60&&d<bd){bd=d;best=z}}
  return best}
 nearbyStation(){return stations.reduce((best,s)=>dist(s,this.player)<115&&(!best||dist(s,this.player)<dist(best,this.player))?s:best,null)}
 interact(){const w=this.nearbyWork();if(w){this.onWorldAction?.(w.id);return true}const s=this.nearbyStation();if(s){this.player.speed=0;this.onInteract?.(s.id);return true}return false}
 /** Where the gold route leads: the GPS waypoint, else the scene target (when a scene is set), else the active contact.
  * Water and land are resolved so the route always leads somewhere reachable: off the launch, a target on the bay routes
  * to the launch (alongside the seawall, else LAUNCH_BOARD to recall it); in the launch, a land target routes to a dock point. */
 activeTarget(){const t=this.wp||(this.mission?this.mission.target:(s=>s?{x:s.x,y:s.y}:null)(stations.find(s=>s.id===this.config?.activeMission)));
  if(!t)return t??null;const wet=t.x>SEA_X;if(aboard(this.player))return wet?t:dockPoint(t);if(!wet)return t;
  const b=this.boat||berth();return b.x<SEA_X+DOCK_REACH?{x:WALKWAY_X,y:clamp(b.y,BOUNDS.minY+20,BOUNDS.maxY-20)}:{x:LAUNCH_BOARD.x,y:LAUNCH_BOARD.y}}
 /** Cars hold back ~150 units before an active gate so they never block an arch. */
 trafficBlockers(){const g=this.mission?.gate;return g?[g]:[]}
 /** Cinematic framing of a point (mission intros). The 2D view pans its camera there; the 3D view orbits. */
 cinematic({x,y,yaw=-Math.PI/2,distance=260,height=150,duration=6}={}){x=Number(x);y=Number(y);if(!Number.isFinite(x)||!Number.isFinite(y))return false;
  this.cine={x,y,yaw:Number(yaw)||0,distance:clamp(Number(distance)||260,60,2400),height:clamp(Number(height)||150,10,2000),duration:clamp(Number(duration)||6,.5,120),t0:performance.now()};this.lastRender=0;return true}
 endCinematic(){const had=!!this.cine;this.cine=null;this.lastRender=0;return had}
 /** Short particle burst ('fizz' | 'steam' | 'frost' | 'sparkle' | 'confetti'). The 2D view draws simple dots. */
 effect(kind,x,y){if(!FX_COLORS[kind]||!Number.isFinite(+x)||!Number.isFinite(+y))return false;(this.fx||=[]).push({kind,x:+x,y:+y,t0:performance.now(),seed:Math.random()*1e4});if(this.fx.length>12)this.fx.shift();return true}
 // ------------------------------------------------------------------ player, saving, vehicles
 setInput(key,value){
  const map={ArrowUp:'up',w:'up',W:'up',ArrowDown:'down',s:'down',S:'down',ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',Shift:'shift',' ':'handbrake'};
  this.input[map[key]||key.toLowerCase()]=value;
 }
 getState(){const b=this.boat||berth();return {...this.player,vehicle:this.player.inVehicle?(aboard(this.player)?'boat':'car'):null,walked:this.walked,driven:this.driven,car:{...this.car},boat:{x:b.x,y:b.y,angle:b.angle},discovered:[...this.discovered]}}
 /** Restore a save. In the launch the position is on the water (the land collision check does not apply there);
  * a moored launch comes back where it was if that is open water, else at its berth. Old saves (no `vehicle`) = the car. */
 loadPosition(p){
  const fin=v=>Number.isFinite(v),b=p?.boat,sea=!!p?.inVehicle&&p.vehicle==='boat';
  this.boat=b&&fin(b.x)&&fin(b.y)&&onWater(b.x,b.y)?{x:b.x,y:b.y,angle:fin(b.angle)?b.angle:0}:berth();
  if(p&&fin(p.x)&&fin(p.y)&&(sea?onWater(p.x,p.y):!circleCollides(p.x,p.y,18))){
   this.player.x=p.x;this.player.y=p.y;this.player.angle=fin(p.angle)?p.angle:0;
   this.player.inVehicle=Boolean(p.inVehicle);this.player.vehicle=p.inVehicle?(sea?'boat':'car'):null;this.player.speed=0;this.player.vx=0;this.player.vy=0;
   if(p.car&&fin(p.car.x)&&fin(p.car.y)&&!circleCollides(p.car.x,p.car.y,18))Object.assign(this.car,p.car);
   if(sea)this.boat={x:p.x,y:p.y,angle:this.player.angle};else if(p.inVehicle)Object.assign(this.car,{x:p.x,y:p.y,angle:this.player.angle});
   this.camera.x=p.x;this.camera.y=p.y;
  }else if(sea&&p&&fin(p.x)){   // a launch save that is not on open water: back on the walkway by the berth, on foot
   Object.assign(this.player,{x:LAUNCH_BOARD.x,y:LAUNCH_BOARD.y,angle:Math.PI,inVehicle:false,vehicle:null,speed:0,vx:0,vy:0});this.boat=berth();
   if(p.car&&fin(p.car.x)&&fin(p.car.y)&&!circleCollides(p.car.x,p.car.y,18))Object.assign(this.car,p.car);this.camera.x=LAUNCH_BOARD.x;this.camera.y=LAUNCH_BOARD.y;
  }
  this.walked=Number.isFinite(p?.walked)?p.walked:0;this.driven=Number.isFinite(p?.driven)?p.driven:0;
  this.discovered=new Set(Array.isArray(p?.discovered)?p.discovered:[]);
 }
 /** E: on foot, the launch comes first when boatNearby(); in the launch, step off only where canDock(); else the fleet car as before. */
 toggleVehicle(){
  if(aboard(this.player))return this.leaveBoat();
  if(!this.player.inVehicle&&this.boatNearby())return this.boardBoat();
  if(this.player.inVehicle){
   this.car={x:this.player.x,y:this.player.y,angle:this.player.angle};
   for(const o of [Math.PI/2,-Math.PI/2,Math.PI,0]){const x=this.car.x+Math.cos(this.car.angle+o)*49,y=this.car.y+Math.sin(this.car.angle+o)*49;if(!circleCollides(x,y,14)){Object.assign(this.player,{x,y,inVehicle:false,vehicle:null,speed:0});this.notify();return true}}
   return false;
  }
  if(dist(this.car,this.player)<100){Object.assign(this.player,{x:this.car.x,y:this.car.y,angle:this.car.angle,inVehicle:true,vehicle:'car',speed:0});this.notify();return true}
  return false;
 }
 /** On foot and E would board the launch: within 120 of it, beside it on the walkway while it is moored alongside,
  * or within 90 of LAUNCH_BOARD (from where a launch left far away is recalled to its berth). */
 boatNearby(){const p=this.player;if(p.inVehicle)return false;const b=this.boat||=berth();
  return dist(p,b)<120||dist(p,LAUNCH_BOARD)<90||(b.x<SEA_X+DOCK_REACH&&Math.abs(p.x-WALKWAY_X)<40&&Math.abs(p.y-b.y)<90)}
 /** In the launch and E would step off: slow enough and alongside the seawall. */
 canDock(){const p=this.player;return aboard(p)&&Math.max(Math.abs(p.speed||0),Math.hypot(p.vx||0,p.vy||0))<DOCK_SPEED&&p.x<SEA_X+DOCK_REACH}
 boardBoat(){const p=this.player;let b=this.boat||=berth();
  if(dist(p,b)>=120&&dist(p,LAUNCH_BOARD)<90&&dist(b,LAUNCH_BERTH)>200)b=this.boat=berth();   // recall: the launch comes back to its berth
  Object.assign(p,{x:b.x,y:b.y,angle:b.angle,inVehicle:true,vehicle:'boat',speed:0,vx:0,vy:0,steer:0,drift:0,slip:0,sliding:false,vAngle:b.angle});this.notify();return true}
 /** Step off onto the seawall walkway beside the launch (searching along it for a free spot); the launch stays moored, bow east. */
 leaveBoat(){const p=this.player;if(!this.canDock()){this.onVehicleBlocked?.('dock');return false}
  const y0=clamp(p.y,BOUNDS.minY+20,BOUNDS.maxY-20);
  for(const o of [0,40,-40,80,-80,120,-120,160,-160]){const y=y0+o;if(y<BOUNDS.minY+16||y>BOUNDS.maxY-16||circleCollides(WALKWAY_X,y,14)||Math.hypot(WALKWAY_X-this.car.x,y-this.car.y)<45)continue;
   this.boat={x:p.x,y:p.y,angle:0};Object.assign(p,{x:WALKWAY_X,y,angle:Math.PI,inVehicle:false,vehicle:null,speed:0,vx:0,vy:0,steer:0,drift:0});this.notify();return true}
  this.onVehicleBlocked?.('dock');return false}
 recover(){Object.assign(this.player,{x:START.player.x,y:START.player.y,inVehicle:false,vehicle:null,speed:0,vx:0,vy:0,angle:START.player.angle});this.car={...START.car};this.boat=berth();this.camera={x:START.player.x,y:START.player.y};this.input={};this.notify()}
 /** District under the player; out on the bay (x ≥ SEA_X) it is the harbor itself, not a land district. */
 districtInfo(){const p=this.player;return p.x>=SEA_X?{id:'bay',name:CITY_NAME}:districtAt(p.x,p.y)}
 district(){return this.districtInfo().name}
 changeInfo(){const p=this.player,d=this.districtInfo(),boat=aboard(p);return {...p,vehicle:p.inVehicle?(boat?'boat':'car'):null,onWater:boat,boatNearby:this.boatNearby(),canDock:this.canDock(),
  nearby:this.nearbyStation(),nearbyWork:this.nearbyWork(),vehicleNearby:!p.inVehicle&&dist(p,this.car)<100,district:d.name,districtId:d.id,walked:this.walked,driven:this.driven}}
 notify(){this.onChange?.(this.changeInfo())}
 /** 2D driving / walking (the 3D world overrides this with the full handling model). */
 /** One launch step (both renderers call it while aboard): keys + touch stick steer, W / GAS throttles, Space = reverse thrust.
  * The hull drifts (driving.js boatStep), stays on open water and bumps softly; the car stays parked, this.boat follows. */
 boatMove(dt){const p=this.player,before={x:p.x,y:p.y},inp=this.input||{};
  const steering=clamp((inp.right?1:0)-(inp.left?1:0)+(this.stick?.x||0),-1,1);
  const d=boatStep(p,inp,steering,dt),moved=moveOnWater(p.x,p.y,d.dx,d.dy,BOAT_R);p.x=moved.x;p.y=moved.y;
  if(moved.hit){const k=waterKeep(moved,d.dx,d.dy,BOAT_R),v=Math.hypot(p.vx,p.vy),impact=v*(1-k.keep);
   if(k.bx)p.vx*=-.15;if(k.by)p.vy*=-.15;p.speed*=1-.7*(1-k.keep);   // a soft fender bump: the blocked part bounces back a little; a scrape keeps its speed
   if(impact>40&&this.time-this.bumpAt>.25){this.bumpAt=this.time;this.impact=Math.min(1,impact/260);this.onImpact?.(this.impact)}}
  const b=this.boat||=berth();b.x=p.x;b.y=p.y;b.angle=p.angle;this.driven+=dist(p,before)}
 /** Launch collisions as a method too (same as the exported moveOnWater). */
 moveOnWater(x,y,dx,dy,r=BOAT_R){return moveOnWater(x,y,dx,dy,r)}
 moveStep(dt){
  const p=this.player,before={x:p.x,y:p.y};
  if(aboard(p))return this.boatMove(dt);
  if(p.inVehicle){
   const throttle=(this.input.up?1:0)-(this.input.down?1:0);
   if(throttle)p.speed+=throttle*220*dt;else p.speed*=Math.exp(-2.2*dt);
   if(this.input.space||this.input.handbrake)p.speed*=Math.exp(-8*dt);
   p.speed=clamp(p.speed,-135,355);if(Math.abs(p.speed)<2)p.speed=0;
   const steer=(this.input.right?1:0)-(this.input.left?1:0);
   if(Math.abs(p.speed)>4)p.angle+=steer*2.15*clamp(Math.abs(p.speed)/100,.25,1)*Math.sign(p.speed)*dt;
   const moved=moveWithCollisions(p.x,p.y,Math.cos(p.angle)*p.speed*dt,Math.sin(p.angle)*p.speed*dt,19);
   p.x=moved.x;p.y=moved.y;
   if(moved.hit){const k=collisionKeep(moved,Math.cos(p.angle)*p.speed,Math.sin(p.angle)*p.speed,19),impact=Math.abs(p.speed)*(1-k.keep);p.speed*=.25+.7*k.keep;if(impact>40&&this.time-this.bumpAt>.25){this.bumpAt=this.time;this.impact=Math.min(1,impact/260);this.onImpact?.(this.impact)}}
   Object.assign(this.car,{x:p.x,y:p.y,angle:p.angle});this.driven+=dist(p,before);
  }else{
   let dx=(this.input.right?1:0)-(this.input.left?1:0),dy=(this.input.down?1:0)-(this.input.up?1:0),len=Math.hypot(dx,dy);
   p.speed=len?(this.input.shift?230:165):0;
   if(len){dx/=len;dy/=len;p.angle=Math.atan2(dy,dx);const moved=moveWithCollisions(p.x,p.y,dx*p.speed*dt,dy*p.speed*dt,12);p.x=moved.x;p.y=moved.y}
   this.walked+=dist(p,before);
  }
 }
 tick(dt){const p=this.player,before={x:p.x,y:p.y};this.moveStep(dt);this.advanceAmbient(dt);this.sceneStep(before,dt)}
 advanceAmbient(dt){const p=this.player;
  this.advanceTraffic(dt);
  if(this.wp&&dist(this.wp,p)<60){this.wp=null;this.routeKey='';this.onWaypointReached?.()}
  for(const secret of this.secretPoints||[])if(dist(secret,p)<COIN_PICKUP&&!this.discovered.has(secret.id)){this.discovered.add(secret.id);this.onDiscover?.(secret.id)}
  if(this.time-(this.notifyAt||0)>.12){this.notify();this.notifyAt=this.time}}
 loop(timestamp){
  if(this.destroyed)return;this.frame=requestAnimationFrame(this.loop);try{this.frameBody(timestamp)}catch(err){const k=String(err);if(this.lastLoopError!==k){this.lastLoopError=k;console.error(err)}}}
 frameBody(timestamp){const dt=Math.min((timestamp-(this.last||timestamp))/1000,.04);this.last=timestamp;
  if(!this.config.paused){this.time+=dt;this.tick(dt)}
  const smooth=this.config.reducedMotion?1:1-Math.exp(-5*dt),vw=this.width/this.zoom,vh=this.height/this.zoom,focus=this.cine||this.player;
  this.camera.x+=(clamp(focus.x,vw/2,Math.max(vw/2,MAP_AREA.width-vw/2))-this.camera.x)*smooth;
  this.camera.y+=(clamp(focus.y,vh/2,Math.max(vh/2,WORLD.height-vh/2))-this.camera.y)*smooth;
  this.render();this.renderMap();
 }
 // ------------------------------------------------------------------ GPS
 /** Player-set GPS target (world units). The route leads here until it is within 60 units (then onWaypointReached). */
 setWaypoint(x,y){x=Number(x);y=Number(y);if(!Number.isFinite(x)||!Number.isFinite(y)){this.clearWaypoint();return null}
  let q={x:clamp(x,BOUNDS.minX+12,BOUNDS.maxX-12),y:clamp(y,BOUNDS.minY+12,BOUNDS.maxY-12)};if(circleCollides(q.x,q.y,14,buildings)){const r=snapToRoad(q);q={x:r.x,y:r.y}}
  this.wp=q;this.routeKey='';return {...q}}
 clearWaypoint(){const had=!!this.wp;this.wp=null;this.routeKey='';return had}
 get waypoint(){return this.wp?{x:this.wp.x,y:this.wp.y}:null}
 /** Recompute the street route to activeTarget() when the player or the target moved enough. Returns true when it changed. */
 updateRouteData(){const target=this.activeTarget(),p=this.player;if(!target){if(this.route.length){this.route=[];this.routeKey=''}return false}
  const key=`${Math.round(p.x/30)},${Math.round(p.y/30)},${target.x},${target.y}`;if(key===this.routeKey)return false;this.routeKey=key;this.route=routeTo(p,target);return true}
 // ------------------------------------------------------------------ hooks the 3D world implements (harmless here)
 setTimeMode(mode){return mode}
 setCityProgress(){}
 startFinale(){return false}
 endFinale(){return false}
 setCamera(){return 'overhead'}
 recenterCamera(){}
 setStick(){}
 nearestParked(){return -1}
 swapInto(){return false}
 resetCars(){}
 headingYaw(){return -Math.PI/2}
 // ------------------------------------------------------------------ radar and full map (shared)
 /** Streets, beach, sea, marina, district tints, buildings and the route, in world coordinates. */
 drawCity(c,px=1,radar=false){
  c.fillStyle='#34433a';c.fillRect(-3000,-3000,SEA_X+3000,WORLD.height+6000);
  for(const d of DISTRICTS){const [a,b,e,f]=d.rect,x1=Math.min(e,BEACH.x0);if(x1<=a)continue;c.globalAlpha=radar?.16:.2;c.fillStyle=d.color;c.fillRect(a,b,x1-a,f-b)}c.globalAlpha=1;
  c.fillStyle='#d8c68f';c.fillRect(BEACH.x0,-3000,SEA_X-BEACH.x0,WORLD.height+6000);
  c.fillStyle='#9a7650';c.fillRect(BEACH.boardwalk[0],-3000,BEACH.boardwalk[1]-BEACH.boardwalk[0],WORLD.height+6000);
  c.fillStyle='#1e5f86';c.fillRect(SEA_X,-3000,6000,WORLD.height+6000);
  c.fillStyle='#b9b2a0';for(const m of MARINA)c.fillRect(m.x,m.y-13,m.len,26);
  this.drawBay(c,px,radar);
  c.strokeStyle='#8b9599';c.lineWidth=ROAD_HALF*2;c.lineCap='butt';c.beginPath();for(const x of ROAD_X){c.moveTo(x,-3000);c.lineTo(x,WORLD.height+3000)}for(const y of ROAD_Y){c.moveTo(-3000,y);c.lineTo(OCEAN_DRIVE+ROAD_HALF,y)}c.stroke();
  c.fillStyle='#55665c';for(const b of buildings)c.fillRect(b.x,b.y,b.w,b.h);
  if(this.route?.length>1&&(this.config.guideLine!==false||radar)){c.strokeStyle='#0b1418';c.lineWidth=11*px;c.lineJoin='round';c.beginPath();this.route.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();c.strokeStyle='#ffcc33';c.lineWidth=6*px;c.stroke()}}
 /** The bay's fixed features in world units (radar, full map, 2D view): fountain deck, lighthouse islet, Steam Barge,
  * Festival Buoys, anchored boats and the launch's berth (labelled H-1 except on the rotating radar). */
 drawBay(c,px=1,radar=false){const F=FOUNTAIN,L=LIGHTHOUSE,H=WATER_SITES.barge.hull,B=WATER_SITES.buoys,M=LAUNCH_BERTH;
  c.fillStyle='#c9c3b0';c.fillRect(F.x-F.w/2,F.y-F.h/2,F.w,F.h);c.fillStyle='#5fb7d6';c.beginPath();c.arc(F.x,F.y,F.w*.32,0,7);c.fill();
  c.fillStyle='#6d6a5c';c.beginPath();c.arc(L.x,L.y,L.r,0,7);c.fill();c.fillStyle='#f2efe6';c.beginPath();c.arc(L.x,L.y,L.r*.32,0,7);c.fill();c.fillStyle='#d24d57';c.beginPath();c.arc(L.x,L.y,L.r*.14,0,7);c.fill();
  c.fillStyle='#7d878a';c.fillRect(H.x-H.w/2,H.y-H.h/2,H.w,H.h);c.fillStyle='#4a5357';c.beginPath();c.arc(H.x+H.w*.25,H.y,H.h*.24,0,7);c.fill();
  const br=Math.max(7,2.2*px);for(let i=0;i<8;i++){const a=i*Math.PI/4;c.fillStyle=i%2?'#ffffff':'#e0483e';c.beginPath();c.arc(B.x+Math.cos(a)*120,B.y+Math.sin(a)*120,br,0,7);c.fill()}
  c.fillStyle='#eef1ec';for(const b of BAY_BOATS){c.beginPath();c.ellipse(b.x,b.y,b.len/2,b.len/6,0,0,7);c.fill()}
  c.strokeStyle='#ffd166';c.lineWidth=Math.max(3,1.6*px);c.setLineDash([10,8]);c.strokeRect(M.x-48,M.y-26,96,52);c.setLineDash([]);
  if(!radar){const fs=Math.max(14,9*px);c.font=`900 ${fs}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=fs*.25;c.strokeStyle='#0b1418';c.strokeText('H-1',M.x,M.y-30-fs*.6);c.fillStyle='#ffd166';c.fillText('H-1',M.x,M.y-30-fs*.6)}}
 /** Top-down Hydrogen H-1 harbor launch (~70 long, bow toward +x): white hull, teal stripe, cabin, amber roof light; a wake at speed. */
 drawLaunch(c,x,y,angle,speed=0){c.save();c.translate(x,y);c.rotate(angle);const v=Math.min(Math.abs(speed)/300,1);
  if(v>.05){c.strokeStyle=`rgba(230,248,250,${(.25+.45*v).toFixed(2)})`;c.lineWidth=4;c.beginPath();c.moveTo(-30,-10);c.lineTo(-30-90*v,-10-40*v);c.moveTo(-30,10);c.lineTo(-30-90*v,10+40*v);c.stroke()}
  c.fillStyle='#061a2355';c.beginPath();c.ellipse(4,6,38,17,0,0,7);c.fill();
  c.beginPath();c.moveTo(38,0);c.quadraticCurveTo(28,-15,2,-15);c.lineTo(-32,-14);c.lineTo(-32,14);c.lineTo(2,15);c.quadraticCurveTo(28,15,38,0);c.closePath();c.fillStyle='#f3f5f1';c.fill();c.strokeStyle='#14a38f';c.lineWidth=3;c.stroke();
  c.fillStyle='#2b5560';rounded(c,-16,-9,22,18,4);c.fill();c.fillStyle='#9fd6dc';c.fillRect(4,-8,4,16);c.fillStyle='#ffb43a';c.beginPath();c.arc(-6,0,2.6,0,7);c.fill();
  c.restore()}
 renderMap(){if(!this.mapCtx||!this.mapWidth)return;const now=performance.now();if(now-(this.radarAt||0)<(this.config.paused?250:40))return;this.radarAt=now;
  if(!this.renderer)this.updateRouteData();
  const c=this.mapCtx,d=this.mapDpr||1,w=this.mapWidth,h=this.mapHeight,R=Math.min(w,h)/2-2,p=this.player;c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  const worldR=p.inVehicle?620+Math.min(Math.abs(p.speed),285)*1.2:520,k=R/worldR,yaw=this.headingYaw();
  c.save();c.translate(w/2,h/2);c.beginPath();c.arc(0,0,R,0,Math.PI*2);c.clip();c.fillStyle='#24312b';c.fillRect(-R,-R,R*2,R*2);
  c.rotate(-Math.PI/2-yaw);c.scale(k,k);c.translate(-p.x,-p.y);this.drawCity(c,1/k,true);c.restore();
  // blips are kept upright; objectives are clamped to the rim when off-radar
  const toScreen=(x,y)=>{const dx=x-p.x,dy=y-p.y,a=-Math.PI/2-yaw,ca=Math.cos(a),sa=Math.sin(a);let sx=(dx*ca-dy*sa)*k,sy=(dx*sa+dy*ca)*k;const L=Math.hypot(sx,sy),edge=L>R-9;if(edge){sx*=(R-9)/L;sy*=(R-9)/L}return {x:w/2+sx,y:h/2+sy,edge}};
  const m=this.mission,deliver=!!m?.deliver;
  c.save();c.beginPath();c.arc(w/2,h/2,R,0,Math.PI*2);c.clip();c.font=`900 ${deliver?10:9}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.globalAlpha=deliver?1:.7;
  for(const b of buildings){const q=toScreen(b.x+b.w/2,b.y+b.h/2);if(q.edge)continue;const bw=b.mark.length>1?20:16;c.fillStyle='#0b1418';c.beginPath();c.roundRect(q.x-bw/2,q.y-7,bw,14,3);c.fill();c.fillStyle=deliver?'#ffc46a':'#d8cfae';c.fillText(b.mark,q.x,q.y+.5)}
  c.restore();
  const completed=this.config.completed||[],active=this.config.activeMission;
  for(const s of stations){const q=toScreen(s.x,s.y),act=s.id===active,done=completed.includes(s.id);if(q.edge&&!act&&s.id!=='hq')continue;this.blip(c,q.x,q.y,done?'✓':s.code,act?'#ffcc33':done?'#7fbfa8':s.color,act?11:8,act&&!this.config.reducedMotion?1+Math.sin(now/180)*.12:1)}
  if(m){for(const kk of this.liveMarkers()){const q=toScreen(kk.x,kk.y);this.markerBlip(c,q.x,q.y,kk,1,now)}
   if(m.gate){const q=toScreen(m.gate.x,m.gate.y);this.blip(c,q.x,q.y,'⇵','#ffcc33',9)}
   if(m.target&&!this.liveMarkers().some(kk=>dist(kk,m.target)<30)){const q=toScreen(m.target.x,m.target.y);this.star(c,q.x,q.y,8)}}
  if(this.wp){const q=toScreen(this.wp.x,this.wp.y);this.pin(c,q.x,q.y,1)}
  for(const pc of this.parked||[]){if(this.lockedCar?.(pc))continue;const q=toScreen(pc.x,pc.y);if(q.edge)continue;c.fillStyle=pc.spec.paint;c.strokeStyle='#0b1418';c.lineWidth=1.5;c.beginPath();c.roundRect(q.x-4.5,q.y-3,9,6,2);c.fill();c.stroke()}
  if(!p.inVehicle||aboard(p)){const q=toScreen(this.car.x,this.car.y);if(!q.edge){c.fillStyle='#14a38f';c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();c.roundRect(q.x-5,q.y-3.5,10,7,2);c.fill();c.stroke()}}
  if(!aboard(p)){const b=this.boat||berth(),q=toScreen(b.x,b.y);if(!q.edge){c.save();c.translate(q.x,q.y);c.rotate(b.angle-Math.PI/2-yaw);c.fillStyle='#f3f5f1';c.strokeStyle='#14a38f';c.lineWidth=2;c.beginPath();c.moveTo(7,0);c.lineTo(2,-3.5);c.lineTo(-6,-3.5);c.lineTo(-6,3.5);c.lineTo(2,3.5);c.closePath();c.fill();c.stroke();c.restore()}}
  c.save();c.translate(w/2,h/2);c.rotate(p.angle-yaw);c.fillStyle='#ffffff';c.strokeStyle='#0b1418';c.lineWidth=2;c.beginPath();c.moveTo(0,-8);c.lineTo(6,7);c.lineTo(0,4);c.lineTo(-6,7);c.closePath();c.fill();c.stroke();c.restore();
  const na=-Math.PI/2-yaw-Math.PI/2,nx=w/2+Math.cos(na)*(R-8),ny=h/2+Math.sin(na)*(R-8);c.fillStyle='#0b1418';c.beginPath();c.arc(nx,ny,7,0,7);c.fill();c.fillStyle='#fff';c.font='800 9px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('N',nx,ny+.5);
  c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=2;c.beginPath();c.arc(w/2,h/2,R,0,Math.PI*2);c.stroke()}
 blip(c,x,y,label,color,r,scale=1){c.save();c.translate(x,y);c.scale(scale,scale);c.fillStyle=color;c.strokeStyle='#0b1418';c.lineWidth=2;c.beginPath();c.arc(0,0,r,0,7);c.fill();c.stroke();c.fillStyle='#0b1418';c.font=`900 ${Math.round(r*1.02)}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,.5);c.restore()}
 /** Scene marker symbol: a filled disc with a white core (site) or a thick ring (pickup). s = size multiplier. */
 markerBlip(c,x,y,k,s=1,now=0){c.save();c.translate(x,y);c.scale(s,s);const pulse=this.config.reducedMotion?1:1+Math.sin(now/200)*.1;
  if(k.kind==='pickup'){c.strokeStyle='#0b1418';c.lineWidth=6;c.beginPath();c.arc(0,0,6*pulse,0,7);c.stroke();c.strokeStyle=k.color;c.lineWidth=3.2;c.stroke()}
  else{c.fillStyle=k.color;c.strokeStyle='#0b1418';c.lineWidth=2;c.beginPath();c.arc(0,0,8*pulse,0,7);c.fill();c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(0,0,2.8,0,7);c.fill()}c.restore()}
 star(c,x,y,r){c.save();c.translate(x,y);c.fillStyle='#ffcc33';c.strokeStyle='#0b1418';c.lineWidth=2;c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}c.closePath();c.fill();c.stroke();c.restore()}
 pin(c,x,y,s=1){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#ff5fd2';c.strokeStyle='#0b1418';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(-6,-10);c.arc(0,-13,7,Math.PI*.8,Math.PI*.2);c.closePath();c.fill();c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(0,-13,2.6,0,7);c.fill();c.restore()}
 /** Found element coins only (unfound ones stay secret). r in world units. */
 drawCoins(ctx,r){ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';for(const s of this.secretPoints||[]){if(!this.discovered?.has(s.id))continue;ctx.fillStyle='#ffd54f';ctx.strokeStyle='#0b1418';ctx.lineWidth=r*.18;ctx.beginPath();
  for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6;ctx.lineTo(s.x+Math.cos(a)*r,s.y+Math.sin(a)*r)}ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#3a2c05';ctx.font=`900 ${Math.round(r*((s.symbol||'').length>1?.8:1))}px system-ui,sans-serif`;ctx.fillText(s.symbol||'?',s.x,s.y+r*.06)}ctx.restore()}
 /** Whole-city map that fits any canvas aspect (letterboxed, centred). Inverse: fullMapToWorld. */
 drawFullMap(ctx,w,h){const {s,ox,oy}=fullMapFit(w,h),px=1/s,now=performance.now();if(!this.renderer)this.updateRouteData();
  ctx.save();ctx.fillStyle='#17211d';ctx.fillRect(0,0,w,h);ctx.translate(ox,oy);ctx.scale(s,s);
  ctx.save();ctx.beginPath();ctx.rect(0,0,MAP_AREA.width,MAP_AREA.height);ctx.clip();this.drawCity(ctx,px*1.6,false);
  // district names: placed where they cover no rooftop tile, station or street name (students find buildings by their tiles); shrunk to fit when needed
  ctx.textAlign='center';ctx.textBaseline='middle';const SX=(ROAD_X[0]+ROAD_X[1])/2,SY=(ROAD_Y[0]+ROAD_Y[1])/2+40;ctx.font=`800 ${10*px}px system-ui,sans-serif`;
  const boxes=[...buildings.map(q=>[q.x,q.y,q.x+q.w,q.y+q.h]),...stations.map(s=>[s.x-14*px,s.y-14*px,s.x+14*px,s.y+14*px]),
   ...Object.entries(STREET_NAMES).map(([k,n])=>{const v=+k.slice(1),hw=ctx.measureText(n).width/2+4*px,hh=7*px;return k[0]==='x'?[v-hh,SY-hw,v+hh,SY+hw]:[SX-hw,v-hh,SX+hw,v+hh]})];
  for(const d of DISTRICTS){const [a,b,e,f]=d.rect,x1=Math.min(e,BEACH.x0),name=d.name.toUpperCase();let cx=(a+x1)/2,cy=(b+f)/2,size=15;
   if(d.id!=='octet'){const fys=[.5,.38,.62,.25,.75,.14,.86,.05,.95,...ROAD_Y.filter(v=>v>b&&v<f).map(v=>(v-b)/(f-b))];
    search:for(const sz of [15,12.5,10.5]){ctx.font=`900 ${sz*px}px system-ui,sans-serif`;const tw=ctx.measureText(name).width/2+5*px,th=sz*.62*px;
     for(const fy of fys)for(const fx of [.5,.35,.65,.25,.75,.15,.85]){const x=a+(x1-a)*fx,y=b+(f-b)*fy;
      if(x-tw<a||x+tw>x1||y-th<b||y+th>f||boxes.some(([p,q,r,s])=>x+tw>p&&x-tw<r&&y+th>q&&y-th<s))continue;cx=x;cy=y;size=sz;break search}}}
   ctx.font=`900 ${size*px}px system-ui,sans-serif`;ctx.lineWidth=4*px;ctx.strokeStyle='#0b141899';ctx.fillStyle=d.color;
   if(d.id==='octet'){ctx.save();ctx.translate((BEACH.x0+SEA_X)/2,cy);ctx.rotate(Math.PI/2);ctx.strokeText(name,0,0);ctx.fillText(name,0,0);ctx.restore()}else{ctx.strokeText(name,cx,cy);ctx.fillText(name,cx,cy)}}
  ctx.font=`800 ${10*px}px system-ui,sans-serif`;ctx.fillStyle='#e6eeea';
  for(const [k,n] of Object.entries(STREET_NAMES)){const v=Number(k.slice(1));if(k[0]==='x'){ctx.save();ctx.translate(v,SY);ctx.rotate(Math.PI/2);ctx.fillText(n,0,0);ctx.restore()}else ctx.fillText(n,SX,v)}
  ctx.restore();
  // rooftop element tiles on every footprint (students find delivery buildings by these)
  const deliver=!!this.mission?.deliver;ctx.textAlign='center';ctx.textBaseline='middle';
  for(const b of buildings){const size=Math.min(16*px,b.w*.34,b.h*.5),bw=size*(b.mark.length>1?1.9:1.5),bh=size*1.35,cx=b.x+b.w/2,cy=b.y+b.h/2;ctx.fillStyle='#0b1418dd';ctx.beginPath();ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh,size*.25);ctx.fill();
   if(deliver){ctx.strokeStyle='#ffc46a';ctx.lineWidth=1.5*px;ctx.stroke()}ctx.fillStyle='#ffc46a';ctx.font=`900 ${size}px system-ui,sans-serif`;ctx.fillText(b.mark,cx,cy+size*.05)}
  const completed=this.config.completed||[];for(const st of stations){const act=st.id===this.config.activeMission;this.blip(ctx,st.x,st.y,completed.includes(st.id)?'✓':st.code,act?'#ffcc33':st.color,(act?13:10.5)*px)}
  const m=this.mission;
  if(m){if(m.gate){this.blip(ctx,m.gate.x,m.gate.y,'⇵','#ffcc33',11*px)}
   for(const k of this.liveMarkers()){this.markerBlip(ctx,k.x,k.y,k,1.4*px,now);if(k.label){ctx.font=`800 ${11*px}px system-ui,sans-serif`;ctx.textAlign='center';ctx.lineWidth=3.5*px;ctx.strokeStyle='#0b1418';ctx.strokeText(k.label,k.x,k.y-17*px);ctx.fillStyle='#fff';ctx.fillText(k.label,k.x,k.y-17*px)}}
   if(m.target&&!this.liveMarkers().some(k=>dist(k,m.target)<30))this.star(ctx,m.target.x,m.target.y,12*px)}
  this.drawCoins(ctx,9*px);if(this.wp)this.pin(ctx,this.wp.x,this.wp.y,1.6*px);
  if(!aboard(this.player)){const b=this.boat||berth();ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);ctx.scale(px,px);ctx.fillStyle='#f3f5f1';ctx.strokeStyle='#0b1418';ctx.lineWidth=2;   // the harbor launch
   ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(4,-6);ctx.lineTo(-9,-6);ctx.lineTo(-9,6);ctx.lineTo(4,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#14a38f';ctx.fillRect(-6,-2.5,8,5);ctx.restore()}
  ctx.translate(this.player.x,this.player.y);ctx.rotate(this.player.angle+Math.PI/2);ctx.scale(px,px);ctx.fillStyle='#fff';ctx.strokeStyle='#0b1418';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(10,11);ctx.lineTo(0,6);ctx.lineTo(-10,11);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
 /** Full-map pixel (as drawn by drawFullMap at w×h) → world units. `inside` is false for taps in the letterbox. */
 fullMapToWorld(px,py,w,h){const {s,ox,oy}=fullMapFit(w,h),x=(px-ox)/s,y=(py-oy)/s;return {x,y,inside:x>=0&&y>=0&&x<=MAP_AREA.width&&y<=MAP_AREA.height}}
 // ------------------------------------------------------------------ 2D fallback view
 drawStatic(){const W=WORLD.width,H=WORLD.height;if(!this.surface){this.surface=document.createElement('canvas');this.surface.width=Math.round(W*SURF);this.surface.height=Math.round(H*SURF)}
  const c=this.surface.getContext('2d'),rand=seedRandom(211);c.setTransform(SURF,0,0,SURF,0,0);c.clearRect(0,0,W,H);c.fillStyle='#263f3d';c.fillRect(0,0,W,H);
  for(const d of DISTRICTS){const [a,b,e,f]=d.rect,x1=Math.min(e,BEACH.x0);if(x1>a){c.globalAlpha=.08;c.fillStyle=d.color;c.fillRect(a,b,x1-a,f-b)}}c.globalAlpha=1;
  for(const r of openLots()){c.fillStyle='#35624f';rounded(c,r.x0,r.y0,r.x1-r.x0,r.y1-r.y0,14);c.fill()}
  // sidewalks then asphalt; east–west streets end at Ocean Drive
  c.fillStyle='#596f70';for(const x of ROAD_X)c.fillRect(x-SIDEWALK,0,SIDEWALK*2,H);for(const y of ROAD_Y)c.fillRect(0,y-SIDEWALK,OCEAN_DRIVE+SIDEWALK,SIDEWALK*2);
  c.fillStyle='#23343e';for(const x of ROAD_X)c.fillRect(x-ROAD_HALF,0,ROAD_HALF*2,H);for(const y of ROAD_Y)c.fillRect(0,y-ROAD_HALF,OCEAN_DRIVE+ROAD_HALF,ROAD_HALF*2);
  for(let i=0;i<20000;i++){const x=rand()*W,y=rand()*H;c.fillStyle=rand()>.5?'#ffffff05':'#0000000c';c.fillRect(x,y,3,2)}
  c.strokeStyle='#cbbd7d88';c.lineWidth=2;c.setLineDash([18,18]);
  for(const x of ROAD_X)for(const o of [-3,3]){c.beginPath();c.moveTo(x+o,BOUNDS.minY);c.lineTo(x+o,BOUNDS.maxY);c.stroke()}
  for(const y of ROAD_Y)for(const o of [-3,3]){c.beginPath();c.moveTo(BOUNDS.minX,y+o);c.lineTo(OCEAN_DRIVE-ROAD_HALF,y+o);c.stroke()}c.setLineDash([]);
  for(const x of ROAD_X)for(const y of ROAD_Y){c.fillStyle='#23343e';c.fillRect(x-62,y-62,124,124);c.fillStyle='#c4d4ce';
   for(let n=-42;n<=42;n+=14){c.fillRect(x+n,y-76,7,23);c.fillRect(x+n,y+53,7,23);c.fillRect(x-76,y+n,23,7);if(x!==OCEAN_DRIVE)c.fillRect(x+53,y+n,23,7)}
   for(const [dx,dy] of [[-72,-72],[72,72]]){c.fillStyle='#172a31';rounded(c,x+dx-5,y+dy-11,10,22,3);c.fill();c.fillStyle='#73e3b4';c.beginPath();c.arc(x+dx,y+dy,3,0,Math.PI*2);c.fill()}}
  // beach, boardwalk, seawall, sea and marina
  const sand=c.createLinearGradient(BEACH.x0,0,SEA_X,0);sand.addColorStop(0,'#cdb47e');sand.addColorStop(1,'#e2cf98');c.fillStyle=sand;c.fillRect(BEACH.x0,0,SEA_X-BEACH.x0,H);
  for(let i=0;i<2500;i++){c.fillStyle=rand()>.5?'#ffffff18':'#7a5f3018';c.fillRect(BEACH.x0+rand()*(SEA_X-BEACH.x0),rand()*H,2,2)}
  c.fillStyle='#8a6a48';c.fillRect(BEACH.boardwalk[0],0,BEACH.boardwalk[1]-BEACH.boardwalk[0],H);c.strokeStyle='#6c5236';c.lineWidth=1.5;for(let y=0;y<H;y+=9){c.beginPath();c.moveTo(BEACH.boardwalk[0],y);c.lineTo(BEACH.boardwalk[1],y);c.stroke()}
  c.fillStyle='#9aa39c';c.fillRect(BEACH.x1,0,SEA_X-BEACH.x1,H);c.fillStyle='#163c49';c.fillRect(SEA_X,0,W-SEA_X,H);
  c.strokeStyle='#64c5ce30';c.lineWidth=2;for(let y=20;y<H;y+=34){c.beginPath();for(let x=SEA_X+10;x<=W;x+=8){const py=y+Math.sin(x/18+y)*3;x===SEA_X+10?c.moveTo(x,py):c.lineTo(x,py)}c.stroke()}
  for(const m of MARINA){c.fillStyle='#9b9681';c.fillRect(m.x,m.y-13,m.len,26);c.strokeStyle='#575e55';c.lineWidth=1;for(let x=m.x+3;x<m.x+m.len;x+=10){c.beginPath();c.moveTo(x,m.y-13);c.lineTo(x,m.y+13);c.stroke()}}
  // trees in parks, palms on the beach side of Ocean Drive
  for(const r of openLots())for(let y=r.y0+30;y<r.y1-20;y+=70)for(let x=r.x0+30;x<r.x1-20;x+=70){if(rand()<.45)continue;const tx=x+rand()*20-10,ty=y+rand()*20-10;if(!ELEMENT_COINS.some(k=>Math.hypot(k.x-tx,k.y-ty)<40))this.drawTree(c,tx,ty,14+rand()*10)}
  for(let y=BOUNDS.minY+40;y<BOUNDS.maxY;y+=150)this.drawTree(c,BEACH.x0+12,y,12,'#5c8f4a');
  for(const b of buildings)this.drawBuilding(c,b);
  // street names, district names, banner
  for(const [k,n] of Object.entries(STREET_NAMES)){const v=Number(k.slice(1));if(k[0]==='x'){c.save();c.translate(v+5,(ROAD_Y[0]+ROAD_Y[1])/2);c.rotate(-Math.PI/2);ink(c,n,0,0,13,'#a7c0bd99','center',700);c.restore()}else ink(c,n,(ROAD_X[0]+ROAD_X[1])/2,v+5,13,'#a7c0bd99','center',700)}
  for(const d of DISTRICTS){const [a,b,e,f]=d.rect;if(d.id==='octet'){c.save();c.translate(BEACH.x1-30,(b+f)/2);c.rotate(-Math.PI/2);ink(c,d.name.toUpperCase(),0,0,18,d.color+'cc','center',900);c.restore()}else ink(c,d.name.toUpperCase(),(a+Math.min(e,BEACH.x0))/2,b+40,18,d.color+'aa','center',900)}
  c.fillStyle='#122d33';c.fillRect(0,0,W,BOUNDS.minY-8);ink(c,`${CITY_NAME.toUpperCase()}  /  CITY SCIENCE RESPONSE TEAM`,70,32,16,'#96bbb4');
  c.setTransform(1,0,0,1,0,0);this.staticDirty=false}
 drawBuilding(c,b){
  const h=Math.min(46,10+(b.floors||6)*1.8);c.fillStyle='#091b2555';c.beginPath();c.moveTo(b.x+8,b.y+10);c.lineTo(b.x+b.w+31,b.y+18);c.lineTo(b.x+b.w+31,b.y+b.h+22);c.lineTo(b.x+24,b.y+b.h+22);c.closePath();c.fill();
  c.fillStyle='#293f48';rounded(c,b.x,b.y,b.w,b.h,5);c.fill();
  c.fillStyle='#3c5560';c.fillRect(b.x+3,b.y+b.h-h,b.w-6,h);
  for(let x=b.x+14;x<b.x+b.w-12;x+=24){c.fillStyle=x%3?'#d6bc7880':'#78b3b180';c.fillRect(x,b.y+b.h-h+8,12,7)}
  c.fillStyle=b.hue||'#657b7c';rounded(c,b.x,b.y-h,b.w,b.h,5);c.fill();c.strokeStyle='#b7cfbc33';c.lineWidth=2;c.stroke();
  c.strokeStyle='#263e4655';c.lineWidth=2;for(let x=b.x+20;x<b.x+b.w;x+=27){c.beginPath();c.moveTo(x,b.y-h+10);c.lineTo(x,b.y+b.h-h-10);c.stroke()}
  c.fillStyle='#89a59a';c.fillRect(b.x+20,b.y-h+20,27,19);c.fillStyle='#28454e';c.fillRect(b.x+23,b.y-h+23,21,12);
  // rooftop element tile (the delivery landmark)
  const ts=Math.min(64,b.w*.4,b.h*.45),cx=b.x+b.w/2,cy=b.y+b.h/2-h;c.fillStyle='#1d6f74';rounded(c,cx-ts/2,cy-ts/2,ts,ts,6);c.fill();c.strokeStyle='#ffffffcc';c.lineWidth=3;c.stroke();
  ink(c,b.mark,cx,cy+ts*.18,ts*.5,'#ffffff','center',900);
  ink(c,b.name,cx,b.y+b.h-h-12,b.w<200?10:12,'#dde9df','center',800);
 }
 drawTree(c,x,y,r,leaf='#45715a'){c.fillStyle='#0b22234d';c.beginPath();c.ellipse(x+7,y+8,r,r*.7,0,0,Math.PI*2);c.fill();c.fillStyle='#344b3a';c.fillRect(x-3,y-3,6,14);c.fillStyle=leaf;c.beginPath();c.arc(x,y-7,r,0,Math.PI*2);c.fill();c.fillStyle='#60836a';c.beginPath();c.arc(x-4,y-12,r*.7,0,Math.PI*2);c.fill()}
 drawCar(c,x,y,angle,color,player=false){
  c.save();c.translate(x,y);c.rotate(angle);c.fillStyle='#061a2355';rounded(c,-25,-12,52,30,7);c.fill();
  c.fillStyle='#132730';c.fillRect(-17,-17,10,6);c.fillRect(11,-17,10,6);c.fillRect(-17,11,10,6);c.fillRect(11,11,10,6);
  c.fillStyle=color;rounded(c,-25,-13,50,26,7);c.fill();c.fillStyle='#b4e1dc';c.fillRect(21,-9,3,6);c.fillRect(21,3,3,6);c.fillStyle='#f6ac76';c.fillRect(-25,-10,3,5);c.fillRect(-25,5,3,5);
  c.fillStyle='#173e4b';rounded(c,-10,-10,24,20,4);c.fill();c.fillStyle='#87c7ca';c.fillRect(10,-8,5,16);
  if(player){c.fillStyle='#f4e8be';c.fillRect(-5,-9,8,18)}
  c.restore();
 }
 drawPerson(c,x,y,angle,color,player=false){
  const bob=!this.config.reducedMotion&&this.player.speed&&!this.player.inVehicle&&player?Math.sin(this.time*14)*2:0;
  c.save();c.translate(x,y);c.rotate(angle+Math.PI/2);c.fillStyle='#0a222466';c.beginPath();c.ellipse(3,5,10,7,0,0,Math.PI*2);c.fill();
  c.fillStyle='#203b49';c.fillRect(-6,1+bob,5,10);c.fillRect(1,1-bob,5,10);c.fillStyle=color;rounded(c,-9,-8,18,16,5);c.fill();c.fillStyle='#dec09c';c.beginPath();c.arc(0,-9,6,0,Math.PI*2);c.fill();c.fillStyle='#213e42';c.beginPath();c.arc(0,-11,6,Math.PI,Math.PI*2);c.fill();
  if(player){c.fillStyle='#f3d891';c.fillRect(-4,-2,8,8)}c.restore();
 }
 trafficPosition(progress,route=0){return trafficAt(progress,route)}
 /** Ambient traffic: each car follows its loop, keeps its distance from whatever is in its lane ahead
  * (cars, the player, parked cars, pedestrians), slows into turns and stops at red and amber stop lines.
  * Cars never move into the player; a car held up by the player for 1.5 s calls onHonk (rate limited). */
 advanceTraffic(dt){
  const T=this.traffic;if(!T?.length||!(dt>0))return;const p=this.player,time=this.time||0,live=this.signalsLive!==false,phase=signalPhase(time);
  for(const c of T){const q=trafficAt(c.progress,c.route||0);c.x=q.x;c.y=q.y;c.angle=q.angle;c.hx=Math.cos(q.angle);c.hy=Math.sin(q.angle);c.half=(CAR_LEN[c.type]||64)/2}
  const peds=(this.pedestrians||[]).map(s=>pedestrianAt(s.seed,time)),still=[...(this.parked||[]).filter(c=>!this.lockedCar?.(c))];
  if((!p.inVehicle||aboard(p))&&Number.isFinite(this.car?.x))still.push(this.car);   // the fleet car stays parked while you are in the launch
  const extra=this.trafficBlockers?.()||[];
  const ahead=(a,x,y,lat,size)=>{const dx=x-a.x,dy=y-a.y,al=dx*a.hx+dy*a.hy;if(al<=0||al>200)return Infinity;return Math.abs(dy*a.hx-dx*a.hy)<lat?al-a.half-size:Infinity};
  const sees=(a,b)=>{const dot=a.hx*b.hx+a.hy*b.hy;if(dot<-.6)return Infinity;if(dot>.6)return ahead(a,b.x,b.y,18,b.half);const t=.7*(b.speed||0);return Math.min(ahead(a,b.x,b.y,46,b.half),ahead(a,b.x+b.hx*t,b.y+b.hy*t,46,b.half))};
  for(let i=0;i<T.length;i++){const c=T[i],R=TRAFFIC_ROUTES[c.route||0]||TRAFFIC_ROUTES[0];if(!Number.isFinite(c.cruise))c.cruise=c.speed||0;const cruise=c.cruise;let gap=Infinity,waitOn=-1,byPlayer=false,hard=false;
   const ignore=(c.ignoreUntil||0)>time?c.ignore:-1;
   for(let j=0;j<T.length;j++){if(j===i)continue;const o=T[j];
    if((o.route||0)===(c.route||0)){const g=((o.progress-c.progress)%R.len+R.len)%R.len-c.half-o.half;if(g<250&&g<gap){gap=g;waitOn=j}continue}
    const g=sees(c,o);if(g===Infinity||j===ignore)continue;const back=sees(o,c);
    if(back!==Infinity&&(g<back||(g===back&&i<j)))continue;
    if(g<gap){gap=g;waitOn=j}}
   if(Number.isFinite(p.x)){const size=p.inVehicle?34:12,lat=p.inVehicle?30:24,dx=p.x-c.x,dy=p.y-c.y,al=dx*c.hx+dy*c.hy,g=ahead(c,p.x,p.y,lat,size);
    if(g<gap){gap=g;byPlayer=true;waitOn=-1}if(g!==Infinity&&al<c.half+size+10)hard=true}
   for(const o of still){const g=ahead(c,o.x,o.y,30,34);if(g<gap){gap=g;waitOn=-1}}
   for(const q of peds){const g=ahead(c,q.x,q.y,22,8);if(g<gap){gap=g;waitOn=-1}}
   for(const b of extra){const dx=b.x-c.x,dy=b.y-c.y,al=dx*c.hx+dy*c.hy;if(al>120&&al<260&&Math.abs(dy*c.hx-dx*c.hy)<(b.lat||70)){gap=Math.min(gap,al-150-c.half);waitOn=-1}}
   let cap=cruise;const v=Math.max(0,c.speed||0);
   for(const nd of R.nodes){const rel=((c.progress-nd.enter)%R.len+R.len)%R.len,inside=rel<nd.exit-nd.enter,dd=inside?0:R.len-rel,slow=nd.turn?Math.min(cruise,Math.max(60,cruise*.5)):!live?Math.min(cruise,Math.max(60,cruise*.6)):cruise;
    if(dd<260&&slow<cruise)cap=Math.min(cap,Math.sqrt(slow*slow+2*200*dd));
    if(live&&!inside&&dd<260){const light=phase[nd.axis];if(light!=='green'){const stop=dd-(STOP_LINE-CORNER)-c.half;const committed=light==='amber'?stop<v*v/520:stop<4&&v>30;if(!committed&&stop>-6&&stop<gap){gap=stop;waitOn=-1;byPlayer=false}}}}
   const target=Math.min(cap,gap<=6?0:Math.sqrt(2*220*(gap-6)));
   c.speed=hard?0:v<target?Math.min(target,v+90*dt):Math.max(target,v-460*dt);
   c.progress=(c.progress+c.speed*dt)%R.len;
   if(byPlayer&&c.speed<5){c.wait=(c.wait||0)+dt;if(c.wait>1.5&&time-(c.honkAt??-99)>6&&time-(this.honkAt??-99)>2.5){c.honkAt=time;this.honkAt=time;this.onHonk?.()}}else c.wait=0;
   c.waitOn=c.speed<1?waitOn:-1;
  }
  // break the rare gridlock (a cycle of cars each waiting on the next): the lowest-numbered car goes first
  for(let i=0;i<T.length;i++){let j=T[i].waitOn,min=i,steps=0;while(j>=0&&j!==i&&steps++<T.length){min=Math.min(min,j);j=T[j].waitOn}if(j===i&&min===i){T[i].ignore=T[i].waitOn;T[i].ignoreUntil=time+1.5}}
 }
 render(){
  if(this.staticDirty)this.drawStatic();
  const c=this.ctx,now=performance.now();c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,this.width,this.height);
  c.save();c.translate(this.width/2,this.height/2);c.scale(this.zoom,this.zoom);c.translate(-this.camera.x,-this.camera.y);c.drawImage(this.surface,0,0,WORLD.width,WORLD.height);
  const isVisible=(x,y,m=80)=>Math.abs(x-this.camera.x)<this.width/this.zoom/2+m&&Math.abs(y-this.camera.y)<this.height/this.zoom/2+m,reduced=this.config.reducedMotion,t=this.time;
  // the bay beyond the static bitmap (it ends at WORLD.width): water, a few wave lines, then the bay's features
  const vw=this.width/this.zoom/2,vh=this.height/this.zoom/2,wx0=Math.max(WORLD.width,this.camera.x-vw-20),wx1=Math.min(MAP_AREA.width+400,this.camera.x+vw+20);
  if(wx1>wx0){c.fillStyle='#163c49';c.fillRect(wx0,-400,wx1-wx0,WORLD.height+800);c.strokeStyle='#64c5ce30';c.lineWidth=2;c.beginPath();
   for(let y=Math.max(20,Math.floor((this.camera.y-vh)/34)*34+20);y<Math.min(WORLD.height,this.camera.y+vh+34);y+=34)for(let x=Math.floor(wx0/16)*16;x<=wx1;x+=16){const py=y+Math.sin(x/18+y)*3;x<wx0+16?c.moveTo(x,py):c.lineTo(x,py)}c.stroke()}
  if(this.camera.x+vw>SEA_X-100)this.drawBay(c,1,false);
  const m=this.mission;
  if(m?.deliver)for(const z of DOORSTEPS){if(!isVisible(z.x,z.y))continue;c.strokeStyle='#ffc46a';c.lineWidth=3;c.beginPath();c.arc(z.x,z.y,16,0,7);c.stroke();ink(c,z.symbol,z.x,z.y+4,11,'#ffc46a','center',900)}
  if(m?.gate){const g=m.gate;for(const [side,off] of [['a',-30],['b',30]]){const x=g.axis==='x'?g.x:g.x+off,y=g.axis==='x'?g.y+off:g.y,wid=g.axis==='x'?8:56,hei=g.axis==='x'?56:8;c.fillStyle=side==='a'?'#14324a':'#3b1f4a';c.fillRect(x-wid/2,y-hei/2,wid,hei);c.strokeStyle='#ffcc33';c.lineWidth=2;c.strokeRect(x-wid/2,y-hei/2,wid,hei);
   const text=(side==='a'?'A · ':'B · ')+(g[side]||''),tw=Math.max(60,text.length*7);c.fillStyle='#102b35ee';rounded(c,x-tw/2,y-(g.axis==='x'?44:20),tw,20,5);c.fill();ink(c,text,x,y-(g.axis==='x'?30:6),11,'#ffe08a','center',800)}}
  for(const k of this.liveMarkers()){if(!isVisible(k.x,k.y,120))continue;const pulse=reduced?1:1+Math.sin(t*3)*.06;c.strokeStyle=k.color;c.lineWidth=k.kind==='pickup'?5:3;c.beginPath();c.arc(k.x,k.y,(k.kind==='pickup'?k.r*.7:28)*pulse,0,7);c.stroke();
   if(k.kind==='site'){c.globalAlpha=.18;c.fillStyle=k.color;c.fill();c.globalAlpha=1}
   if(k.label){const tw=Math.max(70,k.label.length*7);c.fillStyle='#102b35ee';rounded(c,k.x-tw/2,k.y-62,tw,22,6);c.fill();c.fillStyle=k.color;c.fillRect(k.x-tw/2,k.y-62,4,22);ink(c,k.label,k.x+2,k.y-46,11,'#edf5ed','center',800)}}
  for(const s of this.secretPoints||[]){if(this.discovered.has(s.id)||!isVisible(s.x,s.y))continue;c.fillStyle='#e9c24f';c.strokeStyle='#5a4300';c.lineWidth=2;c.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6;c.lineTo(s.x+Math.cos(a)*12,s.y+Math.sin(a)*12)}c.closePath();c.fill();c.stroke();ink(c,s.symbol||'?',s.x,s.y+4,s.symbol?.length>1?9:11,'#3a2c05','center',800)}
  for(const P of PARKED_SPOTS){if(P.id==='cs55'&&!(this.config.completed||[]).includes('u1'))continue;if(isVisible(P.x,P.y))this.drawCar(c,P.x,P.y,P.angle,P.paint)}
  for(const tr of this.traffic){const {x,y,angle}=Number.isFinite(tr.x)?tr:this.trafficPosition(tr.progress,tr.route||0);if(isVisible(x,y))this.drawCar(c,x,y,angle,tr.color||'#a9b5ab')}
  for(const pd of this.pedestrians){let {x,y,angle:ang}=pedestrianAt(pd.seed,t);const d=dist({x,y},this.player);if(d<68){x+=(x-this.player.x)/(d||1)*(68-d);y+=(y-this.player.y)/(d||1)*(68-d)}if(isVisible(x,y)&&!circleCollides(x,y,7))this.drawPerson(c,x,y,ang,pd.color)}
  const skin='#1b1f24',pl=this.player,sailing=aboard(pl),lb=this.boat||berth(),boatNear=this.boatNearby();
  if(!sailing&&isVisible(lb.x,lb.y))this.drawLaunch(c,lb.x,lb.y,lb.angle);
  if(boatNear){const recall=dist(pl,lb)>=120&&dist(pl,LAUNCH_BOARD)<90&&dist(lb,LAUNCH_BERTH)>200,at=recall?LAUNCH_BOARD:lb,text=recall?'E · CALL LAUNCH':'E · BOARD LAUNCH',tw=text.length*7+14;
   c.fillStyle='#102c34e6';rounded(c,at.x-tw/2,at.y-50,tw,23,5);c.fill();ink(c,text,at.x,at.y-34,10,'#e8f4ec','center',700)}
  if(!pl.inVehicle||sailing){this.drawCar(c,this.car.x,this.car.y,this.car.angle,skin,true);if(!pl.inVehicle&&!boatNear&&dist(pl,this.car)<100){c.fillStyle='#102c34e6';rounded(c,this.car.x-41,this.car.y-45,82,23,5);c.fill();ink(c,'E · DRIVE',this.car.x,this.car.y-29,10,'#e8f4ec','center',700)}}
  if(sailing){this.drawLaunch(c,pl.x,pl.y,pl.angle,pl.speed);if(this.canDock()){c.fillStyle='#102c34e6';rounded(c,pl.x-50,pl.y-58,100,23,5);c.fill();ink(c,'E · STEP OFF',pl.x,pl.y-42,10,'#e8f4ec','center',700)}}
  else if(pl.inVehicle)this.drawCar(c,pl.x,pl.y,pl.angle,skin,true);else this.drawPerson(c,pl.x,pl.y,pl.angle,'#73dbc3',true);
  for(const s of stations){if(!isVisible(s.x,s.y))continue;const done=(this.config.completed||[]).includes(s.id),active=this.config.activeMission===s.id,near=dist(s,this.player)<115;
   const radius=active?27:18;c.strokeStyle=done?'#86b9a7':s.color;c.lineWidth=active?3:1.5;c.setLineDash(done?[]:[5,6]);c.beginPath();c.ellipse(s.x,s.y,radius,radius*.55,0,0,Math.PI*2);c.stroke();c.setLineDash([]);
   const bob=reduced?0:Math.sin(t*2+s.x)*3;c.fillStyle='#102b35ee';rounded(c,s.x-18,s.y-64+bob,36,29,8);c.fill();c.strokeStyle=active?s.color:'#87aaa655';c.stroke();ink(c,done?'✓':s.code,s.x,s.y-44+bob,13,s.color,'center',800);
   if(active||near){const text=near?'F · TALK':s.name;const width=Math.max(98,text.length*6.7);c.fillStyle='#102b35ed';rounded(c,s.x-width/2,s.y+30,width,24,6);c.fill();ink(c,text,s.x,s.y+46,11,'#edf5ed','center',700)}}
  if(this.wp)this.pin(c,this.wp.x,this.wp.y,2);
  // particle bursts
  this.fx=(this.fx||[]).filter(f=>now-f.t0<1600);for(const f of this.fx){const age=(now-f.t0)/1000,cols=FX_COLORS[f.kind],r=seedRandom(Math.floor(f.seed));
   for(let i=0;i<22;i++){const a=r()*Math.PI*2,sp=30+r()*60,up=f.kind==='steam'||f.kind==='fizz'?-40:f.kind==='frost'?10:-10;c.globalAlpha=Math.max(0,1-age/1.6);c.fillStyle=cols[i%cols.length];
    c.beginPath();c.arc(f.x+Math.cos(a)*sp*age,f.y+Math.sin(a)*sp*age*.6+up*age+(f.kind==='confetti'?40*age*age:0),f.kind==='steam'?5+age*6:3,0,7);c.fill()}c.globalAlpha=1}
  if(this.time-this.bumpAt<.4&&!reduced){c.strokeStyle='#f5ca7a';c.lineWidth=2;for(let i=0;i<7;i++){const a=i*Math.PI*2/7,r=22+(this.time-this.bumpAt)*40;c.beginPath();c.moveTo(this.player.x+Math.cos(a)*r,this.player.y+Math.sin(a)*r);c.lineTo(this.player.x+Math.cos(a)*(r+7),this.player.y+Math.sin(a)*(r+7));c.stroke()}}
  c.restore();
  const vignette=c.createRadialGradient(this.width/2,this.height/2,this.width*.2,this.width/2,this.height/2,Math.max(this.width,this.height)*.72);vignette.addColorStop(0,'#071a2500');vignette.addColorStop(1,'#071a2545');c.fillStyle=vignette;c.fillRect(0,0,this.width,this.height);
  // off-screen objective arrow
  const target=this.activeTarget();if(target&&!this.cine){const sx=(target.x-this.camera.x)*this.zoom+this.width/2,sy=(target.y-this.camera.y)*this.zoom+this.height/2;if(sx<35||sx>this.width-35||sy<120||sy>this.height-80){const x=clamp(sx,30,this.width-30),y=clamp(sy,120,this.height-110),a=Math.atan2(sy-y,sx-x);c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#ffd08b';c.beginPath();c.moveTo(12,0);c.lineTo(-8,-8);c.lineTo(-4,0);c.lineTo(-8,8);c.closePath();c.fill();c.restore()}}
 }
 destroy(){this.destroyed=true;cancelAnimationFrame(this.frame);window.removeEventListener('resize',this.resizeHandler)}
}
