import { arithmetic } from './arithmetic'
import { notes } from './explanations'
import { topics } from '@ff/shared'
// Each row pairs an unambiguous prompt with its answer. Distractors come
// from a different row of the same subject and are sampled without replacement.
const facts = [
  [
    'Which name matches this clue?',
    'Instrument with 88 keys in its standard modern form|Piano;Device that indicates magnetic north|Compass;Shape with eight sides|Octagon;Animal on the WWF logo|Giant panda;Metal represented by Au|Gold;Currency of Japan|Yen;Painter of the Mona Lisa|Leonardo da Vinci;First month of the Gregorian calendar|January;Author of Hamlet|William Shakespeare;Planet known for its Great Red Spot|Jupiter;Language most widely spoken in Brazil|Portuguese;Device for measuring temperature|Thermometer;Instrument for measuring air pressure|Barometer;Primary ingredient of guacamole|Avocado;Largest living land animal|African bush elephant;Smallest prime number|Two;Main ingredient of hummus|Chickpea;Fastest land animal over short distances|Cheetah;Earth’s natural satellite|Moon;Gas absorbed by plants in photosynthesis|Carbon dioxide',
  ],
  [
    'Which scientific term matches the definition?',
    'SI unit of force|Newton;SI unit of energy|Joule;SI unit of power|Watt;SI unit of frequency|Hertz;SI unit of electric current|Ampere;Negatively charged subatomic particle in an atom|Electron;Positively charged particle in an atomic nucleus|Proton;Neutral particle in an atomic nucleus|Neutron;Gas forming most of Earth’s atmosphere|Nitrogen;Lightest element|Hydrogen;Element with atomic number 8|Oxygen;Element represented by Na|Sodium;Element represented by K|Potassium;Process that converts liquid to gas at the surface|Evaporation;Direct change from solid to gas|Sublimation;Light absorption pigment in green leaves|Chlorophyll;Organelle that carries out photosynthesis|Chloroplast;Force holding planets in orbit|Gravity;Change in direction of light when entering a new medium at an angle|Refraction;Biological catalyst typically made of protein|Enzyme',
  ],
  [
    'Which computing term fits?',
    'Linear structure with last-in first-out access|Stack;Linear structure with first-in first-out access|Queue;Structure storing key-value pairs using a hash function|Hash table;Hierarchical structure with a root and children|Tree;Structure of vertices linked by edges|Graph;Search that halves a sorted range|Binary search;Graph traversal using a FIFO queue|Breadth-first search;Traversal that explores one branch before backtracking|Depth-first search;Standard markup language for web pages|HTML;Language used for styling web pages|CSS;Relational database query language|SQL;Web protocol with methods like GET and POST|HTTP;System resolving domain names to IP addresses|DNS;Reliable ordered transport protocol over IP|TCP;Connectionless datagram transport protocol over IP|UDP;Volatile main memory in a typical PC|RAM;Processor that executes general-purpose instructions|CPU;Processing unit specialized in graphics|GPU;Smallest binary information unit|Bit;Group of eight bits|Octet',
  ],
  [
    'What is the value?',
    '7 × 8|56;12 squared|144;9 × 9|81;2 raised to the power 10|1024;Sum of angles of a Euclidean triangle in degrees|180;Number of faces on a cube|6;Number of edges on a cube|12;Square root of 625 (positive)|25;Greatest common divisor of 18 and 27|9;Least common multiple of 8 and 12|24;Number of primes below 10|4;Half of 90|45;5 factorial|120;10 percent of 300|30;Sum of integers 1 through 10|55;3 cubed|27;11 squared|121;Perimeter of a square of side 8|32;Degrees in one full turn|360;2 raised to the power 6|64',
  ],
  [
    'Which capital belongs to this country?',
    'India|New Delhi;Japan|Tokyo;France|Paris;Germany|Berlin;Italy|Rome;Spain|Madrid;Australia|Canberra;Canada|Ottawa;Brazil|Brasília;Egypt|Cairo;Nepal|Kathmandu;Kenya|Nairobi;Norway|Oslo;Sweden|Stockholm;Finland|Helsinki;Thailand|Bangkok;Argentina|Buenos Aires;Portugal|Lisbon;Poland|Warsaw;New Zealand|Wellington',
  ],
  [
    'Which sport is described?',
    'Six players per side on court and a three-touch team limit in the indoor game|Volleyball;A shuttlecock and a racket|Badminton;A wicket made of three stumps|Cricket;Free throws worth one point and field goals worth two or three|Basketball;The FIFA World Cup|Association football;A puck on a rink|Ice hockey;Love, deuce and a grass major at Wimbledon|Tennis;Birdies, eagles and putting greens|Golf;A pommel horse and parallel bars|Artistic gymnastics;Foil, épée and sabre|Fencing;A pool, goals and teams of seven in the water|Water polo;A yellow jersey at the Tour de France|Road cycling;A marathon after swimming and cycling in a full Ironman|Triathlon;A diamond with four bases and nine regulation innings|Baseball;A knockout inside a roped ring with gloved punches only|Boxing;A bow and arrows aimed at targets|Archery;A try worth five points and 15 players per side|Rugby union;A white cue ball and 15 red balls at the start|Snooker;A small perforated plastic ball and paddles on a court with a kitchen|Pickleball;A table divided by a net and a 40 mm ball|Table tennis',
  ],
  [
    'In which year did this event occur?',
    'First human Moon landing|1969;Fall of the Berlin Wall|1989;India became independent|1947;World War II ended|1945;World War I began|1914;US Declaration of Independence adopted|1776;French Revolution began|1789;Magna Carta first sealed|1215;Battle of Hastings|1066;First modern Olympic Games in Athens|1896;First powered flight by the Wright brothers|1903;Titanic sank|1912;First human spaceflight|1961;Sputnik 1 launched|1957;India became a republic|1950;First confirmed successful ascent of Mount Everest|1953;Nelson Mandela became South African president|1994;First FIFA World Cup|1930;Chernobyl nuclear accident|1986;End of World War I fighting on the Western Front|1918',
  ],
  [
    'Who directed this film?',
    'Jurassic Park|Steven Spielberg;Titanic (1997)|James Cameron;Inception|Christopher Nolan;The Godfather|Francis Ford Coppola;Spirited Away|Hayao Miyazaki;Psycho (1960)|Alfred Hitchcock;2001: A Space Odyssey|Stanley Kubrick;Pulp Fiction|Quentin Tarantino;The Grand Budapest Hotel|Wes Anderson;Parasite (2019)|Bong Joon Ho;Barbie (2023)|Greta Gerwig;The Fellowship of the Ring|Peter Jackson;Gladiator (2000)|Ridley Scott;Dune (2021)|Denis Villeneuve;Seven Samurai|Akira Kurosawa;Pather Panchali|Satyajit Ray;Lagaan|Ashutosh Gowariker;RRR|S. S. Rajamouli;3 Idiots|Rajkumar Hirani;The Lion King (2019)|Jon Favreau',
  ],
]
export const bank = facts.map(([prompt, text], i) => ({
  topic: topics[i],
  prompt,
  rows: text.split(';').map((pair, j) => [...pair.split('|'), notes[i][j]]),
}))
export function validateBank() {
  if (bank.length !== topics.length) throw Error('Missing category')
  for (const { rows, topic } of [
    ...bank,
    ...arithmetic.map((rows) => ({ rows, topic: topics[3] })),
  ])
    if (
      rows.length < 20 ||
      rows.some((r) => r.length !== 3 || !r[2] || !r[0] || !r[1]) ||
      [0, 1].some((k) => new Set(rows.map((r) => r[k])).size !== rows.length)
    )
      throw Error('Invalid question set ' + topic)
  return bank.reduce((a, b) => a + b.rows.length, 0) + arithmetic.flat().length
}
