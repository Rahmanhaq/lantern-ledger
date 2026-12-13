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
  // Tail fin
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-length * 0.42, 0);
  ctx.quadraticCurveTo(-length * 0.62, -h * 0.75 + wag, -length * 0.7, -h * 0.55 + wag);
  ctx.quadraticCurveTo(-length * 0.58, wag * 0.4, -length * 0.7, h * 0.55 + wag);
  ctx.quadraticCurveTo(-length * 0.62, h * 0.75 + wag, -length * 0.42, 0);
  ctx.fill();
  // Body
  ctx.fillStyle = body;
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
