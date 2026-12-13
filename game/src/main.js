// Dawnlight Angler — a complete fishing day in one canvas.
// Cast with aim + charged power, read the bobber, strike on the bite, then fight the fish
// on a tension meter. Four spots, sixteen species, rods and baits to buy, daily quests,
// a catch log that totals what the day was worth, and progress saved in localStorage.
import { SPOTS, SPECIES, RODS, BAITS, QUESTS, speciesAtSpot, rarityOf } from './catalog.js';
import { drawFish, drawAngler, drawDock, drawTree, drawReeds, drawWaterPlants, roundRect, panel } from './art.js';
import { sfx, setMuted, isMuted, updateAmbience, unlockAudio } from './audio.js';

const W = 1280;
const H = 720;
const WATER_Y = 408;
const DOCK_X = 56;
const DOCK_Y = 402;
const ANGLER_X = 238;
const SAVE_KEY = 'dawnlight-angler-v1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W;
canvas.height = H;

// Seeded RNG so screenshot scenes (?shot=...) always stage the same frame.
let seed = 1234567;
function rand() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
function randRange(a, b) { return a + rand() * (b - a); }
function pick(list) { return list[Math.floor(rand() * list.length)]; }

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
if (params.get('seed')) seed = Number(params.get('seed')) * 7919 + 13;

