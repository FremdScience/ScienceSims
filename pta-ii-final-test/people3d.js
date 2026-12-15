/** PTA II: The Final Test — people (the player figure and the instanced crowd).
 * Original, code-generated, stylized characters: no downloaded models, photos or textures.
 * One shared shader poses every figure on the GPU from 20 joint angles per instance (computed on the CPU without
 * allocations) and paints clothes, faces and trims from the rest-pose position, so ~45 varied people draw in ~15 calls.
 * Drop-in replacement for PTA I's people API in assets3d.js: SKIN, HAIR, SHIRTS, PANTS, makeHuman, poseHuman, Crowd. */
import * as THREE from './vendor/three.module.js';

// ---------------------------------------------------------------- palettes
export const SKIN=['#f6d5bb','#eec3a0','#e0ac69','#d39b6a','#c68642','#a86b3c','#8d5524','#714126','#5c3a21','#42291b'];
export const HAIR=['#1b1512','#2c1f17','#4a3020','#6b4a2b','#9a6b3f','#d2b07a','#8a3b1c','#b9b4ac'];
export const SHIRTS=['#2f6fb0','#d24d57','#f2c14e','#3fa07b','#f4f3ee','#8c5bb5','#e07a3c','#36495c','#7fc8d6','#e9e3d3','#14a38f','#c2577f'];
export const PANTS=['#2d3a4e','#1f2326','#5a4e3e','#3e5f7a','#6f6a60','#283b2c','#45526b','#a89a7c'];
const SHOES=['#f4f4f2','#f4f4f2','#1f2326','#c8c2b8','#7a4b2e','#2f6fb0','#d24d57','#3a4a5e'];
const HATS=['#d24d57','#2f6fb0','#f2c14e','#3fa07b','#36495c','#8c5bb5','#e9e3d3','#1f2326','#c2577f','#7fc8d6'];
const PACKS=['#e3a23b','#2f6fb0','#d24d57','#3fa07b','#36495c','#1f2326','#8c5bb5'];
const TEES=['#f4f3ee','#f4f3ee','#c9cdd2','#2b2d31'];
const STRIPES=['#f4f3ee','#2b2d31','#36495c','#f2c14e'];
export const HAIR_STYLES=['crop','buzz','long','ponytail','bun','afro','cap','beanie','scarf'];
export const OUTFITS=['tshirt','hoodie','jacket','polo','sweater','dress','skirt','shorts','labcoat'];
const TOP_ID={tshirt:0,tee:0,hoodie:1,jacket:2,polo:3,labcoat:4,dress:5,sweater:6};
const PRESET={tshirt:{top:'tshirt'},tee:{top:'tshirt'},hoodie:{top:'hoodie'},jacket:{top:'jacket'},polo:{top:'polo'},sweater:{top:'sweater'},
  dress:{top:'dress',bottom:'skirt'},skirt:{top:'tshirt',bottom:'skirt'},shorts:{top:'tshirt',bottom:'shorts'},labcoat:{top:'labcoat',bottom:'pants'},casual:{}};

// ---------------------------------------------------------------- rig layout (rest pose: faces +x, feet at y=0, ≈26 units tall)
const SH_Y=20.3,SH_Z=2.9,EL_Y=16.7,HIP_Y=13.1,KNEE_Y=7.3,PELVIS_Y=13.4,SPINE_Y=15.4,NECK_Y=21.4;
const HC=[.12,23.72,0],HR=[1.92,2.25,1.76];   // head centre and radii (front-back, height, half-width)
const P={TORSO:1,NECK:2,HEAD:3,FEAT:4,HAIR:5,HAT:6,GLASSES:7,ARM:8,LEG:10,SHOE:11,SKIRT:12,COAT:13,HOOD:14,PACK:15,STRAP:16,TIE:17,KNIT:18,SCARF:19,COLLAR:20,POCKET:21};
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),fin=v=>Number.isFinite(v)?v:0;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;
const wrapPi=a=>{a%=TAU;if(a>Math.PI)a-=TAU;if(a<-Math.PI)a+=TAU;return a};
function hash(i,k){let h=Math.imul((i|0)^0x9e3779b9,0x85ebca6b)^Math.imul((k|0)+0x632be5ab,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return (h>>>0)/4294967296}
const pick=(list,u)=>list[Math.min(list.length-1,Math.floor(u*list.length))];
function weighted(pairs,u){let t=0;for(const p of pairs)t+=p[1];u*=t;for(const p of pairs){if((u-=p[1])<0)return p[0]}return pairs[pairs.length-1][0]}
/** Piecewise-linear table lookup: tbl = [[x,y],…] sorted by x. */
function pw(x,tbl){if(x<=tbl[0][0])return tbl[0][1];for(let i=1;i<tbl.length;i++){const a=tbl[i-1],b=tbl[i];if(x<=b[0])return lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]))}return tbl[tbl.length-1][1]}
/** Interpolate a table of [f, ...values] rows at f. */
function rowAt(f,tbl){for(let i=1;i<tbl.length;i++){const a=tbl[i-1],b=tbl[i];if(f<=b[0]||i===tbl.length-1){const t=clamp((f-a[0])/(b[0]-a[0]),0,1);return a.map((v,k)=>lerp(v,b[k],t))}}return tbl[0]}

