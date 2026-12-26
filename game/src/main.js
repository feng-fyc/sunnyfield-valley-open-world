// Sunnyfield Valley — game loop, input, driving, quests, HUD.
// Keyboard + mouse, no network requests, no assets: everything is drawn
// procedurally, so the game plays offline from its own files.

import { WORLD_W, WORLD_H, SPAWN, CAR_START, QUESTS, APPLES, LANDMARKS,
  buildWorld, collides, onRoad, inWater } from './world.js';
import { drawWorld, drawPlayer, drawMinimap } from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const questListEl = document.getElementById('quest-list');
const toastEl = document.getElementById('toast');
const bannerEl = document.getElementById('banner');
const statusText = document.getElementById('status-text');
const objectiveText = document.getElementById('objective-text');

const world = buildWorld(seed);

const state = {
  time: 0,
  player: { x: SPAWN.x, y: SPAWN.y, face: 0 },
  car: { x: CAR_START.x, y: CAR_START.y, angle: 0, speed: 0 },
  inCar: false,
  applesTaken: new Set(),
  applesGot: 0,
  questIndex: 0,
  done: false,
  particles: [],
  sound: true,
  honkUntil: 0,
};
Object.defineProperty(state, 'currentQuest', {
  get() { return this.done ? null : QUESTS[this.questIndex]; },
});

const keys = {};
let audioCtx = null;
function beep(freq, dur = 0.15, type = 'sine', vol = 0.12) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* audio is optional */ }
}
function fanfare() { beep(523, 0.18); setTimeout(() => beep(659, 0.18), 160); setTimeout(() => beep(784, 0.3), 320); }

let toastTimer = 0;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, ms);
}

function questProgressText(q) {
  if (q.type === 'collect') return ` (${state.applesGot}/${q.need} apples)`;
  return '';
}

function renderQuestList() {
  questListEl.innerHTML = QUESTS.map((q, i) => {
    const cls = i < state.questIndex || state.done ? 'done' : (i === state.questIndex ? 'active' : '');
    const mark = i < state.questIndex || state.done ? '✅ ' : (i === state.questIndex ? '➡️ ' : '⬜ ');
    const extra = i === state.questIndex && !state.done ? questProgressText(q) : '';
    return `<div class="q ${cls}">${mark}${q.title}${extra}</div>`;
  }).join('');
}

function completeQuest(q) {
  fanfare();
  toast(`✅ Task complete: ${q.title}`);
  state.questIndex++;
  if (state.questIndex >= QUESTS.length) {
    state.done = true;
    bannerEl.innerHTML = '🎉 Harvest route complete!<br><small>You walked, drove and explored the whole valley.<br>Press R to play again.</small>';
    bannerEl.style.display = 'block';
    spawnConfetti();
  }
  renderQuestList();
}

function spawnConfetti() {
  const p = state.inCar ? state.car : state.player;
  for (let i = 0; i < 120; i++) {
    state.particles.push({
      x: p.x + (Math.random() - 0.5) * 200, y: p.y + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 160,
      life: 2 + Math.random(), color: ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'][i % 5],
    });
  }
}

function checkQuests() {
  const q = state.currentQuest;
  if (!q) return;
  const p = state.inCar ? state.car : state.player;
  if (q.type === 'reach') {
    if (Math.hypot(p.x - q.target.x, p.y - q.target.y) < q.target.r) completeQuest(q);
  } else if (q.type === 'drive-reach') {
    if (state.inCar && Math.hypot(p.x - q.target.x, p.y - q.target.y) < q.target.r) completeQuest(q);
  } else if (q.type === 'collect') {
    for (const a of APPLES) {
      const key = a.x + ',' + a.y;
      if (!state.applesTaken.has(key) &&
          Math.hypot(state.player.x - a.x, state.player.y - a.y) < 46) {
        state.applesTaken.add(key);
        state.applesGot++;
        beep(880, 0.1, 'triangle');
        toast(`🍎 Apple picked! ${state.applesGot}/${q.need}`, 1200);
        renderQuestList();
      }
    }
    if (state.applesGot >= q.need) completeQuest(q);
  }
}

