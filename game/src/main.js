// Sunset Grand Prix — game loop and race state machine.
// Phases: menu -> countdown -> racing -> finished. The race is 3 laps around
// the Coral Coast Circuit against three AI rivals.

import { CARS, RACE, WORLD } from './config.js';
import { CENTRELINE, START_INDEX, TRACK_LENGTH, ARC, pointAt, tangentAt } from './track.js';
import { Car, makeAiDriver, aiDrive, separateCars, raceOrder } from './car.js';
import { keys, mouse, installKeyboard, installMouse } from './input.js';
import { Particles, drawScene, formatTime } from './render.js';
import {
  unlockAudio, setEngine, countdownBeep, lapBeep, finishFanfare, toggleMute,
} from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

installKeyboard();
installMouse(canvas);

const state = {
  phase: 'menu', // menu | countdown | racing | finished
  cars: [],
  player: null,
  particles: new Particles(),
  raceMs: 0,
  countdownMs: 0,
  countdownShown: '',
  countdownBeeped: '',
  order: [],
  playerPosition: 4,
  selectedCar: 0,
  boostTimer: 0,
  boostCooldown: 0,
  announcedLap: 1,
  lastFrame: performance.now(),
  startButton: { x: 490, y: 520, w: 300, h: 70 },
  colorButtons: [],
  menuCars: CARS,
  hud: { lap: 1, raceMs: 0, bestLapMs: null, lastLapMs: null, speed: 0, position: 4, carName: 'Comet', onTrack: true, progress: 0 },
};

function buildColorButtons() {
  const w = 150;
  const gap = 30;
  const total = CARS.length * w + (CARS.length - 1) * gap;
  const x0 = (canvas.width - total) / 2;
  state.colorButtons = CARS.map((_, i) => ({ x: x0 + i * (w + gap), y: 350, w, h: 64 }));
}

function makeGrid() {
  // Grid: two rows of two, player at the back so the race starts as a chase.
  const defs = [CARS[1], CARS[2], CARS[3], CARS[state.selectedCar]];
  const cars = [];
  const slots = [
    { row: 0, lateral: -38 },
    { row: 0, lateral: 38 },
    { row: 1, lateral: -38 },
    { row: 1, lateral: 38 },
  ];
  for (let i = 0; i < 4; i++) {
    const car = new Car(defs[i], START_INDEX, slots[i].lateral, slots[i].row);
    if (!defs[i].isPlayer) {
      car.ai = makeAiDriver(0.86 + i * 0.03, (i % 2 === 0 ? -26 : 26), 0.5 + i * 0.12);
    }
    cars.push(car);
  }
  state.cars = cars;
  state.player = cars[3];
  state.order = raceOrder(cars);
}

function startCountdown() {
  makeGrid();
  state.phase = 'countdown';
  state.raceMs = 0;
  state.countdownMs = RACE.countdownMs;
  state.countdownShown = '';
  state.countdownBeeped = '';
  state.announcedLap = 1;
  state.boostTimer = 0;
  state.boostCooldown = 0;
  statusEl.textContent = 'Race starting. Three, two, one, go.';
}

function goRacing() {
  state.phase = 'racing';
  for (const car of state.cars) car.lapStart = 0;
  countdownBeep(true);
  statusEl.textContent = 'Go! Lap 1 of 3.';
}

function finishRace() {
  state.phase = 'finished';
  state.order = raceOrder(state.cars);
  finishFanfare();
  setEngine(0, false);
  const pos = state.order.indexOf(state.player) + 1;
  statusEl.textContent = `Race complete. You finished position ${pos} of 4.`;
}

function playerDrive() {
  const steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
  const throttle = keys.up ? 1 : 0;
  const brake = keys.down ? 1 : 0;
  return { throttle, brake, steer };
}

function updateBoost(dt) {
  if (keys.boost && state.boostCooldown <= 0 && state.phase === 'racing') {
    state.boostTimer = 1.2;
    state.boostCooldown = 8;
  }
  if (state.boostTimer > 0) state.boostTimer -= dt;
  if (state.boostCooldown > 0) state.boostCooldown -= dt;
}

