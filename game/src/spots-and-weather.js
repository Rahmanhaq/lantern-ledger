// LANTERN LEDGER — six fishing spots, four phases of the night, weather.
// Spots and times matter: each spot holds different species, the sky and
// water change colour through the night, and weather moves the fish.

export const FISHING_SPOTS = [
  { name: 'Reed Beds',      hint: 'Dace & pikelet in the reeds',   sky: ['#2b2a55', '#7a4a6d'], water: ['#1d3a52', '#0d2036'], accent: '#8fbf6f' },
  { name: 'Jetty Posts',    hint: 'Perch ambush the posts',        sky: ['#232a52', '#5d4a7a'], water: ['#1a3650', '#0c1e33'], accent: '#c9a86a' },
  { name: 'Lily Shallows',  hint: 'Tench, koi & the golden one',   sky: ['#2e2a58', '#8a5570'], water: ['#1e4250', '#0e2438'], accent: '#7fd08a' },
  { name: 'Deep Channel',   hint: 'Sturgeon, pike, the Leviathan', sky: ['#141a3d', '#3d3566'], water: ['#122c48', '#08182c'], accent: '#5ec8e6' },
  { name: 'Sunken Barge',   hint: 'Catfish & squidlings below',    sky: ['#1d2247', '#4d3f66'], water: ['#16324a', '#0a1c30'], accent: '#b8a8ff' },
  { name: 'Moonpool Mouth', hint: 'Trout, salmon & moonfish',      sky: ['#2a2f5e', '#7a5a80'], water: ['#1d3e58', '#0d2138'], accent: '#ffd9ec' },
];

// One night runs 18:00 -> 06:00. progress 0..1 maps to a clock + phase.
export const NIGHT_PHASES = [
  { id: 'dusk',  label: 'DUSK',       until: 0.22, skyGlow: '#ff9a5c' },
  { id: 'night', label: 'NIGHT',      until: 0.55, skyGlow: '#8fb8ff' },
  { id: 'deep',  label: 'DEEP NIGHT', until: 0.82, skyGlow: '#c792ff' },
  { id: 'dawn',  label: 'DAWN',       until: 1.01, skyGlow: '#ffc46b' },
];

export function phaseForProgress(progress) {
  for (const p of NIGHT_PHASES) if (progress < p.until) return p;
  return NIGHT_PHASES[NIGHT_PHASES.length - 1];
}

export function clockForProgress(progress) {
  const minutes = 18 * 60 + progress * 12 * 60;
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const WEATHERS = [
  { id: 'calm',   label: 'Calm',   hint: 'Glass water. Everything bites.' },
  { id: 'breeze', label: 'Breeze', hint: 'Flies dance — fly lures shine.' },
  { id: 'rain',   label: 'Rain',   hint: 'Deep fish rise in the rain.' },
  { id: 'moonlit', label: 'Moonlit', hint: 'Moonlight on the water — glow lures call the rare ones up.' },
];

export function rollWeather(rng) {
  const r = rng();
  return r < 0.38 ? WEATHERS[0] : r < 0.62 ? WEATHERS[1] : r < 0.84 ? WEATHERS[2] : WEATHERS[3];
}
