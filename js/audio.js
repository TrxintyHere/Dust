// c:\Users\corde\Documents\Dust\js\audio.js
// Language: JavaScript (ES2020) / Web Audio API / Target: Dust Focus Music Engine

(function () {
  const TRACKS = [
    {
      id: 'golden-hour',
      title: 'Golden Hour Drift',
      artist: 'Dust Collective',
      album: 'Obsidian Sessions',
      duration: 'Endless',
      mood: 'Warm Lo-Fi',
      symbol: '☀',
      gradient: 'linear-gradient(135deg, #78350f, #f59e0b 55%, #1c1917)',
      chords: [[261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 392.0], [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 392.0]],
      bpm: 64,
      wave: 'triangle',
      noise: 0.018
    },
    {
      id: 'midnight-rain',
      title: 'Midnight Study Rain',
      artist: 'Soft Static',
      album: 'Library Window',
      duration: 'Endless',
      mood: 'Rain & Pad',
      symbol: '🌧',
      gradient: 'linear-gradient(135deg, #0f172a, #1d4ed8 58%, #020617)',
      chords: [[220.0, 261.63, 329.63, 440.0], [196.0, 246.94, 293.66, 392.0], [164.81, 196.0, 246.94, 329.63], [174.61, 220.0, 261.63, 349.23]],
      bpm: 56,
      wave: 'sine',
      noise: 0.04
    },
    {
      id: 'amber-tape',
      title: 'Amber Cassette',
      artist: 'Analog Youth',
      album: 'Side B Loops',
      duration: 'Endless',
      mood: 'Chill Synth',
      symbol: '📼',
      gradient: 'linear-gradient(135deg, #7c2d12, #ea580c 55%, #18181b)',
      chords: [[293.66, 349.23, 440.0, 523.25], [246.94, 293.66, 349.23, 440.0], [261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 392.0]],
      bpm: 72,
      wave: 'triangle',
      noise: 0.022
    },
    {
      id: 'velvet-chalk',
      title: 'Velvet Chalkboard',
      artist: 'Quiet Bell',
      album: 'After 3PM',
      duration: 'Endless',
      mood: 'Deep Focus',
      symbol: '✦',
      gradient: 'linear-gradient(135deg, #3b0764, #9333ea 58%, #09090b)',
      chords: [[246.94, 293.66, 369.99, 440.0], [220.0, 277.18, 329.63, 440.0], [196.0, 246.94, 293.66, 369.99], [185.0, 220.0, 277.18, 369.99]],
      bpm: 58,
      wave: 'sine',
      noise: 0.015
    },
    {
      id: 'emerald-desk',
      title: 'Emerald Desk Lamp',
      artist: 'Nocturne Lab',
      album: 'Late Notes',
      duration: 'Endless',
      mood: 'Ambient',
      symbol: '◈',
      gradient: 'linear-gradient(135deg, #064e3b, #10b981 55%, #09090b)',
      chords: [[196.0, 246.94, 293.66, 392.0], [164.81, 196.0, 246.94, 329.63], [130.81, 164.81, 196.0, 246.94], [146.83, 185.0, 220.0, 293.66]],
      bpm: 52,
      wave: 'sine',
      noise: 0.02
    },
    {
      id: 'rose-horizon',
      title: 'Rose Quartz Haze',
      artist: 'Solaris',
      album: 'Dreamstate',
      duration: 'Endless',
      mood: 'Dream Pop',
      symbol: '✿',
      gradient: 'linear-gradient(135deg, #881337, #f43f5e 55%, #0f0f14)',
      chords: [[261.63, 329.63, 392.0, 493.88], [293.66, 369.99, 440.0, 554.37], [220.0, 277.18, 329.63, 440.0], [196.0, 246.94, 293.66, 392.0]],
      bpm: 68,
      wave: 'triangle',
      noise: 0.012
    },
    {
      id: 'paper-planes',
      title: 'Paper Planes',
      artist: 'Desk Beats',
      album: 'Notebook Vol. 1',
      duration: 'Endless',
      mood: 'Beat Loop',
      symbol: '✈',
      gradient: 'linear-gradient(135deg, #1e293b, #38bdf8 58%, #09090b)',
      chords: [[233.08, 293.66, 349.23, 440.0], [196.0, 233.08, 293.66, 349.23], [174.61, 220.0, 261.63, 349.23], [196.0, 246.94, 293.66, 392.0]],
      bpm: 74,
      wave: 'triangle',
      noise: 0.018
    },
    {
      id: 'solar-dust',
      title: 'Solar Dust Motes',
      artist: 'Dust Collective',
      album: 'Phase One OST',
      duration: 'Endless',
      mood: 'Signature',
      symbol: '✴',
      gradient: 'linear-gradient(135deg, #451a03, #fbbf24 55%, #050507)',
      chords: [[220.0, 261.63, 329.63, 493.88], [174.61, 220.0, 261.63, 392.0], [261.63, 329.63, 392.0, 523.25], [196.0, 246.94, 329.63, 392.0]],
      bpm: 62,
      wave: 'sine',
      noise: 0.016
    }
  ];

  let ctx = null;
  let masterGain = null;
  let noiseNode = null;
  let noiseGain = null;
  let loopTimer = null;
  let chordStep = 0;
  let currentTrack = null;
  let isPlaying = false;
  let volume = 0.55;
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => fn({ track: currentTrack, isPlaying, volume }));
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = volume * 0.42;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
  }

  function startNoise(level) {
    stopNoise();
    if (!ctx || level <= 0) return;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.2;
    }
    noiseNode = ctx.createBufferSource();
    noiseNode.buffer = buffer;
    noiseNode.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;

    noiseGain = ctx.createGain();
    noiseGain.gain.value = level;

    noiseNode.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseNode.start();
  }

  function stopNoise() {
    if (noiseNode) {
      try { noiseNode.stop(); } catch (_) {}
      noiseNode.disconnect();
      noiseNode = null;
    }
    if (noiseGain) {
      noiseGain.disconnect();
      noiseGain = null;
    }
  }

  function triggerChord(track) {
    if (!ctx || !isPlaying) return;
    const notes = track.chords[chordStep % track.chords.length];
    chordStep++;
    const now = ctx.currentTime;
    const barDur = (60 / track.bpm) * 4;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + barDur);
    filter.connect(masterGain);

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = track.wave;
      osc.frequency.setValueAtTime(freq, now);
      // Slight analog detune warmth
      osc.detune.setValueAtTime((idx - 1.5) * 4, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11 / notes.length, now + 0.35 + idx * 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, now + barDur * 0.96);

      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + barDur);
    });
  }

  function stopLoop() {
    if (loopTimer) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
    stopNoise();
  }

  function playTrack(trackOrId) {
    const track = typeof trackOrId === 'string'
      ? TRACKS.find((t) => t.id === trackOrId)
      : trackOrId;
    if (!track) return;

    ensureContext();
    stopLoop();
    currentTrack = track;
    isPlaying = true;
    chordStep = 0;

    startNoise(track.noise);
    triggerChord(track);
    const intervalMs = Math.round((60 / track.bpm) * 4 * 1000);
    loopTimer = setInterval(() => triggerChord(track), intervalMs);
    notify();
  }

  function togglePlay() {
    if (!currentTrack) {
      playTrack(TRACKS[0]);
      return;
    }
    if (isPlaying) {
      isPlaying = false;
      stopLoop();
      notify();
    } else {
      playTrack(currentTrack);
    }
  }

  function stopAll() {
    isPlaying = false;
    stopLoop();
    currentTrack = null;
    notify();
  }

  function nextTrack(dir) {
    if (!currentTrack) return playTrack(TRACKS[0]);
    const idx = TRACKS.findIndex((t) => t.id === currentTrack.id);
    const nextIdx = (idx + dir + TRACKS.length) % TRACKS.length;
    playTrack(TRACKS[nextIdx]);
  }

  function setVolume(val) {
    volume = Math.max(0, Math.min(1, val));
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(volume * 0.42, ctx.currentTime, 0.05);
    }
    notify();
  }

  window.DustAudio = {
    TRACKS,
    playTrack,
    togglePlay,
    stopAll,
    nextTrack,
    setVolume,
    getState: () => ({ track: currentTrack, isPlaying, volume }),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
})();
