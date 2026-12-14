// LANTERN LEDGER — fish the night tide, sell at dawn.
// A complete fishing game: charge a cast, read the bite, fight the fish on
// a tension line you must read rather than mash, log every catch with its
// price, and spend the night's earnings at the dawn market on rods and
// lures that change the next cast. 24 species, 6 spots, 4 rods, 12 lures,
// four phases of night and weather that moves the fish.
//
// Controls: HOLD Space / mouse / touch to charge + reel, RELEASE to cast /
// ease the line. 1-6 spots, Q/E lures, L logbook, B shop, M mute.

import { FISH_SPECIES, RARITY_NAMES, RARITY_COLORS, rollSpeciesForCast, weighCatch } from './fish-species.js';
import { FISHING_SPOTS, phaseForProgress, clockForProgress, rollWeather } from './spots-and-weather.js';
import { RODS, LURES, LURE_TYPE_LABELS, nightlyTargetCoins } from './gear-and-shop.js';
import { drawFish } from './draw-fish.js';
import { rollNightlyContracts, creditCatchToContracts, contractProgressText } from './nightly-contracts.js';
import { isFestivalNight, festivalPrice, festivalBanner, FESTIVAL_RARE_BONUS } from './festival-night.js';
import * as sfx from './night-audio.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed') || (SHOT ? 7 : (Date.now() % 100000)));
function rng() { // mulberry32, deterministic when seeded
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- state
const G = {
  mode: 'title', // title|idle|charging|casting|waiting|bite|fight|caught|log|shop|logshop|dawn
  returnMode: 'idle',
  night: 1, progress: 0.08, weather: rollWeather(rng),
  coins: 60, spot: 2, rod: 0, lure: 0,
  ownedRods: new Set([0]), ownedLures: new Set([0]),
  basket: [], soldTonight: 0, catchesTonight: 0, kgTonight: 0,
  collection: new Map(), // name -> best kg
  newTonight: [], bestTonight: null,
  power: 0, powerDir: 1, castDist: 0.5, bobber: null, castT: 0,
  biteIn: 0, nibbleIn: 0, biteWindow: 0, shadowT: 0,
  fish: null, fishDist: 0.6, tension: 0, slack: 0, dangerT: 0,
  surge: 'calm', surgeT: 2, leapT: 0, holding: false,
  message: '', messageT: 0, lastCatch: null, dawnPaid: false,
  particles: [], ripples: [], time: 0, reelClickT: 0, tutorial: true,
  contracts: [], contractBonusTonight: 0, lastPhaseId: 'dusk', bestEver: null,
};
const NIGHT_SECONDS = 360;
let buttons = [];

function phase() { return phaseForProgress(G.progress); }
function rod() { return RODS[G.rod]; }
function lure() { return LURES[G.lure]; }
function basketValue() { return G.basket.reduce((s, c) => s + c.coins, 0); }
function ledgerValue() { return basketValue() + G.soldTonight; }
function say(msg, secs = 2.6) { G.message = msg; G.messageT = secs; }

// ---------------------------------------------------------------- flow
function startNight(night) {
  G.night = night; G.progress = 0.02; G.weather = rollWeather(rng);
  G.basket = []; G.soldTonight = 0; G.catchesTonight = 0; G.kgTonight = 0;
  G.newTonight = []; G.bestTonight = null; G.fish = null; G.bobber = null;
  G.contracts = rollNightlyContracts(rng, night); G.contractBonusTonight = 0;
  G.lastPhaseId = phase().id;
  G.mode = 'idle';
  say(isFestivalNight(night)
    ? `${festivalBanner(night)} Earn ${nightlyTargetCoins(night)} coins before dawn!`
    : `Night ${night}: earn ${nightlyTargetCoins(night)} coins before dawn. 3 contracts on the board [L]. ${G.weather.label} — ${G.weather.hint}`, 4.5);
}

function beginCharge() {
  if (G.mode !== 'idle') return;
  G.mode = 'charging'; G.power = 0; G.powerDir = 1;
}

function releaseCast() {
  if (G.mode !== 'charging') return;
  G.castDist = clamp(0.12 + G.power * (0.72 + rod().castBonus), 0.12, 1);
  G.mode = 'casting'; G.castT = 0;
  G.bobber = { x: 340, y: 320, tx: 430 + G.castDist * 690, ty: 585 - G.castDist * 185, dip: 0 };
  sfx.playCastWhoosh();
}

function bobberLands() {
  G.mode = 'waiting';
  G.biteIn = (2.2 + rng() * 4.5) / lure().biteSpeed;
  G.nibbleIn = 0.9 + rng() * 1.2; G.shadowT = 0;
  addRipple(G.bobber.tx, G.bobber.ty, 46);
  sfx.playBobberPlop();
  const zone = G.castDist > 0.78 ? 'DEEP REACH — big fish water' : G.castDist > 0.5 ? 'MID WATER' : 'THE SHALLOWS';
  say(`${zone}. Watch the bobber…`, 2.2);
}

function startBite() {
  G.fish = rollSpeciesForCast({
    spotIndex: G.spot, phase: phase().id, lureType: lure().type,
    distance: G.castDist, weather: G.weather.id,
    rareBonus: lure().rareBonus + (isFestivalNight(G.night) ? FESTIVAL_RARE_BONUS : 0),
  }, rng);
  G.mode = 'bite'; G.biteWindow = 1.05;
  addRipple(G.bobber.tx, G.bobber.ty, 80);
  sfx.playBiteAlarm();
}

function hookFish() {
  if (G.mode !== 'bite') return;
  G.mode = 'fight';
  G.fishDist = clamp(G.castDist * 0.8 + 0.28, 0.35, 1);
  G.tension = 34; G.slack = 0; G.dangerT = 0;
  G.surge = 'calm'; G.surgeT = 1.6 + rng() * 1.6; G.leapT = 0;
  sfx.playHookSet();
  say(`Hooked! HOLD to reel — ease off when it surges!`, 2.6);
}

function landFish() {
  const sp = G.fish;
  const weighed = weighCatch(sp, rng);
  const { kg, cm } = weighed;
  const coins = festivalPrice(weighed.coins, G.night); // festival nights pay ×2
  const isNew = !G.collection.has(sp.name);
  if (isNew) { G.collection.set(sp.name, kg); G.newTonight.push(sp.name); }
  else if (kg > G.collection.get(sp.name)) G.collection.set(sp.name, kg);
  const entry = { name: sp.name, kg, cm, coins, festival: isFestivalNight(G.night), spot: FISHING_SPOTS[G.spot].name, clock: clockForProgress(G.progress), rarity: sp.rarity };
  G.basket.push(entry);
  G.catchesTonight++; G.kgTonight += kg;
  if (!G.bestEver || kg > G.bestEver.kg) G.bestEver = entry;
  // Nightly contracts: a completed contract pays its bonus on the spot.
  const completed = creditCatchToContracts(G.contracts, entry, G.spot);
  for (const c of completed) { G.coins += c.bonus; G.contractBonusTonight += c.bonus; }
  if (completed.length) say(`📜 CONTRACT PAID +${completed.reduce((a, c) => a + c.bonus, 0)}c — ${completed[0].label}`, 3.6);
  if (!G.bestTonight || coins > G.bestTonight.coins) G.bestTonight = entry;
  G.lastCatch = { ...entry, species: sp, isNew };
  G.mode = 'caught'; G.fish = null; G.bobber = null;
  splash(360, 470, 26);
  sfx.playSplashLanded();
  if (isNew) sfx.playNewSpeciesChime();
}

function loseFish(reason) {
  G.mode = 'idle'; G.fish = null; G.bobber = null; G.tension = 0; G.slack = 0;
  say(reason, 3.2);
  if (reason.includes('SNAPPED')) sfx.playLineSnap();
}

function endNight() {
  const value = ledgerValue();
  G.dawnPaid = value >= nightlyTargetCoins(G.night);
  G.coins += basketValue();
  G.soldTonight += basketValue();
  G.basket = [];
  G.mode = 'dawn'; G.fish = null; G.bobber = null;
  sfx.playCoinSale();
}

function sellBasket() {
  const v = basketValue();
  if (v <= 0) { say('The basket is empty — catch something first.'); return; }
  G.coins += v; G.soldTonight += v; G.basket = [];
  sfx.playCoinSale();
  say(`Sold the catch for ${v} coins. The ledger balances.`, 3);
}

function buyRod(i) {
  if (G.ownedRods.has(i)) { G.rod = i; sfx.playUiClick(); return; }
  if (G.coins < RODS[i].price) { say(`Need ${RODS[i].price} coins for the ${RODS[i].name}.`); return; }
  G.coins -= RODS[i].price; G.ownedRods.add(i); G.rod = i;
  sfx.playCoinSale(); say(`${RODS[i].name} equipped — ${RODS[i].blurb}`, 3);
}
function buyLure(i) {
  if (G.ownedLures.has(i)) { G.lure = i; sfx.playUiClick(); return; }
  if (G.coins < LURES[i].price) { say(`Need ${LURES[i].price} coins for ${LURES[i].name}.`); return; }
  G.coins -= LURES[i].price; G.ownedLures.add(i); G.lure = i;
  sfx.playCoinSale(); say(`${LURES[i].name} tied on — ${LURES[i].blurb}`, 3);
}

// ---------------------------------------------------------------- fx
function addRipple(x, y, maxR) { G.ripples.push({ x, y, r: 6, maxR, a: 0.75 }); }
function splash(x, y, n) {
  for (let i = 0; i < n; i++) {
    G.particles.push({ x, y, vx: (rng() - 0.5) * 260, vy: -60 - rng() * 220, life: 0.55 + rng() * 0.4, r: 2 + rng() * 3.5 });
  }
}

// ---------------------------------------------------------------- update
function update(dt) {
  G.time += dt;
  if (G.messageT > 0) G.messageT -= dt;
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt; }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const r of G.ripples) { r.r += 55 * dt; r.a = 0.75 * (1 - r.r / r.maxR); }
  G.ripples = G.ripples.filter((r) => r.r < r.maxR);

  const playing = ['idle', 'charging', 'casting', 'waiting', 'bite', 'fight', 'caught'].includes(G.mode);
  if (playing && !SHOT) {
    G.progress += dt / NIGHT_SECONDS;
    if (G.progress >= 1) { endNight(); return; }
    // Weather fronts roll in as the night turns: the sky you fished at dusk
    // is not the sky at deep night, and the fish move with it.
    const ph = phase();
    if (ph.id !== G.lastPhaseId) {
      G.lastPhaseId = ph.id;
      let next = rollWeather(rng);
      if (next.id === G.weather.id) next = rollWeather(rng);
      G.weather = next;
      say(`${ph.label} — weather front: ${next.label}. ${next.hint}`, 3.6);
    }
  }

  if (G.mode === 'charging') {
    G.power += G.powerDir * dt * 1.15;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  } else if (G.mode === 'casting') {
    G.castT += dt * 1.7;
    const t = clamp(G.castT, 0, 1);
    G.bobber.x = lerp(340, G.bobber.tx, t);
    G.bobber.y = lerp(320, G.bobber.ty, t) - Math.sin(t * Math.PI) * 150;
    if (t >= 1) bobberLands();
  } else if (G.mode === 'waiting') {
    G.shadowT += dt;
    G.biteIn -= dt; G.nibbleIn -= dt;
    if (G.nibbleIn <= 0 && G.biteIn > 0.4) {
      G.nibbleIn = 0.8 + rng() * 1.4;
      G.bobber.dip = 1; addRipple(G.bobber.tx, G.bobber.ty, 34); sfx.playNibble();
    }
    if (G.bobber.dip > 0) G.bobber.dip = Math.max(0, G.bobber.dip - dt * 3);
    if (G.biteIn <= 0) startBite();
  } else if (G.mode === 'bite') {
    G.biteWindow -= dt;
    G.bobber.dip = 1;
    if (G.biteWindow <= 0) {
      G.mode = 'waiting'; G.biteIn = 1.6 + rng() * 2.6; G.nibbleIn = 1;
      say('Too slow — it spat the lure. Wait for the next bite…', 2.4);
    }
  } else if (G.mode === 'fight') {
    updateFight(dt);
  }
}

