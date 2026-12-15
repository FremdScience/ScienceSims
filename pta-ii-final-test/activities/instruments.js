import {art, panel, select, input, button, escape, note, retry, finish, nextStage} from './bench.js';
import {gradeGauge} from '../missions.js?v=2.0.0';

export const precision = {
  view(s,figure){
    const gauge=cylinder(s);
    return panel(`Precision Tower · cylinder ${(s.stage||0)+1} of 2`,figure(gauge),
      '<p>Read the bottom of the meniscus. Record one estimated digit beyond the smallest marks.</p>'+
      input(s,'reading','Volume',true)+select(s,'unit','Unit',['g','mL','cm']),'Log reading');
  },
  act(s,a){
    if(a!=='submit')return;
    if(!s.reading?.trim()||!s.unit)return note('Enter a reading and select its unit.');
    if(s.unit!=='mL')return retry('The instrument measures liquid volume.');
    if(!/^\d*\.?\d+$/.test(s.reading.trim()))return retry('Record the digits as a decimal reading.');
    const r=gradeGauge(cylinder(s),s.reading.trim());
    if(!r.ok)return retry(r.text);
    if(s.stage)return finish('Both volume tickets are stamped with the precision of their instruments.');
    delete s.reading; delete s.unit; return nextStage(s,'First reading logged. Inspect the spacing on the next cylinder.');
  }
};
function cylinder(s) {
  const fine=Boolean((s.stage||0) !== s.variant%2);
  return fine ? {kind:'cylinder',tool:'cylinder',min:0,max:5,major:1,minor:.1,value:s.variant%2 ? 2.74 : 3.46,unit:'mL'} :
    {kind:'cylinder',tool:'cylinder',min:0,max:50,major:10,minor:1,value:s.variant%2 ? 26.3 : 42.7,unit:'mL'};
}

const massOptions=['Lower','Same','Higher'];
const corners=[[74,24],[234,24],[234,111],[74,111]];
function bagView(s) {
  const stage=s.stage||0, open=stage>=3, gassy=stage>=2, line=(s.corners||[]).map(i=>corners[i].join(','));
  const display=stage<2?'152.4 g':open?'151.8 g':'152.4 g';
  const shape=gassy?'M94 91 Q76 62 101 43 L208 43 Q234 73 212 99 Q159 110 94 98Z':'M93 52 H212 L204 97 Q154 105 99 96Z';
  let g=`<rect x="84" y="112" width="139" height="22" rx="5" fill="#49636c"/><rect x="127" y="115" width="62" height="17" rx="2" fill="#152e32"/><text x="158" y="128" text-anchor="middle">${display}</text><path d="${shape}" fill="#21444d" stroke="#8dc8ce" stroke-width="2"/><path d="M97 92q46 -13 111 0v6H97z" fill="#69c5b8"/>`;
  if(open)g+='<path d="M128 43h52" stroke="#14282e" stroke-width="6"/>';
  if(s.particles && gassy)for(const [x,y] of [[113,67],[141,72],[187,61],...(open?[[150,34],[163,19],[169,7]]:[[127,54],[159,60],[190,78]])]){
    g+=`<g><circle cx="${x}" cy="${y}" r="4" fill="#f4c86b"/><circle cx="${x+5}" cy="${y}" r="3" fill="#96d8df"/></g>`;
  }
  if(line.length)g+=`<polyline points="${line.join(' ')} ${line.length===4?line[0]:''}" fill="none" stroke="#ffd273" stroke-width="2" stroke-dasharray="5 3"/>`;
  return art('Balance reading '+display+'. '+(open?'The bag is open.':'The bag is sealed.'),g);
}
export const boundary = {
  view(s){
    const stage=s.stage||0;
    let controls,submit;
    if(!stage){
      controls='<p>Trace around the sealed bag and everything inside it. Tap the four corner handles around the bag in perimeter order.</p>';
    }else if(stage===1){
      controls=select(s,'prediction','After gas forms inside the sealed bag, how will its mass compare?',massOptions);submit='Run sealed trial';
    }else if(stage===2){
      controls=button('particles',s.particles?'Hide particles':'Show particles',!!s.particles)+select(s,'opened','Predict the reading after opening the bag and letting gas escape.',massOptions); submit='Unzip bag';
    }else{
      controls='<p>The balance has settled. Switch on particle view to trace what left the bag.</p>'+button('particles',s.particles?'Hide particles':'Show particles',!!s.particles)+
        select(s,'crossing','What crossed your system boundary?', ['Gas particles','Liquid droplets','Nothing']);submit='File balance report';
    }
    const handles=stage?'':corners.map(([x,y],i)=>`<button class="boundary-pin" style="left:${100*x/320}%;top:${100*y/140}%" data-m="bench:corner-${i}" aria-label="Mark ${['upper left','upper right','lower right','lower left'][i]} corner">${(s.corners||[]).includes(i)?'✓':'+'}</button>`).join('');
    return panel('Conservation stall · balance',`<div class="bag-overlay">${bagView(s)}${handles}</div>`,controls,submit);
  },
  act(s,a){
    const stage=s.stage||0;
    if(!stage&&a.startsWith('corner-')){
      const i=Number(a.slice(7)); s.corners||=[];
      if(!corners[i]||s.corners.includes(i))return note('Choose the next corner along the edge.');
      if(s.corners.length && Math.abs(i-s.corners.at(-1))===2)return note('Follow the outside edge of the bag.');
      s.corners.push(i);
      if(s.corners.length===4)return nextStage(s,'Boundary closed around the bag and its contents.');
      return note('Continue along the outside edge.');
    }
    if(a==='particles'){s.particles=!s.particles;return note('Particle view '+(s.particles?'on.':'off.'))}
    if(a!=='submit')return;
    if(stage===1){
      if(!s.prediction)return note('Predict the sealed reading first.');
      if(s.prediction!=='Same')return retry('Follow the boundary. Could any of the new gas escape the sealed bag?');
      return nextStage(s,'Gas formed. The sealed balance still reads 152.4 g.');
    }
    if(stage===2){
      if(!s.opened)return note('Predict the open reading first.');
      if(s.opened!=='Lower')return retry('Some gas will leave the bag. Consider which particles will still be on the balance.');
      s.particles=true; return nextStage(s,'The seal opened. Gas escaped into the room.');
    }
    if(!s.crossing)return note('Select what crossed the boundary.');
    if(s.crossing!=='Gas particles')return retry('Trace the particles through the opening above the liquid.');
    return finish('The sealed trial kept every atom on the balance. The open reading fell when gas crossed into the surroundings.');
  }
};

