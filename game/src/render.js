// All drawing for FROSTHOLD, on one canvas. Snow, ice, pines, the
// aurora, firelight and the HUD live here; the game logic never
// touches a pixel.
import { CFG } from './config.js';
import { clamp, dist } from './random.js';
import { fireGlow, insideShelter } from './world.js';

const SNOW = '#e8eef7';
const SNOW_SHADOW = '#d5deee';

function drawAurora(ctx, w, h, time) {
  // Ribbons of green and violet light, drifting slowly.
  ctx.save();
  ctx.globalAlpha = 0.55;
  for (let band = 0; band < 3; band++) {
    const baseY = h * (0.1 + band * 0.07);
    const hue = band === 1 ? 280 : 140;
    const grad = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 90);
    grad.addColorStop(0, `hsla(${hue}, 80%, 60%, 0)`);
    grad.addColorStop(0.5, `hsla(${hue}, 85%, 62%, 0.5)`);
    grad.addColorStop(1, `hsla(${hue}, 80%, 60%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= w; x += 32) {
      const y =
        baseY +
        Math.sin(x * 0.006 + time * 0.25 + band * 2.1) * 26 +
        Math.sin(x * 0.013 - time * 0.4 + band) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, baseY + 90);
    ctx.lineTo(0, baseY + 90);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(ctx, state, cam, time) {
  const { world, player } = state;
  const dayFrac = state.dayFrac;
  const night = state.isNight;

  // The world is top-down, so there is no visible sky: the time of
  // day reads through the light instead — a warm dusk wash, a dark
  // blue night with the aurora shimmering over the snow, a cold dawn.
  const dusk = dayFrac >= 0.45 && dayFrac < 0.55;
  const dawn = dayFrac >= 0.95;

  // Ground: snow with drifts, then the frozen lake.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = night ? '#b9c4d8' : SNOW;
  ctx.fillRect(cam.x - 20, cam.y - 20, CFG.viewW + 40, CFG.viewH + 40);
  for (const d of world.drifts) {
    if (
      d.x < cam.x - 100 || d.x > cam.x + CFG.viewW + 100 ||
      d.y < cam.y - 100 || d.y > cam.y + CFG.viewH + 100
    ) continue;
    ctx.fillStyle = `rgba(255,255,255,${d.a})`;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r, d.r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(180,195,220,${d.a * 0.7})`;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y + d.r * 0.2, d.r * 0.8, d.r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Frozen lake: pale blue ice with cracks and fishing holes.
  const L = world.lake;
  ctx.fillStyle = night ? '#5d7ea6' : '#a9c8e2';
  ctx.fillRect(L.x, L.y, L.w, L.h);
  ctx.strokeStyle = night ? 'rgba(220,235,255,0.35)' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    const x0 = L.x + 40 + i * (L.w / 7);
    ctx.moveTo(x0, L.y + 14);
    ctx.lineTo(x0 + 60 - i * 8, L.y + L.h - 20);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c4a6b';
  for (const h of world.holes) {
    ctx.beginPath();
    ctx.ellipse(h.x, h.y, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dcebf8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Driftwood logs.
  for (const log of world.logs) {
    if (log.taken) continue;
    ctx.save();
    ctx.translate(log.x, log.y);
    ctx.rotate(log.angle);
    ctx.fillStyle = '#7a5a38';
    ctx.fillRect(-34, -6, 68, 12);
    ctx.fillStyle = '#8f6d45';
    ctx.fillRect(-34, -6, 68, 4);
    ctx.restore();
  }
  // Cloudberry bushes.
  for (const b of world.bushes) {
    ctx.fillStyle = '#3f5a3a';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 15, 0, Math.PI * 2);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#ff9d2e';
      for (let i = 0; i < b.berries; i++) {
        ctx.beginPath();
        ctx.arc(b.x - 6 + i * 12, b.y - 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Rocks.
  for (const r of world.rocks) {
    if (r.hits <= 0) continue;
    ctx.fillStyle = '#8d97a8';
    ctx.beginPath();
    ctx.moveTo(r.x - 16, r.y + 10);
    ctx.lineTo(r.x - 8, r.y - 12);
    ctx.lineTo(r.x + 10, r.y - 10);
    ctx.lineTo(r.x + 17, r.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(r.x - 8, r.y - 12);
    ctx.lineTo(r.x + 10, r.y - 10);
    ctx.lineTo(r.x + 2, r.y - 2);
    ctx.closePath();
    ctx.fill();
  }
  // Snowy pines.
  for (const p of world.pines) {
    if (p.hits <= 0) continue;
    const sway = Math.sin(time * 0.8 + p.sway) * 2;
    ctx.fillStyle = '#5a3a26';
    ctx.fillRect(p.x - 4, p.y, 8, 14);
    ctx.fillStyle = '#2c5238';
    for (let tier = 0; tier < 3; tier++) {
      const wdt = 34 - tier * 9;
      const y0 = p.y - tier * 16;
      ctx.beginPath();
      ctx.moveTo(p.x - wdt / 2 + sway * (tier + 1) * 0.3, y0);
      ctx.lineTo(p.x + sway * (tier + 1) * 0.3, y0 - 26);
      ctx.lineTo(p.x + wdt / 2 + sway * (tier + 1) * 0.3, y0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let tier = 0; tier < 3; tier++) {
      const wdt = 30 - tier * 9;
      const y0 = p.y - tier * 16 - 4;
      ctx.beginPath();
      ctx.moveTo(p.x - wdt / 2, y0);
      ctx.lineTo(p.x, y0 - 8);
      ctx.lineTo(p.x + wdt / 2, y0);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Shelters (igloos).
  for (const s of world.shelters) {
    ctx.fillStyle = '#dfe9f6';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 34, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9fb2cc';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#20242e';
    ctx.fillRect(s.x - 8, s.y - 12, 16, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 20, 30, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Campfires.
  for (const f of world.fires) {
    ctx.fillStyle = '#6b6f78';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 8, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3a28';
    ctx.fillRect(f.x - 20, f.y + 2, 40, 6);
    ctx.fillRect(f.x - 20, f.y + 2, 40, 6);
    if (f.lit) {
      const fl = 1 + Math.sin(time * 9 + f.x) * 0.15;
      const grad = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, 90 * fl);
      grad.addColorStop(0, 'rgba(255,220,120,0.9)');
      grad.addColorStop(0.35, 'rgba(255,150,50,0.45)');
      grad.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 90 * fl, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(f.x - 12, f.y + 6);
      ctx.quadraticCurveTo(f.x - 16, f.y - 18 * fl, f.x, f.y - 26 * fl);
      ctx.quadraticCurveTo(f.x + 16, f.y - 18 * fl, f.x + 12, f.y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(f.x - 6, f.y + 6);
      ctx.quadraticCurveTo(f.x - 8, f.y - 10 * fl, f.x, f.y - 15 * fl);
      ctx.quadraticCurveTo(f.x + 8, f.y - 10 * fl, f.x + 6, f.y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wolves (white, red eyes at night).
  for (const w of state.wolves) {
    const flash = w.hitFlash > 0;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle);
    // Grey-blue body with a dark outline: white fur vanishes on
    // snow, so the wolf needs an edge the eye can follow.
    ctx.fillStyle = flash ? '#ffb3b3' : '#d7dee9';
    ctx.strokeStyle = 'rgba(40,50,70,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -7);
    ctx.lineTo(16, -14);
    ctx.lineTo(19, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, 7);
    ctx.lineTo(16, 14);
    ctx.lineTo(19, 6);
    ctx.closePath();
    ctx.fill();
    // Tail.
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(-30, -6);
    ctx.lineTo(-30, 6);
    ctx.closePath();
    ctx.fill();
    // Eye — big and red at night so a wolf reads on snow.
    ctx.fillStyle = night ? '#ff3b30' : '#20242e';
    ctx.beginPath();
    ctx.arc(19, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The player: a trapper in a red parka, easy to spot on snow.
  const p = player;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.rollT > 0) {
    ctx.rotate(p.angle + time * 18);
  } else {
    ctx.rotate(p.angle);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(20,30,50,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand.
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6a3f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, 10);
    ctx.lineTo(30, -6);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(30, -6);
    ctx.lineTo(38, -10);
    ctx.lineTo(36, -2);
    ctx.closePath();
    ctx.fill();
  }
  // Body: red parka with fur-trimmed hood.
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8e2f24';
  ctx.beginPath();
  ctx.arc(0, 0, 15, -0.6, 0.6);
  ctx.fill();
  ctx.fillStyle = '#f3e2c7';
  ctx.beginPath();
  ctx.arc(10, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.arc(12, -2.5, 1.8, 0, Math.PI * 2);
  ctx.arc(12, 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Torch glow in hand.
  if (p.hasTorch) {
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath();
    ctx.arc(-4, 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Swing arc feedback.
  if (p.swingT > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = `rgba(255,255,255,${p.swingT / 0.22})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, p.hasSpear ? 92 : 62, -1.15, 1.15);
    ctx.stroke();
    ctx.restore();
  }

  // Firelight pools + torch light (additive glow over the world).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of world.fires) {
    const r = fireGlow(f, time);
    if (r <= 0) continue;
    const g = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, r);
    g.addColorStop(0, 'rgba(255,170,60,0.20)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.hasTorch) {
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, CFG.torchLightRadius);
    g.addColorStop(0, 'rgba(255,210,110,0.16)');
    g.addColorStop(1, 'rgba(255,210,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.torchLightRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Night darkness + aurora shimmer over the snow (screen space,
  // so the light reads over the whole tundra, not behind the ground).
  if (night) {
    ctx.fillStyle = 'rgba(8,12,30,0.42)';
    ctx.fillRect(cam.x - 20, cam.y - 20, CFG.viewW + 40, CFG.viewH + 40);
    // Aurora in screen space: cancel the world translation first,
    // or the ribbons land off-screen whenever the camera has moved.
    ctx.save();
    ctx.translate(cam.x, cam.y);
    ctx.globalCompositeOperation = 'lighter';
    drawAurora(ctx, CFG.viewW, CFG.viewH, time);
    ctx.restore();
  } else if (dusk) {
    ctx.fillStyle = 'rgba(232,165,107,0.12)';
    ctx.fillRect(cam.x - 20, cam.y - 20, CFG.viewW + 40, CFG.viewH + 40);
  } else if (dawn) {
    ctx.fillStyle = 'rgba(180,200,235,0.08)';
    ctx.fillRect(cam.x - 20, cam.y - 20, CFG.viewW + 40, CFG.viewH + 40);
  }
  // Blizzard whiteout.
  if (state.blizzard > 0) {
    ctx.fillStyle = `rgba(235,242,252,${0.22 + 0.1 * Math.sin(time * 3)})`;
    ctx.fillRect(cam.x - 20, cam.y - 20, CFG.viewW + 40, CFG.viewH + 40);
  }
  ctx.restore();

  // Falling snow (screen space).
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const wind = state.blizzard > 0 ? 160 : 12;
  for (const fl of world.flakes) {
    const x = (fl.x + time * (fl.drift + wind) * 0.4) % (CFG.viewW + 20);
    const y = (fl.y + time * fl.s * 0.6) % (CFG.viewH + 20);
    ctx.fillRect(x < 0 ? x + CFG.viewW + 20 : x, y < 0 ? y + CFG.viewH + 20 : y, fl.r, fl.r);
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(10,16,30,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${Math.ceil(value)}`, x + 6, y + h / 2 + 0.5);
}

export function drawHUD(ctx, state) {
  const p = state.player;
  const inv = state.inv;
  ctx.save();
  // Top bar.
  ctx.fillStyle = 'rgba(10,16,30,0.62)';
  ctx.fillRect(0, 0, CFG.viewW, 64);
  bar(ctx, 16, 12, 190, 16, p.health / CFG.healthMax, '#e74c3c', 'HP', p.health);
  bar(ctx, 16, 36, 190, 16, p.hunger / CFG.hungerMax, '#f39c12', 'FOOD', p.hunger);
  bar(
    ctx, 222, 12, 190, 16, p.warmth / CFG.warmthMax,
    p.warmth < 30 ? '#e74c3c' : '#5dade2', 'WARMTH', p.warmth,
  );
  bar(ctx, 222, 36, 190, 16, p.stamina / CFG.staminaMax, '#2ecc71', 'RUN', p.stamina);
  // Day + time dial.
  const day = state.day;
  const frac = state.dayFrac;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.isNight ? `NIGHT ${day}` : `DAY ${day}`, 480, 22);
  ctx.fillStyle = state.isNight ? '#9db8e8' : '#ffd970';
  ctx.beginPath();
  ctx.arc(480, 44, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(480, 44, 11, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  // Score.
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`SCORE ${state.score}`, CFG.viewW - 16, 22);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(
    `Days ${state.daysSurvived}  •  Wolves ${state.slain}  •  Gathered ${state.gathered}  •  Built ${state.crafted}`,
    CFG.viewW - 16, 44,
  );
  if (state.blizzard > 0) {
    const warn = '❄ BLIZZARD — seek fire or shelter ❄';
    ctx.font = 'bold 15px sans-serif';
    const ww = ctx.measureText(warn).width + 28;
    ctx.fillStyle = 'rgba(10,16,30,0.7)';
    ctx.fillRect((CFG.viewW - ww) / 2, 72, ww, 26);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(warn, CFG.viewW / 2, 86);
  }
  // Inventory slots, bottom left.
  const items = [
    ['🪵', inv.wood, 'Wood'],
    ['🪨', inv.stone, 'Stone'],
    ['🫐', inv.berry, 'Berry'],
    ['🐟', inv.fish, 'Fish'],
    ['🦊', inv.fur, 'Fur'],
  ];
  ctx.textAlign = 'center';
  items.forEach(([icon, n, label], i) => {
    const x = 30 + i * 74;
    const y = CFG.viewH - 70;
    ctx.fillStyle = 'rgba(10,16,30,0.55)';
    ctx.fillRect(x, y, 62, 56);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, 62, 56);
    ctx.font = '18px sans-serif';
    ctx.fillText(icon, x + 31, y + 18);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${n}`, x + 31, y + 34);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(label, x + 31, y + 48);
  });
  // Craft panel, bottom right.
  const recipes = [
    ['1', 'Campfire', '5🪵 3🪨'],
    ['2', 'Shelter', '6🪵 4🪨'],
    ['3', 'Spear', '3🪵 2🪨'],
    ['4', 'Torch', '1🪵 1🪨'],
    ['5', 'Fur Coat', '4🦊'],
  ];
  ctx.textAlign = 'left';
  recipes.forEach(([key, name, cost], i) => {
    const y = CFG.viewH - 116 + i * 20;
    ctx.fillStyle = 'rgba(10,16,30,0.5)';
    ctx.fillRect(CFG.viewW - 210, y - 9, 194, 18);
    ctx.fillStyle = '#fff';
    ctx.font = '12px sans-serif';
    ctx.fillText(`[${key}] ${name}`, CFG.viewW - 204, y);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'right';
    ctx.fillText(cost, CFG.viewW - 22, y);
    ctx.textAlign = 'left';
  });
  // Toast line (font set before measuring, so the pill fits).
  if (state.toast && state.toastT > 0) {
    ctx.font = 'bold 13px sans-serif';
    const w = ctx.measureText(state.toast).width + 24;
    ctx.fillStyle = 'rgba(10,16,30,0.7)';
    ctx.fillRect((CFG.viewW - w) / 2, CFG.viewH - 128, w, 26);
    ctx.fillStyle = '#ffe08a';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, CFG.viewW / 2, CFG.viewH - 114);
  }
  // Controls hint on a dark pill, so it reads on snow and at night.
  const hint =
    'WASD move · Click / E gather & fight · Q berry · F fish · 1–5 craft · R stoke fire · P pause · M mute';
  ctx.font = '11px sans-serif';
  const hw = ctx.measureText(hint).width + 24;
  ctx.fillStyle = 'rgba(10,16,30,0.6)';
  ctx.fillRect((CFG.viewW - hw) / 2, CFG.viewH - 22, hw, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center';
  ctx.fillText(hint, CFG.viewW / 2, CFG.viewH - 9);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,30,0.55)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FROSTHOLD', CFG.viewW / 2, 220);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#bcd6f5';
  ctx.fillText('Survive the White Night', CFG.viewW / 2, 258);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#e8eef7';
  ctx.fillText(
    'Gather by day. Keep the fire alive. The white wolves hunt at night.',
    CFG.viewW / 2, 300,
  );
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Click to begin — WASD to move, mouse to aim', CFG.viewW / 2, 350);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(
    'Warmth drains in the dark and in blizzards — build a fire, raise a shelter, wear fur.',
    CFG.viewW / 2, 386,
  );
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,30,0.6)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', CFG.viewW / 2, CFG.viewH / 2);
  ctx.font = '16px sans-serif';
  ctx.fillText('Press P to resume', CFG.viewW / 2, CFG.viewH / 2 + 34);
  ctx.restore();
}

export function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,30,0.72)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE COLD TOOK YOU', CFG.viewW / 2, 250);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#bcd6f5';
  ctx.fillText(
    `You survived ${state.daysSurvived} day${state.daysSurvived === 1 ? '' : 's'}  •  Score ${state.score}`,
    CFG.viewW / 2, 300,
  );
  ctx.fillText(
    `Wolves slain ${state.slain}  •  Gathered ${state.gathered}  •  Built ${state.crafted}`,
    CFG.viewW / 2, 332,
  );
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press R to try again', CFG.viewW / 2, 380);
  ctx.restore();
}

export { insideShelter };
