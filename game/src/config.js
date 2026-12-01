// EMBERHOLLOW — all tunable numbers in one place.
// The game is Wren, keeper of the last lantern in Emberhollow valley.
// Days are for gathering and building; nights are for holding the dark
// back with firelight. One run lasts as many days as Wren survives.
export const CFG = {
  // World and view
  worldW: 2400,
  worldH: 1400,
  viewW: 1280,
  viewH: 720,

  // Day cycle (seconds): day, dusk, night, dawn.
  cycle: { day: 75, dusk: 15, night: 45, dawn: 15 },

  // Player
  playerSpeed: 175,
  playerRadius: 18,
  maxHp: 100,
  maxHunger: 100,
  hungerDrainPerSec: 0.42, // day rate; night multiplies by hungerNightMult
  hungerNightMult: 1.6,
  hungerEmptyHpPerSec: 2.5,
  hpRegenPerSec: 1.6, // only while hunger > 60 and it is day
  hurtCooldown: 0.7, // seconds of invulnerability after a hit

  // Gathering
  gatherRange: 100, // how close Wren must stand to gather
  gatherTime: 0.9, // seconds of work per yield
  treeHits: 3, // chops before a tree falls
  rockHits: 3,
  bushBerries: 3,
  bushRegrowSec: 30, // one berry regrows per this many seconds
  treeRegrowSec: 45, // a fallen tree regrows elsewhere after this long
  grassRegrowSec: 20,

  // Combat
  swingRange: 78,
  swingArc: 1.9, // radians of the swing arc
  swingTime: 0.28, // seconds a swing lasts
  swingCooldown: 0.38,
  spearDamage: 2,
  handDamage: 1,
  wolfHp: 5,
  wolfSpeed: 132,
  wolfBite: 9,
  wolfBiteCooldown: 1.2,
  wolfFleeHp: 2, // a wolf this hurt turns and runs
  wispHp: 1,
  wispSpeed: 46,
  wispDrainPerSec: 2, // fire fuel a wisp drinks per second, up close

  // Fire and light
  fireMaxFuel: 100,
  fireDrainPerSec: 0.2, // base drain; rain doubles it
  fireFuelPerWood: 30, // fuel gained per wood fed with F
  fireRelightWood: 2, // wood to relight a dead fire
  fireRelightFuel: 40,
  fireLightRadius: 235,
  torchLightRadius: 150,
  lanternLightRadius: 120,

  // Crafting costs
  cost: {
    campfire: { wood: 5, stone: 2 },
    torch: { wood: 2, fiber: 1 },
    palisade: { wood: 4 },
    spear: { wood: 2, stone: 1 },
    cook: { berry: 1 },
  },
  cookTime: 2.0, // seconds at a lit fire to cook one berry

  // Food
  berryHunger: 15,
  foodHunger: 40,
  foodHeal: 10,

  // Spawning (per night)
  wolvesPerNight: [2, 3, 4], // day 1 -> 2, day 2 -> 3, day 3+ -> 4
  wispsPerNight: [1, 1, 2],
  treeCount: 14,
  rockCount: 9,
  bushCount: 8,
  grassCount: 12,

  // World layout: the fire starts here, Wren beside it.
  fireStart: { x: 1200, y: 700 },
  playerStart: { x: 1140, y: 760 },
};

// Phase order and lengths, derived from CFG.cycle.
export const PHASES = [
  { name: 'day', secs: CFG.cycle.day },
  { name: 'dusk', secs: CFG.cycle.dusk },
  { name: 'night', secs: CFG.cycle.night },
  { name: 'dawn', secs: CFG.cycle.dawn },
];

export const PHASE_LABEL = {
  day: 'Siang',
  dusk: 'Senja',
  night: 'Malam',
  dawn: 'Fajar',
};
