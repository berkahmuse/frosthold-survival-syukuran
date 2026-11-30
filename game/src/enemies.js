// White wolves: the night's threat. They spawn at the map's edge
// after dark, stalk the player, and circle any lit fire instead of
// crossing its light. A spear ends them; a dead wolf leaves fur.
import { CFG } from './config.js';
import { angleDiff, angleTo, clamp, dist } from './random.js';
import { nearestFire } from './world.js';

export function makeWolf(x, y) {
  return {
    x,
    y,
    angle: 0,
    hp: CFG.wolfHealth,
    speed: CFG.wolfSpeed,
    state: 'stalk', // stalk | circle | attack | flee
    attackCd: 0,
    hitFlash: 0,
    howled: false,
    wander: Math.random() * Math.PI * 2,
  };
}

export function spawnPack(world, player, night, rng) {
  const count = Math.min(
    CFG.wolfSpawnNight[Math.min(night - 1, CFG.wolfSpawnNight.length - 1)],
    5,
  );
  const wolves = [];
  for (let i = 0; i < count; i++) {
    // Spawn at a random edge, always a screen away from the player.
    const side = Math.floor(rng() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) {
      x = rng() * CFG.worldW;
      y = 30;
    } else if (side === 1) {
      x = rng() * CFG.worldW;
      y = CFG.worldH - 30;
    } else if (side === 2) {
      x = 30;
      y = rng() * CFG.worldH;
    } else {
      x = CFG.worldW - 30;
      y = rng() * CFG.worldH;
    }
    if (dist(x, y, player.x, player.y) < 500) {
      x = CFG.worldW - x;
      y = CFG.worldH - y;
    }
    wolves.push(makeWolf(x, y));
  }
  return wolves;
}

// One wolf's brain, one frame. Returns 'attack' with a target when
// it lands a bite, else null.
export function updateWolf(w, dt, player, world, time) {
  w.attackCd -= dt;
  if (w.hitFlash > 0) w.hitFlash -= dt;
  const dPlayer = dist(w.x, w.y, player.x, player.y);
  const fire = nearestFire(world, w.x, w.y, CFG.wolfFearRadius + 40);
  const speed = w.speed * (player.night ? 1.12 : 1);

  if (w.state === 'flee') {
    // Bolt for the edge after a spear scare.
    const away = angleTo(player.x, player.y, w.x, w.y);
    w.x += Math.cos(away) * speed * 1.5 * dt;
    w.y += Math.sin(away) * speed * 1.5 * dt;
    w.angle = away;
    if (dPlayer > 700) return null;
    return null;
  }

  // A lit fire between wolf and player: circle it, never cross it.
  if (fire && dPlayer > 130) {
    const dFire = dist(w.x, w.y, fire.x, fire.y);
    const orbit = CFG.wolfFearRadius;
    const toFire = angleTo(w.x, w.y, fire.x, fire.y);
    const tangent = toFire + Math.PI / 2;
    const radial = dFire > orbit ? 1 : -0.6;
    w.x +=
      (Math.cos(tangent) * 0.9 + Math.cos(toFire) * radial) * speed * 0.7 * dt;
    w.y +=
      (Math.sin(tangent) * 0.9 + Math.sin(toFire) * radial) * speed * 0.7 * dt;
    w.angle = angleTo(w.x, w.y, player.x, player.y);
    w.state = 'circle';
    return null;
  }

  // Stalk: close in, pausing to sniff when far.
  const want = angleTo(w.x, w.y, player.x, player.y);
  w.angle += clamp(angleDiff(w.angle, want), -3.2 * dt, 3.2 * dt);
  const approach = dPlayer > 240 ? 0.85 : 1;
  w.x += Math.cos(w.angle) * speed * approach * dt;
  w.y += Math.sin(w.angle) * speed * approach * dt;
  w.x = clamp(w.x, 20, CFG.worldW - 20);
  w.y = clamp(w.y, 20, CFG.worldH - 20);
  w.state = 'stalk';

  if (dPlayer < 34 && w.attackCd <= 0) {
    w.attackCd = CFG.wolfAttackCooldown;
    return 'attack';
  }
  return null;
}

export { clamp };
