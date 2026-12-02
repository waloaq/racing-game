// Ember Coast Grand Prix — cars, tracks and tuning numbers.
// Every value here is a design choice for this game alone.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const ROAD_HALF = 48;
export const LAPS = 3;
export const KMH = 0.36; // display km/h = px/s * 0.36

export const CARS = {
  comet: {
    id: 'comet', name: 'Comet GT', maker: 'Comet Works',
    topSpeed: 565, accel: 430, grip: 1.0,
    color: '#e8352c', dark: '#8f130c', accent: '#ffd23e',
    length: 46, width: 24, nose: 'pointed', wing: true,
    blurb: 'Balanced all-rounder. Quick everywhere, wild nowhere.',
  },
  kestrel: {
    id: 'kestrel', name: 'Kestrel S', maker: 'Kestrel Aero',
    topSpeed: 625, accel: 385, grip: 0.82,
    color: '#1f9d8f', dark: '#0c5a52', accent: '#e8f6f3',
    length: 50, width: 22, nose: 'long', wing: true,
    blurb: 'Fastest on the straight, twitchy in the corners.',
  },
  bison: {
    id: 'bison', name: 'Bison 4x4', maker: 'Bison Offroad',
    topSpeed: 505, accel: 490, grip: 1.2,
    color: '#f97316', dark: '#8a3a05', accent: '#1c1c1c',
    length: 44, width: 27, nose: 'flat', wing: false,
    blurb: 'Grippy launcher. Rockets off the line, holds the road.',
  },
};

export const CAR_ORDER = ['comet', 'kestrel', 'bison'];

export const AI_CARS = [
  { driverName: 'Mara', number: 3, carId: 'kestrel', skill: 0.92 },
  { driverName: 'Juno', number: 12, carId: 'bison', skill: 0.78 },
  { driverName: 'Theo', number: 21, carId: 'ember', skill: 0.64 },
];

// The Ember RS is Theo's own car: not on the player menu.
export const EMBER_RS = {
  id: 'ember', name: 'Ember RS', maker: 'Ember Coast Racing',
  topSpeed: 545, accel: 420, grip: 0.95,
  color: '#7c5cff', dark: '#3d2a99', accent: '#ffe14d',
  length: 47, width: 23, nose: 'pointed', wing: true,
  blurb: 'Theo’s home-built special. Mid-pack pace, big heart.',
};

export const TRACKS = [
  {
    id: 'coast',
    name: 'Ember Coast',
    tag: 'Flowing seaside circuit',
    points: [
      [420, 900], [640, 520], [1050, 380], [1560, 400], [1980, 560],
      [2240, 880], [2120, 1260], [1680, 1480], [1180, 1420], [760, 1500], [430, 1240],
    ],
    boosts: [0.16, 0.52, 0.84],
    laps: 3,
  },
  {
    id: 'harbor',
    name: 'Harbor Hairpins',
    tag: 'Tight technical street circuit',
    points: [
      [520, 640], [900, 430], [1380, 450], [1760, 620], [2060, 560],
      [2260, 860], [2060, 1160], [2210, 1460], [1700, 1560], [1300, 1360],
      [900, 1520], [560, 1260], [430, 920],
    ],
    boosts: [0.20, 0.58, 0.90],
    laps: 3,
  },
];

export const TUNING = {
  reverseTop: 150,
  brakeForce: 620,
  coastDrag: 26,
  steerMax: 2.7,      // rad/s at crawl speed
  steerMin: 1.05,     // rad/s at top speed
  driftTurn: 1.55,    // extra rotation while drifting
  driftSlip: 0.82,    // lateral velocity kept while drifting
  driftSpeedLoss: 34, // px/s lost per second of drift
  offTrackTop: 0.42,  // top-speed factor on grass
  offTrackGrip: 0.55,
  wallPush: 26,       // px beyond the edge line before the wall bites
  wallScrub: 0.8,
  hardHitSpeed: 340,  // above this a wall hit spins the car
  boostAccel: 620,
  boostTopBonus: 150,
  boostSeconds: 1.6,
  carRadius: 25,
  bumpPush: 0.5,
  aiLookaheadMin: 22,
  aiLookaheadMax: 48,
  rubberBand: 0.14,
};