function updateFight(dt) {
  const sp = G.fish;
  const strength = sp.fight / 10;
  G.surgeT -= dt;
  if (G.surgeT <= 0) {
    if (G.surge === 'calm') { G.surge = 'warning'; G.surgeT = 0.75; }
    else if (G.surge === 'warning') { G.surge = 'surge'; G.surgeT = 1.05 + strength * 0.7; G.leapT = 0.001; }
    else { G.surge = 'calm'; G.surgeT = Math.max(1.1, 2.6 - strength * 1.3) + rng() * 1.2; }
  }
  if (G.leapT > 0) {
    G.leapT += dt * 1.5;
    if (G.leapT >= 1) { G.leapT = 0; const p = fishScreenPos(); splash(p.x, p.y + 30, 18); addRipple(p.x, p.y + 34, 70); }
  }
  const grace = rod().tensionGrace;
  if (G.holding) {
    const reelRate = 0.16 * rod().reelSpeed / (0.55 + strength);
    if (G.surge === 'surge') {
      G.tension += dt * (46 + strength * 40) / grace;
      G.fishDist += dt * 0.05 * strength;
    } else {
      G.fishDist -= dt * reelRate;
      G.tension += dt * (13 + strength * 17) / grace;
    }
    G.slack = Math.max(0, G.slack - dt * 60);
    G.reelClickT -= dt;
    if (G.reelClickT <= 0) { G.reelClickT = 0.09; sfx.playReelClick(); }
  } else {
    G.tension -= dt * 42;
    G.fishDist += dt * (G.surge === 'surge' ? 0.085 * strength + 0.02 : 0.012);
    if (G.tension < 9) G.slack += dt * 30;
    else G.slack = Math.max(0, G.slack - dt * 25);
  }
  G.tension = clamp(G.tension, 0, 112);
  G.fishDist = clamp(G.fishDist, 0, 1.05);
  if (G.tension >= 100) {
    G.dangerT += dt;
    if (G.dangerT > 0.38) return loseFish('LINE SNAPPED! Ease off during the surge — read the fish, don\'t mash.');
  } else G.dangerT = Math.max(0, G.dangerT - dt * 2);
  if (G.slack >= 100) return loseFish('It shook the hook on a slack line. Keep gentle tension on.');
  if (G.fishDist <= 0.02) return landFish();
  if (G.fishDist >= 1.04) return loseFish('It ran to deep water and tore free. Reel during the calm.');
}

function fishScreenPos() {
  const tx = G.bobber ? G.bobber.tx : 900;
  const ty = G.bobber ? G.bobber.ty : 430;
  const x = lerp(385, tx, clamp(G.fishDist, 0, 1));
  const surfaceY = lerp(520, ty, clamp(G.fishDist, 0, 1));
  const leap = G.leapT > 0 ? Math.sin(clamp(G.leapT, 0, 1) * Math.PI) * 120 : 0;
  const bob = Math.sin(G.time * 3.2) * 7;
  return { x, y: surfaceY - leap + bob, surfaceY, leap };
}

// ---------------------------------------------------------------- drawing helpers
function pill(x, y, w, h, fill = 'rgba(7,14,28,0.82)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function panel(x, y, w, h, fill = 'rgba(10,18,36,0.94)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(str, x, y, size = 18, color = '#f4ecd8', align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function button(x, y, w, h, label, action, opts = {}) {
  const fill = opts.fill || 'rgba(24,42,70,0.95)';
  ctx.fillStyle = opts.disabled ? 'rgba(40,46,58,0.9)' : fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = opts.hot ? '#ffd34d' : 'rgba(180,205,235,0.5)';
  ctx.lineWidth = opts.hot ? 2.5 : 1.5; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 16, opts.disabled ? '#8b95a5' : (opts.color || '#f4ecd8'), 'center', '800');
  if (!opts.disabled) buttons.push({ x, y, w, h, action });
}

// ---------------------------------------------------------------- scene
const STARS = Array.from({ length: 150 }, (_, i) => ({
  x: ((i * 173.3) % 1280), y: ((i * 97.7) % 270), r: 0.8 + (i % 3) * 0.7, tw: i * 0.7,
}));

function drawScene() {
  const spot = FISHING_SPOTS[G.spot];
  const ph = phase();
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, spot.sky[0]); sky.addColorStop(1, spot.sky[1]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 330);
  const glow = ctx.createRadialGradient(1020, 300, 10, 1020, 300, 520);
  glow.addColorStop(0, ph.skyGlow + '55'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, 340);
  for (const s of STARS) {
    const a = 0.35 + 0.55 * Math.abs(Math.sin(G.time * 0.7 + s.tw)) * (ph.id === 'dawn' ? 0.25 : 1);
    ctx.fillStyle = `rgba(255,250,230,${a})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  // Moon
  const moonX = 1035, moonY = 105;
  const mg = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 110);
  mg.addColorStop(0, 'rgba(255,244,200,0.5)'); mg.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(moonX, moonY, 110, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf3cf'; ctx.beginPath(); ctx.arc(moonX, moonY, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(220,205,160,0.6)';
  for (const [cx, cy, cr] of [[-14, -8, 8], [12, 14, 6], [18, -16, 5]]) {
    ctx.beginPath(); ctx.arc(moonX + cx, moonY + cy, cr, 0, Math.PI * 2); ctx.fill();
  }
  // Far hills + treeline
  ctx.fillStyle = 'rgba(16,26,48,0.9)';
  ctx.beginPath(); ctx.moveTo(0, 330);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 292 + Math.sin(x * 0.008 + 2) * 26);
  ctx.lineTo(W, 330); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(10,20,38,0.95)';
  for (let x = 8; x < W; x += 34) {
    const th = 26 + ((x * 37) % 23);
    ctx.beginPath();
    ctx.moveTo(x, 332); ctx.lineTo(x + 9, 332 - th); ctx.lineTo(x + 18, 332); ctx.closePath(); ctx.fill();
  }
  // Water
  const water = ctx.createLinearGradient(0, 330, 0, H);
  water.addColorStop(0, spot.water[0]); water.addColorStop(1, spot.water[1]);
  ctx.fillStyle = water; ctx.fillRect(0, 330, W, H - 330);
  // Moon reflection shimmer
  for (let i = 0; i < 42; i++) {
    const y = 345 + i * 8.6;
    const wob = Math.sin(G.time * 1.6 + i * 1.7) * (6 + i * 0.8);
    const len = 26 + i * 2.4 + Math.sin(G.time * 2.2 + i) * 12;
    ctx.strokeStyle = `rgba(255,240,190,${0.34 - i * 0.006})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(moonX + wob - len / 2, y); ctx.lineTo(moonX + wob + len / 2, y); ctx.stroke();
  }
  // Gentle wave lines
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = 352 + i * 14.5;
    ctx.strokeStyle = `rgba(160,210,240,${0.05 + (i % 4) * 0.02})`;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 64) {
      const yy = y + Math.sin(x * 0.02 + G.time * 1.3 + i * 2.1) * 2.6;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  if (G.weather.id === 'rain') drawRain();
  // Fireflies over the shallows — the night is alive, not a backdrop
  for (let i = 0; i < 26; i++) {
    const fx = 420 + ((i * 173 + Math.sin(G.time * 0.6 + i * 2.3) * 46 + 900) % 830);
    const fy = 380 + ((i * 97) % 190) + Math.sin(G.time * 1.7 + i * 1.9) * 12;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(G.time * 1.3 + i * 2.7));
    ctx.fillStyle = `rgba(255,232,140,${0.75 * glow})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,232,140,${0.16 * glow})`;
    ctx.beginPath(); ctx.arc(fx, fy, 8, 0, Math.PI * 2); ctx.fill();
  }
  if (isFestivalNight(G.night)) drawFestivalLanterns();
  drawSpotProps(spot);
  // Ripples + particles
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(210,240,255,${Math.max(0, r.a)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,245,255,0.9)';
  for (const p of G.particles) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
  return drawDockAndAngler();
}

