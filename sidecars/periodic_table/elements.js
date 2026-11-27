/**
 * Complete 118-element IUPAC dataset, Google Periodic Table of Gemini accents,
 * and model catalog matching/grouping helpers.
 *
 * Pure zero-dependency ESM; top-level declarations use `export const` / `export function`
 * so `buildOverlayScript()` can inline this file directly into an IIFE.
 */

export const ELEMENTS = [
  // Period 1
  { z: 1, symbol: 'H', name: 'Hydrogen', mass: '1.008', row: 1, col: 1, category: 'nonmetal', tag: 'Star fuel · H', trivia: 'Makes up roughly 75% of all normal matter in the universe and powers every star.' },
  { z: 2, symbol: 'He', name: 'Helium', mass: '4.0026', row: 1, col: 18, category: 'noble-gas', tag: 'Solar discovery · He', trivia: 'Discovered in the Sun’s spectrum in 1868 nearly three decades before it was found on Earth.' },

  // Period 2
  { z: 3, symbol: 'Li', name: 'Lithium', mass: '6.94', row: 2, col: 1, category: 'alkali-metal', tag: 'Lightest metal · Li', trivia: 'So light it floats on water and oil, yet powers modern rechargeable batteries.' },
  { z: 4, symbol: 'Be', name: 'Beryllium', mass: '9.0122', row: 2, col: 2, category: 'alkaline-earth', tag: 'Emerald core · Be', trivia: 'Gives emeralds and aquamarines their structure and forms the James Webb Space Telescope mirrors.' },
  { z: 5, symbol: 'B', name: 'Boron', mass: '10.81', row: 2, col: 13, category: 'metalloid', tag: 'Heatproof glass · B', trivia: 'Essential to borosilicate lab glassware that resists sudden extreme temperature swings.' },
  { z: 6, symbol: 'C', name: 'Carbon', mass: '12.011', row: 2, col: 14, category: 'nonmetal', tag: 'Diamonds & life · C', trivia: 'Forms nearly ten million known compounds, from soft graphite and DNA to diamond.' },
  { z: 7, symbol: 'N', name: 'Nitrogen', mass: '14.007', row: 2, col: 15, category: 'nonmetal', tag: '78% of air · N', trivia: 'Dominates Earth’s atmosphere and anchors every amino acid and strand of DNA.' },
  { z: 8, symbol: 'O', name: 'Oxygen', mass: '15.999', row: 2, col: 16, category: 'nonmetal', tag: 'Liquid sky · O', trivia: 'Makes up almost half of Earth’s crust by mass and turns pale blue when cooled into a liquid.' },
  { z: 9, symbol: 'F', name: 'Fluorine', mass: '18.998', row: 2, col: 17, category: 'halogen', tag: 'Most reactive · F', trivia: 'The most electronegative element known, capable of reacting with almost everything else.' },
  { z: 10, symbol: 'Ne', name: 'Neon', mass: '20.180', row: 2, col: 18, category: 'noble-gas', tag: 'Glowing signs · Ne', trivia: 'Glows vivid reddish-orange when electrified inside glass vacuum tubes.' },

  // Period 3
  { z: 11, symbol: 'Na', name: 'Sodium', mass: '22.990', row: 3, col: 1, category: 'alkali-metal', tag: 'Table salt · Na', trivia: 'A soft silvery metal that fizzes violently on water yet pairs with chlorine to form table salt.' },
  { z: 12, symbol: 'Mg', name: 'Magnesium', mass: '24.305', row: 3, col: 2, category: 'alkaline-earth', tag: 'Chlorophyll heart · Mg', trivia: 'Sits at the center of every chlorophyll molecule, letting plants harvest sunlight.' },
  { z: 13, symbol: 'Al', name: 'Aluminum', mass: '26.982', row: 3, col: 13, category: 'post-transition', tag: 'Soda cans · Al', trivia: 'Once pricier than gold — 19th-century royalty served VIPs on aluminum.' },
  { z: 14, symbol: 'Si', name: 'Silicon', mass: '28.085', row: 3, col: 14, category: 'metalloid', tag: 'Microchips & sand · Si', trivia: 'Forms both beach quartz and the ultra-pure wafers behind modern computing.' },
  { z: 15, symbol: 'P', name: 'Phosphorus', mass: '30.974', row: 3, col: 15, category: 'nonmetal', tag: 'Match tips · P', trivia: 'Named "light-bearer" because white phosphorus glows softly in the dark.' },
  { z: 16, symbol: 'S', name: 'Sulfur', mass: '32.06', row: 3, col: 16, category: 'nonmetal', tag: 'Volcanic gold · S', trivia: 'Bright yellow crystals around volcanic vents turn deep red and burn with a blue flame.' },
  { z: 17, symbol: 'Cl', name: 'Chlorine', mass: '35.45', row: 3, col: 17, category: 'halogen', tag: 'Clean water · Cl', trivia: 'Transformed public health worldwide by making municipal drinking water safe.' },
  { z: 18, symbol: 'Ar', name: 'Argon', mass: '39.948', row: 3, col: 18, category: 'noble-gas', tag: 'Shielding gas · Ar', trivia: 'Earth’s third most abundant atmospheric gas, prized for keeping museum documents inert.' },

  // Period 4
  { z: 19, symbol: 'K', name: 'Potassium', mass: '39.098', row: 4, col: 1, category: 'alkali-metal', tag: 'Nano Banana · K', trivia: "Bananas are rich in potassium — Google's playful Nano Banana easter egg." },
  { z: 20, symbol: 'Ca', name: 'Calcium', mass: '40.078', row: 4, col: 2, category: 'alkaline-earth', tag: 'Bones & marble · Ca', trivia: 'Builds everything from seashells and coral reefs to marble monuments and human bones.' },
  { z: 21, symbol: 'Sc', name: 'Scandium', mass: '44.956', row: 4, col: 3, category: 'transition-metal', tag: 'Aerospace alloy · Sc', trivia: 'Even tiny amounts toughen aluminum alloys for lightweight aircraft and baseball bats.' },
  { z: 22, symbol: 'Ti', name: 'Titanium', mass: '47.867', row: 4, col: 4, category: 'transition-metal', tag: 'Spacecraft shell · Ti', trivia: 'Matches steel’s strength at nearly half the weight and resists seawater corrosion.' },
  { z: 23, symbol: 'V', name: 'Vanadium', mass: '50.942', row: 4, col: 5, category: 'transition-metal', tag: 'Rainbow ions · V', trivia: 'Named after the Norse goddess Vanadis because its solutions shift through vivid colors.' },
  { z: 24, symbol: 'Cr', name: 'Chromium', mass: '51.996', row: 4, col: 6, category: 'transition-metal', tag: 'Ruby red · Cr', trivia: 'Trace chromium turns colorless corundum into deep-red rubies and gives chrome its shine.' },
  { z: 25, symbol: 'Mn', name: 'Manganese', mass: '54.938', row: 4, col: 7, category: 'transition-metal', tag: 'Steel toughener · Mn', trivia: 'Essential for making durable steel rails and powering oxygen photosynthesis in plants.' },
  { z: 26, symbol: 'Fe', name: 'Iron', mass: '55.845', row: 4, col: 8, category: 'transition-metal', tag: 'Earth’s core · Fe', trivia: 'Forms Earth’s magnetic core and carries oxygen through our blood via hemoglobin.' },
  { z: 27, symbol: 'Co', name: 'Cobalt', mass: '58.933', row: 4, col: 9, category: 'transition-metal', tag: 'Cobalt blue · Co', trivia: 'Prized for centuries by ceramicists and glassmakers for its unmistakable deep blue pigment.' },
  { z: 28, symbol: 'Ni', name: 'Nickel', mass: '58.693', row: 4, col: 10, category: 'transition-metal', tag: 'Meteorite metal · Ni', trivia: 'Iron meteorites are rich in nickel, making them naturally resistant to rust.' },
  { z: 29, symbol: 'Cu', name: 'Copper', mass: '63.546', row: 4, col: 11, category: 'transition-metal', tag: 'Living wire · Cu', trivia: 'One of the first metals shaped by humans and still the backbone of electrical wiring.' },
  { z: 30, symbol: 'Zn', name: 'Zinc', mass: '65.38', row: 4, col: 12, category: 'transition-metal', tag: 'Rust shield · Zn', trivia: 'Galvanizes steel bridges against corrosion and helps hundreds of enzymes work.' },
  { z: 31, symbol: 'Ga', name: 'Gallium', mass: '69.723', row: 4, col: 13, category: 'post-transition', tag: 'Melts in hand · Ga', trivia: 'Solid at room temperature but melts cleanly in the palm of your hand at 29.8 °C.' },
  { z: 32, symbol: 'Ge', name: 'Germanium', mass: '72.630', row: 4, col: 14, category: 'metalloid', tag: 'First transistor · Ge', trivia: 'Enabled the very first working semiconductor transistor at Bell Labs in 1947.' },
  { z: 33, symbol: 'As', name: 'Arsenic', mass: '74.922', row: 4, col: 15, category: 'metalloid', tag: 'Fast circuits · As', trivia: 'Paired with gallium to build ultra-fast GaAs chips for radar and fiber optics.' },
  { z: 34, symbol: 'Se', name: 'Selenium', mass: '78.971', row: 4, col: 16, category: 'nonmetal', tag: 'Light sensor · Se', trivia: 'Its electrical conductivity jumps sharply in bright light, inspiring early photocells.' },
  { z: 35, symbol: 'Br', name: 'Bromine', mass: '79.904', row: 4, col: 17, category: 'halogen', tag: 'Dark red liquid · Br', trivia: 'One of only two elements that are liquid at standard room temperature, alongside mercury.' },
  { z: 36, symbol: 'Kr', name: 'Krypton', mass: '83.798', row: 4, col: 18, category: 'noble-gas', tag: 'Hidden light · Kr', trivia: 'Its crisp orange-red spectral line once served as the international definition of the meter.' },

  // Period 5
  { z: 37, symbol: 'Rb', name: 'Rubidium', mass: '85.468', row: 5, col: 1, category: 'alkali-metal', tag: 'Atomic clocks · Rb', trivia: 'Ticks reliably inside compact atomic clocks used in GPS satellites and telecom networks.' },
  { z: 38, symbol: 'Sr', name: 'Strontium', mass: '87.62', row: 5, col: 2, category: 'alkaline-earth', tag: 'Crimson flares · Sr', trivia: 'Burns with a brilliant crimson glow that lights up fireworks and emergency flares.' },
  { z: 39, symbol: 'Y', name: 'Yttrium', mass: '88.906', row: 5, col: 3, category: 'transition-metal', tag: 'White LEDs · Y', trivia: 'Helps turn blue LED light into warm white illumination inside YAG phosphors.' },
  { z: 40, symbol: 'Zr', name: 'Zirconium', mass: '91.224', row: 5, col: 4, category: 'transition-metal', tag: 'Ancient crystals · Zr', trivia: 'Australian zircon crystals date back 4.4 billion years, Earth’s oldest known mineral grains.' },
  { z: 41, symbol: 'Nb', name: 'Niobium', mass: '92.906', row: 5, col: 5, category: 'transition-metal', tag: 'MRI magnets · Nb', trivia: 'Forms superconducting coils inside hospital MRI scanners and particle accelerators.' },
  { z: 42, symbol: 'Mo', name: 'Molybdenum', mass: '95.95', row: 5, col: 6, category: 'transition-metal', tag: 'High-heat steel · Mo', trivia: 'Melts above 2,600 °C and keeps high-strength alloy steels tough under intense heat.' },
  { z: 43, symbol: 'Tc', name: 'Technetium', mass: '[98]', row: 5, col: 7, category: 'transition-metal', tag: 'First synthetic · Tc', trivia: 'The lightest element with no stable isotopes, synthesized artificially in 1937.' },
  { z: 44, symbol: 'Ru', name: 'Ruthenium', mass: '101.07', row: 5, col: 8, category: 'transition-metal', tag: 'Hard contacts · Ru', trivia: 'A rare platinum-group metal used in wear-resistant electrical contacts and solar dyes.' },
  { z: 45, symbol: 'Rh', name: 'Rhodium', mass: '102.91', row: 5, col: 9, category: 'transition-metal', tag: 'Mirror finish · Rh', trivia: 'One of the rarest precious metals, prized for mirror-bright jewelry plating and catalysts.' },
  { z: 46, symbol: 'Pd', name: 'Palladium', mass: '106.42', row: 5, col: 10, category: 'transition-metal', tag: 'Hydrogen sponge · Pd', trivia: 'Can absorb up to 900 times its own volume of hydrogen gas at room temperature.' },
  { z: 47, symbol: 'Ag', name: 'Silver', mass: '107.87', row: 5, col: 11, category: 'transition-metal', tag: 'Best conductor · Ag', trivia: 'Possesses the highest electrical and thermal conductivity of any element on Earth.' },
  { z: 48, symbol: 'Cd', name: 'Cadmium', mass: '112.41', row: 5, col: 12, category: 'transition-metal', tag: 'Quantum dots · Cd', trivia: 'Powers vibrant cadmium-selenide quantum dots and reactor neutron-absorbing control rods.' },
  { z: 49, symbol: 'In', name: 'Indium', mass: '114.82', row: 5, col: 13, category: 'post-transition', tag: 'Touchscreens · In', trivia: 'Gives transparent conductive coatings to touchscreens and squeaks ("tin cry") when bent.' },
  { z: 50, symbol: 'Sn', name: 'Tin', mass: '118.71', row: 5, col: 14, category: 'post-transition', tag: 'Bronze age · Sn', trivia: 'Alloyed with copper five millennia ago to launch the Bronze Age.' },
  { z: 51, symbol: 'Sb', name: 'Antimony', mass: '121.76', row: 5, col: 15, category: 'metalloid', tag: 'Flame shield · Sb', trivia: 'Ancient kohl eyeliners used stibnite, and modern plastics rely on it for flame retardancy.' },
  { z: 52, symbol: 'Te', name: 'Tellurium', mass: '127.60', row: 5, col: 16, category: 'metalloid', tag: 'Thin-film solar · Te', trivia: 'Rarer than gold in Earth’s crust yet abundant in cosmos, key to CdTe solar panels.' },
  { z: 53, symbol: 'I', name: 'Iodine', mass: '126.90', row: 5, col: 17, category: 'halogen', tag: 'Violet vapor · I', trivia: 'Sublimes into dramatic deep-violet clouds when gently warmed and supports thyroid health.' },
  { z: 54, symbol: 'Xe', name: 'Xenon', mass: '131.29', row: 5, col: 18, category: 'noble-gas', tag: 'Ion thrusters · Xe', trivia: 'Propels deep-space ion thrusters with an eerie blue glow and lights cinema projectors.' },

  // Period 6 (Cs, Ba, [Lanthanides 57..71 in row 9], Hf..Rn)
  { z: 55, symbol: 'Cs', name: 'Cesium', mass: '132.91', row: 6, col: 1, category: 'alkali-metal', tag: 'Defines the second · Cs', trivia: 'Its hyperfine microwave frequency defines the SI second with parts-per-quadrillion precision.' },
  { z: 56, symbol: 'Ba', name: 'Barium', mass: '137.33', row: 6, col: 2, category: 'alkaline-earth', tag: 'Emerald sparks · Ba', trivia: 'Produces vivid green fireworks and makes digestive tracts clearly visible on X-rays.' },
  // Lanthanides (Row 9, Cols 4..18)
  { z: 57, symbol: 'La', name: 'Lanthanum', mass: '138.91', row: 9, col: 4, category: 'lanthanide', tag: 'Camera glass · La', trivia: 'Raises the refractive index of premium camera lenses without heavy dispersion.' },
  { z: 58, symbol: 'Ce', name: 'Cerium', mass: '140.12', row: 9, col: 5, category: 'lanthanide', tag: 'Lighter flints · Ce', trivia: 'The most abundant rare-earth metal; sparks brightly in ferrocerium lighter flints.' },
  { z: 59, symbol: 'Pr', name: 'Praseodymium', mass: '140.91', row: 9, col: 6, category: 'lanthanide', tag: 'Welder goggles · Pr', trivia: 'Tints glassblower and welder safety goggles to filter blinding yellow sodium glare.' },
  { z: 60, symbol: 'Nd', name: 'Neodymium', mass: '144.24', row: 9, col: 7, category: 'lanthanide', tag: 'Super magnets · Nd', trivia: 'Forms the strongest permanent magnets known, driving headphones and wind turbines.' },
  { z: 61, symbol: 'Pm', name: 'Promethium', mass: '[145]', row: 9, col: 8, category: 'lanthanide', tag: 'Nuclear glow · Pm', trivia: 'The only radioactive lanthanide, once used in miniature spacecraft nuclear batteries.' },
  { z: 62, symbol: 'Sm', name: 'Samarium', mass: '150.36', row: 9, col: 9, category: 'lanthanide', tag: 'Hot magnets · Sm', trivia: 'SmCo magnets retain their magnetism at scorching temperatures where neodymium fades.' },
  { z: 63, symbol: 'Eu', name: 'Europium', mass: '151.96', row: 9, col: 10, category: 'lanthanide', tag: 'Anti-counterfeit · Eu', trivia: 'Fluoresces vivid red and blue under UV light to protect Euro banknotes from forgery.' },
  { z: 64, symbol: 'Gd', name: 'Gadolinium', mass: '157.25', row: 9, col: 11, category: 'lanthanide', tag: 'MRI contrast · Gd', trivia: 'Its seven unpaired electrons dramatically sharpen medical MRI contrast scans.' },
  { z: 65, symbol: 'Tb', name: 'Terbium', mass: '158.93', row: 9, col: 12, category: 'lanthanide', tag: 'Green phosphor · Tb', trivia: 'Emits pure emerald-green luminescence in energy-efficient fluorescent displays.' },
  { z: 66, symbol: 'Dy', name: 'Dysprosium', mass: '162.50', row: 9, col: 13, category: 'lanthanide', tag: 'EV motors · Dy', trivia: 'Helps electric-vehicle traction magnets stay strong inside hot motor housings.' },
  { z: 67, symbol: 'Ho', name: 'Holmium', mass: '164.93', row: 9, col: 14, category: 'lanthanide', tag: 'Highest magnetism · Ho', trivia: 'Has the highest magnetic moment of any naturally occurring element.' },
  { z: 68, symbol: 'Er', name: 'Erbium', mass: '167.26', row: 9, col: 15, category: 'lanthanide', tag: 'Fiber amplifier · Er', trivia: 'Amplifies infrared laser pulses inside undersea optical cables spanning entire oceans.' },
  { z: 69, symbol: 'Tm', name: 'Thulium', mass: '168.93', row: 9, col: 16, category: 'lanthanide', tag: 'Portable X-ray · Tm', trivia: 'The rarest non-radioactive rare-earth metal, used in compact surgical lasers.' },
  { z: 70, symbol: 'Yb', name: 'Ytterbium', mass: '173.05', row: 9, col: 17, category: 'lanthanide', tag: 'Optical lattice · Yb', trivia: 'Drives next-generation optical lattice atomic clocks accurate to within a second over billions of years.' },
  { z: 71, symbol: 'Lu', name: 'Lutetium', mass: '174.97', row: 9, col: 18, category: 'lanthanide', tag: 'PET detectors · Lu', trivia: 'The densest and hardest lanthanide, prized in medical PET scanner crystals.' },

  // Period 6 continued
  { z: 72, symbol: 'Hf', name: 'Hafnium', mass: '178.49', row: 6, col: 4, category: 'transition-metal', tag: 'Gate insulator · Hf', trivia: 'Hafnium oxide replaced silicon dioxide in modern CPUs to curb quantum leakage.' },
  { z: 73, symbol: 'Ta', name: 'Tantalum', mass: '180.95', row: 6, col: 5, category: 'transition-metal', tag: 'Tiny capacitors · Ta', trivia: 'Resists nearly every acid below 150 °C and packs high capacitance into smartphones.' },
  { z: 74, symbol: 'W', name: 'Tungsten', mass: '183.84', row: 6, col: 6, category: 'transition-metal', tag: 'Highest melting · W', trivia: 'Boasts the highest melting point of any pure metal at 3,422 °C.' },
  { z: 75, symbol: 'Re', name: 'Rhenium', mass: '186.21', row: 6, col: 7, category: 'transition-metal', tag: 'Jet turbine blades · Re', trivia: 'One of the rarest elements in Earth’s crust, toughening single-crystal jet turbine blades.' },
  { z: 76, symbol: 'Os', name: 'Osmium', mass: '190.23', row: 6, col: 8, category: 'transition-metal', tag: 'Densest element · Os', trivia: 'The densest naturally occurring element — twice as dense as lead.' },
  { z: 77, symbol: 'Ir', name: 'Iridium', mass: '192.22', row: 6, col: 9, category: 'transition-metal', tag: 'Asteroid layer · Ir', trivia: 'A thin iridium-rich clay layer around Earth marks the dinosaur-ending asteroid impact.' },
  { z: 78, symbol: 'Pt', name: 'Platinum', mass: '195.08', row: 6, col: 10, category: 'transition-metal', tag: 'Master catalyst · Pt', trivia: 'So unreactive it never tarnishes, yet speeds up fuel cells and catalytic converters.' },
  { z: 79, symbol: 'Au', name: 'Gold', mass: '196.97', row: 6, col: 11, category: 'transition-metal', tag: 'Cosmic forge · Au', trivia: 'Relativistic effects give gold its warm yellow gleam and allow one gram to beat into a square-meter sheet.' },
  { z: 80, symbol: 'Hg', name: 'Mercury', mass: '200.59', row: 6, col: 12, category: 'transition-metal', tag: 'Liquid metal · Hg', trivia: 'The only metal that stays liquid at room temperature, named for the swift Roman messenger god.' },
  { z: 81, symbol: 'Tl', name: 'Thallium', mass: '204.38', row: 6, col: 13, category: 'post-transition', tag: 'Green spectrum · Tl', trivia: 'Named for the bright green "spring shoot" line seen in its discovery spectrum.' },
  { z: 82, symbol: 'Pb', name: 'Lead', mass: '207.2', row: 6, col: 14, category: 'post-transition', tag: 'Radiation shield · Pb', trivia: 'Its latin name plumbum gave us both the symbol Pb and the English word "plumbing".' },
  { z: 83, symbol: 'Bi', name: 'Bismuth', mass: '208.98', row: 6, col: 15, category: 'post-transition', tag: 'Iridescent stairs · Bi', trivia: 'Grows mesmerizing rainbow-tinted hopper crystals with a half-life longer than the universe’s age.' },
  { z: 84, symbol: 'Po', name: 'Polonium', mass: '[209]', row: 6, col: 16, category: 'post-transition', tag: 'Curie discovery · Po', trivia: 'Discovered by Marie and Pierre Curie in 1898 and named for Marie’s homeland, Poland.' },
  { z: 85, symbol: 'At', name: 'Astatine', mass: '[210]', row: 6, col: 17, category: 'halogen', tag: 'Rarest natural · At', trivia: 'Less than a gram of astatine exists naturally in Earth’s entire crust at any instant.' },
  { z: 86, symbol: 'Rn', name: 'Radon', mass: '[222]', row: 6, col: 18, category: 'noble-gas', tag: 'Dense noble gas · Rn', trivia: 'A heavy radioactive noble gas formed silently underground from decaying uranium.' },

  // Period 7 (Fr, Ra, [Actinides 89..103 in row 10], Rf..Og)
  { z: 87, symbol: 'Fr', name: 'Francium', mass: '[223]', row: 7, col: 1, category: 'alkali-metal', tag: 'Fleeting alkali · Fr', trivia: 'So radioactive that its longest-lived isotope decays by half in just 22 minutes.' },
  { z: 88, symbol: 'Ra', name: 'Radium', mass: '[226]', row: 7, col: 2, category: 'alkaline-earth', tag: 'Blue luminescence · Ra', trivia: 'Glowed eerie pale blue in the Curies’ dark lab before its radiation hazards were understood.' },
  // Actinides (Row 10, Cols 4..18)
  { z: 89, symbol: 'Ac', name: 'Actinium', mass: '[227]', row: 10, col: 4, category: 'actinide', tag: 'Series namesake · Ac', trivia: 'Gives its name to the actinide series and glows faintly pale blue in the dark.' },
  { z: 90, symbol: 'Th', name: 'Thorium', mass: '232.04', row: 10, col: 5, category: 'actinide', tag: 'Lantern mantles · Th', trivia: 'Abundant in Earth’s crust and keeps Earth’s deep interior warm alongside uranium.' },
  { z: 91, symbol: 'Pa', name: 'Protactinium', mass: '231.04', row: 10, col: 6, category: 'actinide', tag: 'Scarce actinide · Pa', trivia: 'Named "parent of actinium" because it decays directly into actinium-227.' },
  { z: 92, symbol: 'U', name: 'Uranium', mass: '238.03', row: 10, col: 7, category: 'actinide', tag: 'Uranus namesake · U', trivia: 'Named after planet Uranus; once tinted antique "vaseline glass" neon green under UV.' },
  { z: 93, symbol: 'Np', name: 'Neptunium', mass: '[237]', row: 10, col: 8, category: 'actinide', tag: 'First transuranic · Np', trivia: 'The first synthetic transuranium element, named for Neptune right beyond Uranus.' },
  { z: 94, symbol: 'Pu', name: 'Plutonium', mass: '[244]', row: 10, col: 9, category: 'actinide', tag: 'Voyager power · Pu', trivia: 'Pu-238 radioisotope generators have powered Voyager, Cassini, and Mars rovers for decades.' },
  { z: 95, symbol: 'Am', name: 'Americium', mass: '[243]', row: 10, col: 10, category: 'actinide', tag: 'Smoke alarms · Am', trivia: 'Microscopic grains inside household ionization smoke detectors sense invisible soot particles.' },
  { z: 96, symbol: 'Cm', name: 'Curium', mass: '[247]', row: 10, col: 11, category: 'actinide', tag: 'Mars rock probe · Cm', trivia: 'Powers alpha-particle X-ray spectrometers on Mars rovers to read Martian rock chemistry.' },
  { z: 97, symbol: 'Bk', name: 'Berkelium', mass: '[247]', row: 10, col: 12, category: 'actinide', tag: 'Berkeley born · Bk', trivia: 'Created at UC Berkeley in 1949 and used as a target to synthesize tennessine.' },
  { z: 98, symbol: 'Cf', name: 'Californium', mass: '[251]', row: 10, col: 13, category: 'actinide', tag: 'Neutron emitter · Cf', trivia: 'One microgram of Cf-252 emits millions of neutrons per second to start reactors and scan ore.' },
  { z: 99, symbol: 'Es', name: 'Einsteinium', mass: '[252]', row: 10, col: 14, category: 'actinide', tag: 'Ivy Mike find · Es', trivia: 'First identified in 1952 thermonuclear test debris and named to honor Albert Einstein.' },
  { z: 100, symbol: 'Fm', name: 'Fermium', mass: '[257]', row: 10, col: 15, category: 'actinide', tag: 'Heaviest by capture · Fm', trivia: 'The heaviest element reachable purely by bombarding lighter nuclei with neutrons.' },
  { z: 101, symbol: 'Md', name: 'Mendelevium', mass: '[258]', row: 10, col: 16, category: 'actinide', tag: 'Table creator · Md', trivia: 'Honors Dmitri Mendeleev and was discovered one atom at a time in 1955.' },
  { z: 102, symbol: 'No', name: 'Nobelium', mass: '[259]', row: 10, col: 17, category: 'actinide', tag: 'Alfred Nobel · No', trivia: 'Named for Alfred Nobel; only tiny fleeting quantities have ever been produced.' },
  { z: 103, symbol: 'Lr', name: 'Lawrencium', mass: '[266]', row: 10, col: 18, category: 'actinide', tag: 'Cyclotron honor · Lr', trivia: 'Honors Ernest Lawrence, inventor of the cyclotron particle accelerator.' },

  // Period 7 continued
  { z: 104, symbol: 'Rf', name: 'Rutherfordium', mass: '[267]', row: 7, col: 4, category: 'transition-metal', tag: 'Superheavy start · Rf', trivia: 'First transactinide element, honoring nuclear pioneer Ernest Rutherford.' },
  { z: 105, symbol: 'Db', name: 'Dubnium', mass: '[268]', row: 7, col: 5, category: 'transition-metal', tag: 'Dubna lab · Db', trivia: 'Named for the Joint Institute for Nuclear Research in Dubna after decades of joint study.' },
  { z: 106, symbol: 'Sg', name: 'Seaborgium', mass: '[269]', row: 7, col: 6, category: 'transition-metal', tag: 'Glenn Seaborg · Sg', trivia: 'The first element named for a living chemist, honoring actinide pioneer Glenn Seaborg.' },
  { z: 107, symbol: 'Bh', name: 'Bohrium', mass: '[270]', row: 7, col: 7, category: 'transition-metal', tag: 'Niels Bohr · Bh', trivia: 'Honors quantum pioneer Niels Bohr; its longest isotope lasts roughly one minute.' },
  { z: 108, symbol: 'Hs', name: 'Hassium', mass: '[277]', row: 7, col: 8, category: 'transition-metal', tag: 'Darmstadt born · Hs', trivia: 'Named after the German state of Hesse, home to the GSI heavy-ion research lab.' },
  { z: 109, symbol: 'Mt', name: 'Meitnerium', mass: '[278]', row: 7, col: 9, category: 'transition-metal', tag: 'Lise Meitner · Mt', trivia: 'Honors Lise Meitner, the physicist who explained nuclear fission.' },
  { z: 110, symbol: 'Ds', name: 'Darmstadtium', mass: '[281]', row: 7, col: 10, category: 'transition-metal', tag: 'GSI Darmstadt · Ds', trivia: 'Synthesized in Darmstadt in 1994 by fusing nickel ions with lead nuclei.' },
  { z: 111, symbol: 'Rg', name: 'Roentgenium', mass: '[282]', row: 7, col: 11, category: 'transition-metal', tag: 'X-ray pioneer · Rg', trivia: 'Honors Wilhelm Röntgen, discoverer of X-rays, and sits below gold in Group 11.' },
  { z: 112, symbol: 'Cn', name: 'Copernicium', mass: '[285]', row: 7, col: 12, category: 'transition-metal', tag: 'Copernicus · Cn', trivia: 'Predicted by relativistic calculations to behave almost like a volatile noble liquid.' },
  { z: 113, symbol: 'Nh', name: 'Nihonium', mass: '[286]', row: 7, col: 13, category: 'post-transition', tag: 'First in Asia · Nh', trivia: 'The first periodic table element discovered and named in Asia (RIKEN, Japan).' },
  { z: 114, symbol: 'Fl', name: 'Flerovium', mass: '[289]', row: 7, col: 14, category: 'post-transition', tag: 'Stability island · Fl', trivia: 'Sits near the theoretical "island of stability" where superheavy nuclei live longer.' },
  { z: 115, symbol: 'Mc', name: 'Moscovium', mass: '[290]', row: 7, col: 15, category: 'post-transition', tag: 'Moscow region · Mc', trivia: 'Created by colliding calcium-48 beams into americium targets for fractions of a second.' },
  { z: 116, symbol: 'Lv', name: 'Livermorium', mass: '[293]', row: 7, col: 16, category: 'post-transition', tag: 'Livermore lab · Lv', trivia: 'Honors Lawrence Livermore National Laboratory’s role in superheavy element synthesis.' },
  { z: 117, symbol: 'Ts', name: 'Tennessine', mass: '[294]', row: 7, col: 17, category: 'halogen', tag: 'Tennessee labs · Ts', trivia: 'Named for Tennessee’s Oak Ridge, Vanderbilt, and UT labs that supplied the target.' },
  { z: 118, symbol: 'Og', name: 'Oganesson', mass: '[294]', row: 7, col: 18, category: 'noble-gas', tag: 'Heaviest atom · Og', trivia: 'Element 118 closes Period 7 and honors superheavy physicist Yuri Oganessian.' }
];

