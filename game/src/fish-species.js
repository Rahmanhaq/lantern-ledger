// LANTERN LEDGER — the 24 fish species of the night tide.
// Every species has its own drawn body (shape, colours, pattern), its own
// weight and price, and its own habits: which spots it haunts, which part
// of the night it feeds in, and which lure family it cannot resist.

export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['#b8c7c2', '#7fd08a', '#5ec8e6', '#c792ff', '#ffd34d'];

// shape: round | long | flat | eel | deep   pattern: plain|stripes|spots|glow|bands
// spots: indexes into FISHING_SPOTS   phase: dusk|night|deep|dawn|any
// lure: glow|grub|spoon|fly   fight: how hard it pulls (1 gentle .. 10 brutal)
export const FISH_SPECIES = [
  { name: 'Lantern Minnow',   rarity: 0, shape: 'long',  body: '#c9d66b', accent: '#fff3a6', pattern: 'glow',    minKg: 0.08, maxKg: 0.4,  price: 14,  spots: [0, 2, 5],    phase: 'any',   lure: 'glow',  fight: 1, note: 'Gathers under the lantern light.' },
  { name: 'Reed Dace',        rarity: 0, shape: 'long',  body: '#9db8a4', accent: '#e8f2d8', pattern: 'stripes', minKg: 0.15, maxKg: 0.7,  price: 16,  spots: [0, 2],       phase: 'dusk',  lure: 'fly',   fight: 2, note: 'Feeds at the reeds before dark.' },
  { name: 'Mud Gudgeon',      rarity: 0, shape: 'round', body: '#8a7a5c', accent: '#cbb98d', pattern: 'spots',   minKg: 0.2,  maxKg: 0.9,  price: 15,  spots: [0, 4],       phase: 'any',   lure: 'grub',  fight: 2, note: 'Hugs the mud by the sunken barge.' },
  { name: 'Jetty Perch',      rarity: 0, shape: 'deep',  body: '#6fae7e', accent: '#e6d98a', pattern: 'bands',   minKg: 0.3,  maxKg: 1.4,  price: 22,  spots: [1, 0],       phase: 'any',   lure: 'spoon', fight: 3, note: 'Ambushes from the jetty posts.' },
  { name: 'Silver Bleak',     rarity: 0, shape: 'long',  body: '#cfd8dc', accent: '#ffffff', pattern: 'plain',   minKg: 0.1,  maxKg: 0.5,  price: 18,  spots: [5, 1, 2],    phase: 'dawn',  lure: 'fly',   fight: 2, note: 'Flashes silver at first light.' },
  { name: 'Lily Tench',       rarity: 1, shape: 'round', body: '#4e7d4a', accent: '#b5d99a', pattern: 'plain',   minKg: 0.6,  maxKg: 2.6,  price: 26,  spots: [2],          phase: 'night', lure: 'grub',  fight: 4, note: 'Rolls among the lily pads at night.' },
  { name: 'Copper Roach',     rarity: 1, shape: 'deep',  body: '#b0703c', accent: '#f0c08a', pattern: 'spots',   minKg: 0.4,  maxKg: 1.8,  price: 28,  spots: [0, 1, 5],    phase: 'dusk',  lure: 'grub',  fight: 3, note: 'Copper flanks in the dusk light.' },
  { name: 'Glass Eel',        rarity: 1, shape: 'eel',   body: '#a8d8d0', accent: '#eafffb', pattern: 'glow',    minKg: 0.3,  maxKg: 1.6,  price: 34,  spots: [3, 4],       phase: 'deep',  lure: 'glow',  fight: 5, note: 'Nearly invisible in the deep channel.' },
  { name: 'Barge Catfish',    rarity: 1, shape: 'round', body: '#5c6470', accent: '#9aa5b1', pattern: 'plain',   minKg: 1.2,  maxKg: 5.5,  price: 24,  spots: [4, 3],       phase: 'night', lure: 'grub',  fight: 6, note: 'Sleeps in the barge, wakes hungry.' },
  { name: 'Moonpool Trout',   rarity: 1, shape: 'long',  body: '#7a9cc4', accent: '#f2c9d8', pattern: 'spots',   minKg: 0.5,  maxKg: 2.4,  price: 38,  spots: [5, 3],       phase: 'night', lure: 'fly',   fight: 5, note: 'Rises where the moonpool spills.' },
  { name: 'Striped Pikelet',  rarity: 1, shape: 'long',  body: '#5f8f5a', accent: '#e8f0b0', pattern: 'stripes', minKg: 0.7,  maxKg: 3.2,  price: 32,  spots: [0, 3],       phase: 'dawn',  lure: 'spoon', fight: 6, note: 'Strikes spoons at dawn in the reeds.' },
  { name: 'Ember Koi',        rarity: 2, shape: 'round', body: '#e07b39', accent: '#fff1d6', pattern: 'spots',   minKg: 0.8,  maxKg: 3.8,  price: 55,  spots: [2, 5],       phase: 'dusk',  lure: 'glow',  fight: 5, note: 'An escaped ornamental, worth a fortune.' },
  { name: 'Velvet Bream',     rarity: 2, shape: 'flat',  body: '#8d7bb8', accent: '#d9c9ff', pattern: 'plain',   minKg: 0.9,  maxKg: 4.2,  price: 48,  spots: [3, 1],       phase: 'deep',  lure: 'grub',  fight: 6, note: 'Deep-water bream, soft as velvet.' },
  { name: 'Lanternfish Elder',rarity: 2, shape: 'deep',  body: '#3f6d8e', accent: '#ffe98a', pattern: 'glow',    minKg: 0.6,  maxKg: 2.8,  price: 62,  spots: [3, 5],       phase: 'deep',  lure: 'glow',  fight: 6, note: 'Carries its own little lantern.' },
  { name: 'Rustjaw Chub',     rarity: 2, shape: 'round', body: '#96755a', accent: '#e0b48c', pattern: 'bands',   minKg: 1.0,  maxKg: 4.6,  price: 44,  spots: [1, 4],       phase: 'any',   lure: 'spoon', fight: 7, note: 'Bends hooks around the jetty.' },
  { name: 'Ghost Carp',       rarity: 2, shape: 'round', body: '#e8e4da', accent: '#ffffff', pattern: 'plain',   minKg: 2.0,  maxKg: 8.0,  price: 52,  spots: [2, 4],       phase: 'deep',  lure: 'grub',  fight: 8, note: 'White as a sheet after midnight.' },
  { name: 'Sapphire Grayling',rarity: 2, shape: 'long',  body: '#3c6fd9', accent: '#a8d8ff', pattern: 'stripes', minKg: 0.5,  maxKg: 2.2,  price: 68,  spots: [5, 3],       phase: 'dawn',  lure: 'fly',   fight: 6, note: 'A blue sail of a dorsal fin.' },
  { name: 'Ink Squidling',    rarity: 3, shape: 'eel',   body: '#4a3f78', accent: '#b8a8ff', pattern: 'spots',   minKg: 0.8,  maxKg: 3.4,  price: 85,  spots: [4, 3],       phase: 'deep',  lure: 'glow',  fight: 7, note: 'Inks the ledger if you are careless.' },
  { name: 'Gilded Sturgeon',  rarity: 3, shape: 'long',  body: '#a8894a', accent: '#ffe9a8', pattern: 'bands',   minKg: 3.0,  maxKg: 12.0, price: 78,  spots: [3],          phase: 'night', lure: 'grub',  fight: 9, note: 'Armoured, ancient, and very strong.' },
  { name: 'Aurora Salmon',    rarity: 3, shape: 'long',  body: '#7fd0c0', accent: '#ffb8d9', pattern: 'stripes', minKg: 1.6,  maxKg: 6.5,  price: 92,  spots: [5],          phase: 'dawn',  lure: 'spoon', fight: 9, note: 'Runs the moonpool mouth at dawn.' },
  { name: 'Widowmaker Pike',  rarity: 3, shape: 'long',  body: '#3e5c46', accent: '#cfe8b8', pattern: 'spots',   minKg: 2.5,  maxKg: 10.5, price: 88,  spots: [0, 3],       phase: 'deep',  lure: 'spoon', fight: 10, note: 'Read its surges or lose the line.' },
  { name: 'Paper Moonfish',   rarity: 3, shape: 'flat',  body: '#f0e6c8', accent: '#ffffff', pattern: 'glow',    minKg: 0.7,  maxKg: 3.0,  price: 110, spots: [5, 2],       phase: 'deep',  lure: 'fly',   fight: 7, note: 'Round and pale as the moon itself.' },
  { name: 'The Ledger Leviathan', rarity: 4, shape: 'eel', body: '#274b5c', accent: '#ffd34d', pattern: 'glow', minKg: 9.0, maxKg: 22.0, price: 160, spots: [3], phase: 'deep', lure: 'glow', fight: 10, note: 'The last page of every logbook.' },
  { name: 'Golden Lantern Koi', rarity: 4, shape: 'round', body: '#f2b63c', accent: '#fff6d8', pattern: 'glow', minKg: 1.5, maxKg: 6.0, price: 220, spots: [2, 5], phase: 'dawn', lure: 'glow', fight: 8, note: 'One golden catch can pay for the night.' },
];

