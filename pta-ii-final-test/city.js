/** Isotope Bay: the PTA II city layout. Pure data + deterministic generators (no DOM, no three.js),
 * shared by the 3D world (world3d.js), the 2D fallback (world.js), routing (navigation.js) and the tests.
 * Coordinates are world units (15 units ≈ 1 m); +x is east, +y is south (the 3D world uses z for y).
 *
 * Layout: a street grid (ROAD_X × ROAD_Y), one district per chemistry unit, and the ocean along the
 * east edge. The easternmost street is Ocean Drive; east of it lie the beach, a boardwalk and a
 * seawall (BEACH), then the sea (x ≥ SEA_X). The marina piers reach into the sea in the south-east. */
export const WORLD={width:3600,height:2600};
export const ROAD_X=[420,1140,1860,2580,3180];          // 3180 = Ocean Drive
export const ROAD_Y=[380,1000,1620,2240];
export const ROAD_HALF=60;                              // asphalt half-width; sidewalks run 60–87 from a centreline
export const SIDEWALK=87;
/** Where people and cars may go (walls at the edges). */
export const BOUNDS={minX:28,maxX:3500,minY:55,maxY:2560};
export const BEACH={x0:3267,x1:3500,boardwalk:[3290,3330]};   // sand from Ocean Drive's east sidewalk to the seawall
export const SEA_X=3510;
export const MARINA=[{x:SEA_X,y:1900,len:320},{x:SEA_X,y:2120,len:380},{x:SEA_X,y:2380,len:300}]; // piers (y = pier centre)
export const CITY_NAME='Isotope Bay';

// ------------------------------------------------------------------ the bay (harbor launch H-1, Unit 3's water steps; see BOAT-DESIGN.md)
/** Where the launch's centre may be: from just off the seawall out to ~1350 units offshore. */
export const SEA_AREA={minX:SEA_X+18,maxX:SEA_X+1350,minY:BOUNDS.minY+20,maxY:BOUNDS.maxY-20};
/** The festival fountain barge (its deck is 70 × 300) and the lighthouse islet. world3d draws them here. */
export const FOUNTAIN={x:SEA_X+300,y:Math.round(WORLD.height/2),w:70,h:300};
export const LIGHTHOUSE={x:SEA_X+1150,y:ROAD_Y[0]-150,r:80};
/** Decorative boats anchored offshore (drift = sways ±30 along x). The last two lie beyond SEA_AREA. */
export const BAY_BOATS=[{x:SEA_X+520,y:ROAD_Y[0]+120,len:62,kind:'sail'},{x:SEA_X+760,y:ROAD_Y[1]+140,len:48,kind:'motor'},{x:SEA_X+640,y:ROAD_Y[2]-80,len:66,kind:'sail'},
 {x:SEA_X+1500,y:ROAD_Y[1]-300,len:90,kind:'motor'},{x:SEA_X+2300,y:ROAD_Y[2]+200,len:70,kind:'sail'}].map(b=>({...b,drift:true}));