export const ELEMENT_ACCENTS = {
  H: {
    bg: '#FF9E44',
    fg: '#1E1F20',
    glow: 'rgba(255, 158, 68, 0.55)',
    shape: 'circle',
    labelZh: '氢 · 极速轻量',
    subtitle: 'Fast & high-throughput everyday execution'
  },
  C: {
    bg: '#95B8FF',
    fg: '#1E1F20',
    glow: 'rgba(149, 184, 255, 0.45)',
    shape: 'squircle',
    labelZh: '碳 · 深度推理',
    subtitle: 'Deep reasoning for complex long-horizon work'
  },
  Ne: {
    bg: '#FF85C0',
    fg: '#1E1F20',
    glow: 'rgba(255, 133, 192, 0.55)',
    shape: 'circle',
    labelZh: '氖 · 全能旗舰',
    subtitle: 'Balanced flagship builder for coding and design'
  },
  Ar: {
    bg: '#E3A7C0',
    fg: '#1E1F20',
    glow: 'rgba(227, 167, 192, 0.50)',
    shape: 'circle',
    labelZh: '氩 · 高阶工作流',
    subtitle: 'Original Gemini 4 model for advanced workflows'
  },
  K: {
    bg: '#FFE07D',
    fg: '#1E1F20',
    glow: 'rgba(255, 224, 125, 0.55)',
    shape: 'circle',
    easterEgg: true,
    labelZh: '钾 · Nano Banana',
    subtitle: 'Official Gemini Periodic Table easter egg'
  }
};

