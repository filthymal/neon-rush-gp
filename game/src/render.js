// NEON RUSH GP — all drawing: synthwave sky (gradient, striped sun, stars,
// parallax skyline), the pseudo-3D road, traffic sprites, the HUD and the
// menu / countdown / finish overlays.
import {
  WIDTH, HEIGHT, SEGMENT_LENGTH, LANES, ROAD_WIDTH,
  CAMERA_HEIGHT, CAMERA_DEPTH, DRAW_DISTANCE, FOG_DENSITY, PALETTE,
} from './config.js';
import { clamp, exponentialFog, percentRemaining } from './track.js';
import { drawCar } from './sprites.js';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / p.camera.z;
  p.screen.x = Math.round((width / 2) + (p.screen.scale * p.camera.x * width / 2));
  p.screen.y = Math.round((height / 2) - (p.screen.scale * p.camera.y * height / 2));
  p.screen.w = Math.round((p.screen.scale * ROAD_WIDTH * width / 2));
}

// ---- background: pre-rendered skyline strips, drawn with parallax ----
function makeSkyline(width, height, seed, litRatio) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const g = c.getContext('2d');
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let x = 0;
  while (x < width) {
    const bw = 26 + rnd() * 70;
    const bh = height * (0.25 + rnd() * 0.75);
    g.fillStyle = '#0d0620';
    g.fillRect(x, height - bh, bw, bh);
    // antenna
    if (rnd() > 0.7) { g.fillRect(x + bw / 2 - 1, height - bh - 18, 2, 18); }
    // lit windows
    for (let wy = height - bh + 8; wy < height - 8; wy += 14) {
      for (let wx = x + 5; wx < x + bw - 6; wx += 11) {
        if (rnd() < litRatio) {
          g.fillStyle = rnd() > 0.5 ? '#ffd319' : '#00f0ff';
          g.globalAlpha = 0.5 + rnd() * 0.5;
          g.fillRect(wx, wy, 5, 7);
        }
      }
    }
    g.globalAlpha = 1;
    x += bw + 4 + rnd() * 14;
  }
  return c;
}

let skylineFar = null;
let skylineNear = null;
let stars = null;

function ensureBackground() {
  if (!skylineFar) {
    skylineFar = makeSkyline(1600, 190, 12345, 0.10);
    skylineNear = makeSkyline(1600, 150, 777, 0.28);
    stars = [];
    let s = 99;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 130; i++) stars.push([rnd() * WIDTH, rnd() * HEIGHT * 0.42, 0.4 + rnd() * 1.4]);
  }
}

export function renderBackground(ctx, skyOffset, hillOffset, time) {
  ensureBackground();
  // sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.62);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(0.85, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT * 0.62);

  // stars
  ctx.fillStyle = '#ffffff';
  for (const [sx, sy, sr] of stars) {
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.001 + sx));
    ctx.fillRect(sx, sy, sr, sr);
  }
  ctx.globalAlpha = 1;

  // striped synthwave sun
  const sunX = WIDTH * 0.5 - skyOffset * 0.12;
  const sunY = HEIGHT * 0.46;
  const sunR = 92;
  const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunGrad.addColorStop(0, PALETTE.sunCore);
  sunGrad.addColorStop(0.55, '#ff7a3d');
  sunGrad.addColorStop(1, PALETTE.sunRing);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  ctx.fillStyle = PALETTE.skyLow;
  let stripeY = sunY + 8;
  let stripeH = 3;
  while (stripeY < sunY + sunR) {
    ctx.fillRect(sunX - sunR, stripeY, sunR * 2, stripeH);
    stripeY += stripeH + 11;
    stripeH += 2;
  }
  ctx.restore();

  // skyline layers with parallax
  const farOff = -((skyOffset * 0.25) % 1600);
  const nearOff = -((skyOffset * 0.55) % 1600);
  ctx.drawImage(skylineFar, farOff, HEIGHT * 0.62 - 190 + hillOffset * 0.3);
  ctx.drawImage(skylineFar, farOff + 1600, HEIGHT * 0.62 - 190 + hillOffset * 0.3);
  ctx.drawImage(skylineNear, nearOff, HEIGHT * 0.62 - 150 + hillOffset * 0.6);
  ctx.drawImage(skylineNear, nearOff + 1600, HEIGHT * 0.62 - 150 + hillOffset * 0.6);
}

