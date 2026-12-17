/** Unit 3 — Energy (Heatwave Harbor). 17 questions on the final: the densest mission.
 * Skills: temperature = average kinetic energy; energy flows hot → cold; specific heat meaning and
 * comparisons; Q = m × SH × ΔT (solve for Q and SH); Q = m × Hf and Q = m × Hv with water constants and kJ;
 * heating curves (flat = phase change, longer flat = more energy); same energy into different masses
 * (calorimetry reasoning); exothermic vs endothermic; percent efficiency and where the rest goes;
 * matter is not turned into energy; thermal equilibrium from data. All items are original.
 * Water constants (given on the final): SH water 4.184 J/g·°C, ice 2.10 J/g·°C, Hf 334 J/g, Hv 2,260 J/g. */
// Drawn to scale for steady heating, so every section's width is its energy per gram (1 time unit ≈ 83.5 J/g):
// ice −40→0 °C 2.10×40 = 84 → 1 · melting Hf 334 → 4 · liquid 0→100 °C 4.184×100 = 418 → 5 · boiling Hv 2,260 → 27 · steam 100→140 °C ≈2.0×40 = 80 → 1.
// Ice and steam rise about twice as steeply as liquid water (SH about 2.1 vs 4.18). The u3-boil tips (13.4 / 16.7 / 90.4 kJ) match these widths.
const CURVE = {kind:'curve', x:'time', y:'°C', points:[[0,-40],[1,0],[5,0],[10,100],[37,100],[38,140]], labels:['1','2','3','4','5']};
export default {
  id:'u3', unit:3, title:'Heat Wave Rescue', district:'heatwave', minutes:10,
  contact:{name:'Captain Noor Haddad', role:'Harbor Energy Officer', initials:'NH'},
  brief:'A record heat wave grips the harbor. Keep the Ice House cold and the festival running, using energy math, on land and out on the bay in the harbor launch.',
  intro:[
    'Captain Noor Haddad, Harbor Energy. It\'s 41 °C on the docks.',
    'The Ice House is struggling, and the harbor festival starts tonight.',
    'I need someone who knows exactly where energy goes. Let\'s move!'
  ],
  notes:[
    'Temperature = average kinetic energy of the particles. Energy always flows from hot to cold ("cold" never flows).',
    'Specific heat (SH) = energy to warm 1 g by 1 °C. Same mass and same energy: lower SH → bigger ΔT; smaller mass → bigger ΔT.',
    'Q = m × SH × ΔT for a temperature change. Q = m × Hf to melt or freeze; Q = m × Hv to boil or condense. Water: SH 4.184 J/g·°C, ice 2.10 J/g·°C, Hf 334 J/g, Hv 2,260 J/g. 1 kJ = 1,000 J.',
    'Heating curve: slopes = one state warming; flat parts = phase changes. A longer flat part means more energy (Hv > Hf).',
    'Exothermic: energy flows OUT to the surroundings (they warm). Endothermic: energy flows IN from the surroundings (they cool).',
    'Percent efficiency = (useful ÷ total) × 100. The rest spreads to the surroundings; energy is never destroyed, and matter is not turned into energy.'
  ],
  debrief:'The harbor festival is on! You linked temperature to particle motion, tracked energy from hot to cold, compared specific heats, solved Q = m × SH × ΔT for Q and SH, used Hf and Hv, budgeted the Steam Barge heater, and interpreted a cooling curve, compared ΔT for different masses, sorted exothermic and endothermic processes, found where "lost" energy really goes, and spotted thermal equilibrium in data.',
  steps:[
    {type:'talk', who:'contact', text:'Heat wave! This year the festival is on the water. Start at the Ice House, then take my harbor launch out to the festival.'},
    {type:'drive', site:1, label:'Ice House', text:'Get to the Ice House.', timer:90},
    {type:'choice', id:'u3-motion',
      prompt:'Ice House tank A holds water at 12 °C. Tank B holds water at 4 °C. Which is TRUE?',
      options:['Tank A\'s molecules move faster on average','Tank B\'s molecules move faster on average','Same speed; only the amount of water differs','Tank B\'s molecules have stopped moving'],
      answer:0,
      why:'Temperature measures the average kinetic energy (motion) of the particles. Higher temperature → faster particles on average.',
      wrong:{
        1:'Colder means slower: a lower temperature means a lower average kinetic energy.',
        2:'A thermometer reading tells you the average particle motion, so different temperatures mean different average speeds.',
        3:'Particles in liquid water are always moving, even at 4 °C, just more slowly.'
      },
      hints:[
        'What does a thermometer actually measure about the particles?',
        'Temperature = average kinetic energy of the particles.',
        'Worked example: soup at 60 °C vs. 30 °C → the 60 °C soup\'s molecules move faster on average.'
      ]},
    {type:'gate', id:'u3-flow',
      prompt:'You grab a frosty juice can and your hand feels cold. Which way does energy flow? Drive through the right arch.',
      a:'Energy: hand → can', b:'Cold: can → hand',
      answer:'a',
      why:'Energy always flows from hot to cold. Energy leaves your warm hand and goes into the can, and that loss is why your hand feels cold. "Cold" never flows.',
      wrong:{b:'"Cold" isn\'t something that flows. Only energy moves, from the warmer object to the cooler one.'},
      hints:[
        'Which object is warmer?',
        'Energy moves hot → cold, never the other way.',
        'Worked example: a mug of hot cocoa warms your hands because energy flows from the mug into your hands.'
      ]},
    {type:'numeric', id:'u3-melt',
      prompt:'A festival ice sculpture loses 120. g of ice, melting at 0 °C. How much energy did that ice absorb, in kJ? (Hf = 334 J/g)',
      answer:40.1, unit:'kJ', tolerance:0.02,
      why:'Melting uses Q = m × Hf = 120. g × 334 J/g = 40,080 J. Divide by 1,000: about 40.1 kJ.',
      wrong:{'40080':'That\'s the right energy in joules. The question asks for kJ: divide by 1,000.','0.359':'Multiply the mass by Hf; don\'t divide.'},
      hints:[
        'The temperature isn\'t changing; it\'s a phase change. Which equation fits?',
        'Q = m × Hf, then use 1 kJ = 1,000 J.',
        'Worked example: melting 50.0 g of ice: 50.0 × 334 = 16,700 J = 16.7 kJ.'
      ]},
    {type:'numeric', id:'u3-warm',
      prompt:'The Ice House rinse tank warms 250. g of water from 18.0 °C to 30.0 °C. How much energy did the water absorb, in J? (SH = 4.184 J/g·°C)',
      answer:12552, unit:'J', tolerance:0.02,
      why:'ΔT = 30.0 − 18.0 = 12.0 °C. Q = m × SH × ΔT = 250. × 4.184 × 12.0 = 12,552 J (about 12,600 J, or 12.6 kJ).',
      wrong:{'31380':'ΔT is the CHANGE in temperature: 30.0 − 18.0 = 12.0 °C, not 30.0 °C.','18828':'ΔT is the change: 30.0 − 18.0 = 12.0 °C, not the starting temperature.','12.6':'That\'s the value in kJ. This one asks for joules: 12.6 kJ = 12,600 J.'},
      hints:[
        'Find ΔT first.',
        'Q = m × SH × ΔT with m = 250. g, SH = 4.184 J/g·°C and ΔT = 12.0 °C.',
        'Worked example: 80.0 g of water from 20.0 °C to 30.0 °C: 80.0 × 4.184 × 10.0 = 3,347 J.'
      ]},
    {type:'numeric', id:'u3-sh',
      prompt:'A 45.0 g metal dock pin absorbs 812 J and warms from 20.0 °C to 60.0 °C. What is its specific heat (SH)?',
      answer:0.451, unit:'J/g·°C', tolerance:0.02,
      why:'SH = Q ÷ (m × ΔT) = 812 ÷ (45.0 × 40.0) = 812 ÷ 1,800 = 0.451 J/g·°C.',
      wrong:{'0.301':'Use ΔT = 60.0 − 20.0 = 40.0 °C, not the final temperature.','2.22':'Flip it: SH = Q ÷ (m × ΔT), with Q on top.'},
      hints:[
        'Rearrange Q = m × SH × ΔT to solve for SH.',
        'SH = Q ÷ (m × ΔT), and ΔT = 40.0 °C.',
        'Worked example: 20.0 g absorbs 300. J and warms 25.0 °C → SH = 300. ÷ (20.0 × 25.0) = 0.600 J/g·°C.'
      ]},
    {type:'talk', who:'contact', text:'Ice House done. Board the harbor launch H-1 at the marina, just north of Pier 1, and take it out to the Festival Buoys.'},
    {type:'drive', water:'buoys', label:'Festival Buoys', text:'Take the harbor launch out to the Festival Buoys.'},
    {type:'gate', id:'u3-sand', water:true,
      prompt:'On the beach, 500 g of sand and 500 g of water soak up the same sunshine. Which warms up more? Steer the launch through the right buoy gate.',
      a:'Sand (SH 0.83 J/g·°C)', b:'Water (SH 4.184 J/g·°C)',
      answer:'a',
      why:'Specific heat is the energy needed to warm 1 g by 1 °C. Sand needs far less energy per degree, so the same energy raises its temperature more.',
      wrong:{b:'Water has the HIGHER specific heat: it needs more energy for each degree, so it warms less.'},
      hints:[
        'SH = joules needed to warm 1 g by 1 °C.',
        'Same mass and same energy: the LOWER SH warms more.',
        'Worked example: gold (SH 0.129) vs. aluminum (SH 0.897), same mass and same energy → gold heats up more.'
      ]},
    {type:'collect', id:'u3-phase', water:true,
      prompt:'Phase-change patrol: steer the launch through the buoys where a PHASE CHANGE is happening (the temperature holds steady). Collect 3.',
      pickups:[
        {label:'Ice melting at 0 °C', ok:true, why:'Melting is a phase change: the temperature holds at 0 °C while the energy breaks the solid apart.'},
        {label:'Water warming 20 → 40 °C', ok:false, why:'The temperature is changing, so the water is warming, not changing phase.'},
        {label:'Water boiling at 100 °C', ok:true, why:'Boiling is a phase change: the temperature stays at 100 °C until all the liquid is gas.'},
        {label:'Steam heating 100→120 °C', ok:false, why:'A temperature rise means the gas is warming; there is no phase change.'},
        {label:'Water freezing at 0 °C', ok:true, why:'Freezing is a phase change: energy leaves, but the temperature holds at 0 °C until it is all solid.'},
        {label:'Ice cooling −5 → −15 °C', ok:false, why:'The ice gets colder but stays solid: no phase change.'}
      ],
      need:3,
      why:'During a phase change the temperature stays the same: the energy goes into changing the state, not into speeding up the particles.',
      hints:[
        'Phase changes: melting, freezing, boiling, condensing.',
        'If the temperature is changing, it is warming or cooling, not changing phase.',
        'Worked example: wax melting at 60 °C stays at 60 °C until it is all liquid. That is a phase change.'
      ]},
    {type:'drive', water:'barge', label:'Steam Barge', text:'Take the launch to the Steam Barge.'},
    {type:'talk', who:'contact', text:'The Steam Barge heats ice all the way to steam. Here\'s the heating curve for one batch, heated at a steady rate.'},
    {type:'choice', id:'u3-curve', figure:CURVE,
      prompt:'Segment 4 is the longest flat part of this heating curve. What is happening there, and why does it take so long?',
      options:['Melting: ice needs the most energy','Boiling: Hv (2,260 J/g) is much bigger than Hf (334 J/g)','Steam warming: gases have the highest SH','Boiling: hotter things always take longer'],
      answer:1,
      why:'Flat parts are phase changes: segment 2 is melting at 0 °C, segment 4 is boiling at 100 °C. With steady heating, a longer flat part means more energy, and boiling takes much more energy per gram than melting (Hv > Hf).',
      wrong:{
        0:'Melting is segment 2, at 0 °C. Segment 4 is at 100 °C.',
        2:'Steam warming is segment 5, which slopes up. Flat parts are phase changes.',
        3:'Length shows energy, not temperature: liquid → gas needs much more energy than solid → liquid.'
      },
      hints:[
        'Flat = temperature not changing = phase change.',
        'Segment 2 is at 0 °C (melting); segment 4 is at 100 °C. Compare Hf and Hv.',
        'Worked example: a substance with Hf = 100 J/g and Hv = 900 J/g has a boiling plateau 9 times as long as its melting plateau at the same heating rate.'
      ]},
    {type:'numeric', id:'u3-boil', figure:CURVE, instrument:'heater', instrumentPrompt:'Set the Steam Barge heater budget to vaporize the whole batch.',
      prompt:'In segment 4, the batch is 40.0 g of water boiling at 100 °C. How much energy does it need, in kJ? (Hv = 2,260 J/g)',
      answer:90.4, unit:'kJ', tolerance:0.02,
      why:'Boiling: Q = m × Hv = 40.0 × 2,260 = 90,400 J = 90.4 kJ. There is no ΔT: the temperature stays at 100 °C.',
      wrong:{'90400':'That\'s the right energy in joules. Convert to kJ: divide by 1,000.','13.4':'That\'s Q = m × Hf (melting). Segment 4 is boiling, so use Hv.','16.7':'That\'s warming liquid water (segment 3). Boiling uses Q = m × Hv.'},
      hints:[
        'Segment 4 is a phase change. Which equation fits?',
        'Q = m × Hv, then divide by 1,000 for kJ.',
        'Worked example: boiling 15.0 g of water: 15.0 × 2,260 = 33,900 J = 33.9 kJ.'
      ]},
    {type:'choice', id:'u3-masses',
      prompt:'A heater adds the same 2,000 J to 50.0 g of water and to 150. g of water. Both stay liquid. Compare their ΔT.',
      options:['150. g warms 3 times as much','Both warm the same amount','50.0 g warms 3 times as much','50.0 g warms one-third as much'],
      answer:2,
      why:'ΔT = Q ÷ (m × SH). Same Q and same SH with one-third the mass → three times the ΔT (about 9.56 °C vs. 3.19 °C). It\'s also why a calorimeter with more water shows a smaller ΔT.',
      wrong:{
        0:'More mass spreads the same energy over more particles, so it warms LESS.',
        1:'Same energy, but different masses: ΔT = Q ÷ (m × SH) depends on m.',
        3:'Smaller mass → bigger ΔT. Flip it.'
      },
      hints:[
        'Same energy, same substance; only the mass differs.',
        'ΔT = Q ÷ (m × SH). What happens to ΔT when m is 3 times smaller?',
        'Worked example: 600 J into 40 g vs. 80 g of water → the 40 g sample warms twice as much.'
      ]},
    {type:'drive', water:'docks', label:'Thermal Docks', text:'Take the sealed cargo to the Thermal Docks. Its recorder logs the cooling curve during the crossing.'},
    {type:'sort', id:'u3-exoendo', prelab:'cooling',
      labPrompt:'Unload the return cargo. Use its cooling record to sign the phase-change and energy log.',
      labHints:['Read the flat intervals against the temperature axis. Inspect each segment to see the particles.', 'For an energy amount, use the size of the temperature change on a slope and the phase-change constant on a plateau.', 'Worked example: cooling 10 g by 5 °C with SH 2 J/(g·°C) removes 100 J. Freezing that mass with Hf 60 J/g removes 600 J.'],
      prompt:'Festival check: sort each process by which way energy flows.',
      bins:[{id:'exo',label:'Exothermic: energy OUT to surroundings'},{id:'endo',label:'Endothermic: energy IN from surroundings'}],
      items:[
        {label:'A hand warmer heats up', bin:'exo', why:'It releases energy into your hands.'},
        {label:'An instant cold pack gets cold', bin:'endo', why:'It absorbs energy from its surroundings, so they feel cold.'},
        {label:'Ice melting on the dock', bin:'endo', why:'Melting absorbs energy (Hf) from the surroundings.'},
        {label:'Steam condensing on a cold window', bin:'exo', why:'Condensing releases energy to the window.'},
        {label:'Water freezing into ice cubes', bin:'exo', why:'Freezing releases energy to the freezer.'},
        {label:'Plants making sugar from sunlight', bin:'endo', why:'Photosynthesis absorbs energy from light.'}
      ],
      why:'Exothermic: energy moves from the system out to the surroundings (they warm). Endothermic: energy moves in from the surroundings (they cool, or energy must be supplied).',
      wrong:{
        exo:'If the surroundings get colder, or energy must be added, energy is flowing IN: endothermic.',
        endo:'If the surroundings warm up, energy is flowing OUT: exothermic.'
      },
      hints:[
        'Do the surroundings warm up or cool down?',
        'Surroundings warm → exothermic (out). Surroundings cool, or energy must be added → endothermic (in).',
        'Worked example: a burning candle warms the room → exothermic. Sweat evaporating cools your skin → endothermic.'
      ]},
    {type:'choice', id:'u3-efficiency',
      prompt:'The festival generator burns fuel: 200. kJ is released and 70.0 kJ becomes electrical energy. Which statement is TRUE?',
      options:['35.0% efficient; the other 130. kJ was destroyed','65.0% efficient; the rest warms the surroundings','35.0% efficient; some fuel matter turned into energy','35.0% efficient; the other 130. kJ warms the engine and air'],
      answer:3,
      why:'Percent = (part ÷ whole) × 100 = 70.0 ÷ 200. × 100 = 35.0%. The other 130. kJ isn\'t lost: it warms the engine and the air. The fuel\'s atoms rearrange into CO₂ and water vapor; matter is not turned into energy.',
      wrong:{
        0:'Energy is never destroyed. It spreads into the surroundings.',
        1:'Percent = useful ÷ total × 100 = 70.0 ÷ 200. × 100.',
        2:'Burning doesn\'t turn matter into energy. The fuel\'s atoms rearrange into CO₂ and water vapor, and the reaction releases energy.'
      },
      hints:[
        'Percent = (part ÷ whole) × 100.',
        'Where can the "missing" energy go? It can\'t be destroyed, and the fuel\'s atoms aren\'t destroyed either.',
        'Worked example: a lamp uses 50.0 J and gives off 15.0 J of light → 30.0% efficient; the other 35.0 J warms the bulb and the air.'
      ]},
    {type:'choice', id:'u3-equilibrium',
      prompt:'A hot boiled egg cools in water inside an insulated cooler. At which recorded time did they FIRST reach thermal equilibrium?',
      figure:{kind:'table', head:['Time (min)','Egg (°C)','Water (°C)'], rows:[['0','80','20'],['1','56','26'],['2','44','29'],['4','32','32'],['6','32','32']]},
      options:['1 min','2 min','4 min','6 min'],
      answer:2,
      why:'At 4 min both read 32 °C, and they still match at 6 min: thermal equilibrium. Energy flowed from the hot egg into the cooler water until their temperatures were equal.',
      wrong:{
        0:'At 1 min the egg (56 °C) is still hotter than the water (26 °C).',
        1:'At 2 min they are still different: 44 °C vs. 29 °C.',
        3:'They already matched earlier. Find the FIRST time they are equal.'
      },
      hints:[
        'Thermal equilibrium = same temperature, with no more change.',
        'Find the first row where both temperatures are equal.',
        'Worked example: a 90 °C metal block in 20 °C water: both read 30 °C at 3 min and at 5 min → equilibrium first at 3 min.'
      ]}
  ]
};