export function speciesByName(name) {
  return FISH_SPECIES.find((s) => s.name === name) || FISH_SPECIES[0];
}

// Pick which species takes the bait: spot, phase of night, lure family,
// cast distance and weather all bend the odds. rng() must return [0,1).
export function rollSpeciesForCast({ spotIndex, phase, lureType, distance, weather, rareBonus }, rng) {
  const weighted = [];
  for (const sp of FISH_SPECIES) {
    if (!sp.spots.includes(spotIndex)) continue;
    let w = [100, 48, 20, 7, 2.2][sp.rarity];
    if (sp.phase === phase) w *= 2.2;
    else if (sp.phase !== 'any') w *= 0.35;
    if (sp.lure === lureType) w *= 1.9;
    // Far casts reach the big, deep fish; short casts stay with the small fry.
    if (distance > 0.72 && sp.maxKg > 3) w *= 1.9;
    if (distance < 0.35 && sp.maxKg > 5) w *= 0.25;
    if (weather === 'rain' && (sp.phase === 'deep' || sp.shape === 'eel')) w *= 1.6;
    if (weather === 'breeze' && sp.lure === 'fly') w *= 1.5;
    if (weather === 'moonlit' && sp.lure === 'glow') w *= 1.7;
    if (weather === 'moonlit' && sp.rarity >= 3) w *= 1.5;
    if (sp.rarity >= 2) w *= 1 + rareBonus;
    weighted.push([sp, w]);
  }
  let total = 0;
  for (const [, w] of weighted) total += w;
  let roll = rng() * total;
  for (const [sp, w] of weighted) {
    roll -= w;
    if (roll <= 0) return sp;
  }
  return weighted[weighted.length - 1][0];
}

// A caught fish: weight skews small, price is per-kilo with a rarity sheen.
export function weighCatch(species, rng) {
  const t = Math.pow(rng(), 1.6);
  const kg = species.minKg + (species.maxKg - species.minKg) * t;
  const cm = Math.round(14 + Math.cbrt(kg) * 26 + rng() * 4);
  // A floor per fish plus per-kilo value, so even a minnow is worth logging.
  const coins = Math.round(9 + species.rarity * 16 + kg * species.price * 1.3 * (0.9 + rng() * 0.25));
  return { kg: Math.round(kg * 100) / 100, cm, coins };
}