const specimens=[{protons:16,neutrons:17,electrons:18,symbol:'S'},{protons:12,neutrons:13,electrons:10,symbol:'Mg'}];
export const isotope = {
  view(s){
    const p=specimens[s.variant%2], charge=s.charge||'';
    const graphic=art('Particle inventory and proposed isotope label',`<text x="18" y="29">Particle scan</text><text x="18" y="57">${p.protons} protons</text><text x="18" y="82">${p.neutrons} neutrons</text><text x="18" y="107">${p.electrons} electrons</text><rect x="169" y="24" width="131" height="91" rx="8" fill="#233f46"/><text x="214" y="77" style="font-size:29px">${escape(s.symbol||'X')}</text><text x="204" y="54" text-anchor="end">${escape(s.mass||'A')}</text><text x="204" y="95" text-anchor="end">${escape(s.atomic||'Z')}</text><text x="270" y="55">${escape(charge||'?')}</text>`);
    return panel('Museum · isotope engraver',graphic,'<p>Build the exhibit label from the scanner readings. Use the periodic table to identify the element.</p>'+input(s,'symbol','Element symbol')+input(s,'mass','Mass number',true)+input(s,'atomic','Atomic number',true)+select(s,'charge','Ion charge',['2−','1−','0','1+','2+']),'Engrave label');
  },
  act(s,a){
    if(a!=='submit')return;
    const p=specimens[s.variant%2];
    if(!s.symbol||!s.mass||!s.atomic||!s.charge)return note('Complete all four positions of the isotope label.');
    if(s.symbol.trim()!==p.symbol||Number(s.atomic)!==p.protons)return retry('Use the proton count as the atomic number and look up its chemical symbol.');
    if(Number(s.mass)!==p.protons+p.neutrons)return retry('Mass number counts protons plus neutrons.');
    if(s.charge!==(p.protons>p.electrons?'2+':'2−'))return retry('Compare positive protons with negative electrons to find the net charge.');
    return finish(`Exhibit mounted. ${p.symbol}-${p.protons+p.neutrons} carries a ${s.charge} charge.`);
  }
};