function tryMove(nx, ny, r) {
  if (!collides(world, nx, ny, r, world.trees)) return { x: nx, y: ny };
  if (!collides(world, nx, state.player.y, r, world.trees)) return { x: nx, y: state.player.y };
  if (!collides(world, state.player.x, ny, r, world.trees)) return { x: state.player.x, y: ny };
  return { x: state.player.x, y: state.player.y };
}

function update(dt) {
  state.time += dt;
  const run = keys['shift'] ? 1.6 : 1;
  // On foot.
  if (!state.inCar) {
    let dx = 0, dy = 0;
    if (keys['arrowup'] || keys['w']) dy -= 1;
    if (keys['arrowdown'] || keys['s']) dy += 1;
    if (keys['arrowleft'] || keys['a']) dx -= 1;
    if (keys['arrowright'] || keys['d']) dx += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      const speed = 230 * run;
      state.player.face = Math.atan2(dy, dx);
      const moved = tryMove(state.player.x + (dx / len) * speed * dt,
        state.player.y + (dy / len) * speed * dt, 16);
      state.player.x = moved.x; state.player.y = moved.y;
    }
  } else {
    // Driving: W/S accelerate & brake, A/D steer; faster on roads, slower on grass.
    const car = state.car;
    const road = onRoad(car.x, car.y);
    const maxSpeed = road ? 540 : 260;
    if (keys['arrowup'] || keys['w']) car.speed += 620 * dt;
    if (keys['arrowdown'] || keys['s']) car.speed -= 620 * dt;
    if (!keys['arrowup'] && !keys['w'] && !keys['arrowdown'] && !keys['s']) {
      car.speed -= car.speed * 1.6 * dt;
    }
    car.speed = Math.max(-160, Math.min(maxSpeed, car.speed));
    const steer = (keys['arrowleft'] || keys['a'] ? -1 : 0) + (keys['arrowright'] || keys['d'] ? 1 : 0);
    if (Math.abs(car.speed) > 12) car.angle += steer * 2.4 * dt * Math.sign(car.speed);
    const nx = car.x + Math.cos(car.angle) * car.speed * dt;
    const ny = car.y + Math.sin(car.angle) * car.speed * dt;
    if (!collides(world, nx, ny, 26, world.trees) && !inWater(nx, ny)) {
      car.x = Math.max(30, Math.min(WORLD_W - 30, nx));
      car.y = Math.max(30, Math.min(WORLD_H - 30, ny));
    } else {
      car.speed *= -0.25; // bump: bounce back a little
      beep(140, 0.08, 'square', 0.05);
    }
    if (state.honkUntil > state.time) { /* horn: visual ring below */ }
  }
  // Particles.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  checkQuests();
  updateHud();
}

function updateHud() {
  const q = state.currentQuest;
  if (state.done) {
    statusText.textContent = '🎉 All tasks complete!';
    objectiveText.textContent = 'Explore freely — press R to restart.';
  } else if (q) {
    const p = state.inCar ? state.car : state.player;
    const dist = Math.round(Math.hypot(p.x - q.target.x, p.y - q.target.y));
    statusText.textContent = state.inCar
      ? `🚗 Driving — ${Math.round(Math.abs(state.car.speed) * 0.12)} km/h`
      : '🚶 On foot';
    objectiveText.textContent = `➡️ ${q.desc} (${dist}m away)${questProgressText(q)}`;
  }
}

function draw() {
  const p = state.inCar ? state.car : state.player;
  const vw = canvas.width, vh = canvas.height;
  const camX = Math.max(0, Math.min(WORLD_W - vw, p.x - vw / 2));
  const camY = Math.max(0, Math.min(WORLD_H - vh, p.y - vh / 2));
  ctx.save();
  ctx.translate(-camX, -camY);
  drawWorld(ctx, world, { x0: camX, y0: camY, x1: camX + vw, y1: camY + vh }, state);
  // Parked car marker when on foot.
  if (!state.inCar) {
    drawCarAt(ctx, state.car);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
    ctx.strokeText('🚗 your car — press E nearby', state.car.x, state.car.y - 44);
    ctx.fillText('🚗 your car — press E nearby', state.car.x, state.car.y - 44);
    ctx.textAlign = 'left'; ctx.lineWidth = 1;
  }
  drawPlayer(ctx, state);
  // Confetti.
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 4, pt.y - 4, 8, 8);
  }
  // Horn ring.
  if (state.inCar && state.honkUntil > state.time) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(state.car.x, state.car.y, 60 + (state.honkUntil - state.time) * 120, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.restore();
  // Minimap (screen space, below the quest panel).
  ctx.save();
  ctx.translate(canvas.width - 216, 208);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
  drawMinimap(ctx, world, state, 200, 145);
  ctx.strokeRect(0, 0, 200, 145);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
  ctx.fillText('🗺️ Valley map', 6, 16);
  ctx.restore();
}

