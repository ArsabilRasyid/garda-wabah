// Synthesised interaction sound for Garda Wabah.
// Every cue is built from oscillators at call time, so the game stays a single
// static folder with no audio requests. A missing or blocked AudioContext only
// silences the console; it never changes the simulation.
//
// Layers:
//  1. Ambient command-room pad (slow Am–F–C–G chords, very quiet, started
//     from the first audible cue so autoplay policies are respected).
//  2. Interaction cues (tap/select/tab/action/denied/day).
//  3. Category sonars — a warm ping for medical, bubbly water tones for
//     environment, a deep echo for transport, soft chimes for social orders.
//  4. Globe whoosh while dragging, telemetry blips while research climbs,
//     and a soft double-thump heartbeat alarm while panic is above 75%.
(function () {
  const KEY = 'garda-wabah-sound';
  let ctx = null;
  let master = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }

  // --- Ambience state (pad chords cycle underneath everything else) ---
  let ambGain = null;
  let ambTimer = null;
  let ambChordIndex = 0;
  // --- Rain bed state (filtered looping noise during extreme-rain events) ---
  let rainGain = null;
  let rainSrc = null;
  let rainOn = false;
  const AMBIENT_CHORDS = [
    [110.0, 164.81, 261.63], // Am9-ish: A2 E3 C4
    [87.31, 130.81, 220.0], // Fmaj: F2 C3 A3
    [130.81, 196.0, 261.63], // C: C3 G3 C4
    [98.0, 146.83, 246.94], // G: G2 D3 B3
  ];

  function audio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
      ambGain = ctx.createGain();
      ambGain.gain.value = 0;
      ambGain.connect(master);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // One shaped tone: an optional pitch slide keeps impacts from sounding like a beep.
  function tone(at, freq, dur, { type = 'sine', gain = 0.5, slide = 0, attack = 0.008, dest = null } = {}) {
    const c = ctx;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), at + dur);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(amp).connect(dest || master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  // A filtered noise burst gives clicks and impacts a physical edge.
  function hiss(at, dur, { gain = 0.25, freq = 1800, q = 0.9, sweepTo = 0 } = {}) {
    const c = ctx;
    const frames = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, frames, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      const envelope = 1 - i / frames;
      data[i] = (Math.random() * 2 - 1) * envelope * envelope;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, at);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), at + dur);
    filter.Q.value = q;
    const amp = c.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(master);
    src.start(at);
  }

  // --- Layer 1: ambient pad ---------------------------------------------
  function padChord(freqs, at) {
    const c = ctx;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.4;
    filter.connect(ambGain);
    for (const freq of freqs) {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const amp = c.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(0.16, at + 2.8); // slow swell, nothing sharp
      amp.gain.setValueAtTime(0.16, at + 6.2);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 9.6); // gentle release into the next chord
      osc.connect(amp).connect(filter);
      osc.start(at);
      osc.stop(at + 9.8);
    }
  }

  // Soft rain bed: looped noise through a lowpass, faded in/out slowly.
  // Started/stopped by the view when an extreme-rain event is active.
  function setRain(on) {
    const c = audio();
    if (!c || !master || !ambGain) return;
    const want = Boolean(on) && !muted;
    if (want === rainOn && (want ? rainSrc !== null : rainSrc === null)) return;
    rainOn = want;
    try {
      if (want && !rainSrc) {
        const frames = c.sampleRate * 2;
        const buffer = c.createBuffer(1, frames, c.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
        rainSrc = c.createBufferSource();
        rainSrc.buffer = buffer;
        rainSrc.loop = true;
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 720;
        rainGain = c.createGain();
        rainGain.gain.value = 0.0001;
        rainGain.gain.setTargetAtTime(0.055, c.currentTime, 0.8);
        rainSrc.connect(filter).connect(rainGain).connect(master);
        rainSrc.start();
      } else if (!want && rainSrc && rainGain) {
        const src = rainSrc;
        const gain = rainGain;
        rainSrc = null;
        rainGain = null;
        gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.4);
        setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 900);
      }
    } catch { /* rain is dressing only; never break play */ }
  }

  function startAmbience() {
    const c = audio();
    if (!c || ambTimer !== null) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    const fadeTo = muted ? 0 : 0.32;
    ambGain.gain.cancelScheduledValues(c.currentTime);
    ambGain.gain.setTargetAtTime(fadeTo, c.currentTime, 1.4);
    const nextChord = () => {
      try {
        padChord(AMBIENT_CHORDS[ambChordIndex % AMBIENT_CHORDS.length], ctx.currentTime + 0.02);
      } catch { /* a silent pad must never break a move */ }
      ambChordIndex += 1;
    };
    nextChord();
    ambTimer = setInterval(nextChord, 7000);
  }

  const recipes = {
    // Pointer landed on a map node or a control.
    tap: (at) => { tone(at, 700, 0.05, { type: 'triangle', gain: 0.22 }); hiss(at, 0.03, { gain: 0.1, freq: 2400 }); },
    // Soft whoosh while the 3D globe spins under the finger/cursor.
    whoosh: (at) => {
      hiss(at, 0.34, { gain: 0.14, freq: 380, q: 1.4, sweepTo: 1500 });
      tone(at, 170, 0.22, { type: 'sine', gain: 0.05, slide: 90, attack: 0.06 });
    },
    // Light tick for short inertia spins (kept for compatibility).
    rotate: (at) => { tone(at, 210, 0.06, { type: 'triangle', gain: 0.08, slide: 60 }); hiss(at, 0.05, { gain: 0.04, freq: 1000, sweepTo: 1500 }); },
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
    // Category sonars: each order family pings differently under the verdict cue.
    'sonar-medis': (at) => {
      tone(at, 392, 0.5, { type: 'sine', gain: 0.2, slide: -36, attack: 0.02 });
      tone(at + 0.22, 392, 0.4, { type: 'sine', gain: 0.09, slide: -30, attack: 0.02 });
      tone(at + 0.05, 587.33, 0.3, { type: 'triangle', gain: 0.1, attack: 0.02 });
    },
    'sonar-lingkungan': (at) => {
      tone(at, 523.25, 0.2, { type: 'sine', gain: 0.16, slide: 280, attack: 0.03 });
      tone(at + 0.12, 659.25, 0.22, { type: 'sine', gain: 0.13, slide: 240, attack: 0.03 });
      hiss(at, 0.22, { gain: 0.05, freq: 1400, q: 1.2, sweepTo: 900 });
    },
    'sonar-transportasi': (at) => {
      tone(at, 174.61, 0.62, { type: 'sine', gain: 0.24, slide: -26, attack: 0.015 });
      tone(at + 0.3, 174.61, 0.5, { type: 'sine', gain: 0.1, slide: -20, attack: 0.015 });
      hiss(at, 0.16, { gain: 0.05, freq: 900, q: 1.6 });
    },
    'sonar-sosial': (at) => {
      tone(at, 880, 0.24, { type: 'triangle', gain: 0.13, attack: 0.02 });
      tone(at + 0.11, 1174.66, 0.3, { type: 'triangle', gain: 0.1, attack: 0.02 });
    },
    // Telemetry blips while research data streams in.
    telemetry: (at) => {
      [1567.98, 2093.0, 1567.98].forEach((f, i) => tone(at + i * 0.07, f, 0.06, { type: 'sine', gain: 0.11, attack: 0.004 }));
      hiss(at, 0.12, { gain: 0.035, freq: 3400, q: 1.4 });
    },
    // Soft heartbeat alarm while public panic is critical (>75%).
    alarm: (at) => {
      tone(at, 64, 0.2, { type: 'sine', gain: 0.38, slide: -14, attack: 0.012 });
      tone(at + 0.21, 58, 0.17, { type: 'sine', gain: 0.27, slide: -10, attack: 0.012 });
    },
    // Distant ambulance wail passing the command centre (new outbreak/mutation).
    'siren-far': (at) => {
      tone(at, 650, 0.5, { type: 'triangle', gain: 0.1, slide: 300, attack: 0.09 });
      tone(at + 0.5, 950, 0.5, { type: 'triangle', gain: 0.12, slide: -300, attack: 0.06 });
      tone(at + 1.0, 650, 0.5, { type: 'triangle', gain: 0.09, slide: 300, attack: 0.08 });
      tone(at + 1.5, 950, 0.55, { type: 'triangle', gain: 0.07, slide: -300, attack: 0.1 });
      hiss(at, 1.9, { gain: 0.02, freq: 2400, q: 0.7 });
    },
    // Hospital monitor beep while many patients are critical.
    monitor: (at) => {
      tone(at, 880, 0.07, { type: 'sine', gain: 0.1, attack: 0.004 });
      tone(at + 0.13, 880, 0.05, { type: 'sine', gain: 0.06, attack: 0.004 });
    },
    // Seasonal event / aid notification: a calm rising pair, never a siren.
    seasonal: (at) => {
      tone(at, 659.25, 0.18, { type: 'triangle', gain: 0.14, attack: 0.03 });
      tone(at + 0.14, 987.77, 0.28, { type: 'triangle', gain: 0.12, attack: 0.03 });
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
    // The first audible cue is a user gesture in practice — bring the pad in under it.
    if (ambTimer === null) startAmbience();
    const recipe = recipes[name];
    if (!recipe) return;
    try { recipe(c.currentTime + 0.001); } catch { /* a silenced cue must never break a move */ }
  }

  function setMuted(next) {
    muted = Boolean(next);
    try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch { /* ignore */ }
    if (ctx && ambGain) {
      ambGain.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.25);
    } else if (!muted) {
      startAmbience();
    }
    if (muted) setRain(false); // the view re-requests rain each frame after unmute
    return muted;
  }

  window.GASFX = {
    play,
    setMuted,
    toggle: () => setMuted(!muted),
    startAmbience,
    startMusic: startAmbience,
    setRain,
    get muted() { return muted; },
    get ambienceStarted() { return ambTimer !== null; },
  };
})();
