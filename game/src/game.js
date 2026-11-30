// FROSTHOLD's state machine: title -> playing -> paused / game over,
// plus the day-night cycle, the meters, gathering, combat and the
// deterministic screenshot presets (?shot=...&seed=7).
import { CFG } from './config.js';
import { mulberry32, clamp, dist } from './random.js';
import { makeWorld, nearestGatherable, nearestFire, nearestShelter, insideShelter, updateWorld } from './world.js';
import { spawnPack, updateWolf } from './enemies.js';
import { craft } from './crafting.js';
import { keys, mouse, pressed, consumeClick } from './input.js';
import { sfx, setWind, setFireNear } from './audio.js';

export function createState(seed) {
  const rng = mulberry32(seed);
  const world = makeWorld(seed);
  return {
    seed,
    rng,
    world,
    mode: 'title', // title | playing | paused | over
    time: 0,
    day: 1,
    dayFrac: 0.08, // morning of day 1
    isNight: false,
    nightSpawned: false,
    daysSurvived: 0,
    blizzard: 0,
    blizzardTimer: 38 + rng() * 22,
    wolves: [],
    slain: 0,
    gathered: 0,
    crafted: 0,
    score: 0,
    toast: '',
    toastT: 0,
    fishChannel: 0, // seconds left fishing at a hole
    fishHole: null,
    inv: { wood: 0, stone: 0, berry: 0, fish: 0, fur: 0 },
    player: {
      x: CFG.worldW / 2,
      y: CFG.worldH * 0.62,
      angle: -Math.PI / 2,
      health: CFG.healthMax,
      hunger: CFG.hungerMax,
      warmth: CFG.warmthMax,
      stamina: CFG.staminaMax,
      hasSpear: false,
      hasTorch: false,
      hasCoat: false,
      swingT: 0,
      attackCd: 0,
      rollT: 0,
      rollCd: 0,
      rollDx: 0,
      rollDy: 0,
      hurtT: 0,
    },
    cam: { x: 0, y: 0 },
  };
}

function say(state, msg) {
  state.toast = msg;
  state.toastT = 3.2;
}

function recomputeScore(state) {
  state.score =
    state.daysSurvived * 100 + state.slain * 25 + state.gathered * 2 + state.crafted * 15;
}

function gather(state, target) {
  const p = state.player;
  const inv = state.inv;
  if (!target) return;
  if (target.kind === 'pine') {
    target.obj.hits--;
    inv.wood++;
    state.gathered++;
    sfx.chop();
    say(state, `Chopped pine — +1 wood (${inv.wood})`);
    if (target.obj.hits <= 0) say(state, 'Pine felled — +3 wood in all');
  } else if (target.kind === 'rock') {
    target.obj.hits--;
    inv.stone++;
    state.gathered++;
    sfx.mine();
    say(state, `Mined stone — +1 stone (${inv.stone})`);
  } else if (target.kind === 'log') {
    target.obj.taken = true;
    inv.wood += 2;
    state.gathered += 2;
    sfx.pickup();
    say(state, 'Driftwood gathered — +2 wood');
  } else if (target.kind === 'bush') {
    target.obj.berries = 0;
    target.obj.regrow = 45;
    inv.berry += 2;
    state.gathered += 2;
    sfx.pickup();
    say(state, 'Cloudberries picked — +2 berries');
  } else if (target.kind === 'hole') {
    if (state.fishChannel > 0) return;
    state.fishChannel = 2.5;
    state.fishHole = target.obj;
    say(state, 'Fishing… hold still');
  }
  recomputeScore(state);
}

