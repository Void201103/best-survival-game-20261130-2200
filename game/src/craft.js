// EMBERHOLLOW — crafting.
// Five recipes, each a small trade of one resource for safety. Crafting
// is the game's central choice: wood burned as fuel cannot become a
// palisade, and a berry eaten raw cannot become a cooked meal.

import { CFG } from './config.js';
import { sfx } from './audio.js';
import { addFloat, toast } from './world.js';

export const RECIPES = [
  { key: 'Digit1', id: 'campfire', name: 'Api Unggun', cost: CFG.cost.campfire, note: 'Cahaya + aman' },
  { key: 'Digit2', id: 'torch', name: 'Obor', cost: CFG.cost.torch, note: 'Cahaya kecil' },
  { key: 'Digit3', id: 'palisade', name: 'Palisade', cost: CFG.cost.palisade, note: 'Halangi serigala' },
  { key: 'Digit4', id: 'spear', name: 'Tombak', cost: CFG.cost.spear, note: 'Serang 2x lipat' },
  { key: 'Digit5', id: 'cook', name: 'Masak', cost: CFG.cost.cook, note: 'Dekat api, 2 dtk' },
];

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, n]) => (inv[item] ?? 0) >= n);
}

function pay(inv, cost) {
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
}

// Try to craft recipe `id`. Cooking is the only recipe that takes time:
// it starts a 2-second cook that completes in main.js. Returns true
// when the craft started (or finished instantly).
export function tryCraft(G, id) {
  const p = G.player;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return false;
  if (id === 'cook') {
    if (p.cooking) return false;
    if (!G.fire || !G.fire.lit || Math.hypot(p.x - G.fire.x, p.y - G.fire.y) > 130) {
      toast(G, 'Masak butuh api unggun yang menyala — berdiri dekat api.');
      return false;
    }
    if (!canAfford(p.inv, recipe.cost)) {
      toast(G, 'Butuh 1 beri untuk dimasak.');
      return false;
    }
    pay(p.inv, recipe.cost);
    p.cooking = CFG.cookTime;
    sfx.cook();
    return true;
  }
  if (!canAfford(p.inv, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => (p.inv[item] ?? 0) < n)
      .map(([item, n]) => `${n - (p.inv[item] ?? 0)} ${item}`)
      .join(', ');
    toast(G, `Kurang: ${missing} untuk ${recipe.name}.`);
    return false;
  }
  if (id === 'campfire') {
    if (G.fire) {
      toast(G, 'Api unggun sudah ada — beri makan dengan F.');
      return false;
    }
    pay(p.inv, recipe.cost);
    // The fire is always built in the stone pit at the valley's heart.
    G.fire = {
      x: G.firePit.x,
      y: G.firePit.y,
      fuel: CFG.fireMaxFuel,
      maxFuel: CFG.fireMaxFuel,
      lit: true,
    };
    G.score.crafted += 1;
    addFloat(G, G.fire.x, G.fire.y - 30, 'Api menyala!', '#ffb347');
    sfx.craft();
    return true;
  }
  if (id === 'torch') {
    pay(p.inv, recipe.cost);
    const a = p.face + Math.PI / 2;
    G.world.torches.push({ x: p.x + Math.cos(a) * 40, y: p.y + Math.sin(a) * 40 });
    G.score.crafted += 1;
    addFloat(G, p.x, p.y - 34, '+1 Obor');
    sfx.craft();
    return true;
  }
  if (id === 'palisade') {
    pay(p.inv, recipe.cost);
    const a = p.face;
    G.world.palisades.push({ x: p.x + Math.cos(a) * 44, y: p.y + Math.sin(a) * 44, angle: a });
    G.score.crafted += 1;
    addFloat(G, p.x, p.y - 34, '+1 Palisade');
    sfx.craft();
    return true;
  }
  if (id === 'spear') {
    if (p.spear) {
      toast(G, 'Kamu sudah membawa tombak.');
      return false;
    }
    pay(p.inv, recipe.cost);
    p.spear = true;
    G.score.crafted += 1;
    addFloat(G, p.x, p.y - 34, 'Tombak dibuat!');
    sfx.craft();
    return true;
  }
  return false;
}

// Called every frame while a cook is running. Returns true the frame
// the meal finishes.
export function updateCooking(G, dt) {
  const p = G.player;
  if (!p.cooking) return false;
  if (!G.fire || !G.fire.lit) {
    p.cooking = 0;
    toast(G, 'Api padam — masakan gagal.');
    return false;
  }
  p.cooking -= dt;
  if (p.cooking <= 0) {
    p.cooking = 0;
    p.inv.food += 1;
    G.score.crafted += 1;
    addFloat(G, G.fire.x, G.fire.y - 34, '+1 Makanan masak', '#ffd27a');
    toast(G, 'Makanan masak siap — tekan Q untuk makan.');
    sfx.cook();
    return true;
  }
  return false;
}

// Eat the best food available: a cooked meal first, else a raw berry.
export function eatFood(G) {
  const p = G.player;
  if (p.inv.food > 0) {
    p.inv.food -= 1;
    p.hunger = Math.min(CFG.maxHunger, p.hunger + CFG.foodHunger);
    p.hp = Math.min(CFG.maxHp, p.hp + CFG.foodHeal);
    addFloat(G, p.x, p.y - 34, `+${CFG.foodHunger} lapar, +${CFG.foodHeal} HP`, '#9be37e');
    sfx.eat();
    return true;
  }
  if (p.inv.berry > 0) {
    p.inv.berry -= 1;
    p.hunger = Math.min(CFG.maxHunger, p.hunger + CFG.berryHunger);
    addFloat(G, p.x, p.y - 34, `+${CFG.berryHunger} lapar`, '#ff9db0');
    sfx.eat();
    return true;
  }
  toast(G, 'Tidak ada makanan — kumpulkan beri dulu.');
  return false;
}

// Feed the fire (F): one wood becomes fuel, or two wood relight it.
export function feedFire(G) {
  const p = G.player;
  const fire = G.fire;
  if (!fire || Math.hypot(p.x - fire.x, p.y - fire.y) > 120) {
    toast(G, 'Berdiri dekat api unggun untuk memberinya makan.');
    return false;
  }
  if (!fire.lit) {
    if (p.inv.wood < CFG.fireRelightWood) {
      toast(G, `Butuh ${CFG.fireRelightWood} kayu untuk menyalakan api lagi.`);
      return false;
    }
    p.inv.wood -= CFG.fireRelightWood;
    fire.lit = true;
    fire.fuel = CFG.fireRelightFuel;
    addFloat(G, fire.x, fire.y - 34, 'Api menyala lagi!', '#ffb347');
    sfx.craft();
    return true;
  }
  if (p.inv.wood < 1) {
    toast(G, 'Tidak ada kayu untuk bahan bakar.');
    return false;
  }
  p.inv.wood -= 1;
  fire.fuel = Math.min(fire.maxFuel, fire.fuel + CFG.fireFuelPerWood);
  addFloat(G, fire.x, fire.y - 34, `+${CFG.fireFuelPerWood} bahan bakar`, '#ffb347');
  sfx.chop();
  return true;
}
