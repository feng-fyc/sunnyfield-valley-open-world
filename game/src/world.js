// Sunnyfield Valley — world data. All original: a fictional farming valley
// with a town, a farm, an orchard, a windmill, a lighthouse and a lake.
// Deterministic: the same seed always builds the same valley.

export const WORLD_W = 3600;
export const WORLD_H = 2600;

export const ROADS_H = [650, 1500, 2200]; // horizontal road centre-lines (y)
export const ROADS_V = [600, 1800, 3000]; // vertical road centre-lines (x)
export const ROAD_W = 92;

export const RIVER = { x0: 2450, x1: 2590 }; // river band; crossed only by the bridge on road y=1500
export const BRIDGE = { x0: 2430, x1: 2610, y0: 1450, y1: 1550 };

export const LAKE = { x: 420, y: 2150, rx: 300, ry: 190 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LANDMARKS = [
  { id: 'town',    name: 'Town Hall',   x: 600,  y: 560,  color: '#c0392b', kind: 'building', w: 150, h: 110 },
  { id: 'garage',  name: 'Garage',      x: 760,  y: 800,  color: '#7f8c8d', kind: 'building', w: 110, h: 80 },
  { id: 'farm',    name: 'Sunny Farm',  x: 950,  y: 2200, color: '#a0522d', kind: 'building', w: 170, h: 120 },
  { id: 'orchard', name: 'Apple Orchard', x: 1450, y: 1980, color: '#27ae60', kind: 'orchard' },
  { id: 'market',  name: 'Market Square', x: 1800, y: 1500, color: '#e67e22', kind: 'plaza', r: 130 },
  { id: 'windmill',name: 'Old Windmill', x: 3150, y: 800,  color: '#ecf0f1', kind: 'windmill' },
  { id: 'lighthouse', name: 'Beacon Lighthouse', x: 3250, y: 320, color: '#e74c3c', kind: 'lighthouse' },
  { id: 'pier',    name: 'Lake Pier',   x: 430,  y: 2050, color: '#8e6b3a', kind: 'pier' },
];

export const FIELDS = [
  { x: 700, y: 1900, w: 420, h: 220, crop: 'wheat' },
  { x: 1150, y: 1900, w: 380, h: 220, crop: 'wheat' },
  { x: 700, y: 2350, w: 420, h: 160, crop: 'pumpkin' },
  { x: 2000, y: 1800, w: 360, h: 220, crop: 'wheat' },
];

// Orchard apple spots (collectable, respawn on restart only).
export const APPLES = [
  { x: 1330, y: 1900 }, { x: 1420, y: 1950 }, { x: 1520, y: 1890 },
  { x: 1380, y: 2050 }, { x: 1490, y: 2070 }, { x: 1560, y: 2000 },
];

export const SPAWN = { x: 480, y: 980 };
export const CAR_START = { x: 860, y: 940, angle: 0 };

export const QUESTS = [
  { id: 'seeds', title: '1. Deliver seed bags to Sunny Farm', desc: 'Walk or drive south to the farm.',
    type: 'reach', target: { x: 950, y: 2200, r: 150 } },
  { id: 'beacon', title: '2. Light the Beacon Lighthouse', desc: 'Cross the bridge, head north-east to the lighthouse.',
    type: 'reach', target: { x: 3250, y: 320, r: 150 } },
  { id: 'apples', title: '3. Pick 5 apples in the Orchard', desc: 'Walk over the red apples in the orchard.',
    type: 'collect', target: { x: 1450, y: 1980, r: 260 }, need: 5 },
  { id: 'market', title: '4. Drive the harvest to Market Square', desc: 'Get in the car and drive to the market.',
    type: 'drive-reach', target: { x: 1800, y: 1500, r: 160 } },
];

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function buildWorld(seed = 1) {
  const rnd = mulberry32(seed);
  // Grass texture patches.
  const patches = [];
  for (let i = 0; i < 260; i++) {
    patches.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, r: 20 + rnd() * 70,
      shade: rnd() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)' });
  }
  // Trees, kept off roads, river, lake, buildings, fields and quest spots.
  const trees = [];
  const blocked = (x, y) => {
    if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) return true;
    for (const ry of ROADS_H) if (Math.abs(y - ry) < ROAD_W / 2 + 26) return true;
    for (const rx of ROADS_V) if (Math.abs(x - rx) < ROAD_W / 2 + 26) return true;
    if (x > RIVER.x0 - 20 && x < RIVER.x1 + 20) return true;
    const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
    if (dx * dx + dy * dy < 1.15) return true;
    for (const f of FIELDS) if (rectsOverlap(x - 20, y - 20, 40, 40, f.x, f.y, f.w, f.h)) return true;
    for (const lm of LANDMARKS) {
      if (lm.kind === 'building' && rectsOverlap(x - 20, y - 20, 40, 40, lm.x - lm.w / 2 - 30, lm.y - lm.h / 2 - 30, lm.w + 60, lm.h + 60)) return true;
      if (lm.kind !== 'building' && Math.hypot(x - lm.x, y - lm.y) < 190) return true;
    }
    if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < 120) return true;
    if (Math.hypot(x - CAR_START.x, y - CAR_START.y) < 120) return true;
    return false;
  };
  let guard = 0;
  while (trees.length < 190 && guard++ < 4000) {
    const x = 60 + rnd() * (WORLD_W - 120), y = 60 + rnd() * (WORLD_H - 120);
    if (!blocked(x, y)) trees.push({ x, y, r: 16 + rnd() * 12, hue: 95 + rnd() * 40 });
  }
  return { patches, trees };
}

// ---- collision ----
export function onRoad(x, y) {
  for (const ry of ROADS_H) if (Math.abs(y - ry) < ROAD_W / 2) return true;
  for (const rx of ROADS_V) if (Math.abs(x - rx) < ROAD_W / 2) return true;
  return false;
}

export function inWater(x, y) {
  if (x > RIVER.x0 && x < RIVER.x1) {
    if (x > BRIDGE.x0 && x < BRIDGE.x1 && y > BRIDGE.y0 && y < BRIDGE.y1) return false;
    return true;
  }
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
}

function hitsBuilding(x, y, r) {
  for (const lm of LANDMARKS) {
    if (lm.kind !== 'building') continue;
    if (x + r > lm.x - lm.w / 2 && x - r < lm.x + lm.w / 2 &&
        y + r > lm.y - lm.h / 2 && y - r < lm.y + lm.h / 2) return true;
  }
  return false;
}

export function collides(world, x, y, r, trees) {
  if (x < r || y < r || x > WORLD_W - r || y > WORLD_H - r) return true;
  if (inWater(x, y)) return true;
  if (hitsBuilding(x, y, r)) return true;
  for (const t of trees) {
    if (Math.hypot(x - t.x, y - t.y) < r + t.r * 0.55) return true;
  }
  return false;
}