function swing(state) {
  const p = state.player;
  if (p.attackCd > 0) return;
  p.attackCd = CFG.attackCooldown;
  p.swingT = 0.22;
  sfx.swing();
  const range = p.hasSpear ? CFG.spearRange : CFG.attackRange;
  const dmg = p.hasSpear ? CFG.spearDamage : 1;
  let hitAny = false;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > range + 14) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = ang - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    // A wolf pressed against the player is always in the swing:
    // at point-blank range the arc check would miss a bite that is
    // already on top of you, and a hit must read instantly.
    if (d >= 30 && Math.abs(diff) > CFG.attackArc) continue;
    w.hp -= dmg;
    w.hitFlash = 0.25;
    hitAny = true;
    if (w.hp <= 0) {
      w.state = 'flee';
      w.hp = 0;
      state.slain++;
      state.inv.fur += 2;
      state.gathered += 0;
      sfx.wolfDie();
      say(state, 'Wolf driven off — +2 fur');
      recomputeScore(state);
    }
  }
  if (hitAny) sfx.hit();
}

function eatBerry(state) {
  const p = state.player;
  if (state.inv.berry <= 0) {
    say(state, 'No berries — pick cloudberries first');
    return;
  }
  state.inv.berry--;
  p.hunger = clamp(p.hunger + CFG.berryFood, 0, CFG.hungerMax);
  sfx.eat();
  say(state, `Ate a cloudberry — +${CFG.berryFood} food`);
}

function eatFish(state) {
  const p = state.player;
  if (state.inv.fish <= 0) {
    say(state, 'No fish — fish a hole on the frozen lake');
    return;
  }
  const nearFire = nearestFire(state.world, p.x, p.y, 130);
  state.inv.fish--;
  if (nearFire) {
    p.hunger = clamp(p.hunger + CFG.cookedFood, 0, CFG.hungerMax);
    sfx.eat();
    say(state, `Cooked fish by the fire — +${CFG.cookedFood} food`);
  } else {
    p.hunger = clamp(p.hunger + CFG.fishFood, 0, CFG.hungerMax);
    sfx.eat();
    say(state, `Ate raw fish — +${CFG.fishFood} food (cook it by a fire)`);
  }
}

function stoke(state) {
  const p = state.player;
  const fire = nearestFire(state.world, p.x, p.y, 130);
  if (!fire) {
    say(state, 'No lit fire nearby to stoke');
    return;
  }
  if (state.inv.wood <= 0) {
    say(state, 'No wood to stoke with');
    return;
  }
  if (fire.fuel >= CFG.fireFuelMax) {
    say(state, 'The fire is already roaring');
    return;
  }
  state.inv.wood--;
  fire.fuel = Math.min(CFG.fireFuelMax, fire.fuel + CFG.stokeFuel);
  sfx.fire();
  say(state, 'Stoked the fire — +40 fuel');
}

