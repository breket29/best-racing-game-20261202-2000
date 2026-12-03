// Rendering: the whole circuit is drawn from above, fitted to the canvas, so
// one screenshot always shows the track, the cars and the HUD together.
// All art is drawn with canvas paths — no image files.

import { WORLD, RACE } from './config.js';
import { CENTRELINE, GATES, START_INDEX, tangentAt } from './track.js';

// --- particles: dust off the grass, smoke from drifting tyres -------------
export class Particles {
  constructor() {
    this.list = [];
  }
  spawn(x, y, kind, n = 1) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40 - 12,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        size: 5 + Math.random() * 9,
        kind,
      });
    }
    if (this.list.length > 240) this.list.splice(0, this.list.length - 240);
  }
  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += dt * 14;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max) * 0.45;
      ctx.fillStyle = p.kind === 'dust' ? `rgba(190,170,120,${a})` : `rgba(220,220,220,${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- camera: fit the whole circuit into the canvas -----------------------
export function viewTransform(canvasWidth, canvasHeight) {
  const margin = 70;
  const vw = WORLD.width + margin * 2;
  const vh = WORLD.height + margin * 2;
  const scale = Math.min(canvasWidth / vw, canvasHeight / vh);
  const ox = (canvasWidth - WORLD.width * scale) / 2;
  const oy = (canvasHeight - WORLD.height * scale) / 2;
  return { scale, ox, oy };
}

// --- scenery ---------------------------------------------------------------
const TREES = (() => {
  // Deterministic pseudo-random trees, kept clear of the track.
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const trees = [];
  for (let i = 0; i < 90; i++) {
    const x = 40 + rnd() * (WORLD.width - 80);
    const y = 40 + rnd() * (WORLD.height - 80);
    let clear = true;
    for (let s = 0; s < CENTRELINE.length; s += 8) {
      const p = CENTRELINE[s];
      if (Math.hypot(p[0] - x, p[1] - y) < RACE.trackHalfWidth + 55) { clear = false; break; }
    }
    if (clear) trees.push({ x, y, r: 16 + rnd() * 16, shade: rnd() });
  }
  return trees;
})();

function traceCentreline(ctx, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CENTRELINE[0][0], CENTRELINE[0][1]);
  for (let i = 1; i < CENTRELINE.length; i++) ctx.lineTo(CENTRELINE[i][0], CENTRELINE[i][1]);
  ctx.closePath();
  ctx.stroke();
}

function drawGrass(ctx) {
  ctx.fillStyle = '#3f8f3a';
  ctx.fillRect(-80, -80, WORLD.width + 160, WORLD.height + 160);
  // Mowed stripes.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = 0; x < WORLD.width; x += 240) ctx.fillRect(x, -80, 120, WORLD.height + 160);
  // Sandy beach along the bottom edge — the coast the circuit is named for.
  ctx.fillStyle = '#e8d29a';
  ctx.fillRect(-80, WORLD.height - 60, WORLD.width + 160, 140);
  ctx.fillStyle = '#4aa3c7';
  ctx.fillRect(-80, WORLD.height + 28, WORLD.width + 160, 60);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 0; x < WORLD.width; x += 180) {
    ctx.beginPath();
    ctx.ellipse(x + 40, WORLD.height + 52, 70, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx) {
  // Run-off gravel, then red/white curbs, then the asphalt drawn narrower on
  // top so only an 8px curb band shows at each edge, then centre dashes.
  traceCentreline(ctx, (RACE.trackHalfWidth + 26) * 2, '#b9a06a');
  ctx.setLineDash([26, 26]);
  traceCentreline(ctx, (RACE.trackHalfWidth + 8) * 2, '#d23b2f');
  ctx.lineDashOffset = 26;
  traceCentreline(ctx, (RACE.trackHalfWidth + 8) * 2, '#f2f2f2');
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  traceCentreline(ctx, RACE.trackHalfWidth * 2, '#3a3f46');
  // Centre line dashes.
  ctx.setLineDash([34, 44]);
  traceCentreline(ctx, 5, 'rgba(255,255,255,0.75)');
  ctx.setLineDash([]);
  // Checkpoint gate posts (small blue flags) so the lap rule is visible.
  for (const g of GATES) {
    const p = CENTRELINE[g];
    const t = tangentAt(g);
    const nx = -Math.sin(t);
    const ny = Math.cos(t);
    ctx.fillStyle = '#2f6fe3';
    ctx.beginPath();
    ctx.arc(p[0] + nx * (RACE.trackHalfWidth - 4), p[1] + ny * (RACE.trackHalfWidth - 4), 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStartLine(ctx) {
  const p = CENTRELINE[START_INDEX];
  const t = tangentAt(START_INDEX);
  const nx = -Math.sin(t);
  const ny = Math.cos(t);
  const hw = RACE.trackHalfWidth;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(t);
  // Checkered finish line across the track.
  const sq = 13;
  for (let row = -2; row < 2; row++) {
    for (let col = 0; col < Math.floor((hw * 2) / sq); col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(row * sq, -hw + col * sq, sq, sq);
    }
  }
  ctx.restore();
  // Gantry posts + banner.
  ctx.fillStyle = '#222831';
  ctx.fillRect(p[0] + nx * (hw + 16) - 6, p[1] + ny * (hw + 16) - 6, 12, 12);
  ctx.fillRect(p[0] - nx * (hw + 16) - 6, p[1] - ny * (hw + 16) - 6, 12, 12);
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(t);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(-8, -hw - 26, 16, hw * 2 + 52);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(0, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('START / FINISH', 0, 0);
  ctx.restore();
  ctx.restore();
  // Grandstand beside the straight, axis-aligned so its sign reads.
  const gx = p[0] + nx * (hw + 120);
  const gy = p[1] + ny * (hw + 120);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(gx - 110, gy - 26, 220, 52);
  ctx.fillStyle = '#e33b2f';
  ctx.fillRect(gx - 110, gy - 26, 220, 12);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CORAL COAST', gx, gy + 12);
}

function drawTrees(ctx) {
  for (const tree of TREES) {
    ctx.fillStyle = tree.shade > 0.5 ? '#2c6e2a' : '#357f31';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.3, tree.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- cars ------------------------------------------------------------------
export function drawCar(ctx, car, scale) {
  const visual = 1.45; // draw cars slightly larger than scale so they read
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const len = 52 * visual;
  const wid = 26 * visual;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(2, 4, len * 0.55, wid * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: rounded silhouette with a nose, cockpit and rear wing.
  ctx.fillStyle = car.def.color;
  roundRect(ctx, -len / 2, -wid / 2, len, wid, 8);
  ctx.fill();
  ctx.fillStyle = car.def.dark;
  ctx.fillRect(len * 0.05, -wid / 2 + 3, len * 0.34, wid - 6); // cockpit
  ctx.fillStyle = '#cfe8ff';
  ctx.fillRect(len * 0.08, -wid / 2 + 6, len * 0.2, wid - 12); // windscreen
  ctx.fillStyle = car.def.dark;
  ctx.fillRect(-len / 2 - 2, -wid / 2 - 2, 7, wid + 4); // rear wing
  ctx.fillStyle = car.def.accent;
  ctx.fillRect(-len * 0.28, -wid / 2 + 2, 5, wid - 4); // racing stripe
  // Headlights.
  ctx.fillStyle = '#fff7c0';
  ctx.fillRect(len / 2 - 3, -wid / 2 + 3, 3, 6);
  ctx.fillRect(len / 2 - 3, wid / 2 - 9, 3, 6);
  // Player marker.
  if (car.def.isPlayer) {
    ctx.rotate(-car.angle);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(0, -wid * 0.95);
    ctx.lineTo(-8, -wid * 1.35);
    ctx.lineTo(8, -wid * 1.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  void scale;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- HUD -------------------------------------------------------------------
export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.--';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const c = Math.floor((total % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

export function drawHud(ctx, w, hud) {
  // Top bar: lap, race time, best lap, position. Speed bottom-right.
  ctx.fillStyle = 'rgba(10,14,20,0.82)';
  ctx.fillRect(0, 0, w, 64);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(0, 64, w, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(hud.lap, 3)}/3`, 18, 34);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4e0';
  ctx.fillText(`TIME ${formatTime(hud.raceMs)}`, 150, 34);
  ctx.fillText(`BEST ${formatTime(hud.bestLapMs)}`, 330, 34);
  ctx.fillText(`LAST ${formatTime(hud.lastLapMs)}`, 500, 34);
  // Position badge.
  ctx.textAlign = 'right';
  ctx.fillStyle = hud.position === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`P${hud.position}/4`, w - 18, 34);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4e0';
  ctx.fillText(hud.carName, w - 110, 34);
  // Speed, bottom right, big and readable.
  const kmh = Math.round(Math.abs(hud.speed) * 0.42);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.fillRect(w - 210, 800 - 96, 210, 96);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(w - 210, 800 - 96, 4, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(kmh), w - 66, 800 - 48);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4e0';
  ctx.fillText('km/h', w - 20, 800 - 44);
  // Off-track warning.
  if (!hud.onTrack) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', w / 2, 800 - 130);
  }
  // Lap progress bar under the top bar.
  const prog = Math.max(0, Math.min(1, hud.progress));
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(18, 74, 260, 8);
  ctx.fillStyle = '#2f6fe3';
  ctx.fillRect(18, 74, 260 * prog, 8);
  ctx.fillStyle = '#c9d4e0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP PROGRESS', 18, 96);
}

