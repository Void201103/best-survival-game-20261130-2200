// EMBERHOLLOW — all drawing, canvas 2D, no assets.
// Everything is vector art drawn from the game state: the sky follows
// the day cycle, the world is sorted by depth, night is a darkness
// layer with light punched out of it, and the HUD is framed like the
// wooden world it belongs to. No emoji anywhere (headless font risk);
// icons are small vector shapes.

import { CFG, PHASE_LABEL } from './config.js';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Cycle progress 0..1 across the whole 150-second day.
function cycleProgress(G) {
  const total = CFG.cycle.day + CFG.cycle.dusk + CFG.cycle.night + CFG.cycle.dawn;
  let elapsed = 0;
  const order = ['day', 'dusk', 'night', 'dawn'];
  for (let i = 0; i < G.phaseIdx; i++) elapsed += CFG.cycle[order[i]];
  elapsed += G.phaseT;
  return elapsed / total;
}

function skyColors(phase) {
  switch (phase) {
    case 'day':
      return ['#7ec0ee', '#bfe3f2', '#e8f6e0'];
    case 'dusk':
      return ['#5a3a6e', '#c65f3c', '#f2a65a'];
    case 'night':
      return ['#070a1c', '#101736', '#1d2b52'];
    case 'dawn':
      return ['#8a6a9e', '#e89aa0', '#ffe3b3'];
    default:
      return ['#7ec0ee', '#bfe3f2', '#e8f6e0'];
  }
}

