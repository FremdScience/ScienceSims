/** Isotope Bay (PTA II) — real-time 3D city. Original procedural art. Layout comes from city.js; physics, traffic,
 * the mission-scene rules, the radar and the full map are shared with the tested 2D fallback (world.js).
 * World API (see DESIGN.md): the PTA I methods plus updateConfig({scene}), cinematic()/endCinematic() and effect(). */
import {driveStep,cameraSafePosition,CAR_PERF} from './driving.js?v=2.0.0';
import {snapToRoad} from './navigation.js?v=2.0.0';
import {ELEMENTS} from './elements.js?v=2.0.0';
import * as THREE from './vendor/three.module.js';
import {WORLD,ROAD_X,ROAD_Y,ROAD_HALF,BOUNDS,BEACH,SEA_X,MARINA,DISTRICTS,districtAt,stations,START,buildings,circleCollides,PARKED_SPOTS,ELEMENT_COINS,pedestrianAt,
  FOUNTAIN,LIGHTHOUSE,BAY_BOATS,LAUNCH_BERTH,LAUNCH_BOARD,WATER_SITES,waterClearance} from './city.js?v=2.0.0';
import {CityWorld as FlatWorld,moveWithCollisions,collisionKeep,signalPhase,DOORSTEPS,STREET_NAMES,CONTACTS,openLots,OCEAN_DRIVE} from './world.js?v=2.0.0';
import {FLOOR,GROUND,BAY,CURB,rng,canvasTexture,mergeGeometries,tint,Batch,facadeBox,splitBox,asphaltTexture,paverTexture,grassTexture,roofTexture,chevronTexture,sandTexture,plankTexture,
  STYLES,facadeMaterials,storefrontMaterial,textAtlas,signQuad,makeVehicle,compactGroup,palmGeometries,treeGeometries,
  CITY_LIGHTS,vehicleLights,compactDriven,Blobs,Fleet,SkidMarks,VEHICLES,buildLaunch,buoyGeometry,Puffs,LAUNCH_SPEC} from './assets3d.js?v=2.0.0';
import {makeHuman,poseHuman,poseHelm,Crowd,SKIN,HAIR,SHIRTS,PANTS} from './people3d.js?v=2.0.0';
import {sampleDay,litFraction,TIME_MODES,DAY_START,HOURS_PER_SECOND} from './daylight.js?v=2.0.0';
export {WORLD,stations,buildings,circleCollides,moveWithCollisions,ELEMENT_COINS,PARKED_SPOTS,DOORSTEPS};
export const DROP_ZONES=DOORSTEPS;

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Visual-only background city: the street grid continues beyond the west, north and south edges of play.
const DX=ROAD_X[1]-ROAD_X[0],DY=ROAD_Y[1]-ROAD_Y[0];
const RX_ALL=[ROAD_X[0]-3*DX,ROAD_X[0]-2*DX,ROAD_X[0]-DX,...ROAD_X];
const RY_ALL=[ROAD_Y[0]-2*DY,ROAD_Y[0]-DY,...ROAD_Y,ROAD_Y.at(-1)+DY,ROAD_Y.at(-1)+2*DY];
const EXT={minX:RX_ALL[0]-480,maxX:SEA_X,minY:RY_ALL[0]-480,maxY:RY_ALL.at(-1)+480};
const CX=WORLD.width/2,CZ=WORLD.height/2;
const BEACH_Y=1.1,BOARD_Y=3.4,WALL_Y=CURB+3;
const SUN=new THREE.Vector3(.78,.5,.36).normalize();
// Colour grade inside the existing tone-mapping step (no post-processing pass). Must run before any shader compiles.
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { vec3 c=NeutralToneMapping( color ); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,1.12),0.);'+
  ' c=mix(c*vec3(.95,1.,1.05),c*vec3(1.05,1.,.93),smoothstep(.15,.75,l)); return clamp(pow(c,vec3(.97)),0.,1.); }');
function glowTexture(size=64,inner=.18){return canvasTexture(size,size,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(inner,'rgba(255,255,255,.55)');g.addColorStop(.5,'rgba(255,255,255,.14)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)},{srgb:false})}
const hash01=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const LENS_DAY=new THREE.Color('#cfcabb'),LENS_ON=new THREE.Color('#ffe2b0').multiplyScalar(1.6),LENS_OFF=new THREE.Color('#3b3d42'),LAMP_WARM=new THREE.Color('#ffb466');
/** Speed shown in the HUD: world units/s → km/h at the visual scale (15 units ≈ 1 m). */
export const toKmh=speed=>Math.round(Math.abs(speed)/15*3.6);
/** The starting fleet car: a black sports sedan, the Carbon C6 (carbon: element 6, black as graphite). */
export const FLEET_SPEC={id:'fleet',type:'c6',paint:'#0c0e11',stripe:'#14a38f'};
/** Hidden reward car (the last PARKED_SPOT): unlocked by finishing Unit 1. */
export const CS55_SPEC={id:'cs55',type:'cs55',paint:'#1f87e8',stripe:'#ffffff'};
export const CS55_UNLOCK='u1';
export const cs55Unlocked=completed=>Array.isArray(completed)&&completed.includes(CS55_UNLOCK);
const CAR_DIMS={compact:[58,27],sedan:[68,28],suv:[70,30],van:[76,31],c6:[70,28.6],cs55:[64,30]};
/** Axis-aligned box around a parked car (rotated footprint), for collisions. */
export function carBox(c){const [L,W]=CAR_DIMS[c.spec?.type||c.type]||[64,28],ca=Math.abs(Math.cos(c.angle||0)),sa=Math.abs(Math.sin(c.angle||0)),hw=(L*ca+W*sa)/2,hh=(L*sa+W*ca)/2;return {x:c.x-hw,y:c.y-hh,w:hw*2,h:hh*2}}
export const QUALITY={high:{dpr:1.6,shadow:2048,shadows:true},balanced:{dpr:1.3,shadow:1024,shadows:true},low:{dpr:1,shadow:0,shadows:false}};
/** Decorative boats (pure, no WebGL): moored along both sides of every pier, minus any within 120 of the launch berth,
 * plus the offshore BAY_BOATS (they drift ±30 along x). z is the city y. */
export function decorBoats(){const list=[],br=rng(515),hulls=['#f2f2ee','#ffffff','#1f4e79','#b5322d','#2e6b4f','#f2c14e'];
  for(const m of MARINA)for(let x=m.x+40;x<m.x+m.len-20;x+=52)for(const side of [-1,1]){if(br()<.3)continue;const len=40+br()*26;list.push({x:x+br()*8,z:m.y+side*(13+len*.11+4),len,yaw:(br()-.5)*.08,kind:br()<.45?'sail':'motor',color:hulls[Math.floor(br()*hulls.length)]})}
  for(const b of BAY_BOATS)list.push({x:b.x,z:b.y,len:b.len,yaw:br()*6.28,kind:b.kind,color:'#f2f2ee',drift:!!b.drift});
  return list.filter(q=>q.drift||Math.hypot(q.x-LAUNCH_BERTH.x,q.z-LAUNCH_BERTH.y)>=120)}
/** Gate layout (pure): half-width w (gate.w, default 62), where each half's sign sits, and the facing. Land arches stay 30
 * off the centre; a water (buoy) gate puts each pontoon arch at the middle of its half. axis 'x': a = north; 'y': a = west. */
export function gateLayout(g){const water=!!g?.water||g?.x>SEA_X,w=Number(g?.w)>0?+g.w:62,off=water?w/2:30,ew=g?.axis==='x';
  return {water,w,off,yaw:ew?0:Math.PI/2,a:{x:ew?g.x:g.x-off,z:ew?g.y-off:g.y},b:{x:ew?g.x:g.x+off,z:ew?g.y+off:g.y}}}
/** Ground height: roads sit slightly below the sidewalks; the beach a little lower; the boardwalk a step up. */
export function groundHeight(x,z){if(x>SEA_X)return 0;
 if(x>=BEACH.x0)return x>=BEACH.boardwalk[0]&&x<=BEACH.boardwalk[1]?BOARD_Y:x>BEACH.x1?WALL_Y:BEACH_Y;
 for(const r of RX_ALL)if(Math.abs(x-r)<ROAD_HALF)return .25;if(x<OCEAN_DRIVE+ROAD_HALF)for(const r of RY_ALL)if(Math.abs(z-r)<ROAD_HALF)return .25;return CURB}
/** Floors used for a gameplay building (city.js gives floors; tall enough to read as a real downtown). */
export const floorsFor=b=>clamp(Math.round(b.floors||b.height/3.2||6),3,24);
export const buildingHeight=b=>GROUND+(floorsFor(b)-1)*FLOOR;
/** Contact figure (sidewalk beside each station), from world.js. */
export {CONTACTS};

function skyMaterial(sun=SUN){return new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uSun:{value:sun},uTop:{value:new THREE.Color('#3f7fc4')},uHorizon:{value:new THREE.Color('#f1d2a8')},uMid:{value:new THREE.Color('#9cc5e6')},uGround:{value:new THREE.Color('#8a9a9a')},uFog:{value:new THREE.Color('#d8d2c2')},uNight:{value:0}},
  vertexShader:'varying vec3 vDir;void main(){vDir=normalize((modelMatrix*vec4(position,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 uSun,uTop,uHorizon,uMid,uGround,uFog;uniform float uNight;varying vec3 vDir;
  float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  void main(){vec3 d=normalize(vDir);float h=d.y;vec3 col=mix(uHorizon,uMid,smoothstep(0.,.18,h));col=mix(col,uTop,smoothstep(.15,.85,h));
   col=mix(col,uGround,smoothstep(0.,-.08,h));float s=max(dot(d,uSun),0.),day=1.-uNight;
   col+=(vec3(1.,.72,.42)*pow(s,6.)*.35+vec3(1.,.85,.6)*pow(s,64.)*.5)*day+vec3(1.,.95,.85)*smoothstep(.9993,.9997,s)*6.*day;
   col+=uNight*(vec3(.55,.65,.9)*pow(s,48.)*.22+vec3(.92,.95,1.)*smoothstep(.99955,.9998,s)*2.4);
   col+=vec3(.9,.93,1.)*step(.9975,hs(floor(d*420.)))*uNight*smoothstep(.04,.3,h)*(.5+.5*hs(floor(d*420.)+7.));
   col=mix(col,uFog,1.-smoothstep(-.02,.10,h));
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})}
function waterMaterial(sun=SUN){const m=new THREE.ShaderMaterial({fog:true,
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uTime:{value:0},uSun:{value:SUN},uDeep:{value:new THREE.Color('#0a3550')},uShallow:{value:new THREE.Color('#16808f')},uSky:{value:new THREE.Color('#a9cfe8')},uSunCol:{value:new THREE.Color('#ffe2b0')}}]),
  vertexShader:`varying vec3 vW;
  #include <fog_pars_vertex>
  void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
  }`,
  fragmentShader:`uniform float uTime;uniform vec3 uSun,uDeep,uShallow,uSky,uSunCol;varying vec3 vW;
  #include <fog_pars_fragment>
  float h(vec2 p){return sin(p.x*.021+uTime*1.2)*.6+sin(p.y*.017-uTime*1.)*.6+sin((p.x+p.y)*.043+uTime*1.8)*.3+sin((p.x-p.y*.7)*.09+uTime*2.5)*.16+sin((p.x*.8+p.y)*.21-uTime*3.)*.07;}
  void main(){vec2 p=vW.xz;float e=1.5;float hx=h(p+vec2(e,0.))-h(p-vec2(e,0.));float hz=h(p+vec2(0.,e))-h(p-vec2(0.,e));
   vec3 n=normalize(vec3(-hx*.8,2.*e,-hz*.8));vec3 v=normalize(cameraPosition-vW);float fres=pow(1.-max(dot(n,v),0.),4.);
   float off=vW.x-${SEA_X.toFixed(1)};
   vec3 col=mix(uDeep,uShallow,clamp(1.-off/900.,0.,1.)*.55);col=mix(col,uSky,.05+.55*fres);
   vec3 r=reflect(-v,n);float s=max(dot(r,uSun),0.);col+=uSunCol*(pow(s,220.)*3.5+pow(s,20.)*.18);
   float foam=smoothstep(26.,0.,off)*(.55+.45*sin(vW.z*.07+uTime*2.2));col=mix(col,vec3(.93,.95,.95),foam*.45);
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   #include <fog_fragment>
  }`});m.uniforms.uSun.value=sun;return m}
