// main.js — the game loop for VOIDSLING IX "SUNSET TIDE". One job: run the
// fixed-step simulation and hand its state to the renderer every animation
// frame, at the field's native 1280x720. Restart is instant: [R] builds a
// fresh world from the same seed and play resumes on the next frame, no
// loading, no menu.
//
// The loop is the only file that touches the DOM: it owns the canvas, the
// resize, the input, and the ?shot= query the screenshot tool uses to freeze
// a named frame (cover / pick / gameover / tide) with the saved run snapshot.

import { FIELD, STEP, SAVE_STATE } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { shotWorld } from './shots.js';

/** Read the ?shot= query: cover | pick | gameover | tide | null. */
function shotFromQuery() {
  const q = new URLSearchParams(globalThis.location?.search ?? '');
  const shot = q.get('shot');
  return shot === 'cover' || shot === 'pick' || shot === 'gameover' || shot === 'tide' ? shot : null;
}

/** Start the game on a canvas element. Returns a handle with destroy(). */
export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const shot = shotFromQuery();
  // A frozen shot replays the saved run snapshot exactly; live play starts
  // from the same snapshot and then runs free.
  let world = shot ? shotWorld(shot) : createWorld(1);
  const input = createInput(globalThis.window);
  let acc = 0;
  let last = performance.now();
  let raf = 0;
  let running = true;

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (shot) {
      // Frozen frame: draw the shot world once, never step it.
      render(ctx, world, shot);
      return;
    }
    acc += dt;
    while (acc >= STEP) {
      const inp = input.read();
      if (inp.restart) {
        world = createWorld(1);
        input.consume();
        acc = 0;
        break;
      }
      stepWorld(world, inp, STEP);
      input.consume();
      acc -= STEP;
      if (world.gameOver) break;
    }
    render(ctx, world, null);
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const scale = Math.min(
      globalThis.innerWidth / FIELD.width,
      globalThis.innerHeight / FIELD.height,
    );
    canvas.width = FIELD.width;
    canvas.height = FIELD.height;
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  }

  resize();
  globalThis.addEventListener('resize', resize);
  if (shot) {
    render(ctx, world, shot);
  } else {
    raf = requestAnimationFrame(frame);
  }

  return {
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      globalThis.removeEventListener('resize', resize);
      input.destroy();
    },
  };
}

// Boot when loaded as the page's module: the canvas is #game.
if (globalThis.document) {
  const canvas = globalThis.document.getElementById('game');
  if (canvas) startGame(canvas);
}

// Keep the save state reachable for the checks: the snapshot is the proof.
export { SAVE_STATE };
