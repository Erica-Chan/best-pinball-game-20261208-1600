// Synthesized sound effects for Lantern Bay Pinball — WebAudio only, no files.
// Every sound is a short oscillator/noise envelope built on first use, after a
// user gesture (browsers block audio before that). Mute is a single flag.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, lowpass, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get isMuted() {
      return muted;
    },
    flip() {
      tone(190, 0.07, 'square', 0.22, 320);
      noise(0.04, 0.12, 3000);
    },
    bumper() {
      tone(150, 0.16, 'sine', 0.55, 60);
      noise(0.08, 0.2, 900);
    },
    sling() {
      tone(320, 0.08, 'square', 0.18, 180);
    },
    target() {
      tone(660, 0.09, 'triangle', 0.3, 880);
    },
    rollover() {
      tone(520, 0.12, 'sine', 0.25, 760);
    },
    ramp() {
      // Rising chime as the ball climbs the lighthouse ramp.
      tone(523, 0.12, 'triangle', 0.28, 523, 0);
      tone(659, 0.12, 'triangle', 0.28, 659, 0.09);
      tone(784, 0.2, 'triangle', 0.3, 784, 0.18);
    },
    skillShot() {
      // Harbour bell.
      tone(880, 0.5, 'sine', 0.35, 870);
      tone(1318, 0.4, 'sine', 0.18, 1310, 0.02);
    },
    jackpot() {
      // Gull-chirp arpeggio on the jackpot.
      const notes = [523, 659, 784, 1046, 1318, 1568];
      notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.3, n, i * 0.08));
      tone(2093, 0.4, 'sine', 0.2, 2093, 0.5);
    },
    multiball() {
      const notes = [392, 523, 659, 784];
      notes.forEach((n, i) => tone(n, 0.18, 'square', 0.16, n, i * 0.07));
    },
    drain() {
      tone(220, 0.5, 'sine', 0.3, 55);
      tone(110, 0.6, 'triangle', 0.2, 50, 0.1);
    },
    ballSave() {
      tone(440, 0.12, 'sine', 0.3, 660);
      tone(660, 0.2, 'sine', 0.3, 880, 0.1);
    },
    tilt() {
      tone(140, 0.7, 'sawtooth', 0.3, 40);
      noise(0.4, 0.2, 500);
    },
    launch() {
      noise(0.18, 0.15, 1800);
      tone(300, 0.15, 'sine', 0.2, 600);
    },
  };
}
