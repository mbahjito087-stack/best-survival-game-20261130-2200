// Emberfall — Survive the Ashen Vale
// creatures.js — the shadow wolves that hunt when the sun goes down.
// They smell the keeper from afar, close in, and shy away from firelight.

import { CONFIG, SCORE } from "./config.js";
import { isNight } from "./world.js";
import { nearestFire } from "./player.js";

export function spawnWolf(state, x, y) {
  return {
    x,
    y,
    hp: CONFIG.wolfHp,
    maxHp: CONFIG.wolfHp,
    state: "stalk", // stalk -> chase -> attack -> flee
    attackCd: 0,
    howlCd: 2 + Math.random() * 4,
    phase: Math.random() * 6.28,
    flash: 0,
  };
}

// How many wolves the night may hold, by day number. Day one already
// brings a pair: the first night must be a threat, not a stroll.
function wolfCap(day) {
  const table = CONFIG.wolvesPerDay;
  return table[Math.min(day, table.length - 1)] ?? table[table.length - 1];
}

export function tickWolves(state, dt, rng) {
  const night = isNight(state.dayT);
  const cap = wolfCap(state.day);

  // At dusk the pack gathers at the edge of the vale.
  if (night && state.wolves.length < cap && state.spawnTimer <= 0) {
    state.spawnTimer = 6;
    const angle = rng.float() * Math.PI * 2;
    const cx = state.player.x + Math.cos(angle) * 620;
    const cy = state.player.y + Math.sin(angle) * 620;
    const x = Math.max(40, Math.min(CONFIG.worldWidth - 40, cx));
    const y = Math.max(40, Math.min(CONFIG.worldHeight - 40, cy));
    state.wolves.push(spawnWolf(state, x, y));
  }
  if (state.spawnTimer > 0) state.spawnTimer -= dt;

  // Dawn burns the pack away: the survivors melt into the treeline.
  if (!night) {
    for (const w of state.wolves) w.state = "flee";
  }

  const p = state.player;
  for (const w of state.wolves) {
    if (w.attackCd > 0) w.attackCd -= dt;
    if (w.flash > 0) w.flash -= dt;
    if (w.howlCd > 0) w.howlCd -= dt;
    w.phase += dt * 6;

    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const fire = nearestFire(state, w.x, w.y, CONFIG.wolfFleeFireRadius);
    if (fire) {
      w.state = "flee";
    } else if (w.state === "flee" && night && d < CONFIG.wolfSight) {
      w.state = "chase";
    } else if (w.state !== "flee" && d < CONFIG.wolfSight) {
      w.state = "chase";
    } else if (w.state !== "flee") {
      w.state = "stalk";
    }

    let speed = 0;
    if (w.state === "chase") speed = CONFIG.wolfSpeed;
    else if (w.state === "stalk") speed = 55;
    else if (w.state === "flee") speed = 260;

    if (speed > 0 && p.hp > 0) {
      let tx = p.x;
      let ty = p.y;
      if (w.state === "flee") {
        // Run away from the keeper, toward the nearest edge.
        const ex = w.x < CONFIG.worldWidth / 2 ? 0 : CONFIG.worldWidth;
        const ey = w.y < CONFIG.worldHeight / 2 ? 0 : CONFIG.worldHeight;
        tx = ex;
        ty = ey;
      }
      const dd = Math.hypot(tx - w.x, ty - w.y) || 1;
      w.x += ((tx - w.x) / dd) * speed * dt;
      w.y += ((ty - w.y) / dd) * speed * dt;
    }

    // Bite when close enough.
    if (w.state === "chase" && d < 34 && w.attackCd <= 0 && p.hp > 0) {
      w.attackCd = CONFIG.wolfAttackCooldown;
      state.events.push({ type: "bite", wolf: w });
    }
  }

  // Remove wolves that fled far off the map or died elsewhere.
  state.wolves = state.wolves.filter((w) => {
    if (w.hp <= 0) return false;
    if (w.state === "flee") {
      const margin = 60;
      return (
        w.x > -margin &&
        w.x < CONFIG.worldWidth + margin &&
        w.y > -margin &&
        w.y < CONFIG.worldHeight + margin
      );
    }
    return true;
  });
}

// The keeper's axe swing: hurt every wolf inside the arc.
export function swingAxe(state) {
  const p = state.player;
  if (p.attackCd > 0 || p.hp <= 0) return [];
  p.attackCd = CONFIG.attackCooldown;
  p.attackAnim = 0.28;
  const hits = [];
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > CONFIG.attackRange + 14) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    const facing = p.facing >= 0 ? 0 : Math.PI;
    let diff = Math.abs(ang - facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > CONFIG.attackArc) continue;
    w.hp -= CONFIG.attackDamage;
    w.flash = 0.18;
    const kd = Math.hypot(w.x - p.x, w.y - p.y) || 1;
    w.x += ((w.x - p.x) / kd) * 30;
    w.y += ((w.y - p.y) / kd) * 30;
    hits.push(w);
    if (w.hp <= 0) {
      state.kills += 1;
      state.score += SCORE.perKill;
      p.inv.pelt = (p.inv.pelt || 0) + 1;
      state.score += SCORE.perPelt;
      state.events.push({ type: "kill", x: w.x, y: w.y });
    }
  }
  return hits;
}