// ---------------------------------------------------------------- the shared shader
const G=n=>Number(n).toFixed(3);
const RIG_DEFORM=`
attribute float rig;
attribute vec4 aPose0;attribute vec4 aPose1;attribute vec4 aPose2;attribute vec4 aPose3;attribute vec4 aPose4;
mat3 rigRX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 rigRY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rigRZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void rigJ(inout vec3 p,inout vec3 n,vec3 o,mat3 R){p=R*(p-o)+o;n=R*n;}
void rigDeform(inout vec3 p,inout vec3 n){
  vec3 r=position;int k=int(mod(rig,64.)+.5);bool R=r.z>=0.;float sd=R?1.:-1.;
  bool arm=k==8,leg=k==10||k==11,flow=k==12||k==13,torso=k==1,neck=k==2;
  bool head=(k>=3&&k<=7)||k==17||k==18;
  bool spine=k==14||k==15||k==16||k==19||k==20||k==21;
  if(arm){
    float el=R?aPose4.w:aPose4.z,sf=R?aPose3.w:aPose3.z,sa=R?aPose4.y:aPose4.x;
    rigJ(p,n,vec3(0.,${G(EL_Y)},0.),rigRZ(el*smoothstep(${G(EL_Y+.75)},${G(EL_Y-.75)},r.y)));
    float w=smoothstep(${G(SH_Y+.95)},${G(SH_Y-.35)},r.y);
    rigJ(p,n,vec3(0.,${G(SH_Y)},sd*${G(SH_Z)}),rigRX(sa*w)*rigRZ(sf*w));
  }
  if(head||neck){float w=head?1.:smoothstep(21.6,22.5,r.y);
    rigJ(p,n,vec3(-.05,${G(NECK_Y)},0.),rigRY(aPose2.x*w)*rigRX(aPose2.y*w)*rigRZ(aPose1.w*w));}
  if(arm||head||neck||spine||torso){float w=torso?smoothstep(14.6,16.8,r.y):1.;
    rigJ(p,n,vec3(0.,${G(SPINE_Y)},0.),rigRY(aPose1.z*w)*rigRX(aPose1.y*w)*rigRZ(aPose1.x*w));}
  if(leg){float hp=R?aPose2.w:aPose2.z,kn=R?aPose3.y:aPose3.x;
    rigJ(p,n,vec3(0.,${G(KNEE_Y)},0.),rigRZ(kn*smoothstep(${G(KNEE_Y+.8)},${G(KNEE_Y-.8)},r.y)));
    rigJ(p,n,vec3(0.,${G(HIP_Y)},0.),rigRZ(hp*smoothstep(13.3,11.7,r.y)));}
  if(flow){float hp=R?aPose2.w:aPose2.z;
    rigJ(p,n,vec3(0.,${G(HIP_Y)},0.),rigRZ(hp*.55*clamp((${G(HIP_Y+1.5)}-r.y)/6.,0.,1.)*clamp(abs(r.z)/2.,0.,1.)));}
  rigJ(p,n,vec3(0.,${G(PELVIS_Y)},0.),rigRY(aPose0.w)*rigRX(aPose0.z));
  p+=vec3(0.,aPose0.x,aPose0.y);
}`;
const RIG_VARY_V=`
attribute vec4 aCol0;attribute vec4 aCol1;attribute vec4 aCol2;
varying vec4 vRest;flat varying vec4 vC0;flat varying vec4 vC1;flat varying vec4 vC2;`;
const RIG_FRAG=`
varying vec4 vRest;flat varying vec4 vC0;flat varying vec4 vC1;flat varying vec4 vC2;
vec3 rigU(float f){f=floor(f+.5);float r=floor(f/65536.);f-=r*65536.;float g=floor(f/256.);float b=f-g*256.;vec3 c=vec3(r,g,b)/255.;
  return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float rigAA(float d){float w=max(fwidth(d),1e-4);return clamp(.5-d/w,0.,1.);}
float rigBox(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float rigSeg(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float rigPart(){float pv=vRest.w;return pv-step(63.5,pv)*64.;}
vec3 rigPaint(){
  float pv=vRest.w;float ins=step(63.5,pv);int k=int(pv-ins*64.+.5);vec3 r=vRest.xyz;
  float fl=vC2.w;float tt=mod(fl,8.);float bits=floor(fl/8.);
  float stripes=mod(bits,2.);float fv=mod(floor(bits/4.),4.);float lash=mod(floor(bits/16.),2.);float whites=mod(floor(bits/32.),2.);
  float fr=r.x>0.?1.:0.;
  vec3 col=vec3(1.);
  if(k==1){ // torso: shirt above the waist, trousers below, neckline / zip / pockets painted in
    vec3 top=rigU(vC0.y),bot=rigU(vC1.x),trim=rigU(vC0.z),inn=rigU(vC0.w);
    float up=1.;col=top;
    float collar=rigAA(length(vec2((r.x+.05)/1.02,r.z/1.3))-1.)*step(20.5,r.y);
    if(tt==5.)col=mix(col,trim,rigAA(abs(r.y-15.6)-.18));
    else col=mix(col,top*.84,rigAA(r.y-14.98));
    if(tt==0.||tt==3.||tt==5.||tt==6.){
      if(stripes>.5&&tt!=5.)col=mix(col,trim,rigAA(abs(fract(r.y*.8)-.5)-.16)*up*(1.-collar));
      col=mix(col,tt==3.?trim:top*.8,collar);}
    if(tt==3.){float pl=rigAA(abs(r.z)-.2)*rigAA(19.35-r.y)*fr;col=mix(col,trim,pl);
      float bt=rigAA(min(length(vec2(r.z,r.y-20.05)),length(vec2(r.z,r.y-19.62)))-.075)*fr;col=mix(col,vec3(.85),bt);}
    if(tt==2.){float strip=rigAA(abs(r.z)-.4)*fr*up;col=mix(col,inn,strip);
      col=mix(col,trim,rigAA(abs(abs(r.z)-.45)-.045)*fr*up);col=mix(col,top*.78,collar);}
    if(tt==1.){float str=rigAA(abs(abs(r.z)-.42)-.05)*rigAA(abs(r.y-19.55)-.95)*fr;col=mix(col,inn,str);
      float pk=rigAA(abs(rigBox(vec2(r.z,r.y),vec2(0.,16.3),vec2(1.45-(r.y-15.5)*.25,.82)))-.05)*fr*up;col=mix(col,top*.7,pk);
      col=mix(col,top*.8,collar);}
    if(tt==4.){float vw=max(0.,(r.y-16.9)*.42);float v=rigAA(abs(r.z)-vw)*fr*step(16.9,r.y);col=mix(col,inn,v);
      col=mix(col,top*.76,rigAA(abs(abs(r.z)-vw-.07)-.045)*fr*step(16.9,r.y));
      col=mix(col,top*.74,rigAA(abs(rigBox(vec2(r.z,r.y),vec2(-1.25,17.75),vec2(.42,.5)))-.035)*fr);
      col=mix(col,inn,rigAA(rigBox(vec2(r.z,r.y),vec2(1.2,18.75),vec2(.36,.22))-.02)*fr);
      col=mix(col,vec3(.9),rigAA(rigBox(vec2(r.z,r.y),vec2(1.2,18.75),vec2(.24,.08)))*fr);}
  }else if(k==8){ // arm: sleeve, cuff, skin, hand
    vec3 skin=rigU(vC0.x),top=rigU(vC0.y),trim=rigU(vC0.z);
    bool lng=tt==1.||tt==2.||tt==4.||tt==6.;float end=lng?13.35:18.2;
    float sl=rigAA(end-r.y);col=mix(skin,top,sl);
    if(stripes>.5&&!lng&&tt!=5.)col=mix(col,trim,rigAA(abs(fract(r.y*.8)-.5)-.16)*sl);
    float cuff=rigAA(abs(r.y-end-.2)-.18)*sl;col=mix(col,tt==3.?trim:top*.8,cuff*(tt==4.?.4:1.));
  }else if(k==10){ // leg: trousers / shorts / skirt legs, socks
    vec3 bot=rigU(vC1.x),low=rigU(vC1.y),sock=rigU(vC2.z);
    col=mix(low,bot,rigAA(8.6-r.y));
    float sh=step(.02,distance(low,bot));col=mix(col,bot*.78,rigAA(abs(r.y-8.75)-.14)*sh);
    col=mix(col,sock,rigAA(r.y-2.25));
    if(tt!=4.&&tt!=5.)col=mix(col,bot*.66,rigAA(abs(r.y-14.72)-.2));
  }else if(k==11){ // shoe: sole, toe cap, laces
    vec3 sh=rigU(vC1.z);float l=dot(sh,vec3(.2126,.7152,.0722));vec3 sole=l>.45?vec3(.3,.29,.27):vec3(.8,.78,.74);
    col=mix(sh,sole,rigAA(r.y-.4));
    col=mix(col,mix(sh,sole,.3),rigAA(r.y-.85)*smoothstep(2.05,2.25,r.x)*(1.-rigAA(r.y-.4)));
    float lz=abs(abs(r.z)-1.12);float lace=rigAA(lz-.26)*rigAA(abs(fract((r.x-.45)*2.4)-.5)-.13)*step(.45,r.x)*step(r.x,1.75)*step(1.,r.y);
    col=mix(col,l>.45?vec3(.85):vec3(.12),lace*.8);
  }else if(k==3){ // head: stylized face drawn on the front
    vec3 skin=rigU(vC0.x),hair=rigU(vC1.w);col=skin;
    vec3 q=r-vec3(${G(HC[0])},${G(HC[1])},${G(HC[2])});
    float fz=smoothstep(.75,1.25,q.x);
    if(fz>0.){
      vec2 f=vec2(abs(q.z),q.y);float sx=q.z>=0.?1.:-1.;
      col=mix(col,col*vec3(1.07,.88,.86),.4*fz*(1.-smoothstep(0.,.36,length(f-vec2(1.0,-.5)))));
      vec2 e=f-vec2(.6,.0);
      if(whites>.5){float wd=(length(e/vec2(.27,.25))-1.)*.25;col=mix(col,vec3(.93,.92,.9),rigAA(wd)*fz);
        vec2 ie=vec2(q.z-sx*.6-.02*sx,q.y+.01);float idd=(length(ie/vec2(.17,.22))-1.)*.17;col=mix(col,vec3(.04,.03,.025),rigAA(idd)*rigAA(wd)*fz);
        col=mix(col,vec3(.03,.02,.02),rigAA(abs(wd+.0)-.018)*step(0.,e.y)*fz);}
      else{float ed=(length(e/vec2(.19,.26))-1.)*.19;col=mix(col,vec3(.035,.026,.022),rigAA(ed)*fz);}
      float eye=rigAA((length(e/vec2(.21,.27))-1.)*.2);
      col=mix(col,vec3(.97),rigAA(length(vec2(q.z-sx*.6+.06,q.y-.09))-.055)*eye*fz);
      if(lash>.5)col=mix(col,vec3(.03),rigAA(rigSeg(f,vec2(.76,.17),vec2(.86,.25),.03))*fz);
      float lift=fv==3.?.06:fv==2.?-.02:0.;float tilt=fv==1.?.035:.012;
      vec3 brow=mix(hair*.62,vec3(.02),.15);
      col=mix(col,brow,rigAA(rigSeg(f,vec2(.38,.44+lift+tilt),vec2(.84,.43+lift),.052))*fz);
      float mr=fv==2.?.36:.46;vec2 mc=vec2(0.,-1.16+mr);
      float md=abs(length(vec2(q.z,q.y)-mc)-mr)-.042;
      float mm=rigAA(md)*rigAA(abs(q.z)-(fv==1.?.3:.25))*step(q.y,mc.y-mr*.45);
      vec3 lip=skin*vec3(.52,.3,.3);col=mix(col,lip,mm*fz);
    }
  }else if(k==2||k==4){col=rigU(vC0.x);if(k==2)col*=.74+.26*smoothstep(22.6,21.6,r.y);}
  else if(k==5){vec3 h=rigU(vC1.w);col=h*(.9+.1*sin(r.z*9.+r.x*5.+r.y*2.5));}
  else if(k==6||k==17||k==19){col=rigU(vC2.x);if(k==19)col*=.92+.08*sin(atan(r.z,r.x)*5.+r.y*2.);}
  else if(k==18){vec3 h=rigU(vC2.x);float a=atan(r.z,r.x-${G(HC[0])});col=h*(.84+.16*smoothstep(.25,.75,abs(fract(a*5.)-.5)*2.));}
  else if(k==7){col=vec3(.03,.03,.035);}
  else if(k==12){col=rigU(vC1.x);col=mix(col,col*.78,rigAA(r.y-8.35));}
  else if(k==13||k==14||k==20){col=rigU(vC0.y);if(k==13)col=mix(col,col*.74,rigAA(abs(rigBox(vec2(abs(atan(r.z,r.x)),r.y),vec2(1.15,11.9),vec2(.32,.65)))-.035));}
  else if(k==15){col=rigU(vC2.y);col=mix(col,col*.6,rigAA(abs(r.y-19.95)-.05));}
  else if(k==21){col=rigU(vC2.y)*.82;}
  else if(k==16){col=rigU(vC2.y)*.42+.015;}
  return col*(1.-ins*.42);
}
float rigRough(){int k=int(rigPart()+.5);return k==3||k==2||k==4?.6:k==5?.5:k==11?.55:k==7?.3:k==8?.72:k==15||k==16||k==21?.68:.86;}`;
function patchStandard(shader){
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\n'+RIG_DEFORM+RIG_VARY_V)
    .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(normal);vec3 rigP=vec3(position);rigDeform(rigP,objectNormal);vRest=vec4(position,rig);vC0=aCol0;vC1=aCol1;vC2=aCol2;')
    .replace('#include <begin_vertex>','vec3 transformed=rigP;');
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>','#include <common>\n'+RIG_FRAG)
    .replace('#include <color_fragment>','diffuseColor.rgb*=rigPaint();')
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness*rigRough();');
}
function patchDepth(shader){
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\n'+RIG_DEFORM)
    .replace('#include <begin_vertex>','vec3 rigN=vec3(0.,1.,0.);vec3 transformed=vec3(position);rigDeform(transformed,rigN);');
}
let MAT=null,DEPTH=null;
/** The single material every person uses (crowd and player). */
export function peopleMaterial(){if(!MAT){MAT=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,metalness:0});MAT.name='people';MAT.onBeforeCompile=patchStandard;MAT.customProgramCacheKey=()=>'pta2-people-1'}return MAT}
function peopleDepthMaterial(){if(!DEPTH){DEPTH=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});DEPTH.name='people-depth';DEPTH.onBeforeCompile=patchDepth;DEPTH.customProgramCacheKey=()=>'pta2-people-depth-1'}return DEPTH}