export const DEFAULT_ACTIVE_ACCENT = {
  bg: '#7DD3FC',
  fg: '#1E1F20',
  glow: 'rgba(125, 211, 252, 0.45)',
  shape: 'circle',
  labelZh: 'Gemini 元素模型',
  subtitle: 'Active element-named Gemini model'
};

export const TIER_ORDER = ['Low', 'Medium', 'High', 'XHigh'];

const _TIER_CANONICAL = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'XHigh'
};

const _ELEMENT_NAME_ENTRIES = (() => {
  const entries = [];
  for (let i = 0; i < ELEMENTS.length; i += 1) {
    const el = ELEMENTS[i];
    entries.push({ name: el.name.toLowerCase(), symbol: el.symbol });
  }
  // Common IUPAC / British spelling aliases
  entries.push({ name: 'aluminium', symbol: 'Al' });
  entries.push({ name: 'caesium', symbol: 'Cs' });
  entries.push({ name: 'sulphur', symbol: 'S' });
  // Match longer names first
  entries.sort((a, b) => b.name.length - a.name.length);
  return entries.map((item) => ({
    symbol: item.symbol,
    regex: new RegExp(`\\b${item.name}\\b`, 'i')
  }));
})();

/**
 * Parse a model label like "Gemini 4 Neon (High)" or "Orchestrator (Neon)" into
 * `{ symbol, baseName, tier }`.
 * Only matches element symbols for Gemini element-named models (starts with `Gemini`,
 * not `Orchestrator`).
 */