export function update(state, dt) {
  const p = state.player;
  state.time += dt;
  if (state.toastT > 0) state.toastT -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.attackCd > 0) p.attackCd -= dt;
  if (p.rollCd > 0) p.rollCd -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (state.mode !== 'playing') return;

  // --- day / night ---
  const prevFrac = state.dayFrac;
  state.dayFrac += dt / CFG.dayLength;
  if (state.dayFrac >= 1) {
    state.dayFrac -= 1;
    state.day++;
    state.daysSurvived = state.day - 1;
    state.nightSpawned = false;
    say(state, `Day ${state.day} — the cold deepens`);
    recomputeScore(state);
  }
  state.isNight =
    state.dayFrac >= CFG.nightStart && state.dayFrac < CFG.nightEnd;
  if (state.isNight && !state.nightSpawned) {
    state.nightSpawned = true;
    const pack = spawnPack(state.world, p, state.day, state.rng);
    state.wolves.push(...pack);
    sfx.howl();
    say(state, `Night ${state.day} — white wolves are hunting`);
  }

  // --- blizzards ---
  if (state.blizzard > 0) {
    state.blizzard -= dt;
    setWind(1);
  } else {
    state.blizzardTimer -= dt;
    setWind(state.isNight ? 0.45 : 0.15);
    if (state.blizzardTimer <= 0) {
      state.blizzard =
        CFG.blizzardLengthMin +
        state.rng() * (CFG.blizzardLengthMax - CFG.blizzardLengthMin);
      state.blizzardTimer =
        CFG.blizzardEveryMin +
        state.rng() * (CFG.blizzardEveryMax - CFG.blizzardEveryMin);
      say(state, 'Blizzard! Seek fire or shelter — warmth drains fast');
    }
  }

  // --- movement ---
  let mx = 0;
  let my = 0;
  if (keys.KeyW || keys.ArrowUp) my -= 1;
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  const moving = mx !== 0 || my !== 0;
  const sprinting =
    (keys.ShiftLeft || keys.ShiftRight) && moving && p.stamina > 1;
  if (sprinting) {
    p.stamina = Math.max(0, p.stamina - CFG.sprintDrain * dt);
  } else {
    p.stamina = Math.min(CFG.staminaMax, p.stamina + CFG.sprintRegen * dt);
  }
  if (pressed('Space') && p.rollCd <= 0 && moving) {
    p.rollT = CFG.rollTime;
    p.rollCd = CFG.rollCooldown;
    const len = Math.hypot(mx, my) || 1;
    p.rollDx = mx / len;
    p.rollDy = my / len;
  }
  if (p.rollT > 0) {
    p.rollT -= dt;
    p.x += p.rollDx * CFG.rollSpeed * dt;
    p.y += p.rollDy * CFG.rollSpeed * dt;
  } else if (moving) {
    const len = Math.hypot(mx, my);
    const speed = sprinting ? CFG.playerSprint : CFG.playerSpeed;
    p.x += (mx / len) * speed * dt;
    p.y += (my / len) * speed * dt;
  }
  p.x = clamp(p.x, 24, CFG.worldW - 24);
  p.y = clamp(p.y, 24, CFG.worldH - 24);

  // Aim at the mouse (screen -> world).
  const wx = state.cam.x + mouse.x;
  const wy = state.cam.y + mouse.y;
  if (dist(p.x, p.y, wx, wy) > 4) {
    p.angle = Math.atan2(wy - p.y, wx - p.x);
  }

  // --- gather / fight ---
  if (consumeClick() || pressed('KeyE')) {
    const target = nearestGatherable(state.world, p.x, p.y);
    const wolfNear = state.wolves.some(
      (w) => w.hp > 0 && dist(p.x, p.y, w.x, w.y) < (p.hasSpear ? CFG.spearRange : CFG.attackRange) + 14,
    );
    if (wolfNear) swing(state);
    else if (target) gather(state, target);
    else swing(state);
  }
  if (pressed('KeyQ')) eatBerry(state);
  if (pressed('KeyF')) eatFish(state);
  if (pressed('KeyR')) stoke(state);
  if (pressed('Digit1')) {
    const msg = craft(state, 'fire');
    if (msg) {
      sfx.craft();
      say(state, msg);
    } else say(state, 'Need 5 wood + 3 stone for a campfire');
  }
  if (pressed('Digit2')) {
    const msg = craft(state, 'shelter');
    if (msg) {
      sfx.craft();
      say(state, msg);
    } else say(state, 'Need 6 wood + 4 stone for a shelter');
  }
  if (pressed('Digit3')) {
    if (p.hasSpear) say(state, 'You already carry a spear');
    else {
      const msg = craft(state, 'spear');
      if (msg) {
        sfx.craft();
        say(state, msg);
      } else say(state, 'Need 3 wood + 2 stone for a spear');
    }
  }
  if (pressed('Digit4')) {
    if (p.hasTorch) say(state, 'Your torch is already lit');
    else {
      const msg = craft(state, 'torch');
      if (msg) {
        sfx.craft();
        say(state, msg);
      } else say(state, 'Need 1 wood + 1 stone for a torch');
    }
  }
  if (pressed('Digit5')) {
    if (p.hasCoat) say(state, 'You already wear a fur coat');
    else {
      const msg = craft(state, 'coat');
      if (msg) {
        sfx.craft();
        say(state, msg);
      } else say(state, 'Need 4 fur for a fur coat');
    }
  }
  if (pressed('KeyP')) state.mode = 'paused';
  if (pressed('KeyM')) {
    const { setMuted, isMuted } = awaitImportAudio();
    setMuted(!isMuted());
  }

  // --- fishing channel ---
  if (state.fishChannel > 0) {
    state.fishChannel -= dt;
    if (state.fishChannel <= 0 && state.fishHole) {
      state.fishHole.cooldown = 20;
      state.inv.fish++;
      state.gathered++;
      sfx.splash();
      say(state, 'Caught a fish! (+1 fish)');
      recomputeScore(state);
      state.fishHole = null;
    }
  }

  // --- meters ---
  p.hunger = Math.max(0, p.hunger - CFG.hungerDrain * dt);
  const sheltered = insideShelter(state.world, p.x, p.y);
  const nearFire = nearestFire(state.world, p.x, p.y, 170);
  let warmthDrain = state.isNight ? CFG.warmthDrainNight : CFG.warmthDrainDay;
  if (state.blizzard > 0) warmthDrain = CFG.warmthDrainBlizzard;
  if (p.hasCoat) warmthDrain *= CFG.warmthCoatFactor;
  if (sheltered) warmthDrain = 0;
  p.warmth = clamp(p.warmth - warmthDrain * dt, 0, CFG.warmthMax);
  if (nearFire) {
    p.warmth = clamp(p.warmth + CFG.warmthFireHeal * dt, 0, CFG.warmthMax);
    setFireNear(true);
  } else {
    setFireNear(false);
  }
  if (sheltered) {
    p.warmth = clamp(p.warmth + CFG.warmthShelterHeal * dt, 0, CFG.warmthMax);
  }
  if (p.hunger <= 0) p.health -= CFG.starveDps * dt;
  if (p.warmth <= 0) p.health -= CFG.freezeDps * dt;
  if (nearFire && p.hunger > 0 && p.warmth > 0 && p.health < CFG.healthMax) {
    p.health = Math.min(CFG.healthMax, p.health + CFG.fireHeal * dt);
  }

  // --- wolves ---
  for (const w of state.wolves) {
    if (w.hp <= 0 && w.state === 'flee' && dist(w.x, w.y, p.x, p.y) > 700) {
      continue;
    }
    const bite = updateWolf(w, dt, p, state.world, state.time);
    if (bite === 'attack') {
      p.health -= CFG.wolfDamage;
      p.hurtT = 0.4;
      sfx.hurt();
      // Shove the player a little so a bite reads instantly.
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      p.x = clamp(p.x + Math.cos(a) * 18, 24, CFG.worldW - 24);
      p.y = clamp(p.y + Math.sin(a) * 18, 24, CFG.worldH - 24);
    }
  }
  state.wolves = state.wolves.filter(
    (w) => !(w.hp <= 0 && dist(w.x, w.y, p.x, p.y) > 700),
  );

  updateWorld(state.world, dt);

  // --- camera follows the player ---
  state.cam.x = clamp(
    p.x - CFG.viewW / 2, 0, CFG.worldW - CFG.viewW,
  );
  state.cam.y = clamp(
    p.y - CFG.viewH / 2, 0, CFG.worldH - CFG.viewH,
  );

  if (p.health <= 0) {
    p.health = 0;
    state.mode = 'over';
    sfx.gameover();
    setWind(0.1);
    setFireNear(false);
  }
}

