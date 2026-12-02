// NEON RUSH GP — bootstrap: creates the game, runs the frame loop and
// honours ?shot= for deterministic screenshot states (menu, mid-race,
// corner, finish) plus ?seed= for reproducible traffic placement.
import { WIDTH, HEIGHT } from './config.js';
import { Game } from './game.js';

const canvas = document.getElementById('game');
canvas.width = WIDTH;
canvas.height = HEIGHT;

const game = new Game(canvas);
window.__game = game; // exposed for play-testing and debugging only
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

function applyShot() {
  if (!shot) return;
  if (shot === 'start') {
    // menu over the start straight, car centred, skyline behind
    game.state = 'menu';
    game.position = 0;
    game.playerX = 0;
  } else if (shot === 'play') {
    // mid-race: lap 2, flat-out on a straight, mid-field (7th of 13)
    game.state = 'racing';
    game.lap = 2;
    game.position = 30 * 200;
    game.playerX = 0.15;
    game.speed = 10800;
    game.holdSpeed = 10800;
    game.timeLeft = 41;
    game.raceTime = 47.32;
    game.score = 4860;
    game.spawnTraffic(seed);
    game.traffic.forEach((car, i) => {
      car.z = i < 6 ? game.progress + 1200 + i * 2400 : game.progress - 2000 - (i - 6) * 3000;
    });
  } else if (shot === 'corner') {
    // night corner: lap 1, flat left sweeper with the city behind
    game.state = 'racing';
    game.lap = 1;
    game.position = 1000 * 200;
    game.playerX = -0.3;
    game.speed = 7200;
    game.holdSpeed = 7200;
    game.timeLeft = 52;
    game.raceTime = 18.74;
    game.score = 1240;
    game.spawnTraffic(seed + 1);
    game.traffic.forEach((car, i) => {
      car.z = i < 6 ? game.progress + 900 + i * 2800 : game.progress - 2000 - (i - 6) * 3000;
    });
  } else if (shot === 'finish') {
    // chequered flag: race won, results panel up
    game.state = 'finish';
    game.lap = 3;
    game.position = 0;
    game.playerX = 0;
    game.speed = 0;
    game.raceTime = 96.41;
    game.timeLeft = 23;
    game.score = 12840;
    game.traffic.forEach((car) => { car.z = game.progress - 800; });
  }
}

applyShot();

let first = performance.now();
function loop(now) {
  game.frame(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame((now) => {
  first = now;
  game.last = now;
  // In shot mode the scene is posed once and then only the sky shimmer
  // advances; the frame loop still runs so the canvas is live.
  loop(now);
});
void first;
