// c:\Users\corde\Documents\Dust\js\particles.js
// Language: JavaScript (ES2020) / Browser Canvas 2D / Target: Dust Background Presets (Dot Depth, Aurora, Grid, Rain, Dust)

(function () {
  const canvas = document.getElementById('dust-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let mode = 'dots'; // 'dots' | 'aurora' | 'grid' | 'rain' | 'dust' | 'off'
  let rafId = null;
  let t = 0;

  let particles = [];
  let dots = [];
  let stars = [];
  let drops = [];
  let ripples = [];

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

  function buildRain() {
    const count = Math.min(110, Math.max(45, Math.floor(width / 16)));
    drops = Array.from({ length: count }, () => ({
      x: Math.random() * (width + 200) - 100,
      y: Math.random() * height,
      len: 26 + Math.random() * 58,
      vy: 4.2 + Math.random() * 4.5,
      vx: -0.9 - Math.random() * 0.5,
      a: 0.08 + Math.random() * 0.2
    }));
    ripples = [];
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
    buildRain();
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
    t += 0.0055;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bands = [
      { yFrac: 0.40, amp: 48, freq: 0.0021, speed: 1.0, width: 130, color: `${rgb}`, alpha: 0.16 },
      { yFrac: 0.56, amp: 54, freq: 0.0017, speed: -0.75, width: 150, color: '16, 185, 129', alpha: 0.12 },
      { yFrac: 0.48, amp: 40, freq: 0.0025, speed: 0.55, width: 115, color: '244, 63, 94', alpha: 0.10 }
    ];

    // Draw each ribbon as heavily blurred multi-pass strokes so all edges feather smoothly with zero clipping
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const b of bands) {
      const cy = height * b.yFrac;
      const g = ctx.createLinearGradient(0, 0, width, 0);
      g.addColorStop(0, `rgba(${b.color}, 0)`);
      g.addColorStop(0.18, `rgba(${b.color}, ${b.alpha})`);
      g.addColorStop(0.5, `rgba(${b.color}, ${(b.alpha * 1.25).toFixed(3)})`);
      g.addColorStop(0.82, `rgba(${b.color}, ${b.alpha})`);
      g.addColorStop(1, `rgba(${b.color}, 0)`);

      ctx.beginPath();
      for (let x = -60; x <= width + 60; x += 36) {
        const y = cy
          + Math.sin(x * b.freq + t * b.speed) * b.amp
          + Math.cos(x * b.freq * 0.6 - t * b.speed * 0.7) * (b.amp * 0.45);
        if (x === -60) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.filter = 'blur(42px)';
      ctx.strokeStyle = g;
      ctx.lineWidth = b.width;
      ctx.stroke();

      ctx.filter = 'blur(18px)';
      ctx.lineWidth = b.width * 0.48;
      ctx.stroke();
    }
    ctx.filter = 'none';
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

  function drawGrid(rgb) {
    t = (t + 0.012) % 1;
    const horizonY = height * 0.48;
    const cx = width * 0.5;
    const floorH = height - horizonY;

    // Soft horizon glow
    const hg = ctx.createRadialGradient(cx, horizonY, 0, cx, horizonY, width * 0.46);
    hg.addColorStop(0, `rgba(${rgb}, 0.16)`);
    hg.addColorStop(0.5, `rgba(${rgb}, 0.04)`);
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, horizonY - 180, width, 360);

    // Subtle horizon line
    const lineGrad = ctx.createLinearGradient(0, horizonY, width, horizonY);
    lineGrad.addColorStop(0, `rgba(${rgb}, 0)`);
    lineGrad.addColorStop(0.5, `rgba(${rgb}, 0.38)`);
    lineGrad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.stroke();

    // Perspective vertical lines radiating from vanishing point
    const vCount = 18;
    for (let i = -vCount; i <= vCount; i++) {
      const spread = i * (width / 13);
      const lg = ctx.createLinearGradient(cx, horizonY, cx + spread * 2.2, height);
      lg.addColorStop(0, `rgba(${rgb}, 0)`);
      lg.addColorStop(0.18, `rgba(${rgb}, 0.18)`);
      lg.addColorStop(1, `rgba(${rgb}, 0.06)`);
      ctx.strokeStyle = lg;
      ctx.beginPath();
      ctx.moveTo(cx + spread * 0.06, horizonY);
      ctx.lineTo(cx + spread * 2.2, height);
      ctx.stroke();
    }

    // Scrolling horizontal perspective lines
    const hCount = 14;
    for (let i = 0; i < hCount; i++) {
      const p = (i + t) / hCount;
      const depth = p * p;
      const y = horizonY + depth * floorH;
      const alpha = Math.min(0.28, depth * 0.32) * (1 - depth * 0.35);
      ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  function drawRain(rgb) {
    ctx.lineCap = 'round';
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.x += d.vx;
      d.y += d.vy;

      const grad = ctx.createLinearGradient(d.x, d.y, d.x - d.vx * (d.len / d.vy), d.y - d.len);
      grad.addColorStop(0, `rgba(${rgb}, ${(d.a * 1.15).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.vx * (d.len / d.vy), d.y - d.len);
      ctx.stroke();

      if (d.y > height + 40) {
        if (ripples.length < 24 && Math.random() < 0.35) {
          ripples.push({
            x: Math.max(20, Math.min(width - 20, d.x)),
            y: height - 10 - Math.random() * 80,
            r: 1.5,
            maxR: 10 + Math.random() * 14,
            a: 0.28
          });
        }
        d.x = Math.random() * (width + 200) - 80;
        d.y = -40 - Math.random() * 120;
      }
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 0.35;
      rp.a *= 0.94;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.32, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rgb}, ${rp.a.toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      if (rp.r >= rp.maxR || rp.a < 0.015) ripples.splice(i, 1);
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
    else if (mode === 'grid') drawGrid(rgb);
    else if (mode === 'rain') drawRain(rgb);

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
      mode = (newMode === 'dust' || newMode === 'aurora' || newMode === 'grid' || newMode === 'rain' || newMode === 'off')
        ? newMode
        : 'dots';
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