export function matchElementForModelLabel(label) {
  const raw = typeof label === 'string' ? label.trim() : '';
  if (!raw) {
    return { symbol: null, baseName: '', tier: null };
  }

  let baseName = raw;
  let tier = null;

  const tierMatch = raw.match(/\s*\((low|medium|high|xhigh)\)\s*$/i);
  if (tierMatch) {
    tier = _TIER_CANONICAL[tierMatch[1].toLowerCase()] || null;
    baseName = raw.slice(0, tierMatch.index).trim();
  }

  let symbol = null;
  if (/^gemini\b/i.test(baseName) && !/\borchestrator\b/i.test(baseName)) {
    for (let i = 0; i < _ELEMENT_NAME_ENTRIES.length; i += 1) {
      if (_ELEMENT_NAME_ENTRIES[i].regex.test(baseName)) {
        symbol = _ELEMENT_NAME_ENTRIES[i].symbol;
        break;
      }
    }
  }

  return { symbol, baseName, tier };
}

function _sortVariantsByTier(variants) {
  variants.sort((a, b) => {
    const idxA = a.tier ? TIER_ORDER.indexOf(a.tier) : -1;
    const idxB = b.tier ? TIER_ORDER.indexOf(b.tier) : -1;
    const rankA = idxA >= 0 ? idxA : TIER_ORDER.length;
    const rankB = idxB >= 0 ? idxB : TIER_ORDER.length;
    if (rankA !== rankB) return rankA - rankB;
    return (a.index ?? 0) - (b.index ?? 0);
  });
}