function freshSave() {
  return {
    coins: 120, rod: 'bamboo', bait: 'worm',
    ownedRods: ['bamboo'], ownedBaits: ['worm'], unlockedSpots: ['willow'],
    spot: 'willow', day: 1, totalCaught: 0, bestKg: 0, seenSpecies: [],
    log: [], questsDone: [],
  };
}
function loadSave() {
  if (SHOT) return freshSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...freshSave(), ...JSON.parse(raw) };
  } catch { /* private mode: play unsaved */ }
  return freshSave();
}
const save = loadSave();
function persist() {
  if (SHOT) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

const game = {
  t: 0,
  phase: 'idle', // idle | charging | casting | waiting | bite | fight | catch | message
  panel: null, // null | shop | log | quests | spots | help | dayend
  angle: -0.72,
  power: 0,
  powerDir: 1,
  bobber: null,
  castDist: 0,
  biteTimer: 0,
  nibbleTimer: 0,
  biteWindow: 0,
  fish: null, // {species, kg, value, dist, tension, stamina, runTimer, x, y, leap}
  lastCatch: null,
  message: '',
  messageTimer: 0,
  clock: 6 * 60 + 12, // minutes into the day
  today: [], // catches today: {name, kg, value, rarity, spot, time}
  todayEarned: 0,
  questProgress: {},
  reeling: false,
  reelTickTimer: 0,
  particles: [],
  ripples: [],
  floaters: [],
  swimmers: [],
  buttons: [],
  mouse: { x: 0, y: 0, down: false },
  keys: {},
  started: false,
};

function spot() { return SPOTS.find((s) => s.id === save.spot) || SPOTS[0]; }
function rod() { return RODS.find((r) => r.id === save.rod) || RODS[0]; }
function bait() { return BAITS.find((b) => b.id === save.bait) || BAITS[0]; }
function luck() { return rod().luck + bait().luck; }
function isNight() { return save.spot === 'moonlit' || game.clock > 19 * 60; }
function clockLabel() {
  const h = Math.floor(game.clock / 60) % 24;
  const m = Math.floor(game.clock % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function say(text) {
  game.message = text;
  game.messageTimer = 3.2;
  if (statusEl) statusEl.textContent = text;
}

function spawnSwimmers() {
  const pool = speciesAtSpot(save.spot);
  game.swimmers = [];
  for (let i = 0; i < 10; i += 1) {
    game.swimmers.push({
      species: pool[i % pool.length],
      x: randRange(420, 1240),
      y: randRange(WATER_Y + 46, H - 56),
      dir: rand() < 0.5 ? -1 : 1,
      speed: randRange(14, 38),
      len: randRange(44, 92),
      phase: randRange(0, 6.28),
    });
  }
}
spawnSwimmers();

// ---------- casting, bite, fight ----------

function startCharge() {
  if (game.phase !== 'idle' || game.panel) return;
  game.phase = 'charging';
  game.power = 0;
  game.powerDir = 1;
  unlockAudio();
}
function releaseCast() {
  if (game.phase !== 'charging') return;
  const power = game.power / 100;
  const reach = 300 + power * 640 * (0.85 + rod().power * 0.15);
  const targetX = Math.min(1230, ANGLER_X + 120 + reach * Math.cos(-game.angle - 0.35));
  game.castDist = Math.round((targetX - ANGLER_X) / 34 * 10) / 10;
  game.bobber = {
    x: ANGLER_X + 150, y: DOCK_Y - 190,
    sx: ANGLER_X + 150, sy: DOCK_Y - 190,
    tx: targetX, ty: WATER_Y + 6, t: 0, dur: 0.55 + power * 0.5,
  };
  game.phase = 'casting';
  sfx.cast();
}
function landBobber() {
  game.phase = 'waiting';
  game.biteTimer = randRange(1.6, 4.6) / (spot().biteRate * (1 + luck()));
  game.nibbleTimer = randRange(0.5, 1.1);
  splash(game.bobber.x, WATER_Y + 4, 14);
  ripple(game.bobber.x);
  sfx.splash();
  say(`Cast ${game.castDist} m into ${spot().name}. Watch the bobber…`);
}
function triggerBite() {
  game.phase = 'bite';
  game.biteWindow = 0.85 + rod().power * 0.22;
  splash(game.bobber.x, WATER_Y + 2, 22);
  ripple(game.bobber.x);
  sfx.bite();
  say('BITE! Strike now — SPACE or click!');
}
function rollSpecies() {
  const pool = speciesAtSpot(save.spot);
  const farBonus = Math.max(0, (game.castDist - 14) / 60);
  const weights = pool.map((s) => {
    const base = [46, 26, 13, 5, 1.6][s.rarity];
    return base * (1 + luck() * s.rarity * 2.2 + farBonus * s.rarity);
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (let i = 0; i < pool.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[0];
}
function strike() {
  if (game.phase === 'bite') {
    const species = rollSpecies();
    const kg = Math.round(randRange(species.kg[0], species.kg[1]) * 10) / 10;
    const value = Math.max(3, Math.round(species.base * rarityOf(species).priceMul * (0.55 + kg / species.kg[1])));
    game.fish = {
      species, kg, value,
      dist: Math.max(7, game.castDist),
      tension: 42, stamina: 55 + kg * 9 * rarityOf(species).fight,
      runTimer: randRange(1.2, 2.4), running: 0,
      x: game.bobber.x, y: WATER_Y + 34, leap: 0, snapTimer: 0, slackTimer: 0,
    };
    game.phase = 'fight';
    splash(game.bobber.x, WATER_Y + 2, 30);
    sfx.strike();
    say(`Hooked something ${rarityOf(species).label.toLowerCase()}! Hold to reel — keep tension in the green.`);
  } else if (game.phase === 'waiting') {
    game.phase = 'idle';
    game.bobber = null;
    say('Too soon — you pulled the bait away. Cast again.');
    sfx.splash();
  }
}
function landFish() {
  const f = game.fish;
  const entry = {
    name: f.species.name, kg: f.kg, value: f.value,
    rarity: f.species.rarity, spot: spot().name, time: clockLabel(),
    speciesId: f.species.id,
  };
  game.lastCatch = { ...entry, species: f.species, isNew: !save.seenSpecies.includes(f.species.id) };
  game.today.push(entry);
  game.todayEarned += f.value;
  save.coins += f.value;
  save.totalCaught += 1;
  save.bestKg = Math.max(save.bestKg, f.kg);
  if (!save.seenSpecies.includes(f.species.id)) save.seenSpecies.push(f.species.id);
  save.log.unshift({ ...entry, day: save.day });
  save.log = save.log.slice(0, 60);
  game.clock += 18;
  updateQuests(entry);
  game.phase = 'catch';
  game.fish = null;
  game.bobber = null;
  sparkle(ANGLER_X + 300, WATER_Y - 120);
  sfx.catchJingle(f.species.rarity);
  sfx.coin();
  say(`Caught a ${f.species.name}! ${f.kg} kg · +${f.value} coins.`);
  persist();
}
function loseFish(reason) {
  game.phase = 'idle';
  game.fish = null;
  game.bobber = null;
  say(reason);
  sfx.snap();
}

function questValue(q) {
  if (q.kind === 'count') return game.today.length;
  if (q.kind === 'rare') return game.today.some((c) => c.rarity >= 2) ? 1 : 0;
  if (q.kind === 'heavy') return game.today.some((c) => c.kg > 4) ? 1 : 0;
  if (q.kind === 'earn') return game.todayEarned;
  if (q.kind === 'spots') return new Set(game.today.map((c) => c.spot)).size;
  return 0;
}
function updateQuests() {
  for (const q of QUESTS) {
    const key = `${save.day}:${q.id}`;
    if (!save.questsDone.includes(key) && questValue(q) >= q.target) {
      save.questsDone.push(key);
      save.coins += q.reward;
      floater(W - 330, 150, `Quest done: ${q.name}  +${q.reward}`, '#ffd76a');
      sfx.quest();
    }
  }
}

// ---------- particles ----------

function splash(x, y, n) {
  for (let i = 0; i < n; i += 1) {
    game.particles.push({
      x, y, vx: randRange(-90, 90), vy: randRange(-190, -40),
      life: randRange(0.35, 0.8), max: 0.8, size: randRange(1.6, 4.2), color: 'rgba(230,248,255,0.9)',
    });
  }
}
function sparkle(x, y) {
  for (let i = 0; i < 26; i += 1) {
    game.particles.push({
      x: x + randRange(-90, 90), y: y + randRange(-50, 50),
      vx: randRange(-24, 24), vy: randRange(-46, -8),
      life: randRange(0.6, 1.3), max: 1.3, size: randRange(2, 4.6), color: '#ffd76a',
    });
  }
}
function ripple(x) {
  game.ripples.push({ x, y: WATER_Y + 7, r: 6, life: 1 });
}
function floater(x, y, text, color) {
  game.floaters.push({ x, y, text, color, life: 2.6 });
}

// ---------- update ----------

function update(dt) {
  game.t += dt;
  if (!SHOT) game.clock += dt * 0.55;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  updateAmbience(dt, isNight());

  if (game.keys.ArrowLeft || game.keys.KeyA) game.angle = Math.max(-1.25, game.angle - dt * 0.9);
  if (game.keys.ArrowRight || game.keys.KeyD) game.angle = Math.min(-0.22, game.angle + dt * 0.9);

  if (game.phase === 'charging') {
    game.power += game.powerDir * dt * 95;
    if (game.power >= 100) { game.power = 100; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  } else if (game.phase === 'casting' && game.bobber) {
    const b = game.bobber;
    b.t += dt / b.dur;
    const k = Math.min(1, b.t);
    b.x = b.sx + (b.tx - b.sx) * k;
    b.y = b.sy + (b.ty - b.sy) * k - Math.sin(k * Math.PI) * 150;
    if (k >= 1) landBobber();
  } else if (game.phase === 'waiting') {
    game.biteTimer -= dt;
    game.nibbleTimer -= dt;
    if (game.nibbleTimer <= 0 && game.biteTimer > 0.4) {
      game.nibbleTimer = randRange(0.7, 1.6);
      ripple(game.bobber.x + randRange(-16, 16));
      sfx.nibble();
    }
    if (game.biteTimer <= 0) triggerBite();
  } else if (game.phase === 'bite') {
    game.biteWindow -= dt;
    if (game.biteWindow <= 0) {
      game.phase = 'idle';
      game.bobber = null;
      say('It spat the hook and vanished. Cast again.');
      sfx.splash();
    }
  } else if (game.phase === 'fight' && game.fish) {
    updateFight(dt);
  }

  for (const s of game.swimmers) {
    s.x += s.dir * s.speed * dt;
    s.y += Math.sin(game.t * 1.4 + s.phase) * 7 * dt;
    if (s.x > 1300) { s.x = 1300; s.dir = -1; }
    if (s.x < 330) { s.x = 330; s.dir = 1; }
    if (rand() < dt * 0.02) s.dir *= -1;
  }
  game.particles = game.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
    return p.life > 0;
  });
  game.ripples = game.ripples.filter((r) => {
    r.life -= dt * 0.55;
    r.r += dt * 62;
    return r.life > 0;
  });
  game.floaters = game.floaters.filter((f) => {
    f.life -= dt;
    f.y -= dt * 22;
    return f.life > 0;
  });
  if (rand() < dt * 0.7) ripple(randRange(430, 1220));

  if (!SHOT && game.clock >= 20 * 60 && game.phase === 'idle' && !game.panel) {
    game.panel = 'dayend';
  }
}

function updateFight(dt) {
  const f = game.fish;
  const fight = rarityOf(f.species).fight;
  f.runTimer -= dt;
  if (f.runTimer <= 0 && f.running <= 0) {
    f.running = randRange(0.7, 1.4);
    f.runTimer = randRange(1.6, 3.2) / fight;
    if (rand() < 0.4) { f.leap = 1; splash(f.x, WATER_Y + 2, 26); sfx.splash(true); }
  }
  if (f.running > 0) f.running -= dt;
  if (f.leap > 0) f.leap = Math.max(0, f.leap - dt * 1.5);

  const pull = (f.running > 0 ? 2.6 : 0.55) * fight * (0.5 + f.stamina / 120);
  if (game.reeling) {
    f.dist -= dt * 2.5 * rod().power * (f.running > 0 ? 0.35 : 1);
    f.tension += dt * (f.running > 0 ? 46 : 26) * fight;
    f.stamina -= dt * (f.running > 0 ? 3 : 8);
    game.reelTickTimer -= dt;
    if (game.reelTickTimer <= 0) { game.reelTickTimer = 0.07; sfx.reelTick(); }
  } else {
    f.tension -= dt * 34;
    f.dist += dt * pull * 0.55;
    f.stamina -= dt * 1.2;
  }
  if (f.running > 0 && !game.reeling) f.dist += dt * pull * 0.5;
  f.tension = Math.max(0, Math.min(112, f.tension));
  f.dist = Math.max(2.1, Math.min(30, f.dist));
  f.stamina = Math.max(0, f.stamina);

  if (f.tension >= 100) {
    f.snapTimer += dt;
    if (rand() < dt * 6) sfx.strain();
    if (f.snapTimer > 0.75) { loseFish('SNAP! The line parted at full tension. Ease off when it runs.'); return; }
  } else f.snapTimer = Math.max(0, f.snapTimer - dt * 2);
  if (f.tension <= 4 && f.dist > 6) {
    f.slackTimer += dt;
    if (f.slackTimer > 2.6) { loseFish('Too much slack — it shook the hook free.'); return; }
  } else f.slackTimer = 0;
  if (f.dist >= 29.5) { loseFish('It ran to the far reeds and was gone.'); return; }

  const targetX = ANGLER_X + 130 + f.dist * 34;
  f.x += (Math.min(1220, targetX) - f.x) * Math.min(1, dt * 3);
  const depth = WATER_Y + 40 + Math.min(120, f.dist * 4);
  f.y += (depth - f.y) * Math.min(1, dt * 2.4);
  if (f.leap > 0) f.y = WATER_Y - Math.sin(f.leap * Math.PI) * 92 + 8;

  if (f.dist <= 2.15) landFish();
}

// ---------- rendering ----------

function text(str, x, y, size, color = '#f4ead2', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function shadowText(str, x, y, size, color = '#fff7e0', align = 'left', weight = 800) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,25,35,0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  text(str, x, y, size, color, align, weight);
  ctx.restore();
}
function button(x, y, w, h, label, action, opts = {}) {
  const hover = game.mouse.x >= x && game.mouse.x <= x + w && game.mouse.y >= y && game.mouse.y <= y + h;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = opts.fill || (hover ? 'rgba(255,183,77,0.95)' : 'rgba(24,52,66,0.92)');
  ctx.fill();
  ctx.strokeStyle = opts.stroke || 'rgba(255,214,150,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 15, opts.color || (hover && !opts.fill ? '#21303a' : '#f7ecd2'), 'center', 800);
  game.buttons.push({ x, y, w, h, action });
}

function drawSkyAndShore() {
  const s = spot();
  const night = isNight();
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, s.sky[2]);
  sky.addColorStop(0.55, s.sky[1]);
  sky.addColorStop(1, s.sky[0]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // sun / moon with halo
  const sx = night ? 1060 : 1010;
  const sy = night ? 104 : 128;
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
  halo.addColorStop(0, night ? 'rgba(240,244,255,0.5)' : 'rgba(255,236,180,0.75)');
  halo.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 200, sy - 200, 400, 400);
  ctx.fillStyle = s.sun;
  ctx.beginPath(); ctx.arc(sx, sy, night ? 34 : 44, 0, Math.PI * 2); ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(180,195,220,0.5)';
    for (const [cx, cy, r] of [[-12, -6, 7], [10, 10, 5], [14, -14, 4]]) {
      ctx.beginPath(); ctx.arc(sx + cx, sy + cy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i += 1) {
      const px = (i * 173) % W;
      const py = (i * 97) % 260;
      ctx.globalAlpha = 0.35 + ((i * 31) % 10) / 16;
      ctx.fillRect(px, py, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }

  // clouds drifting
  ctx.fillStyle = night ? 'rgba(40,58,96,0.55)' : 'rgba(255,250,240,0.75)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 330 + game.t * (6 + i * 2)) % (W + 320)) - 160;
    const cy = 58 + i * 34;
    for (const [ox, oy, r] of [[0, 0, 42], [40, 6, 32], [-42, 8, 30], [8, -14, 30]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * 1.5, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // birds
  if (!night) {
    ctx.strokeStyle = 'rgba(40,60,70,0.7)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i += 1) {
      const bx = 620 + i * 90 + Math.sin(game.t * 0.7 + i) * 14;
      const by = 92 + i * 22 + Math.cos(game.t * 1.1 + i * 2) * 6;
      const flap = Math.sin(game.t * 7 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap);
      ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
  }

  // layered hills
  for (const [base, amp, alpha] of [[330, 46, 0.45], [368, 34, 0.7]]) {
    ctx.fillStyle = s.hill;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 40) {
      ctx.lineTo(x, base - Math.abs(Math.sin(x * 0.006 + base)) * amp - Math.sin(x * 0.02) * 8);
    }
    ctx.lineTo(W, WATER_Y);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (save.spot === 'falls') drawWaterfall();
  // far shore trees
  drawTree(ctx, 470, WATER_Y - 6, 0.72, s.tree, game.t, save.spot === 'willow');
  drawTree(ctx, 640, WATER_Y - 2, 0.55, s.tree, game.t);
  drawTree(ctx, 1150, WATER_Y - 4, 0.85, s.tree, game.t, save.spot === 'willow');
  drawTree(ctx, 90, WATER_Y - 2, 1.05, s.tree, game.t, save.spot === 'willow');
  if (save.spot === 'mangrove') {
    ctx.strokeStyle = '#4c3a28';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const rx of [520, 760, 1010]) {
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(rx, WATER_Y - 66);
        ctx.quadraticCurveTo(rx + i * 16, WATER_Y - 26, rx + i * 30, WATER_Y + 16);
        ctx.stroke();
      }
    }
  }
  drawReeds(ctx, 372, WATER_Y + 14, 7, game.t, night ? '#2c4a3e' : '#4a7d4f');
  drawReeds(ctx, 1186, WATER_Y + 16, 8, game.t, night ? '#2c4a3e' : '#4a7d4f');
}

function drawWaterfall() {
  const x = 862;
  ctx.save();
  ctx.fillStyle = '#7d94a2';
  ctx.beginPath();
  ctx.moveTo(x - 92, WATER_Y);
  ctx.lineTo(x - 58, 168);
  ctx.lineTo(x + 66, 168);
  ctx.lineTo(x + 104, WATER_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x - 58, 168); ctx.lineTo(x - 20, 168); ctx.lineTo(x - 44, WATER_Y); ctx.lineTo(x - 92, WATER_Y);
  ctx.closePath(); ctx.fill();
  const fall = ctx.createLinearGradient(0, 168, 0, WATER_Y);
  fall.addColorStop(0, 'rgba(230,248,255,0.95)');
  fall.addColorStop(1, 'rgba(170,225,250,0.75)');
  ctx.fillStyle = fall;
  ctx.fillRect(x - 34, 168, 68, WATER_Y - 168);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    const fx = x - 26 + i * 11;
    const off = (game.t * 260 + i * 47) % 90;
    ctx.beginPath();
    ctx.moveTo(fx, 176 + off);
    ctx.lineTo(fx, 226 + off);
    ctx.stroke();
  }
  // spray + rainbow arc
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x - 44 + i * 15, WATER_Y - 4 - Math.sin(game.t * 3 + i) * 4, 20, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const bands = ['rgba(255,90,90,0.35)', 'rgba(255,190,80,0.35)', 'rgba(120,220,140,0.32)', 'rgba(90,160,255,0.32)'];
  bands.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(x, WATER_Y + 6, 128 - i * 8, Math.PI * 1.08, Math.PI * 1.62);
    ctx.stroke();
  });
  ctx.restore();
}

function drawWater() {
  const s = spot();
  const night = isNight();
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, s.water[0]);
  grad.addColorStop(1, s.water[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // sun glitter path
  ctx.save();
  ctx.globalAlpha = night ? 0.16 : 0.28;
  ctx.fillStyle = night ? '#dfe9ff' : '#ffe9b0';
  for (let i = 0; i < 26; i += 1) {
    const gy = WATER_Y + 12 + i * 11;
    const gw = 26 + i * 7 + Math.sin(game.t * 2.4 + i * 1.9) * 18;
    const gx = (night ? 1060 : 1010) + Math.sin(i * 2.7 + game.t) * 16;
    ctx.fillRect(gx - gw / 2, gy, gw, 3);
  }
  ctx.restore();

  // light rays into the cutaway
  ctx.save();
  ctx.globalAlpha = night ? 0.05 : 0.1;
  ctx.fillStyle = '#fff6d8';
  for (let i = 0; i < 5; i += 1) {
    const rx = 480 + i * 170 + Math.sin(game.t * 0.5 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(rx, WATER_Y);
    ctx.lineTo(rx + 54, WATER_Y);
    ctx.lineTo(rx + 150, H);
    ctx.lineTo(rx + 40, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // lake bed: sand, rocks, plants
  ctx.fillStyle = night ? '#14344a' : '#8a7a52';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 60) ctx.lineTo(x, H - 26 - Math.sin(x * 0.011) * 12);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = night ? '#1d4258' : '#6e7d7a';
  for (const [rx, ry, rw] of [[430, 688, 64], [700, 700, 88], [980, 686, 58], [1160, 702, 76], [560, 706, 44]]) {
    ctx.beginPath(); ctx.ellipse(rx, ry, rw / 2, rw / 4.4, 0, Math.PI, 0); ctx.fill();
  }
  drawWaterPlants(ctx, 452, H - 30, game.t);
  drawWaterPlants(ctx, 830, H - 34, game.t + 2);
  drawWaterPlants(ctx, 1120, H - 28, game.t + 4);
  // lily pads
  if (save.spot === 'willow' || save.spot === 'mangrove') {
    for (const [lx, ly, lr] of [[560, 424, 30], [640, 436, 22], [1090, 428, 26]]) {
      ctx.fillStyle = night ? '#1f4a3c' : '#3e8d5a';
      ctx.beginPath(); ctx.ellipse(lx, ly + Math.sin(game.t * 1.6 + lx) * 2, lr, lr * 0.32, 0, 0.35, Math.PI * 2 - 0.35); ctx.lineTo(lx, ly); ctx.fill();
    }
    ctx.fillStyle = '#f2a7c3';
    ctx.beginPath(); ctx.ellipse(560, 416 + Math.sin(game.t * 1.6) * 2, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  }

  // ambient fish in the cutaway
  for (const sw of game.swimmers) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    drawFish(ctx, sw.x, sw.y + Math.sin(game.t * 2 + sw.phase) * 4, sw.len, sw.dir, sw.species, game.t + sw.phase, 0);
    ctx.restore();
  }
  // bubbles
  ctx.strokeStyle = 'rgba(230,248,255,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i += 1) {
    const bx = 420 + ((i * 211) % 800);
    const by = H - 40 - ((game.t * (14 + (i % 5) * 5) + i * 61) % 240);
    ctx.beginPath(); ctx.arc(bx + Math.sin(game.t * 2 + i) * 4, by, 2.4 + (i % 3), 0, Math.PI * 2); ctx.stroke();
  }

  // surface line + wavelets
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.035 + game.t * 2.6) * 2.6;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 22; i += 1) {
    const wx = 400 + ((i * 137 + game.t * 22) % 860);
    const wy = WATER_Y + 14 + (i % 5) * 13;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 26 + (i % 4) * 9, wy); ctx.stroke();
  }
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * r.life})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawLineAndBobber(rodTip) {
  const b = game.bobber;
  const f = game.fish;
  ctx.save();
  if (game.phase === 'idle' || game.phase === 'charging') {
    // lure dangling from the tip, aim arc preview while charging
    const sway = Math.sin(game.t * 2.2) * 7;
    const lx = rodTip.tipX + sway;
    const ly = rodTip.tipY + 74;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rodTip.tipX, rodTip.tipY);
    ctx.quadraticCurveTo(rodTip.tipX + sway * 0.4, rodTip.tipY + 40, lx, ly);
    ctx.stroke();
    drawBobber(lx, ly);
    if (game.phase === 'charging') {
      const power = game.power / 100;
      const reach = 300 + power * 640 * (0.85 + rod().power * 0.15);
      const tx = Math.min(1230, ANGLER_X + 120 + reach * Math.cos(-game.angle - 0.35));
      ctx.strokeStyle = 'rgba(255,214,120,0.85)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 9]);
      ctx.beginPath();
      for (let i = 0; i <= 24; i += 1) {
        const k = i / 24;
        const px = rodTip.tipX + (tx - rodTip.tipX) * k;
        const py = rodTip.tipY + (WATER_Y + 6 - rodTip.tipY) * k - Math.sin(k * Math.PI) * 150;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(tx, WATER_Y + 7, 26, 8, 0, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (b && (game.phase === 'casting' || game.phase === 'waiting' || game.phase === 'bite')) {
    const bobY = game.phase === 'casting' ? b.y : WATER_Y + 4 + Math.sin(game.t * 3.2) * 2.6 - (game.phase === 'bite' ? 7 : 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(rodTip.tipX, rodTip.tipY);
    const sag = game.phase === 'casting' ? 26 : 74;
    ctx.quadraticCurveTo((rodTip.tipX + b.x) / 2, Math.max(rodTip.tipY, bobY) + sag, b.x, bobY);
    ctx.stroke();
    if (game.phase !== 'casting') {
      // line continues under water to the bait, fish shadow circling
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.moveTo(b.x, bobY + 4); ctx.lineTo(b.x + 6, bobY + 52); ctx.stroke();
      ctx.fillStyle = '#e8b48c';
      ctx.beginPath(); ctx.ellipse(b.x + 7, bobY + 56, 5, 8, 0.4, 0, Math.PI * 2); ctx.fill();
      const pool = speciesAtSpot(save.spot);
      const circling = pool[Math.floor(game.t / 4) % pool.length];
      const cx = b.x + Math.cos(game.t * 0.9) * 74;
      drawFish(ctx, cx, WATER_Y + 66 + Math.sin(game.t * 1.7) * 9, 74, Math.cos(game.t * 0.9) > 0 ? -1 : 1, circling, game.t, 0.2);
    }
    drawBobber(b.x, bobY);
    if (game.phase === 'bite') {
      const pulse = 1 + Math.sin(game.t * 16) * 0.14;
      ctx.save();
      ctx.translate(b.x, bobY - 58);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#e4572e';
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
      text('!', 0, 1, 30, '#ffffff', 'center', 900);
      ctx.restore();
    }
  } else if (f && game.phase === 'fight') {
    // taut line from rod tip straight to the fish's mouth
    const mouthX = f.x - 46;
    const mouthY = f.y - 4;
    ctx.strokeStyle = f.tension > 82 ? 'rgba(255,120,90,0.95)' : 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rodTip.tipX, rodTip.tipY);
    ctx.quadraticCurveTo((rodTip.tipX + mouthX) / 2, (rodTip.tipY + mouthY) / 2 - 12, mouthX, mouthY);
    ctx.stroke();
    drawFish(ctx, f.x, f.y, 118 + f.kg * 4, -1, f.species, game.t, 1);
    if (f.leap > 0 || f.y < WATER_Y + 26) splashTrail(f.x, f.y);
  }
  ctx.restore();
}
function splashTrail(x, y) {
  if (rand() < 0.65) {
    game.particles.push({
      x: x + randRange(-46, 46), y: Math.max(y, WATER_Y),
      vx: randRange(-70, 70), vy: randRange(-170, -50),
      life: randRange(0.3, 0.7), max: 0.7, size: randRange(1.8, 4), color: 'rgba(235,250,255,0.95)',
    });
  }
}
function drawBobber(x, y) {
  ctx.save();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(x, y, 8.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath(); ctx.arc(x, y, 8.5, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,55,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, 8.5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#33414c';
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 17); ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x, y - 19, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHud() {
  // top bar
  panel(ctx, 14, 12, W - 28, 58, 'rgba(13,30,42,0.86)');
  shadowText('DAWNLIGHT ANGLER', 32, 42, 23, '#ffd98a');
  text(`${spot().name} · ${spot().weather}`, 292, 42, 14.5, '#cfe6de', 'left', 700);
  const stats = [
    [`Day ${save.day} · ${clockLabel()}`, '#f4ead2'],
    [`Coins ${save.coins}`, '#ffd76a'],
    [`Caught today ${game.today.length}`, '#a8e6b0'],
    [`Day's worth ${game.todayEarned} coins`, '#8fd0f2'],
  ];
  let x = 640;
  for (const [label, color] of stats) {
    text(label, x, 42, 15.5, color, 'left', 800);
    x += ctx.measureText(label).width + 24;
  }

  // right rail: today's log + next quest (always visible: the day's worth at a glance)
  const rx = W - 308;
  if (!game.panel) {
  panel(ctx, rx, 84, 294, 218, 'rgba(13,30,42,0.82)');
  text("CATCH LOG · TODAY", rx + 18, 108, 14, '#ffd98a', 'left', 900);
  text(`${game.today.length} fish · ${game.todayEarned}c`, rx + 276, 108, 14, '#a8e6b0', 'right', 800);
  const rows = game.today.slice(-5).reverse();
  if (rows.length === 0) text('No fish yet — the water is waiting.', rx + 18, 140, 14.5, '#b9cdc9', 'left', 600);
  rows.forEach((c, i) => {
    const y = 136 + i * 26;
    const sp = SPECIES.find((s) => s.id === c.speciesId) || SPECIES[0];
    drawFish(ctx, rx + 34, y, 44, 1, sp, game.t + i, 0);
    text(c.name, rx + 66, y - 1, 15, '#f7ecd2', 'left', 800);
    text(`${c.kg} kg`, rx + 196, y - 1, 13.5, '#b9cdc9', 'left', 700);
    text(`+${c.value}`, rx + 276, y - 1, 15, '#ffd76a', 'right', 900);
  });
  const nextQuest = QUESTS.find((q) => !save.questsDone.includes(`${save.day}:${q.id}`));
  if (nextQuest) {
    const y = 84 + 218 - 20;
    text(`Quest: ${nextQuest.goal}`, rx + 18, y, 13.5, '#8fd0f2', 'left', 700);
    text(`${Math.min(questValue(nextQuest), nextQuest.target)}/${nextQuest.target} · +${nextQuest.reward}`, rx + 276, y, 13.5, '#ffd76a', 'right', 800);
  }

  }
  // rod + bait chip, bottom-left above the dock
  panel(ctx, 14, H - 108, 398, 44, 'rgba(13,30,42,0.8)');
  text(`${rod().name}  ·  ${bait().name}`, 32, H - 86, 15.5, '#f4ead2', 'left', 800);
  text(`Species book ${save.seenSpecies.length}/${SPECIES.length}`, 396, H - 86, 13.5, '#b9cdc9', 'right', 700);

  // bottom hint bar
  panel(ctx, 14, H - 56, W - 28, 44, 'rgba(13,30,42,0.86)');
  const hints = {
    idle: 'Hold SPACE / mouse to charge a cast · A/D or ←/→ aim · 1–4 spots · S shop · L log · Q quests · H help',
    charging: 'Release to cast — farther water hides rarer fish!',
    casting: '…',
    waiting: 'Wait for the bobber to plunge… nibbles are not the bite.',
    bite: 'STRIKE! Press SPACE or click NOW!',
    fight: 'HOLD SPACE / mouse to reel · release when it runs · keep tension in the green!',
    catch: 'A fine catch! SPACE to cast again · S shop · L log',
  };
  text(hints[game.phase] || hints.idle, 34, H - 34, 16, game.phase === 'bite' ? '#ffb27d' : '#e8f0e4', 'left', 700);
  button(W - 392, H - 50, 82, 32, 'Shop  S', () => openPanel('shop'), { size: 14 });
  button(W - 302, H - 50, 82, 32, 'Log  L', () => openPanel('log'), { size: 14 });
  button(W - 212, H - 50, 96, 32, 'Quests  Q', () => openPanel('quests'), { size: 14 });
  button(W - 108, H - 50, 82, 32, isMuted() ? 'Muted M' : 'Sound M', () => toggleMute(), { size: 14 });

  if (game.messageTimer > 0 && game.message) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.messageTimer);
    panel(ctx, W / 2 - 340, 84, 680, 46, 'rgba(13,30,42,0.88)');
    text(game.message, W / 2, 108, 17.5, '#fff3d6', 'center', 800);
    ctx.restore();
  }
  for (const f of game.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life);
    shadowText(f.text, f.x, f.y, 19, f.color, 'center', 900);
    ctx.restore();
  }
}

function drawMeters() {
  if (game.phase === 'charging') {
    const x = ANGLER_X + 60;
    const y = 150;
    panel(ctx, x, y, 300, 64, 'rgba(13,30,42,0.88)');
    text('CAST POWER', x + 18, y + 20, 14, '#ffd98a', 'left', 900);
    text(`${Math.round(game.power)}%`, x + 282, y + 20, 16, '#ffffff', 'right', 900);
    roundRect(ctx, x + 18, y + 34, 264, 16, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
    const grad = ctx.createLinearGradient(x + 18, 0, x + 282, 0);
    grad.addColorStop(0, '#7fd08a'); grad.addColorStop(0.65, '#ffd76a'); grad.addColorStop(1, '#e4572e');
    roundRect(ctx, x + 18, y + 34, 264 * (game.power / 100), 16, 8);
    ctx.fillStyle = grad; ctx.fill();
  }
  if (game.phase === 'fight' && game.fish) {
    const f = game.fish;
    const x = 356;
    const y = 140;
    panel(ctx, x, y, 470, 108, 'rgba(13,30,42,0.9)');
    const r = rarityOf(f.species);
    drawFish(ctx, x + 52, y + 34, 72, 1, f.species, game.t, 0.7);
    text('Something is on the line!', x + 104, y + 26, 19, '#fff3d6', 'left', 900);
    text(`${r.label} silhouette · ${f.dist.toFixed(1)} m out · stamina ${Math.round(f.stamina)}`, x + 104, y + 50, 14.5, r.color, 'left', 800);
    // tension bar with green safe zone
    const bx = x + 24;
    const bw = 422;
    roundRect(ctx, bx, y + 68, bw, 18, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
    roundRect(ctx, bx + bw * 0.18, y + 68, bw * 0.62, 18, 9);
    ctx.fillStyle = 'rgba(110,220,130,0.55)'; ctx.fill();
    roundRect(ctx, bx + bw * 0.8, y + 68, bw * 0.2, 18, 9);
    ctx.fillStyle = 'rgba(228,87,46,0.6)'; ctx.fill();
    const tx = bx + bw * Math.min(1, f.tension / 100);
    ctx.fillStyle = f.tension > 82 ? '#ff5a3c' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tx, y + 64); ctx.lineTo(tx - 7, y + 55); ctx.lineTo(tx + 7, y + 55);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(tx - 2, y + 66, 4, 22);
    text('TENSION', bx, y + 98, 12, '#b9cdc9', 'left', 900);
    text(f.running > 0 ? 'IT RUNS — ease off!' : game.reeling ? 'Reeling…' : 'Hold to reel', bx + bw, y + 98, 13.5, f.running > 0 ? '#ffb27d' : '#a8e6b0', 'right', 900);
  }
  if (game.phase === 'bite') {
    shadowText('BITE!', W / 2 - 120, 196, 54, '#ffb27d', 'center', 900);
  }
}

// ---------- panels: shop, log, quests, spots, help, day end ----------

function openPanel(name) {
  game.panel = game.panel === name ? null : name;
  sfx.ui();
}
function toggleMute() {
  setMuted(!isMuted());
  say(isMuted() ? 'Sound off.' : 'Sound on.');
}
function panelShell(x, y, w, h, title, subtitle) {
  ctx.fillStyle = 'rgba(6,18,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, x, y, w, h, 'rgba(15,36,48,0.96)');
  shadowText(title, x + 28, y + 38, 28, '#ffd98a');
  if (subtitle) text(subtitle, x + 28, y + 68, 15, '#b9cdc9', 'left', 600);
  button(x + w - 104, y + 18, 78, 36, 'Close ✕', () => { game.panel = null; }, { size: 14 });
}

function drawShop() {
  const x = 238;
  const y = 92;
  const w = 804;
  const h = 528;
  panelShell(x, y, w, h, 'The Tackle Shop', `Coins ${save.coins} · today's catch is worth ${game.todayEarned} · better gear finds rarer fish`);
  text('RODS', x + 28, y + 104, 15, '#8fd0f2', 'left', 900);
  RODS.forEach((r, i) => {
    const ry = y + 122 + i * 76;
    const owned = save.ownedRods.includes(r.id);
    const equipped = save.rod === r.id;
    roundRect(ctx, x + 24, ry, 368, 66, 12);
    ctx.fillStyle = equipped ? 'rgba(255,183,77,0.2)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = equipped ? '#ffb74d' : 'rgba(255,255,255,0.14)';
    ctx.stroke();
    text(r.name, x + 42, ry + 20, 17, '#f7ecd2', 'left', 900);
    text(r.desc, x + 42, ry + 43, 12.5, '#b9cdc9', 'left', 600);
    const label = equipped ? 'Equipped' : owned ? 'Equip' : `${r.price} coins`;
    button(x + 292, ry + 16, 88, 36, label, () => buyGear('rod', r), {
      size: 13.5,
      fill: equipped ? 'rgba(110,180,110,0.85)' : (!owned && save.coins < r.price) ? 'rgba(90,90,90,0.7)' : undefined,
    });
  });
  text('BAITS & LURES', x + 420, y + 104, 15, '#8fd0f2', 'left', 900);
  BAITS.forEach((b, i) => {
    const ry = y + 122 + i * 76;
    const owned = save.ownedBaits.includes(b.id);
    const equipped = save.bait === b.id;
    roundRect(ctx, x + 416, ry, 364, 66, 12);
    ctx.fillStyle = equipped ? 'rgba(255,183,77,0.2)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = equipped ? '#ffb74d' : 'rgba(255,255,255,0.14)';
    ctx.stroke();
    text(b.name, x + 434, ry + 20, 17, '#f7ecd2', 'left', 900);
    text(b.desc, x + 434, ry + 43, 12.5, '#b9cdc9', 'left', 600);
    const label = equipped ? 'In use' : owned ? 'Use' : `${b.price} coins`;
    button(x + 680, ry + 16, 88, 36, label, () => buyGear('bait', b), {
      size: 13.5,
      fill: equipped ? 'rgba(110,180,110,0.85)' : (!owned && save.coins < b.price) ? 'rgba(90,90,90,0.7)' : undefined,
    });
  });
  text('Spots unlock with coins too — press 1–4 or open the spot list with T.  Esc closes.', x + 28, y + h - 26, 14, '#8fa8a2', 'left', 600);
}
function buyGear(kind, item) {
  const ownedList = kind === 'rod' ? save.ownedRods : save.ownedBaits;
  if (!ownedList.includes(item.id)) {
    if (save.coins < item.price) { sfx.denied(); say(`Not enough coins for the ${item.name}.`); return; }
    save.coins -= item.price;
    ownedList.push(item.id);
    sfx.buy();
    say(`Bought the ${item.name}!`);
  } else sfx.ui();
  if (kind === 'rod') save.rod = item.id; else save.bait = item.id;
  persist();
}

function drawLog() {
  const x = 300;
  const y = 92;
  const w = 680;
  const h = 528;
  panelShell(x, y, w, h, "Catch Log", `Day ${save.day} so far: ${game.today.length} fish worth ${game.todayEarned} coins · all-time ${save.totalCaught} fish · best ${save.bestKg} kg · species ${save.seenSpecies.length}/${SPECIES.length}`);
  const rows = save.log.slice(0, 9);
  if (rows.length === 0) text('Nothing logged yet. Your first fish starts the book.', x + 28, y + 130, 16, '#b9cdc9');
  rows.forEach((c, i) => {
    const ry = y + 108 + i * 42;
    const sp = SPECIES.find((s) => s.id === c.speciesId) || SPECIES[0];
    roundRect(ctx, x + 24, ry - 17, w - 48, 36, 9);
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    drawFish(ctx, x + 58, ry + 1, 52, 1, sp, game.t + i, 0);
    text(c.name, x + 96, ry + 1, 16, '#f7ecd2', 'left', 800);
    text(RARITIES_LABEL(c.rarity), x + 292, ry + 1, 13, rarityOf(sp).color, 'left', 900);
    text(`${c.kg} kg`, x + 392, ry + 1, 14.5, '#b9cdc9', 'left', 700);
    text(`${c.spot} · Day ${c.day} ${c.time}`, x + 462, ry + 1, 13, '#8fa8a2', 'left', 600);
    text(`+${c.value}`, x + w - 40, ry + 1, 16, '#ffd76a', 'right', 900);
  });
  // species book strip
  text('SPECIES BOOK', x + 28, y + h - 74, 13, '#8fd0f2', 'left', 900);
  SPECIES.forEach((sp, i) => {
    const sx = x + 44 + i * 40;
    const seen = save.seenSpecies.includes(sp.id);
    ctx.save();
    ctx.globalAlpha = seen ? 1 : 0.22;
    drawFish(ctx, sx, y + h - 38, 36, 1, sp, game.t + i, 0);
    ctx.restore();
  });
}
function RARITIES_LABEL(r) {
  return ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'][r] || '';
}

function drawQuests() {
  const x = 330;
  const y = 110;
  const w = 620;
  const h = 470;
  panelShell(x, y, w, h, `Daily Quests — Day ${save.day}`, 'Finish them before dusk; rewards land straight in your coin purse.');
  QUESTS.forEach((q, i) => {
    const ry = y + 112 + i * 56;
    const done = save.questsDone.includes(`${save.day}:${q.id}`);
    const val = Math.min(questValue(q), q.target);
    roundRect(ctx, x + 24, ry - 22, w - 48, 48, 11);
    ctx.fillStyle = done ? 'rgba(110,200,120,0.16)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    text(done ? '✓' : '○', x + 48, ry + 2, 22, done ? '#7fd08a' : '#8fa8a2', 'center', 900);
    text(q.name, x + 74, ry - 8, 16.5, '#f7ecd2', 'left', 900);
    text(q.goal, x + 74, ry + 13, 13.5, '#b9cdc9', 'left', 600);
    // progress bar
    roundRect(ctx, x + 330, ry - 8, 150, 13, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
    roundRect(ctx, x + 330, ry - 8, 150 * (val / q.target), 13, 7);
    ctx.fillStyle = done ? '#7fd08a' : '#ffd76a'; ctx.fill();
    text(`${val}/${q.target}`, x + 330, ry + 14, 12.5, '#b9cdc9', 'left', 700);
    text(`+${q.reward} coins`, x + w - 40, ry + 2, 15, '#ffd76a', 'right', 900);
  });
}

function drawSpots() {
  const x = 250;
  const y = 110;
  const w = 780;
  const h = 470;
  panelShell(x, y, w, h, 'Fishing Spots', 'Each water holds different species. Keys 1–4 travel instantly once unlocked.');
  SPOTS.forEach((s, i) => {
    const ry = y + 106 + i * 84;
    const unlocked = save.unlockedSpots.includes(s.id);
    const here = save.spot === s.id;
    roundRect(ctx, x + 24, ry, w - 48, 72, 12);
    const grad = ctx.createLinearGradient(x + 24, ry, x + w - 24, ry);
    grad.addColorStop(0, s.water[0]);
    grad.addColorStop(1, 'rgba(15,36,48,0.4)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = here ? '#ffd76a' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = here ? 2.4 : 1.2;
    ctx.stroke();
    text(`${i + 1}. ${s.name}`, x + 46, ry + 22, 19, '#ffffff', 'left', 900);
    text(`${s.blurb}  (${s.depth})`, x + 46, ry + 47, 13.5, '#e6f2ec', 'left', 600);
    const label = here ? 'You are here' : unlocked ? 'Travel' : `Unlock · ${s.unlock}`;
    button(x + w - 196, ry + 17, 150, 38, label, () => travelTo(s), {
      size: 14,
      fill: here ? 'rgba(110,180,110,0.9)' : (!unlocked && save.coins < s.unlock) ? 'rgba(90,90,90,0.75)' : undefined,
    });
  });
}
function travelTo(s) {
  if (!save.unlockedSpots.includes(s.id)) {
    if (save.coins < s.unlock) { sfx.denied(); say(`${s.name} needs ${s.unlock} coins to unlock.`); return; }
    save.coins -= s.unlock;
    save.unlockedSpots.push(s.id);
    sfx.buy();
  }
  save.spot = s.id;
  game.phase = 'idle';
  game.bobber = null;
  game.fish = null;
  game.panel = null;
  spawnSwimmers();
  say(`You walk the bank to ${s.name}. ${s.weather}.`);
  persist();
}

function drawHelp() {
  const x = 320;
  const y = 96;
  const w = 640;
  const h = 516;
  panelShell(x, y, w, h, 'How to fish', 'Dawnlight Angler — one quiet day, sixteen species, four waters.');
  const lines = [
    ['Aim', 'A / D or ← / → swing the rod; the dashed arc previews the cast.'],
    ['Cast', 'Hold SPACE or the mouse to charge power, release to throw.'],
    ['Wait', 'Nibbles ripple the bobber. The real bite plunges it with a ! —'],
    ['', 'strike inside the window with SPACE or a click.'],
    ['Fight', 'Hold to reel, release when the fish runs. Tension in the green'],
    ['', 'lands it; pinned red snaps the line, slack shakes the hook.'],
    ['Earn', 'Every catch pays coins and fills the log. Quests pay bonuses.'],
    ['Spend', 'S shop for rods & baits · T spots · L log · Q quests · M sound.'],
    ['Day', 'The clock runs 06:00–20:00. Dusk closes the day and totals it.'],
  ];
  lines.forEach(([k, v], i) => {
    const ry = y + 122 + i * 38;
    if (k) text(k, x + 34, ry, 16, '#ffd98a', 'left', 900);
    text(v, x + 118, ry, 15.5, '#e8f0e4', 'left', 600);
  });
  button(x + w / 2 - 110, y + h - 64, 220, 42, 'Start fishing', () => { game.panel = null; game.started = true; }, {
    fill: 'rgba(255,183,77,0.95)', color: '#21303a', size: 16,
  });
}

function drawDayEnd() {
  const x = 360;
  const y = 130;
  const w = 560;
  const h = 440;
  panelShell(x, y, w, h, `Day ${save.day} — the tally`, 'Dusk settles on the water. Here is what the day was worth.');
  const best = game.today.reduce((a, c) => (!a || c.value > a.value ? c : a), null);
  const rows = [
    ['Fish caught', `${game.today.length}`],
    ['Coins earned', `${game.todayEarned}`],
    ['Best catch', best ? `${best.name} · ${best.kg} kg · +${best.value}` : '—'],
    ['Species book', `${save.seenSpecies.length} / ${SPECIES.length}`],
    ['Coin purse', `${save.coins}`],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 126 + i * 46;
    text(k, x + 40, ry, 17, '#b9cdc9', 'left', 700);
    text(v, x + w - 40, ry, 18, '#ffd76a', 'right', 900);
  });
  button(x + w / 2 - 130, y + h - 70, 260, 46, `Begin Day ${save.day + 1}`, () => {
    save.day += 1;
    game.today = [];
    game.todayEarned = 0;
    game.clock = 6 * 60 + 5;
    game.panel = null;
    say(`Day ${save.day}. First light, fresh quests, empty basket.`);
    persist();
  }, { fill: 'rgba(255,183,77,0.95)', color: '#21303a', size: 16 });
}

function drawCatchCard() {
  const c = game.lastCatch;
  if (!c) return;
  const x = 330;
  const y = 128;
  const w = 520;
  const h = 434;
  ctx.fillStyle = 'rgba(6,18,26,0.4)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, x, y, w, h, 'rgba(15,36,48,0.97)', rarityOf(c.species).color);
  text(c.isNew ? 'NEW SPECIES!' : 'CAUGHT!', x + w / 2, y + 40, 30, c.isNew ? '#ffd76a' : '#a8e6b0', 'center', 900);
  // water window with the fish
  roundRect(ctx, x + 36, y + 66, w - 72, 150, 14);
  const grad = ctx.createLinearGradient(0, y + 66, 0, y + 216);
  grad.addColorStop(0, spot().water[0]);
  grad.addColorStop(1, spot().water[1]);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  roundRect(ctx, x + 36, y + 66, w - 72, 150, 14);
  ctx.clip();
  for (let i = 0; i < 8; i += 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x + 80 + i * 56, y + 196 - (i % 3) * 22, 5 + (i % 3) * 2.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawFish(ctx, x + w / 2, y + 142 + Math.sin(game.t * 3) * 5, 300, 1, c.species, game.t, 0.8);
  ctx.restore();
  shadowText(c.name, x + w / 2, y + 248, 34, '#fff7e0', 'center', 900);
  text(`${RARITIES_LABEL(c.rarity)} · ${c.kg} kg · ${c.spot} · ${c.time}`, x + w / 2, y + 282, 16.5, rarityOf(c.species).color, 'center', 800);
  text(c.species.note, x + w / 2, y + 308, 14.5, '#b9cdc9', 'center', 600);
  text(`+${c.value} coins`, x + w / 2, y + 338, 22, '#ffd76a', 'center', 900);
  button(x + 36, y + h - 56, 200, 42, 'Keep fishing', () => dismissCatch(), {
    fill: 'rgba(255,183,77,0.95)', color: '#21303a', size: 15.5,
  });
  button(x + 252, y + h - 56, 110, 42, 'Shop', () => { dismissCatch(); openPanel('shop'); }, { size: 15 });
  button(x + 378, y + h - 56, 106, 42, 'Log', () => { dismissCatch(); openPanel('log'); }, { size: 15 });
}
function dismissCatch() {
  if (game.phase === 'catch') game.phase = 'idle';
  game.lastCatch = null;
}

// ---------- input ----------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}
function pressAction() {
  unlockAudio();
  if (game.panel) return;
  if (game.phase === 'idle') startCharge();
  else if (game.phase === 'bite' || game.phase === 'waiting') strike();
  else if (game.phase === 'fight') game.reeling = true;
  else if (game.phase === 'catch') dismissCatch();
}
function releaseAction() {
  if (game.phase === 'charging') releaseCast();
  game.reeling = false;
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPos(event);
  game.mouse.x = p.x;
  game.mouse.y = p.y;
  if (game.phase === 'idle' && !game.panel) {
    const dx = p.x - ANGLER_X;
    const dy = p.y - (DOCK_Y - 120);
    if (dx > 60) game.angle = Math.max(-1.25, Math.min(-0.22, Math.atan2(dy, dx)));
  }
});
canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPos(event);
  game.mouse.x = p.x;
  game.mouse.y = p.y;
  game.mouse.down = true;
  const hit = [...game.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { unlockAudio(); hit.action(); return; }
  pressAction();
});
window.addEventListener('pointerup', () => {
  game.mouse.down = false;
  releaseAction();
});
window.addEventListener('keydown', (event) => {
  if (event.repeat) { game.keys[event.code] = true; return; }
  game.keys[event.code] = true;
  unlockAudio();
  if (event.code === 'Space') {
    event.preventDefault();
    pressAction();
  } else if (event.code === 'Escape') game.panel = null;
  else if (event.code === 'KeyS') openPanel('shop');
  else if (event.code === 'KeyL') openPanel('log');
  else if (event.code === 'KeyQ') openPanel('quests');
  else if (event.code === 'KeyT') openPanel('spots');
  else if (event.code === 'KeyH') openPanel('help');
  else if (event.code === 'KeyM') toggleMute();
  else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
    travelTo(SPOTS[Number(event.code.slice(-1)) - 1]);
  }
});
window.addEventListener('keyup', (event) => {
  game.keys[event.code] = false;
  if (event.code === 'Space') releaseAction();
});

// ---------- screenshot staging (?shot=cast|fight|catch|shop) ----------
// Each scene is the real game state a few minutes into a good day, staged deterministically
// so the screenshots show the actual render: cast arc, a fish on the line, the catch card,
// and the shop with the day's log. Normal play never takes this path.

function stageDay() {
  save.coins = 486;
  save.rod = 'willowflex';
  save.bait = 'corn';
  save.ownedRods = ['bamboo', 'willowflex'];
  save.ownedBaits = ['worm', 'corn'];
  save.unlockedSpots = ['willow', 'mangrove', 'falls'];
  save.seenSpecies = ['sunperch', 'willowcarp', 'reedpike', 'coraltrout', 'emberkoi', 'silverdace', 'glassminnow'];
  save.totalCaught = 23;
  save.bestKg = 5.8;
  const entries = [
    ['sunperch', 0.7, 18, '06:24'], ['willowcarp', 2.6, 34, '06:51'], ['glassminnow', 0.2, 11, '07:09'],
    ['reedpike', 3.1, 71, '07:38'], ['silverdace', 0.5, 15, '08:02'], ['coraltrout', 1.9, 82, '08:27'],
    ['emberkoi', 2.8, 181, '08:54'],
  ];
  game.today = entries.map(([id, kg, value, time]) => {
    const sp = SPECIES.find((s) => s.id === id);
    return { name: sp.name, kg, value, rarity: sp.rarity, spot: 'Willow Cove', time, speciesId: id };
  });
  game.todayEarned = game.today.reduce((a, c) => a + c.value, 0);
  save.log = [...game.today].reverse().map((c) => ({ ...c, day: 1 }));
  game.clock = 9 * 60 + 7;
  game.messageTimer = 0;
}
function stageShot(name) {
  stageDay();
  if (name === 'cast') {
    save.spot = 'falls';
    spawnSwimmers();
    game.phase = 'charging';
    game.angle = -0.78;
    game.power = 82;
    game.message = 'Crystal Falls — trout hold in the white water.';
    game.messageTimer = 99;
  } else if (name === 'fight') {
    save.spot = 'willow';
    spawnSwimmers();
    const sp = SPECIES.find((s) => s.id === 'emberkoi');
    game.phase = 'fight';
    game.reeling = true;
    game.fish = {
      species: sp, kg: 3.4, value: 214, dist: 9.4, tension: 67, stamina: 58,
      runTimer: 9, running: 0.9, x: 838, y: WATER_Y - 58, leap: 0.62, snapTimer: 0, slackTimer: 0,
    };
    splash(838, WATER_Y + 2, 34);
    for (const p of game.particles) { p.x += randRange(-70, 70); p.y -= randRange(4, 64); }
    ripple(838);
    game.message = 'It leaps! Ease off while it runs…';
    game.messageTimer = 99;
  } else if (name === 'catch') {
    save.spot = 'mangrove';
    spawnSwimmers();
    const sp = SPECIES.find((s) => s.id === 'violetsturgeon');
    game.phase = 'catch';
    game.lastCatch = {
      name: sp.name, kg: 11.6, value: 486, rarity: sp.rarity, spot: 'Mangrove Channel',
      time: '09:07', speciesId: sp.id, species: sp, isNew: true,
    };
  } else if (name === 'shop') {
    save.spot = 'moonlit';
    save.unlockedSpots.push('moonlit');
    spawnSwimmers();
    game.phase = 'idle';
    game.panel = 'shop';
  }
  game.t = 12.4;
}

// ---------- frame ----------

function render() {
  game.buttons = [];
  drawSkyAndShore();
  drawWater();
  drawDock(ctx, DOCK_X, DOCK_Y, 330, isNight());
  const bend = game.phase === 'fight' && game.fish ? game.fish.tension / 100 : game.phase === 'charging' ? 0.32 : 0.08;
  const rodAngle = game.phase === 'fight' ? -0.62 : game.angle;
  const rodTip = drawAngler(ctx, ANGLER_X, DOCK_Y - 12, rodAngle, bend, game.t, game.reeling && game.phase === 'fight');
  drawLineAndBobber(rodTip);
  for (const p of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  drawHud();
  drawMeters();
  if (game.phase === 'catch') drawCatchCard();
  if (game.panel === 'shop') drawShop();
  else if (game.panel === 'log') drawLog();
  else if (game.panel === 'quests') drawQuests();
  else if (game.panel === 'spots') drawSpots();
  else if (game.panel === 'help') drawHelp();
  else if (game.panel === 'dayend') drawDayEnd();
}

if (SHOT) stageShot(SHOT);
else if (save.totalCaught === 0) game.panel = 'help';
else say(`Day ${save.day} at ${spot().name}. Hold SPACE to cast.`);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  else game.t += dt * 0.25; // gentle motion only, staged state stays put
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
