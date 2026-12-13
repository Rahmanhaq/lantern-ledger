// LANTERN LEDGER — gear that changes the cast, and the dawn market shop.
// 4 rods (cast reach, tension tolerance, reel speed) and 12 lures in four
// families. The shop buys the night's catch and sells the gear; every price
// is shown, so the logbook always says what the day was worth.

export const RODS = [
  { name: 'Bamboo Pole',   price: 0,    castBonus: 0.00, tensionGrace: 1.00, reelSpeed: 1.00, blurb: 'Grandfather\'s pole. Honest.' },
  { name: 'Split-Cane Rod',price: 180,  castBonus: 0.10, tensionGrace: 1.25, reelSpeed: 1.15, blurb: 'Farther casts, kinder line.' },
  { name: 'Glassheart Rod',price: 520,  castBonus: 0.20, tensionGrace: 1.55, reelSpeed: 1.35, blurb: 'You feel every surge coming.' },
  { name: 'Dawnforged Rod',price: 1400, castBonus: 0.32, tensionGrace: 2.00, reelSpeed: 1.60, blurb: 'Forged for the Leviathan.' },
];

// type: glow|grub|spoon|fly — species prefer a family; tier adds rare luck.
export const LURES = [
  { name: 'Firefly Glow',   type: 'glow',  price: 0,   rareBonus: 0.00, biteSpeed: 1.00, blurb: 'A jar-light on a hook.' },
  { name: 'Moonmoth Glow',  type: 'glow',  price: 90,  rareBonus: 0.35, biteSpeed: 1.15, blurb: 'Pale wings, deep glow.' },
  { name: 'Leviathan Lamp', type: 'glow',  price: 420, rareBonus: 0.90, biteSpeed: 1.30, blurb: 'It hums in deep water.' },
  { name: 'Garden Grub',    type: 'grub',  price: 40,  rareBonus: 0.05, biteSpeed: 1.10, blurb: 'Catfish cannot refuse.' },
  { name: 'Barge Worm',     type: 'grub',  price: 150, rareBonus: 0.40, biteSpeed: 1.20, blurb: 'Fat, dark, irresistible.' },
  { name: 'Truffle Grub',   type: 'grub',  price: 480, rareBonus: 0.95, biteSpeed: 1.35, blurb: 'Smells like buried gold.' },
  { name: 'Tin Spoon',      type: 'spoon', price: 60,  rareBonus: 0.10, biteSpeed: 1.15, blurb: 'Flashes like a fleeing bleak.' },
  { name: 'Copper Spinner', type: 'spoon', price: 220, rareBonus: 0.50, biteSpeed: 1.30, blurb: 'Pikelet poison at dawn.' },
  { name: 'Widow Spoon',    type: 'spoon', price: 620, rareBonus: 1.10, biteSpeed: 1.45, blurb: 'For the Widowmaker herself.' },
  { name: 'Reed Fly',       type: 'fly',   price: 50,  rareBonus: 0.08, biteSpeed: 1.20, blurb: 'Tied from reed silk.' },
  { name: 'Dusk Mayfly',    type: 'fly',   price: 200, rareBonus: 0.45, biteSpeed: 1.35, blurb: 'Hatches exactly at dusk.' },
  { name: 'Paper Moon Fly', type: 'fly',   price: 560, rareBonus: 1.00, biteSpeed: 1.50, blurb: 'The moonfish rises for it.' },
];

export const LURE_TYPE_LABELS = { glow: 'GLOW', grub: 'GRUB', spoon: 'SPOON', fly: 'FLY' };

// Nightly earnings target: beat it and the ledger stamps the night PAID.
export function nightlyTargetCoins(night) {
  return 220 + (night - 1) * 160;
}
