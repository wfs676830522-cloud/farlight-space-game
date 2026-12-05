// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the starfield and asteroids. ?shot=start|play|survey|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_LOG, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { cameraFor, createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all six worlds, then dock at Haven.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.phase === 'won' && world.state.finalScore > best) {
      best = world.state.finalScore;
      saveBest(best);
    }
    announce(world.state.phase === 'won'
      ? `Survey complete. Final score ${world.state.finalScore}.`
      : `Ship lost: ${world.state.lostReason}.`);
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    const field = renderer.toField(click.clientX, click.clientY);
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (world.state.docked) {
      const action = renderer.hitDockButton(field.x, field.y);
      if (action) {
        world.doDockAction(action);
        return;
      }
    }
    if (field.x < 896 && field.x >= 0 && field.y >= 0 && field.y < 720) {
      const cam = cameraFor(world.state.ship.x, world.state.ship.y);
      const wx = field.x + cam.x;
      const wy = field.y + cam.y;
      let target = { x: wx, y: wy };
      let nearest = null;
      let nearestDist = 90;
      for (const body of world.state.bodies) {
        const d = Math.hypot(body.x - wx, body.y - wy);
        if (d < nearestDist) { nearestDist = d; nearest = body; }
      }
      if (nearest) target = { x: nearest.x, y: nearest.y, bodyId: nearest.id };
      world.state.navTarget = target;
      announce(nearest ? `Course set for ${nearest.name}.` : 'Course set.');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) world.startScan();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, thrust: false, brake: false, mine: false, scanPressed: false, dockAction: null }, true);
      return;
    }
    handleClick();
    const steering = input.steering();
    if (input.hasSteering()) {
      world.state.navTarget = null;
      world.state.detour = null;
      world.state.detourFor = null;
    }
    let controls;
    if (world.state.navTarget && !input.hasSteering()) {
      controls = world.autopilotControls() || { turn: 0, thrust: false, brake: true, mine: steering.mine, scanPressed: false, dockAction: null };
      controls.mine = steering.mine;
    } else {
      controls = {
        turn: steering.turn,
        thrust: steering.thrust,
        brake: steering.brake,
        mine: steering.mine,
        scanPressed: false,
        dockAction: null,
      };
    }
    const dockAction = input.takeDockAction();
    if (dockAction === 'refine' && !world.state.docked) world.refineAnywhere();
    else if (dockAction) controls.dockAction = dockAction;
    const events = world.step(STEP, controls, false);
    if (events & EVENT_OVER || events & EVENT_WIN) endGame();
    else if (events & EVENT_HIT) announce(`Hull hit. Hull ${Math.floor(world.state.ship.hull)}.`);
    else if (events & EVENT_LOG) {
      const last = world.state.log[world.state.log.length - 1];
      if (last) announce(last.text);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Farlight. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
