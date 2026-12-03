// Race cars: arcade physics for the player, and a racing-line AI for rivals.
// A car is a point with a heading and a speed; steering bites harder at low
// speed, grip bleeds off sideways slide, and grass caps the speed.

import { RACE } from './config.js';
import { CENTRELINE, ARC, TRACK_LENGTH, GATE_COUNT, curvatureAhead, isOnTrack, pointAt, tangentAt } from './track.js';

export class Car {
  constructor(def, startIndex, lateral, gridRow) {
    this.def = def;
    this.name = def.name;
    const [x, y, heading] = pointAt(startIndex - gridRow * 24, lateral);
    this.x = x;
    this.y = y;
    this.angle = heading;
    this.speed = 0;
    this.sample = startIndex;
    this.onTrack = true;
    this.offTrackDistance = 0;
    // Race progress: laps completed, gates passed, arc position.
    this.lap = 1;
    this.nextGate = 0;
    this.gatesPassed = 0;
    this.finished = false;
    this.finishTime = null;
    this.lapStart = null; // race-clock ms when the current lap began (null: not started)
    this.lastLapMs = null;
    this.bestLapMs = null;
    this.drifting = false;
    this.skid = 0; // 0..1, how hard the tyres are sliding right now
    this.ai = null; // set for rivals: { skill, offset, aggression }
    this.totalProgress = 0;
  }

  resetToGrid(startIndex, lateral, gridRow) {
    const [x, y, heading] = pointAt(startIndex - gridRow * 24, lateral);
    this.x = x; this.y = y; this.angle = heading;
    this.speed = 0;
    this.lap = 1; this.nextGate = 0; this.gatesPassed = 0;
    this.finished = false; this.finishTime = null;
    this.lastLapMs = null; this.bestLapMs = null;
    this.lapStart = null;
    this.totalProgress = 0;
    this._arcProgress = 0;
    this._prevSample = null;
  }

  // Drive one physics step. `drive` is { throttle, brake, steer } in -1..1.
  step(dt, drive, raceTimeMs) {
    const topSpeed = this.onTrack ? RACE.maxSpeed : RACE.offTrackMaxSpeed;
    if (drive.throttle > 0) this.speed += RACE.accel * drive.throttle * dt;
    if (drive.brake > 0) {
      if (this.speed > 5) this.speed -= RACE.brake * drive.brake * dt;
      else this.speed -= RACE.accel * 0.4 * drive.brake * dt; // reverse
    }
    // Drag pulls the car back toward its surface cap.
    const drag = this.onTrack ? RACE.drag : RACE.offTrackDrag;
    this.speed -= this.speed * drag * dt * 0.25;
    if (this.speed > topSpeed) this.speed = Math.max(topSpeed, this.speed - RACE.brake * dt);
    if (this.speed < -RACE.reverseMax) this.speed = -RACE.reverseMax;

    // Steering: full lock at crawling speed, gentle at full speed so the car
    // stays controllable on the straights. Hard steering at speed slides.
    const speedFactor = 1 / (1 + Math.abs(this.speed) / 220);
    const steer = drive.steer * RACE.steerRate * speedFactor;
    this.angle += steer * dt * Math.sign(this.speed || 1);
    this.drifting = Math.abs(drive.steer) > 0.7 && Math.abs(this.speed) > 260;
    this.skid = this.drifting ? Math.min(1, this.skid + dt * 4) : Math.max(0, this.skid - dt * 3);

    // Grip: velocity follows the heading, with a little sideways slide left
    // over while drifting.
    const vx = Math.cos(this.angle) * this.speed;
    const vy = Math.sin(this.angle) * this.speed;
    this.x += vx * dt;
    this.y += vy * dt;

    const near = isOnTrack(this.x, this.y, this.sample);
    this.sample = near.sample;
    this.onTrack = near.onTrack;
    this.offTrackDistance = near.distance;

    this.updateLap(raceTimeMs);
    this.totalProgress = (this.lap - 1) * TRACK_LENGTH + ARC[this.sample];
  }