function renderSegment(ctx, width, lanes, x1, y1, w1, x2, y2, w2, fog, color, isStart) {
  const r1 = w1 / Math.max(6, 2 * lanes);
  const r2 = w2 / Math.max(6, 2 * lanes);
  const l1 = w1 / Math.max(32, lanes * 8);
  const l2 = w2 / Math.max(32, lanes * 8);

  // grass
  ctx.fillStyle = color === 'light' ? PALETTE.grassLight : PALETTE.grassDark;
  ctx.fillRect(0, y2, width, y1 - y2);

  // rumble strips
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2,
    color === 'light' ? PALETTE.rumbleLight : PALETTE.rumbleDark);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2,
    color === 'light' ? PALETTE.rumbleLight : PALETTE.rumbleDark);

  // road
  if (isStart) {
    // checkered start / finish line
    const checks = 8;
    for (let i = 0; i < checks; i++) {
      const t0 = i / checks; const t1 = (i + 1) / checks;
      const cx1 = x1 - w1 + 2 * w1 * t0; const cx2 = x1 - w1 + 2 * w1 * t1;
      const dx1 = x2 - w2 + 2 * w2 * t0; const dx2 = x2 - w2 + 2 * w2 * t1;
      polygon(ctx, cx1, y1, cx2, y1, dx2, y2, dx1, y2, i % 2 === 0 ? '#f5f0f6' : '#0a0a12');
    }
  } else {
    polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2,
      color === 'light' ? PALETTE.roadLight : PALETTE.roadDark);
  }

  // lane markers
  if (color === 'light') {
    const lw1 = (w1 * 2) / lanes;
    const lw2 = (w2 * 2) / lanes;
    for (let lane = 1; lane < lanes; lane++) {
      const a = x1 - w1 + lw1 * lane;
      const b = x2 - w2 + lw2 * lane;
      polygon(ctx, a - l1 / 2, y1, a + l1 / 2, y1, b + l2 / 2, y2, b - l2 / 2, y2, PALETTE.lane);
    }
  }

  // fog wash
  if (fog < 1) {
    ctx.globalAlpha = 1 - fog;
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(0, y2, width, y1 - y2);
    ctx.globalAlpha = 1;
  }
}

export function renderRoad(ctx, segments, state, time) {
  const width = WIDTH;
  const height = HEIGHT;
  const baseSegment = state.baseSegment;
  const basePercent = percentRemaining(state.z, SEGMENT_LENGTH);
  const playerY = state.playerY;

  renderBackground(ctx, state.skyOffset, state.hillOffset, time);

  let maxy = height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const segment = segments[(baseSegment.index + n) % segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = exponentialFog(n / DRAW_DISTANCE, FOG_DENSITY);
    segment.clip = maxy;

    const zOffset = segment.looped ? state.trackLength : 0;
    project(segment.p1, (state.playerX * ROAD_WIDTH) - x, playerY + CAMERA_HEIGHT, state.z - zOffset, width, height);
    project(segment.p2, (state.playerX * ROAD_WIDTH) - x - dx, playerY + CAMERA_HEIGHT, state.z - zOffset, width, height);

    x += dx;
    dx += segment.curve;

    if (segment.p1.camera.z <= CAMERA_DEPTH ||
        segment.p2.screen.y >= segment.p1.screen.y ||
        segment.p2.screen.y >= maxy) {
      continue;
    }
    renderSegment(ctx, width, LANES,
      segment.p1.screen.x, segment.p1.screen.y, segment.p1.screen.w,
      segment.p2.screen.x, segment.p2.screen.y, segment.p2.screen.w,
      segment.fog, segment.color, segment.index === 0);
    maxy = segment.p1.screen.y;
  }

  // Traffic cars, far to near. A car is drawn only down to the hill crest
  // in front of it (segment.clip): the part below the crest is occluded,
  // so the sprite is clipped to the region above clipY, and skipped whole
  // when even its roof sits below the crest line.
  for (let n = DRAW_DISTANCE - 1; n > 0; n--) {
    const segment = segments[(baseSegment.index + n) % segments.length];
    for (const car of segment.cars) {
      const scale = segment.p1.screen.scale;
      const clipY = segment.clip || 0;
      // spriteW is the car's world width (fraction of the road) projected:
      // world width * perspective scale * half the screen width
      const spriteW = car.spriteW * ROAD_WIDTH * scale * (width / 2);
      const spriteH = spriteW * 0.46;
      const spriteX = segment.p1.screen.x + (scale * car.offset * ROAD_WIDTH * width / 2);
      const spriteY = segment.p1.screen.y;
      if (spriteW < 4 || spriteY - spriteH > clipY) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, clipY);
      ctx.clip();
      drawCar(ctx, spriteX, spriteY, spriteW, car.color, car.color, 0);
      ctx.restore();
    }
    segment.cars.length = 0;
  }
}

