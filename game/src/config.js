// NEON RUSH GP — configuration: dimensions, physics tuning, palette and the
// track layout (a night-time neon grand prix circuit).
export const WIDTH = 1280;
export const HEIGHT = 720;

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const LANES = 3;
export const ROAD_WIDTH = 2200;
export const CAMERA_HEIGHT = 1080;
export const FIELD_OF_VIEW = 100;
export const CAMERA_DEPTH = 1 / Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);
export const DRAW_DISTANCE = 220;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const CENTRIFUGAL = 0.28;
export const FOG_DENSITY = 4.5;

export const MAX_SPEED = SEGMENT_LENGTH * 62; // ~12,400 units/s
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED / 2.2;
export const OFFROAD_LIMIT = MAX_SPEED / 2.2;
export const STEER_RATE = 1.9;

export const TOTAL_LAPS = 3;
export const START_TIME = 75; // seconds on the clock at the green light
export const LAP_BONUS_TIME = 60; // seconds added per completed lap
export const TRAFFIC_COUNT = 12;

// [segments, curve, hill] — curve: -6..6 (negative = left), hill: height change.
export const TRACK_SECTIONS = [
  [90, 0, 0], // start / finish straight
  [110, 2, 0], // gentle right
  [80, 4, 18], // right, climbing
  [70, 0, -26], // dip
  [100, -3, 0], // left sweeper
  [60, -5, 12], // hard left, rising
  [90, 0, -18], // downhill straight
  [120, 3, 42], // long climb, right
  [90, 5, 0], // hairpin right
  [70, -2, -42], // dive down, left
  [110, 0, 0], // back straight
  [210, -4, 0], // long left sweeper home
];

export const PALETTE = {
  skyTop: '#0b0620',
  skyMid: '#2a0a4a',
  skyLow: '#ff2e88',
  horizon: '#ff7a3d',
  sunCore: '#ffd319',
  sunRing: '#ff2975',
  roadLight: '#3a3f5c',
  roadDark: '#343a55',
  grassLight: '#0d1f33',
  grassDark: '#0b1a2c',
  rumbleLight: '#ff2975',
  rumbleDark: '#f5f0f6',
  lane: '#8ef6ff',
  fog: '#1a0b2e',
  hudCyan: '#00f0ff',
  hudPink: '#ff2975',
  hudYellow: '#ffd319',
  hudWhite: '#f5f0f6',
};

export const TRAFFIC_COLORS = [
  '#ff2975', '#00f0ff', '#ffd319', '#7b2fff', '#00ff9d',
  '#ff7a3d', '#4d7cfe', '#ff4d6d', '#b6ff00', '#ff9de2',
  '#2fffdc', '#ff5c5c',
];
