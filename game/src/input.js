// Keyboard and pointer input. Held keys give steering; one-shot presses
// (start, pause, scan, dock actions) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted
// twice. A click is stored as field coordinates and taken once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const MINE = new Set(['KeyE']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyQ']);
const DOCK_KEYS = { KeyF: 'refuel', KeyR: 'refine', KeyG: 'sell', KeyH: 'repair', KeyT: 'rescue' };

export function createInput(canvas) {
  let left = false;
  let right = false;
  let thrust = false;
  let brake = false;
  let mine = false;
  let actions = 0;
  let dockAction = null;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (MINE.has(event.code)) mine = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (DOCK_KEYS[event.code] && !event.repeat) {
      dockAction = DOCK_KEYS[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (MINE.has(event.code)) mine = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false; right = false; thrust = false; brake = false; mine = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    click = { clientX: event.clientX, clientY: event.clientY };
  });

  return {
    /** Steering this frame: turn -1..1, thrust, brake, mine held. */
    steering() {
      return {
        turn: (right ? 1 : 0) - (left ? 1 : 0),
        thrust,
        brake,
        mine,
      };
    },
    /** True when any steering key is held (cancels autopilot). */
    hasSteering() {
      return left || right || thrust || brake;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The dock action key pressed since the last call, or null. */
    takeDockAction() {
      const taken = dockAction;
      dockAction = null;
      return taken;
    },
    /** The click since the last call, in client pixels, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
