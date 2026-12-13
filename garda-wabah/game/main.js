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
  const regionSummaryText = document.getElementById('region-summary-text');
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
  const readyScreen = document.getElementById('ready-screen');
  const pauseModal = document.getElementById('pause-modal');
  const btnStart = document.getElementById('btn-start');
  const btnResume = document.getElementById('btn-resume');
  const btnReset = document.getElementById('btn-reset');
  const SEED = Number(params.get('seed')) || 1;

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
  let compactPhone = false;
  let safeBand = { top: 200, bottom: 600 };
  let flow = 'ready';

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
      const color = COLORS[r.statusColor] || COLORS.aman;
      const isSelected = r.id === S.selectedId;
      const pulse = reducedMotion.matches ? 0 : Math.sin(now / 380 + p.x) * 3;
      const baseRadius = r.statusColor === 'aman' ? 15 : 21 + pulse;

      // An expanding ring marks every region with live infection at a glance.
      if (!reducedMotion.matches && r.asimtomatik + r.kritis > 0) {
        const ring = ((now / 2800 + ri * 0.23) % 1);
        g.strokeStyle = color;
        g.globalAlpha = 0.45 * (1 - ring);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x, p.y, baseRadius + 5 + ring * 24, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }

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

    valPanic.textContent = `${Math.round(S.panic)}%`;
    meterPanic.dataset.gaLevel = S.panic >= 70 ? 'danger' : 'ok';
    warnPanic.hidden = S.panic < 70;

    // The cash warning has to precede any fatal purchase (the priciest action is 75 M).
    valCash.textContent = `${Math.round(S.cash)} M`;
    meterCash.dataset.gaLevel = S.cash <= 100 ? 'danger' : 'ok';
    warnCash.hidden = S.cash > 100;

    valAlive.textContent = `${Math.round(S.alivePopRatio * 100)}%`;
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
    regionSummaryText.textContent = `${sel.name} (${t(`cat.${sel.category}`)}) · ${t(`status.${sel.statusColor}`)} · Patogen: ${patName} · Sehat: ${sel.sehat} | Tanpa Gejala: ${asymText} | Kritis: ${sel.kritis} | Imun: ${sel.imun}`;
    tabRow.innerHTML = '';
    for (const tabKey of window.GAME_RULES.TABS) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = `tab-btn${S.activeTab === tabKey ? ' active' : ''}`;
      tb.setAttribute('role', 'tab');
      tb.setAttribute('aria-selected', String(S.activeTab === tabKey));
      if (S.activeTab !== tabKey) tb.setAttribute('data-ga-action', `tab-${tabKey}`);
      // Small screens give each tab one compact line, so use the short names.
      const tabKeyName = compactPhone ? `tab.tiny.${tabKey}`
        : currentMode === 'desktop' ? `tab.${tabKey}` : `tab.short.${tabKey}`;
      tb.textContent = t(tabKeyName);
      const tabPreview = document.createElement('span');
      tabPreview.className = 'tab-meta';
      tabPreview.dataset.gaPreview = '';
      tabPreview.dataset.gaImpact = 'low';
      const tabCount = window.GAME_RULES.ACTION_CATALOG.filter((a) => a.tab === tabKey).length;
      tabPreview.textContent = currentMode === 'desktop' ? `${tabCount} aksi` : `${tabCount}`;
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
      btn.append(title, preview);
      // Hover is meaningless on a touch screen; focus still opens the card when the player taps.
      if (matchMedia('(hover: hover)').matches && navigator.maxTouchPoints === 0) {
        btn.addEventListener('mouseenter', () => showTooltip(act));
      }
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
      const lbl = document.createElement('span');
      lbl.className = 'node-label';
      lbl.dataset.gaPreview = '';
      lbl.dataset.gaImpact = r.statusColor === 'aman' ? 'low' : r.statusColor === 'waspada' ? 'medium' : 'high';
      const nameLine = document.createElement('span');
      // Phone and sideways columns are narrow, so the short name keeps the label
      // on one line inside its own slot.
      const narrowName = currentMode === 'phone' || currentMode === 'landscape';
      nameLine.textContent = narrowName ? t(`region.short.${r.id}`) : r.name;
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
    for (const lbl of hotspots.querySelectorAll('.node-label')) {
      lbl.style.transform = '';
      const r = lbl.getBoundingClientRect();
      const pad = 4;
      let dx = 0, dy = 0;
      if (r.left < pad) dx = pad - r.left;
      else if (r.right > cam.W - pad) dx = cam.W - pad - r.right;
      if (r.top < pad) dy = pad - r.top;
      else if (r.bottom > cam.H - pad) dy = cam.H - pad - r.bottom;
      if (dx || dy) lbl.style.transform = `translate(${Math.round(dx)}px, ${Math.round(baseShift + dy)}px)`;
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
      K.api.step(id);
    }
  });

  K.on((ev, action) => {
    lastTickAt = performance.now();
    // An external reset (harness, agent, or the toolbar) must show the start screen again,
    // otherwise a finished run keeps the old result on top of a fresh state.
    if (ev === 'reset' && !resettingFromGame) {
      actorLife.clear();
      actorRevision = 0;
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