// Festival nights: the village floats paper lanterns on the water —
// the market pays double and rare fish feed bold under the light.
function drawFestivalLanterns() {
  for (let i = 0; i < 16; i++) {
    const lx = 400 + ((i * 211 + Math.sin(G.time * 0.35 + i * 1.7) * 26 + 860) % 850);
    const ly = 392 + ((i * 67) % 225) + Math.sin(G.time * 1.4 + i * 2.1) * 4;
    const s = 0.75 + ((i * 29) % 10) / 16;
    const flicker = 0.85 + Math.sin(G.time * 6 + i * 2.9) * 0.15;
    const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 52 * s);
    halo.addColorStop(0, `rgba(255,196,100,${0.5 * flicker})`); halo.addColorStop(1, 'rgba(255,196,100,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(lx, ly, 52 * s, 0, Math.PI * 2); ctx.fill();
    // Reflection shimmer under each lantern
    ctx.strokeStyle = `rgba(255,205,120,${0.4 * flicker})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx - 13 * s, ly + 17 * s); ctx.lineTo(lx + 13 * s, ly + 17 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx - 8 * s, ly + 24 * s); ctx.lineTo(lx + 8 * s, ly + 24 * s); ctx.stroke();
    // Paper lantern body
    ctx.fillStyle = i % 3 ? '#ffd9a0' : '#ffb84d';
    ctx.beginPath(); ctx.ellipse(lx, ly, 15 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(122,58,18,0.75)'; ctx.lineWidth = 1.6;
    for (const f of [-0.62, -0.3, 0, 0.3, 0.62]) {
      ctx.beginPath(); ctx.ellipse(lx + f * 15 * s, ly, Math.max(1.5, 15 * s * Math.cos(f * 1.2)), 12 * s, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#7a3a12';
    ctx.fillRect(lx - 6 * s, ly - 14 * s, 12 * s, 4 * s);
    ctx.fillRect(lx - 6 * s, ly + 10 * s, 12 * s, 4 * s);
    ctx.fillStyle = `rgba(255,243,200,${0.9 * flicker})`;
    ctx.beginPath(); ctx.arc(lx, ly, 4.5 * s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRain() {
  ctx.strokeStyle = 'rgba(180,215,245,0.4)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 149 + G.time * 420) % 1340) - 30;
    const y = ((i * 211 + G.time * 640) % 720);
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15);
  }
  ctx.stroke();
}

function drawSpotProps(spot) {
  const idx = G.spot;
  if (idx === 0) { // reed beds right
    ctx.strokeStyle = '#4e7d4a'; ctx.lineWidth = 5;
    for (let i = 0; i < 26; i++) {
      const x = 1050 + (i * 37) % 220, base = 560 + (i * 53) % 120;
      const sway = Math.sin(G.time * 1.2 + i) * 7;
      ctx.beginPath(); ctx.moveTo(x, base);
      ctx.quadraticCurveTo(x + sway * 0.4, base - 90, x + sway, base - 150 - (i % 5) * 14); ctx.stroke();
      ctx.fillStyle = '#8a6a45';
      ctx.beginPath(); ctx.ellipse(x + sway, base - 158 - (i % 5) * 14, 5, 15, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (idx === 1) { // jetty posts
    ctx.fillStyle = '#3d2f24';
    for (const [x, y, h] of [[620, 470, 110], [830, 430, 95], [1030, 400, 80]]) {
      ctx.fillRect(x, y - h, 17, h + 60);
      ctx.fillStyle = '#54402e'; ctx.fillRect(x - 3, y - h - 8, 23, 12); ctx.fillStyle = '#3d2f24';
    }
  } else if (idx === 2) { // lily pads
    for (let i = 0; i < 15; i++) {
      const x = 480 + ((i * 197) % 740), y = 430 + ((i * 89) % 210), r = 24 + (i % 4) * 9;
      ctx.fillStyle = i % 3 ? 'rgba(58,120,74,0.9)' : 'rgba(74,145,88,0.9)';
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.36, 0, 0.35, Math.PI * 2 - 0.35); ctx.lineTo(x, y); ctx.fill();
      if (i % 4 === 0) {
        ctx.fillStyle = '#ffb8d9';
        for (let p = 0; p < 5; p++) {
          const a = p / 5 * Math.PI * 2;
          ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 8, y - 4 + Math.sin(a) * 4, 8, 5, a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(x, y - 4, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (idx === 3) { // channel buoys
    for (const [x, y] of [[700, 420], [950, 385]]) {
      const bob = Math.sin(G.time * 2 + x) * 4;
      ctx.fillStyle = '#c94f4f';
      ctx.beginPath(); ctx.moveTo(x - 15, y + bob); ctx.lineTo(x, y - 34 + bob); ctx.lineTo(x + 15, y + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(x, y - 38 + bob, 5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (idx === 4) { // sunken barge
    ctx.fillStyle = 'rgba(12,22,38,0.85)';
    ctx.beginPath();
    ctx.moveTo(760, 452); ctx.lineTo(1140, 428); ctx.lineTo(1105, 478); ctx.lineTo(800, 492); ctx.closePath(); ctx.fill();
    ctx.fillRect(960, 372, 14, 62);
    ctx.strokeStyle = 'rgba(12,22,38,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(967, 376); ctx.lineTo(1090, 432); ctx.stroke();
  } else if (idx === 5) { // moonpool glow falls
    const g = ctx.createRadialGradient(1080, 430, 8, 1080, 430, 240);
    g.addColorStop(0, 'rgba(190,230,255,0.34)'); g.addColorStop(1, 'rgba(190,230,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(1080, 440, 240, 90, 0, 0, Math.PI * 2); ctx.fill();
  }
}

const ROD_TIP = { x: 338, y: 322 };
function drawDockAndAngler() {
  // Lantern glow pool on water
  const lg = ctx.createRadialGradient(300, 500, 6, 300, 500, 330);
  lg.addColorStop(0, 'rgba(255,190,90,0.30)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(330, 520, 340, 130, 0, 0, Math.PI * 2); ctx.fill();
  // Dock
  ctx.fillStyle = '#4a3826';
  ctx.beginPath(); ctx.moveTo(0, 500); ctx.lineTo(330, 478); ctx.lineTo(352, 516); ctx.lineTo(0, 548); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,6,0.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath(); ctx.moveTo(i * 50, 502 - i * 3); ctx.lineTo(i * 50 + 16, 544 - i * 4); ctx.stroke();
  }
  ctx.fillStyle = '#382a1c';
  ctx.fillRect(38, 540, 20, 110); ctx.fillRect(272, 512, 20, 120);
  // Lantern post
  ctx.fillStyle = '#2c2117'; ctx.fillRect(112, 330, 10, 172);
  ctx.fillRect(112, 326, 58, 9);
  const flicker = 0.9 + Math.sin(G.time * 11) * 0.05 + Math.sin(G.time * 23) * 0.04;
  const halo = ctx.createRadialGradient(160, 362, 4, 160, 362, 120 * flicker);
  halo.addColorStop(0, 'rgba(255,205,110,0.65)'); halo.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(160, 362, 120 * flicker, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d150d'; ctx.fillRect(146, 340, 28, 42);
  ctx.fillStyle = '#ffca6a'; ctx.fillRect(151, 346, 18, 30);
  ctx.fillStyle = '#fff3c8'; ctx.beginPath(); ctx.arc(160, 361, 6.5, 0, Math.PI * 2); ctx.fill();
  // Basket + ledger book on the dock
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath(); ctx.moveTo(52, 472); ctx.lineTo(112, 468); ctx.lineTo(104, 500); ctx.lineTo(60, 502); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,12,0.6)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(54, 480 + i * 8); ctx.lineTo(110, 477 + i * 8); ctx.stroke(); }
  if (G.basket.length) {
    const top = G.basket[G.basket.length - 1];
    const sp = FISH_SPECIES.find((s) => s.name === top.name);
    if (sp) drawFish(ctx, sp, 82, 466, 62, -0.25, { tailBeat: G.time * 6 });
  }
  // Angler (silhouette with hat + scarf), seated at dock end
  const ax = 238, ay = 478;
  const lean = G.mode === 'fight' ? -0.1 - G.tension * 0.0012 : G.mode === 'charging' ? 0.08 : Math.sin(G.time * 1.1) * 0.015;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(lean);
  ctx.fillStyle = '#16233a';
  ctx.beginPath(); ctx.ellipse(0, -52, 27, 44, 0.12, 0, Math.PI * 2); ctx.fill(); // coat
  ctx.fillStyle = '#e8b98d'; ctx.beginPath(); ctx.arc(7, -108, 17, 0, Math.PI * 2); ctx.fill(); // head
  ctx.fillStyle = '#274b5c'; // hat
  ctx.beginPath(); ctx.ellipse(7, -120, 30, 8, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, -128, 18, 12, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c94f4f'; ctx.fillRect(-8, -96, 32, 11); // scarf
  ctx.strokeStyle = '#16233a'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -70); ctx.lineTo(58, -92); ctx.stroke(); // arm to rod
  ctx.beginPath(); ctx.moveTo(2, -14); ctx.lineTo(44, 4); ctx.lineTo(46, 34); ctx.stroke(); // leg
  ctx.restore();
  // Rod, bending with power / tension
  const bend = G.mode === 'charging' ? G.power * 46 : G.mode === 'fight' ? G.tension * 0.55 : 8;
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(292, 390);
  ctx.quadraticCurveTo(330, 338 - bend * 0.3, ROD_TIP.x, ROD_TIP.y - bend * 0.22);
  ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(ROD_TIP.x, ROD_TIP.y - bend * 0.22, 4, 0, Math.PI * 2); ctx.fill();
  return { x: ROD_TIP.x, y: ROD_TIP.y - bend * 0.22 };
}

function drawLineAndBobber(tip) {
  const inWater = ['waiting', 'bite'].includes(G.mode);
  if (G.mode === 'casting' && G.bobber) {
    drawLine(tip, G.bobber.x, G.bobber.y, 26);
    drawBobber(G.bobber.x, G.bobber.y, 0);
  } else if (inWater && G.bobber) {
    const dipY = G.bobber.ty + G.bobber.dip * 13 + Math.sin(G.time * 2.6) * 3;
    drawLine(tip, G.bobber.tx, dipY - 8, 44);
    // Approaching shadow fish — the bite you can read coming
    const approach = clamp(G.shadowT / Math.max(1.2, G.biteIn + G.shadowT), 0, 1);
    const sx = G.bobber.tx + 190 - approach * 165;
    const sy = G.bobber.ty + 44 - approach * 26 + Math.sin(G.time * 3) * 5;
    const shadowSp = FISH_SPECIES[(G.spot * 4 + 3) % FISH_SPECIES.length];
    drawFish(ctx, shadowSp, sx, sy, 96, 0, { flip: true, silhouette: true, tailBeat: G.time * 7 });
    drawBobber(G.bobber.tx, dipY, G.bobber.dip);
    if (G.mode === 'bite') {
      const bx = G.bobber.tx, by = dipY - 74 + Math.sin(G.time * 14) * 5;
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.arc(bx, by, 27, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 3; ctx.stroke();
      text('!', bx, by + 2, 40, '#7a2d12', 'center', '900');
      addRippleOnce(bx, G.bobber.ty);
    }
  } else if (G.mode === 'fight' && G.fish) {
    const p = fishScreenPos();
    const taut = G.tension / 100;
    drawLine(tip, p.x + 30, p.y - 6, lerp(52, 2, taut), G.tension > 78);
    // The fish on the end of the line — leaping, splashing, unmistakable
    const size = 178 + Math.min(218, G.fish.maxKg * 16);
    const angle = p.leap > 0 ? -0.55 + clamp(G.leapT, 0, 1) * 1.15 : Math.sin(G.time * 4) * 0.14;
    drawFish(ctx, G.fish, p.x, p.y, size, angle, { flip: true, glowPulse: Math.sin(G.time * 5) * 0.5 + 0.5, tailBeat: G.time * 13 });
    // Spray thrown off the leap, so the fish visibly fights the water
    ctx.fillStyle = 'rgba(225,246,255,0.9)';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI - Math.PI * 0.08;
      const r = size * (0.34 + ((i * 37) % 10) / 34);
      const dx = p.x + Math.cos(a) * r * 1.25;
      const dy = p.surfaceY + 14 - Math.sin(a) * r * (p.leap > 0 ? 0.62 : 0.3);
      ctx.beginPath(); ctx.arc(dx, dy, 2.4 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    // Name tag: what is on the line, readable in one glance
    const tag = `${G.fish.name.toUpperCase()} · ${RARITY_NAMES[G.fish.rarity].toUpperCase()}`;
    const tagW = 36 + tag.length * 11.6;
    const tagX = clamp(p.x - tagW / 2, 356, 992 - tagW);
    pill(tagX, p.surfaceY + 34, tagW, 42, 'rgba(20,16,8,0.92)');
    text(tag, tagX + tagW / 2, p.surfaceY + 56, 19, RARITY_COLORS[G.fish.rarity], 'center', '900');
    if (p.leap <= 0 && Math.random() < 0.35) splash(p.x + (Math.random() - 0.5) * 70, p.surfaceY + 16, 2);
    ctx.strokeStyle = 'rgba(220,245,255,0.65)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.surfaceY + 20, size * 0.42, size * 0.11, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (G.mode === 'idle' || G.mode === 'charging') {
    const lureY = 392 + Math.sin(G.time * 2.2) * 6;
    drawLine(tip, tip.x + 26, lureY, 10);
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(tip.x + 26, lureY + 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,211,77,0.3)';
    ctx.beginPath(); ctx.arc(tip.x + 26, lureY + 6, 17, 0, Math.PI * 2); ctx.fill();
  }
}
let lastRippleAt = 0;
function addRippleOnce(x, y) {
  if (G.time - lastRippleAt > 0.4) { lastRippleAt = G.time; addRipple(x, y, 66); }
}
function drawLine(tip, x, y, sag, danger = false) {
  ctx.strokeStyle = danger ? 'rgba(255,110,90,0.95)' : 'rgba(240,248,255,0.88)';
  ctx.lineWidth = danger ? 3 : 2.2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + x) / 2, (tip.y + y) / 2 + sag, x, y);
  ctx.stroke();
}
function drawBobber(x, y, dip) {
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d64545';
  ctx.beginPath(); ctx.arc(x, y - 2, 11, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a2d12'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x, y - 24); ctx.stroke();
  ctx.fillStyle = dip > 0.4 ? '#ffd34d' : '#ff8a5c';
  ctx.beginPath(); ctx.arc(x, y - 27, 5, 0, Math.PI * 2); ctx.fill();
}

// ---------------------------------------------------------------- HUD
function drawHud() {
  const ph = phase();
  pill(14, 12, 332, 46);
  text(`NIGHT ${G.night}  ${clockForProgress(G.progress)}  ${ph.label}`, 30, 36, 20, '#ffe9a8');
  pill(356, 12, 300, 46);
  text(`🐟 CATCHES ${G.catchesTonight}   ${G.kgTonight.toFixed(1)} kg`, 372, 36, 20, '#bfe8ff');
  pill(666, 12, 352, 46);
  text(`📒 LEDGER ${ledgerValue()}c / ${nightlyTargetCoins(G.night)}c target`, 682, 36, 20, ledgerValue() >= nightlyTargetCoins(G.night) ? '#9fe8a8' : '#ffd9a8');
  pill(1028, 12, 238, 46);
  text(`🪙 ${G.coins}   ${G.weather.label}`, 1044, 36, 20, '#ffe9a8');
  // Night progress bar
  ctx.fillStyle = 'rgba(7,14,28,0.75)';
  ctx.beginPath(); ctx.roundRect(14, 64, 332, 13, 7); ctx.fill();
  const grad = ctx.createLinearGradient(14, 0, 346, 0);
  grad.addColorStop(0, '#ff9a5c'); grad.addColorStop(0.5, '#8fb8ff'); grad.addColorStop(1, '#ffc46b');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(14, 64, Math.max(13, 332 * G.progress), 13, 7); ctx.fill();
  text('18:00', 16, 90, 13, 'rgba(244,236,216,0.75)');
  text('dawn 06:00', 344, 90, 13, 'rgba(244,236,216,0.75)', 'right');
  if (isFestivalNight(G.night)) {
    pill(14, 100, 356, 42, 'rgba(96,44,10,0.94)');
    text('🏮 FESTIVAL NIGHT · PRICES ×2', 192, 122, 19, '#ffd9a8', 'center', '900');
  }

  drawLedgerPanel();
  if (G.contracts.length && ['idle', 'waiting', 'bite', 'fight'].includes(G.mode)) {
    const doneN = G.contracts.filter((c) => c.done).length;
    const next = G.contracts.find((c) => !c.done);
    pill(1006, 300, 260, 62, 'rgba(30,24,12,0.9)');
    text(`📜 CONTRACTS ${doneN}/3`, 1022, 324, 16, '#ffd34d', undefined, '900');
    text(next ? next.label : 'All cleared — the market pays!', 1022, 346, 13,
      next ? '#f4ecd8' : '#9fe8a8', undefined, '700');
  }
  if (G.mode === 'fight') drawTensionMeter();
  if (G.mode === 'charging') drawPowerMeter();
  drawBottomBar();
  if (G.messageT > 0 && G.message) {
    const w = Math.min(920, 34 + G.message.length * 9.6);
    pill(640 - w / 2, G.mode === 'fight' ? 168 : 116, w, 44, 'rgba(20,16,8,0.88)');
    text(G.message, 640, (G.mode === 'fight' ? 168 : 116) + 23, 19, '#ffe9a8', 'center', '800');
  }
}

function drawLedgerPanel() {
  const x = 1006, y = 118, w = 260;
  const rows = G.basket.slice(-3);
  const h = 58 + Math.max(1, rows.length) * 27 + 34;
  panel(x, y, w, h, 'rgba(24,20,12,0.88)');
  text("TONIGHT'S LEDGER", x + 16, y + 24, 17, '#ffd34d');
  text(`${G.catchesTonight} fish`, x + w - 16, y + 24, 16, '#f4ecd8', 'right');
  ctx.strokeStyle = 'rgba(255,211,77,0.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + 14, y + 40); ctx.lineTo(x + w - 14, y + 40); ctx.stroke();
  if (!rows.length) text('No catch yet — cast!', x + 16, y + 62, 16, 'rgba(244,236,216,0.7)');
  rows.forEach((c, i) => {
    const ry = y + 60 + i * 27;
    text(c.name.length > 17 ? c.name.slice(0, 16) + '…' : c.name, x + 14, ry, 14.5, RARITY_COLORS[c.rarity]);
    text(`${c.kg.toFixed(1)}kg ${c.coins}c`, x + w - 12, ry, 14.5, '#ffe9a8', 'right');
  });
  const ty = y + h - 20;
  text(`DAY'S WORTH  ${ledgerValue()} coins`, x + w / 2, ty, 17, '#9fe8a8', 'center', '900');
}

// The market's contract board: three jobs pinned up every night.
function drawContractBoard(x, y, w) {
  panel(x, y, w, 30 + G.contracts.length * 42, 'rgba(30,24,12,0.92)');
  text('📜 TONIGHT\'S CONTRACTS', x + 16, y + 25, 16.5, '#ffd34d', undefined, '900');
  text(`${G.contracts.filter((c) => c.done).length}/3`, x + w - 16, y + 25, 16, '#9fe8a8', 'right', '900');
  G.contracts.forEach((c, i) => {
    const ry = y + 48 + i * 42;
    text(c.done ? '✓' : '▸', x + 16, ry, 17, c.done ? '#9fe8a8' : '#ffd34d', undefined, '900');
    text(c.label, x + 38, ry, 15.5, c.done ? 'rgba(159,232,168,0.9)' : '#f4ecd8', undefined, '800');
    text(`${c.hint} · ${contractProgressText(c)}`, x + 38, ry + 19, 12.5, 'rgba(191,232,255,0.85)');
  });
}

function drawTensionMeter() {
  const x = 370, y = 66, w = 540, h = 34;
  pill(x - 8, y - 8, w + 16, h + 44, 'rgba(7,14,28,0.88)');
  text('LINE TENSION', x + 4, y + 12, 17, '#f4ecd8');
  const label = G.surge === 'surge' ? '⚠ SURGE — EASE OFF!' : G.surge === 'warning' ? 'It gathers itself…' : G.holding ? 'Reeling…' : 'HOLD to reel';
  text(label, x + w - 4, y + 12, 18, G.surge === 'surge' ? '#ff8a7a' : '#ffe9a8', 'right', '900');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y + 26, w, 17, 8); ctx.fill();
  const t = clamp(G.tension, 0, 100) / 100;
  ctx.fillStyle = t > 0.8 ? '#ff5c4a' : t > 0.58 ? '#ffb84d' : '#7fd08a';
  ctx.beginPath(); ctx.roundRect(x, y + 26, Math.max(14, w * t), 17, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,92,74,0.55)';
  ctx.fillRect(x + w * 0.86, y + 26, w * 0.14, 17);
  text('SNAP', x + w - 6, y + 35, 12, '#fff', 'right', '900');
  if (G.slack > 25) text(`SLACK ${Math.round(G.slack)}% — it will shake free!`, x + w / 2, y + 58, 16, '#8fd0ff', 'center', '900');
  // Fish distance
  text(`FISH ${Math.round(G.fishDist * 38)} m out`, x + 4, y + 58, 15, '#bfe8ff');
}

