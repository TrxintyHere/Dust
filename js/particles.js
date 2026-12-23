// c:\Users\corde\Documents\Dust\js\particles.js
// Language: JavaScript (ES2020) / Browser Canvas 2D / Target: Dust Background Presets (Dot Depth, Floating Dust, Aurora)

(function () {
  const canvas = document.getElementById('dust-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let mode = 'dots'; // 'dots' | 'dust' | 'aurora' | 'off'
  let rafId = null;
  let t = 0;

  let particles = [];
  let dots = [];
  let stars = [];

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
        dots.push({ bx: offX + c * spacing, by: offY + r * spacing, scale: 0 });
      }
    }
  }

  function buildStars() {
    const count = Math.min(180, Math.max(80, Math.floor((width * height) / 9500)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.6 + Math.random() * 1.45,
      a: 0.25 + Math.random() * 0.65,
      tw: 0.008 + Math.random() * 0.02,
      ph: Math.random() * Math.PI * 2,
      vx: (Math.random() - 0.5) * 0.08,
      vy: -(0.03 + Math.random() * 0.08)
    }));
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
    buildStars();
    const targetCount = Math.min(95, Math.max(42, Math.floor((width * height) / 17000)));
    if (particles.length !== targetCount) {
      particles = Array.from({ length: targetCount }, () => spawnParticle(true));
    }
  }

  function drawDotDepth(rgb) {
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
          const norm = 1 - dist / radius;
          const ease = norm * norm * (3 - 2 * norm);
          targetScale = ease * mouse.strength;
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
      ctx.fillStyle = s > 0.04
        ? `rgba(${rgb}, ${(0.16 + s * 0.72).toFixed(3)})`
        : 'rgba(255, 255, 255, 0.12)';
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
        if (distSq < 19600 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / 140) * 0.45;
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

  function drawAurora(rgb) {
    t += 0.006;

    // Silky horizontal aurora ribbons across deep space
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bands = [
      { yFrac: 0.42, amp: 52, freq: 0.0022, speed: 1.0, thick: 120, color: `rgba(${rgb}, 0.17)` },
      { yFrac: 0.56, amp: 60, freq: 0.0018, speed: -0.75, thick: 145, color: 'rgba(16, 185, 129, 0.13)' },
      { yFrac: 0.48, amp: 44, freq: 0.0026, speed: 0.55, thick: 105, color: 'rgba(244, 63, 94, 0.11)' }
    ];

    for (const b of bands) {
      const cy = height * b.yFrac;
      const g = ctx.createLinearGradient(0, cy - b.thick, 0, cy + b.thick);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, b.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 40; x += 40) {
        const y = cy
          + Math.sin(x * b.freq + t * b.speed) * b.amp
          + Math.cos(x * b.freq * 0.6 - t * b.speed * 0.7) * (b.amp * 0.45);
        ctx.lineTo(x, y - b.thick);
      }
      ctx.lineTo(width + 40, cy + b.thick * 1.4);
      ctx.lineTo(0, cy + b.thick * 1.4);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();

    // Subtle twinkling deep-space starfield
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.ph += s.tw;
      s.x += s.vx;
      s.y += s.vy;
      if (s.y < -4) { s.y = height + 4; s.x = Math.random() * width; }
      if (s.x < -4) s.x = width + 4;
      else if (s.x > width + 4) s.x = -4;

      const alpha = Math.max(0.08, s.a * (0.55 + 0.45 * Math.sin(s.ph)));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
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
    else if (mode === 'dust') drawFloatingDust(rgb);
    else if (mode === 'aurora') drawAurora(rgb);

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
      mode = (newMode === 'dust' || newMode === 'aurora' || newMode === 'off') ? newMode : 'dots';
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
