// The tundra itself: terrain, gatherables and everything the player
// builds on it. Generation is seeded, so seed 7 always grows the
// same pines on the same drifts.
import { CFG } from './config.js';
import { mulberry32, range, int, clamp, dist } from './random.js';

export function makeWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    pines: [], // {x, y, hits} — 3 hits -> +3 wood
    rocks: [], // {x, y, hits} — 3 hits -> +3 stone
    logs: [], // {x, y, taken} — driftwood, 1 gather -> +2 wood
    bushes: [], // {x, y, berries, regrow} — +2 cloudberries, regrows
    holes: [], // {x, y, cooldown} — ice-fishing holes
    fires: [], // {x, y, fuel, lit}
    shelters: [], // {x, y}
    lake: { x: 0, y: 0, w: 0, h: 0 },
    drifts: [], // soft snow mounds for the look of the ground
    flakes: [], // ambient snowflakes (visual only)
  };

  // A frozen lake across the north of the map, with fishing holes.
  world.lake = {
    x: CFG.worldW * 0.18,
    y: 60,
    w: CFG.worldW * 0.64,
    h: 260,
  };
  for (let i = 0; i < 5; i++) {
    world.holes.push({
      x: world.lake.x + 90 + i * ((world.lake.w - 180) / 4) + range(rng, -30, 30),
      y: world.lake.y + world.lake.h / 2 + range(rng, -60, 60),
      cooldown: 0,
    });
  }

  // Snow drifts scattered for texture.
  for (let i = 0; i < 90; i++) {
    world.drifts.push({
      x: range(rng, 40, CFG.worldW - 40),
      y: range(rng, 40, CFG.worldH - 40),
      r: range(rng, 26, 90),
      a: range(rng, 0.04, 0.12),
    });
  }

  const farFromLake = (x, y) => y > world.lake.y + world.lake.h + 60;
  const farFromSpawn = (x, y) =>
    dist(x, y, CFG.worldW / 2, CFG.worldH * 0.62) > 190;

  // Snowy pines in loose groves, clear of the lake and the spawn.
  for (let i = 0; i < 64; i++) {
    const x = range(rng, 60, CFG.worldW - 60);
    const y = range(rng, 60, CFG.worldH - 60);
    if (!farFromLake(x, y) || !farFromSpawn(x, y)) continue;
    world.pines.push({ x, y, hits: 3, sway: range(rng, 0, Math.PI * 2) });
  }
  // Rocks, same rule.
  for (let i = 0; i < 42; i++) {
    const x = range(rng, 60, CFG.worldW - 60);
    const y = range(rng, 60, CFG.worldH - 60);
    if (!farFromLake(x, y) || !farFromSpawn(x, y)) continue;
    world.rocks.push({ x, y, hits: 3 });
  }
  // Driftwood logs along the lake's southern shore.
  for (let i = 0; i < 14; i++) {
    world.logs.push({
      x: range(rng, world.lake.x, world.lake.x + world.lake.w),
      y: world.lake.y + world.lake.h + range(rng, 18, 70),
      taken: false,
      angle: range(rng, 0, Math.PI),
    });
  }
  // Cloudberry bushes.
  for (let i = 0; i < 20; i++) {
    const x = range(rng, 60, CFG.worldW - 60);
    const y = range(rng, 60, CFG.worldH - 60);
    if (!farFromLake(x, y) || !farFromSpawn(x, y)) continue;
    world.bushes.push({ x, y, berries: 2, regrow: 0 });
  }
  // Ambient flakes, recycled on screen.
  for (let i = 0; i < 220; i++) {
    world.flakes.push({
      x: range(rng, 0, CFG.viewW),
      y: range(rng, 0, CFG.viewH),
      r: range(rng, 1, 3.2),
      s: range(rng, 18, 55),
      drift: range(rng, -14, 14),
    });
  }
  return world;
}

// Nearest gatherable within range of a point, or null.
export function nearestGatherable(world, x, y) {
  let best = null;
  let bestD = CFG.gatherRange;
  const consider = (list, kind, alive) => {
    for (const o of list) {
      if (!alive(o)) continue;
      const d = dist(x, y, o.x, o.y);
      if (d < bestD) {
        bestD = d;
        best = { kind, obj: o, d };
      }
    }
  };
  consider(world.pines, 'pine', (o) => o.hits > 0);
  consider(world.rocks, 'rock', (o) => o.hits > 0);
  consider(world.logs, 'log', (o) => !o.taken);
  consider(world.bushes, 'bush', (o) => o.berries > 0);
  consider(world.holes, 'hole', (o) => o.cooldown <= 0);
  return best;
}

export function nearestFire(world, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const f of world.fires) {
    if (!f.lit) continue;
    const d = dist(x, y, f.x, f.y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

export function nearestShelter(world, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const s of world.shelters) {
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function insideShelter(world, x, y) {
  return nearestShelter(world, x, y, 64) !== null;
}

export function updateWorld(world, dt) {
  for (const b of world.bushes) {
    if (b.berries === 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) {
        b.berries = 2;
        b.regrow = 0;
      }
    }
  }
  for (const h of world.holes) {
    if (h.cooldown > 0) h.cooldown -= dt;
  }
  for (const f of world.fires) {
    if (f.lit) {
      f.fuel -= dt * CFG.fireBurnRate;
      if (f.fuel <= 0) {
        f.fuel = 0;
        f.lit = false;
      }
    }
  }
}

// A lit fire's glow radius right now (flickers a little).
export function fireGlow(f, t) {
  if (!f.lit) return 0;
  const flicker = 1 + Math.sin(t * 7 + f.x) * 0.06 + Math.sin(t * 13) * 0.04;
  return CFG.fireLightRadius * flicker * (0.55 + 0.45 * (f.fuel / CFG.fireFuelMax));
}

export { clamp };