// ---------------------------------------------------------------- geometry building
/** rows: arrays of [x,y,z] (a row of one point is a pole), ordered top→bottom with the angle increasing from +x toward +z. */
function stitch(rows,closed=true){
  const pos=[],idx=[],start=[];
  for(const r of rows){start.push(pos.length/3);for(const v of r)pos.push(v[0],v[1],v[2])}
  for(let j=0;j<rows.length-1;j++){const U=rows[j],L=rows[j+1],u0=start[j],l0=start[j+1],n=Math.max(U.length,L.length),segs=closed?n:n-1;
    for(let k=0;k<segs;k++){const k1=closed?(k+1)%n:k+1;
      if(U.length===1)idx.push(l0+k,u0,l0+k1);else if(L.length===1)idx.push(l0,u0+k,u0+k1);
      else idx.push(l0+k,u0+k,u0+k1,l0+k,u0+k1,l0+k1)}}
  return {pos,idx,closed};
}
function computeNormals(pos,idx){const n=new Float32Array(pos.length);
  for(let t=0;t<idx.length;t+=3){const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3;
    const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const o of [a,b,c]){n[o]+=nx;n[o+1]+=ny;n[o+2]+=nz}}
  for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}return n}
/** Closed pieces: make the winding face outward (positive signed volume). */
function orient(pc){if(!pc.closed)return pc;let v=0;const p=pc.pos,I=pc.idx;
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;v+=p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])-p[a+1]*(p[b]*p[c+2]-p[b+2]*p[c])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c])}
  if(v<0)for(let t=0;t<I.length;t+=3){const s=I[t+1];I[t+1]=I[t+2];I[t+2]=s}return pc}
function superCS(t,p){const c=Math.cos(t),s=Math.sin(t);if(!p||p===2)return [c,s];const e=2/p;return [Math.sign(c)*Math.pow(Math.abs(c),e),Math.sign(s)*Math.pow(Math.abs(s),e)]}
/** Vertical loft: rings top→bottom {y,rx,rz,cx,cz,p}; rx=0 → pole. arc=[a0,a1] for an open surface. */
function loft(rings,seg,{arc=null,p=2,deform=null}={}){
  const rows=rings.map((r,j)=>{if(!(r.rx>0))return [[r.cx||0,r.y,r.cz||0]];const K=arc?seg+1:seg,out=[];
    for(let k=0;k<K;k++){const t=arc?arc[0]+(arc[1]-arc[0])*k/seg:k/seg*TAU,[c,s]=superCS(t,r.p||p);const v=[(r.cx||0)+r.rx*c,r.y,(r.cz||0)+r.rz*s];if(deform)deform(v,t,j,r);out.push(v)}return out});
  return orient(stitch(rows,!arc));
}
/** Horizontal loft along x (shoes): rings front→back {x,r1 (up),r2 (side),cy,cz}. */
function loftX(rings,seg,p=2){
  const rows=rings.map(r=>{if(!(r.r1>0))return [[r.x,r.cy||0,r.cz||0]];const out=[];
    for(let k=0;k<seg;k++){const [c,s]=superCS(k/seg*TAU,p);out.push([r.x,(r.cy||0)+r.r1*c,(r.cz||0)-r.r2*s])}return out});
  return orient(stitch(rows,true));
}
/** Lat-long surface: fn(theta, phi) → [x,y,z]; theta 0 = +x, increasing toward +z; phi 0 = top. */
function sphere(nLat,nLon,fn){const rows=[];
  for(let j=0;j<=nLat;j++){const ph=Math.PI*j/nLat;if(j===0||j===nLat){rows.push([fn(0,ph)]);continue}const r=[];for(let k=0;k<nLon;k++)r.push(fn(k/nLon*TAU,ph));rows.push(r)}
  return orient(stitch(rows,true))}
