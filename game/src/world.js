// EMBERHOLLOW — the valley and everything alive in it.
// World generation (seeded), the day-night cycle's consequences, wolf
// and wisp behaviour, fire fuel, gathering yields, regrowth and the
// particle system. Rendering lives in render.js; this file only moves
// numbers. All randomness comes from G.rng, never Math.random, so a
// fixed seed replays the same valley.

import { CFG, PHASES } from './config.js';
import { sfx } from './audio.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A clear spot for a new resource: inside the world, away from the
// campfire clearing and not on top of another resource.
function scatterPos(rng, taken, margin = 90) {
  for (let tries = 0; tries < 40; tries++) {
    const x = rng.range(margin, CFG.worldW - margin);
    const y = rng.range(margin, CFG.worldH - margin);
    if (dist(x, y, CFG.fireStart.x, CFG.fireStart.y) < 190) continue;
    if (taken.some((p) => dist(x, y, p.x, p.y) < 85)) continue;
    return { x, y };
  }
  return { x: rng.range(margin, CFG.worldW - margin), y: rng.range(margin, CFG.worldH - margin) };
}

export function createWorld(rng) {
  const taken = [];
  const trees = [];
  for (let i = 0; i < CFG.treeCount; i++) {
    const p = scatterPos(rng, taken);
    taken.push(p);
    trees.push({ x: p.x, y: p.y, hp: CFG.treeHits, sway: rng.range(0, Math.PI * 2), kind: 'tree' });
  }
  const rocks = [];
  for (let i = 0; i < CFG.rockCount; i++) {
    const p = scatterPos(rng, taken);
    taken.push(p);
    rocks.push({ x: p.x, y: p.y, hp: CFG.rockHits, rot: rng.range(0, Math.PI), kind: 'rock' });
  }
  const bushes = [];
  for (let i = 0; i < CFG.bushCount; i++) {
    const p = scatterPos(rng, taken);
    taken.push(p);
    bushes.push({ x: p.x, y: p.y, berries: CFG.bushBerries, regrowT: 0, kind: 'bush' });
  }
  const grass = [];
  for (let i = 0; i < CFG.grassCount; i++) {
    const p = scatterPos(rng, taken, 70);
    taken.push(p);
    grass.push({ x: p.x, y: p.y, kind: 'grass' });
  }
  return {
    trees,
    rocks,
    bushes,
    grass,
    palisades: [],
    torches: [],
    wolves: [],
    wisps: [],
    parts: [],
    floats: [],
    rain: [],
    regrow: [], // {kind, at} — absolute G.time when a resource returns
  };
}

// ---- small shared helpers -------------------------------------------------

export function addFloat(G, x, y, text, color = '#ffe9a8') {
  G.world.floats.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
}

export function addParts(G, x, y, n, color, speed = 90, up = -40) {
  for (let i = 0; i < n; i++) {
    const a = G.rng.angle();
    const v = G.rng.range(speed * 0.4, speed);
    G.world.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v + up,
      life: G.rng.range(0.4, 0.9),
      maxLife: 0.9,
      color,
      size: G.rng.range(2, 5),
    });
  }
}

export function toast(G, text) {
  G.toasts.push({ text, life: 3.2 });
  if (G.toasts.length > 4) G.toasts.shift();
}

// ---- gathering ------------------------------------------------------------

// The nearest thing Wren can gather, or null. Trees, rocks and bushes
// keep hit points; grass is one pull.
export function nearestGatherable(G) {
  const p = G.player;
  let best = null;
  let bestD = CFG.gatherRange;
  const consider = (list, kind) => {
    for (const e of list) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = { ...e, kind, d };
      }
    }
  };
  consider(G.world.trees, 'tree');
  consider(G.world.rocks, 'rock');
  consider(G.world.bushes.filter((b) => b.berries > 0), 'bush');
  consider(G.world.grass, 'grass');
  return best;
}