export function renderPlayer(ctx, state) {
  const bounce = Math.sin(state.time * 0.02) * 1.5 * (state.speed / 12000);
  const steerTilt = state.steer * 14 * (state.speed / 12000);
  const w = 300;
  const cx = WIDTH / 2 + steerTilt;
  const bottom = HEIGHT + 34 + bounce;
  ctx.save();
  if (state.offroad) {
    ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2);
  }
  drawCar(ctx, cx, bottom, w, '#ff2975', '#00f0ff', 1);
  ctx.restore();
}

// ---- HUD ----
function hudText(ctx, text, x, y, size, color, align = 'left', glow = null) {
  ctx.font = `900 ${size}px 'Arial Black', 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 14; }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}

export function renderHud(ctx, state) {
  const pad = 24;
  // top-left: lap + checkpoint clock
  hudText(ctx, `LAP ${Math.min(state.lap, 3)}/3`, pad, 52, 30, PALETTE.hudWhite);
  const timeColor = state.timeLeft < 10 ? '#ff3b3b' : PALETTE.hudCyan;
  hudText(ctx, `${Math.ceil(state.timeLeft)}`, pad, 96, 30, timeColor);
  hudText(ctx, 'TIME', pad + 62, 96, 16, PALETTE.hudWhite, 'left');
  // checkpoint time bar
  ctx.fillStyle = 'rgba(245,240,246,0.25)';
  ctx.fillRect(pad, 108, 190, 8);
  ctx.fillStyle = timeColor;
  ctx.fillRect(pad, 108, 190 * clamp(state.timeLeft / 75, 0, 1), 8);

  // top-center: position
  const posText = `${state.position}${ordinal(state.position)}`;
  hudText(ctx, posText, WIDTH / 2, 52, 34, PALETTE.hudYellow, 'center', PALETTE.hudYellow);
  hudText(ctx, `/ ${state.totalRacers}`, WIDTH / 2, 82, 18, PALETTE.hudWhite, 'center');

  // top-right: speed
  const kmh = Math.round((state.speed / 12400) * 320);
  hudText(ctx, `${kmh}`, WIDTH - pad, 62, 52, PALETTE.hudCyan, 'right', PALETTE.hudCyan);
  hudText(ctx, 'KM/H', WIDTH - pad, 92, 16, PALETTE.hudWhite, 'right');

  // bottom-left: total time + score
  hudText(ctx, formatTime(state.raceTime), pad, HEIGHT - 24, 24, PALETTE.hudWhite);
  hudText(ctx, `SCORE ${state.score}`, pad, HEIGHT - 58, 18, PALETTE.hudYellow);

  // bottom-right: high score
  hudText(ctx, `BEST ${state.highScore}`, WIDTH - pad, HEIGHT - 24, 18, PALETTE.hudWhite, 'right');

  // minimap
  renderMinimap(ctx, state);
}

function ordinal(n) {
  if (n === 1) return 'ST';
  if (n === 2) return 'ND';
  if (n === 3) return 'RD';
  return 'TH';
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const cs = Math.floor((t % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function renderMinimap(ctx, state) {
  const map = state.trackMap;
  const mw = 150; const mh = 96;
  const mx = WIDTH / 2 - mw / 2;
  const my = 92;
  const spanX = map.maxX - map.minX || 1;
  const spanY = map.maxY - map.minY || 1;
  const scale = Math.min((mw - 16) / spanX, (mh - 16) / spanY);
  const ox = mx + mw / 2 - ((map.minX + map.maxX) / 2) * scale;
  const oy = my + mh / 2 - ((map.minY + map.maxY) / 2) * scale;
  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = 'rgba(11,6,32,0.72)';
  ctx.fillRect(mx - 8, my - 8, mw + 16, mh + 16);
  ctx.strokeStyle = 'rgba(245,240,246,0.25)';
  ctx.strokeRect(mx - 8, my - 8, mw + 16, mh + 16);
  ctx.beginPath();
  for (let i = 0; i < map.points.length; i++) {
    const [px, py] = map.points[i];
    const sx = ox + px * scale;
    const sy = oy + py * scale;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  // player dot
  const prog = ((state.z % state.trackLength) / state.trackLength);
  const idx = Math.floor(prog * map.points.length) % map.points.length;
  const [px, py] = map.points[idx];
  ctx.fillStyle = '#ff2975';
  ctx.beginPath();
  ctx.arc(ox + px * scale, oy + py * scale, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- overlays ----
function overlayPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(11,6,32,0.62)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  hudText(ctx, title, WIDTH / 2, 210, 64, accent, 'center', accent);
  let y = 300;
  for (const [text, size, color] of lines) {
    hudText(ctx, text, WIDTH / 2, y, size, color, 'center');
    y += size + 26;
  }
}

export function renderMenu(ctx, state) {
  overlayPanel(ctx, 'NEON RUSH GP', [
    ['3 LAPS  ·  12 RIVALS  ·  BEAT THE CLOCK', 22, PALETTE.hudCyan],
    [`BEST  ${state.highScore}`, 20, PALETTE.hudYellow],
    ['ARROWS / WASD — STEER & DRIVE', 20, PALETTE.hudWhite],
    ['SPACE — BRAKE      ·      M — MUSIC', 18, PALETTE.hudWhite],
    [state.blink ? 'PRESS ENTER TO RACE' : '', 26, PALETTE.hudPink],
  ], PALETTE.hudPink);
}

export function renderCountdown(ctx, state) {
  const label = state.countdown > 0.5 ? String(Math.ceil(state.countdown)) : 'GO!';
  const color = label === 'GO!' ? '#00ff9d' : '#ff3b3b';
  hudText(ctx, label, WIDTH / 2, HEIGHT / 2 - 40, 110, color, 'center', color);
  // start lights
  for (let i = 0; i < 3; i++) {
    const lit = state.countdown <= 3 - i;
    ctx.fillStyle = lit ? '#ff3b3b' : 'rgba(245,240,246,0.25)';
    ctx.beginPath();
    ctx.arc(WIDTH / 2 - 70 + i * 70, HEIGHT / 2 + 70, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderFinish(ctx, state) {
  const won = state.position === 1;
  overlayPanel(ctx, won ? 'YOU WIN THE GP!' : 'RACE COMPLETE', [
    [`FINISHED  ${state.position}${ordinal(state.position)}  OF  ${state.totalRacers}`, 30, PALETTE.hudYellow],
    [`TIME  ${formatTime(state.raceTime)}`, 26, PALETTE.hudWhite],
    [`SCORE  ${state.score}`, 26, PALETTE.hudCyan],
    [state.score > state.highScore ? 'NEW BEST SCORE!' : `BEST  ${state.highScore}`, 20, PALETTE.hudPink],
    [state.blink ? 'PRESS ENTER TO RACE AGAIN' : '', 22, PALETTE.hudWhite],
  ], won ? '#00ff9d' : PALETTE.hudCyan);
}

export function renderGameOver(ctx, state) {
  overlayPanel(ctx, 'TIME UP!', [
    [`YOU RAN OUT OF TIME ON LAP ${state.lap}`, 26, PALETTE.hudWhite],
    [`SCORE  ${state.score}`, 24, PALETTE.hudCyan],
    [state.blink ? 'PRESS ENTER TO TRY AGAIN' : '', 22, PALETTE.hudPink],
  ], '#ff3b3b');
}