function beamMaterial(color){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,toneMapped:false,
  uniforms:{uColor:{value:new THREE.Color(color)},uOpacity:{value:.6}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 uColor;uniform float uOpacity;varying vec2 vUv;void main(){float a=pow(1.-vUv.y,1.7)*uOpacity*(.75+.25*sin(vUv.x*62.83));gl_FragColor=vec4(uColor*a,a);\n#include <colorspace_fragment>\n}'})}
/** Floating screen-space label with a colour tab; text shrinks to fit (labels up to ~24 characters stay readable). */
function spriteLabel(text,color='#ffffff',bg='rgba(12,22,28,.82)',width=320){const tex=canvasTexture(512,96,(c,w,h)=>{c.fillStyle=bg;c.beginPath();c.roundRect(4,8,w-8,h-16,14);c.fill();c.fillStyle=color;c.fillRect(4,8,10,h-16);
  let size=40;c.font=`800 ${size}px system-ui,-apple-system,sans-serif`;while(c.measureText(text).width>w-56&&size>22){size-=2;c.font=`800 ${size}px system-ui,-apple-system,sans-serif`}
  c.fillStyle='#ffffff';c.textAlign='center';c.textBaseline='middle';c.fillText(text,w/2+6,h/2+2,w-40)});
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true,sizeAttenuation:false,fog:false,toneMapped:false}));s.scale.set(width/1000,width/1000*96/512,1);s.renderOrder=10;return s}
function iconTexture(code,color,done){return canvasTexture(128,128,(c,w,h)=>{c.fillStyle='rgba(10,18,24,.88)';c.beginPath();c.roundRect(10,10,108,108,22);c.fill();c.lineWidth=7;c.strokeStyle=color;c.stroke();
  c.fillStyle=color;c.font='900 54px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(done?'✓':code,64,68)})}
/** Flat ground quad with world-space UVs (u along x, v along z, one tile per `uv` units). */
const quad=(x0,z0,x1,z1,y,uv=40)=>{const g=new THREE.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,y,(z0+z1)/2);const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/uv,-p.getZ(i)/uv);return g};
const FX_KINDS={
  fizz:{n:60,colors:['#e9fbff','#9fe7ff','#ffffff'],up:[25,70],side:10,g:-14,life:[1,1.8],size:[3,5],spread:10,alpha:.9},
  steam:{n:46,colors:['#ffffff','#eef3f5','#dfe7ea'],up:[16,36],side:12,g:-5,life:[1.8,2.8],size:[10,16],spread:12,alpha:.45,grow:1.4},
  frost:{n:70,colors:['#d8f3ff','#a8dcff','#ffffff'],up:[10,45],side:55,g:30,life:[1.1,1.6],size:[3,4.5],spread:8,alpha:1,twinkle:1},
  sparkle:{n:60,colors:['#ffe27a','#fff6c8','#ffc93c'],up:[30,90],side:60,g:45,life:[1,1.5],size:[3.5,5],spread:6,alpha:1,twinkle:1},
  confetti:{n:110,colors:['#ff5f7a','#ffd84a','#6ee7cf','#7cc4ff','#bcacf4','#ff9a6a'],up:[90,170],side:55,g:150,life:[2,2.8],size:[4.5,6.5],spread:10,alpha:1}};

export class CityWorld extends FlatWorld{
  constructor(canvas,minimap,callbacks={}){
    // A tiny scratch canvas lets the shared engine initialise without claiming the WebGL surface.
    const scratch=document.createElement('canvas');scratch.width=scratch.height=1;scratch.getBoundingClientRect=()=>canvas.getBoundingClientRect();
    super(scratch,minimap,callbacks);
    this.flatCanvas=scratch;this.canvas=canvas;
    this.viewMode='chase';this.cameraYaw=START.player.angle;this.cameraPitch=.22;this.orbitOffset=0;this.pitchOffset=0;
    this.touchMode=window.matchMedia?.('(pointer:coarse)').matches||false;this.frameDelta=1/60;this.stick={x:0,y:0};
    this.lastLookAt=0;this.wheelPhase=0;this.walkPhase=0;this.carYaw=null;
    this.avatarY=CURB;this.carY=.25;this.clockLast=performance.now();this.lastRender=0;this.radarAt=0;
    this.quality=this.touchMode?'balanced':'high';this.fpsWindow={t:0,n:0,low:0};
    this.timeMode='auto';this.dayHour=DAY_START;this.sunDir=SUN.clone();this.night=0;this.dayAt=-1;this.litTarget=litFraction(0);this.nightMats=[];this.signalsLive=true;
    try{this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',stencil:false})}catch(error){super.destroy();throw error}
    const r=this.renderer;r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.CustomToneMapping;r.toneMappingExposure=1;
    r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene=new THREE.Scene();this.scene.fog=new THREE.Fog('#d8d2c2',900,7800);
    this.viewCamera=new THREE.PerspectiveCamera(60,1,3,16000);this.viewCamera.position.set(START.player.x,60,START.player.y+90);
    this.disposables=[];this.markerGroups=new Map();
    this.buildEnvironment();this.buildGround();this.buildBeach();this.buildBuildings();this.buildWater();this.buildHarbor();this.buildProps();
    this.buildMarkers();this.buildSceneLayer();this.buildFountains();this.buildDoorsteps();this.buildSecrets();this.buildVehicles();this.buildPeople();this.buildRouteLine();this.buildEffects();this.buildNightLights();this.skids=new SkidMarks(this.scene);
    this.applyQuality(this.quality);this.applyDay(this.dayHour);
    this.tmpM4=new THREE.Matrix4();this.lookTarget=new THREE.Vector3();this.desiredCamera=new THREE.Vector3();this.camTarget=new THREE.Vector3();this.tmp=new THREE.Vector3();
    this.cameraObstacles=buildings.map(b=>({x:b.x,y:b.y,w:b.w,h:b.h,height:(buildingHeight(b)+CURB)/3.1}));
    this.drag=null;
    this.pointerDown=e=>{if(e.button!==0&&e.pointerType==='mouse')return;if(this.config.paused||this.drag)return;this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};try{canvas.setPointerCapture(e.pointerId)}catch{}};
    this.pointerMove=e=>{if(!this.drag||this.drag.id!==e.pointerId||this.config.paused)return;this.drag.moved||=Math.hypot(e.clientX-this.drag.startX,e.clientY-this.drag.startY)>8;if(!this.drag.moved)return;
      this.lastLookAt=this.time;const k=.0055*(this.config.cameraSensitivity||1),dx=(e.clientX-this.drag.x)*k,dy=(e.clientY-this.drag.y)*k;this.drag.x=e.clientX;this.drag.y=e.clientY;
      if(this.player.inVehicle)this.orbitOffset=wrap(this.orbitOffset+dx);else this.cameraYaw=wrap(this.cameraYaw+dx);this.pitchOffset=clamp(this.pitchOffset+dy*.8,-.26,.7)};
    this.pointerUp=e=>{if(this.drag?.id!==e.pointerId)return;const tap=!this.drag.moved&&e.type==='pointerup';this.drag=null;if(tap)this.tapWorld(e)};
    canvas.addEventListener('pointerdown',this.pointerDown);canvas.addEventListener('pointermove',this.pointerMove);
    for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,this.pointerUp);
    this.contextLost=e=>{e.preventDefault();this.updateConfig({paused:true});this.onContextLost?.()};canvas.addEventListener('webglcontextlost',this.contextLost);
    this.resize();this.snapCamera=true;
    // compile the night-only effects up front too, so dusk never stalls on a shader compile
    const nightFx=[this.pools,this.coronas,this.carGlow,this.beams,this.fxPoints],shown=nightFx.map(o=>o.visible);nightFx.forEach(o=>o.visible=true);
    try{r.compile(this.scene,this.viewCamera)}catch{}nightFx.forEach((o,i)=>o.visible=shown[i]);
  }
  drawStatic(){/* 3D mode: the 2D overview bitmap is never needed. */}
  resize(){
    if(!this.renderer){const rect=this.canvas?.getBoundingClientRect?.();this.width=rect?.width||window.innerWidth;this.height=rect?.height||window.innerHeight;this.dpr=1;this.zoom=1;return}
    const rect=this.canvas.getBoundingClientRect();this.width=rect.width||window.innerWidth;this.height=rect.height||window.innerHeight;
    this.dpr=Math.min(window.devicePixelRatio||1,QUALITY[this.quality].dpr);this.zoom=1;
    this.renderer.setPixelRatio(this.dpr);this.renderer.setSize(this.width,this.height,false);this.viewCamera.aspect=this.width/this.height;this.viewCamera.updateProjectionMatrix();
    if(this.minimap){const m=this.minimap.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2);this.mapWidth=m.width||160;this.mapHeight=m.height||160;this.minimap.width=Math.round(this.mapWidth*d);this.minimap.height=Math.round(this.mapHeight*d);this.mapDpr=d}
    this.lastRender=0;
  }
  applyQuality(name){if(!QUALITY[name])name='balanced';this.quality=name;const q=QUALITY[name];
    const wasEnabled=this.renderer.shadowMap.enabled;this.renderer.shadowMap.enabled=q.shadows;this.sun.castShadow=q.shadows;
    if(q.shadows&&this.sun.shadow.mapSize.x!==q.shadow){this.sun.shadow.mapSize.set(q.shadow,q.shadow);this.sun.shadow.map?.dispose();this.sun.shadow.map=null}
    if(wasEnabled!==q.shadows)this.scene.traverse(o=>{if(o.material)for(const m of [].concat(o.material))m.needsUpdate=true});
    // the shadow frustum follows the player (see render); wider on high (2048 map ≈ .62 units per texel)
    const ext=name==='high'?640:520,sc=this.sun.shadow.camera;sc.left=sc.bottom=-ext;sc.right=sc.top=ext;sc.updateProjectionMatrix();
    if(this.crowd)for(const k in this.crowd.parts)this.crowd.parts[k].mesh.castShadow=name==='high';
    this.trafficFleet?.setShadows(name==='high');if(this.skids)this.skids.mesh.visible=name!=='low';
    if(this.blobs)this.blobs.material.opacity=q.shadows?.32:.6;
    if(this.contactShade)this.contactShade.material.opacity=q.shadows?.8:1;
    this.dayAt=-1;
    if(this.canvas&&this.width)this.resize();return name}
  // ------------------------------------------------------------------ scene construction
  buildEnvironment(){
    const sky=new THREE.Mesh(new THREE.SphereGeometry(12000,32,16),skyMaterial(this.sunDir));sky.frustumCulled=false;sky.renderOrder=-1;this.scene.add(sky);this.sky=sky;
    // image-based reflections from the same procedural sky (no downloaded HDRI)
    const pm=new THREE.PMREMGenerator(this.renderer),envScene=new THREE.Scene();const envSky=new THREE.Mesh(new THREE.SphereGeometry(100,32,16),skyMaterial());envScene.add(envSky);
    const ground=new THREE.Mesh(new THREE.CircleGeometry(100,24),new THREE.MeshBasicMaterial({color:'#6d7468'}));ground.rotation.x=-Math.PI/2;ground.position.y=-2;envScene.add(ground);
    this.envTarget=pm.fromScene(envScene,.02);this.scene.environment=this.envTarget.texture;pm.dispose();envSky.geometry.dispose();ground.geometry.dispose();
    this.scene.environmentIntensity=.7;this.hemi=new THREE.HemisphereLight('#bcd6f0','#6b5f4c',.35);this.scene.add(this.hemi);
    const sun=this.sun=new THREE.DirectionalLight('#ffd6a0',4.2);sun.position.copy(SUN).multiplyScalar(2400);sun.target.position.set(0,0,0);this.scene.add(sun,sun.target);
    const s=sun.shadow;s.camera.left=-520;s.camera.right=520;s.camera.top=520;s.camera.bottom=-520;s.camera.near=10;s.camera.far=5200;s.bias=-.0006;s.normalBias=1.2;s.mapSize.set(1024,1024);s.intensity=.85;
    // clouds: one sprite material, a ring of sprites
    const cloudTex=canvasTexture(256,128,(c,w,h)=>{const r=rng(31);for(let i=0;i<26;i++){const x=40+r()*176,y=50+r()*40,rad=18+r()*30,g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,'rgba(255,250,244,.9)');g.addColorStop(1,'rgba(255,240,230,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}});
    this.cloudMat=new THREE.SpriteMaterial({map:cloudTex,fog:false,transparent:true,depthWrite:false,opacity:.85});
    const cr=rng(77);for(let i=0;i<12;i++){const sp=new THREE.Sprite(this.cloudMat);const a=cr()*Math.PI*2,d=5600+cr()*4200;
      sp.position.set(CX+Math.cos(a)*d,1500+cr()*1300,CZ+Math.sin(a)*d);sp.scale.set(2600+cr()*2200,900+cr()*500,1);this.scene.add(sp)}
    // distant hills (west/north/south) and an open ocean horizon to the east
    const pos=[],R=9800,seg=96,hr=rng(12);let prev=null;
    for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,east=Math.max(0,Math.cos(a));const hgt=(380+hr()*900+Math.sin(a*5)*240)*(1-east*.95);const x=CX+Math.cos(a)*R,z=CZ+Math.sin(a)*R;const cur=[x,z,hgt];
      if(prev)pos.push(prev[0],-5,prev[1],cur[0],-5,cur[1],cur[0],cur[2],cur[1],prev[0],-5,prev[1],cur[0],cur[2],cur[1],prev[0],prev[2],prev[1]);prev=cur}
    const hills=new THREE.BufferGeometry();hills.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));hills.computeVertexNormals();
    this.scene.add(new THREE.Mesh(hills,new THREE.MeshStandardMaterial({color:'#7f9585',roughness:1,side:THREE.DoubleSide})));
    const land=new THREE.Mesh(new THREE.PlaneGeometry(26000,26000),new THREE.MeshStandardMaterial({color:'#748466',roughness:1}));land.rotation.x=-Math.PI/2;land.position.set(SEA_X-13000,-1.2,CZ);this.scene.add(land);
  }
  buildGround(){
    const asphalt=asphaltTexture(),pavers=paverTexture(),grass=grassTexture();
    const aMat=new THREE.MeshStandardMaterial({map:asphalt,roughness:.93,metalness:0}),pMat=new THREE.MeshStandardMaterial({map:pavers,roughness:.88,vertexColors:true}),gMat=new THREE.MeshStandardMaterial({map:grass,roughness:1});
    const white=new THREE.MeshStandardMaterial({color:'#eeeeea',roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    const yellow=new THREE.MeshStandardMaterial({color:'#e8b730',roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    const roads=new Batch(),blocks=new Batch(),marks=new Batch(),H=ROAD_HALF,ROAD_END=OCEAN_DRIVE+H;
    // east–west streets end at Ocean Drive; north–south segments fill the gaps between them
    for(const y of RY_ALL)roads.add(aMat,quad(EXT.minX,y-H,ROAD_END,y+H,.25,120));
    for(const x of RX_ALL){const ys=[EXT.minY,...RY_ALL,EXT.maxY];for(let i=0;i<ys.length-1;i++){const a=i?ys[i]+H:ys[i],b=i<ys.length-2?ys[i+1]-H:ys[i+1];if(b>a)roads.add(aMat,quad(x-H,a,x+H,b,.25,120))}}
    // blocks (plazas + sidewalks) at curb height, lightly tinted by district, with curb faces toward the streets
    const xs=[EXT.minX,...RX_ALL],zs=[EXT.minY,...RY_ALL,EXT.maxY];this.blocks=[];const base=new THREE.Color('#ffffff'),tc=new THREE.Color();
    const curbs=(x0,z0,x1,z1,col)=>{const curb=(w,d,x,z)=>{const g=new THREE.BoxGeometry(w,CURB,d);g.translate(x,CURB/2,z);tint(g,col);blocks.add(pMat,g)};
      curb(x1-x0,.6,(x0+x1)/2,z0+.3);curb(x1-x0,.6,(x0+x1)/2,z1-.3);curb(.6,z1-z0,x0+.3,(z0+z1)/2);curb(.6,z1-z0,x1-.3,(z0+z1)/2)};
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){const x0=i?xs[i]+H:xs[i],x1=xs[i+1]-H,z0=j?zs[j]+H:zs[j],z1=j<zs.length-2?zs[j+1]-H:zs[j+1];if(x1<=x0||z1<=z0)continue;
      this.blocks.push({x0,x1,z0,z1});const cx=(x0+x1)/2,cz=(z0+z1)/2,inPlay=cx>BOUNDS.minX&&cx<BOUNDS.maxX&&cz>BOUNDS.minY&&cz<BOUNDS.maxY;
      const col=inPlay?tc.copy(base).lerp(new THREE.Color(districtAt(cx,cz).color),.13).getHexString():'f2efe8';
      blocks.add(pMat,tint(quad(x0,z0,x1,z1,CURB),'#'+col));curbs(x0,z0,x1,z1,'#'+col)}
    // Ocean Drive's east sidewalk (the promenade edge of the beach)
    blocks.add(pMat,tint(quad(ROAD_END,EXT.minY,BEACH.x0,EXT.maxY,CURB),'#f4efe4'));curbs(ROAD_END,EXT.minY,BEACH.x0,EXT.maxY,'#f4efe4');
    // lane markings, crosswalks and stop lines (right-hand traffic)
    const strip=(mat,x0,z0,x1,z1)=>marks.add(mat,quad(x0,z0,x1,z1,.34,40));
    const segX=(x,a,b)=>{strip(yellow,x-2.4,a,x-.9,b);strip(yellow,x+.9,a,x+2.4,b);strip(white,x-55,a,x-53.6,b);strip(white,x+53.6,a,x+55,b)};
    const segY=(z,a,b)=>{strip(yellow,a,z-2.4,b,z-.9);strip(yellow,a,z+.9,b,z+2.4);strip(white,a,z-55,b,z-53.6);strip(white,a,z+53.6,b,z+55)};
    for(const x of RX_ALL){const ys=[EXT.minY,...RY_ALL,EXT.maxY];for(let i=0;i<ys.length-1;i++){const a=(i?ys[i]+92:ys[i]),b=(i<ys.length-2?ys[i+1]-92:ys[i+1]);if(b>a)segX(x,a,b)}}
    for(const z of RY_ALL){const xs2=[EXT.minX,...RX_ALL];for(let i=0;i<xs2.length-1;i++){const a=(i?xs2[i]+92:xs2[i]),b=xs2[i+1]-92;if(b>a)segY(z,a,b)}}
    for(const x of RX_ALL)for(const z of RY_ALL){const east=x!==OCEAN_DRIVE;
      for(let k=-50;k<=46;k+=12){strip(white,x+k,z-86,x+k+6,z-64);strip(white,x+k,z+64,x+k+6,z+86);strip(white,x-86,z+k,x-64,z+k+6);if(east)strip(white,x+64,z+k,x+86,z+k+6)}
      strip(white,x-56,z-92,x-2,z-89);strip(white,x+2,z+89,x+56,z+92);if(east)strip(white,x+89,z-56,x+92,z-2);strip(white,x-92,z+2,x-89,z+56)}
    // fleet parking bay at the start
    const c=START.car,bay=(x0,z0,x1,z1)=>{strip(white,x0,z0,x1,z0+1.5);strip(white,x0,z1-1.5,x1,z1);strip(white,x0,z0,x0+1.5,z1);strip(white,x1-1.5,z0,x1,z1)};
    const along=Math.abs(Math.cos(c.angle))>.5;if(along)bay(c.x-40,c.y-19,c.x+40,c.y+19);else bay(c.x-19,c.y-40,c.x+19,c.y+40);
    roads.build(this.scene,{cast:false});blocks.build(this.scene,{cast:false});marks.build(this.scene,{cast:false,receive:true});
    // lawns on open ground inside blocks (walkable; parks fill empty lots)
    this.lots=openLots();const lawns=new Batch();for(const r of this.lots)lawns.add(gMat,quad(r.x0,r.y0,r.x1,r.y1,CURB+.12,60));lawns.build(this.scene,{cast:false});
    this.materials={aMat,pMat,gMat,white,yellow};this.disposables.push(asphalt,pavers,grass);
  }
  /** Sand beach, boardwalk, seawall + railing, dune fences at the edges of play, lifeguard towers, umbrellas and towels. */
  buildBeach(){
    const sand=sandTexture(),planks=plankTexture();this.disposables.push(sand,planks);
    const sMat=new THREE.MeshStandardMaterial({map:sand,roughness:1}),deck=new THREE.MeshStandardMaterial({map:planks,roughness:.9}),wood=new THREE.MeshStandardMaterial({color:'#7a5a3c',roughness:.9});
    const con=new THREE.MeshStandardMaterial({color:'#c9c2b0',roughness:.9}),rail=new THREE.MeshStandardMaterial({color:'#e8e8e2',roughness:.5,metalness:.4});
    const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide}),metal=new THREE.MeshStandardMaterial({color:'#9aa3a8',roughness:.4,metalness:.6});
    const b=new Batch(),[w0,w1]=BEACH.boardwalk,L=EXT.maxY-EXT.minY,mid=(EXT.minY+EXT.maxY)/2;
    // sand (a single quad; the beach is a little lower than the sidewalk) with a sloped lip down from the sidewalk
    b.add(sMat,quad(BEACH.x0,EXT.minY,BEACH.x1,EXT.maxY,BEACH_Y,140));
    // boardwalk deck: planks run across the walk (u along x)
    {const g=new THREE.BoxGeometry(w1-w0,BOARD_Y-BEACH_Y+2,L);g.translate((w0+w1)/2,(BOARD_Y+BEACH_Y-2)/2,mid);const sp=splitBox(g);
      const u=sp.top.attributes.uv,p=sp.top.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/60,p.getZ(i)/16*(16/60));b.add(deck,sp.top);b.add(wood,sp.sides)}
    for(let z=EXT.minY+40;z<EXT.maxY;z+=160)for(const x of [w0+1,w1-1])b.box(wood,2,3,2,x,BOARD_Y+1.5,z);   // low edge posts
    // seawall and railing (the east limit of play)
    b.box(con,SEA_X-BEACH.x1,WALL_Y+6,L,(BEACH.x1+SEA_X)/2,(WALL_Y-6)/2,mid);
    // (a gap with two gate posts at LAUNCH_BOARD, where you board the harbor launch)
    const gap=[LAUNCH_BOARD.y-16,LAUNCH_BOARD.y+16];for(let z=EXT.minY;z<EXT.maxY;z+=30)if(z<gap[0]-3||z>gap[1]+3)b.box(rail,1.4,10,1.4,SEA_X-3,WALL_Y+5,z);
    for(const [z0,z1] of [[EXT.minY,gap[0]],[gap[1],EXT.maxY]]){b.box(rail,1.2,1.2,z1-z0,SEA_X-3,WALL_Y+10,(z0+z1)/2);b.box(rail,.8,.8,z1-z0,SEA_X-3,WALL_Y+5,(z0+z1)/2)}
    for(const z of gap)b.box(rail,2.2,13,2.2,SEA_X-3,WALL_Y+6.5,z);
    // dune fences across the sand where play ends (north and south)
    for(const z of [BOUNDS.minY-12,BOUNDS.maxY+12])for(let x=BEACH.x0+6;x<BEACH.x1;x+=9){if(x>w0-4&&x<w1+4)continue;b.box(wood,2.2,10+((x*7)%3),1.6,x,BEACH_Y+5,z)}
    for(const z of [BOUNDS.minY-12,BOUNDS.maxY+12]){b.box(wood,BEACH.x1-BEACH.x0,1.2,1.2,(BEACH.x0+BEACH.x1)/2,BEACH_Y+8,z);b.box(wood,w1-w0,8,3,(w0+w1)/2,BOARD_Y+4,z)}
    // lifeguard towers, east of the boardwalk
    const tower=(x,z)=>{for(const [dx,dz] of [[-9,-9],[9,-9],[-9,9],[9,9]])b.box(wood,2.4,30,2.4,x+dx,BEACH_Y+15,z+dz);
      b.box(paint,24,16,24,x,BEACH_Y+38,z,{color:'#f4f1ea'});b.box(paint,30,2,30,x,BEACH_Y+47,z,{color:'#d8452f'});b.box(paint,26,1.4,26,x,BEACH_Y+30,z,{color:'#d8452f'});
      b.box(paint,1,8,20,x-12.6,BEACH_Y+40,z,{color:'#2b6e8f'});                               // window band facing the street
      for(let k=0;k<7;k++)b.box(wood,10,1,5,x-20-k*3.2,BEACH_Y+28-k*4,z);                      // ramp steps toward the boardwalk
      b.box(metal,.8,26,.8,x+10,BEACH_Y+60,z+10);b.box(paint,.4,6,9,x+10,BEACH_Y+70,z+15,{color:'#ffd84a'})};               // flag
    // the strip of sand in front of the launch's boarding spot stays clear so the camera sees the berth
    const avoidBeach=(x,z,r)=>Math.abs(z-LAUNCH_BOARD.y)<r+110||stations.some(s=>Math.hypot(s.x-x,s.y-z)<r+90)||MARINA.some(m=>Math.abs(m.y-z)<r+40)||PARKED_SPOTS.some(p=>Math.hypot(p.x-x,p.y-z)<r+50);
    this.towers=[];for(let i=0;i<4;i++){let z=BOUNDS.minY+260+i*(BOUNDS.maxY-BOUNDS.minY-520)/3;for(let k=0;k<6&&avoidBeach(BEACH.x1-58,z,40);k++)z+=70;this.towers.push({x:BEACH.x1-58,z});tower(BEACH.x1-58,z)}
    // umbrellas and towels (deterministic scatter between the boardwalk and the seawall)
    const ur=rng(909),cols=['#ff6f61','#ffd84a','#6ee7cf','#7cc4ff','#f4f1ea','#bcacf4','#ff9a6a'];this.umbrellas=[];
    for(let z=BOUNDS.minY+90;z<BOUNDS.maxY-60;z+=74){const x=w1+40+ur()*(BEACH.x1-w1-110),zz=z+ur()*30;if(avoidBeach(x,zz,10)||this.towers.some(t=>Math.hypot(t.x-x,t.z-zz)<60)||ur()<.25)continue;
      const c=cols[Math.floor(ur()*cols.length)],tilt=(ur()-.5)*.25;this.umbrellas.push([x,zz]);
      const canopy=new THREE.ConeGeometry(17,6,10,1,true);canopy.rotateZ(tilt);canopy.translate(x,BEACH_Y+27,zz);tint(canopy,c);b.add(paint,canopy);
      b.box(metal,.8,27,.8,x,BEACH_Y+13.5,zz);
      for(const k of [0,1])if(ur()<.8){const g=new THREE.BoxGeometry(11,.5,22);g.rotateY((ur()-.5)*.8);g.translate(x+(k?-14:14)+ur()*4,BEACH_Y+.3,zz+(ur()-.5)*16);tint(g,cols[Math.floor(ur()*cols.length)]);b.add(paint,g)}}
    // benches along the boardwalk, facing the sea
    for(let z=BOUNDS.minY+140;z<BOUNDS.maxY;z+=320){if(avoidBeach(w1+6,z,10))continue;b.box(wood,5,1.6,26,w1+6,BOARD_Y-1+7,z);b.box(wood,1.4,7,26,w1+8.4,BOARD_Y-1+11,z);b.box(metal,4,6,1.5,w1+6,BOARD_Y-1+3,z-10);b.box(metal,4,6,1.5,w1+6,BOARD_Y-1+3,z+10)}
    b.build(this.scene);
  }
  buildBuildings(){
    const facades=facadeMaterials(1.1),store=storefrontMaterial(),roof=new THREE.MeshStandardMaterial({map:roofTexture(),roughness:.95,color:'#ffffff'});
    const trim=new THREE.MeshStandardMaterial({color:'#e9e4da',roughness:.8}),dark=new THREE.MeshStandardMaterial({color:'#5d6366',roughness:.7,metalness:.2});
    const awningMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide});
    const tints={glass:['#c9dde2','#bcd3e6','#d6e0d8','#c3cbd8'],deco:['#f2b8a2','#9fd8c9','#f6d7a7','#c3b3e3','#a7cbe8','#f4c7d6','#f5e6b8'],brick:['#ffffff','#f1d9cf','#e6d3c6'],concrete:['#ffffff','#e6e1d6','#d9dde0']};
    const awn=['#c0392b','#1f6f8b','#2e8b57','#e67e22','#7d3c98','#f1c40f'];
    const sides=new Batch(),r=rng(2024),props=new Batch(),ur=rng(4242),feet=[];
    const addBuilding=(x,z,w,d,floors,style,color,{storefront=true,parapet=true,detail=true}={})=>{
      const base=CURB;let top=base;feet.push([x,z,w,d]);
      if(storefront){const g=facadeBox(w,GROUND,d,BAY*4,GROUND);g.translate(x+w/2,base+GROUND/2,z+d/2);const sp=splitBox(g);tint(sp.sides,'#ffffff');sides.add(store,sp.sides);sp.top.dispose();top+=GROUND;
        sides.box(trim,w+3,3,d+3,x+w/2,top,z+d/2)}
      const upper=floors-(storefront?1:0),hgt=upper*FLOOR;
      const setback=detail&&floors>=12?10:0;
      const g=facadeBox(w-setback*2,hgt,d-setback*2,BAY*4,FLOOR*4);g.translate(x+w/2,top+hgt/2,z+d/2);
      {const uo=Math.floor(ur()*97),vo=Math.floor(ur()*31),fu=g.attributes.uv;for(let i=0;i<fu.count;i++)fu.setXY(i,fu.getX(i)+uo,fu.getY(i)+vo)} // whole-tile shift: unique lit-window pattern
      const sp=splitBox(g);tint(sp.sides,color);sides.add(facades[style],sp.sides);
      const roofTop=sp.top;const u=roofTop.attributes.uv,rp=roofTop.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,rp.getX(i)/60,rp.getZ(i)/60);sides.add(roof,roofTop);
      if(setback){const ledge=new THREE.BoxGeometry(w,2.5,d);ledge.translate(x+w/2,top+FLOOR*2,z+d/2);sides.add(trim,ledge)}
      const rt=top+hgt,ix=x+setback,iz=z+setback,iw=w-setback*2,id=d-setback*2;
      if(parapet){sides.box(trim,iw,5,2,ix+iw/2,rt+2.5,iz+1);sides.box(trim,iw,5,2,ix+iw/2,rt+2.5,iz+id-1);sides.box(trim,2,5,id,ix+1,rt+2.5,iz+id/2);sides.box(trim,2,5,id,ix+iw-1,rt+2.5,iz+id/2)}
      if(detail){const n=1+Math.floor(r()*3);for(let k=0;k<n;k++)props.box(dark,14+r()*10,8,10+r()*8,ix+20+r()*(iw-40),rt+4,iz+20+r()*(id-40));
        if(style==='brick'&&iw>70){const tank=new THREE.CylinderGeometry(8,8,14,12);tank.translate(ix+iw-22,rt+20,iz+22);props.add(dark,tank);for(const [dx,dz] of [[-5,-5],[5,-5],[-5,5],[5,5]])props.box(dark,1.2,10,1.2,ix+iw-22+dx,rt+5,iz+22+dz)}}
      return rt;
    };
    // gameplay buildings (collision footprints from city.js)
    const names=[...new Set(buildings.map(b=>b.name))],marks=buildings.map(b=>b.mark);
    const nameAtlas=textAtlas(names,{cols:2,slotW:512,slotH:64,draw:(c,t,w,h)=>{c.fillStyle='#1b2226';c.fillRect(0,0,w,h);c.fillStyle='#f4efe2';c.font='800 34px system-ui,-apple-system,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,w/2,h/2+2,w-24)}});
    const tileAtlas=this.tileAtlas=textAtlas(marks,{cols:8,slotW:128,slotH:128,draw:(c,t,w,h,i)=>{const el=ELEMENTS.find(e=>e.symbol===t);const hue=['#1d6f74','#2b5d8a','#7a4f9a','#9a5a2b','#2d7a4f','#8a3b4a'][i%6];
      c.fillStyle=hue;c.fillRect(0,0,w,h);c.strokeStyle='#ffffffcc';c.lineWidth=6;c.strokeRect(6,6,w-12,h-12);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font=`900 ${t.length>2?40:58}px system-ui,sans-serif`;c.fillText(t,w/2,h/2+8);
      if(el){c.font='700 20px system-ui,sans-serif';c.textAlign='left';c.fillText(String(el.number),14,24)}}});
    const signMat=new THREE.MeshStandardMaterial({map:nameAtlas.texture,roughness:.5,emissive:'#ffffff',emissiveMap:nameAtlas.texture,emissiveIntensity:.18});
    const tileMat=this.tileMat=new THREE.MeshStandardMaterial({map:tileAtlas.texture,roughness:.4,emissive:'#ffffff',emissiveMap:tileAtlas.texture,emissiveIntensity:.35});
    const signs=new Batch(),awnings=new Batch();
    const styleFor=i=>['deco','glass','brick','deco','concrete','glass','deco','glass','brick','glass','deco','concrete','glass','brick','concrete','deco','glass','brick','concrete','deco','glass','deco'][i%22];
    this.roofTops=[];
    buildings.forEach((b,i)=>{const style=styleFor(i),pal=tints[style],color=pal[i%pal.length],floors=floorsFor(b);
      const rt=addBuilding(b.x,b.y,b.w,b.h,floors,style,color);this.roofTops.push(rt);
      // street-facing sides get a name sign and an awning
      const facing=[{side:'s',z:b.y+b.h,mid:b.x+b.w/2,len:b.w,road:ROAD_Y.some(y=>y>b.y+b.h&&y-(b.y+b.h)<140)},{side:'n',z:b.y,mid:b.x+b.w/2,len:b.w,road:ROAD_Y.some(y=>y<b.y&&b.y-y<140)},
        {side:'e',x:b.x+b.w,mid:b.y+b.h/2,len:b.h,road:ROAD_X.some(x=>x>b.x+b.w&&x-(b.x+b.w)<140)},{side:'w',x:b.x,mid:b.y+b.h/2,len:b.h,road:ROAD_X.some(x=>x<b.x&&b.x-x<140)}];
      const slot=nameAtlas.uv(names.indexOf(b.name)),sw=Math.min(b.w,b.h,230)*.82,sh=sw/8,y=CURB+GROUND-11,ac=awn[i%awn.length];
      for(const f of facing){if(!f.road)continue;const ry={s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2}[f.side],off=.8;
        const px=f.side==='e'?f.x+off:f.side==='w'?f.x-off:f.mid,pz=f.side==='s'?f.z+off:f.side==='n'?f.z-off:f.mid;signs.add(signMat,signQuad(Math.min(sw,f.len*.8),Math.min(sh,12),px,y,pz,ry,slot));
        const aw=new THREE.BoxGeometry(f.len*.86,1.2,11);aw.rotateX(.32);aw.translate(0,CURB+GROUND-26,5.5);aw.rotateY(ry);aw.translate(f.side==='e'?f.x:f.side==='w'?f.x:f.mid,0,f.side==='s'?f.z:f.side==='n'?f.z:f.mid);tint(aw,ac);awnings.add(awningMat,aw)}
      // rooftop periodic-table tile (navigation landmark; the deliver steps use it), on a frame facing both ways
      const t=tileAtlas.uv(i),cx=b.x+b.w/2,cz=b.y+b.h/2,ts=Math.min(64,b.w*.35,b.h*.35);
      signs.add(tileMat,signQuad(ts,ts,cx,rt+ts/2+8,cz+2.2,0,t));signs.add(tileMat,signQuad(ts,ts,cx,rt+ts/2+8,cz-2.2,Math.PI,t));
      props.box(dark,ts+4,ts+4,4,cx,rt+ts/2+8,cz);props.box(dark,3,8,3,cx-ts/3,rt+4,cz);props.box(dark,3,8,3,cx+ts/3,rt+4,cz);
    });
    // visual-only outer city ring beyond the west, north and south edges of play
    const inPlay=(x0,z0,x1,z1)=>x1>BOUNDS.minX&&x0<BOUNDS.maxX&&z1>BOUNDS.minY&&z0<BOUNDS.maxY;
    for(const blk of this.blocks){if(blk.x1-blk.x0<80||blk.z1-blk.z0<80||blk.x0>=OCEAN_DRIVE)continue;
      let {x0,x1,z0,z1}=blk;if(inPlay(x0,z0,x1,z1)){if(z0<BOUNDS.minY&&z1>BOUNDS.minY)z1=BOUNDS.minY-24;else if(z1>BOUNDS.maxY&&z0<BOUNDS.maxY)z0=BOUNDS.maxY+24;else if(x0<BOUNDS.minX&&x1>BOUNDS.minX)x1=BOUNDS.minX-24;else continue}
      if(x1-x0<70||z1-z0<70)continue;const nx=Math.max(1,Math.round((x1-x0-40)/230)),nz=Math.max(1,Math.round((z1-z0-40)/230)),lw=(x1-x0-40)/nx,ld=(z1-z0-40)/nz;
      const dToPlay=Math.hypot(Math.max(0,BOUNDS.minX-(x0+x1)/2),Math.max(0,(z0+z1)/2-BOUNDS.maxY,BOUNDS.minY-(z0+z1)/2));
      for(let a=0;a<nx;a++)for(let c=0;c<nz;c++){const st=STYLES[Math.floor(r()*4)],pal=tints[st];const fl=Math.round(5+r()*(dToPlay<1500?22:14));
        addBuilding(x0+20+a*lw+6,z0+20+c*ld+6,lw-12,ld-12,fl,st,pal[Math.floor(r()*pal.length)],{storefront:fl<14,parapet:true,detail:r()>.5})}}
    sides.build(this.scene);props.build(this.scene);signs.build(this.scene,{cast:false});awnings.build(this.scene,{cast:true});
    this.disposables.push(nameAtlas.texture,tileAtlas.texture);
    this.buildContactShade(feet);
    for(const m of Object.values(facades))this.nightMats.push([m,0,1.25]);this.nightMats.push([store,0,.42],[signMat,.18,.7],[tileMat,.35,.6]);
  }
  /** Baked contact shading: a soft dark band hugging the base of every wall (one draw call, no AO pass). */
  buildContactShade(feet){const W=16,y=CURB+.06,pos=[],uv=[];
    const tex=canvasTexture(4,64,(c,w,h)=>{const g=c.createLinearGradient(0,h,0,0);g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(.45,'rgba(0,0,0,.14)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h)},{srgb:false});
    const flat=(px,pz)=>groundHeight(px,pz)===CURB;
    for(const [x,z,w,d] of feet){const c=[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
      const cx=x+w/2,cz=z+d/2,out=([px,pz])=>[px+Math.sign(px-cx)*W,pz+Math.sign(pz-cz)*W];
      for(let k=0;k<4;k++){const [ax,az]=c[k],[bx,bz]=c[(k+1)%4],[oax,oaz]=out(c[k]),[obx,obz]=out(c[(k+1)%4]);
        if(!flat((oax+obx)/2,(oaz+obz)/2))continue;
        pos.push(ax,y,az,bx,y,bz,obx,y,obz, ax,y,az,obx,y,obz,oax,y,oaz);uv.push(0,0,1,0,1,1, 0,0,1,1,0,1)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const m=this.contactShade=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,toneMapped:false}));
    m.matrixAutoUpdate=false;m.renderOrder=1;this.scene.add(m);
  }
  /** Ocean, marina piers with moored boats (instanced, gently bobbing), boats offshore and a lighthouse. */
  buildWater(){
    const water=this.water=new THREE.Mesh(new THREE.PlaneGeometry(24000,26000),waterMaterial(this.sunDir));water.rotation.x=-Math.PI/2;water.position.set(SEA_X+12000,-.6,CZ);this.scene.add(water);
    const b=new Batch(),deck=new THREE.MeshStandardMaterial({map:plankTexture(),roughness:.9}),wood=new THREE.MeshStandardMaterial({color:'#6f5238',roughness:.9}),rail=new THREE.MeshStandardMaterial({color:'#e8e8e2',roughness:.5,metalness:.4});
    this.disposables.push(deck.map);
    for(const m of MARINA){const y=CURB+1.2;const top=quad(m.x,m.y-13,m.x+m.len,m.y+13,y,60);const u=top.attributes.uv,p=top.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getZ(i)/60,p.getX(i)/16*(16/60));b.add(deck,top);
      b.box(wood,m.len,3,26,m.x+m.len/2,y-1.5,m.y);for(let x=m.x+20;x<m.x+m.len;x+=40)for(const dz of [-12,12])b.box(wood,3,16,3,x,y-8,m.y+dz);
      for(let x=m.x+30;x<m.x+m.len;x+=60)for(const dz of [-13,13])b.box(rail,2,3,2,x,y+1.5,m.y+dz);                       // cleats
      b.box(wood,24,3,96,m.x+m.len-30,y-1.5,m.y)}
    b.build(this.scene);
    // boats: two kinds, each an instanced set of parts; moored along both sides of every pier, a few sailing offshore
    const hullG=new THREE.CylinderGeometry(60*.18,60*.12,60,10,1);hullG.rotateZ(Math.PI/2);hullG.scale(1,1,.5);hullG.translate(0,3,0);
    const deckG=new THREE.BoxGeometry(27,6,9.6);deckG.translate(-3,8,0);const mastG=new THREE.CylinderGeometry(.6,.6,72,6);mastG.translate(0,36,0);
    const sailG=new THREE.BufferGeometry();sailG.setAttribute('position',new THREE.Float32BufferAttribute([0,9,0,0,69,0,-25,9,0],3));sailG.computeVertexNormals();
    const hull=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.4}),blue=new THREE.MeshStandardMaterial({color:'#1f4e79',roughness:.5}),white=new THREE.MeshStandardMaterial({color:'#f2f2ee',roughness:.4}),sail=new THREE.MeshStandardMaterial({color:'#fbfaf5',roughness:.8,side:THREE.DoubleSide});
    const list=decorBoats();
    const parts=[['sail',hullG,hull,true],['sail',deckG,white,false],['sail',mastG,rail,false],['sail',sailG,sail,false],['motor',hullG,hull,true],['motor',deckG,blue,false]];
    this.boats={list,meshes:parts.map(([kind,geo,mat,colored])=>{const ids=list.filter(q=>q.kind===kind);const im=new THREE.InstancedMesh(geo,mat,Math.max(1,ids.length));im.castShadow=true;im.receiveShadow=false;im.userData={kind,ids,colored};
      if(colored)ids.forEach((q,k)=>im.setColorAt(k,new THREE.Color(q.color)));this.scene.add(im);return im})};
    this.updateBoats(0,true);for(const im of this.boats.meshes)im.computeBoundingSphere();
    // lighthouse on an offshore rock
    const lh=new THREE.Group();const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(120,0),new THREE.MeshStandardMaterial({color:'#6e6a60',roughness:1}));rock.scale.set(1.4,.35,1.1);lh.add(rock);
    const tower=new THREE.Mesh(new THREE.CylinderGeometry(14,20,170,16),new THREE.MeshStandardMaterial({color:'#f4f1ea',roughness:.6}));tower.position.y=110;lh.add(tower);
    const band=new THREE.Mesh(new THREE.CylinderGeometry(15.5,17,26,16),new THREE.MeshStandardMaterial({color:'#b5322d',roughness:.6}));band.position.y=150;lh.add(band);
    const lamp=new THREE.Mesh(new THREE.CylinderGeometry(10,10,16,12),new THREE.MeshStandardMaterial({color:'#fff3c4',emissive:'#ffe7a0',emissiveIntensity:1.2}));lamp.position.y=205;lh.add(lamp);
    lh.position.set(LIGHTHOUSE.x,0,LIGHTHOUSE.y);this.scene.add(lh);
  }
  updateBoats(t,still=false){const B=this.boats;if(!B)return;const o=this.tmpObj2||(this.tmpObj2=new THREE.Object3D());
    for(const im of B.meshes){im.userData.ids.forEach((q,k)=>{const ph=q.x*.01+q.z*.02;o.position.set(q.x+(q.drift&&!still?Math.sin(t*.05+ph)*30:0),still?0:Math.sin(t*.9+ph)*1.2,q.z);o.rotation.set(still?0:Math.sin(t*.7+ph)*.025,q.yaw,0);o.scale.setScalar(q.len/60);o.updateMatrix();im.setMatrixAt(k,o.matrix)});im.instanceMatrix.needsUpdate=true}}
  /** Harbor launch H-1 (moored at this.boat; see updateLaunch), pooled wake / spray / steam puffs, the Steam Barge,
   * the festival buoys and the seawall signs (one atlas, one draw call). */
  buildHarbor(){
    this.launch=buildLaunch();this.launch.rotation.order='YZX';this.scene.add(this.launch);
    // Sealed cargo tank on the aft deck during the return leg.
    this.returnTank=new THREE.Mesh(new THREE.CylinderGeometry(5,5,8,12),new THREE.MeshStandardMaterial({color:'#71cecd',metalness:.35,roughness:.3}));
    this.returnTank.position.set(-26,11,0);this.returnTank.visible=false;this.launch.add(this.returnTank);
    this.launchState={pitch:0,roll:0,yaw:null,speed:0,wakeX:0,wakeY:0,sprayAt:-9,steamAt:-9};
    this.wake=new Puffs(this.scene,120,{life:2.6,grow:2.4,opacity:.55});this.spray=new Puffs(this.scene,48,{life:.8,grow:.6,gravity:90,flat:false,opacity:.8});
    this.steam=new Puffs(this.scene,40,{life:4.2,grow:2.6,gravity:-2,flat:false,color:'#f4f6f7',opacity:.4});this.puffs=[this.wake,this.spray,this.steam];
    const H=WATER_SITES.barge.hull,b=new Batch(),paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:.1});
    // Steam Barge: flat grey hull, deckhouse, two boiler tanks and a red steam stack (top at y 60)
    b.box(paint,H.w,12,H.h,H.x,2,H.y,{color:'#5f666d'});b.box(paint,H.w+2,1.6,H.h+2,H.x,7.4,H.y,{color:'#e2b33c'});b.box(paint,H.w-6,1,H.h-6,H.x,8.4,H.y,{color:'#8b9298'});
    b.box(paint,54,26,40,H.x-52,21,H.y,{color:'#eef0ee'});b.box(paint,58,2,44,H.x-52,35,H.y,{color:'#5f666d'});b.box(paint,50,6,.6,H.x-52,26,H.y+20.2,{color:'#2b6e8f'});b.box(paint,50,6,.6,H.x-52,26,H.y-20.2,{color:'#2b6e8f'});
    for(const dz of [-14,14]){const tank=new THREE.CylinderGeometry(11,11,58,14);tank.rotateZ(Math.PI/2);tank.translate(H.x+52,20,H.y+dz);b.add(paint,tint(tank,'#c9ced2'))}
    {const st=new THREE.CylinderGeometry(7,8.5,52,14);st.translate(H.x+5,34,H.y);b.add(paint,tint(st,'#b5322d'));const top=new THREE.CylinderGeometry(7.3,7.3,6,14);top.translate(H.x+5,57,H.y);b.add(paint,tint(top,'#2c3238'))}
    for(const dz of [-1,1])b.box(paint,H.w-6,.9,.9,H.x,14,H.y+dz*(H.h/2-3),{color:'#e8e8e2'});for(const dx of [-1,1])b.box(paint,.9,.9,H.h-6,H.x+dx*(H.w/2-3),14,H.y,{color:'#e8e8e2'});
    for(let x=H.x-H.w/2+3;x<=H.x+H.w/2-3;x+=19)for(const dz of [-1,1])b.box(paint,.8,6,.8,x,11.4,H.y+dz*(H.h/2-3),{color:'#e8e8e2'});
    for(const dx of [-24,24])b.box(paint,1.4,12,1.4,H.x-52+dx,42,H.y,{color:'#2c3238'});               // sign posts on the deckhouse roof
    this.bargeStack={x:H.x+5,y:61,z:H.y};
    // launch berth: boarding pontoon and bollards at the railing gap (see buildBeach), sign posts on the sand
    const P=LAUNCH_BOARD.y;b.box(paint,26,2,22,SEA_X+13,1,P,{color:'#8a6a4a'});for(const dz of [-9,9])b.box(paint,2.6,4,2.6,SEA_X+22,3.6,P+dz,{color:'#2c3238'});
    const D=WATER_SITES.docks.y,sx=BEACH.x1-10,signs=[{text:'STEAM BARGE',w:64,x:H.x-52,y:46,z:H.y,faces:[0,Math.PI],dz:.9},{text:'THERMAL DOCKS',w:72,x:sx,y:30,z:D,faces:[Math.PI/2,-Math.PI/2],dx:.9},
      {text:'HARBOR LAUNCH H-1 · BOARD HERE',w:84,x:sx,y:30,z:P-52,faces:[Math.PI/2,-Math.PI/2],dx:.9}];
    for(const g of signs.slice(1))for(const dz of [-1,1])b.box(paint,1.8,31,1.8,g.x,BEACH_Y+15.5,g.z+dz*(g.w/2-4),{color:'#2c3238'});
    const atlas=textAtlas(signs.map(g=>g.text),{cols:1,slotW:1024,slotH:160,draw:(c,text,w,h)=>{c.fillStyle='#14324a';c.fillRect(0,0,w,h);c.fillStyle='#14a38f';c.fillRect(0,h-22,w,22);c.strokeStyle='#ffffff';c.lineWidth=8;c.strokeRect(6,6,w-12,h-12);
      c.fillStyle='#ffffff';c.textAlign='center';c.textBaseline='middle';let size=92;c.font=`900 ${size}px system-ui,sans-serif`;while(c.measureText(text).width>w-70&&size>40){size-=4;c.font=`900 ${size}px system-ui,sans-serif`}c.fillText(text,w/2,h/2-6)}});
    const quads=[];signs.forEach((g,i)=>{const h=g.w*160/1024;b.box(paint,g.dx?1.4:g.w+2,h+2,g.dx?g.w+2:1.4,g.x,g.y,g.z,{color:'#f4f1ea'});
      for(const ry of g.faces)quads.push(signQuad(g.w,h,g.x+Math.sin(ry)*.9,g.y,g.z+Math.cos(ry)*.9,ry,atlas.uv(i)))});
    b.build(this.scene,{receive:false});
    const sm=new THREE.MeshStandardMaterial({map:atlas.texture,emissive:'#ffffff',emissiveMap:atlas.texture,emissiveIntensity:.35,roughness:.6});this.signMat=sm;this.disposables.push(atlas.texture);
    this.scene.add(new THREE.Mesh(mergeGeometries(quads),sm));
    // festival buoys: a bobbing ring of red/white buoys around the Festival Buoys site (instanced, one draw call)
    const c=WATER_SITES.buoys,spots=[];for(let k=0;k<14;k++){const a=k/14*Math.PI*2,x=c.x+Math.cos(a)*150,z=c.y+Math.sin(a)*105;if(waterClearance(x,z)>14)spots.push({x,z,ph:k*1.7})}
    const im=new THREE.InstancedMesh(buoyGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5}),Math.max(1,spots.length));im.count=spots.length;im.castShadow=true;im.frustumCulled=false;this.scene.add(im);
    // Festival lights use one instanced mesh, switched on when Energy is cleared.
    this.pierLights=new THREE.InstancedMesh(new THREE.SphereGeometry(2.6,8,6),new THREE.MeshBasicMaterial({color:'#ffda84'}),12);
    for(let i=0;i<12;i++){const z=D+(i-5.5)*10;this.pierLights.setMatrixAt(i,new THREE.Matrix4().makeTranslation(sx+2,25+1.8*Math.cos(i*.7),z))}
    this.scene.add(this.pierLights);
    this.festival={mesh:im,spots};this.updateHarborDecor(0,true)}
  /** Festival buoys bob and sway (no allocations). */
  updateHarborDecor(t,still=false){const F=this.festival;if(!F)return;const o=this.tmpObj3||(this.tmpObj3=new THREE.Object3D());
    for(let k=0;k<F.spots.length;k++){const q=F.spots[k];o.position.set(q.x,still?-.6:-.6+Math.sin(t*1.4+q.ph)*.8,q.z);o.rotation.set(still?0:Math.sin(t*1.1+q.ph)*.08,q.ph,still?0:Math.sin(t*.9+q.ph)*.08);o.scale.setScalar(1.3);o.updateMatrix();F.mesh.setMatrixAt(k,o.matrix)}F.mesh.instanceMatrix.needsUpdate=true}
  buildProps(){
    const metal=new THREE.MeshStandardMaterial({color:'#3c4246',roughness:.5,metalness:.6}),lens=new THREE.MeshBasicMaterial({color:'#ffffff'});
    const inPlay=(x,z)=>x>BOUNDS.minX-20&&x<BOUNDS.maxX+20&&z>BOUNDS.minY-20&&z<BOUNDS.maxY+20;
    const avoid=(x,z,r)=>inPlay(x,z)&&(circleCollides(x,z,r)||stations.some(s=>Math.hypot(s.x-x,s.y-z)<80)||CONTACTS.some(q=>Math.hypot(q.x-x,q.y-z)<45)||PARKED_SPOTS.some(p=>Math.hypot(p.x-x,p.y-z)<50)||
      DOORSTEPS.some(d=>Math.hypot(d.x-x,d.y-z)<28)||Math.hypot(START.car.x-x,START.car.y-z)<60||Math.hypot(START.player.x-x,START.player.y-z)<40);
    // street lights (instanced): arms reach over the road; boardwalk lamps light the walk
    const pole=new THREE.CylinderGeometry(.9,1.3,78,7);pole.translate(0,39,0);const arm=new THREE.BoxGeometry(22,1.4,1.4);arm.translate(-10,77,0);const head=new THREE.BoxGeometry(9,2.2,4.4);head.translate(-20,76,0);
    const lightGeo=mergeGeometries([pole,arm,head]),lensGeo=new THREE.BoxGeometry(7,.6,3.4);lensGeo.translate(-20,74.8,0);
    const spots=[];
    for(const x of RX_ALL)for(let z=EXT.minY+60;z<EXT.maxY;z+=200){if(RY_ALL.some(y=>Math.abs(y-z)<110))continue;const side=x===OCEAN_DRIVE?1:(Math.round(z/200)%2)?1:-1;spots.push([x+side*64,z,side>0?0:Math.PI,CURB])}
    for(const z of RY_ALL)for(let x=EXT.minX+60;x<OCEAN_DRIVE-30;x+=200){if(RX_ALL.some(v=>Math.abs(v-x)<110))continue;const side=(Math.round(x/200)%2)?1:-1;spots.push([x,z+side*64,side>0?-Math.PI/2:Math.PI/2,CURB])}
    for(let z=EXT.minY+150;z<EXT.maxY;z+=240)spots.push([BEACH.boardwalk[1]+3,z,0,BOARD_Y]);
    const lights=spots.filter(([x,z])=>!avoid(x,z,2)&&Math.hypot(x-CX,z-CZ)<4300);
    const poles=new THREE.InstancedMesh(lightGeo,metal,lights.length),lenses=new THREE.InstancedMesh(lensGeo,lens,lights.length),o=new THREE.Object3D();
    this.lampHeads=[];this.lenses=lenses;
    lights.forEach(([x,z,ry,y],i)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);o.updateMatrix();poles.setMatrixAt(i,o.matrix);lenses.setMatrixAt(i,o.matrix);lenses.setColorAt(i,LENS_DAY);this.lampHeads.push(new THREE.Vector3(-20,73,0).applyMatrix4(o.matrix))});poles.castShadow=true;this.scene.add(poles,lenses);
    // traffic signals at every grid intersection: two corner poles each; lamps grouped by direction
    const housing=new Batch(),lamp=k=>new THREE.MeshStandardMaterial({color:'#1b1b1b',emissive:k,emissiveIntensity:0,roughness:.3});
    this.signal={ns:{r:lamp('#ff2a1a'),a:lamp('#ffb31a'),g:lamp('#2aff7a')},ew:{r:lamp('#ff2a1a'),a:lamp('#ffb31a'),g:lamp('#2aff7a')}};const lamps=new Batch();
    for(const x of ROAD_X)for(const z of ROAD_Y)for(const [sx,sz] of [[-1,-1],[1,1]]){const px=x+sx*70,pz=z+sz*70;housing.box(metal,2.2,70,2.2,px,CURB+35,pz);
      housing.box(metal,96,1.6,1.6,px-sx*48,CURB+66,pz);const hx=px-sx*90,hz=pz;housing.box(metal,4,11,4,hx,CURB+60,hz);
      for(const [k,dy] of [['r',3.4],['a',0],['g',-3.4]]){const s=new THREE.SphereGeometry(1.4,8,6);s.translate(hx,CURB+60+dy,hz-sz*2.2);lamps.add(this.signal.ns[k],s)}
      housing.box(metal,4,11,4,px,CURB+52,pz-sz*3);for(const [k,dy] of [['r',3.4],['a',0],['g',-3.4]]){const s=new THREE.SphereGeometry(1.4,8,6);s.translate(px-sx*2.2,CURB+52+dy,pz-sz*3);lamps.add(this.signal.ew[k],s)}}
    housing.build(this.scene);lamps.build(this.scene,{cast:false});
    const streetAtlas=textAtlas(Object.values(STREET_NAMES),{cols:2,slotW:256,slotH:48,draw:(c,t,w,h)=>{c.fillStyle='#1d6b3a';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=3;c.strokeRect(3,3,w-6,h-6);c.fillStyle='#fff';c.font='800 26px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,w/2,h/2+1,w-16)}});
    const streetMat=new THREE.MeshStandardMaterial({map:streetAtlas.texture,roughness:.5,side:THREE.DoubleSide}),ss=new Batch(),keys=Object.keys(STREET_NAMES);
    for(const x of ROAD_X)for(const z of ROAD_Y){const px=x-70,pz=z-70;ss.add(streetMat,signQuad(30,5.6,px,CURB+74,pz,Math.PI/2,streetAtlas.uv(keys.indexOf('x'+x))));ss.add(streetMat,signQuad(30,5.6,px,CURB+80,pz,0,streetAtlas.uv(keys.indexOf('y'+z))))}
    ss.build(this.scene,{cast:false});
    // palms along the streets, Ocean Drive and the boardwalk; shade trees in the parks (all instanced)
    const palm=palmGeometries(),tree=treeGeometries(),pr=rng(808),palms=[],trees=[],B=BOUNDS;
    const nearCoin=(x,z,r)=>ELEMENT_COINS.some(c=>Math.hypot(c.x-x,c.y-z)<r);
    for(const x of ROAD_X)for(let z=B.minY+40;z<B.maxY-20;z+=190)for(const side of [-1,1]){if(x===OCEAN_DRIVE&&side>0)continue;const px=x+side*(98+pr()*6),pz=z+pr()*30;if(!avoid(px,pz,10)&&!ROAD_Y.some(y=>Math.abs(y-pz)<100)&&!nearCoin(px,pz,30))palms.push([px,pz])}
    for(const z of ROAD_Y)for(let x=B.minX+40;x<OCEAN_DRIVE-100;x+=190)for(const side of [-1,1]){const px=x+pr()*30,pz=z+side*(98+pr()*6);if(!avoid(px,pz,10)&&!ROAD_X.some(v=>Math.abs(v-px)<100)&&!nearCoin(px,pz,30))palms.push([px,pz])}
    const beachPalm=(x,z)=>!stations.some(s=>Math.hypot(s.x-x,s.y-z)<90)&&!CONTACTS.some(q=>Math.hypot(q.x-x,q.y-z)<50)&&!PARKED_SPOTS.some(p=>Math.hypot(p.x-x,p.y-z)<60)&&!(this.towers||[]).some(t=>Math.hypot(t.x-x,t.z-z)<50)&&!(this.umbrellas||[]).some(([ux,uz])=>Math.hypot(ux-x,uz-z)<30);
    for(let z=EXT.minY+80;z<EXT.maxY;z+=150){const x=(BEACH.x0+BEACH.boardwalk[0])/2+pr()*4-2;if(beachPalm(x,z))palms.push([x,z])}
    for(let z=EXT.minY+150;z<EXT.maxY;z+=230){const x=BEACH.boardwalk[1]+22+pr()*14,zz=z+pr()*40;if(beachPalm(x,zz))palms.push([x,zz])}
    const outer=[];for(const x of RX_ALL.slice(0,3))for(let z=EXT.minY+100;z<EXT.maxY;z+=330)for(const side of [-1,1])outer.push([x+side*96,z]);
    for(const z of [RY_ALL[1],RY_ALL.at(-2)])for(let x=EXT.minX+100;x<OCEAN_DRIVE-150;x+=330)for(const side of [-1,1])outer.push([x,z+side*96]);
    for(const r of this.lots||[])for(let z=r.y0+28;z<r.y1-20;z+=64)for(let x=r.x0+28;x<r.x1-20;x+=64){if(pr()<.45)continue;const tx=x+(pr()-.5)*22,tz=z+(pr()-.5)*22;if(!avoid(tx,tz,22)&&!nearCoin(tx,tz,45))trees.push([tx,tz])}
    const leaf=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.8,side:THREE.DoubleSide}),bark=new THREE.MeshStandardMaterial({color:'#7a6650',roughness:.95}),nut=new THREE.MeshStandardMaterial({color:'#5a3f22',roughness:.8}),crownMat=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.9,flatShading:true});
    // gentle wind sway in the vertex shader (amplitude 0 with reduced motion or on the low preset)
    const wind=this.wind={uTime:{value:0},uAmp:{value:1}},sway=(weight)=>shader=>{shader.uniforms.uWindTime=wind.uTime;shader.uniforms.uWindAmp=wind.uAmp;
      shader.vertexShader=shader.vertexShader.replace('void main() {','uniform float uWindTime,uWindAmp;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n{float sw=sin(uWindTime*1.3+instanceMatrix[3].x*.013+instanceMatrix[3].z*.017)*('+weight+')*uWindAmp;transformed.x+=sw*1.8;transformed.z+=sw*1.1;}\n#endif')};
    leaf.onBeforeCompile=sway('clamp(length(position.xz-vec2(14.,0.))/40.,0.,1.)');crownMat.onBeforeCompile=sway('smoothstep(30.,70.,position.y)*.7');leaf.customProgramCacheKey=()=>'sway-palm';crownMat.customProgramCacheKey=()=>'sway-tree';
    const leafBase=new THREE.Color('#4f8a3c'),treeBase=new THREE.Color('#5d8f45'),jit=new THREE.Color();
    const inst=(geo,mat,list,cast=true,base=null)=>{const m=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length));m.count=list.length;list.forEach(([x,z],i)=>{o.position.set(x,groundHeight(x,z)>CURB?CURB:groundHeight(x,z)===.25?CURB:groundHeight(x,z),z);o.rotation.set(0,(x*7.3+z*3.1)%6.28,0);o.scale.setScalar(.82+((x*13+z*7)%100)/100*.38);o.updateMatrix();m.setMatrixAt(i,o.matrix);
      if(base)m.setColorAt(i,jit.copy(base).offsetHSL((hash01(x+z*3)-.5)*.06,0,(hash01(x*7-z)-.5)*.12))});m.castShadow=cast;m.computeBoundingSphere();this.scene.add(m);return m};
    inst(palm.trunk,bark,palms);inst(palm.crown,leaf,palms,true,leafBase);inst(palm.nuts,nut,palms,false);inst(palm.trunk,bark,outer,false);inst(palm.crown,leaf,outer,false,leafBase);inst(tree.trunk,bark,trees);inst(tree.crown,crownMat,trees,true,treeBase);
    // park benches and paths (one batch)
    const park=new Batch(),benchWood=new THREE.MeshStandardMaterial({color:'#9c7a52',roughness:.8}),path=new THREE.MeshStandardMaterial({color:'#d8ccb0',roughness:.95});
    for(const r of this.lots||[]){if(r.x1-r.x0<150||r.y1-r.y0<150)continue;const cx=(r.x0+r.x1)/2,cz=(r.y0+r.y1)/2;
      park.add(path,quad(r.x0+8,cz-9,r.x1-8,cz+9,CURB+.2,40));park.add(path,quad(cx-9,r.y0+8,cx+9,r.y1-8,CURB+.22,40));
      for(const [bx,bz] of [[cx-40,cz-22],[cx+40,cz+22]]){if(avoid(bx,bz,10))continue;park.box(benchWood,30,1.8,8,bx,CURB+7,bz);park.box(metal,2,7,7,bx-12,CURB+3.5,bz);park.box(metal,2,7,7,bx+12,CURB+3.5,bz)}}
    park.build(this.scene,{cast:false});
    // boundary hedges and road-closed barriers (the edge of play on land)
    const hedge=new THREE.MeshStandardMaterial({color:'#3f6b34',roughness:1}),bar=new Batch();
    const crossing=(a,list)=>list.some(v=>Math.abs(v-a)<64);
    for(let x=B.minX-8;x<BEACH.x0-30;x+=40){if(!crossing(x+20,ROAD_X)){bar.box(hedge,40,9,8,x+20,CURB+4.5,B.minY-11);bar.box(hedge,40,9,8,x+20,CURB+4.5,B.maxY+12)}}
    for(let z=B.minY-15;z<B.maxY+15;z+=40){if(!crossing(z+20,ROAD_Y))bar.box(hedge,8,9,40,B.minX-12,CURB+4.5,z+20)}
    const stripeA=new THREE.MeshStandardMaterial({color:'#f2f2ee',roughness:.6}),stripeB=new THREE.MeshStandardMaterial({color:'#e8641c',roughness:.6});
    const barrier=(x,z,alongX)=>{for(let k=-54;k<=50;k+=10){const bx=alongX?x+k:x,bz=alongX?z:z+k;bar.box((Math.round(k/10)%2)?stripeA:stripeB,alongX?10:4,8,alongX?4:10,bx+(alongX?5:0),.25+6,bz+(alongX?0:5));bar.box(stripeA,alongX?10:4.6,4,alongX?4.6:10,bx+(alongX?5:0),.25+2,bz+(alongX?0:5))}};
    for(const x of ROAD_X){barrier(x,B.minY-10,true);barrier(x,B.maxY+10,true)}for(const z of ROAD_Y)barrier(B.minX-10,z,false);
    bar.build(this.scene);
    // rooftop billboards with original chemistry adverts (on mid-height buildings so they read from the street)
    const ads=[['NOBLE NEON','Group 18 glows when current flows','#ff4fa3','#1a0b2a'],['SPECIFIC HEAT','Water: 4.18 J/g·°C and proud of it','#ff6f61','#2a0f0b'],['SIG FIGS SAVE LIVES','Report one estimated digit','#5fd3ff','#0d1f33'],['RIDE THE BAY LINE','Isotope Bay Transit','#ffd24a','#102a1d']];
    const adAtlas=textAtlas(ads,{cols:2,slotW:512,slotH:256,draw:(c,[t,s,col,bg],w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,bg);g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle=col;c.fillRect(0,h-26,w,26);
      c.font='900 58px system-ui,sans-serif';c.fillStyle='#fff';c.textAlign='left';c.fillText(t,28,110,w-50);c.font='600 28px system-ui,sans-serif';c.fillStyle=col;c.fillText(s,30,165,w-50)}});
    const adMat=new THREE.MeshStandardMaterial({map:adAtlas.texture,emissive:'#ffffff',emissiveMap:adAtlas.texture,emissiveIntensity:.45,roughness:.5}),ab=new Batch();
    const low=buildings.map((b,i)=>[b,i]).filter(([b])=>floorsFor(b)<=9&&b.w>=120);const pick=[0,1,2,3].map(k=>low[Math.floor((k+.5)*low.length/4)]).filter(Boolean);
    pick.forEach(([b],ai)=>{const rt=CURB+buildingHeight(b);const w=Math.min(110,b.w*.7),h=w/2;ab.add(adMat,signQuad(w,h,b.x+b.w/2,rt+h/2+14,b.y+b.h-8,0,adAtlas.uv(ai)));ab.box(metal,w,h,2,b.x+b.w/2,rt+h/2+14,b.y+b.h-9.2);ab.box(metal,2,14,2,b.x+b.w/2-w/3,rt+7,b.y+b.h-10);ab.box(metal,2,14,2,b.x+b.w/2+w/3,rt+7,b.y+b.h-10)});
    ab.build(this.scene,{cast:false});this.nightMats.push([adMat,.45,1.1]);
    this.disposables.push(streetAtlas.texture,adAtlas.texture);
  }
  buildMarkers(){
    for(const s of stations){const g=new THREE.Group();g.position.set(s.x,groundHeight(s.x,s.y)+.4,s.y);this.scene.add(g);
      const ring=new THREE.Mesh(new THREE.RingGeometry(19,23,48),new THREE.MeshBasicMaterial({color:s.color,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false,fog:false,toneMapped:false}));ring.rotation.x=-Math.PI/2;g.add(ring);
      const disc=new THREE.Mesh(new THREE.CircleGeometry(19,40),new THREE.MeshBasicMaterial({color:s.color,transparent:true,opacity:.16,depthWrite:false,fog:false,toneMapped:false}));disc.rotation.x=-Math.PI/2;disc.position.y=.05;g.add(disc);
      const beam=new THREE.Mesh(new THREE.CylinderGeometry(14,17,s.id==='hq'?140:420,28,1,true),beamMaterial(s.color));beam.position.y=(s.id==='hq'?140:420)/2;g.add(beam);
      const icon=new THREE.Sprite(new THREE.SpriteMaterial({map:iconTexture(s.code,s.color,false),transparent:true,depthWrite:false,fog:false,toneMapped:false}));icon.scale.set(18,18,1);icon.position.y=48;g.add(icon);
      const text=spriteLabel(s.id==='hq'?'RESEARCH HQ':s.name.toUpperCase(),s.color);text.position.y=74;g.add(text);
      this.markerGroups.set(s.id,{group:g,ring,disc,beam,icon,text,done:null})}
    this.refreshProgress();
  }
  // ------------------------------------------------------------------ mission scene layer (markers, gate, doorsteps)
  buildSceneLayer(){this.sceneLayer=new THREE.Group();this.scene.add(this.sceneLayer);this.sceneObjects=[];this.builtSceneKey=null;
    const post=new THREE.MeshStandardMaterial({color:'#f4f1ea',roughness:.5}),glow=new THREE.MeshBasicMaterial({color:'#ffcc33',transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
    this.gate={group:new THREE.Group(),arches:{}};this.scene.add(this.gate.group);this.gate.group.visible=false;
    for(const side of ['a','b']){const g=new THREE.Group();this.gate.group.add(g);
      // posts + sign board merged (one draw), both sign faces merged (one draw), glow band (one draw)
      const part=(w,h,d,y,z)=>{const b=new THREE.BoxGeometry(w,h,d);b.translate(0,y,z);return b};
      const frame=new THREE.Mesh(mergeGeometries([part(3,46,3,23,-27),part(3,46,3,23,27),part(3,13,58,50,0)]),post);frame.castShadow=true;g.add(frame);
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
      const face=new THREE.MeshStandardMaterial({map:tex,emissive:'#ffffff',emissiveMap:tex,emissiveIntensity:.55,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      const f1=new THREE.PlaneGeometry(58,13);f1.rotateY(Math.PI/2);f1.translate(1.55,50,0);const f2=new THREE.PlaneGeometry(58,13);f2.rotateY(-Math.PI/2);f2.translate(-1.55,50,0);
      g.add(new THREE.Mesh(mergeGeometries([f1,f2]),face));
      const band=new THREE.Mesh(new THREE.PlaneGeometry(6,56),glow);band.rotation.x=-Math.PI/2;band.position.y=.5;g.add(band);
      this.gate.arches[side]={g,canvas,tex}}
    // buoy gate (gate.water): per half an arch on two floating pontoons showing the same label texture, and a centre buoy
    // between a and b. Built for w = 95 and scaled along the gate line for other widths (see placeGate / gateLayout).
    const W=95,bg=new THREE.Group(),floatMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55});bg.visible=false;this.scene.add(bg);this.gate.buoy={group:bg,sides:{},W};
    for(const side of ['a','b']){const g=new THREE.Group(),{tex}=this.gate.arches[side];bg.add(g);
      const part=(w,h,d,x,y,z)=>{const b=new THREE.BoxGeometry(w,h,d);b.translate(x,y,z);return b},ends=[-(W/2-5),W/2-5];
      const frame=new THREE.Mesh(mergeGeometries([...ends.map(z=>part(3,48,3,0,26,z)),part(3,24,W-6,0,50,0)]),post);frame.castShadow=true;g.add(frame);
      g.add(new THREE.Mesh(mergeGeometries(ends.flatMap(z=>[tint(part(34,5,11,0,1.2,z),'#ff8a3d'),tint(part(30,1.2,11.6,0,3.4,z),'#f4f1ea')])),floatMat));
      const face=new THREE.MeshStandardMaterial({map:tex,emissive:'#ffffff',emissiveMap:tex,emissiveIntensity:.55,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      const f1=new THREE.PlaneGeometry(W-10,20);f1.rotateY(Math.PI/2);f1.translate(1.55,50,0);const f2=new THREE.PlaneGeometry(W-10,20);f2.rotateY(-Math.PI/2);f2.translate(-1.55,50,0);
      g.add(new THREE.Mesh(mergeGeometries([f1,f2]),face));
      const band=new THREE.Mesh(new THREE.PlaneGeometry(6,W-14),glow);band.rotation.x=-Math.PI/2;band.position.y=.9;g.add(band);this.gate.buoy.sides[side]=g}
    const cb=new THREE.Mesh(buoyGeometry('#ffcc33','#14324a',1.7),floatMat);cb.position.y=-.6;cb.castShadow=true;bg.add(cb)}
  setGateLabels(a,b){for(const [side,text] of [['a',a],['b',b]]){const arch=this.gate.arches[side],c=arch.canvas.getContext('2d');c.fillStyle=side==='a'?'#14324a':'#3b1f4a';c.fillRect(0,0,512,128);c.strokeStyle='#ffcc33';c.lineWidth=8;c.strokeRect(4,4,504,120);
    c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';let size=64;c.font=`900 ${size}px system-ui,sans-serif`;while(c.measureText(text).width>470&&size>26){size-=4;c.font=`900 ${size}px system-ui,sans-serif`}c.fillText(text,256,68,490);arch.tex.needsUpdate=true}}
  /** Two arches side by side across the gate's street (axis 'x' = east–west street: 'a' north half, 'b' south half). */
  placeGate(gate){const G=this.gate;if(G.buoy)G.buoy.group.visible=false;if(!gate){G.group.visible=false;return}const L=gateLayout(gate);
    if(L.water&&G.buoy){G.group.visible=false;const B=G.buoy;B.group.visible=true;B.group.position.set(gate.x,0,gate.y);B.group.rotation.set(0,L.yaw,0);   // water level; render() bobs it
      for(const [side,s] of [['a',-1],['b',1]]){const g=B.sides[side];g.position.set(0,0,s*L.off);g.scale.set(1,1,L.w/B.W)}return}
    G.group.visible=true;const y=groundHeight(gate.x,gate.y);for(const side of ['a','b']){const g=G.arches[side].g,q=L[side];g.position.set(q.x,y,q.z);g.rotation.y=L.yaw}}
  /** Rebuild marker meshes when the scene changes (called from updateConfig and render). */
  syncScene(){const key=this.sceneKey;if(this.builtSceneKey===key||!this.sceneLayer)return;this.builtSceneKey=key;
    for(const o of this.sceneObjects){this.sceneLayer.remove(o.group);o.group.traverse(n=>{n.geometry?.dispose();if(n.material){n.material.map?.dispose();n.material.dispose()}})}this.sceneObjects=[];
    const m=this.mission;this.gate.key=null;
    for(const k of m?.markers||[]){const g=new THREE.Group(),y=groundHeight(k.x,k.y)+.4;g.position.set(k.x,y,k.y);this.sceneLayer.add(g);
      const basic=(opacity,extra={})=>new THREE.MeshBasicMaterial({color:k.color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,fog:false,toneMapped:false,...extra});
      const o={id:k.id,kind:k.kind,group:g,x:k.x,y:k.y,water:k.x>SEA_X};
      if(k.kind==='site'){const ring=new THREE.Mesh(new THREE.RingGeometry(26,31,48),basic(.95));ring.rotation.x=-Math.PI/2;g.add(ring);
        const disc=new THREE.Mesh(new THREE.CircleGeometry(26,40),basic(.2));disc.rotation.x=-Math.PI/2;disc.position.y=.05;g.add(disc);
        const beam=new THREE.Mesh(new THREE.CylinderGeometry(16,20,480,28,1,true),beamMaterial(k.color));beam.position.y=240;beam.material.uniforms.uOpacity.value=.8;g.add(beam);
        const gem=new THREE.Mesh(new THREE.OctahedronGeometry(7,0),new THREE.MeshBasicMaterial({color:k.color,toneMapped:false,fog:false}));gem.position.y=44;gem.scale.y=1.4;g.add(gem);
        if(o.water){const collar=new THREE.Mesh(new THREE.TorusGeometry(31,2.4,6,40),new THREE.MeshStandardMaterial({color:'#ff8a3d',roughness:.5}));collar.rotation.x=Math.PI/2;collar.position.y=-.8;g.add(collar)}   // floats on the bay
        Object.assign(o,{ring,beam,gem})}
      else{const along=snapToRoad(k).line?.[0]==='y';     // on an east–west street the hoop faces the cars travelling along x
        const hoop=new THREE.Mesh(new THREE.TorusGeometry(22,2.6,10,36),new THREE.MeshBasicMaterial({color:k.color,toneMapped:false,fog:false}));hoop.position.y=27;hoop.rotation.y=along?Math.PI/2:0;g.add(hoop);
        const film=new THREE.Mesh(new THREE.CircleGeometry(20,32),basic(.18,{blending:THREE.AdditiveBlending}));film.position.y=27;film.rotation.y=hoop.rotation.y;g.add(film);
        const ring=new THREE.Mesh(new THREE.RingGeometry(20,24,40),basic(.8));ring.rotation.x=-Math.PI/2;g.add(ring);
        const beam=new THREE.Mesh(new THREE.CylinderGeometry(8,10,200,20,1,true),beamMaterial(k.color));beam.position.y=100;beam.material.uniforms.uOpacity.value=.45;g.add(beam);
        if(o.water){hoop.position.y=film.position.y=25;const parts=[-22,22].flatMap(x=>{const b=buoyGeometry(k.color,'#f4f1ea',.9),p=new THREE.BoxGeometry(1.2,15,1.2);b.translate(x,0,0);p.translate(x,17,0);return [b,tint(p,'#e8e8e2')]});   // a buoyed hoop on the bay
          const fl=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5}));fl.rotation.y=hoop.rotation.y;fl.position.y=-1;fl.castShadow=true;g.add(fl)}
        Object.assign(o,{hoop,film,ring,beam,baseYaw:hoop.rotation.y})}
      if(k.label){const text=spriteLabel(k.label,k.color);text.position.y=k.kind==="site"?70:62;g.add(text);o.text=text}
      this.sceneObjects.push(o)}
    if(m?.gate){this.setGateLabels(m.gate.a,m.gate.b);this.placeGate(m.gate)}else this.placeGate(null);
    if(this.doorsteps)this.doorsteps.visible=!!m?.deliver;this.lastRender=0}
  /** Delivery doorsteps: ring + a small standing sign with the rooftop element tile at each building (2–3 draw calls, only while delivering). */
  buildDoorsteps(){const g=this.doorsteps=new THREE.Group();g.visible=false;this.scene.add(g);const rings=[],posts=[],tiles=[];
    DOORSTEPS.forEach(d=>{const y=groundHeight(d.x,d.y)+.45,r=new THREE.RingGeometry(18,22,32);r.rotateX(-Math.PI/2);r.translate(d.x,y,d.y);rings.push(r);
      const ry=Math.atan2(d.nx,d.ny),sx=d.x-d.nx*0,sz=d.y;const p=new THREE.BoxGeometry(1.6,22,1.6);p.translate(sx-d.ny*20,y+11,sz+d.nx*20);posts.push(p);
      const slot=this.tileAtlas.uv(d.building);tiles.push(signQuad(16,16,sx-d.ny*20+d.nx*.9,y+28,sz+d.nx*20+d.ny*.9,ry,slot),signQuad(16,16,sx-d.ny*20-d.nx*.9,y+28,sz+d.nx*20-d.ny*.9,ry+Math.PI,slot))});
    const ringMesh=new THREE.Mesh(mergeGeometries(rings),new THREE.MeshBasicMaterial({color:'#ffc46a',transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false,toneMapped:false,fog:false}));ringMesh.renderOrder=2;
    g.add(ringMesh,new THREE.Mesh(mergeGeometries(posts),new THREE.MeshStandardMaterial({color:'#3c4246',metalness:.5,roughness:.5})),new THREE.Mesh(mergeGeometries(tiles),this.tileMat));this.doorRing=ringMesh}
  /** Element coins (one per group): shared rim geometry and gold material, one symbol atlas; coins further than 700 units are not drawn. */
  buildSecrets(){this.secretModels=[];const coins=this.secretPoints||[];if(!coins.length)return;
    const atlas=textAtlas(coins,{cols:6,slotW:128,slotH:128,draw:(c,e,w,h)=>{const g=c.createRadialGradient(w*.4,h*.35,8,w/2,h/2,w*.6);g.addColorStop(0,'#fff2b0');g.addColorStop(1,'#e0b23c');c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#4a3a10';c.textAlign='center';c.textBaseline='middle';c.font=`900 ${(e.symbol||'?').length>1?50:60}px system-ui,sans-serif`;c.fillText(e.symbol||'?',w/2,h/2+2);c.font='800 17px system-ui,sans-serif';c.fillText(e.group?'G'+e.group:'',w/2,h-20)}});
    const rim=new THREE.CylinderGeometry(9,9,1.8,6);rim.rotateX(Math.PI/2);
    const gold=new THREE.MeshStandardMaterial({color:'#ffd54f',metalness:.85,roughness:.25,emissive:'#5a4300',emissiveIntensity:.45});
    const faceMat=new THREE.MeshStandardMaterial({map:atlas.texture,emissive:'#ffffff',emissiveMap:atlas.texture,emissiveIntensity:.35,metalness:.3,roughness:.4});
    coins.forEach((s,i)=>{const slot=atlas.uv(i),faces=[];for(const back of [false,true]){const f=new THREE.CircleGeometry(8.3,6,Math.PI/6),uv=f.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,slot.u0+uv.getX(k)*(slot.u1-slot.u0),slot.v0+uv.getY(k)*(slot.v1-slot.v0));
        if(back)f.rotateY(Math.PI);f.translate(0,0,back?-.95:.95);faces.push(f)}
      const g=new THREE.Group();g.add(new THREE.Mesh(rim,gold),new THREE.Mesh(mergeGeometries(faces),faceMat));g.position.set(s.x,groundHeight(s.x,s.y)+16,s.y);g.visible=false;this.scene.add(g);this.secretModels.push({id:s.id,g,x:s.x,y:s.y})})}
  buildVehicles(){
    this.carSpec={...FLEET_SPEC};this.fleet=this.makeDriven(this.carSpec);
    this.parked=PARKED_SPOTS.map(p=>({x:p.x,y:p.y,angle:p.angle,spec:{id:p.id,type:p.type,paint:p.paint,stripe:p.stripe}}));this.parked.forEach(c=>this.meshParked(c));
    // ambient traffic is instanced (one draw call per material per vehicle type); trafficMeshes are light proxies
    this.trafficFleet=new Fleet(this.scene,this.traffic.map(t=>({type:t.type||'sedan',paint:t.paint||'#c8ccd0'})));
    this.trafficMeshes=this.traffic.map((t,i)=>{const o=new THREE.Object3D(),d=this.trafficFleet.dims(i);o.userData={length:d.length,width:d.width};o.position.set(-9999,-500,-9999);return o});
  }
  makeDriven(spec){for(const old of [this.fleet,this.fleetRest])if(old){this.scene.remove(old);old.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry.dispose()})}
    // while you are on foot the car is drawn as one fully merged model (about half the draw calls of the drivable one with animated wheels)
    this.fleetRest=compactGroup(makeVehicle(spec.type,{paint:spec.paint,fleet:true,stripe:spec.stripe}));this.fleetRest.visible=false;this.scene.add(this.fleetRest);
    const m=compactDriven(makeVehicle(spec.type,{paint:spec.paint,fleet:true,stripe:spec.stripe,ownTail:true}));this.scene.add(m);return m}
  resetCars(){if(!this.parked)return;this.carSpec={...FLEET_SPEC};PARKED_SPOTS.forEach((p,i)=>{Object.assign(this.parked[i],{x:p.x,y:p.y,angle:p.angle,spec:{id:p.id,type:p.type,paint:p.paint,stripe:p.stripe}});this.meshParked(this.parked[i])});this.fleet=this.makeDriven(this.carSpec);this.refreshProgress()}
  meshParked(c){if(c.mesh){this.scene.remove(c.mesh);c.mesh.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry.dispose()})}c.mesh=compactGroup(makeVehicle(c.spec.type,{paint:c.spec.paint,fleet:true,stripe:c.spec.stripe}));c.mesh.position.set(c.x,groundHeight(c.x,c.y),c.y);c.mesh.rotation.y=-c.angle;c.mesh.visible=!this.lockedCar(c);this.scene.add(c.mesh)}
  /** The Cs-55 stays hidden (and out of reach) until Unit 1 is complete. */
  lockedCar(c){return c?.spec?.id==='cs55'&&!cs55Unlocked(this.config?.completed)}
  /** Obstacles for movement: buildings plus parked cars (and your own car while you are on foot). */
  obstacles(){if(!this.parked)return buildings;const list=this.parked.filter(c=>!this.lockedCar(c)).map(carBox);if(!this.player.inVehicle&&this.carSpec)list.push(carBox({...this.car,spec:this.carSpec}));
    // traffic is solid nearby (never a box you are already inside, so nobody gets trapped)
    const p=this.player,r=p.inVehicle?19:12;for(const c of this.traffic||[]){if(!Number.isFinite(c.x)||Math.abs(c.x-p.x)>220||Math.abs(c.y-p.y)>220)continue;const b=carBox(c);if(Math.hypot(p.x-clamp(p.x,b.x,b.x+b.w),p.y-clamp(p.y,b.y,b.y+b.h))>=r)list.push(b)}
    return buildings.concat(list)}
  nearestParked(){if(!this.parked)return -1;let best=-1,bd=100;for(let i=0;i<this.parked.length;i++){if(this.lockedCar(this.parked[i]))continue;const d=distance(this.parked[i],this.player);if(d<bd){bd=d;best=i}}return distance(this.car,this.player)<bd?-1:best}
  /** Swap into parked car i: the car you were using stays parked where you left it. */
  swapInto(i){const P=this.parked?.[i];if(!P)return false;const left={x:this.car.x,y:this.car.y,angle:this.car.angle,spec:this.carSpec};this.car={x:P.x,y:P.y,angle:P.angle};this.carSpec=P.spec;
    Object.assign(P,{x:left.x,y:left.y,angle:left.angle,spec:left.spec});if(this.scene){this.meshParked(P);this.fleet=this.makeDriven(this.carSpec);this.refreshProgress()}return true}
  buildPeople(){
    this.avatar=makeHuman({skin:'#a86b3c',shirt:'#14a38f',pants:'#2d3a4e',hair:'#1c1713'});this.scene.add(this.avatar);
    const contacts=stations.length;this.busySpots=CONTACTS;this.crowd=new Crowd(this.scene,this.pedestrians.length+contacts);const r=rng(55);
    // mission contacts wear lab coats; their station colour shows on the V-neck and badge
    for(let i=0;i<this.pedestrians.length+contacts;i++){const contact=i>=this.pedestrians.length;this.crowd.setColors(i,{skin:SKIN[Math.floor(r()*SKIN.length)],shirt:contact?stations[i-this.pedestrians.length].color:SHIRTS[Math.floor(r()*SHIRTS.length)],pants:PANTS[Math.floor(r()*PANTS.length)],hair:HAIR[Math.floor(r()*HAIR.length)],...(contact?{style:'labcoat'}:{})})}
  }
  /** Particle bursts for effect(): one Points pool, GPU-animated (position = start + v·t + ½g·t²), one draw call while any burst lives. */
  buildEffects(){const N=this.fxN=420;this.fxNext=0;this.fxUntil=0;const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('aVel',new THREE.BufferAttribute(new Float32Array(N*3),3));
    g.setAttribute('aInfo',new THREE.BufferAttribute(new Float32Array(N*4).fill(-100),4));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*3),3));
    this.fxUniforms={uTime:{value:0},uScale:{value:400}};
    const mat=new THREE.ShaderMaterial({uniforms:this.fxUniforms,transparent:true,depthWrite:false,fog:false,toneMapped:false,vertexColors:true,
      vertexShader:`uniform float uTime,uScale;attribute vec3 aVel;attribute vec4 aInfo;varying vec3 vC;varying float vA;
        void main(){float t=uTime-aInfo.x,life=aInfo.y;vC=color;if(t<0.||t>life){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vA=0.;return;}
          float g=fract(aInfo.w)*1000.-500.,grow=floor(aInfo.w)/10.;vec3 p=position+aVel*t+vec3(0.,-.5*g*t*t,0.);
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float k=t/life;
          vA=(1.-smoothstep(.55,1.,k))*min(1.,t*12.)*(aInfo.z<0.?(.55+.45*sin(uTime*24.+position.x*7.)):1.);
          gl_PointSize=abs(aInfo.z)*(1.+grow*k)*uScale/max(1.,-mv.z);}`,
      fragmentShader:`varying vec3 vC;varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;gl_FragColor=vec4(vC,smoothstep(.5,.15,d)*vA);
        #include <colorspace_fragment>
        }`});
    this.fxPoints=new THREE.Points(g,mat);this.fxPoints.frustumCulled=false;this.fxPoints.visible=false;this.fxPoints.renderOrder=4;this.scene.add(this.fxPoints)}
  /** effect(kind, x, y): 'fizz' | 'steam' | 'frost' | 'sparkle' | 'confetti' — a short burst at a world point. */
  effect(kind,x,y){const K=FX_KINDS[kind];x=Number(x);y=Number(y);if(!K||!Number.isFinite(x)||!Number.isFinite(y))return false;if(!this.fxPoints)return super.effect(kind,x,y);
    const g=this.fxPoints.geometry,P=g.attributes.position,V=g.attributes.aVel,I=g.attributes.aInfo,C=g.attributes.color,now=performance.now()/1000,gy=groundHeight(x,y),c=new THREE.Color(),reduced=!!this.config.reducedMotion;
    const n=reduced?Math.ceil(K.n*.6):K.n,r=Math.random;let life=0;
    for(let i=0;i<n;i++){const k=this.fxNext;this.fxNext=(k+1)%this.fxN;const a=r()*Math.PI*2,rad=r()*K.spread,side=K.side*(.3+.7*r()),L=K.life[0]+r()*(K.life[1]-K.life[0]);life=Math.max(life,L);
      P.setXYZ(k,x+Math.cos(a)*rad,gy+8+r()*10,y+Math.sin(a)*rad);V.setXYZ(k,Math.cos(a)*side,K.up[0]+r()*(K.up[1]-K.up[0]),Math.sin(a)*side);
      const size=(K.size[0]+r()*(K.size[1]-K.size[0]))*(K.twinkle&&!reduced?-1:1);I.setXYZW(k,now+r()*.12,L,size,Math.floor((K.grow||0)*10)+(K.g+500)/1000);
      c.set(K.colors[i%K.colors.length]).multiplyScalar(K.alpha);C.setXYZ(k,c.r,c.g,c.b)}
    for(const a of [P,V,I,C])a.needsUpdate=true;this.fxUntil=Math.max(this.fxUntil,now+life+.2);this.fxPoints.visible=true;this.lastRender=0;return true}
  /** Night lighting and grounding, all instanced: lamp light pools, lamp/lighthouse coronas (glow without bloom),
   * car head/tail coronas, headlight beams on the road, and blob shadows under cars and people. */
  buildNightLights(){const heads=this.lampHeads||[],n=heads.length,glow=glowTexture(64,.18);
    this.lampRank=heads.map((_,i)=>hash01(i+1));this.lampLevel=new Float32Array(n);this.lampDist=heads.map(h=>Math.min(3,Math.hypot(h.x-CX,h.z-CZ)/1500));this.lampSnap=true;
    const flat=()=>{const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);return g};
    this.pools=new THREE.InstancedMesh(flat(),new THREE.MeshBasicMaterial({map:glowTexture(64,.4),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),Math.max(1,n));
    const o=new THREE.Object3D(),black=new THREE.Color(0,0,0);heads.forEach((h,i)=>{o.position.set(h.x,groundHeight(h.x,h.z)+.12,h.z);o.scale.set(132,1,132);o.updateMatrix();this.pools.setMatrixAt(i,o.matrix);this.pools.setColorAt(i,black)});
    this.pools.computeBoundingSphere();this.pools.renderOrder=1;this.pools.visible=false;this.scene.add(this.pools);
    const extra=[[LIGHTHOUSE.x,205,LIGHTHOUSE.y,'#ffe7a0']],cp=new Float32Array((n+extra.length)*3),cc=new Float32Array((n+extra.length)*3);
    heads.forEach((h,i)=>cp.set([h.x,h.y-1.2,h.z],i*3));extra.forEach(([x,y,z],k)=>cp.set([x,y,z],(n+k)*3));this.coronaExtra=extra;
    const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.BufferAttribute(cp,3));cg.setAttribute('color',new THREE.BufferAttribute(cc,3));
    this.coronas=new THREE.Points(cg,new THREE.PointsMaterial({size:40,map:glow,vertexColors:true,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}));
    this.coronas.visible=false;this.coronas.renderOrder=3;this.scene.add(this.coronas);
    const cars=1+this.traffic.length;const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(cars*12),3));lg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(cars*12),3));
    this.carGlow=new THREE.Points(lg,new THREE.PointsMaterial({size:13,map:glow,vertexColors:true,transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}));
    this.carGlow.frustumCulled=false;this.carGlow.visible=false;this.carGlow.renderOrder=3;this.scene.add(this.carGlow);
    const beamTex=canvasTexture(64,64,(c,w,h)=>{const g=c.createRadialGradient(0,h/2,0,0,h/2,w);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.35,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)},{srgb:false});
    const bg=flat();bg.translate(.5,0,0);this.beams=new THREE.InstancedMesh(bg,new THREE.MeshBasicMaterial({map:beamTex,color:'#fff0cf',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),cars);
    this.beams.frustumCulled=false;this.beams.visible=false;this.beams.renderOrder=1;this.scene.add(this.beams);
    this.blobs=new Blobs(this.scene,2+this.traffic.length+(this.parked?.length||0)+this.crowd.count);
  }
  /** Lighting for a clock hour: sun/moon, sky, haze, water, exposure and every night-scaled emissive. */
  applyDay(hour){if(!this.sun)return;const k=sampleDay(hour),n=k.night;this.night=n;
    this.sunDir.copy(k.sunDir);this.sun.color.copy(k.sunColor);this.sun.intensity=k.sunI;
    this.hemi.color.copy(k.hemiSky);this.hemi.groundColor.copy(k.hemiGround);this.hemi.intensity=k.hemiI;this.scene.environmentIntensity=k.envI;
    const u=this.sky.material.uniforms;u.uTop.value.copy(k.skyTop);u.uMid.value.copy(k.skyMid);u.uHorizon.value.copy(k.skyHorizon);u.uFog.value.copy(k.fog);u.uNight.value=n;
    this.scene.fog.color.copy(k.fog);this.renderer.toneMappingExposure=k.exposure;
    const w=this.water.material.uniforms;w.uSky.value.copy(k.skyMid).lerp(k.skyHorizon,.35);w.uSunCol.value.copy(k.sunColor).multiplyScalar(1-n*.55);w.uDeep.value.copy(k.waterDeep);
    this.cloudMat.color.copy(k.cloud);this.cloudMat.opacity=.85-.4*n;
    // night: shadows fade out and the shadow map stops re-rendering (cheaper nights)
    this.sun.shadow.intensity=.85*(1-n);this.renderer.shadowMap.autoUpdate=n<.97;
    for(const [m,base,add] of this.nightMats)m.emissiveIntensity=base+n*add;
    const L=vehicleLights();L.head.emissiveIntensity=.7+n*2.5;L.tail.emissiveIntensity=.35+n*.9;
    const low=this.quality==='low';this.pools.visible=n>.02&&!low;this.pools.material.opacity=n*.5;this.coronas.visible=n>.02;this.coronas.material.opacity=n;this.coronas.material.size=low?32:52;
    this.carGlow.visible=n>.02;this.carGlow.material.opacity=Math.min(1,n*1.2);this.beams.visible=n>.02&&!low;this.beams.material.opacity=n*.42;
    if(Math.abs(n-(this.lampNight??-1))>.01){this.lampNight=n;this.lampsDirty=true}}
  /** Per-frame night work: lamp on/off sweep, window share, and the moving car lights. Cheap and skipped by day. */
  updateNightLights(realDt){const n=this.night,heads=this.lampHeads||[];
    CITY_LIGHTS.uLit.value+=(this.litTarget-CITY_LIGHTS.uLit.value)*Math.min(1,realDt*1.5);
    const frac=this.litTarget,now=performance.now()/1000;let changed=false;
    for(let i=0;i<heads.length;i++){const goal=this.lampRank[i]<frac?1:0,cur=this.lampLevel[i];if(cur===goal)continue;
      if(this.lampSnap)this.lampLevel[i]=goal;else if(goal<cur||now>(this.sweepT0||0)+this.lampDist[i])this.lampLevel[i]=goal>cur?Math.min(goal,cur+realDt*3):Math.max(goal,cur-realDt*3);else continue;changed=true}
    this.lampSnap=false;
    if(changed||this.lampsDirty){this.lampsDirty=false;const c=new THREE.Color(),cc=this.coronas.geometry.attributes.color;
      for(let i=0;i<heads.length;i++){const lv=this.lampLevel[i];c.copy(LENS_DAY).lerp(LENS_OFF,n).lerp(LENS_ON,lv*n);this.lenses.setColorAt(i,c);c.copy(LAMP_WARM).multiplyScalar(lv);this.pools.setColorAt(i,c);cc.setXYZ(i,lv*1,lv*.82,lv*.55)}
      this.coronaExtra.forEach((e,k)=>{c.set(e[3]);cc.setXYZ(heads.length+k,c.r,c.g,c.b)});
      cc.needsUpdate=true;if(this.lenses.instanceColor)this.lenses.instanceColor.needsUpdate=true;if(this.pools.instanceColor)this.pools.instanceColor.needsUpdate=true}
    if(n<=.02)return;
    const pos=this.carGlow.geometry.attributes.position,col=this.carGlow.geometry.attributes.color,o=this.tmpObj||(this.tmpObj=new THREE.Object3D());let k=0;
    const put=(m,i,brake,on=true)=>{const L=(m.userData.length||64)/2,W=(m.userData.width||28)/2,a=-m.rotation.y,ca=Math.cos(a),sa=Math.sin(a),x=m.position.x,y=m.position.y,z=m.position.z;
      for(const [lx,ly,lz,r,g,b] of [[L+.4,9,W-4.6,on,.95*on,.82*on],[L+.4,9,-(W-4.6),on,.95*on,.82*on],[-L-.3,11.5,W-4.4,brake,.12*brake,.06*brake],[-L-.3,11.5,-(W-4.4),brake,.12*brake,.06*brake]]){pos.setXYZ(k,x+lx*ca-lz*sa,y+ly,z+lx*sa+lz*ca);col.setXYZ(k,r,g,b);k++}
      o.position.set(x+ca*(L-2),groundHeight(x,z)+.5,z+sa*(L-2));o.rotation.set(0,-a,0);o.scale.set(on?125:0,1,on?74:0);o.updateMatrix();this.beams.setMatrixAt(i,o.matrix)};
    const tail=this.fleet.userData.tail?.emissiveIntensity||.35,driving=this.player.inVehicle;put(this.fleet,0,driving?(tail>1.5?1.3:.75):0,driving);this.trafficMeshes.forEach((m,i)=>put(m,i+1,.75));
    pos.needsUpdate=true;col.needsUpdate=true;this.beams.instanceMatrix.needsUpdate=true}
  /** Harbor fountain show (offshore, opposite the middle of the beach). Each nozzle is a glassy column, GPU-animated
   * spray droplets, foam rings and a lit pool whose ring light shows a colour. Used by playShow() and the finale. */
  buildFountains(){this.fountain={group:new THREE.Group(),nozzles:[]};const f=this.fountain;f.group.position.set(FOUNTAIN.x,0,FOUNTAIN.y);this.scene.add(f.group);
    const rim=new THREE.MeshStandardMaterial({color:'#c9d2d6',metalness:.6,roughness:.3}),deckMat=new THREE.MeshStandardMaterial({color:'#39444b',roughness:.7}),fb=new Batch();
    fb.box(deckMat,70,6,300,0,1,0);for(let i=0;i<4;i++){const z=-112+i*75,base=new THREE.CylinderGeometry(11,13,6,20);base.translate(0,5,z);fb.add(rim,base)}fb.build(f.group);
    const SPRAY=760,seeds=new Float32Array(SPRAY*4),r=rng(91);
    for(let i=0;i<SPRAY;i++){seeds[i*4]=r();seeds[i*4+1]=r()*Math.PI*2;seeds[i*4+2]=.5+.5*Math.pow(r(),.6);seeds[i*4+3]=r()}
    const sprayGeo=new THREE.BufferGeometry();sprayGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(SPRAY*3),3));sprayGeo.setAttribute('aSeed',new THREE.BufferAttribute(seeds,4));
    const coreGeo=new THREE.CylinderGeometry(1.2,3.2,1,18,1,true),splashGeo=new THREE.RingGeometry(2.5,22,48,1);
    const water='vec3 water(vec3 tint,float k){return mix(vec3(.9,.96,1.),tint,k);}';
    for(let i=0;i<4;i++){const z=-112+i*75;
      const u={uTime:{value:0},uH:{value:1},uOn:{value:0},uTint:{value:new THREE.Color('#7d3cc8')},uScale:{value:400}};
      const pool=new THREE.Mesh(new THREE.CircleGeometry(10.3,28),new THREE.MeshStandardMaterial({color:'#2f7f9c',roughness:.12,metalness:.15,emissive:'#7d3cc8',emissiveIntensity:0}));pool.rotation.x=-Math.PI/2;pool.position.set(0,8.06,z);f.group.add(pool);
      const led=new THREE.Mesh(new THREE.TorusGeometry(10.5,.75,8,40),new THREE.MeshBasicMaterial({color:'#7d3cc8',toneMapped:false}));led.rotation.x=-Math.PI/2;led.position.set(0,8.1,z);led.visible=false;f.group.add(led);
      const core=new THREE.Mesh(coreGeo,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false,
        vertexShader:'varying vec2 vUv;varying float vEdge;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vEdge=1.-abs(dot(n,normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}',
        fragmentShader:`uniform float uTime,uOn;uniform vec3 uTint;varying vec2 vUv;varying float vEdge;${water}float h(float x){return fract(sin(x*127.1)*43758.5453);}
          void main(){float c=floor(vUv.x*22.),s=h(c);float streak=.5+.5*sin((vUv.y*5.-uTime*(2.6+1.8*s))*6.2831+s*6.2831);
          float a=(.12+.5*pow(vEdge,1.4)+.2*streak)*uOn*smoothstep(1.,.62,vUv.y)*smoothstep(0.,.05,vUv.y);gl_FragColor=vec4(water(uTint,.38),a);
          #include <colorspace_fragment>
          }`}));core.position.set(0,8,z);core.visible=false;f.group.add(core);
      const spray=new THREE.Points(sprayGeo,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:false,toneMapped:false,
        vertexShader:`uniform float uTime,uH,uOn,uScale;attribute vec4 aSeed;varying float vA;varying float vK;
          void main(){float g=260.,v0=sqrt(2.*g*max(uH,.5))*aSeed.z,tA=v0/g,life=2.*tA;float t=fract(uTime/max(life,.2)+aSeed.x)*life;
          float y=max(0.,v0*t-.5*g*t*t),fall=max(0.,t-tA);float drift=(4.+uH*.15)*(.5+aSeed.w);
          float rad=.35+.9*aSeed.w*min(1.,t*3.)+drift*fall;vec3 p=vec3(cos(aSeed.y)*rad,8.+y,sin(aSeed.y)*rad);
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float k=t/life;vK=k;
          vA=uOn*(fall>0.?.5*(1.-smoothstep(.72,1.,k)):.62)*(1.-.45*smoothstep(.8,1.,y/max(uH,1.)));
          gl_PointSize=uScale*(1.1+1.7*aSeed.w)*(fall>0.?1.25:1.)/max(1.,-mv.z);}`,
        fragmentShader:`uniform vec3 uTint;varying float vA;varying float vK;${water}
          void main(){vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;float a=smoothstep(.5,.08,d)*vA;gl_FragColor=vec4(water(uTint,.32+.2*vK),a);
          #include <colorspace_fragment>
          }`}));spray.position.set(0,0,z);spray.frustumCulled=false;spray.visible=false;f.group.add(spray);
      const splash=new THREE.Mesh(splashGeo,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false,
        vertexShader:'varying float vR;void main(){vR=length(position.xy)/22.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`uniform float uTime,uOn;varying float vR;void main(){float w=.5+.5*sin(vR*30.-uTime*5.);float a=uOn*(1.-vR)*smoothstep(.1,.3,vR)*(.18+.4*w*w);gl_FragColor=vec4(vec3(.95,.98,1.),a);
          #include <colorspace_fragment>
          }`}));splash.rotation.x=-Math.PI/2;splash.position.set(0,8.2,z);splash.visible=false;f.group.add(splash);
      const label=spriteLabel('—','#bcacf4',undefined,230);label.position.set(0,30,z);label.visible=false;f.group.add(label);
      f.nozzles.push({z,u,core,spray,splash,pool,led,label,h:0,target:0,start:0})}}
  /** Run a fountain act: entries [{sym,h,color,text}] in order. Calls done() when finished. */
  playShow(entries,done){const f=this.fountain;f.entries=entries;f.t0=this.clockLast;f.done=done;f.running=true;this.viewMode='show';this.snapCamera=true;
    f.nozzles.forEach((n,i)=>{const e=entries[i];n.target=e?e.h:0;n.h=0;n.start=i*1.1;n.label.visible=false;if(e){n.u.uTint.value.set(e.color);n.led.material.color.set(e.color);n.pool.material.emissive.set(e.color);n.label.material.map?.dispose();const sp=spriteLabel(`${i+1} · ${e.sym}`,'#bcacf4',undefined,230);n.label.material.map=sp.material.map;n.label.material.needsUpdate=true}});
    f.duration=1.1*entries.length+2.6;this.lastRender=0}
  resetShow(){const f=this.fountain;if(!f)return;f.running=false;f.nozzles.forEach(n=>{n.h=0;n.target=0;n.label.visible=false})}
  updateFountains(realDt,reduced){const f=this.fountain;if(!f)return;const el=f.running?(performance.now()-f.t0)/1000:0,secs=performance.now()/1000*(reduced?.4:1),scale=(this.height||600)*(this.dpr||1)*.5;
    const fin=!!this.finaleOn,ft=performance.now()/1000;
    f.nozzles.forEach((n,i)=>{const active=f.running?el>n.start:false;
      if(fin){n.h=reduced?.55:.45+.28*Math.sin(ft*1.1+i*1.3)+.1*Math.sin(ft*2.3+i);n.u.uTint.value.setHSL((ft*.04+i*.21)%1,.75,.6);n.led.material.color.copy(n.u.uTint.value);n.pool.material.emissive.copy(n.u.uTint.value)}
      else{const goal=active?n.target:(f.running?0:n.h);n.h+=(goal-n.h)*Math.min(1,realDt*(reduced?20:3))}const H=Math.max(.01,n.h*165),on=Math.min(1,n.h*40),show=n.h>.004;
      n.u.uTime.value=secs;n.u.uH.value=H;n.u.uOn.value=on;n.u.uScale.value=scale;n.core.visible=n.spray.visible=n.splash.visible=n.led.visible=show;
      n.core.scale.set(1,H*.9,1);n.core.position.y=8+H*.45;n.splash.scale.setScalar(.35+Math.min(1,H/110)*.75);n.pool.material.emissiveIntensity=on*.55;
      n.label.visible=!fin&&(f.running&&active||(!f.running&&n.target>0));n.label.position.y=8+H+18});
    if(f.running&&el>f.duration){f.running=false;const cb=f.done;f.done=null;this.viewMode='chase';this.snapCamera=true;cb?.()}}
  /** Grand finale: night city, every station beam on, the offshore fountains dance, slow aerial orbit.
   * Remembers the time of day and puts it back afterwards. */
  startFinale(){if(this.finaleOn)return true;this.finaleOn={mode:this.timeMode,hour:this.dayHour,t0:performance.now()};this.setTimeMode('night');this.snapCamera=true;this.lastRender=0;return true}
  endFinale(){const f=this.finaleOn;if(!f)return false;this.finaleOn=null;this.timeMode=f.mode;this.dayHour=f.hour;this.dayAt=-1;this.resetShow();this.viewMode='chase';this.snapCamera=true;this.lastRender=0;this.refreshProgress?.();return true}
  /** 'auto' (slow day/night cycle starting at golden hour) or a fixed 'day' | 'golden' | 'night'. */
  setTimeMode(mode){const m=['auto','day','golden','night'].includes(mode)?mode:'auto';if(m!=='auto')this.dayHour=TIME_MODES[m];this.timeMode=m;this.dayAt=-1;this.lastRender=0;return m}
  /** n = city progress 0..6: more windows and street lamps light up at night. */
  setCityProgress(n){this.progressSet=true;this.cityProgressTo(n)}
  cityProgressTo(n){const v=clamp(Math.round(Number(n)||0),0,6),first=this.cityProgress==null;if(!first&&v===this.cityProgress)return;
    if(!first&&v>this.cityProgress)this.sweepT0=performance.now()/1000;this.cityProgress=v;this.litTarget=litFraction(v);if(first){CITY_LIGHTS.uLit.value=this.litTarget;this.lampSnap=true}this.lastRender=0}
  buildRouteLine(){const tex=chevronTexture();tex.repeat.set(1,1);this.routeTex=tex;
    this.routeMat=new THREE.MeshBasicMaterial({map:tex,color:'#ffd84a',transparent:true,opacity:.95,side:THREE.DoubleSide,depthWrite:false,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    this.routeGeo=new THREE.BufferGeometry();this.routeMesh=new THREE.Mesh(this.routeGeo,this.routeMat);this.routeMesh.frustumCulled=false;this.routeMesh.renderOrder=2;this.scene.add(this.routeMesh)}
  setRouteGeometry(points){const pos=[],uv=[];let acc=0;const W=6.5,samples=[];
    // street legs sit in the right-hand driving lane (offset 26) so the guide never hides under the centre line
    for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.y-a.y)||1,lane=(i>1&&i<points.length-1)?26:0,ox=-(b.y-a.y)/len*lane,oz=(b.x-a.x)/len*lane,n=Math.max(1,Math.ceil(len/24));
      for(let k=(i===1?0:1);k<=n;k++){const t=k/n;samples.push({x:a.x+(b.x-a.x)*t+ox,y:a.y+(b.y-a.y)*t+oz})}}
    for(let i=1;i<samples.length;i++){const a=samples[i-1],b=samples[i],dx=b.x-a.x,dz=b.y-a.y,len=Math.hypot(dx,dz)||1,nx=-dz/len*W,nz=dx/len*W;
      const ya=groundHeight(a.x,a.y)+.6,yb=groundHeight(b.x,b.y)+.6,u0=acc/16,u1=(acc+len)/16;acc+=len;
      pos.push(a.x+nx,ya,a.y+nz, a.x-nx,ya,a.y-nz, b.x+nx,yb,b.y+nz, a.x-nx,ya,a.y-nz, b.x-nx,yb,b.y-nz, b.x+nx,yb,b.y+nz);
      uv.push(u0,1,u0,0,u1,1,u0,0,u1,0,u1,1)}
    this.routeGeo.dispose();this.routeGeo=new THREE.BufferGeometry();this.routeGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));this.routeGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));this.routeMesh.geometry=this.routeGeo}
  // ------------------------------------------------------------------ controls & state API
  setStick(x,y){this.stick={x:clamp(Number(x)||0,-1,1),y:clamp(Number(y)||0,-1,1)}}
  /** PTA I workshop camera no longer exists; kept so older callers do nothing. */
  focusWorkshop(){return false}
  recenterCamera(){this.viewMode='chase';this.cameraYaw=this.player.angle;this.orbitOffset=0;this.pitchOffset=0;this.lastLookAt=-10;this.snapCamera=true;this.carYaw=null}
  setCamera(mode){this.viewMode=mode==='overhead'?'overhead':'chase';this.orbitOffset=0;this.snapCamera=true;return this.viewMode}
  toggleVehicle(){const was=this.player.inVehicle;if(!was&&!this.boatNearby?.()){const k=this.nearestParked();if(k>=0)this.swapInto(k)}const result=super.toggleVehicle();if(was&&result)this.cameraYaw=this.player.angle;this.orbitOffset=0;if(result){this.player.steer=0;this.carYaw=null}return result}
  recover(){super.recover();this.viewMode='chase';this.cameraYaw=START.player.angle;this.orbitOffset=0;this.pitchOffset=0;this.snapCamera=true;this.setStick(0,0);this.player.steer=0;this.carYaw=null}
  getState(){return {...super.getState(),carSpec:this.carSpec,parked:this.parked?.map(({x,y,angle,spec})=>({x,y,angle,spec}))}}
  loadPosition(position){super.loadPosition(position);
    const fresh=s=>s?.id==='fleet'?{...FLEET_SPEC}:s?.id==='cs55'?{...CS55_SPEC}:s;
    if(this.parked&&Array.isArray(position?.parked)&&position.parked.length===this.parked.length&&position.carSpec?.type&&position.parked.every(c=>Number.isFinite(c?.x)&&Number.isFinite(c?.y)&&c?.spec?.type)){this.carSpec=fresh(position.carSpec);position.parked.forEach((c,i)=>{Object.assign(this.parked[i],{x:c.x,y:c.y,angle:c.angle||0,spec:fresh(c.spec)});if(this.scene)this.meshParked(this.parked[i])});      if(this.scene)this.fleet=this.makeDriven(this.carSpec)}this.cameraYaw=this.player.angle;this.snapCamera=true;this.carYaw=null;if(this.launchState)this.launchState.yaw=null}
  updateConfig(config={}){super.updateConfig(config);if(config.paused){this.setStick(0,0);this.drag=null}if(config.touchMode!==undefined)this.touchMode=!!config.touchMode;
    if(config.quality&&config.quality!=='auto'&&config.quality!==this.quality&&this.renderer)this.applyQuality(config.quality);
    if(this.markerGroups)this.refreshProgress();this.syncScene();this.lastRender=0}
  cinematic(opts={}){const ok=super.cinematic(opts);if(ok){this.camEase=performance.now()+(this.config.reducedMotion?0:1600);this.snapCamera=!!this.config.reducedMotion}return ok}
  endCinematic(){const had=super.endCinematic();if(had){this.camEase=performance.now()+(this.config.reducedMotion?0:1000);this.carYaw=null;this.snapCamera=!!this.config.reducedMotion;if(!this.player.inVehicle)this.cameraYaw=this.player.angle}return had}
  tick(dt){this.frameDelta=dt;if(this.fountain?.running){this.advanceAmbient(dt);return}super.tick(dt)}
  moveStep(dt){
    if(this.player.inVehicle&&this.player.vehicle==='boat')return this.boatMove?.(dt);
    if(this.player.inVehicle){const p=this.player,before={x:p.x,y:p.y};
      const steering=clamp((this.input.right?1:0)-(this.input.left?1:0)+(this.stick?.x||0),-1,1);
      const movedBy=driveStep(p,this.input,steering,dt,this.touchMode,CAR_PERF[this.carSpec?.type]);const moved=moveWithCollisions(p.x,p.y,movedBy.dx,movedBy.dy,19,this.obstacles());
      p.x=moved.x;p.y=moved.y;
      // glancing hits keep most of the speed and steer the car along the wall; hard hits stop it, jolt the camera and call onImpact
      if(moved.hit){const k=collisionKeep(moved,movedBy.dx,movedBy.dy,19,this.obstacles()),impact=Math.abs(p.speed)*(1-k.keep);p.speed*=.25+.7*k.keep;
        if(p.speed>0&&k.keep>.3){const turn=wrap(k.dir-p.angle)*.35;p.angle+=turn;if(Number.isFinite(p.vAngle))p.vAngle+=turn}
        if(impact>40&&this.time-this.bumpAt>.25){this.bumpAt=this.time;this.impact=Math.min(1,impact/260);this.onImpact?.(this.impact)}}
      Object.assign(this.car,{x:p.x,y:p.y,angle:p.angle});this.driven+=distance(p,before);return}
    const p=this.player,before={x:p.x,y:p.y};p.slip=0;p.sliding=false;
    const right=(this.input.right?1:0)-(this.input.left?1:0)+(this.stick?.x||0),forward=(this.input.up?1:0)-(this.input.down?1:0)-(this.stick?.y||0),length=Math.hypot(right,forward);
    p.speed=length?(this.input.shift?230:165)*Math.min(length,1):0;
    if(length){const yaw=this.moveYaw(),dx=(Math.cos(yaw)*forward-Math.sin(yaw)*right)/length,dy=(Math.sin(yaw)*forward+Math.cos(yaw)*right)/length;
      p.angle=Math.atan2(dy,dx);const move=moveWithCollisions(p.x,p.y,dx*p.speed*dt,dy*p.speed*dt,12,this.obstacles());p.x=move.x;p.y=move.y}
    this.walked+=distance(p,before)}
  /** Heading that 'up' means: the chase camera's yaw, or the facing of a fixed camera that is on screen. */
  moveYaw(){if(this.viewMode==='chase')return this.cameraYaw;return Number.isFinite(this.viewYaw)?this.viewYaw:-Math.PI/2}
  changeInfo(){const info=super.changeInfo(),p=this.player,boat=!!info.boatNearby,k=p.inVehicle||boat?-1:this.nearestParked();
    return {...info,vehicleNearby:!p.inVehicle&&!boat&&(distance(p,this.car)<100||k>=0),carType:this.carSpec?.type,parkedType:k>=0?this.parked[k].spec?.type:null}}
  /** Tap on a site marker or (while delivering) a doorstep near the player: same as Interact. */
  tapWorld(event){if(!this.mission||!this.viewCamera)return;const p=this.player;if(p.inVehicle&&Math.abs(p.speed)>=70)return;
    const rect=this.canvas.getBoundingClientRect(),tx=event.clientX-rect.left,ty=event.clientY-rect.top,v=this.tmpTap||(this.tmpTap=new THREE.Vector3());
    const cands=[...this.liveMarkers().filter(k=>k.kind==='site'),...(this.mission.deliver?DOORSTEPS:[])].filter(q=>distance(q,p)<240);let best=null,bd=70;
    for(const q of cands)for(const h of [2,28,60]){v.set(q.x,groundHeight(q.x,q.y)+h,q.y).project(this.viewCamera);if(v.z>1)continue;const d=Math.hypot((v.x+1)/2*rect.width-tx,(1-v.y)/2*rect.height-ty);if(d<bd){bd=d;best=q}}
    if(best)this.onWorldAction?.(best.id)}
  refreshProgress(){if(!this.markerGroups)return;const completed=this.config.completed||[];for(const c of this.parked||[])if(c.mesh)c.mesh.visible=!this.lockedCar(c);
    for(const [id,m] of this.markerGroups){const s=stations.find(x=>x.id===id),active=id===this.config.activeMission,done=completed.includes(id);
      if(m.done!==done){m.icon.material.map?.dispose();m.icon.material.map=iconTexture(s.code,done?'#86d9b7':s.color,done);m.icon.material.needsUpdate=true;m.done=done}
      m.active=active;m.beam.visible=active||id==='hq';m.beam.material.uniforms.uOpacity.value=active?.75:.35;m.ring.material.opacity=active?.95:done?.3:.55;m.disc.visible=active||id==='hq'}
    const units=completed.filter(id=>/^u\d+$/.test(id)).length;if(!this.progressSet)this.cityProgressTo(Math.round(units*6/7));this.lampsDirty=true;
    if(this.fleet&&this.carSpec?.id==='fleet'){const skin=this.config.skin==='amber'?'#e09a2a':this.config.skin==='violet'?'#8a6fd1':'#14a38f';this.fleet.userData.stripe?.color.set(skin);this.fleetRest?.userData.stripe?.color.set(skin)}}
  // ------------------------------------------------------------------ per-frame
  render(){
    if(!this.renderer||!this.scene)return;const now=performance.now(),realDt=Math.min(.1,(now-this.clockLast)/1000);this.clockLast=now;
    // while a panel is open the city is behind a scrim: redraw ~8×/s to save battery (cinematics always run smoothly)
    if(this.config.paused&&!this.config.titleCam&&!this.finaleOn&&!this.cine&&now-this.lastRender<125)return;this.lastRender=now;
    const p=this.player,dt=this.config.paused?0:realDt,reduced=!!this.config.reducedMotion,t=this.time;
    if(this.timeMode==='auto'&&dt>0)this.dayHour=(this.dayHour+dt*HOURS_PER_SECOND)%24;
    if(this.dayAt<0||now-this.dayAt>500){this.dayAt=now;this.applyDay(this.dayHour)}
    if(this.builtSceneKey!==this.sceneKey)this.syncScene();
    // avatar
    const boat=p.inVehicle&&p.vehicle==='boat',inCar=p.inVehicle&&!boat;
    this.avatar.visible=!inCar;const gy=groundHeight(p.x,p.y);this.avatarY+=(gy-this.avatarY)*Math.min(1,realDt*14);this.avatar.position.set(p.x,this.avatarY,p.y);
    const targetYaw=-p.angle;let dyaw=wrap(targetYaw-this.avatar.rotation.y);this.avatar.rotation.y+=dyaw*Math.min(1,realDt*14);
    const amp=p.inVehicle?0:clamp(Math.abs(p.speed)/165,0,1.2);this.walkPhase+=dt*(4+amp*7.5);poseHuman(this.avatar,this.walkPhase,amp,t,reduced);
    this.updateLaunch(realDt,dt,reduced,t,boat);
    // fleet car
    const cy=groundHeight(this.car.x,this.car.y);this.carY+=(cy-this.carY)*Math.min(1,realDt*10);this.fleet.position.set(this.car.x,this.carY,this.car.y);this.fleet.rotation.y=-this.car.angle;
    const resting=!inCar&&!this.finaleOn;this.fleet.visible=!resting;if(this.fleetRest){this.fleetRest.visible=resting;if(resting){this.fleetRest.position.copy(this.fleet.position);this.fleetRest.rotation.set(0,-this.car.angle,0)}}
    this.wheelPhase+=inCar?p.speed*dt/5.3:0;for(const w of this.fleet.userData.wheels){w.pivot.rotation.y=inCar&&w.front?-(p.steer||0)*.45:0;w.wheel.rotation.z=-this.wheelPhase}
    const speedN=Math.min(Math.abs(p.speed)/285,1),roll=reduced||!inCar?0:(p.steer||0)*speedN*.05,pitch=reduced||!inCar?0:clamp(-(p.acceleration||0)/9000,-.03,.03);
    this.fleet.rotation.x+=(roll-this.fleet.rotation.x)*Math.min(1,realDt*6);this.fleet.rotation.z+=(pitch-this.fleet.rotation.z)*Math.min(1,realDt*6);
    if(!reduced&&inCar&&this.impact>.02){const k=Math.max(0,1-(t-this.bumpAt)/.3);this.fleet.rotation.z+=k*this.impact*.04*Math.sign(p.speed||1)}
    this.updateSkids(p,reduced);
    const braking=inCar&&(this.input.space||this.input.handbrake||(this.input.down&&p.speed>3)||(this.input.up&&p.speed<-3));this.fleet.userData.tail.emissiveIntensity=braking?2.2:.35+this.night*.9;if(this.fleet.userData.reverse)this.fleet.userData.reverse.emissiveIntensity=inCar&&p.speed<-3?2:0;
    // parked cars: only drawn near the view point (each costs ~11 draw calls), and only nearby ones cast shadows
    const vx=this.camTarget.x||p.x,vz=this.camTarget.z||p.y,aerial=!!(this.finaleOn||this.config.titleCam),far=aerial?2600:1150;
    for(const c of this.parked){if(!c.mesh)continue;const d=Math.hypot(c.x-vx,c.y-vz),show=!this.lockedCar(c)&&d<far;c.mesh.visible=show;
      const cast=show&&!aerial&&d<520&&this.quality!=='low';if(c.mesh.userData.cast!==cast){c.mesh.userData.cast=cast;for(const m of c.mesh.children)m.castShadow=cast}}
    // traffic: only cars near the view (last frame's camera, generous margin) are drawn
    const fr=this.trafficFrustum||(this.trafficFrustum=new THREE.Frustum()),sph=this.trafficSphere||(this.trafficSphere=new THREE.Sphere(new THREE.Vector3(),90));
    fr.setFromProjectionMatrix(this.tmpM4.multiplyMatrices(this.viewCamera.projectionMatrix,this.viewCamera.matrixWorldInverse));this.trafficFleet.begin();
    this.traffic.forEach((tr,i)=>{const pos=Number.isFinite(tr.x)?tr:this.trafficPosition(tr.progress,tr.route||0),m=this.trafficMeshes[i];
      m.position.set(pos.x,groundHeight(pos.x,pos.y),pos.y);const yaw=-pos.angle;m.rotation.y=m.userData.placed?m.rotation.y+wrap(yaw-m.rotation.y)*Math.min(1,realDt*12):yaw;m.userData.placed=true;sph.center.copy(m.position);this.trafficFleet.set(i,m,fr.intersectsSphere(sph)&&m.position.distanceTo(this.viewCamera.position)<3200)});
    this.trafficFleet.commit();
    // pedestrians (instanced) + mission contacts
    const peds=this.pedestrians.length,B=this.blobs,bc=2+this.trafficMeshes.length+this.parked.length;
    const fast=p.inVehicle&&Math.abs(p.speed)>120&&!reduced;
    this.pedestrians.forEach((person,i)=>{const sp=12+person.seed%9;let {x,y:z,angle:ang}=pedestrianAt(person.seed,t),hop=0;
      const dd=Math.hypot(x-p.x,z-p.y);const clear=p.inVehicle?58:40;if(dd<clear){x+=(x-p.x)/(dd||1)*(clear-dd);z+=(z-p.y)/(dd||1)*(clear-dd)}
      if(fast&&dd<90){hop=3*Math.abs(Math.sin(t*12+person.seed));ang=Math.atan2(z-p.y,x-p.x)}
      for(const c of this.traffic){if(Math.abs(c.x-x)>48||Math.abs(c.y-z)>48)continue;const ca=Math.cos(c.angle),sa=Math.sin(c.angle),dx=x-c.x,dz=z-c.y,lx=dx*ca+dz*sa,ly=-dx*sa+dz*ca,hl=(c.half||32)+5,hw=19;
        if(Math.abs(lx)<hl&&Math.abs(ly)<hw){const ny=Math.sign(ly||1)*hw;x=c.x+lx*ca-ny*sa;z=c.y+lx*sa+ny*ca}}
      const hidden=circleCollides(x,z,7)||x>BOUNDS.maxX-6||this.busySpots.some(q=>Math.abs(q.x-x)<42&&Math.abs(q.y-z)<42)||Math.hypot(x-vx,z-vz)>2200;
      const gz=groundHeight(x,z);this.crowd.set(i,x,gz+hop,z,ang,t*(sp/2.2)+person.seed,reduced?.5:.55,{visible:!hidden});if(hidden)this.blobs.hide(bc+i);else this.blobs.set(bc+i,x,gz+.08,z,0,13,13)});
    stations.forEach((s,k)=>{const {x,y:z}=CONTACTS[k],face=Math.atan2(p.y-z,p.x-x),dd=Math.hypot(p.x-x,p.y-z),near=dd<160;this.crowd.set(peds+k,x,groundHeight(x,z),z,dd<420?face:Math.atan2(s.y-z,s.x-x)+.4,0,0,{wave:dd<420&&dd>40&&s.id===this.config.activeMission&&!reduced?t||.01:0});B.set(bc+peds+k,x,groundHeight(x,z)+.08,z,0,13,13)});
    this.crowd.commit();
    if(p.inVehicle)B.hide(0);else B.set(0,p.x,gy+.08,p.y,0,16,16);
    const carBlob=(i,m)=>{const L=m.userData.length||64,W=m.userData.width||28;B.set(i,m.position.x,groundHeight(m.position.x,m.position.z)+.08,m.position.z,m.rotation.y,L*1.15,W*1.35)};
    carBlob(1,this.fleet);this.trafficMeshes.forEach((m,i)=>carBlob(2+i,m));this.parked.forEach((c,i)=>{if(c.mesh?.visible)carBlob(2+this.trafficMeshes.length+i,c.mesh);else B.hide(2+this.trafficMeshes.length+i)});B.commit();
    // station markers
    for(const [id,m] of this.markerGroups){const s=stations.find(x=>x.id===id),d=Math.hypot(s.x-p.x,s.y-p.y);
      const pulse=reduced?1:1+Math.sin(t*3)*.06;m.ring.scale.setScalar(pulse);m.icon.position.y=48+(reduced?0:Math.sin(t*2+s.x)*2.2);
      m.text.visible=!this.finaleOn&&!this.cine&&!this.config.titleCam&&(d<650||m.active)&&d>60&&this.viewMode!=='overhead';m.beam.visible=this.finaleOn?true:(m.active||id==='hq')&&d>40;
      m.group.visible=d<2600||m.active||id==='hq'||!!this.finaleOn;
      if(this.finaleOn)m.beam.material.uniforms.uOpacity.value=reduced?.6:.5+.25*Math.sin(performance.now()/1000*2+s.x*.01)}
    // mission scene markers
    for(const o of this.sceneObjects){const gone=o.kind==='pickup'&&this.picked?.has(o.id);o.group.visible=!gone;if(gone)continue;const d=Math.hypot(o.x-p.x,o.y-p.y);
      if(o.kind==='site'){o.ring.scale.setScalar(reduced?1:1+Math.sin(t*3)*.07);o.gem.position.y=44+(reduced?0:Math.sin(t*2.2+o.x)*3);if(!reduced)o.gem.rotation.y=t*1.5;o.beam.visible=d>45}
      else{if(!reduced&&!o.water){o.hoop.rotation.y=o.baseYaw+t*1.2;o.film.rotation.y=o.hoop.rotation.y}o.ring.scale.setScalar(reduced?1:1+Math.sin(t*3+o.x)*.06);o.beam.visible=d>60}
      if(o.water)o.group.position.y=.4+(reduced?0:Math.sin(t*1.4+o.x*.05)*.7);
      if(o.text)o.text.visible=d>30&&d<1400&&!this.finaleOn&&!this.config.titleCam}
    const BG=this.gate.buoy?.group;if(BG?.visible){BG.position.y=reduced?0:Math.sin(t*1.2)*.6;BG.rotation.z=reduced?0:Math.sin(t*.9)*.012}
    if(this.doorsteps?.visible&&!reduced)this.doorRing.material.opacity=.65+.25*Math.sin(t*3);
    for(const s of this.secretModels){s.g.visible=!this.discovered.has(s.id)&&Math.abs(s.x-p.x)<700&&Math.abs(s.y-p.y)<700&&Math.hypot(s.x-p.x,s.y-p.y)<700;if(s.g.visible&&!reduced)s.g.rotation.y=t*1.6}
    this.updateWaypointMarker(t,reduced);
    this.updateFountains(realDt,reduced);
    this.updateBoats(reduced?0:t,reduced);this.updateHarborDecor(reduced?0:t,reduced);this.updateWake(t,reduced,boat);
    this.water.material.uniforms.uTime.value=reduced?0:t;
    if(this.wind){this.wind.uTime.value=t;this.wind.uAmp.value=reduced||this.quality==='low'?0:1}
    const fxNow=now/1000;if(this.fxPoints.visible){this.fxUniforms.uTime.value=fxNow;this.fxUniforms.uScale.value=(this.height||600)*(this.dpr||1)*.5;if(fxNow>this.fxUntil)this.fxPoints.visible=false}
    this.updateNightLights(realDt);
    this.updateSignals(t);this.updateRoute(realDt);
    this.updateCamera(realDt);
    // keep the sun's shadow frustum centred on the action (ahead of the camera target), snapped to texels to avoid shimmer
    if(this.sun.castShadow){const c=this.camTarget,hy=this.headingYaw(),ahead=this.quality==='high'?300:200,size=this.sun.shadow.camera.right*2/(this.sun.shadow.mapSize.x||1024);
      const sx=Math.round((c.x+Math.cos(hy)*ahead)/size)*size,sz=Math.round((c.z+Math.sin(hy)*ahead)/size)*size,D=this.sunDir;this.sun.target.position.set(sx,0,sz);this.sun.position.set(sx+D.x*2400,D.y*2400,sz+D.z*2400)}
    this.sky.position.copy(this.viewCamera.position);
    this.renderer.render(this.scene,this.viewCamera);
    this.trackPerformance(now);
  }
  /** Launch placement. Moored: at this.boat (or the berth), bobbing. Aboard: follows the player with pitch from the throttle,
   * a bank into fast turns like a planing hull (+roll = starboard down, order YZX) and the swell; the player stands at the helm (the fleet car stays parked at this.car). */
  updateLaunch(realDt,dt,reduced,t,boat){const L=this.launch,S=this.launchState;if(!L||!S)return;const p=this.player,b=boat?p:(this.boat||LAUNCH_BERTH),angle=Number.isFinite(b.angle)?b.angle:0;
    this.returnTank.visible=!!this.config.returnCargo;
    this.pierLights.visible=!!this.config.completed?.includes('u3');
    const sp=boat?p.speed||0:0,speedN=clamp(Math.abs(sp)/300,0,1),acc=dt>0?(sp-S.speed)/dt:0;S.speed=sp;
    const turn=boat&&dt>0&&S.yaw!==null?wrap(angle-S.yaw)/dt:0;S.yaw=angle;
    const pitchT=reduced?0:clamp(acc/2400,-.04,.06)+speedN*.035,rollT=reduced?0:clamp(turn*speedN*.09,-.1,.1),k=Math.min(1,realDt*(boat?4:2));S.pitch+=(pitchT-S.pitch)*k;S.roll+=(rollT-S.roll)*k;
    const ph=b.x*.011+b.y*.017,swell=reduced?0:Math.sin(t*1.3+ph)*.6+Math.sin(t*.8+ph*1.3)*.35;
    L.position.set(b.x,-.6+swell*(boat?.5:1)+speedN*1.4,b.y);L.rotation.set(S.roll+(reduced?0:Math.sin(t*1.05+ph)*.022),-angle,S.pitch+(reduced?0:Math.sin(t*.85+ph)*.016));
    L.visible=boat||Math.hypot(b.x-(this.camTarget?.x??p.x),b.y-(this.camTarget?.z??p.y))<3200;
    L.userData.beacon.emissiveIntensity=(reduced?1.4:(t%2.2)<.5?2.6:.2)*(1+this.night*.6);   // slow amber blink
    const A=this.avatar;if(boat){L.updateMatrixWorld();const v=this.helmPos||(this.helmPos=new THREE.Vector3()),h=LAUNCH_SPEC.helm;v.set(h.x,h.y,h.z);L.localToWorld(v);
      A.position.copy(v);A.quaternion.copy(L.quaternion);this.avatarY=v.y;poseHelm(A,t,reduced)}else if(A.rotation.x||A.rotation.z)A.rotation.set(0,A.rotation.y,0)}
  /** Wake foam from the stern (fewer puffs on Battery saver), bow spray at speed (none with reduced motion or Battery saver), barge steam. */
  updateWake(t,reduced,boat){const S=this.launchState;if(!this.wake||!S)return;const low=this.quality==='low',dim=1-this.night*.55;
    for(const P of this.puffs){P.tick(t);P.uniforms.uDim.value=dim}
    const st=this.bargeStack,c=this.camTarget;if(st&&t-S.steamAt>(reduced||low?.7:.35)&&Math.hypot(st.x-c.x,st.z-c.z)<2600){S.steamAt=t;const r=Math.random();this.steam.spawn(st.x+(r-.5)*4,st.y,st.z+(Math.random()-.5)*4,3+r*4,10+r*5,(Math.random()-.5)*3,5+r*2,t)}
    const p=this.player,sp=Math.abs(p.speed||0);if(!boat||sp<25){S.wakeX=p.x;S.wakeY=p.y;return}
    this.wake.limit=low?48:120;const ca=Math.cos(p.angle),sa=Math.sin(p.angle);
    if(Math.hypot(p.x-S.wakeX,p.y-S.wakeY)>=Math.max(low?18:10,sp*(low?.16:.1))){S.wakeX=p.x;S.wakeY=p.y;const sx=p.x-ca*32,sz=p.y-sa*32,out=6+sp*.035,size=7+sp*.025;
      for(let side=-1;side<2;side+=2){const nx=-sa*side,nz=ca*side;this.wake.spawn(sx+nx*9,-.3,sz+nz*9,nx*out-ca*5,0,nz*out-sa*5,size,t)}
      if(!low)this.wake.spawn(sx,-.25,sz,-ca*8,0,-sa*8,size*1.3,t)}
    if(reduced||low||sp<110||t-S.sprayAt<.06)return;S.sprayAt=t;const bx=p.x+ca*29,bz=p.y+sa*29,v=20+sp*.08;
    for(let side=-1;side<2;side+=2){const nx=-sa*side,nz=ca*side,r=Math.random();this.spray.spawn(bx+nx*7,3,bz+nz*7,nx*v+ca*sp*.35,22+r*18,nz*v+sa*sp*.35,2.4+r*2,t)}}
  /** Handbrake slides leave fading tyre marks from both rear wheels (off on 'low'). */
  updateSkids(p,reduced){const S=this.skids;if(!S||!S.mesh.visible)return;S.uTime.value=this.time;
    if(!p.inVehicle||p.vehicle==='boat'||!(p.slip>.15)||Math.abs(p.speed)<40){this.skidLast=null;return}
    const v=VEHICLES[this.carSpec?.type]||VEHICLES.compact,ca=Math.cos(p.angle),sa=Math.sin(p.angle),cur=[1,-1].map(side=>{const lz=side*(v.W/2-2.5);return {x:p.x-v.wx*ca-lz*sa,z:p.y-v.wx*sa+lz*ca}});
    if(!this.skidLast){this.skidLast=cur;return}
    for(let k=0;k<2;k++){const a=this.skidLast[k],b=cur[k],d=Math.hypot(b.x-a.x,b.z-a.z);if(d<6)continue;if(d<40)S.add(a.x,a.z,b.x,b.z,groundHeight(b.x,b.z)+.32,2.6,this.time);this.skidLast[k]=b}}
  /** A tall pink beam marks the player's GPS waypoint (one draw call, only while a waypoint is set). */
  updateWaypointMarker(t,reduced){const w=this.wp;if(!w){if(this.wpBeam)this.wpBeam.visible=false;return}
    if(!this.wpBeam){this.wpBeam=new THREE.Mesh(new THREE.CylinderGeometry(8,12,360,20,1,true),beamMaterial('#ff5fd2'));this.scene.add(this.wpBeam)}
    const d=Math.hypot(w.x-this.player.x,w.y-this.player.y);this.wpBeam.visible=d>60;this.wpBeam.position.set(w.x,groundHeight(w.x,w.y)+180,w.y);this.wpBeam.scale.setScalar(reduced?1:1+Math.sin(t*3)*.05)}
  updateSignals(t){const S=this.signal;if(!S)return;const set=(g,r,a,gr)=>{g.r.emissiveIntensity=r;g.a.emissiveIntensity=a;g.g.emissiveIntensity=gr};
    if(this.signalsLive===false){const blink=(Math.floor(t*1.6)%2)?2.4:.15;set(S.ns,0,blink,0);set(S.ew,0,blink,0);return}
    const ph=signalPhase(t),lamp=k=>k==='green'?[0,0,2.4]:k==='amber'?[0,2.4,0]:[2.4,0,0];set(S.ns,...lamp(ph.ns));set(S.ew,...lamp(ph.ew))}
  updateRoute(dt){const target=this.activeTarget(),p=this.player;const show=!!target&&this.config.guideLine!==false&&!this.cine&&Math.hypot(target.x-p.x,target.y-p.y)>150;
    this.routeMesh.visible=show;const changed=this.updateRouteData();if(!target)return;
    if(show&&(changed||!this.routeGeo.attributes.position))this.setRouteGeometry(this.route);
    if(!this.config.reducedMotion)this.routeTex.offset.x-=dt*1.4}
  updateCamera(dt){const now=()=>performance.now();
    const p=this.player,reduced=!!this.config.reducedMotion,cam=this.viewCamera;let fov=60,roll=0,shake=0,rumble=0;
    if(!this.drag&&this.config.autoCamera!==false&&this.time-(this.lastLookAt||0)>2.5){this.pitchOffset*=Math.exp(-dt*1.2);
      if(p.inVehicle)this.orbitOffset*=Math.exp(-dt*1.6);else if(p.speed>30&&!this.stick?.x&&!this.input.left&&!this.input.right)this.cameraYaw+=wrap(p.angle-this.cameraYaw)*(1-Math.exp(-dt*.8))}
    const base=this.camTarget,orbit=(speed)=>{const a=(reduced?0:now()/1000*speed)+2.3;base.set(CX,40,CZ);this.desiredCamera.set(CX+Math.cos(a)*1250,980,CZ+Math.sin(a)*1250);this.lookTarget.set(CX+60,120,CZ);cam.position.copy(this.desiredCamera);cam.lookAt(this.lookTarget);this.smoothLook=this.lookTarget.clone();if(cam.fov!==55){cam.fov=55;cam.updateProjectionMatrix()}this.snapCamera=true};
    if(this.finaleOn){orbit(.035);return}
    if(this.config.titleCam&&!this.cine){orbit(.045);return}
    let cine=false;
    if(this.cine){const c=this.cine,el=(now()-c.t0)/1000,k=reduced?0:Math.min(1,el/c.duration),ease=k*k*(3-2*k),yaw=c.yaw+(reduced?0:ease*.9+Math.max(0,el-c.duration)*.02),gy0=groundHeight(c.x,c.y);
      base.set(c.x,gy0+20,c.y);this.desiredCamera.set(c.x-Math.cos(yaw)*c.distance,gy0+c.height,c.y-Math.sin(yaw)*c.distance);this.lookTarget.set(c.x,gy0+34,c.y);fov=50;cine=true}
    else if(this.viewMode==='show'){base.set(FOUNTAIN.x,30,FOUNTAIN.y);this.desiredCamera.set(BEACH.boardwalk[1],95,FOUNTAIN.y+230);this.lookTarget.set(FOUNTAIN.x,70,FOUNTAIN.y);fov=55}
    else if(this.viewMode==='overhead'){base.set(p.x,0,p.y);this.desiredCamera.set(p.x,720,p.y+160);this.lookTarget.set(p.x,0,p.y);fov=55}
    else if(p.inVehicle&&p.vehicle==='boat'){const speed=Math.min(Math.abs(p.speed)/300,1);if(this.carYaw===null||this.snapCamera)this.carYaw=p.angle;
      // launch chase: higher and farther than the car (open water); the view leans toward the drift heading so the slide shows
      const vs=Math.hypot(p.vx||0,p.vy||0),drift=vs>25&&p.speed>0?clamp(wrap(Math.atan2(p.vy,p.vx)-p.angle),-.6,.6):0;
      const follow=reduced?1:1-Math.exp(-dt*(1.6+speed*1.2));this.carYaw+=wrap(p.angle+drift*.55-this.carYaw)*follow;
      const yaw=this.carYaw+this.orbitOffset,pitch=clamp(.17+this.pitchOffset,.06,.95),dist=128+speed*36,ly=this.launch?this.launch.position.y:0;
      const ahead=reduced?0:clamp(p.speed*.15,-12,45);base.set(p.x+Math.cos(p.angle)*ahead,ly+18,p.y+Math.sin(p.angle)*ahead);
      this.desiredCamera.set(base.x-Math.cos(yaw)*Math.cos(pitch)*dist,base.y+Math.sin(pitch)*dist+10,base.z-Math.sin(yaw)*Math.cos(pitch)*dist);
      const look=reduced?40:40+speed*70;this.lookTarget.set(base.x+Math.cos(yaw)*look,base.y+4,base.z+Math.sin(yaw)*look);
      if(!reduced){roll=(this.launchState?.roll||0)*.35;const since=this.time-(this.bumpAt??-9),k=Math.max(0,1-since/.4);shake=k*k*(1+3*(this.impact??.4))}
      fov=reduced?60:58+speed*10}
    else if(p.inVehicle){const speed=Math.min(Math.abs(p.speed)/285,1);if(this.carYaw===null||this.snapCamera)this.carYaw=p.angle;
      // chase camera: low boom, horizon high in frame, looks down the street ahead; elastic yaw lag and a swing out on turns
      const follow=reduced?1:1-Math.exp(-dt*(2+speed*1.6));this.carYaw+=wrap(p.angle-this.carYaw)*follow;
      const yaw=this.carYaw+this.orbitOffset,pitch=clamp(.12+this.pitchOffset,.04,.95),dist=100+speed*34;
      const ahead=reduced?0:clamp(p.speed*.12,-10,34);base.set(p.x+Math.cos(p.angle)*ahead,this.carY+18,p.y+Math.sin(p.angle)*ahead);
      this.desiredCamera.set(base.x-Math.cos(yaw)*Math.cos(pitch)*dist,base.y+Math.sin(pitch)*dist+6,base.z-Math.sin(yaw)*Math.cos(pitch)*dist);
      const look=reduced?26:26+speed*60;this.lookTarget.set(base.x+Math.cos(yaw)*look,base.y+6,base.z+Math.sin(yaw)*look);
      if(!reduced){const swing=-(p.steer||0)*speed*16;this.desiredCamera.x-=Math.sin(this.carYaw)*swing;this.desiredCamera.z+=Math.cos(this.carYaw)*swing;
        roll=-(p.steer||0)*speed*.03;const since=this.time-(this.bumpAt??-9),k=Math.max(0,1-since/.4);shake=k*k*(1.5+5*(this.impact??.5));rumble=.25*speed*speed}
      fov=reduced?60:57+speed*15+clamp((p.acceleration||0)/3000,0,1)*3}
    else{const sprint=!reduced&&this.input.shift&&p.speed>200,pitch=clamp(this.cameraPitch+this.pitchOffset,.02,1.05),dist=76+(sprint?8:0),yaw=this.cameraYaw;base.set(p.x,this.avatarY+21,p.y);
      this.desiredCamera.set(base.x-Math.cos(yaw)*Math.cos(pitch)*dist,base.y+Math.sin(pitch)*dist,base.z-Math.sin(yaw)*Math.cos(pitch)*dist);this.lookTarget.set(base.x+Math.cos(yaw)*14,base.y-1,base.z+Math.sin(yaw)*14);if(sprint)fov=65}
    if(this.viewMode!=='overhead'&&(this.viewMode!=='show'||cine)){const safe=cameraSafePosition(cine?this.lookTarget:base,this.desiredCamera,this.cameraObstacles,9);this.desiredCamera.set(safe.x,Math.max(safe.y,groundHeight(safe.x,safe.z)+5),safe.z)}
    // cinematic fly-in / hand-back: a slower blend for a moment (instant with reduced motion)
    const easing=!reduced&&now()<(this.camEase||0),rate=easing?2.4:(p.inVehicle?9:10);
    const smooth=this.snapCamera||reduced?1:1-Math.exp(-rate*dt),cb=this.camBase&&!this.snapCamera?this.camBase:(this.camBase=cam.position.clone());cb.lerp(this.desiredCamera,smooth);cam.position.copy(cb);
    if(this.snapCamera||reduced)this.smoothLook=this.lookTarget.clone();else{this.smoothLook||=this.lookTarget.clone();this.smoothLook.lerp(this.lookTarget,1-Math.exp(-(easing?3:14)*dt))}
    if((shake||rumble)&&!cine){const t=this.time;cam.position.x+=Math.sin(t*53)*shake;cam.position.y+=Math.sin(t*41+1)*shake+Math.sin(t*31)*rumble;cam.position.z+=Math.sin(t*47+2)*shake}
    cam.lookAt(this.smoothLook);if(roll&&!cine)cam.rotateZ(roll);this.viewYaw=this.viewMode==='chase'?this.cameraYaw:Math.atan2(this.smoothLook.z-cam.position.z,this.smoothLook.x-cam.position.x);
    if(Math.abs(cam.fov-fov)>.05){cam.fov+=(fov-cam.fov)*(reduced?1:Math.min(1,dt*3));cam.updateProjectionMatrix()}this.snapCamera=false}
  trackPerformance(now){const f=this.fpsWindow;if(this.config.paused||document.hidden){f.t=0;f.n=0;return}f.n++;if(!f.t)f.t=now;if(now-f.t<2500)return;const fps=f.n*1000/(now-f.t);f.t=now;f.n=0;
    this.canvas.dataset.renderFps=String(Math.round(fps));this.canvas.dataset.drawCalls=String(this.renderer.info.render.calls);this.canvas.dataset.triangles=String(this.renderer.info.render.triangles);this.canvas.dataset.quality=this.quality;
    if(this.config.paused||this.config.quality&&this.config.quality!=='auto')return;
    if(fps<36){f.low++;if(f.low>=2&&this.quality!=='low'){this.applyQuality(this.quality==='high'?'balanced':'low');f.low=0;this.onQuality?.(this.quality)}}else f.low=0}
  headingYaw(){if(this.cine&&this.viewCamera)return Math.atan2(this.cine.y-this.viewCamera.position.z,this.cine.x-this.viewCamera.position.x);return this.viewMode==='overhead'?-Math.PI/2:this.player.inVehicle?(this.carYaw??this.player.angle)+this.orbitOffset:this.cameraYaw}
  destroy(){super.destroy();if(!this.renderer)return;const cv=this.canvas;cv.removeEventListener('pointerdown',this.pointerDown);cv.removeEventListener('pointermove',this.pointerMove);
    for(const t of ['pointerup','pointercancel','lostpointercapture'])cv.removeEventListener(t,this.pointerUp);cv.removeEventListener('webglcontextlost',this.contextLost);
    const geos=new Set(),mats=new Set(),texs=new Set(this.disposables);this.scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of [].concat(o.material||[])){mats.add(m);for(const k of ['map','roughnessMap','metalnessMap','emissiveMap'])if(m[k])texs.add(m[k])}});
    geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());texs.forEach(t=>t.dispose());this.envTarget?.dispose();this.renderer.dispose()}
}