// One unit of gathering work on the target. Returns the resource gained
// (or null while the work is still in progress).
export function gatherTick(G, target, dt) {
  const p = G.player;
  p.gatherT += dt;
  if (p.gatherT < CFG.gatherTime) return null;
  p.gatherT = 0;
  const inv = p.inv;
  if (target.kind === 'tree') {
    const tree = G.world.trees.find((t) => t.x === target.x && t.y === target.y);
    if (!tree) return null;
    tree.hp -= 1;
    inv.wood += 1;
    addParts(G, tree.x, tree.y - 20, 8, '#8a5a2b', 120);
    addFloat(G, tree.x, tree.y - 46, '+1 Kayu');
    sfx.chop();
    if (tree.hp <= 0) {
      G.world.trees = G.world.trees.filter((t) => t !== tree);
      inv.wood += 1;
      addFloat(G, tree.x, tree.y - 66, '+1 Kayu bonus');
      addParts(G, tree.x, tree.y - 10, 16, '#6b4423', 160);
      G.world.regrow.push({ kind: 'tree', at: G.time + CFG.treeRegrowSec });
      toast(G, 'Pohon tumbang — kayu +1 bonus');
    }
    return 'wood';
  }
  if (target.kind === 'rock') {
    const rock = G.world.rocks.find((r) => r.x === target.x && r.y === target.y);
    if (!rock) return null;
    rock.hp -= 1;
    inv.stone += 1;
    addParts(G, rock.x, rock.y - 8, 6, '#9aa0a8', 100);
    addFloat(G, rock.x, rock.y - 34, '+1 Batu');
    sfx.chop();
    if (rock.hp <= 0) {
      G.world.rocks = G.world.rocks.filter((r) => r !== rock);
      G.world.regrow.push({ kind: 'rock', at: G.time + CFG.treeRegrowSec });
    }
    return 'stone';
  }
  if (target.kind === 'bush') {
    const bush = G.world.bushes.find((b) => b.x === target.x && b.y === target.y);
    if (!bush || bush.berries <= 0) return null;
    bush.berries -= 1;
    bush.regrowT = CFG.bushRegrowSec;
    inv.berry += 1;
    addParts(G, bush.x, bush.y - 12, 5, '#d94f5c', 70);
    addFloat(G, bush.x, bush.y - 30, '+1 Beri');
    sfx.pickup();
    return 'berry';
  }
  if (target.kind === 'grass') {
    G.world.grass = G.world.grass.filter((g) => !(g.x === target.x && g.y === target.y));
    inv.fiber += 1;
    addParts(G, target.x, target.y - 8, 5, '#7fae4c', 80);
    addFloat(G, target.x, target.y - 26, '+1 Serat');
    sfx.pickup();
    G.world.regrow.push({ kind: 'grass', at: G.time + CFG.grassRegrowSec });
    return 'fiber';
  }
  return null;
}

// ---- combat ---------------------------------------------------------------

export function swingHit(G) {
  const p = G.player;
  const dmg = p.spear ? CFG.spearDamage : CFG.handDamage;
  let hitAnything = false;
  for (const wolf of [...G.world.wolves]) {
    const d = dist(p.x, p.y, wolf.x, wolf.y);
    if (d > CFG.swingRange + 14) continue;
    const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > CFG.swingArc) continue;
    hitAnything = true;
    wolf.hp -= dmg;
    wolf.fleeT = 0;
    addParts(G, wolf.x, wolf.y - 10, 8, '#c0392b', 130);
    addFloat(G, wolf.x, wolf.y - 30, `-${dmg}`, '#ff8a7a');
    sfx.hit();
    if (wolf.hp <= CFG.wolfFleeHp) {
      wolf.state = 'flee';
      wolf.fleeT = 4;
    }
    if (wolf.hp <= 0) killWolf(G, wolf);
  }
  for (const wisp of [...G.world.wisps]) {
    const d = dist(p.x, p.y, wisp.x, wisp.y);
    if (d > CFG.swingRange + 10) continue;
    const ang = Math.atan2(wisp.y - p.y, wisp.x - p.x);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > CFG.swingArc) continue;
    hitAnything = true;
    wisp.hp -= dmg;
    addParts(G, wisp.x, wisp.y, 10, '#7fd4ff', 110);
    sfx.hit();
    if (wisp.hp <= 0) {
      G.world.wisps = G.world.wisps.filter((w) => w !== wisp);
      addFloat(G, wisp.x, wisp.y - 20, 'Wisp buyar!', '#9fdcff');
    }
  }
  return hitAnything;
}

