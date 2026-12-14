// LANTERN LEDGER — nightly contracts from the dawn market.
// Every night the market pins three contracts to the board: land a named
// species, land one fish over a weight, haul coins out of one spot, land a
// rare-or-better fish, or fill the basket with N fish. Completing one pays
// its bonus into the wallet on the spot and stamps the ledger, so a night
// is never just "catch anything" — the board tells you where to fish, with
// what, and what the day was worth beyond the basket.

import { FISH_SPECIES } from './fish-species.js';
import { FISHING_SPOTS } from './spots-and-weather.js';

// Roll the night's three contracts. rng() must return [0,1); night scales
// the targets and bonuses so later nights ask more and pay more.
export function rollNightlyContracts(rng, night) {
  const scale = 1 + (night - 1) * 0.45;
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const contracts = [];

  // 1. A named species the market wants tonight (uncommon or rarer).
  const wanted = pick(FISH_SPECIES.filter((s) => s.rarity >= 1 && s.rarity <= 3));
  contracts.push({
    kind: 'species', species: wanted.name, goal: 1, progress: 0, done: false,
    bonus: Math.round((120 + wanted.rarity * 90) * scale),
    label: `Land a ${wanted.name}`,
    hint: `${FISHING_SPOTS[wanted.spots[0]].name} · ${wanted.phase} · ${wanted.lure} lure`,
  });

  // 2. One heavy fish, or a rare-or-better landing.
  if (rng() < 0.55) {
    const kg = Math.round((2.5 + rng() * 2.5) * scale * 2) / 2;
    contracts.push({
      kind: 'weight', kg, goal: 1, progress: 0, done: false,
      bonus: Math.round(160 * scale),
      label: `Land one fish of ${kg.toFixed(1)} kg or more`,
      hint: 'Deep reach, heavy water, read the surge',
    });
  } else {
    contracts.push({
      kind: 'rarity', goal: 1, progress: 0, done: false,
      bonus: Math.round(200 * scale),
      label: 'Land a RARE or better fish',
      hint: 'Glow lures in deep night bend the odds',
    });
  }

  // 3. A spot haul or a full basket.
  if (rng() < 0.5) {
    const spot = Math.floor(rng() * FISHING_SPOTS.length);
    const coins = Math.round(220 * scale / 10) * 10;
    contracts.push({
      kind: 'spot-haul', spot, coins, goal: coins, progress: 0, done: false,
      bonus: Math.round(150 * scale),
      label: `Haul ${coins}c out of ${FISHING_SPOTS[spot].name}`,
      hint: FISHING_SPOTS[spot].hint,
    });
  } else {
    const count = Math.round(6 + night);
    contracts.push({
      kind: 'count', goal: count, progress: 0, done: false,
      bonus: Math.round(140 * scale),
      label: `Land ${count} fish tonight`,
      hint: 'Fast lures, shallow water, no dawdling',
    });
  }
  return contracts;
}

// Feed one landed catch into the board. Returns the contracts this catch
// completed (bonus still to be paid by the caller), mutating progress.
export function creditCatchToContracts(contracts, entry, spotIndex) {
  const completed = [];
  for (const c of contracts) {
    if (c.done) continue;
    if (c.kind === 'species' && entry.name === c.species) c.progress = 1;
    else if (c.kind === 'weight' && entry.kg >= c.kg) c.progress = 1;
    else if (c.kind === 'rarity' && entry.rarity >= 2) c.progress = 1;
    else if (c.kind === 'spot-haul' && spotIndex === c.spot) c.progress += entry.coins;
    else if (c.kind === 'count') c.progress += 1;
    if (c.progress >= c.goal) { c.done = true; completed.push(c); }
  }
  return completed;
}

// One-line progress for the board: "3/8", "140/220c", "✓ PAID +300c".
export function contractProgressText(c) {
  if (c.done) return `✓ PAID +${c.bonus}c`;
  if (c.kind === 'spot-haul') return `${c.progress}/${c.goal}c · pays +${c.bonus}c`;
  if (c.kind === 'count') return `${c.progress}/${c.goal} · pays +${c.bonus}c`;
  return `pays +${c.bonus}c`;
}
