// c:\Users\corde\Documents\Dust\js\sfx.js
// Language: JavaScript (ES2020) / Web Audio API / Target: Optional Subtle UI Sound Effects (Off by default)

(function () {
  let ctx = null;
  let enabled = false;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, endFreq, dur, vol = 0.04, type = 'sine') {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  window.DustSFX = {
    setEnabled(val) {
      enabled = Boolean(val);
    },
    isEnabled: () => enabled,
    click() { tone(520, 360, 0.055, 0.03, 'triangle'); },
    pop() { tone(420, 680, 0.085, 0.035, 'sine'); },
    send() { tone(360, 620, 0.11, 0.04, 'triangle'); },
    notify() {
      tone(660, 660, 0.08, 0.035, 'sine');
      setTimeout(() => tone(880, 880, 0.11, 0.03, 'sine'), 85);
    }
  };
})();