// audio.js is imported statically at the top in the browser build;
// this indirection keeps the mute toggle working when game.js is
// driven from a Node harness without a DOM.
import { setMuted as _setMuted, isMuted as _isMuted } from './audio.js';
function awaitImportAudio() {
  return { setMuted: _setMuted, isMuted: _isMuted };
}

// ---- deterministic screenshot presets (?shot=name&seed=7) ----
// Each preset puts the world in a fixed, readable state: the cover
// shows the title over dawn, the day shot shows gathering + a built
// fire, the night shot shows the aurora, the fire and the wolves,
// and the blizzard shot shows the shelter holding against a storm.
export function applyShot(state, shot) {
  const p = state.player;
  const w = state.world;
  const cx = CFG.worldW / 2;
  const cy = CFG.worldH * 0.62;
  p.x = cx;
  p.y = cy;
  p.angle = -Math.PI / 2;
  if (shot === 'start') {
    state.mode = 'title';
    state.dayFrac = 0.1;
    state.isNight = false;
    return;
  }
  state.mode = 'playing';
  if (shot === 'day') {
    state.dayFrac = 0.3;
    state.isNight = false;
    state.inv = { wood: 12, stone: 8, berry: 4, fish: 2, fur: 1 };
    state.gathered = 14;
    state.crafted = 1;
    p.hasSpear = true;
    w.fires.push({ x: cx + 120, y: cy + 40, fuel: 80, lit: true });
    const pine = w.pines.find((o) => dist(o.x, o.y, cx, cy) < 400);
    if (pine) {
      p.x = pine.x - 50;
      p.y = pine.y + 30;
      p.angle = Math.atan2(pine.y - p.y, pine.x - p.x);
      pine.hits = 1;
    }
    state.toast = 'Chopped pine — +1 wood (13)';
    state.toastT = 99;
  } else if (shot === 'night') {
    state.dayFrac = 0.72;
    state.isNight = true;
    state.nightSpawned = true;
    state.inv = { wood: 9, stone: 6, berry: 2, fish: 3, fur: 4 };
    state.gathered = 31;
    state.crafted = 3;
    p.hasSpear = true;
    p.hasTorch = true;
    p.warmth = 74;
    p.hunger = 68;
    w.fires.push({ x: cx + 90, y: cy - 20, fuel: 82, lit: true });
    w.shelters.push({ x: cx - 170, y: cy + 90 });
    p.x = cx + 30;
    p.y = cy + 60;
    p.angle = Math.atan2(cy - 90 - p.y, cx + 220 - p.x);
    const spots = [
      [cx + 260, cy - 120],
      [cx + 300, cy + 40],
      [cx + 210, cy + 160],
    ];
    for (const [x, y] of spots) {
      const wolf = {
        x, y, angle: Math.atan2(p.y - y, p.x - x), hp: 3,
        speed: CFG.wolfSpeed, state: 'circle', attackCd: 0,
        hitFlash: 0, howled: true, wander: 0,
      };
      state.wolves.push(wolf);
    }
    state.toast = 'Night 1 — white wolves are hunting';
    state.toastT = 99;
  } else if (shot === 'blizzard') {
    state.dayFrac = 0.35;
    state.isNight = false;
    state.day = 2;
    state.daysSurvived = 1;
    state.blizzard = 12;
    state.inv = { wood: 6, stone: 5, berry: 3, fish: 1, fur: 6 };
    state.gathered = 48;
    state.crafted = 4;
    p.hasSpear = true;
    p.hasCoat = true;
    p.warmth = 58;
    p.hunger = 71;
    w.fires.push({ x: cx + 80, y: cy + 10, fuel: 64, lit: true });
    w.shelters.push({ x: cx - 60, y: cy + 110 });
    p.x = cx + 10;
    p.y = cy + 80;
    p.angle = Math.atan2(cy + 10 - p.y, cx + 80 - p.x);
    const wolf = {
      x: cx + 160, y: cy - 40, angle: Math.atan2(p.y - (cy - 40), p.x - (cx + 160)),
      hp: 3, speed: CFG.wolfSpeed, state: 'stalk', attackCd: 0,
      hitFlash: 0, howled: true, wander: 0,
    };
    state.wolves.push(wolf);
    state.toast = 'Blizzard! Seek fire or shelter — warmth drains fast';
    state.toastT = 99;
  }
  // Point the camera at the player for the shot.
  state.cam.x = clamp(p.x - CFG.viewW / 2, 0, CFG.worldW - CFG.viewW);
  state.cam.y = clamp(p.y - CFG.viewH / 2, 0, CFG.worldH - CFG.viewH);
  recomputeScore(state);
}
