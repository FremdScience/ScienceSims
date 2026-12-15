/** Unit 4 — The Atom (Nucleus Heights). 9 questions on the final.
 * Skills: atomic number vs average atomic mass; isotope notation; protons/neutrons/electrons/charge for
 * atoms and ions; isotopes and which is more common from the average atomic mass; changing protons
 * (new element) vs electrons (ion) vs neutrons (isotope); Thomson, Rutherford, flame tests + Bohr.
 * The deliver answer (Ru) is a rooftop tile in Nucleus Heights. All items are original. */
export default {
  id:'u4', unit:4, title:'The Isotope Exhibit', district:'nucleus', minutes:10,
  contact:{name:'Dr. Hana Kim', role:'Curator, Isotope Tower Museum', initials:'HK'},
  brief:'The Isotope Tower museum opens its new atom exhibit tomorrow, and half the displays are wrong.',
  intro:[
    'Hana Kim, museum curator. Welcome to Nucleus Heights.',
    'Our new atom exhibit opens tomorrow, but the labels are a disaster.',
    'Help me fix the protons, neutrons and electrons, and the history of the atom too.'
  ],
  notes:[
    'Atomic number = number of protons; it identifies the element. Average atomic mass (amu) = weighted average of the element\'s isotopes.',
    'Isotope notation: mass number at top left, charge at top right. Neutrons = mass number − atomic number.',
    'Electrons = protons − charge. Positive ions lost electrons; negative ions gained them.',
    'Change protons → new element. Change electrons → ion. Change neutrons → isotope (same element, new mass number).',
    'The average atomic mass sits closest to the most common isotope.',
    'Thomson (cathode rays): atoms contain electrons. Rutherford (gold foil): mostly empty space with a tiny, dense, positive nucleus. Flame tests + Bohr: electrons in energy levels give off light when they drop to lower levels.'
  ],
  debrief:'The Isotope Tower exhibit is ready! You read element tiles, built an atom and an ion from isotope notation, matched notation to particle counts, judged which isotope is more common, sorted what changing protons, neutrons or electrons does, and put Thomson, Rutherford and Bohr in the right rooms.',
  steps:[
    {type:'talk', who:'contact', text:'Start at the Atomic Mass Exchange. Their giant element tile has a mixed-up label.'},
    {type:'drive', site:1, label:'Atomic Mass Exchange', text:'Drive to the Atomic Mass Exchange.'},
    {type:'choice', id:'u4-tile',
      prompt:'Zinc\'s tile shows the numbers 30 and 65.38. Which label is right?',
      options:['30 = mass number; 65.38 = protons','30 = neutrons; 65.38 = mass number','30 = atomic number (protons); 65.38 = average atomic mass','30 = electrons only; 65.38 = mass of one zinc atom'],
      answer:2,
      why:'The whole number (30) is the atomic number: the number of protons. 65.38 is the average atomic mass (amu) of zinc\'s isotopes, weighted by how common each one is.',
      wrong:{
        0:'A mass number belongs to one isotope, and it counts protons + neutrons. 30 is the atomic number (protons).',
        1:'Neutrons aren\'t shown on the tile. You find them from mass number − atomic number.',
        3:'65.38 is an average over all of zinc\'s isotopes, not one atom. And 30 counts protons (electrons match only in a neutral atom).'
      },
      hints:[
        'Which number on a tile is always a whole number?',
        'Atomic number = protons. The decimal number is an average over isotopes.',
        'Worked example: nickel\'s tile shows 28 and 58.693 → 28 protons; average atomic mass 58.693 amu.'
      ]},
    {type:'build', kind:'atom', id:'u4-k41',
      prompt:'Exhibit 1: build a neutral potassium-41 atom.',
      target:{Z:19, A:41, charge:0},
      why:'Potassium is element 19 → 19 protons. Neutrons = 41 − 19 = 22. Neutral → electrons = protons = 19.',
      hints:[
        'The atomic number on the periodic table gives the protons.',
        'Neutrons = mass number − atomic number. In a neutral atom, electrons = protons.',
        'Worked example: calcium-44 → 20 protons, 44 − 20 = 24 neutrons, 20 electrons.'
      ]},
    {type:'build', kind:'atom', id:'u4-cu65',
      prompt:'Exhibit 2: build the ion ⁶⁵Cu²⁺.',
      target:{Z:29, A:65, charge:2},
      why:'Copper is element 29 → 29 protons. Neutrons = 65 − 29 = 36. A 2+ charge means 2 fewer electrons than protons: 27.',
      hints:[
        'The top-left number is the mass number; the charge is at the top right.',
        'A positive ion LOST electrons: electrons = protons − charge.',
        'Worked example: ⁴⁰Ca²⁺ → 20 protons, 20 neutrons, 18 electrons.'
      ]},
    {type:'choice', id:'u4-notation',
      prompt:'Exhibit 3\'s particle has 16 protons, 17 neutrons and 18 electrons. Which notation matches it?',
      options:['³³S²⁺','³³S²⁻','¹⁷S²⁻','³³Cl⁻'],
      answer:1,
      why:'16 protons = sulfur. Mass number = 16 + 17 = 33. Two extra electrons (18 − 16) → a 2− charge: ³³S²⁻.',
      wrong:{
        0:'More electrons than protons means a NEGATIVE charge.',
        2:'The top number is the mass number: protons + neutrons = 33.',
        3:'Chlorine has 17 protons; 16 protons is sulfur.'
      },
      hints:[
        'The number of protons decides the element.',
        'Mass number = protons + neutrons. Charge = protons − electrons.',
        'Worked example: 8 protons, 10 neutrons, 10 electrons → ¹⁸O²⁻.'
      ]},
    {type:'drive', site:2, label:'Isotope Tower', text:'Drive to Isotope Tower.'},
    {type:'choice', id:'u4-common',
      prompt:'Gallium has two isotopes: gallium-69 and gallium-71. Its average atomic mass is 69.72 amu. Which isotope is more common?',
      options:['Gallium-69: 69.72 is closer to 69','Gallium-71: heavier isotopes count more','Equal amounts: 69.72 is about halfway','You can\'t tell from the average'],
      answer:0,
      why:'An average is pulled toward the more common isotope. 69.72 is closer to 69 than to 71, so gallium-69 is more common (about 60% of gallium atoms).',
      wrong:{
        1:'The average leans toward whichever isotope is more COMMON, not heavier.',
        2:'Halfway between 69 and 71 is 70.00, and 69.72 is below that.',
        3:'You can: the average sits closer to the more common isotope.'
      },
      hints:[
        'An average leans toward whatever there is more of.',
        'Is 69.72 closer to 69 or to 71?',
        'Worked example: boron-10 and boron-11 average 10.81 amu → closer to 11 → boron-11 is more common.'
      ]},
    {type:'sort', id:'u4-isotopes',
      prompt:'Compare a gallium-69 atom with a gallium-71 atom. Sort each feature: same or different?',
      bins:[{id:'same',label:'Same'},{id:'diff',label:'Different'}],
      items:[
        {label:'Number of protons', bin:'same', why:'Both are gallium: 31 protons.'},
        {label:'Number of neutrons', bin:'diff', why:'38 vs. 40 neutrons.'},
        {label:'Mass number', bin:'diff', why:'69 vs. 71.'},
        {label:'Atomic number', bin:'same', why:'Both are element 31.'},
        {label:'Electrons (neutral atoms)', bin:'same', why:'Neutral gallium atoms have 31 electrons.'},
        {label:'Element name', bin:'same', why:'Both are gallium.'}
      ],
      why:'Isotopes are the same element (same protons, so the same atomic number and, when neutral, the same electrons) with different numbers of neutrons, so different mass numbers.',
      wrong:{
        same:'Isotopes differ in neutrons, so the mass number differs too.',
        diff:'Both atoms are gallium, so the protons (atomic number) match.'
      },
      hints:[
        'Both atoms are gallium. What does that fix?',
        'Isotopes differ only in neutrons, and in anything that depends on neutrons.',
        'Worked example: carbon-12 vs. carbon-14 → both have 6 protons and 6 electrons; 6 vs. 8 neutrons; mass numbers 12 vs. 14.'
      ]},
    {type:'sort', id:'u4-changes',
      prompt:'What happens when you change each particle? Sort the changes.',
      bins:[{id:'element',label:'New element'},{id:'ion',label:'Ion (same element)'},{id:'isotope',label:'Isotope (same element)'}],
      items:[
        {label:'Add 1 proton to a carbon atom', bin:'element', why:'7 protons → it becomes nitrogen.'},
        {label:'Calcium loses 2 electrons', bin:'ion', why:'It becomes the Ca²⁺ ion, still calcium.'},
        {label:'Add 2 neutrons to oxygen-16', bin:'isotope', why:'It becomes oxygen-18, still oxygen.'},
        {label:'Remove 1 proton from neon', bin:'element', why:'9 protons → it becomes fluorine.'},
        {label:'Chlorine gains 1 electron', bin:'ion', why:'It becomes the Cl⁻ ion, still chlorine.'},
        {label:'Lithium-6 becomes lithium-7', bin:'isotope', why:'One more neutron: a different isotope of lithium.'}
      ],
      why:'Protons decide the element. Electrons change the charge (ion). Neutrons change the mass (isotope).',
      wrong:{
        element:'Only changing PROTONS makes a new element.',
        ion:'Ions come from gaining or losing ELECTRONS.',
        isotope:'Isotopes come from changing NEUTRONS.'
      },
      hints:[
        'Which particle sets the element\'s identity?',
        'Protons → new element. Electrons → ion. Neutrons → isotope.',
        'Worked example: sodium losing 1 electron → Na⁺ (ion). Sodium gaining 1 proton → magnesium (new element).'
      ]},
    {type:'talk', who:'contact', text:'Last room: the Gold Foil Gallery. Our history timeline fell off the wall.'},
    {type:'drive', site:3, label:'Gold Foil Gallery', text:'Drive to the Gold Foil Gallery.'},
    {type:'sort', id:'u4-history',
      prompt:'Match each discovery to the experiment that showed it.',
      bins:[{id:'thomson',label:'Thomson: cathode rays'},{id:'rutherford',label:'Rutherford: gold foil'},{id:'bohr',label:'Flame tests + Bohr model'}],
      items:[
        {label:'Atoms contain tiny negative particles', bin:'thomson', why:'Cathode rays were streams of electrons.'},
        {label:'The beam bent toward a positive plate', bin:'thomson', why:'Bending toward + shows the particles are negative.'},
        {label:'Most of the atom is empty space', bin:'rutherford', why:'Most particles passed straight through the foil.'},
        {label:'A tiny, dense, positive nucleus', bin:'rutherford', why:'A few particles were strongly pushed back by something small and positive.'},
        {label:'A few particles bounced straight back', bin:'rutherford', why:'They hit the dense nucleus.'},
        {label:'Electrons sit in energy levels', bin:'bohr', why:'Bohr\'s model explains the colors seen in flame tests.'},
        {label:'Light is given off when electrons drop to lower levels', bin:'bohr', why:'Each drop releases a specific color of light.'}
      ],
      why:'Thomson: atoms contain electrons (negative). Rutherford: mostly empty space with a small, dense, positive nucleus. Flame tests + Bohr: electrons in energy levels give off specific colors of light when they drop.',
      wrong:{
        thomson:'Thomson\'s cathode rays showed electrons exist. Nuclei and energy levels came later.',
        rutherford:'The gold foil showed the nucleus and empty space, not electrons or light.',
        bohr:'Flame tests + Bohr are about energy levels and light.'
      },
      hints:[
        'Cathode rays were beams of particles; gold foil was a target; flame tests show colors.',
        'Bending toward + → negative particles. Bouncing back → something small and dense. Colors of light → energy levels.',
        'Worked example: lithium glows red in a flame because its electrons drop between specific energy levels. That supports Bohr\'s model.'
      ]},
    {type:'deliver', id:'u4-ion',
      prompt:'Return a museum sample: an ion with 44 protons and 41 electrons. Deliver it to its element\'s rooftop.',
      answer:'Ru',
      why:'44 protons → ruthenium (Ru), no matter how many electrons. With 41 electrons it is the Ru³⁺ ion.',
      wrong:{
        Nb:'Niobium has 41 PROTONS. Electrons change the charge, not the element. Count protons.',
        Rh:'Rhodium has 45 protons, one too many.',
        Tc:'Technetium has 43 protons, one too few.',
        Mo:'Molybdenum has 42 protons.'
      },
      hints:[
        'Which number decides the element: protons or electrons?',
        'Find atomic number 44 on the periodic table.',
        'Worked example: 26 protons and 23 electrons → iron (the Fe³⁺ ion).'
      ]}
  ]
};
