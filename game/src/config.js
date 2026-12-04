// Veyl Reach — A Starfall Survey
// config.js — world constants, site roster, tuning. No external assets.

export const WORLD = {
  width: 6400,
  height: 4400,
  star: { x: 3200, y: 2200, r: 150 },
  missionSeconds: 12 * 60,
  scanSeconds: 4,
  scanRingPad: 70,
  dockRadius: 90,
  dockSpeed: 26,
  autoBrakeRadius: 220,
  station: { x: 3200, y: 1330, r: 46 },
  shipStart: { x: 3200, y: 1800, angle: -Math.PI / 2 },
  asteroidBelt: { inner: 2050, outer: 2280, count: 110 },
};

// angle in radians around the star, orbit radius in world units.
export const SITES = [
  { id: "cindral",  name: "Cindral",  kind: "planet",  orbit: 520,  angle: -0.6,  radius: 52, he3: 14, color: "#c97b4a", desc: "Rocky world, rust-red canyons and iron dunes." },
  { id: "mirell",   name: "Mirell",   kind: "planet",  orbit: 830,  angle: 1.9,   radius: 58, he3: 18, color: "#3fa7c9", desc: "Ocean world, shallow teal seas under thin cloud." },
  { id: "tarsis",   name: "Tarsis",   kind: "planet",  orbit: 1120, angle: 3.6,   radius: 46, he3: 12, color: "#d8b25e", desc: "Desert world, dune seas and buried ruins." },
  { id: "veyl",     name: "Veyl Prime", kind: "planet", orbit: 1480, angle: 5.1, radius: 66, he3: 22, color: "#8f7fd6", desc: "Ringed jewel of the Reach, banded violet storms.", ringed: true },
  { id: "kessho",   name: "Kessho",   kind: "planet",  orbit: 1880, angle: 0.7,   radius: 60, he3: 16, color: "#bfe6f2", desc: "Ice world, frozen methane lakes and pale glare." },
  { id: "nimbara",  name: "Nimbara",  kind: "planet",  orbit: 2320, angle: 2.6,   radius: 88, he3: 26, color: "#e08a4e", desc: "Gas giant, amber bands and a great storm eye." },
  { id: "ostran",   name: "Ostran",   kind: "planet",  orbit: 2720, angle: 4.6,   radius: 50, he3: 20, color: "#e0523d", desc: "Volcanic world, lava rivers glowing through ash." },
  { id: "hollow",   name: "The Hollow Signal", kind: "anomaly", orbit: 960,  angle: 4.4, radius: 40, he3: 30, color: "#7ef0c1", desc: "A repeating signal from empty space. No source found." },
  { id: "ark",      name: "Derelict Ark", kind: "anomaly", orbit: 1760, angle: 3.1, radius: 44, he3: 34, color: "#e8d27a", desc: "A silent generation ship, dark for three centuries." },
  { id: "crystal",  name: "Crystal Field", kind: "anomaly", orbit: 2520, angle: 1.2, radius: 42, he3: 28, color: "#9fd8ff", desc: "A drifting field of singing resonance crystals." },
];

export const SHIP = {
  radius: 14,
  thrust: 240,        // px/s^2
  boostMult: 1.9,
  turnRate: 3.4,      // rad/s
  brake: 260,
  maxSpeed: 320,
  boostMaxSpeed: 520,
  drag: 0.12,         // per second
  fuelMax: 100,
  fuelBurn: 2.6,      // per second of thrust
  fuelBurnBoost: 5.2,
  hullMax: 100,
};

export const FLARE = {
  firstAt: 150,       // seconds into the mission
  gapMin: 95,
  gapMax: 130,
  warnSeconds: 8,
  duration: 12,
  hullDps: 3.0,       // hull per second in open space
  shadowMult: 2.4,    // planet shadow reach, in planet radii
};

export const ASTEROID = {
  damage: 5,
  bounce: 0.6,
  minR: 6,
  maxR: 26,
};

export const SCAN_REWARD_BONUS = 0; // He-3 is per-site, see SITES[].he3
