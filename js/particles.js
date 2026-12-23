// c:\Users\corde\Documents\Dust\js\particles.js
// Language: JavaScript (ES2020) / Browser Canvas 2D / Target: Dust Web App

(function () {
  const canvas = document.getElementById('dust-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let particles = [];
  let enabled = true;
  let rafId = null;

  const mouse = { x: -9999, y: -9999, active: false };
  const accentRgb = () =>
    getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '245, 158, 11';

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(95, Math.max(42, Math.floor((width * height) / 17000)));
    if (particles.length !== targetCount) {
      particles = Array.from({ length: targetCount }, () => spawn(true));
    }
  }

  function spawn(randomY) {
    const warm = Math.random() < 0.38;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 12,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -(0.12 + Math.random() * 0.32),
      r: 0.9 + Math.random() * 1.9,
      alpha: 0.16 + Math.random() * 0.5,
      twinkleSpeed: 0.008 + Math.random() * 0.018,
      phase: Math.random() * Math.PI * 2,
      warm
    };
  }

  function step() {
    if (!enabled) {
      ctx.clearRect(0, 0, width, height);
      rafId = null;
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const rgb = accentRgb();

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.phase += p.twinkleSpeed;

      // Subtle cursor wake repulsion & drift
      if (mouse.active) {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const distSq = dx * dx + dy * dy;
        const radius = 140;
        if (distSq < radius * radius && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / radius) * 0.45;
          p.vx += (dx / dist) * force * 0.28;
          p.vy += (dy / dist) * force * 0.28;
        }
      }

      // Gentle damping back toward natural upward dust float
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 - 0.003;
      if (p.vy < -0.55) p.vy = -0.55;

      p.x += p.vx + Math.sin(p.phase) * 0.08;
      p.y += p.vy;

      if (p.y < -14) {
        Object.assign(p, spawn(false));
      } else if (p.x < -14) {
        p.x = width + 10;
      } else if (p.x > width + 14) {
        p.x = -10;
      }

      const glowAlpha = Math.max(0.06, p.alpha * (0.65 + 0.35 * Math.sin(p.phase)));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.warm
        ? `rgba(${rgb}, ${glowAlpha.toFixed(3)})`
        : `rgba(244, 244, 248, ${(glowAlpha * 0.72).toFixed(3)})`;
      ctx.fill();
    }

    // Fine dust constellation threads near the cursor
    if (mouse.active) {
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (dm > 130) continue;
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 85) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${rgb}, ${((1 - d / 85) * 0.14).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
      }
    }

    rafId = requestAnimationFrame(step);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }, { passive: true });
  window.addEventListener('mouseleave', () => { mouse.active = false; });

  window.DustParticles = {
    setEnabled(val) {
      enabled = Boolean(val);
      if (enabled && !rafId) {
        rafId = requestAnimationFrame(step);
      } else if (!enabled && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        ctx.clearRect(0, 0, width, height);
      }
    }
  };

  resize();
  rafId = requestAnimationFrame(step);
})();
