// input.js — keyboard input for VOIDSLING IX "SUNSET TIDE", no DOM outside
// the key listeners. One job: turn physical keys into the small input object
// the simulation reads each fixed step. Pressed flags (burst / orbit / ride /
// restart) are edge-triggered: true for exactly one step when the key goes
// down, then cleared by the loop that consumes them.
//
// Keys: arrows or WASD steer (left/right turn, up thrusts, down brakes),
// [B] BURST, [O] ORBIT LOCK, [T] TIDE RIDE, [R] instant restart, [Space]
// also thrusts.

/** The keys we listen for, by KeyboardEvent.code. */
const KEYS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'thrust',
  KeyW: 'thrust',
  Space: 'thrust',
  ArrowDown: 'brake',
  KeyS: 'brake',
  KeyB: 'burst',
  KeyO: 'orbit',
  KeyT: 'ride',
  KeyR: 'restart',
};

/**
 * Attach keyboard listeners to a window (or any EventTarget with
 * addEventListener) and return the live input object plus a consume() that
 * clears the edge-triggered flags after the simulation reads them.
 */
export function createInput(target = globalThis.window) {
  const held = { left: false, right: false, thrust: false, brake: false };
  const pressed = { burst: false, orbit: false, ride: false, restart: false };

  function onKeyDown(ev) {
    const name = KEYS[ev.code];
    if (!name) return;
    ev.preventDefault();
    if (name === 'burst' || name === 'orbit' || name === 'ride' || name === 'restart') {
      if (!ev.repeat) pressed[name] = true;
    } else {
      held[name] = true;
    }
  }

  function onKeyUp(ev) {
    const name = KEYS[ev.code];
    if (!name) return;
    if (name in held) held[name] = false;
  }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);

  return {
    /** The frame's input: thrust -1..1, boost, and the pressed flags. */
    read() {
      return {
        thrust: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        boost: held.thrust,
        brake: held.brake,
        burst: pressed.burst,
        orbit: pressed.orbit,
        ride: pressed.ride,
        restart: pressed.restart,
      };
    },
    /** Clear the edge-triggered flags after the simulation consumed them. */
    consume() {
      pressed.burst = false;
      pressed.orbit = false;
      pressed.ride = false;
      pressed.restart = false;
    },
    /** Detach the listeners (tests and teardown). */
    destroy() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
    },
  };
}