/** The launch's mooring (just north of Pier 1, bow east) and the seawall-walkway spot where you board it or call it back. */
export const LAUNCH_BERTH={x:SEA_X+75,y:1790,angle:0};
export const LAUNCH_BOARD={x:BEACH.x1-22,y:1790};
/** Unit 3's water destinations (mission markers, r 80). The barge's hull is a solid rectangle; its marker is on the south side. */
export const WATER_SITES={
 buoys:{x:SEA_X+560,y:2010,label:'Festival Buoys'},
 barge:{x:SEA_X+900,y:1560,label:'Steam Barge',hull:{x:SEA_X+900,y:1470,w:190,h:70}},
 docks:{x:SEA_X+95,y:2250,label:'Thermal Docks'}
};
const hullRect=h=>({x0:h.x-h.w/2,y0:h.y-h.h/2,x1:h.x+h.w/2,y1:h.y+h.h/2});
/** Solid things on the water: circles {x,y,r} and rectangles {x0,y0,x1,y1}. A pier's zone includes the boats moored along it. */
export const WATER_OBSTACLES=[
 ...MARINA.map(m=>({x0:m.x,y0:m.y-48,x1:m.x+m.len+12,y1:m.y+48,id:'pier'})),
 {...hullRect({x:FOUNTAIN.x,y:FOUNTAIN.y,w:FOUNTAIN.w+30,h:FOUNTAIN.h+30}),id:'fountain'},
 {x:LIGHTHOUSE.x,y:LIGHTHOUSE.y,r:LIGHTHOUSE.r,id:'lighthouse'},
 ...BAY_BOATS.map(b=>({x:b.x,y:b.y,r:b.len/2+18+(b.drift?30:0),id:'boat'})),
 {...hullRect({...WATER_SITES.barge.hull,w:WATER_SITES.barge.hull.w+20,h:WATER_SITES.barge.hull.h+20}),id:'barge'}
];
/** Distance from (x,y) to the nearest water obstacle's edge (0 or less = inside one). */
export function waterClearance(x,y){let best=Infinity;for(const o of WATER_OBSTACLES){let d;
  if('r' in o)d=Math.hypot(x-o.x,y-o.y)-o.r;else{const dx=Math.max(o.x0-x,0,x-o.x1),dy=Math.max(o.y0-y,0,y-o.y1);d=dx||dy?Math.hypot(dx,dy):-Math.min(x-o.x0,o.x1-x,y-o.y0,o.y1-y)}
  if(d<best)best=d}return best}
/** True when a hull of radius r centred at (x,y) is on open water: inside SEA_AREA and clear of every obstacle. */
export function onWater(x,y,r=0){return x>=SEA_AREA.minX&&x<=SEA_AREA.maxX&&y>=SEA_AREA.minY&&y<=SEA_AREA.maxY&&waterClearance(x,y)>=r}
/** Open-water spots for buoy gates and buoy rings: a 150 grid, ≥140 off the seawall and ≥120 from every obstacle. */
export const WATER_POINTS=(()=>{const out=[];for(let x=SEA_X+150;x<=SEA_AREA.maxX-100;x+=150)for(let y=SEA_AREA.minY+100;y<=SEA_AREA.maxY-100;y+=150)if(waterClearance(x,y)>=120)out.push({x,y});return out})();

/** Districts: one per unit, plus downtown HQ. `rect` is [x0,y0,x1,y1]; lookups use DISTRICT_AT order. */
export const DISTRICTS=[
 {id:'metric',name:'Metric Quarter',unit:1,color:'#ffc46a',rect:[0,0,1500,1000]},
 {id:'mixture',name:'Mixture Market',unit:2,color:'#ff9a6a',rect:[1500,0,2580,1000]},
 {id:'heatwave',name:'Heatwave Harbor',unit:3,color:'#ff6f61',rect:[1860,1930,3600,2600]},
 {id:'nucleus',name:'Nucleus Heights',unit:4,color:'#bcacf4',rect:[2580,0,3267,1930]},
 {id:'orbital',name:'Orbital Heights',unit:5,color:'#7cc4ff',rect:[0,1000,1140,2600]},
 {id:'trend',name:'Trend Plaza',unit:6,color:'#6ee7cf',rect:[1140,1000,2580,1930]},
 {id:'octet',name:'Octet Beach',unit:7,color:'#ffd84a',rect:[3267,0,3600,1930]},
 {id:'southshore',name:'South Shore',unit:0,color:'#9fb7c4',rect:[1140,1930,1860,2600]}
];
export function districtAt(x,y){for(const d of DISTRICTS){const [a,b,c,e]=d.rect;if(x>=a&&x<c&&y>=b&&y<e)return d}return DISTRICTS[5]}

/** Mission contacts (one per unit) and HQ. Each stands on a street centreline away from intersections
 * (the contact's figure is drawn on the sidewalk next to it, as in PTA I). */