const _NON_MODEL_ACTION_PATTERNS = [
  /^view\s+usage$/i,
  /^usage(?:\s*&\s*quota|\s+details|\s+stats)?$/i,
  /^quota(?:\s+summary|\s+details)?$/i,
  /^best\s+of\s+n\b/i,
  /^manage\s+models?\b/i,
  /^configure\s+models?\b/i,
  /^model\s+settings?\b/i,
  /^upgrade\b/i,
  /^settings?$/i,
  /^preferences?$/i,
  /^learn\s+more$/i,
  /^pricing$/i,
  /^refresh(?:\s+models?)?$/i,
  /^查看用量/,
  /^配额/,
  /^管理模型/,
  /^升级/
];

/**
 * Returns true if a scraped native menu item is a UI action (e.g. "View Usage", "Best of N")
 * rather than a selectable AI model.
 */
export function isNonModelMenuAction(label) {
  const text = String(label || '').trim();
  if (!text) return true;
  for (let i = 0; i < _NON_MODEL_ACTION_PATTERNS.length; i += 1) {
    if (_NON_MODEL_ACTION_PATTERNS[i].test(text)) return true;
  }
  return false;
}

/**
 * Group flat model catalog options into `{ bySymbol, otherModels, menuActions, activeLabel }`.
 */
