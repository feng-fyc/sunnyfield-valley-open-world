// Sunnyfield Valley — all drawing is procedural canvas art (no image assets,
// so the game plays fully offline from its own files).

import { WORLD_W, WORLD_H, ROADS_H, ROADS_V, ROAD_W, RIVER, BRIDGE, LAKE,
  LANDMARKS, FIELDS, APPLES } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, world, cam, state) {
  const { x0, y0, x1, y1 } = cam;
  // Grass base.
  ctx.fillStyle = '#79c25a';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (const p of world.patches) {
    if (p.x < x0 - 80 || p.x > x1 + 80 || p.y < y0 - 80 || p.y > y1 + 80) continue;
    ctx.fillStyle = p.shade;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Fields.
  for (const f of FIELDS) {
    ctx.fillStyle = f.crop === 'wheat' ? '#e8c96a' : '#e08a3c';
    ctx.fillRect(f.x, f.y, f.w, f.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(f.x + (f.w / 8) * i, f.y);
      ctx.lineTo(f.x + (f.w / 8) * i, f.y + f.h);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(f.crop === 'wheat' ? '🌾 wheat field' : '🎃 pumpkin field', f.x + 12, f.y + 30);
  }
  // Lake + pier.
  ctx.fillStyle = '#4aa8dd';
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8e6b3a'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(430, 2020); ctx.lineTo(430, 2140); ctx.stroke();
  ctx.lineWidth = 1;
  // River + bridge.
  ctx.fillStyle = '#4aa8dd';
  ctx.fillRect(RIVER.x0, 0, RIVER.x1 - RIVER.x0, WORLD_H);
  ctx.fillStyle = '#9c7a4a';
  ctx.fillRect(BRIDGE.x0, BRIDGE.y0, BRIDGE.x1 - BRIDGE.x0, BRIDGE.y1 - BRIDGE.y0);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('🌉 bridge', BRIDGE.x0 + 8, BRIDGE.y0 - 8);
  // Roads.
  ctx.fillStyle = '#5d5d5d';
  for (const ry of ROADS_H) ctx.fillRect(0, ry - ROAD_W / 2, WORLD_W, ROAD_W);
  for (const rx of ROADS_V) ctx.fillRect(rx - ROAD_W / 2, 0, ROAD_W, WORLD_H);
  ctx.fillStyle = '#f5d76e';
  for (const ry of ROADS_H) for (let x = 0; x < WORLD_W; x += 90) ctx.fillRect(x, ry - 3, 45, 6);
  for (const rx of ROADS_V) for (let y = 0; y < WORLD_H; y += 90) ctx.fillRect(rx - 3, y, 6, 45);
  // Trees.
  for (const t of world.trees) {
    if (t.x < x0 - 60 || t.x > x1 + 60 || t.y < y0 - 60 || t.y > y1 + 60) continue;
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(t.x - 4, t.y - 4, 8, 14);
    ctx.fillStyle = `hsl(${t.hue}, 55%, 38%)`;
    ctx.beginPath(); ctx.arc(t.x, t.y - 12, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `hsl(${t.hue}, 60%, 48%)`;
    ctx.beginPath(); ctx.arc(t.x - 6, t.y - 18, t.r * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  // Landmarks.
  for (const lm of LANDMARKS) drawLandmark(ctx, lm, state);
  // Apples.
  for (const a of APPLES) {
    if (state.applesTaken.has(a.x + ',' + a.y)) continue;
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath(); ctx.arc(a.x, a.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#27ae60';
    ctx.fillRect(a.x + 2, a.y - 16, 4, 8);
  }
  // Route hint: dotted line from player to current objective.
  const q = state.currentQuest;
  if (q) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4; ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.moveTo(state.player.x, state.player.y);
    ctx.lineTo(q.target.x, q.target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 26 + Math.sin(state.time * 4) * 6;
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(q.target.x, q.target.y, pulse, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawLandmark(ctx, lm, state) {
  ctx.textAlign = 'center';
  if (lm.kind === 'building') {
    ctx.fillStyle = lm.color;
    ctx.fillRect(lm.x - lm.w / 2, lm.y - lm.h / 2, lm.w, lm.h);
    ctx.fillStyle = '#7b2d1e';
    ctx.beginPath();
    ctx.moveTo(lm.x - lm.w / 2 - 8, lm.y - lm.h / 2);
    ctx.lineTo(lm.x, lm.y - lm.h / 2 - 46);
    ctx.lineTo(lm.x + lm.w / 2 + 8, lm.y - lm.h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(lm.x - 14, lm.y + 8, 28, 42);
  } else if (lm.kind === 'windmill') {
    ctx.fillStyle = '#f5f0e1';
    ctx.fillRect(lm.x - 26, lm.y - 70, 52, 140);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(lm.x - 30, lm.y - 70);
    ctx.lineTo(lm.x, lm.y - 110);
    ctx.lineTo(lm.x + 30, lm.y - 70);
    ctx.closePath(); ctx.fill();
    const a = state.time * 0.9;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 9;
    for (let i = 0; i < 4; i++) {
      const ang = a + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(lm.x, lm.y - 40);
      ctx.lineTo(lm.x + Math.cos(ang) * 78, lm.y - 40 + Math.sin(ang) * 78);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
  } else if (lm.kind === 'lighthouse') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(lm.x - 24, lm.y - 110, 48, 150);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(lm.x - 24, lm.y - 80, 48, 26);
    ctx.fillRect(lm.x - 24, lm.y - 20, 48, 26);
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(lm.x - 18, lm.y - 130, 36, 22);
    const beam = (state.time * 0.7) % (Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 240, 150, 0.35)';
    ctx.beginPath();
    ctx.moveTo(lm.x, lm.y - 120);
    ctx.lineTo(lm.x + Math.cos(beam) * 260, lm.y - 120 + Math.sin(beam) * 260);
    ctx.lineTo(lm.x + Math.cos(beam + 0.35) * 260, lm.y - 120 + Math.sin(beam + 0.35) * 260);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(lm.x, lm.y - 120, 10, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'plaza') {
    ctx.fillStyle = '#d9c9a3';
    ctx.beginPath(); ctx.arc(lm.x, lm.y, lm.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b09a6a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(lm.x, lm.y, lm.r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sx = lm.x + Math.cos(a) * 80, sy = lm.y + Math.sin(a) * 80;
      ctx.fillStyle = ['#e74c3c', '#3498db', '#f1c40f', '#9b59b6', '#1abc9c'][i];
      ctx.fillRect(sx - 22, sy - 16, 44, 32);
    }
  } else if (lm.kind === 'orchard') {
    ctx.fillStyle = 'rgba(39,174,96,0.25)';
    ctx.beginPath(); ctx.arc(lm.x, lm.y, 230, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'pier') {
    ctx.fillStyle = '#8e6b3a';
    ctx.fillRect(lm.x - 40, lm.y - 8, 80, 16);
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
  const labelY = lm.kind === 'building' ? lm.y - lm.h / 2 - 54 : lm.y + 150;
  ctx.strokeText(lm.name, lm.x, labelY);
  ctx.fillText(lm.name, lm.x, labelY);
  ctx.lineWidth = 1;
  ctx.textAlign = 'left';
}

export function drawPlayer(ctx, state) {
  const p = state.player;
  if (state.inCar) {
    drawCar(ctx, state.car);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e86de';
    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c99b';
    ctx.beginPath(); ctx.arc(p.x, p.y - 4, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e67e22';
    ctx.beginPath(); ctx.arc(p.x, p.y - 8, 10, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.face) * 24, p.y + Math.sin(p.face) * 24);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
}

export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -34, -20, 72, 44, 8); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.fillRect(-26, -24, 16, 10); ctx.fillRect(-26, 14, 16, 10);
  ctx.fillRect(12, -24, 16, 10); ctx.fillRect(12, 14, 16, 10);
  ctx.fillStyle = '#e74c3c';
  roundRect(ctx, -32, -20, 68, 40, 10); ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.fillRect(-6, -16, 22, 32);
  ctx.fillStyle = '#ffe08a';
  ctx.fillRect(32, -14, 4, 8); ctx.fillRect(32, 6, 4, 8);
  ctx.restore();
}

export function drawMinimap(ctx, world, state, w, h) {
  const scaleX = w / WORLD_W, scaleY = h / WORLD_H;
  ctx.fillStyle = 'rgba(20,35,18,0.85)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#79c25a';
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = '#4aa8dd';
  ctx.fillRect(RIVER.x0 * scaleX, 0, (RIVER.x1 - RIVER.x0) * scaleX, h);
  ctx.beginPath(); ctx.ellipse(LAKE.x * scaleX, LAKE.y * scaleY, LAKE.rx * scaleX, LAKE.ry * scaleY, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d5d5d'; ctx.lineWidth = 3;
  for (const ry of ROADS_H) { ctx.beginPath(); ctx.moveTo(0, ry * scaleY); ctx.lineTo(w, ry * scaleY); ctx.stroke(); }
  for (const rx of ROADS_V) { ctx.beginPath(); ctx.moveTo(rx * scaleX, 0); ctx.lineTo(rx * scaleX, h); ctx.stroke(); }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(lm.x * scaleX, lm.y * scaleY, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  const q = state.currentQuest;
  if (q) {
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(q.target.x * scaleX, q.target.y * scaleY, 5, 0, Math.PI * 2); ctx.fill();
  }
  const p = state.inCar ? state.car : state.player;
  ctx.fillStyle = state.inCar ? '#e74c3c' : '#2e86de';
  ctx.beginPath(); ctx.arc(p.x * scaleX, p.y * scaleY, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(p.x * scaleX, p.y * scaleY, 5, 0, Math.PI * 2); ctx.stroke();
}
