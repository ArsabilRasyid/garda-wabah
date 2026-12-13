// Pure deterministic simulation rules for Garda Wabah.
// No DOM, no Math.random, no Date: only S and tools.
(() => {
  // Populations are in thousands of people per region (world total ~11 jt
  // in game units). Income uses a matching smaller tax factor below.
  const REGION_DEFS = [
    { id: 'amut', name: 'Metro Am. Utara', category: 'hub', x: 240, y: 270, pop: 980, px: 0, py: 0 },
    { id: 'atla', name: 'Metro Atlantik', category: 'metro', x: 600, y: 230, pop: 1150, px: 1, py: 0 },
    { id: 'kauk', name: 'Kaukasus Raya', category: 'desa', x: 850, y: 245, pop: 620, px: 2, py: 0 },
    { id: 'timu', name: 'Megapolis Timur', category: 'metro', x: 1185, y: 255, pop: 1520, px: 2, py: 1 },
    { id: 'medi', name: 'Koridor Mediterania', category: 'hub', x: 690, y: 345, pop: 860, px: 1, py: 1 },
    { id: 'indu', name: 'Lembah Indus', category: 'metro', x: 945, y: 375, pop: 1410, px: 1, py: 2 },
    { id: 'meko', name: 'Delta Mekong', category: 'tropis', x: 1085, y: 390, pop: 930, px: 2, py: 2 },
    { id: 'amaz', name: 'Amazonia', category: 'tropis', x: 345, y: 495, pop: 660, px: 0, py: 1 },
    { id: 'sava', name: 'Savana Tengah', category: 'desa', x: 680, y: 505, pop: 760, px: 0, py: 2 },
    { id: 'sela', name: 'Hub Selat', category: 'hub', x: 1085, y: 515, pop: 790, px: 1, py: 3 },
    { id: 'nusantara', name: 'Nusantara Tropis', category: 'tropis', x: 1235, y: 565, pop: 1040, px: 2, py: 3 },
    { id: 'osea', name: 'Oseania Selatan', category: 'hub', x: 1365, y: 635, pop: 490, px: 0, py: 3 },
  ];

  const ROUTE_DEFS = [
    { id: 'r-amut-atla', from: 'amut', to: 'atla', mode: 'udara' },
    { id: 'r-amut-timu', from: 'amut', to: 'timu', mode: 'udara' },
    { id: 'r-amut-medi', from: 'amut', to: 'medi', mode: 'udara' },
    { id: 'r-atla-indu', from: 'atla', to: 'indu', mode: 'udara' },
    { id: 'r-medi-sela', from: 'medi', to: 'sela', mode: 'udara' },
    { id: 'r-meko-timu', from: 'meko', to: 'timu', mode: 'udara' },
    { id: 'r-nusantara-osea', from: 'nusantara', to: 'osea', mode: 'udara' },
    { id: 'r-amaz-sava', from: 'amaz', to: 'sava', mode: 'laut' },
    { id: 'r-sava-sela', from: 'sava', to: 'sela', mode: 'laut' },
    { id: 'r-meko-sela', from: 'meko', to: 'sela', mode: 'laut' },
    { id: 'r-sela-nusantara', from: 'sela', to: 'nusantara', mode: 'laut' },
    { id: 'r-medi-nusantara', from: 'medi', to: 'nusantara', mode: 'laut' },
    { id: 'r-amut-amaz', from: 'amut', to: 'amaz', mode: 'darat' },
    { id: 'r-atla-medi', from: 'atla', to: 'medi', mode: 'darat' },
    { id: 'r-medi-sava', from: 'medi', to: 'sava', mode: 'darat' },
    { id: 'r-medi-kauk', from: 'medi', to: 'kauk', mode: 'darat' },
    { id: 'r-kauk-indu', from: 'kauk', to: 'indu', mode: 'darat' },
    { id: 'r-indu-meko', from: 'indu', to: 'meko', mode: 'darat' },
    { id: 'r-timu-meko', from: 'timu', to: 'meko', mode: 'darat' },
  ];

  const PATHOGEN_CATALOG = [
    {
      id: 'flu-mutan',
      name: 'Flu Mutan',
      vector: 'udara',
      spreadRate: 0.26,
      severityRate: 0.14,
      lethalityRate: 0.04,
      weaknesses: ['aksi-masker', 'aksi-screening', 'aksi-vaksin'],
      immunities: ['aksi-fogging'],
      summary: 'Menular cepat lewat jalur udara/pesawat. Rentan masker dan screening bandara.',
    },
    {
      id: 'kolera-hiper',
      name: 'Kolera Hiper',
      vector: 'laut',
      spreadRate: 0.24,
      severityRate: 0.16,
      lethalityRate: 0.05,
      weaknesses: ['aksi-air', 'aksi-dekontaminasi', 'aksi-vaksin'],
      immunities: ['aksi-masker'],
      summary: 'Menular lewat sanitasi air & jalur laut. Kebal masker, butuh sterilisasi air bersih.',
    },
    {
      id: 'demam-vektor',
      name: 'Demam Vektor',
      vector: 'tropis',
      spreadRate: 0.23,
      severityRate: 0.15,
      lethalityRate: 0.05,
      weaknesses: ['aksi-fogging', 'aksi-dekontaminasi', 'aksi-vaksin'],
      immunities: ['aksi-masker'],
      summary: 'Disebarkan nyamuk/tikus di wilayah tropis. Butuh fogging dan pembasmian vektor.',
    },
    {
      id: 'spora-klandestin',
      name: 'Spora Klandestin',
      vector: 'darat',
      spreadRate: 0.21,
      severityRate: 0.14,
      lethalityRate: 0.05,
      weaknesses: ['aksi-dekontaminasi', 'aksi-antivirus', 'aksi-vaksin'],
      immunities: ['aksi-fogging'],
      summary: 'Bertahan sebagai residu lingkungan; kambuh kembali tanpa Dekontaminasi Total.',
    },
    {
      id: 'virus-zoonosis',
      name: 'Virus Zoonosis',
      vector: 'desa',
      spreadRate: 0.20,
      severityRate: 0.22,
      lethalityRate: 0.11,
      weaknesses: ['aksi-icu', 'aksi-antivirus', 'aksi-vaksin'],
      immunities: ['aksi-air'],
      summary: 'Muncul dari pedesaan/hutan dengan fatalitas tinggi. Butuh ICU & antivirus cepat.',
    },
    {
      id: 'patogen-hibrida',
      name: 'Patogen Hibrida',
      vector: 'ganda',
      spreadRate: 0.27,
      severityRate: 0.19,
      lethalityRate: 0.08,
      weaknesses: ['aksi-vaksin', 'aksi-tim-cepat', 'aksi-dekontaminasi', 'aksi-antivirus'],
      immunities: [],
      summary: 'Patogen fase lanjut dengan jalur ganda; beradaptasi bila aksi yang sama diulang terus.',
    },
  ];

  // opDays: how long the deployment occupies one of the 3 field-team slots.
  // cooldownDays: days before the SAME region accepts another operation
  // (ready again at day + cooldownDays). fieldOp:false = command policy, it
  // still respects the per-region cooldown but not the team quota.
  const ACTION_CATALOG = [
    {
      id: 'aksi-rapid-test', tab: 'medis', label: 'Posko Rapid Test', cost: 20, opDays: 1, cooldownDays: 1,
      effective: 'Semua Wabah (Deteksi Kasus Senyap) + Sampel Riset',
      sideEffect: 'Di wilayah terinfeksi menambah riset patogen; di wilayah sehat anggaran terbuang tanpa hasil riset',
      panicDelta: 2,
    },
    {
      id: 'aksi-icu', tab: 'medis', label: 'Tambah Ranjang ICU', cost: 40, opDays: 1, cooldownDays: 1,
      effective: 'Virus Zoonosis & Kasus Kritis Tinggi',
      sideEffect: 'Menekan angka kematian kritis; tidak memutus penularan luar. Perawatan ICU dibayar harian',
      panicDelta: -2,
    },
    {
      id: 'aksi-antivirus', tab: 'medis', label: 'Terapi Antivirus', cost: 45, opDays: 2, cooldownDays: 2,
      effective: 'Virus Zoonosis, Flu Mutan, Patogen Hibrida',
      sideEffect: 'TERKUNCI sampai riset patogen 100% (via Rapid Test di wilayah terinfeksi). Tidak menghapus spora lingkungan',
      panicDelta: -3,
    },
    {
      id: 'aksi-vaksin', tab: 'medis', label: 'Vaksin Khusus', cost: 75, opDays: 2, cooldownDays: 2,
      effective: 'Semua Tipe Wabah (Imunitas Wilayah)',
      sideEffect: 'TERKUNCI sampai riset patogen 100%. Biaya kas besar; butuh pengamanan krisis sementara',
      panicDelta: -6,
    },
    {
      id: 'aksi-masker', tab: 'lingkungan', label: 'Distribusi Masker/APD', cost: 25, opDays: 1, cooldownDays: 1,
      effective: 'Flu Mutan & Penularan Udara',
      sideEffect: 'Kebal/tidak efektif terhadap Kolera Hiper & Demam Vektor. Stok APD perlu perawatan harian',
      panicDelta: -2,
    },
    {
      id: 'aksi-air', tab: 'lingkungan', label: 'Sterilisasi Air Bersih', cost: 35, opDays: 1, cooldownDays: 1,
      effective: 'Kolera Hiper & Jalur Sanitasi',
      sideEffect: 'Tidak menahan penularan udara Flu Mutan. Instalasi air perlu perawatan harian',
      panicDelta: -2,
    },
    {
      id: 'aksi-fogging', tab: 'lingkungan', label: 'Fogging & Basmi Vektor', cost: 35, opDays: 1, cooldownDays: 1,
      effective: 'Demam Vektor (Wilayah Tropis)',
      sideEffect: 'Kurang efektif pada Flu Mutan & Spora Klandestin. Penyemprotan berkala dibayar harian',
      panicDelta: -1,
    },
    {
      id: 'aksi-dekontaminasi', tab: 'lingkungan', label: 'Dekontaminasi Total', cost: 50, opDays: 2, cooldownDays: 2,
      effective: 'Spora Klandestin & Kolera Hiper',
      sideEffect: 'Menimbulkan stres ringan (+3 kepanikan) selama sterilisasi area',
      panicDelta: 3,
    },
    {
      id: 'aksi-screening', tab: 'transportasi', label: 'Screening Perbatasan', cost: 30, opDays: 1, cooldownDays: 1,
      effective: 'Flu Mutan & Hub Bandara/Pelabuhan',
      sideEffect: 'Memperlambat arus transit antarwilayah; pos screening dibayar harian',
      panicDelta: -1,
    },
    {
      id: 'aksi-tutup-rute', tab: 'transportasi', label: 'Tutup Rute Spesifik', cost: 30, opDays: 1, cooldownDays: 1,
      effective: 'Memutus jalur udara/laut/darat terinfeksi',
      sideEffect: 'Rute tertutup menelan biaya penjagaan 2M/hari dan memutus pemasukan transit',
      panicDelta: 2,
    },
    {
      id: 'aksi-lockdown', tab: 'transportasi', label: 'Lockdown Wilayah', cost: 35, opDays: 2, cooldownDays: 1,
      effective: 'Memutus seluruh transmisi masuk/keluar',
      sideEffect: 'Wilayah lockdown tidak menghasilkan kas, dibayar 14M/hari, dan kepanikan naik makin lama ditahan. Membuka lockdown GRATIS',
      panicDelta: 7,
    },
    {
      id: 'aksi-edukasi', tab: 'sosial', label: 'Kampanye Edukasi Publik', cost: 30, opDays: 1, cooldownDays: 1, fieldOp: false,
      effective: 'Melawan Gelombang Hoaks & Kepanikan',
      sideEffect: 'Menekan kepanikan (-12) dan menaikkan kepatuhan warga; kebijakan komando, tidak memakai Tim Lapangan',
      panicDelta: -12,
    },
    {
      id: 'aksi-stimulus', tab: 'sosial', label: 'Stimulus Ekonomi', cost: 25, opDays: 1, cooldownDays: 1, fieldOp: false,
      effective: 'Menjaga moral wilayah Lockdown & menekan stres warga',
      sideEffect: 'Menekan stres lockdown (-8 kepanikan). Bantuan dibiayai anggaran pusat — TIDAK mencetak kas baru',
      panicDelta: -8,
    },
    {
      id: 'aksi-tim-cepat', tab: 'sosial', label: 'Tim Reaksi Cepat', cost: 40, opDays: 1, cooldownDays: 2,
      effective: 'Penanggulangan darurat di wilayah kritis',
      sideEffect: 'Unit elit bergerak ke wilayah terpilih untuk menekan wabah & spora; cooldown 2 hari',
      panicDelta: -5,
    },
  ];

  const FIELD_TEAM_MAX = 3;
  const RESEARCH_TEST_FIRST = 34; // first Rapid Test in an infected region
  const RESEARCH_TEST_REPEAT = 22; // repeat sampling in an already-tested infected region

  // --- Calendar & tropical seasons (pure arithmetic, no Date) ---
  // Day 1 is 1 Januari 2026. Indonesia's two seasons drive transmission:
  // Musim Hujan (Nov–Apr) accelerates water/vector spread, while Musim
  // Kemarau (Mei–Okt) accelerates airborne, dust-spore, and zoonotic spread.
  const MONTH_NAMES_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const START_YEAR = 2026;
  const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  function calendarForDay(day) {
    let remaining = Math.max(0, Math.floor(day) - 1);
    let year = START_YEAR;
    for (;;) {
      const yearDays = isLeapYear(year) ? 366 : 365;
      if (remaining < yearDays) break;
      remaining -= yearDays;
      year += 1;
    }
    let month = 0;
    for (;;) {
      const dim = month === 1 && isLeapYear(year) ? 29 : MONTH_DAYS[month];
      if (remaining < dim) break;
      remaining -= dim;
      month += 1;
    }
    const dateDay = remaining + 1;
    const seasonId = month >= 10 || month <= 3 ? 'hujan' : 'kemarau';
    return {
      day: dateDay, month, year, seasonId,
      label: `${dateDay} ${MONTH_NAMES_ID[month]} ${year}`,
      monthName: MONTH_NAMES_ID[month],
    };
  }
  function seasonForDay(day) {
    const calendar = calendarForDay(day);
    return {
      id: calendar.seasonId,
      label: calendar.seasonId === 'hujan' ? 'Musim Hujan' : 'Musim Kemarau',
      calendar,
    };
  }
  // Baseline transmission multiplier of a season for one pathogen.
  function seasonSpreadFactor(seasonId, pathogenId) {
    if (seasonId === 'hujan') {
      if (pathogenId === 'kolera-hiper') return 1.12;
      if (pathogenId === 'demam-vektor') return 1.15;
      if (pathogenId === 'spora-klandestin') return 1.03;
      if (pathogenId === 'patogen-hibrida') return 1.06;
      if (pathogenId === 'flu-mutan') return 0.98;
      return 1;
    }
    // kemarau: dry air, dust and thirsty wildlife push the other routes
    if (pathogenId === 'flu-mutan') return 1.08;
    if (pathogenId === 'spora-klandestin') return 1.06;
    if (pathogenId === 'virus-zoonosis') return 1.1;
    if (pathogenId === 'patogen-hibrida') return 1.05;
    if (pathogenId === 'kolera-hiper') return 0.94;
    if (pathogenId === 'demam-vektor') return 0.98;
    return 1;
  }

  // Freeze the public catalogs: views/agents may read them, never rewrite
  // costs or effects. Mutable simulation state lives only inside the kernel
  // closure (window.__GA__.state() hands out deep clones, never the live S).
  function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const child of Object.values(value)) deepFreeze(child);
    }
    return value;
  }
  deepFreeze(REGION_DEFS);
  deepFreeze(ROUTE_DEFS);
  deepFreeze(PATHOGEN_CATALOG);
  deepFreeze(ACTION_CATALOG);

  const isFieldOp = (actDef) => actDef.fieldOp !== false;
  const isLockdownLift = (actDef, sel) => actDef.id === 'aksi-lockdown' && Boolean(sel.lockdown);

  function pruneOps(S) {
    if (!Array.isArray(S.fieldOps)) S.fieldOps = [];
    S.fieldOps = S.fieldOps.filter((op) => {
      if (op.untilDay === null) {
        const region = byId(S.regions, op.regionId);
        return Boolean(region && region.lockdown);
      }
      return op.untilDay > S.day;
    });
  }
  function activeOpCount(S) {
    if (!Array.isArray(S.fieldOps)) return 0;
    return S.fieldOps.filter((op) => op.untilDay === null || op.untilDay > S.day).length;
  }
  // Single source of truth for legality, used by actions() (what the UI/agent
  // is offered) AND by apply() (validated again, so a tampered caller that
  // skips the menu still cannot overspend, spam on cooldown, exceed the team
  // quota, or use a locked research action).
  function blockReason(S, actDef, sel) {
    if (!actDef || !sel) return 'Perintah tidak valid.';
    if (isLockdownLift(actDef, sel)) return null; // lifting is always allowed & free
    if ((actDef.id === 'aksi-antivirus' || actDef.id === 'aksi-vaksin') && !S.researchUnlocked) {
      return 'Terkunci — selesaikan riset patogen sampai 100% lewat Posko Rapid Test di wilayah terinfeksi.';
    }
    if (S.cash < actDef.cost) return `Kas tidak cukup (butuh ${actDef.cost}M).`;
    if ((sel.cooldownUntilDay || 0) > S.day) {
      return `Cooldown wilayah: ${sel.name} siap lagi dalam ${sel.cooldownUntilDay - S.day} hari.`;
    }
    if (isFieldOp(actDef) && activeOpCount(S) >= FIELD_TEAM_MAX) {
      return `Kuota Tim Lapangan penuh (${FIELD_TEAM_MAX}/${FIELD_TEAM_MAX}) — tunggu operasi aktif selesai.`;
    }
    return null;
  }

  const TABS = Object.freeze(['medis', 'lingkungan', 'transportasi', 'sosial']);

  const byId = (list, id) => list.find((item) => item.id === id);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function computeStatusColor(r) {
    const active = r.kritis + (r.tested ? r.asimtomatik : r.asimtomatik * 0.45);
    const ratio = active / Math.max(1, r.popTotal);
    if (r.kritis >= 22 || ratio >= 0.18) return 'kritis';
    if (r.kritis >= 7 || ratio >= 0.06) return 'mewabah';
    if (r.asimtomatik >= 4 || r.kritis >= 1 || r.sporeLevel > 0.25) return 'waspada';
    return 'aman';
  }

  function aliveRatio(S) {
    const initTotal = S.regions.reduce((sum, r) => sum + r.popTotal, 0);
    const alive = S.regions.reduce((sum, r) => sum + r.sehat + r.asimtomatik + r.kritis + r.imun, 0);
    return Number((alive / Math.max(1, initTotal)).toFixed(4));
  }

  function totalInfected(S) {
    return S.regions.reduce((sum, r) => sum + r.asimtomatik + r.kritis, 0);
  }

  function totalImmune(S) {
    return S.regions.reduce((sum, r) => sum + r.imun, 0);
  }

  // Training tasks are decision-budgeted. The campaign advances a day only when the
  // player waits; a learning policy that never waits would otherwise spend the whole
  // episode inside one day. Every sixteen operations therefore burns one day.
  function envTick(S, t) {
    if (S.campaign !== false) return;
    S.opsToday = (S.opsToday || 0) + 1;
    if (S.opsToday < 16 || window.GAME_RULES.status(S) !== 'playing') return;
    S.opsToday = 0;
    const actionEvents = S.events;
    window.GAME_RULES.apply(S, { id: 'tunggu', idle: true, input: { kind: 'time', everyMs: 4500 } }, t);
    S.events = [...actionEvents, ...S.events];
  }

  // Public campaign pressure in [0, 1]: how much of the day clock has burned, how
  // close the public is to panic, how much population is gone, and how many
  // pathogens are still circulating. The difficulty plan samples it at fixed turns
  // so escalation is measured on the same informed route instead of by raw deaths.
  function crisisPressure(S) {
    const time = Math.min(1, (S.day - 1) / Math.max(1, S.targetDays));
    const panic = clamp(S.panic / 100, 0, 1);
    const collapse = clamp(1 - S.alivePopRatio, 0, 1);
    const pathogens = clamp(S.activePathogens.length / 3, 0, 1);
    return Number(clamp(0.08 + 0.5 * time + 0.2 * panic + 0.14 * collapse + 0.08 * pathogens, 0, 1).toFixed(4));
  }

  function seedOutbreak(S, regionId, pathogenId, cases, t, label) {
    const r = byId(S.regions, regionId);
    if (!r) return;
    const take = Math.min(r.sehat, cases);
    r.sehat -= take;
    r.asimtomatik += take;
    r.pathogen = pathogenId;
    if (pathogenId === 'spora-klandestin') r.sporeLevel = Math.max(r.sporeLevel, 0.7);
    r.statusColor = computeStatusColor(r);
    if (!S.activePathogens.includes(pathogenId)) S.activePathogens.push(pathogenId);
    const pat = byId(PATHOGEN_CATALOG, pathogenId);
    const alert = {
      day: S.day,
      kind: 'wabah',
      pathogenId,
      regionId,
      text: label || `Peringatan: ${pat.name} terdeteksi di ${r.name}!`,
    };
    S.alerts.unshift(alert);
    if (S.alerts.length > 6) S.alerts.pop();
    S.events.push({ kind: 'alert', pathogenId, regionId });
    t?.log?.(alert.text, 'alert');
  }

  function checkEradications(S) {
    const activeSet = new Set();
    for (const r of S.regions) {
      const hasCases = r.asimtomatik + r.kritis > 0 || r.sporeLevel > 0.15;
      if (r.pathogen && hasCases) activeSet.add(r.pathogen);
      else if (r.pathogen && !hasCases) r.pathogen = null;
    }
    const stillActive = [];
    for (const pid of S.activePathogens) {
      if (activeSet.has(pid)) stillActive.push(pid);
      else if (!S.eradicated.includes(pid)) {
        S.eradicated.push(pid);
        const pat = byId(PATHOGEN_CATALOG, pid);
        S.alerts.unshift({ day: S.day, kind: 'basmi', pathogenId: pid, text: `${pat.name} berhasil dibasmi total!` });
        if (S.alerts.length > 6) S.alerts.pop();
        S.events.push({ kind: 'eradicated', pathogenId: pid });
      }
    }
    S.activePathogens = stillActive;
  }

  window.GAME_RULES = {
    REGION_DEFS,
    ROUTE_DEFS,
    PATHOGEN_CATALOG,
    ACTION_CATALOG,
    TABS,
    FIELD_TEAM_MAX,
    calendarForDay,
    seasonForDay,
    seasonSpreadFactor,
    // Read-only legality probe for the view (same check apply() enforces):
    // returns a human reason string, or null when the order may execute.
    blockReason: (S, actionId, regionId) => {
      const sel = byId(S?.regions || [], regionId || S?.selectedId);
      return blockReason(S, byId(ACTION_CATALOG, actionId), sel);
    },

    init(seed, t) {
      const regions = REGION_DEFS.map((def) => ({
        ...def,
        popTotal: def.pop,
        sehat: def.pop,
        asimtomatik: 0,
        kritis: 0,
        imun: 0,
        tested: false,
        pathogen: null,
        statusColor: 'aman',
        icuCap: 12,
        maskLevel: 0,
        waterLevel: 0,
        foggingLevel: 0,
        deconLevel: 0,
        sporeLevel: 0,
        screening: false,
        lockdown: false,
        educatedDays: 0,
        stimulusDays: 0,
        antiviralDays: 0,
        vaccineProgress: 0,
        lastActionUsed: null,
        repeatCount: 0,
        adaptation: 0,
        cooldownUntilDay: 0,
        lockdownDays: 0,
      }));
      const routes = ROUTE_DEFS.map((r) => ({ ...r, closed: false }));
      const openingPool = ['flu-mutan', 'kolera-hiper', 'demam-vektor', 'spora-klandestin'];
      const firstPathogen = openingPool[(seed - 1) % openingPool.length];
      const targetDays = 45;
      const S = {
        day: 1,
        dayIndex: 0,
        crisisPressure: 0,
        opsToday: 0,
        targetDays,
        phaseTier: 1,
        endlessMode: false,
        speed: '1x',
        cash: 260,
        panic: 14,
        alivePopRatio: 1,
        selectedId: 'medi',
        activeTab: 'medis',
        rapidTeamRegion: 'medi',
        tutorialStep: 1,
        tutorialSkipped: false,
        userActed: false,
        lastUserAction: null,
        regions,
        routes,
        activePathogens: [],
        eradicated: [],
        vaccinatedPathogens: [],
        alerts: [],
        events: [],
        history: [{ day: 1, infected: 14, immune: 0, panic: 14, cash: 260 }],
        lossReason: null,
        hoaxActive: false,
        budgetCrisis: false,
        fieldOps: [],
        researchProgress: 0,
        researchUnlocked: false,
        seasonalEvent: null,
        lastEventDay: -99,
        dailyEconomy: { income: 0, maintenance: 0, net: 0 },
        pathogenCatalog: PATHOGEN_CATALOG.map(({ id, name, vector }) => ({ id, name, vector })),
        rulesSummary: {
          maskImmuneToCholera: true, sporeRecurrence: true, hybridAdaptation: true,
          researchGate: true, fieldTeamQuota: FIELD_TEAM_MAX, dailyUpkeep: true, stimulusPrintsNoCash: true,
        },
        schedule: {
          secondPathogen: openingPool[(seed) % openingPool.length] === firstPathogen ? 'kolera-hiper' : openingPool[(seed) % openingPool.length],
          secondRegion: t.pick(['meko', 'medi', 'indu', 'amaz']),
          thirdPathogen: t.pick(['spora-klandestin', 'virus-zoonosis']),
          thirdRegion: t.pick(['sava', 'kauk', 'atla']),
          hybridRegionA: t.pick(['timu', 'amut']),
          hybridRegionB: t.pick(['indu', 'medi']),
        },
        campaign: true,
      };
      seedOutbreak(S, 'nusantara', firstPathogen, 14, t, `Wabah awal ${byId(PATHOGEN_CATALOG, firstPathogen).name} terdeteksi di Nusantara Tropis!`);
      S.alivePopRatio = aliveRatio(S);
      S.crisisPressure = crisisPressure(S);
      return S;
    },

    actions(S) {
      const list = [];
      for (const r of S.regions) {
        if (r.id !== S.selectedId) list.push({ id: `pilih-${r.id}`, at: r.id, type: 'pilih-wilayah' });
      }
      for (const tab of TABS) {
        if (tab !== S.activeTab) list.push({ id: `tab-${tab}`, type: 'ganti-tab' });
      }
      const selNow = byId(S.regions, S.selectedId) || S.regions[0];
      for (const act of ACTION_CATALOG) {
        // Only currently-legal orders are offered: affordable, research
        // unlocked, region off cooldown, and a field-team slot is free.
        if (act.tab === S.activeTab && !blockReason(S, act, selNow)) {
          list.push({ id: act.id, type: act.tab });
        }
      }
      list.push({ id: 'tunggu', idle: true, input: { kind: 'time', everyMs: 4500 } });
      return list;
    },

    apply(S, a, t) {
      S.events = [];
      if (a.id.startsWith('pilih-')) {
        S.selectedId = a.at;
        S.userActed = true;
        S.lastUserAction = a.id;
        if (!S.tutorialSkipped && S.tutorialStep === 1) S.tutorialStep = 2;
        S.events.push({ kind: 'select', regionId: S.selectedId });
        envTick(S, t);
        return;
      }
      if (a.id.startsWith('tab-')) {
        S.activeTab = a.id.slice(4);
        S.userActed = true;
        S.lastUserAction = a.id;
        S.events.push({ kind: 'tab', tab: S.activeTab });
        envTick(S, t);
        return;
      }

      const sel = byId(S.regions, S.selectedId) || S.regions[0];
      const actDef = byId(ACTION_CATALOG, a.id);

      if (actDef) {
        // Anti-tamper gate: re-validated here, not only in actions(), so a
        // caller that skips the menu cannot overspend, spam past a cooldown,
        // exceed the field-team quota, or fire a research-locked action.
        const lift = isLockdownLift(actDef, sel);
        const blocked = blockReason(S, actDef, sel);
        if (blocked) {
          S.events.push({ kind: 'denied', actionId: a.id, regionId: sel.id, reason: blocked });
          t?.log?.(`Ditolak: ${blocked}`, 'denied');
          return;
        }
        S.userActed = true;
        S.lastUserAction = a.id;
        if (!lift) {
          S.cash -= actDef.cost; // no action refunds cash — honoured spend only
          S.panic = clamp(S.panic + (actDef.panicDelta || 0), 0, 100);
        }
        if (S.cash < 0) S.lossReason = 'cash';

        if (sel.pathogen === 'patogen-hibrida') {
          if (sel.lastActionUsed === a.id) {
            sel.repeatCount += 1;
            if (sel.repeatCount >= 1) sel.adaptation = Math.min(3, sel.adaptation + 1);
          } else {
            sel.repeatCount = 0;
            sel.adaptation = Math.max(0, sel.adaptation - 1);
          }
        }
        sel.lastActionUsed = a.id;
        const adaptMult = sel.pathogen === 'patogen-hibrida' ? Math.max(0.25, 1 - sel.adaptation * 0.25) : 1;

        if (a.id === 'aksi-rapid-test') {
          const wasTested = sel.tested;
          sel.tested = true;
          if (!S.tutorialSkipped && S.tutorialStep === 2) S.tutorialStep = 3;
          if (sel.asimtomatik > 0) {
            const earlyTreat = Math.round(sel.asimtomatik * 0.2);
            sel.asimtomatik -= earlyTreat;
            sel.imun += earlyTreat;
          }
          // Research only comes from real samples: testing a healthy region
          // spends the budget, reveals nothing, and advances no research.
          const infectedHere = sel.asimtomatik + sel.kritis;
          if (infectedHere > 0) {
            if (!S.researchUnlocked) {
              const gain = wasTested ? RESEARCH_TEST_REPEAT : RESEARCH_TEST_FIRST;
              S.researchProgress = Math.min(100, (S.researchProgress || 0) + gain);
              S.events.push({ kind: 'research-gain', regionId: sel.id, gain, progress: S.researchProgress });
              t?.log?.(`Sampel ${sel.name} masuk riset +${gain}% (total ${S.researchProgress}%).`, 'research');
              if (S.researchProgress >= 100) {
                S.researchUnlocked = true;
                S.events.push({ kind: 'research-unlock', regionId: sel.id });
                S.alerts.unshift({ day: S.day, kind: 'riset', text: 'Riset patogen 100%! Terapi Antivirus & Vaksin Khusus kini terbuka di tab Medis.' });
                if (S.alerts.length > 6) S.alerts.pop();
                t?.log?.('Riset patogen 100% — Antivirus & Vaksin Khusus terbuka.', 'research');
              }
            }
          } else {
            S.events.push({ kind: 'test-wasted', regionId: sel.id });
            t?.log?.(`Posko Rapid Test di ${sel.name} sia-sia: wilayah sehat, tidak ada sampel untuk riset.`, 'info');
          }
          S.events.push({ kind: 'scan', regionId: sel.id });
        } else if (a.id === 'aksi-icu') {
          sel.icuCap += 18;
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-antivirus') {
          sel.antiviralDays = 4;
          const mult = sel.pathogen === 'kolera-hiper' ? 0.35 : adaptMult;
          const recover = Math.min(sel.kritis, Math.max(1, Math.round(sel.kritis * 0.55 * mult)));
          sel.kritis -= recover;
          sel.imun += recover;
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-vaksin') {
          sel.vaccineProgress = Math.min(100, sel.vaccineProgress + Math.round(60 * adaptMult));
          const immGain = Math.min(sel.sehat, Math.round(sel.sehat * 0.35));
          sel.sehat -= immGain;
          sel.imun += immGain;
          const activeCur = Math.min(sel.asimtomatik, Math.round(sel.asimtomatik * 0.5));
          sel.asimtomatik -= activeCur;
          sel.imun += activeCur;
          if (sel.pathogen && sel.vaccineProgress >= 100 && !S.vaccinatedPathogens.includes(sel.pathogen)) {
            S.vaccinatedPathogens.push(sel.pathogen);
          }
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-masker') {
          sel.maskLevel = Math.min(3, sel.maskLevel + 1);
          if (sel.pathogen === 'flu-mutan') {
            const suppressed = Math.min(sel.asimtomatik, 5);
            sel.asimtomatik -= suppressed;
            sel.imun += suppressed;
          }
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-air') {
          sel.waterLevel = Math.min(3, sel.waterLevel + 1);
          if (sel.pathogen === 'kolera-hiper') {
            const suppressed = Math.min(sel.asimtomatik, 6);
            sel.asimtomatik -= suppressed;
            sel.imun += suppressed;
          }
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-fogging') {
          sel.foggingLevel = Math.min(3, sel.foggingLevel + 1);
          if (sel.pathogen === 'demam-vektor') {
            const suppressed = Math.min(sel.asimtomatik, 6);
            sel.asimtomatik -= suppressed;
            sel.imun += suppressed;
          }
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-dekontaminasi') {
          sel.deconLevel = Math.min(3, sel.deconLevel + 1);
          sel.sporeLevel = Math.max(0, sel.sporeLevel - 0.9 * adaptMult);
          if (sel.pathogen === 'spora-klandestin' || sel.pathogen === 'kolera-hiper') {
            const suppressed = Math.min(sel.asimtomatik, 5);
            sel.asimtomatik -= suppressed;
            sel.imun += suppressed;
          }
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-screening') {
          sel.screening = true;
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-tutup-rute') {
          const connected = S.routes.filter((rt) => !rt.closed && (rt.from === sel.id || rt.to === sel.id));
          if (connected.length) {
            const pat = byId(PATHOGEN_CATALOG, sel.pathogen);
            const preferred = connected.find((rt) => pat && rt.mode === pat.vector) || connected[0];
            preferred.closed = true;
          }
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-lockdown') {
          // lift===true here means "open it back up" (free, no panic spike);
          // otherwise this order seals the region until it is lifted.
          sel.lockdown = !lift;
          sel.lockdownDays = 0;
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
          S.events.push({ kind: lift ? 'lockdown-lift' : 'lockdown-on', regionId: sel.id });
        } else if (a.id === 'aksi-edukasi') {
          sel.educatedDays = 5;
          if (S.hoaxActive) {
            S.hoaxActive = false;
            S.panic = clamp(S.panic - 8, 0, 100);
          }
          if (!S.tutorialSkipped && S.tutorialStep >= 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-stimulus') {
          sel.stimulusDays = 5;
          // Stimulus buys calm, never cash: there is no cashReturn any more,
          // so it cannot be looped into an infinite treasury.
        } else if (a.id === 'aksi-tim-cepat') {
          S.rapidTeamRegion = sel.id;
          sel.tested = true;
          sel.sporeLevel = Math.max(0, sel.sporeLevel - 0.45);
          const rec = Math.min(sel.kritis, Math.round(7 * adaptMult));
          sel.kritis -= rec;
          sel.imun += rec;
          const early = Math.min(sel.asimtomatik, Math.round(7 * adaptMult));
          sel.asimtomatik -= early;
          sel.imun += early;
        }
        // Register the deployment: the region cools down for 1–2 days and a
        // field operation occupies one of the 3 team slots while it runs.
        // A lockdown holds its slot until lifted; lifting frees it instantly.
        sel.cooldownUntilDay = S.day + (actDef.cooldownDays || 2);
        pruneOps(S);
        if (lift) {
          S.fieldOps = S.fieldOps.filter((op) => !(op.regionId === sel.id && op.actionId === 'aksi-lockdown'));
        } else if (isFieldOp(actDef)) {
          S.fieldOps.push({
            regionId: sel.id,
            actionId: a.id,
            untilDay: a.id === 'aksi-lockdown' ? null : S.day + (actDef.opDays || 2),
          });
        }
        sel.statusColor = computeStatusColor(sel);
        checkEradications(S);
        S.events.push({ kind: 'action', actionId: a.id, regionId: sel.id });
        envTick(S, t);
        return;
      }

      // Advance 1 day ('tunggu')
      S.day += 1;
      S.opsToday = 0;
      if (!S.tutorialSkipped && S.tutorialStep === 4 && S.day >= 4) {
        S.tutorialSkipped = true;
      }

      if (S.day >= 16 && S.phaseTier < 2) {
        S.phaseTier = 2;
        seedOutbreak(S, S.schedule.secondRegion, S.schedule.secondPathogen, 18, t,
          `Tahap II: Mutasi & wabah kedua (${byId(PATHOGEN_CATALOG, S.schedule.secondPathogen).name}) muncul!`);
      }
      if (S.day === 25) {
        seedOutbreak(S, S.schedule.thirdRegion, S.schedule.thirdPathogen, 16, t,
          `Wabah baru (${byId(PATHOGEN_CATALOG, S.schedule.thirdPathogen).name}) terdeteksi!`);
      }
      if (S.day >= 36 && S.phaseTier < 3) {
        S.phaseTier = 3;
        S.hoaxActive = true;
        S.budgetCrisis = true;
        seedOutbreak(S, S.schedule.hybridRegionA, 'patogen-hibrida', 22, t,
          'Tahap III: Patogen Hibrida ganda & gelombang hoaks kepanikan melanda!');
        seedOutbreak(S, S.schedule.hybridRegionB, 'virus-zoonosis', 16, t);
      }
      if (S.day > 36 && S.day % 12 === 0) {
        S.hoaxActive = true;
        S.alerts.unshift({ day: S.day, kind: 'hoaks', text: 'Gelombang hoaks kepanikan melonjak! Gunakan Kampanye Edukasi Publik.' });
        if (S.alerts.length > 6) S.alerts.pop();
      }

      // --- Dynamic seasonal event (one at a time, >=6 days apart, from day 4) ---
      if (S.seasonalEvent && S.day > S.seasonalEvent.untilDay) S.seasonalEvent = null;
      if (!S.seasonalEvent && S.day >= 4 && S.day - (S.lastEventDay ?? -99) >= 6 && t.chance(0.16)) {
        const pool = ['musim-hujan', 'arus-penerbangan'];
        // Emergency aid is only justified when the public stayed calm.
        if (S.panic <= 40) pool.push('bantuan-darurat');
        const eventId = t.pick(pool);
        S.lastEventDay = S.day;
        if (eventId === 'bantuan-darurat') {
          S.cash += 90;
          S.alerts.unshift({ day: S.day, kind: 'bantuan', text: 'Bantuan Dana Darurat +90M diterima — kepanikan terjaga rendah.' });
          S.events.push({ kind: 'seasonal', eventId, granted: 90 });
          t?.log?.('Bantuan Dana Darurat +90M diterima (kepanikan rendah).', 'event');
        } else {
          const isRain = eventId === 'musim-hujan';
          S.seasonalEvent = {
            id: eventId,
            label: isRain ? 'Hujan Ekstrem' : 'Arus Penerbangan Padat',
            untilDay: S.day + (isRain ? 5 : 4),
            startedDay: S.day,
          };
          const text = isRain
            ? 'Hujan Ekstrem: penularan air & vektor (Kolera/Demam Vektor) MEMPERCEPAT di atas musim. Perkuat Air/Fogging!'
            : 'Arus Penerbangan Padat: penularan udara (Flu/Hibrida) MEMPERCEPAT. Perkuat Masker & Screening!';
          S.alerts.unshift({
            day: S.day, kind: 'musim',
            text: isRain
              ? 'Hujan Ekstrem dimulai (5 hari): penularan Kolera & Demam Vektor MEMPERCEPAT — perkuat Sterilisasi Air & Fogging!'
              : 'Arus Penerbangan Padat (4 hari): penularan Flu & Hibrida via udara MEMPERCEPAT — perkuat Masker & Screening!',
          });
          S.events.push({ kind: 'seasonal', eventId });
          t?.log?.(text, 'event');
        }
        if (S.alerts.length > 6) S.alerts.pop();
      }

      // --- Daily economy, no free money ---
      // Income comes ONLY from regions that are Aman and not locked down
      // (waspada/mewabah/kritis earn nothing; a locked Aman region earns
      // nothing either). Every active policy then charges daily upkeep, each
      // locked region charges its lockdown cost, and each closed route
      // charges a guard cost. The net may go negative and drain the
      // treasury for real — there is no silent floor hiding a deficit.
      const lockdownCount = S.regions.filter((r) => r.lockdown).length;
      const closedRouteCount = S.routes.filter((r) => r.closed).length;
      let income = S.regions
        .filter((r) => r.statusColor === 'aman' && !r.lockdown)
        .reduce((sum, r) => sum + Math.max(1, Math.round(r.popTotal * 0.0048)), 0);
      if (S.budgetCrisis) income = Math.round(income * 0.7);
      let policyUpkeep = 0;
      for (const r of S.regions) {
        policyUpkeep += r.maskLevel * 5 + r.waterLevel * 5 + r.foggingLevel * 5 + r.deconLevel * 6;
        if (r.screening) policyUpkeep += 5;
        if (r.antiviralDays > 0) policyUpkeep += 8;
        if (r.educatedDays > 0) policyUpkeep += 3;
        if (r.stimulusDays > 0) policyUpkeep += 3;
        if (r.icuCap > 12) policyUpkeep += Math.ceil((r.icuCap - 12) / 18) * 4;
      }
      const lockdownCost = lockdownCount * 14;
      const closedRouteCost = closedRouteCount * 2;
      const maintenance = policyUpkeep + lockdownCost + closedRouteCost;
      const dailyNet = income - maintenance;
      S.cash += dailyNet;
      S.dailyEconomy = { income, maintenance, net: dailyNet };

      const seasonToday = seasonForDay(S.day);
      const newImports = [];
      let totalNewCases = 0;
      let totalDeaths = 0;
      for (const r of S.regions) {
        if (r.educatedDays > 0) r.educatedDays -= 1;
        if (r.stimulusDays > 0) r.stimulusDays -= 1;
        if (r.antiviralDays > 0) r.antiviralDays -= 1;
        // Prolonged lockdown: the longer a region stays sealed, the angrier
        // the public gets (panic feeds this below) — and it earns no income.
        if (r.lockdown) {
          r.lockdownDays = (r.lockdownDays || 0) + 1;
          if (r.lockdownDays === 4 || r.lockdownDays === 8) {
            S.events.push({ kind: 'lockdown-long', regionId: r.id, days: r.lockdownDays });
            S.alerts.unshift({
              day: S.day, kind: 'lockdown',
              text: `Lockdown ${r.name} memasuki hari ke-${r.lockdownDays}: kepanikan warga naik & pendapatan wilayah hilang. Pertimbangkan membuka atau Stimulus.`,
            });
            if (S.alerts.length > 6) S.alerts.pop();
          }
        } else {
          r.lockdownDays = 0;
        }

        const pat = r.pathogen ? byId(PATHOGEN_CATALOG, r.pathogen) : null;
        if (pat) {
          const teamBoost = S.rapidTeamRegion === r.id ? 0.45 : 1;
          const vaxFactor = S.vaccinatedPathogens.includes(pat.id) ? 0.2 : 1;
          let defense = 1;
          if (pat.id === 'flu-mutan') {
            defense *= Math.max(0.12, 1 - r.maskLevel * 0.30) * (r.screening ? 0.65 : 1);
          } else if (pat.id === 'kolera-hiper') {
            defense *= Math.max(0.12, 1 - r.waterLevel * 0.32) * (r.deconLevel > 0 ? 0.72 : 1);
          } else if (pat.id === 'demam-vektor') {
            const tropicMul = r.category === 'tropis' ? 1.15 : 0.85;
            defense *= tropicMul * Math.max(0.12, 1 - r.foggingLevel * 0.32);
          } else if (pat.id === 'spora-klandestin') {
            defense *= Math.max(0.14, 1 - r.deconLevel * 0.32);
            if (r.sporeLevel > 0.25 && r.asimtomatik + r.kritis < 5 && t.chance(0.45)) {
              const flare = Math.min(r.sehat, 6);
              r.sehat -= flare;
              r.asimtomatik += flare;
            }
          } else if (pat.id === 'virus-zoonosis') {
            defense *= r.antiviralDays > 0 ? 0.40 : 1;
          } else if (pat.id === 'patogen-hibrida') {
            const combo = (r.maskLevel > 0 ? 0.82 : 1) * (r.waterLevel > 0 ? 0.82 : 1) * (r.deconLevel > 0 ? 0.75 : 1);
            defense *= combo * (1 + r.adaptation * 0.18);
          }

          if (r.lockdown) defense *= 0.35;
          // Calendar season sets the baseline: rain accelerates water/vector
          // routes, the dry season accelerates airborne/dust/zoonotic ones.
          // Tropical regions feel the rains hardest; dry villages see wildlife
          // come closer to settlements.
          defense *= seasonSpreadFactor(seasonToday.id, pat.id);
          if (seasonToday.id === 'hujan' && r.category === 'tropis' && (pat.id === 'kolera-hiper' || pat.id === 'demam-vektor')) defense *= 1.05;
          if (seasonToday.id === 'kemarau' && r.category === 'desa' && pat.id === 'virus-zoonosis') defense *= 1.05;
          // Episodic extreme events stack on top of the seasonal baseline.
          if (S.seasonalEvent && S.day <= S.seasonalEvent.untilDay) {
            if (S.seasonalEvent.id === 'musim-hujan' && (pat.id === 'kolera-hiper' || pat.id === 'demam-vektor')) defense *= 1.35;
            if (S.seasonalEvent.id === 'arus-penerbangan' && (pat.id === 'flu-mutan' || pat.id === 'patogen-hibrida')) defense *= 1.3;
          }
          defense *= teamBoost * vaxFactor;

          const activeInf = r.asimtomatik + r.kritis * 0.7;
          const jitter = defense > 0.45 && activeInf > 0 ? t.int(0, 1) : 0;
          const infectedToday = Math.min(r.sehat, Math.floor(activeInf * pat.spreadRate * defense + jitter));
          r.sehat -= infectedToday;
          r.asimtomatik += infectedToday;
          totalNewCases += infectedToday;

          const progressToSevere = Math.min(r.asimtomatik, Math.floor(r.asimtomatik * pat.severityRate * (r.antiviralDays > 0 ? 0.45 : 1) + (r.asimtomatik > 5 ? 1 : 0)));
          r.asimtomatik -= progressToSevere;
          r.kritis += progressToSevere;

          const icuTreated = Math.min(r.kritis, r.icuCap);
          const untreated = Math.max(0, r.kritis - icuTreated);
          const recoverRate = (r.antiviralDays > 0 ? 0.28 : 0.14) + (defense <= 0.45 ? 0.12 : 0);
          const recovered = Math.min(r.kritis, Math.floor(icuTreated * recoverRate + (r.kritis > 0 ? 1 : 0)));
          const asymRecover = defense <= 0.35 && r.asimtomatik > 0 ? Math.min(r.asimtomatik, Math.max(1, Math.floor(r.asimtomatik * 0.22))) : 0;
          const deaths = Math.min(r.kritis - recovered, Math.floor(untreated * pat.lethalityRate + icuTreated * pat.lethalityRate * 0.2));
          r.kritis -= recovered + deaths;
          r.asimtomatik -= asymRecover;
          r.imun += recovered + asymRecover;
          totalDeaths += deaths;

          if (!r.lockdown && (r.asimtomatik + r.kritis) >= 12) {
            for (const rt of S.routes) {
              if (rt.closed) continue;
              const otherId = rt.from === r.id ? rt.to : rt.to === r.id ? rt.from : null;
              if (!otherId) continue;
              const other = byId(S.regions, otherId);
              if (!other || other.lockdown) continue;
              let routeProb = rt.mode === 'udara' ? 0.14 : rt.mode === 'laut' ? 0.10 : 0.12;
              if (pat.vector === rt.mode) routeProb *= 1.6;
              if (seasonToday.id === 'hujan' && rt.mode === 'laut') routeProb *= 1.2;
              if (seasonToday.id === 'kemarau' && rt.mode === 'udara') routeProb *= 1.15;
              if (S.seasonalEvent && S.day <= S.seasonalEvent.untilDay) {
                if (S.seasonalEvent.id === 'musim-hujan' && rt.mode === 'laut') routeProb *= 1.4;
                if (S.seasonalEvent.id === 'arus-penerbangan' && rt.mode === 'udara') routeProb *= 1.5;
              }
              if (r.screening || other.screening) routeProb *= 0.42;
              if (r.maskLevel > 0 && pat.id === 'flu-mutan') routeProb *= 0.45;
              if (other.asimtomatik + other.kritis === 0 && t.chance(routeProb)) {
                newImports.push({ regionId: other.id, pathogenId: pat.id });
              }
            }
          }
        }
        r.statusColor = computeStatusColor(r);
      }

      for (const imp of newImports) {
        const dst = byId(S.regions, imp.regionId);
        if (dst && dst.sehat > 0 && dst.asimtomatik + dst.kritis === 0) {
          seedOutbreak(S, dst.id, imp.pathogenId, Math.min(dst.sehat, 6), t);
        }
      }

      const outbreakRegions = S.regions.filter((r) => r.statusColor === 'mewabah' || r.statusColor === 'kritis').length;
      const watchRegions = S.regions.filter((r) => r.statusColor === 'waspada').length;
      const prolongedLockdownPanic = S.regions.reduce(
        (sum, r) => sum + (r.lockdown ? Math.min(4, (r.lockdownDays || 0) * 0.35) : 0), 0,
      );
      const panicRise = outbreakRegions * 2.1 + watchRegions * 0.5 + (totalDeaths > 0 ? Math.min(5, totalDeaths * 0.4) : 0) + lockdownCount * 1.5 + prolongedLockdownPanic + (S.hoaxActive ? 2.5 : 0);
      const panicCalm = S.regions.filter((r) => r.educatedDays > 0).length * 2.5 + S.regions.filter((r) => r.stimulusDays > 0).length * 1.2 + (outbreakRegions === 0 ? 3.5 : 0);
      S.panic = clamp(Number((S.panic + panicRise - panicCalm).toFixed(1)), 0, 100);
      S.alivePopRatio = aliveRatio(S);

      checkEradications(S);
      S.history.push({
        day: S.day,
        infected: totalInfected(S),
        immune: totalImmune(S),
        panic: S.panic,
        cash: S.cash,
      });
      if (S.history.length > 90) S.history.shift();

      if (S.panic >= 100) S.lossReason = 'panic';
      else if (S.alivePopRatio < 0.35) S.lossReason = 'alive';
      else if (S.cash < 0) S.lossReason = 'cash';

      S.dayIndex = S.day - 1;
      S.crisisPressure = crisisPressure(S);
      pruneOps(S);
      S.events.push({ kind: 'day', day: S.day, newCases: totalNewCases, deaths: totalDeaths, dailyNet });
    },

    status(S) {
      if (S.lossReason || S.panic >= 100 || S.alivePopRatio < 0.35 || S.cash < 0) return 'lost';
      if (!S.endlessMode && S.day > S.targetDays) return 'won';
      if (!S.endlessMode && S.phaseTier >= 2 && S.activePathogens.length === 0 && S.eradicated.length >= 2) return 'won';
      return 'playing';
    },

    phase(S) {
      return S.phaseTier === 1 ? 'tahap-1-dasar' : S.phaseTier === 2 ? 'tahap-2-mutasi' : 'tahap-3-hibrida';
    },

    progress(S) {
      if (this.status(S) === 'won') return 1;
      if (this.status(S) === 'lost') return 0;
      // Distance to the win: time on the line, but public panic above the safe band erodes
      // the position fast. Ignoring a panicking public is a losing line, not a safe wait.
      const time = Math.min(1, S.day / Math.max(1, S.targetDays));
      const danger = clamp((S.panic - 55) / 45, 0, 1);
      const health = clamp((S.alivePopRatio - 0.35) / 0.65, 0, 1);
      const solvency = clamp(S.cash / 200, 0, 1);
      return clamp(0.60 * time + 0.22 * (1 - danger) + 0.12 * health + 0.06 * solvency, 0, 0.99);
    },

    tags(S, a) {
      const out = [];
      const sel = byId(S.regions, S.selectedId);
      const untestedHere = Boolean(sel && !sel.tested && sel.asimtomatik + sel.kritis > 0);
      if (a.id === 'aksi-rapid-test' && untestedHere) {
        out.push('K1:follow');
      } else if (a.id === 'tunggu' && untestedHere) {
        out.push('K1:violate');
      }

      if (sel?.pathogen && sel.tested) {
        const pat = byId(PATHOGEN_CATALOG, sel.pathogen);
        if (pat) {
          if (pat.weaknesses.includes(a.id)) out.push('K2:follow');
          else if (pat.immunities.includes(a.id)) out.push('K2:violate');

          if (pat.id === 'spora-klandestin') {
            if (a.id === 'aksi-dekontaminasi') out.push('K3:follow');
            else if (a.id === 'aksi-antivirus' && sel.sporeLevel > 0.25) out.push('K3:violate');
          }
          if (pat.id === 'virus-zoonosis') {
            if (a.id === 'aksi-icu' || a.id === 'aksi-antivirus') out.push('K4:follow');
            else if (a.id === 'aksi-lockdown' && sel.kritis > sel.icuCap) out.push('K4:violate');
          }
          if (pat.id === 'patogen-hibrida') {
            if (sel.lastActionUsed && sel.lastActionUsed === a.id) out.push('K5:violate');
            else if (a.id.startsWith('aksi-')) out.push('K5:follow');
          }
        }
      }
      if (a.id === 'aksi-lockdown' && (S.cash < 130 || S.panic >= 60)) out.push('K6:violate');
      else if ((a.id === 'aksi-edukasi' && S.panic >= 45) || (a.id === 'aksi-tutup-rute' && sel?.pathogen)) out.push('K6:follow');
      return [...new Set(out)];
    },

    env: {
      observe(S) {
        return {
          day: S.day,
          targetDays: S.targetDays,
          phaseTier: S.phaseTier,
          cash: Math.round(S.cash),
          panic: Number(S.panic.toFixed(1)),
          alivePopRatio: S.alivePopRatio,
          selectedId: S.selectedId,
          fieldTeamUsed: activeOpCount(S),
          fieldTeamMax: FIELD_TEAM_MAX,
          researchProgress: S.researchProgress || 0,
          researchUnlocked: Boolean(S.researchUnlocked),
          seasonalEvent: S.seasonalEvent ? { ...S.seasonalEvent } : null,
          calendar: calendarForDay(S.day),
          season: seasonForDay(S.day).id,
          dailyNet: S.dailyEconomy ? S.dailyEconomy.net : 0,
          regions: S.regions.map((r) => ({
            id: r.id,
            category: r.category,
            statusColor: r.statusColor,
            tested: r.tested,
            sehat: r.sehat,
            asimtomatik: r.tested ? r.asimtomatik : -1,
            kritis: r.kritis,
            imun: r.imun,
            pathogen: r.tested ? (r.pathogen || '') : '',
            lockdown: r.lockdown,
            maskLevel: r.maskLevel,
            waterLevel: r.waterLevel,
            foggingLevel: r.foggingLevel,
            deconLevel: r.deconLevel,
            screening: r.screening,
            antiviralDays: r.antiviralDays,
            icuCap: r.icuCap,
            lastActionUsed: r.lastActionUsed || '',
            cooldownDaysRemaining: Math.max(0, (r.cooldownUntilDay || 0) - S.day),
            lockdownDays: r.lockdownDays || 0,
          })),
        };
      },
      task({ difficulty }, random) {
        const tier = difficulty || 1;
        // Each task starts its first outbreak in a different region, so the opening
        // observation changes with the seed and a memorised opening cannot solve
        // every later task.
        const regionPool = ['nusantara', 'meko', 'indu', 'sava', 'kauk', 'osea'];
        const index = random ? Math.floor(random() * regionPool.length) : 0;
        return {
          targetDays: [18, 28, 38][tier - 1] ?? 18,
          startCash: [320, 260, 220][tier - 1] ?? 260,
          firstRegion: regionPool[Math.min(regionPool.length - 1, index)],
        };
      },
      setup(S, { spec }) {
        S.targetDays = spec.targetDays;
        S.cash = spec.startCash;
        S.campaign = false;
        if (spec.firstRegion && spec.firstRegion !== 'nusantara') {
          const src = S.regions.find((r) => r.pathogen);
          const dest = byId(S.regions, spec.firstRegion);
          if (src && dest && src !== dest) {
            const pathogen = src.pathogen;
            const cases = src.asimtomatik;
            src.pathogen = null;
            src.asimtomatik = 0;
            src.sehat = Math.min(src.popTotal, src.sehat + cases);
            src.statusColor = computeStatusColor(src);
            dest.sehat = Math.max(0, dest.sehat - cases);
            dest.asimtomatik += cases;
            dest.pathogen = pathogen;
            dest.statusColor = computeStatusColor(dest);
            const alert = S.alerts[0];
            if (alert) {
              alert.regionId = dest.id;
              alert.text = `Wabah awal ${byId(PATHOGEN_CATALOG, pathogen).name} terdeteksi di ${dest.name}!`;
            }
            if (S.schedule && S.schedule.secondRegion === dest.id) S.schedule.secondRegion = 'medi';
            S.alivePopRatio = aliveRatio(S);
            S.crisisPressure = crisisPressure(S);
          }
        }
      },
      verify(S) {
        const outcome = window.GAME_RULES.status(S);
        const eradicatedScore = S.eradicated.length * 40;
        const score = Math.round(S.day * 2 + S.alivePopRatio * 100 + eradicatedScore - S.panic * 0.5);
        return { success: outcome === 'won', outcome, score };
      },
      counterfactual(S) {
        const nextRegions = S.regions.map((r) => (r.tested ? r : { ...r, asimtomatik: r.asimtomatik + 2 }));
        return [
          { ...S, seed: (S.seed ^ 1) >>> 0 },
          { ...S, _rng: (S._rng ^ 1) >>> 0 },
          { ...S, regions: nextRegions },
        ];
      },
    },
  };
})();
