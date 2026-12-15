import {art, panel, button, select, note, retry, finish, nextStage, escape} from './bench.js';

const tickets=[
  {element:'bromine',z:35,badCore:'[Kr]',core:'[Ar]',tail:'4s² 3d¹⁰ 4p⁵',element2:'sulfur',z2:16,tail2:'3s²',floor:'3p',want:'4'},
  {element:'chlorine',z:17,badCore:'[Ar]',core:'[Ne]',tail:'3s² 3p⁵',element2:'selenium',z2:34,tail2:'4s² 3d¹⁰',floor:'4p',want:'4'}
];
const faults=['Wrong noble-gas core','Overfilled p sublevel','Sublevels filled out of order'];
export const repair={
  view(s){
    const t=tickets[s.variant%2], second=!!s.stage;
    const name=second?t.element2:t.element,z=second?t.z2:t.z;
    const printed=second?`${s.variant%2?'[Ar]':'[Ne]'} ${t.tail2} ${t.floor}⁷`:`${t.badCore} ${t.tail}`;
    const correction=second?select(s,'edit','Reissue with this p electron count',['2','3','4','5','6']):select(s,'edit','Replacement core',['[He]','[Ne]','[Ar]','[Kr]']);
    const slip=art('Faulty garage ticket. '+name+', atomic number '+z+'. '+printed,`<rect x="12" y="13" width="296" height="112" rx="6" fill="#e6e5cf"/><path d="M20 43H300" stroke="#586568" stroke-dasharray="5 3"/><g style="fill:#173237"><text x="26" y="34">ELECTRON VALET · REPAIR ${second?'02':'01'}</text><text x="26" y="67">${escape(name)} · Z = ${z}</text><text x="26" y="99" style="font-size:21px">${printed}</text></g>`);
    return panel('Parking office · faulty ticket',slip,'<p>Find the fault and edit the ticket for a neutral atom.</p>'+select(s,'fault','Diagnosis',faults)+correction,'Reissue ticket');
  },
  act(s,a){
    if(a!=='submit')return;
    const t=tickets[s.variant%2],second=!!s.stage;
    if(!s.fault||!s.edit)return note('Select the fault and enter the repair.');
    if(s.fault!==faults[second?1:0])return retry(second?'Count the spaces in a p sublevel. Three orbitals hold two electrons each.':'Compare the electron count of the printed core with the atomic number.');
    if(s.edit!==(second?t.want:t.core))return retry(second?'Count the electrons already accounted for. Place only the remaining electrons in the p sublevel.':'Find the noble gas immediately before this element.');
    if(second)return finish(`Tickets released. The repaired final sublevel is ${t.floor}⁴, giving neutral ${t.element2} its ${t.z2} electrons.`);
    delete s.fault;delete s.edit;
    return nextStage(s,`Accepted: ${t.core} ${t.tail}. A second ticket has arrived.`);
  }
};

const salts=[{cation:'Ca',anion:'Cl',formula:'CaCl₂'},{cation:'Mg',anion:'F',formula:'MgF₂'}];
function dots(n,x,y){
  const points=[[-6,-23],[22,-5],[-6,23],[-22,-5],[6,-23],[22,5],[6,23],[-22,5]];
  return points.slice(0,n).map(([dx,dy])=>`<circle cx="${x+dx}" cy="${y+dy}" r="2.8" fill="#ffe39b"/>`).join('');
}
function ionsArt(s){
  const salt=salts[s.variant%2], labels=[salt.anion,salt.cation,salt.anion], moves=s.moves||[false,false], counts=[7+Number(moves[0]),2-Number(moves[0])-Number(moves[1]),7+Number(moves[1])];
  return art(labels.map((name,i)=>`${name}, ${counts[i]} dots, ${s['bracket'+i]?'bracketed':'unbracketed'}, charge ${s['q'+i]||'unset'}`).join('. '),
    labels.map((name,i)=>{const x=55+i*101;return `<text x="${x}" y="80" text-anchor="middle" style="font-size:24px">${name}</text>${dots(counts[i],x,72)}${s['bracket'+i]?`<path d="M${x-25} 40h-6v64h6 M${x+25} 40h6v64h-6" fill="none" stroke="#8fe2d3" stroke-width="2"/>`:''}<text x="${x+29}" y="34">${escape(s['q'+i]||'')}</text>`}).join(''));
}
export const ionic={
  view(s){
    const salt=salts[s.variant%2], names=['Left '+salt.anion,salt.cation,'Right '+salt.anion],m=s.moves||[];
    const ions=names.map((name,i)=>`<div class="bench-ion"><b>${name}</b>${button('bracket-'+i,s['bracket'+i]?'Remove brackets':'Add brackets',!!s['bracket'+i])}${select(s,'q'+i,name+' charge',['2−','1−','0','1+','2+'])}</div>`).join('');
    return panel('Ionic Ice Pops · '+salt.formula,ionsArt(s),'<p>Transfer the metal’s valence electrons, enclose each ion in brackets, and label its charge.</p><div class="bench-buttons">'+
      [0,1].map(i=>button('transfer-'+i,(m[i]?'Return electron from ':'Move electron to ')+(i?'right ':'left ')+salt.anion)).join('')+'</div><div class="bench-ions">'+ions+'</div>','Check ionic diagram');
  },
  act(s,a){
    if(a==='transfer-0'||a==='transfer-1'){const i=Number(a.at(-1));s.moves||=[false,false];s.moves[i]=!s.moves[i];return note('Electron transfer diagram updated.')}
    if(/^bracket-[012]$/.test(a)){const k='bracket'+a.at(-1);s[k]=!s[k];return note('Ion brackets updated.')}
    if(a!=='submit')return;
    if(!s.q0||!s.q1||!s.q2)return note('Label each ion’s charge before checking.');
    if(!s.moves?.every(Boolean)||!s.moves.length)return retry('Move one electron from the metal to each halogen to fill both outer shells.');
    if(![0,1,2].every(i=>s['bracket'+i]))return retry('Each ion needs its own pair of brackets.');
    if(s.q0!=='1−'||s.q1!=='2+'||s.q2!=='1−')return retry('The metal lost two electrons. Each halogen gained one. Check the sign and size of each charge.');
    return finish('Two transferred electrons complete both halogen octets. The three ion charges sum to zero.');
  }
};
