// FROSTHOLD — Survive the White Night. Tunables for the whole game.
// One place for every number the balance leans on, so a fix never
// hunts through the update loop.
export const CFG = {
  worldW: 2600,
  worldH: 1900,
  dayLength: 90, // seconds per full day (dawn -> night -> dawn)
  nightStart: 0.55, // fraction of the day when night falls
  nightEnd: 0.95, // fraction when dawn breaks again
  viewW: 1280,
  viewH: 720,

  playerSpeed: 205,
  playerSprint: 295,
  playerRadius: 16,
  staminaMax: 100,
  sprintDrain: 22,
  sprintRegen: 14,
  rollSpeed: 520,
  rollTime: 0.22,
  rollCooldown: 0.9,

  healthMax: 100,
  hungerMax: 100,
  warmthMax: 100,
  hungerDrain: 0.85, // per second
  warmthDrainDay: 0.55,
  warmthDrainNight: 1.5,
  warmthDrainBlizzard: 3.2,
  warmthCoatFactor: 0.45, // fur coat multiplies warmth drain
  warmthFireHeal: 6, // per second near a lit fire
  warmthShelterHeal: 9, // per second inside a shelter
  starveDps: 3.2, // health lost per second at hunger 0
  freezeDps: 4.0, // health lost per second at warmth 0
  fireHeal: 2.5, // health regen per second by a fire while fed + warm

  berryFood: 18,
  fishFood: 15,
  cookedFood: 42,

  wolfSpeed: 132,
  wolfSpeedNight: 148,
  wolfHealth: 3, // spear hits
  wolfDamage: 9,
  wolfAttackCooldown: 1.1,
  wolfFearRadius: 150, // wolves will not cross lit firelight
  wolfSpawnNight: [2, 3, 4, 5], // pack size by night number (cap 5)

  blizzardEveryMin: 38, // seconds between storms (randomised)
  blizzardEveryMax: 60,
  blizzardLengthMin: 10,
  blizzardLengthMax: 16,

  fireFuelMax: 100,
  fireBurnRate: 0.9, // fuel per second
  fireBlizzardBurn: 2.1,
  fireLightRadius: 210,
  torchLightRadius: 120,
  stokeFuel: 40, // fuel added per wood stoked

  gatherRange: 74,
  attackRange: 62,
  attackArc: 1.15, // radians either side of aim
  attackCooldown: 0.42,
  spearRange: 92,
  spearDamage: 2, // wolf hits per spear swing (vs 1 bare)
};

// Crafting recipes: id -> { name, cost, what it does }.
export const RECIPES = {
  fire: {
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    desc: 'Light + warmth. Wolves fear it.',
  },
  shelter: {
    name: 'Snow Shelter',
    cost: { wood: 6, stone: 4 },
    desc: 'Blocks blizzards. Restores warmth.',
  },
  spear: {
    name: 'Spear',
    cost: { wood: 3, stone: 2 },
    desc: 'Longer reach, double damage.',
  },
  torch: {
    name: 'Torch',
    cost: { wood: 1, stone: 1 },
    desc: 'Carried light. Wolves keep away.',
  },
  coat: {
    name: 'Fur Coat',
    cost: { fur: 4 },
    desc: 'Warmth drains less than half.',
  },
};

export const COSTS = {
  fire: { wood: 5, stone: 3 },
  shelter: { wood: 6, stone: 4 },
  spear: { wood: 3, stone: 2 },
  torch: { wood: 1, stone: 1 },
  coat: { fur: 4 },
};