function killWolf(G, wolf) {
  G.world.wolves = G.world.wolves.filter((w) => w !== wolf);
  G.player.inv.ember += 1;
  G.score.wolves += 1;
  addParts(G, wolf.x, wolf.y, 14, '#5b4a8a', 150);
  addFloat(G, wolf.x, wolf.y - 34, '+1 Ember', '#ffb347');
  toast(G, 'Serigala diusir — +1 ember');
  sfx.wolfDie();
}

// ---- night spawns -----------------------------------------------------------

function spawnNight(G) {
  const dayIdx = Math.min(G.day - 1, 2);
  const nWolves = CFG.wolvesPerNight[dayIdx];
  const nWisps = CFG.wispsPerNight[dayIdx];
  const edge = () => {
    const side = G.rng.int(0, 3);
    if (side === 0) return { x: G.rng.range(80, CFG.worldW - 80), y: 70 };
    if (side === 1) return { x: G.rng.range(80, CFG.worldW - 80), y: CFG.worldH - 70 };
    if (side === 2) return { x: 70, y: G.rng.range(80, CFG.worldH - 80) };
    return { x: CFG.worldW - 70, y: G.rng.range(80, CFG.worldH - 80) };
  };
  for (let i = 0; i < nWolves; i++) {
    const p = edge();
    G.world.wolves.push({
      x: p.x, y: p.y, hp: CFG.wolfHp, state: 'stalk', atkCd: 0,
      fleeT: 0, growlT: G.rng.range(0.5, 2.5), wanderA: G.rng.angle(),
    });
  }
  for (let i = 0; i < nWisps; i++) {
    const p = edge();
    G.world.wisps.push({ x: p.x, y: p.y, hp: CFG.wispHp, phase: G.rng.range(0, Math.PI * 2) });
  }
  if (nWolves > 0) {
    toast(G, `Malam ${G.day} — ${nWolves} serigala mendekat!`);
    sfx.growl();
  }
}

// ---- per-frame update -------------------------------------------------------

function updatePhase(G, dt) {
  G.phaseT += dt;
  const cur = PHASES[G.phaseIdx];
  if (G.phaseT < cur.secs) return;
  G.phaseT -= cur.secs;
  G.phaseIdx = (G.phaseIdx + 1) % PHASES.length;
  const next = PHASES[G.phaseIdx].name;
  G.phase = next;
  if (next === 'day') {
    G.day += 1;
    G.score.days = G.day - 1;
    toast(G, `Fajar hari ke-${G.day} — kamu bertahan!`);
    sfx.dawn();
  } else if (next === 'night') {
    spawnNight(G);
  }
}

function updateFire(G, dt) {
  const fire = G.fire;
  if (!fire) return;
  if (fire.lit) {
    const raining = G.phase === 'night' && G.raining;
    fire.fuel -= CFG.fireDrainPerSec * dt * (raining ? 2 : 1);
    if (G.rng.chance(dt * 2.2)) sfx.crackle();
    if (fire.fuel <= 0) {
      fire.fuel = 0;
      fire.lit = false;
      toast(G, 'Api padam! Tekan F di dekat api dengan 2 kayu untuk menyalakan lagi.');
      sfx.fireOut();
    }
  }
  // Wisps drink fuel from a lit fire up close.
  if (fire.lit) {
    for (const wisp of G.world.wisps) {
      if (dist(wisp.x, wisp.y, fire.x, fire.y) < 70) {
        fire.fuel = Math.max(0, fire.fuel - CFG.wispDrainPerSec * dt);
      }
    }
    if (fire.fuel <= 0) {
      fire.fuel = 0;
      fire.lit = false;
      toast(G, 'Wisp menghisap api sampai padam!');
      sfx.fireOut();
    }
  }
}

