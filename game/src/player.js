// Emberfall — Survive the Ashen Vale
// player.js — the ember-keeper: movement, hunger, warmth, the pack on
// their back and everything they gather, craft and eat.

import { CONFIG, NODE, SCORE } from "./config.js";
import { inWater } from "./world.js";

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    facing: 1, // 1 = right, -1 = left
    moving: false,
    sprinting: false,
    hp: CONFIG.playerMaxHp,
    hunger: CONFIG.playerMaxHunger,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, pelt: 0 },
    torch: false,
    attackCd: 0,
    attackAnim: 0,
    gatherCd: 0,
    gatherTarget: null,
    hurtCd: 0,
    coldTime: 0,
    walkPhase: 0,
    // Where a mouse click asked the keeper to walk.
    clickTarget: null,
  };
}

export function addItem(player, item, n) {
  player.inv[item] = (player.inv[item] || 0) + n;
}

export function hasCost(player, cost) {
  return Object.entries(cost).every(([k, v]) => (player.inv[k] || 0) >= v);
}

export function payCost(player, cost) {
  for (const [k, v] of Object.entries(cost)) player.inv[k] -= v;
}

// Move the keeper. Keys is the input state; clickTarget steers by mouse.
export function movePlayer(state, dt, keys) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (keys.left) dx -= 1;
  if (keys.right) dx += 1;
  if (keys.up) dy -= 1;
  if (keys.down) dy += 1;

  if (dx === 0 && dy === 0 && p.clickTarget) {
    const d = Math.hypot(p.clickTarget.x - p.x, p.clickTarget.y - p.y);
    if (d < 12) {
      p.clickTarget = null;
    } else {
      dx = (p.clickTarget.x - p.x) / d;
      dy = (p.clickTarget.y - p.y) / d;
    }
  }

  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (len > 0) {
    dx /= len;
    dy /= len;
    if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
  }

  p.sprinting = !!keys.sprint && p.hunger > 5 && p.moving;
  let speed = p.sprinting ? CONFIG.playerSprint : CONFIG.playerSpeed;
  if (inWater(state.world, p.x, p.y)) speed *= 0.55;

  p.vx = dx * speed;
  p.vy = dy * speed;
  p.x = clamp(p.x + p.vx * dt, 30, CONFIG.worldWidth - 30);
  p.y = clamp(p.y + p.vy * dt, 30, CONFIG.worldHeight - 30);
  if (p.moving) p.walkPhase += dt * (p.sprinting ? 13 : 9);

  if (p.attackCd > 0) p.attackCd -= dt;
  if (p.attackAnim > 0) p.attackAnim -= dt;
  if (p.gatherCd > 0) p.gatherCd -= dt;
  if (p.hurtCd > 0) p.hurtCd -= dt;
}

// Hunger, starvation, cold and shelter healing, once a tick.
export function tickVitals(state, dt) {
  const p = state.player;
  const drain = (100 / CONFIG.hungerDrainSeconds) * (p.sprinting ? CONFIG.sprintHungerMult : 1);
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.hp -= CONFIG.starveHpPerSecond * dt;
  }

  const nearFire = nearestFire(state, p.x, p.y, CONFIG.campfireLightRadius);
  const nearShelter = state.structures.shelters.some(
    (s) => Math.hypot(s.x - p.x, s.y - p.y) < 130,
  );
  if (nearShelter && p.hp > 0) {
    p.hp = Math.min(CONFIG.playerMaxHp, p.hp + CONFIG.shelterHealPerSecond * dt);
  }

  // Night cold bites only when no fire or torch is close.
  const night = state.dayT >= 0.55 && state.dayT < 0.95;
  if (night && !nearFire && !p.torch) {
    p.coldTime += dt;
    if (p.coldTime > CONFIG.coldGraceSeconds) {
      p.hp -= CONFIG.coldHpPerSecond * dt;
    }
  } else {
    p.coldTime = 0;
  }
  p.hp = Math.max(0, p.hp);
}

export function nearestFire(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const f of state.structures.campfires) {
    if (!f.lit) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

// Strike a resource node: one swing, one chunk of loot.
export function gather(state, target) {
  const p = state.player;
  if (p.gatherCd > 0 || !target) return null;
  const { node, kind } = target;
  if (node.hp <= 0) return null;
  p.gatherCd = 0.38;
  p.attackAnim = 0.3;
  p.facing = node.x >= p.x ? 1 : -1;
  node.hp -= 1;
  const drop = NODE[kind].drop;
  for (const [item, n] of Object.entries(drop)) addItem(p, item, n);
  state.gathered += 1;
  state.score += SCORE.perGather;
  if (node.hp <= 0 && kind === "bush") node.regrow = NODE.bush.regrowSeconds;
  return { kind, drop, x: node.x, y: node.y, depleted: node.hp <= 0 };
}

// Eat a berry. Near a lit campfire it is a cooked meal and heals more.
export function eatBerry(state) {
  const p = state.player;
  if ((p.inv.berry || 0) <= 0) return null;
  p.inv.berry -= 1;
  const nearFire = nearestFire(state, p.x, p.y, CONFIG.campfireLightRadius);
  if (nearFire) {
    p.hunger = Math.min(CONFIG.playerMaxHunger, p.hunger + 40);
    p.hp = Math.min(CONFIG.playerMaxHp, p.hp + 10);
    return { cooked: true };
  }
  p.hunger = Math.min(CONFIG.playerMaxHunger, p.hunger + 25);
  p.hp = Math.min(CONFIG.playerMaxHp, p.hp + 5);
  return { cooked: false };
}

export function hurtPlayer(state, amount, fromX, fromY) {
  const p = state.player;
  if (p.hurtCd > 0 || p.hp <= 0) return false;
  p.hp = Math.max(0, p.hp - amount);
  p.hurtCd = 0.6;
  const d = Math.hypot(p.x - fromX, p.y - fromY) || 1;
  p.x = clamp(p.x + ((p.x - fromX) / d) * 26, 30, CONFIG.worldWidth - 30);
  p.y = clamp(p.y + ((p.y - fromY) / d) * 26, 30, CONFIG.worldHeight - 30);
  return true;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