function ellipsoid(c,r,nLat,nLon,deform=null){return sphere(nLat,nLon,(th,ph)=>{const s=Math.sin(ph),v=[c[0]+r[0]*s*Math.cos(th),c[1]+r[1]*Math.cos(ph),c[2]+r[2]*s*Math.sin(th)];if(deform)deform(v);return v})}
/** Parametric grid: fn(f 0..1 top→bottom, u 0..1 around) → [x,y,z]; closed loops wrap in u. */
function grid(nr,nc,fn,closed){const rows=[];for(let j=0;j<nr;j++){const f=j/(nr-1),r=[];const K=closed?nc:nc+1;for(let k=0;k<K;k++)r.push(fn(f,k/nc));rows.push(r)}return orient(stitch(rows,closed))}
/** Tube along a polyline with an elliptical section (w across "side", h along the normal) and pointed caps. */
function pathTube(pts,w,h,seg,side=[0,0,1]){
  const rows=[];const n=pts.length;
  const T=i=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1;return d.map(x=>x/l)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
  rows.push([pts[0].slice()]);
  for(let i=0;i<n;i++){const t=T(i),N=norm(cross(t,side)),S=norm(cross(N,t)),r=[];
    for(let k=0;k<seg;k++){const a=k/seg*TAU,c=Math.cos(a)*w,s=Math.sin(a)*h;r.push([pts[i][0]+S[0]*c+N[0]*s,pts[i][1]+S[1]*c+N[1]*s,pts[i][2]+S[2]*c+N[2]*s])}rows.push(r)}
  rows.push([pts[n-1].slice()]);
  // rows run along the path, not top→bottom: orient() fixes the winding from the signed volume
  return orient(stitch(rows,true))}
/** Elliptical ring (torus) in the y-z plane at x: radii a (z), b (y), tube radius t. */
function ring(c,a,b,t,n,m,deform=null){const pos=[],idx=[];
  for(let i=0;i<n;i++){const u=i/n*TAU,cu=Math.cos(u),su=Math.sin(u);const ny=su/b,nz=cu/a,l=Math.hypot(ny,nz);
    for(let j=0;j<m;j++){const v=j/m*TAU,cv=Math.cos(v),sv=Math.sin(v);const p=[c[0]+t*sv,c[1]+b*su+t*cv*ny/l,c[2]+a*cu+t*cv*nz/l];if(deform)deform(p);pos.push(...p)}}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;idx.push(a,b,c,a,c,d)}
  return orient({pos,idx,closed:true})}

class Mesher{
  constructor(){this.pos=[];this.nor=[];this.rig=[];this.idx=[]}
  /** shell > 0 adds an inner surface (reversed, marked "inside") so open garments look solid from any side. */
  add(pc,part,shell=0,nfix=null){const n=computeNormals(pc.pos,pc.idx);if(nfix)nfix(pc.pos,n);this.push(pc.pos,n,pc.idx,part);
    if(shell){const ip=pc.pos.slice(),inn=new Float32Array(n.length),ii=[];for(let v=0;v<ip.length;v++){ip[v]-=n[v]*shell;inn[v]=-n[v]}
      for(let t=0;t<pc.idx.length;t+=3)ii.push(pc.idx[t],pc.idx[t+2],pc.idx[t+1]);this.push(ip,inn,ii,part+64)}
    return this}
  push(pos,nor,idx,part){const base=this.pos.length/3;for(let i=0;i<pos.length;i++){this.pos.push(pos[i]);this.nor.push(nor[i])}for(let i=0;i<pos.length/3;i++)this.rig.push(part);for(const i of idx)this.idx.push(base+i)}
  geometry(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.nor,3));
    g.setAttribute('rig',new THREE.Float32BufferAttribute(this.rig,1));g.setIndex(this.idx);g.computeBoundingBox();g.computeBoundingSphere();return g}
}

// ---- body tables (crowd uses the rings without `hi`)
const TORSO=[{y:21.42,rx:0,cx:-.05},{y:21.25,rx:.78,rz:.92,cx:-.05},{y:20.98,rx:1.05,rz:1.8,cx:-.04},{y:20.62,rx:1.3,rz:2.62,cx:-.02},{y:20.05,rx:1.5,rz:2.76,cx:0},
  {y:19.15,rx:1.62,rz:2.7,cx:.06,hi:1},{y:18.2,rx:1.66,rz:2.55,cx:.12},{y:17.1,rx:1.56,rz:2.36,cx:.1,hi:1},{y:16.0,rx:1.45,rz:2.16,cx:.07},{y:15.1,rx:1.44,rz:2.13,cx:.04},{y:14.78,rx:1.53,rz:2.25,cx:.03},{y:15.25,rx:0,cx:.03}];
const HIPS=[{y:15.3,rx:1.28,rz:1.92,cx:.04},{y:15.0,rx:1.36,rz:2.03,cx:.04},{y:14.2,rx:1.56,rz:2.32,cx:0},{y:13.3,rx:1.64,rz:2.42,cx:-.05},{y:12.4,rx:1.56,rz:2.32,cx:-.05}];
const ARM=[{y:20.86,rx:0},{y:20.7,rx:.5,rz:.54},{y:20.36,rx:.84,rz:.88},{y:19.7,rx:.9,rz:.92,hi:1},{y:18.8,rx:.84,rz:.86},{y:17.8,rx:.76,rz:.78,hi:1},{y:16.95,rx:.68,rz:.7},
  {y:16.4,rx:.68,rz:.68,hi:1},{y:15.7,rx:.72,rz:.68,hi:1},{y:14.6,rx:.66,rz:.6,hi:1},{y:13.4,rx:.52,rz:.47},{y:12.85,rx:.62,rz:.38,cx:.06},{y:12.2,rx:.66,rz:.37,cx:.1,hi:1},
  {y:11.6,rx:.6,rz:.34,cx:.12},{y:11.18,rx:.46,rz:.29,cx:.1},{y:10.98,rx:0,cx:.08}];
const LEG=[{y:15.45,rx:0,cz:1.0,cx:.02},{y:15.05,b:1,rx:1,rz:1,cz:1},{y:14.2,b:1,rx:1,rz:1,cz:1,hi:1},{y:13.3,b:1,rx:1,rz:1,cz:1},{y:12.4,b:.5,rx:1.48,rz:1.3,cz:1.15,cx:-.04},{y:11.4,rx:1.36,rz:1.26,cz:1.21},{y:9.7,rx:1.18,rz:1.08,cz:1.22},
  {y:8.3,rx:1.0,rz:.94,cz:1.2,hi:1},{y:7.35,rx:.95,rz:.9,cz:1.18,cx:.06},{y:6.4,rx:.98,rz:.9,cz:1.16,cx:-.04,hi:1},{y:5.2,rx:1.02,rz:.9,cz:1.15,cx:-.12},
  {y:3.9,rx:.84,rz:.75,cz:1.14,cx:-.06,hi:1},{y:2.5,rx:.62,rz:.58,cz:1.13,hi:1},{y:1.5,rx:.56,rz:.54,cz:1.12},{y:1.1,rx:0,cz:1.12}];
const SHOE=[{x:2.98,r1:0,cy:.42},{x:2.82,r1:.26,r2:.42,cy:.44,hi:1},{x:2.4,r1:.42,r2:.62,cy:.5},{x:1.7,r1:.55,r2:.74,cy:.58,hi:1},{x:.95,r1:.68,r2:.76,cy:.7},
  {x:.15,r1:.82,r2:.72,cy:.84},{x:-.6,r1:.8,r2:.66,cy:.82,hi:1},{x:-1.0,r1:.55,r2:.52,cy:.72},{x:-1.12,r1:0,cy:.7}];
const NECK=[{y:22.6,rx:0,cx:-.08},{y:22.4,rx:.66,rz:.68,cx:-.08},{y:21.6,rx:.72,rz:.74,cx:-.06,hi:1},{y:20.75,rx:.8,rz:.82,cx:-.05},{y:20.55,rx:0,cx:-.05}];
const sel=(rings,q)=>rings.filter(r=>q||!r.hi);

/** Point on the (stylized) head surface, pushed out by `off` along its normal. */
function headSurface(th,ph,off=0){
  const sp=Math.sin(ph),dx=sp*Math.cos(th),dy=Math.cos(ph),dz=sp*Math.sin(th),below=Math.max(0,-dy);
  const rx=HR[0]*(dx<0?1.05:.97),ry=HR[1],rz=HR[2]*(1-.26*Math.pow(below,1.5));
  let x=dx*rx+.18*below*below*Math.max(0,dx),y=dy*ry,z=dz*rz;
  let nx=dx/rx,ny=dy/ry,nz=dz/rz;const l=Math.hypot(nx,ny,nz)||1;
  return [HC[0]+x+nx/l*off,HC[1]+y+ny/l*off,HC[2]+z+nz/l*off];
}
/** Point on the side-s half of the hip cross-section at height y, on the ray from that half's centre at angle t. */
function hipContour(y,t,s){const T=HIPS;let r=T[T.length-1];for(let i=1;i<T.length;i++)if(y>=T[i].y){const a=T[i-1],b=T[i],k=clamp((y-b.y)/(a.y-b.y),0,1);r={rx:lerp(b.rx,a.rx,k),rz:lerp(b.rz,a.rz,k),cx:lerp(b.cx,a.cx,k)};break}
  const p=2.3,cx=r.cx,cz=s*r.rz*.5,dx=Math.cos(t),dz=Math.sin(t),inside=(x,z)=>s*z>=-1e-6&&Math.pow(Math.abs((x-r.cx)/r.rx),p)+Math.pow(Math.abs(z/r.rz),p)<=1;
  let lo=0,hi=4;for(let i=0;i<30;i++){const m=(lo+hi)/2;if(inside(cx+dx*m,cz+dz*m))lo=m;else hi=m}return [cx+dx*lo,y,cz+dz*lo]}
