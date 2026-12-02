// Everything drawn: the world, the cars, the HUD and the menus.
// North-up camera follows the player; the title screen shows the whole track.

import { VIEW_W, VIEW_H, ROAD_HALF, LAPS, KMH, CAR_ORDER, CARS, EMBER_RS } from './config.js';
import { clamp } from './random.js';

const ASPHALT = '#3d414c';
const ASPHALT_EDGE = '#33363d';
const GRASS_A = '#4d8f3f';
const GRASS_B = '#579a46';

function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function fmtSpeed(car) { return Math.round(Math.abs(car.speed) * KMH); }

// ------------------------------------------------------------------ world

function drawRoad(ctx, track) {
  const s = track.samples;
  // Asphalt bed, slightly wider dark edge.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = ASPHALT_EDGE; ctx.lineWidth = ROAD_HALF * 2 + 6;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = ASPHALT; ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < s.length; i += 10) {
    const a = s[i], b = s[(i + 4) % s.length];
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  // White edge lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s[0].leftX, s[0].leftY);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].leftX, s[i].leftY);
  ctx.closePath(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s[0].rightX, s[0].rightY);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].rightX, s[i].rightY);
  ctx.closePath(); ctx.stroke();
  // Red/white curbs on the outside of tight corners.
  for (let i = 0; i < s.length; i += 2) {
    const c = s[i].curvature;
    if (Math.abs(c) < 0.0016) continue;
    const p = c > 0 ? { x: s[i].rightX, y: s[i].rightY } : { x: s[i].leftX, y: s[i].leftY };
    ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? '#e23b2e' : '#f5f5f5';
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
  }
  drawStartBand(ctx, track);
  drawBoosts(ctx, track);
}

function drawStartBand(ctx, track) {
  const s0 = track.samples[0];
  const fx = Math.cos(s0.angle), fy = Math.sin(s0.angle);
  const nx = -fy, ny = fx;
  const cols = 8, rows = 2, cw = (ROAD_HALF * 2) / cols, rh = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f8f8f8';
      const cx = s0.x - fx * (r * rh + rh / 2) + nx * (-ROAD_HALF + c * cw);
      const cy = s0.y - fy * (r * rh + rh / 2) + ny * (-ROAD_HALF + c * cw);
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(s0.angle);
      ctx.fillRect(-cw / 2, -rh / 2, cw, rh);
      ctx.restore();
    }
  }
}

function drawBoosts(ctx, track) {
  ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const bi of track.boosts) {
    for (let k = 0; k < 3; k++) {
      const s = track.samples[(bi + k * 4) % track.samples.length];
      const fx = Math.cos(s.angle), fy = Math.sin(s.angle);
      const nx = -fy, ny = fx;
      const cx = s.x, cy = s.y;
      ctx.beginPath();
      ctx.moveTo(cx - fx * 8 - nx * 26, cy - fy * 8 - ny * 26);
      ctx.lineTo(cx + fx * 10, cy + fy * 10);
      ctx.lineTo(cx - fx * 8 + nx * 26, cy - fy * 8 + ny * 26);
      ctx.stroke();
    }
  }
}

function drawProps(ctx, track, cam, scale) {
  // Only draw props near the visible area.
  const vx0 = cam.x - VIEW_W / 2 / scale - 80, vx1 = cam.x + VIEW_W / 2 / scale + 80;
  const vy0 = cam.y - VIEW_H / 2 / scale - 80, vy1 = cam.y + VIEW_H / 2 / scale + 80;
  for (const p of track.props) {
    if (p.x < vx0 || p.x > vx1 || p.y < vy0 || p.y > vy1) continue;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.scale(p.s, p.s); ctx.rotate(p.rot);
    if (p.kind === 'tree') {
      ctx.fillStyle = '#5a4632'; ctx.fillRect(-2, -2, 4, 8);
      ctx.fillStyle = '#2c6e2a'; ctx.beginPath(); ctx.arc(0, -4, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a8a37'; ctx.beginPath(); ctx.arc(-4, -8, 8, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'palm') {
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.quadraticCurveTo(2, -6, 6, -12); ctx.stroke();
      ctx.strokeStyle = '#2f9e4f'; ctx.lineWidth = 3;
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(6, -12);
        ctx.quadraticCurveTo(6 + Math.cos(ang) * 12, -12 + Math.sin(ang) * 8, 6 + Math.cos(ang) * 17, -12 + Math.sin(ang) * 12);
        ctx.stroke();
      }
    } else if (p.kind === 'rock') {
      ctx.fillStyle = '#8d8d94'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a9a9b0'; ctx.beginPath(); ctx.arc(-3, -3, 5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'crate') {
      ctx.fillStyle = '#a8763e'; ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeStyle = '#7a5326'; ctx.lineWidth = 2; ctx.strokeRect(-9, -9, 18, 18);
      ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); ctx.stroke();
    } else {
      ctx.fillStyle = '#3f7d38'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4d9448'; ctx.beginPath(); ctx.arc(4, -3, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const g of track.grandstands) {
    ctx.save();
    ctx.translate(g.x, g.y); ctx.rotate(g.angle);
    ctx.fillStyle = '#5b6470'; ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
    ctx.fillStyle = '#e8352c'; ctx.fillRect(-g.w / 2, -g.h / 2, g.w, 7);
    ctx.fillStyle = '#f5f5f5';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 12; c++) {
      ctx.fillRect(-g.w / 2 + 8 + c * 11, -g.h / 2 + 12 + r * 11, 6, 6);
    }
    ctx.restore();
  }
}