export function groupCatalogModels(rawOptions) {
  const list = Array.isArray(rawOptions) ? rawOptions : [];
  const bySymbol = Object.create(null);
  const otherMap = new Map();
  const menuActions = [];
  let activeLabel = null;

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (!item || typeof item.label !== 'string') continue;
    const label = item.label.trim();
    if (!label) continue;

    const selected = Boolean(item.selected);
    const disabled = Boolean(item.disabled);
    const description = typeof item.description === 'string' ? item.description : '';
    const index = typeof item.index === 'number' ? item.index : i;

    if (isNonModelMenuAction(label)) {
      menuActions.push({ label, description, disabled, index });
      continue;
    }

    if (selected && activeLabel === null) {
      activeLabel = label;
    }

    const { symbol, baseName, tier } = matchElementForModelLabel(label);
    const variant = { label, tier, selected, disabled, index };

    if (symbol) {
      let group = bySymbol[symbol];
      if (!group) {
        group = {
          symbol,
          baseName,
          description,
          locked: disabled,
          variants: []
        };
        bySymbol[symbol] = group;
      } else if (!group.description && description) {
        group.description = description;
      }
      group.variants.push(variant);
    } else {
      const key = baseName || label;
      let group = otherMap.get(key);
      if (!group) {
        group = {
          baseName: key,
          description,
          locked: disabled,
          variants: []
        };
        otherMap.set(key, group);
      } else if (!group.description && description) {
        group.description = description;
      }
      group.variants.push(variant);
    }
  }

  const symbolKeys = Object.keys(bySymbol);
  for (let i = 0; i < symbolKeys.length; i += 1) {
    const group = bySymbol[symbolKeys[i]];
    _sortVariantsByTier(group.variants);
    group.locked = group.variants.every((v) => v.disabled);
  }

  const otherModels = Array.from(otherMap.values());
  for (let i = 0; i < otherModels.length; i += 1) {
    const group = otherModels[i];
    _sortVariantsByTier(group.variants);
    group.locked = group.variants.every((v) => v.disabled);
  }

  return { bySymbol, otherModels, menuActions, activeLabel };
}

export const SUPPORTED_LANGS = ['zh-CN', 'zh-TW', 'en', 'ja'];

export function normalizeLang(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return 'zh-CN';
  if (s === 'zh-tw' || s === 'zh-hk' || s === 'zh-mo' || s.includes('hant')) return 'zh-TW';
  if (s.startsWith('zh')) return 'zh-CN';
  if (s.startsWith('ja')) return 'ja';
  if (s.startsWith('en')) return 'en';
  return 'en';
}

export function formatResetDuration(seconds, lang = 'zh-CN') {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '';
  }
  const code = normalizeLang(lang);
  const totalMin = Math.max(1, Math.ceil(seconds / 60));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;

  if (code === 'zh-CN') {
    if (days > 0) return hours > 0 ? `${days}天${hours}小时` : `${days}天`;
    if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}小时`;
    return `${mins}分钟`;
  }
  if (code === 'zh-TW') {
    if (days > 0) return hours > 0 ? `${days}天${hours}小時` : `${days}天`;
    if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}小時`;
    return `${mins}分鐘`;
  }
  if (code === 'ja') {
    if (days > 0) return hours > 0 ? `${days}日${hours}時間` : `${days}日`;
    if (hours > 0) return mins > 0 ? `${hours}時間${mins}分` : `${hours}時間`;
    return `${mins}分`;
  }
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  return `${mins}m`;
}

