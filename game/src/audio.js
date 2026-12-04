// Veyl Reach — audio.js — all sound synthesized with WebAudio.
// No audio files, no network. Created lazily on first user gesture.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
    thrustFilter: null,
  };

  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === "suspended") audio.ctx.resume();
      return audio.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    return audio.ctx;
  }

  function blip(freq, dur, type = "sine", vol = 0.2, slideTo = null) {
    const ctx = ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(audio.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    const ctx = ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(audio.master);
    src.start(t);
  }

  return {
    ensure,
    get muted() { return audio.muted; },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    },
    click() { blip(660, 0.07, "triangle", 0.12); },
    scanTick(p) { blip(440 + p * 520, 0.06, "sine", 0.1); },
    scanDone() {
      blip(523, 0.12, "sine", 0.18);
      setTimeout(() => blip(784, 0.18, "sine", 0.18), 110);
      setTimeout(() => blip(1046, 0.26, "sine", 0.16), 230);
    },
    dock() {
      blip(392, 0.14, "triangle", 0.18);
      setTimeout(() => blip(523, 0.14, "triangle", 0.18), 130);
      setTimeout(() => blip(659, 0.3, "triangle", 0.18), 260);
    },
    alarm() { blip(220, 0.5, "sawtooth", 0.12, 180); },
    impact() { noiseBurst(0.18, 0.3, 900); },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, "sine", 0.18), i * 140));
    },
    lose() {
      [330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.35, "triangle", 0.16), i * 180));
    },
    setThrust(on, boost) {
      const ctx = ensure();
      if (!ctx) return;
      if (on && !audio.thrustOsc) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = boost ? 90 : 62;
        const f = ctx.createBiquadFilter();
        f.type = "lowpass"; f.frequency.value = boost ? 700 : 420;
        const g = ctx.createGain();
        g.gain.value = 0;
        g.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.15);
        osc.connect(f); f.connect(g); g.connect(audio.master);
        osc.start();
        audio.thrustOsc = osc; audio.thrustGain = g; audio.thrustFilter = f;
      } else if (!on && audio.thrustOsc) {
        const osc = audio.thrustOsc, g = audio.thrustGain;
        g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
        setTimeout(() => { try { osc.stop(); } catch (_) {} }, 200);
        audio.thrustOsc = null; audio.thrustGain = null; audio.thrustFilter = null;
      } else if (on && audio.thrustOsc) {
        audio.thrustOsc.frequency.value = boost ? 90 : 62;
        audio.thrustFilter.frequency.value = boost ? 700 : 420;
      }
    },
  };
}