function drawPowerMeter() {
  const x = 430, y = 560, w = 420;
  pill(x - 10, y - 34, w + 20, 74, 'rgba(7,14,28,0.88)');
  text('CAST POWER — release to throw!', x + w / 2, y - 14, 18, '#ffe9a8', 'center', '900');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y + 2, w, 20, 10); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd08a'); grad.addColorStop(0.65, '#ffd34d'); grad.addColorStop(1, '#ff8a5c');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y + 2, Math.max(16, w * G.power), 20, 10); ctx.fill();
  text('shallows', x + 4, y + 36, 13, 'rgba(244,236,216,0.8)');
  text('deep reach → big fish', x + w - 4, y + 36, 13, '#ffd9a8', 'right');
}

function drawBottomBar() {
  ctx.fillStyle = 'rgba(6,12,24,0.88)';
  ctx.fillRect(0, H - 66, W, 66);
  ctx.strokeStyle = 'rgba(255,211,77,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, H - 66); ctx.lineTo(W, H - 66); ctx.stroke();
  FISHING_SPOTS.forEach((spot, i) => {
    const x = 12 + i * 132;
    button(x, H - 56, 124, 46, `${i + 1} ${spot.name}`, () => { if (G.mode === 'idle') { G.spot = i; say(`${spot.name}: ${spot.hint}`); sfx.playUiClick(); } },
      { size: 12.5, hot: G.spot === i, fill: G.spot === i ? 'rgba(84,62,20,0.96)' : undefined, color: G.spot === i ? '#ffe9a8' : undefined });
  });
  button(812, H - 56, 196, 46, `🎣 ${lure().name}`, () => cycleLure(1), { size: 13.5 });
  button(1016, H - 56, 118, 46, '📒 LOG [L]', () => openOverlay('log'), { size: 15 });
  button(1142, H - 56, 126, 46, '🏪 SHOP [B]', () => openOverlay('shop'), { size: 15 });
  const prompt = {
    idle: G.tutorial ? 'HOLD Space / mouse to charge your cast — release to throw. Pick a spot with 1–6.' : 'HOLD to charge cast',
    charging: 'Release to cast!',
    waiting: 'Wait for the bobber to plunge…',
    bite: 'NOW! Press Space / click to set the hook!',
    fight: 'HOLD to reel in the calm — RELEASE through the surge!',
    caught: 'A catch for the ledger!',
  }[G.mode];
  if (prompt && ['idle', 'waiting', 'bite', 'fight'].includes(G.mode)) {
    const w = 40 + prompt.length * 9.4;
    pill(640 - w / 2, H - 112, w, 38, G.mode === 'bite' ? 'rgba(90,50,8,0.94)' : 'rgba(7,14,28,0.85)');
    text(prompt, 640, H - 92, 18, G.mode === 'bite' ? '#ffd34d' : '#f4ecd8', 'center', '900');
  }
  text(`${rod().name} · ${LURE_TYPE_LABELS[lure().type]} lure`, 14, H - 92, 14, 'rgba(244,236,216,0.75)');
}

