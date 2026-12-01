// EMBERHOLLOW — game loop, state and the debug hook.
// Wren, keeper of the last lantern in Emberhollow valley. Days are
// for gathering and building; nights are for holding the dark back
// with firelight. Survive day after day; the score is days survived
// plus wolves driven off plus things built.

import { CFG, PHASES } from './config.js';
import { makeRng } from './random.js';
import {
  createWorld,
  updateWorld,
  nearestGatherable,
  gatherTick,
  swingHit,
  collideCircle,
  updateRegrowSec,
  toast,
} from './world.js';
import { createInput, moveVector } from './input.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';
import { render } from './render.js';
import { tryCraft, updateCooking, eatFood, feedFire } from './craft.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

const darkCanvas = document.createElement('canvas');
darkCanvas.width = CFG.viewW;
darkCanvas.height = CFG.viewH;

function createGame(seed) {
  const rng = makeRng(seed);
  const G = {
    seed,
    rng,
    time: 0,
    day: 1,
    phaseIdx: 0,
    phase: 'day',
    phaseT: 0,
    mode: 'title',
    muted: false,
    raining: false,
    cam: { x: 560, y: 330 },
    regrowSecT: 0,
    firePit: { x: CFG.fireStart.x, y: CFG.fireStart.y },
    fire: null, // cold pit until Wren builds the fire (craft key 1)
    player: {
      x: CFG.playerStart.x,
      y: CFG.playerStart.y,
      hp: CFG.maxHp,
      hunger: CFG.maxHunger,
      face: -Math.PI / 2,
      spear: false,
      inv: { wood: 2, stone: 1, berry: 0, fiber: 0, ember: 0, food: 0 },
      swingT: 0,
      swingCd: 0,
      gatherT: 0,
      gatherTarget: null,
      hurtT: 0,
      cooking: 0,
      moving: false,
    },
    world: createWorld(rng),
    toasts: [],
    score: { days: 0, wolves: 0, crafted: 0 },
    darkCanvas,
    darkCtx: darkCanvas.getContext('2d'),
    shot: null,
  };
  return G;
}

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam ? parseInt(seedParam, 10) || 1 : (Date.now() % 2147483647);
let G = createGame(seed);
G.shot = params.get('shot');

