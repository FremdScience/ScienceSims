/** Unit 6 — The Periodic Table (Trend Plaza). 19 questions on the final: the biggest unit.
 * Skills: first ionization energy (order and meaning); atomic radius ("distance wins down a group,
 * protons win across a period"); families and usual ion charges; noble gases' full outer levels;
 * metal/nonmetal/metalloid from properties (evidence only); same column → same valence electrons →
 * similar properties; period and group; predicting values for the element below; reactivity with water
 * down a group and across a period; predicting formulas from known compounds; comparing unknown elements
 * from radius/IE data; universal indicator colors for metal vs nonmetal compounds.
 * The deliver answer (As) is a rooftop tile in Trend Plaza. All items are original. */
export default {
  id:'u6', unit:6, title:'Trend Setters', district:'trend', minutes:10,
  contact:{name:'Dr. Zainab Okafor', role:'Trend Plaza City Planner', initials:'ZO'},
  brief:'Trend Plaza\'s new district plan goes to the city council tonight, and every block must follow the periodic trends.',
  intro:[
    'Zainab Okafor, city planner. Trend Plaza is laid out like the periodic table.',
    'Families live in columns, periods run in rows, and everything follows the trends.',
    'Help me check the plan before the council meets.'
  ],
  notes:[
    'First ionization energy = energy needed to remove an atom\'s outermost electron. It decreases down a group and increases across a period.',
    'Atomic radius: distance wins down a group (more energy levels → bigger atoms); protons win across a period (more protons → smaller atoms).',
    'Families: group 1 alkali metals (1+), group 2 alkaline earth metals (2+), group 17 halogens (1−), group 18 noble gases (full outer level, no ions).',
    'Same column → same number of valence electrons → similar properties and formula patterns (Al₂S₃ → In₂O₃).',
    'Metals: shiny, bendable, good conductors, react with CuCl₂. Nonmetals: dull, brittle, poor conductors. Metalloids: a mix.',
    'Metals react with water more vigorously down a group and toward the left of a period. Metal compounds in water → basic (blue/purple); nonmetal compounds → acidic (red/orange).'
  ],
  debrief:'The council approved Trend Plaza\'s plan! You ranked ionization energies, explained radius with "distance wins / protons win", sorted families and ion charges, classified metals, nonmetals and metalloids, found an element by period and group, predicted values, reactivity and formulas, compared unknown elements from data, and read universal indicator colors.',
  steps:[
    {type:'talk', who:'contact', text:'First stop: Ionization Energy Co. Their power meters need ranking.'},
    {type:'drive', site:1, label:'Ionization Energy Co.', text:'Drive to Ionization Energy Co.'},
    {type:'order', id:'u6-ie',
      prompt:'First ionization energy = energy to remove an atom\'s outermost electron. Order these from LOWEST to HIGHEST.',
      items:['Mg','K','P','Na'],
      answer:['K','Na','Mg','P'],
      why:'K is lowest: its valence electron is farthest out (distance wins down a group). Across period 3, Na < Mg < P because more protons hold the electrons tighter (protons win).',
      hints:[
        'Down a group, IE goes down. Across a period, IE goes up.',
        'K is below Na. Na, Mg and P are all in period 3, from left to right.',
        'Worked example: Rb < Li < C < O. The lowest is toward the bottom left; the highest toward the top right.'
      ]},
    {type:'gate', id:'u6-radius',
      prompt:'Across period 3, from Na to Cl, the atoms get SMALLER. Why? Drive through the reason.',
      a:'Fewer energy levels', b:'More protons, same levels',
      answer:'b',
      why:'Every period 3 atom has 3 energy levels, so distance stays about the same. More protons pull the valence electrons closer: protons win across a period.',
      wrong:{a:'All period 3 atoms have the same number of energy levels (3). Distance wins DOWN a group, not across.'},
      hints:[
        'Do atoms in the same period have the same number of energy levels?',
        'Same number of levels, more protons → a stronger pull.',
        'Worked example: from Li to F in period 2, every atom has 2 levels; F has 9 protons to Li\'s 3, so F is much smaller.'
      ]},
    {type:'sort', id:'u6-families',
      prompt:'Assign each element to its family. Each family sign shows its usual ion charge.',
      bins:[{id:'alkali',label:'Alkali metals (1+)'},{id:'alkearth',label:'Alkaline earth metals (2+)'},{id:'halogen',label:'Halogens (1−)'},{id:'noble',label:'Noble gases (no ion)'}],
      items:[
        {label:'K', bin:'alkali', why:'Group 1 (1A): 1 valence electron, lost to form K⁺.'},
        {label:'Sr', bin:'alkearth', why:'Group 2 (2A): 2 valence electrons, lost to form Sr²⁺.'},
        {label:'F', bin:'halogen', why:'Group 17 (7A): gains 1 electron to form F⁻.'},
        {label:'Xe', bin:'noble', why:'Group 18 (8A): full outer level and a very high IE, so no ion.'},
        {label:'Cs', bin:'alkali', why:'Group 1 (1A): loses 1 electron to form Cs⁺.'},
        {label:'Cl', bin:'halogen', why:'Group 17 (7A): gains 1 electron to form Cl⁻.'},
        {label:'Be', bin:'alkearth', why:'Group 2 (2A): 2 valence electrons → Be²⁺.'},
        {label:'Ne', bin:'noble', why:'Group 18 (8A): its outer level is already full.'}
      ],
      why:'Families are columns. Group 1 alkali metals lose 1 electron (1+), group 2 alkaline earth metals lose 2 (2+), group 17 halogens gain 1 (1−), and group 18 noble gases already have full outer levels, so they don\'t form ions.',
      wrong:{
        alkali:'Alkali metals are group 1 only (1 valence electron).',
        alkearth:'Alkaline earth metals are group 2 (2 valence electrons).',
        halogen:'Halogens are group 17 (7 valence electrons).',
        noble:'Noble gases are group 18 (full outer level).'
      },
      hints:[
        'Families are columns (groups).',
        'Group 1 = alkali, group 2 = alkaline earth, group 17 = halogens, group 18 = noble gases.',
        'Worked example: lithium is in group 1 → alkali metal → Li⁺. Argon is in group 18 → noble gas → no ion.'
      ]},
    {type:'sort', id:'u6-metals',
      prompt:'Plaza lab results: classify each sample as a metal, nonmetal or metalloid.',
      bins:[{id:'metal',label:'Metal'},{id:'nonmetal',label:'Nonmetal'},{id:'metalloid',label:'Metalloid'}],
      items:[
        {label:'Shiny, bends, conducts well', bin:'metal', why:'Luster, bending and high conductivity are metal properties.'},
        {label:'Dull, shatters, doesn\'t conduct', bin:'nonmetal', why:'Dull, brittle and nonconducting → nonmetal.'},
        {label:'Shiny but shatters, conducts a little', bin:'metalloid', why:'Mixed: metal-like luster, nonmetal-like brittleness, low conductivity.'},
        {label:'Reacts with CuCl₂ and conducts well', bin:'metal', why:'Reacting with copper(II) chloride is evidence of a metal.'},
        {label:'Dull yellow powder, no conductivity', bin:'nonmetal', why:'Dull and nonconducting → nonmetal.'},
        {label:'Gray, shiny, brittle, weak conductor', bin:'metalloid', why:'In-between properties → metalloid.'}
      ],
      why:'Metals: shiny, bendable, good conductors, react with CuCl₂. Nonmetals: dull, brittle, poor conductors. Metalloids: a mix of the two.',
      wrong:{
        metal:'Metals bend and conduct WELL. A brittle sample isn\'t a metal.',
        nonmetal:'Shiny, or conducts even a little? Then it isn\'t a nonmetal.',
        metalloid:'Metalloids mix properties. All metal-like → metal; all nonmetal-like → nonmetal.'
      },
      hints:[
        'Check luster, bending and conductivity.',
        'All metal-like = metal. All nonmetal-like = nonmetal. A mix = metalloid.',
        'Worked example: shiny, bends and conducts → metal. Shiny, cracks when bent and conducts slightly → metalloid.'
      ]},
    {type:'drive', site:2, label:'Family Reunion Hall', text:'Drive to the Family Reunion Hall.'},
    {type:'gate', id:'u6-column',
      prompt:'Sulfur and selenium form look-alike compounds, H₂S and H₂Se. Why? Drive through the reason.',
      a:'Same number of energy levels', b:'Same valence electrons (6)',
      answer:'b',
      why:'S and Se are in the same column (group 16, 6A), so they have the same number of valence electrons, and valence electrons decide chemical properties.',
      wrong:{a:'S has 3 energy levels and Se has 4. Same column means the same number of VALENCE electrons.'},
      hints:[
        'S and Se are in the same column.',
        'Same column → same number of valence electrons → similar properties.',
        'Worked example: F and Cl both have 7 valence electrons, so both gain 1 electron to form 1− ions.'
      ]},
    {type:'deliver', id:'u6-period-group',
      prompt:'The council needs a sample from the element in period 4, group 15 (5A). Deliver it to that rooftop.',
      answer:'As',
      why:'Period 4 is the fourth row; group 15 (5A) is the nitrogen column. They meet at arsenic (As).',
      wrong:{
        Ge:'Germanium is in group 14 (4A), one column to the left.',
        Se:'Selenium is in group 16 (6A), one column to the right.',
        Ga:'Gallium is in group 13 (3A).',
        P:'Phosphorus is in group 15, but period 3: one row too high.',
        Sb:'Antimony is in group 15, but period 5: one row too low.'
      },
      hints:[
        'Period = row; group = column.',
        'Go to row 4, then across to the nitrogen column (15, or 5A).',
        'Worked example: period 3, group 16 (6A) → sulfur (S).'
      ]},
    {type:'choice', id:'u6-below',
      prompt:'Germanium is directly below silicon. Predict germanium\'s atomic radius and first ionization energy.',
      figure:{kind:'table', head:['Element','Atomic radius (pm)','1st IE (kJ/mol)'], rows:[['Si','111','787'],['Ge','?','?']]},
      options:['Smaller radius, higher IE','Larger radius, lower IE','Larger radius, higher IE','Same values: same group'],
      answer:1,
      why:'Ge has one more energy level, so its valence electrons are farther out (distance wins down a group): a larger radius, and they are easier to remove, so a lower IE.',
      wrong:{
        0:'Going DOWN a group adds an energy level, so atoms get bigger, not smaller.',
        2:'Electrons farther out are held more weakly, so IE goes DOWN.',
        3:'Same group means similar properties, not identical values. Ge has an extra energy level.'
      },
      hints:[
        'What is added each time you go down a group?',
        'An extra energy level → valence electrons farther out → bigger atom, weaker hold.',
        'Worked example: chlorine is below fluorine, so Cl is larger and has a lower first IE than F.'
      ]},
    {type:'talk', who:'contact', text:'Next, the Alkali Works water tanks. Some metals there fizz much harder than others.'},
    {type:'order', id:'u6-water',
      prompt:'Rank these group 2 metals from LEAST to MOST reactive with water.',
      items:['Ca','Ba','Mg','Sr'],
      answer:['Mg','Ca','Sr','Ba'],
      why:'Down group 2 the valence electrons are farther from the nucleus (distance wins), so they are lost more easily: Mg < Ca < Sr < Ba.',
      hints:[
        'Reactive metals lose their valence electrons easily.',
        'Lower in the group → valence electrons farther out → easier to lose → more reactive.',
        'Worked example: sodium is more reactive than lithium because its valence electron is one energy level farther out.'
      ]},
    {type:'gate', id:'u6-across',
      prompt:'Sodium and magnesium are neighbors in period 3. Which reacts more vigorously with water?',
      a:'Magnesium', b:'Sodium',
      answer:'b',
      why:'Sodium has 1 valence electron that is easy to lose. Magnesium has 2, held more tightly by more protons (protons win across a period).',
      wrong:{a:'Mg must lose 2 electrons, held by more protons. Na loses just 1, and more easily.'},
      hints:[
        'Which atom loses its valence electrons more easily?',
        'Across a period, more protons hold the valence electrons tighter.',
        'Worked example: in period 4, potassium reacts more vigorously with water than calcium.'
      ]},
    {type:'drive', site:3, label:'Acid or Base Bistro', text:'Drive to the Acid or Base Bistro.'},
    {type:'choice', id:'u6-formula',
      prompt:'These compounds exist: Al₂S₃, BaCl₂ and Li₃N. Predict the formula for indium + oxygen.',
      options:['In₂O₃','InO','InO₂','In₃O₂'],
      answer:0,
      why:'Indium is in group 13 like Al (3+), and oxygen is in group 16 like S (2−). So it copies Al₂S₃: In₂O₃ (2 × 3+ = 6+, 3 × 2− = 6−).',
      wrong:{
        1:'In is 3+ and O is 2−, so InO leaves an extra 1+ charge.',
        2:'The charges must cancel: In³⁺ and O²⁻ → 2 In for every 3 O.',
        3:'That\'s swapped: In₃O₂ gives 9+ and 4−. Use 2 In and 3 O.'
      },
      hints:[
        'Which known compound uses elements from the same groups as In and O?',
        'Same column → same ion charge → same formula pattern.',
        'Worked example: BaCl₂ exists, so strontium + bromine → SrBr₂.'
      ]},
    {type:'choice', id:'u6-unknown',
      prompt:'Four made-up elements are in the same group. Which one loses its outermost electron most easily?',
      figure:{kind:'table', head:['Element','Radius (pm)','1st IE (kJ/mol)'], rows:[['Q','139','870'],['V','103','1,250'],['X','160','795'],['Z','120','950']]},
      options:['V: it has the highest IE','Q: its values are in the middle','X: largest radius and lowest IE','Z: it is smaller than Q'],
      answer:2,
      why:'The lowest first IE means the least energy is needed to remove an electron. X also has the largest radius, so its outer electron is farthest from the nucleus and held most weakly. X is lowest in the group.',
      wrong:{
        0:'A high IE means it takes MORE energy to remove an electron. That\'s the hardest, not the easiest.',
        1:'Look for the extremes: the lowest IE and the largest radius.',
        3:'Smaller atoms hold their electrons more tightly. Look for the largest radius.'
      },
      hints:[
        'IE is the energy needed to remove an electron: lower = easier.',
        'Larger radius → electron farther away → easier to remove.',
        'Worked example: atom A (150 pm, 700 kJ/mol) vs. atom B (110 pm, 1,000 kJ/mol) → A loses an electron more easily.'
      ]},
    {type:'sort', id:'u6-indicator',
      prompt:'The Bistro adds each compound to water with universal indicator. Sort them by the color they turn.',
      bins:[{id:'acid',label:'Red/orange: acidic'},{id:'base',label:'Blue/purple: basic'}],
      items:[
        {label:'Calcium oxide', bin:'base', why:'Calcium is a metal, so its oxide makes a basic solution.'},
        {label:'Sulfur dioxide', bin:'acid', why:'Sulfur is a nonmetal, so its oxide makes an acidic solution.'},
        {label:'Barium oxide', bin:'base', why:'Barium is a metal → basic.'},
        {label:'Nitrogen dioxide', bin:'acid', why:'Nitrogen is a nonmetal → acidic.'},
        {label:'Rubidium oxide', bin:'base', why:'Rubidium is a metal → basic.'},
        {label:'Selenium dioxide', bin:'acid', why:'Selenium is a nonmetal → acidic.'}
      ],
      why:'Metal compounds (oxides) make basic solutions: blue/purple. Nonmetal compounds (oxides) make acidic solutions: red/orange.',
      wrong:{
        acid:'Is the element a metal? Metal compounds are basic (blue/purple).',
        base:'Is the element a nonmetal? Nonmetal compounds are acidic (red/orange).'
      },
      hints:[
        'Is the first element a metal or a nonmetal?',
        'Metal compound → basic (blue/purple). Nonmetal compound → acidic (red/orange).',
        'Worked example: magnesium oxide in water → basic → blue. Carbon dioxide in water → acidic → orange.'
      ]}
  ]
};