const _UI_STRINGS = {
  'zh-CN': {
    langLabel: '简中',
    langSwitchTitle: '切换语言 (简中 / 繁中 / EN / 日本語)',
    nativeMenu: '原生菜单',
    close: '关闭',
    quotaLeft: (pct) => `剩余 ${pct}%`,
    activeNow: '当前使用',
    useModel: '使用此模型',
    tiersCount: (n) => `${n} 档强度`,
    fixedTier: '固定档位',
    externalFallbackDesc: 'Antigravity 提供的扩展外部模型，点击即可快速切换。',
    usageBtn: '用量',
    backToTable: '返回周期表',
    usageTitle: '实时配额与用量',
    usageSubtitle: '纯本地只读查询 Antigravity 语言服务器实时配额池状态',
    fiveHourQuota: '5 小时滚动额度',
    weeklyQuota: '周额度健康度',
    remainingLabel: '剩余',
    resetsIn: (dur) => `${dur}后重置`,
    refreshQuota: '刷新配额',
    openNativeUsage: '打开官方用量页',
    usageUnavailable: '暂未获取到实时配额数据',
    usageHint: '请确认 Antigravity Desktop 已带本地调试端口启动，或直接点击下方按钮查看官方用量页。',
    includedModels: '包含模型'
  },
  'zh-TW': {
    langLabel: '繁中',
    langSwitchTitle: '切換語言 (简中 / 繁中 / EN / 日本語)',
    nativeMenu: '原生選單',
    close: '關閉',
    quotaLeft: (pct) => `剩餘 ${pct}%`,
    activeNow: '目前使用',
    useModel: '使用此模型',
    tiersCount: (n) => `${n} 檔強度`,
    fixedTier: '固定檔位',
    externalFallbackDesc: 'Antigravity 提供的擴充外部模型，點擊即可快速切換。',
    usageBtn: '用量',
    backToTable: '返回週期表',
    usageTitle: '即時配額與用量',
    usageSubtitle: '純本機唯讀查詢 Antigravity 語言伺服器即時配額池狀態',
    fiveHourQuota: '5 小時滾動額度',
    weeklyQuota: '週額度健康度',
    remainingLabel: '剩餘',
    resetsIn: (dur) => `${dur}後重置`,
    refreshQuota: '重新整理配額',
    openNativeUsage: '開啟官方用量頁',
    usageUnavailable: '暫未取得即時配額資料',
    usageHint: '請確認 Antigravity Desktop 已帶本機偵錯連接埠啟動，或點擊下方按鈕開啟官方用量頁。',
    includedModels: '包含模型'
  },
  en: {
    langLabel: 'EN',
    langSwitchTitle: 'Switch language (简中 / 繁中 / EN / 日本語)',
    nativeMenu: 'Native menu',
    close: 'Close',
    quotaLeft: (pct) => `${pct}% left`,
    activeNow: 'Active',
    useModel: 'Use model',
    tiersCount: (n) => `${n} tiers`,
    fixedTier: 'Fixed tier',
    externalFallbackDesc: 'External model available in Antigravity. Click to switch.',
    usageBtn: 'Usage',
    backToTable: 'Periodic Table',
    usageTitle: 'Live Quota & Usage',
    usageSubtitle: 'Local read-only snapshot from Antigravity Language Server',
    fiveHourQuota: '5-Hour Rolling Window',
    weeklyQuota: 'Weekly Allowance',
    remainingLabel: 'left',
    resetsIn: (dur) => `Resets in ${dur}`,
    refreshQuota: 'Refresh',
    openNativeUsage: 'Open Official Usage',
    usageUnavailable: 'Live quota data unavailable',
    usageHint: 'Make sure Antigravity Desktop is running with local CDP enabled, or open the official Usage page below.',
    includedModels: 'Models'
  },
  ja: {
    langLabel: '日本語',
    langSwitchTitle: '言語を切替 (简中 / 繁中 / EN / 日本語)',
    nativeMenu: '標準メニュー',
    close: '閉じる',
    quotaLeft: (pct) => `残り ${pct}%`,
    activeNow: '使用中',
    useModel: 'このモデルを使う',
    tiersCount: (n) => `${n} 段階`,
    fixedTier: '固定',
    externalFallbackDesc: 'Antigravity で利用可能な拡張モデルです。クリックして切り替えます。',
    usageBtn: '使用量',
    backToTable: '周期表に戻る',
    usageTitle: 'リアルタイム使用量・クォータ',
    usageSubtitle: 'Antigravity ローカルサーバーから読み取り専用で取得',
    fiveHourQuota: '5時間ローリング枠',
    weeklyQuota: '週間クォータ',
    remainingLabel: '残り',
    resetsIn: (dur) => `${dur}後にリセット`,
    refreshQuota: '更新',
    openNativeUsage: '公式の使用量を開く',
    usageUnavailable: '使用量データを取得できませんでした',
    usageHint: 'Antigravity Desktop がローカルデバッグポート付きで起動しているか確認するか、下の公式ページを開いてください。',
    includedModels: '対象モデル'
  }
};

export function getUiStrings(lang) {
  const code = normalizeLang(lang);
  return _UI_STRINGS[code] || _UI_STRINGS['zh-CN'];
}

const _ELEMENT_MODEL_COPY = {
  H: {
    'zh-CN': { label: '氢 · 极速轻量', desc: '主打高速响应与高吞吐，适合日常高频执行与子代理并行任务。' },
    'zh-TW': { label: '氫 · 極速輕量', desc: '主打高速回應與高吞吐，適合日常高頻執行與子代理平行任務。' },
    en: { label: 'Hydrogen · Fast', desc: 'Fast & high-throughput everyday execution and parallel subagent work.' },
    ja: { label: '水素 · 高速軽量', desc: '高速レスポンスと高スループット。日常タスクや並列サブエージェントに最適。' }
  },
  C: {
    'zh-CN': { label: '碳 · 深度推理', desc: '重型深度推理旗舰，专为复杂长周期工程、算法与科研问题打造。' },
    'zh-TW': { label: '碳 · 深度推理', desc: '重型深度推理旗艦，專為複雜長週期工程、演算法與科研問題打造。' },
    en: { label: 'Carbon · Deep Reasoning', desc: 'Heavyweight deep reasoning flagship built for complex long-horizon problems.' },
    ja: { label: '炭素 · 深い推論', desc: '長期の複雑な設計・アルゴリズム・研究向けの重厚な推論フラッグシップ。' }
  },
  Ne: {
    'zh-CN': { label: '氖 · 全能旗舰', desc: '均衡全能编程主力，兼顾深度推理、代码质量与前端设计审美。' },
    'zh-TW': { label: '氖 · 全能旗艦', desc: '均衡全能編程主力，兼顧深度推理、程式碼品質與前端設計審美。' },
    en: { label: 'Neon · Flagship Builder', desc: 'Balanced flagship builder for deep reasoning, coding, and UI craft.' },
    ja: { label: 'ネオン · 万能フラッグシップ', desc: '深い推論・コーディング・UI設計を高水準で両立するバランス型主力モデル。' }
  },
  Ar: {
    'zh-CN': { label: '氩 · 高阶工作流', desc: '原版 Gemini 4 旗舰，适合高阶复杂工作流与长文创意生成。' },
    'zh-TW': { label: '氬 · 高階工作流', desc: '原版 Gemini 4 旗艦，適合高階複雜工作流與長文創意生成。' },
    en: { label: 'Argon · Advanced', desc: 'Original Gemini 4 flagship model for advanced workflows and nuanced writing.' },
    ja: { label: 'アルゴン · 高度ワークフロー', desc: '高度なワークフローや表現力豊かな文章生成に適したオリジナル Gemini 4。' }
  },
  K: {
    'zh-CN': { label: '钾 · Nano Banana', desc: '香蕉富含钾元素——Google 官方「Gemini 元素周期表」隐藏彩蛋。' },
    'zh-TW': { label: '鉀 · Nano Banana', desc: '香蕉富含鉀元素——Google 官方「Gemini 元素週期表」隱藏彩蛋。' },
    en: { label: 'Nano Banana · K', desc: "Bananas are rich in potassium — Google's playful Nano Banana easter egg." },
    ja: { label: 'カリウム · Nano Banana', desc: 'バナナに豊富なカリウムにちなんだ Google 公式の隠しイースターエッグ。' }
  },
  _default: {
    'zh-CN': { label: 'Gemini 元素模型', desc: 'Antigravity 活跃的 Gemini 元素系列模型。' },
    'zh-TW': { label: 'Gemini 元素模型', desc: 'Antigravity 活躍的 Gemini 元素系列模型。' },
    en: { label: 'Gemini Element', desc: 'Active element-named Gemini model.' },
    ja: { label: 'Gemini 元素モデル', desc: 'Antigravity で利用可能な Gemini 元素シリーズモデル。' }
  }
};

export function getElementModelCopy(symbol, lang = 'zh-CN') {
  const code = normalizeLang(lang);
  const table = _ELEMENT_MODEL_COPY[symbol] || _ELEMENT_MODEL_COPY._default;
  return table[code] || table['zh-CN'];
}

/**
 * Returns localized display metadata (short tag, badge color/monogram, summary)
 * for non-element models such as Orchestrator, Gemini Flash, Claude, and GPT.
 */