  // Gate + finish-line logic. Gates must be crossed in order; the lap only
  // counts once a full circuit of arc length has been covered with every gate
  // passed, so cutting across the infield cannot fake a lap, and a jump in
  // the nearest-track sample (off-track, near the circuit's crossing) cannot
  // skip or double-count the line.
  updateLap(raceTimeMs) {
    const n = CENTRELINE.length;
    const gateIndex = (this.nextGate * n) / GATE_COUNT;
    // Crossed the next gate? A generous window (half the gate spacing) so a
    // sample jump past the gate still counts it.
    const diff = (this.sample - gateIndex + n) % n;
    if (diff < 55 && this.gatesPassed < GATE_COUNT) {
      this.nextGate = (this.nextGate + 1) % GATE_COUNT;
      this.gatesPassed++;
    }
    // Arc covered since last frame, wrapping at the line; a jump backwards
    // (an off-track nearest-sample snap) is ignored.
    const prev = this._prevSample ?? this.sample;
    let d = (ARC[this.sample] - ARC[prev] + TRACK_LENGTH) % TRACK_LENGTH;
    if (d > TRACK_LENGTH / 2) d = 0;
    this._arcProgress = (this._arcProgress ?? 0) + d;
    this._prevSample = this.sample;
    // A full circuit covered: the lap counts only with every gate passed.
    if (this._arcProgress >= TRACK_LENGTH) {
      this._arcProgress -= TRACK_LENGTH;
      if (this.gatesPassed >= GATE_COUNT && !this.finished) {
        const lapMs = raceTimeMs - this.lapStart;
        if (this.lapStart !== null) {
          this.lastLapMs = lapMs;
          if (this.bestLapMs === null || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
        }
        this.lap++;
        this.lapStart = raceTimeMs;
        if (this.lap > RACE.laps) {
          this.finished = true;
          this.finishTime = raceTimeMs;
        }
      }
      this.gatesPassed = 0;
      this.nextGate = 0;
    }
  }
}

// --- AI driver ------------------------------------------------------------
// Follows the centreline with a lateral offset, brakes for corners by reading
// the curvature ahead, and rubber-bands gently toward the player's pace so
// the field stays close for the whole race.

export function makeAiDriver(skill, offset, aggression) {
  return { skill, offset, aggression };
}

export function aiDrive(car, dt, playerProgress) {
  const ai = car.ai;
  const n = CENTRELINE.length;
  // Aim at a point ahead on the racing line — or, when off the tarmac, at the
  // nearest centreline point, so a car that runs wide drives back on instead
  // of chasing a point across the infield.
  let targetIndex;
  if (!car.onTrack) {
    targetIndex = car.sample;
  } else {
    const look = 26 + Math.abs(car.speed) * 0.09;
    targetIndex = Math.floor(car.sample + look) % n;
  }
  const [tx, ty] = pointAt(targetIndex, car.onTrack ? ai.offset : 0);
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let steerErr = wantAngle - car.angle;
  while (steerErr > Math.PI) steerErr -= 2 * Math.PI;
  while (steerErr < -Math.PI) steerErr += 2 * Math.PI;

  // Corner speed: the tighter the bend ahead, the slower the target.
  const curve = Math.abs(curvatureAhead(car.sample, 60));
  let targetSpeed = RACE.maxSpeed * ai.skill;
  if (curve > 0.012) targetSpeed = Math.min(targetSpeed, 300);
  if (curve > 0.02) targetSpeed = Math.min(targetSpeed, 210);
  if (curve > 0.03) targetSpeed = Math.min(targetSpeed, 150);

  // Rubber-band: a rival far behind the player pushes a little harder, a
  // rival far ahead eases off, so the pack never strings out.
  const gap = playerProgress - car.totalProgress;
  if (gap > 500) targetSpeed *= 1 + Math.min(0.12, gap / 6000);
  if (gap < -500) targetSpeed *= 1 - Math.min(0.1, -gap / 8000);
  if (!car.onTrack) targetSpeed = Math.min(targetSpeed, RACE.offTrackMaxSpeed);

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 25 ? 1 : 0;
  const steer = Math.max(-1, Math.min(1, steerErr * 2.4));
  return { throttle, brake, steer };
}

// Keep two cars from overlapping: push them apart along the line between them.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg; b.speed = avg;
      }
    }
  }
}

// Rank cars by race progress (laps, then distance along the track).
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return b.totalProgress - a.totalProgress;
  });
}