function drawSky(G, ctx) {
  const [top, mid, bot] = skyColors(G.phase);
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.viewH);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  // Stars, visible once the light goes.
  const starAlpha = G.phase === 'night' ? 0.95 : G.phase === 'dusk' ? 0.45 : G.phase === 'dawn' ? 0.3 : 0;
  if (starAlpha > 0) {
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 90; i++) {
      const x = rnd() * CFG.viewW;
      const y = rnd() * 360;
      const tw = 0.5 + 0.5 * Math.sin(G.time * 2 + i * 1.7);
      ctx.fillStyle = `rgba(255, 255, 230, ${(0.35 + 0.6 * tw) * starAlpha})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // Sun by day, moon by night, arcing across the sky.
  const prog = cycleProgress(G);
  const bx = 90 + prog * (CFG.viewW - 180);
  const by = 150 - Math.sin(prog * Math.PI) * 95;
  if (G.phase === 'day' || G.phase === 'dusk') {
    ctx.fillStyle = G.phase === 'day' ? '#ffd94a' : '#ff9a3c';
    circle(ctx, bx, by, G.phase === 'day' ? 34 : 30);
    ctx.fillStyle = 'rgba(255, 217, 74, 0.25)';
    circle(ctx, bx, by, 52);
  } else {
    ctx.fillStyle = '#e8ecf7';
    circle(ctx, bx, by, 26);
    ctx.fillStyle = '#c3c9dd';
    circle(ctx, bx - 8, by - 5, 6);
    circle(ctx, bx + 7, by + 8, 4);
    ctx.fillStyle = 'rgba(232, 236, 247, 0.18)';
    circle(ctx, bx, by, 40);
  }
}

function drawGround(G, ctx) {
  const cam = G.cam;
  const g = ctx.createLinearGradient(0, 0, 0, CFG.viewH);
  if (G.phase === 'night') {
    g.addColorStop(0, '#2c3a2a');
    g.addColorStop(1, '#1d2b1e');
  } else if (G.phase === 'dusk') {
    g.addColorStop(0, '#6a7a44');
    g.addColorStop(1, '#4c5e33');
  } else if (G.phase === 'dawn') {
    g.addColorStop(0, '#7d9155');
    g.addColorStop(1, '#5d7040');
  } else {
    g.addColorStop(0, '#6f9a4e');
    g.addColorStop(1, '#557a38');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  // Deterministic ground patches from a grid hash.
  const cell = 90;
  const x0 = Math.floor(cam.x / cell);
  const y0 = Math.floor(cam.y / cell);
  for (let gx = x0; gx <= x0 + CFG.viewW / cell + 1; gx++) {
    for (let gy = y0; gy <= y0 + CFG.viewH / cell + 1; gy++) {
      const h = hash2(gx, gy);
      const sx = gx * cell - cam.x;
      const sy = gy * cell - cam.y;
      if (h < 0.3) {
        // Organic patches: offset, size and shade all vary per cell
        // so the ground never reads as a grid.
        const ox = (hash2(gx, gy + 7) - 0.5) * 56;
        const oy = (hash2(gx + 3, gy) - 0.5) * 44;
        const rx = 18 + hash2(gx + 11, gy + 5) * 30;
        const ry = 10 + hash2(gx, gy + 13) * 14;
        ctx.fillStyle = G.phase === 'night' ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0.07)';
        ellipse(ctx, sx + 45 + ox, sy + 45 + oy, rx, ry);
      } else if (h > 0.93) {
        ctx.fillStyle = G.phase === 'night' ? 'rgba(255,255,200,0.05)' : 'rgba(255,255,220,0.16)';
        circle(ctx, sx + 30 + h * 30, sy + 30, 3);
        circle(ctx, sx + 55, sy + 52, 2.5);
      }
    }
  }
  // Worn dirt around the campfire pit.
  if (G.firePit) {
    ctx.fillStyle = G.phase === 'night' ? '#4a3826' : '#8a6b45';
    ellipse(ctx, G.firePit.x - cam.x, G.firePit.y - cam.y + 8, 95, 52);
  }
  // World edge: a dark treeline vignette so the valley reads as enclosed.
  ctx.strokeStyle = 'rgba(20, 40, 20, 0.55)';
  ctx.lineWidth = 26;
  ctx.strokeRect(-cam.x - 8, -cam.y - 8, CFG.worldW + 16, CFG.worldH + 16);
}

// ---- individual sprites (all vector) --------------------------------------

function drawTree(G, ctx, t) {
  const x = t.x - G.cam.x;
  const y = t.y - G.cam.y;
  const sway = Math.sin(G.time * 0.9 + t.sway) * 3;
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(x - 5, y - 34, 10, 36);
  ctx.fillStyle = '#2f6b2f';
  circle(ctx, x + sway, y - 52, 26);
  ctx.fillStyle = '#3a7d33';
  circle(ctx, x - 12 + sway, y - 40, 18);
  circle(ctx, x + 13 + sway, y - 42, 17);
  ctx.fillStyle = '#4c9a3f';
  circle(ctx, x + sway * 0.5, y - 62, 13);
  if (t.hp < CFG.treeHits) {
    ctx.fillStyle = '#d8c49a';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('✕'.repeat(CFG.treeHits - t.hp), x, y - 78);
  }
}

function drawRock(G, ctx, r) {
  const x = r.x - G.cam.x;
  const y = r.y - G.cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(r.rot);
  ctx.fillStyle = '#8d939c';
  ctx.beginPath();
  ctx.moveTo(-20, 8);
  ctx.lineTo(-12, -14);
  ctx.lineTo(6, -18);
  ctx.lineTo(20, -4);
  ctx.lineTo(14, 10);
  ctx.lineTo(-8, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab0b8';
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(6, -18);
  ctx.lineTo(12, -8);
  ctx.lineTo(-4, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(G, ctx, b) {
  const x = b.x - G.cam.x;
  const y = b.y - G.cam.y;
  ctx.fillStyle = '#2e6b2a';
  circle(ctx, x - 12, y - 8, 14);
  circle(ctx, x + 12, y - 8, 14);
  circle(ctx, x, y - 16, 16);
  ctx.fillStyle = '#3f8a34';
  circle(ctx, x - 6, y - 18, 9);
  for (let i = 0; i < b.berries; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6;
    ctx.fillStyle = '#d94f5c';
    circle(ctx, x + Math.cos(a) * 12, y - 12 + Math.sin(a) * 7, 4);
  }
}

function drawGrassTuft(G, ctx, g) {
  const x = g.x - G.cam.x;
  const y = g.y - G.cam.y;
  ctx.strokeStyle = '#7fae4c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(x + i * 5, y);
    ctx.quadraticCurveTo(x + i * 7, y - 10, x + i * 9, y - 15 - Math.abs(i) * -2);
  }
  ctx.stroke();
}

function drawPalisade(G, ctx, p) {
  const x = p.x - G.cam.x;
  const y = p.y - G.cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.angle);
  ctx.fillStyle = '#6b4423';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 14 - 6, 14);
    ctx.lineTo(i * 14 - 6, -16);
    ctx.lineTo(i * 14, -26);
    ctx.lineTo(i * 14 + 6, -16);
    ctx.lineTo(i * 14 + 6, 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-24, -2, 48, 5);
  ctx.restore();
}

function drawTorch(G, ctx, t) {
  const x = t.x - G.cam.x;
  const y = t.y - G.cam.y;
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 26);
  ctx.stroke();
  drawFlame(ctx, x, y - 32, 8 + Math.sin(G.time * 11 + x) * 2, G.time);
}

function drawFlame(ctx, x, y, r, time) {
  const flick = 1 + Math.sin(time * 9 + x * 0.05) * 0.12;
  ctx.fillStyle = '#ff7b2e';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.5 * flick);
  ctx.quadraticCurveTo(x + r * 0.9, y - r * 0.2, x + r * 0.4, y + r * 0.5);
  ctx.quadraticCurveTo(x, y + r * 0.9, x - r * 0.4, y + r * 0.5);
  ctx.quadraticCurveTo(x - r * 0.9, y - r * 0.2, x, y - r * 1.5 * flick);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.9 * flick);
  ctx.quadraticCurveTo(x + r * 0.5, y, x, y + r * 0.45);
  ctx.quadraticCurveTo(x - r * 0.5, y, x, y - r * 0.9 * flick);
  ctx.fill();
}

function drawFire(G, ctx, f) {
  const x = f.x - G.cam.x;
  const y = f.y - G.cam.y;
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * 24, y + Math.sin(a) * 12 + 4, 7);
  }
  ctx.fillStyle = '#3a2a18';
  ellipse(ctx, x, y + 4, 22, 10);
  if (!f.lit) {
    ctx.strokeStyle = '#2a1e10';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 2);
    ctx.lineTo(x + 12, y - 6);
    ctx.moveTo(x - 10, y + 6);
    ctx.lineTo(x + 10, y + 2);
    ctx.stroke();
    return;
  }
  drawFlame(ctx, x, y - 8, 16, G.time);
  drawFlame(ctx, x - 8, y - 2, 9, G.time + 2);
  drawFlame(ctx, x + 9, y - 2, 9, G.time + 4);
  // Fuel bar above the fire.
  const w = 54;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - w / 2 - 2, y - 52, w + 4, 9);
  ctx.fillStyle = '#ff7b2e';
  ctx.fillRect(x - w / 2, y - 50, (w * f.fuel) / f.maxFuel, 5);
}

// A cold fire pit: stones and crossed logs, waiting for Wren to build
// the valley's fire in it (craft key 1: 5 kayu + 2 batu).
function drawFirePit(G, ctx) {
  const x = G.firePit.x - G.cam.x;
  const y = G.firePit.y - G.cam.y;
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * 24, y + Math.sin(a) * 12 + 4, 7);
  }
  ctx.strokeStyle = '#2a1e10';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 2);
  ctx.lineTo(x + 12, y - 6);
  ctx.moveTo(x - 10, y + 6);
  ctx.lineTo(x + 10, y + 2);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PIT API — tekan 1 (5 kayu + 2 batu)', x, y - 46);
}

function drawWolf(G, ctx, w) {
  const x = w.x - G.cam.x;
  const y = w.y - G.cam.y;
  const moving = w.state !== 'flee' ? 1 : 1.6;
  const bob = Math.sin(G.time * 10 + w.x * 0.1) * 2 * moving;
  ctx.fillStyle = '#241f33';
  ellipse(ctx, x, y + bob - 8, 24, 13);
  circle(ctx, x + 22, y + bob - 16, 10);
  ctx.beginPath();
  ctx.moveTo(x + 16, y + bob - 24);
  ctx.lineTo(x + 20, y + bob - 32);
  ctx.lineTo(x + 24, y + bob - 23);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 24, y + bob - 24);
  ctx.lineTo(x + 28, y + bob - 32);
  ctx.lineTo(x + 31, y + bob - 23);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#241f33';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 22, y + bob - 10);
  ctx.quadraticCurveTo(x - 34, y + bob - 18, x - 30, y + bob - 28);
  ctx.stroke();
  // Glowing purple eyes — the tell in the dark.
  ctx.fillStyle = '#b388ff';
  circle(ctx, x + 25, y + bob - 18, 2.6);
  circle(ctx, x + 29, y + bob - 16, 2.2);
  ctx.fillStyle = 'rgba(179, 136, 255, 0.35)';
  circle(ctx, x + 25, y + bob - 18, 5);
  // Hurt marker: pale when close to fleeing.
  if (w.hp <= CFG.wolfFleeHp) {
    ctx.fillStyle = '#e8e4ff';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y + bob - 34);
  }
}

function drawWisp(G, ctx, w) {
  const x = w.x - G.cam.x;
  const y = w.y - G.cam.y + Math.sin(w.phase * 2) * 5;
  const pulse = 0.7 + 0.3 * Math.sin(w.phase * 3);
  ctx.fillStyle = `rgba(127, 212, 255, ${0.25 * pulse})`;
  circle(ctx, x, y, 20 * pulse);
  ctx.fillStyle = '#bfe9ff';
  circle(ctx, x, y, 8 * pulse);
  ctx.fillStyle = '#ffffff';
  circle(ctx, x - 2, y - 2, 3);
  ctx.fillStyle = '#3a7ca8';
  circle(ctx, x - 3, y, 1.8);
  circle(ctx, x + 3, y, 1.8);
}

// Wren, the lantern keeper: a hooded figure, cloak the colour of dusk
// pine, lantern warm in the off hand, spear over the shoulder once made.
function drawPlayer(G, ctx) {
  const p = G.player;
  const x = p.x - G.cam.x;
  const y = p.y - G.cam.y;
  const walk = Math.sin(G.time * 11) * (p.moving ? 3 : 0);
  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 0, 4, 14, 5);
  // Cloak.
  ctx.fillStyle = p.hurtT > 0 && Math.floor(G.time * 14) % 2 === 0 ? '#a33' : '#2e5d4b';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(13, -14, 11, 4);
  ctx.quadraticCurveTo(0, 8, -11, 4);
  ctx.quadraticCurveTo(-13, -14, 0, -26);
  ctx.fill();
  // Hood and face shadow.
  ctx.fillStyle = '#24483a';
  circle(ctx, 0, -22, 9);
  ctx.fillStyle = '#1a1a22';
  circle(ctx, Math.cos(p.face) * 2, -22 + Math.sin(p.face) * 1, 6);
  // Eyes catch the lantern light.
  ctx.fillStyle = '#ffe9a8';
  circle(ctx, Math.cos(p.face) * 3 - 2, -23, 1.4);
  circle(ctx, Math.cos(p.face) * 3 + 2, -23, 1.4);
  // Spear over the shoulder.
  if (p.spear) {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(14, -30);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(14, -30);
    ctx.lineTo(20, -38);
    ctx.lineTo(17, -28);
    ctx.closePath();
    ctx.fill();
  }
  // Lantern, swinging gently as Wren walks.
  const lx = Math.cos(p.face) * 12 + Math.sin(G.time * 3) * 2;
  const ly = -8 + walk * 0.4;
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = '#ffd94a';
  circle(ctx, lx, ly + 3, 4);
  ctx.fillStyle = 'rgba(255, 217, 74, 0.35)';
  circle(ctx, lx, ly + 3, 8);
  // Swing swoosh.
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / CFG.swingTime;
    ctx.strokeStyle = `rgba(255, 240, 200, ${0.85 * (1 - prog)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -8, 52, p.face - 0.9 + prog * 1.4, p.face + 0.5 + prog * 1.4);
    ctx.stroke();
  }
  ctx.restore();
  // Gather progress ring above the target.
  if (p.gatherT > 0 && p.gatherTarget) {
    const t = p.gatherTarget;
    const tx = t.x - G.cam.x;
    const ty = t.y - G.cam.y - 52;
    const frac = p.gatherT / CFG.gatherTime;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(tx, ty, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(tx, ty, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
  // Cooking progress ring above Wren.
  if (p.cooking > 0) {
    const frac = 1 - p.cooking / CFG.cookTime;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 44, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.arc(x, y - 44, 13, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Memasak…', x, y - 62);
  }
}

function drawParticles(G, ctx) {
  for (const part of G.world.parts) {
    ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
    ctx.fillStyle = part.color;
    ctx.fillRect(part.x - G.cam.x - part.size / 2, part.y - G.cam.y - part.size / 2, part.size, part.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of G.world.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - G.cam.x, f.y - G.cam.y);
  }
  ctx.globalAlpha = 1;
}

function drawRain(G, ctx) {
  if (!G.raining) return;
  ctx.strokeStyle = 'rgba(174, 194, 224, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of G.world.rain) {
    const x = drop.x - G.cam.x;
    const y = drop.y - G.cam.y;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 14);
  }
  ctx.stroke();
}

// Night darkness with warm holes punched out where light lives.
function drawDarkness(G, ctx) {
  const alpha = G.phase === 'night' ? 0.62 : G.phase === 'dusk' ? 0.26 : G.phase === 'dawn' ? 0.16 : 0;
  if (alpha <= 0) return;
  const dark = G.darkCtx;
  const dc = G.darkCanvas;
  dark.clearRect(0, 0, CFG.viewW, CFG.viewH);
  dark.globalCompositeOperation = 'source-over';
  dark.fillStyle = `rgba(4, 7, 24, ${alpha})`;
  dark.fillRect(0, 0, CFG.viewW, CFG.viewH);
  dark.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => {
    const g = dark.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    dark.fillStyle = g;
    dark.beginPath();
    dark.arc(x, y, r, 0, Math.PI * 2);
    dark.fill();
  };
  const p = G.player;
  hole(p.x - G.cam.x, p.y - G.cam.y, CFG.lanternLightRadius);
  if (G.fire && G.fire.lit) hole(G.fire.x - G.cam.x, G.fire.y - G.cam.y, CFG.fireLightRadius);
  for (const t of G.world.torches) hole(t.x - G.cam.x, t.y - G.cam.y, CFG.torchLightRadius);
  ctx.drawImage(dc, 0, 0);
}

// ---- HUD --------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(40, 26, 14, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * frac), h - 2);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function drawClockDial(G, ctx, cx, cy, r) {
  ctx.fillStyle = 'rgba(40, 26, 14, 0.82)';
  circle(ctx, cx, cy, r + 4);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.stroke();
  const prog = cycleProgress(G);
  const ang = -Math.PI / 2 + prog * Math.PI * 2;
  const mx = cx + Math.cos(ang) * (r - 6);
  const my = cy + Math.sin(ang) * (r - 6);
  const isDay = G.phase === 'day' || G.phase === 'dusk';
  ctx.fillStyle = isDay ? '#ffd94a' : '#dfe6f5';
  circle(ctx, mx, my, 7);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Hari ${G.day}`, cx, cy + r + 20);
  ctx.fillText(PHASE_LABEL[G.phase], cx, cy + r + 35);
}

function iconFor(kind, ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-s / 2, -s / 4, s, s / 2);
    ctx.fillStyle = '#a97c50';
    ctx.beginPath();
    ctx.arc(s / 2, 0, s / 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.moveTo(-s / 2, s / 4);
    ctx.lineTo(-s / 4, -s / 3);
    ctx.lineTo(s / 4, -s / 3);
    ctx.lineTo(s / 2, s / 4);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = '#d94f5c';
    circle(ctx, -s / 5, 0, s / 4);
    circle(ctx, s / 5, -s / 8, s / 4);
    circle(ctx, 0, s / 5, s / 4);
    ctx.fillStyle = '#3f8a34';
    ctx.fillRect(-1, -s / 2, 2, s / 4);
  } else if (kind === 'fiber') {
    ctx.strokeStyle = '#7fae4c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      ctx.moveTo(i * s / 4, s / 3);
      ctx.quadraticCurveTo(i * s / 3, 0, i * s / 2, -s / 3);
    }
    ctx.stroke();
  } else if (kind === 'ember') {
    ctx.fillStyle = '#ff7b2e';
    ctx.beginPath();
    ctx.moveTo(0, -s / 2);
    ctx.quadraticCurveTo(s / 3, 0, 0, s / 3);
    ctx.quadraticCurveTo(-s / 3, 0, 0, -s / 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    circle(ctx, 0, s / 8, s / 6);
  } else if (kind === 'food') {
    ctx.fillStyle = '#c98a3c';
    ellipse(ctx, 0, 0, s / 2.4, s / 3.2);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-s / 2.4, -s / 8, s / 1.2, 2);
  } else if (kind === 'spear') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-s / 3, s / 3);
    ctx.lineTo(s / 3, -s / 3);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(s / 3, -s / 3);
    ctx.lineTo(s / 2, -s / 2);
    ctx.lineTo(s / 4, -s / 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

const SLOT_DEFS = [
  { id: 'wood', label: 'Kayu' },
  { id: 'stone', label: 'Batu' },
  { id: 'berry', label: 'Beri' },
  { id: 'fiber', label: 'Serat' },
  { id: 'ember', label: 'Ember' },
  { id: 'food', label: 'Makanan' },
  { id: 'spear', label: 'Tombak' },
];

function drawHUD(G, ctx) {
  const p = G.player;
  // Top-left: vitals.
  panel(ctx, 12, 12, 250, 64);
  bar(ctx, 22, 22, 230, 15, p.hp / CFG.maxHp, '#c0392b', `HP ${Math.ceil(p.hp)}`);
  bar(ctx, 22, 42, 230, 15, p.hunger / CFG.maxHunger, '#d98a2b', `Lapar ${Math.ceil(p.hunger)}`);
  // Top-centre: clock.
  drawClockDial(G, ctx, CFG.viewW / 2, 40, 26);
  // Top-right: score.
  panel(ctx, CFG.viewW - 262, 12, 250, 64);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Serigala diusir: ${G.score.wolves}`, CFG.viewW - 250, 32);
  ctx.fillText(`Dibangun: ${G.score.crafted}   ·   Hari: ${G.score.days}`, CFG.viewW - 250, 54);
  // Bottom-left: inventory.
  const slotW = 62;
  const slotsW = SLOT_DEFS.length * slotW + 10;
  panel(ctx, 12, CFG.viewH - 66, slotsW, 54);
  SLOT_DEFS.forEach((slot, i) => {
    const x = 12 + 5 + i * slotW + slotW / 2;
    const y = CFG.viewH - 40;
    const owned = slot.id === 'spear' ? p.spear : (p.inv[slot.id] ?? 0) > 0;
    ctx.globalAlpha = owned ? 1 : 0.35;
    iconFor(slot.id, ctx, x, y - 4, 26);
    ctx.fillStyle = '#f2e3c0';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    const count = slot.id === 'spear' ? (p.spear ? '✓' : '–') : String(p.inv[slot.id] ?? 0);
    ctx.fillText(count, x, y + 18);
    ctx.globalAlpha = 1;
  });
  // Bottom-right: craft menu.
  const menuW = 300;
  const menuH = 22 + 5 * 20;
  panel(ctx, CFG.viewW - menuW - 12, CFG.viewH - menuH - 12, menuW, menuH);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('KERAJINAN  (1–5)', CFG.viewW - menuW, CFG.viewH - menuH + 4);
  const costText = (cost) =>
    Object.entries(cost)
      .map(([k, n]) => `${n} ${k === 'wood' ? 'kayu' : k === 'stone' ? 'batu' : k === 'fiber' ? 'serat' : 'beri'}`)
      .join(' + ');
  const recipes = [
    ['1', 'Api Unggun', CFG.cost.campfire],
    ['2', 'Obor', CFG.cost.torch],
    ['3', 'Palisade', CFG.cost.palisade],
    ['4', 'Tombak', CFG.cost.spear],
    ['5', 'Masak (dekat api)', CFG.cost.cook],
  ];
  recipes.forEach(([key, name, cost], i) => {
    const affordable = Object.entries(cost).every(([k, n]) => (p.inv[k] ?? 0) >= n);
    ctx.globalAlpha = affordable ? 1 : 0.45;
    ctx.fillText(`${key}  ${name} — ${costText(cost)}`, CFG.viewW - menuW, CFG.viewH - menuH + 24 + i * 20);
    ctx.globalAlpha = 1;
  });
  // Toasts.
  ctx.textAlign = 'center';
  G.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.life);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(t.text, CFG.viewW / 2, 108 + i * 22);
  });
  ctx.globalAlpha = 1;
  // Early-game hint.
  if (G.day === 1 && G.time < 22 && G.mode === 'play') {
    ctx.fillStyle = 'rgba(242, 227, 192, 0.9)';
    ctx.font = '13px Georgia, serif';
    ctx.fillText('WASD gerak · Klik / E kumpul · 1–5 kerajinan · F beri makan api · Q makan · P jeda · M suara', CFG.viewW / 2, CFG.viewH - 78);
  }
  // Hurt vignette.
  if (p.hurtT > 0.35) {
    ctx.strokeStyle = `rgba(200, 30, 30, ${(p.hurtT - 0.35) * 1.6})`;
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, CFG.viewW, CFG.viewH);
  }
}