function cycleLure(dir) {
  const owned = [...G.ownedLures].sort((a, b) => a - b);
  const at = owned.indexOf(G.lure);
  G.lure = owned[(at + dir + owned.length) % owned.length];
  say(`${lure().name} (${LURE_TYPE_LABELS[lure().type]}) — ${lure().blurb}`);
  sfx.playUiClick();
}
function openOverlay(mode) {
  if (['fight', 'bite', 'casting', 'charging'].includes(G.mode)) { say('Not while a fish is on the line!'); return; }
  G.returnMode = G.mode === 'caught' ? 'idle' : G.mode;
  G.mode = mode;
  sfx.playUiClick();
}
function closeOverlay() { G.mode = G.returnMode === 'title' ? 'title' : 'idle'; }

// ---------------------------------------------------------------- overlays
function drawTitle() {
  // A leaping golden koi behind the title sells the whole game
  const leapY = 545 - Math.abs(Math.sin(G.time * 0.9)) * 70;
  drawFish(ctx, FISH_SPECIES[23], 1010, leapY, 205, -0.4 + Math.sin(G.time * 0.9) * 0.35,
    { flip: true, glowPulse: 0.8, tailBeat: G.time * 10 });
  drawLine({ x: ROD_TIP.x, y: ROD_TIP.y }, 945, leapY - 18, 42);
  ctx.fillStyle = 'rgba(5,10,22,0.42)'; ctx.fillRect(0, 0, W, H);
  text('LANTERN', 640, 128, 92, '#ffd34d', 'center', '900');
  text('L E D G E R', 640, 208, 92, '#f4ecd8', 'center', '900');
  text('Fish the night tide. Sell at dawn. Every catch, priced in the book.', 640, 272, 25, '#bfe8ff', 'center', '700');
  const chips = ['24 species', '6 spots', '4 rods', '12 lures', '3 nightly contracts', '🏮 festival nights ×2', 'tension reel'];
  let cx = 640 - chips.reduce((s, c) => s + c.length * 10.5 + 34, 0) / 2;
  for (const chip of chips) {
    const w = chip.length * 10.5 + 26;
    pill(cx, 300, w, 40, 'rgba(10,20,38,0.9)');
    text(chip, cx + w / 2, 321, 18, '#ffe9a8', 'center', '800');
    cx += w + 10;
  }
  button(520, 372, 240, 64, '▶  CAST OFF', () => { startNight(1); }, { size: 27, hot: true, fill: 'rgba(120,80,16,0.97)', color: '#fff3c8' });
  panel(300, 462, 680, 168, 'rgba(8,15,30,0.9)');
  text('HOW TO FISH THE NIGHT', 640, 490, 19, '#ffd34d', 'center', '900');
  const lines = [
    'HOLD Space / mouse to charge the cast, RELEASE to throw it far.',
    'When the bobber plunges and “!” flashes — press to set the hook.',
    'HOLD to reel in the calm, RELEASE through the surge, or the line snaps.',
    'Log every catch, clear the 3 contracts — festival nights pay double!',
  ];
  lines.forEach((l, i) => text(l, 640, 522 + i * 27, 17.5, '#e8e0cc', 'center', '600'));
  text('Keys: 1–6 spots · Q/E lure · L logbook · B shop · M mute', 640, 668, 16, 'rgba(244,236,216,0.8)', 'center');
}

