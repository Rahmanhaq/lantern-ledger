// LANTERN LEDGER — drawing fish that look like their species.
// One parametric fish painter: body shape, colours and pattern come from
// fish-species.js, so a golden koi, a glass eel and a widowmaker pike each
// read differently in the water, on the line, and on the catch card.

export function drawFish(ctx, species, x, y, length, angle = 0, opts = {}) {
  const { flip = false, silhouette = false, glowPulse = 0, tailBeat = 0 } = opts;
  const h = length * ({ round: 0.46, long: 0.26, flat: 0.72, eel: 0.18, deep: 0.55 }[species.shape] || 0.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  const body = silhouette ? 'rgba(8,18,34,0.82)' : species.body;
  const accent = silhouette ? 'rgba(8,18,34,0.82)' : species.accent;
  if (!silhouette && species.pattern === 'glow') {
    const r = length * (0.75 + glowPulse * 0.15);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    g.addColorStop(0, 'rgba(255,214,110,0.42)');
    g.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  }
  const wag = Math.sin(tailBeat) * length * 0.06;
  // Tail fin, with rays so it reads as a fin and not a flag
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-length * 0.42, 0);
  ctx.quadraticCurveTo(-length * 0.62, -h * 0.75 + wag, -length * 0.7, -h * 0.55 + wag);
  ctx.quadraticCurveTo(-length * 0.58, wag * 0.4, -length * 0.7, h * 0.55 + wag);
  ctx.quadraticCurveTo(-length * 0.62, h * 0.75 + wag, -length * 0.42, 0);
  ctx.fill();
  if (!silhouette) {
    ctx.strokeStyle = 'rgba(10,20,30,0.28)';
    ctx.lineWidth = Math.max(1, length * 0.008);
    for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(-length * 0.44, wag * 0.3);
      ctx.quadraticCurveTo(-length * 0.58, h * f * 0.9 + wag, -length * 0.68, h * f * 1.05 + wag);
      ctx.stroke();
    }
  }
  // Body, shaded darker along the back so it sits in the night water
  if (silhouette) ctx.fillStyle = body;
  else {
    const bg = ctx.createLinearGradient(0, -h * 0.6, 0, h * 0.6);
    bg.addColorStop(0, body); bg.addColorStop(0.55, body); bg.addColorStop(1, accent);
    ctx.fillStyle = bg;
  }
  ctx.beginPath();
  ctx.moveTo(length * 0.52, 0);
  ctx.bezierCurveTo(length * 0.3, -h * 0.62, -length * 0.25, -h * 0.58, -length * 0.46, -h * 0.12);
  ctx.bezierCurveTo(-length * 0.5, 0, -length * 0.5, 0, -length * 0.46, h * 0.12);
  ctx.bezierCurveTo(-length * 0.25, h * 0.58, length * 0.3, h * 0.62, length * 0.52, 0);
  ctx.fill();
  // Belly sheen
  if (!silhouette) {
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.ellipse(length * 0.05, h * 0.22, length * 0.34, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dorsal fin
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(length * 0.12, -h * 0.42);
  ctx.quadraticCurveTo(-length * 0.05, -h * (species.shape === 'flat' ? 0.95 : 0.85), -length * 0.3, -h * 0.4);
  ctx.quadraticCurveTo(-length * 0.08, -h * 0.3, length * 0.12, -h * 0.42);
  ctx.fill();
  // Patterns, clipped roughly to the body band
  if (!silhouette) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, length * 0.48, h * 0.52, 0, 0, Math.PI * 2);
    ctx.clip();
    if (species.pattern === 'stripes' || species.pattern === 'bands') {
      ctx.fillStyle = accent;
      const n = species.pattern === 'bands' ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const bx = length * (0.34 - i * 0.13);
        ctx.fillRect(bx, -h * 0.6, length * 0.045, h * 1.2);
      }
    } else if (species.pattern === 'spots') {
      ctx.fillStyle = accent;
      const spots = [[0.3, -0.18], [0.12, 0.14], [-0.05, -0.22], [-0.22, 0.1], [0.2, 0.28], [-0.34, -0.12]];
      for (const [sx, sy] of spots) {
        ctx.beginPath(); ctx.arc(length * sx, h * sy, length * 0.045, 0, Math.PI * 2); ctx.fill();
      }
    } else if (species.pattern === 'glow') {
      ctx.fillStyle = '#ffe98a';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(length * (0.36 - i * 0.17), h * 0.05, length * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
      // Little lantern lure for the deep glow-fish
      ctx.strokeStyle = accent; ctx.lineWidth = Math.max(1.5, length * 0.012);
      ctx.beginPath();
      ctx.moveTo(length * 0.42, -h * 0.3);
      ctx.quadraticCurveTo(length * 0.62, -h * 0.85, length * 0.72, -h * 0.62);
      ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.arc(length * 0.72, -h * 0.58, length * 0.055, 0, Math.PI * 2); ctx.fill();
    }
    // Scale arcs over the flank — the detail that makes it a fish at a glance
    ctx.strokeStyle = 'rgba(10,20,30,0.20)';
    ctx.lineWidth = Math.max(1, length * 0.007);
    const sr = length * 0.055;
    for (let row = -2; row <= 2; row++) {
      for (let col = 0; col < 7; col++) {
        const sx = length * (0.24 - col * 0.095) + (Math.abs(row) % 2) * sr * 0.7;
        const sy = h * row * 0.19;
        ctx.beginPath(); ctx.arc(sx, sy, sr, -0.4, Math.PI * 0.75); ctx.stroke();
      }
    }
    ctx.restore();
    // Pectoral fin, beating against the current
    ctx.fillStyle = accent;
    ctx.save();
    ctx.translate(length * 0.16, h * 0.18);
    ctx.rotate(0.7 + Math.sin(tailBeat * 1.4) * 0.35);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-length * 0.16, h * 0.16, -length * 0.2, h * 0.42);
    ctx.quadraticCurveTo(-length * 0.05, h * 0.34, length * 0.03, h * 0.1);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Gill + eye + mouth
  if (!silhouette) {
    ctx.strokeStyle = 'rgba(10,20,30,0.35)';
    ctx.lineWidth = Math.max(1.5, length * 0.014);
    ctx.beginPath();
    ctx.arc(length * 0.3, 0, h * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#10202e';
    ctx.beginPath(); ctx.arc(length * 0.38, -h * 0.14, Math.max(2, length * 0.032), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(length * 0.39, -h * 0.17, Math.max(1, length * 0.013), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,30,0.55)';
    ctx.beginPath();
    ctx.arc(length * 0.5, h * 0.05, length * 0.045, 0.4, 2.2);
    ctx.stroke();
    // Whiskers for catfish-like round bottom dwellers
    if (species.name.includes('Catfish') || species.name.includes('Leviathan')) {
      ctx.strokeStyle = accent; ctx.lineWidth = Math.max(1.5, length * 0.012);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(length * 0.48, h * 0.08 * s);
        ctx.quadraticCurveTo(length * 0.66, h * 0.3 * s, length * 0.78, h * 0.22 * s);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}
