// NEON RUSH GP — game state and rules: menu attract mode, countdown start,
// driving physics (accel, brake, steering, centrifugal push, off-road),
// traffic cars, collisions, laps, checkpoint clock, position, scoring and
// the persistent best score.
import {
  SEGMENT_LENGTH, ROAD_WIDTH, MAX_SPEED,
  ACCEL, BRAKE, DECEL, OFFROAD_DECEL, OFFROAD_LIMIT, STEER_RATE, CENTRIFUGAL,
  TOTAL_LAPS, START_TIME, LAP_BONUS_TIME, TRAFFIC_COUNT, TRAFFIC_COLORS,
} from './config.js';
import {
  buildTrack, buildTrackMap, findSegment, trackLength, clamp,
  increase, mulberry32,
} from './track.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import {
  renderRoad, renderPlayer, renderHud, renderMenu,
  renderCountdown, renderFinish, renderGameOver,
} from './render.js';

const HIGH_SCORE_KEY = 'neon-rush-gp-best';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.segments = buildTrack();
    this.trackLength = trackLength(this.segments);
    this.trackMap = buildTrackMap(this.segments);
    this.input = new Input();
    this.sound = new SoundEngine();
    this.state = 'menu'; // menu | countdown | racing | finish | gameover
    this.time = 0;
    this.last = 0;
    this.blink = true;
    this.resetRace();
    this.highScore = Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);
  }

  resetRace() {
    this.position = 0;
    this.playerX = 0;
    this.speed = 0;
    this.steer = 0;
    this.lap = 1;
    this.raceTime = 0;
    this.timeLeft = START_TIME;
    this.score = 0;
    this.countdown = 3.6;
    this.lastCount = 4;
    this.goBeeped = false;
    this.holdSpeed = null; // screenshot poses hold a fixed speed
    this.skyOffset = 0;
    this.hillOffset = 0;
    this.offroad = false;
    this.finished = false;
    this.traffic = [];
    this.spawnTraffic(1);
  }

  spawnTraffic(seed) {
    const rnd = mulberry32(seed);
    const cars = [];
    for (let i = 0; i < TRAFFIC_COUNT; i++) {
      const ahead = 0.06 + rnd() * 0.85; // spread over the first lap
      cars.push({
        z: ahead * this.trackLength,
        offset: -0.75 + rnd() * 1.5,
        speed: MAX_SPEED * (0.62 + rnd() * 0.26),
        color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
        spriteW: 0.62 + rnd() * 0.1,
        wobble: rnd() * Math.PI * 2,
      });
    }
    cars.sort((a, b) => b.z - a.z);
    this.traffic = cars;
  }

  get playerSegment() { return findSegment(this.segments, this.position + 1080 * 0.84); }
  get baseSegment() { return findSegment(this.segments, this.position); }
  get playerY() { return this.playerSegment.p1.world.y; }

  get progress() {
    return (this.lap - 1) * this.trackLength + this.position;
  }

  get positionRank() {
    let rank = 1;
    for (const car of this.traffic) {
      if (car.z > this.progress) rank++;
    }
    return rank;
  }

  startCountdown() {
    this.resetRace();
    this.state = 'countdown';
    this.sound.ensure();
    this.sound.resume();
    this.sound.startMusic();
  }

  update(dt) {
    this.time += dt;
    this.blink = Math.floor(this.time * 2) % 2 === 0;
    if (this.input.consume('music')) this.sound.toggleMusic();

    if (this.state === 'menu') {
      // attract mode: slow auto-drive down the start straight
      this.speed = MAX_SPEED * 0.32;
      this.position = increase(this.position, dt * this.speed, this.trackLength);
      this.skyOffset += dt * 2;
      this.playerX = Math.sin(this.time * 0.3) * 0.2;
      if (this.input.consume('enter')) this.startCountdown();
      return;
    }

    if (this.state === 'countdown') {
      this.countdown -= dt;
      const whole = Math.ceil(this.countdown);
      if (whole !== this.lastCount && whole > 0) {
        this.lastCount = whole;
        this.sound.beep(440, 0.12, 'square', 0.1);
      }
      if (this.countdown <= 0.6 && !this.goBeeped) {
        this.goBeeped = true;
        this.sound.beep(880, 0.3, 'square', 0.14);
      }
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.goBeeped = false;
      }
      return;
    }

    if (this.state === 'finish' || this.state === 'gameover') {
      this.speed = Math.max(0, this.speed + DECEL * dt);
      this.position = increase(this.position, dt * this.speed, this.trackLength);
      this.sound.setEngine(0, false);
      this.sound.setSkid(0);
      if (this.input.consume('enter')) this.startCountdown();
      return;
    }

    // ---- racing ----
    this.raceTime += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.state = 'gameover';
      this.sound.beep(220, 0.5, 'sawtooth', 0.12);
      return;
    }

    const speedRatio = this.speed / MAX_SPEED;
    const playerSegment = this.playerSegment;
    const steer = this.input.steer;
    this.steer = steer;

    // steering + centrifugal push
    const dx = dt * STEER_RATE * speedRatio;
    const startPosition = this.position;
    this.position = increase(this.position, dt * this.speed, this.trackLength);
    this.playerX += dx * steer;
    this.playerX -= dx * speedRatio * playerSegment.curve * CENTRIFUGAL;
    this.playerX = clamp(this.playerX, -2.2, 2.2);

    // throttle / brake
    if (this.input.up) this.speed += ACCEL * dt;
    else this.speed += DECEL * dt;
    if (this.input.down) this.speed += BRAKE * dt;

    // off-road
    this.offroad = Math.abs(this.playerX) > 1;
    if (this.offroad) {
      if (this.speed > OFFROAD_LIMIT) this.speed += OFFROAD_DECEL * dt;
      this.sound.setSkid(0.05 + speedRatio * 0.05);
    } else if (Math.abs(steer) > 0 && speedRatio > 0.6) {
      this.sound.setSkid(0.06);
    } else {
      this.sound.setSkid(0);
    }

    this.speed = clamp(this.speed, 0, MAX_SPEED);
    if (this.holdSpeed !== null) this.speed = this.holdSpeed;

    // traffic movement + collisions (car.z is total progress, unbounded;
    // segment lookup wraps it with % trackLength)
    for (const car of this.traffic) {
      car.z += dt * car.speed;
      car.offset += Math.sin(this.time * 0.5 + car.wobble) * 0.0004;
      car.offset = clamp(car.offset, -0.85, 0.85);
      const dz = car.z - this.progress;
      if (Math.abs(dz) < SEGMENT_LENGTH * 0.9 && Math.abs(car.offset - this.playerX) < 0.55) {
        // bump: lose speed, shove aside
        this.speed = Math.min(this.speed, car.speed * 0.85);
        this.playerX += (this.playerX < car.offset ? -1 : 1) * 0.25;
        this.playerX = clamp(this.playerX, -2.2, 2.2);
        this.sound.beep(140, 0.15, 'sawtooth', 0.16);
        this.score = Math.max(0, this.score - 25);
      }
    }

    // lap crossing (start/finish line at z = 0)
    if (startPosition > this.position && this.position < SEGMENT_LENGTH * 4) {
      this.lap++;
      if (this.lap > TOTAL_LAPS) {
        this.finishRace();
      } else {
        this.timeLeft += LAP_BONUS_TIME;
        this.score += 1000;
        this.sound.checkpoint();
      }
    }

    // score trickles with speed (kept as a float; floored for display)
    this.score += speedRatio * speedRatio * dt * 12;

    // scenery parallax follows the road's curve
    this.skyOffset += playerSegment.curve * speedRatio * dt * 2.2;
    this.hillOffset = this.playerY * 0.02;

    this.sound.setEngine(speedRatio, true);
  }

  finishRace() {
    this.state = 'finish';
    this.finished = true;
    this.score = Math.floor(this.score);
    const rank = this.positionRank;
    const rankBonus = (this.traffic.length + 1 - rank) * 500;
    const timeBonus = Math.floor(this.timeLeft) * 20;
    this.score += rankBonus + timeBonus;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
    }
    this.sound.fanfare();
    this.sound.setEngine(0, false);
    this.sound.setSkid(0);
  }

  // Place traffic cars onto the segments they occupy for this frame.
  assignTrafficToSegments() {
    for (const car of this.traffic) {
      const rel = car.z - this.progress;
      if (rel > 0 && rel < 220 * SEGMENT_LENGTH) {
        const seg = findSegment(this.segments, car.z % this.trackLength);
        seg.cars.push(car);
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const view = {
      z: this.position, // distance along the track (road renderer)
      playerX: this.playerX,
      playerY: this.playerY,
      baseSegment: this.baseSegment,
      playerSegment: this.playerSegment,
      trackLength: this.trackLength,
      trackMap: this.trackMap,
      skyOffset: this.skyOffset,
      hillOffset: this.hillOffset,
      speed: this.speed,
      steer: this.steer,
      offroad: this.offroad,
      lap: this.lap,
      timeLeft: this.timeLeft,
      raceTime: this.raceTime,
      score: Math.floor(this.score),
      highScore: this.highScore,
      position: this.positionRank, // race rank (HUD)
      totalRacers: this.traffic.length + 1,
      time: this.time,
      blink: this.blink,
      countdown: this.countdown,
    };
    this.assignTrafficToSegments();
    renderRoad(ctx, this.segments, view, this.time);
    renderPlayer(ctx, view);
    if (this.state === 'menu') renderMenu(ctx, view);
    else if (this.state === 'countdown') renderCountdown(ctx, view);
    else if (this.state === 'finish') renderFinish(ctx, view);
    else if (this.state === 'gameover') renderGameOver(ctx, view);
    else renderHud(ctx, view);
  }

  frame(now) {
    const dt = Math.min(1 / 20, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.update(dt);
    this.render();
  }
}