export const stations=[
 {id:'hq',name:'Bayview Research Center',x:1860,y:1310,code:'HQ',color:'#6ee7cf'},
 {id:'u1',name:'Metric Quarter',x:780,y:380,code:'01',color:'#ffc46a',unit:1},
 {id:'u2',name:'Mixture Market',x:2220,y:380,code:'02',color:'#ff9a6a',unit:2},
 {id:'u3',name:'Heatwave Harbor',x:3180,y:2000,code:'03',color:'#ff6f61',unit:3},
 {id:'u4',name:'Nucleus Heights',x:2580,y:700,code:'04',color:'#bcacf4',unit:4},
 {id:'u5',name:'Orbital Heights',x:420,y:1310,code:'05',color:'#7cc4ff',unit:5},
 {id:'u6',name:'Trend Plaza',x:1500,y:1620,code:'06',color:'#6ee7cf',unit:6},
 {id:'u7',name:'Octet Beach',x:3180,y:700,code:'07',color:'#ffd84a',unit:7}
];
/** Start: on the sidewalk by HQ, the fleet car parked beside the player. */
export const START={player:{x:1935,y:1335,angle:-Math.PI/2},car:{x:1935,y:1240,angle:Math.PI/2}};

// ------------------------------------------------------------------ deterministic helpers
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/** Inner rectangles between streets (and between the outer streets and the map edge), west of the beach. */
export function cityBlocks(){const xs=[BOUNDS.minX,...ROAD_X],ys=[BOUNDS.minY,...ROAD_Y,BOUNDS.maxY],out=[];
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
  const x0=i?xs[i]+SIDEWALK+3:xs[i]+6,x1=xs[i+1]-SIDEWALK-3,y0=j?ys[j]+SIDEWALK+3:ys[j]+6,y1=j<ys.length-2?ys[j+1]-SIDEWALK-3:ys[j+1]-6;
  if(x1-x0>90&&y1-y0>90)out.push({x0,y0,x1,y1,i,j})}
 return out}
/** Open plazas kept free of buildings: around each contact and the start, plus a park per district. */
export const PLAZAS=[...stations.map(s=>({x:s.x,y:s.y,r:112})),{x:START.car.x,y:START.car.y,r:92}];

