// LANTERN LEDGER — synthesized WebAudio: plops, bites, reel clicks, coins.
// No audio files, no network. Starts on first user gesture; M mutes.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const playCastWhoosh = () => tone(700, 0.28, 'sine', 0.05, 220);
export const playBobberPlop = () => { tone(420, 0.16, 'sine', 0.14, 140); tone(840, 0.1, 'sine', 0.05, 300, 0.05); };
export const playNibble = () => tone(980, 0.07, 'triangle', 0.06);
export const playBiteAlarm = () => { tone(1240, 0.12, 'square', 0.07); tone(1560, 0.16, 'square', 0.07, null, 0.1); };
export const playHookSet = () => tone(300, 0.18, 'triangle', 0.16, 720);
export const playReelClick = () => tone(1900 + Math.random() * 500, 0.03, 'square', 0.025);
export const playLineSnap = () => tone(2200, 0.3, 'sawtooth', 0.1, 180);
export const playSplashLanded = () => { tone(500, 0.35, 'sine', 0.16, 120); tone(1000, 0.2, 'triangle', 0.08, 400, 0.08); };
export const playCoinSale = () => { tone(1320, 0.1, 'square', 0.06); tone(1760, 0.14, 'square', 0.06, null, 0.09); tone(2340, 0.2, 'square', 0.05, null, 0.18); };
export const playNewSpeciesChime = () => { [880, 1174, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, null, i * 0.11)); };
export const playUiClick = () => tone(760, 0.06, 'triangle', 0.05);
