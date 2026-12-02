// Screenshot staging: ?shot=title|race|finish|results puts the game in a
// fixed, frozen state so each capture holds its composition.

import { LAPS } from './config.js';
import { clamp } from './random.js';
import { placeOnGrid } from './physics.js';

// Lay the field out along the track at fixed arc distances.
function stageField(G, playerTravel, gaps) {
  const track = G.track;
  G.cars.forEach((car, i) => {
    const travel = i === 0 ? playerTravel : playerTravel - gaps[i - 1];
    const s = track.pointAt(travel);
    const side = (i % 2 === 0 ? -1 : 1) * 22;
    const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
    car.x = s.x + nx * side;
    car.y = s.y + ny * side;
    car.angle = s.angle;
    car.trackIndex = track.indexAt(travel);
    car.progress = travel;
    car.travel = travel;
    car.speed = 520;
    car.slip = 0;
    car.started = true;
    car.lapStart = 0;
    car.lapsDone = Math.max(0, Math.floor(travel / track.length));
    const inLap = travel - car.lapsDone * track.length;
    car.checkpoints = [
      inLap > 0.25 * track.length,
      inLap > 0.5 * track.length,
      inLap > 0.75 * track.length,
    ];
  });
  // Centre the camera on the player so the staged composition holds.
  G.cam.x = clamp(G.player.x, 640, 2600 - 640);
  G.cam.y = clamp(G.player.y, 360, 1800 - 360);
}

export function applyShot(G, shot) {
  const track = G.track;
  if (shot === 'title') {
    G.state = 'title';
    return;
  }
  if (shot === 'race') {
    // Lap 2, player P2 close behind the leader, drifting at ~187 km/h.
    G.startRace();
    G.state = 'racing';
    G.raceTime = 24.6;
    G.player.lapsDone = 1;
    G.player.lapStart = 12.4;
    G.player.lapTimes = [12.4];
    G.player.bestLap = 12.4;
    G.player.checkpoints = [false, false, false];
    stageField(G, track.length + track.length * 0.55, [70, 260, 420]);
    G.cars[1].speed = 528; // leader just ahead
    G.player.speed = 519; // 187 km/h
    G.player.drifting = true;
    G.player.slip = 120;
    G.player.place = 2;
    G.cars[1].place = 1;
    G.cars[2].place = 3;
    G.cars[3].place = 4;
    // Smoke and skid marks behind the player's drift.
    for (let i = 0; i < 14; i++) {
      const s = track.pointAt(G.player.travel - 20 - i * 9);
      G.particles.push({
        kind: 'smoke', x: s.x + (i % 3 - 1) * 14, y: s.y + (i % 2 ? 18 : -14),
        r: 9 + i, life: 0.9 - i * 0.04, max: 1,
      });
      if (i > 2) {
        const a = track.pointAt(G.player.travel - 18 - i * 9);
        const b = track.pointAt(G.player.travel - 14 - i * 9);
        G.skids.push({ x1: a.x - 12, y1: a.y + 10, x2: b.x - 12, y2: b.y + 10 });
      }
    }
    G.frozen = true;
    return;
  }
  if (shot === 'finish') {
    // Final lap, player P1, the checkered line just ahead.
    G.startRace();
    G.state = 'racing';
    G.raceTime = 36.8;
    G.player.lapsDone = 2;
    G.player.lapStart = 24.6;
    G.player.lapTimes = [12.2, 12.4];
    G.player.bestLap = 12.2;
    G.player.checkpoints = [true, true, true];
    stageField(G, 3 * track.length - 190, [240, 380, 560]);
    G.player.speed = 545;
    G.player.place = 1;
    G.cars[1].place = 2;
    G.cars[2].place = 3;
    G.cars[3].place = 4;
    G.message = '';
    G.frozen = true;
    return;
  }
  if (shot === 'results') {
    // Finished table: player P1 with ~12 s laps.
    G.startRace();
    G.state = 'results';
    G.raceTime = 37.1;
    const times = [37.1, 38.9, 41.2, 44.6];
    const laps = [[12.2, 12.4, 12.5], [12.6, 12.9, 13.4], [13.1, 13.8, 14.3], [14.2, 14.9, 15.5]];
    G.cars.forEach((car, i) => {
      car.finished = true;
      car.finishTime = times[i];
      car.lapTimes = laps[i];
      car.bestLap = Math.min(...laps[i]);
      car.lapsDone = LAPS;
      car.place = i + 1;
      car.speed = 0;
    });
    // Park the field just past the line for the backdrop.
    stageField(G, 3 * track.length + 60, [90, 200, 320]);
    G.cars.forEach((c) => { c.speed = 0; });
    G.frozen = true;
    return;
  }
}
