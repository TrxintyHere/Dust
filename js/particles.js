// c:\Users\corde\Documents\Dust\js\particles.js
// Language: JavaScript (ES2020) / Browser Canvas 2D / Target: Dust Background Presets (Dot Depth & Floating Dust)

(function () {
  const canvas = document.getElementById('dust-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let mode = 'dots'; // 'dots' | 'dust' | 'off'
  let rafId = null;

  let particles = [];
  let dots = [];

  // Smooth interpolated cursor for silky optical lens motion
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false, strength: 0 };

  const accentRgb = () =>
    getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '245, 158, 11';

  function buildDotGrid() {
    const spacing = 30;
    dots = [];
    const cols = Math.ceil(width / spacing) + 1;
    const rows = Math.ceil(height / spacing) + 1;
    const offX = (width - (cols - 1) * spacing) / 2;
    const offY = (height - (rows - 1) * spacing) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dots.push({
          bx: offX + c * spacing,
          by: offY + r * spacing,
          scale: 0
        });
      }
    }
  }

  function spawnParticle(randomY) {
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

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    buildDotGrid();
    const targetCount = Math.min(95, Math.max(42, Math.floor((width * height) / 17000)));
    if (particles.length !== targetCount) {
      particles = Array.from({ length: targetCount }, () => spawnParticle(true));
    }
  }

  function drawDotDepth(rgb) {
    // Smoothly track pointer & fade lens in/out
    if (mouse.active) {
      if (mouse.x < -5000) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
      mouse.x += (mouse.tx - mouse.x) * 0.22;
      mouse.y += (mouse.ty - mouse.y) * 0.22;
      mouse.strength += (1 - mouse.strength) * 0.14;
    } else {
      mouse.strength += (0 - mouse.strength) * 0.1;
    }

    const radius = 155;
    const radiusSq = radius * radius;
    const baseR = 1.25;
    const maxExtraR = 4.6;

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      let targetScale = 0;
      let ox = 0;
      let oy = 0;

      if (mouse.strength > 0.01) {
        const dx = d.bx - mouse.x;
        const dy = d.by - mouse.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < radiusSq) {
          const dist = Math.sqrt(distSq);
          // Smooth cosine bell curve for organic 3D lens bulge
          const norm = 1 - dist / radius;
          const ease = norm * norm * (3 - 2 * norm);
          targetScale = ease * mouse.strength;

          // Subtle radial perspective push for true depth illusion
          if (dist > 0.5) {
            const push = ease * 6.5 * mouse.strength;
            ox = (dx / dist) * push;
            oy = (dy / dist) * push;
          }
        }
      }

      d.scale += (targetScale - d.scale) * 0.2;
      const s = d.scale;
      const r = baseR + s * maxExtraR;

      ctx.beginPath();
      ctx.arc(d.bx + ox, d.by + oy, r, 0, Math.PI * 2);

      if (s > 0.04) {
        const alpha = 0.16 + s * 0.72;
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      }
      ctx.fill();
    }
  }

  function drawFloatingDust(rgb) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.phase += p.twinkleSpeed;

      if (mouse.active) {
        const dx = p.x - mouse.tx;
        const dy = p.y - mouse.ty;
        const distSq = dx * dx + dy * dy;
        const radius = 140;
        if (distSq < radius * radius && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / radius) * 0.45;
          p.vx += (dx / dist) * force * 0.28;
          p.vy += (dy / dist) * force * 0.28;
        }
      }

      p.vx *= 0.985;
      p.vy = p.vy * 0.985 - 0.003;
      if (p.vy < -0.55) p.vy = -0.55;

      p.x += p.vx + Math.sin(p.phase) * 0.08;
      p.y += p.vy;

      if (p.y < -14) Object.assign(p, spawnParticle(false));
      else if (p.x < -14) p.x = width + 10;
      else if (p.x > width + 14) p.x = -10;

      const glowAlpha = Math.max(0.06, p.alpha * (0.65 + 0.35 * Math.sin(p.phase)));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.warm
        ? `rgba(${rgb}, ${glowAlpha.toFixed(3)})`
        : `rgba(244, 244, 248, ${(glowAlpha * 0.72).toFixed(3)})`;
      ctx.fill();
    }
  }

  function step() {
    if (mode === 'off') {
      ctx.clearRect(0, 0, width, height);
      rafId = null;
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const rgb = accentRgb();

    if (mode === 'dots') drawDotDepth(rgb);
    else drawFloatingDust(rgb);

    rafId = requestAnimationFrame(step);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', (e) => {
    mouse.tx = e.clientX;
    mouse.ty = e.clientY;
    mouse.active = true;
  }, { passive: true });
  window.addEventListener('mouseleave', () => { mouse.active = false; });

  window.DustParticles = {
    setMode(newMode) {
      mode = (newMode === 'dust' || newMode === 'off') ? newMode : 'dots';
      if (mode !== 'off' && !rafId) {
        rafId = requestAnimationFrame(step);
      } else if (mode === 'off' && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        ctx.clearRect(0, 0, width, height);
      }
    },
    setEnabled(val) {
      this.setMode(val ? 'dots' : 'off');
    }
  };

  resize();
  rafId = requestAnimationFrame(step);
})();
