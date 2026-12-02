// NEON RUSH GP — track construction: turns the section list from config.js
// into the segment array the renderer walks, plus lookup helpers and a
// top-down map outline used by the HUD minimap.
import {
  SEGMENT_LENGTH, RUMBLE_LENGTH, TRACK_SECTIONS, PALETTE,
} from './config.js';

export function easeIn(a, b, t) { return a + (b - a) * t * t; }
export function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function increase(start, inc, max) {
  let v = start + inc;
  while (v >= max) v -= max;
  while (v < 0) v += max;
  return v;
}
export function percentRemaining(n, total) { return (n % total) / total; }
export function exponentialFog(distance, density) {
  return 1 / (Math.exp(distance * distance * density));
}

// Seeded RNG so screenshot states and traffic placement are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    cars: [],
    color: Math.floor(n / RUMBLE_LENGTH) % 2 === 0 ? 'light' : 'dark',
    fog: 1,
    clip: 0,
    looped: false,
  });
}

function addRoad(segments, enter, hold, leave, curve, dy) {
  const startY = lastY(segments);
  const endY = startY + dy * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

export function buildTrack() {
  const segments = [];
  for (const [length, curve, hill] of TRACK_SECTIONS) {
    const enter = Math.floor(length / 3);
    const hold = Math.floor(length / 3);
    const leave = length - enter - hold;
    addRoad(segments, enter, hold, leave, curve, hill);
  }
  return segments;
}

// Integrate the curves into a flat 2D outline of the circuit for the minimap.
export function buildTrackMap(segments) {
  const points = [];
  let angle = 0;
  let x = 0;
  let y = 0;
  const step = SEGMENT_LENGTH;
  // Per-segment turn rate chosen so the circuit closes: the sections' curves
  // sum to -230, and 230 * 0.0273 ≈ 2π, so the outline loops back on itself.
  for (const s of segments) {
    angle += s.curve * 0.0273;
    x += Math.sin(angle) * step;
    y += Math.cos(angle) * step;
    points.push([x, y]);
  }
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const [px, py] of points) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  return { points, minX, maxX, minY, maxY };
}

export function findSegment(segments, z) {
  const n = segments.length;
  return segments[Math.floor(z / SEGMENT_LENGTH) % n];
}

export function trackLength(segments) {
  return segments.length * SEGMENT_LENGTH;
}

export { PALETTE };
