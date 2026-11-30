// Crafting for FROSTHOLD. Recipes are data (see config.js); this file
// only checks a wallet of resources, spends it, and applies the
// result to the world or the player.
import { COSTS, RECIPES } from './config.js';

export function canCraft(inv, id) {
  const cost = COSTS[id];
  if (!cost) return false;
  for (const k of Object.keys(cost)) {
    if ((inv[k] || 0) < cost[k]) return false;
  }
  return true;
}

// Spend the cost and build it. Returns a message for the toast line,
// or null when the recipe cannot run.
export function craft(state, id) {
  const cost = COSTS[id];
  const inv = state.inv;
  if (!canCraft(inv, id)) return null;
  for (const k of Object.keys(cost)) inv[k] -= cost[k];

  if (id === 'fire') {
    const a = state.player.angle;
    state.world.fires.push({
      x: state.player.x + Math.cos(a) * 56,
      y: state.player.y + Math.sin(a) * 56,
      fuel: 100,
      lit: true,
    });
    state.crafted++;
    return 'Campfire lit — warmth and light.';
  }
  if (id === 'shelter') {
    const a = state.player.angle;
    state.world.shelters.push({
      x: state.player.x + Math.cos(a) * 70,
      y: state.player.y + Math.sin(a) * 70,
    });
    state.crafted++;
    return 'Snow shelter raised — blizzards cannot reach you here.';
  }
  if (id === 'spear') {
    state.player.hasSpear = true;
    state.crafted++;
    return 'Spear crafted — longer reach, double damage.';
  }
  if (id === 'torch') {
    state.player.hasTorch = true;
    state.crafted++;
    return 'Torch lit — wolves keep their distance.';
  }
  if (id === 'coat') {
    state.player.hasCoat = true;
    state.crafted++;
    return 'Fur coat worn — the cold bites half as hard.';
  }
  return null;
}

export function recipeList() {
  return Object.keys(RECIPES).map((id) => ({
    id,
    name: RECIPES[id].name,
    cost: COSTS[id],
    desc: RECIPES[id].desc,
  }));
}
