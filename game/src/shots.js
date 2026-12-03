// Deterministic screenshot states (?shot=start|race|battle|finish).
// Used only to take the entry's screenshots: each one freezes a readable
// mid-game moment — grid + countdown, a mid-race battle, a final-lap drift,
// and the results table. Normal play never passes ?shot.

import { CENTRELINE, ARC, TRACK_LENGTH, pointAt } from './track.js';
import { raceOrder } from './car.js';
import { RACE } from './config.js';

function gatesPassedAt(sample) {
  const n = CENTRELINE.length;
  let passed = 0;
  for (let g = 0; g < 8; g++) {
    const gate = Math.floor((g * n) / 8);
    if (((sample - gate + n) % n) < n / 2 && sample >= gate) passed++;
  }
  return passed;
}

function placeCar(car, sample, lateral, speed, lap) {
  const [x, y, heading] = pointAt(sample, lateral);
  car.x = x;
  car.y = y;
  car.angle = heading;
  car.speed = speed;
  car.sample = sample;
  car.onTrack = true;
  car.lap = lap;
  car.gatesPassed = gatesPassedAt(sample);
  car.nextGate = car.gatesPassed % 8;
  car.lapStart = 0;
  car._prevSample = sample;
  car.totalProgress = (lap - 1) * TRACK_LENGTH + ARC[sample];
}

function setHud(state, player, raceMs) {
  state.raceMs = raceMs;
  state.playerPosition = raceOrder(state.cars).indexOf(player) + 1;
  state.hud = {
    lap: player.lap,
    raceMs,
    bestLapMs: player.bestLapMs,
    lastLapMs: player.lastLapMs,
    speed: player.speed,
    position: state.playerPosition,
    carName: player.name,
    onTrack: player.onTrack,
    progress: ARC[player.sample] / TRACK_LENGTH,
  };
}

export function applyShot(state, shot, hooks) {
  state.shotHold = true; // freeze the scene: the screenshot is a still frame
  const player = state.player;
  const rivals = state.cars.filter((c) => c !== player);

  if (shot === 'start') {
    hooks.startCountdown();
    state.countdownMs = 2900;
    state.countdownShown = '3';
    return;
  }

  if (shot === 'race') {
    // Lap 2, halfway round, player chasing the leader at full speed.
    state.phase = 'racing';
    placeCar(player, 320, -20, 385, 2);
    player.bestLapMs = 18300;
    player.lastLapMs = 18700;
    placeCar(rivals[0], 385, 10, 378, 2);
    placeCar(rivals[1], 268, 30, 372, 2);
    placeCar(rivals[2], 210, -30, 360, 2);
    setHud(state, player, 27400);
    return;
  }

  if (shot === 'battle') {
    // Final lap, hairpin: player drifting hard with a rival right alongside.
    state.phase = 'racing';
    placeCar(player, 500, -34, 295, 3);
    player.angle += 0.5; // sideways through the corner
    player.drifting = true;
    player.skid = 0.9;
    player.bestLapMs = 17800;
    player.lastLapMs = 18300;
    placeCar(rivals[0], 516, 28, 288, 3);
    placeCar(rivals[1], 470, 20, 301, 3);
    placeCar(rivals[2], 440, -28, 296, 3);
    for (let i = 0; i < 14; i++) {
      state.particles.spawn(player.x - 30 + i * 3, player.y + 10, 'smoke', 1);
    }
    setHud(state, player, 45200);
    return;
  }

  if (shot === 'finish') {
    // Race complete: the player won by a nose, results table on screen.
    state.phase = 'finished';
    player.finished = true;
    player.finishTime = 54500;
    player.bestLapMs = 17500;
    player.lastLapMs = 17900;
    player.lap = 4;
    rivals[0].finished = true;
    rivals[0].finishTime = 55200;
    rivals[0].bestLapMs = 17900;
    rivals[1].finished = true;
    rivals[1].finishTime = 57800;
    rivals[1].bestLapMs = 18200;
    rivals[2].finished = true;
    rivals[2].finishTime = 59400;
    rivals[2].bestLapMs = 18600;
    state.order = raceOrder(state.cars);
    state.raceMs = 54500;
    setHud(state, player, 54500);
    return;
  }

  // Unknown ?shot: leave the menu up.
  state.shotHold = false;
}