function updateWolves(G, dt) {
  const p = G.player;
  const fire = G.fire;
  const fireLit = fire && fire.lit;
  const lightR = fireLit ? CFG.fireLightRadius : 0;
  for (const wolf of [...G.world.wolves]) {
    wolf.atkCd = Math.max(0, wolf.atkCd - dt);
    wolf.growlT -= dt;
    if (wolf.growlT <= 0) {
      wolf.growlT = G.rng.range(4, 9);
      if (dist(wolf.x, wolf.y, p.x, p.y) < 700) sfx.growl();
    }
    if (wolf.state === 'flee') {
      wolf.fleeT -= dt;
      const away = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      wolf.x += Math.cos(away) * CFG.wolfSpeed * 1.25 * dt;
      wolf.y += Math.sin(away) * CFG.wolfSpeed * 1.25 * dt;
      if (wolf.fleeT <= 0 || wolf.x < 20 || wolf.x > CFG.worldW - 20 || wolf.y < 20 || wolf.y > CFG.worldH - 20) {
        G.world.wolves = G.world.wolves.filter((w) => w !== wolf);
        addFloat(G, wolf.x, wolf.y - 24, 'Serigala kabur', '#c9b8ff');
      }
      continue;
    }
    const dPlayer = dist(wolf.x, wolf.y, p.x, p.y);
    const dFire = fireLit ? dist(wolf.x, wolf.y, fire.x, fire.y) : Infinity;
    const playerInLight = fireLit && dist(p.x, p.y, fire.x, fire.y) < lightR;
    let tx;
    let ty;
    let speed = CFG.wolfSpeed;
    if (dPlayer < 46) {
      // In biting range: stand and bite on cooldown.
      if (wolf.atkCd <= 0 && p.hurtT <= 0) {
        wolf.atkCd = CFG.wolfBiteCooldown;
        p.hp -= CFG.wolfBite;
        p.hurtT = CFG.hurtCooldown;
        addParts(G, p.x, p.y - 14, 8, '#e74c3c', 120);
        addFloat(G, p.x, p.y - 34, `-${CFG.wolfBite}`, '#ff6b5e');
        sfx.hurt();
        if (p.hp <= 0) {
          p.hp = 0;
          G.mode = 'over';
          sfx.gameOver();
        }
      }
      continue;
    }
    if (playerInLight && dFire < lightR + 60) {
      // Circle the firelight's edge, waiting for the fire to die.
      const ang = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.35;
      tx = fire.x + Math.cos(ang) * (lightR + 30);
      ty = fire.y + Math.sin(ang) * (lightR + 30);
      speed = CFG.wolfSpeed * 0.55;
    } else {
      tx = p.x;
      ty = p.y;
    }
    // Steer around palisades.
    let mx = tx - wolf.x;
    let my = ty - wolf.y;
    const mLen = Math.hypot(mx, my) || 1;
    mx /= mLen;
    my /= mLen;
    for (const pal of G.world.palisades) {
      const d = dist(wolf.x, wolf.y, pal.x, pal.y);
      if (d < 70) {
        const push = Math.atan2(wolf.y - pal.y, wolf.x - pal.x);
        mx += Math.cos(push) * 0.9;
        my += Math.sin(push) * 0.9;
      }
    }
    const len = Math.hypot(mx, my) || 1;
    wolf.x += (mx / len) * speed * dt;
    wolf.y += (my / len) * speed * dt;
    wolf.x = Math.max(24, Math.min(CFG.worldW - 24, wolf.x));
    wolf.y = Math.max(24, Math.min(CFG.worldH - 24, wolf.y));
  }
}

function updateWisps(G, dt) {
  const fire = G.fire;
  for (const wisp of G.world.wisps) {
    wisp.phase += dt;
    if (fire && fire.lit) {
      const d = dist(wisp.x, wisp.y, fire.x, fire.y);
      if (d > 60) {
        const a = Math.atan2(fire.y - wisp.y, fire.x - wisp.x);
        wisp.x += Math.cos(a) * CFG.wispSpeed * dt;
        wisp.y += Math.sin(a) * CFG.wispSpeed * dt;
      }
      // Hover and sip.
      wisp.x += Math.cos(wisp.phase * 2.2) * 12 * dt;
      wisp.y += Math.sin(wisp.phase * 1.7) * 10 * dt;
    } else {
      wisp.x += Math.cos(wisp.phase) * 20 * dt;
      wisp.y += Math.sin(wisp.phase * 1.3) * 16 * dt;
    }
  }
}

