/**
 * Subtle Hanakura-inspired interactive Zen canvas overlay:
 * - Soft drifting blush petals with organic curved paths
 * - Gentle golden morning light motes
 * - Interactive concentric pond ripples on pointer move / click in lower pond zone
 * Respects prefers-reduced-motion.
 */

export function initZenPondCanvas(canvas, { onPondInteract } = {}) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let rafId = null;

  const isMobile = window.innerWidth < 768;
  const petalCount = isMobile ? 12 : 24;
  const moteCount = isMobile ? 10 : 18;

  const petals = [];
  const motes = [];
  const ripples = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width || 500;
    height = rect.height || 620;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnPetal(randomY = false) {
    return {
      x: Math.random() * width * 0.9,
      y: randomY ? Math.random() * height : -20 - Math.random() * 80,
      size: 4 + Math.random() * 6,
      vx: 0.25 + Math.random() * 0.45,
      vy: 0.45 + Math.random() * 0.65,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.03,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 0.35 + Math.random() * 0.5,
      alpha: 0.48 + Math.random() * 0.38,
      hue: Math.random() > 0.35 ? 'rgba(247, 198, 211,' : 'rgba(255, 232, 236,'
    };
  }

  function spawnMote() {
    return {
      x: Math.random() * width,
      y: Math.random() * height * 0.72,
      r: 1 + Math.random() * 1.9,
      vy: -0.08 - Math.random() * 0.14,
      vx: (Math.random() - 0.5) * 0.12,
      phase: Math.random() * Math.PI * 2
    };
  }

  function spawnRipple(x, y, strong = false) {
    ripples.push({
      x,
      y,
      radius: strong ? 6 : 4,
      maxRadius: strong ? 78 : 42,
      alpha: strong ? 0.5 : 0.26,
      speed: strong ? 0.95 : 0.6
    });
    if (ripples.length > 18) ripples.shift();
  }

  resize();
  for (let i = 0; i < petalCount; i++) petals.push(spawnPetal(true));
  for (let i = 0; i < moteCount; i++) motes.push(spawnMote());

  // Gentle ambient pond ripple every few seconds
  let ambientTimer = setInterval(() => {
    if (document.hidden || reducedMotion) return;
    const rx = width * (0.18 + Math.random() * 0.64);
    const ry = height * (0.64 + Math.random() * 0.28);
    spawnRipple(rx, ry, false);
  }, 3400);

  let lastMoveTime = 0;
  function onPointerMove(e) {
    if (reducedMotion) return;
    const now = performance.now();
    if (now - lastMoveTime < 140) return;
    lastMoveTime = now;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (y > height * 0.55) {
      spawnRipple(x, y, false);
      if (typeof onPondInteract === 'function') onPondInteract({ strong: false });
    }
  }

  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    spawnRipple(x, y, true);
    if (typeof onPondInteract === 'function') onPondInteract({ strong: true });
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('click', onClick);
  window.addEventListener('resize', resize);

  function draw() {
    ctx.clearRect(0, 0, width, height);

    // 1. Floating warm sunlight motes
    for (const m of motes) {
      m.x += m.vx;
      m.y += m.vy;
      m.phase += 0.025;
      if (m.y < -10) {
        m.y = height * 0.7;
        m.x = Math.random() * width;
      }
      const a = 0.16 + Math.sin(m.phase) * 0.14;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 238, 214, ${Math.max(0.04, a)})`;
      ctx.fill();
    }

    // 2. Interactive concentric pond ripples (elliptical perspective)
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.radius += rp.speed;
      const progress = rp.radius / rp.maxRadius;
      const alpha = rp.alpha * (1 - progress);
      if (progress >= 1 || alpha <= 0.01) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.radius, rp.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 244, 240, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Drifting sakura/ash petals
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.swayPhase += 0.022;
      p.x += p.vx + Math.sin(p.swayPhase) * p.swayAmp;
      p.y += p.vy;
      p.angle += p.spin;

      if (p.y > height + 16 || p.x > width + 24) {
        petals[i] = spawnPetal(false);
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
      ctx.fillStyle = `${p.hue}${p.alpha.toFixed(2)})`;
      ctx.fill();
      ctx.restore();
    }

    if (!reducedMotion) {
      rafId = requestAnimationFrame(draw);
    }
  }

  draw();

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    clearInterval(ambientTimer);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('click', onClick);
    window.removeEventListener('resize', resize);
  };
}
