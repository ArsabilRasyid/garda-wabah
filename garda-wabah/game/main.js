// View layer for Garda Wabah: tactical world canvas, hotspots, 4-tab console,
// 3-day tutorial, time controls, tooltips, alerts, and settlement chart.
(async function () {
  const t = await window.GAI18n;
  const K = window.GAKernel(window.GAME_RULES);
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const canvas = document.getElementById('stage');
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
  const regionSummary = document.getElementById('region-summary');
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
  const btnContinueEndless = document.getElementById('btn-continue-endless');
  const ceremony = document.getElementById('ceremony');

  const COLORS = {
    aman: '#22C55E',
    waspada: '#FACC15',
    mewabah: '#F97316',
    kritis: '#EF4444',
    udara: '#22D3EE',
    laut: '#38BDF8',
    darat: '#F59E0B',
  };

  const SPEED_MS = { pause: 0, '1x': 4500, '2x': 2000, '3x': 900 };
  let simSpeed = '1x';
  let lastTickAt = 0;
  let lastActionFeedback = null;
  let lastActionAt = 0;
  let currentMode = 'desktop';
  let safeBand = { top: 200, bottom: 600 };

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
    cam.s = Math.min(cam.W / WORLD.w, cam.H / WORLD.h);
    cam.ox = (cam.W - WORLD.w * cam.s) / 2;
    cam.oy = (cam.H - WORLD.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateSafeBand() {
    const hudRect = hudEl.getBoundingClientRect();
    statusStrip.style.top = `${Math.ceil(hudRect.bottom + 6)}px`;
    const stripRect = statusStrip.getBoundingClientRect();
    const consoleRect = consoleEl.getBoundingClientRect();
    const topEdge = Math.max(hudRect.bottom, stripRect.bottom);
    safeBand = {
      top: Math.ceil(topEdge + 34),
      bottom: Math.floor(consoleRect.top - 32),
    };
  }

  function regionPos(r, index = 0) {
    if (currentMode === 'phone') {
      const colW = (cam.W - 108) / 2;
      const topY = safeBand.top;
      const botY = Math.max(topY + 180, safeBand.bottom);
      const rowH = (botY - topY) / 3;
      return {
        x: 54 + r.px * colW,
        y: topY + r.py * rowH,
      };
    }
    if (currentMode === 'landscape') {
      const col = index % 6;
      const row = Math.floor(index / 6);
      const colW = (cam.W - 140) / 5;
      const topY = safeBand.top;
      const botY = Math.max(topY + 60, safeBand.bottom);
      return {
        x: 70 + col * colW,
        y: topY + row * (botY - topY),
      };
    }
    const rawX = cam.ox + r.x * cam.s;
    const rawY = cam.oy + r.y * cam.s;
    return {
      x: Math.max(54, Math.min(cam.W - 54, rawX)),
      y: Math.max(safeBand.top, Math.min(safeBand.bottom, rawY)),
    };
  }

  function drawWorld(now) {
    const S = K.S;
    if (!S) return;

    const grad = g.createRadialGradient(cam.W * 0.5, cam.H * 0.45, 20, cam.W * 0.5, cam.H * 0.45, Math.max(cam.W, cam.H) * 0.7);
    grad.addColorStop(0, '#0E1C2D');
    grad.addColorStop(1, '#060B12');
    g.fillStyle = grad;
    g.fillRect(0, 0, cam.W, cam.H);

    g.strokeStyle = 'rgba(37, 64, 94, 0.25)';
    g.lineWidth = 1;
    const step = 48;
    g.beginPath();
    for (let x = 0; x < cam.W; x += step) { g.moveTo(x, 0); g.lineTo(x, cam.H); }
    for (let y = 0; y < cam.H; y += step) { g.moveTo(0, y); g.lineTo(cam.W, y); }
    g.stroke();

    if (currentMode === 'desktop') {
      g.save();
      g.translate(cam.ox, cam.oy);
      g.scale(cam.s, cam.s);
      g.fillStyle = '#101F30';
      g.strokeStyle = '#1E3652';
      g.lineWidth = 2;
      const polys = [
        [[140, 185], [350, 175], [385, 285], [275, 355], [160, 310]],
        [[275, 405], [420, 415], [440, 565], [345, 650], [285, 575]],
        [[535, 175], [755, 170], [785, 295], [685, 360], [545, 325]],
        [[590, 385], [765, 390], [785, 540], [685, 645], [595, 565]],
        [[800, 185], [1265, 185], [1270, 385], [1120, 455], [885, 420], [805, 315]],
        [[1045, 480], [1310, 495], [1325, 600], [1055, 585]],
        [[1285, 585], [1445, 585], [1455, 680], [1295, 680]],
      ];
      for (const pts of polys) {
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    }

    const posMap = new Map(S.regions.map((r, i) => [r.id, regionPos(r, i)]));
    const regionMap = new Map(S.regions.map((r) => [r.id, r]));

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
      if (activeFlow && !reducedMotion.matches) {
        const tVal = ((now / 2400 + idx * 0.17) % 1);
        const u = 1 - tVal;
        const px = u * u * a.x + 2 * u * tVal * mx + tVal * tVal * b.x;
        const py = u * u * a.y + 2 * u * tVal * my + tVal * tVal * b.y;
        g.fillStyle = (ra.kritis + rb.kritis > 10) ? '#EF4444' : COLORS[rt.mode];
        g.beginPath();
        g.arc(px, py, 3.6, 0, Math.PI * 2);
        g.fill();
      }
    }

    for (const r of S.regions) {
      const p = posMap.get(r.id);
      const color = COLORS[r.statusColor] || COLORS.aman;
      const isSelected = r.id === S.selectedId;
      const pulse = reducedMotion.matches ? 0 : Math.sin(now / 380 + p.x) * 3;
      const baseRadius = r.statusColor === 'aman' ? 15 : 21 + pulse;

      g.fillStyle = color;
      g.globalAlpha = 0.18;
      g.beginPath();
      g.arc(p.x, p.y, baseRadius, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;

      if (isSelected) {
        g.strokeStyle = '#22D3EE';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(p.x, p.y, baseRadius + 6, 0, Math.PI * 2);
        g.stroke();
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
    }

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

    const st = K.api.status();
    if (st === 'won') {
      g.fillStyle = 'rgba(34, 197, 94, 0.14)';
      g.fillRect(0, 0, cam.W, cam.H);
    } else if (st === 'lost') {
      g.fillStyle = 'rgba(239, 68, 68, 0.18)';
      g.fillRect(0, 0, cam.W, cam.H);
    }
  }

  function showTooltip(actDef) {
    if (!actDef) { tooltipCard.hidden = true; return; }
    tooltipCard.innerHTML = `
      <strong>${actDef.label}</strong>
      <p class="tt-eff">Efektif Melawan: ${actDef.effective}</p>
      <p class="tt-cost">Biaya Kas: ${actDef.cost} M</p>
      <p class="tt-side">Dampak Sampingan: ${actDef.sideEffect}</p>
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
      <polyline fill="none" stroke="#EF4444" stroke-width="2.5" points="${pts('infected')}" />
      <polyline fill="none" stroke="#22C55E" stroke-width="2.5" points="${pts('immune')}" />
      <text x="${pad}" y="14" fill="#EF4444" font-size="12">Merah: Infeksi Aktif</text>
      <text x="175" y="14" fill="#22C55E" font-size="12">Hijau: Sembuh / Imun</text>
    `;
  }

  function layout() {
    const S = K.S;
    if (!S) return;
    const st = K.api.status();

    clockEl.textContent = t('hud.day', { day: S.day, tier: S.phaseTier === 1 ? 'I' : S.phaseTier === 2 ? 'II' : 'III' });
    goalEl.textContent = S.userActed ? t('goal.next') : t('goal.start');
    goalEl.hidden = st !== 'playing';

    valPanic.textContent = `${Math.round(S.panic)}%`;
    meterPanic.dataset.gaLevel = S.panic >= 80 ? 'danger' : 'ok';
    warnPanic.hidden = S.panic < 80;

    valCash.textContent = `${Math.round(S.cash)} M`;
    meterCash.dataset.gaLevel = S.cash < 60 ? 'danger' : 'ok';
    warnCash.hidden = S.cash >= 60;

    valAlive.textContent = `${Math.round(S.alivePopRatio * 100)}%`;
    meterAlive.dataset.gaLevel = S.alivePopRatio <= 0.45 ? 'danger' : 'ok';
    warnAlive.hidden = S.alivePopRatio > 0.45;

    if (!S.tutorialSkipped && st === 'playing') {
      tutText.textContent = t(`tutorial.step${S.tutorialStep}`);
      tutBar.hidden = false;
    } else {
      tutBar.hidden = true;
    }

    const sel = S.regions.find((r) => r.id === S.selectedId) || S.regions[0];
    if (S.userActed && S.lastUserAction && st === 'playing') {
      confirmPill.dataset.gaConfirmed = S.lastUserAction;
      confirmPill.textContent = `Fokus: ${sel.name}`;
      confirmPill.hidden = false;
    } else {
      delete confirmPill.dataset.gaConfirmed;
      confirmPill.hidden = true;
    }

    if (S.alerts.length && st === 'playing') {
      alertBanner.textContent = S.alerts[0].text;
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
      waitBtn.className = 'ctrl-btn';
      waitBtn.setAttribute('data-ga-action', 'tunggu');
      waitBtn.textContent = t('action.wait');
      hudActions.append(waitBtn);
    }

    const patName = sel.tested && sel.pathogen
      ? (window.GAME_RULES.PATHOGEN_CATALOG.find((p) => p.id === sel.pathogen)?.name ?? sel.pathogen)
      : (sel.asimtomatik + sel.kritis > 0 ? 'Belum Teridentifikasi' : 'Nihil');
    const asymText = sel.tested ? `${sel.asimtomatik}` : '??? (Tes Cepat)';
    regionSummary.textContent = `${sel.name} (${t(`cat.${sel.category}`)}) · ${t(`status.${sel.statusColor}`)} · Patogen: ${patName} · Sehat: ${sel.sehat} | Tanpa Gejala: ${asymText} | Kritis: ${sel.kritis} | Imun: ${sel.imun}`;

    tabRow.innerHTML = '';
    for (const tabKey of window.GAME_RULES.TABS) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = `tab-btn${S.activeTab === tabKey ? ' active' : ''}`;
      tb.setAttribute('role', 'tab');
      tb.setAttribute('aria-selected', String(S.activeTab === tabKey));
      if (S.activeTab !== tabKey) tb.setAttribute('data-ga-action', `tab-${tabKey}`);
      tb.textContent = t(`tab.${tabKey}`);
      tabRow.append(tb);
    }

    actionRow.innerHTML = '';
    const tabActs = window.GAME_RULES.ACTION_CATALOG.filter((a) => a.tab === S.activeTab);
    for (const act of tabActs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'act-btn';
      btn.setAttribute('data-ga-action', act.id);
      btn.disabled = S.cash < 0 || st !== 'playing';
      if (S.userActed && S.tutorialStep === 2 && act.id === 'aksi-rapid-test' && !sel.tested) {
        const prompt = document.createElement('span');
        prompt.className = 'prompt-pill';
        prompt.dataset.gaPrompt = act.id;
        prompt.textContent = 'Jalankan Rapid Test';
        btn.append(prompt);
      }
      const title = document.createElement('strong');
      title.textContent = act.label;
      const preview = document.createElement('span');
      preview.className = 'act-meta';
      preview.dataset.gaPreview = '';
      const netCash = (act.cashReturn || 0) - act.cost;
      const cashDelta = document.createElement('span');
      cashDelta.dataset.gaDelta = 'cash';
      cashDelta.dataset.gaValue = String(netCash);
      cashDelta.textContent = `Kas ${netCash >= 0 ? '+' : ''}${netCash}`;
      preview.append(cashDelta);
      if (act.panicDelta) {
        const pDelta = document.createElement('span');
        pDelta.dataset.gaDelta = 'panic';
        pDelta.dataset.gaValue = String(act.panicDelta);
        pDelta.textContent = ` · Panik ${act.panicDelta > 0 ? '+' : ''}${act.panicDelta}`;
        preview.append(pDelta);
      }
      btn.append(title, preview);
      btn.addEventListener('mouseenter', () => showTooltip(act));
      btn.addEventListener('focus', () => showTooltip(act));
      btn.addEventListener('mouseleave', () => showTooltip(null));
      btn.addEventListener('blur', () => showTooltip(null));
      actionRow.append(btn);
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
      if (!S.userActed && actionId === 'pilih-nusantara') {
        const prompt = document.createElement('span');
        prompt.className = 'prompt-pill';
        prompt.dataset.gaPrompt = actionId;
        prompt.textContent = 'Klik wilayah ini';
        b.append(prompt);
      }
      const preview = document.createElement('span');
      preview.dataset.gaPreview = '';
      preview.dataset.gaImpact = 'low';
      preview.textContent = t(`status.${r.statusColor}`);
      const lbl = document.createElement('span');
      lbl.className = 'node-label';
      lbl.textContent = r.name;
      b.append(preview, lbl);
      hotspots.append(b);
    }

    if (st === 'playing') {
      endScreen.hidden = true;
      delete resultEl.dataset.gaCause;
    } else {
      endScreen.hidden = false;
      resultEl.textContent = t(`ending.${st}`);
      if (st === 'lost') {
        const causeKey = S.lossReason || (S.panic >= 100 ? 'panic' : S.cash < 0 ? 'cash' : 'alive');
        resultEl.dataset.gaCause = causeKey === 'panic' ? 'panic' : causeKey === 'cash' ? 'cash' : 'alivePopRatio';
        endCause.textContent = t(`cause.${causeKey}`);
      } else {
        delete resultEl.dataset.gaCause;
        endCause.textContent = t('cause.victory');
      }
      const bestKey = 'garda-wabah-best-days';
      let bestDays = S.day;
      try {
        bestDays = Math.max(S.day, Number(localStorage.getItem(bestKey) || 0));
        localStorage.setItem(bestKey, String(bestDays));
      } catch {}
      endStats.innerHTML = `
        <div class="stat-box"><strong>Hari Bertahan</strong><div>${S.day} Hari</div></div>
        <div class="stat-box"><strong>Rekor Terbaik</strong><div>${bestDays} Hari</div></div>
        <div class="stat-box"><strong>Populasi Selamat</strong><div>${Math.round(S.alivePopRatio * 100)}%</div></div>
        <div class="stat-box"><strong>Kas Tersisa</strong><div>${Math.round(S.cash)} M</div></div>
      `;
      renderEndChart(S.history);
      const eradNames = S.eradicated.map((pid) => window.GAME_RULES.PATHOGEN_CATALOG.find((p) => p.id === pid)?.name || pid);
      endEradicated.textContent = eradNames.length
        ? `Wabah Dibasmi: ${eradNames.join(', ')}`
        : 'Wabah Dibasmi: Belum ada wabah padam sepenuhnya';
      btnContinueEndless.hidden = st !== 'won';
    }
  }

  document.body.addEventListener('pointerdown', (e) => {
    const act = e.target.closest('[data-ga-action]');
    if (act) act.setAttribute('aria-pressed', 'true');
  });

  document.body.addEventListener('click', (e) => {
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
    if (e.target.closest('#btn-continue-endless')) {
      if (K.S) {
        K.S.endlessMode = true;
        endScreen.hidden = true;
        layout();
      }
      return;
    }
    if (e.target.closest('[data-ga-restart]')) {
      K.api.reset(Number(params.get('seed')) || 1);
      return;
    }
    const actEl = e.target.closest('[data-ga-action]');
    if (actEl) {
      const id = actEl.getAttribute('data-ga-action');
      K.api.step(id);
    }
  });

  K.on((ev, action) => {
    lastTickAt = performance.now();
    if (ev === 'step' && K.S) {
      K.S.lastAction = action?.id;
      lastActionFeedback = action?.at || K.S.selectedId;
      lastActionAt = performance.now();
      for (const e of K.S.events || []) {
        if (e.kind === 'alert' || e.kind === 'eradicated') {
          ceremony.textContent = K.S.alerts[0]?.text || '';
          ceremony.classList.remove('go');
          void ceremony.offsetWidth;
          ceremony.classList.add('go');
        }
      }
    }
    layout();
  });

  function frame(now) {
    drawWorld(now);
    const interval = SPEED_MS[simSpeed] || 0;
    if (!FAST && interval > 0 && K.S?.userActed && document.documentElement.dataset.gaState === 'playing' && K.api.status() === 'playing' && guideModal.hidden) {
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
  resize();
  K.api.reset(Number(params.get('seed')) || 1);
  window.__GA__ = K.api;
  window.__GA_ART_STAGE__ = () => ({ scene: 'garda-wabah-map', subjects: [] });
  layout();
  requestAnimationFrame(frame);
})();