// ------------------------------------------------------------------ buildings
const NAMES={
 metric:['METRIC HALL','SIG FIG SUPPLY','PRECISION TOWER','GRADUATED CYLINDER CO.','SCIENTIFIC NOTATION BANK','THE BALANCE ROOM','OBSERVATION DECK','QUANTITY & QUALITY','CATALYST CAFÉ','COLLISION THEORY GYM','RATE OF REACTION LAB','THE ESTIMATED DIGIT'],
 mixture:['MIXTURE MARKET','PHASE CHANGE DINER','CONSERVATION HALL','PURE SUBSTANCE CO.','SOLID STATE STUDIOS','GAS PARTICLE ARCADE','PHYSICAL CHANGE GYM','COMPOUND COURT','ELEMENTAL GOODS','SYSTEM BOUNDARY BANK','COEFFICIENT CLOTHING','STATES OF MATTER MALL'],
 heatwave:['HEATWAVE HARBOR','SPECIFIC HEAT PLANT','CALORIMETER CORNER','STEAM WORKS','ICE HOUSE','JOULE SHIPPING','EXOTHERMIC GRILL','ENDOTHERMIC ICE CREAM','PHASE CURVE PIER','THERMAL DOCKS'],
 nucleus:['NUCLEUS HEIGHTS','ISOTOPE TOWER','PROTON PLAZA','NEUTRON NORTH','ATOMIC MASS EXCHANGE','GOLD FOIL GALLERY','CATHODE RAY THEATER','MASS NUMBER MOTORS'],
 orbital:['ORBITAL HEIGHTS','ELECTRON PARKING','SUBLEVEL SUITES','AUFBAU APARTMENTS','NOBLE GAS SHORTCUT','VALENCE VILLAS','BOHR MODEL BOOKS','ENERGY LEVEL LOFTS','SPIN PAIR STUDIOS','KRYPTON CORE CO.'],
 trend:['BAYVIEW RESEARCH CENTER','TREND PLAZA','IONIZATION ENERGY CO.','ATOMIC RADIUS ROW','FAMILY REUNION HALL','METALLOID JUNCTION','ALKALI WORKS','HALOGEN HOUSE','NOBLE LIGHT CO.','TRANSITION TOWER','PERIOD & GROUP','ACID OR BASE BISTRO'],
 octet:['OCTET BEACH CLUB','LONE PAIR LIFEGUARDS','DOUBLE BOND DINER','TRIPLE BOND TOWER','VALENCE SURF SHOP','COVALENT CABANAS','IONIC ICE POPS'],
 southshore:['SOUTH SHORE MARKET','SEABREEZE LOFTS','TIDE POOL TERRACE','HARBOR LIGHTS','BAY FERRY OFFICE','PELICAN PLACE']
};
// Rooftop tiles: element symbols 1–86 (skipping the noble gases' neighbours doubled), each used once.
const TILE_ORDER=['H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr','Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe','Cs','Ba','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu','Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn'];
const HUES=['#657b7c','#778077','#5e7e80','#6d738d','#777f8e','#4f8f8b','#657a72','#5a7e85','#777d7b','#627f91','#9a8c74','#5b8588','#4c8580','#859084','#647d87','#718587'];
/** Building footprints with name, rooftop element tile and height (floors). Deterministic. */
export function generateBuildings(){const r=rng(2027),out=[],used={},tiles=[...TILE_ORDER];let t=0;
 const busy=(x,y,w,h,pad=0)=>PLAZAS.some(p=>{const cx=clamp(p.x,x-pad,x+w+pad),cy=clamp(p.y,y-pad,y+h+pad);return Math.hypot(p.x-cx,p.y-cy)<p.r});
 for(const b of cityBlocks()){const W=b.x1-b.x0,H=b.y1-b.y0;
  const nx=W>=500?(r()<.4?3:2):W>=400?2:1,ny=H>=400?2:1,gap=34,lw=(W-gap*(nx-1))/nx,lh=(H-gap*(ny-1))/ny;
  for(let a=0;a<nx;a++)for(let c=0;c<ny;c++){
   const lx=b.x0+a*(lw+gap),ly=b.y0+c*(lh+gap);
   if(r()<.08)continue;                                   // pocket park / open lot
   const inset=8+r()*16,w=Math.round(lw-inset*2),h=Math.round(lh-inset*2),x=Math.round(lx+inset),y=Math.round(ly+inset);
   if(w<80||h<80||busy(x,y,w,h,24))continue;
   const d=districtAt(x+w/2,y+h/2),pool=NAMES[d.id]||NAMES.trend;used[d.id]=(used[d.id]||0);
   const name=pool[used[d.id]++%pool.length],downtown=d.id==='trend'||d.id==='nucleus';
   const floors=Math.round((downtown?7:4)+r()*(downtown?16:8));
   out.push({x,y,w,h,name,mark:tiles[t++%tiles.length],hue:HUES[Math.floor(r()*HUES.length)],height:20+Math.round(r()*30),floors,district:d.id})}}
 return out}
export const buildings=generateBuildings();

// ------------------------------------------------------------------ collisions (shared by both renderers)
export function circleCollides(x,y,r=13,obstacles=buildings){
 if(x-r<BOUNDS.minX||y-r<BOUNDS.minY||x+r>BOUNDS.maxX||y+r>BOUNDS.maxY)return true;
 for(const b of obstacles){const dx=x-clamp(x,b.x,b.x+b.w),dy=y-clamp(y,b.y,b.y+b.h);if(dx*dx+dy*dy<r*r)return true}
 return false}

// ------------------------------------------------------------------ City Share parking, the hidden car, coins
/** City Share cars parked on sidewalks (offset 75 from a street centreline). The last spot is the hidden Cesium Cs-55. */
export const PARKED_SPOTS=[
 {id:'share-1',x:495,y:700,angle:Math.PI/2,type:'sedan',paint:'#b3262e',stripe:'#ffffff'},
 {id:'share-2',x:1065,y:1310,angle:-Math.PI/2,type:'suv',paint:'#1d3557',stripe:'#ffcc33'},
 {id:'share-3',x:2655,y:1310,angle:Math.PI/2,type:'van',paint:'#f2f2ee',stripe:'#14a38f'},
 {id:'share-4',x:1500,y:1075,angle:0,type:'compact',paint:'#f2c14e',stripe:'#1d3557'},
 {id:'share-5',x:2220,y:2165,angle:Math.PI,type:'sedan',paint:'#9aa3a8',stripe:'#d24d57'},
 {id:'share-6',x:3105,y:1310,angle:-Math.PI/2,type:'suv',paint:'#2e6b4f',stripe:'#ffffff'},
 {id:'cs55',x:3420,y:2470,angle:-Math.PI/2,type:'cs55',paint:'#1f87e8',stripe:'#ffffff'}];
