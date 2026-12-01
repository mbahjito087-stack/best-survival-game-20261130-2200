// Emberfall — Survive the Ashen Vale
// render.js — everything the eye sees: the vale, its creatures and fires,
// the fall of night, and the HUD drawn in the same art as the world.

import { CONFIG, RECIPES } from "./config.js";
import { daylight, phaseOf } from "./world.js";

let darkCanvas = null;
let darkCtx = null;

function ensureDark(w, h) {
  if (!darkCanvas || darkCanvas.width !== w || darkCanvas.height !== h) {
    darkCanvas = document.createElement("canvas");
    darkCanvas.width = w;
    darkCanvas.height = h;
    darkCtx = darkCanvas.getContext("2d");
  }
  return darkCtx;
}

export function cameraFor(state, viewW, viewH) {
  const p = state.player;
  return {
    x: clamp(p.x - viewW / 2, 0, CONFIG.worldWidth - viewW),
    y: clamp(p.y - viewH / 2, 0, CONFIG.worldHeight - viewH),
  };
}

export function render(state, ctx, viewW, viewH) {
  const cam = cameraFor(state, viewW, viewH);
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  drawGround(state, ctx, cam, viewW, viewH);
  drawStructures(state, ctx);
  drawNodes(state, ctx, cam, viewW, viewH);
  drawWolves(state, ctx);
  drawPlayer(state, ctx);
  drawParticles(state, ctx);

  ctx.restore();
  drawLighting(state, ctx, cam, viewW, viewH);
  drawHud(state, ctx, viewW, viewH);
  if (state.phase === "title") drawTitle(state, ctx, viewW, viewH);
  if (state.phase === "over") drawGameOver(state, ctx, viewW, viewH);
}

