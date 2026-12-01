// Emberfall — Survive the Ashen Vale
// world.js — the vale itself: seeded terrain, resource nodes, the day and
// night cycle, and the weather that drifts over it.

import { CONFIG } from "./config.js";
import { Rng } from "./random.js";

// Day phases by dayT (0..1 across one day). Night is when the wolves hunt.
export function phaseOf(dayT) {
  if (dayT < 0.06) return "dawn";
  if (dayT < 0.45) return "day";
  if (dayT < 0.55) return "dusk";
  if (dayT < 0.95) return "night";
  return "dawn";
}

export function isNight(dayT) {
  return phaseOf(dayT) === "night";
}

// 0 = pitch dark, 1 = full daylight. Smooth at the edges of the night.
export function daylight(dayT) {
  const p = phaseOf(dayT);
  if (p === "day") return 1;
  if (p === "night") return 0.12;
  if (p === "dawn") {
    const t = dayT < 0.06 ? dayT / 0.06 : (dayT - 0.95) / 0.05;
    return 0.12 + 0.88 * smooth(t);
  }
  const t = (dayT - 0.45) / 0.1;
  return 1 - 0.88 * smooth(t);
}

function smooth(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function scatter(rng, count, margin, avoid) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard < count * 40) {
    guard++;
    const x = rng.range(margin, CONFIG.worldWidth - margin);
    const y = rng.range(margin, CONFIG.worldHeight - margin);
    if (avoid && avoid.some((a) => Math.hypot(x - a.x, y - a.y) < a.r)) continue;
    if (pts.some((p) => Math.hypot(x - p.x, y - p.y) < 46)) continue;
    pts.push({ x, y });
  }
  return pts;
}

export function createWorld(seed) {
  const rng = new Rng(seed);
  const cx = CONFIG.worldWidth / 2;
  const cy = CONFIG.worldHeight / 2;
  const spawnClear = [{ x: cx, y: cy, r: 180 }];

  const waters = scatter(rng, CONFIG.waterCount, 220, spawnClear).map((p) => ({
    ...p,
    r: rng.range(90, 150),
  }));
  const farFromWater = (p) => !waters.some((w) => Math.hypot(p.x - w.x, p.y - w.y) < w.r + 70);

  const trees = scatter(rng, CONFIG.treeCount, 70, spawnClear)
    .filter(farFromWater)
    .map((p) => ({ ...p, hp: 3, maxHp: 3, kind: rng.pick(["pine", "pine", "birch"]), sway: rng.float() * 6.28 }));
  const rocks = scatter(rng, CONFIG.rockCount, 70, spawnClear)
    .filter(farFromWater)
    .map((p) => ({ ...p, hp: 4, maxHp: 4, size: rng.range(16, 30) }));
  const bushes = scatter(rng, CONFIG.bushCount, 70, spawnClear)
    .filter(farFromWater)
    .map((p) => ({ ...p, hp: 2, maxHp: 2, regrow: 0 }));
  const fibers = scatter(rng, CONFIG.fiberCount, 70, spawnClear)
    .filter(farFromWater)
    .map((p) => ({ ...p, hp: 1, maxHp: 1, sway: rng.float() * 6.28 }));

  // Flower meadows and grass tufts are dressing, placed once and never moved.
  const flowers = scatter(rng, 60, 60, []).map((p) => ({
    ...p,
    color: rng.pick(["#e8a0bf", "#f2d16b", "#c9a7f5", "#f5f5f5"]),
  }));
  const tufts = scatter(rng, 140, 40, []).map((p) => ({ ...p, a: rng.float() * 6.28 }));

  return {
    seed,
    trees,
    rocks,
    bushes,
    fibers,
    waters,
    flowers,
    tufts,
    spawn: { x: cx, y: cy },
    // Weather: drifting cloud shadows and falling ash.
    clouds: Array.from({ length: 6 }, (_, i) => ({
      x: rng.range(0, CONFIG.worldWidth),
      y: rng.range(0, CONFIG.worldHeight),
      r: rng.range(180, 320),
      speed: rng.range(6, 14),
      seed: i * 1.7,
    })),
    ash: Array.from({ length: 70 }, () => ({
      x: rng.range(0, CONFIG.worldWidth),
      y: rng.range(0, CONFIG.worldHeight),
      s: rng.range(1, 2.6),
      v: rng.range(8, 26),
      drift: rng.range(-8, 8),
    })),
  };
}

// Advance the clock. Returns true when a new day dawns.
export function tickClock(state, dt) {
  const before = state.day;
  state.time += dt;
  state.dayT = (state.time / CONFIG.dayLength) % 1;
  state.day = 1 + Math.floor(state.time / CONFIG.dayLength);
  return state.day !== before;
}

// Nearest gatherable node of any kind within range of a point.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  const consider = (list, kind) => {
    for (const n of list) {
      if (n.hp <= 0) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) {
        bestD = d;
        best = { node: n, kind, dist: d };
      }
    }
  };
  consider(world.trees, "tree");
  consider(world.rocks, "rock");
  consider(world.bushes, "bush");
  consider(world.fibers, "fiber");
  return best;
}

// Regrow berries on bushes whose timer has run out.
export function tickRegrow(world, dt) {
  for (const b of world.bushes) {
    if (b.hp <= 0 && b.regrow > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.hp = b.maxHp;
    }
  }
}

// Is a point inside water (slow ground, cannot build there)?
export function inWater(world, x, y) {
  return world.waters.some((w) => Math.hypot(x - w.x, y - w.y) < w.r);
}