function drawTitle(G, ctx) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.62)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERHOLLOW', CFG.viewW / 2, 190);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Penjaga lentera terakhir di lembah', CFG.viewW / 2, 228);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Siang: kumpulkan kayu, batu, beri dan serat. Bangun api, obor dan palisade.', CFG.viewW / 2, 286);
  ctx.fillText('Malam: serigala gloam dan wisp bayangan datang. Jaga api tetap menyala sampai fajar.', CFG.viewW / 2, 312);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('WASD / panah — gerak      Klik / E — kumpul & serang      1–5 — kerajinan', CFG.viewW / 2, 372);
  ctx.fillText('F — beri makan api      Q — makan      P — jeda      M — suara      R — ulang', CFG.viewW / 2, 398);
  const pulse = 0.6 + 0.4 * Math.sin(G.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('— KLIK UNTUK MEMULAI —', CFG.viewW / 2, 470);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(242,227,192,0.75)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('Bertahanlah hari demi hari. Skor: hari bertahan + serigala diusir + barang dibuat.', CFG.viewW / 2, 520);
}

function drawPaused(G, ctx) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.55)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e3c0';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Jeda', CFG.viewW / 2, 330);
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Tekan P untuk melanjutkan', CFG.viewW / 2, 368);
}

function drawGameOver(G, ctx) {
  ctx.fillStyle = 'rgba(10, 4, 8, 0.72)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('Wren Tumbang', CFG.viewW / 2, 220);
  ctx.fillStyle = '#f2e3c0';
  ctx.font = '19px Georgia, serif';
  ctx.fillText(`Lentera padam di malam hari ke-${G.day}.`, CFG.viewW / 2, 262);
  ctx.font = '17px Georgia, serif';
  ctx.fillText(`Hari bertahan: ${G.score.days}    ·    Serigala diusir: ${G.score.wolves}    ·    Barang dibuat: ${G.score.crafted}`, CFG.viewW / 2, 316);
  const total = G.score.days + G.score.wolves + G.score.crafted;
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(`Skor: ${total}`, CFG.viewW / 2, 366);
  const pulse = 0.6 + 0.4 * Math.sin(G.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Tekan R untuk mencoba lagi', CFG.viewW / 2, 430);
  ctx.globalAlpha = 1;
}

// ---- main render ------------------------------------------------------------

export function render(G, ctx) {
  ctx.clearRect(0, 0, CFG.viewW, CFG.viewH);
  drawSky(G, ctx);
  drawGround(G, ctx);
  // Depth-sorted drawables: trees, rocks, bushes, palisades, torches,
  // fire, wolves, wisps and Wren, ordered by their feet.
  const items = [];
  for (const t of G.world.trees) items.push({ y: t.y, fn: () => drawTree(G, ctx, t) });
  for (const r of G.world.rocks) items.push({ y: r.y, fn: () => drawRock(G, ctx, r) });
  for (const b of G.world.bushes) items.push({ y: b.y, fn: () => drawBush(G, ctx, b) });
  for (const p of G.world.palisades) items.push({ y: p.y, fn: () => drawPalisade(G, ctx, p) });
  for (const t of G.world.torches) items.push({ y: t.y, fn: () => drawTorch(G, ctx, t) });
  if (G.fire) items.push({ y: G.fire.y, fn: () => drawFire(G, ctx, G.fire) });
  else items.push({ y: G.firePit.y, fn: () => drawFirePit(G, ctx) });
  for (const w of G.world.wolves) items.push({ y: w.y, fn: () => drawWolf(G, ctx, w) });
  for (const w of G.world.wisps) items.push({ y: w.y, fn: () => drawWisp(G, ctx, w) });
  items.push({ y: G.player.y, fn: () => drawPlayer(G, ctx) });
  items.sort((a, b) => a.y - b.y);
  for (const g of G.world.grass) drawGrassTuft(G, ctx, g);
  for (const item of items) item.fn();
  drawParticles(G, ctx);
  drawRain(G, ctx);
  drawDarkness(G, ctx);
  if (G.mode !== 'title') drawHUD(G, ctx);
  if (G.mode === 'title') drawTitle(G, ctx);
  if (G.mode === 'paused') drawPaused(G, ctx);
  if (G.mode === 'over') drawGameOver(G, ctx);
}
