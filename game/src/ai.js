// Opponent drivers: racing line, early braking, dodging, mistakes and
// rubber-banding so the field stays close for the whole race.

import { TUNING } from './config.js';
import { clamp, angleDiff, mulberry32 } from './random.js';

export function makeDriver(car, aiDef, seed) {
  return {
    car, skill: aiDef.skill,
    rng: mulberry32(seed),
    mistakeTimer: 4 + mulberry32(seed + 1)() * 6,
    mistakeLeft: 0,
    steerNoise: 0,
  };
}

export function driveAI(driver, cars, track, dt) {
  const car = driver.car;
  const def = car.def;
  const t = TUNING;
  if (car.finished) return { throttle: false, brake: false, steer: 0, drift: false };

  const idx = car.trackIndex;
  const speed = Math.abs(car.speed);

  // Look ahead along the racing line, cutting toward the inside of corners.
  const look = Math.round(TUNING.aiLookaheadMin + (TUNING.aiLookaheadMax - TUNING.aiLookaheadMin) * clamp(speed / def.topSpeed, 0, 1));
  const targetIdx = (idx + look) % 720;
  const ts = track.samples[targetIdx];
  const off = track.racingOffset(targetIdx);
  const nx = Math.cos(ts.angle + Math.PI / 2), ny = Math.sin(ts.angle + Math.PI / 2);
  const tx = ts.x + nx * off, ty = ts.y + ny * off;

  // Dodge a car directly ahead: steer to the emptier side.
  let dodge = 0;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x, dy = other.y - car.y;
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (ahead > 0 && ahead < 95 && Math.abs(side) < 46) {
      dodge = side > 0 ? -1 : 1;
      break;
    }
  }

  // Occasional small mistakes: a wobble or a lifted foot, scaled by skill.
  driver.mistakeTimer -= dt;
  if (driver.mistakeTimer <= 0) {
    driver.mistakeTimer = 5 + driver.rng() * 9;
    driver.mistakeLeft = driver.rng() < (1 - driver.skill) * 0.9 + 0.08 ? 0.5 + driver.rng() * 0.7 : 0;
  }
  if (driver.mistakeLeft > 0) {
    driver.mistakeLeft -= dt;
    driver.steerNoise = (driver.rng() - 0.5) * 0.9;
  } else {
    driver.steerNoise *= 0.8;
  }

  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let steer = clamp(angleDiff(car.angle, wantAngle) * 2.4 + driver.steerNoise, -1, 1);
  if (dodge) steer = clamp(steer + dodge * 0.55, -1, 1);

  // Brake early for the corner ahead: safe speed from curvature.
  const curv = track.maxCurvatureAhead(idx, 46);
  const latMax = 1150 * def.grip * driver.skill;
  const safeSpeed = curv > 0.0004 ? Math.sqrt(latMax / curv) : def.topSpeed * 1.2;
  const rubber = rubberBand(car, cars, track);
  const targetSpeed = Math.min(def.topSpeed, safeSpeed) * rubber;

  let throttle = true, brake = false;
  if (driver.mistakeLeft > 0 && driver.rng() < 0.4) throttle = false;
  if (speed > targetSpeed + 12) { throttle = false; brake = true; }
  if (speed < 40 && !car.offTrack) throttle = true;

  // A stuck AI (spun against a wall) reverses briefly, then rejoins.
  if (speed < 12 && car.spin <= 0) {
    driver.stuckTime = (driver.stuckTime || 0) + dt;
    if (driver.stuckTime > 1.2) { brake = true; throttle = false; steer = -steer; }
  } else {
    driver.stuckTime = 0;
  }

  return { throttle, brake, steer, drift: false };
}

// A little faster when behind the player, a little slower when ahead.
function rubberBand(car, cars, track) {
  const player = cars.find((c) => c.isPlayer);
  if (!player || player === car) return 1;
  const gap = (player.travel - car.travel) / track.length;
  return clamp(1 + gap * TUNING.rubberBand * 4, 0.9, 1.12);
}