function torsoAt(y){const T=TORSO.filter(r=>r.rx>0);if(y>=T[0].y)return T[0];for(let i=1;i<T.length;i++)if(y>=T[i].y){const a=T[i-1],b=T[i],t=(y-b.y)/(a.y-b.y);return {rx:lerp(b.rx,a.rx,t),rz:lerp(b.rz,a.rz,t),cx:lerp(b.cx,a.cx,t)}}return T[T.length-1]}
function torsoX(y,z,front){const r=torsoAt(y),p=2.3,u=Math.min(1,Math.abs(z/r.rz));const k=r.rx*Math.pow(Math.max(0,1-Math.pow(u,p)),1/p);return r.cx+(front?k:-k)}

function addBody(m,q){
  const S=q?18:10,A=q?12:8,L=q?12:8,F=q?12:8;
  m.add(loft(sel(TORSO,q),S,{p:2.3}),P.TORSO);
  m.add(loft(sel(NECK,q),q?12:8),P.NECK);
  m.add(sphere(q?18:9,q?26:12,(th,ph)=>headSurface(th,ph)),P.HEAD);
  m.add(ellipsoid([HC[0]+1.8,23.2,0],[.24,.28,.2],q?6:3,q?10:4),P.FEAT);   // nose
  for(const s of [-1,1]){
    m.add(loft(sel(ARM,q).map(r=>({...r,cz:s*SH_Z})),A),P.ARM);
    if(q)m.add(ellipsoid([.42,12.45,s*(SH_Z-.3)],[.16,.42,.15],4,6),P.ARM);       // thumb
    m.add(loft(sel(LEG,q).map(r=>({...r,cz:s*(r.cz||0)})),L,{deform:(v,t,j,r)=>{if(!r.b)return;const d=hipContour(r.y,t,s);for(let k=0;k<3;k++)v[k]=lerp(v[k],d[k],r.b)}}),P.LEG);
    const sh=loftX(sel(SHOE,q).map(r=>({...r,cz:s*1.12})),F,2.5);for(let i=1;i<sh.pos.length;i+=3)sh.pos[i]=Math.max(0,sh.pos[i]);m.add(sh,P.SHOE);
    m.add(ellipsoid([.02,23.5,s*1.7],[.34,.54,.2],q?6:3,q?10:5),P.FEAT);              // ear
  }
}

// ---- hair and headwear (all on the head bone)
const HL_STD=[[0,.42],[.75,.3],[1.15,.06],[1.45,-.26],[1.75,-.16],[2.1,-.25],[2.6,-.5],[Math.PI,-.58]];
function shell(q,{lat,lon,cover,thick}){const nLat=lat||(q?18:8),nLon=lon||(q?28:14);
  return sphere(nLat,nLon,(th,ph)=>{const dy=Math.cos(ph),a=Math.abs(wrapPi(th)),f=cover(a,dy,th);return headSurface(th,ph,lerp(-.34,thick(a,dy,th),f))})}
const lineCover=(tbl,soft=.09)=>(a,dy)=>smooth(pw(a,tbl)-soft,pw(a,tbl)+soft,dy);
function addHair(m,style,q){
  const H=P.HAIR;
  if(style==='crop')m.add(shell(q,{cover:(a,dy,th)=>smooth(pw(a,HL_STD)-.08,pw(a,HL_STD)+.08,dy+.05*Math.sin(th*11)*smooth(1.3,.2,a)),thick:(a,dy)=>.2+.14*smooth(.2,.9,dy)+.16*Math.max(0,Math.cos(a))*smooth(.45,.85,dy)}),H);
  else if(style==='buzz')m.add(shell(q,{lat:q?14:7,lon:q?24:12,cover:lineCover(HL_STD.map(([x,y])=>[x,y+.04]),.06),thick:()=>.075}),H);
  else if(style==='long'){
    m.add(shell(q,{cover:lineCover([[0,.4],[.5,.3],[.9,.02],[1.25,-.45],[1.7,-.85],[Math.PI,-.85]]),thick:(a,dy)=>.22+.1*smooth(.3,1,dy)-.06*smooth(.2,0,a)*smooth(.6,.9,dy)}),H);
    const tbl=[[0,2.02,1.93,0],[.4,2.1,2.02,-.06],[.75,2.06,2.08,-.14],[1,2.0,2.16,-.2]],a0=.8;
    m.add(grid(q?7:4,q?18:10,(f,u)=>{const t=a0+u*(TAU-2*a0),[,rx,rz,cx]=rowAt(f,tbl),yb=20.95-1.15*smooth(2.0,2.85,Math.abs(wrapPi(t)));
      return [cx+rx*Math.cos(t),lerp(24.55,yb,f),rz*Math.sin(t)]},false),H,.12);
  }else if(style==='ponytail'||style==='bun'){
    m.add(shell(q,{cover:lineCover([[0,.4],[.8,.26],[1.2,.02],[1.5,-.22],[Math.PI,-.45]]),thick:(a,dy)=>.15+.06*smooth(.4,1,dy)}),H);
    if(style==='ponytail'){
      m.add(loft([{y:24.75,rx:0,cx:-1.75},{y:24.45,rx:.42,rz:.45,cx:-1.95},{y:23.8,rx:.52,rz:.55,cx:-2.3},{y:22.9,rx:.52,rz:.5,cx:-2.5,hi:1},{y:21.9,rx:.42,rz:.4,cx:-2.55},
        {y:21.0,rx:.28,rz:.27,cx:-2.45,hi:1},{y:20.4,rx:0,cx:-2.35}].filter(r=>q||!r.hi),q?10:6),H);
      m.add(ellipsoid([-2.0,24.38,0],[.5,.17,.5],q?4:2,q?10:6),P.TIE);
    }else{
      m.add(ellipsoid([-1.5,25.78,0],[.92,.82,.92],q?10:5,q?14:8,v=>{v[1]+=.08*Math.sin(Math.atan2(v[2],v[0]+1.5)*6)*smooth(25.4,26,v[1])}),H);
      if(q)m.add(ring([-1.2,25.25,0],.55,.55,.09,12,5,v=>{const y=v[1]-25.25,x=v[0]+1.2;v[0]=-1.2+x*.8+y*.6;v[1]=25.25+y*.8-x*.6}),P.TIE);
    }
  }else if(style==='afro'){
    m.add(shell(q,{lat:q?20:9,lon:q?30:14,cover:lineCover([[0,.36],[.7,.24],[1.15,0],[1.45,-.2],[1.8,-.12],[2.4,-.4],[Math.PI,-.55]],.12),
      thick:(a,dy,th)=>.72+.32*smooth(-.2,.9,dy)+.08*Math.sin(th*7)*Math.sin(dy*9)}),H);
  }else if(style==='cap'){
    m.add(shell(q,{lat:q?12:6,lon:q?22:12,cover:lineCover(HL_STD,.06),thick:()=>.1}),H);
    m.add(shell(q,{lat:q?16:7,lon:q?26:14,cover:(a,dy)=>smooth(pw(a,[[0,.3],[1.4,.12],[Math.PI,.04]])-.04,pw(a,[[0,.3],[1.4,.12],[Math.PI,.04]])+.04,dy),thick:(a,dy)=>.24+.04*dy}),P.HAT);
    m.add(ellipsoid([2.15,24.42,0],[1.25,.09,1.5],q?5:3,q?16:10,v=>{if(v[0]<1.5)v[0]=lerp(1.2,v[0],.5);v[1]-=Math.max(0,v[0]-1.9)*.14}),P.HAT);
    if(q)m.add(ellipsoid([HC[0],26.22,0],[.17,.09,.17],3,6),P.HAT);
  }else if(style==='beanie'){
    m.add(shell(q,{lat:q?12:6,lon:q?22:12,cover:lineCover(HL_STD,.06),thick:()=>.1}),H);
    const ln=[[0,.44],[1.3,.1],[Math.PI,-.04]];
    m.add(shell(q,{lat:q?16:8,lon:q?26:14,cover:(a,dy)=>smooth(pw(a,ln)-.03,pw(a,ln)+.03,dy),thick:(a,dy)=>.3+.12*(1-smooth(pw(a,ln)+.08,pw(a,ln)+.18,dy))+.18*smooth(.55,1,dy)}),P.KNIT);
  }else if(style==='scarf'){
    m.add(shell(q,{lat:q?18:8,lon:q?28:14,cover:(a,dy)=>smooth(.82,1.1,Math.pow(a/1.02,2)+Math.pow((dy+.12)/.66,2)),thick:(a,dy)=>.24+.08*smooth(0,1,dy)}),P.HAT);
    const tbl=[[0,.98,1.02,-.04],[.35,1.28,1.42,-.02],[.7,1.62,1.9,0],[1,1.9,2.18,.04]];
    m.add(grid(q?6:4,q?24:14,(f,u)=>{const t=u*TAU,[,rx,rz,cx]=rowAt(f,tbl),yb=20.95-1.35*Math.pow(Math.abs(Math.cos(t)),1.2);
      return [cx+rx*Math.cos(t),lerp(22.65,yb,f),rz*Math.sin(t)]},true),P.SCARF,.1);
  }
}
// ---- optional garments and accessories
function addSkirt(m,q){const tbl=[[0,1.5,2.18,.05],[.27,1.78,2.52,-.03],[.6,2.12,2.78,0],[1,2.42,2.95,.05]];
  m.add(grid(q?7:4,q?20:12,(f,u)=>{const t=u*TAU,[,rx,rz,cx]=rowAt(f,tbl),[c,s]=superCS(t,2.2);return [cx+rx*c,15.45-f*7.45,rz*s]},true),P.SKIRT,.08)}
