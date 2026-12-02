// Car movement, drift, walls, boosts, bumps and lap counting.

import { TUNING, ROAD_HALF } from './config.js';
import { clamp, angleDiff } from './random.js';

export function makeCar(def, driverName, number, isPlayer) {
  return {
    def, driverName, number, isPlayer,
    x: 0, y: 0, angle: 0, speed: 0, slip: 0,
    trackIndex: 0, progress: 0, travel: 0, lastTravel: 0,
    lapsDone: 0, lapStart: 0, lapTimes: [], bestLap: 0,
    checkpoints: [false, false, false], started: false,
    place: 4, finished: false, finishTime: 0,
    offTrack: false, drifting: false, boosting: 0, boostPad: -1,
    wrongWay: false, wrongWayTime: 0, spin: 0,
    smoke: 0, sparks: 0,
  };
}

// Place a car on the grid, just behind the start line, staggered by slot.
export function placeOnGrid(car, track, slot) {
  const back = 34 + Math.floor(slot / 2) * 52;
  const side = (slot % 2 === 0 ? -1 : 1) * 24;
  const d = -back;
  const i = track.indexAt(d);
  const s = track.samples[i];
  const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
  car.x = s.x + nx * side;
  car.y = s.y + ny * side;
  car.angle = s.angle;
  car.speed = 0; car.slip = 0;
  car.trackIndex = i;
  car.progress = d;
  car.travel = d;
  car.lastTravel = d;
  car.lapsDone = 0; car.lapTimes = []; car.bestLap = 0;
  car.checkpoints = [false, false, false];
  car.started = false; car.finished = false; car.finishTime = 0;
  car.place = 4; car.boosting = 0; car.spin = 0;
}

// One physics step. `ctl` is {throttle, brake, steer, drift} from a human or AI.
export function stepCar(car, ctl, track, dt, now, effects) {
  const t = TUNING;
  const def = car.def;
  const near = track.nearest(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  const off = near.dist > ROAD_HALF;
  car.offTrack = off;

  // --- speed -------------------------------------------------------------
  let top = def.topSpeed;
  if (off) top *= t.offTrackTop;
  if (car.boosting > 0) { top += t.boostTopBonus; car.boosting -= dt; }
  if (car.spin > 0) car.spin -= dt;

  const speed01 = clamp(Math.abs(car.speed) / def.topSpeed, 0, 1);
  if (ctl.throttle) {
    car.speed += def.accel * (1 - speed01 * 0.55) * dt;
    if (car.boosting > 0) car.speed += t.boostAccel * dt;
  }
  if (ctl.brake) {
    if (car.speed > 20) car.speed -= t.brakeForce * dt;
    else car.speed -= def.accel * 0.7 * dt; // reverse
  }
  if (!ctl.throttle && !ctl.brake) car.speed -= Math.sign(car.speed) * t.coastDrag * dt;
  if (car.speed < -t.reverseTop) car.speed = -t.reverseTop;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 320 * dt);
  if (Math.abs(car.speed) < 4 && !ctl.throttle && !ctl.brake) car.speed = 0;

  // --- steering -----------------------------------------------------------
  const grip = def.grip * (off ? t.offTrackGrip : 1) * (car.spin > 0 ? 0.4 : 1);
  const steerAuthority = (t.steerMax + (t.steerMin - t.steerMax) * speed01) * grip;
  let turn = ctl.steer * steerAuthority;
  car.drifting = ctl.drift && Math.abs(car.speed) > 140 && !off;
  if (car.drifting) {
    turn *= t.driftTurn;
    car.speed = Math.max(0, car.speed - t.driftSpeedLoss * dt);
    car.slip = clamp(car.slip + ctl.steer * 260 * dt, -170, 170);
    if (effects && Math.random() < 0.7) effects.smoke(car);
    if (effects) effects.skid(car);
  } else {
    car.slip *= Math.max(0, 1 - 6 * dt);
  }
  if (car.spin > 0) turn += 5.5 * dt * 8;
  car.angle += turn * dt * (car.speed >= 0 ? 1 : -1);

  // --- move ----------------------------------------------------------------
  const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
  const px = -fy, py = fx;
  car.x += (fx * car.speed + px * car.slip) * dt;
  car.y += (fy * car.speed + py * car.slip) * dt;

  // --- walls ---------------------------------------------------------------
  // Guardrail: push the car back inside, and scrub speed only from the part
  // of its motion that is pushing into the wall. A car sliding along the
  // rail can steer back onto the road instead of getting pinned to it.
  const near2 = track.nearest(car.x, car.y, car.trackIndex);
  car.trackIndex = near2.index;
  const limit = ROAD_HALF + t.wallPush;
  if (near2.dist > limit) {
    const s = near2.sample;
    const dx = car.x - s.x, dy = car.y - s.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const push = near2.dist - limit;
    const nx = dx / d, ny = dy / d;
    car.x -= nx * push;
    car.y -= ny * push;
    const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
    const outward = car.speed * (fx * nx + fy * ny) + car.slip * (-fy * nx + fx * ny);
    if (outward > 40) {
      const wasFast = Math.abs(car.speed) > t.hardHitSpeed;
      car.speed *= t.wallScrub;
      if (wasFast && car.spin <= 0) {
        car.spin = 0.55;
        car.speed *= 0.55;
      }
      if (effects) effects.sparks(car);
    } else {
      car.speed *= (1 - 0.15 * dt);
    }
  }

  // --- boost pads -----------------------------------------------------------
  for (let b = 0; b < track.boosts.length; b++) {
    const bi = track.boosts[b];
    let dd = Math.abs(car.trackIndex - bi);
    dd = Math.min(dd, 720 - dd);
    if (dd <= 2 && car.boostPad !== b && Math.abs(car.speed) > 60) {
      car.boostPad = b;
      car.boosting = t.boostSeconds;
      if (effects) effects.boost(car);
    } else if (dd > 6) {
      if (car.boostPad === b) car.boostPad = -1;
    }
  }

  updateProgress(car, track, now);
}

