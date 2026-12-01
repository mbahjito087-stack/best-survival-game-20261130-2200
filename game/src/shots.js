// Emberfall — Survive the Ashen Vale
// shots.js — deterministic staging for the dossier screenshots.
// ?shot=start shows the title screen; day / night / build drop the keeper
// into a lived-in moment of the vale, always from the same seed.

import { CONFIG } from "./config.js";
import { spawnWolf } from "./creatures.js";

export function stageShot(state, shot) {
  const p = state.player;
  const w = state.world;

  if (shot === "start") {
    state.phase = "title";
    state.time = 4;
    return;
  }

  state.phase = "play";
  // A keeper who has already been out gathering.
  p.inv = { wood: 12, stone: 7, berry: 5, fiber: 6, pelt: 1 };
  state.gathered = 9;
  state.score = 148;

  if (shot === "day") {
    state.dayT = 0.28;
    state.time = state.dayT * CONFIG.dayLength;
    state.day = 1;
    // Stand by a pine with a berry bush in frame.
    const tree = w.trees.find((t) => t.hp > 0);
    const bush = w.bushes.find((b) => b.hp > 0);
    if (tree) {
      p.x = tree.x + 70;
      p.y = tree.y + 40;
      tree.hp = 1; // half-chopped, telling the story
    }
    if (bush) {
      bush.x = p.x + 130;
      bush.y = p.y + 60;
    }
    state.prompt = "E / Click — Chop pine";
    return;
  }

  if (shot === "night") {
    state.dayT = 0.72;
    state.time = state.dayT * CONFIG.dayLength;
    state.day = 1;
    p.torch = true;
    p.hp = 82;
    p.hunger = 64;
    state.structures.campfires.push({ x: p.x - 60, y: p.y - 20, lit: true, fuel: 120 });
    state.built = 1;
    state.score = 198;
    const w1 = spawnWolf(state, p.x + 230, p.y + 70);
    w1.state = "chase";
    const w2 = spawnWolf(state, p.x + 330, p.y - 110);
    w2.state = "stalk";
    state.wolves.push(w1, w2);
    state.prompt = "SPACE / Click — Swing axe!";
    return;
  }

  if (shot === "build") {
    state.dayT = 0.32;
    state.time = state.dayT * CONFIG.dayLength;
    state.day = 2;
    state.score = 412;
    state.gathered = 21;
    state.built = 3;
    p.x = w.spawn.x + 40;
    p.y = w.spawn.y + 30;
    state.structures.campfires.push({ x: p.x - 70, y: p.y - 30, lit: true, fuel: 140 });
    state.structures.shelters.push({ x: p.x + 90, y: p.y - 60 });
    p.hp = 96;
    p.hunger = 88;
    state.prompt = "";
    return;
  }
}