function addCoat(m,q){const tbl=[[0,1.52,2.2,.07],[.35,1.8,2.6,-.04],[.5,1.9,2.68,-.06],[1,2.12,2.76,-.08]],a0=.3;
  m.add(grid(q?8:4,q?22:12,(f,u)=>{const t=a0+u*(TAU-2*a0),[,rx,rz,cx]=rowAt(f,tbl),[c,s]=superCS(t,2.3);return [cx+rx*c,15.95-f*7.15,rz*s]},false),P.COAT,.08);
  m.add(grid(q?4:3,q?16:10,(f,u)=>{const t=.55+u*(TAU-1.1);return [-.05+lerp(.98,1.2,f)*Math.cos(t),lerp(21.62,20.75,f),lerp(1.1,1.62,f)*Math.sin(t)]},false),P.COLLAR,.06)}
function addHood(m,q){m.add(ellipsoid([-1.42,20.55,0],[.72,.82,1.5],q?8:4,q?14:8),P.HOOD);m.add(ellipsoid([-1.0,21.22,0],[.52,.42,1.02],q?6:3,q?12:8),P.HOOD)}
function addPack(m,q){
  m.add(loft([{y:20.45,rx:0,cx:-2.45},{y:20.3,rx:.75,rz:1.5,cx:-2.45},{y:19.9,rx:.95,rz:1.75,cx:-2.5},{y:16.0,rx:1.0,rz:1.8,cx:-2.55},{y:15.5,rx:.8,rz:1.6,cx:-2.5},{y:15.35,rx:0,cx:-2.5}],q?16:10,{p:4}),P.PACK);
  m.add(loft([{y:18.05,rx:0,cx:-3.38},{y:17.95,rx:.32,rz:1.15,cx:-3.4},{y:16.1,rx:.36,rz:1.25,cx:-3.42},{y:15.95,rx:0,cx:-3.4}],q?12:8,{p:4}),P.POCKET);
  for(const s of [-1,1]){const z=s*1.42,pts=[[torsoX(19.0,z,false)-.6,19.0,z],[torsoX(20.3,z,false)-.12,20.3,z],[-.55,21.12,z],[.12,21.22,z],[.78,20.98,z],
      [torsoX(20.3,z,true)+.12,20.3,z],[torsoX(19.3,s*1.48,true)+.12,19.3,s*1.48],[torsoX(18.2,s*1.55,true)+.12,18.2,s*1.55],[torsoX(17.1,s*1.66,true)+.11,17.1,s*1.66],[torsoX(16.2,s*1.85,true)+.08,16.2,s*1.85]];
    m.add(pathTube(q?pts:pts.filter((_,i)=>i!==3&&i!==6&&i!==8),.3,.09,q?8:4),P.STRAP)}
}
function addGlasses(m,q){const n=q?18:8,t=q?6:3;
  for(const s of [-1,1]){m.add(ring([2.02,23.74,s*.64],.35,.28,.055,n,t,v=>{v[0]-=Math.max(0,Math.abs(v[2])-.64)*.3}),P.GLASSES);
    m.add(pathTube([[1.9,23.82,s*.98],[1.48,23.86,s*1.66],[.05,23.88,s*1.86]],.05,.05,q?5:3),P.GLASSES)}
  m.add(pathTube([[2.06,23.8,-.3],[2.13,23.86,0],[2.06,23.8,.3]],.05,.05,q?5:3),P.GLASSES)}
const EXTRAS={skirt:addSkirt,coat:addCoat,hood:addHood,pack:addPack,glasses:addGlasses};
const GEO=new Map();
function baseGeometry(name){if(GEO.has(name))return GEO.get(name);const m=new Mesher();
  if(name==='body')addBody(m,0);else if(name.startsWith('hair_'))addHair(m,name.slice(5),0);else EXTRAS[name](m,0);
  const g=m.geometry();GEO.set(name,g);return g}
const PLAYER_TRIS=6000,EXTRA_COST=['coat','pack','glasses','skirt','hood'];
/** Hi-detail single figure. If a style combination would pass the player budget, accessories drop to crowd detail, largest first. */
function figureGeometry(st,q=1){const order=st.extras.slice().sort((a,b)=>EXTRA_COST.indexOf(a)-EXTRA_COST.indexOf(b));
  for(let low=0;;low++){const m=new Mesher();addBody(m,q);addHair(m,st.hairStyle,q);for(const e of st.extras)EXTRAS[e](m,q&&order.indexOf(e)>=low?q:0);
    const g=m.geometry();if(!q||low>=order.length||g.index.count/3<=PLAYER_TRIS)return g;g.dispose()}}