function updateRegrow(G) {
  const now = G.time;
  const due = G.world.regrow.filter((r) => r.at <= now);
  if (due.length === 0) return;
  G.world.regrow = G.world.regrow.filter((r) => r.at > now);
  const taken = [
    ...G.world.trees, ...G.world.rocks, ...G.world.bushes, ...G.world.grass,
    { x: CFG.fireStart.x, y: CFG.fireStart.y },
  ];
  for (const r of due) {
    const p = scatterPos(G.rng, taken);
    taken.push(p);
    if (r.kind === 'tree') G.world.trees.push({ x: p.x, y: p.y, hp: CFG.treeHits, sway: G.rng.range(0, Math.PI * 2), kind: 'tree' });
    else if (r.kind === 'rock') G.world.rocks.push({ x: p.x, y: p.y, hp: CFG.rockHits, rot: G.rng.range(0, Math.PI), kind: 'rock' });
    else if (r.kind === 'grass') G.world.grass.push({ x: p.x, y: p.y, kind: 'grass' });
  }
}

// Called once a second: berry regrowth ticks.
export function updateRegrowSec(G) {
  for (const bush of G.world.bushes) {
    if (bush.berries < CFG.bushBerries) {
      bush.regrowT -= 1;
      if (bush.regrowT <= 0) {
        bush.berries += 1;
        bush.regrowT = CFG.bushRegrowSec;
      }
    }
  }
}

function updateParticles(G, dt) {
  for (const part of G.world.parts) {
    part.life -= dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 60 * dt;
  }
  G.world.parts = G.world.parts.filter((p) => p.life > 0);
  for (const f of G.world.floats) {
    f.life -= dt;
    f.y -= 26 * dt;
  }
  G.world.floats = G.world.floats.filter((f) => f.life > 0);
  for (const t of G.toasts) t.life -= dt;
  G.toasts = G.toasts.filter((t) => t.life > 0);
  // Rain streaks at night.
  G.raining = G.phase === 'night';
  if (G.raining) {
    if (G.world.rain.length < 90 && G.rng.chance(dt * 60)) {
      G.world.rain.push({
        x: G.cam.x + G.rng.range(-40, CFG.viewW + 40),
        y: G.cam.y - 10,
        speed: G.rng.range(420, 620),
      });
    }
  }
  for (const drop of G.world.rain) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.18 * dt;
  }
  G.world.rain = G.world.rain.filter((d) => d.y < G.cam.y + CFG.viewH + 12);
  // Fire embers rise while the fire is lit.
  const fire = G.fire;
  if (fire && fire.lit && G.rng.chance(dt * 14)) {
    G.world.parts.push({
      x: fire.x + G.rng.range(-12, 12),
      y: fire.y - 6,
      vx: G.rng.range(-8, 8),
      vy: G.rng.range(-70, -40),
      life: G.rng.range(0.6, 1.2),
      maxLife: 1.2,
      color: G.rng.chance(0.5) ? '#ffb347' : '#ff7b2e',
      size: G.rng.range(1.5, 3),
    });
  }
}

// Push a circle out of solid obstacles (trees, rocks, palisades) and
// the world bounds. Returns the corrected {x, y}.
export function collideCircle(G, x, y, r) {
  const solids = [];
  for (const t of G.world.trees) solids.push({ x: t.x, y: t.y, r: 22 });
  for (const rk of G.world.rocks) solids.push({ x: rk.x, y: rk.y, r: 20 });
  for (const pal of G.world.palisades) solids.push({ x: pal.x, y: pal.y, r: 24 });
  for (const s of solids) {
    const d = dist(x, y, s.x, s.y);
    const min = r + s.r;
    if (d < min && d > 0.01) {
      const push = (min - d) / d;
      x += (x - s.x) * push;
      y += (y - s.y) * push;
    }
  }
  x = Math.max(r + 8, Math.min(CFG.worldW - r - 8, x));
  y = Math.max(r + 8, Math.min(CFG.worldH - r - 8, y));
  return { x, y };
}

export function updateWorld(G, dt) {
  updatePhase(G, dt);
  updateFire(G, dt);
  updateWolves(G, dt);
  updateWisps(G, dt);
  updateRegrow(G);
  updateParticles(G, dt);
}
