import {art, button, panel, select, input, note, retry, finish, nextStage} from './bench.js';

const equations=['m × SH × |ΔT|','m × Hf','m × Hv'];
const phases=['Gas','Gas + liquid','Liquid','Liquid + solid','Solid'];
function cargo(s){
  const cold=s.variant%2 ? 40 : 20, hot=cold+60, mass=s.variant%2 ? 30 : 25;
  return {cold,hot,mass,temperatures:[hot+20,hot,hot,cold,cold,cold-20]};
}
// Steady extraction: widths scale with the energy removed per gram in each segment.
const time=[0,20,260,380,440,460];
function trace(s, segment) {
  const {temperatures}=cargo(s), x=t=>46+t*.55, y=t=>138-t*.9;
  const points=temperatures.map((t,i)=>[x(time[i]),y(t)]);
  let g='';
  for(let t=0;t<=120;t+=20)g+=`<path d="M43 ${y(t)}H307" stroke="#30464e"/><text x="37" y="${y(t)+4}" text-anchor="end">${t}</text>`;
  g+='<text x="8" y="15">°C</text><text x="159" y="164" text-anchor="middle">Time · energy removed at a steady rate →</text>';
  for(let i=0;i<5;i++){
    const [ax,ay]=points[i],[bx,by]=points[i+1],active=i===segment;
    g+=`<path d="M${ax} ${ay}L${bx} ${by}" stroke="${active?'#ffd273':'#84cbd0'}" stroke-width="${active?5:2}"/><text x="${(ax+bx)/2+ (i===4?8:0)}" y="${(ay+by)/2-6}" text-anchor="middle">${i+1}</text>`;
  }
  return art('Cooling curve. Segment '+(segment+1)+' selected. Temperature scale in degrees Celsius.',g,'0 0 320 176');
}
function chamber(segment) {
  const points=[
    [[55,20],[109,42],[160,22],[202,43],[245,21],[263,52],[79,57],[142,62]],
    [[56,18],[130,38],[200,18],[248,39],[124,64],[137,63],[151,65],[164,62]],
    [[106,62],[121,63],[135,61],[148,64],[162,62],[176,64],[190,63],[203,61]],
    [[106,62],[120,60],[134,64],[148,63],[171,64],[184,64],[171,51],[184,51]],
    [[133,63],[146,63],[159,63],[172,63],[133,50],[146,50],[159,50],[172,50]]
  ];
  return art('Chamber particle view · '+phases[segment],'<rect x="32" y="6" width="255" height="68" rx="14" fill="#18353e" stroke="#639498"/>'+
    points[segment].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#9de8de"/>`).join(''),'0 0 320 80');
}
export const cooling = {
  view(s){
    const {mass}=cargo(s), seg=s.segment??1, stage=s.stage||0;
    const readings=cargo(s).temperatures;
    const data='<details class="recorder-data"><summary>Recorder readings</summary><table class="fig-table"><thead><tr><th>Segment</th><th>Start (°C)</th><th>End (°C)</th></tr></thead><tbody>'+readings.slice(1).map((end,i)=>`<tr><th>${i+1}</th><td>${readings[i]}</td><td>${end}</td></tr>`).join('')+'</tbody></table></details>';
    const instrument=trace(s,seg)+chamber(seg)+data+'<div class="bench-buttons" aria-label="Inspect a segment">'+phases.map((_,i)=>button('segment-'+i,String(i+1),seg===i)).join('')+'</div>';
    let controls;
    if(stage===0)controls='<p>Read the two plateau temperatures. Inspect the numbered segments to view the cargo particles.</p>'+input(s,'condense','Condensing point (°C)',true)+input(s,'freeze','Freezing point (°C)',true);
    if(stage===1)controls=select(s,'first','Phases during segment 2',phases)+select(s,'second','Phases during segment 4',phases)+select(s,'energy','Which change releases more energy per gram?', ['Condensing','Freezing','Both equal']);
    if(stage===2 || stage===3)controls=`<p>${mass} g of cargo · liquid SH 2.0 J/(g·°C) · Hf 60 J/g · Hv 240 J/g.</p><p>Find the amount of energy removed during segment ${stage===2?'3 (liquid cooling)':'4 (freezing)'}. Enter a positive amount.</p>`+select(s,'formula','Equation for amount removed',equations)+input(s,'joules','Energy removed (J)',true);
    return panel('H-1 · return voyage recorder',instrument,controls,stage===3?'Release cargo':'Record finding');
  },
  act(s,a){
    if(a.startsWith('segment-')){
      const i=Number(a.slice(8)); if(i>=0&&i<5)s.segment=i;
      return note('Inspect the highlighted interval and chamber.');
    }
    if(a!=='submit')return;
    const {hot,cold,mass}=cargo(s), stage=s.stage||0;
    if(!stage){
      if(!s.condense?.trim()||!s.freeze?.trim())return note('Enter both plateau temperatures.');
      if(Number(s.condense)!==hot||Number(s.freeze)!==cold)return retry('Follow the upper and lower horizontal segments to the temperature axis. Condensation happens first.');
      return nextStage(s,'Temperatures logged. Identify what coexists at each plateau.');
    }
    if(stage===1){
      if(!s.first||!s.second||!s.energy)return note('Complete the two phase labels and the energy comparison.');
      if(s.first!==phases[1]||s.second!==phases[3])return retry('Watch the chamber. The first plateau follows the all-gas interval, and the second follows the all-liquid interval.');
      if(s.energy!=='Condensing')return retry('The longer plateau takes more time at the same energy-removal rate.');
      s.segment=2; return nextStage(s,'Phase labels logged. Calculate the cooling load.');
    }
    if(!s.formula||!s.joules?.trim())return note('Select an equation and enter the amount of energy removed.');
    const slope=stage===2;
    if(s.formula!==equations[slope?0:1])return retry(slope?'This interval changes the liquid temperature. Use its specific heat.':'Temperature holds steady as liquid freezes. Use the heat of fusion.');
    if(Number(s.joules)!==mass*(slope?2*(hot-cold):60))return retry(slope?'Use the difference between the two plateau temperatures and multiply by mass and liquid specific heat.':'Multiply the cargo mass by its heat of fusion in J/g.');
    if(!slope)return finish('Cooling record accepted. Cargo cleared for unloading at the Thermal Docks.');
    delete s.formula; delete s.joules; s.segment=3;
    return nextStage(s,'Liquid cooling load logged. Set the freezer load.');
  }
};

export const heater = {
  view(s){
    const mass=s.variant%2?30:40, remaining=s.remaining??mass,level=72*remaining/mass;
    const g=`<rect x="63" y="20" width="86" height="90" rx="9" fill="#1d353e" stroke="#a3d3d8" stroke-width="3"/><rect x="66" y="${106-level}" width="80" height="${level}" fill="#56bcca"/><path d="M70 117h73" stroke="#ffaf64" stroke-width="6"/><text x="173" y="56">Boiling point · 100 °C</text><text x="173" y="84">${remaining.toFixed(1)} g liquid left</text>`;
    const reference=`<p>Water at its boiling point · batch ${mass.toFixed(1)} g · Hv 2,260 J/g · Hf 334 J/g · 1 kJ = 1,000 J.</p><p>Warming: m × SH × ΔT. Melting: m × Hf. Boiling: m × Hv.</p>`;
    return panel('Steam Barge · heater budget',art('Steam generator. Liquid remaining: '+remaining.toFixed(1)+' g.',g),s.ready?'<p>The liquid has fully vaporized. The harbor launch can collect its return cargo.</p>':reference+input(s,'budget','Total energy for this batch (kJ)',true),s.ready?'Load return cargo':'Test budget');
  },
  act(s,a){
    if(a!=='submit')return;
    if(s.ready)return finish('Steam generator ready. Collect the instrumented cargo for the return voyage.');
    const energy=Number(s.budget),mass=s.variant%2?30:40,need=mass*2.26;
    if(!s.budget?.trim()||!Number.isFinite(energy)||energy<=0)return note('Enter a positive energy budget in kilojoules.');
    s.remaining=Math.max(0,mass-energy/2.26);
    if(Math.abs(energy-need)>.00001)return {redrawWrong:energy<need?'Some liquid remains at 100 °C. Revise the total budget for a fresh identical batch.':'All the water vaporized with energy to spare. Recalculate the budget needed just to finish boiling.'};
    s.ready=true;s.remaining=0;return note('Steam line pressurized. The energy budget matches the batch.');
  }
};
