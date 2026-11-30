// FROSTHOLD bootstrap: canvas, game loop, title/pause/game-over
// flow, and the ?shot= presets the screenshots are taken from.
import { CFG } from './config.js';
import { createState, update, applyShot } from './game.js';
import { drawWorld, drawHUD, drawTitle, drawPaused, drawGameOver } from './render.js';
import { bindInput, pressed, consumeClick } from './input.js';
import { unlockAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = CFG.viewW;
canvas.height = CFG.viewH;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const state = createState(seed);
bindInput(canvas);

if (shot) {
  // Deterministic screenshot mode: no audio, no title wait, the
  // preset state renders as-is. The shot is taken by the harness
  // a moment after load, so a few frames of snow drift is fine.
  applyShot(state, shot);
  state.shotMode = true;
} else {
  state.mode = 'title';
}

let last = performance.now();
let frames = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frames++;

  if (state.mode === 'title') {
    // The world behind the title keeps drifting (snow + sun).
    state.time += dt;
    if (consumeClick() || pressed('Space') || pressed('Enter')) {
      state.mode = 'playing';
      unlockAudio();
    }
  } else if (state.mode === 'paused') {
    if (pressed('KeyP') || pressed('Escape')) state.mode = 'playing';
  } else if (state.mode === 'over') {
    if (pressed('KeyR')) {
      const fresh = createState(seed);
      Object.assign(state, fresh);
      state.mode = 'playing';
      unlockAudio();
    }
  } else {
    update(state, dt);
    if (pressed('KeyM')) setMuted(!isMuted());
  }

  drawWorld(ctx, state, state.cam, state.time);
  if (state.mode !== 'title') drawHUD(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'over') drawGameOver(ctx, state);

  requestAnimationFrame(frame);
}

// Expose the state for the maker's own play-tests and harness.
window.__frosthold = { state, frames: () => frames };
requestAnimationFrame(frame);
