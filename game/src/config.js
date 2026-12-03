// Sunset Grand Prix — configuration: the circuit, the cars and the race rules.
// Every number here is original to this entry.

export const WORLD = { width: 2400, height: 1600 };

export const RACE = {
  laps: 3,
  trackHalfWidth: 78,
  curbWidth: 14,
  countdownMs: 3000,
  maxSpeed: 470, // world units per second at full throttle on tarmac
  offTrackMaxSpeed: 170,
  accel: 340,
  brake: 620,
  reverseMax: 120,
  drag: 0.55, // per second, tarmac
  offTrackDrag: 2.2,
  steerRate: 2.6, // radians per second at low speed, scaled down with speed
  grip: 8.5, // how fast lateral velocity bleeds off (drift feel)
};

// Control points of the Coral Coast Circuit centreline. A closed loop with a
// long start straight, a fast right-hander, a top sweeper, an S-bend and a
// hairpin before the line. The legs are kept well apart (checked by script:
// no two non-adjacent strands come within 200 units) so the track never
// folds onto itself and a car's nearest-track sample is never ambiguous.
// Coordinates are in world units.
export const CONTROL_POINTS = [
  [350, 1250],
  [800, 1360],
  [1300, 1340],
  [1750, 1420],
  [2050, 1150],
  [2100, 750],
  [1950, 420],
  [1550, 280],
  [1100, 300],
  [800, 420],
  [600, 700],
  [700, 950],
  [580, 1100],
  [300, 1000],
];

export const CARS = [
  { name: 'Comet', color: '#e33b2f', dark: '#8f1d14', accent: '#ffd23e', isPlayer: true },
  { name: 'Vortex', color: '#2f6fe3', dark: '#163a7d', accent: '#e8f1ff', isPlayer: false },
  { name: 'Ember', color: '#f08a1d', dark: '#8a4d08', accent: '#2b2b2b', isPlayer: false },
  { name: 'Jade', color: '#1fae6b', dark: '#0c5c35', accent: '#ffffff', isPlayer: false },
];
