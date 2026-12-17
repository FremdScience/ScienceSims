import test from 'node:test';
import assert from 'node:assert/strict';
import {investigations as labs} from '../pta-ii-final-test/activities/index.js';
import {calculate,pressCalculator} from '../pta-ii-final-test/calculator.js';

test('pocket calculator supports precedence, scientific notation, reuse and recovery',()=>{
  assert.equal(calculate('4.25×3.1'),'13.175');
  assert.equal(calculate('25×2×(80−20)'),'3000');
  assert.equal(calculate('2+3×4'),'14');
  assert.equal(calculate('−6÷(−3)'),'2');
  assert.throws(()=>calculate('1÷0'));
  assert.throws(()=>calculate('1.2.4'));
  assert.throws(()=>calculate('3×'));
  const s={};for(const key of ['2','×10ⁿ','−','3','='])pressCalculator(s,key);
  assert.equal(s.result,'0.002');for(const key of ['×','4','='])pressCalculator(s,key);
  assert.equal(s.result,'0.008');pressCalculator(s,'AC');assert.equal(s.expression,'');
});

for(const variant of [0,1]){
  test('sample inspection and evidence, batch '+variant,()=>{
    let s={variant};const lab=labs.samples;
    const cases=variant?[['Nonmetal','No measurable conductivity'],['Metal','High conductivity'],['Metalloid','Weak conductivity']]:[['Metal','High conductivity'],['Metalloid','Weak conductivity'],['Nonmetal','No measurable conductivity']];
    for(const [i,[family,evidence]] of cases.entries()){
      lab.act(s,'test-0');lab.act(s,'test-2');
      Object.assign(s,{family,evidence});
      assert.ok(lab.act({...s,evidence:'Shiny'},'submit').wrong||s.variant===1||i===2);
      s=JSON.parse(JSON.stringify(s));
      assert.ok(lab.act(s,'submit')[i===2?'complete':'note']);
    }
    const d=variant?{sample:'J',radius:'139',ie:'710'}:{sample:'L',radius:'148',ie:'620'};
    const report={variant,...d};
    assert.ok(labs.dispatch.act({...report,radius:'999'},'submit').wrong);
    labs.dispatch.act(report,'submit');assert.ok(report.verified);assert.ok(labs.dispatch.act(report,'submit').complete);
  });
  test('heating budget and return cargo, batch '+variant,()=>{
    const h={variant,budget:'22.6'},mass=variant?30:40;
    assert.ok(labs.heater.act(h,'submit').redrawWrong);assert.equal(Math.round(h.remaining),mass-10);
    h.budget=String(mass*2.26);labs.heater.act(h,'submit');assert.ok(h.ready);assert.ok(labs.heater.act(h,'submit').complete);
    const s={variant,condense:String(variant?100:80),freeze:String(variant?40:20)};
    labs.cooling.act(s,'submit');assert.equal(s.stage,1);
    Object.assign(s,{first:'Gas + liquid',second:'Liquid + solid',energy:'Condensing'});
    labs.cooling.act(s,'submit');assert.equal(s.stage,2);
    const cargoMass=variant?30:25;
    Object.assign(s,{formula:'m × SH × |ΔT|',joules:String(cargoMass*2*60)});
    labs.cooling.act(s,'submit');assert.equal(s.stage,3);
    Object.assign(s,{formula:'m × Hf',joules:String(cargoMass*60)});assert.ok(labs.cooling.act(s,'submit').complete);
  });
  test('precision scales, isotope notation, ticket repairs and ionic construction, batch '+variant,()=>{
    const p={variant,reading:variant?'2.74':'42.7',unit:'mL'};
    labs.precision.act(p,'submit');assert.equal(p.stage,1);
    Object.assign(p,{unit:'mL',reading:variant?'26.3':'3.46'});assert.ok(labs.precision.act(p,'submit').complete);
    const isotope=variant?{symbol:'Mg',atomic:'12',mass:'25',charge:'2+'}:{symbol:'S',atomic:'16',mass:'33',charge:'2−'};
    assert.ok(labs.isotope.act({variant,...isotope},'submit').complete);
    const t={variant,fault:'Wrong noble-gas core',edit:variant?'[Ne]':'[Ar]'};labs.repair.act(t,'submit');assert.equal(t.stage,1);
    Object.assign(t,{fault:'Overfilled p sublevel',edit:'4'});assert.ok(labs.repair.act(t,'submit').complete);
    const i={variant,q0:'1−',q1:'2+',q2:'1−'};assert.ok(labs.ionic.act(i,'submit').wrong);
    for(const action of ['transfer-0','transfer-1','bracket-0','bracket-1','bracket-2'])labs.ionic.act(i,action);
    assert.ok(labs.ionic.act(i,'submit').complete);
    labs.ionic.act(i,'transfer-0');assert.ok(labs.ionic.act(i,'submit').wrong);
  });
}
test('system boundary stays closed until predictions are recorded',()=>{
  const s={variant:0};
  for(const k of [0,2,1,2,3])labs.boundary.act(s,'corner-'+k);
  assert.deepEqual(s.corners,[0,1,2,3]);assert.equal(s.stage,1);
  s.prediction='Lower';assert.ok(labs.boundary.act(s,'submit').wrong);
  s.prediction='Same';labs.boundary.act(s,'submit');s.opened='Lower';labs.boundary.act(s,'submit');
  assert.equal(s.stage,3);s.crossing='Gas particles';assert.ok(labs.boundary.act(s,'submit').complete);
});
