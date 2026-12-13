// Synthesised interaction sound for Garda Wabah.
// Every cue is built from oscillators at call time, so the game stays a single
// static folder with no audio requests. A missing or blocked AudioContext only
// silences the console; it never changes the simulation.
(function () {
  const KEY = 'garda-wabah-sound';
  let ctx = null;
  let master = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }

  function audio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // One shaped tone: an optional pitch slide keeps impacts from sounding like a beep.
  function tone(at, freq, dur, { type = 'sine', gain = 0.5, slide = 0, attack = 0.008 } = {}) {
    const c = ctx;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), at + dur);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(amp).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  // A filtered noise burst gives clicks and impacts a physical edge.
  function hiss(at, dur, { gain = 0.25, freq = 1800, q = 0.9 } = {}) {
    const c = ctx;
    const frames = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, frames, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const amp = c.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(master);
    src.start(at);
  }

  const recipes = {
    // Pointer landed on a map node or a control.
    tap: (at) => { tone(at, 700, 0.05, { type: 'triangle', gain: 0.22 }); hiss(at, 0.03, { gain: 0.1, freq: 2400 }); },
    // Soft tick while the 3D globe is being dragged/rotated.
    rotate: (at) => { tone(at, 210, 0.06, { type: 'triangle', gain: 0.10, slide: 60 }); hiss(at, 0.05, { gain: 0.05, freq: 900 }); },
    // Outbreak siren: same voice as the alert cue, named for the 3D canvas build.
    siren: (at) => { recipes.alert(at); },
    // Region clicked on the globe surface.
    click: (at) => { tone(at, 880, 0.06, { type: 'sine', gain: 0.28, slide: 220 }); hiss(at, 0.03, { gain: 0.08, freq: 2800 }); },
    // Console tab switched.
    tab: (at) => { tone(at, 520, 0.07, { type: 'triangle', gain: 0.3 }); tone(at + 0.05, 700, 0.08, { type: 'triangle', gain: 0.24 }); },
    // A region became the focus of the console.
    select: (at) => { tone(at, 440, 0.07, { type: 'sine', gain: 0.3, slide: 200 }); },
    // An order was accepted and applied to the world.
    action: (at) => {
      tone(at, 523.25, 0.09, { type: 'sine', gain: 0.34 });
      tone(at + 0.07, 659.25, 0.1, { type: 'sine', gain: 0.3 });
      tone(at + 0.15, 783.99, 0.13, { type: 'sine', gain: 0.26 });
    },
    // A move was refused (unaffordable or unavailable).
    denied: (at) => { tone(at, 180, 0.16, { type: 'sawtooth', gain: 0.2, slide: -70 }); hiss(at, 0.08, { gain: 0.08, freq: 600 }); },
    // One simulated day passed.
    day: (at) => { tone(at, 880, 0.05, { type: 'triangle', gain: 0.16 }); tone(at + 0.06, 1180, 0.06, { type: 'triangle', gain: 0.12 }); },
    // A soft two-tone siren when a new outbreak appears.
    alert: (at) => {
      tone(at, 659, 0.16, { type: 'sine', gain: 0.2, slide: -140 });
      tone(at + 0.18, 523, 0.2, { type: 'sine', gain: 0.18, slide: -110 });
      tone(at + 0.4, 659, 0.16, { type: 'sine', gain: 0.14, slide: -140 });
    },
    // Rapid-test radar sweep: rising chirp with sonar blips.
    radar: (at) => {
      tone(at, 320, 0.5, { type: 'sine', gain: 0.22, slide: 1250 });
      [0.12, 0.28, 0.44].forEach((off) => tone(at + off, 1560, 0.06, { type: 'triangle', gain: 0.14 }));
      hiss(at, 0.3, { gain: 0.05, freq: 3200 });
    },
    // Confirmation chime when an intervention is correctly targeted.
    confirm: (at) => {
      tone(at, 523.25, 0.09, { type: 'sine', gain: 0.28 });
      tone(at + 0.08, 659.25, 0.09, { type: 'sine', gain: 0.26 });
      tone(at + 0.16, 783.99, 0.16, { type: 'sine', gain: 0.24 });
    },
    // Low rising growl when the pathogen mutates into the next stage.
    mutate: (at) => {
      tone(at, 140, 0.55, { type: 'sawtooth', gain: 0.16, slide: 320 });
      hiss(at + 0.05, 0.4, { gain: 0.07, freq: 500 });
    },
    // A pathogen was eradicated.
    eradicate: (at) => {
      [659.25, 880, 1046.5, 1318.5].forEach((f, i) => tone(at + i * 0.09, f, 0.16, { type: 'sine', gain: 0.26 }));
    },
    // The run was won.
    win: (at) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(at + i * 0.12, f, 0.3, { type: 'sine', gain: 0.3 }));
      tone(at + 0.52, 1318.5, 0.5, { type: 'triangle', gain: 0.2 });
    },
    // The run was lost.
    lose: (at) => {
      [392, 329.6, 261.6, 196].forEach((f, i) => tone(at + i * 0.14, f, 0.26, { type: 'sawtooth', gain: 0.16, slide: -18 }));
      hiss(at + 0.1, 0.4, { gain: 0.1, freq: 420 });
    },
  };

  function play(name) {
    if (muted) return;
    const c = audio();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    const recipe = recipes[name];
    if (!recipe) return;
    try { recipe(c.currentTime + 0.001); } catch { /* a silenced cue must never break a move */ }
  }

  function setMuted(next) {
    muted = Boolean(next);
    try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch { /* ignore */ }
    return muted;
  }

  window.GASFX = {
    play,
    setMuted,
    toggle: () => setMuted(!muted),
    get muted() { return muted; },
  };
})();