// ---------------------------------------------------------------- styles
const _c=new THREE.Color();
const hexOf=(v,fallback)=>{try{if(v===undefined||v===null||v==='')return _c.set(fallback).getHex();return _c.set(v).getHex()}catch{return _c.set(fallback).getHex()}};
const shade=(hex,k)=>{_c.setHex(hex);const h={h:0,s:0,l:0};_c.getHSL(h);_c.setHSL(h.h,h.s,clamp(h.l*k,0,1));return _c.getHex()};
/** Resolve a person's look. o: {skin, shirt, pants, hair, shoes, style, hairStyle, top, bottom, glasses, backpack, hat, pack, inner, trim, coat, stripes}. */
export function resolveStyle(o={},seed=0,player=false){
  o=o||{};const u=k=>hash(seed,k);
  const pre=typeof o.style==='string'?(PRESET[o.style]||{}):(o.style&&typeof o.style==='object'?o.style:{});
  let top=[o.top,pre.top].find(t=>TOP_ID[t]!==undefined)||(player?'jacket':weighted([['tshirt',30],['hoodie',16],['jacket',15],['polo',12],['sweater',9],['dress',9]],u(1)));
  if(top==='tee')top='tshirt';
  let bottom=[o.bottom,pre.bottom].find(b=>b==='pants'||b==='shorts'||b==='skirt')||(top==='labcoat'||player?'pants':weighted([['pants',72],['shorts',17],['skirt',11]],u(2)));
  if(top==='dress')bottom='skirt';
  const hairStyle=[o.hairStyle,pre.hairStyle,pre.hair].find(h=>HAIR_STYLES.includes(h))||(player?'crop':weighted([['crop',17],['buzz',11],['long',15],['ponytail',12],['bun',9],['afro',13],['cap',9],['beanie',7],['scarf',7]],u(3)));
  const glasses=!!(o.glasses??pre.glasses??(!player&&u(4)<.22));
  let backpack=o.backpack??pre.backpack;if(backpack===undefined)backpack=player||(top!=='labcoat'&&u(5)<.28);backpack=!!backpack;
  const skin=hexOf(o.skin,pick(SKIN,u(10))),shirt=hexOf(o.shirt,pick(SHIRTS,u(11))),pants=hexOf(o.pants,pick(PANTS,u(12))),hair=hexOf(o.hair,pick(HAIR,u(13)));
  const shoes=hexOf(o.shoes,pick(SHOES,u(14))),hat=hexOf(o.hat,pick(HATS,u(15))),pack=hexOf(o.pack,player?'#e3a23b':pick(PACKS,u(16)));
  let topC=shirt,inner=shirt,trim=shade(shirt,.8);const stripes=(top==='tshirt'||top==='sweater'||top==='polo')&&!!(o.stripes??pre.stripes??(!player&&u(19)<.22));
  if(top==='labcoat'){topC=hexOf(o.coat,'#f3f5f6');inner=shirt;trim=shade(topC,.8)}
  else if(top==='jacket'){inner=hexOf(o.inner,player?'#f4f3ee':pick(TEES,u(17)));trim=hexOf(o.trim,'#2a2d33')}
  else if(top==='hoodie'){inner=hexOf(o.inner,'#f1f0ea');trim=shade(shirt,.75)}
  else if(top==='polo'){trim=hexOf(o.trim,u(18)<.5?'#f4f3ee':shade(shirt,.62))}
  if(stripes)trim=hexOf(o.trim,pick(STRIPES.filter(c=>hexOf(c)!==shirt),u(20)));
  const bottomC=top==='dress'?topC:pants;let legLow=bottomC,sock=bottomC;
  if(bottom==='shorts'){legLow=skin;sock=hexOf(pick(['#f4f4f0','#e9e6df','#2b2d31'],u(21)))}
  else if(bottom==='skirt'){const tights=u(22)<.3;legLow=tights?hexOf(pick(['#2b2a33','#4a3b4f','#3a3f52'],u(23))):skin;sock=tights?legLow:(u(24)<.5?hexOf('#f4f4f0'):skin)}
  const face=Math.floor(u(25)*4),lashes=u(26)<.45,whites=!!(o.eyeWhites??player);
  const flags=TOP_ID[top]|(stripes?8:0)|(face<<5)|(lashes?128:0)|(whites?256:0);
  const extras=[];if(bottom==='skirt')extras.push('skirt');if(top==='labcoat')extras.push('coat');if(top==='hoodie'&&!backpack)extras.push('hood');if(backpack)extras.push('pack');if(glasses)extras.push('glasses');
  return {top,bottom,hairStyle,glasses,backpack,extras,cols:[skin,topC,trim,inner,bottomC,legLow,shoes,hair,hat,pack,sock,flags],
    height:player?1:.95+.1*u(30),width:player?1:.95+.1*u(31)};
}

// ---------------------------------------------------------------- pose (shared by the crowd and the player)
/** Writes 20 joint values into o (Float32Array): see the aPose layout in RIG_DEFORM. No allocations. */
function computePose(o,phase,amp,time,wave,waveMix,reduced,seed){
  phase=fin(phase)%TAU;time=fin(time)%100000;let a=clamp(fin(amp),0,1.5);if(reduced)a=Math.min(a,.5);
  const s=Math.sin(phase),c=Math.cos(phase),jog=smooth(1,1.2,a),walk=Math.min(a,1);
  const hipA=a*(.44+.16*jog);let hipL=s*hipA,hipR=-s*hipA;
  const kA=a*(.95+.55*jog),kl=Math.max(0,Math.cos(phase+.45)),kr=Math.max(0,Math.cos(phase+Math.PI+.45));
  let kneeL=-(.05+.1*jog)-kA*kl*kl,kneeR=-(.05+.1*jog)-kA*kr*kr;
  let bob=(1-jog)*(-12.6*(1-Math.cos(hipA*s))+.18*a*c*c)+jog*(-1.1+.9*Math.abs(s)),shift=0;
  const armA=a*(.38+.3*jog);let shL=-s*armA+.05*jog,shR=s*armA+.05*jog,abL=.075+.03*a,abR=-(.075+.03*a);
  let elL=.12+.2*a+.95*jog+Math.max(0,shL)*.4,elR=.12+.2*a+.95*jog+Math.max(0,shR)*.4;
  let pTw=-s*.1*a,pRoll=-c*.04*a,sLean=-(.03*walk+.13*jog),sRoll=c*.025*a,sTw=s*.2*a;
  let hNod=-sLean*.8,hTurn=-(pTw+sTw)*.9,hTilt=-(pRoll+sRoll)*.5;
  const idle=1-smooth(0,.3,a);
  if(idle>0){const t=time+seed*17.3,m=idle*(reduced?.25:1),br=Math.sin(t*1.6)*.5+.5,ws=Math.sin(t*.37+seed*2.1),look=Math.sin(t*.23+seed*5.3)*Math.sin(t*.13+seed*1.7);
    bob+=m*(.07*br-.05*Math.abs(ws));shift+=m*.14*ws;pRoll-=m*.025*ws;sRoll+=m*.03*ws;sLean+=m*.015*(br-.5);
    hTilt+=m*.035*ws;hTurn+=m*(reduced?0:.4*look);hNod+=m*(.03*Math.sin(t*.29+seed)-.02);
    const rl=Math.max(0,ws)*m,rr=Math.max(0,-ws)*m;kneeL-=.14*rl;hipL+=.07*rl;kneeR-=.14*rr;hipR+=.07*rr;
    abL+=m*.02*br;abR-=m*.02*br;shL+=m*.03*Math.sin(t*.5+1);shR+=m*.03*Math.sin(t*.43+2);elL+=m*.1;elR+=m*.1}
  if(waveMix>0){const w=Math.min(1,waveMix),ph=fin(wave)*6.5%TAU,k=reduced?.35:1;
    shR+=(2.94-shR)*w;abR+=(.5+.28*k*Math.sin(ph)-abR)*w;elR+=(.38+.14*k*Math.sin(ph+1.2)-elR)*w;hTilt-=.05*w;hNod+=.05*w;sRoll-=.03*w}
  o[0]=bob;o[1]=shift;o[2]=pRoll;o[3]=pTw;o[4]=sLean;o[5]=sRoll;o[6]=sTw;o[7]=hNod;o[8]=hTurn;o[9]=hTilt;
  o[10]=hipL;o[11]=hipR;o[12]=kneeL;o[13]=kneeR;o[14]=shL;o[15]=shR;o[16]=abL;o[17]=abR;o[18]=elL;o[19]=elR;
}
function addInstanceAttrs(geo,n){const pose=[],col=[];
  for(let k=0;k<5;k++){const a=new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1,n)*4),4);a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('aPose'+k,a);pose.push(a)}
  for(let k=0;k<3;k++){const a=new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1,n)*4),4);geo.setAttribute('aCol'+k,a);col.push(a)}
  return {pose,col}}
function writePose(attrs,j,src){const o=j*4;for(let k=0;k<5;k++){const a=attrs[k].array,b=k*4;a[o]=src[b];a[o+1]=src[b+1];a[o+2]=src[b+2];a[o+3]=src[b+3]}}
function writeCols(attrs,j,src,s0=0){const o=j*4;for(let k=0;k<3;k++){const a=attrs[k].array,b=s0+k*4;a[o]=src[b];a[o+1]=src[b+1];a[o+2]=src[b+2];a[o+3]=src[b+3]}}

