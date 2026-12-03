// Coral Coast Circuit — the track itself: a closed Catmull-Rom spline through
// the control points, sampled into a dense centreline, with helpers for
// distance-to-track, curvature ahead and lap checkpoint gates.

import { CONTROL_POINTS, RACE } from './config.js';

const SAMPLES_PER_SEGMENT = 40;

// Catmull-Rom interpolation of one segment, t in [0, 1).
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const line = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      line.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return line;
}

export const CENTRELINE = buildCentreline();
export const TRACK_LENGTH = (() => {
  let total = 0;
  for (let i = 0; i < CENTRELINE.length; i++) {
    const a = CENTRELINE[i];
    const b = CENTRELINE[(i + 1) % CENTRELINE.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
})();

// Cumulative arc length at each sample, for progress measurement.
export const ARC = (() => {
  const arc = [0];
  for (let i = 1; i < CENTRELINE.length; i++) {
    const a = CENTRELINE[i - 1];
    const b = CENTRELINE[i];
    arc.push(arc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return arc;
})();

// Tangent (heading) of the centreline at a sample index.
export function tangentAt(index) {
  const n = CENTRELINE.length;
  const a = CENTRELINE[(index - 2 + n) % n];
  const b = CENTRELINE[(index + 2) % n];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

// Signed curvature ahead of a sample: average heading change over the next
// stretch, used by the AI to brake for corners.
export function curvatureAhead(index, lookahead) {
  const n = CENTRELINE.length;
  const a = tangentAt(index);
  const b = tangentAt((index + lookahead) % n);
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d / lookahead;
}

// Nearest centreline sample to a point. Coarse scan is fine: the track is a
// few thousand units long and this runs once per car per frame.
export function nearestSample(x, y, hint = 0) {
  const n = CENTRELINE.length;
  let best = hint;
  let bestD = Infinity;
  // Search a window around the hint first (cars move continuously), then fall
  // back to a full scan if nothing close was found. The window is small on
  // purpose: where the circuit crosses itself, a wide window could snap the
  // car onto the other strand.
  const window = 30;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % n) + n) % n;
    const p = CENTRELINE[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 400 * 400) {
    for (let i = 0; i < n; i++) {
      const p = CENTRELINE[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

export function isOnTrack(x, y, hint) {
  const near = nearestSample(x, y, hint);
  return { onTrack: near.distance <= RACE.trackHalfWidth, sample: near.index, distance: near.distance };
}

// Checkpoint gates: 8 evenly spaced arc positions. A lap counts only after
// every gate has been crossed in order, so cutting across the infield cannot
// fake a lap.
export const GATE_COUNT = 8;
export const GATES = Array.from({ length: GATE_COUNT }, (_, g) =>
  Math.floor((g * CENTRELINE.length) / GATE_COUNT),
);

// Start/finish sits at sample 0, on the long straight at the bottom of the map.
export const START_INDEX = 0;

export function pointAt(index, lateral = 0) {
  const n = CENTRELINE.length;
  const i = ((index % n) + n) % n;
  const p = CENTRELINE[i];
  const t = tangentAt(i);
  const nx = -Math.sin(t);
  const ny = Math.cos(t);
  return [p[0] + nx * lateral, p[1] + ny * lateral, t];
}