// ---- debug / play-test hook (used by the dev play-test only) ---------------
window.__ember = {
  state() {
    return {
      mode: G.mode,
      day: G.day,
      phase: G.phase,
      hp: Math.round(G.player.hp),
      hunger: Math.round(G.player.hunger),
      inv: { ...G.player.inv },
      spear: G.player.spear,
      wolves: G.world.wolves.length,
      wisps: G.world.wisps.length,
      fire: G.fire ? { fuel: Math.round(G.fire.fuel), lit: G.fire.lit } : null,
      player: { x: Math.round(G.player.x), y: Math.round(G.player.y) },
      score: { ...G.score },
    };
  },
  nearest(kind) {
    const lists = {
      tree: G.world.trees,
      rock: G.world.rocks,
      bush: G.world.bushes,
      grass: G.world.grass,
      wolf: G.world.wolves,
      wisp: G.world.wisps,
    };
    const list = lists[kind];
    if (!list) return null;
    let best = null;
    let bestD = Infinity;
    for (const e of list) {
      const d = Math.hypot(e.x - G.player.x, e.y - G.player.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best ? { x: best.x, y: best.y, d: Math.round(bestD), kind } : null;
  },
  screenPos(x, y) {
    return { x: x - G.cam.x, y: y - G.cam.y };
  },
  // Advance the simulation by `sec` seconds without rendering.
  ff(sec) {
    const steps = Math.max(1, Math.ceil(sec * 60));
    for (let i = 0; i < steps; i++) update(1 / 60);
    render(G, ctx);
  },
  teleport(x, y) {
    G.player.x = x;
    G.player.y = y;
  },
  start() {
    if (G.mode === 'title') startGame();
  },
};

function startGame() {
  unlockAudio();
  G.mode = 'play';
  toast(G, 'Siang hari 1 — kumpulkan kayu dan batu, tekan 1 untuk api unggun.');
  toast(G, 'Malam datang cepat. Jaga api tetap menyala.');
}

function restart() {
  const fresh = createGame(Date.now() % 2147483647);
  fresh.mode = 'play';
  G = fresh;
  toast(G, 'Run baru — hari 1. Bangun api sebelum malam.');
}

// ---- per-frame update -------------------------------------------------------

function update(dt) {
  G.time += dt;
  const p = G.player;
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);

  // Movement.
  const mv = moveVector(input);
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.face = Math.atan2(mv.y, mv.x);
    const nx = p.x + mv.x * CFG.playerSpeed * dt;
    const ny = p.y + mv.y * CFG.playerSpeed * dt;
    const fixed = collideCircle(G, nx, ny, CFG.playerRadius);
    p.x = fixed.x;
    p.y = fixed.y;
  }

  // Mouse position in world coordinates.
  const mouseWorld = { x: input.mouseX + G.cam.x, y: input.mouseY + G.cam.y };

  // Gathering: hold E, or hold the mouse on a nearby gatherable.
  let gathering = false;
  if (input.held('KeyE')) {
    const target = nearestGatherable(G);
    if (target) {
      gathering = true;
      p.gatherTarget = target;
      p.face = Math.atan2(target.y - p.y, target.x - p.x);
      gatherTick(G, target, dt);
    }
  }
  if (!gathering && input.mouseDown) {
    const target = nearestGatherable(G);
    if (target && Math.hypot(mouseWorld.x - target.x, mouseWorld.y - target.y) < 80) {
      gathering = true;
      p.gatherTarget = target;
      p.face = Math.atan2(target.y - p.y, target.x - p.x);
      gatherTick(G, target, dt);
    }
  }
  if (!gathering) {
    p.gatherT = 0;
    p.gatherTarget = null;
  }

  // Attack: click elsewhere, or Space.
  if ((input.clicked && !gathering) || input.hit('Space')) {
    if (p.swingCd <= 0) {
      p.face = Math.atan2(mouseWorld.y - p.y, mouseWorld.x - p.x);
      if (input.hit('Space')) p.face = p.face; // keep facing on Space
      p.swingT = CFG.swingTime;
      p.swingCd = CFG.swingCooldown;
      sfx.swing();
      swingHit(G);
    }
  }

  // Crafting, feeding, eating, pause, mute, restart.
  if (input.hit('Digit1')) tryCraft(G, 'campfire');
  if (input.hit('Digit2')) tryCraft(G, 'torch');
  if (input.hit('Digit3')) tryCraft(G, 'palisade');
  if (input.hit('Digit4')) tryCraft(G, 'spear');
  if (input.hit('Digit5')) tryCraft(G, 'cook');
  if (input.hit('KeyF')) feedFire(G);
  if (input.hit('KeyQ')) eatFood(G);
  if (input.hit('KeyM')) {
    setMuted(!isMuted());
    toast(G, isMuted() ? 'Suara mati.' : 'Suara hidup.');
  }
  if (input.hit('KeyP')) {
    G.mode = G.mode === 'paused' ? 'play' : 'paused';
  }
  if (input.hit('KeyR')) restart();

  updateCooking(G, dt);

  // Hunger and health.
  const drain = CFG.hungerDrainPerSec * (G.phase === 'night' ? CFG.hungerNightMult : 1);
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.hp -= CFG.hungerEmptyHpPerSec * dt;
  } else if (p.hunger > 60 && G.phase === 'day') {
    p.hp = Math.min(CFG.maxHp, p.hp + CFG.hpRegenPerSec * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    G.mode = 'over';
    sfx.gameOver();
  }

  updateWorld(G, dt);
  G.regrowSecT += dt;
  if (G.regrowSecT >= 1) {
    G.regrowSecT -= 1;
    updateRegrowSec(G);
  }

  // Camera follows Wren, clamped to the valley.
  const tx = Math.max(0, Math.min(CFG.worldW - CFG.viewW, p.x - CFG.viewW / 2));
  const ty = Math.max(0, Math.min(CFG.worldH - CFG.viewH, p.y - CFG.viewH / 2));
  G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 5);
  G.cam.y += (ty - G.cam.y) * Math.min(1, dt * 5);

  input.endFrame();
}

// ---- main loop --------------------------------------------------------------

let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  if (G.mode === 'play') {
    update(dt);
  } else if (G.mode === 'title') {
    G.time += dt;
    // Slow drift around the fire pit behind the title.
    G.cam.x = 560 + Math.sin(G.time * 0.05) * 160;
    G.cam.y = 330 + Math.cos(G.time * 0.04) * 90;
    if (input.clicked) startGame();
    input.endFrame();
  } else if (G.mode === 'over') {
    G.time += dt;
    if (input.hit('KeyR') || input.clicked) restart();
    input.endFrame();
  } else if (G.mode === 'paused') {
    if (input.hit('KeyP')) G.mode = 'play';
    input.endFrame();
  }
  render(G, ctx);
}

// ---- boot -------------------------------------------------------------------

if (G.shot) {
  // Screenshot staging: one deterministic frame, no loop.
  stageShot(G, G.shot);
  render(G, ctx);
} else {
  requestAnimationFrame(frame);
}
