/** Unit 2 — Matter (Mixture Market). 12 questions on the final.
 * Skills: physical vs chemical change, evidence of chemical change (strongest = new substance),
 * coefficients/subscripts (separate copies, total atoms), classifying particle diagrams, before/after
 * particle models (rearranged atoms, conserved number and type), particle spacing/motion in solids,
 * liquids and gases, conservation of mass in a sealed system, system vs surroundings, fair tests.
 * Particle figures: B = black, W = white, G = grey atoms. All items are original. */
const MODEL = {kind:'particles', labels:['Before','After'], boxes:[
  [['G','G'],['W','W'],['W','W'],['W','W']],
  [['G','W','W','W'],['G','W','W','W']]
]};
export default {
  id:'u2', unit:2, title:'Market Mix-Up', district:'mixture', minutes:10,
  contact:{name:'Lucía Ortega', role:'Mixture Market Manager', initials:'LO'},
  brief:'Overnight, every label in Mixture Market got scrambled. Sort out the changes, samples and particles before the doors open.',
  intro:[
    '¡Hola! Lucía Ortega, market manager.',
    'We open at noon, and every label is scrambled: changes, samples, even the stall signs.',
    'Drive with me. We\'ll fix it stall by stall.'
  ],
  notes:[
    'Physical change: same substance (state, shape, size, mixing). Chemical change: a new substance with new properties.',
    'Evidence of chemical change: color change, gas (not from boiling), a precipitate, light or temperature change, new odor. Strongest: a new substance with new properties.',
    'Coefficient = number of separate copies; subscripts = atoms of each kind in one copy. Total atoms = copies × atoms per copy, added up.',
    'Element: one kind of atom. Compound: different atoms bonded, every copy alike. Mixture: more than one kind of copy.',
    'In a chemical change atoms rearrange; the number and type of atoms are conserved, so a sealed system keeps the same mass.',
    'Solid: close, vibrating in place. Liquid: close, sliding past each other. Gas: far apart, fast. A fair test changes only one variable.'
  ],
  debrief:'Mixture Market is open for business! You told physical from chemical changes, judged which evidence is strongest, counted copies and atoms, classified particle diagrams, tracked conserved atoms in a before/after model and a sealed bag, described particles in solids, liquids and gases, and picked out a fair test.',
  steps:[
    {type:'talk', who:'contact', text:'First, the Physical Change Gym and the food stalls beside it. Their change logs are a mess.'},
    {type:'drive', site:1, label:'Physical Change Gym', text:'Drive to the Physical Change Gym.'},
    {type:'sort', id:'u2-changes',
      prompt:'Sort each change: physical (same substance) or chemical (new substance)?',
      bins:[{id:'phys',label:'Physical change'},{id:'chem',label:'Chemical change'}],
      items:[
        {label:'An ice pop melts', bin:'phys', why:'Still the same juice and water; only the state changed.'},
        {label:'Bread toasts until black', bin:'chem', why:'New, burnt substances form.'},
        {label:'Paper is shredded into strips', bin:'phys', why:'Smaller pieces of the same paper.'},
        {label:'Fireworks burst into color', bin:'chem', why:'Burning makes new substances and gives off light and energy.'},
        {label:'Food coloring spreads through water', bin:'phys', why:'Mixing; no new substance forms.'},
        {label:'Milk turns sour', bin:'chem', why:'New substances form, with a new smell and taste.'},
        {label:'Water boils in a kettle', bin:'phys', why:'Liquid water becomes water vapor: still H₂O.'},
        {label:'A silver spoon tarnishes', bin:'chem', why:'Silver reacts to form a dark new compound.'}
      ],
      why:'Physical changes alter shape, size, state or mixing; the substance stays the same. Chemical changes make new substances with new properties.',
      wrong:{
        phys:'Ask: is there a NEW substance? Burning, souring and tarnishing make new substances.',
        chem:'Changes of state, cutting and mixing keep the same substance. That\'s physical.'
      },
      hints:[
        'After the change, is it still the same substance?',
        'Melting, boiling, cutting and mixing are physical. Burning, souring, rusting and tarnishing are chemical.',
        'Worked example: chopping wood → physical (still wood). Burning wood → chemical (ash, smoke and CO₂ are new substances).'
      ]},
    {type:'collect', id:'u2-evidence',
      prompt:'Drive through the rings that are evidence of a CHEMICAL change. Collect 3.',
      pickups:[
        {label:'Precipitate forms', ok:true, why:'A precipitate (a new solid that forms when two liquids mix) is evidence of a new substance.'},
        {label:'Boiling-water bubbles', ok:false, why:'Boiling bubbles are water vapor: a physical change.'},
        {label:'Mix turns deep blue', ok:true, why:'An unexpected color change can signal a new substance.'},
        {label:'Gives off light and heat', ok:true, why:'Giving off light and energy is evidence of a reaction such as burning.'},
        {label:'Ice cubes melt', ok:false, why:'Melting is a change of state: physical.'},
        {label:'New odor as food rots', ok:true, why:'A new smell means new substances formed.'}
      ],
      need:3,
      why:'Signs of a chemical change: color change, gas (not from boiling), a precipitate, light or temperature change, or a new odor.',
      hints:[
        'Look for signs that something NEW was made.',
        'Bubbles from boiling and shrinking ice are only changes of state.',
        'Worked example: a cut apple turning brown in air → color change → evidence of a chemical change.'
      ]},
    {type:'choice', id:'u2-strongest',
      prompt:'Which evidence is the STRONGEST proof that a chemical change happened?',
      options:['A new substance with new properties formed','The temperature went up','The color changed','Bubbles appeared'],
      answer:0,
      why:'A new substance with new properties is what a chemical change IS. The other signs can also happen in physical changes.',
      wrong:{
        1:'Temperature also changes when some things dissolve or change state, so it isn\'t proof by itself.',
        2:'Mixing paints changes color without a reaction, so it isn\'t proof by itself.',
        3:'Boiling makes bubbles too, so they aren\'t proof by itself.'
      },
      hints:[
        'Which sign can ONLY come from a chemical change?',
        'Temperature, color and bubbles can all happen in physical changes too.',
        'Worked example: rust is reddish and crumbly while iron is shiny and strong. That new substance is the strongest evidence that iron rusted chemically.'
      ]},
    {type:'drive', site:2, label:'Compound Court', text:'Drive to Compound Court, where the samples are stored.'},
    {type:'choice', id:'u2-copies',
      prompt:'A storage tank label reads 5H₂ + 2NH₃. How many separate copies, and how many atoms in all?',
      options:['2 copies, 7 atoms','7 copies, 18 atoms','7 copies, 14 atoms','10 copies, 18 atoms'],
      answer:1,
      why:'Coefficients count copies: 5 + 2 = 7. Atoms: 5 × 2 = 10 in the H₂ copies, plus 2 × 4 = 8 in the NH₃ copies. 18 atoms in all: a mixture of an element and a compound.',
      wrong:{
        0:'The coefficients (5 and 2) are the numbers of separate copies: 5 + 2 = 7.',
        2:'Each NH₃ copy has 4 atoms (1 N + 3 H), so 2NH₃ has 8 atoms.',
        3:'Copies are whole molecules, not atoms: 5 H₂ copies + 2 NH₃ copies = 7.'
      },
      hints:[
        'The big number in front (the coefficient) is the number of copies.',
        'Atoms in a term = coefficient × atoms in one copy (add up the subscripts).',
        'Worked example: 3CO + 2O₂ → 3 + 2 = 5 copies; 3 × 2 + 2 × 2 = 10 atoms.'
      ]},
    {type:'sort', id:'u2-diagrams',
      prompt:'Classify each sample. Black, white and grey circles are different kinds of atoms.',
      bins:[{id:'el',label:'Element'},{id:'cmp',label:'Compound'},{id:'mixE',label:'Mixture of elements'},{id:'mixC',label:'Mixture of compounds'},{id:'mixEC',label:'Mixture of elements and compounds'}],
      items:[
        {label:'Sample A', figure:{kind:'particles', boxes:[[['G'],['G'],['G'],['G'],['G']]]}, bin:'el', why:'Only one kind of atom.'},
        {label:'Sample B', figure:{kind:'particles', boxes:[[['B','W','W'],['B','W','W'],['B','W','W']]]}, bin:'cmp', why:'Every copy is the same, with two kinds of atoms bonded.'},
        {label:'Sample C', figure:{kind:'particles', boxes:[[['W','W'],['W','W'],['G'],['G'],['G']]]}, bin:'mixE', why:'Two kinds of copies, each made of only one kind of atom.'},
        {label:'Sample D', figure:{kind:'particles', boxes:[[['B','W'],['B','W'],['G','W','W'],['G','W','W']]]}, bin:'mixC', why:'Two kinds of copies, each with different atoms bonded.'},
        {label:'Sample E', figure:{kind:'particles', boxes:[[['B','B'],['B','B'],['G','W'],['G','W'],['G','W']]]}, bin:'mixEC', why:'B–B copies are an element; G–W copies are a compound.'},
        {label:'Sample F', figure:{kind:'particles', boxes:[[['W','W'],['W','W'],['W','W'],['W','W']]]}, bin:'el', why:'Copies of two identical atoms are still one element.'}
      ],
      why:'One kind of copy = pure substance (element if it has one kind of atom, compound if different atoms are bonded). More than one kind of copy = mixture.',
      wrong:{
        el:'An element has only ONE kind of atom in the whole box.',
        cmp:'A compound needs different atoms bonded in every copy, and all copies alike.',
        mixE:'A mixture of elements needs two or more DIFFERENT kinds of copies, and every copy has only one kind of atom.',
        mixC:'A mixture of compounds needs two or more DIFFERENT kinds of copies, and every copy has different atoms bonded.',
        mixEC:'This bin needs BOTH element copies and compound copies.'
      },
      hints:[
        'First: are all the copies identical? If yes, it\'s a pure substance.',
        'Pure: one kind of atom = element; bonded different atoms = compound. Mixed: decide whether each kind of copy is an element or a compound.',
        'Worked example: a box of O₂ copies and CO₂ copies → O₂ is an element, CO₂ is a compound → mixture of elements and compounds.'
      ]},
    {type:'choice', id:'u2-model', figure:MODEL,
      prompt:'The model shows a sample before (left) and after (right) a change. What kind of change is it?',
      options:['Physical: the same atoms are still there','Chemical: atoms rearranged into new copies','Chemical: some atoms were destroyed','Physical: the copies just moved closer'],
      answer:1,
      why:'G–G and W–W copies became new G–W–W–W copies. The atoms rearranged into a new substance: a chemical change.',
      wrong:{
        0:'The atoms are the same, but they are bonded in new ways. New kinds of copies = new substance.',
        2:'Count them: 2 grey and 6 white before AND after. Atoms are never destroyed.',
        3:'The kinds of copies changed, not just their spacing.'
      },
      hints:[
        'Compare the KINDS of copies before and after.',
        'In a physical change the copies stay the same; in a chemical change the atoms rearrange into new copies.',
        'Worked example: B–W–B copies splitting into B–W copies and single B atoms → new kinds of copies → chemical change.'
      ]},
    {type:'choice', id:'u2-conserved', figure:MODEL,
      prompt:'Same model. What stayed the same (was conserved) during the change?',
      options:['The number of copies','The kinds of copies','Nothing: it is all new','The number and type of atoms'],
      answer:3,
      why:'Before: 2 grey and 6 white atoms. After: 2 grey and 6 white atoms. The number and type of atoms are conserved, so mass is conserved.',
      wrong:{
        0:'Count the copies: 4 before, 2 after. That changed.',
        1:'The copies changed into a new kind. That\'s why it\'s chemical.',
        2:'Count each color of atom before and after. Something stays the same.'
      },
      hints:[
        'Count each color of atom before and after.',
        'Copies can change; atoms are not created or destroyed.',
        'Worked example: 3 B–W–W copies → 3 B–W copies + 3 single W atoms. Copies went from 3 to 6, but there are 3 B and 6 W atoms both times.'
      ]},
    {type:'talk', who:'hq', text:'HQ: the States of Matter Mall needs its displays checked, and Lucía has a fizzy demo for Conservation Hall.'},
    {type:'drive', site:3, label:'States of Matter Mall', text:'Drive to the States of Matter Mall.'},
    {type:'sort', id:'u2-states',
      prompt:'Match each description to a solid, a liquid or a gas.',
      bins:[{id:'solid',label:'Solid'},{id:'liquid',label:'Liquid'},{id:'gas',label:'Gas'}],
      items:[
        {label:'Particles packed tight, vibrating in place', bin:'solid', why:'Solid particles are close together and only vibrate.'},
        {label:'Particles close but sliding past each other', bin:'liquid', why:'Liquid particles stay close but can flow.'},
        {label:'Particles far apart, zooming in all directions', bin:'gas', why:'Gas particles are far apart and move fast.'},
        {label:'Keeps its own shape', bin:'solid', why:'Particles locked in place hold the shape.'},
        {label:'Takes the container\'s shape, keeps its volume', bin:'liquid', why:'Particles slide but stay close, so the volume stays the same.'},
        {label:'Spreads out to fill the whole container', bin:'gas', why:'Fast, far-apart particles spread everywhere.'}
      ],
      why:'Solid: close together, vibrating in place. Liquid: close together, sliding past each other. Gas: far apart, moving fast in all directions.',
      wrong:{
        solid:'Solid particles can\'t slide or spread out; they only vibrate in place.',
        liquid:'Liquid particles are close and flow, but they don\'t fill the whole container.',
        gas:'Gas particles are FAR apart. Close particles mean a solid or liquid.'
      },
      hints:[
        'Think about how far apart the particles are and how freely they move.',
        'Solid = locked in place; liquid = close but flowing; gas = far apart and fast.',
        'Worked example: honey pours and takes the jar\'s shape but keeps its volume → liquid; its particles slide past each other.'
      ]},
    {type:'choice', id:'u2-sealed',
      prompt:'A sealed zip bag holding two powders and some water reads 152.4 g on a balance. They react, fizz and puff up the bag. New reading?',
      options:['More than 152.4 g','Less than 152.4 g','Exactly 152.4 g','It depends on how much gas forms'],
      answer:2,
      why:'The system (the bag and everything inside) is sealed. The gas was made from atoms already in the bag, and no atoms crossed the boundary, so the mass stays 152.4 g.',
      wrong:{
        0:'The gas was made from atoms already in the bag. Nothing new came in.',
        1:'Gas has mass, and none escaped the sealed bag.',
        3:'However much gas forms, it is made of atoms that were already inside the sealed bag.'
      },
      hints:[
        'Can anything get into or out of the sealed bag?',
        'Atoms rearrange in a reaction, but they are not created or destroyed.',
        'Worked example: a sealed jar reads 80.0 g while a nail rusts inside. It still reads 80.0 g: the oxygen used came from the air inside the jar.'
      ]},
    {type:'gate', id:'u2-open',
      prompt:'Now the bag is unzipped and the reading drops. Drive through the right explanation.',
      a:'Gas atoms left the system', b:'Atoms were destroyed',
      answer:'a',
      why:'Opening the bag let gas cross the system boundary into the surroundings (the room air). The atoms still exist; they just aren\'t on the balance anymore.',
      wrong:{b:'Atoms are never destroyed in a reaction. Once the bag was open, where could the gas go?'},
      hints:[
        'What changed when the bag was opened?',
        'The bag was the system boundary. The air outside is part of the surroundings.',
        'Worked example: an open glass of soda loses mass as it goes flat, because CO₂ gas leaves into the room.'
      ]},
    {type:'choice', id:'u2-fairtest',
      prompt:'The market\'s hardware stall tested how fast steel wool rusts. Which two trials fairly test the effect of salt water?',
      figure:{kind:'table', head:['Trial','Salt water?','Temperature','Steel wool'], rows:[['1','No','Room','Fine'],['2','Yes','Room','Coarse'],['3','Yes','Room','Fine'],['4','No','Warm','Coarse']]},
      options:['Trials 1 and 2','Trials 1 and 3','Trials 2 and 3','Trials 2 and 4'],
      answer:1,
      why:'Trials 1 and 3 change only the salt water. Temperature and the kind of steel wool stay the same, so it\'s a fair test.',
      wrong:{
        0:'Trials 1 and 2 change the salt water AND the steel wool, so you can\'t tell which one mattered.',
        2:'Trials 2 and 3 change only the steel wool. That tests the wool, not the salt water.',
        3:'Trials 2 and 4 change the salt water AND the temperature.'
      },
      hints:[
        'A fair test changes only ONE variable.',
        'Find two trials where only the "Salt water?" column is different.',
        'Worked example: to test fine vs. coarse steel wool here, compare Trials 2 and 3. Only the wool changes.'
      ]}
  ]
};