export function getOtherModelMeta(baseName, lang = 'zh-CN') {
  const code = normalizeLang(lang);
  const name = String(baseName || '').trim();

  if (/\borchestrator\b/i.test(name)) {
    const planner = name.match(/\(([^)]+)\)/);
    const plannerName = planner ? planner[1].trim() : '';
    const copy = {
      'zh-CN': {
        shortTag: '智能编排',
        desc: plannerName
          ? `以 ${plannerName} 为主规划，常规步骤自动分流给 Hydrogen，兼顾深度质量与省额度。`
          : '智能多模型编排，常规步骤自动分流提速，兼顾质量与省额度。'
      },
      'zh-TW': {
        shortTag: '智慧編排',
        desc: plannerName
          ? `以 ${plannerName} 為主規劃，常規步驟自動分流給 Hydrogen，兼顧深度品質與省額度。`
          : '智慧多模型編排，常規步驟自動分流提速，兼顧品質與省額度。'
      },
      en: {
        shortTag: 'Auto-Route',
        desc: plannerName
          ? `Plans with ${plannerName} and offloads routine steps to Hydrogen to save quota without losing quality.`
          : 'Smart multi-model routing that offloads routine steps to faster models.'
      },
      ja: {
        shortTag: '自動オーケストレーション',
        desc: plannerName
          ? `${plannerName} で計画し、定型作業を Hydrogen へ自動振り分け。品質維持と枠節約を両立。`
          : '定型作業を高速モデルへ自動振り分けし、品質とクォータ効率を両立します。'
      }
    }[code];
    return { shortTag: copy.shortTag, vendor: 'Google', badge: 'Or', bg: '#C4B5FD', fg: '#1E1F20', desc: copy.desc };
  }

  if (/gemini/i.test(name) && /\bflash\b/i.test(name)) {
    const copy = {
      'zh-CN': { shortTag: '轻量高速', desc: '低延迟轻量高速模型，适合快速问答、简单修改与高频轻量任务。' },
      'zh-TW': { shortTag: '輕量高速', desc: '低延遲輕量高速模型，適合快速問答、簡單修改與高頻輕量任務。' },
      en: { shortTag: 'Fast & Light', desc: 'Low-latency lightweight model ideal for quick Q&A, minor edits, and fast loops.' },
      ja: { shortTag: '軽量高速', desc: '低レイテンシの軽量高速モデル。簡単な修正や高速な質問応答に最適。' }
    }[code];
    return { shortTag: copy.shortTag, vendor: 'Google', badge: 'Fl', bg: '#7DD3FC', fg: '#1E1F20', desc: copy.desc };
  }

  if (/claude/i.test(name) && /\bopus\b/i.test(name)) {
    const copy = {
      'zh-CN': { shortTag: '深度架构', desc: 'Anthropic 旗舰推理模型，擅长复杂系统架构、深层重构与高难度分析。' },
      'zh-TW': { shortTag: '深度架構', desc: 'Anthropic 旗艦推理模型，擅長複雜系統架構、深層重構與高難度分析。' },
      en: { shortTag: 'Deep Architecture', desc: 'Anthropic flagship reasoning model built for complex architecture and deep refactoring.' },
      ja: { shortTag: '高度設計', desc: 'Anthropic の最上位推論モデル。複雑なアーキテクチャ設計や大規模リファクタに最適。' }
    }[code];
    return { shortTag: copy.shortTag, vendor: 'Anthropic', badge: 'Op', bg: '#F2B8A2', fg: '#1E1F20', desc: copy.desc };
  }

  if (/claude/i.test(name) && /\bsonnet\b/i.test(name)) {
    const copy = {
      'zh-CN': { shortTag: '均衡主力', desc: 'Anthropic 日常主力编码模型，兼顾代码质量、工具调用准确度与响应速度。' },
      'zh-TW': { shortTag: '均衡主力', desc: 'Anthropic 日常主力編碼模型，兼顧程式碼品質、工具呼叫準確度與回應速度。' },
      en: { shortTag: 'Balanced Daily', desc: 'Anthropic everyday coding workhorse balancing code quality, tool use, and speed.' },
      ja: { shortTag: 'バランス主力', desc: 'Anthropic の日常開発向け主力モデル。品質・ツール精度・速度のバランスが優秀。' }
    }[code];
    return { shortTag: copy.shortTag, vendor: 'Anthropic', badge: 'So', bg: '#F6CEB4', fg: '#1E1F20', desc: copy.desc };
  }

  if (/claude/i.test(name) && /\bhaiku\b/i.test(name)) {
    const copy = {
      'zh-CN': { shortTag: '极速轻量', desc: 'Anthropic 极速轻量模型，适合快速文本处理与简单辅助任务。' },
      'zh-TW': { shortTag: '極速輕量', desc: 'Anthropic 極速輕量模型，適合快速文字處理與簡單輔助任務。' },
      en: { shortTag: 'Instant Light', desc: 'Anthropic ultra-fast lightweight model for quick text tasks and helpers.' },
      ja: { shortTag: '超高速軽量', desc: 'Anthropic の超高速軽量モデル。簡単な補助処理や高速応答向け。' }
    }[code];
    return { shortTag: copy.shortTag, vendor: 'Anthropic', badge: 'Hk', bg: '#FDE68A', fg: '#1E1F20', desc: copy.desc };
  }

  if (/gpt-?oss/i.test(name)) {
    const copy = {
      'zh-CN': { shortTag: '开源模型', desc: '开放权重 120B 通用大模型，适合多样化编码与跨模型对比验证。' },
      'zh-TW': { shortTag: '開源模型', desc: '開放權重 120B 通用大模型，適合多樣化編碼與跨模型對比驗證。' },
      en: { shortTag: 'Open-Weight', desc: 'Open-weight 120B general model for versatile coding and cross-model comparison.' },
      ja: { shortTag: 'オープンモデル', desc: 'オープンウェイト 120B 汎用モデル。多角的なコード検証や比較に活用可能。' }
    }[code];
    return { shortTag: copy.shortTag, vendor: 'Open-Weight', badge: 'GP', bg: '#A7F3D0', fg: '#1E1F20', desc: copy.desc };
  }

  if (/\bgpt\b/i.test(name)) {
    const copy = {
      'zh-CN': { shortTag: 'OpenAI', desc: 'OpenAI 通用推理与编码模型，适合跨模型交叉验证与复杂问答。' },
      'zh-TW': { shortTag: 'OpenAI', desc: 'OpenAI 通用推理與編碼模型，適合跨模型交叉驗證與複雜問答。' },
      en: { shortTag: 'OpenAI', desc: 'OpenAI general reasoning and coding model for cross-checking complex tasks.' },
      ja: { shortTag: 'OpenAI', desc: 'OpenAI の汎用推論・コーディングモデル。複雑な課題のクロスチェック向け。' }
    }[code];
    return { shortTag: copy.shortTag, vendor: 'OpenAI', badge: 'GP', bg: '#A7F3D0', fg: '#1E1F20', desc: copy.desc };
  }

  const fallback = {
    'zh-CN': { shortTag: '扩展模型', desc: 'Antigravity 提供的扩展外部模型，悬停或点击即可快速切换。' },
    'zh-TW': { shortTag: '擴充模型', desc: 'Antigravity 提供的擴充外部模型，懸停或點擊即可快速切換。' },
    en: { shortTag: 'External', desc: 'External model available in Antigravity. Hover or click to switch.' },
    ja: { shortTag: '拡張モデル', desc: 'Antigravity で利用可能な拡張モデル。ホバーまたはクリックで切替。' }
  }[code];
  return { shortTag: fallback.shortTag, vendor: 'External', badge: '', bg: '', fg: '', desc: fallback.desc };
}