function drawCaughtCard() {
  const c = G.lastCatch;
  if (!c) return;
  ctx.fillStyle = 'rgba(5,10,22,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(365, 118, 550, 468);
  text('✦ LANDED ✦', 640, 166, 22, '#ffd34d', 'center', '900');
  const halo = ctx.createRadialGradient(640, 272, 8, 640, 272, 200);
  halo.addColorStop(0, RARITY_COLORS[c.rarity] + '44'); halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(640, 272, 200, 0, Math.PI * 2); ctx.fill();
  drawFish(ctx, c.species, 640, 272, 330, Math.sin(G.time * 2.4) * 0.06, { glowPulse: 0.7, tailBeat: G.time * 8 });
  if (c.isNew) {
    pill(742, 168, 150, 40, 'rgba(120,80,16,0.97)');
    text('NEW SPECIES!', 817, 189, 17, '#fff3c8', 'center', '900');
  }
  text(c.name, 640, 392, 40, RARITY_COLORS[c.rarity], 'center', '900');
  text(`${RARITY_NAMES[c.rarity]} · ${c.spot} · ${c.clock}`, 640, 428, 18, '#bfe8ff', 'center');
  text(`${c.kg.toFixed(2)} kg    ${c.cm} cm    🪙 ${c.coins} coins`, 640, 466, 27, '#ffe9a8', 'center', '900');
  text(`“${c.species.note}”`, 640, 502, 17, 'rgba(244,236,216,0.85)', 'center', '600');
  text(`Catch #${G.catchesTonight} tonight · ledger now ${ledgerValue()}c · collection ${G.collection.size}/24`, 640, 532, 16, '#9fe8a8', 'center');
  const doneN = G.contracts.filter((c) => c.done).length;
  if (G.contracts.length) text(`📜 contracts ${doneN}/3 cleared · +${G.contractBonusTonight}c paid tonight`, 640, 556, 15.5, '#ffd9a8', 'center', '800');
  if (c.festival) text('🏮 festival price ×2 — the village pays double tonight', 640, 580, 15.5, '#ffb84d', 'center', '900');
  button(520, 596, 240, 50, 'CAST AGAIN ▸', () => { G.mode = 'idle'; G.tutorial = false; }, { size: 21, hot: true, fill: 'rgba(120,80,16,0.97)', color: '#fff3c8' });
}

function drawLogbook(x = 90, y = 66, w = 1100, h = 568) {
  panel(x, y, w, h, 'rgba(26,21,13,0.97)');
  text('📒 THE LANTERN LEDGER — LOGBOOK', x + 30, y + 38, 28, '#ffd34d', undefined, '900');
  text(`Night ${G.night} · ${G.catchesTonight} catches · ${G.kgTonight.toFixed(1)} kg · worth ${ledgerValue()}c of ${nightlyTargetCoins(G.night)}c target`,
    x + 30, y + 74, 18, '#e8e0cc');
  // Left: tonight's entries
  const lx = x + 30, ly = y + 104;
  text('TONIGHT\'S ENTRIES', lx, ly, 17, '#ffd34d', undefined, '900');
  const entries = [...G.basket].slice(-8);
  if (!entries.length) text('Nothing yet. The first cast writes the first line.', lx, ly + 34, 16.5, 'rgba(244,236,216,0.75)');
  entries.forEach((c, i) => {
    const ry = ly + 32 + i * 30;
    text(`${c.clock}`, lx, ry, 15.5, 'rgba(244,236,216,0.65)');
    text(c.name, lx + 62, ry, 16.5, RARITY_COLORS[c.rarity]);
    text(`${c.kg.toFixed(2)}kg`, lx + 300, ry, 16, '#e8e0cc', 'right');
    text(`${c.coins}c`, lx + 372, ry, 16.5, '#ffe9a8', 'right', '900');
    text(c.spot, lx + 390, ry, 14.5, 'rgba(191,232,255,0.8)');
  });
  if (G.contracts.length) drawContractBoard(lx, ly + 32 + 8 * 30 + 6, 520);
  const fy = y + h - 66;
  ctx.strokeStyle = 'rgba(255,211,77,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(lx, fy - 22); ctx.lineTo(x + w - 30, fy - 22); ctx.stroke();
  text(`Basket unsold ${basketValue()}c · sold tonight ${G.soldTonight}c · DAY'S WORTH ${ledgerValue()} coins · wallet 🪙 ${G.coins}`,
    lx, fy + 8, 18, '#9fe8a8', undefined, '900');
  // Right: collection of 24
  const gx = x + 620, gy = y + 104;
  text(`COLLECTION ${G.collection.size}/24 SPECIES`, gx, gy, 17, '#ffd34d', undefined, '900');
  FISH_SPECIES.forEach((sp, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const cx = gx + col * 228, cy = gy + 30 + row * 31;
    const got = G.collection.has(sp.name);
    if (got) drawFish(ctx, sp, cx + 26, cy, 46, 0, { tailBeat: G.time * 5 + i });
    else drawFish(ctx, sp, cx + 26, cy, 46, 0, { silhouette: true });
    text(got ? sp.name : '· · · unknown · · ·', cx + 56, cy - 6, 14.5, got ? RARITY_COLORS[sp.rarity] : 'rgba(244,236,216,0.45)');
    text(got ? `best ${G.collection.get(sp.name).toFixed(2)} kg` : sp.note, cx + 56, cy + 11, 12, 'rgba(244,236,216,0.6)');
  });
}

