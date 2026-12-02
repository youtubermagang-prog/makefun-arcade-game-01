// NEBULA HARVEST — sound. Everything is synthesized with WebAudio: no audio files,
// no network. The context is created only after a user gesture (browser autoplay
// rules), so in ?shot= screenshot mode it simply never starts and stays silent.
export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;
  let padStarted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      startPad();
    } catch {
      ctx = null;
    }
  }

  function startPad() {
    if (!ctx || padStarted) return;
    padStarted = true;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    for (const freq of [55, 82.4, 110.3]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() * 8 - 4);
      osc.connect(filter);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();
    filter.connect(padGain);
    padGain.connect(master);
  }

  function tone({ type, from, to, dur, vol, when = 0 }) {
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur, vol, freq, when = 0 }) {
    if (!ctx || !master || !noiseBuf) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    ensure,
    shoot() {
      tone({ type: 'square', from: 920, to: 240, dur: 0.09, vol: 0.11 });
    },
    boom(big) {
      noise({ dur: big ? 0.5 : 0.3, vol: big ? 0.5 : 0.3, freq: big ? 900 : 1400 });
      tone({ type: 'sine', from: 160, to: 38, dur: big ? 0.45 : 0.28, vol: 0.4 });
    },
    pickup() {
      tone({ type: 'sine', from: 660, to: 990, dur: 0.1, vol: 0.16 });
    },
    power() {
      tone({ type: 'triangle', from: 523, dur: 0.1, vol: 0.2 });
      tone({ type: 'triangle', from: 659, dur: 0.1, vol: 0.2, when: 0.08 });
      tone({ type: 'triangle', from: 784, dur: 0.16, vol: 0.2, when: 0.16 });
    },
    wave() {
      tone({ type: 'triangle', from: 392, dur: 0.12, vol: 0.18 });
      tone({ type: 'triangle', from: 587, dur: 0.2, vol: 0.18, when: 0.1 });
    },
    shield() {
      tone({ type: 'sine', from: 300, to: 900, dur: 0.18, vol: 0.2 });
    },
    start() {
      tone({ type: 'triangle', from: 330, dur: 0.1, vol: 0.2 });
      tone({ type: 'triangle', from: 494, dur: 0.1, vol: 0.2, when: 0.09 });
      tone({ type: 'triangle', from: 659, dur: 0.18, vol: 0.2, when: 0.18 });
    },
    gameOver() {
      tone({ type: 'sawtooth', from: 392, dur: 0.22, vol: 0.16 });
      tone({ type: 'sawtooth', from: 311, dur: 0.22, vol: 0.16, when: 0.2 });
      tone({ type: 'sawtooth', from: 233, dur: 0.4, vol: 0.18, when: 0.4 });
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.42;
      return muted;
    },
  };
}
