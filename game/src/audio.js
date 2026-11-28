// Gobble Rush — synthesized sound, no audio files, nothing over the network.
// One clear job: every gobble, whoosh, alarm and jingle, from WebAudio, plus a
// quiet plucked loop underneath the run. M toggles mute.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function unlock() { ensure(); }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t);
  }

  // A lazy two-note pluck loop: C - E - G - E, quiet enough to sit under play.
  const LOOP = [262, 330, 392, 330, 294, 370, 440, 370];
  function music() {
    if (muted || musicTimer) return;
    musicTimer = setInterval(() => {
      if (muted) return;
      tone(LOOP[musicStep % LOOP.length], 0.22, 'triangle', 0.035);
      musicStep += 1;
    }, 240);
  }

  return {
    unlock,
    music,
    toggleMute() {
      muted = !muted;
      if (muted && musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      return muted;
    },
    jump() { tone(280, 0.16, 'sine', 0.09, 620); },
    dash() { noise(0.16, 0.1, 2400); },
    gobble() {
      tone(320, 0.09, 'square', 0.07, 180);
      tone(260, 0.11, 'square', 0.07, 140, 0.09);
    },
    pickup() { tone(880, 0.08, 'triangle', 0.11, 1320); tone(1320, 0.1, 'triangle', 0.09, 0, 0.07); },
    feather() { [660, 880, 1100].forEach((f, i) => tone(f, 0.12, 'triangle', 0.1, 0, i * 0.08)); },
    hit() { tone(220, 0.25, 'sawtooth', 0.13, 70); noise(0.18, 0.11, 500); },
    spotted() { tone(980, 0.12, 'square', 0.09); tone(980, 0.12, 'square', 0.09, 0, 0.14); },
    stageClear() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, 0, i * 0.1)); },
    escaped() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, 0, i * 0.13)); },
    caught() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.11, 0, i * 0.16)); },
    click() { tone(700, 0.05, 'square', 0.06); },
  };
}
