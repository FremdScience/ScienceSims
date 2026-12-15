import {art, button, panel, select, note, retry, finish, escape} from './bench.js';

const tests = ['Inspect surface','Test bending','Measure conductivity'];
const families = ['Metal','Nonmetal','Metalloid'];
const batches = [
  [
    {family:'Metal', results:['Shiny','Bends and stays bent','High conductivity']},
    {family:'Metalloid', results:['Shiny','Snaps under pressure','Weak conductivity']},
    {family:'Nonmetal', results:['Dull','Crumbles under pressure','No measurable conductivity']}
  ],
  [
    {family:'Nonmetal', results:['Dull yellow','Breaks into grains','No measurable conductivity']},
    {family:'Metal', results:['Bright surface','Flattens under pressure','High conductivity']},
    {family:'Metalloid', results:['Reflective surface','Cleaves into chips','Weak conductivity']}
  ]
];
const batchFor = s => batches[s.variant % batches.length];
function sampleArt(sample, test) {
  const metal = sample.family === 'Metal', dark = sample.family === 'Nonmetal';
  const fill = dark ? '#af8e55' : '#a7d5e0';
  let shapes = '<path d="M20 110H300" stroke="#7597a1" stroke-width="3"/>';
  if(test === 2) {
    const end = metal ? 255 : dark ? 64 : 110;
    shapes += `<path d="M55 84H265" stroke="#3a585f" stroke-width="18"/><path d="M55 84H${end}" stroke="#79dfc9" stroke-width="18"/><text x="55" y="55">Circuit response</text><text x="52" y="108">low</text><text x="245" y="108">high</text>`;
  } else if(test === 1) {
    shapes += metal ? '<path d="M64 65 Q142 137 245 64" fill="none" stroke="#bde4dc" stroke-width="17"/>' :
      `<path d="M68 84l63 -14 12 13 -20 12 -51 3z M157 85l14 -17 67 13 -9 14z" fill="${fill}"/>`;
  } else {
    shapes += `<path d="M76 66l85 -27 84 22 -78 38z" fill="${fill}"/><path d="M76 66v18l91 28V99z" fill="#47606d"/><path d="M167 99l78 -38v19l-78 32z" fill="#698491"/>`;
  }
  return art(test == null ? 'Sample on the inspection bench' : sample.results[test],shapes);
}
export const samples = {
  view(s) {
    const i=s.index || 0, sample=batchFor(s)[i], seen=s.seen || [];
    const display=sampleArt(sample,s.test) + `<ul class="bench-results">${seen.map(t=>`<li>${escape(tests[t])} · ${escape(sample.results[t])}</li>`).join('')}</ul>`;
    return panel(`Mobile materials lab · crate ${i+1} of 3`,display,
      '<p>Run tests, then pin a result that helps distinguish this sample. Two crates have reflective surfaces.</p><div class="bench-buttons">'+tests.map((t,k)=>button('test-'+k,t,s.test===k)).join('')+'</div>'+
      select(s,'family','Shipping label',families)+select(s,'evidence','Evidence for your label',seen.map(t=>sample.results[t])),'Tag crate');
  },
  act(s,action) {
    const i=s.index || 0, sample=batchFor(s)[i];
    if(action.startsWith('test-')){
      const t=Number(action.slice(5)); if(!tests[t])return;
      s.test=t; s.seen ||= []; if(!s.seen.includes(t))s.seen.push(t);
      return note(sample.results[t]);
    }
    if(action!=='submit')return;
    if(!(s.seen?.length>=2) || !s.family || !s.evidence)return note('Run two tests and select a label and one observed result.');
    if(s.family!==sample.family)return retry('Compare the bend test with the conductivity reading, then revise the shipping label.');
    const evidence=sample.results.indexOf(s.evidence);
    if(evidence<0 || !s.seen.includes(evidence))return note('Pin a result from a test you ran.');
    if(evidence===0 || (evidence===1 && s.family!=='Metal'))return retry('This observation fits more than one crate. Measure conductivity to distinguish these samples.');
    if(i===2)return finish('All three crates have signed evidence tags. Load the samples and take them to Family Reunion Hall.');
    s.index=i+1; s.seen=[]; delete s.test; delete s.family; delete s.evidence;
    return note('Crate tagged and loaded. Inspect the next sample.');
  }
};

const datasets=[
  [{id:'L',radius:148,ie:620},{id:'T',radius:108,ie:985}],
  [{id:'D',radius:105,ie:1050},{id:'J',radius:139,ie:710}]
];
function comparison(s){
  const pair=datasets[s.variant%2], winner=pair.find(e=>e.ie===Math.min(...pair.map(e=>e.ie)));
  return {pair,winner};
}
function shellDiagram(pair) {
  return art('Two atoms in the same period. The valence shell of the larger atom lies farther from its nucleus.',
    pair.map((e,i)=>{const x=80+160*i,r=e.radius/3.2;return `<circle cx="${x}" cy="62" r="${r}" fill="none" stroke="#83cfce" stroke-width="2"/><circle cx="${x}" cy="62" r="18" fill="none" stroke="#668492"/><circle cx="${x}" cy="62" r="6" fill="#ffc86e"/><circle cx="${x+r}" cy="62" r="4" fill="#fcdf7a"/><text x="${x}" y="126" text-anchor="middle">${e.id} · ${e.radius} pm</text>`}).join(''));
}
export const dispatch = {
  view(s){
    const {pair}=comparison(s);
    if(s.verified)return panel('Dispatch accepted',shellDiagram(pair),'<p>The larger atom has the more distant valence shell. Its measured first ionization energy confirms that removing an electron takes less energy.</p>','Send report');
    return panel('Trend Plaza · dispatch records',`<table class="fig-table"><thead><tr><th>Sample</th><th>Radius (pm)</th><th>First IE (kJ/mol)</th></tr></thead><tbody>${pair.map(e=>`<tr><th>${e.id}</th><td>${e.radius}</td><td>${e.ie}</td></tr>`).join('')}</tbody></table>`,
      '<p>Both unknowns are in the same period. Identify the one that loses an electron more easily and attach its two readings.</p>'+
      select(s,'sample','Sample',pair.map(e=>e.id))+select(s,'radius','Radius (pm)',pair.map(e=>String(e.radius)).sort())+
      select(s,'ie','First ionization energy (kJ/mol)',pair.map(e=>String(e.ie)).sort()),'Verify evidence');
  },
  act(s,a){
    if(a!=='submit')return;
    if(s.verified)return finish('The lower first ionization energy and larger radius support the dispatch report.');
    if(!s.sample || !s.radius || !s.ie)return note('Choose a sample and attach both readings.');
    const {winner}=comparison(s);
    if(s.sample!==winner.id || Number(s.radius)!==winner.radius || Number(s.ie)!==winner.ie)return retry('Find the lower ionization energy, then read the radius from that same row.');
    s.verified=true; return note('Report verified. Compare the outer shells before sending.');
  }
};
