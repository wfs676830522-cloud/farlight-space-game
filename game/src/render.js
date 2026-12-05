// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 field is scaled to fit the window and centred. The left 896
// pixels are the space view with a camera following the ship; the right 384
// are the console: system map, resources, objectives and the discovery log.
// Planet surfaces are painted once at boot onto offscreen sprites.

import { FIELD, FONT, MONO, PANEL, PRICE, RESOURCE_COLORS, RESOURCE_NAMES, VIEW, WORLD } from './config.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

/** The camera's top-left corner in world coordinates for a ship position. */
export function cameraFor(shipX, shipY) {
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, shipX - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, shipY - VIEW.height / 2)),
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function planetSprite(body, random) {
  const r = body.radius;
  const pad = 26;
  const size = (r + pad) * 2;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const pal = body.palette;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r + pad);
  glow.addColorStop(0, pal.glow + '44');
  glow.addColorStop(1, pal.glow + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Disc, lit from the top left.
  const disc = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  disc.addColorStop(0, pal.light);
  disc.addColorStop(0.45, pal.mid);
  disc.addColorStop(0.85, pal.base);
  disc.addColorStop(1, pal.dark);
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();

  if (body.kind === 'lava') {
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = `rgba(20, 5, 2, ${range(random, 0.25, 0.5)})`;
      ctx.beginPath();
      ctx.ellipse(cx + range(random, -r, r) * 0.7, cy + range(random, -r, r) * 0.7, range(random, r * 0.15, r * 0.45), range(random, r * 0.1, r * 0.3), random() * TAU, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffd23b';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i += 1) {
      ctx.globalAlpha = range(random, 0.5, 0.95);
      ctx.beginPath();
      let x = cx + range(random, -r, r) * 0.6;
      let y = cy + range(random, -r, r) * 0.6;
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s += 1) {
        x += range(random, -r * 0.4, r * 0.4);
        y += range(random, -r * 0.4, r * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (body.kind === 'ocean') {
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = `rgba(6, 42, 68, ${range(random, 0.25, 0.45)})`;
      ctx.fillRect(0, cy - r + (i * 2 * r) / 5, size, range(random, r * 0.1, r * 0.3));
    }
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${range(random, 0.12, 0.3)})`;
      ctx.beginPath();
      ctx.ellipse(cx + range(random, -r, r) * 0.7, cy + range(random, -r, r) * 0.7, range(random, r * 0.25, r * 0.6), range(random, r * 0.06, r * 0.16), random() * TAU, 0, TAU);
      ctx.fill();
    }
  } else if (body.kind === 'ice') {
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${range(random, 0.15, 0.35)})`;
      ctx.beginPath();
      ctx.ellipse(cx + range(random, -r, r) * 0.7, cy + range(random, -r, r) * 0.7, range(random, r * 0.15, r * 0.4), range(random, r * 0.08, r * 0.2), random() * TAU, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#4d8aa3';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i += 1) {
      ctx.globalAlpha = range(random, 0.4, 0.8);
      ctx.beginPath();
      let x = cx + range(random, -r, r) * 0.6;
      let y = cy + range(random, -r, r) * 0.6;
      ctx.moveTo(x, y);
      for (let s = 0; s < 3; s += 1) {
        x += range(random, -r * 0.5, r * 0.5);
        y += range(random, -r * 0.5, r * 0.5);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (body.kind === 'desert') {
    for (let i = 0; i < 9; i += 1) {
      ctx.strokeStyle = `rgba(107, 74, 34, ${range(random, 0.3, 0.55)})`;
      ctx.lineWidth = range(random, 4, 10);
      ctx.beginPath();
      ctx.arc(cx + range(random, -r, r) * 0.5, cy + range(random, -r, r) * 0.5, range(random, r * 0.3, r * 0.9), random() * TAU, random() * TAU + range(random, 1, 2.4));
      ctx.stroke();
    }
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = `rgba(232, 192, 122, ${range(random, 0.2, 0.4)})`;
      ctx.beginPath();
      ctx.ellipse(cx + range(random, -r, r) * 0.7, cy + range(random, -r, r) * 0.7, range(random, r * 0.15, r * 0.4), range(random, r * 0.08, r * 0.2), random() * TAU, 0, TAU);
      ctx.fill();
    }
  } else if (body.kind === 'rogue') {
    for (let i = 0; i < 7; i += 1) {
      ctx.strokeStyle = `rgba(122, 94, 168, ${range(random, 0.25, 0.5)})`;
      ctx.lineWidth = range(random, 3, 8);
      ctx.beginPath();
      ctx.arc(cx, cy, range(random, r * 0.2, r * 0.85), random() * TAU, random() * TAU + range(random, 1.5, 3));
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(122, 94, 168, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.45, r * 0.42, -0.35, 0, TAU);
    ctx.stroke();
  } else if (body.kind === 'station') {
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.18, cy + Math.sin(a) * r * 0.18);
      ctx.lineTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      ctx.stroke();
    }
    ctx.fillStyle = '#2f6f8f';
    ctx.fillRect(cx - r * 1.05, cy - 6, r * 0.5, 12);
    ctx.fillRect(cx + r * 0.55, cy - 6, r * 0.5, 12);
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.18, 0, TAU);
    ctx.fill();
  } else if (body.kind === 'derelict') {
    ctx.fillStyle = pal.mid;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.5);
    ctx.fillRect(-r * 0.9, -r * 0.28, r * 1.8, r * 0.56);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-r * 0.9, -r * 0.28, r * 0.4, r * 0.56);
    ctx.fillStyle = pal.light;
    ctx.fillRect(r * 0.1, -r * 0.28, r * 0.2, r * 0.56);
    ctx.restore();
  }

  // Night side: the bottom right falls dark.
  const night = ctx.createRadialGradient(cx + r * 0.6, cy + r * 0.65, r * 0.2, cx + r * 0.3, cy + r * 0.3, r * 1.35);
  night.addColorStop(0, 'rgba(2, 4, 12, 0.6)');
  night.addColorStop(0.6, 'rgba(2, 4, 12, 0.18)');
  night.addColorStop(1, 'rgba(2, 4, 12, 0)');
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Rim light.
  ctx.strokeStyle = pal.light + '66';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.75, 0, TAU);
  ctx.stroke();
  return canvas;
}

