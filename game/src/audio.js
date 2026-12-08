// Synthesised WebAudio sounds — no audio files. Everything is guarded so a
// missing or suspended AudioContext (headless, autoplay policy) never throws.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdSrc = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function noiseBuffer(c, seconds) {
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function burst({ freq = 800, dur = 0.12, type = 'sine', vol = 0.3, slide = 0 }) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* sound is decoration */ }
  }

  function noise({ dur = 0.3, vol = 0.25, freq = 1200, q = 0.8 }) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(c, dur + 0.1);
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(c.destination);
      src.start(t);
      src.stop(t + dur + 0.05);
    } catch { /* sound is decoration */ }
  }

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopCrowd();
      return muted;
    },
    click() { burst({ freq: 660, dur: 0.07, vol: 0.15 }); },
    kick(power = 1) {
      burst({ freq: 170, dur: 0.1, vol: 0.35 * power, slide: -110 });
      noise({ dur: 0.06, vol: 0.12 * power, freq: 900 });
    },
    bounce() { burst({ freq: 120, dur: 0.06, vol: 0.12, slide: -60 }); },
    whistle(long = false) {
      burst({ freq: 2350, dur: long ? 0.5 : 0.18, type: 'square', vol: 0.08 });
      setTimeout(() => burst({ freq: 2350, dur: long ? 0.4 : 0.15, type: 'square', vol: 0.08 }), long ? 550 : 200);
    },
    cheer() {
      noise({ dur: 1.6, vol: 0.3, freq: 1000, q: 0.4 });
      noise({ dur: 1.2, vol: 0.2, freq: 2400, q: 0.5 });
    },
    goalHorn() {
      burst({ freq: 392, dur: 0.5, type: 'sawtooth', vol: 0.12 });
      setTimeout(() => burst({ freq: 523, dur: 0.6, type: 'sawtooth', vol: 0.12 }), 120);
    },
    startCrowd() {
      if (muted) return;
      const c = ensure();
      if (!c || crowdSrc) return;
      try {
        crowdSrc = c.createBufferSource();
        crowdSrc.buffer = noiseBuffer(c, 2);
        crowdSrc.loop = true;
        const f = c.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 420;
        crowdGain = c.createGain();
        crowdGain.gain.value = 0.035;
        crowdSrc.connect(f).connect(crowdGain).connect(c.destination);
        crowdSrc.start();
      } catch { crowdSrc = null; }
    },
    stopCrowd() {
      try { crowdSrc?.stop(); } catch { /* already stopped */ }
      crowdSrc = null;
      crowdGain = null;
    },
  };
}
