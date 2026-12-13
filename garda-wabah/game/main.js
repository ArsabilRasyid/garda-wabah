// View layer for Garda Wabah: tactical world canvas, hotspots, 4-tab console,
// 3-day tutorial, time controls, tooltips, alerts, and settlement chart.
(async function () {
  const t = await window.GAI18n;
  const K = window.GAKernel(window.GAME_RULES);
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const canvas = document.getElementById('stage');
  const mapSvg = document.getElementById('map-svg');
  const g = canvas.getContext('2d');
  const hotspots = document.getElementById('hotspots');
  const bubbles = document.getElementById('bubbles');
  const hudEl = document.getElementById('hud');
  const consoleEl = document.getElementById('console');
  const statusStrip = document.getElementById('status-strip');
  const hudActions = document.getElementById('hud-actions');
  const goalEl = document.getElementById('goal');
  const clockEl = document.getElementById('clock');
  const valPanic = document.getElementById('val-panic');
  const valCash = document.getElementById('val-cash');
  const valAlive = document.getElementById('val-alive');
  const warnPanic = document.getElementById('warn-panic');
  const warnCash = document.getElementById('warn-cash');
  const warnAlive = document.getElementById('warn-alive');
  const meterPanic = document.getElementById('meter-panic');
  const meterCash = document.getElementById('meter-cash');
  const meterAlive = document.getElementById('meter-alive');
  const tutBar = document.getElementById('tutorial-bar');
  const tutText = document.getElementById('tutorial-text');
  const confirmPill = document.getElementById('confirm-pill');
  const alertBanner = document.getElementById('alert-banner');
  const actionFeedback = document.getElementById('action-feedback');
  const regionSummary = document.getElementById('region-card');
  const regionSummaryText = document.getElementById('region-summary-text');
  const btnEduRegion = document.getElementById('btn-edu-region');
  const eduCard = document.getElementById('edu-card');
  const tabRow = document.getElementById('tab-row');
  const actionRow = document.getElementById('action-row');
  const tooltipCard = document.getElementById('tooltip-card');
  const guideModal = document.getElementById('guide-modal');
  const endScreen = document.getElementById('end-screen');
  const resultEl = document.getElementById('result');
  const endCause = document.getElementById('end-cause');
  const endStats = document.getElementById('end-stats');
  const endChart = document.getElementById('end-chart');
  const endEradicated = document.getElementById('end-eradicated');
  const endAnalysis = document.getElementById('end-analysis');
  const btnContinueEndless = document.getElementById('btn-continue-endless');
  const ceremony = document.getElementById('ceremony');
  const readyScreen = document.getElementById('ready-screen');
  const pauseModal = document.getElementById('pause-modal');
  const btnStart = document.getElementById('btn-start');
  const btnResume = document.getElementById('btn-resume');
  const btnReset = document.getElementById('btn-reset');
  const SEED = Number(params.get('seed')) || 1;
  const SVGI = (name, cls) => window.GAICONS.svg(name, cls);
  const SFX = window.GASFX;

  const ACTION_ICONS = {
    'aksi-rapid-test': 'actRapid',
    'aksi-icu': 'actIcu',
    'aksi-antivirus': 'actAntivirus',
    'aksi-vaksin': 'actVaksin',
    'aksi-masker': 'actMasker',
    'aksi-air': 'actAir',
    'aksi-fogging': 'actFogging',
    'aksi-dekontaminasi': 'actDekon',
    'aksi-lockdown': 'actLockdown',
    'aksi-tutup-rute': 'actRute',
    'aksi-screening': 'actScreening',
    'aksi-edukasi': 'actEdukasi',
    'aksi-stimulus': 'actStimulus',
    'aksi-tim-cepat': 'actTim',
  };
  // Narrow consoles carry a short operating name; the full name and its
  // consequence card stay one tap away in the tooltip.
  const ACTION_SHORT = {
    'aksi-rapid-test': 'Rapid Test',
    'aksi-icu': 'ICU',
    'aksi-antivirus': 'Antivirus',
    'aksi-vaksin': 'Vaksin',
    'aksi-masker': 'Masker/APD',
    'aksi-air': 'Air Bersih',
    'aksi-fogging': 'Fogging',
    'aksi-dekontaminasi': 'Dekon.',
    'aksi-lockdown': 'Lockdown',
    'aksi-tutup-rute': 'Tutup Rute',
    'aksi-screening': 'Screening',
    'aksi-edukasi': 'Edukasi',
    'aksi-stimulus': 'Stimulus',
    'aksi-tim-cepat': 'Tim Cepat',
  };
  const TAB_ICONS = { medis: 'tabMedis', lingkungan: 'tabLingkungan', transportasi: 'tabTransportasi', sosial: 'tabSosial' };
  const PATHOGEN_ICONS = {
    'flu-mutan': 'virus',
    'kolera-hiper': 'droplet',
    'demam-vektor': 'bug',
    'spora-klandestin': 'spore',
    'virus-zoonosis': 'paw',
    'patogen-hibrida': 'hybrid',
  };
  // Real-world anchors for the six fictional pathogens: why each one appears,
  // how it physically travels, and why the matching intervention breaks its chain.
  const PATHOGEN_EDU = {
    'flu-mutan': {
      real: 'Seperti influenza musiman yang bermutasi (mis. flu burung H5N1)',
      cause: 'Mutasi virus influenza musiman — protein permukaannya berubah sehingga antibodi lama kurang mengenalinya.',
      spread: 'Droplet udara saat batuk/berbicara lalu terbawa pesawat. Hub bandara paling rentan.',
      cure: 'Masker menyaring droplet di sumbernya; screening perbatasan menyaring pembawa di pintu masuk.',
    },
    'kolera-hiper': {
      real: 'Seperti kolera (Vibrio cholerae) dari air tercemar',
      cause: 'Pencemaran sanitasi: tinja penderita mencemari sumur, sungai, dan air minum.',
      spread: 'Lewat air dan jalur laut — bukan lewat udara. Pelabuhan dan kawasan sanitasi buruk paling rentan.',
      cure: 'Sterilisasi air membunuh bakteri di sumbernya. Masker tidak mempan karena bakteri tidak terbang di udara.',
    },
    'demam-vektor': {
      real: 'Seperti demam berdarah & malaria yang dibawa nyamuk',
      cause: 'Genangan air di musim hujan menjadi sarang nyamuk Aedes/Anopheles pembawa virus & parasit.',
      spread: 'Digigit nyamuk yang berpindah antar rumah. Wilayah tropis lembab paling rentan.',
      cure: 'Fogging membunuh nyamuk dewasa pembawa. Masker tidak mempan karena penularnya hewan, bukan droplet.',
    },
    'spora-klandestin': {
      real: 'Seperti antraks — spora bakteri tanah yang sangat awet',
      cause: 'Spora bertahan bertahun-tahun di tanah dan residu lingkungan, lalu terhirup/terkontak saat area terganggu.',
      spread: 'Kontak debu dan residu lingkungan. Tanpa dekontaminasi, infeksi bangkit lagi dari tanah.',
      cure: 'Dekontaminasi total menghancurkan spora di tanah — membunuh kuman di tubuh saja tidak cukup.',
    },
    'virus-zoonosis': {
      real: 'Seperti Ebola / flu burung dari satwa liar ke manusia',
      cause: 'Kontak manusia dengan satwa liar di hutan, peternakan, dan pasar hewan — virus melompat spesies (spillover).',
      spread: 'Cairan tubuh hewan lalu antar-manusia. Fatalitas tinggi; wilayah desa/hutan paling rentan.',
      cure: 'ICU & antivirus menyelamatkan kasus kritis dan menekan kematian; isolasi memutus kontak penularan.',
    },
    'patogen-hibrida': {
      real: 'Fiktif: gabungan sifat beberapa patogen sekaligus',
      cause: 'Mutasi fase lanjut menggabungkan jalur udara + air/vektor dalam satu patogen.',
      spread: 'Jalur ganda antarwilayah; beradaptasi bila aksi yang sama diulang terus-menerus.',
      cure: 'Rotasi vaksin, antivirus, dan dekontaminasi lintas tab mencegahnya beradaptasi terhadap satu cara.',
    },
  };
  const ACTION_FUNC = {
    'aksi-rapid-test': 'Mengungkap kasus tanpa gejala yang tersembunyi',
    'aksi-icu': 'Menambah ranjang untuk kasus kritis',
    'aksi-antivirus': 'Terapi obat antivirus pada penderita',
    'aksi-vaksin': 'Membangun imunitas wilayah terhadap wabah',
    'aksi-masker': 'Distribusi masker/APD untuk warga',
    'aksi-air': 'Sterilisasi air bersih & sanitasi',
    'aksi-fogging': 'Fogging untuk membasmi nyamuk vektor',
    'aksi-dekontaminasi': 'Sterilisasi total area tercemar',
    'aksi-screening': 'Saringan kesehatan di bandara/pelabuhan',
    'aksi-tutup-rute': 'Menutup satu jalur transportasi terinfeksi',
    'aksi-lockdown': 'Mengunci mobilitas seluruh wilayah',
    'aksi-edukasi': 'Kampanye edukasi & lawan hoaks',
    'aksi-stimulus': 'Bantuan ekonomi warga & kas',
    'aksi-tim-cepat': 'Unit reaksi cepat ke wilayah terpilih',
  };
  // Actions aimed at one transmission route: using one against a pathogen that
  // does not travel that route is the classic wrong-target mistake.
  const TARGETED_ACTIONS = new Set(['aksi-masker', 'aksi-air', 'aksi-fogging', 'aksi-dekontaminasi', 'aksi-screening', 'aksi-icu', 'aksi-antivirus', 'aksi-vaksin', 'aksi-tim-cepat']);

  // Static chrome that never changes during a run: emblem, meter glyphs, the sound
  // toggle, and the icon bullets of the briefing card and the guide.
  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');
  const btnSoundMenu = document.getElementById('btn-sound-menu');
  function paintSound() {
    const on = !SFX.muted;
    soundIcon.innerHTML = SVGI(on ? 'soundOn' : 'soundOff');
    btnSound.setAttribute('aria-pressed', String(on));
    btnSound.dataset.gaSound = on ? 'on' : 'off';
    if (btnSoundMenu) {
      btnSoundMenu.textContent = on ? 'Suara: Aktif' : 'Suara: Nonaktif';
      btnSoundMenu.setAttribute('aria-pressed', String(on));
    }
  }
  function decorateChrome() {
    const mark = document.getElementById('brand-mark');
    if (mark) mark.innerHTML = SVGI('shield');
    clockEl.insertAdjacentHTML('afterbegin', `<span class="meter-ic">${SVGI('day')}</span>`);
    for (const [id, name] of [['meter-panic', 'panic'], ['meter-cash', 'cash'], ['meter-alive', 'people']]) {
      document.getElementById(id)?.insertAdjacentHTML('afterbegin', `<span class="meter-ic">${SVGI(name)}</span>`);
    }
    document.querySelectorAll('.ready-rules li').forEach((li, i) => {
      li.insertAdjacentHTML('afterbegin', `<span class="li-ic">${SVGI(['target', 'virus', 'shield'][i] || 'info')}</span>`);
    });
    document.querySelectorAll('#guide-modal h3').forEach((h, i) => {
      h.insertAdjacentHTML('afterbegin', `<span class="li-ic">${SVGI(['statusAman', 'virus', 'statusKritis'][i] || 'info')}</span>`);
    });
    document.getElementById('tutorial-bar')
      ?.insertAdjacentHTML('afterbegin', `<span class="li-ic">${SVGI('megaphone')}</span>`);
    // The outbreak guide is an encyclopedia of compact cards, one per pathogen.
    const guideBox = document.getElementById('guide-pathogens');
    if (guideBox && !guideBox.childElementCount) {
      guideBox.innerHTML = window.GAME_RULES.PATHOGEN_CATALOG.map((p) => {
        const edu = PATHOGEN_EDU[p.id] || {};
        const weak = (p.weaknesses || []).map((id) => window.GAME_RULES.ACTION_CATALOG.find((a) => a.id === id)?.label || id).join(' · ');
        return `<article class="guide-card">
          <h4><span class="li-ic">${SVGI(PATHOGEN_ICONS[p.id] || 'virus')}</span>${p.name}</h4>
          <p class="guide-real">${edu.real || ''}</p>
          <p><b>Sebab:</b> ${edu.cause || ''}</p>
          <p><b>Penularan:</b> ${edu.spread || ''}</p>
          <p><b>Cara atasi:</b> ${edu.cure || ''}</p>
          <p class="guide-weak">Paling efektif: ${weak}</p>
        </article>`;
      }).join('');
    }
    paintSound();
  }

  const pathogenById = (id) => window.GAME_RULES.PATHOGEN_CATALOG.find((p) => p.id === id);
  const actionLabel = (id) => window.GAME_RULES.ACTION_CATALOG.find((a) => a.id === id)?.label || id;

  function showEduCard(pathogenId) {
    const pat = pathogenById(pathogenId);
    const edu = PATHOGEN_EDU[pathogenId];
    if (!pat || !edu) return;
    document.getElementById('edu-title').innerHTML =
      `<span class="li-ic">${SVGI(PATHOGEN_ICONS[pathogenId] || 'virus')}</span>${pat.name} Terdeteksi`;
    document.getElementById('edu-real').textContent = edu.real;
    document.getElementById('edu-cause').textContent = edu.cause;
    document.getElementById('edu-spread').textContent = edu.spread;
    document.getElementById('edu-cure').textContent = edu.cure;
    eduCard.hidden = false;
    eduCard.classList.remove('enter');
    void eduCard.offsetWidth;
    eduCard.classList.add('enter');
    gsapIn(eduCard);
  }

  function showFeedback(kind, html) {
    actionFeedback.dataset.tone = kind;
    actionFeedback.innerHTML = html;
    actionFeedback.hidden = false;
    actionFeedback.classList.remove('enter');
    void actionFeedback.offsetWidth;
    actionFeedback.classList.add('enter');
    gsapIn(actionFeedback);
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { actionFeedback.hidden = true; }, 7000);
  }
  decorateChrome();
  btnSound.addEventListener('click', () => {
    SFX.toggle();
    paintSound();
    if (!SFX.muted) SFX.play('select');
  });
  btnSoundMenu?.addEventListener('click', () => {
    SFX.toggle();
    paintSound();
    if (!SFX.muted) SFX.play('select');
  });
  document.getElementById('btn-close-edu')?.addEventListener('click', () => { eduCard.hidden = true; });
  document.getElementById('btn-close-region')?.addEventListener('click', () => {
    regionCardOpen = false;
    layout();
  });
  btnEduRegion?.addEventListener('click', () => {
    const sel = K.S?.regions.find((r) => r.id === K.S.selectedId);
    if (sel?.pathogen) showEduCard(sel.pathogen);
  });
  // Clicking empty map closes the floating detail card; clicking a region opens it.
  canvas.addEventListener('pointerdown', () => {
    if (regionCardOpen) {
      regionCardOpen = false;
      layout();
    }
  });

  // Live map actors: the region markers are the painted subjects of this scene, so each
  // one carries the last action that touched it and a revision the input witnesses can
  // compare before and after a click.
  const actorLife = new Map();
  let actorRevision = 0;
  function noteActorAction(action) {
    const id = action?.id || '';
    if (!id) return;
    actorRevision += 1;
    const touch = (regionId) => {
      if (!regionId) return;
      const prior = actorLife.get(regionId);
      actorLife.set(regionId, { action: id, revision: Math.max(actorRevision, (prior?.revision || 0) + 1) });
    };
    const selected = K.S?.selectedId || K.S?.regions?.[0]?.id;
    if (id.startsWith('pilih-')) {
      touch(action?.at || id.slice(6));
    } else if (id === 'tunggu') {
      for (const region of K.S?.regions || []) touch(region.id);
    } else {
      // Actions and tab changes resolve against the selected region's console.
      touch(selected);
    }
  }

  const COLORS = {
    aman: '#22C55E',
    waspada: '#FACC15',
    mewabah: '#F97316',
    kritis: '#EF4444',
    udara: '#38BDF8',
    laut: '#22C55E',
    darat: '#FACC15',
  };

  const SPEED_MS = { pause: 0, '1x': 4500, '2x': 2000, '3x': 900 };
  let simSpeed = '1x';
  let lastTickAt = 0;
  let lastActionFeedback = null;
  let lastActionAt = 0;
  let currentMode = 'desktop';
  let compactPhone = false;
  let safeBand = { top: 200, bottom: 600 };
  let flow = 'ready';
  let lastSoundStatus = 'playing';
  // Floating region detail and education cards: the map stays clean until the
  // player opens a region (or a new pathogen is identified).
  let regionCardOpen = false;
  const seenPathogens = new Set();
  let feedbackTimer = null;
  const actionStats = { right: 0, wrong: 0, rightByAction: {}, wrongByAction: {}, wrongExamples: [] };
  const mapEffects = [];
  const floaters = [];
  let lastHudSnapshot = null;
  let lastPhaseTier = null;
  let regionCardWasHidden = true;

  // GSAP (loaded from CDN) polishes card and banner entrances; without it the
  // CSS panel-rise animations carry the same motion, so play never depends
  // on the network.
  const hasGsap = () => typeof window.gsap !== 'undefined';
  function gsapIn(el) {
    if (!el || reducedMotion.matches || !hasGsap()) return;
    window.gsap.fromTo(el, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.32, ease: 'power2.out', overwrite: true, clearProps: 'transform' });
  }
  function shakeWorld() {
    const world = document.getElementById('world');
    if (!world || reducedMotion.matches) return;
    if (hasGsap()) {
      window.gsap.timeline()
        .to(world, { x: -6, y: 2, duration: 0.05, ease: 'power1.inOut' })
        .to(world, { x: 5, y: -2, duration: 0.05, ease: 'power1.inOut' })
        .to(world, { x: -3, y: 1, duration: 0.05, ease: 'power1.inOut' })
        .to(world, { x: 0, y: 0, duration: 0.07, ease: 'power1.out' });
    } else {
      world.classList.remove('shake');
      void world.offsetWidth;
      world.classList.add('shake');
      setTimeout(() => world.classList.remove('shake'), 420);
    }
  }

  // Smooth HUD numbers: each meter eases toward its new value instead of snapping.
  // The DOM always settles on the exact number, so the meters stay readable.
  const hudTween = { panic: { val: null, target: null }, cash: { val: null, target: null }, alive: { val: null, target: null } };
  function paintHudNumbers() {
    valPanic.textContent = `${Math.round(hudTween.panic.val)}%`;
    valCash.textContent = `${Math.round(hudTween.cash.val)} M`;
    valAlive.textContent = `${Math.round(hudTween.alive.val)}%`;
  }
  function setHudTarget(key, target) {
    const m = hudTween[key];
    if (m.val === null || reducedMotion.matches) m.val = target;
    m.target = target;
    paintHudNumbers();
  }
  function easeHudNumbers() {
    let moved = false;
    for (const m of Object.values(hudTween)) {
      if (m.target === null) continue;
      const delta = m.target - m.val;
      if (Math.abs(delta) < 0.4) {
        if (m.val !== m.target) { m.val = m.target; moved = true; }
        continue;
      }
      m.val += delta * 0.16;
      moved = true;
    }
    if (moved) paintHudNumbers();
  }

  // Map motion bookkeeping: a status change pops its node, and each new day sweeps
  // a light band across the board so the turn boundary is visible.
  const nodeStatusSeen = new Map();
  const nodePopAt = new Map();
  const nodeColorAnim = new Map();
  const hexRgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const mixHex = (a, b, t) => {
    const ca = hexRgb(a); const cb = hexRgb(b);
    return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
  };
  let lastDaySeen = 0;
  let daySweepAt = 0;
  let lastTabShown = '';
  let lastSelShown = '';

  // Custom run controls: ready -> playing <-> paused, ended -> playing.
  // Nothing advances outside `playing`, and `data-ga-state` mirrors what the player sees.
  function setFlow(next) {
    if (next !== 'paused' && pauseModal.open) pauseModal.close();
    flow = next;
    document.documentElement.dataset.gaState = next;
    readyScreen.hidden = next !== 'ready';
    if (next === 'paused' && !pauseModal.open) pauseModal.showModal();
    if (next === 'ready') btnStart.focus({ preventScroll: true });
    layout();
    // Leaving the pause dialog returns keyboard focus to its opener, now that the HUD is visible again.
    if (next === 'playing') {
      document.getElementById('pause')?.focus({ preventScroll: true });
    }
  }

  // Keyboard focus must survive the per-step DOM rebuild, so the map stays reachable after a move.
  function focusFirstAction() {
    const target = hotspots.querySelector('[data-ga-action="pilih-nusantara"]') ||
      hotspots.querySelector('[data-ga-action]');
    target?.focus({ preventScroll: true });
  }

  function startRun() {
    if (flow !== 'ready') return;
    setFlow('playing');
    // The tutorial strip is hidden on the ready screen; lay out again so the map rows start below it.
    layout();
    focusFirstAction();
  }

  function pauseRun() {
    if (flow !== 'playing' || K.api.status() !== 'playing') return;
    setFlow('paused');
  }

  function resumeRun() {
    if (flow === 'paused') setFlow('playing');
  }

  let resettingFromGame = false;
  function resetRun(toReady) {
    resettingFromGame = true;
    K.api.reset(SEED);
    resettingFromGame = false;
    setFlow(toReady ? 'ready' : 'playing');
    if (!toReady) focusFirstAction();
  }

  const WORLD = { w: 1600, h: 900 };
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    cam.W = innerWidth;
    cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr);
    canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`;
    canvas.style.height = `${cam.H}px`;
    currentMode = cam.W < 640 ? 'phone' : cam.H < 500 ? 'landscape' : 'desktop';
    // The SVG landmass only ever sits under the free-form desktop layout.
    // (toggleAttribute: hidden does not reflect through the property on SVG.)
    if (mapSvg) mapSvg.toggleAttribute('hidden', currentMode !== 'desktop');
    compactPhone = currentMode === 'phone' && cam.H < 680;
    document.documentElement.dataset.gaMode = currentMode;
    cam.s = Math.min(cam.W / WORLD.w, cam.H / WORLD.h);
    cam.ox = (cam.W - WORLD.w * cam.s) / 2;
    cam.oy = (cam.H - WORLD.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateSafeBand() {
    // On phones the wait control lives in the console so the top controls fit on one row,
    // and the day clock rides beside the title so the meters fit on one row. Very short
    // phones move the wait control up and retire the console header to give the map room.
    const hudHome = document.querySelector('.top-controls');
    const consoleTop = document.querySelector('.console-top');
    const brandBox = document.querySelector('.brand-box');
    const metersRow = document.querySelector('.meters-row');
    compactPhone = currentMode === 'phone' && innerHeight < 680;
    document.documentElement.dataset.gaCompact = compactPhone ? 'true' : 'false';
    if (compactPhone) {
      if (hudHome && hudActions.parentElement !== hudHome) hudHome.append(hudActions);
    } else if (currentMode !== 'desktop') {
      if (consoleTop && hudActions.parentElement !== consoleTop) consoleTop.prepend(hudActions);
    } else if (hudHome && hudActions.parentElement !== hudHome) {
      hudHome.append(hudActions);
    }
    if (currentMode === 'phone') {
      if (brandBox && clockEl.parentElement !== brandBox) brandBox.append(clockEl);
    } else if (metersRow && clockEl.parentElement !== metersRow) {
      metersRow.prepend(clockEl);
    }
    const hudRect = hudEl.getBoundingClientRect();
    statusStrip.style.top = `${Math.ceil(hudRect.bottom + 6)}px`;
    const stripRect = statusStrip.getBoundingClientRect();
    const consoleRect = consoleEl.getBoundingClientRect();
    // The strip already sits below the HUD, so only a small node-radius gap is needed.
    const topEdge = Math.max(hudRect.bottom, stripRect.bottom);
    const tight = currentMode === 'landscape';
    safeBand = {
      top: Math.ceil(topEdge + (tight ? 26 : compactPhone ? 32 : currentMode === 'phone' ? 34 : 30)),
      // Landscape labels hang below the dot, so the centre band stops above them
      // instead of letting a label land on the tab row.
      bottom: Math.floor(consoleRect.top - (tight ? 53 : compactPhone ? 40 : currentMode === 'phone' ? 34 : 26)),
    };
    window.__GA_BAND__ = { top: safeBand.top, bottom: safeBand.bottom, consoleTop: Math.round(consoleRect.top), mode: currentMode, tight };
  }

  function regionPos(r, index = 0) {
    if (currentMode === 'phone') {
      const colW = (cam.W - 108) / 2;
      const topY = safeBand.top;
      const span = Math.max(96, safeBand.bottom - topY);
      const rowH = span / 3;
      return {
        x: 54 + r.px * colW,
        y: topY + r.py * rowH,
      };
    }
    if (currentMode === 'landscape') {
      const topY = safeBand.top;
      const span = safeBand.bottom - topY;
      if (span < 52) {
        // One row of twelve keeps every 44px target out of the tab row when the
        // sideways HUD leaves less than two rows of map band.
        const colW = (cam.W - 88) / 11;
        return { x: 44 + index * colW, y: topY + Math.max(0, span) / 2 };
      }
      const col = index % 6;
      const row = Math.floor(index / 6);
      const colW = (cam.W - 140) / 5;
      return {
        x: 70 + col * colW,
        y: row ? safeBand.bottom : topY,
      };
    }
    const rawX = cam.ox + r.x * cam.s;
    const rawY = cam.oy + r.y * cam.s;
    return {
      x: Math.max(54, Math.min(cam.W - 54, rawX)),
      y: Math.max(safeBand.top, Math.min(safeBand.bottom, rawY)),
    };
  }

  // One signature effect per order, played on the region it was used on:
  // radar scans for rapid tests, a shield dome for masks, blue ripples for
  // clean water, smoke puffs for fogging, and a healing cross for treatment.
  function drawActionEffects(now, posMap) {
    for (let i = mapEffects.length - 1; i >= 0; i -= 1) {
      const fx = mapEffects[i];
      const age = now - fx.start;
      if (age < 0 || age > 1600) { mapEffects.splice(i, 1); continue; }
      const p = posMap.get(fx.regionId);
      if (!p) continue;
      const t = reducedMotion.matches ? 0.35 : Math.min(1, age / 1600);
      const fade = 1 - t;
      g.save();
      g.globalAlpha = Math.max(0, fade);
      if (fx.actionId === 'aksi-rapid-test') {
        g.strokeStyle = '#22D3EE';
        g.lineWidth = 2.5;
        for (let k = 0; k < 3; k += 1) {
          const rr = 8 + ((t * 3 + k / 3) % 1) * 44;
          g.beginPath();
          g.arc(p.x, p.y, rr, 0, Math.PI * 2);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(p.x - 30, p.y); g.lineTo(p.x + 30, p.y);
        g.moveTo(p.x, p.y - 30); g.lineTo(p.x, p.y + 30);
        g.stroke();
      } else if (fx.actionId === 'aksi-masker') {
        g.strokeStyle = '#34D399';
        g.lineWidth = 4;
        g.shadowColor = '#34D399';
        g.shadowBlur = 12;
        g.beginPath();
        g.arc(p.x, p.y, 26 + t * 6, Math.PI * 0.85, Math.PI * 2.15);
        g.stroke();
        g.beginPath();
        g.arc(p.x, p.y, 32 + t * 6, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else if (fx.actionId === 'aksi-air') {
        g.strokeStyle = '#38BDF8';
        g.lineWidth = 2.5;
        for (let k = 0; k < 3; k += 1) {
          const rr = 8 + ((t * 3 + k / 3) % 1) * 38;
          g.beginPath();
          g.ellipse(p.x, p.y + 4, rr * 1.35, rr * 0.55, 0, 0, Math.PI * 2);
          g.stroke();
        }
      } else if (fx.actionId === 'aksi-fogging') {
        for (let k = 0; k < 9; k += 1) {
          const drift = ((k * 37) % 40) - 20;
          const rise = reducedMotion.matches ? 6 : t * 42;
          g.fillStyle = k % 2 ? 'rgba(148,163,184,0.55)' : 'rgba(226,232,240,0.45)';
          g.beginPath();
          g.arc(p.x + drift + rise * 0.3, p.y - 6 - rise - (k % 3) * 5, 5 + (k % 4) * 2 + t * 5, 0, Math.PI * 2);
          g.fill();
        }
      } else if (['aksi-icu', 'aksi-antivirus', 'aksi-vaksin', 'aksi-tim-cepat'].includes(fx.actionId)) {
        g.fillStyle = '#22C55E';
        g.shadowColor = '#22C55E';
        g.shadowBlur = 12;
        const s = 10 + t * 2;
        g.fillRect(p.x - 3.5, p.y - s, 7, s * 2);
        g.fillRect(p.x - s, p.y - 3.5, s * 2, 7);
        g.strokeStyle = '#86EFAC';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x, p.y, 20 + t * 16, 0, Math.PI * 2);
        g.stroke();
      } else if (fx.actionId === 'aksi-dekontaminasi') {
        g.strokeStyle = '#F97316';
        g.lineWidth = 3;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(reducedMotion.matches ? 0 : t * 0.9);
        const s = 24 + t * 6;
        g.strokeRect(-s, -s, s * 2, s * 2);
        g.restore();
      } else if (fx.actionId === 'aksi-lockdown' || fx.actionId === 'aksi-tutup-rute') {
        g.strokeStyle = '#EF4444';
        g.lineWidth = 3;
        g.setLineDash([6, 5]);
        g.beginPath();
        g.arc(p.x, p.y, 24 + t * 8, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      } else {
        g.strokeStyle = '#67E8F9';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(p.x, p.y, 14 + t * 36, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }
    // Floating cash/panic numbers rise off the region that was just treated.
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const f = floaters[i];
      const age = now - f.start;
      if (age < 0 || age > 1500) { floaters.splice(i, 1); continue; }
      const p = posMap.get(f.regionId);
      if (!p) continue;
      const t = Math.min(1, age / 1500);
      g.save();
      g.globalAlpha = 1 - t;
      g.font = '700 17px "Segoe UI", system-ui, sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(4,10,18,0.85)';
      const fy = p.y - 34 - (reducedMotion.matches ? 0 : t * 36) + f.slot * 18;
      g.strokeText(f.text, p.x, fy);
      g.fillStyle = f.color;
      g.fillText(f.text, p.x, fy);
      g.restore();
    }
  }

  function drawWorld(now) {
    const S = K.S;
    if (!S) return;

    // The canvas is a transparent effects layer: the SVG landmass and the
    // CSS atmosphere gradient sit underneath, routes and nodes paint above.
    g.clearRect(0, 0, cam.W, cam.H);

    // The tactical grid drifts very slowly so the board feels alive at rest.
    const gridStep = 48;
    const gridOx = reducedMotion.matches ? 0 : (now / 240) % gridStep;
    const gridOy = reducedMotion.matches ? 0 : (now / 360) % gridStep;
    g.strokeStyle = 'rgba(37, 64, 94, 0.25)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = -gridStep + gridOx; x < cam.W; x += gridStep) { g.moveTo(x, 0); g.lineTo(x, cam.H); }
    for (let y = -gridStep + gridOy; y < cam.H; y += gridStep) { g.moveTo(0, y); g.lineTo(cam.W, y); }
    g.stroke();

    const posMap = new Map(S.regions.map((r, i) => [r.id, regionPos(r, i)]));
    const regionMap = new Map(S.regions.map((r) => [r.id, r]));

    if (!lastDaySeen) lastDaySeen = S.day;
    else if (lastDaySeen !== S.day) { lastDaySeen = S.day; daySweepAt = now; }

    for (const r of S.regions) {
      const seen = nodeStatusSeen.get(r.id);
      if (seen === undefined) nodeStatusSeen.set(r.id, r.statusColor);
      else if (seen !== r.statusColor) {
        nodeStatusSeen.set(r.id, r.statusColor);
        nodePopAt.set(r.id, now);
        // Status colours melt into each other instead of snapping.
        nodeColorAnim.set(r.id, { from: COLORS[seen] || COLORS.aman, to: COLORS[r.statusColor] || COLORS.aman, at: now });
      }
    }

    for (let idx = 0; idx < S.routes.length; idx++) {
      const rt = S.routes[idx];
      const a = posMap.get(rt.from);
      const b = posMap.get(rt.to);
      const ra = regionMap.get(rt.from);
      const rb = regionMap.get(rt.to);
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - (rt.mode === 'udara' ? 30 : 0);
      g.save();
      g.strokeStyle = rt.closed ? '#475569' : COLORS[rt.mode];
      g.globalAlpha = rt.closed ? 0.35 : 0.45;
      g.lineWidth = rt.mode === 'udara' ? 2.2 : 1.6;
      if (rt.mode === 'laut') g.setLineDash([6, 6]);
      if (rt.closed) g.setLineDash([3, 5]);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(mx, my, b.x, b.y);
      g.stroke();
      g.restore();

      const activeFlow = !rt.closed && !ra.lockdown && !rb.lockdown && (ra.asimtomatik + ra.kritis + rb.asimtomatik + rb.kritis > 0);
      // A dashed current keeps running along every open route, so the network reads as alive
      // between turns instead of freezing on the last frame.
      if (!rt.closed && !reducedMotion.matches) {
        g.save();
        g.strokeStyle = COLORS[rt.mode];
        g.globalAlpha = 0.34;
        g.lineWidth = rt.mode === 'udara' ? 2.6 : 2;
        g.setLineDash([5, 11]);
        g.lineDashOffset = -((now / 62 + idx * 7) % 16);
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.quadraticCurveTo(mx, my, b.x, b.y);
        g.stroke();
        g.restore();
      }
      // Glowing travellers run every open route: blue = air, green = sea/water,
      // yellow = land/vector. Infected routes shine brighter and faster.
      if (!rt.closed && !ra.lockdown && !rb.lockdown && !reducedMotion.matches) {
        const travColor = activeFlow && ra.kritis + rb.kritis > 10 ? '#EF4444' : COLORS[rt.mode];
        for (let k = 0; k < 2; k += 1) {
          const speed = activeFlow ? 2400 : 4200;
          const tVal = ((now / speed + idx * 0.17 + k * 0.5) % 1);
          const u = 1 - tVal;
          const px = u * u * a.x + 2 * u * tVal * mx + tVal * tVal * b.x;
          const py = u * u * a.y + 2 * u * tVal * my + tVal * tVal * b.y;
          g.save();
          g.fillStyle = travColor;
          g.globalAlpha = activeFlow ? 0.95 : 0.55;
          g.shadowColor = travColor;
          g.shadowBlur = 8;
          g.beginPath();
          g.arc(px, py, activeFlow ? 3.8 : 3, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
      // A lockdown blockade flashes a red ✕ over every route it severs.
      const blockade = mapEffects.find((e) => (e.actionId === 'aksi-lockdown' || e.actionId === 'aksi-tutup-rute')
        && (e.regionId === rt.from || e.regionId === rt.to) && now - e.start < 1400);
      if (blockade && !reducedMotion.matches) {
        const bt = Math.min(1, (now - blockade.start) / 1400);
        g.save();
        g.strokeStyle = '#EF4444';
        g.globalAlpha = 1 - bt * 0.55;
        g.lineWidth = 3.5;
        g.shadowColor = '#EF4444';
        g.shadowBlur = 10;
        const bx = mx; const by = my + 15;
        g.beginPath();
        g.moveTo(bx - 9, by - 9); g.lineTo(bx + 9, by + 9);
        g.moveTo(bx + 9, by - 9); g.lineTo(bx - 9, by + 9);
        g.stroke();
        g.restore();
      }
    }

    // A slow radar sweep keeps the map alive between turns: the tactical picture is
    // continuously being re-read instead of freezing on the last frame.
    if (!reducedMotion.matches) {
      const cx = cam.W * 0.5;
      const cy = cam.H * 0.44;
      const radius = Math.hypot(cam.W, cam.H);
      const angle = (now / 20000) * Math.PI * 2;
      const span = 0.17;
      const beam = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
      beam.addColorStop(0, 'rgba(34, 211, 238, 0.11)');
      beam.addColorStop(0.55, 'rgba(34, 211, 238, 0.07)');
      beam.addColorStop(1, 'rgba(34, 211, 238, 0)');
      g.save();
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, radius, angle - span, angle);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(103, 232, 249, 0.20)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      g.stroke();
      g.restore();
    }

    for (let ri = 0; ri < S.regions.length; ri++) {
      const r = S.regions[ri];
      const p = posMap.get(r.id);
      const colorAnim = nodeColorAnim.get(r.id);
      const colorAge = colorAnim ? (now - colorAnim.at) / 650 : 1;
      const color = colorAnim && colorAge < 1 && !reducedMotion.matches
        ? mixHex(colorAnim.from, colorAnim.to, Math.min(1, Math.max(0, colorAge)))
        : (COLORS[r.statusColor] || COLORS.aman);
      const isSelected = r.id === S.selectedId;
      const pulse = reducedMotion.matches ? 0 : Math.sin(now / 380 + p.x) * 3;
      // A node that just changed state springs out and settles, drawing the eye
      // to the region the last turn actually touched.
      const popAge = now - (nodePopAt.get(r.id) ?? -1e9);
      const popT = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, popAge / 620));
      const pop = 1 - Math.pow(1 - popT, 3);
      const popBoost = popAge < 620 ? (1 - pop) * 9 : 0;
      const baseRadius = (r.statusColor === 'aman' ? 15 : 21 + pulse) + popBoost;

      if (popAge >= 0 && popAge < 620) {
        g.save();
        g.strokeStyle = color;
        g.globalAlpha = 0.7 * (1 - popT);
        g.lineWidth = 3;
        g.beginPath();
        g.arc(p.x, p.y, baseRadius + 2 + pop * 30, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // An expanding ring marks every region with live infection at a glance;
      // outbreak and critical regions broadcast a second, tighter pulse.
      if (!reducedMotion.matches && r.asimtomatik + r.kritis > 0) {
        const ring = ((now / 2800 + ri * 0.23) % 1);
        g.strokeStyle = color;
        g.globalAlpha = 0.45 * (1 - ring);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x, p.y, baseRadius + 5 + ring * 24, 0, Math.PI * 2);
        g.stroke();
        if (r.statusColor === 'kritis' || r.statusColor === 'mewabah') {
          const ring2 = ((now / 1500 + ri * 0.41) % 1);
          g.globalAlpha = 0.65 * (1 - ring2);
          g.lineWidth = 3;
          g.beginPath();
          g.arc(p.x, p.y, baseRadius + 2 + ring2 * 15, 0, Math.PI * 2);
          g.stroke();
        }
        g.globalAlpha = 1;
      }

      g.save();
      if (r.statusColor === 'mewabah' || r.statusColor === 'kritis') {
        g.shadowColor = color;
        g.shadowBlur = 22;
      }
      g.fillStyle = color;
      g.globalAlpha = 0.18;
      g.beginPath();
      g.arc(p.x, p.y, baseRadius, 0, Math.PI * 2);
      g.fill();
      g.restore();

      if (isSelected) {
        g.save();
        g.strokeStyle = '#22D3EE';
        g.lineWidth = 2.5;
        g.setLineDash([9, 7]);
        // The selection ring turns slowly, so the active region is easy to find.
        g.lineDashOffset = reducedMotion.matches ? 0 : -((now / 55) % 16);
        g.beginPath();
        g.arc(p.x, p.y, baseRadius + 6, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      if (r.lockdown) {
        g.strokeStyle = '#F87171';
        g.lineWidth = 2;
        g.setLineDash([4, 3]);
        g.beginPath();
        g.arc(p.x, p.y, 16, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }

      g.fillStyle = '#070D14';
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(p.x, p.y, 10, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = color;
      g.beginPath();
      g.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      g.fill();

      if (S.rapidTeamRegion === r.id) {
        g.fillStyle = '#22D3EE';
        g.fillRect(p.x + 11, p.y - 16, 9, 9);
      }

      // Persistent defence pips: masking, water, fogging, decontamination,
      // screening and antivirals each light one block. They stay visible without
      // motion, so the world still answers an order under reduced motion.
      const defences = (r.maskLevel > 0 ? 1 : 0) + (r.waterLevel > 0 ? 1 : 0)
        + (r.foggingLevel > 0 ? 1 : 0) + (r.deconLevel > 0 ? 1 : 0)
        + (r.screening ? 1 : 0) + ((r.antiviralDays || 0) > 0 ? 1 : 0);
      for (let di = 0; di < defences; di++) {
        g.fillStyle = di % 2 ? '#A5F3FC' : '#22D3EE';
        g.fillRect(p.x - 26 + di * 11, p.y + 14, 9, 9);
      }
    }

    drawActionEffects(now, posMap);

    if (lastActionFeedback && !reducedMotion.matches) {
      const age = (now - lastActionAt) / 650;
      if (age >= 0 && age < 1) {
        const rp = posMap.get(lastActionFeedback);
        if (rp) {
          g.strokeStyle = '#67E8F9';
          g.globalAlpha = 1 - age;
          g.lineWidth = 3;
          g.beginPath();
          g.arc(rp.x, rp.y, 14 + age * 36, 0, Math.PI * 2);
          g.stroke();
          g.globalAlpha = 1;
        }
      }
    }

    // Day sweep: a soft cyan band crosses the board once per turn.
    const sweepAge = daySweepAt ? now - daySweepAt : Infinity;
    if (sweepAge >= 0 && sweepAge < 1150 && !reducedMotion.matches) {
      const tSweep = sweepAge / 1150;
      const ease = tSweep < 0.5 ? 2 * tSweep * tSweep : 1 - Math.pow(-2 * tSweep + 2, 2) / 2;
      const bandW = 240;
      const x = -bandW + ease * (cam.W + bandW * 2);
      const sweep = g.createLinearGradient(x, 0, x + bandW, 0);
      sweep.addColorStop(0, 'rgba(34, 211, 238, 0)');
      sweep.addColorStop(0.5, 'rgba(34, 211, 238, 0.10)');
      sweep.addColorStop(1, 'rgba(34, 211, 238, 0)');
      g.save();
      g.fillStyle = sweep;
      g.fillRect(x, 0, bandW, cam.H);
      g.strokeStyle = 'rgba(103, 232, 249, 0.28)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + bandW * 0.5, 0);
      g.lineTo(x + bandW * 0.5, cam.H);
      g.stroke();
      g.restore();
    }

    // When global panic passes 75% the whole board breathes red at the edges.
    if (S.panic > 75) {
      const strength = Math.min(1, (S.panic - 75) / 25);
      const pulse = reducedMotion.matches ? 0.7 : 0.72 + 0.28 * Math.sin(now / 650);
      const alpha = 0.42 * strength * pulse;
      const cx = cam.W * 0.5; const cy = cam.H * 0.46;
      const vg = g.createRadialGradient(cx, cy, Math.min(cam.W, cam.H) * 0.34, cx, cy, Math.max(cam.W, cam.H) * 0.72);
      vg.addColorStop(0, 'rgba(220, 38, 38, 0)');
      vg.addColorStop(1, `rgba(220, 38, 38, ${alpha.toFixed(3)})`);
      g.save();
      g.fillStyle = vg;
      g.fillRect(0, 0, cam.W, cam.H);
      g.restore();
    }

    const st = K.api.status();
    if (st === 'won') {
      g.fillStyle = 'rgba(34, 197, 94, 0.14)';
      g.fillRect(0, 0, cam.W, cam.H);
    } else if (st === 'lost') {
      g.fillStyle = 'rgba(239, 68, 68, 0.32)';
      g.fillRect(0, 0, cam.W, cam.H);
      g.strokeStyle = '#F87171';
      g.lineWidth = 8;
      g.strokeRect(4, 4, cam.W - 8, cam.H - 8);
    }
  }

  function showTooltip(actDef) {
    if (!actDef) { tooltipCard.hidden = true; return; }
    tooltipCard.innerHTML = `
      <strong>${actDef.label}</strong>
      <p class="tt-func"><span class="tt-ic">${SVGI(ACTION_ICONS[actDef.id] || 'info')}</span>Fungsi Utama: ${ACTION_FUNC[actDef.id] || actDef.effective}</p>
      <p class="tt-eff"><span class="tt-ic">${SVGI('statusAman')}</span>Efektif Melawan: ${actDef.effective}</p>
      <p class="tt-cost"><span class="tt-ic">${SVGI('cash')}</span>Biaya: ${actDef.cost} M <span class="tt-side">· Dampak: ${actDef.sideEffect}</span></p>
    `;
    tooltipCard.hidden = false;
  }

  function renderEndChart(history) {
    if (!history || history.length < 2) {
      endChart.innerHTML = '';
      return;
    }
    const w = 460;
    const h = 150;
    const pad = 16;
    const maxVal = Math.max(20, ...history.map((d) => Math.max(d.infected, d.immune)));
    const pts = (key) => history.map((d, i) => {
      const x = pad + (i / (history.length - 1)) * (w - pad * 2);
      const y = h - pad - (d[key] / maxVal) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    endChart.innerHTML = `
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#25405E" />
      <polyline class="chart-line chart-line--infected" pathLength="1" fill="none" stroke="#EF4444" stroke-width="2.5" stroke-linejoin="round" points="${pts('infected')}" />
      <polyline class="chart-line chart-line--immune" pathLength="1" fill="none" stroke="#22C55E" stroke-width="2.5" stroke-linejoin="round" points="${pts('immune')}" />
      <text x="${pad}" y="14" fill="#EF4444" font-size="12">Merah: Infeksi Aktif</text>
      <text x="175" y="14" fill="#22C55E" font-size="12">Hijau: Sembuh / Imun</text>
    `;
  }

  function layout() {
    const S = K.S;
    if (!S) return;
    // Remember keyboard focus before the action DOM is rebuilt so it is not dropped on the floor.
    const active = document.activeElement;
    const refocus = active && active !== document.body && active.dataset?.gaAction &&
      active.matches(':focus-visible') ? active.dataset.gaAction : null;
    const st = K.api.status();
    if (st !== 'playing' && flow !== 'ended' && flow !== 'ready') {
      flow = 'ended';
      document.documentElement.dataset.gaState = 'ended';
      if (pauseModal.open) pauseModal.close();
    }

    clockEl.textContent = t('hud.day', { day: S.day, tier: S.phaseTier === 1 ? 'I' : S.phaseTier === 2 ? 'II' : 'III' });
    goalEl.textContent = S.userActed ? t('goal.next') : t('goal.start');
    goalEl.hidden = flow === 'ended';

    setHudTarget('panic', S.panic);
    meterPanic.dataset.gaLevel = S.panic >= 70 ? 'danger' : 'ok';
    warnPanic.hidden = S.panic < 70;

    // The cash warning has to precede any fatal purchase (the priciest action is 75 M).
    setHudTarget('cash', S.cash);
    meterCash.dataset.gaLevel = S.cash <= 100 ? 'danger' : 'ok';
    warnCash.hidden = S.cash > 100;

    setHudTarget('alive', S.alivePopRatio * 100);
    meterAlive.dataset.gaLevel = S.alivePopRatio <= 0.45 ? 'danger' : 'ok';
    warnAlive.hidden = S.alivePopRatio > 0.45;

    if (!S.tutorialSkipped && flow === 'playing') {
      tutText.textContent = t(`tutorial.step${S.tutorialStep}`);
      tutBar.hidden = false;
    } else {
      tutBar.hidden = true;
    }

    const sel = S.regions.find((r) => r.id === S.selectedId) || S.regions[0];
    if (S.userActed && S.lastUserAction && flow === 'playing') {
      confirmPill.dataset.gaConfirmed = S.lastUserAction;
      confirmPill.textContent = `Fokus: ${sel.name}`;
      confirmPill.hidden = false;
    } else {
      delete confirmPill.dataset.gaConfirmed;
      confirmPill.hidden = true;
    }

    if (S.alerts.length && flow === 'playing') {
      alertBanner.innerHTML = `<span class="li-ic">${SVGI('statusKritis')}</span>${S.alerts[0].text}`;
      alertBanner.hidden = false;
    } else {
      alertBanner.hidden = true;
    }

    hudActions.innerHTML = '';
    const legal = K.api.legalActions();
    const legalSet = new Set(legal.map((a) => a.id));
    if (legalSet.has('tunggu')) {
      const waitBtn = document.createElement('button');
      waitBtn.type = 'button';
      waitBtn.className = 'ctrl-btn wait-btn';
      waitBtn.setAttribute('data-ga-action', 'tunggu');
      waitBtn.innerHTML = `<span class="btn-ic">${SVGI('wait')}</span>`;
      waitBtn.append(document.createTextNode(t('action.wait')));
      hudActions.append(waitBtn);
    }

    const patName = sel.tested && sel.pathogen
      ? (window.GAME_RULES.PATHOGEN_CATALOG.find((p) => p.id === sel.pathogen)?.name ?? sel.pathogen)
      : (sel.asimtomatik + sel.kritis > 0 ? 'Belum Teridentifikasi' : 'Nihil');
    const patIcon = sel.tested && sel.pathogen ? (PATHOGEN_ICONS[sel.pathogen] || 'virus') : 'virus';
    const asymText = sel.tested ? `${sel.asimtomatik}` : '???';
    const aliveHere = sel.sehat + sel.asimtomatik + sel.kritis + sel.imun;
    const sumChips = [
      [patIcon, `Patogen: ${patName}`],
      ['people', `Sehat ${sel.sehat}`],
      [sel.tested ? 'target' : 'info', `Tanpa Gejala ${asymText}`],
      ['actIcu', `Kritis ${sel.kritis}`],
      ['shield', `Imun ${sel.imun}`],
      ['people', `Populasi ${Math.round((aliveHere / Math.max(1, sel.popTotal)) * 100)}%`],
    ];
    regionSummaryText.innerHTML =
      `<span class="sum-name"><span class="sum-ic ${sel.statusColor}">${SVGI(`status${sel.statusColor[0].toUpperCase()}${sel.statusColor.slice(1)}`)}</span>` +
      `${sel.name} <em>${t(`cat.${sel.category}`)} · ${t(`status.${sel.statusColor}`)}</em></span>` +
      sumChips.map(([ic, text]) => `<span class="sum-chip"><span class="sum-ic">${SVGI(ic)}</span>${text}</span>`).join('');
    // Detail lives in a floating card that only opens for a clicked region.
    regionSummary.hidden = !(regionCardOpen && flow === 'playing');
    if (!regionSummary.hidden && regionCardWasHidden) gsapIn(regionSummary);
    regionCardWasHidden = regionSummary.hidden;
    if (sel.tested && sel.pathogen) {
      btnEduRegion.hidden = false;
      btnEduRegion.innerHTML = `<span class="btn-ic">${SVGI(PATHOGEN_ICONS[sel.pathogen] || 'virus')}</span>Pelajari: ${patName} — Sebab &amp; Cara Atasi`;
    } else {
      btnEduRegion.hidden = true;
    }
    lastHudSnapshot = { cash: S.cash, panic: S.panic };
    // A changed tab or a newly selected region lets its panel rise into place.
    const panelKey = `${S.activeTab}|${sel.id}`;
    const panelChanged = panelKey !== lastSelShown;
    lastSelShown = panelKey;

    tabRow.innerHTML = '';
    for (const tabKey of window.GAME_RULES.TABS) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = `tab-btn${S.activeTab === tabKey ? ' active' : ''}`;
      tb.setAttribute('role', 'tab');
      tb.setAttribute('aria-selected', String(S.activeTab === tabKey));
      if (S.activeTab !== tabKey) tb.setAttribute('data-ga-action', `tab-${tabKey}`);
      // Small screens give each tab one compact line, so use the short names.
      const tabKeyName = currentMode === 'phone' ? `tab.tiny.${tabKey}`
        : currentMode === 'desktop' ? `tab.${tabKey}` : `tab.short.${tabKey}`;
      const tabIcon = document.createElement('span');
      tabIcon.className = 'tab-ic';
      tabIcon.innerHTML = SVGI(TAB_ICONS[tabKey] || 'info');
      tb.append(tabIcon, document.createTextNode(t(tabKeyName)));
      const tabPreview = document.createElement('span');
      tabPreview.className = 'tab-meta';
      tabPreview.dataset.gaPreview = '';
      tabPreview.dataset.gaImpact = 'low';
      const tabCount = window.GAME_RULES.ACTION_CATALOG.filter((a) => a.tab === tabKey).length;
      tabPreview.textContent = `${tabCount}`;
      tabPreview.title = `${tabCount} aksi`;
      tb.append(tabPreview);
      tabRow.append(tb);
    }

    // A tooltip belongs to the button under the pointer or focus; rebuilding the row makes it stale.
    showTooltip(null);
    actionRow.innerHTML = '';
    const tabActs = window.GAME_RULES.ACTION_CATALOG.filter((a) => a.tab === S.activeTab);
    for (const act of tabActs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'act-btn';
      btn.setAttribute('data-ga-action', act.id);
      // An operation costs cash up front; keep the button visible with its info card
      // but disabled until the treasury can pay for it.
      btn.disabled = st !== 'playing' || S.cash < act.cost;
      if (S.userActed && S.tutorialStep === 2 && act.id === 'aksi-rapid-test' && !sel.tested) {
        const prompt = document.createElement('span');
        prompt.className = 'prompt-pill';
        prompt.dataset.gaPrompt = act.id;
        prompt.textContent = 'Jalankan Rapid Test';
        btn.append(prompt);
      }
      const title = document.createElement('strong');
      // Cards enter in a short stagger when the panel changes, so a tab switch reads as a move.
      if (panelChanged && !reducedMotion.matches) {
        btn.style.animationDelay = `${tabActs.indexOf(act) * 34}ms`;
      }
      title.textContent = currentMode === 'desktop'
        ? act.label
        : (ACTION_SHORT[act.id] || act.label);
      const head = document.createElement('span');
      head.className = 'act-head';
      const icon = document.createElement('span');
      icon.className = 'act-icon';
      icon.innerHTML = SVGI(ACTION_ICONS[act.id] || 'info');
      head.append(icon, title);
      const preview = document.createElement('span');
      preview.className = 'act-meta';
      preview.dataset.gaPreview = '';
      const netCash = (act.cashReturn || 0) - act.cost;
      const cashDelta = document.createElement('span');
      cashDelta.dataset.gaDelta = 'cash';
      cashDelta.dataset.gaValue = String(netCash);
      cashDelta.textContent = `Kas ${netCash >= 0 ? '+' : ''}${netCash}`;
      preview.append(cashDelta);
      if (act.panicDelta || (act.id === 'aksi-edukasi' && S.hoaxActive)) {
        const rawPanic = (act.panicDelta || 0) + (act.id === 'aksi-edukasi' && S.hoaxActive ? -8 : 0);
        const panicDelta = Math.round((Math.max(0, Math.min(100, S.panic + rawPanic)) - S.panic) * 10) / 10;
        if (panicDelta !== 0) {
          const pDelta = document.createElement('span');
          pDelta.dataset.gaDelta = 'panic';
          pDelta.dataset.gaValue = String(panicDelta);
          pDelta.textContent = ` · Panik ${panicDelta > 0 ? '+' : ''}${panicDelta}`;
          preview.append(pDelta);
        }
      }
      btn.append(head, preview);
      // Hover is meaningless on a touch screen; focus still opens the card when the player taps.
      if (matchMedia('(hover: hover)').matches && navigator.maxTouchPoints === 0) {
        btn.addEventListener('mouseenter', () => showTooltip(act));
      }
      btn.addEventListener('focus', () => showTooltip(act));
      btn.addEventListener('mouseleave', () => showTooltip(null));
      btn.addEventListener('blur', () => showTooltip(null));
      actionRow.append(btn);
    }

    if (panelChanged && !reducedMotion.matches) {
      actionRow.classList.remove('enter');
      void actionRow.offsetWidth;
      actionRow.classList.add('enter');
      regionSummaryText.classList.remove('enter');
      void regionSummaryText.offsetWidth;
      regionSummaryText.classList.add('enter');
      gsapIn(actionRow);
    }

    // Measure HUD, status strip, and bottom console before positioning map hotspots
    updateSafeBand();

    hotspots.innerHTML = '';
    bubbles.innerHTML = '';
    for (let i = 0; i < S.regions.length; i++) {
      const r = S.regions[i];
      if (r.id === S.selectedId) continue;
      const p = regionPos(r, i);
      const b = document.createElement('button');
      b.type = 'button';
      const actionId = `pilih-${r.id}`;
      b.setAttribute('data-ga-action', actionId);
      b.dataset.gaWorldObject = r.id;
      b.className = 'hotspot';
      const size = currentMode === 'desktop' ? 50 : 44;
      Object.assign(b.style, {
        left: `${Math.round(p.x - size / 2)}px`,
        top: `${Math.round(p.y - size / 2)}px`,
        width: `${size}px`,
        height: `${size}px`,
      });
      const lbl = document.createElement('span');
      lbl.className = 'node-label';
      lbl.dataset.gaPreview = '';
      lbl.dataset.gaImpact = r.statusColor === 'aman' ? 'low' : r.statusColor === 'waspada' ? 'medium' : 'high';
      const nameLine = document.createElement('span');
      // The short name keeps every region label on one line and clear of its
      // neighbours; the full name and its stats stay in the region summary.
      const narrowName = currentMode === 'phone' || currentMode === 'landscape';
      nameLine.textContent = t(`region.short.${r.id}`);
      const statusLine = document.createElement('span');
      statusLine.className = 'node-status';
      statusLine.textContent = t(`status.${r.statusColor}`);
      lbl.append(nameLine, statusLine);
      if (!S.userActed && actionId === 'pilih-nusantara') {
        const prompt = document.createElement('span');
        prompt.className = 'prompt-pill';
        prompt.dataset.gaPrompt = actionId;
        prompt.textContent = narrowName ? 'Klik' : 'Klik di sini';
        // On narrow layouts the cue sits inside its label so it cannot cover the row above.
        (narrowName ? lbl : b).append(prompt);
      }
      b.append(lbl);
      hotspots.append(b);
    }

    // Edge columns would push their region label past the viewport and hide the
    // consequence preview, so nudge each label back inside the screen.
    const baseShift = currentMode === 'landscape' ? 6 : currentMode === 'phone' ? 14 : 10;
    const labelBox = hotspots.querySelectorAll('.node-label');
    const labelShift = new Map();
    for (const lbl of labelBox) {
      lbl.style.transform = '';
      const r = lbl.getBoundingClientRect();
      const pad = 4;
      let dx = 0, dy = 0;
      if (r.left < pad) dx = pad - r.left;
      else if (r.right > cam.W - pad) dx = cam.W - pad - r.right;
      if (r.top < pad) dy = pad - r.top;
      else if (r.bottom > cam.H - pad) dy = cam.H - pad - r.bottom;
      labelShift.set(lbl, { r, dx, dy, push: 0 });
    }
    // On the free-form world map two labels can still cover each other when the
    // window is between the phone and wide-desktop sizes. Line the lower one up
    // under the label it collides with instead of letting the names overlap.
    if (currentMode === 'desktop') {
      const placed = [];
      const maxBottom = safeBand.bottom + 22;
      for (const lbl of labelBox) {
        const s = labelShift.get(lbl);
        let top = s.r.top + (s.dx || s.dy ? baseShift + s.dy : 0) + s.push;
        let bottom = s.r.bottom + (s.dx || s.dy ? baseShift + s.dy : 0) + s.push;
        const left = s.r.left + s.dx;
        const right = s.r.right + s.dx;
        for (let guard = 0; guard < 6; guard += 1) {
          const hit = placed.find((p) => Math.min(right, p.right) - Math.max(left, p.left) > 1
            && Math.min(bottom, p.bottom) - Math.max(top, p.top) > 1);
          if (!hit) break;
          s.push += hit.bottom - top + 2;
          top += hit.bottom - top + 2;
          bottom = top + (s.r.bottom - s.r.top);
        }
        if (bottom > maxBottom) {
          const lift = bottom - maxBottom;
          s.push -= lift;
          top -= lift;
          bottom -= lift;
        }
        placed.push({ left, right, top, bottom });
      }
    }
    for (const lbl of labelBox) {
      const s = labelShift.get(lbl);
      if (s.dx || s.dy || s.push) {
        lbl.style.transform = `translate(${Math.round(s.dx)}px, ${Math.round(baseShift + s.dy + s.push)}px)`;
      }
    }

    if (refocus && flow !== 'ended' && active && !document.contains(active)) {
      const next = hotspots.querySelector(`[data-ga-action="${refocus}"]`) ||
        actionRow.querySelector(`[data-ga-action="${refocus}"]`) ||
        hotspots.querySelector('[data-ga-action]');
      next?.focus({ preventScroll: true });
    }

    if (flow !== 'ended') {
      endScreen.hidden = true;
      delete endCause.dataset.gaCause;
    } else {
      endScreen.hidden = false;
      resultEl.textContent = t(`ending.${st}`);
      if (st === 'lost') {
        const causeKey = S.lossReason || (S.panic >= 100 ? 'panic' : S.cash < 0 ? 'cash' : 'alive');
        endCause.dataset.gaCause = causeKey === 'panic' ? 'panic' : causeKey === 'cash' ? 'cash' : 'alivePopRatio';
        endCause.textContent = t(`cause.${causeKey}`);
      } else {
        delete endCause.dataset.gaCause;
        endCause.textContent = t('cause.victory');
      }
      const bestKey = 'garda-wabah-best-days';
      let bestDays = S.day;
      try {
        bestDays = Math.max(S.day, Number(localStorage.getItem(bestKey) || 0));
        localStorage.setItem(bestKey, String(bestDays));
      } catch {}
      endStats.innerHTML = `
        <div class="stat-box"><strong><span class="li-ic">${SVGI('day')}</span>Hari Bertahan</strong><div>${S.day} Hari</div></div>
        <div class="stat-box"><strong><span class="li-ic">${SVGI('trophy')}</span>Rekor Terbaik</strong><div>${bestDays} Hari</div></div>
        <div class="stat-box"><strong><span class="li-ic">${SVGI('people')}</span>Populasi Selamat</strong><div>${Math.round(S.alivePopRatio * 100)}%</div></div>
        <div class="stat-box"><strong><span class="li-ic">${SVGI('cash')}</span>Kas Tersisa</strong><div>${Math.round(S.cash)} M</div></div>
      `;
      renderEndChart(S.history);
      const eradNames = S.eradicated.map((pid) => window.GAME_RULES.PATHOGEN_CATALOG.find((p) => p.id === pid)?.name || pid);
      endEradicated.textContent = eradNames.length
        ? `Wabah Dibasmi: ${eradNames.join(', ')}`
        : 'Wabah Dibasmi: Belum ada wabah padam sepenuhnya';
      // Strategy verdict for both endings: the intervention that broke the
      // chain most often, and the wrong-target habits that let it spread.
      const bestEntry = Object.entries(actionStats.rightByAction).sort((a, b) => b[1] - a[1])[0];
      const bestText = bestEntry ? `${actionLabel(bestEntry[0])} ×${bestEntry[1]}` : 'Belum ada — coba Rapid Test lalu aksi yang cocok dengan patogen';
      const wrongText = actionStats.wrong > 0
        ? `${actionStats.wrong} kali (${actionStats.wrongExamples.join(', ')})`
        : 'Tidak ada yang salah sasaran';
      const strategyHtml = `
          <ul class="analysis-rows">
            <li class="analysis-row" data-tone="ok"><span class="analysis-ic">${SVGI('statusAman')}</span><span>Paling efektif memutus rantai</span><b>${bestText}</b></li>
            <li class="analysis-row" data-tone="${actionStats.wrong ? 'bad' : 'ok'}"><span class="analysis-ic">${SVGI('statusWaspada')}</span><span>Salah sasaran</span><b>${wrongText}</b></li>
          </ul>`;
      // A lost run explains itself: which meter broke, what it cost, and the one
      // habit that would have changed the outcome.
      if (st === 'lost') {
        const causeKey = S.lossReason || (S.panic >= 100 ? 'panic' : S.cash < 0 ? 'cash' : 'alive');
        const critical = S.regions.reduce((n, r) => n + r.kritis, 0);
        const hiddenCases = S.regions.reduce((n, r) => n + r.asimtomatik, 0);
        const raging = S.regions.filter((r) => r.statusColor !== 'aman').length;
        const rows = [
          ['statusKritis', 'Kepanikan global', `${Math.round(S.panic)}%`, S.panic >= 100 ? 'bad' : S.panic >= 60 ? 'warn' : 'ok'],
          ['cash', 'Kas operasi', `${Math.round(S.cash)} M`, S.cash < 0 ? 'bad' : S.cash < 40 ? 'warn' : 'ok'],
          ['people', 'Populasi selamat', `${Math.round(S.alivePopRatio * 100)}%`, S.alivePopRatio < 0.35 ? 'bad' : S.alivePopRatio < 0.6 ? 'warn' : 'ok'],
          ['actIcu', 'Kasus kritis terbawa', String(critical), critical > 0 ? 'warn' : 'ok'],
          ['virus', 'Wilayah masih terjangkit', `${raging} dari ${S.regions.length}`, raging > 0 ? 'warn' : 'ok'],
        ];
        const tips = {
          panic: 'Kepanikan menembus batas. Edukasi publik dan komunikasi krisis seharusnya dijalankan sebelum lockdown beruntun.',
          cash: 'Kas habis. Intervensi mahal sebaiknya ditahan sampai wilayah benar-benar terkonfirmasi terinfeksi.',
          alive: 'Populasi kolaps. Tes massal dan isolasi harus lebih awal, sebelum kasus tanpa gejala berubah menjadi kritis.',
        };
        endAnalysis.innerHTML = `
          <h3><span class="li-ic">${SVGI('statusWaspada')}</span>Analisis Penyebab Kekalahan</h3>
          <ul class="analysis-rows">
            ${rows.map(([ic, label, value, tone]) => `<li class="analysis-row" data-tone="${tone}"><span class="analysis-ic">${SVGI(ic)}</span><span>${label}</span><b>${value}</b></li>`).join('')}
          </ul>
          ${hiddenCases > 0 ? `<p class="analysis-note">${SVGI('info')} ${hiddenCases} kasus tanpa gejala tidak terpantau saat operasi berakhir.</p>` : ''}
          <p class="analysis-tip">${SVGI('megaphone')} ${tips[causeKey] || tips.alive}</p>
          ${strategyHtml}
        `;
        endAnalysis.hidden = false;
      } else {
        endAnalysis.innerHTML = `
          <h3><span class="li-ic">${SVGI('statusAman')}</span>Evaluasi Strategi</h3>
          ${strategyHtml}
          <p class="analysis-tip">${SVGI('megaphone')} Kuncinya: ungkap kasus tanpa gejala lebih dulu, lalu cocokkan aksi dengan jalur penularan patogen.</p>
        `;
        endAnalysis.hidden = false;
      }
      btnContinueEndless.hidden = st !== 'won';
    }
  }

  document.body.addEventListener('pointerdown', (e) => {
    const act = e.target.closest('[data-ga-action]');
    if (act) act.setAttribute('aria-pressed', 'true');
  });

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    // A native <dialog> is modal but does not cycle Tab itself; keep focus inside the pause panel.
    if (e.key === 'Tab' && pauseModal.open) {
      const items = [...pauseModal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.disabled && el.getClientRects().length);
      if (items.length) {
        const first = items[0], last = items[items.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || !pauseModal.contains(active))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (active === last || !pauseModal.contains(active))) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (e.key === 'Escape') {
      if (flow === 'playing') { e.preventDefault(); pauseRun(); }
      else if (flow === 'paused') { e.preventDefault(); resumeRun(); }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && flow === 'ready' &&
        !e.target.closest('button, a, input, select, textarea')) {
      e.preventDefault();
      startRun();
      return;
    }
    if (e.key.toLowerCase() === 'r' && (flow === 'paused' || flow === 'ended')) {
      e.preventDefault();
      resetRun(true);
    }
  });

  document.body.addEventListener('click', (e) => {
    if (!e.target.closest('[data-ga-action]')) {
      const ctrl = e.target.closest('button');
      if (ctrl && !ctrl.disabled) SFX.play('tap');
    }
    const spd = e.target.closest('.spd-btn');
    if (spd) {
      simSpeed = spd.dataset.speed;
      for (const b of document.querySelectorAll('.spd-btn')) b.classList.toggle('active', b === spd);
      if (K.S) K.S.speed = simSpeed;
      return;
    }
    if (e.target.closest('#btn-skip-tutorial')) {
      if (K.S) { K.S.tutorialSkipped = true; layout(); }
      return;
    }
    if (e.target.closest('#btn-guide')) {
      guideModal.hidden = false;
      return;
    }
    if (e.target.closest('#btn-close-guide')) {
      guideModal.hidden = true;
      return;
    }
    if (e.target.closest('#btn-start')) {
      startRun();
      return;
    }
    if (e.target.closest('#pause')) {
      pauseRun();
      return;
    }
    if (e.target.closest('#btn-resume')) {
      resumeRun();
      return;
    }
    if (e.target.closest('#btn-reset')) {
      resetRun(true);
      return;
    }
    if (e.target.closest('#btn-continue-endless')) {
      if (K.S) {
        K.S.endlessMode = true;
        endScreen.hidden = true;
        setFlow('playing');
      }
      return;
    }
    if (e.target.closest('[data-ga-restart]')) {
      resetRun(false);
      return;
    }
    const actEl = e.target.closest('[data-ga-action]');
    if (actEl) {
      const id = actEl.getAttribute('data-ga-action');
      if (!K.api.step(id)) SFX.play('denied');
    }
  });

  K.on((ev, action) => {
    lastTickAt = performance.now();
    // An external reset (harness, agent, or the toolbar) must show the start screen again,
    // otherwise a finished run keeps the old result on top of a fresh state.
    if (ev === 'reset' && !resettingFromGame) {
      actorLife.clear();
      actorRevision = 0;
      nodeStatusSeen.clear();
      nodePopAt.clear();
      nodeColorAnim.clear();
      mapEffects.length = 0;
      floaters.length = 0;
      seenPathogens.clear();
      regionCardOpen = false;
      eduCard.hidden = true;
      actionFeedback.hidden = true;
      actionStats.right = 0;
      actionStats.wrong = 0;
      actionStats.rightByAction = {};
      actionStats.wrongByAction = {};
      actionStats.wrongExamples = [];
      lastHudSnapshot = null;
      lastPhaseTier = null;
      regionCardWasHidden = true;
      lastDaySeen = 0;
      daySweepAt = 0;
      lastSoundStatus = 'playing';
      // A fresh run from the harness, agent or toolbar is a playable board, not a title card:
      // the HUD, hotspots and console must be ready for the next trusted input.
      setFlow('playing');
      return;
    }
    if (ev === 'restore') {
      // Snapshots can come from any beat of a run (harness, agents, replay). Show the screen that
      // belongs to the restored status instead of leaving the previous end or ready overlay up.
      setFlow(K.api.status() === 'playing' ? 'playing' : 'ended');
      return;
    }
    if (ev === 'step' && flow === 'ready') setFlow('playing');
    if (ev === 'step' && K.S) {
      noteActorAction(action);
      lastActionFeedback = action?.at || K.S.selectedId;
      lastActionAt = performance.now();
      const actId = action?.id || '';
      if (actId.startsWith('pilih-')) regionCardOpen = true;
      // A stage jump means the pathogen mutated: shake the board once.
      const mutated = lastPhaseTier !== null && K.S.phaseTier > lastPhaseTier;
      lastPhaseTier = K.S.phaseTier;
      if (mutated) shakeWorld();
      let verdictSound = null;
      // Signature map effect + floating numbers for every intervention.
      if (actId.startsWith('aksi-') && lastActionFeedback) {
        mapEffects.push({ regionId: lastActionFeedback, actionId: actId, start: performance.now() });
        let slot = 0;
        if (lastHudSnapshot) {
          const cashDelta = Math.round(K.S.cash - lastHudSnapshot.cash);
          const panicDelta = Math.round((K.S.panic - lastHudSnapshot.panic) * 10) / 10;
          if (cashDelta !== 0) {
            floaters.push({ regionId: lastActionFeedback, text: `${cashDelta > 0 ? '+' : ''}${cashDelta} M`, color: cashDelta < 0 ? '#FCA5A5' : '#86EFAC', start: performance.now(), slot: slot++ });
          }
          if (panicDelta !== 0) {
            floaters.push({ regionId: lastActionFeedback, text: `Kepanikan ${panicDelta > 0 ? '+' : ''}${panicDelta}%`, color: panicDelta > 0 ? '#FDE047' : '#7DD3FC', start: performance.now(), slot: slot++ });
          }
        }
        // Educational verdict: right target breaks the chain, wrong route does not.
        const reg = K.S.regions.find((r) => r.id === lastActionFeedback);
        const pat = reg?.tested && reg.pathogen ? pathogenById(reg.pathogen) : null;
        const weakLabels = pat ? pat.weaknesses.map(actionLabel).join(' · ') : '';
        if (actId === 'aksi-rapid-test' && reg?.tested) {
          verdictSound = 'radar';
          showFeedback('good', `<span class="li-ic">${SVGI('target')}</span><span><b>Tersingkap!</b> ${reg.asimtomatik} kasus tanpa gejala kini terlihat — sekarang cocokkan aksi dengan jenis penularannya.</span>`);
        } else if (pat && pat.weaknesses.includes(actId)) {
          verdictSound = 'confirm';
          actionStats.right += 1;
          actionStats.rightByAction[actId] = (actionStats.rightByAction[actId] || 0) + 1;
          showFeedback('good', `<span class="li-ic">${SVGI(PATHOGEN_ICONS[pat.id] || 'virus')}</span><span><b>Tepat sasaran.</b> ${PATHOGEN_EDU[pat.id]?.cure || ''}</span>`);
        } else if (pat && TARGETED_ACTIONS.has(actId)) {
          actionStats.wrong += 1;
          actionStats.wrongByAction[actId] = (actionStats.wrongByAction[actId] || 0) + 1;
          if (!actionStats.wrongExamples.includes(actionLabel(actId))) actionStats.wrongExamples.push(actionLabel(actId));
          const immuneNote = pat.immunities.includes(actId)
            ? `<b>${actionLabel(actId)} tidak mempan</b> terhadap ${pat.name} — penularannya bukan lewat jalur itu.`
            : `<b>${actionLabel(actId)} kurang tepat</b> untuk ${pat.name}.`;
          showFeedback('bad', `<span class="li-ic">${SVGI('statusKritis')}</span><span>${immuneNote} Gunakan ${weakLabels}.</span>`);
        } else if (reg && reg.asimtomatik + reg.kritis === 0 && actId !== 'aksi-edukasi' && actId !== 'aksi-stimulus') {
          showFeedback('info', `<span class="li-ic">${SVGI('info')}</span><span><b>Belum terkonfirmasi.</b> ${reg.name} tampak aman — simpan kas untuk wilayah yang benar-benar terjangkit.</span>`);
        } else if (!pat && reg && actId !== 'aksi-rapid-test') {
          showFeedback('info', `<span class="li-ic">${SVGI('virus')}</span><span><b>Patogen belum teridentifikasi.</b> Jalankan Posko Rapid Test dulu agar tahu jalur penularannya.</span>`);
        }
      }
      // A pathogen identified for the first time opens its 3-step education card.
      const fresh = K.S.regions.find((r) => r.tested && r.pathogen && !seenPathogens.has(r.pathogen));
      if (fresh) {
        for (const r of K.S.regions) if (r.tested && r.pathogen) seenPathogens.add(r.pathogen);
        showEduCard(fresh.pathogen);
      }
      const events = K.S.events || [];
      for (const e of events) {
        if (e.kind === 'alert' || e.kind === 'eradicated') {
          ceremony.textContent = K.S.alerts[0]?.text || '';
          ceremony.classList.remove('go');
          void ceremony.offsetWidth;
          ceremony.classList.add('go');
        }
      }
      // Each kind of move gets its own cue, so the console can be read with eyes on the map.
      if (verdictSound) SFX.play(verdictSound);
      else if (events.some((e) => e.kind === 'eradicated')) SFX.play('eradicate');
      else if (events.some((e) => e.kind === 'alert')) SFX.play('alert');
      else if (mutated) SFX.play('mutate');
      else if (action?.id === 'tunggu') SFX.play('day');
      else if (action?.id?.startsWith('pilih-')) SFX.play('select');
      else if (action?.id?.startsWith('tab-')) SFX.play('tab');
      else SFX.play('action');
    }
    layout();
    const soundStatus = K.api.status();
    if (soundStatus !== lastSoundStatus) {
      lastSoundStatus = soundStatus;
      if (soundStatus === 'won') SFX.play('win');
      else if (soundStatus === 'lost') SFX.play('lose');
    }
  });

  function frame(now) {
    easeHudNumbers();
    drawWorld(now);
    const interval = SPEED_MS[simSpeed] || 0;
    if (!FAST && interval > 0 && flow === 'playing' && K.S?.userActed && K.api.status() === 'playing' && guideModal.hidden) {
      if (!lastTickAt) lastTickAt = now;
      if (now - lastTickAt >= interval) {
        lastTickAt = now;
        K.api.step('tunggu');
      }
    } else {
      lastTickAt = now;
    }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', () => { resize(); layout(); });
  pauseModal.addEventListener('cancel', (e) => { e.preventDefault(); resumeRun(); });
  resize();
  K.api.reset(SEED);
  window.__GA__ = K.api;
  window.__GA_ART_STAGE__ = () => ({ scene: 'garda-wabah-map', subjects: [] });
  // The painted subjects of this map are its region markers. Publishing them lets the staging
  // probe check that no panel, bubble or label ever covers the marker a player is aiming at.
  window.__GA_LIFE__ = () => {
    const S = K.S;
    if (!S) return { version: 1, actors: [] };
    const box = document.getElementById('world').getBoundingClientRect();
    const height = currentMode === 'phone' ? 26 : 32;
    return {
      version: 1,
      actors: S.regions.map((r, i) => {
        const p = regionPos(r, i);
        const life = actorLife.get(r.id);
        return {
          id: `wilayah-${r.id}`,
          x: p.x - box.x,
          y: p.y - height / 2 - box.y,
          height,
          action: life?.action ?? '',
          revision: life?.revision ?? 0,
          state: r.statusColor,
        };
      }),
    };
  };
  flow = 'ready';
  document.documentElement.dataset.gaState = 'ready';
  readyScreen.hidden = false;
  layout();
  requestAnimationFrame(frame);
})();