function nebulaSprite(random, hueA, hueB) {
  const canvas = makeCanvas(640, 420);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 7; i += 1) {
    const x = range(random, 80, 560);
    const y = range(random, 60, 360);
    const r = range(random, 90, 220);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const hue = random() < 0.5 ? hueA : hueB;
    g.addColorStop(0, hue);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 640, 420);
  }
  return canvas;
}

const MAP = { x: 908, y: 52, w: 360, h: 260 };
const DOCK_BUTTONS = [
  { action: 'refuel', label: 'F · REFUEL' },
  { action: 'refine', label: 'R · REFINE' },
  { action: 'sell', label: 'G · SELL ALL' },
  { action: 'repair', label: 'H · REPAIR' },
];

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const seedRandom = createRandom(1337);
  const sprites = new Map();
  const nebulae = [
    { sprite: nebulaSprite(createRandom(77), 'rgba(88, 60, 160, 0.55)', 'rgba(30, 90, 140, 0.45)'), x: 500, y: 500 },
    { sprite: nebulaSprite(createRandom(91), 'rgba(20, 110, 130, 0.5)', 'rgba(120, 50, 120, 0.4)'), x: 2700, y: 1700 },
  ];
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [90, 60, 36][layer];
    const tile = { w: 1400, h: 800 };
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: seedRandom() * tile.w,
        y: seedRandom() * tile.h,
        layer,
        size: [1, 1.5, 2.2][layer] * (0.7 + seedRandom() * 0.6),
        alpha: [0.45, 0.7, 1][layer],
        twinkle: seedRandom() * TAU,
      });
    }
  }
  let dockRects = [];
  let dockedNow = false;

  const fonts = new Map();
  function fontFor(size, mono) {
    const key = `${size}:${mono ? 'm' : 's'}`;
    if (!fonts.has(key)) fonts.set(key, `${mono ? '600 ' : ''}${size}px ${mono ? MONO : FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, mono) {
    context.font = fontFor(size, mono);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function getSprite(body) {
    if (!sprites.has(body.id)) sprites.set(body.id, planetSprite(body, createRandom(body.id.length * 7919 + 13)));
    return sprites.get(body.id);
  }

  function drawBackground(cam, time) {
    const g = context.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#070b1a');
    g.addColorStop(1, '#03040a');
    context.fillStyle = g;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const neb of nebulae) {
      const sx = neb.x - cam.x * 0.5;
      const sy = neb.y - cam.y * 0.5;
      context.globalAlpha = 0.55;
      context.drawImage(neb.sprite, sx - 320, sy - 210);
      context.globalAlpha = 1;
    }
    for (const star of stars) {
      const par = [0.12, 0.3, 0.55][star.layer];
      let sx = (star.x - cam.x * par) % 1400;
      if (sx < 0) sx += 1400;
      let sy = (star.y - cam.y * par) % 800;
      if (sy < 0) sy += 800;
      sx -= 120;
      sy -= 60;
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      context.globalAlpha = star.alpha * (0.75 + 0.25 * Math.sin(time * 1.5 + star.twinkle));
      context.fillStyle = '#dfe8ff';
      context.fillRect(sx, sy, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawSun(body, cam, time) {
    const sx = body.x - cam.x;
    const sy = body.y - cam.y;
    const r = body.radius;
    const glow = context.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 2.4);
    glow.addColorStop(0, 'rgba(255, 157, 46, 0.4)');
    glow.addColorStop(0.5, 'rgba(255, 106, 0, 0.14)');
    glow.addColorStop(1, 'rgba(255, 106, 0, 0)');
    context.fillStyle = glow;
    context.fillRect(sx - r * 2.4, sy - r * 2.4, r * 4.8, r * 4.8);
    const disc = context.createRadialGradient(sx - r * 0.2, sy - r * 0.25, r * 0.1, sx, sy, r);
    disc.addColorStop(0, '#fff3b0');
    disc.addColorStop(0.55, '#ffdf6b');
    disc.addColorStop(0.85, '#ff9d2e');
    disc.addColorStop(1, '#ff6a00');
    context.fillStyle = disc;
    context.beginPath();
    context.arc(sx, sy, r, 0, TAU);
    context.fill();
    context.strokeStyle = 'rgba(255, 223, 107, 0.5)';
    context.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const a0 = time * 0.12 + (i * TAU) / 3;
      context.beginPath();
      context.arc(sx, sy, r + 10 + i * 7, a0, a0 + 1.1);
      context.stroke();
    }
  }

  function drawAnomaly(body, cam, time) {
    const sx = body.x - cam.x;
    const sy = body.y - cam.y;
    const pulse = 1 + 0.15 * Math.sin(time * 2.2);
    const glow = context.createRadialGradient(sx, sy, 0, sx, sy, 70 * pulse);
    glow.addColorStop(0, 'rgba(183, 140, 255, 0.5)');
    glow.addColorStop(1, 'rgba(183, 140, 255, 0)');
    context.fillStyle = glow;
    context.fillRect(sx - 70, sy - 70, 140, 140);
    context.strokeStyle = '#c9a8ff';
    context.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const a0 = time * (0.6 + i * 0.25) + (i * TAU) / 3;
      context.beginPath();
      context.arc(sx, sy, 12 + i * 9, a0, a0 + 2.2);
      context.stroke();
    }
    context.fillStyle = '#efe6ff';
    context.beginPath();
    context.arc(sx, sy, 4, 0, TAU);
    context.fill();
  }

  function drawAsteroids(state, cam) {
    for (const rock of state.asteroids) {
      const sx = rock.x - cam.x;
      const sy = rock.y - cam.y;
      if (sx < -40 || sx > VIEW.width + 40 || sy < -40 || sy > VIEW.height + 40) continue;
      context.save();
      context.translate(sx, sy);
      context.rotate(rock.angle);
      context.fillStyle = '#6b5a48';
      context.strokeStyle = '#3d3226';
      context.lineWidth = 1.5;
      context.beginPath();
      for (let i = 0; i < rock.shape.length; i += 1) {
        const a = (i / rock.shape.length) * TAU;
        const rr = rock.radius * rock.shape[i];
        if (i === 0) context.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else context.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      context.closePath();
      context.fill();
      context.stroke();
      if (rock.amount > 0) {
        context.fillStyle = rock.kind === 'ti' ? '#c9d4de' : '#37e0a0';
        context.beginPath();
        context.arc(0, 0, 2.5, 0, TAU);
        context.fill();
      }
      context.restore();
    }
  }

  function drawShip(state, cam, time) {
    const s = state.ship;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (s.invulnerable > 0 && Math.floor(s.invulnerable * 10) % 2 === 0) return;
    const glow = context.createRadialGradient(sx, sy, 0, sx, sy, 34);
    glow.addColorStop(0, 'rgba(55, 200, 232, 0.20)');
    glow.addColorStop(1, 'rgba(55, 200, 232, 0)');
    context.fillStyle = glow;
    context.fillRect(sx - 34, sy - 34, 68, 68);
    context.save();
    context.translate(sx, sy);
    context.rotate(s.angle);
    if (s.thrusting) {
      const flick = 15 + Math.sin(time * 47) * 4 + Math.random() * 4;
      context.fillStyle = '#ffb347';
      context.beginPath();
      context.moveTo(-12, 6);
      context.lineTo(-12 - flick, 0);
      context.lineTo(-12, -6);
      context.closePath();
      context.fill();
      context.fillStyle = '#ffe08a';
      context.beginPath();
      context.moveTo(-12, 3.5);
      context.lineTo(-12 - flick * 0.55, 0);
      context.lineTo(-12, -3.5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#eef4fa';
    context.strokeStyle = '#37c8e8';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(19, 0);
    context.lineTo(-11, 11);
    context.lineTo(-6, 0);
    context.lineTo(-11, -11);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = '#37c8e8';
    context.beginPath();
    context.arc(6, 0, 3, 0, TAU);
    context.fill();
    context.restore();
  }

  function drawBodyLabels(state, cam) {
    context.textAlign = 'center';
    for (const body of state.bodies) {
      const sx = body.x - cam.x;
      const sy = body.y - cam.y;
      if (sx < -90 || sx > VIEW.width + 90 || sy < -60 || sy > VIEW.height + 60) continue;
      if (body.kind === 'star' || body.kind === 'anomaly') continue;
      const labelY = sy - body.radius - 10;
      context.font = fontFor(13, false);
      context.fillStyle = 'rgba(232, 238, 247, 0.92)';
      context.fillText(body.name, sx, labelY);
      const left = Object.values(body.remaining).reduce((sum, v) => sum + v, 0);
      context.font = fontFor(11, true);
      if (body.kind === 'station') {
        context.fillStyle = '#37c8e8';
        context.fillText('DOCK · FUEL · REPAIR', sx, labelY + 15);
      } else if (body.scanned) {
        context.fillStyle = '#37e0a0';
        context.fillText(`SURVEYED · ORE ${Math.floor(left)}`, sx, labelY + 15);
      } else if (left > 0) {
        context.fillStyle = '#ffd23b';
        context.fillText(`UNSCANNED · ORE ${Math.floor(left)}`, sx, labelY + 15);
      }
    }
    context.textAlign = 'left';
  }

  function drawScanAndMine(state, cam, time) {
    const s = state.ship;
    if (state.scan) {
      const body = state.scan.body;
      const bx = body.x - cam.x;
      const by = body.y - cam.y;
      context.strokeStyle = 'rgba(55, 224, 160, 0.8)';
      context.lineWidth = 2;
      context.setLineDash([10, 8]);
      context.lineDashOffset = -time * 24;
      context.beginPath();
      context.arc(bx, by, body.radius + 16, 0, TAU);
      context.stroke();
      context.setLineDash([]);
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      context.strokeStyle = '#37e0a0';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(sx, sy, 24, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * TAU);
      context.stroke();
      context.font = fontFor(13, true);
      context.fillStyle = '#37e0a0';
      context.textAlign = 'center';
      context.fillText(`SCANNING ${body.name}…`, sx, sy - 34);
      context.textAlign = 'left';
    }
    if (state.mining) {
      const target = state.mining;
      const tx = (target.type === 'body' ? target.body.x : target.rock.x) - cam.x;
      const ty = (target.type === 'body' ? target.body.y : target.rock.y) - cam.y;
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      context.strokeStyle = 'rgba(255, 210, 59, 0.85)';
      context.lineWidth = 2;
      context.setLineDash([6, 6]);
      context.lineDashOffset = -time * 60;
      context.beginPath();
      context.moveTo(sx, sy);
      context.lineTo(tx, ty);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = '#ffd23b';
      context.beginPath();
      context.arc((sx + tx) / 2, (sy + ty) / 2, 3, 0, TAU);
      context.fill();
    }
    if (state.navTarget) {
      const tx = state.navTarget.x - cam.x;
      const ty = state.navTarget.y - cam.y;
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      context.strokeStyle = 'rgba(55, 200, 232, 0.45)';
      context.lineWidth = 1.5;
      context.setLineDash([8, 8]);
      context.lineDashOffset = -time * 30;
      context.beginPath();
      context.moveTo(sx, sy);
      context.lineTo(tx, ty);
      context.stroke();
      context.setLineDash([]);
      context.strokeStyle = '#37c8e8';
      context.beginPath();
      context.arc(tx, ty, 10, 0, TAU);
      context.stroke();
      context.beginPath();
      context.moveTo(tx - 14, ty);
      context.lineTo(tx + 14, ty);
      context.moveTo(tx, ty - 14);
      context.lineTo(tx, ty + 14);
      context.stroke();
    }
  }

  function drawPrompts(state, cam) {
    const s = state.ship;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    let prompt = '';
    const speed = Math.hypot(s.vx, s.vy);
    if (!state.scan && !state.mining && speed < 140) {
      for (const body of state.bodies) {
        if (body.kind === 'star' || body.kind === 'station' || body.scanned) continue;
        if (body.kind === 'anomaly' && body.anomalyDone) continue;
        const d = Math.hypot(body.x - s.x, body.y - s.y) - body.radius;
        if (d < 330) { prompt = `Q — SCAN ${body.name}`; break; }
      }
    }
    if (!prompt && !state.mining && speed < 90) {
      for (const body of state.bodies) {
        const left = Object.values(body.remaining).reduce((sum, v) => sum + v, 0);
        const mineable = (body.kind !== 'star' && body.kind !== 'station' && left > 0)
          || (body.kind === 'derelict' && !body.salvageTaken);
        if (!mineable) continue;
        const d = Math.hypot(body.x - s.x, body.y - s.y) - body.radius;
        if (d < 90) { prompt = `HOLD E — MINE ${body.name}`; break; }
      }
    }
    if (!prompt && !state.mining) {
      for (const rock of state.asteroids) {
        if (rock.amount <= 0) continue;
        const d = Math.hypot(rock.x - s.x, rock.y - s.y) - rock.radius;
        if (d < 90 && speed < 90) { prompt = 'HOLD E — MINE ASTEROID'; break; }
      }
    }
    if (prompt) {
      context.font = fontFor(14, true);
      const w = context.measureText(prompt).width + 24;
      context.fillStyle = 'rgba(5, 8, 15, 0.78)';
      context.fillRect(sx - w / 2, sy - 66, w, 26);
      context.strokeStyle = '#37c8e8';
      context.lineWidth = 1;
      context.strokeRect(sx - w / 2, sy - 66, w, 26);
      context.fillStyle = '#e8eef7';
      context.textAlign = 'center';
      context.fillText(prompt, sx, sy - 48);
      context.textAlign = 'left';
    }
  }

  function bar(x, y, w, h, ratio, color, bg) {
    context.fillStyle = bg || '#1a2338';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, h);
  }

  function drawConsole(state, time) {
    const s = state.ship;
    context.fillStyle = '#0b101d';
    context.fillRect(PANEL.x, 0, PANEL.width, FIELD.height);
    context.fillStyle = '#1d2942';
    context.fillRect(PANEL.x, 0, 2, FIELD.height);

    text('FARLIGHT', PANEL.x + 14, 30, 24, '#e8eef7', 'left');
    text(`T+${String(Math.floor(state.time / 60)).padStart(2, '0')}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, PANEL.x + PANEL.width - 14, 28, 15, '#8b96ab', 'right', true);
    text('AUREL SYSTEM · DEEP SURVEY', PANEL.x + 14, 48, 11, '#5a6478', 'left', true);

    // System map.
    context.strokeStyle = '#1d2942';
    context.lineWidth = 1;
    context.strokeRect(MAP.x, MAP.y, MAP.w, MAP.h);
    context.fillStyle = '#05080f';
    context.fillRect(MAP.x + 1, MAP.y + 1, MAP.w - 2, MAP.h - 2);
    const scale = 0.1;
    const mx = MAP.x;
    const my = MAP.y;
    for (const body of state.bodies) {
      const bx = mx + body.x * scale;
      const by = my + body.y * scale;
      if (body.kind === 'star') {
        context.fillStyle = '#ffdf6b';
        context.beginPath();
        context.arc(bx, by, 7, 0, TAU);
        context.fill();
      } else if (body.kind === 'station') {
        context.fillStyle = '#37c8e8';
        context.fillRect(bx - 4, by - 4, 8, 8);
      } else if (body.kind === 'anomaly') {
        context.fillStyle = '#b78cff';
        context.beginPath();
        context.arc(bx, by, 3 + Math.sin(time * 2) * 1, 0, TAU);
        context.fill();
      } else {
        context.fillStyle = body.palette.mid;
        context.beginPath();
        context.arc(bx, by, 4, 0, TAU);
        context.fill();
        if (body.scanned) {
          context.strokeStyle = '#37e0a0';
          context.beginPath();
          context.arc(bx, by, 7, 0, TAU);
          context.stroke();
        }
      }
    }
    for (const rock of state.asteroids) {
      context.fillStyle = 'rgba(180, 160, 130, 0.35)';
      context.fillRect(mx + rock.x * scale - 1, my + rock.y * scale - 1, 2, 2);
    }
    if (state.navTarget) {
      context.strokeStyle = '#37c8e8';
      context.beginPath();
      context.arc(mx + state.navTarget.x * scale, my + state.navTarget.y * scale, 5, 0, TAU);
      context.stroke();
    }
    const shipMx = mx + s.x * scale;
    const shipMy = my + s.y * scale;
    context.save();
    context.translate(shipMx, shipMy);
    context.rotate(s.angle);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.moveTo(7, 0);
    context.lineTo(-5, 4.5);
    context.lineTo(-5, -4.5);
    context.closePath();
    context.fill();
    context.restore();

    // Resources.
    let y = 336;
    text('RESOURCES', PANEL.x + 14, y, 12, '#5a6478', 'left', true);
    y += 22;
    const fuelColor = s.fuel > 50 ? '#37e0a0' : s.fuel > 25 ? '#ff9d2e' : (Math.sin(time * 6) > 0 ? '#ff5a4e' : '#ff9d2e');
    text('FUEL', PANEL.x + 14, y + 13, 13, '#e8eef7', 'left', true);
    bar(PANEL.x + 84, y, 210, 12, s.fuel / 100, fuelColor);
    text(String(Math.floor(s.fuel)), PANEL.x + 304, y + 13, 14, '#e8eef7', 'left', true);
    y += 26;
    const hullColor = s.hull > 50 ? '#37e0a0' : s.hull > 25 ? '#ff9d2e' : '#ff5a4e';
    text('HULL', PANEL.x + 14, y + 13, 13, '#e8eef7', 'left', true);
    bar(PANEL.x + 84, y, 210, 12, s.hull / 100, hullColor);
    text(String(Math.floor(s.hull)), PANEL.x + 304, y + 13, 14, '#e8eef7', 'left', true);
    y += 26;
    const rows = [
      ['CREDITS', `⧫ ${Math.floor(state.credits)}`, '#ffd23b'],
      ['HELIUM-3', `${Math.floor(state.cargo.he3)}`, '#37e0a0'],
      ['TITANIUM', `${Math.floor(state.cargo.ti)}`, '#c9d4de'],
      ['XENOCRYSTAL', `${Math.floor(state.cargo.xeno)}`, '#b78cff'],
      ['ARTIFACT', `${Math.floor(state.cargo.art)}`, '#ffd23b'],
    ];
    for (const [label, value, color] of rows) {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(PANEL.x + 20, y + 3);
      context.lineTo(PANEL.x + 25, y + 8);
      context.lineTo(PANEL.x + 20, y + 13);
      context.lineTo(PANEL.x + 15, y + 8);
      context.closePath();
      context.fill();
      text(label, PANEL.x + 32, y + 13, 13, '#e8eef7', 'left', true);
      text(value, PANEL.x + PANEL.width - 14, y + 13, 14, '#e8eef7', 'right', true);
      y += 24;
    }

    // Objectives.
    y += 4;
    text('OBJECTIVES', PANEL.x + 14, y, 12, '#5a6478', 'left', true);
    y += 20;
    const surveyed = state.bodies.filter((b) => b.scanned).length;
    text(`Survey worlds   ${surveyed} / 6`, PANEL.x + 14, y, 14, surveyed >= 6 ? '#37e0a0' : '#e8eef7', 'left', true);
    y += 20;
    text(state.phase === 'won' ? 'Docked at Haven — done' : 'Return to Haven & dock', PANEL.x + 14, y, 14, state.phase === 'won' ? '#37e0a0' : '#8b96ab', 'left', true);

    // Discovery log.
    y += 26;
    text('DISCOVERY LOG', PANEL.x + 14, y, 12, '#5a6478', 'left', true);
    y += 18;
    const entries = state.log.slice(-2);
    for (const entry of entries) {
      const stamp = `T+${String(Math.floor(entry.t / 60)).padStart(2, '0')}:${String(Math.floor(entry.t % 60)).padStart(2, '0')}`;
      text(stamp, PANEL.x + 14, y, 11, '#6f87a8', 'left', true);
      const words = entry.text.split(' ');
      let line = '';
      let lineY = y;
      let lines = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (context.measureText(test).width > 300 && line) {
          text(line, PANEL.x + 68, lineY, 12, '#c6d0e0', 'left');
          line = word;
          lineY += 15;
          lines += 1;
          if (lines >= 1) break;
        } else line = test;
      }
      if (line && lines < 2) text(line, PANEL.x + 68, lineY, 12, '#c6d0e0', 'left');
      y += 32;
    }

    // Footer hints.
    context.fillStyle = '#1d2942';
    context.fillRect(PANEL.x + 14, FIELD.height - 26, PANEL.width - 28, 1);
    text('W thrust · A/D steer · S brake · E mine · Q scan', PANEL.x + 14, FIELD.height - 8, 11, '#5a6478', 'left', true);
  }

  function drawDockBar(state) {
    dockRects = [];
    dockedNow = state.docked;
    if (!state.docked || state.phase !== 'fly') return;
    const bw = 150;
    const bh = 34;
    const gap = 12;
    const total = DOCK_BUTTONS.length * bw + (DOCK_BUTTONS.length - 1) * gap;
    let x = (VIEW.width - total) / 2;
    const y = 664;
    context.font = fontFor(11, true);
    context.fillStyle = '#8b96ab';
    context.textAlign = 'center';
    context.fillText('Fuel 1 cr = 3  ·  He-3 1 = 5 fuel  ·  Repair 1 cr = 2 hull  ·  Sell: Ti 1 · He-3 2 · Xeno 5 · Art 8', VIEW.width / 2, y - 8);
    context.textAlign = 'left';
    for (const button of DOCK_BUTTONS) {
      const affordable = button.action === 'refuel'
        ? state.credits >= 1 && state.ship.fuel < 100
        : button.action === 'refine'
          ? state.cargo.he3 >= 1 && state.ship.fuel < 100
          : button.action === 'sell'
            ? state.cargo.ti + state.cargo.he3 + state.cargo.xeno + state.cargo.art >= 1
            : state.credits >= 1 && state.ship.hull < 100;
      context.fillStyle = affordable ? 'rgba(20, 32, 56, 0.92)' : 'rgba(12, 16, 28, 0.85)';
      context.fillRect(x, y, bw, bh);
      context.strokeStyle = affordable ? '#37c8e8' : '#2a3550';
      context.lineWidth = 1.5;
      context.strokeRect(x, y, bw, bh);
      context.font = fontFor(13, true);
      context.fillStyle = affordable ? '#e8eef7' : '#5a6478';
      context.textAlign = 'center';
      context.fillText(button.label, x + bw / 2, y + 22);
      context.textAlign = 'left';
      dockRects.push({ action: button.action, x, y, w: bw, h: bh, enabled: affordable });
    }
  }

  function drawStranded(state) {
    const s = state.ship;
    if (state.phase !== 'fly' || s.fuel > 0.5 || state.docked) return;
    const canRescue = state.credits >= PRICE.rescueCost;
    const line = canRescue ? 'R — CALL RESCUE TUG · 40 cr' : 'NO CREDITS FOR RESCUE — ADRIFT';
    context.fillStyle = 'rgba(60, 10, 8, 0.9)';
    context.fillRect(16, VIEW.height - 56, 340, 40);
    context.strokeStyle = '#ff5a4e';
    context.lineWidth = 1.5;
    context.strokeRect(16, VIEW.height - 56, 340, 40);
    text('OUT OF FUEL', 30, VIEW.height - 38, 14, '#ff5a4e', 'left', true);
    text(line, 30, VIEW.height - 22, 12, '#e8eef7', 'left', true);
  }

  function drawLowFuel(state) {
    const s = state.ship;
    if (state.phase !== 'fly' || s.fuel <= 0.5 || s.fuel >= 25 || state.cargo.he3 < 1 || state.docked) return;
    context.fillStyle = 'rgba(50, 36, 6, 0.9)';
    context.fillRect(16, VIEW.height - 56, 380, 40);
    context.strokeStyle = '#ff9d2e';
    context.lineWidth = 1.5;
    context.strokeRect(16, VIEW.height - 56, 380, 40);
    text('LOW FUEL', 30, VIEW.height - 38, 14, '#ff9d2e', 'left', true);
    text('R — EMERGENCY REFINE He-3 → FUEL (3:1)', 30, VIEW.height - 22, 12, '#e8eef7', 'left', true);
  }

  function drawCenterPanel(title, lines, prompt, titleColor) {
    const width = 620;
    const height = 150 + lines.length * 30;
    const x = (VIEW.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 12, 24, 0.94)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = '#1d2942';
    context.lineWidth = 1.5;
    context.strokeRect(x, y, width, height);
    text(title, VIEW.width / 2, y + 62, 44, titleColor, 'center');
    let ly = y + 104;
    for (const line of lines) {
      text(line.text, VIEW.width / 2, ly, line.size || 16, line.color || '#8b96ab', 'center');
      ly += 30;
    }
    text(prompt, VIEW.width / 2, y + height - 26, 18, '#ffd23b', 'center');
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(3, 5, 12, 0.55)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('FARLIGHT', VIEW.width / 2, 218, 72, '#e8eef7', 'center');
    text('D E E P   S U R V E Y   O F   T H E   A U R E L   S Y S T E M', VIEW.width / 2, 252, 17, '#37c8e8', 'center', true);
    const lines = [
      'Six worlds. One tank of fuel. Make it count.',
      'Scan each world, mine what it hides, sell the cargo at Haven.',
      'Survey all six — then dock at Haven to bring the survey home.',
    ];
    let y = 316;
    for (const line of lines) {
      text(line, VIEW.width / 2, y, 17, '#c6d0e0', 'center');
      y += 30;
    }
    const blink = Math.sin(state.time * 4) > -0.2;
    if (blink) text('PRESS SPACE OR CLICK TO LAUNCH', VIEW.width / 2, 448, 20, '#ffd23b', 'center', true);
    if (best > 0) text(`BEST ${best.toLocaleString('en-US')}`, VIEW.width / 2, 486, 15, '#8b96ab', 'center', true);
    text('W thrust · A/D steer · S brake · E mine · Q scan · Click a world to set course', VIEW.width / 2, 664, 13, '#5a6478', 'center', true);
  }

  function drawOver(state, best) {
    const won = state.phase === 'won';
    const score = won ? state.finalScore : 0;
    const cargoVal = Math.floor(state.cargo.ti * PRICE.sell.ti + state.cargo.he3 * PRICE.sell.he3
      + state.cargo.xeno * PRICE.sell.xeno + state.cargo.art * PRICE.sell.art);
    const lines = won
      ? [
        { text: `Time  ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}  ·  Planets surveyed 6 / 6`, size: 16, color: '#c6d0e0' },
        { text: `Credits ${Math.floor(state.credits)}  ·  Cargo value ${cargoVal}  ·  Fuel left ${Math.floor(state.ship.fuel)}`, size: 16, color: '#c6d0e0' },
        { text: `FINAL SCORE  ${score.toLocaleString('en-US')}`, size: 24, color: '#37e0a0' },
      ]
      : [
        { text: `The survey ends here — ${state.lostReason}.`, size: 16, color: '#c6d0e0' },
        { text: `Planets surveyed ${state.bodies.filter((b) => b.scanned).length} / 6  ·  Time ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, size: 16, color: '#c6d0e0' },
      ];
    if (won && best > 0) lines.push({ text: `BEST ${Math.max(best, score).toLocaleString('en-US')}`, size: 15, color: '#8b96ab' });
    drawCenterPanel(won ? 'SURVEY COMPLETE' : 'SHIP LOST', lines, 'PRESS SPACE TO FLY AGAIN', won ? '#37e0a0' : '#ff5a4e');
  }

  /** Paint one frame: the world, then the console, then the screen's panel. */
  function draw(state, screen, best) {
    const time = state.time;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#04060d';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const cam = cameraFor(state.ship.x, state.ship.y);
    drawBackground(cam, time);
    const sun = state.bodies.find((b) => b.kind === 'star');
    if (sun) drawSun(sun, cam, time);
    for (const body of state.bodies) {
      if (body.kind === 'star') continue;
      const sx = body.x - cam.x;
      const sy = body.y - cam.y;
      if (sx < -160 || sx > VIEW.width + 160 || sy < -160 || sy > VIEW.height + 160) continue;
      if (body.kind === 'anomaly') { drawAnomaly(body, cam, time); continue; }
      const sprite = getSprite(body);
      context.drawImage(sprite, sx - sprite.width / 2, sy - sprite.height / 2);
      if (body.kind === 'station') {
        const blink = Math.sin(time * 3 + body.spin) > 0;
        context.fillStyle = blink ? '#ffd23b' : '#7a5a1e';
        context.beginPath();
        context.arc(sx, sy - body.radius * 0.72, 2.5, 0, TAU);
        context.fill();
      }
    }
    drawAsteroids(state, cam);
    for (const p of state.particles) {
      if (!p.active) continue;
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx < 0 || sx > VIEW.width || sy < 0 || sy > VIEW.height) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
    drawScanAndMine(state, cam, time);
    drawShip(state, cam, time);
    drawBodyLabels(state, cam);
    drawPrompts(state, cam);
    drawDockBar(state);
    drawStranded(state);
    drawLowFuel(state);
    drawConsole(state, time);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(3, 5, 12, 0.5)';
      context.fillRect(0, 0, VIEW.width, VIEW.height);
      drawCenterPanel('PAUSED', [{ text: 'The survey waits for you.', size: 16, color: '#8b96ab' }], 'P — RESUME', '#e8eef7');
    } else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x) / view.scale,
        y: (clientY - rect.top - view.y) / view.scale,
      };
    },
    hitDockButton(fieldX, fieldY) {
      if (!dockedNow) return null;
      for (const rect of dockRects) {
        if (fieldX >= rect.x && fieldX <= rect.x + rect.w && fieldY >= rect.y && fieldY <= rect.y + rect.h) {
          return rect.enabled ? rect.action : null;
        }
      }
      return null;
    },
  };
}
