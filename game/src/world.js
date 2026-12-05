// FARLIGHT's rules and state, with no drawing and no browser in it: the ship,
// the bodies, mining, scanning, docking, fuel, hull, the discovery log and
// the win and loss conditions. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld.

import {
  BELTS, BODIES, DOCK, MINE, PAR_SECONDS, PRICE, SCAN, SHIP, START_CREDITS,
  SURVEY_IDS, WORLD,
} from './config.js';
import { createRandom, range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_LOG = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;

const TAU = Math.PI * 2;
const PARTICLE_POOL = 160;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function cargoValue(cargo) {
  return cargo.ti * PRICE.sell.ti + cargo.he3 * PRICE.sell.he3
    + cargo.xeno * PRICE.sell.xeno + cargo.art * PRICE.sell.art;
}

export function createWorld(seed) {
  const state = {
    seed,
    time: 0,
    phase: 'fly',
    lostReason: '',
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false, invulnerable: 0 },
    credits: START_CREDITS,
    cargo: { ti: 0, he3: 0, xeno: 0, art: 0 },
    bodies: [],
    asteroids: [],
    particles: [],
    log: [],
    score: 0,
    finalScore: 0,
    navTarget: null,
    detour: null,
    detourFor: null,
    scan: null,
    mining: null,
    docked: false,
    strandedTimer: 0,
    lastHitLog: -10,
    stats: { mined: 0, scanned: 0, rescued: 0 },
  };
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    state.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }

  function addLog(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 40) state.log.shift();
    return EVENT_LOG;
  }

  function formatTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function bodyById(id) {
    for (const body of state.bodies) if (body.id === id) return body;
    return null;
  }

  function reset() {
    const random = createRandom(seed);
    state.time = 0;
    state.phase = 'fly';
    state.lostReason = '';
    state.ship.x = 1150;
    state.ship.y = 1040;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.ship.fuel = SHIP.fuelMax;
    state.ship.hull = SHIP.hullMax;
    state.ship.thrusting = false;
    state.ship.invulnerable = 0;
    state.credits = START_CREDITS;
    state.cargo = { ti: 0, he3: 0, xeno: 0, art: 0 };
    state.score = 0;
    state.finalScore = 0;
    state.navTarget = null;
    state.detour = null;
    state.detourFor = null;
    state.scan = null;
    state.mining = null;
    state.docked = false;
    state.strandedTimer = 0;
    state.lastHitLog = -10;
    state.stats = { mined: 0, scanned: 0, rescued: 0 };
    state.log = [];
    state.bodies = BODIES.map((def) => ({
      ...def,
      palette: def.palette,
      remaining: { ...def.deposits },
      scanned: false,
      salvageTaken: false,
      anomalyDone: false,
      spin: random() * TAU,
    }));
    state.asteroids = [];
    for (const belt of BELTS) {
      for (let i = 0; i < belt.count; i += 1) {
        const a = random() * TAU;
        const r = Math.sqrt(random()) * belt.radius;
        const kind = random() < 0.6 ? 'ti' : 'he3';
        const shape = [];
        const points = 7 + Math.floor(random() * 4);
        for (let p = 0; p < points; p += 1) shape.push(range(random, 0.72, 1.18));
        state.asteroids.push({
          x: belt.x + Math.cos(a) * r,
          y: belt.y + Math.sin(a) * r,
          vx: range(random, -6, 6),
          vy: range(random, -6, 6),
          radius: range(random, 10, 22),
          angle: random() * TAU,
          spin: range(random, -0.25, 0.25),
          shape,
          kind,
          amount: kind === 'ti' ? Math.floor(range(random, 14, 28)) : Math.floor(range(random, 8, 18)),
        });
      }
    }
    for (const p of state.particles) p.active = false;
    addLog('Mission briefing: survey all six worlds, then dock at Haven.');
    addLog('Fuel is life. Thrust burns it; Haven sells it back.');
  }

  function spawnParticle(x, y, vx, vy, life, size, color) {
    for (const p of state.particles) {
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.size = size; p.color = color;
      return;
    }
  }

  function thrustParticles() {
    const s = state.ship;
    const bx = s.x - Math.cos(s.angle) * 16;
    const by = s.y - Math.sin(s.angle) * 16;
    const spread = 0.5;
    const a = s.angle + Math.PI + (Math.random() - 0.5) * spread;
    const speed = range(Math.random, 60, 130);
    spawnParticle(bx, by, Math.cos(a) * speed, Math.sin(a) * speed, range(Math.random, 0.25, 0.5), range(Math.random, 1.5, 3), Math.random() < 0.5 ? '#ffb347' : '#37c8e8');
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * TAU;
      const v = range(Math.random, speed * 0.4, speed);
      spawnParticle(x, y, Math.cos(a) * v, Math.sin(a) * v, range(Math.random, 0.3, 0.8), range(Math.random, 1.5, 3.5), color);
    }
  }

  function nearestMineable() {
    const s = state.ship;
    let best = null;
    let bestDist = Infinity;
    for (const body of state.bodies) {
      const left = Object.values(body.remaining).reduce((sum, v) => sum + v, 0);
      const mineable = (body.kind !== 'star' && body.kind !== 'station' && left > 0)
        || (body.kind === 'derelict' && !body.salvageTaken);
      if (!mineable) continue;
      const d = Math.hypot(body.x - s.x, body.y - s.y) - body.radius;
      if (d < MINE.range && d < bestDist) { bestDist = d; best = { type: 'body', body }; }
    }
    for (let i = 0; i < state.asteroids.length; i += 1) {
      const rock = state.asteroids[i];
      if (rock.amount <= 0) continue;
      const d = Math.hypot(rock.x - s.x, rock.y - s.y) - rock.radius;
      if (d < MINE.range && d < bestDist) { bestDist = d; best = { type: 'rock', rock, index: i }; }
    }
    return best;
  }

  function nearestScannable() {
    const s = state.ship;
    let best = null;
    let bestDist = Infinity;
    for (const body of state.bodies) {
      if (body.kind === 'star' || body.kind === 'station' || body.scanned) continue;
      if (body.kind === 'anomaly' && body.anomalyDone) continue;
      const d = Math.hypot(body.x - s.x, body.y - s.y) - body.radius;
      if (d < SCAN.range && d < bestDist) { bestDist = d; best = body; }
    }
    return best;
  }

  function takeDeposit(body, rate) {
    const keys = Object.keys(body.remaining).filter((k) => body.remaining[k] > 0);
    if (keys.length === 0) return 0;
    const per = rate / keys.length;
    let taken = 0;
    for (const key of keys) {
      const amount = Math.min(body.remaining[key], per);
      body.remaining[key] -= amount;
      state.cargo[key] += amount;
      taken += amount;
      if (body.remaining[key] <= 0) {
        body.remaining[key] = 0;
      }
    }
    return taken;
  }

  function mineStep(dt) {
    const target = nearestMineable();
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    if (!target || speed > MINE.speedMax) { state.mining = null; return; }
    state.mining = target;
    const s = state.ship;
    if (target.type === 'body') {
      const body = target.body;
      if (body.kind === 'derelict') {
        const rate = 6 * dt;
        const gained = Math.min(rate, body.salvage);
        body.salvage -= gained;
        state.credits += gained;
        state.stats.mined += gained;
        if (body.salvage <= 0) {
          body.salvageTaken = true;
          state.score += 50;
          addLog('SS MERIDIAN stripped clean. Her hold paid out in full.');
        }
      } else {
        const gained = takeDeposit(body, MINE.rate * dt);
        state.stats.mined += gained;
        const left = Object.values(body.remaining).reduce((sum, v) => sum + v, 0);
        if (left <= 0) {
          state.score += 15;
          addLog(`${body.name} deposit exhausted. The easy ore is gone.`);
        }
      }
      if (Math.random() < dt * 14) {
        const a = Math.atan2(body.y - s.y, body.x - s.x);
        spawnParticle(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 20, Math.cos(a) * 90, Math.sin(a) * 90, 0.4, 2, '#ffd23b');
      }
    } else {
      const rock = target.rock;
      const gained = Math.min(rock.amount, 10 * dt);
      rock.amount -= gained;
      state.cargo[rock.kind] += gained;
      state.stats.mined += gained;
    }
  }

  function startScan() {
    if (state.scan) return;
    const body = nearestScannable();
    if (!body) return;
    state.scan = { body, progress: 0 };
  }

  function scanStep(dt) {
    if (!state.scan) return 0;
    const { body } = state.scan;
    const s = state.ship;
    const d = Math.hypot(body.x - s.x, body.y - s.y) - body.radius;
    const speed = Math.hypot(s.vx, s.vy);
    if (d > SCAN.range || speed > 140) { state.scan = null; return 0; }
    state.scan.progress += dt / SCAN.seconds;
    if (state.scan.progress < 1) return 0;
    state.scan = null;
    body.scanned = true;
    state.stats.scanned += 1;
    let events = 0;
    if (body.kind === 'anomaly') {
      body.anomalyDone = true;
      state.score += body.anomalyPoints;
      events |= addLog('THE SHIMMER catalogued: a fold in space, stable, unmapped. +150');
    } else if (body.kind === 'derelict') {
      state.score += SCAN.points;
      events |= addLog('SS MERIDIAN surveyed: salvageable hold, 120 credits of parts.');
    } else {
      state.score += SCAN.points;
      const parts = Object.entries(body.remaining)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${k.toUpperCase()} ${Math.floor(v)}`)
        .join(', ');
      events |= addLog(`${body.name} surveyed. ${body.blurb} Deposits: ${parts || 'depleted'}.`);
      const done = SURVEY_IDS.every((id) => {
        const b = bodyById(id);
        return b && (b.scanned || (b.kind === 'derelict' && b.scanned));
      });
      if (done) events |= addLog('All six worlds surveyed. Return to Haven and dock to finish.');
    }
    burst(body.x, body.y, '#37e0a0', 10, 60);
    return events;
  }

  /** Blend a desired direction away from the sun and nearby rocks, so a
   * course never flies straight through a hazard. Returns [ux, uy]. */
  function steerAway(ux, uy) {
    const s = state.ship;
    const sun = state.bodies.find((b) => b.kind === 'star');
    if (sun) {
      const sd = Math.hypot(s.x - sun.x, s.y - sun.y);
      if (sd < 360) {
        const w = (1 - sd / 360) * 1.6;
        ux += ((s.x - sun.x) / (sd || 1)) * w;
        uy += ((s.y - sun.y) / (sd || 1)) * w;
      }
    }
    for (const rock of state.asteroids) {
      const rd = Math.hypot(s.x - rock.x, s.y - rock.y);
      if (rd < 70) {
        const w = (1 - rd / 70) * 1.2;
        ux += ((s.x - rock.x) / (rd || 1)) * w;
        uy += ((s.y - rock.y) / (rd || 1)) * w;
      }
    }
    return [ux, uy];
  }

  /** A waypoint around the sun when the straight course would fly through
   * its corona (within 330 of the centre); otherwise the target itself. The
   * waypoint is one of two fixed points, north or south of the sun, whichever
   * is nearer the ship — a fixed point cannot flip sides as the ship moves,
   * which a recomputed perpendicular waypoint did. It sticks once chosen. */
  function detourTarget(tx, ty) {
    const s = state.ship;
    const sun = state.bodies.find((b) => b.kind === 'star');
    if (!sun) return { x: tx, y: ty };
    if (state.detour) {
      const sameTarget = state.detourFor && Math.hypot(tx - state.detourFor.x, ty - state.detourFor.y) < 60;
      const dd = Math.hypot(s.x - state.detour.x, s.y - state.detour.y);
      if (sameTarget && dd > 90) return state.detour;
      state.detour = null;
      state.detourFor = null;
    }
    const dx = tx - s.x;
    const dy = ty - s.y;
    const len = Math.hypot(dx, dy) || 1;
    let t = ((sun.x - s.x) * dx + (sun.y - s.y) * dy) / (len * len);
    t = Math.max(0, Math.min(1, t));
    const cx = s.x + dx * t;
    const cy = s.y + dy * t;
    if (Math.hypot(sun.x - cx, sun.y - cy) > 330) return { x: tx, y: ty };
    const north = { x: 1500, y: 700 };
    const south = { x: 1650, y: 1900 };
    const chosen = Math.hypot(s.x - north.x, s.y - north.y) < Math.hypot(s.x - south.x, s.y - south.y) ? north : south;
    state.detour = chosen;
    state.detourFor = { x: tx, y: ty };
    return chosen;
  }

  /** Steer toward the nav target: turn, thrust, brake. Returns null when arrived. */
  function autopilotControls() {
    const target = state.navTarget;
    if (!target) return null;
    const s = state.ship;
    const dx = target.x - s.x;
    const dy = target.y - s.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(s.vx, s.vy);
    if (dist < 30 && speed < 60) {
      state.navTarget = null;
      state.detour = null;
      state.detourFor = null;
      return null;
    }
    const dest = detourTarget(target.x, target.y);
    const ddx = dest.x - s.x;
    const ddy = dest.y - s.y;
    const dlen = Math.hypot(ddx, ddy) || 1;
    const [ux, uy] = steerAway(ddx / dlen, ddy / dlen);
    const want = Math.atan2(uy, ux);
    const turn = clamp(angleDiff(want, s.angle) * 2.4, -1, 1);
    const along = (s.vx * ddx + s.vy * ddy) / dlen;
    // Brake from the distance the ship actually needs to stop, or it
    // overshoots the target and bounces off the world it orbits.
    const stopDist = (Math.max(0, along) * Math.max(0, along)) / (2 * 280) + 25;
    // Close in slowly: a fast approach cannot shed its sideways drift in time
    // and ends up inside the planet it was aiming beside.
    const cap = dlen < 400 ? 120 : SHIP.maxSpeed * 0.85;
    let thrust = false;
    let brake = false;
    if (speed > 130 && dlen < 400) {
      // Too fast near the waypoint: shed speed first, or the ship orbits it
      // forever — its velocity tangential, its thrust chasing the point.
      brake = true;
    } else if (dlen > Math.max(170, stopDist)) thrust = Math.abs(angleDiff(want, s.angle)) < 0.6 && along < cap;
    else if (along > 50) brake = true;
    else if (dist > 35 && Math.abs(angleDiff(want, s.angle)) < 0.9) thrust = along < 70;
    return { turn, thrust, brake, mine: false, scanPressed: false, dockAction: null };
  }

  function dockActions() {
    const haven = bodyById('haven');
    const s = state.ship;
    const d = Math.hypot(haven.x - s.x, haven.y - s.y);
    const speed = Math.hypot(s.vx, s.vy);
    state.docked = d < DOCK.range && speed < DOCK.speedMax;
    return state.docked;
  }

  function doDockAction(kind) {
    if (!state.docked) return 0;
    const s = state.ship;
    let events = 0;
    if (kind === 'refuel') {
      const room = SHIP.fuelMax - s.fuel;
      const affordable = Math.floor(state.credits);
      const amount = Math.min(room, affordable * PRICE.fuelPerCredit);
      if (amount <= 0) return 0;
      const cost = Math.ceil(amount / PRICE.fuelPerCredit);
      state.credits -= cost;
      s.fuel += amount;
      events |= addLog(`Refuelled ${Math.floor(amount)} fuel for ${cost} credits.`);
    } else if (kind === 'refine') {
      const room = SHIP.fuelMax - s.fuel;
      const amount = Math.min(room, state.cargo.he3 * PRICE.refineFuelPerHe3);
      if (amount <= 0) return 0;
      const used = Math.ceil(amount / PRICE.refineFuelPerHe3);
      state.cargo.he3 -= used;
      s.fuel += amount;
      events |= addLog(`Refined ${used} Helium-3 into ${Math.floor(amount)} fuel.`);
    } else if (kind === 'sell') {
      const value = Math.floor(cargoValue(state.cargo));
      if (value <= 0) return 0;
      state.credits += value;
      state.cargo = { ti: 0, he3: 0, xeno: 0, art: 0 };
      events |= addLog(`Cargo sold for ${value} credits.`);
    } else if (kind === 'repair') {
      const missing = SHIP.hullMax - s.hull;
      const amount = Math.min(missing, Math.floor(state.credits) * PRICE.hullPerCredit);
      if (amount <= 0) return 0;
      const cost = Math.ceil(amount / PRICE.hullPerCredit);
      state.credits -= cost;
      s.hull += amount;
      events |= addLog(`Hull patched ${Math.floor(amount)} points for ${cost} credits.`);
    }
    return events;
  }

  function doRescue() {
    const s = state.ship;
    if (s.fuel > 0.5 || state.credits < PRICE.rescueCost) return 0;
    state.credits -= PRICE.rescueCost;
    s.x = 1150;
    s.y = 1040;
    s.vx = 0;
    s.vy = 0;
    s.fuel = PRICE.rescueFuel;
    s.hull = Math.max(10, s.hull - 5);
    state.strandedTimer = 0;
    state.stats.rescued += 1;
    state.navTarget = null;
    return addLog('Rescue tug hauled you home. 40 credits, and a lecture from control.');
  }

  /** Crude refining anywhere: Helium-3 into fuel at 3:1, worse than Haven's
   * 5:1, but it saves a ship that would otherwise drift. */
  function refineAnywhere() {
    const s = state.ship;
    if (state.cargo.he3 < 1 || s.fuel >= 45) return 0;
    const used = Math.min(state.cargo.he3, Math.ceil((45 - s.fuel) / 3));
    if (used <= 0) return 0;
    state.cargo.he3 -= used;
    s.fuel = Math.min(SHIP.fuelMax, s.fuel + used * 3);
    return addLog(`Emergency refining: ${used} Helium-3 became ${used * 3} fuel (crude 3:1).`);
  }

  function liveScore() {
    return Math.floor(state.score + state.credits * 2 + cargoValue(state.cargo));
  }

  /**
   * One fixed step. `controls` is {turn, thrust, brake, mine, scanPressed,
   * dockAction}. With `harmless` set (the title screen's backdrop) the ship
   * patrols near Haven, burns no fuel and takes no damage.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    if (state.phase !== 'fly') return events;
    state.time += dt;
    const s = state.ship;

    if (harmless) {
      const t = state.time * 0.06;
      state.navTarget = { x: 1150 + Math.cos(t) * 300, y: 900 + Math.sin(t) * 220 };
      const auto = autopilotControls();
      if (auto) {
        s.angle += auto.turn * SHIP.turnRate * dt;
        if (auto.thrust) {
          s.vx += Math.cos(s.angle) * SHIP.accel * 0.45 * dt;
          s.vy += Math.sin(s.angle) * SHIP.accel * 0.45 * dt;
          s.thrusting = true;
          if (Math.random() < 0.5) thrustParticles();
        } else s.thrusting = false;
      }
      s.vx *= Math.exp(-0.4 * dt);
      s.vy *= Math.exp(-0.4 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      for (const body of state.bodies) body.spin += dt * 0.02;
      updateParticles(dt);
      return events;
    }

    if (controls.scanPressed) startScan();
    events |= scanStep(dt);

    // Steering and thrust.
    s.angle += (controls.turn || 0) * SHIP.turnRate * dt;
    s.thrusting = false;
    if (controls.thrust && s.fuel > 0) {
      s.vx += Math.cos(s.angle) * SHIP.accel * dt;
      s.vy += Math.sin(s.angle) * SHIP.accel * dt;
      s.fuel = Math.max(0, s.fuel - SHIP.fuelBurn * dt);
      s.thrusting = true;
      thrustParticles();
      thrustParticles();
    }
    if (controls.brake) {
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > 0) {
        const ns = Math.max(0, sp - SHIP.brake * dt);
        s.vx = (s.vx / sp) * ns;
        s.vy = (s.vy / sp) * ns;
      }
    }
    const speed = Math.hypot(s.vx, s.vy);
    if (speed > SHIP.maxSpeed) {
      s.vx = (s.vx / speed) * SHIP.maxSpeed;
      s.vy = (s.vy / speed) * SHIP.maxSpeed;
    }
    s.vx *= Math.exp(-0.03 * dt);
    s.vy *= Math.exp(-0.03 * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 20) { s.x = 20; s.vx = Math.abs(s.vx) * 0.4; }
    if (s.x > WORLD.width - 20) { s.x = WORLD.width - 20; s.vx = -Math.abs(s.vx) * 0.4; }
    if (s.y < 20) { s.y = 20; s.vy = Math.abs(s.vy) * 0.4; }
    if (s.y > WORLD.height - 20) { s.y = WORLD.height - 20; s.vy = -Math.abs(s.vy) * 0.4; }
    if (s.invulnerable > 0) s.invulnerable = Math.max(0, s.invulnerable - dt);

    // Mining.
    if (controls.mine) mineStep(dt);
    else state.mining = null;

    // Dock actions.
    dockActions();
    if (controls.dockAction) events |= doDockAction(controls.dockAction);
    if (controls.dockAction === 'rescue') events |= doRescue();

    // Planet and sun contact.
    for (const body of state.bodies) {
      body.spin += dt * 0.02;
      const d = Math.hypot(body.x - s.x, body.y - s.y);
      if (body.kind === 'star') {
        if (d < body.radius + 40) {
          s.hull -= 8 * dt;
          if (state.time - state.lastHitLog > 3) {
            state.lastHitLog = state.time;
            events |= addLog('Warning: Aurel is burning the hull. Back off.');
          }
          if (s.hull <= 0) {
            s.hull = 0;
            state.phase = 'lost';
            state.lostReason = 'burned up in the corona of Aurel';
            return events | EVENT_OVER;
          }
        }
        continue;
      }
      if (d < body.radius + SHIP.radius) {
        const nx = (s.x - body.x) / (d || 1);
        const ny = (s.y - body.y) / (d || 1);
        s.x = body.x + nx * (body.radius + SHIP.radius);
        s.y = body.y + ny * (body.radius + SHIP.radius);
        const into = s.vx * nx + s.vy * ny;
        if (into < 0) {
          s.vx -= 2 * into * nx;
          s.vy -= 2 * into * ny;
          const impact = -into;
          if (impact > 110 && s.invulnerable === 0) {
            const damage = Math.min(18, (impact - 110) / 12);
            s.hull -= damage;
            s.invulnerable = 1;
            events |= EVENT_HIT;
            burst(s.x, s.y, '#ff9d2e', 8, 90);
            if (s.hull <= 0) {
              s.hull = 0;
              state.phase = 'lost';
              state.lostReason = `crashed into ${body.name}`;
              return events | EVENT_OVER;
            }
          }
        }
      }
    }

    // Asteroid drift, spin and collisions.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      const d = Math.hypot(rock.x - s.x, rock.y - s.y);
      if (d < rock.radius + SHIP.radius && s.invulnerable === 0) {
        const nx = (s.x - rock.x) / (d || 1);
        const ny = (s.y - rock.y) / (d || 1);
        s.x = rock.x + nx * (rock.radius + SHIP.radius);
        s.y = rock.y + ny * (rock.radius + SHIP.radius);
        const into = s.vx * nx + s.vy * ny;
        const impact = Math.abs(into);
        if (into < 0) {
          s.vx -= 1.6 * into * nx;
          s.vy -= 1.6 * into * ny;
        }
        const damage = clamp(impact / 14, 2, 18);
        s.hull -= damage;
        s.invulnerable = 1;
        events |= EVENT_HIT;
        burst(s.x, s.y, '#c9a06a', 10, 110);
        if (state.time - state.lastHitLog > 3) {
          state.lastHitLog = state.time;
          events |= addLog(`Hull hit — asteroid impact, -${Math.floor(damage)} hull.`);
        }
        if (s.hull <= 0) {
          s.hull = 0;
          state.phase = 'lost';
          state.lostReason = 'shattered on an asteroid';
          return events | EVENT_OVER;
        }
      }
    }

    // Stranded: no fuel, no He-3 to refine, too slow to drift anywhere.
    const speedNow = Math.hypot(s.vx, s.vy);
    if (s.fuel <= 0 && state.cargo.he3 <= 0 && speedNow < 10) {
      state.strandedTimer += dt;
      if (state.strandedTimer > 6) {
        state.phase = 'lost';
        state.lostReason = 'adrift out of fuel, beyond rescue';
        return events | EVENT_OVER;
      }
    } else state.strandedTimer = 0;

    // Win: every survey world scanned, docked at Haven.
    const surveyed = SURVEY_IDS.every((id) => {
      const b = bodyById(id);
      return b && b.scanned;
    });
    if (surveyed && state.docked) {
      state.phase = 'won';
      state.finalScore = liveScore() + Math.floor(s.fuel) + Math.max(0, Math.floor((PAR_SECONDS - state.time) * 2));
      events |= addLog(`Survey complete. Final score ${state.finalScore}.`);
      return events | EVENT_WIN;
    }

    updateParticles(dt);
    return events;
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-1.2 * dt);
      p.vy *= Math.exp(-1.2 * dt);
    }
  }

  reset();
  return {
    state,
    reset,
    step,
    formatTime,
    bodyById,
    autopilotControls,
    steerAway,
    detourTarget,
    liveScore,
    cargoValue,
    doDockAction,
    doRescue,
    refineAnywhere,
    startScan,
  };
}
