/** Unit 1 — Talking Chemistry (Metric Quarter). 12 questions on the final.
 * Skills: qualitative vs quantitative, observation vs inference, tools and units, reading instruments
 * one digit past the smallest marks, scientific notation both ways, counting sig figs, sig figs in × and ÷,
 * reaction-rate factors explained with particle collisions. All items are original (not from the review packet). */
export default {
  id:'u1', unit:1, title:'Precision Patrol', district:'metric', minutes:10,
  contact:{name:'Dr. Kofi Mensah', role:'Chief of City Measurements', initials:'KM'},
  brief:'The Metric Quarter\'s labs face a surprise inspection at sunset. Measure, round and explain like a pro to pass it.',
  intro:[
    'Kofi Mensah here, chief of city measurements.',
    'The inspectors arrive at sunset, and our labs are a mess: mixed-up notes, sloppy readings, lost sig figs.',
    'Grab a car. I\'ll send you lab to lab.'
  ],
  notes:[
    'Observations come from your senses or instruments: qualitative = words, quantitative = number + unit. Inferences explain what you observed.',
    'Mass: balance, grams (g). Volume: graduated cylinder, milliliters (mL). Read one digit past the smallest marks.',
    'Sig figs: nonzero digits count; zeros count between digits or at the end after a decimal point; leading zeros never count.',
    'Multiply or divide: round the answer to the fewest sig figs in the measurements.',
    'Scientific notation: coefficient from 1 to 10; numbers smaller than 1 get a negative exponent.',
    'Higher temperature, higher concentration, more surface area or a catalyst speed up a reaction: more (and harder) particle collisions.'
  ],
  debrief:'Inspection passed! You separated observations from inferences, chose the right tools, read a cylinder and a ruler to one estimated digit, moved between scientific notation and standard form, counted and kept sig figs through multiplication and division, and used particle collisions to explain reaction rates.',
  steps:[
    {type:'talk', who:'contact', text:'First stop: the Observation Deck. Our interns mixed facts with guesses in their lab notes.'},
    {type:'drive', site:1, label:'Observation Deck', text:'Drive to the Observation Deck.'},
    {type:'sort', id:'u1-observe',
      prompt:'Sort each lab note: qualitative observation, quantitative observation, or inference.',
      bins:[{id:'qual',label:'Qualitative (words)'},{id:'quant',label:'Quantitative (number + unit)'},{id:'inf',label:'Inference (explanation)'}],
      items:[
        {label:'The solution turned bright green.', bin:'qual', why:'A color you saw, described in words.'},
        {label:'The cube has a mass of 12.4 g.', bin:'quant', why:'A measured number with a unit.'},
        {label:'The gas is probably carbon dioxide.', bin:'inf', why:'"Probably" signals an explanation, not something you sensed.'},
        {label:'Bubbles formed for 45 seconds.', bin:'quant', why:'45 s is a measured number with a unit.'},
        {label:'The liquid smells like vinegar.', bin:'qual', why:'An odor described in words.'},
        {label:'The fizzing means a new gas formed.', bin:'inf', why:'It explains what the fizzing means: an inference.'},
        {label:'The temperature rose 6.5 °C.', bin:'quant', why:'A measured number with a unit.'},
        {label:'The powder feels gritty.', bin:'qual', why:'A texture described in words.'}
      ],
      why:'Observations come straight from your senses or instruments: qualitative = words, quantitative = number + unit. Inferences explain or interpret what you observed.',
      wrong:{
        inf:'Only explanations go here. If you sensed or measured it directly, it is an observation.',
        qual:'Qualitative = words only. A number with a unit is quantitative; an explanation is an inference.',
        quant:'Quantitative needs a measured number with a unit.'
      },
      hints:[
        'Does it have a number AND a unit? Then it is quantitative.',
        'Could you see, hear, smell or feel it directly? Observation. Does it explain WHY? Inference.',
        'Worked example: "The pond is 18 °C" → quantitative. "The pond is murky" → qualitative. "Algae made the pond murky" → inference.'
      ]},
    {type:'choice', id:'u1-tools',
      prompt:'The inspector wants the mass of a zinc washer and a precise 40 mL of water. Best tools and units?',
      options:['Graduated cylinder (g); balance (mL)','Balance (g); graduated cylinder (mL)','Beaker (mL); ruler (cm)','Balance (mL); beaker (g)'],
      answer:1,
      why:'A balance measures mass in grams (g). A graduated cylinder measures volume in milliliters (mL), much more precisely than a beaker.',
      wrong:{
        0:'Swap them: a balance measures mass (g); a graduated cylinder measures volume (mL).',
        2:'A beaker\'s marks are rough, and a ruler measures length, not mass.',
        3:'Grams go with mass and milliliters go with volume. Check which unit goes with which tool.'
      },
      hints:[
        'Mass → which tool? Volume → which tool?',
        'Mass is measured in grams; volume in milliliters. A beaker only gives rough volumes.',
        'Worked example: weighing a 5 g paper clip → balance, g. Measuring 12.0 mL of juice → graduated cylinder, mL.'
      ]},
    {type:'drive', site:2, label:'Precision Tower', text:'Drive to Precision Tower, where the instruments live.'},
    {type:'build', kind:'gauge', id:'u1-cylinder',
      prompt:'Read the graduated cylinder at the bottom of the meniscus. Record one digit past the smallest marks.',
      tool:'cylinder', min:0, max:50, major:10, minor:1, value:42.7, unit:'mL',
      why:'The marks are every 1 mL, so you estimate the tenths place: 42.7 mL (42.6 or 42.8 is also fine).',
      hints:[
        'Find the last mark below the meniscus, then estimate how far it is to the next mark.',
        'Marks every 1 mL → record to the tenths place (0.1 mL). Read the bottom of the curve.',
        'Worked example: marks every 1 mL and the meniscus just under halfway from 18 to 19 → 18.4 mL.'
      ]},
    {type:'build', kind:'gauge', id:'u1-ruler',
      prompt:'Measure the sensor bar with the ruler. Record one digit past the smallest marks.',
      tool:'ruler', min:0, max:5, major:1, minor:0.1, value:2.84, unit:'cm',
      why:'The smallest marks are 0.1 cm apart, so you estimate the hundredths: 2.84 cm (2.83 to 2.85 is fine).',
      hints:[
        'What is each small mark worth? Count the spaces between 2 cm and 3 cm.',
        'Ten spaces per centimeter → each mark is 0.1 cm, so your answer needs two decimal places.',
        'Worked example: an edge just past the 1.6 cm mark, about a third of the way to 1.7 → 1.63 cm.'
      ]},
    {type:'choice', id:'u1-scinot',
      prompt:'Precision Tower\'s scale reads 0.0005090 g of gold dust. Which is the same value in scientific notation?',
      options:['5.09 × 10⁴ g','509.0 × 10⁻⁶ g','5.090 × 10⁻⁴ g','5.090 × 10⁻³ g'],
      answer:2,
      why:'Move the decimal 4 places right to get 5.090 (between 1 and 10). A number smaller than 1 gets a negative exponent: 5.090 × 10⁻⁴ g. Keep the final zero: it is significant.',
      wrong:{
        0:'A number smaller than 1 needs a NEGATIVE exponent, and keep the final zero (4 sig figs).',
        1:'The coefficient must be between 1 and 10.',
        3:'Count the jumps: the decimal moves 4 places to reach 5.090, so the exponent is −4.'
      },
      hints:[
        'The first number must be between 1 and 10.',
        'Count how many places the decimal moves to make 5.090. Small number → negative exponent.',
        'Worked example: 0.00720 m → the decimal moves 3 places → 7.20 × 10⁻³ m.'
      ]},
    {type:'numeric', id:'u1-standard',
      prompt:'The vault label reads 8.15 × 10⁻³ kg. Write it in standard form, keeping the sig figs.',
      answer:0.00815, unit:'kg', sigfigs:3, form:'standard',
      why:'An exponent of −3 moves the decimal 3 places left: 0.00815 kg. Still 3 sig figs (8, 1, 5).',
      wrong:{'8150':'A negative exponent makes the number SMALLER than 1. Move the decimal left.'},
      hints:[
        'A negative exponent means the number is smaller than 1.',
        'Move the decimal 3 places to the left and fill in zeros.',
        'Worked example: 6.40 × 10⁻² → 0.0640 (still 3 sig figs).'
      ]},
    {type:'drive', site:3, label:'Sig Fig Supply', text:'Drive to Sig Fig Supply.'},
    {type:'sort', id:'u1-sigfigs',
      prompt:'Sig Fig Supply\'s price tags lost their labels. Sort each number by how many sig figs it has.',
      bins:[{id:'two',label:'2 sig figs'},{id:'three',label:'3 sig figs'},{id:'four',label:'4 sig figs'}],
      items:[
        {label:'0.0450', bin:'three', why:'Leading zeros don\'t count; the final zero after the decimal does: 4, 5, 0.'},
        {label:'2,300', bin:'two', why:'No decimal point, so the trailing zeros don\'t count: 2, 3.'},
        {label:'60.10', bin:'four', why:'The zero between 6 and 1 counts, and so does the final zero after the decimal.'},
        {label:'0.0081', bin:'two', why:'Leading zeros are only placeholders: 8, 1.'},
        {label:'405', bin:'three', why:'A zero between nonzero digits counts.'},
        {label:'1.000', bin:'four', why:'Trailing zeros after a decimal point count.'},
        {label:'50.0', bin:'three', why:'The decimal point makes both zeros count: 5, 0, 0.'},
        {label:'7.0', bin:'two', why:'The trailing zero after the decimal counts: 7, 0.'}
      ],
      why:'Nonzero digits always count. Zeros count when they sit between digits or at the end AFTER a decimal point. Leading zeros never count.',
      wrong:{
        four:'Check for leading zeros (they never count) and for trailing zeros with no decimal point.',
        two:'Did you skip a zero in the middle or a trailing zero after a decimal point? Those count.',
        three:'Count again: leading zeros never count; zeros after a decimal point at the end always do.'
      },
      hints:[
        'Leading zeros (0.00…) never count.',
        'Zeros in the middle always count; trailing zeros count only when there is a decimal point.',
        'Worked example: 0.03070 → 3, 0, 7, 0 → 4 sig figs. 9,100 → 2 sig figs.'
      ]},
    {type:'numeric', id:'u1-multiply',
      prompt:'A floor tile measures 4.25 cm by 3.1 cm. What is its area? Round to the correct sig figs.',
      answer:13, unit:'cm²', sigfigs:2, rule:'muldiv',
      why:'4.25 × 3.1 = 13.175. When multiplying, keep the fewest sig figs of the inputs: 3.1 has 2, so the area is 13 cm².',
      wrong:{'13.175':'Right math, but round it: 3.1 has only 2 sig figs, so the answer gets 2.','13.2':'4.25 has 3 sig figs, but 3.1 has only 2. Use the smaller number: 2 sig figs.'},
      hints:[
        'Multiply first, then round.',
        'Count sig figs in each measurement: 4.25 has 3, 3.1 has 2. Use the smaller count.',
        'Worked example: 2.6 cm × 1.35 cm = 3.51 → 2 sig figs → 3.5 cm².'
      ]},
    {type:'numeric', id:'u1-divide',
      prompt:'A 25.37 g metal sample has a volume of 9.80 mL. Density = mass ÷ volume. Round to the correct sig figs.',
      answer:2.59, unit:'g/mL', sigfigs:3, rule:'muldiv',
      why:'25.37 ÷ 9.80 = 2.5888… 25.37 has 4 sig figs and 9.80 has 3, so round to 3: 2.59 g/mL.',
      wrong:{'2.589':'25.37 has 4 sig figs, but 9.80 has only 3. Round to 3.','2.6':'The trailing zero in 9.80 counts, so it has 3 sig figs, not 2.'},
      hints:[
        'Divide mass by volume, then round.',
        'The trailing zero in 9.80 counts, so it has 3 sig figs. Round your answer to 3.',
        'Worked example: 14.62 g ÷ 5.0 mL = 2.924 → 2 sig figs → 2.9 g/mL.'
      ]},
    {type:'talk', who:'hq', text:'HQ here: the Rate of Reaction Lab\'s test reactions are crawling. Kofi wants them faster before the inspectors arrive.'},
    {type:'collect', id:'u1-rate',
      prompt:'Drive through the rings that SPEED UP a reaction. Collect 3.',
      pickups:[
        {label:'Warm it up', ok:true, why:'Higher temperature: particles move faster and collide more often, with more energy.'},
        {label:'Chill it in ice water', ok:false, why:'Cooling slows the particles, so there are fewer successful collisions.'},
        {label:'Grind solid to powder', ok:true, why:'More surface area exposes more particles to collisions.'},
        {label:'Add a catalyst', ok:true, why:'A catalyst speeds up a reaction without being used up.'},
        {label:'Dilute with extra water', ok:false, why:'Lower concentration means fewer particles in the same space, so fewer collisions.'},
        {label:'Raise the concentration', ok:true, why:'More particles in the same space collide more often.'}
      ],
      need:3,
      why:'Temperature, concentration, surface area and catalysts all change how often particles collide with enough energy to react.',
      hints:[
        'What makes particles collide more often, or harder?',
        'Faster particles, more particles, more exposed particles, or a catalyst all speed things up.',
        'Worked example: steel wool rusts faster than a steel nail because much more of its surface is exposed to oxygen.'
      ]},
    {type:'choice', id:'u1-collisions',
      prompt:'Why does a glow stick glow brighter in hot water than in ice water?',
      options:['Hot water adds more glowing chemicals','Heat is a catalyst that gets used up','Cold particles are too big to collide','Particles move faster and collide more often, with more energy'],
      answer:3,
      why:'At a higher temperature the particles move faster, so they collide more often and more collisions have enough energy to react. Faster reaction → brighter glow.',
      wrong:{
        0:'Nothing is added; the same chemicals are inside. What changes is how fast the particles move.',
        1:'Heat isn\'t a catalyst. A catalyst is a substance that speeds a reaction without being used up.',
        2:'Particles don\'t change size with temperature; they change speed.'
      },
      hints:[
        'Temperature tells you how fast the particles move.',
        'Faster particles → more collisions, and harder ones.',
        'Worked example: an egg cooks faster in boiling water than in warm water: faster particles collide more often and with more energy.'
      ]}
  ]
};
