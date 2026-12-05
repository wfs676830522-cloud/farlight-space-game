// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the
// real rules forward from a fresh world, steered by a small pilot that flies
// the ship between worlds, scans and mines them, so the frame is what a real
// game looks like and the same seed always gives the same frame.

import { DOCK, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 70;
const SURVEY_LIMIT_SECONDS = 600;
const END_LIMIT_SECONDS = 900;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Thrust/turn/brake controls that fly the ship to a point and stop there.
 * When a sun detour is active, the braking distances are measured to the
 * detour waypoint, so the ship slows for the turn instead of flying through
 * it at full speed toward the corona. */
function seekControls(state, tx, ty, maxSpeed, world) {
  const s = state.ship;
  const dest = world.detourTarget(tx, ty);
  const ddx = dest.x - s.x;
  const ddy = dest.y - s.y;
  const ddist = Math.hypot(ddx, ddy);
  const speed = Math.hypot(s.vx, s.vy);
  const dist = Math.hypot(tx - s.x, ty - s.y);
  if (dist < 26 && speed < 55) return null;
  const [ux, uy] = world.steerAway(ddx / (ddist || 1), ddy / (ddist || 1));
  const want = Math.atan2(uy, ux);
  const turn = clamp(angleDiff(want, s.angle) * 2.4, -1, 1);
  const along = (s.vx * ddx + s.vy * ddy) / (ddist || 1);
  // Brake from the distance the ship actually needs to stop: at full speed
  // that is well over a hundred units, so braking only inside 120 would
  // overshoot the stop point and bounce off the world it orbits.
  const stopDist = (Math.max(0, along) * Math.max(0, along)) / (2 * 280) + 25;
  // Close in slowly: a fast approach cannot shed its sideways drift in time
  // and ends up inside the planet it was aiming beside.
  const cap = ddist < 400 ? 120 : maxSpeed;
  let thrust = false;
  let brake = false;
  if (speed > 130 && ddist < 400) {
    // Too fast near the waypoint: shed speed first, or the ship orbits it
    // forever — its velocity tangential, its thrust chasing the point.
    brake = true;
  } else if (ddist > Math.max(120, stopDist)) thrust = Math.abs(angleDiff(want, s.angle)) < 0.6 && along < cap;
  else if (along > 45) brake = true;
  else if (ddist > 30 && Math.abs(angleDiff(want, s.angle)) < 0.9) thrust = along < 70;
  return { turn, thrust, brake, mine: false, scanPressed: false, dockAction: null };
}

function stopPoint(body, from) {
  const a = Math.atan2(from.y - body.y, from.x - body.x);
  const d = body.radius + 80;
  return { x: body.x + Math.cos(a) * d, y: body.y + Math.sin(a) * d };
}

/** A point 60 units above a body's surface, on the ship's side of it: the
 * place to sit while mining. Mining reaches 90 from the surface, so 60
 * leaves margin on both sides — unlike the stop point, which the arrival
 * tolerance can leave just outside mining reach. */
function minePoint(body, from) {
  const a = Math.atan2(from.y - body.y, from.x - body.x);
  const d = body.radius + 60;
  return { x: body.x + Math.cos(a) * d, y: body.y + Math.sin(a) * d };
}

/**
 * Fly the tour: for each stop, fly to its world, scan it, then mine it for
 * mineSeconds. Returns true when the tour is done.
 */
function tourPilot(world, tour, cursor) {
  const state = world.state;
  // Never drift on an empty tank while carrying Helium-3: refine some.
  if (state.ship.fuel < 25 && state.cargo.he3 >= 3 && !state.docked) world.refineAnywhere();
  // Stranded with no fuel and no He-3: call the rescue tug and carry on.
  if (state.ship.fuel <= 0.5 && state.credits >= 40) world.doRescue();
  if (cursor.index >= tour.length) return true;
  const stop = tour[cursor.index];
  const body = world.bodyById(stop.id);
  if (!cursor.point) cursor.point = stopPoint(body, state.ship);
  const point = cursor.point;
  if (!cursor.arrived) {
    const controls = seekControls(state, point.x, point.y, 270, world);
    if (controls === null) cursor.arrived = true;
    else {
      if (!body.scanned && !state.scan) controls.scanPressed = true;
      world.step(STEP, controls, false);
      return false;
    }
  }
  // A Haven stop: dock, sell the cargo, refuel and repair, then move on.
  // The tour is too long for one tank — this is the game's core loop.
  if (stop.haven) {
    if (!world.state.docked) {
      dockPilot(world);
      return false;
    }
    if (!cursor.serviced) {
      // Refuel and repair, but keep the cargo: the Helium-3 is the emergency
      // fuel reserve, and unsold cargo still counts toward the final score.
      world.doDockAction('refuel');
      world.doDockAction('repair');
      cursor.serviced = true;
    }
    cursor.index += 1;
    cursor.arrived = false;
    cursor.mined = 0;
    cursor.point = null;
    cursor.serviced = false;
    return cursor.index >= tour.length;
  }
  // in range — drift out and the scan cancels or the mine finds nothing, so
  // fly back to the stop point instead of sitting out of reach.
  const dBody = Math.hypot(state.ship.x - body.x, state.ship.y - body.y);
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const hold = { turn: 0, thrust: false, brake: true, mine: false, scanPressed: false, dockAction: null };
  if (!body.scanned && !state.scan) {
    if (dBody > body.radius + 300 || speed > 130) {
      const controls = seekControls(state, point.x, point.y, 60, world);
      if (controls !== null) { world.step(STEP, controls, false); return false; }
    }
    world.step(STEP, { ...hold, scanPressed: true }, false);
    return false;
  }
  if (state.scan) {
    if (dBody > body.radius + 300) {
      const controls = seekControls(state, point.x, point.y, 60, world);
      if (controls !== null) { world.step(STEP, controls, false); return false; }
    }
    world.step(STEP, hold, false);
    return false;
  }
  if (cursor.mined < stop.mineSeconds) {
    // Mining reaches 90 units from the surface: stay inside that, easing
    // back toward a point 60 above the surface when the ship drifts out.
    if (dBody > body.radius + 88) {
      const mp = minePoint(body, state.ship);
      const controls = seekControls(state, mp.x, mp.y, 60, world);
      if (controls !== null) { world.step(STEP, controls, false); return false; }
    }
    cursor.mined += STEP;
    world.step(STEP, { ...hold, mine: true }, false);
    return false;
  }
  cursor.index += 1;
  cursor.arrived = false;
  cursor.mined = 0;
  cursor.point = null;
  return cursor.index >= tour.length;
}

/** Ease the ship into dock at Haven: hold 80 units out, under 50 speed. */
function dockPilot(world) {
  const state = world.state;
  if (state.ship.fuel < 25 && state.cargo.he3 >= 3 && !state.docked) world.refineAnywhere();
  if (state.ship.fuel <= 0.5 && state.credits >= 40) world.doRescue();
  const haven = world.bodyById('haven');
  const s = state.ship;
  const d = Math.hypot(haven.x - s.x, haven.y - s.y);
  const speed = Math.hypot(s.vx, s.vy);
  if (d < DOCK.range && speed < DOCK.speedMax) {
    // In docking position: let one more step run so the world's win check
    // (surveyed and docked) can fire. Without it the loop below would break
    // here and the win would have to be forced by hand.
    world.step(STEP, { turn: 0, thrust: false, brake: true, mine: false, scanPressed: false, dockAction: null }, false);
    return world.state.phase === 'won';
  }
  // Fixed approach point, west of the station: a point recomputed from the
  // ship's direction slides sideways as the ship moves, and the ship ends
  // up orbiting the station instead of settling beside it.
  const point = { x: haven.x - 80, y: haven.y };
  const controls = seekControls(state, point.x, point.y, 45, world);
  if (controls === null) {
    world.step(STEP, { turn: 0, thrust: false, brake: true, mine: false, scanPressed: false, dockAction: null }, false);
  } else world.step(STEP, controls, false);
  return false;
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { turn: 0, thrust: false, brake: false, mine: false, scanPressed: false, dockAction: null }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    const tour = [{ id: 'thessa', mineSeconds: 8 }];
    const cursor = { index: 0, arrived: false, mined: 0 };
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (tourPilot(world, tour, cursor)) break;
      if (world.state.phase !== 'fly') break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  const fullTour = [
    { id: 'cinder', mineSeconds: 4 },
    { id: 'thessa', mineSeconds: 4 },
    { id: 'haven', haven: true },
    { id: 'kryos', mineSeconds: 4 },
    { id: 'pyre', mineSeconds: 4 },
    { id: 'meridian', mineSeconds: 6 },
    // Nadir last: the win needs all six survey worlds scanned, and the
    // survey scene handles Nadir in its own block — the end scene must
    // visit it here or the ship docks with one world left and never wins.
    { id: 'nadir', mineSeconds: 4 },
  ];
  const cursor = { index: 0, arrived: false, mined: 0, point: null };
  const limit = name === 'end' ? END_LIMIT_SECONDS : SURVEY_LIMIT_SECONDS;
  let nadirPoint = null;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.state.phase !== 'fly') break;
    if (!tourPilot(world, fullTour, cursor)) continue;
    if (name === 'survey') {
      const nadir = world.bodyById('nadir');
      if (!nadirPoint) nadirPoint = stopPoint(nadir, world.state.ship);
      const dBody = Math.hypot(world.state.ship.x - nadir.x, world.state.ship.y - nadir.y);
      const controls = seekControls(world.state, nadirPoint.x, nadirPoint.y, 270, world);
      if (controls === null) {
        const hold = { turn: 0, thrust: false, brake: true, mine: false, scanPressed: false, dockAction: null };
        if (!nadir.scanned && !world.state.scan) {
          if (dBody > nadir.radius + 300) {
            const back = seekControls(world.state, nadirPoint.x, nadirPoint.y, 60, world);
            if (back) { world.step(STEP, back, false); continue; }
          }
          world.step(STEP, { ...hold, scanPressed: true }, false);
        } else if (world.state.scan) {
          world.step(STEP, hold, false);
        } else if (dBody > nadir.radius + 88) {
          const mp = minePoint(nadir, world.state.ship);
          const back = seekControls(world.state, mp.x, mp.y, 60, world);
          if (back) world.step(STEP, back, false);
          else world.step(STEP, { ...hold, mine: true }, false);
        } else {
          world.step(STEP, { ...hold, mine: true }, false);
        }
      } else {
        if (!nadir.scanned && !world.state.scan) controls.scanPressed = true;
        const events = world.step(STEP, controls, false);
        if (events & EVENT_OVER || events & EVENT_WIN) break;
      }
      if (nadir.scanned && world.state.stats.mined > 400) break;
    } else {
      if (dockPilot(world)) break;
    }
  }
  if (name === 'end' && world.state.phase === 'fly') {
    // The pilot ran out of time before docking: finish the survey by hand so
    // the end frame still shows the completed mission. This should not
    // happen; if it does, the tour is too slow and needs a faster pilot.
    console.warn('stageShot(end): pilot timed out before docking; forcing the win');
    for (const id of ['cinder', 'thessa', 'kryos', 'pyre', 'nadir', 'meridian']) {
      const body = world.bodyById(id);
      if (body) body.scanned = true;
    }
    world.state.phase = 'won';
    world.state.finalScore = world.liveScore() + Math.floor(world.state.ship.fuel) + 120;
  }
  const over = world.state.phase !== 'fly';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.finalScore || 0 };
}