function drawShop(x = 70, y = 56, w = 1140, h = 588, compact = false) {
  panel(x, y, w, h, 'rgba(12,22,30,0.97)');
  text('🏪 DAWN MARKET — sell the night, buy the next cast', x + 28, y + 36, 27, '#ffd34d', undefined, '900');
  text(`Wallet 🪙 ${G.coins} · basket worth ${basketValue()}c · tonight's ledger ${ledgerValue()}c`, x + 28, y + 70, 18, '#e8e0cc');
  button(x + w - 268, y + 20, 240, 50, `SELL CATCH +${basketValue()}c`, sellBasket,
    { size: 19, hot: basketValue() > 0, fill: 'rgba(46,96,52,0.97)', color: '#d8ffd8' });
  // Rods column
  const rx = x + 28, ry = y + 104;
  text('RODS — gear changes the cast', rx, ry, 17, '#ffd34d', undefined, '900');
  RODS.forEach((r, i) => {
    const yy = ry + 24 + i * 74;
    const owned = G.ownedRods.has(i), equipped = G.rod === i;
    panel(rx, yy, 500, 64, equipped ? 'rgba(84,62,20,0.92)' : 'rgba(20,34,54,0.92)');
    text(r.name, rx + 16, yy + 20, 19, equipped ? '#ffe9a8' : '#f4ecd8', undefined, '900');
    text(`${r.blurb}  Cast +${Math.round(r.castBonus * 100)}% · line grace ×${r.tensionGrace}`, rx + 16, yy + 45, 14.5, 'rgba(232,224,204,0.85)');
    button(rx + 384, yy + 12, 102, 40, equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `🪙 ${r.price}`, () => buyRod(i),
      { size: 15, disabled: equipped, hot: !owned && G.coins >= r.price });
  });
  // Lures grid
  const lx = x + 556, ly = y + 104;
  text('12 LURES — four families fish cannot resist', lx, ly, 17, '#ffd34d', undefined, '900');
  LURES.forEach((l, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const xx = lx + col * 282, yy = ly + 24 + row * 62;
    const owned = G.ownedLures.has(i), equipped = G.lure === i;
    panel(xx, yy, 270, 54, equipped ? 'rgba(84,62,20,0.92)' : 'rgba(20,34,54,0.92)');
    text(l.name, xx + 12, yy + 17, 16, equipped ? '#ffe9a8' : '#f4ecd8', undefined, '900');
    text(`${LURE_TYPE_LABELS[l.type]} · rare +${Math.round(l.rareBonus * 100)}%`, xx + 12, yy + 38, 13, '#bfe8ff');
    button(xx + 176, yy + 9, 82, 36, equipped ? 'ON LINE' : owned ? 'TIE ON' : `🪙 ${l.price}`, () => buyLure(i),
      { size: 13.5, disabled: equipped, hot: !owned && G.coins >= l.price });
  });
  if (!compact) text('Tip: glow for deep-night rarities, grub for catfish, spoon for pike, fly at dusk & dawn. Esc / B to return to the water.',
    x + 28, y + h - 26, 15.5, 'rgba(244,236,216,0.8)');
}

function drawLogShop() {
  // Combined frame: logbook left, dawn market right — what the day was worth,
  // and what it buys. (Also reachable in play: L then B shows each in full.)
  ctx.fillStyle = 'rgba(5,10,22,0.35)'; ctx.fillRect(0, 0, W, H);
  // --- Logbook (left)
  panel(24, 84, 600, 552, 'rgba(26,21,13,0.97)');
  text('📒 LOGBOOK — TONIGHT', 52, 122, 27, '#ffd34d', undefined, '900');
  text(`Night ${G.night}${isFestivalNight(G.night) ? ' 🏮 festival ×2' : ''} · ${G.catchesTonight} catches counted · ${G.kgTonight.toFixed(1)} kg`, 52, 156, 18, '#e8e0cc');
  [...G.basket].slice(-6).forEach((c, i) => {
    const ry = 192 + i * 34;
    text(c.clock, 52, ry, 16, 'rgba(244,236,216,0.65)');
    text(c.name, 118, ry, 18, RARITY_COLORS[c.rarity], undefined, '800');
    text(`${c.kg.toFixed(2)} kg`, 430, ry, 17, '#e8e0cc', 'right');
    text(`${c.coins}c`, 512, ry, 18, '#ffe9a8', 'right', '900');
    text(c.spot, 612, ry, 11, 'rgba(191,232,255,0.85)', 'right');
  });
  ctx.strokeStyle = 'rgba(255,211,77,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(52, 404); ctx.lineTo(596, 404); ctx.stroke();
  text(`DAY'S WORTH  ${ledgerValue()} coins`, 52, 432, 24, '#9fe8a8', undefined, '900');
  text(`target ${nightlyTargetCoins(G.night)}c ✓ beaten · collection ${G.collection.size}/24 species`, 52, 458, 16, '#bfe8ff');
  if (G.contracts.length) drawContractBoard(52, 472, 544);
  // --- Dawn market (right)
  panel(644, 84, 612, 552, 'rgba(12,22,30,0.97)');
  text('🏪 DAWN MARKET', 672, 122, 27, '#ffd34d', undefined, '900');
  text(`wallet 🪙 ${G.coins}`, 1228, 122, 19, '#ffe9a8', 'right', '900');
  button(672, 142, 556, 52, `SELL THE NIGHT'S CATCH  +${basketValue()} coins`, sellBasket,
    { size: 21, hot: true, fill: 'rgba(46,96,52,0.97)', color: '#d8ffd8' });
  text('RODS — gear changes the cast', 672, 224, 16, '#ffd34d', undefined, '900');
  RODS.forEach((r, i) => {
    const yy = 252 + i * 40;
    const equipped = G.rod === i, owned = G.ownedRods.has(i);
    text(r.name, 672, yy, 18, equipped ? '#ffe9a8' : '#f4ecd8', undefined, '800');
    text(`cast +${Math.round(r.castBonus * 100)}% · grace ×${r.tensionGrace}`, 900, yy, 15, '#bfe8ff');
    button(1128, yy - 16, 100, 34, equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `🪙 ${r.price}`, () => buyRod(i),
      { size: 13.5, disabled: equipped, hot: !owned && G.coins >= r.price });
  });
  text('12 LURES — glow · grub · spoon · fly', 672, 428, 16, '#ffd34d', undefined, '900');
  LURES.forEach((l, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const xx = 672 + col * 284, yy = 458 + row * 30;
    const equipped = G.lure === i, owned = G.ownedLures.has(i);
    text(`${equipped ? '▸ ' : ''}${l.name}`, xx, yy, 15.5, equipped ? '#ffe9a8' : owned ? '#e8e0cc' : 'rgba(244,236,216,0.75)');
    text(owned ? LURE_TYPE_LABELS[l.type] : `🪙 ${l.price}`, xx + 268, yy, 14.5, owned ? '#8fd0ff' : '#ffe9a8', 'right', '800');
  });
}

function drawDawn() {
  ctx.fillStyle = 'rgba(40,24,10,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(340, 92, 600, 490);
  text('🌅 DAWN — THE MARKET OPENS', 640, 134, 30, '#ffd34d', 'center', '900');
  text(`Night ${G.night} is written in the ledger.`, 640, 170, 19, '#bfe8ff', 'center');
  const rows = [
    ['Catches counted', `${G.catchesTonight} fish · ${G.kgTonight.toFixed(1)} kg`],
    ['Sold at dawn', `${G.soldTonight} coins`],
    ['Nightly target', `${nightlyTargetCoins(G.night)} coins`],
    ['New species', G.newTonight.length ? G.newTonight.join(', ') : 'none tonight'],
    ['Best catch', G.bestTonight ? `${G.bestTonight.name} — ${G.bestTonight.kg.toFixed(2)} kg, ${G.bestTonight.coins}c` : '—'],
    ['Collection', `${G.collection.size} / 24 species`],
    ['Contracts cleared', `${G.contracts.filter((c) => c.done).length} / 3 · +${G.contractBonusTonight}c bonus`],
    ...(isFestivalNight(G.night) ? [['Festival night', '🏮 every fish paid ×2']] : []),
    ['Heaviest ever', G.bestEver ? `${G.bestEver.name} — ${G.bestEver.kg.toFixed(2)} kg` : '—'],
    ['Wallet', `🪙 ${G.coins} coins`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 212 + i * 33;
    text(k, 400, y, 19, 'rgba(244,236,216,0.8)');
    text(v, 880, y, 19, '#ffe9a8', 'right', '900');
  });
  pill(470, 532, 340, 44, G.dawnPaid ? 'rgba(46,96,52,0.97)' : 'rgba(96,52,40,0.97)');
  text(G.dawnPaid ? '✦ NIGHT PAID IN FULL ✦' : 'SHORT OF TARGET — fish deeper tomorrow', 640, 555, G.dawnPaid ? 20 : 16, '#fff3c8', 'center', '900');
  button(500, 592, 280, 58, `▶ NIGHT ${G.night + 1}`, () => startNight(G.night + 1),
    { size: 24, hot: true, fill: 'rgba(120,80,16,0.97)', color: '#fff3c8' });
}

// ---------------------------------------------------------------- render
function draw() {
  buttons = [];
  const tip = drawScene();
  drawLineAndBobber(tip);
  if (G.mode === 'title') { drawTitle(); return; }
  drawHud();
  if (G.mode === 'caught') drawCaughtCard();
  else if (G.mode === 'log') { ctx.fillStyle = 'rgba(5,10,22,0.4)'; ctx.fillRect(0, 0, W, H); drawLogbook(); button(1050, 646, 180, 46, 'BACK [Esc]', closeOverlay, { size: 16 }); }
  else if (G.mode === 'shop') { ctx.fillStyle = 'rgba(5,10,22,0.4)'; ctx.fillRect(0, 0, W, H); drawShop(); }
  else if (G.mode === 'logshop') drawLogShop();
  else if (G.mode === 'dawn') drawDawn();
}

