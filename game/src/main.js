// Emberfall — Survive the Ashen Vale
// main.js — the game loop: state, input, the tick of the clock, and the
// little events (bites, kills, craft) that become sound and toasts.

import { CONFIG, RECIPES, SCORE } from "./config.js";
import { Rng } from "./random.js";
import { createWorld, tickClock, nearestNode, tickRegrow, phaseOf } from "./world.js";
import { createPlayer, movePlayer, tickVitals, gather, eatBerry, hurtPlayer } from "./player.js";
import { tickWolves, swingAxe } from "./creatures.js";
import { craft, tickFires, nearestSpentFire, rekindle } from "./crafting.js";
import { createInput } from "./input.js";
import { render, cameraFor } from "./render.js";
import { sfx, unlockAudio } from "./audio.js";
import { stageShot } from "./shots.js";

export function createGame(canvas, opts = {}) {
  const seed = opts.seed ?? 20261201;

  function freshState() {
    const rng = new Rng(seed);
    const world = createWorld(seed);
    return {
      seed,
      rng,
      world,
      time: 0.22 * CONFIG.dayLength,
      dayT: 0.22, // start late morning, so the first day is kind
      day: 1,
      player: createPlayer(world.spawn),
      wolves: [],
      structures: { campfires: [], shelters: [] },
      particles: [],
      events: [],
      toasts: [],
      spawnTimer: 4,
      gathered: 0,
      kills: 0,
      built: 0,
      score: 0,
      phase: "title",
      prompt: "",
      overAt: 0,
      lastPhase: "day",
    };
  }

  const state = freshState();

  const input = createInput(canvas);
  const viewW = CONFIG.viewWidth;
  const viewH = CONFIG.viewHeight;

  function toast(text, x, y, color) {
    state.toasts.push({ text, x, y, at: state.time, color });
    if (state.toasts.length > 8) state.toasts.shift();
  }

  function startGame() {
    if (state.phase !== "title") return;
    state.phase = "play";
    unlockAudio();
    sfx.dawn();
  }

  function reset() {
    Object.assign(state, freshState());
    state.phase = "play";
  }

  function handleEvents() {
    for (const ev of state.events) {
      if (ev.type === "bite") {
        if (hurtPlayer(state, CONFIG.wolfDamage, ev.wolf.x, ev.wolf.y)) {
          sfx.hurt();
          toast(`-${CONFIG.wolfDamage} HP`, state.player.x, state.player.y - 30, "#ff6b5e");
        }
      } else if (ev.type === "kill") {
        sfx.wolfDie();
        toast("+25  wolf repelled!", ev.x, ev.y - 20, "#ffd166");
      } else if (ev.type === "craft") {
        sfx.craft();
        toast(`${ev.name} built!`, ev.x, ev.y - 30, "#9be15d");
      } else if (ev.type === "fireout") {
        sfx.fireOut();
        toast("A campfire burned out", ev.x, ev.y - 30, "#9ecfff");
      }
    }
    state.events.length = 0;
  }

  function updatePrompt() {
    const p = state.player;
    if (p.hp <= 0) {
      state.prompt = "";
      return;
    }
    const spent = nearestSpentFire(state, p.x, p.y, CONFIG.interactRange);
    if (spent) {
      state.prompt = "E — Rekindle campfire (2 wood)";
      return;
    }
    const node = nearestNode(state.world, p.x, p.y, CONFIG.interactRange);
    if (node) {
      const names = { tree: "Chop pine", rock: "Mine boulder", bush: "Pick berries", fiber: "Cut flax" };
      state.prompt = `E / Click — ${names[node.kind]}`;
      return;
    }
    const wolfNear = state.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < CONFIG.attackRange + 20);
    if (wolfNear) {
      state.prompt = "SPACE / Click — Swing axe!";
      return;
    }
    state.prompt = "";
  }

  function doInteract() {
    const p = state.player;
    const spent = nearestSpentFire(state, p.x, p.y, CONFIG.interactRange);
    if (spent) {
      const r = rekindle(state, spent);
      if (r.ok) toast("Campfire relit", spent.x, spent.y - 30, "#ffd166");
      else toast(r.why, p.x, p.y - 30, "#ff9d5c");
      return;
    }
    const node = nearestNode(state.world, p.x, p.y, CONFIG.interactRange);
    if (node) {
      const res = gather(state, node);
      if (res) {
        sfx.chop();
        const parts = Object.entries(res.drop)
          .map(([k, v]) => `+${v} ${k}`)
          .join("  ");
        toast(parts, res.x, res.y - 24, "#9be15d");
        if (res.depleted) toast("Depleted", res.x, res.y - 46, "#c9c9c9");
      }
      return;
    }
    swingAxe(state);
  }

  function update(dt) {
    if (state.phase === "title") {
      state.time += dt;
      if (input.wasPressed("Enter") || input.mouse.clicked) startGame();
      return;
    }
    if (state.phase === "over") {
      state.time += dt;
      if (input.wasPressed("KeyR")) reset();
      return;
    }

    const newDay = tickClock(state, dt);
    if (newDay) {
      state.score += SCORE.perDay;
      toast(`Day ${state.day} — +${SCORE.perDay} score`, state.player.x, state.player.y - 40, "#ffd166");
      sfx.dawn();
    }
    const phase = phaseOf(state.dayT);
    if (phase === "dusk" && state.lastPhase !== "dusk") {
      toast("Night falls — the wolves are coming", state.player.x, state.player.y - 40, "#9ecfff");
    }
    if (phase === "night" && state.lastPhase !== "night" && state.wolves.length > 0) {
      sfx.howl();
    }
    state.lastPhase = phase;

    movePlayer(state, dt, input.keys);
    tickVitals(state, dt);
    tickWolves(state, dt, state.rng);
    tickFires(state, dt);
    tickRegrow(state.world, dt);
    handleEvents();
    updatePrompt();

    // One-shot keys.
    if (input.wasPressed("KeyE")) doInteract();
    if (input.wasPressed("Space")) {
      // A wolf in range always wins over a node: defend first, gather later.
      const wolfNear = state.wolves.some(
        (w) => Math.hypot(w.x - state.player.x, w.y - state.player.y) < CONFIG.attackRange + 24,
      );
      if (wolfNear) {
        swingAxe(state);
      } else {
        const node = nearestNode(state.world, state.player.x, state.player.y, CONFIG.interactRange);
        if (node) doInteract();
        else swingAxe(state);
      }
    }
    if (input.wasPressed("KeyQ")) {
      const ate = eatBerry(state);
      if (ate) {
        sfx.eat();
        toast(ate.cooked ? "Cooked meal! +40 hunger" : "Ate berries +25 hunger", state.player.x, state.player.y - 30, "#9be15d");
      } else {
        toast("No berries — pick a bush first", state.player.x, state.player.y - 30, "#ff9d5c");
      }
    }
    for (const key of ["Digit1", "Digit2", "Digit3"]) {
      if (input.wasPressed(key)) {
        const recipeKey = { Digit1: "campfire", Digit2: "torch", Digit3: "shelter" }[key];
        const r = craft(state, recipeKey);
        if (!r.ok) toast(r.why, state.player.x, state.player.y - 30, "#ff9d5c");
      }
    }

    // Mouse: click near a node or wolf swings; click elsewhere walks there.
    if (input.mouse.clicked) {
      const cam = cameraFor(state, viewW, viewH);
      const wx = input.mouse.clickX + cam.x;
      const wy = input.mouse.clickY + cam.y;
      const p = state.player;
      const node = nearestNode(state.world, p.x, p.y, CONFIG.interactRange);
      const wolfNear = state.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < CONFIG.attackRange + 24);
      if (wolfNear) {
        swingAxe(state);
      } else if (node) {
        doInteract();
      } else {
        p.clickTarget = { x: wx, y: wy };
      }
    }

    // Death.
    if (state.player.hp <= 0 && state.phase === "play") {
      state.phase = "over";
      state.overAt = state.time;
      sfx.gameOver();
    }
  }

  let last = performance.now();
  let raf = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render(state, canvas.getContext("2d"), viewW, viewH);
    input.endFrame();
    raf = requestAnimationFrame(frame);
  }

  // Screenshot staging (?shot=start|day|night|build) for the dossier.
  const params = new URLSearchParams(location.search);
  const shot = params.get("shot");
  if (shot) {
    stageShot(state, shot);
  } else {
    raf = requestAnimationFrame(frame);
  }

  return {
    state,
    start() {
      if (!raf) raf = requestAnimationFrame(frame);
    },
    renderOnce() {
      render(state, canvas.getContext("2d"), viewW, viewH);
    },
    destroy() {
      cancelAnimationFrame(raf);
      input.destroy();
    },
  };
}
