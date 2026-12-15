/** Unit 5 — Electrons (Orbital Heights). 10 questions on the final.
 * Skills: full and noble-gas configurations (Electron Parking Garage); finding errors; ions isoelectronic
 * with a noble gas; meaning of a term like 4p³; orbitals per sublevel and max electrons; identifying an
 * element from a Bohr model and its valence electrons; the periodic table as a filling-order map;
 * highest energy level and valence electrons from a configuration.
 * Garage elements (Mn, Sn) follow simple Aufbau filling (no Cr/Cu-type exceptions).
 * The deliver answer (F) is a rooftop tile in Orbital Heights. All items are original. */
export default {
  id:'u5', unit:5, title:'Electron Valet', district:'orbital', minutes:10,
  contact:{name:'Marcus Bell', role:'Manager, Electron Parking Garage', initials:'MB'},
  brief:'It\'s opening night at the Electron Parking Garage, and every electron needs the right floor, section and spot.',
  intro:[
    'Marcus Bell, garage manager. Big night here in Orbital Heights!',
    'Floors are energy levels, sections are s, p, d and f, and every orbital spot holds 2 electrons.',
    'Park them lowest energy first. Let\'s roll.'
  ],
  notes:[
    'Garage rules: floors = energy levels, sections = sublevels (s, p, d, f), and each orbital spot holds 2 electrons.',
    's: 1 orbital, 2 e⁻. p: 3 orbitals, 6 e⁻. d: 5 orbitals, 10 e⁻. f: 7 orbitals, 14 e⁻.',
    'Filling order follows the periodic table: 1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p. The d block runs one level behind the period.',
    'Noble-gas shortcut: [noble gas before the element] + the rest, e.g. Mn = [Ar] 4s² 3d⁵.',
    'In 4p³: 4 = energy level, p = sublevel, 3 = electrons in it. Valence electrons = all electrons in the highest energy level.',
    'An ion can match a noble gas: electrons = protons − charge (K⁺, Ca²⁺, Cl⁻ and S²⁻ all have 18, like argon).'
  ],
  debrief:'Every electron is parked! You wrote full and noble-gas configurations, caught mistakes, found ions that match argon, decoded a term like 4p³, matched sublevels to orbitals and capacities, read a Bohr model, used the periodic table as a filling map, and found valence electrons from a configuration.',
  steps:[
    {type:'talk', who:'contact', text:'Two VIP atoms just pulled in. Park their electrons in filling order.'},
    {type:'drive', site:1, label:'Electron Parking Garage', text:'Drive to the Electron Parking Garage.'},
    {type:'build', kind:'electrons', id:'u5-mn',
      prompt:'Park all 25 electrons of manganese (Mn). Write the full configuration.',
      element:'Mn', notation:'full',
      why:'Mn has 25 electrons: 1s² 2s² 2p⁶ 3s² 3p⁶ 4s² 3d⁵. The 4s section fills before 3d.',
      hints:[
        'Fill in order: 1s, 2s, 2p, 3s, 3p, 4s, 3d…',
        's holds 2, p holds 6, d holds 10. Stop when you have parked 25.',
        'Worked example: titanium (22) → 1s² 2s² 2p⁶ 3s² 3p⁶ 4s² 3d².'
      ]},
    {type:'build', kind:'electrons', id:'u5-sn',
      prompt:'Now use the noble-gas shortcut for tin (Sn).',
      element:'Sn', notation:'noble',
      why:'The noble gas before tin is krypton (36 electrons). Tin has 50, so 14 more: [Kr] 5s² 4d¹⁰ 5p².',
      hints:[
        'Find the noble gas at the end of the row ABOVE tin.',
        '[Kr] covers 36 electrons. Tin has 50: fill 5s, then 4d, then 5p.',
        'Worked example: arsenic (33) → [Ar] 4s² 3d¹⁰ 4p³.'
      ]},
    {type:'choice', id:'u5-errors',
      prompt:'The garage log has four configurations. Which one is CORRECT?',
      options:['Sc: [Ar] 3d³','Mg: 1s² 2s² 2p⁸','K: [Ar] 4s¹','Se: [Kr] 4s² 3d¹⁰ 4p⁴'],
      answer:2,
      why:'Potassium has 19 electrons: argon\'s 18 plus one in 4s → [Ar] 4s¹.',
      wrong:{
        0:'4s fills before 3d. Scandium (21) is [Ar] 4s² 3d¹.',
        1:'A p sublevel holds at most 6. Magnesium is 1s² 2s² 2p⁶ 3s².',
        3:'Use the noble gas BEFORE the element: selenium (34) starts with [Ar], not [Kr] (36).'
      },
      hints:[
        'Check each one: right number of electrons? Sublevel limits? Right noble gas?',
        'p holds at most 6 and d at most 10; the shortcut uses the noble gas from the row above; 4s fills before 3d.',
        'Worked example: "Na: [Ne] 3s²" is wrong. Sodium has 11 electrons, so it is [Ne] 3s¹.'
      ]},
    {type:'collect', id:'u5-argon',
      prompt:'VIP lane: drive through ions with the same configuration as argon (18 electrons). Collect 3.',
      pickups:[
        {label:'K⁺', ok:true, why:'19 − 1 = 18 electrons, like argon.'},
        {label:'Na⁺', ok:false, why:'11 − 1 = 10 electrons, like neon.'},
        {label:'Cl⁻', ok:true, why:'17 + 1 = 18 electrons, like argon.'},
        {label:'Br⁻', ok:false, why:'35 + 1 = 36 electrons, like krypton.'},
        {label:'Ca²⁺', ok:true, why:'20 − 2 = 18 electrons, like argon.'},
        {label:'S²⁻', ok:true, why:'16 + 2 = 18 electrons, like argon.'}
      ],
      need:3,
      why:'Atoms near argon gain or lose electrons to reach 18: K⁺, Ca²⁺, Cl⁻ and S²⁻ all have argon\'s configuration, 1s² 2s² 2p⁶ 3s² 3p⁶.',
      hints:[
        'Count electrons: atomic number minus the charge.',
        'Positive ions lost electrons; negative ions gained them. You want exactly 18.',
        'Worked example: O²⁻ has 8 + 2 = 10 electrons, like neon, and so does Mg²⁺ (12 − 2 = 10).'
      ]},
    {type:'drive', site:2, label:'Sublevel Suites', text:'Drive to Sublevel Suites.'},
    {type:'choice', id:'u5-term',
      prompt:'A parking ticket reads "4p³". What does it mean?',
      options:['Energy level 4, p sublevel, 3 electrons in it','4 electrons in 3 p orbitals','Period 3, group 4','4 protons and 3 electrons'],
      answer:0,
      why:'The number is the energy level (floor 4), the letter is the sublevel (the p section), and the superscript is the number of electrons in it (3).',
      wrong:{
        1:'The big number is the energy level; the superscript counts the electrons.',
        2:'This describes an energy level and a sublevel, not a period and a group.',
        3:'Configurations describe only electrons, not protons.'
      },
      hints:[
        'There are three parts: a number, a letter and a superscript.',
        'Number = energy level; letter = sublevel; superscript = electrons.',
        'Worked example: 3d⁷ → energy level 3, d sublevel, 7 electrons.'
      ]},
    {type:'sort', id:'u5-sublevels',
      prompt:'Match each fact to its sublevel (garage section).',
      bins:[{id:'s',label:'s'},{id:'p',label:'p'},{id:'d',label:'d'},{id:'f',label:'f'}],
      items:[
        {label:'3 orbitals', bin:'p', why:'p has 3 orbitals.'},
        {label:'Holds up to 14 e⁻', bin:'f', why:'7 orbitals × 2 = 14.'},
        {label:'1 orbital', bin:'s', why:'s has 1 orbital.'},
        {label:'Holds up to 10 e⁻', bin:'d', why:'5 orbitals × 2 = 10.'},
        {label:'7 orbitals', bin:'f', why:'f has 7 orbitals.'},
        {label:'Holds up to 2 e⁻', bin:'s', why:'1 orbital × 2 = 2.'},
        {label:'5 orbitals', bin:'d', why:'d has 5 orbitals.'},
        {label:'Holds up to 6 e⁻', bin:'p', why:'3 orbitals × 2 = 6.'}
      ],
      why:'s: 1 orbital, 2 e⁻. p: 3 orbitals, 6 e⁻. d: 5 orbitals, 10 e⁻. f: 7 orbitals, 14 e⁻. Each orbital (spot) holds 2.',
      wrong:{
        s:'s is the smallest section: 1 orbital, 2 electrons.',
        p:'p has 3 orbitals, so it holds 6.',
        d:'d has 5 orbitals, so it holds 10.',
        f:'f is the biggest section: 7 orbitals, 14 electrons.'
      },
      hints:[
        'Each orbital holds 2 electrons.',
        'Orbitals go 1, 3, 5, 7 for s, p, d, f. Double them for the maximum electrons.',
        'Worked example: a sublevel with 5 orbitals holds 5 × 2 = 10 electrons → d.'
      ]},
    {type:'choice', id:'u5-bohr',
      prompt:'This Bohr model shows a neutral atom. Which element is it, and how many valence electrons does it have?',
      figure:{kind:'bohr', shells:[2,8,3]},
      options:['Boron; 3 valence electrons','Aluminum; 13 valence electrons','Gallium; 3 valence electrons','Aluminum; 3 valence electrons'],
      answer:3,
      why:'2 + 8 + 3 = 13 electrons. Neutral, so 13 protons → aluminum. Valence electrons are in the outer level: 3.',
      wrong:{
        0:'Boron has only 2 levels (2, 3). Add ALL the electrons: 2 + 8 + 3 = 13.',
        1:'Valence electrons are only the ones in the OUTER level.',
        2:'Gallium has 31 electrons in 4 levels. This atom has 13.'
      },
      hints:[
        'Add the electrons in every ring.',
        'Neutral → electrons = protons = atomic number. Valence = outer ring only.',
        'Worked example: rings of 2, 8, 8, 1 → 19 electrons → potassium, with 1 valence electron.'
      ]},
    {type:'deliver', id:'u5-ticket',
      prompt:'A guest\'s ticket reads [He] 2s² 2p⁵. Drive them to their element\'s building.',
      answer:'F',
      why:'[He] = 2 electrons, plus 2 + 5 = 7 more: 9 electrons in all → fluorine (F).',
      wrong:{
        O:'Oxygen ends in 2p⁴. Count again.',
        Ne:'Neon ends in 2p⁶, a full level.',
        N:'Nitrogen ends in 2p³.',
        Cl:'Chlorine ends in 3p⁵. This ticket stays in level 2.'
      },
      hints:[
        'Add up ALL the electrons, including the [He] core.',
        '[He] = 2. Then 2s² 2p⁵ adds 7 more.',
        'Worked example: [He] 2s² 2p² → 2 + 4 = 6 electrons → carbon.'
      ]},
    {type:'talk', who:'hq', text:'HQ: The garage map is the periodic table itself. Read it left to right, row by row.'},
    {type:'order', id:'u5-filling',
      prompt:'The periodic table is a map of filling order. Put these sublevels in the order they fill.',
      items:['4d','4p','3d','5s','4s'],
      answer:['4s','3d','4p','5s','4d'],
      why:'Read the table row by row: period 4 fills 4s, then 3d (the transition metals), then 4p. Period 5 starts with 5s, then 4d.',
      hints:[
        'Read the periodic table left to right, top to bottom.',
        'In each row: the s block first, then the d block (one level lower), then the p block.',
        'Worked example: 2s → 2p → 3s → 3p → 4s.'
      ]},
    {type:'gate', id:'u5-dblock',
      prompt:'Cadmium sits in the d block of period 5. Which d sublevel is filling there? Drive through it.',
      a:'4d', b:'5d',
      answer:'a',
      why:'The d block runs one energy level behind the period: period 4 fills 3d, period 5 fills 4d, period 6 fills 5d.',
      wrong:{b:'d sublevels lag one level behind the period number. Period 5 → 4d.'},
      hints:[
        'Is the d level number the same as the period number?',
        'd level = period − 1.',
        'Worked example: zinc is in period 4 → its d block fills 3d.'
      ]},
    {type:'choice', id:'u5-valence',
      prompt:'A neutral atom is 1s² 2s² 2p⁶ 3s² 3p⁶ 4s² 3d¹⁰ 4p⁴. What is its highest energy level, and how many valence electrons?',
      options:['Level 3; 18 valence electrons','Level 4; 16 valence electrons','Level 4; 4 valence electrons','Level 4; 6 valence electrons'],
      answer:3,
      why:'The highest level is 4. Valence electrons are all the electrons in level 4: 4s² + 4p⁴ = 6. (3d belongs to level 3.) This atom is selenium.',
      wrong:{
        0:'Look for the biggest level number: 4 (in 4s and 4p).',
        1:'3d is level 3, not level 4. Count only 4s and 4p.',
        2:'4s² is in level 4 too: 2 + 4 = 6.'
      },
      hints:[
        'Find the largest energy-level number.',
        'Add the electrons in every sublevel with that number.',
        'Worked example: …3p⁶ 4s² 3d¹⁰ 4p² → highest level 4; 2 + 2 = 4 valence electrons (germanium).'
      ]}
  ]
};