// ---------------------------------------------------------------- player
/** Articulated, animated player figure (faces +x, feet at y=0, ≈26 units tall). One draw call. */
export function makeHuman({skin='#c68642',shirt='#14a38f',pants='#2d3a4e',hair='#1c1713',shoes='#f4f4f2',backpack=true,style,...more}={}){
  const seed=Number.isFinite(more.seed)?more.seed:7;
  const st=resolveStyle({skin,shirt,pants,hair,shoes,backpack,style,...more},seed,true);
  const geo=figureGeometry(st,1),{pose,col}=addInstanceAttrs(geo,1);writeCols(col,0,Float32Array.from(st.cols));
  const mesh=new THREE.InstancedMesh(geo,peopleMaterial(),1);mesh.castShadow=true;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.customDepthMaterial=peopleDepthMaterial();mesh.name='person';
  const g=new THREE.Group();g.name='human';g.add(mesh);
  g.userData={mesh,style:st,seed,pose:new Float32Array(20),attrs:pose,triangles:geo.index.count/3};
  poseHuman(g,0,0,0,false);return g;
}
/** Pose the player figure. phase: stride phase (radians); amp 0 idle, ~1 walk, >1 jog; time drives idle motion; reduced = gentler.
 * Optional wave (time value, 0 = off) raises the right arm and waves. No allocations. */
export function poseHuman(h,phase,amp,time,reduced,wave=0){const u=h&&h.userData;if(!u||!u.attrs)return;
  computePose(u.pose,phase,amp,time,wave,wave?1:0,!!reduced,u.seed||0);writePose(u.attrs,0,u.pose);for(let k=0;k<5;k++)u.attrs[k].needsUpdate=true}
/** Helm stance on the harbor launch: standing idle with both hands forward on the wheel. No allocations. */
export function poseHelm(h,time,reduced){const u=h&&h.userData;if(!u||!u.attrs)return;const o=u.pose;computePose(o,0,0,time,0,0,!!reduced,u.seed||0);
  o[8]*=.3;o[14]=o[15]=.9;o[18]=o[19]=1.15;writePose(u.attrs,0,o);for(let k=0;k<5;k++)u.attrs[k].needsUpdate=true}

// ---------------------------------------------------------------- crowd
const VARIANTS=[...HAIR_STYLES.map(h=>'hair_'+h),'skirt','coat','hood','pack','glasses'];
const MAXM=8;
/** Instanced crowd: one body mesh for everyone plus packed variant meshes (hair styles, skirts, coats, hoods, packs, glasses).
 * ≈15 draw calls for any number of people; each person is drawn in exactly one hair variant. */
export class Crowd{
  constructor(parent,count,{cast=true}={}){
    count=Math.max(0,Math.floor(fin(count)));this.count=count;this.parts={};this.list=[];
    const mat=peopleMaterial(),depth=peopleDepthMaterial(),cap=Math.max(1,count);
    for(const name of ['body',...VARIANTS]){const geo=baseGeometry(name).clone(),{pose,col}=addInstanceAttrs(geo,cap);
      const mesh=new THREE.InstancedMesh(geo,mat,cap);mesh.instanceMatrix.array.fill(0);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.castShadow=cast;mesh.receiveShadow=false;mesh.customDepthMaterial=depth;mesh.name='crowd-'+name;
      if(parent)parent.add(mesh);const p={name,mesh,pose,col,members:new Int32Array(cap),n:0,tris:geo.index.count/3};this.parts[name]=p;this.list.push(p)}
    this.index=new Map(this.list.map((p,i)=>[p.name,i]));
    this.memM=new Uint8Array(cap*MAXM);this.memS=new Int32Array(cap*MAXM);this.memN=new Uint8Array(cap);
    this.cols=new Float32Array(cap*12);this.scl=new Float32Array(cap*2).fill(1);this.styles=new Array(count);
    this.waveMix=new Float32Array(cap);this.pose=new Float32Array(20);this.mtx=new Float32Array(16);
    this.clock=0;this.dt=1/60;this.last=-1;this.colorsDirty=true;
    for(let i=0;i<count;i++)this.assign(i,{});
    this.pack();
  }
  assign(i,o){const st=resolveStyle(o,i*7+3,false);this.styles[i]=st;for(let k=0;k<12;k++)this.cols[i*12+k]=st.cols[k];this.scl[i*2]=st.height;this.scl[i*2+1]=st.width;
    const b=i*MAXM;let n=0;this.memM[b+n++]=0;this.memM[b+n++]=this.index.get('hair_'+st.hairStyle);for(const e of st.extras)this.memM[b+n++]=this.index.get(e);this.memN[i]=n}
  pack(){for(const p of this.list)p.n=0;
    for(let i=0;i<this.count;i++){const b=i*MAXM;for(let k=0;k<this.memN[i];k++){const p=this.list[this.memM[b+k]],j=p.n++;p.members[j]=i;this.memS[b+k]=j}}
    for(const p of this.list){p.mesh.instanceMatrix.array.fill(0);for(let j=0;j<p.n;j++)writeCols(p.col,j,this.cols,p.members[j]*12);
      p.mesh.count=p.n;p.mesh.visible=p.n>0;p.mesh.instanceMatrix.needsUpdate=true;for(const a of p.col)a.needsUpdate=true}
    this.colorsDirty=false}
  /** Colours (and optional look) for person i. Extra optional fields: style ('tshirt'|'hoodie'|'jacket'|'polo'|'sweater'|'dress'|'skirt'|'shorts'|'labcoat' or
   * {top,bottom,hair}), hairStyle (HAIR_STYLES), shoes, hat, pack, inner, trim, glasses, backpack. Unspecified details vary deterministically by index. */
  setColors(i,o={}){if(!(i>=0&&i<this.count))return;this.assign(i|0,o||{});this.pack()}
  /** Place person i at (x,y,z) facing yaw (same convention as PTA I), with stride phase/amp. opts: {visible, wave (time, >0 waves), scale}. No allocations. */
  set(i,x,y,z,yaw,phase,amp,opts){
    if(!(i>=0&&i<this.count))return;i|=0;let vis=true,wave=0,sc=1;
    if(opts){if(opts.visible===false)vis=false;if(opts.wave)wave=typeof opts.wave==='number'?opts.wave:this.clock;if(opts.scale!==undefined)sc=+opts.scale}
    if(!Number.isFinite(sc))sc=1;
    const wm=this.waveMix[i]+((wave?1:0)-this.waveMix[i])*Math.min(1,this.dt*5);this.waveMix[i]=wm<.002?0:wm;
    const e=this.mtx;
    if(!vis||sc<=0||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))e.fill(0);
    else{computePose(this.pose,phase,amp,this.clock,wave,this.waveMix[i],false,i*.618+.1);
      const yw=fin(yaw),c=Math.cos(yw),s=Math.sin(yw),h=sc*this.scl[i*2],w=sc*this.scl[i*2+1];
      e[0]=c*w;e[1]=0;e[2]=s*w;e[3]=0;e[4]=0;e[5]=h;e[6]=0;e[7]=0;e[8]=-s*w;e[9]=0;e[10]=c*w;e[11]=0;e[12]=x;e[13]=y;e[14]=z;e[15]=1}
    const b=i*MAXM;for(let k=0;k<this.memN[i];k++){const p=this.list[this.memM[b+k]],j=this.memS[b+k];p.mesh.instanceMatrix.array.set(e,j*16);writePose(p.pose,j,this.pose)}
  }
  commit(){const now=(typeof performance!=='undefined'?performance.now():Date.now())/1000;if(this.last>=0)this.dt=clamp(now-this.last,0,.1);this.last=now;this.clock=now%100000;
    for(let q=0;q<this.list.length;q++){const p=this.list[q];if(!p.n)continue;p.mesh.instanceMatrix.needsUpdate=true;for(let k=0;k<5;k++)p.pose[k].needsUpdate=true;
      if(this.colorsDirty)for(let k=0;k<3;k++)p.col[k].needsUpdate=true}
    this.colorsDirty=false}
  /** Draw calls this crowd issues per pass (non-empty variant meshes). */
  get drawCalls(){let n=0;for(const p of this.list)if(p.n)n++;return n}
  /** Triangles this crowd submits per pass. */
  get triangles(){let n=0;for(const p of this.list)n+=p.n*p.tris;return n}
  dispose(){for(const p of this.list){p.mesh.removeFromParent();p.mesh.geometry.dispose();p.mesh.dispose?.()}}
}
