// Ember Coast Grand Prix — states, loop, timing and the race itself.

import { VIEW_W, VIEW_H, LAPS, CARS, EMBER_RS, AI_CARS, TRACKS } from './config.js';
import { Track } from './track.js';
import { makeCar, placeOnGrid, stepCar, collideCars, rankCars, resetToTrack } from './physics.js';
import { makeDriver, driveAI } from './ai.js';
import { drawFrame } from './render.js';
import { initInput, readDrive, consumePress, clearPresses, clicks } from './input.js';
import { resumeAudio, setEngine, beep, finishJingle, wallThud, setMuted, isMuted } from './audio.js';
import { applyShot } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  state: 'title',
  track: new Track(TRACKS[0]),
  trackIndex: 0,
  selectedCar: 'comet',
  cars: [],
  drivers: [],
  player: null,
  raceTime: 0,
  countdown: 0,
  message: '', messageSub: '', messageColor: '#fff', messageUntil: 0,
  cam: { x: 1300, y: 900 },
  particles: [],
  skids: [],
  uiButtons: [],
  hover: null,
  frozen: false,
  muted: false,
  finishAt: 0,
  lastLapShown: 0,
  lastBeep: 4,
};

window.__game = G;

function showMessage(text, sub, color, seconds) {
  G.message = text; G.messageSub = sub || ''; G.messageColor = color || '#fff';
  G.messageUntil = performance.now() + seconds * 1000;
}

// Effects handed to the physics step (smoke, skid marks, sparks).
const effects = {
  smoke(car) {
    const bx = car.x - Math.cos(car.angle) * 18, by = car.y - Math.sin(car.angle) * 18;
    G.particles.push({ kind: 'smoke', x: bx, y: by, r: 8 + Math.random() * 5, life: 0.9, max: 0.9 });
    if (G.particles.length > 220) G.particles.splice(0, G.particles.length - 220);
  },
  skid(car) {
    const lx = car.x - Math.cos(car.angle) * 14, ly = car.y - Math.sin(car.angle) * 14;
    if (car._skx !== undefined) {
      G.skids.push({ x1: car._skx, y1: car._sky, x2: lx, y2: ly });
      if (G.skids.length > 500) G.skids.splice(0, G.skids.length - 500);
    }
    car._skx = lx; car._sky = ly;
  },
  sparks(car) {
    for (let i = 0; i < 4; i++) {
      G.particles.push({
        kind: 'spark',
        x: car.x + (Math.random() - 0.5) * 30, y: car.y + (Math.random() - 0.5) * 30,
        r: 2, life: 0.35, max: 0.35,
      });
    }
    wallThud();
  },
  boost(car) {
    if (car.isPlayer) showMessage('BOOST!', '', '#22d3ee', 0.8);
  },
};

function buildField() {
  const playerDef = CARS[G.selectedCar];
  const cars = [makeCar(playerDef, 'You', 7, true)];
  for (const ai of AI_CARS) {
    const def = ai.carId === 'ember' ? EMBER_RS : CARS[ai.carId];
    cars.push(makeCar(def, ai.driverName, ai.number, false));
  }
  return cars;
}

G.startRace = function startRace() {
  G.track = new Track(TRACKS[G.trackIndex]);
  G.cars = buildField();
  G.drivers = G.cars.slice(1).map((car, i) => makeDriver(car, AI_CARS[i], 1000 + i * 77));
  G.player = G.cars[0];
  // Grid: Mara and Juno ahead, player third, Theo last.
  const order = [G.cars[1], G.cars[2], G.cars[0], G.cars[3]];
  order.forEach((car, slot) => placeOnGrid(car, G.track, slot));
  G.raceTime = 0;
  G.countdown = 3.2;
  G.state = 'countdown';
  G.particles = [];
  G.skids = [];
  G.finishAt = 0;
  G.lastLapShown = 0;
  G.lastBeep = 4;
  G.message = '';
  G.cam.x = G.player.x; G.cam.y = G.player.y;
  rankCars(G.cars, G.track);
};

function goResults() {
  const total = LAPS * G.track.length;
  for (const c of G.cars) {
    if (!c.finished) {
      const remaining = Math.max(0, total - c.travel);
      c.finished = true;
      c.finishTime = G.raceTime + remaining / 380 + c.place * 0.6;
      if (!c.bestLap && c.lapTimes.length) c.bestLap = Math.min(...c.lapTimes);
      if (!c.bestLap) c.bestLap = G.raceTime / Math.max(1, c.lapsDone);
    }
  }
  rankCars(G.cars, G.track);
  G.state = 'results';
  setEngine(0, false);
}