export function drawCountdown(ctx, w, text, sub) {
  ctx.fillStyle = 'rgba(10,14,20,0.45)';
  ctx.fillRect(0, 0, w, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = text === 'GO!' ? '#37d67a' : '#ffd23e';
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.fillText(text, w / 2, 380);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(sub, w / 2, 500);
}

export function drawMenu(ctx, w, cars, selected, startButton, colorButtons) {
  ctx.fillStyle = 'rgba(8,18,12,0.55)';
  ctx.fillRect(0, 0, w, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SUNSET GRAND PRIX', w / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Coral Coast Circuit  •  3 laps  •  4 cars  •  first across the line wins', w / 2, 205);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4e0';
  ctx.fillText('Arrows / WASD to steer and accelerate  •  Space for a short boost  •  Click or press Enter to race', w / 2, 245);
  // Car colour picker.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PICK YOUR CAR', w / 2, 320);
  for (let i = 0; i < cars.length; i++) {
    const b = colorButtons[i];
    ctx.fillStyle = cars[i].color;
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    if (i === selected) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 4;
      roundRect(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(cars[i].name, b.x + b.w / 2, b.y + b.h + 26);
  }
  // Start button.
  ctx.fillStyle = '#37d67a';
  roundRect(ctx, startButton.x, startButton.y, startButton.w, startButton.h, 12);
  ctx.fill();
  ctx.fillStyle = '#0a2013';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('START RACE', startButton.x + startButton.w / 2, startButton.y + startButton.h / 2 + 2);
  ctx.fillStyle = '#c9d4e0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Brake early for the hairpin — the S-bends reward a steady line.', w / 2, 640);
}

export function drawResults(ctx, w, order, playerFinished) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, w, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(playerFinished ? 'RACE COMPLETE' : 'RACE OVER', w / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  const rows = order.map((car, i) => {
    const time = car.finishTime !== null ? formatTime(car.finishTime) : '—';
    const best = formatTime(car.bestLapMs);
    return `${i + 1}.  ${car.name}   —   ${time}   (best lap ${best})`;
  });
  rows.forEach((row, i) => {
    ctx.fillStyle = i === 0 ? '#ffd23e' : '#ffffff';
    ctx.font = i === 0 ? 'bold 26px system-ui, sans-serif' : '22px system-ui, sans-serif';
    ctx.fillText(row, w / 2, 220 + i * 52);
  });
  ctx.fillStyle = '#c9d4e0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again', w / 2, 480);
}

// --- whole scene ------------------------------------------------------------
export function drawScene(ctx, canvas, state) {
  const { scale, ox, oy } = viewTransform(canvas.width, canvas.height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  drawGrass(ctx);
  drawTrack(ctx);
  drawStartLine(ctx);
  drawTrees(ctx);
  state.particles.draw(ctx);
  for (const car of state.cars) drawCar(ctx, car, scale);
  ctx.restore();
  if (state.phase === 'racing' || state.phase === 'countdown' || state.phase === 'finished') {
    drawHud(ctx, canvas.width, state.hud);
  }
  if (state.phase === 'countdown') drawCountdown(ctx, canvas.width, state.countdownText, 'Get ready…');
  if (state.phase === 'menu') drawMenu(ctx, canvas.width, state.menuCars, state.selectedCar, state.startButton, state.colorButtons);
  if (state.phase === 'finished') drawResults(ctx, canvas.width, state.order, state.playerFinished);
}
