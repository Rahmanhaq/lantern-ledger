// LANTERN LEDGER — festival nights.
// Every third night the village floats paper lanterns on the water and the
// dawn market pays double for every fish: a festival night is the night to
// fish deep, clear contracts, and land the legendary you have been saving
// the good lure for. Rare fish also feed bolder under the lantern light.

export const FESTIVAL_EVERY = 3; // nights 3, 6, 9, … are festival nights
export const FESTIVAL_PRICE_MULT = 2; // market pays double per fish
export const FESTIVAL_RARE_BONUS = 0.35; // extra rare-fish pull on the cast

export function isFestivalNight(night) {
  return night % FESTIVAL_EVERY === 0;
}

// Price a landed fish: festival nights double the market value, and the
// ledger entry remembers it so the book shows why the night paid so well.
export function festivalPrice(coins, night) {
  return isFestivalNight(night) ? coins * FESTIVAL_PRICE_MULT : coins;
}

export function festivalBanner(night) {
  return isFestivalNight(night)
    ? '🏮 FESTIVAL NIGHT — market pays ×2, rare fish feed bold!'
    : '';
}
