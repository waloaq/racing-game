// The circuit: a closed Catmull-Rom spline resampled by arc length, with
// curvature, edge lines, boost pads and pre-scattered scenery.

import { ROAD_HALF } from './config.js';
import { mulberry32, range, clamp } from './random.js';

export const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense raw samples along the closed spline, one segment at a time.
function densePoints(def, perSegment) {
  const pts = def.points;
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < perSegment; k++) out.push(catmullRom(p0, p1, p2, p3, k / perSegment));
  }
  return out;
}

// Resample a dense polyline to exactly N points spaced evenly by arc length.
function resampleEven(dense, count) {
  const cum = [0];
  for (let i = 1; i < dense.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const total = cum[cum.length - 1] + Math.hypot(dense[0][0] - dense[dense.length - 1][0], dense[0][1] - dense[dense.length - 1][1]);
  const step = total / count;
  const out = [];
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const target = i * step;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const a = dense[seg % dense.length], b = dense[(seg + 1) % dense.length];
    const segLen = Math.max(1e-6, cum[Math.min(seg + 1, cum.length - 1)] - cum[seg]);
    const t = clamp((target - cum[seg]) / segLen, 0, 1);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { points: out, length: total };
}

export class Track {
  constructor(def) {
    this.def = def;
    const { points, length } = resampleEven(densePoints(def, 48), SAMPLES);
    this.length = length;
    this.step = length / SAMPLES;
    this.samples = points.map(([x, y], i) => {
      const nx = points[(i + 1) % SAMPLES], px = points[(i - 1 + SAMPLES) % SAMPLES];
      const angle = Math.atan2(nx[1] - px[1], nx[0] - px[0]);
      const nextAngle = Math.atan2(
        points[(i + 2) % SAMPLES][1] - points[i][1],
        points[(i + 2) % SAMPLES][0] - points[i][0]);
      let d = nextAngle - angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return {
        x, y, angle,
        curvature: d / (2 * this.step), // 1/px, signed: + = turning left
        leftX: x + Math.cos(angle + Math.PI / 2) * ROAD_HALF,
        leftY: y + Math.sin(angle + Math.PI / 2) * ROAD_HALF,
        rightX: x + Math.cos(angle - Math.PI / 2) * ROAD_HALF,
        rightY: y + Math.sin(angle - Math.PI / 2) * ROAD_HALF,
      };
    });
    // Smooth the curvature so AI braking and curb placement are steady.
    const raw = this.samples.map((s) => s.curvature);
    for (let i = 0; i < SAMPLES; i++) {
      this.samples[i].curvature = (raw[(i - 2 + SAMPLES) % SAMPLES] + raw[(i - 1 + SAMPLES) % SAMPLES] * 2 + raw[i] * 3 + raw[(i + 1) % SAMPLES] * 2 + raw[(i + 2) % SAMPLES]) / 9;
    }
    this.boosts = def.boosts.map((f) => Math.floor(f * SAMPLES));
    this.scatterScenery();
  }

  // Point on the centre line at arc distance d (wraps around the loop).
  pointAt(d) {
    const i = this.indexAt(d);
    return this.samples[i];
  }

  indexAt(d) {
    const n = ((Math.round(d / this.step) % SAMPLES) + SAMPLES) % SAMPLES;
    return n;
  }

  // Nearest sample to (x, y), searching a window around a previous index.
  nearest(x, y, hint = 0) {
    let best = hint, bestD = Infinity;
    const W = 90;
    for (let k = -W; k <= W; k++) {
      const i = ((hint + k) % SAMPLES + SAMPLES) % SAMPLES;
      const s = this.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD), sample: this.samples[best] };
  }

  // Full scan (used once at race setup, when no hint exists yet).
  nearestAny(x, y) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < SAMPLES; i++) {
      const s = this.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD), sample: this.samples[best] };
  }

  // How sharply the road bends over the next `count` samples after index i.
  maxCurvatureAhead(i, count) {
    let m = 0;
    for (let k = 0; k < count; k++) {
      const c = Math.abs(this.samples[(i + k) % SAMPLES].curvature);
      if (c > m) m = c;
    }
    return m;
  }

  // Lateral offset of the racing line at sample i: cut toward the inside.
  racingOffset(i) {
    const c = this.samples[i].curvature;
    return clamp(-c * 5200, -20, 20);
  }

  scatterScenery() {
    const rng = mulberry32(this.def.id === 'coast' ? 20261202 : 777001);
    this.speckles = [];
    for (let i = 0; i < 2600; i++) {
      this.speckles.push([range(rng, 0, 2600), range(rng, 0, 1800), range(rng, 1, 2.6)]);
    }
    // Trees, palms, rocks and crates: keep them clear of the road.
    this.props = [];
    const kinds = ['tree', 'tree', 'tree', 'palm', 'rock', 'crate', 'bush'];
    for (let i = 0; i < 150; i++) {
      const x = range(rng, 60, 2540), y = range(rng, 60, 1740);
      if (this.nearestAny(x, y).dist < 105) continue;
      this.props.push({ kind: kinds[Math.floor(rng() * kinds.length)], x, y, s: range(rng, 0.8, 1.5), rot: range(rng, 0, Math.PI * 2) });
    }
    // Grandstands beside the start straight.
    const s0 = this.samples[0];
    const nx = Math.cos(s0.angle + Math.PI / 2), ny = Math.sin(s0.angle + Math.PI / 2);
    this.grandstands = [
      { x: s0.x + nx * 130, y: s0.y + ny * 130, angle: s0.angle, w: 150, h: 34 },
      { x: s0.x - nx * 130, y: s0.y - ny * 130, angle: s0.angle, w: 150, h: 34 },
    ];
    // Pale sand runoff outside the tightest corners.
    this.sand = [];
    for (let i = 0; i < SAMPLES; i += 6) {
      const c = this.samples[i].curvature;
      if (Math.abs(c) > 0.0021) {
        const s = this.samples[i];
        const side = c > 0 ? -1 : 1; // outside of the bend
        const ox = Math.cos(s.angle + Math.PI / 2) * side, oy = Math.sin(s.angle + Math.PI / 2) * side;
        this.sand.push({ x: s.x + ox * (ROAD_HALF + 34), y: s.y + oy * (ROAD_HALF + 34), r: 44 + Math.abs(c) * 9000, a: s.angle });
      }
    }
  }
}
