/** Unit 7 — Lewis Dot Structures (Octet Beach). 5 questions on the final: the smallest unit.
 * Skills: Lewis dot symbols (valence dots); total valence electrons in molecules and polyatomic ions
 * (add for − charge, subtract for +); Lewis structures with single, double and triple bonds and lone pairs;
 * ionic (transferred) vs covalent (shared); ionic Lewis structures with brackets and charges.
 * Lewis keys: bonds = [atom i, atom j, order], lone = pairs per atom; every non-H atom has an octet,
 * H has 2, and the electron total equals the valence count adjusted for charge. All items are original. */
export default {
  id:'u7', unit:7, title:'Octet Beach Patrol', district:'octet', minutes:10,
  contact:{name:'Kai Nakoa', role:'Octet Beach Lifeguard Captain', initials:'KN'},
  brief:'It\'s Beach Day at Octet Beach! Every atom wants a full set of 8. Help Kai pair them up.',
  intro:[
    'Aloha! Kai Nakoa, lifeguard captain at Octet Beach.',
    'Out here every atom wants 8 valence electrons. Hydrogen just wants 2.',
    'Let\'s get every molecule safely to an octet.'
  ],
  notes:[
    'Lewis dot symbol: dots = valence electrons (the 1A–8A group number), with no more than 2 on a side.',
    'Total valence electrons: add every atom\'s. A − charge adds electrons; a + charge takes them away.',
    'Lewis structures: every atom gets an octet (hydrogen gets 2). If single bonds leave an atom short, use a double or triple bond.',
    'Ionic (metal + nonmetal): electrons are transferred; draw the ions in brackets with their charges. Covalent (nonmetals only): electrons are shared.'
  ],
  debrief:'Octet Beach is safe for Beach Day! You drew Lewis dot symbols, counted valence electrons for a molecule and a polyatomic ion, built structures with single, double and triple bonds and an ion in brackets, and told ionic transfers from covalent sharing.',
  steps:[
    {type:'talk', who:'contact', text:'Start at the Valence Surf Shop. Their surfboards need the right number of dots.'},
    {type:'drive', site:1, label:'Valence Surf Shop', text:'Drive to the Valence Surf Shop.'},
    {type:'sort', id:'u7-dots',
      prompt:'Sort each element by the number of dots in its Lewis dot symbol.',
      bins:[{id:'d2',label:'2 dots'},{id:'d4',label:'4 dots'},{id:'d5',label:'5 dots'},{id:'d7',label:'7 dots'}],
      items:[
        {label:'Ca', bin:'d2', why:'Group 2 (2A): 2 valence electrons.'},
        {label:'Si', bin:'d4', why:'Group 14 (4A): 4 valence electrons.'},
        {label:'I', bin:'d7', why:'Group 17 (7A): 7 valence electrons.'},
        {label:'N', bin:'d5', why:'Group 15 (5A): 5 valence electrons.'},
        {label:'Ba', bin:'d2', why:'Group 2 (2A): 2 valence electrons.'},
        {label:'F', bin:'d7', why:'Group 17 (7A): 7 valence electrons.'},
        {label:'C', bin:'d4', why:'Group 14 (4A): 4 valence electrons.'},
        {label:'P', bin:'d5', why:'Group 15 (5A): 5 valence electrons.'}
      ],
      why:'The dots are valence electrons. For main-group elements the A group number tells you how many: 2A → 2, 4A → 4, 5A → 5, 7A → 7.',
      wrong:{
        d2:'2 dots = group 2 (2A).',
        d4:'4 dots = group 14 (4A).',
        d5:'5 dots = group 15 (5A).',
        d7:'7 dots = group 17 (7A).'
      },
      hints:[
        'Dots = valence electrons.',
        'Use the group: the 1A–8A number is the number of dots.',
        'Worked example: sulfur is in group 16 (6A) → 6 dots, no more than 2 on a side.'
      ]},
    {type:'numeric', id:'u7-pcl3',
      prompt:'How many total valence electrons are in PCl₃?',
      answer:26, unit:'e⁻', tolerance:0,
      why:'P has 5 valence electrons and each Cl has 7: 5 + 3(7) = 26.',
      wrong:{'12':'Count all three Cl atoms: 3 × 7 = 21, plus P\'s 5.','66':'Use valence electrons, not atomic numbers: P has 5 and each Cl has 7.'},
      hints:[
        'Add up the valence electrons of every atom.',
        'P is group 15 (5A) → 5. Cl is group 17 (7A) → 7, and there are 3 Cl atoms.',
        'Worked example: H₂Se → 2(1) + 6 = 8 valence electrons.'
      ]},
    {type:'numeric', id:'u7-nitrate',
      prompt:'How many total valence electrons are in the nitrate ion, NO₃⁻?',
      answer:24, unit:'e⁻', tolerance:0,
      why:'N has 5 and each O has 6: 5 + 3(6) = 23. The 1− charge adds 1 electron: 24.',
      wrong:{'23':'Don\'t forget the charge: a negative charge ADDS electrons.','22':'A negative charge adds an electron; it doesn\'t take one away.'},
      hints:[
        'Add up every atom\'s valence electrons first.',
        'Then adjust for the charge: − adds electrons, + takes them away.',
        'Worked example: OH⁻ → 6 + 1 + 1 = 8. NH₄⁺ → 5 + 4(1) − 1 = 8.'
      ]},
    {type:'drive', site:2, label:'Double Bond Diner', text:'Drive to the Double Bond Diner.'},
    {type:'build', kind:'lewis', id:'u7-ch2o',
      prompt:'Build formaldehyde, CH₂O, with C in the center. Show every bond and lone pair.',
      formula:'CH2O', atoms:['C','O','H','H'], bonds:[[0,1,2],[0,2,1],[0,3,1]], lone:[0,2,0,0], charge:0,
      why:'4 + 6 + 2(1) = 12 electrons. A C=O double bond (4) + two C–H bonds (4) + 2 lone pairs on O (4) = 12. C has 8, O has 8, each H has 2.',
      hints:[
        'Count the total valence electrons first: 4 + 6 + 2(1).',
        'With only single bonds, C ends up short of 8. Make the bond to O a double bond.',
        'Worked example: CO₂ (16 e⁻) → O=C=O with 2 lone pairs on each O.'
      ]},
    {type:'build', kind:'lewis', id:'u7-hcn',
      prompt:'Build HCN, with C in the center. Show every bond and lone pair.',
      formula:'HCN', atoms:['C','H','N'], bonds:[[0,1,1],[0,2,3]], lone:[0,0,1], charge:0,
      why:'1 + 4 + 5 = 10 electrons. An H–C single bond (2) + a C≡N triple bond (6) + 1 lone pair on N (2) = 10. C: 2 + 6 = 8. N: 6 + 2 = 8. H: 2.',
      hints:[
        'Total valence electrons: 1 + 4 + 5 = 10.',
        'H makes only 1 bond. C needs 4 bonds, so C and N share three pairs.',
        'Worked example: C₂H₂ (10 e⁻) → H–C≡C–H, with no lone pairs.'
      ]},
    {type:'build', kind:'lewis', id:'u7-h3o',
      prompt:'Build the hydronium ion, H₃O⁺. Show every bond and lone pair.',
      formula:'H3O+', atoms:['O','H','H','H'], bonds:[[0,1,1],[0,2,1],[0,3,1]], lone:[1,0,0,0], charge:1,
      why:'6 + 3(1) − 1 = 8 electrons (the + charge takes one away). Three O–H bonds (6) + 1 lone pair on O (2) = 8. O has an octet; the ion goes in brackets with a + charge.',
      hints:[
        'Count: 6 + 3(1), then subtract 1 for the + charge.',
        'Three bonds use 6 electrons; put the last 2 on O as a lone pair.',
        'Worked example: OH⁻ (8 e⁻) → an O–H bond and 3 lone pairs on O, in brackets with a − charge.'
      ]},
    {type:'talk', who:'contact', text:'Last stop: Ionic Ice Pops. Some compounds share electrons; others hand them over.'},
    {type:'drive', site:3, label:'Ionic Ice Pops', text:'Drive to the Ionic Ice Pops stand.'},
    {type:'sort', id:'u7-bonding',
      prompt:'Ionic (electrons transferred) or covalent (electrons shared)? Sort each compound.',
      bins:[{id:'ionic',label:'Ionic: transferred'},{id:'covalent',label:'Covalent: shared'}],
      items:[
        {label:'CaF₂', bin:'ionic', why:'Ca (a metal) transfers electrons to F (a nonmetal).'},
        {label:'SO₂', bin:'covalent', why:'S and O are both nonmetals: they share electrons.'},
        {label:'KI', bin:'ionic', why:'K (a metal) transfers an electron to I.'},
        {label:'PCl₃', bin:'covalent', why:'P and Cl are both nonmetals.'},
        {label:'MgS', bin:'ionic', why:'Mg (a metal) transfers 2 electrons to S.'},
        {label:'CH₄', bin:'covalent', why:'C and H are both nonmetals.'},
        {label:'BaO', bin:'ionic', why:'Ba (a metal) transfers 2 electrons to O.'},
        {label:'H₂O', bin:'covalent', why:'H and O are both nonmetals.'}
      ],
      why:'Metal + nonmetal → electrons are transferred (ionic). Nonmetal + nonmetal → electrons are shared (covalent).',
      wrong:{
        ionic:'Are both elements nonmetals? Then they share electrons: covalent.',
        covalent:'Is one element a metal? Metals transfer electrons to nonmetals: ionic.'
      },
      hints:[
        'Look for a metal in the formula.',
        'Metal + nonmetal = ionic (transferred). Only nonmetals = covalent (shared).',
        'Worked example: SrCl₂ → Sr is a metal → ionic. CS₂ → both nonmetals → covalent.'
      ]},
    {type:'choice', id:'u7-ionic-lewis',
      prompt:'Which is the correct Lewis structure for the ionic compound CaCl₂?',
      options:['Ca shares one pair with each Cl','Ca²⁺ with 2 dots; two Cl⁻ with 7 dots each','[Ca]²⁺ with no dots; two [Cl]⁻ with 8 dots each','[Ca]²⁻ with 8 dots; two [Cl]⁺ with no dots'],
      answer:2,
      why:'Ca gives one valence electron to each Cl. Ca becomes Ca²⁺ with no valence dots; each chloride ion gains 1 electron for 8 dots. Each ion goes in brackets with its charge.',
      wrong:{
        0:'Ca is a metal: it transfers electrons instead of sharing them.',
        1:'Ca gave away both valence electrons, so it shows no dots; each Cl⁻ now has 8.',
        3:'Metals LOSE electrons and become positive; nonmetals gain them and become negative.'
      },
      hints:[
        'Is CaCl₂ ionic or covalent?',
        'Ca (group 2) loses 2 electrons; each Cl (group 17) gains 1.',
        'Worked example: KF → [K]⁺ with no dots and [F]⁻ with 8 dots.'
      ]}
  ]
};
