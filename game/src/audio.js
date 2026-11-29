// Synthesised sound: every effect is a few WebAudio oscillators and noise bursts,
// so the game ships no sound files and makes no network request. Created lazily
// on the first user gesture (browsers block audio before one); silent until then.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    /** A light jab landing: short thud. */
    hitLight() { tone(180, 0.08, 'square', 0.16, 90); noise(0.06, 0.12, 1200); },
    /** A heavy slash landing: low boom plus noise. */
    hitHeavy() { tone(120, 0.18, 'sawtooth', 0.22, 45); noise(0.14, 0.2, 700); },
    /** A blocked attack: metallic clink. */
    block() { tone(880, 0.06, 'triangle', 0.12, 620); tone(1320, 0.05, 'sine', 0.08, 900); },
    /** A whiffed swing: air whoosh. */
    whiff() { noise(0.09, 0.07, 2400); },
    /** A fireball leaving the hand. */
    fireball() { tone(320, 0.22, 'sawtooth', 0.1, 720); noise(0.16, 0.08, 1800); },
    /** A jump. */
    jump() { tone(280, 0.1, 'sine', 0.06, 520); },
    /** The round bell. */
    bell() { tone(1046, 0.5, 'sine', 0.18); tone(1568, 0.4, 'sine', 0.08); },
    /** The K.O. boom. */
    ko() { tone(70, 0.5, 'sawtooth', 0.3, 30); noise(0.4, 0.28, 500); },
    /** A round-win jingle. */
    win() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 110)); },
  };
}