function stepRacing(dt) {
  state.raceMs += dt * 1000;
  updateBoost(dt);
  const player = state.player;

  // Player drive, with a short boost when active.
  const drive = playerDrive();
  if (state.boostTimer > 0) {
    player.speed = Math.min(player.speed + 500 * dt, RACE.maxSpeed + 130);
  }
  player.step(dt, drive, state.raceMs);

  // Rivals follow the racing line.
  for (const car of state.cars) {
    if (car === player) continue;
    car.step(dt, aiDrive(car, dt, player.totalProgress), state.raceMs);
  }
  separateCars(state.cars);

  // Particles: dust on the grass, smoke while drifting.
  for (const car of state.cars) {
    if (!car.onTrack && Math.abs(car.speed) > 60 && Math.random() < 0.5) {
      state.particles.spawn(car.x, car.y, 'dust', 1);
    }
    if (car.drifting && Math.random() < 0.6) {
      state.particles.spawn(car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20, 'smoke', 1);
    }
  }
  state.particles.update(dt);

  // Lap announcements.
  if (player.lap !== state.announcedLap && player.lap <= RACE.laps) {
    state.announcedLap = player.lap;
    lapBeep();
    statusEl.textContent = `Lap ${player.lap} of 3. Best lap ${formatTime(player.bestLapMs)}.`;
  }
  if (player.finished) finishRace();

  // HUD + engine sound.
  const order = raceOrder(state.cars);
  state.playerPosition = order.indexOf(player) + 1;
  state.hud = {
    lap: player.lap,
    raceMs: state.raceMs,
    bestLapMs: player.bestLapMs,
    lastLapMs: player.lastLapMs,
    speed: player.speed,
    position: state.playerPosition,
    carName: player.name,
    onTrack: player.onTrack,
    progress: ARC[player.sample] / TRACK_LENGTH,
  };
  setEngine(Math.abs(player.speed) / RACE.maxSpeed, true);
}

function stepCountdown(dt) {
  state.countdownMs -= dt * 1000;
  const remain = Math.ceil(state.countdownMs / 1000);
  const text = state.countdownMs <= 0 ? 'GO!' : String(remain);
  if (text !== state.countdownShown) {
    state.countdownShown = text;
    if (text !== 'GO!') countdownBeep(false);
  }
  if (state.countdownMs <= 0) goRacing();
}

function handleMenuClick() {
  if (!mouse.clicked) return;
  mouse.clicked = false;
  const { clickX: x, clickY: y } = mouse;
  const b = state.startButton;
  if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
    unlockAudio();
    startCountdown();
    return;
  }
  state.colorButtons.forEach((cb, i) => {
    if (x >= cb.x && x <= cb.x + cb.w && y >= cb.y && y <= cb.y + cb.h) state.selectedCar = i;
  });
}

function handleFinishedClick() {
  if (!mouse.clicked) return;
  mouse.clicked = false;
  startCountdown();
}

function frame(now) {
  const dt = Math.min(0.05, (now - state.lastFrame) / 1000);
  state.lastFrame = now;

  if (!state.shotHold) {
    if (state.phase === 'menu') {
      handleMenuClick();
      state.particles.update(dt);
    } else if (state.phase === 'countdown') {
      stepCountdown(dt);
    } else if (state.phase === 'racing') {
      stepRacing(dt);
    } else if (state.phase === 'finished') {
      handleFinishedClick();
      state.particles.update(dt);
    }
  }

  drawScene(ctx, canvas, {
    phase: state.phase,
    cars: state.cars,
    particles: state.particles,
    hud: state.hud,
    countdownText: state.countdownShown,
    menuCars: CARS,
    selectedCar: state.selectedCar,
    startButton: state.startButton,
    colorButtons: state.colorButtons,
    order: state.order,
    playerFinished: state.player ? state.player.finished : false,
  });
  requestAnimationFrame(frame);
}

// Keyboard shortcuts that work in every phase.
window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && state.phase === 'menu') {
    unlockAudio();
    startCountdown();
  }
  if ((e.code === 'KeyR' && state.phase === 'finished') || (e.code === 'Enter' && state.phase === 'finished')) {
    startCountdown();
  }
  if (e.code === 'KeyM') {
    const muted = toggleMute();
    statusEl.textContent = muted ? 'Sound off.' : 'Sound on.';
  }
  if (e.code === 'Escape' && state.phase !== 'menu') {
    state.phase = 'menu';
    setEngine(0, false);
    makeGrid();
  }
});

// Report load errors into the document title so a headless check can see them.
window.addEventListener('error', (e) => {
  document.title = `GAME ERROR: ${e.message}`;
});

buildColorButtons();
makeGrid();

// Deterministic screenshot states (?shot=start|race|battle|finish), used only
// for taking the entry's screenshots; normal play never passes ?shot.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  applyShot(state, shot, { startCountdown, goRacing, finishRace });
} else {
  state.phase = 'menu';
}

requestAnimationFrame(frame);

// Expose a tiny debug handle for the screenshot harness.
window.__sunsetGP = { state, CENTRELINE, WORLD };