function drawGround(state, ctx, cam, viewW, viewH) {
  const w = state.world;
  // Grass base with a soft vertical wash.
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.worldHeight);
  g.addColorStop(0, "#5d7a3a");
  g.addColorStop(0.5, "#54703a");
  g.addColorStop(1, "#4a6334");
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - 20, cam.y - 20, viewW + 40, viewH + 40);

  // Mown patches and dirt clearings, fixed by seed.
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  for (let i = 0; i < 40; i++) {
    const x = ((i * 397) % CONFIG.worldWidth) + 60;
    const y = ((i * 251) % CONFIG.worldHeight) + 60;
    ctx.beginPath();
    ctx.ellipse(x, y, 90 + (i % 5) * 22, 55 + (i % 3) * 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Water ponds.
  for (const pond of w.waters) {
    const wg = ctx.createRadialGradient(pond.x, pond.y, pond.r * 0.2, pond.x, pond.y, pond.r);
    wg.addColorStop(0, "#3f7d9e");
    wg.addColorStop(1, "#2c5a78");
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(pond.x, pond.y, pond.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pond.x, pond.y, pond.r * 0.72, 0.4 + state.time * 0.12, 2.4 + state.time * 0.12);
    ctx.stroke();
  }

  // Grass tufts and flowers.
  ctx.strokeStyle = "rgba(30,60,20,0.5)";
  ctx.lineWidth = 1.5;
  for (const t of w.tufts) {
    if (!inView(t, cam, viewW, viewH)) continue;
    ctx.beginPath();
    ctx.moveTo(t.x - 4, t.y);
    ctx.lineTo(t.x - 6, t.y - 9);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + 1, t.y - 11);
    ctx.moveTo(t.x + 4, t.y);
    ctx.lineTo(t.x + 6, t.y - 8);
    ctx.stroke();
  }
  for (const f of w.flowers) {
    if (!inView(f, cam, viewW, viewH)) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f7e14a";
    ctx.beginPath();
    ctx.arc(f.x, f.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNodes(state, ctx, cam, viewW, viewH) {
  const w = state.world;
  const t = state.time;
  for (const tree of w.trees) {
    if (tree.hp <= 0 || !inView(tree, cam, viewW, viewH, 90)) continue;
    const sway = Math.sin(t * 0.9 + tree.sway) * 2;
    ctx.fillStyle = "#5a3d24";
    ctx.fillRect(tree.x - 4, tree.y - 8, 8, 26);
    ctx.fillStyle = tree.kind === "birch" ? "#7fae4e" : "#2f5d2a";
    ctx.beginPath();
    ctx.moveTo(tree.x - 26 + sway, tree.y - 6);
    ctx.lineTo(tree.x + sway, tree.y - 62);
    ctx.lineTo(tree.x + 26 + sway, tree.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = tree.kind === "birch" ? "#6b9c40" : "#274e22";
    ctx.beginPath();
    ctx.moveTo(tree.x - 19 + sway, tree.y - 30);
    ctx.lineTo(tree.x + sway, tree.y - 78);
    ctx.lineTo(tree.x + 19 + sway, tree.y - 30);
    ctx.closePath();
    ctx.fill();
    if (tree.hp < tree.maxHp) drawHpPips(ctx, tree.x, tree.y - 86, tree.hp, tree.maxHp);
  }
  for (const rock of w.rocks) {
    if (rock.hp <= 0 || !inView(rock, cam, viewW, viewH, 60)) continue;
    ctx.fillStyle = "#8a8f96";
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.size, rock.y + rock.size * 0.5);
    ctx.lineTo(rock.x - rock.size * 0.4, rock.y - rock.size);
    ctx.lineTo(rock.x + rock.size * 0.6, rock.y - rock.size * 0.7);
    ctx.lineTo(rock.x + rock.size, rock.y + rock.size * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#a9adb3";
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.size * 0.4, rock.y - rock.size);
    ctx.lineTo(rock.x + rock.size * 0.2, rock.y - rock.size * 0.85);
    ctx.lineTo(rock.x + rock.size * 0.5, rock.y - rock.size * 0.3);
    ctx.closePath();
    ctx.fill();
    if (rock.hp < rock.maxHp) drawHpPips(ctx, rock.x, rock.y - rock.size - 12, rock.hp, rock.maxHp);
  }
  for (const b of w.bushes) {
    if (!inView(b, cam, viewW, viewH, 50)) continue;
    ctx.fillStyle = "#3c6b2f";
    ctx.beginPath();
    ctx.arc(b.x - 10, b.y, 14, 0, Math.PI * 2);
    ctx.arc(b.x + 10, b.y, 14, 0, Math.PI * 2);
    ctx.arc(b.x, b.y - 10, 15, 0, Math.PI * 2);
    ctx.fill();
    if (b.hp > 0) {
      ctx.fillStyle = "#e5484d";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(b.x - 12 + i * 12, b.y - 6 + (i % 2) * 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      drawHpPips(ctx, b.x, b.y - 28, b.hp, b.maxHp);
    }
  }
  for (const f of w.fibers) {
    if (f.hp <= 0 || !inView(f, cam, viewW, viewH, 40)) continue;
    const sway = Math.sin(t * 1.4 + f.sway) * 3;
    ctx.strokeStyle = "#c9b458";
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(f.x + i * 5, f.y);
      ctx.quadraticCurveTo(f.x + i * 5 + sway, f.y - 14, f.x + i * 7 + sway * 1.6, f.y - 24);
      ctx.stroke();
    }
  }
}

function drawHpPips(ctx, x, y, hp, maxHp) {
  for (let i = 0; i < maxHp; i++) {
    ctx.fillStyle = i < hp ? "#ffd166" : "rgba(0,0,0,0.35)";
    ctx.fillRect(x - maxHp * 4 + i * 8, y, 6, 5);
  }
}

function drawStructures(state, ctx) {
  const t = state.time;
  for (const s of state.structures.shelters) {
    ctx.fillStyle = "#7a5a34";
    ctx.beginPath();
    ctx.moveTo(s.x - 42, s.y + 16);
    ctx.lineTo(s.x, s.y - 34);
    ctx.lineTo(s.x + 42, s.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#8f6d40";
    ctx.beginPath();
    ctx.moveTo(s.x - 30, s.y + 16);
    ctx.lineTo(s.x, s.y - 22);
    ctx.lineTo(s.x + 30, s.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3a2a18";
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 16);
    ctx.lineTo(s.x, s.y - 8);
    ctx.lineTo(s.x + 12, s.y + 16);
    ctx.closePath();
    ctx.fill();
  }
  for (const f of state.structures.campfires) {
    ctx.fillStyle = "#6f6f74";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 16, f.y + Math.sin(a) * 8, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#5a3d24";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x - 12, f.y + 4);
    ctx.lineTo(f.x + 12, f.y - 4);
    ctx.moveTo(f.x - 12, f.y - 4);
    ctx.lineTo(f.x + 12, f.y + 4);
    ctx.stroke();
    if (f.lit) {
      const fl = 1 + Math.sin(t * 9 + f.x) * 0.15;
      const grad = ctx.createRadialGradient(f.x, f.y - 10, 2, f.x, f.y - 10, 46);
      grad.addColorStop(0, "rgba(255,214,102,0.9)");
      grad.addColorStop(0.5, "rgba(255,138,0,0.45)");
      grad.addColorStop(1, "rgba(255,138,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 10, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff8a00";
      ctx.beginPath();
      ctx.moveTo(f.x - 11, f.y);
      ctx.quadraticCurveTo(f.x - 6, f.y - 26 * fl, f.x, f.y - 34 * fl);
      ctx.quadraticCurveTo(f.x + 6, f.y - 26 * fl, f.x + 11, f.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(f.x - 6, f.y);
      ctx.quadraticCurveTo(f.x - 3, f.y - 14 * fl, f.x, f.y - 20 * fl);
      ctx.quadraticCurveTo(f.x + 3, f.y - 14 * fl, f.x + 6, f.y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(40,40,40,0.7)";
      ctx.beginPath();
      ctx.arc(f.x, f.y - 4, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(state, ctx) {
  const p = state.player;
  if (p.hp <= 0) {
    // Fallen keeper.
    ctx.fillStyle = "#3a2a18";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 6, 22, 10, 0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : 0;
  const hurt = p.hurtCd > 0.3 ? 0.5 : 0;

  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak (ember orange) and hood.
  ctx.fillStyle = hurt ? "#c96a3a" : "#d96c2c";
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y + 16);
  ctx.quadraticCurveTo(p.x - 15, p.y - 8, p.x, p.y - 12 - bob);
  ctx.quadraticCurveTo(p.x + 15, p.y - 8, p.x + 13, p.y + 16);
  ctx.closePath();
  ctx.fill();
  // Hood.
  ctx.fillStyle = "#b4501f";
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 - bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd9a0";
  ctx.beginPath();
  ctx.arc(p.x + p.facing * 4, p.y - 14 - bob, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Axe, swinging when attacking.
  const swing = p.attackAnim > 0 ? (0.28 - p.attackAnim) / 0.28 : 0;
  const armA = -0.9 + swing * 2.2;
  const ax = p.x + p.facing * 14;
  const ay = p.y - 2 - bob;
  ctx.strokeStyle = "#6b4a2a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax + Math.cos(armA * p.facing) * 18, ay + Math.sin(armA) * 18);
  ctx.stroke();
  ctx.fillStyle = "#c8ccd2";
  ctx.beginPath();
  ctx.arc(ax + Math.cos(armA * p.facing) * 20, ay + Math.sin(armA) * 20, 6, 0, Math.PI * 2);
  ctx.fill();
  // Torch flame in the off hand.
  if (p.torch) {
    ctx.fillStyle = "#ff8a00";
    ctx.beginPath();
    ctx.arc(p.x - p.facing * 14, p.y - 8 - bob + Math.sin(state.time * 9) * 1.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(p.x - p.facing * 14, p.y - 8 - bob, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolves(state, ctx) {
  for (const w of state.wolves) {
    const bob = Math.sin(w.phase) * 2;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 12, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = state.player.x >= w.x ? 1 : -1;
    ctx.fillStyle = w.flash > 0 ? "#8a8f96" : "#3a3f4a";
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + bob, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, tail.
    ctx.beginPath();
    ctx.arc(w.x + dir * 20, w.y - 4 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 14, w.y - 10 + bob);
    ctx.lineTo(w.x + dir * 17, w.y - 20 + bob);
    ctx.lineTo(w.x + dir * 21, w.y - 10 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#3a3f4a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w.x - dir * 20, w.y + bob);
    ctx.lineTo(w.x - dir * 30, w.y - 8 + bob + Math.sin(w.phase * 1.7) * 4);
    ctx.stroke();
    // Glowing eyes.
    ctx.fillStyle = w.state === "chase" ? "#ff5340" : "#ffd166";
    ctx.beginPath();
    ctx.arc(w.x + dir * 23, w.y - 6 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
    // Health bar when hurt.
    if (w.hp < w.maxHp) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(w.x - 18, w.y - 26 + bob, 36, 5);
      ctx.fillStyle = "#e5484d";
      ctx.fillRect(w.x - 18, w.y - 26 + bob, 36 * (w.hp / w.maxHp), 5);
    }
  }
}

function drawParticles(state, ctx) {
  // Embers rising from lit campfires.
  for (const f of state.structures.campfires) {
    if (!f.lit) continue;
    for (let i = 0; i < 3; i++) {
      const seed = (state.time * 40 + i * 47 + f.x) % 60;
      const y = f.y - 10 - seed;
      const x = f.x + Math.sin(seed * 0.3 + i) * 8;
      ctx.fillStyle = `rgba(255,${140 + Math.floor(seed * 2)},40,${1 - seed / 60})`;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Drifting ash across the vale.
  ctx.fillStyle = "rgba(230,220,200,0.5)";
  for (const a of state.world.ash) {
    const y = (a.y + state.time * a.v) % CONFIG.worldHeight;
    const x = (a.x + Math.sin(state.time * 0.4 + a.y) * 10 + a.drift * state.time * 0.1) % CONFIG.worldWidth;
    ctx.fillRect(x, y, a.s, a.s);
  }
  // Toasts (floating pickup / craft text).
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const m of state.toasts) {
    const age = state.time - m.at;
    if (age > 2.2) continue;
    ctx.globalAlpha = age < 1.6 ? 1 : 1 - (age - 1.6) / 0.6;
    ctx.fillStyle = m.color || "#ffd166";
    ctx.fillText(m.text, m.x, m.y - age * 26);
    ctx.globalAlpha = 1;
  }
}

function drawLighting(state, ctx, cam, viewW, viewH) {
  const light = daylight(state.dayT);
  if (light > 0.97) return;
  const dctx = ensureDark(viewW, viewH);
  dctx.clearRect(0, 0, viewW, viewH);
  const darkness = 0.88 * (1 - light);
  dctx.fillStyle = `rgba(8,12,34,${darkness})`;
  dctx.fillRect(0, 0, viewW, viewH);
  // Punch holes of light where fires and torches burn.
  dctx.globalCompositeOperation = "destination-out";
  const hole = (wx, wy, r, strength) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const g = dctx.createRadialGradient(sx, sy, 8, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(sx, sy, r, 0, Math.PI * 2);
    dctx.fill();
  };
  for (const f of state.structures.campfires) {
    if (f.lit) hole(f.x, f.y - 10, CONFIG.campfireLightRadius, 0.96);
  }
  const p = state.player;
  if (p.torch && p.hp > 0) hole(p.x, p.y, CONFIG.torchLightRadius, 0.85);
  hole(p.x, p.y, 90, 0.5);
  dctx.globalCompositeOperation = "source-over";
  ctx.drawImage(darkCanvas, 0, 0);
}

function drawHud(state, ctx, viewW, viewH) {
  const p = state.player;
  const phase = phaseOf(state.dayT);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Top-left: health and hunger.
  bar(ctx, 18, 16, 210, 16, p.hp / CONFIG.playerMaxHp, "#e5484d", "HP");
  bar(ctx, 18, 38, 210, 16, p.hunger / CONFIG.playerMaxHunger, "#f2a541", "HUNGER");
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundRect(ctx, 18, 60, 210, 22, 6);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText(`DAY ${state.day}  ·  ${phase.toUpperCase()}`, 28, 76);

  // Day dial: a small sun/moon arc under the bars.
  const cx = 240;
  const cy = 30;
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, Math.PI, 0);
  ctx.stroke();
  const ang = Math.PI + state.dayT * Math.PI;
  const dot = phase === "night" || phase === "dusk" ? "#dfe6ff" : "#ffd166";
  ctx.fillStyle = dot;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 12, cy - Math.sin(ang) * 12, 4, 0, Math.PI * 2);
  ctx.fill();

  // Top-right: score and counts.
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundRect(ctx, viewW - 218, 16, 200, 52, 6);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText(`SCORE ${state.score}`, viewW - 28, 38);
  ctx.fillStyle = "#fff";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(`Wolves repelled ${state.kills}   ·   Built ${state.built}`, viewW - 28, 58);

  // Bottom: inventory and crafting.
  const items = [
    ["🪵", "wood", "Wood"],
    ["🪨", "stone", "Stone"],
    ["🫐", "berry", "Berries"],
    ["🌾", "fiber", "Fiber"],
    ["🐺", "pelt", "Pelts"],
  ];
  ctx.textAlign = "left";
  let ix = 18;
  for (const [icon, key, label] of items) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    roundRect(ctx, ix, viewH - 52, 96, 36, 6);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(icon, ix + 8, viewH - 27);
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillText(String(p.inv[key] || 0), ix + 34, viewH - 27);
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText(label, ix + 56, viewH - 27);
    ix += 104;
  }
  // Crafting hints.
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundRect(ctx, viewW - 348, viewH - 52, 330, 36, 6);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText("1 Campfire (5🪵 3🪨)   2 Torch (2🪵 1🌾)   3 Shelter (8🪵 4🌾)   Q Eat", viewW - 28, viewH - 29);

  // Context prompt, bottom centre.
  if (state.prompt) {
    ctx.textAlign = "center";
    ctx.font = "bold 15px system-ui, sans-serif";
    const w = ctx.measureText(state.prompt).width + 28;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    roundRect(ctx, viewW / 2 - w / 2, viewH - 96, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.fillText(state.prompt, viewW / 2, viewH - 76);
  }

  // Cold warning.
  if (p.coldTime > CONFIG.coldGraceSeconds && p.hp > 0) {
    ctx.textAlign = "center";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillStyle = "#9ecfff";
    ctx.fillText("❄ FREEZING — find firelight or light a torch", viewW / 2, 108);
  }
  if (p.hunger <= 0 && p.hp > 0) {
    ctx.textAlign = "center";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillStyle = "#ff9d5c";
    ctx.fillText("STARVING — eat berries with Q", viewW / 2, 132);
  }
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  const inner = Math.max(0, Math.min(1, frac));
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * inner, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 7, y + h - 4);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTitle(state, ctx, viewW, viewH) {
  ctx.fillStyle = "rgba(6,10,24,0.62)";
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 64px Georgia, serif";
  ctx.fillText("EMBERFALL", viewW / 2, viewH / 2 - 110);
  ctx.fillStyle = "#fff";
  ctx.font = "italic 24px Georgia, serif";
  ctx.fillText("Survive the Ashen Vale", viewW / 2, viewH / 2 - 70);
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText("Gather wood, stone, berries and flax by day. Raise a fire before dark.", viewW / 2, viewH / 2 - 18);
  ctx.fillText("The shadow wolves hunt at night — and the cold bites without flame.", viewW / 2, viewH / 2 + 8);
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.fillStyle = "#ffd166";
  ctx.fillText("WASD move  ·  Click gather / attack  ·  E gather  ·  Q eat  ·  1/2/3 craft  ·  Shift sprint", viewW / 2, viewH / 2 + 52);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px system-ui, sans-serif";
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText("Press ENTER or click to begin", viewW / 2, viewH / 2 + 100);
  ctx.globalAlpha = 1;
}

function drawGameOver(state, ctx, viewW, viewH) {
  ctx.fillStyle = "rgba(6,8,18,0.72)";
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e5484d";
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText("THE VALE CLAIMS YOU", viewW / 2, viewH / 2 - 90);
  ctx.fillStyle = "#fff";
  ctx.font = "20px system-ui, sans-serif";
  ctx.fillText(`You survived ${state.day - 1} day${state.day - 1 === 1 ? "" : "s"} in the Ashen Vale.`, viewW / 2, viewH / 2 - 40);
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.fillStyle = "#ffd166";
  ctx.fillText(`FINAL SCORE ${state.score}`, viewW / 2, viewH / 2 + 4);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText(
    `Gathered ${state.gathered}  ·  Wolves repelled ${state.kills}  ·  Built ${state.built}  ·  Pelts ${state.player.inv.pelt || 0}`,
    viewW / 2,
    viewH / 2 + 40,
  );
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("Press R to try again", viewW / 2, viewH / 2 + 88);
}

function inView(p, cam, viewW, viewH, pad = 0) {
  return (
    p.x > cam.x - pad &&
    p.x < cam.x + viewW + pad &&
    p.y > cam.y - pad &&
    p.y < cam.y + viewH + pad
  );
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