function updateProgress(car, track, now) {
  // Signed progress along the loop, in px, from the nearest sample index.
  const idx = car.trackIndex;
  const prev = car.progress;
  let delta = (idx - track.indexAt(prev)) * track.step;
  // Unwrap the loop seam: a jump of more than half the lap is a wrap.
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  // A car teleporting (reset) still counts as one step; clamp wild jumps.
  if (Math.abs(delta) > track.step * 120) delta = 0;
  car.progress += delta;
  car.travel += delta;
  // A finished car keeps driving for the show, but no more laps count.
  if (car.finished) return;
  const lapLen = track.length;
  const inLap = ((car.progress % lapLen) + lapLen) % lapLen;

  // Wrong way: travelling backwards along the track for a while.
  if (delta < -0.5 && Math.abs(car.speed) > 60) {
    car.wrongWayTime += 1 / 60;
    if (car.wrongWayTime > 1.2) car.wrongWay = true;
  } else if (delta > 0) {
    car.wrongWayTime = 0;
    car.wrongWay = false;
  }

  if (!car.started) {
    // First crossing of the start line starts lap 1 (the grid is behind it).
    if (prev < 0 && car.progress >= 0) {
      car.started = true;
      car.lapStart = now;
    }
    return;
  }
  // Checkpoints at 25 / 50 / 75 percent of the lap, in order.
  const marks = [0.25, 0.5, 0.75];
  for (let k = 0; k < 3; k++) {
    if (!car.checkpoints[k] && inLap >= marks[k] * lapLen) car.checkpoints[k] = true;
  }
  // Crossing the line with all checkpoints set completes a lap.
  if (prev >= 0 && car.progress >= 0) {
    const prevInLap = ((prev % lapLen) + lapLen) % lapLen;
    if (prevInLap > lapLen * 0.9 && inLap < lapLen * 0.1) {
      if (car.checkpoints[0] && car.checkpoints[1] && car.checkpoints[2]) {
        const lapTime = now - car.lapStart;
        car.lapTimes.push(lapTime);
        if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
        car.lapsDone += 1;
        car.lapStart = now;
      }
      car.checkpoints = [false, false, false];
    }
  }
}

// Circle bumps between cars: push apart, trade a little speed.
export function collideCars(cars) {
  const t = TUNING;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = t.carRadius * 2;
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = (min - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg + (a.speed - avg) * t.bumpPush;
        b.speed = avg + (b.speed - avg) * t.bumpPush;
      }
    }
  }
}

// Rank cars: finished first by finish time, then by total distance travelled.
export function rankCars(cars, track) {
  const sorted = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.travel - a.travel;
  });
  sorted.forEach((c, i) => { c.place = i + 1; });
  return sorted;
}

// Put a spun-out or stuck car back on the centre line, facing forward.
export function resetToTrack(car, track) {
  const s = track.samples[car.trackIndex];
  car.x = s.x; car.y = s.y;
  car.angle = s.angle;
  car.speed = 0; car.slip = 0; car.spin = 0;
}