function drawWorld(ctx, track, cam, scale) {
  // Grass.
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(cam.x - VIEW_W / 2 / scale - 60, cam.y - VIEW_H / 2 / scale - 60, VIEW_W / scale + 120, VIEW_H / scale + 120);
  const vx0 = cam.x - VIEW_W / 2 / scale, vx1 = cam.x + VIEW_W / 2 / scale;
  const vy0 = cam.y - VIEW_H / 2 / scale, vy1 = cam.y + VIEW_H / 2 / scale;
  ctx.fillStyle = GRASS_B;
  for (const [x, y, r] of track.speckles) {
    if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Sand runoff outside tight corners.
  ctx.fillStyle = '#e8d9a0';
  for (const sd of track.sand) {
    if (sd.x < vx0 - 60 || sd.x > vx1 + 60 || sd.y < vy0 - 60 || sd.y > vy1 + 60) continue;
    ctx.beginPath(); ctx.ellipse(sd.x, sd.y, sd.r, sd.r * 0.55, sd.a, 0, Math.PI * 2); ctx.fill();
  }
  drawRoad(ctx, track);
  drawProps(ctx, track, cam, scale);
}

// ------------------------------------------------------------------ cars

function drawCar(ctx, car) {
  const def = car.def;
  const L = def.length, W = def.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 5, L / 2 + 2, W / 2 + 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(car.angle);
  // Wheels.
  ctx.fillStyle = '#141414';
  const wy = W / 2 - 1;
  ctx.fillRect(-L / 2 + 4, -wy - 3, 12, 6);
  ctx.fillRect(-L / 2 + 4, wy - 3, 12, 6);
  ctx.fillRect(L / 2 - 15, -wy - 3, 12, 6);
  ctx.fillRect(L / 2 - 15, wy - 3, 12, 6);
  // Rear wing.
  if (def.wing) {
    ctx.fillStyle = def.dark;
    ctx.fillRect(-L / 2 - 5, -W / 2 - 3, 7, W + 6);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-L / 2 - 5, -W / 2 - 3, 2, W + 6);
  }
  // Body silhouette by nose shape.
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.dark; ctx.lineWidth = 2;
  ctx.beginPath();
  if (def.nose === 'long') {
    ctx.moveTo(-L / 2 + 2, -W / 2 + 3);
    ctx.lineTo(L / 2 - 16, -W / 2 + 2);
    ctx.lineTo(L / 2 + 2, -W / 4);
    ctx.lineTo(L / 2 + 4, 0);
    ctx.lineTo(L / 2 + 2, W / 4);
    ctx.lineTo(L / 2 - 16, W / 2 - 2);
    ctx.lineTo(-L / 2 + 2, W / 2 - 3);
    ctx.quadraticCurveTo(-L / 2 - 2, 0, -L / 2 + 2, -W / 2 + 3);
  } else if (def.nose === 'flat') {
    ctx.moveTo(-L / 2, -W / 2 + 4);
    ctx.lineTo(L / 2 - 4, -W / 2);
    ctx.quadraticCurveTo(L / 2 + 2, -W / 2 + 2, L / 2 + 2, 0);
    ctx.quadraticCurveTo(L / 2 + 2, W / 2 - 2, L / 2 - 4, W / 2);
    ctx.lineTo(-L / 2, W / 2 - 4);
    ctx.quadraticCurveTo(-L / 2 - 3, 0, -L / 2, -W / 2 + 4);
  } else {
    ctx.moveTo(-L / 2 + 2, -W / 2 + 3);
    ctx.lineTo(L / 2 - 12, -W / 2 + 1);
    ctx.lineTo(L / 2 + 3, -W / 5);
    ctx.lineTo(L / 2 + 5, 0);
    ctx.lineTo(L / 2 + 3, W / 5);
    ctx.lineTo(L / 2 - 12, W / 2 - 1);
    ctx.lineTo(-L / 2 + 2, W / 2 - 3);
    ctx.quadraticCurveTo(-L / 2 - 2, 0, -L / 2 + 2, -W / 2 + 3);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Accent stripe and cockpit.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-L / 2 + 6, -2, L - 14, 4);
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.roundRect(-4, -W / 2 + 5, 16, W - 10, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.roundRect(6, -W / 2 + 6, 5, W - 12, 2);
  ctx.fill();
  // Number roundel on the roof.
  ctx.fillStyle = '#f8f8f8';
  ctx.beginPath(); ctx.arc(-L / 2 + 11, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -L / 2 + 11, 0.5);
  ctx.restore();
}

function drawPlayerArrow(ctx, car, time) {
  const bob = Math.sin(time / 240) * 4;
  ctx.save();
  ctx.translate(car.x, car.y - 42 + bob);
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8); ctx.lineTo(-9, -6); ctx.lineTo(-3, -6); ctx.lineTo(-3, -12);
  ctx.lineTo(3, -12); ctx.lineTo(3, -6); ctx.lineTo(9, -6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ HUD

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,16,24,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
}

export function drawHUD(ctx, G) {
  const p = G.player;
  const track = G.track;
  // Top-left: lap, position, track.
  panel(ctx, 16, 14, 250, 74);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lapsDone + 1, LAPS)}/${LAPS}`, 30, 44);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = p.place === 1 ? '#ffd23e' : '#fff';
  ctx.fillText(`P${p.place}/4`, 168, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(track.def.name, 30, 70);
  // Top-right: times.
  panel(ctx, VIEW_W - 266, 14, 250, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(fmtTime(G.raceTime), VIEW_W - 30, 42);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`LAST ${fmtTime(p.lapTimes[p.lapTimes.length - 1])}   BEST ${fmtTime(p.bestLap)}`, VIEW_W - 30, 68);
  ctx.textAlign = 'left';
  // Progress strip, top centre.
  const px = VIEW_W / 2 - 150, py = 22, pw = 300;
  ctx.fillStyle = 'rgba(12,16,24,0.72)';
  ctx.beginPath(); ctx.roundRect(px - 10, py - 8, pw + 20, 26, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, py + 5); ctx.lineTo(px + pw, py + 5); ctx.stroke();
  const total = LAPS * track.length;
  for (const c of G.cars) {
    const frac = clamp((c.lapsDone * track.length + (((c.progress % track.length) + track.length) % track.length)) / total, 0, 1);
    ctx.fillStyle = c.def.color;
    ctx.beginPath(); ctx.arc(px + frac * pw, py + 5, c.isPlayer ? 8 : 6, 0, Math.PI * 2); ctx.fill();
    if (c.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  // Bottom-centre speed.
  const kmh = fmtSpeed(p);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(String(kmh), VIEW_W / 2 + 3, VIEW_H - 26);
  ctx.fillStyle = '#fff';
  ctx.fillText(String(kmh), VIEW_W / 2, VIEW_H - 28);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('km/h', VIEW_W / 2, VIEW_H - 8);
  // Status label under the speed.
  let label = '', color = '#fff';
  if (p.boosting > 0) { label = 'BOOST!'; color = '#22d3ee'; }
  else if (p.drifting) { label = 'DRIFT!'; color = '#ffd23e'; }
  else if (p.offTrack) { label = 'OFF TRACK'; color = '#ff8a5c'; }
  if (label) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(label, VIEW_W / 2, VIEW_H - 104);
  }
  if (p.wrongWay) {
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ff5c5c';
    ctx.fillText('⚠ WRONG WAY — TURN AROUND', VIEW_W / 2, 150);
  }
  drawMinimap(ctx, G);
}

function drawMinimap(ctx, G) {
  const track = G.track;
  const bw = 196, bh = 128, bx = VIEW_W - bw - 16, by = VIEW_H - bh - 16;
  panel(ctx, bx, by, bw, bh);
  const scale = Math.min((bw - 24) / 2600, (bh - 24) / 1800);
  const ox = bx + bw / 2 - 1300 * scale, oy = by + bh / 2 - 900 * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(ox + s[0].x * scale, oy + s[0].y * scale);
  for (let i = 4; i < s.length; i += 4) ctx.lineTo(ox + s[i].x * scale, oy + s[i].y * scale);
  ctx.closePath(); ctx.stroke();
  for (const c of G.cars) {
    ctx.fillStyle = c.def.color;
    ctx.beginPath(); ctx.arc(ox + c.x * scale, oy + c.y * scale, c.isPlayer ? 5 : 4, 0, Math.PI * 2); ctx.fill();
    if (c.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
}

function bigCenterText(ctx, text, sub, color) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillText(text, VIEW_W / 2 + 3, VIEW_H / 2 - 6);
  ctx.fillStyle = color || '#fff';
  ctx.fillText(text, VIEW_W / 2, VIEW_H / 2 - 8);
  if (sub) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 34);
  }
}

// ------------------------------------------------------------------ menus

function drawButton(ctx, G, id, x, y, w, h, label, opts = {}) {
  const hot = G.hover && G.hover.x >= x && G.hover.x <= x + w && G.hover.y >= y && G.hover.y <= y + h;
  ctx.fillStyle = opts.accent ? (hot ? '#ff5a3c' : '#e8352c') : (hot ? '#3a4152' : '#232936');
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = opts.accent ? '#ffd23e' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${opts.size || 22}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  G.uiButtons.push({ id, x, y, w, h });
  ctx.textBaseline = 'alphabetic';
}

function statBar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 62, y - 10, w - 62, 8);
  ctx.fillStyle = color;
  ctx.fillRect(x + 62, y - 10, (w - 62) * clamp(frac, 0, 1), 8);
}

function drawTitle(ctx, G) {
  G.uiButtons = [];
  // Whole-track overview behind the menu.
  const scale = Math.min(VIEW_W / 2600, VIEW_H / 1800) * 0.94;
  ctx.save();
  ctx.translate(VIEW_W / 2 - 1300 * scale, VIEW_H / 2 - 900 * scale);
  ctx.scale(scale, scale);
  drawWorld(ctx, G.track, { x: 1300, y: 900 }, scale);
  ctx.restore();
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('EMBER COAST', VIEW_W / 2, 78);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('G R A N D   P R I X', VIEW_W / 2, 116);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('3 laps · 4 cars · 2 tracks · drift, boost and fight for the line', VIEW_W / 2, 142);

  // Track picker.
  const t = G.track.def;
  drawButton(ctx, G, 'track-prev', VIEW_W / 2 - 250, 168, 44, 40, '<', { size: 24 });
  ctx.fillStyle = '#fff'; ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(t.name, VIEW_W / 2, 196);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(t.tag, VIEW_W / 2, 218);
  drawButton(ctx, G, 'track-next', VIEW_W / 2 + 206, 168, 44, 40, '>', { size: 24 });

  // Car cards.
  const cardW = 300, cardH = 168, gap = 24;
  const x0 = VIEW_W / 2 - (cardW * 3 + gap * 2) / 2;
  const y0 = 246;
  CAR_ORDER.forEach((id, i) => {
    const car = CARS[id];
    const x = x0 + i * (cardW + gap);
    const sel = G.selectedCar === id;
    ctx.fillStyle = sel ? 'rgba(255,210,62,0.16)' : 'rgba(12,16,24,0.78)';
    ctx.beginPath(); ctx.roundRect(x, y0, cardW, cardH, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1.5; ctx.stroke();
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.roundRect(x + 16, y0 + 14, 52, 10, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(car.name, x + 16, y0 + 48);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(car.maker, x + 16, y0 + 68);
    statBar(ctx, x + 16, y0 + 92, cardW - 32, 'SPEED', car.topSpeed / 640, '#22d3ee');
    statBar(ctx, x + 16, y0 + 114, cardW - 32, 'ACCEL', car.accel / 500, '#7dd069');
    statBar(ctx, x + 16, y0 + 136, cardW - 32, 'GRIP', car.grip / 1.25, '#ffd23e');
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(car.blurb, x + 16, y0 + 158);
    G.uiButtons.push({ id: 'car-' + id, x, y: y0, w: cardW, h: cardH });
  });

  drawButton(ctx, G, 'start', VIEW_W / 2 - 130, 446, 260, 56, '▶  START RACE', { accent: true, size: 24 });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Drive: Arrows or WASD  ·  Space: drift  ·  R: reset to track  ·  P: pause  ·  M: mute', VIEW_W / 2, 540);
  ctx.fillText('Enter also starts the race. Click a car card to choose your ride.', VIEW_W / 2, 564);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Ember Coast Grand Prix — an original game. No network, no files but this one.', VIEW_W / 2, 700);
}

function drawResults(ctx, G) {
  G.uiButtons = [];
  ctx.fillStyle = 'rgba(8,12,20,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('RACE COMPLETE', VIEW_W / 2, 96);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`${G.track.def.name}  ·  ${LAPS} laps  ·  ${G.player.place === 1 ? 'You won the Ember Coast Grand Prix!' : `You finished P${G.player.place}`}`, VIEW_W / 2, 132);

  const rows = [...G.cars].sort((a, b) => a.place - b.place);
  const x0 = VIEW_W / 2 - 380, y0 = 180, rh = 56;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'left';
  ctx.fillText('POS', x0 + 16, y0 - 8);
  ctx.fillText('DRIVER', x0 + 90, y0 - 8);
  ctx.fillText('CAR', x0 + 250, y0 - 8);
  ctx.fillText('BEST LAP', x0 + 470, y0 - 8);
  ctx.fillText('TOTAL', x0 + 610, y0 - 8);
  rows.forEach((c, i) => {
    const y = y0 + i * rh;
    ctx.fillStyle = c.isPlayer ? 'rgba(255,210,62,0.14)' : (i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)');
    ctx.beginPath(); ctx.roundRect(x0, y, 760, rh - 8, 8); ctx.fill();
    ctx.fillStyle = c.place === 1 ? '#ffd23e' : '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`P${c.place}`, x0 + 16, y + 34);
    ctx.fillStyle = c.def.color;
    ctx.beginPath(); ctx.arc(x0 + 76, y + 26, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(c.driverName + (c.isPlayer ? '  (YOU)' : ''), x0 + 94, y + 33);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(c.def.name, x0 + 250, y + 33);
    ctx.fillText(fmtTime(c.bestLap), x0 + 470, y + 33);
    ctx.fillText(c.finished ? fmtTime(c.finishTime) : '—', x0 + 610, y + 33);
  });
  drawButton(ctx, G, 'again', VIEW_W / 2 - 270, 460, 250, 52, '↻  RACE AGAIN', { accent: true });
  drawButton(ctx, G, 'change', VIEW_W / 2 + 20, 460, 250, 52, 'CHANGE CAR');
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press Enter to race again.', VIEW_W / 2, 548);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigCenterText(ctx, 'PAUSED', 'P / Esc to resume  ·  R to reset to track', '#fff');
}

// ------------------------------------------------------------------ frame

export function drawFrame(ctx, G, now) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (G.state === 'title') {
    drawTitle(ctx, G);
    return;
  }
  if (G.state === 'results') {
    // Keep the last race frame behind the results panel.
    drawRaceScene(ctx, G, now);
    drawResults(ctx, G);
    return;
  }
  drawRaceScene(ctx, G, now);
  if (G.state === 'countdown') {
    const n = Math.ceil(G.countdown);
    // Lights: three circles, lighting up as the count falls.
    const cy = 170;
    for (let i = 0; i < 3; i++) {
      const lit = G.countdown <= 3 - i;
      ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(VIEW_W / 2 - 56 + i * 56, cy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    }
    if (G.countdown > 0.05) bigCenterText(ctx, String(Math.max(1, n)), G.track.def.name + ' — ' + LAPS + ' laps');
  } else if (G.state === 'paused') {
    drawHUD(ctx, G);
    drawPaused(ctx);
  } else {
    drawHUD(ctx, G);
    if (G.message && now < G.messageUntil) {
      bigCenterText(ctx, G.message, G.messageSub || '', G.messageColor || '#fff');
    }
  }
}

function drawRaceScene(ctx, G, now) {
  const cam = G.cam;
  const scale = 1;
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);
  drawWorld(ctx, G.track, cam, scale);
  // Skid marks.
  ctx.strokeStyle = 'rgba(20,20,20,0.4)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const s of G.skids) {
    ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2);
  }
  ctx.stroke();
  // Cars, sorted so the player draws on top.
  const ordered = [...G.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const c of ordered) drawCar(ctx, c);
  drawPlayerArrow(ctx, G.player, now);
  // Smoke and sparks.
  for (const pt of G.particles) {
    if (pt.kind === 'smoke') {
      ctx.fillStyle = `rgba(230,230,230,${(pt.life / pt.max) * 0.55})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1.6 - pt.life / pt.max * 0.6), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,${180 + Math.floor(pt.life * 40)},40,${pt.life / pt.max})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  // Speed streaks at very high speed.
  const sp = Math.abs(G.player.speed);
  if (sp > 470 && G.state === 'racing') {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const y = (i * 97 + Math.floor(now / 16) * 3) % VIEW_H;
      ctx.moveTo(0, y); ctx.lineTo(60, y);
      ctx.moveTo(VIEW_W - 60, (y + 300) % VIEW_H); ctx.lineTo(VIEW_W, (y + 300) % VIEW_H);
    }
    ctx.stroke();
  }
}

export { fmtTime };