function drawCarAt(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath(); ctx.roundRect(-32, -20, 68, 40, 10); ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.fillRect(-6, -16, 22, 32);
  ctx.restore();
}

function toggleCar() {
  if (!state.inCar) {
    if (Math.hypot(state.player.x - state.car.x, state.player.y - state.car.y) < 90) {
      state.inCar = true;
      state.car.speed = 0;
      beep(330, 0.12, 'triangle');
      toast('🚗 You are driving! WASD to drive, E to get out.');
    } else {
      toast('Walk up to the red car first (near the Garage).', 1800);
    }
  } else {
    state.inCar = false;
    state.car.speed = 0;
    state.player.x = state.car.x + Math.cos(state.car.angle + Math.PI / 2) * 46;
    state.player.y = state.car.y + Math.sin(state.car.angle + Math.PI / 2) * 46;
    state.player.x = Math.max(30, Math.min(WORLD_W - 30, state.player.x));
    state.player.y = Math.max(30, Math.min(WORLD_H - 30, state.player.y));
    toast('🚶 You got out of the car.');
  }
  updateHud();
}

function reset() {
  state.player.x = SPAWN.x; state.player.y = SPAWN.y; state.player.face = 0;
  state.car.x = CAR_START.x; state.car.y = CAR_START.y; state.car.angle = 0; state.car.speed = 0;
  state.inCar = false;
  state.applesTaken.clear(); state.applesGot = 0;
  state.questIndex = 0; state.done = false; state.particles = [];
  bannerEl.style.display = 'none';
  renderQuestList();
  updateHud();
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'e' && !e.repeat) toggleCar();
  if (k === 'r' && !e.repeat) reset();
  if (k === 's' && !e.repeat && !state.inCar) { /* 's' is also walk-down; sound toggle is on 'm' */ }
  if (k === 'm' && !e.repeat) { state.sound = !state.sound; toast(state.sound ? '🔊 Sound on' : '🔇 Sound off', 1200); }
  if (k === ' ' && !e.repeat) {
    if (state.inCar) { state.honkUntil = state.time + 0.6; beep(220, 0.35, 'square', 0.1); }
  }
  keys[k] = true;
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('click', () => canvas.focus());

// ---- screenshot poses: ?shot=start|drive|landmark|complete (seed=1) ----
function applyShot() {
  if (shot === 'drive') {
    state.inCar = true;
    state.car.x = 1800; state.car.y = 1450; state.car.angle = 0; state.car.speed = 0;
    state.player.x = 1800; state.player.y = 1450;
  } else if (shot === 'landmark') {
    state.player.x = 3030; state.player.y = 870; state.player.face = -0.5;
    state.questIndex = 1; // beacon quest active, arrow points to the lighthouse
  } else if (shot === 'complete') {
    state.questIndex = QUESTS.length;
    state.done = true;
    state.applesGot = 5;
    state.inCar = true;
    state.car.x = 1800; state.car.y = 1500; state.car.angle = -0.4;
    state.player.x = 1800; state.player.y = 1500;
    bannerEl.innerHTML = '🎉 Harvest route complete!<br><small>You walked, drove and explored the whole valley.</small>';
    bannerEl.style.display = 'block';
    spawnConfetti();
  }
  // 'start' (default): spawn by the Garage, first quest active.
}

applyShot();
renderQuestList();
updateHud();

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Expose a tiny hook for automated play-testing.
window.__valley = { state, QUESTS, reset, toggleCar, checkQuests };