/** 18 element coins, one per group, on open ground in alleys and plazas (deterministic, never inside a building). */
export function generateCoins(){const syms=['H','Mg','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Al','C','N','O','Cl','Ne'],ids=['hydrogen','magnesium','scandium','titanium','vanadium','chromium','manganese','iron','cobalt','nickel','copper','zinc','aluminum','graphite','nitrogen','oxygen','chlorine','neon'];
 const blocks=cityBlocks(),r=rng(18),out=[];let k=0;
 for(let g=0;g<18;g++){let p=null;for(let tries=0;tries<80&&!p;tries++){const b=blocks[(k++*7)%blocks.length];const x=b.x0+20+r()*(b.x1-b.x0-40),y=b.y0+20+r()*(b.y1-b.y0-40);
   if(!circleCollides(x,y,26)&&!PLAZAS.some(q=>Math.hypot(q.x-x,q.y-y)<q.r+30)&&!out.some(o=>Math.hypot(o.x-x,o.y-y)<400))p={x:Math.round(x),y:Math.round(y)}}
  if(!p)p={x:BEACH.x0+60,y:200+g*120};
  const d=districtAt(p.x,p.y);out.push({id:ids[g],group:g+1,symbol:syms[g],x:p.x,y:p.y,label:`${d.name.toUpperCase()} · GROUP ${g+1}`})}
 return out}
export const ELEMENT_COINS=generateCoins();

// ------------------------------------------------------------------ traffic loops along the grid
const L=ROAD_X,Y=ROAD_Y,OUTER=[[L[0],Y[0]],[L[1],Y[0]],[L[2],Y[0]],[L[3],Y[0]],[L[4],Y[0]],[L[4],Y[1]],[L[4],Y[2]],[L[4],Y[3]],[L[3],Y[3]],[L[2],Y[3]],[L[1],Y[3]],[L[0],Y[3]],[L[0],Y[2]],[L[0],Y[1]]];
const cell=(i,j)=>[[L[i],Y[j]],[L[i+1],Y[j]],[L[i+1],Y[j+1]],[L[i],Y[j+1]]];
/** Closed loops (corner lists) for ambient traffic: the outer ring both ways plus six block loops. */
export const TRAFFIC_LOOPS=[OUTER,[...OUTER].reverse(),cell(0,0),cell(2,1),cell(1,2),cell(3,0),cell(0,1),cell(3,2)];
/** Cars per loop (24 in all). */
export const TRAFFIC_COUNTS=[5,5,2,3,2,3,2,2];

/** Sidewalk walkers: position is a pure function of time. */
export function pedestrianAt(seed,t){const side=seed%2?1:-1,span=BOUNDS.maxY-BOUNDS.minY-200,spanX=BEACH.x0-BOUNDS.minX-200;
 if(seed%3===0){const x=ROAD_X[seed%ROAD_X.length]+side*74;return {x,y:BOUNDS.minY+100+((seed*113+t*(12+seed%9))%span),angle:Math.PI/2}}
 if(seed%7===1)return {x:BEACH.boardwalk[0]+12+side*6,y:BOUNDS.minY+150+((seed*97+t*(9+seed%7))%(span-100)),angle:Math.PI/2}; // boardwalk strollers
 return {x:BOUNDS.minX+100+((seed*153+t*(10+seed%10))%spanX),y:ROAD_Y[seed%ROAD_Y.length]+side*74,angle:0}}

/** Ground type at a point: 'road' | 'sidewalk' | 'beach' | 'sea' | 'plaza'. */
export function groundAt(x,y){if(x>=SEA_X)return 'sea';if(x>=BEACH.x0)return 'beach';
 const dx=Math.min(...ROAD_X.map(r=>Math.abs(x-r))),dy=Math.min(...ROAD_Y.map(r=>Math.abs(y-r)));const d=Math.min(dx,dy);
 return d<ROAD_HALF?'road':d<SIDEWALK?'sidewalk':'plaza'}