// ---------------------------------------------------------------- input
function press() {
  if (G.mode === 'idle') beginCharge();
  else if (G.mode === 'bite') hookFish();
  else if (G.mode === 'fight') G.holding = true;
}
function release() {
  if (G.mode === 'charging') releaseCast();
  G.holding = false;
}
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  const b = [...buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (b) { b.action(); return; }
  press();
});
window.addEventListener('pointerup', release);
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') {
    e.preventDefault();
    if (G.mode === 'title') startNight(1);
    else if (G.mode === 'caught') { G.mode = 'idle'; G.tutorial = false; }
    else if (G.mode === 'dawn') startNight(G.night + 1);
    else press();
  } else if (k >= '1' && k <= '6' && G.mode === 'idle') {
    G.spot = Number(k) - 1;
    say(`${FISHING_SPOTS[G.spot].name}: ${FISHING_SPOTS[G.spot].hint}`);
  } else if (k === 'q') cycleLure(-1);
  else if (k === 'e') cycleLure(1);
  else if (k === 'l') G.mode === 'log' ? closeOverlay() : openOverlay('log');
  else if (k === 'b') G.mode === 'shop' ? closeOverlay() : openOverlay('shop');
  else if (k === 'm') { sfx.setMuted(!sfx.isMuted()); say(sfx.isMuted() ? 'Sound off' : 'Sound on'); }
  else if (k === 'escape' && ['log', 'shop'].includes(G.mode)) closeOverlay();
});
window.addEventListener('keyup', (e) => { if (e.key === ' ') release(); });

// ---------------------------------------------------------------- staged screenshots
function stageSampleLedger() {
  const samples = [
    ['Lantern Minnow', 0.32, 19, 14], ['Jetty Perch', 1.18, 41, 43], ['Lily Tench', 2.31, 52, 103],
    ['Moonpool Trout', 1.74, 49, 111], ['Ember Koi', 2.86, 57, 246], ['Velvet Bream', 3.42, 61, 254],
    ['Ghost Carp', 5.9, 74, 440], ['Golden Lantern Koi', 3.18, 63, 983],
  ];
  G.basket = samples.map(([name, kg, cm, coins], i) => ({
    name, kg, cm, coins, spot: FISHING_SPOTS[i % 6].name, clock: clockForProgress(0.15 + i * 0.09),
    rarity: FISH_SPECIES.find((s) => s.name === name).rarity,
  }));
  G.catchesTonight = 14; G.kgTonight = 38.2; G.soldTonight = 0;
  G.coins = 486; G.night = 3; G.rod = 2; G.lure = 2;
  G.ownedRods = new Set([0, 1, 2]); G.ownedLures = new Set([0, 1, 2, 3, 6, 9]);
  for (const [name, kg] of samples) G.collection.set(name, kg);
  for (const name of ['Reed Dace', 'Mud Gudgeon', 'Silver Bleak', 'Copper Roach', 'Glass Eel', 'Barge Catfish', 'Striped Pikelet', 'Lanternfish Elder', 'Sapphire Grayling', 'Paper Moonfish']) {
    G.collection.set(name, 1.2);
  }
  G.contracts = [
    { kind: 'species', species: 'Ghost Carp', goal: 1, progress: 1, done: true, bonus: 390,
      label: 'Land a Ghost Carp', hint: 'Lily Shallows · deep · grub lure' },
    { kind: 'weight', kg: 3.0, goal: 1, progress: 1, done: true, bonus: 300,
      label: 'Land one fish of 3.0 kg or more', hint: 'Deep reach, heavy water, read the surge' },
    { kind: 'rarity', goal: 1, progress: 0, done: false, bonus: 380,
      label: 'Land a RARE or better fish', hint: 'Glow lures in deep night bend the odds' },
  ];
  G.contractBonusTonight = 690;
  G.bestEver = { name: 'Ghost Carp', kg: 5.9 };
}
function stageShot(name) {
  stageSampleLedger();
  if (name === 'hero') {
    G.mode = 'fight'; G.spot = 2; G.progress = 0.86; // dawn, golden koi water
    G.weather = { id: 'calm', label: 'Calm', hint: '' };
    G.fish = FISH_SPECIES[23]; // Golden Lantern Koi, legendary
    G.bobber = { x: 980, y: 420, tx: 980, ty: 420, dip: 1 };
    G.castDist = 0.82; G.fishDist = 0.62; G.tension = 83; G.surge = 'surge'; G.holding = false;
    G.leapT = 0.42; G.time = 12.4;
    say('LEGENDARY on the line — ease off through the surge!', 99);
    splash(800, 500, 22); addRipple(800, 512, 90); addRipple(800, 512, 55);
  } else if (name === 'title') {
    G.mode = 'title'; G.spot = 5; G.progress = 0.62; G.time = 9.2;
  } else if (name === 'logshop') {
    G.mode = 'logshop'; G.spot = 5; G.progress = 0.93; G.time = 7.7;
  } else if (name === 'catch') {
    G.mode = 'caught'; G.spot = 3; G.progress = 0.7; G.time = 5.1;
    const sp = FISH_SPECIES[22]; // The Ledger Leviathan
    G.lastCatch = { name: sp.name, kg: 16.84, cm: 148, coins: 3576, festival: true, spot: 'Deep Channel', clock: '02:40', rarity: 4, species: sp, isNew: true };
    G.basket.push({ name: sp.name, kg: 16.84, cm: 148, coins: 3576, festival: true, spot: 'Deep Channel', clock: '02:40', rarity: 4 });
    G.collection.set(sp.name, 16.84);
    G.catchesTonight = 15; G.kgTonight = 55.0;
  }
}

// ---------------------------------------------------------------- self-test (?test=1)
function runSelfTest() {
  const log = [];
  const step = (secs, hold = false) => {
    G.holding = hold;
    for (let t = 0; t < secs; t += 1 / 30) update(1 / 30);
  };
  startNight(1); log.push(`start:${G.mode}`);
  // Cast far, wait for bite, hook, fight with a read-the-surge strategy
  let landed = 0, lost = 0;
  for (let attempt = 0; attempt < 14 && landed < 3; attempt++) {
    if (G.mode === 'caught') G.mode = 'idle';
    if (G.mode !== 'idle') break;
    beginCharge(); step(0.72); releaseCast(); step(1.2);
    for (let t = 0; t < 16 && G.mode === 'waiting'; t += 0.25) step(0.25);
    if (G.mode !== 'bite') { log.push(`attempt${attempt}:no-bite(${G.mode})`); continue; }
    hookFish();
    for (let t = 0; t < 40 && G.mode === 'fight'; t += 0.2) {
      step(0.2, G.surge !== 'surge' && G.tension < 74);
    }
    if (G.mode === 'caught') { landed++; log.push(`attempt${attempt}:LANDED ${G.lastCatch.name} ${G.lastCatch.kg}kg ${G.lastCatch.coins}c`); }
    else { lost++; log.push(`attempt${attempt}:lost(${G.mode}) ${G.message}`); }
  }
  log.push(`catches=${G.catchesTonight} basket=${basketValue()}c collection=${G.collection.size}/24`);
  log.push(`contracts=${G.contracts.map((c) => `${c.kind}:${c.progress}/${c.goal}${c.done ? 'PAID' : ''}`).join(',')} bonus=${G.contractBonusTonight}c`);
  openOverlay('log'); log.push(`log:${G.mode}`); closeOverlay();
  openOverlay('shop'); sellBasket(); log.push(`shop-sell:coins=${G.coins}`);
  G.coins += 2000; buyRod(1); buyLure(1);
  log.push(`gear:rod=${RODS[G.rod].name} lure=${LURES[G.lure].name} coins=${G.coins}`);
  closeOverlay();
  G.progress = 0.999; step(1);
  log.push(`dawn:${G.mode} paid=${G.dawnPaid} coins=${G.coins}`);
  startNight(2); log.push(`night2:${G.mode} target=${nightlyTargetCoins(2)}`);
  // Festival night 3: prices double, banner shows.
  const festOk = isFestivalNight(3) && !isFestivalNight(2) && festivalPrice(100, 3) === 200 && festivalPrice(100, 2) === 100;
  log.push(`festival:${festOk ? 'x2-ok' : 'BROKEN'}`);
  // Mashing must fail: hold through every surge against the Leviathan.
  G.fish = FISH_SPECIES[22]; G.mode = 'fight'; G.fishDist = 0.9; G.tension = 30;
  G.surge = 'calm'; G.surgeT = 0.5; G.bobber = { tx: 1000, ty: 410, dip: 1 };
  for (let t = 0; t < 30 && G.mode === 'fight'; t += 0.2) step(0.2, true);
  log.push(`mash-vs-leviathan:${G.mode} (${G.message.slice(0, 34)}…)`);
  const mashFails = G.mode === 'idle';
  const verdict = landed >= 2 && mashFails && festOk ? 'TEST PASS' : 'TEST FAIL';
  document.title = verdict;
  document.getElementById('status').textContent = `${verdict} | ${log.join(' | ')}`;
  window.__ledgerTest = { verdict, log };
}

// ---------------------------------------------------------------- boot
if (SHOT) stageShot(SHOT);
draw();
if (params.get('test')) runSelfTest();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__ledger = G;
