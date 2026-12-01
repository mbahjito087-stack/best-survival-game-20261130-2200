// Emberfall — Survive the Ashen Vale
// crafting.js — what the keeper builds from what they gather: a campfire
// for light and warmth, a torch to carry, a shelter to mend wounds.

import { CONFIG, RECIPES, SCORE } from "./config.js";
import { hasCost, payCost, addItem } from "./player.js";
import { inWater } from "./world.js";

// Try to build a structure. Returns {ok, why} — why names the blocker.
export function craft(state, key) {
  const p = state.player;
  const recipe = RECIPES[key];
  if (!recipe) return { ok: false, why: "no such craft" };
  if (p.hp <= 0) return { ok: false, why: "you are down" };

  if (key === "torch") {
    if (p.torch) return { ok: false, why: "already carrying a torch" };
    if (!hasCost(p, recipe.cost)) return { ok: false, why: "not enough wood and fiber" };
    payCost(p, recipe.cost);
    p.torch = true;
    state.built += 1;
    state.score += SCORE.perBuild;
    state.events.push({ type: "craft", name: "Torch", x: p.x, y: p.y });
    return { ok: true, name: "Torch" };
  }

  if (inWater(state.world, p.x, p.y)) {
    return { ok: false, why: "too wet here — build on dry ground" };
  }
  if (!hasCost(p, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([k, v]) => (p.inv[k] || 0) < v)
      .map(([k, v]) => `${v - (p.inv[k] || 0)} ${k}`)
      .join(", ");
    return { ok: false, why: `need ${missing}` };
  }
  payCost(p, recipe.cost);
  if (key === "campfire") {
    state.structures.campfires.push({ x: p.x, y: p.y - 30, lit: true, fuel: CONFIG.campfireFuelSeconds });
  } else if (key === "shelter") {
    state.structures.shelters.push({ x: p.x, y: p.y - 40 });
  }
  state.built += 1;
  state.score += SCORE.perBuild;
  state.events.push({ type: "craft", name: recipe.name, x: p.x, y: p.y });
  return { ok: true, name: recipe.name };
}

// Rekindle a burnt-out campfire with two wood.
export function rekindle(state, fire) {
  const p = state.player;
  if (fire.lit) return { ok: false, why: "already burning" };
  if ((p.inv.wood || 0) < 2) return { ok: false, why: "need 2 wood" };
  p.inv.wood -= 2;
  fire.lit = true;
  fire.fuel = CONFIG.campfireFuelSeconds;
  state.events.push({ type: "craft", name: "Campfire relit", x: fire.x, y: fire.y });
  return { ok: true, name: "Campfire relit" };
}

// Campfires burn down; a spent one goes dark until rekindled.
export function tickFires(state, dt) {
  for (const f of state.structures.campfires) {
    if (!f.lit) continue;
    f.fuel -= dt;
    if (f.fuel <= 0) {
      f.lit = false;
      f.fuel = 0;
      state.events.push({ type: "fireout", x: f.x, y: f.y });
    }
  }
}

// The nearest unlit campfire in reach, for the rekindle prompt.
export function nearestSpentFire(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const f of state.structures.campfires) {
    if (f.lit) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

export function recipeList() {
  return Object.entries(RECIPES).map(([key, r]) => ({ key, ...r }));
}
