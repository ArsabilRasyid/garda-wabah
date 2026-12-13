// Pure deterministic simulation rules for Garda Wabah.
// No DOM, no Math.random, no Date: only S and tools.
(() => {
  const REGION_DEFS = [
    { id: 'amut', name: 'Metro Am. Utara', category: 'hub', x: 240, y: 270, pop: 360, px: 0, py: 0 },
    { id: 'atla', name: 'Metro Atlantik', category: 'metro', x: 600, y: 230, pop: 420, px: 1, py: 0 },
    { id: 'kauk', name: 'Kaukasus Raya', category: 'desa', x: 850, y: 245, pop: 220, px: 2, py: 0 },
    { id: 'timu', name: 'Megapolis Timur', category: 'metro', x: 1185, y: 255, pop: 560, px: 2, py: 1 },
    { id: 'medi', name: 'Koridor Mediterania', category: 'hub', x: 690, y: 345, pop: 310, px: 1, py: 1 },
    { id: 'indu', name: 'Lembah Indus', category: 'metro', x: 945, y: 375, pop: 520, px: 1, py: 2 },
    { id: 'meko', name: 'Delta Mekong', category: 'tropis', x: 1085, y: 390, pop: 340, px: 2, py: 2 },
    { id: 'amaz', name: 'Amazonia', category: 'tropis', x: 345, y: 495, pop: 240, px: 0, py: 1 },
    { id: 'sava', name: 'Savana Tengah', category: 'desa', x: 680, y: 505, pop: 280, px: 0, py: 2 },
    { id: 'sela', name: 'Hub Selat', category: 'hub', x: 1085, y: 515, pop: 290, px: 1, py: 3 },
    { id: 'nusantara', name: 'Nusantara Tropis', category: 'tropis', x: 1235, y: 565, pop: 380, px: 2, py: 3 },
    { id: 'osea', name: 'Oseania Selatan', category: 'hub', x: 1365, y: 635, pop: 180, px: 0, py: 3 },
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

  const ACTION_CATALOG = [
    {
      id: 'aksi-rapid-test', tab: 'medis', label: 'Posko Rapid Test', cost: 20,
      effective: 'Semua Wabah (Deteksi Kasus Senyap)',
      sideEffect: 'Mengungkap kasus asimtomatik tersembunyi (+2 kepanikan sesaat)',
      panicDelta: 2,
    },
    {
      id: 'aksi-icu', tab: 'medis', label: 'Tambah Ranjang ICU', cost: 40,
      effective: 'Virus Zoonosis & Kasus Kritis Tinggi',
      sideEffect: 'Menekan angka kematian kritis; tidak memutus penularan luar',
      panicDelta: -2,
    },
    {
      id: 'aksi-antivirus', tab: 'medis', label: 'Terapi Antivirus', cost: 45,
      effective: 'Virus Zoonosis, Flu Mutan, Patogen Hibrida',
      sideEffect: 'Tidak menghapus spora lingkungan secara permanen',
      panicDelta: -3,
    },
    {
      id: 'aksi-vaksin', tab: 'medis', label: 'Riset Vaksin Khusus', cost: 75,
      effective: 'Semua Tipe Wabah (Imunitas Wilayah)',
      sideEffect: 'Biaya kas besar; butuh pengamanan krisis sementara',
      panicDelta: -6,
    },
    {
      id: 'aksi-masker', tab: 'lingkungan', label: 'Distribusi Masker/APD', cost: 25,
      effective: 'Flu Mutan & Penularan Udara',
      sideEffect: 'Kebal/tidak efektif terhadap Kolera Hiper & Demam Vektor',
      panicDelta: -2,
    },
    {
      id: 'aksi-air', tab: 'lingkungan', label: 'Sterilisasi Air Bersih', cost: 35,
      effective: 'Kolera Hiper & Jalur Sanitasi',
      sideEffect: 'Tidak menahan penularan udara Flu Mutan',
      panicDelta: -2,
    },
    {
      id: 'aksi-fogging', tab: 'lingkungan', label: 'Fogging & Basmi Vektor', cost: 35,
      effective: 'Demam Vektor (Wilayah Tropis)',
      sideEffect: 'Kurang efektif pada Flu Mutan & Spora Klandestin',
      panicDelta: -1,
    },
    {
      id: 'aksi-dekontaminasi', tab: 'lingkungan', label: 'Dekontaminasi Total', cost: 50,
      effective: 'Spora Klandestin & Kolera Hiper',
      sideEffect: 'Menimbulkan stres ringan (+3 kepanikan) selama sterilisasi area',
      panicDelta: 3,
    },
    {
      id: 'aksi-screening', tab: 'transportasi', label: 'Screening Perbatasan', cost: 30,
      effective: 'Flu Mutan & Hub Bandara/Pelabuhan',
      sideEffect: 'Memperlambat arus transit antarwilayah',
      panicDelta: -1,
    },
    {
      id: 'aksi-tutup-rute', tab: 'transportasi', label: 'Tutup Rute Spesifik', cost: 30,
      effective: 'Memutus jalur udara/laut/darat terinfeksi',
      sideEffect: 'Mengurangi pemasukan transit (-4 kas/hari per rute ditutup)',
      panicDelta: 2,
    },
    {
      id: 'aksi-lockdown', tab: 'transportasi', label: 'Lockdown Wilayah', cost: 35,
      effective: 'Memutus seluruh transmisi masuk/keluar',
      sideEffect: 'Menurunkan kas harian (-18/hari) & menaikkan kepanikan (+7)',
      panicDelta: 7,
    },
    {
      id: 'aksi-edukasi', tab: 'sosial', label: 'Kampanye Edukasi Publik', cost: 30,
      effective: 'Melawan Gelombang Hoaks & Kepanikan',
      sideEffect: 'Menekan kepanikan (-12%) dan menaikkan kepatuhan warga',
      panicDelta: -12,
    },
    {
      id: 'aksi-stimulus', tab: 'sosial', label: 'Stimulus Ekonomi', cost: 25,
      effective: 'Menjaga moral wilayah Lockdown & krisis kas',
      sideEffect: 'Menekan stres lockdown (-8 kepanikan) & menambah +35 kas',
      panicDelta: -8,
      cashReturn: 35,
    },
    {
      id: 'aksi-tim-cepat', tab: 'sosial', label: 'Tim Reaksi Cepat', cost: 40,
      effective: 'Penanggulangan darurat di wilayah kritis',
      sideEffect: 'Unit bergerak ke wilayah terpilih untuk menekan wabah & spora',
      panicDelta: -5,
    },
  ];

  const TABS = ['medis', 'lingkungan', 'transportasi', 'sosial'];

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
        pathogenCatalog: PATHOGEN_CATALOG.map(({ id, name, vector }) => ({ id, name, vector })),
        rulesSummary: { maskImmuneToCholera: true, sporeRecurrence: true, hybridAdaptation: true },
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
      for (const act of ACTION_CATALOG) {
        // The treasury cannot buy an operation it cannot afford: an unaffordable
        // button is never offered, so a careless commander waits instead of being
        // silently bankrupted by a purchase they were allowed to make.
        if (act.tab === S.activeTab && S.cash >= act.cost) {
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
        S.userActed = true;
        S.lastUserAction = a.id;
        S.cash -= actDef.cost;
        if (actDef.cashReturn) S.cash += actDef.cashReturn;
        S.panic = clamp(S.panic + (actDef.panicDelta || 0), 0, 100);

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
          sel.tested = true;
          if (!S.tutorialSkipped && S.tutorialStep === 2) S.tutorialStep = 3;
          if (sel.asimtomatik > 0) {
            const earlyTreat = Math.round(sel.asimtomatik * 0.2);
            sel.asimtomatik -= earlyTreat;
            sel.imun += earlyTreat;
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
          sel.lockdown = !sel.lockdown;
          if (!S.tutorialSkipped && S.tutorialStep === 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-edukasi') {
          sel.educatedDays = 5;
          if (S.hoaxActive) {
            S.hoaxActive = false;
            S.panic = clamp(S.panic - 8, 0, 100);
          }
          if (!S.tutorialSkipped && S.tutorialStep >= 3) S.tutorialStep = 4;
        } else if (a.id === 'aksi-stimulus') {
          sel.stimulusDays = 5;
          if (S.budgetCrisis) S.budgetCrisis = false;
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

      const healthyRegions = S.regions.filter((r) => r.statusColor === 'aman' || r.statusColor === 'waspada').length;
      const lockdownCount = S.regions.filter((r) => r.lockdown).length;
      const closedRouteCount = S.routes.filter((r) => r.closed).length;
      const stimulusCount = S.regions.filter((r) => r.stimulusDays > 0).length;
      const baseIncome = S.budgetCrisis ? 16 : 26;
      const dailyNet = baseIncome + healthyRegions * 2 + stimulusCount * 5 - lockdownCount * 18 - closedRouteCount * 4;
      // The daily deficit can drain the treasury but never bankrupts it in one unseen tick;
      // a fatal shortage always comes from an operation the player just chose, after a warning.
      S.cash = Math.max(1, S.cash + dailyNet);

      const newImports = [];
      let totalNewCases = 0;
      let totalDeaths = 0;
      for (const r of S.regions) {
        if (r.educatedDays > 0) r.educatedDays -= 1;
        if (r.stimulusDays > 0) r.stimulusDays -= 1;
        if (r.antiviralDays > 0) r.antiviralDays -= 1;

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
      const panicRise = outbreakRegions * 2.1 + watchRegions * 0.5 + (totalDeaths > 0 ? Math.min(5, totalDeaths * 0.4) : 0) + lockdownCount * 1.5 + (S.hoaxActive ? 2.5 : 0);
      const panicCalm = S.regions.filter((r) => r.educatedDays > 0).length * 2.5 + (outbreakRegions === 0 ? 3.5 : 0);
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
      S.events.push({ kind: 'day', day: S.day, newCases: totalNewCases, deaths: totalDeaths });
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