function update(dt) {
  if (G.state === 'countdown') {
    const prev = Math.ceil(G.countdown);
    G.countdown -= dt;
    const n = Math.ceil(G.countdown);
    if (n !== prev && n >= 1 && n !== G.lastBeep) {
      G.lastBeep = n;
      beep(440, 0.12);
    }
    if (G.countdown <= 0) {
      G.state = 'racing';
      G.raceTime = 0;
      beep(880, 0.3);
      showMessage('GO!', G.track.def.name + ' — ' + LAPS + ' laps', '#7dd069', 1.2);
    }
    return;
  }
  if (G.state !== 'racing') return;

  G.raceTime += dt;
  const p = G.player;

  // Player.
  const ctl = readDrive();
  if (consumePress('KeyR')) resetToTrack(p, G.track);
  stepCar(p, ctl, G.track, dt, G.raceTime, effects);

  // AI.
  for (const d of G.drivers) {
    const c = driveAI(d, G.cars, G.track, dt);
    stepCar(d.car, c, G.track, dt, G.raceTime, effects);
  }
  collideCars(G.cars);
  rankCars(G.cars, G.track);

  // Lap messages and finishes.
  if (p.lapsDone > G.lastLapShown) {
    G.lastLapShown = p.lapsDone;
    if (p.lapsDone === 1) showMessage('LAP 2', '', '#fff', 1.4);
    else if (p.lapsDone === 2) showMessage('FINAL LAP', 'Make it count', '#ffd23e', 1.6);
  }
  for (const c of G.cars) {
    if (!c.finished && c.lapsDone >= LAPS) {
      c.finished = true;
      c.finishTime = G.raceTime;
      if (c.isPlayer) {
        showMessage('FINISH!', 'P' + c.place + ' — ' + fmtLap(c.finishTime), '#ffd23e', 2.4);
        finishJingle();
        G.finishAt = G.raceTime + 2.6;
      }
    }
  }
  if (G.finishAt && G.raceTime >= G.finishAt) goResults();

  // Particles.
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) G.particles.splice(i, 1);
  }

  // Camera follows the player, clamped inside the world.
  const tx = clamp(p.x, VIEW_W / 2, 2600 - VIEW_W / 2);
  const ty = clamp(p.y, VIEW_H / 2, 1800 - VIEW_H / 2);
  const k = 1 - Math.exp(-6 * dt);
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;

  setEngine(clamp(Math.abs(p.speed) / p.def.topSpeed, 0, 1), p.drifting);
}

function fmtLap(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function handleClicks() {
  while (clicks.length) {
    const c = clicks.shift();
    const b = G.uiButtons.find((btn) => c.x >= btn.x && c.x <= btn.x + btn.w && c.y >= btn.y && c.y <= btn.y + btn.h);
    if (!b) continue;
    resumeAudio();
    if (b.id === 'start' || b.id === 'again') G.startRace();
    else if (b.id === 'change') { G.state = 'title'; }
    else if (b.id === 'track-prev') { G.trackIndex = (G.trackIndex - 1 + TRACKS.length) % TRACKS.length; G.track = new Track(TRACKS[G.trackIndex]); }
    else if (b.id === 'track-next') { G.trackIndex = (G.trackIndex + 1) % TRACKS.length; G.track = new Track(TRACKS[G.trackIndex]); }
    else if (b.id.startsWith('car-')) G.selectedCar = b.id.slice(4);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame._last || now)) / 1000 || 0.016);
  frame._last = now;
  if (!G.frozen) {
    if (consumePress('Enter')) {
      if (G.state === 'title') G.startRace();
      else if (G.state === 'results') G.startRace();
    }
    if (consumePress('KeyM')) { G.muted = !isMuted(); setMuted(G.muted); }
    if (consumePress('KeyP') || consumePress('Escape')) {
      if (G.state === 'racing') { G.state = 'paused'; setEngine(0, false); }
      else if (G.state === 'paused') G.state = 'racing';
    }
    handleClicks();
    update(dt);
    clearPresses();
  }
  drawFrame(ctx, G, now);
  requestAnimationFrame(frame);
}

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  G.hover = { x: e.clientX - r.left, y: e.clientY - r.top };
});

initInput(canvas, resumeAudio);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(G, shot);

requestAnimationFrame(frame);
