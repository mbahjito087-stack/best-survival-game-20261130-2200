// Emberfall — Survive the Ashen Vale
// config.js — every tunable number of the game in one place.

export const CONFIG = {
  worldWidth: 2400,
  worldHeight: 1600,
  viewWidth: 1280,
  viewHeight: 720,

  // One full day (dawn -> day -> dusk -> night -> dawn) in seconds.
  dayLength: 90,

  playerSpeed: 210,
  playerSprint: 320,
  playerRadius: 18,
  playerMaxHp: 100,
  playerMaxHunger: 100,

  // Hunger drains 100 points over this many seconds of walking.
  hungerDrainSeconds: 260,
  sprintHungerMult: 2.2,
  starveHpPerSecond: 3,

  // Night cold: health lost per second with no fire or torch nearby.
  coldHpPerSecond: 2,
  coldGraceSeconds: 6,

  // Shelter heals this much per second while standing near it.
  shelterHealPerSecond: 2.5,

  interactRange: 90,
  attackRange: 78,
  attackDamage: 25,
  attackCooldown: 0.45,
  attackArc: 1.9,

  wolfHp: 50,
  wolfSpeed: 165,
  wolfDamage: 8,
  wolfAttackCooldown: 1.0,
  wolfSight: 520,
  wolfFleeFireRadius: 210,

  campfireLightRadius: 280,
  campfireFuelSeconds: 150,
  torchLightRadius: 190,

  // How many wolves may hunt at once, by day number.
  wolvesPerDay: [0, 2, 3, 4, 5, 6, 7, 8],

  // World dressing counts (seeded, so every run with one seed matches).
  treeCount: 46,
  rockCount: 26,
  bushCount: 22,
  fiberCount: 26,
  waterCount: 3,
};

// Crafting recipes: what each structure costs and what it does.
export const RECIPES = {
  campfire: {
    key: "1",
    name: "Campfire",
    cost: { wood: 5, stone: 3 },
    blurb: "Light, warmth and safety. Wolves keep their distance.",
  },
  torch: {
    key: "2",
    name: "Torch",
    cost: { wood: 2, fiber: 1 },
    blurb: "Carry the light with you. Pushes the dark back.",
  },
  shelter: {
    key: "3",
    name: "Shelter",
    cost: { wood: 8, fiber: 4 },
    blurb: "A lean-to of boughs. Stand near it to mend your wounds.",
  },
};

// Resource nodes: hit points and what they drop.
export const NODE = {
  tree: { hp: 3, drop: { wood: 2 }, name: "Pine" },
  rock: { hp: 4, drop: { stone: 2 }, name: "Boulder" },
  bush: { hp: 2, drop: { berry: 3 }, name: "Berry bush", regrowSeconds: 45 },
  fiber: { hp: 1, drop: { fiber: 2 }, name: "Flax" },
};

// Points behind the score the HUD shows.
export const SCORE = {
  perDay: 100,
  perGather: 2,
  perKill: 25,
  perBuild: 50,
  perPelt: 10,
};
