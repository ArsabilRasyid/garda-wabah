// Garda Wabah — rombak total tampilan: Globe 3D interaktif (Three.js WebGL, lokal)
// dengan satu lapisan HUD 2D Canvas transparan di atasnya. Tanpa kotak HTML/CSS:
// index.html hanya memuat dua <canvas>, style.css hanya 3 baris, dan seluruh
// antarmuka (kokpit, label, menu aksi, kartu edukasi, panduan, layar akhir)
// digambar di kanvas HUD. Logika simulasi & kontrak window.__GA__ tidak berubah
// dan tetap dipakai dari rules.js + ga-kernel.js.
(async function () {
  const t = await window.GAI18n;
  const K = window.GAKernel(window.GAME_RULES);
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const SFX = window.GASFX;
  const SEED = Number(params.get('seed')) || 1;

  const glCanvas = document.getElementById('world');
  const hudCanvas = document.getElementById('hud');
  const g = hudCanvas.getContext('2d');

  // Canvas positioning happens in JS so the stylesheet can stay at 3 lines.
  for (const [cv, z] of [[glCanvas, 0], [hudCanvas, 10]]) {
    Object.assign(cv.style, {
      position: 'fixed', inset: '0', display: 'block', zIndex: String(z),
      touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none',
    });
  }
  hudCanvas.style.cursor = 'grab';

  const COLORS = { aman: '#22C55E', waspada: '#FACC15', mewabah: '#F97316', kritis: '#EF4444' };
  const COLORS3 = { aman: 0x22c55e, waspada: 0xfacc15, mewabah: 0xf97316, kritis: 0xef4444 };
  const ROUTE_COLORS = { udara: 0x38bdf8, laut: 0x22c55e, darat: 0xfacc15 };
  // One game day per tick. Kept deliberately slow so a commander can read
  // the guide/cards and react between days; auto-held while reading (below).
  const SPEED_MS = { pause: 0, '1x': 9000, '2x': 4000, '3x': 1800 };
  const R = 2;

  // Real-world anchors for the six fictional pathogens (preserved from the
  // previous build): cause, transmission mechanism, and why the cure works.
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
  const TARGETED_ACTIONS = new Set(['aksi-masker', 'aksi-air', 'aksi-fogging', 'aksi-dekontaminasi', 'aksi-screening', 'aksi-icu', 'aksi-antivirus', 'aksi-vaksin', 'aksi-tim-cepat']);
  const HEAL_ACTIONS = new Set(['aksi-icu', 'aksi-antivirus', 'aksi-vaksin', 'aksi-tim-cepat']);

  // --- Deterministic pseudo-random for procedural art (view layer only) ---
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  // Shrink a single line with an ellipsis so text can never spill past its card.
  function fitText(str, maxW, font) {
    g.font = font;
    const s = String(str);
    if (g.measureText(s).width <= maxW) return s;
    let lo = 0; let hi = s.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (g.measureText(`${s.slice(0, mid)}…`).width <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return `${s.slice(0, lo)}…`;
  }
  const pathogenById = (id) => window.GAME_RULES.PATHOGEN_CATALOG.find((p) => p.id === id);
  const actionLabel = (id) => window.GAME_RULES.ACTION_CATALOG.find((a) => a.id === id)?.label || id;

  // =====================================================================
  // THREE.JS SCENE — ruang angkasa, bintang, globe hologram, atmosfer
  // =====================================================================
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02050c);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
  let camZoom = 7.6;
  let targetZoom = 7.6;
  camera.position.set(0, 0.4, camZoom);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0x8fa3bf, 0.55));
  const sun = new THREE.DirectionalLight(0xd6ecff, 0.8);
  sun.position.set(6, 3, 5);
  scene.add(sun);
  const rim = new THREE.PointLight(0x2288ff, 0.9, 40);
  rim.position.set(-7, -3, -4);
  scene.add(rim);

  // Starfield
  {
    const rand = mulberry32(20261213);
    const count = 1600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const v = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
        .normalize().multiplyScalar(28 + rand() * 70);
      pos.set([v.x, v.y, v.z], i * 3);
      c.setHSL(0.55 + rand() * 0.12, rand() * 0.5, 0.55 + rand() * 0.4);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.22, vertexColors: true, sizeAttenuation: true,
      transparent: true, opacity: 0.9, depthWrite: false,
    }));
    scene.add(stars);
  }

  const globeGroup = new THREE.Group();
  scene.add(globeGroup);

  // Procedural holographic earth texture drawn on an offscreen canvas.
  function makeEarthTexture() {
    const W = 2048; const H = 1024;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const rand = mulberry32(777);
    const grad = c.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#030b16');
    grad.addColorStop(0.5, '#062033');
    grad.addColorStop(1, '#030b16');
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);
    // Ocean sparkle noise
    c.fillStyle = 'rgba(56,189,248,0.05)';
    for (let i = 0; i < 2600; i += 1) {
      c.beginPath();
      c.arc(rand() * W, rand() * H, rand() * 1.8 + 0.4, 0, Math.PI * 2);
      c.fill();
    }
    const ll2xy = (lon, lat) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
    // Continental silhouettes: clustered overlapping discs per landmass.
    const continents = [
      // lon, lat, spreadX(deg), spreadY(deg), blobs, baseRadius(px)
      [-102, 47, 34, 16, 150, 30], [-84, 66, 20, 8, 70, 20], [-62, -14, 16, 20, 120, 26],
      [-72, -38, 8, 12, 50, 16], [18, 52, 24, 11, 110, 22], [22, 6, 24, 24, 170, 28],
      [92, 38, 48, 18, 230, 30], [78, 60, 34, 10, 110, 22], [112, -2, 24, 9, 90, 17],
      [134, -25, 18, 11, 90, 22], [47, -19, 7, 9, 36, 14], [138, 38, 9, 8, 44, 13],
    ];
    for (const [lon, lat, sx, sy, n, br] of continents) {
      const [cx, cy] = ll2xy(lon, lat);
      for (let i = 0; i < n; i += 1) {
        const gx = (rand() + rand() - 1) * sx * (W / 360);
        const gy = (rand() + rand() - 1) * sy * (H / 180);
        const fall = 1 - Math.min(1, Math.hypot(gx / (sx * W / 360), gy / (sy * H / 180)));
        const r = br * (0.35 + rand() * 0.65) * (0.45 + fall * 0.75);
        c.fillStyle = rand() < 0.5 ? 'rgba(14,92,108,0.96)' : 'rgba(9,66,88,0.96)';
        c.beginPath();
        c.arc(cx + gx, cy + gy, r, 0, Math.PI * 2);
        c.fill();
      }
      // Inner lighter core for a holographic relief feel
      c.fillStyle = 'rgba(52,168,182,0.30)';
      c.beginPath();
      c.ellipse(cx, cy, sx * (W / 360) * 0.55, sy * (H / 180) * 0.55, 0, 0, Math.PI * 2);
      c.fill();
      // Dot-matrix texture over land
      c.fillStyle = 'rgba(125,230,250,0.28)';
      for (let i = 0; i < n * 1.6; i += 1) {
        const gx = (rand() + rand() - 1) * sx * (W / 360) * 0.85;
        const gy = (rand() + rand() - 1) * sy * (H / 180) * 0.85;
        c.beginPath();
        c.arc(cx + gx, cy + gy, 1.6, 0, Math.PI * 2);
        c.fill();
      }
    }
    // City lights: soft warm clusters hugging the landmasses (subtle, never noisy).
    for (const [lon, lat, sx, sy] of continents) {
      const [cx, cy] = ll2xy(lon, lat);
      const lights = Math.round(sx * sy * 0.9);
      for (let i = 0; i < lights; i += 1) {
        const gx = (((rand() + rand() + rand()) / 3) - 0.5) * 2 * sx * (W / 360) * 0.8;
        const gy = (((rand() + rand() + rand()) / 3) - 0.5) * 2 * sy * (H / 180) * 0.8;
        const alpha = 0.10 + rand() * 0.22;
        c.fillStyle = `rgba(255,206,120,${alpha.toFixed(2)})`;
        c.beginPath();
        c.arc(cx + gx, cy + gy, 0.8 + rand() * 1.5, 0, Math.PI * 2);
        c.fill();
      }
    }
    // Coast glow strokes
    c.strokeStyle = 'rgba(34,211,238,0.25)';
    c.lineWidth = 2;
    for (const [lon, lat, sx, sy] of continents) {
      const [cx, cy] = ll2xy(lon, lat);
      c.beginPath();
      c.ellipse(cx, cy, sx * (W / 360) * 0.72, sy * (H / 180) * 0.72, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Graticule (lat/lon grid) + brighter equator
    c.lineWidth = 1;
    for (let lon = -180; lon <= 180; lon += 15) {
      const [x] = ll2xy(lon, 0);
      c.strokeStyle = lon === 0 ? 'rgba(103,232,249,0.30)' : 'rgba(103,232,249,0.11)';
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      const [, y] = ll2xy(0, lat);
      c.strokeStyle = lat === 0 ? 'rgba(103,232,249,0.30)' : 'rgba(103,232,249,0.11)';
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    }
    // Polar caps
    const cap = c.createLinearGradient(0, 0, 0, 90);
    cap.addColorStop(0, 'rgba(186,230,253,0.55)');
    cap.addColorStop(1, 'rgba(186,230,253,0)');
    c.fillStyle = cap;
    c.fillRect(0, 0, W, 90);
    const cap2 = c.createLinearGradient(0, H, 0, H - 90);
    cap2.addColorStop(0, 'rgba(186,230,253,0.5)');
    cap2.addColorStop(1, 'rgba(186,230,253,0)');
    c.fillStyle = cap2;
    c.fillRect(0, H - 90, W, 90);
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(R, 72, 48),
    new THREE.MeshPhongMaterial({
      map: makeEarthTexture(), emissive: 0x06222f, emissiveIntensity: 0.38,
      shininess: 7, specular: 0x0a1c28,
    }),
  );
  globeGroup.add(earth);

  // Faint holographic lat/long cage just above the surface.
  const graticule = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.005, 36, 24),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.05, depthWrite: false,
    }),
  );
  globeGroup.add(graticule);

  // Fresnel atmosphere halo (backside additive shell), kept tight so the
  // surface effects below never poke past the glow.
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.16, 64, 48),
    new THREE.ShaderMaterial({
      uniforms: { glowColor: { value: new THREE.Color(0x2f9dff) } },
      vertexShader: 'varying vec3 vNormal; void main(){ vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 glowColor; varying vec3 vNormal; void main(){ float intensity = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.5); gl_FragColor = vec4(glowColor, 1.0) * intensity; }',
      side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }),
  );
  globeGroup.add(atmosphere);

  // --- Surveillance orbit rings + cosmic dust (space dressing) ---
  // Two hair-thin orbit lines circle the planet with a tiny satellite bead
  // each; they spin slowly in opposite directions, independent of the globe.
  const orbitSpinners = [];
  function makeOrbitRing(radius, tiltX, tiltY, color, speed) {
    const tilt = new THREE.Group();
    tilt.rotation.set(tiltX, tiltY, 0);
    const spin = new THREE.Group();
    tilt.add(spin);
    const pts = new THREE.EllipseCurve(0, 0, radius, radius).getPoints(160)
      .map((p) => new THREE.Vector3(p.x, p.y, 0));
    const ringGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const ring = new THREE.LineLoop(ringGeo, new THREE.LineBasicMaterial({
      color, transparent: true, opacity: 0.32, depthWrite: false,
    }));
    spin.add(ring);
    const sat = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xa5f3fc }),
    );
    sat.position.set(radius, 0, 0);
    spin.add(sat);
    const satTail = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.7 }),
    );
    satTail.position.set(-radius, 0, 0);
    spin.add(satTail);
    scene.add(tilt);
    orbitSpinners.push({ spin, speed });
    return tilt;
  }
  makeOrbitRing(R * 1.38, 0.42, 0.3, 0x38bdf8, 0.11);
  makeOrbitRing(R * 1.58, -0.3, 0.85, 0x22d3ee, -0.07);

  // Cosmic dust: a nearer, softer particle shell for parallax depth.
  const cosmicDust = (() => {
    const rand = mulberry32(424242);
    const count = 420;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const v = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
        .normalize().multiplyScalar(R * 2.2 + rand() * R * 5.5);
      pos.set([v.x, v.y, v.z], i * 3);
      c.setHSL(0.52 + rand() * 0.14, rand() * 0.35, 0.55 + rand() * 0.3);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.055, vertexColors: true, sizeAttenuation: true,
      transparent: true, opacity: 0.5, depthWrite: false,
    }));
    scene.add(dust);
    return dust;
  })();

  // Shared biohazard glyph texture for outbreak icons (regions + vehicles).
  const bioTexture = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    c.font = '96px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.fillText('☣', 64, 70);
    return new THREE.CanvasTexture(cv);
  })();
  function makeBioSprite(scale = 0.14, color = 0xef4444) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: bioTexture, color, transparent: true, depthWrite: false,
    }));
    sprite.scale.set(scale, scale, 1);
    sprite.visible = false;
    return sprite;
  }

  // --- Regions: lat/lon spread wide across the sphere (no label stacking) ---
  // Atlantik was pushed north-west and Mediterania south-east, and Selat
  // north-west of Nusantara, so neighbouring anchors sit ~20-30 degrees
  // apart instead of stacking on the limb.
  const REGION_LL = {
    amut: [42, -102], amaz: [-12, -62], atla: [55, -10], medi: [35, 24],
    sava: [-6, 20], kauk: [47, 48], indu: [26, 72], timu: [36, 124],
    meko: [20, 109], sela: [3, 99], nusantara: [-9, 125], osea: [-28, 152],
  };
  function latLonToVec3(lat, lon, radius) {
    const phi = ((90 - lat) * Math.PI) / 180;
    const theta = ((lon + 180) * Math.PI) / 180;
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta),
    );
  }

  const regionObjs = new Map();
  const hitMeshes = [];
  const UP = new THREE.Vector3(0, 1, 0);
  const ZAX = new THREE.Vector3(0, 0, 1);
  for (const def of window.GAME_RULES.REGION_DEFS) {
    const [lat, lon] = REGION_LL[def.id];
    const normal = latLonToVec3(lat, lon, 1);
    const surface = normal.clone().multiplyScalar(R);
    const grp = new THREE.Group();
    grp.position.copy(surface);
    grp.quaternion.setFromUnitVectors(ZAX, normal);
    globeGroup.add(grp);

    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 20, 14),
      new THREE.MeshBasicMaterial({ color: COLORS3.aman }),
    );
    marker.position.set(0, 0, 0.07);
    grp.add(marker);

    // Flat footprint disc hugging the surface so each region reads as a
    // territory, not a floating dot.
    const baseMat = new THREE.MeshBasicMaterial({
      color: COLORS3.aman, transparent: true, opacity: 0.3, depthWrite: false,
    });
    const baseDisc = new THREE.Mesh(new THREE.CircleGeometry(0.095, 32), baseMat);
    baseDisc.position.set(0, 0, 0.012);
    grp.add(baseDisc);
    const markerCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    markerCore.position.set(0, 0, 0.104);
    grp.add(markerCore);
    // Biohazard icon hovering over confirmed outbreaks.
    const bioIcon = makeBioSprite(0.17, COLORS3.aman);
    bioIcon.position.set(0, 0, 0.26);
    grp.add(bioIcon);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hit.position.set(0, 0, 0.08);
    hit.userData.regionId = def.id;
    grp.add(hit);
    hitMeshes.push(hit);

    // Light pillar (height encodes severity, updated in sync/animate).
    const pillarMat = new THREE.MeshBasicMaterial({
      color: COLORS3.aman, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.045, 1, 14, 1, true), pillarMat);
    pillar.quaternion.setFromUnitVectors(UP, ZAX); // local +Y -> outward (+Z of grp)
    pillar.position.set(0, 0, 0.05);
    grp.add(pillar);

    // Sonar rings lying tangent to the surface.
    const ringMat = new THREE.MeshBasicMaterial({
      color: COLORS3.aman, transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.08, 48), ringMat);
    ring.position.set(0, 0, 0.035);
    grp.add(ring);

    const selRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.012, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.95 }),
    );
    selRing.position.set(0, 0, 0.06);
    selRing.visible = false;
    grp.add(selRing);

    // Persistent mask dome + lockdown barrier (toggled by state). Sized to hug
    // the sphere's curvature instead of ballooning past the atmosphere.
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x34d399, transparent: true, opacity: 0.18,
        wireframe: true, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    dome.quaternion.setFromUnitVectors(UP, ZAX);
    dome.position.set(0, 0, 0.01);
    dome.visible = false;
    grp.add(dome);

    const barrier = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.02, 10, 56),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85 }),
    );
    barrier.position.set(0, 0, 0.12);
    barrier.visible = false;
    grp.add(barrier);

    const rapidMark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.06),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    );
    rapidMark.position.set(0.14, 0.14, 0.32);
    rapidMark.visible = false;
    grp.add(rapidMark);

    // Seasonal weather, local to the region: slanted rain streaks falling
    // toward the surface (Musim Hujan), or amber dust drifting sideways
    // (Musim Kemarau). Visibility is synced from the calendar season.
    const rainSeeds = [];
    const rainPos = new Float32Array(26 * 2 * 3);
    for (let i = 0; i < 26; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * 0.27;
      rainSeeds.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, z: 0.05 + Math.random() * 0.28, sp: 0.22 + Math.random() * 0.18 });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
      color: 0x7dd3fc, transparent: true, opacity: 0.42, depthWrite: false,
    }));
    rainLines.visible = false;
    grp.add(rainLines);

    const dustSeeds = [];
    const dustPos = new Float32Array(36 * 3);
    for (let i = 0; i < 36; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * 0.3;
      dustSeeds.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, z: 0.04 + Math.random() * 0.09, ph: Math.random() * Math.PI * 2 });
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xfbbf24, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    dustPoints.visible = false;
    grp.add(dustPoints);

    regionObjs.set(def.id, {
      def, normal, surface, grp, marker, markerCore, bioIcon, baseDisc, baseMat, hit, pillar, pillarMat, ring, ringMat,
      selRing, dome, barrier, rapidMark,
      rainLines, rainGeo, rainSeeds, dustPoints, dustGeo, dustSeeds,
      pillarH: 0.2, pillarTargetH: 0.2, phase: Math.random() * Math.PI * 2,
    });
  }

  // --- Vehicles: real airplane & ship models riding the routes ---
  // Local axes for both models: +X forward, +Y up, +Z wingtip/hull span.
  function makeAirplane() {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshBasicMaterial({ color: 0xe8f4ff });
    const wingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const accentMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.05, 0.36, 12), bodyMat);
    fuselage.rotation.z = -Math.PI / 2;
    group.add(fuselage);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 12), bodyMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(0.25, 0, 0);
    group.add(nose);
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), wingMat);
    cockpit.scale.set(1.5, 0.6, 0.85);
    cockpit.position.set(0.13, 0.038, 0);
    group.add(cockpit);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.46), wingMat);
    wing.position.set(-0.02, -0.018, 0);
    group.add(wing);
    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.2), wingMat);
    tailWing.position.set(-0.18, 0.012, 0);
    group.add(tailWing);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.014), accentMat);
    fin.position.set(-0.175, 0.06, 0);
    group.add(fin);
    for (const side of [-1, 1]) {
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10), darkMat);
      engine.rotation.z = -Math.PI / 2;
      engine.position.set(0.03, -0.05, side * 0.14);
      group.add(engine);
    }
    const bio = makeBioSprite(0.16);
    bio.position.set(0, 0.16, 0);
    group.add(bio);
    group.scale.setScalar(0.8);
    return { group, bio };
  }

  function makeShip() {
    const group = new THREE.Group();
    const hullMat = new THREE.MeshBasicMaterial({ color: 0x8fa3b8 });
    const deckMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.15, 12), hullMat);
    bow.rotation.z = -Math.PI / 2;
    bow.scale.set(0.55, 1, 1);
    bow.position.set(0.235, 0, 0);
    group.add(bow);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.1), hullMat);
    group.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.016, 0.086), deckMat);
    deck.position.set(-0.01, 0.035, 0);
    group.add(deck);
    const containerColors = [0xef4444, 0x22c55e, 0xf59e0b, 0x38bdf8];
    [-0.09, -0.01, 0.07].forEach((cx, i) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.036, 0.072),
        new THREE.MeshBasicMaterial({ color: containerColors[i % containerColors.length] }),
      );
      box.position.set(cx, 0.06, 0);
      group.add(box);
    });
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.075, 0.072),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
    );
    bridge.position.set(-0.145, 0.075, 0);
    group.add(bridge);
    const bio = makeBioSprite(0.17);
    bio.position.set(0, 0.19, 0);
    group.add(bio);
    group.scale.setScalar(0.85);
    return { group, bio };
  }

  function makeTrail(color, size, opacity, count = 16) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      color, size, transparent: true, opacity, depthWrite: false,
    }));
    points.frustumCulled = false;
    return { points, geo, count };
  }

  // Orient a vehicle (local +X forward) along a heading while keeping its
  // belly toward the globe surface (radial up), with its span sideways.
  const _fwd = new THREE.Vector3();
  const _upv = new THREE.Vector3();
  const _span = new THREE.Vector3();
  const _up2 = new THREE.Vector3();
  const _basis = new THREE.Matrix4();
  function orientVehicle(obj, posOnGlobe, heading) {
    _upv.copy(posOnGlobe).normalize();
    _fwd.copy(heading).normalize();
    _span.crossVectors(_fwd, _upv);
    if (_span.lengthSq() < 1e-6) _span.set(1, 0, 0);
    _span.normalize();
    _up2.crossVectors(_span, _fwd).normalize();
    _basis.makeBasis(_fwd, _up2, _span);
    obj.quaternion.setFromRotationMatrix(_basis);
  }

  // --- Routes: QuadraticBezierCurve3 arcs carrying planes, ships, lights ---
  const routeObjs = [];
  const localPosOf = (id) => regionObjs.get(id).surface.clone().multiplyScalar(1.02);
  for (const def of window.GAME_RULES.ROUTE_DEFS) {
    const a = localPosOf(def.from);
    const b = localPosOf(def.to);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const ang = a.angleTo(b);
    mid.setLength(R * (1.16 + ang * 0.24));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const pts = curve.getPoints(56);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: ROUTE_COLORS[def.mode], transparent: true, opacity: 0.45 });
    const line = new THREE.Line(geo, mat);
    globeGroup.add(line);
    const particles = [];
    for (let k = 0; k < 2; k += 1) {
      const offset = k * 0.5 + (routeObjs.length % 7) * 0.11;
      if (def.mode === 'udara') {
        const plane = makeAirplane();
        globeGroup.add(plane.group);
        const trail = makeTrail(0xe0f2fe, 0.055, 0.45, 16);
        globeGroup.add(trail.points);
        particles.push({ mesh: plane.group, bio: plane.bio, kind: 'plane', trail, hist: [], offset });
      } else if (def.mode === 'laut') {
        const ship = makeShip();
        globeGroup.add(ship.group);
        const trail = makeTrail(0xbae6fd, 0.07, 0.4, 14);
        globeGroup.add(trail.points);
        particles.push({ mesh: ship.group, bio: ship.bio, kind: 'ship', trail, hist: [], offset });
      } else {
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 10, 8),
          new THREE.MeshBasicMaterial({ color: ROUTE_COLORS[def.mode], transparent: true, opacity: 0.9 }),
        );
        globeGroup.add(p);
        particles.push({ mesh: p, kind: 'light', offset });
      }
    }
    routeObjs.push({ def, curve, line, mat, particles });
  }

  // Face the opening outbreak (Nusantara) at boot.
  {
    const n = regionObjs.get('nusantara').normal.clone();
    const targetDir = new THREE.Vector3(0, 0.22, 1).normalize();
    globeGroup.quaternion.setFromUnitVectors(n, targetDir);
  }

  // =====================================================================
  // 3D ACTION EFFECTS (spawned in globe space, following the region)
  // =====================================================================
  const effects = [];
  function disposeObj(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }
    });
    obj.parent?.remove(obj);
  }
  function tangentRing(ro, color, inner = 0.3, outer = 0.35) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 56),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.position.set(0, 0, 0.06);
    ro.grp.add(m);
    return m;
  }
  function spawnEffect(actionId, regionId) {
    const ro = regionObjs.get(regionId);
    const S = K.S;
    if (!ro || !S) return;
    const now = performance.now();
    const fx = { actionId, regionId, start: now, dur: 1750, update: null, objects: [] };
    const track = (o) => { fx.objects.push(o); return o; };
    if (actionId === 'aksi-rapid-test') {
      const rings = [0, 1, 2].map((k) => track(tangentRing(ro, 0x22d3ee, 0.12, 0.15)));
      fx.update = (t) => rings.forEach((m, k) => {
        const lt = (t * 2.4 + k / 3) % 1;
        m.scale.setScalar(1 + lt * 1.9);
        m.material.opacity = 0.9 * (1 - lt) * (1 - t * 0.4);
      });
    } else if (actionId === 'aksi-masker') {
      const dome = track(new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.55, wireframe: true, depthWrite: false }),
      ));
      dome.quaternion.setFromUnitVectors(UP, ZAX);
      dome.position.set(0, 0, 0.02);
      ro.grp.add(dome);
      const ring = track(tangentRing(ro, 0x34d399, 0.14, 0.17));
      fx.update = (t) => {
        dome.scale.setScalar(1 + Math.sin(Math.min(1, t * 1.4) * Math.PI) * 0.15);
        dome.material.opacity = 0.55 * (1 - t * t);
        ring.scale.setScalar(1 + t * 1.0);
        ring.material.opacity = 0.8 * (1 - t);
      };
    } else if (actionId === 'aksi-air') {
      const rings = [0, 1, 2].map((k) => track(tangentRing(ro, 0x38bdf8, 0.1, 0.13)));
      // Elliptical ripple look: squash rings along local Y.
      rings.forEach((m) => { m.scale.y = 0.55; });
      fx.update = (t) => rings.forEach((m, k) => {
        const lt = (t * 2.2 + k / 3) % 1;
        const s = 1 + lt * 1.8;
        m.scale.set(s, 0.55 * s, 1);
        m.material.opacity = 0.85 * (1 - lt);
      });
    } else if (actionId === 'aksi-fogging') {
      const rand = mulberry32((now | 0) ^ 0x9e37);
      const n = 42;
      const positions = new Float32Array(n * 3);
      const seeds = [];
      for (let i = 0; i < n; i += 1) {
        const a = rand() * Math.PI * 2;
        const rr = rand() * 0.22;
        positions.set([Math.cos(a) * rr, Math.sin(a) * rr, rand() * 0.1], i * 3);
        seeds.push({ a, rr, sp: 0.25 + rand() * 0.5, ph: rand() * Math.PI * 2 });
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const points = track(new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xdbeafe, size: 0.11, transparent: true, opacity: 0.85, depthWrite: false,
      })));
      points.position.set(0, 0, 0.08);
      ro.grp.add(points);
      fx.update = (t) => {
        const attr = geo.attributes.position;
        for (let i = 0; i < n; i += 1) {
          const s = seeds[i];
          const rise = t * s.sp;
          attr.setXYZ(i, Math.cos(s.a + t * 0.7) * (s.rr + t * 0.07), Math.sin(s.a + t * 0.7) * (s.rr + t * 0.07), 0.08 + rise * 0.55 + Math.sin(t * 6 + s.ph) * 0.015);
        }
        attr.needsUpdate = true;
        points.material.opacity = 0.85 * (1 - t);
      };
    } else if (actionId === 'aksi-tim-cepat') {
      const fromId = window.GAME_RULES.ROUTE_DEFS.find((r) => r.to === regionId || r.from === regionId);
      const roRoute = routeObjs.find((r) => r.def === fromId);
      const drone = track(new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
      ));
      drone.scale.set(1.9, 0.65, 0.65);
      globeGroup.add(drone);
      const glow = track(new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }),
      ));
      globeGroup.add(glow);
      const reverse = fromId && fromId.to === regionId;
      fx.curve = roRoute ? roRoute.curve : null;
      fx.update = (t) => {
        if (!fx.curve) return;
        const u = reverse ? 1 - t : t;
        const p = fx.curve.getPoint(clamp(u, 0, 1));
        drone.position.copy(p).multiplyScalar(1.03);
        drone.rotation.z += 0.12;
        drone.rotation.y += 0.06;
        glow.position.copy(drone.position);
        glow.material.opacity = 0.4 * Math.sin(Math.min(1, t) * Math.PI);
        drone.material.color.setHex(t > 0.85 ? 0x86efac : 0x67e8f9);
      };
    } else if (actionId === 'aksi-lockdown' || actionId === 'aksi-tutup-rute') {
      const tor = track(new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.03, 10, 56),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.95 }),
      ));
      tor.position.set(0, 0, 0.1);
      ro.grp.add(tor);
      const ring = track(tangentRing(ro, 0xef4444, 0.16, 0.19));
      fx.update = (t) => {
        tor.scale.setScalar(1 + Math.sin(t * Math.PI * 3) * 0.08);
        tor.material.opacity = 0.95 * (1 - t * 0.35);
        ring.scale.setScalar(1 + t * 1.2);
        ring.material.opacity = 0.8 * (1 - t);
      };
    } else if (HEAL_ACTIONS.has(actionId)) {
      const glow = track(new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 24, 16),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      ));
      glow.position.set(0, 0, 0.14);
      ro.grp.add(glow);
      const beam = track(new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.08, 1, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      ));
      beam.quaternion.setFromUnitVectors(UP, ZAX);
      beam.position.set(0, 0, 0.32);
      beam.scale.set(1, 1, 1);
      ro.grp.add(beam);
      fx.update = (t) => {
        glow.scale.setScalar(1 + t * 0.9);
        glow.material.opacity = 0.55 * (1 - t);
        beam.material.opacity = 0.6 * (1 - t);
        beam.scale.y = 1 + t * 0.4;
        beam.position.z = 0.32 + t * 0.12;
      };
    } else if (actionId === 'aksi-dekontaminasi') {
      const sq = track(new THREE.Mesh(
        new THREE.OctahedronGeometry(0.2),
        new THREE.MeshBasicMaterial({ color: 0xf97316, wireframe: true, transparent: true, opacity: 0.85 }),
      ));
      sq.position.set(0, 0, 0.2);
      ro.grp.add(sq);
      const ring = track(tangentRing(ro, 0xf97316, 0.12, 0.15));
      fx.update = (t) => {
        sq.rotation.z = t * 2.2;
        sq.rotation.x = t * 1.1;
        sq.material.opacity = 0.85 * (1 - t);
        ring.scale.setScalar(1 + t * 1.3);
        ring.material.opacity = 0.8 * (1 - t);
      };
    } else {
      const color = actionId === 'aksi-edukasi' ? 0xfacc15 : 0x38bdf8;
      const ring = track(tangentRing(ro, color, 0.12, 0.15));
      fx.update = (t) => {
        ring.scale.setScalar(1 + t * 1.5);
        ring.material.opacity = 0.9 * (1 - t);
      };
    }
    effects.push(fx);
  }
  function updateEffects(now) {
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      const fx = effects[i];
      const t = (now - fx.start) / fx.dur;
      if (t >= 1) {
        fx.objects.forEach(disposeObj);
        effects.splice(i, 1);
        continue;
      }
      fx.update?.(clamp(t, 0, 1));
    }
  }

  // Local weather from the calendar season (+ episodic extreme rain).
  function weatherForRegion(S, r) {
    const seasonId = window.GAME_RULES.seasonForDay(S.day).id;
    const extremeRain = S.seasonalEvent?.id === 'musim-hujan' && S.day <= S.seasonalEvent.untilDay;
    if ((seasonId === 'hujan' && (r.category === 'tropis' || r.category === 'hub')) || (extremeRain && r.category !== 'desa')) {
      return { kind: 'rain', icon: '🌧', label: extremeRain ? 'Hujan ekstrem' : 'Musim hujan' };
    }
    if (seasonId === 'kemarau' && (r.category === 'tropis' || r.category === 'desa')) {
      return { kind: 'dust', icon: '💨', label: 'Kering berdebu' };
    }
    if (seasonId === 'kemarau' && r.category === 'metro') return { kind: 'hot', icon: '☀', label: 'Panas kering' };
    if (seasonId === 'hujan') return { kind: 'cloud', icon: '🌦', label: 'Lembap' };
    return { kind: 'clear', icon: '', label: 'Kering' };
  }

  // Sync 3D visuals (colors / pillar targets / persistent defences) with rules state.
  function severityOf(r) {
    const active = r.kritis + (r.tested ? r.asimtomatik : r.asimtomatik * 0.45);
    return clamp(active / Math.max(1, r.popTotal), 0, 1);
  }
  function syncVisuals() {
    const S = K.S;
    if (!S) return;
    const rById = new Map(S.regions.map((r) => [r.id, r]));
    for (const [id, ro] of regionObjs) {
      const r = rById.get(id);
      if (!r) continue;
      const col = COLORS3[r.statusColor] || COLORS3.aman;
      ro.marker.material.color.setHex(col);
      ro.pillarMat.color.setHex(col);
      ro.ringMat.color.setHex(col);
      ro.baseMat.color.setHex(col);
      const wtr = weatherForRegion(S, r);
      ro.rainLines.visible = wtr.kind === 'rain';
      ro.dustPoints.visible = wtr.kind === 'dust';
      const sev = severityOf(r);
      // Pillars stay inside the atmosphere shell (thickness ~0.32 above R=2).
      ro.pillarTargetH = 0.12 + sev * 0.26 + (r.statusColor === 'kritis' ? 0.05 : r.statusColor === 'mewabah' ? 0.03 : 0);
      ro.dome.visible = r.maskLevel > 0;
      ro.barrier.visible = Boolean(r.lockdown);
      ro.bioIcon.visible = Boolean(r.pathogen && (r.tested || r.kritis >= 7));
      ro.bioIcon.material.color.setHex(col);
      ro.rapidMark.visible = S.rapidTeamRegion === id;
      ro.selRing.visible = uiSelectedId === id;
    }
    for (const ro2 of routeObjs) {
      const ra = rById.get(ro2.def.from);
      const rb = rById.get(ro2.def.to);
      const active = ra && rb && (severityOf(ra) > 0.01 || severityOf(rb) > 0.01) && !ra.lockdown && !rb.lockdown;
      ro2.active = Boolean(active);
      ro2.mat.color.setHex(ro2.def.closed ? 0x475569 : ROUTE_COLORS[ro2.def.mode]);
      ro2.mat.opacity = ro2.def.closed ? 0.16 : active ? 0.8 : 0.38;
      const pcol = ro2.def.closed ? 0x64748b : active && ((ra?.kritis || 0) + (rb?.kritis || 0) > 10) ? 0xef4444 : ROUTE_COLORS[ro2.def.mode];
      ro2.infectedRoute = Boolean(active && ((ra?.kritis || 0) + (rb?.kritis || 0) > 8));
      ro2.particles.forEach((p) => {
        if (p.kind === 'light') p.mesh.material.color.setHex(pcol);
        if (p.bio) p.bio.material.color.setHex(0xef4444);
      });
    }
  }

  // =====================================================================
  // VIEW STATE
  // =====================================================================
  let flow = 'ready'; // ready | playing | ended
  let simSpeed = '1x';
  let uiSelectedId = null; // null = action menu hidden
  let eduPathogenId = null;
  let guideOpen = false;
  let guideIndex = 0;
  let feedback = null; // {tone, text, until}
  let alertState = null; // {text, until}
  let booting = true;
  let internalReset = false;
  let lastTickAt = 0;
  let lastPhaseTier = null;
  let shakeUntil = 0;
  let dispCash = 260;
  let dispPanic = 14;
  const seenPathogens = new Set();
  // Pause command queue: at most ONE queued order per region while paused.
  // Orders are re-validated through the rules when the clock resumes.
  const pausedQueue = new Map();
  let lastQueueFlushAt = 0;
  let lastMenuRect = null; // refreshed every frame drawRegionMenu runs
  const actionStats = { right: 0, wrong: 0, rightByAction: {}, wrongByAction: {}, wrongExamples: [] };
  const actorLife = new Map();
  let actorRevision = 0;
  const SPEED_LABELS = [['pause', '❚❚'], ['1x', '1x'], ['2x', '2x'], ['3x', '3x']];

  function setFlow(next) {
    flow = next;
    document.documentElement.dataset.gaState = next;
  }
  function noteActorAction(action) {
    const id = action?.id || '';
    if (!id) return;
    actorRevision += 1;
    const touch = (regionId) => {
      if (!regionId) return;
      const prior = actorLife.get(regionId);
      actorLife.set(regionId, { action: id, revision: Math.max(actorRevision, (prior?.revision || 0) + 1) });
    };
    if (id.startsWith('pilih-')) touch(action?.at || id.slice(6));
    else if (id === 'tunggu') for (const r of K.S?.regions || []) touch(r.id);
    else touch(K.S?.selectedId || K.S?.regions?.[0]?.id);
  }
  function showFeedback(tone, text) {
    feedback = { tone, text, until: performance.now() + 7000 };
  }
  function showEdu(pathogenId) {
    if (!pathogenById(pathogenId)) return;
    eduPathogenId = pathogenId;
    guideOpen = false;
  }
  function clearUiState() {
    uiSelectedId = null;
    eduPathogenId = null;
    guideOpen = false;
    feedback = null;
    alertState = null;
    seenPathogens.clear();
    pausedQueue.clear();
    effects.forEach((fx) => fx.objects.forEach(disposeObj));
    effects.length = 0;
    actionStats.right = 0; actionStats.wrong = 0;
    actionStats.rightByAction = {}; actionStats.wrongByAction = {}; actionStats.wrongExamples = [];
    actorLife.clear(); actorRevision = 0;
    lastPhaseTier = null;
    if (K.S) { lastPhaseTier = K.S.phaseTier; dispCash = K.S.cash; dispPanic = K.S.panic; }
  }
  function resetRun() {
    internalReset = true;
    try { K.api.reset(SEED); } finally { internalReset = false; }
    clearUiState();
    setFlow('playing');
    syncVisuals();
  }
  function doStep(id) {
    if (!K.api.step(id)) { SFX.play('denied'); return false; }
    return true;
  }
  function queueOrRunAction(actionId, regionId) {
    const S = K.S;
    if (!S) return;
    const regionName = S.regions.find((r) => r.id === regionId)?.name || regionId;
    const label = actionLabel(actionId);
    if (simSpeed === 'pause' && flow === 'playing' && K.api.status() === 'playing') {
      if (pausedQueue.has(regionId)) {
        SFX.play('denied');
        showFeedback('bad', `Sudah ada antrean di ${regionName}: ${actionLabel(pausedQueue.get(regionId))}. Maksimal 1 perintah per wilayah saat Pause — lepas ❚❚ untuk eksekusi.`);
        return;
      }
      pausedQueue.set(regionId, actionId);
      SFX.play('tap');
      showFeedback('info', `Diantre (Pause): ${label} → ${regionName}. Lepas ❚❚ untuk mengeksekusi.`);
      return;
    }
    doStep(actionId);
  }
  function flushPausedQueue(now) {
    if (simSpeed === 'pause' || !pausedQueue.size || flow !== 'playing') return;
    if (!K.S || K.api.status() !== 'playing') return;
    if (now - lastQueueFlushAt < 240) return;
    lastQueueFlushAt = now;
    const [regionId, actionId] = pausedQueue.entries().next().value;
    pausedQueue.delete(regionId);
    const reason = window.GAME_RULES.blockReason(K.S, actionId, regionId);
    if (reason) {
      SFX.play('denied');
      showFeedback('bad', `Antrean ${actionLabel(actionId)} batal: ${reason}`);
      return;
    }
    if (K.S.selectedId !== regionId) doStep(`pilih-${regionId}`);
    doStep(actionId);
  }
  function selectRegion(id, fromAgent = false) {
    uiSelectedId = id;
    faceRegionId = id;
    lastInteractAt = performance.now();
    if (K.S && K.S.selectedId !== id) {
      // Kernel step emits the 'step' event, whose handler also opens the menu.
      if (!K.api.step(`pilih-${id}`)) SFX.play('select');
    } else if (!fromAgent) {
      SFX.play('select');
    }
    syncVisuals();
  }

  // =====================================================================
  // KERNEL EVENTS -> 3D effects, feedback, education, sounds
  // =====================================================================
  K.on((ev, action) => {
    lastTickAt = performance.now();
    if (ev === 'reset') {
      clearUiState();
      if (!booting && !internalReset) setFlow('playing');
      syncVisuals();
      return;
    }
    if (ev === 'restore') {
      clearUiState();
      setFlow(K.api.status() === 'playing' ? 'playing' : 'ended');
      if (K.S) uiSelectedId = K.S.selectedId;
      syncVisuals();
      return;
    }
    if (ev !== 'step' || !K.S) return;
    if (flow === 'ready') setFlow('playing');
    noteActorAction(action);
    const actId = action?.id || '';
    const S = K.S;

    if (actId.startsWith('pilih-')) {
      uiSelectedId = S.selectedId;
      faceRegionId = S.selectedId;
    } else if (actId.startsWith('aksi-')) {
      if (!uiSelectedId) uiSelectedId = S.selectedId;
      spawnEffect(actId, S.selectedId);
      // Green healing pulse also fires when a region recovers to aman.
    }

    const mutated = lastPhaseTier !== null && S.phaseTier > lastPhaseTier;
    if (mutated) { lastPhaseTier = S.phaseTier; shakeUntil = performance.now() + 450; }
    else lastPhaseTier = S.phaseTier;

    let verdictSound = null;
    if (actId.startsWith('aksi-')) {
      const reg = S.regions.find((r) => r.id === S.selectedId);
      const pat = reg?.tested && reg.pathogen ? pathogenById(reg.pathogen) : null;
      const weakLabels = pat ? pat.weaknesses.map(actionLabel).join(' · ') : '';
      if (actId === 'aksi-rapid-test' && reg?.tested && reg.asimtomatik + reg.kritis > 0) {
        verdictSound = 'radar';
        const researchNote = S.researchUnlocked
          ? 'Riset patogen sudah 100% — Terapi Antivirus & Vaksin Khusus terbuka di tab Medis.'
          : `Sampel masuk riset patogen: ${S.researchProgress || 0}%. Capai 100% untuk membuka Antivirus & Vaksin Khusus.`;
        showFeedback('good', `Tersingkap! ${reg.asimtomatik} kasus tanpa gejala kini terlihat — cocokkan aksi dengan penularannya. ${researchNote}`);
      } else if (pat && pat.weaknesses.includes(actId)) {
        verdictSound = 'confirm';
        actionStats.right += 1;
        actionStats.rightByAction[actId] = (actionStats.rightByAction[actId] || 0) + 1;
        showFeedback('good', `Tepat sasaran. ${PATHOGEN_EDU[pat.id]?.cure || ''}`);
      } else if (pat && TARGETED_ACTIONS.has(actId)) {
        verdictSound = 'denied';
        actionStats.wrong += 1;
        actionStats.wrongByAction[actId] = (actionStats.wrongByAction[actId] || 0) + 1;
        if (!actionStats.wrongExamples.includes(actionLabel(actId))) actionStats.wrongExamples.push(actionLabel(actId));
        const immuneNote = pat.immunities.includes(actId)
          ? `${actionLabel(actId)} tidak mempan terhadap ${pat.name} — penularannya bukan lewat jalur itu.`
          : `${actionLabel(actId)} kurang tepat untuk ${pat.name}.`;
        showFeedback('bad', `${immuneNote} Gunakan ${weakLabels}.`);
      } else if (reg && reg.asimtomatik + reg.kritis === 0 && actId !== 'aksi-edukasi' && actId !== 'aksi-stimulus') {
        showFeedback('info', `Belum terkonfirmasi. ${reg.name} tampak aman — simpan kas untuk wilayah yang benar-benar terjangkit.`);
      } else if (!pat && reg && actId !== 'aksi-rapid-test') {
        showFeedback('info', `Patogen belum teridentifikasi. Jalankan Posko Rapid Test dulu agar tahu jalur penularannya.`);
      }
      if (actId === 'aksi-edukasi' && S.panic < 60 && pat) {
        // keep the verdict above; edukasi on a known pathogen at low panic is informational
      }
    }

    // Newly identified pathogen -> education card (3 parts).
    const fresh = S.regions.find((r) => r.tested && r.pathogen && !seenPathogens.has(r.pathogen));
    if (fresh) {
      for (const r of S.regions) if (r.tested && r.pathogen) seenPathogens.add(r.pathogen);
      showEdu(fresh.pathogen);
      verdictSound = verdictSound || 'siren';
    }

    const events = S.events || [];
    if (events.some((e) => e.kind === 'alert' || e.kind === 'eradicated') && S.alerts[0]) {
      alertState = { text: S.alerts[0].text, until: performance.now() + 6500 };
    } else if (mutated && S.alerts[0]) {
      alertState = { text: S.alerts[0].text, until: performance.now() + 6500 };
    }

    // New-rule events: research telemetry, wasted tests, prolonged lockdowns,
    // seasonal shifts, and any order the rules gate refused.
    let eventSound = null;
    const regionName = (id) => S.regions.find((r) => r.id === id)?.name || id || '';
    for (const e of events) {
      if (e.kind === 'research-gain') {
        eventSound = eventSound || 'telemetry';
      } else if (e.kind === 'research-unlock') {
        eventSound = eventSound || 'confirm';
        showFeedback('good', 'Riset patogen 100%! Terapi Antivirus & Vaksin Khusus kini terbuka di tab Medis (tetap kena kuota tim & cooldown).');
        const a = S.alerts.find((x) => x.kind === 'riset');
        if (a) alertState = { text: a.text, until: performance.now() + 6500 };
      } else if (e.kind === 'test-wasted') {
        verdictSound = 'denied';
        showFeedback('bad', `Posko Rapid Test di ${regionName(e.regionId)} terbuang: wilayah sehat, tidak ada sampel — 20M hangus tanpa riset. Kirim hanya ke wilayah terinfeksi.`);
      } else if (e.kind === 'lockdown-lift') {
        showFeedback('info', `Lockdown di ${regionName(e.regionId)} dibuka (gratis). Wilayah kembali menghasilkan kas.`);
      } else if (e.kind === 'lockdown-long') {
        eventSound = eventSound || 'alert';
        const a = S.alerts.find((x) => x.kind === 'lockdown');
        if (a) alertState = { text: a.text, until: performance.now() + 6500 };
      } else if (e.kind === 'seasonal') {
        eventSound = eventSound || 'seasonal';
        const a = S.alerts.find((x) => x.kind === 'musim' || x.kind === 'bantuan');
        if (a) alertState = { text: a.text, until: performance.now() + 6500 };
      } else if (e.kind === 'denied') {
        verdictSound = 'denied';
        showFeedback('bad', e.reason || 'Perintah ditolak.');
      }
    }

    if (verdictSound) SFX.play(verdictSound);
    else if (events.some((e) => e.kind === 'eradicated')) SFX.play('eradicate');
    else if (events.some((e) => e.kind === 'alert')) SFX.play('siren-far');
    else if (mutated) SFX.play('mutate');
    else if (eventSound) SFX.play(eventSound);
    else if (actId === 'tunggu' && S.day > 1) SFX.play('day');
    else if (actId.startsWith('pilih-')) SFX.play('select');
    else if (actId.startsWith('tab-')) SFX.play('tab');
    else if (actId.startsWith('aksi-')) {
      // Each order family carries its own sonar voice under the verdict.
      const def = window.GAME_RULES.ACTION_CATALOG.find((a) => a.id === actId);
      const sonar = { medis: 'sonar-medis', lingkungan: 'sonar-lingkungan', transportasi: 'sonar-transportasi', sosial: 'sonar-sosial' }[def?.tab];
      SFX.play(sonar || 'action');
    }

    const st = K.api.status();
    if (st === 'won') SFX.play('win');
    else if (st === 'lost') SFX.play('lose');
    if (st !== 'playing' && flow === 'playing') setFlow('ended');

    syncVisuals();
  });

  // =====================================================================
  // HUD CANVAS — drawing helpers & hit registry
  // =====================================================================
  let W = 0; let H = 0;
  const hitRects = [];
  const mouse = { x: -999, y: -999 };
  function rr(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.arcTo(x + w, y, x + w, y + h, rad);
    g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad);
    g.arcTo(x, y, x + w, y, rad);
    g.closePath();
  }
  function panel(x, y, w, h, border = 'rgba(34,211,238,0.75)', fill = 'rgba(6,16,28,0.88)') {
    rr(x, y, w, h, 12);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = border;
    g.lineWidth = 1.5;
    g.stroke();
  }
  function text(str, x, y, { font = '600 14px system-ui, sans-serif', color = '#E6F1FA', align = 'left' } = {}) {
    g.font = font;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(str, x, y);
  }
  function wrapLines(str, maxW, font) {
    g.font = font;
    const words = String(str).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    const flushWord = (word) => {
      // Hard-break a single over-long word so it can never cross the card edge.
      let rest = word;
      while (g.measureText(rest).width > maxW && rest.length > 1) {
        let cut = rest.length;
        while (cut > 1 && g.measureText(rest.slice(0, cut)).width > maxW) cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      return rest;
    };
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width > maxW && line) {
        lines.push(line);
        line = flushWord(word);
      } else if (g.measureText(test).width > maxW) {
        line = flushWord(word);
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  function clipRoundRect(x, y, w, h, r) {
    rr(x, y, w, h, r);
    g.clip();
  }
  function drawWrapped(str, x, y, maxW, { font = '400 14px system-ui, sans-serif', color = '#CBD5E1', lineH = 19 } = {}) {
    const lines = wrapLines(str, maxW, font);
    lines.forEach((ln, i) => text(ln, x, y + i * lineH, { font, color }));
    return y + lines.length * lineH;
  }
  const inRect = (px, py, r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  function hudButton(x, y, w, h, label, { run = null, active = false, disabled = false, font = '700 14px system-ui, sans-serif', align = 'center', color = '#E6F1FA', denyOnDisabled = true, onDisabled = null } = {}) {
    const rect = { x, y, w, h };
    const hover = !disabled && inRect(mouse.x, mouse.y, rect);
    rr(x, y, w, h, 9);
    g.fillStyle = disabled ? 'rgba(30,41,59,0.55)' : active ? '#155e75' : hover ? '#164e63' : 'rgba(15,32,51,0.92)';
    g.fill();
    g.strokeStyle = active ? '#22d3ee' : disabled ? 'rgba(100,116,139,0.5)' : 'rgba(56,130,170,0.8)';
    g.lineWidth = active ? 2 : 1.2;
    g.stroke();
    const tx = align === 'center' ? x + w / 2 : x + 12;
    text(label, tx, y + h / 2 + 1, { font, color: disabled ? '#64748B' : color, align });
    if (run || onDisabled) {
      hitRects.push({
        ...rect,
        run: () => {
          if (disabled) {
            if (onDisabled) onDisabled();
            else if (denyOnDisabled) SFX.play('denied');
            return;
          }
          run?.();
        },
      });
    }
    return hover;
  }
  function chip(x, y, w, h, label, value, valColor = '#E6F1FA', danger = false) {
    rr(x, y, w, h, 9);
    g.fillStyle = danger ? 'rgba(62,18,24,0.9)' : 'rgba(9,20,34,0.9)';
    g.fill();
    g.strokeStyle = danger ? '#ef4444' : 'rgba(56,130,170,0.7)';
    g.lineWidth = danger ? 1.8 : 1.2;
    g.stroke();
    let labSize = 11;
    let valSize = 16;
    const measureBoth = () => {
      g.font = `600 ${labSize}px system-ui, sans-serif`;
      const lw = g.measureText(label).width;
      g.font = `800 ${valSize}px system-ui, sans-serif`;
      return { lw, vw: g.measureText(value).width };
    };
    let { lw: labW, vw: valW } = measureBoth();
    while (labW + valW > w - 26 && (labSize > 8 || valSize > 10)) {
      labSize = Math.max(8, labSize - 0.5);
      valSize = Math.max(10, valSize - 0.5);
      ({ lw: labW, vw: valW } = measureBoth());
    }
    const labFont = `600 ${labSize}px system-ui, sans-serif`;
    const valFont = `800 ${valSize}px system-ui, sans-serif`;
    const fittedLabel = fitText(label, Math.max(20, w - 24 - valW), labFont);
    const fittedValue = fitText(value, Math.max(24, w - 24 - g.measureText(fittedLabel).width), valFont);
    text(fittedLabel, x + 12, y + h / 2, { font: labFont, color: '#8FA6BE' });
    text(fittedValue, x + w - 12, y + h / 2, { font: valFont, color: valColor, align: 'right' });
  }

  // --- Projections: 3D region positions -> 2D screen (labels follow globe) ---
  let lastProj = new Map();
  const _v = new THREE.Vector3();
  const _toCam = new THREE.Vector3();
  function computeProjections() {
    const map = new Map();
    globeGroup.updateMatrixWorld(true);
    for (const [id, ro] of regionObjs) {
      const world = ro.surface.clone().applyQuaternion(globeGroup.quaternion);
      _toCam.copy(camera.position).sub(world);
      const facing = world.clone().normalize().dot(_toCam.normalize());
      _v.copy(world).project(camera);
      const x = (_v.x * 0.5 + 0.5) * W;
      const y = (-_v.y * 0.5 + 0.5) * H;
      // Backface fade: labels dissolve smoothly as their region rotates
      // behind the limb instead of popping out at a hard threshold.
      const rawFade = clamp((facing - 0.02) / 0.28, 0, 1);
      const alpha = rawFade * rawFade * (3 - 2 * rawFade); // smoothstep
      map.set(id, {
        x, y, facing, alpha,
        visible: alpha > 0.18 && _v.z < 1 && x > -80 && x < W + 80 && y > -80 && y < H + 80,
      });
    }
    lastProj = map;
    return map;
  }

  function topBarH() {
    return W >= 1240 ? 78 : W >= 720 ? 124 : 152;
  }
  function fieldTeamUsed(S) {
    if (!S || !Array.isArray(S.fieldOps)) return 0;
    return S.fieldOps.filter((op) => op.untilDay === null || op.untilDay > S.day).length;
  }
  const FIELD_TEAM_MAX_UI = 3;
  function drawTopBar(now) {
    const S = K.S;
    if (!S) return;
    const barH = topBarH();
    g.fillStyle = 'rgba(4,10,20,0.85)';
    g.fillRect(0, 0, W, barH);
    g.fillStyle = 'rgba(34,211,238,0.55)';
    g.fillRect(0, barH - 2, W, 2);

    // Rolling numbers.
    dispCash += (S.cash - dispCash) * 0.12;
    if (Math.abs(S.cash - dispCash) < 0.6) dispCash = S.cash;
    dispPanic += (S.panic - dispPanic) * 0.12;
    if (Math.abs(S.panic - dispPanic) < 0.3) dispPanic = S.panic;

    const tier = S.phaseTier === 1 ? 'I' : S.phaseTier === 2 ? 'II' : 'III';
    const teamUsed = fieldTeamUsed(S);
    const researchPct = Math.round(S.researchProgress || 0);
    const researchVal = S.researchUnlocked ? '100% ✓' : `${researchPct}%`;
    if (W >= 1240) {
      text('GARDA WABAH', 16, 20, { font: '800 19px system-ui, sans-serif', color: '#22D3EE' });
      text('Komando Wabah Global', 16, 42, { font: '500 12px system-ui, sans-serif', color: '#8FA6BE' });
      let x = 164;
      const cy = 11; const ch = 36;
      const widths = [104, 96, 118, 112, 92, 108];
      chip(x, cy, widths[0], ch, 'HARI', `${S.day} · ${tier}`, '#E6F1FA');
      x += widths[0] + 8;
      chip(x, cy, widths[1], ch, 'KAS', `${Math.round(dispCash)} M`, S.cash <= 100 ? '#FCA5A5' : '#7DD3FC', S.cash <= 100);
      x += widths[1] + 8;
      chip(x, cy, widths[2], ch, 'PANIK', `${Math.round(dispPanic)}%`, S.panic >= 70 ? '#FCA5A5' : '#FDE047', S.panic >= 70);
      x += widths[2] + 8;
      chip(x, cy, widths[3], ch, 'POPULASI', `${Math.round(S.alivePopRatio * 100)}%`, S.alivePopRatio <= 0.45 ? '#FCA5A5' : '#86EFAC', S.alivePopRatio <= 0.45);
      x += widths[3] + 8;
      chip(x, cy, widths[4], ch, 'TIM', `${teamUsed}/${FIELD_TEAM_MAX_UI}`, teamUsed >= FIELD_TEAM_MAX_UI ? '#FCA5A5' : '#A5F3FC', teamUsed >= FIELD_TEAM_MAX_UI);
      x += widths[4] + 8;
      chip(x, cy, widths[5], ch, 'RISET', researchVal, S.researchUnlocked ? '#86EFAC' : '#7DD3FC', false);
      x += widths[5] + 12;
      drawTopControls(x, cy, ch, false);
    } else if (W >= 720) {
      // Two rows: title + meters on top, controls below.
      text('GARDA WABAH', 14, 18, { font: '800 19px system-ui, sans-serif', color: '#22D3EE' });
      text('Komando Wabah Global', 14, 40, { font: '500 12px system-ui, sans-serif', color: '#8FA6BE' });
      let x = 186;
      const widths = [118, 104, 124, 112];
      chip(x, 8, widths[0], 36, 'HARI', `${S.day} · ${tier}`, '#E6F1FA');
      x += widths[0] + 7;
      chip(x, 8, widths[1], 36, 'KAS', `${Math.round(dispCash)} M`, S.cash <= 100 ? '#FCA5A5' : '#7DD3FC', S.cash <= 100);
      x += widths[1] + 7;
      chip(x, 8, widths[2], 36, 'PANIK', `${Math.round(dispPanic)}%`, S.panic >= 70 ? '#FCA5A5' : '#FDE047', S.panic >= 70);
      x += widths[2] + 7;
      chip(x, 8, widths[3], 36, 'POPULASI', `${Math.round(S.alivePopRatio * 100)}%`, S.alivePopRatio <= 0.45 ? '#FCA5A5' : '#86EFAC', S.alivePopRatio <= 0.45);
      drawTopControls(14, 56, 38, false);
      chip(440, 56, 96, 38, 'TIM', `${teamUsed}/${FIELD_TEAM_MAX_UI}`, teamUsed >= FIELD_TEAM_MAX_UI ? '#FCA5A5' : '#A5F3FC', teamUsed >= FIELD_TEAM_MAX_UI);
      chip(544, 56, 104, 38, 'RISET', researchVal, S.researchUnlocked ? '#86EFAC' : '#7DD3FC', false);
    } else {
      // Three slim rows: title/day, meters, controls.
      text('GARDA WABAH', 12, 19, { font: '800 17px system-ui, sans-serif', color: '#22D3EE' });
      chip(W - 150, 6, 138, 28, 'HARI', `${S.day} · ${tier}`, '#E6F1FA');
      const cw = (W - 24 - 32) / 5;
      chip(12, 42, cw, 34, 'KAS', `${Math.round(dispCash)}M`, S.cash <= 100 ? '#FCA5A5' : '#7DD3FC', S.cash <= 100);
      chip(12 + (cw + 8), 42, cw, 34, 'PANIK', `${Math.round(dispPanic)}`, S.panic >= 70 ? '#FCA5A5' : '#FDE047', S.panic >= 70);
      chip(12 + (cw + 8) * 2, 42, cw, 34, 'POP', `${Math.round(S.alivePopRatio * 100)}`, S.alivePopRatio <= 0.45 ? '#FCA5A5' : '#86EFAC', S.alivePopRatio <= 0.45);
      chip(12 + (cw + 8) * 3, 42, cw, 34, 'TIM', `${teamUsed}/${FIELD_TEAM_MAX_UI}`, teamUsed >= FIELD_TEAM_MAX_UI ? '#FCA5A5' : '#A5F3FC', teamUsed >= FIELD_TEAM_MAX_UI);
      chip(12 + (cw + 8) * 4, 42, cw, 34, 'RISET', `${researchPct}`, S.researchUnlocked ? '#86EFAC' : '#7DD3FC', false);
      drawTopControls(12, 84, 40, true);
    }
    // Calendar strip: today's date, the current season, what it does to
    // transmission, and a 12-month year ruler with the current month lit.
    const cal = window.GAME_RULES.calendarForDay(S.day);
    const isRainSeason = cal.seasonId === 'hujan';
    const stripY = barH - 20;
    g.fillStyle = 'rgba(3,8,16,0.92)';
    g.fillRect(0, stripY, W, 20);
    g.fillStyle = 'rgba(34,211,238,0.28)';
    g.fillRect(0, stripY, W, 1);
    const seasonText = isRainSeason ? '🌧 Musim Hujan (Nov–Apr)' : '☀ Musim Kemarau (Mei–Okt)';
    const effectText = isRainSeason ? 'Kolera & Demam Vektor +12–15%' : 'Flu, Spora & Zoonosis +6–10%';
    if (W >= 720) {
      const line = fitText(`📅 ${cal.label}   ·   ${seasonText}   ·   ${effectText}`, W - 300, '600 11.5px system-ui, sans-serif');
      text(line, 12, stripY + 11, { font: '600 11.5px system-ui, sans-serif', color: isRainSeason ? '#FDE68A' : '#BAE6FD' });
      const cellW = 18; const gap = 2;
      const startX = W - 12 - (12 * cellW + 11 * gap);
      for (let m = 0; m < 12; m += 1) {
        const mHujan = m >= 10 || m <= 3;
        rr(startX + m * (cellW + gap), stripY + 5, cellW, 10, 3);
        g.fillStyle = m === cal.month ? '#22D3EE' : mHujan ? 'rgba(245,158,11,0.45)' : 'rgba(56,189,248,0.35)';
        g.fill();
        if (m === cal.month) { g.strokeStyle = '#E0F2FE'; g.lineWidth = 1; g.stroke(); }
      }
    } else {
      const line = fitText(`📅 ${cal.label} · ${isRainSeason ? '🌧 Musim Hujan' : '☀ Musim Kemarau'}`, W - 24, '600 11px system-ui, sans-serif');
      text(line, 12, stripY + 11, { font: '600 11px system-ui, sans-serif', color: isRainSeason ? '#FDE68A' : '#BAE6FD' });
    }
    void now;
  }
  function drawTopControls(startX, y, h, narrowRow = false) {
    const btnW = 38;
    const guideW = narrowRow ? 94 : W < 1280 ? 112 : 134;
    const soundW = narrowRow ? 42 : 46;
    const restartW = narrowRow ? 38 : 40;
    const groupW = 4 * (btnW + 6) + 6 + guideW + 8 + soundW + 8 + restartW;
    let x = narrowRow ? startX : Math.min(startX, W - groupW - 14);
    for (const [id, label] of SPEED_LABELS) {
      hudButton(x, y, btnW, h, label, {
        active: simSpeed === id,
        font: '800 13px system-ui, sans-serif',
        run: () => {
          simSpeed = id;
          if (K.S) K.S.speed = id;
          lastTickAt = performance.now();
          SFX.play('tap');
        },
      });
      x += btnW + 6;
    }
    x += 6;
    hudButton(x, y, guideW, h, narrowRow ? '? Panduan' : 'Panduan Wabah', {
      active: guideOpen,
      font: '700 13px system-ui, sans-serif',
      run: () => {
        guideOpen = !guideOpen;
        if (guideOpen) {
          const sel = K.S?.regions.find((r) => r.id === uiSelectedId) || K.S?.regions.find((r) => r.tested && r.pathogen);
          const idx = sel?.pathogen ? window.GAME_RULES.PATHOGEN_CATALOG.findIndex((p) => p.id === sel.pathogen) : 0;
          guideIndex = Math.max(0, idx);
          eduPathogenId = null;
        }
        SFX.play('tab');
      },
    });
    x += guideW + 8;
    hudButton(x, y, soundW, h, SFX.muted ? '♪✕' : '♪', {
      font: '800 16px system-ui, sans-serif',
      run: () => { SFX.toggle(); if (!SFX.muted) SFX.play('select'); },
    });
    x += soundW + 8;
    hudButton(x, y, restartW, h, '↻', {
      font: '800 17px system-ui, sans-serif',
      run: () => { SFX.play('tap'); resetRun(); },
    });
  }

  // Compact seasonal-event pill pinned under the top bar; it never covers
  // the globe centre and carries no buttons. Below it, a second tiny pill
  // appears while the clock is auto-held for reading.
  function drawEventPill() {
    const S = K.S;
    if (!S || flow !== 'playing') return;
    let pillY = topBarH() + 8;
    const ev = S.seasonalEvent;
    if (ev && S.day <= ev.untilDay) {
      const isRain = ev.id === 'musim-hujan';
      const rawLabel = `${isRain ? '🌧' : '✈'} ${ev.label} · ${ev.untilDay - S.day + 1} hari lagi`;
      const label = fitText(rawLabel, Math.min(314, W - 48), '700 11.5px system-ui, sans-serif');
      g.font = '700 11.5px system-ui, sans-serif';
      const w = g.measureText(label).width + 26;
      const x = 12;
      rr(x, pillY, w, 24, 12);
      g.fillStyle = isRain ? 'rgba(41,32,8,0.88)' : 'rgba(8,33,54,0.88)';
      g.fill();
      g.strokeStyle = isRain ? '#F59E0B' : '#38BDF8';
      g.lineWidth = 1.2;
      g.stroke();
      text(label, x + 13, pillY + 13, { font: '700 11.5px system-ui, sans-serif', color: isRain ? '#FDE68A' : '#BAE6FD' });
      pillY += 30;
    }
    const readingHold = guideOpen || Boolean(eduPathogenId) || Boolean(uiSelectedId) || dragging;
    if (readingHold && simSpeed !== 'pause') {
      const label = '⏸ Mode baca — waktu ditahan';
      g.font = '700 11.5px system-ui, sans-serif';
      const w = g.measureText(label).width + 26;
      rr(12, pillY, w, 24, 12);
      g.fillStyle = 'rgba(8,47,73,0.88)';
      g.fill();
      g.strokeStyle = '#22D3EE';
      g.lineWidth = 1.2;
      g.stroke();
      text(label, 25, pillY + 13, { font: '700 11.5px system-ui, sans-serif', color: '#A5F3FC' });
    }
  }

  function drawLabels() {
    const S = K.S;
    if (!S) return;
    // Candidates ordered by importance: the selected region first, then the
    // worst status, then whoever faces the camera most directly. Front-side
    // labels therefore win their spot; a label that cannot find free space
    // is hidden rather than drawn on top of another one.
    const statusRank = { kritis: 30, mewabah: 20, waspada: 10, aman: 0 };
    const candidates = [];
    for (const r of S.regions) {
      const p = lastProj.get(r.id);
      if (!p || !p.visible) continue;
      const label = t(`region.short.${r.id}`);
      g.font = '700 12px system-ui, sans-serif';
      const labelW = g.measureText(label).width;
      const wtr = weatherForRegion(S, r);
      // Reserve room for the weather glyph, the biohazard mark, AND the
      // lockdown lock so none of them collide inside the label box.
      const showBio = Boolean(r.tested && r.pathogen);
      const w = labelW + 30 + (wtr.icon ? 17 : 0) + (showBio ? 15 : 0) + (r.lockdown ? 16 : 0);
      const priority = (uiSelectedId === r.id ? 1000 : 0)
        + (statusRank[r.statusColor] || 0)
        + (r.tested && r.pathogen ? 6 : 0)
        + (p.alpha || 0) * 12;
      candidates.push({ r, p, label, labelW, weatherIcon: wtr.icon, showBio, w, h: 22, priority });
    }
    candidates.sort((a, b) => b.priority - a.priority);

    const placed = [];
    const overlaps = (lx, ly, w, h) => placed.some((q) => (
      lx < q.lx + q.w + 3 && lx + w + 3 > q.lx && ly < q.ly + q.h + 3 && ly + h + 3 > q.ly
    ));
    const items = [];
    for (const cand of candidates) {
      const { p, w, h } = cand;
      const minX = 6; const maxX = W - w - 6;
      const minY = topBarH() + 8; const maxY = H - h - 8;
      if (maxX < minX || maxY < minY) continue;
      // Search a small deterministic fan of offsets around the anchor,
      // nearest first, and take the first rectangle that overlaps nothing.
      let spot = null;
      outer: for (let ringBand = 0; ringBand <= 5 && !spot; ringBand += 1) {
        for (let gx = -ringBand; gx <= ringBand; gx += 1) {
          for (let gy = -ringBand; gy <= ringBand; gy += 1) {
            if (ringBand > 0 && Math.max(Math.abs(gx), Math.abs(gy)) !== ringBand) continue;
            const lx = clamp(p.x - w / 2 + gx * 34, minX, maxX);
            const ly = clamp(p.y - 46 + gy * 27, minY, maxY);
            if (!overlaps(lx, ly, w, h)) { spot = { lx, ly }; break outer; }
          }
        }
      }
      if (!spot) continue; // guaranteed: no two label boxes ever overlap
      placed.push({ lx: spot.lx, ly: spot.ly, w, h });
      items.push({ ...cand, lx: spot.lx, ly: spot.ly });
    }

    for (const it of items) {
      const col = COLORS[it.r.statusColor];
      const selected = uiSelectedId === it.r.id;
      g.save();
      // Backface fade carries into the label, stem and border alike.
      g.globalAlpha = clamp(it.p.alpha ?? 1, 0, 1) * (selected ? 1 : 0.96);
      // Stem from label to the 3D point.
      g.strokeStyle = selected ? '#22D3EE' : 'rgba(143,166,190,0.55)';
      g.lineWidth = 1.2;
      g.beginPath();
      const fromBottom = it.ly + it.h - 2 <= it.p.y;
      g.moveTo(it.lx + it.w / 2, fromBottom ? it.ly + it.h - 2 : it.ly + 2);
      g.lineTo(clamp(it.p.x, it.lx + 8, it.lx + it.w - 8), it.p.y - 8);
      g.stroke();
      rr(it.lx, it.ly, it.w, it.h, 7);
      g.fillStyle = selected ? 'rgba(8,47,73,0.95)' : 'rgba(7,17,30,0.88)';
      g.fill();
      g.strokeStyle = selected ? '#22D3EE' : col;
      g.lineWidth = selected ? 2 : 1.4;
      g.stroke();
      // Status dot
      g.fillStyle = col;
      g.beginPath();
      g.arc(it.lx + 11, it.ly + it.h / 2, 4.5, 0, Math.PI * 2);
      g.fill();
      text(it.label, it.lx + 20, it.ly + it.h / 2 + 1, { font: '700 12px system-ui, sans-serif', color: selected ? '#A5F3FC' : '#E6F1FA' });
      if (it.weatherIcon) text(it.weatherIcon, it.lx + 24 + it.labelW, it.ly + it.h / 2 + 1, { font: '10px system-ui, sans-serif' });
      if (it.showBio) text('☣', it.lx + 24 + it.labelW + (it.weatherIcon ? 17 : 0), it.ly + it.h / 2 + 1, { font: '700 11px system-ui, sans-serif', color: '#F87171' });
      if (it.r.lockdown) text('🔒', it.lx + it.w - 10, it.ly + it.h / 2, { font: '11px system-ui, sans-serif', align: 'right' });
      g.restore();
    }
  }

  function drawRegionMenu() {
    const S = K.S;
    if (!S || !uiSelectedId) return;
    const sel = S.regions.find((r) => r.id === uiSelectedId);
    if (!sel) return;
    const proj = lastProj.get(sel.id);
    const compact = H < 560;
    const btnH = compact ? 36 : 42;
    const acts = window.GAME_RULES.ACTION_CATALOG.filter((a) => a.tab === S.activeTab);
    const panelW = Math.min(352, W - 20);
    const queuedAction = pausedQueue.get(sel.id);
    const panelH = 196 + acts.length * (btnH + 7) + (compact ? 6 : 14) + (queuedAction ? 20 : 0);
    let x = W - panelW - 14;
    let y = Math.min(Math.max((proj?.visible ? proj.y - panelH / 2 : H - panelH - 80), topBarH() + 8), H - panelH - 12);
    if (proj?.visible) {
      x = proj.x + 22;
      if (x + panelW > W - 10) x = proj.x - panelW - 22;
      x = clamp(x, 8, W - panelW - 8);
    }
    // Connector to the 3D point.
    if (proj?.visible) {
      g.strokeStyle = 'rgba(34,211,238,0.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(proj.x, proj.y);
      g.lineTo(x < proj.x ? x + panelW : x, clamp(proj.y, y + 22, y + panelH - 22));
      g.stroke();
      g.fillStyle = '#22D3EE';
      g.beginPath(); g.arc(proj.x, proj.y, 4, 0, Math.PI * 2); g.fill();
    }
    panel(x, y, panelW, panelH);
    lastMenuRect = { x, y, w: panelW, h: panelH };
    let cy = y + 14;
    text(fitText(sel.name, panelW - 76, '800 17px system-ui, sans-serif'), x + 14, cy + 12, { font: '800 17px system-ui, sans-serif', color: '#E6F1FA' });
    hudButton(x + panelW - 42, cy, 30, 30, '✕', {
      font: '800 13px system-ui, sans-serif',
      run: () => { uiSelectedId = null; SFX.play('tap'); syncVisuals(); },
    });
    cy += 34;
    const statusCol = COLORS[sel.statusColor];
    g.fillStyle = statusCol;
    g.beginPath(); g.arc(x + 20, cy + 8, 5, 0, Math.PI * 2); g.fill();
    const researchNote = S.researchUnlocked ? 'Riset tuntas ✓' : `Riset ${Math.round(S.researchProgress || 0)}%`;
    const catShort = { metro: 'Metro', hub: 'Hub', tropis: 'Tropis', desa: 'Pedesaan' }[sel.category] || sel.category;
    text(fitText(`${catShort} · ${t(`status.${sel.statusColor}`)} · ${researchNote} · Tim ${fieldTeamUsed(S)}/${FIELD_TEAM_MAX_UI}`, panelW - 46, '600 12px system-ui, sans-serif'), x + 32, cy + 9, { font: '600 12px system-ui, sans-serif', color: '#A9BED3' });
    cy += 28;
    const aliveHere = sel.sehat + sel.asimtomatik + sel.kritis + sel.imun;
    const asymText = sel.tested ? `${sel.asimtomatik}` : '???';
    text(fitText(`Sehat ${sel.sehat} · Tanpa Gejala ${asymText}`, panelW - 28, '600 13px system-ui, sans-serif'), x + 14, cy + 2, { font: '600 13px system-ui, sans-serif', color: '#CBD5E1' });
    cy += 20;
    text(fitText(`Kritis ${sel.kritis} · Imun ${sel.imun} · Populasi ${Math.round((aliveHere / Math.max(1, sel.popTotal)) * 100)}%`, panelW - 28, '600 13px system-ui, sans-serif'), x + 14, cy + 2, { font: '600 13px system-ui, sans-serif', color: '#CBD5E1' });
    cy += 22;
    const defs = [];
    if (sel.maskLevel) defs.push(`Masker Lv${sel.maskLevel}`);
    if (sel.waterLevel) defs.push(`Air Lv${sel.waterLevel}`);
    if (sel.foggingLevel) defs.push(`Fogging Lv${sel.foggingLevel}`);
    if (sel.deconLevel) defs.push(`Dekon Lv${sel.deconLevel}`);
    if (sel.screening) defs.push('Screening');
    if (sel.antiviralDays > 0) defs.push(`Antivirus ${sel.antiviralDays}h`);
    if (sel.lockdown) defs.push(`LOCKDOWN hari ke-${sel.lockdownDays || 0}`);
    const selWeather = weatherForRegion(S, sel);
    if (selWeather.icon) defs.push(`${selWeather.icon} ${selWeather.label}`);
    if ((sel.cooldownUntilDay || 0) > S.day) defs.push(`Cooldown ${sel.cooldownUntilDay - S.day}h lagi`);
    text(fitText(defs.length ? defs.join(' · ') : 'Belum ada pertahanan aktif', panelW - 28, '500 12px system-ui, sans-serif'), x + 14, cy + 2, { font: '500 12px system-ui, sans-serif', color: defs.length ? '#7DD3FC' : '#64748B' });
    cy += 24;
    if (queuedAction) {
      const qLine = fitText(`❚❚ Antre (Pause): ${actionLabel(queuedAction)}`, panelW - 28, '700 12px system-ui, sans-serif');
      text(qLine, x + 14, cy + 2, { font: '700 12px system-ui, sans-serif', color: '#FDE047' });
      cy += 20;
    }
    // Pathogen line + education shortcut.
    if (sel.tested && sel.pathogen) {
      const pat = pathogenById(sel.pathogen);
      g.fillStyle = '#F87171';
      g.beginPath(); g.arc(x + 20, cy + 11, 5, 0, Math.PI * 2); g.fill();
      text(fitText(pat?.name || sel.pathogen, panelW - 150, '700 13px system-ui, sans-serif'), x + 32, cy + 12, { font: '700 13px system-ui, sans-serif', color: '#FCA5A5' });
      hudButton(x + panelW - 108, cy, 94, 24, 'Edukasi ▸', {
        font: '700 12px system-ui, sans-serif',
        run: () => { showEdu(sel.pathogen); SFX.play('tab'); },
      });
    } else {
      const msg = sel.asimtomatik + sel.kritis > 0 ? 'Patogen: belum teridentifikasi — Rapid Test dulu' : 'Patogen: Nihil terdeteksi';
      text(fitText(msg, panelW - 28, '600 12px system-ui, sans-serif'), x + 14, cy + 12, { font: '600 12px system-ui, sans-serif', color: '#94A3B8' });
    }
    cy += 34;
    // Tabs
    const tabGap = 6;
    const tabW = (panelW - 28 - tabGap * 3) / 4;
    window.GAME_RULES.TABS.forEach((tabKey, i) => {
      hudButton(x + 14 + i * (tabW + tabGap), cy, tabW, 30, t(`tab.tiny.${tabKey}`), {
        active: S.activeTab === tabKey,
        font: '700 12px system-ui, sans-serif',
        run: () => { if (S.activeTab !== tabKey) doStep(`tab-${tabKey}`); else SFX.play('tap'); },
      });
    });
    cy += 38;
    // Actions of the active tab, with hover tooltip.
    let hoverAct = null;
    let hoverReason = null;
    for (const act of acts) {
      const isLift = act.id === 'aksi-lockdown' && sel.lockdown;
      const reason = K.api.status() !== 'playing' ? 'Operasi selesai.' : window.GAME_RULES.blockReason(S, act.id, sel.id);
      const disabled = Boolean(reason);
      const shownCost = isLift ? 0 : act.cost;
      const rect = { x: x + 14, y: cy, w: panelW - 28, h: btnH };
      const hover = inRect(mouse.x, mouse.y, rect);
      if (hover) { hoverAct = act; hoverReason = reason; }
      hudButton(rect.x, cy, rect.w, btnH, '', {
        disabled,
        run: () => queueOrRunAction(act.id, sel.id),
        // Tapping a locked action explains itself instead of silently dying.
        onDisabled: () => {
          SFX.play('denied');
          if (reason) showFeedback('bad', `${act.label}: ${reason}`);
        },
      });
      const btnLabel = isLift ? 'Buka Lockdown' : act.label;
      const costText = `${shownCost} M`;
      g.font = '700 13px system-ui, sans-serif';
      const costW = g.measureText(costText).width;
      const lockGlyph = disabled ? '🔒 ' : '';
      const fittedLabel = fitText(`${lockGlyph}${btnLabel}`, rect.w - costW - 44, '700 14px system-ui, sans-serif');
      text(fittedLabel, rect.x + 12, cy + btnH / 2, { font: '700 14px system-ui, sans-serif', color: disabled ? '#64748B' : '#E6F1FA' });
      text(costText, rect.x + rect.w - 12, cy + btnH / 2, {
        font: '700 13px system-ui, sans-serif', color: disabled ? '#64748B' : '#7DD3FC', align: 'right',
      });
      cy += btnH + 7;
    }
    cy += 2;
    const halfW = (panelW - 28 - 8) / 2;
    hudButton(x + 14, cy, halfW, 38, 'Hari +1 ▸', {
      font: '800 14px system-ui, sans-serif',
      run: () => doStep('tunggu'),
    });
    hudButton(x + 14 + halfW + 8, cy, halfW, 38, 'Tutup', {
      font: '700 14px system-ui, sans-serif',
      run: () => { uiSelectedId = null; SFX.play('tap'); syncVisuals(); },
    });
    // Hover tooltip under the panel. The card height is measured from the
    // wrapped lines first, so text can never spill past the card's bottom.
    if (hoverAct) {
      const rawLines = [
        ['strong', hoverAct.label],
        ['func', `Fungsi: ${ACTION_FUNC[hoverAct.id] || hoverAct.effective}`],
        ['eff', `Efektif melawan: ${hoverAct.effective}`],
        ['cost', `Biaya kas: ${hoverAct.id === 'aksi-lockdown' && sel.lockdown ? 0 : hoverAct.cost} M · Operasi ${hoverAct.opDays || 2} hari · Cooldown ${hoverAct.cooldownDays || 2} hari`],
        ['side', `Dampak sampingan: ${hoverAct.sideEffect}`],
      ];
      if (hoverReason) rawLines.push(['lock', `Tidak tersedia: ${hoverReason}`]);
      const tw = Math.min(330, panelW);
      const wrapped = rawLines.map(([kind, str]) => {
        const font = kind === 'strong' ? '800 14px system-ui, sans-serif' : '500 12px system-ui, sans-serif';
        const color = kind === 'eff' ? '#86EFAC' : kind === 'cost' ? '#7DD3FC' : kind === 'side' ? '#FDE047' : kind === 'lock' ? '#FCA5A5' : kind === 'func' ? '#A5F3FC' : '#E6F1FA';
        return { kind, font, color, lines: wrapLines(str, tw - 24, font) };
      });
      let th = 18;
      for (const entry of wrapped) th += 11 + entry.lines.length * 15;
      let tx = x;
      let ty = y + panelH + 10;
      if (ty + th > H - 8) ty = y - th - 10;
      tx = clamp(tx, 8, Math.max(8, W - tw - 8));
      ty = clamp(ty, topBarH() + 8, Math.max(topBarH() + 8, H - th - 8));
      panel(tx, ty, tw, th, 'rgba(34,211,238,0.9)', 'rgba(4,12,22,0.96)');
      g.save();
      clipRoundRect(tx + 1, ty + 1, tw - 2, th - 2, 11);
      let ly = ty + 10;
      for (const entry of wrapped) {
        ly += 11;
        for (const ln of entry.lines) {
          text(ln, tx + 12, ly, { font: entry.font, color: entry.color });
          ly += 15;
        }
      }
      g.restore();
    }
  }

  function drawEduSections(x, y, w, pathogenId) {
    const pat = pathogenById(pathogenId);
    const edu = PATHOGEN_EDU[pathogenId];
    if (!pat || !edu) return y;
    let cy = y;
    cy = drawWrapped(edu.real, x, cy + 8, w - 4, { font: 'italic 500 12px system-ui, sans-serif', color: '#8FA6BE', lineH: 16 });
    cy += 10;
    const sections = [
      ['1 · SEBAB MUNCULNYA', edu.cause, '#FDBA74', 'rgba(58,36,16,0.9)'],
      ['2 · PENYEBAB PENULARAN', edu.spread, '#FDE68A', 'rgba(51,48,10,0.9)'],
      ['3 · CARA ATASI & LOGIKANYA', edu.cure, '#86EFAC', 'rgba(12,46,30,0.9)'],
    ];
    for (const [badge, body, col, bg] of sections) {
      g.font = '800 11px system-ui, sans-serif';
      const bw = g.measureText(badge).width + 20;
      rr(x, cy, bw, 20, 10);
      g.fillStyle = bg; g.fill();
      g.strokeStyle = col; g.lineWidth = 1; g.stroke();
      text(badge, x + 10, cy + 11, { font: '800 11px system-ui, sans-serif', color: col });
      cy += 27;
      cy = drawWrapped(body, x + 2, cy + 8, w - 4, { font: '400 13.5px system-ui, sans-serif', color: '#D7E3F0', lineH: 18 });
      cy += 8;
    }
    const weak = pat.weaknesses.map(actionLabel).join(' · ');
    cy = drawWrapped(`Paling efektif: ${weak}`, x + 2, cy + 8, w - 4, { font: '700 12.5px system-ui, sans-serif', color: '#86EFAC', lineH: 17 });
    return cy;
  }

  function drawEduCard() {
    if (!eduPathogenId || guideOpen) return;
    const pat = pathogenById(eduPathogenId);
    if (!pat) return;
    const w = Math.min(376, W - 24);
    const y = topBarH() + 8;
    const h = Math.min(H - y - 12, 452);
    const x = W - w - 12;
    panel(x, y, w, h, 'rgba(34,211,238,0.85)', 'rgba(4,12,22,0.97)');
    g.save();
    clipRoundRect(x + 1, y + 1, w - 2, h - 2, 11);
    text(fitText(`${pat.name} Terdeteksi`, w - 72, '800 16px system-ui, sans-serif'), x + 16, y + 24, { font: '800 16px system-ui, sans-serif', color: '#22D3EE' });
    hudButton(x + w - 42, y + 10, 30, 30, '✕', {
      font: '800 13px system-ui, sans-serif',
      run: () => { eduPathogenId = null; SFX.play('tap'); },
    });
    drawEduSections(x + 16, y + 48, w - 32, eduPathogenId);
    g.restore();
  }

  function drawGuide() {
    if (!guideOpen) return;
    g.fillStyle = 'rgba(2,5,12,0.62)';
    g.fillRect(0, 0, W, H);
    const w = Math.min(720, W - 24);
    const h = Math.min(560, H - 90);
    const x = (W - w) / 2;
    const y = Math.max(64, (H - h) / 2);
    panel(x, y, w, h, 'rgba(34,211,238,0.9)', 'rgba(5,14,25,0.97)');
    g.save();
    clipRoundRect(x + 1, y + 1, w - 2, h - 58, 11);
    text(fitText('Panduan Wabah — Ensiklopedia 6 Patogen', w - 84, '800 17px system-ui, sans-serif'), x + 18, y + 26, { font: '800 17px system-ui, sans-serif', color: '#22D3EE' });
    hudButton(x + w - 44, y + 12, 32, 32, '✕', {
      font: '800 14px system-ui, sans-serif',
      run: () => { guideOpen = false; SFX.play('tap'); },
    });
    // Pathogen selector (wrap 3x2 on narrow panels).
    const names = ['Flu Mutan', 'Kolera Hiper', 'Demam Vektor', 'Spora Klandestin', 'Virus Zoonosis', 'Patogen Hibrida'];
    const perRow = w < 520 ? 3 : 6;
    const rows = Math.ceil(6 / perRow);
    const sw = (w - 36 - (perRow - 1) * 6) / perRow;
    const shortNames = ['Flu', 'Kolera', 'Vektor', 'Spora', 'Zoonosis', 'Hibrida'];
    for (let i = 0; i < 6; i += 1) {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      hudButton(x + 18 + col * (sw + 6), y + 52 + row * 36, sw, 30, perRow === 6 ? names[i] : shortNames[i], {
        active: guideIndex === i,
        font: '700 12px system-ui, sans-serif',
        run: () => { guideIndex = i; SFX.play('tab'); },
      });
    }
    const pat = window.GAME_RULES.PATHOGEN_CATALOG[guideIndex];
    const top = y + 52 + rows * 36 + 8;
    text(pat.name, x + 18, top + 12, { font: '800 16px system-ui, sans-serif', color: '#FCA5A5' });
    text(fitText(`Jalur utama: ${pat.vector} · Tingkat sebar ${Math.round(pat.spreadRate * 100)}% · Fatalitas ${Math.round(pat.lethalityRate * 100)}%`, w - 36, '500 12px system-ui, sans-serif'), x + 18, top + 36, { font: '500 12px system-ui, sans-serif', color: '#8FA6BE' });
    drawEduSections(x + 18, top + 52, w - 36, pat.id);
    g.restore();
    const navY = y + h - 48;
    hudButton(x + 18, navY, 130, 34, '‹ Sebelumnya', {
      font: '700 13px system-ui, sans-serif',
      run: () => { guideIndex = (guideIndex + 5) % 6; SFX.play('tab'); },
    });
    text(`${guideIndex + 1} / 6`, x + w / 2, navY + 17, { font: '700 13px system-ui, sans-serif', color: '#8FA6BE', align: 'center' });
    hudButton(x + w - 148, navY, 130, 34, 'Berikutnya ›', {
      font: '700 13px system-ui, sans-serif',
      run: () => { guideIndex = (guideIndex + 1) % 6; SFX.play('tab'); },
    });
  }

  function drawPillBanner(cx, y, str, tone, maxW = 640) {
    const border = tone === 'good' ? '#22C55E' : tone === 'bad' ? '#EF4444' : '#22D3EE';
    const w = Math.min(maxW, W - 24);
    const lines = wrapLines(str, w - 32, '600 13.5px system-ui, sans-serif');
    const h = lines.length * 19 + 18;
    const x = clamp(cx - w / 2, 12, W - w - 12);
    panel(x, y, w, h, border, tone === 'bad' ? 'rgba(36,16,22,0.94)' : tone === 'good' ? 'rgba(10,31,22,0.94)' : 'rgba(6,16,28,0.94)');
    lines.forEach((ln, i) => text(ln, x + 16, y + 18 + i * 19, { font: '600 13.5px system-ui, sans-serif', color: '#E6F1FA' }));
    return y + h;
  }

  function drawStartOverlay() {
    g.fillStyle = 'rgba(2,5,12,0.55)';
    g.fillRect(0, 0, W, H);
    const w = Math.min(580, W - 28);
    const h = 428;
    const x = (W - w) / 2;
    const y = clamp((H - h) / 2, 70, H - h - 14);
    panel(x, y, w, h, '#22D3EE', 'rgba(5,14,25,0.95)');
    g.save();
    clipRoundRect(x + 1, y + 1, w - 2, h - 74, 11);
    text('GARDA WABAH', x + w / 2, y + 38, { font: '800 30px system-ui, sans-serif', color: '#22D3EE', align: 'center' });
    text('Komando Pengendalian Wabah Global — Globe 3D', x + w / 2, y + 66, { font: '600 14px system-ui, sans-serif', color: '#8FA6BE', align: 'center' });
    let cy = y + 92;
    cy = drawWrapped('Seret untuk memutar globe · klik titik wilayah untuk membuka menu aksi · arahkan kamera dengan zoom roda.', x + 26, cy, w - 52, { font: '500 13.5px system-ui, sans-serif', color: '#CBD5E1', lineH: 19 });
    cy += 10;
    const rules = [
      ['Ungkap dulu, baru putuskan:', 'Posko Rapid Test menyingkap kasus tanpa gejala (???) di wilayah terpilih.'],
      ['Cocokkan aksi dengan patogen:', 'setiap wabah punya Sebab, Penularan, dan Cara Atasi sendiri — baca kartunya.'],
      ['Tim terbatas, riset bertahap:', 'maksimal 3 operasi aktif & cooldown 2–3 hari per wilayah. Antivirus/Vaksin terbuka setelah riset 100% via Rapid Test di wilayah terinfeksi.'],
      ['Jaga tiga meter:', 'Kepanikan 100%, Kas negatif, atau Populasi di bawah 35% mengakhiri operasi.'],
    ];
    for (const [b, rest] of rules) {
      text('▸', x + 28, cy + 9, { font: '800 14px system-ui, sans-serif', color: '#22D3EE' });
      const lines = wrapLines(`${b} ${rest}`, w - 92, '500 14px system-ui, sans-serif');
      lines.forEach((ln, i) => text(ln, x + 48, cy + 9 + i * 20, { font: '500 14px system-ui, sans-serif', color: i === 0 ? '#E6F1FA' : '#CBD5E1' }));
      cy += lines.length * 20 + 8;
    }
    g.restore();
    hudButton(x + w / 2 - 130, y + h - 62, 260, 46, 'MULAI OPERASI', {
      font: '800 16px system-ui, sans-serif',
      run: () => { setFlow('playing'); SFX.play('confirm'); },
    });
  }

  function drawEndOverlay() {
    const S = K.S;
    if (!S) return;
    const st = K.api.status();
    if (st === 'playing') return;
    g.fillStyle = 'rgba(2,5,12,0.62)';
    g.fillRect(0, 0, W, H);
    const w = Math.min(660, W - 24);
    const h = Math.min(600, H - 60);
    const x = (W - w) / 2;
    const y = Math.max(30, (H - h) / 2);
    panel(x, y, w, h, st === 'won' ? '#22C55E' : '#EF4444', 'rgba(5,14,25,0.97)');
    g.save();
    clipRoundRect(x + 1, y + 1, w - 2, h - 68, 11);
    text(fitText(t(`ending.${st}`), w - 44, '800 21px system-ui, sans-serif'), x + w / 2, y + 30, { font: '800 21px system-ui, sans-serif', color: st === 'won' ? '#86EFAC' : '#FCA5A5', align: 'center' });
    let cy = y + 58;
    const causeKey = st === 'lost' ? (S.lossReason || (S.panic >= 100 ? 'panic' : S.cash < 0 ? 'cash' : 'alive')) : 'victory';
    cy = drawWrapped(t(`cause.${causeKey}`), x + 22, cy, w - 44, { font: '600 13.5px system-ui, sans-serif', color: '#FCA5A5', lineH: 18 }) + 6;
    // Stats row (4 boxes, 2x2 on narrow).
    let bestDays = S.day;
    try {
      bestDays = Math.max(S.day, Number(localStorage.getItem('garda-wabah-best-days') || 0));
      localStorage.setItem('garda-wabah-best-days', String(bestDays));
    } catch { /* private mode */ }
    const stats = [
      ['Hari Bertahan', `${S.day} Hari`],
      ['Rekor Terbaik', `${bestDays} Hari`],
      ['Populasi Selamat', `${Math.round(S.alivePopRatio * 100)}%`],
      ['Kas Tersisa', `${Math.round(S.cash)} M`],
    ];
    const perRow = w < 480 ? 2 : 4;
    const sw = (w - 44 - (perRow - 1) * 8) / perRow;
    stats.forEach(([label, val], i) => {
      const col = i % perRow; const row = Math.floor(i / perRow);
      const bx = x + 22 + col * (sw + 8); const by = cy + row * 52;
      rr(bx, by, sw, 44, 8);
      g.fillStyle = 'rgba(16,32,51,0.85)'; g.fill();
      g.strokeStyle = 'rgba(56,130,170,0.6)'; g.stroke();
      text(label, bx + sw / 2, by + 13, { font: '600 11px system-ui, sans-serif', color: '#8FA6BE', align: 'center' });
      text(val, bx + sw / 2, by + 32, { font: '800 16px system-ui, sans-serif', color: '#E6F1FA', align: 'center' });
    });
    cy += Math.ceil(4 / perRow) * 52 + 8;
    // Chart: infected vs immune.
    const chartH = 96;
    rr(x + 22, cy, w - 44, chartH + 26, 8);
    g.fillStyle = 'rgba(7,13,20,0.9)'; g.fill();
    g.strokeStyle = 'rgba(56,130,170,0.6)'; g.stroke();
    text('Kurva Infeksi Aktif vs Sembuh/Imun', x + 34, cy + 14, { font: '700 12px system-ui, sans-serif', color: '#A9BED3' });
    const hist = S.history || [];
    if (hist.length > 1) {
      const maxVal = Math.max(20, ...hist.map((d) => Math.max(d.infected, d.immune)));
      const plot = (key, color) => {
        g.strokeStyle = color; g.lineWidth = 2.2; g.beginPath();
        hist.forEach((d, i) => {
          const px = x + 34 + (i / (hist.length - 1)) * (w - 68);
          const py = cy + 24 + (chartH - (d[key] / maxVal) * (chartH - 14));
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        });
        g.stroke();
      };
      plot('infected', '#EF4444');
      plot('immune', '#22C55E');
    }
    cy += chartH + 34;
    const eradNames = S.eradicated.map((pid) => pathogenById(pid)?.name || pid);
    cy = drawWrapped(eradNames.length ? `Wabah dibasmi: ${eradNames.join(', ')}` : 'Wabah dibasmi: belum ada wabah padam sepenuhnya.', x + 22, cy, w - 44, { font: '600 12.5px system-ui, sans-serif', color: '#86EFAC', lineH: 17 }) + 4;
    // Strategy evaluation.
    const bestEntry = Object.entries(actionStats.rightByAction).sort((a, b) => b[1] - a[1])[0];
    const bestText = bestEntry ? `${actionLabel(bestEntry[0])} ×${bestEntry[1]}` : 'Belum ada — coba Rapid Test lalu aksi yang cocok';
    const wrongText = actionStats.wrong > 0 ? `${actionStats.wrong} kali (${actionStats.wrongExamples.join(', ')})` : 'Tidak ada yang salah sasaran';
    cy = drawWrapped(`Evaluasi strategi — Paling efektif: ${bestText}. Salah sasaran: ${wrongText}.`, x + 22, cy, w - 44, { font: '600 12.5px system-ui, sans-serif', color: '#E6F1FA', lineH: 17 }) + 2;
    const tips = {
      panic: 'Kepanikan menembus batas. Edukasi publik dan komunikasi krisis seharusnya dijalankan sebelum lockdown beruntun.',
      cash: 'Kas habis. Intervensi mahal sebaiknya ditahan sampai wilayah benar-benar terkonfirmasi terinfeksi.',
      alive: 'Populasi kolaps. Tes massal dan isolasi harus lebih awal, sebelum kasus tanpa gejala berubah menjadi kritis.',
      victory: 'Kuncinya: ungkap kasus tanpa gejala lebih dulu, lalu cocokkan aksi dengan jalur penularan patogen.',
    };
    cy = drawWrapped(tips[causeKey] || tips.alive, x + 22, cy, w - 44, { font: '500 12.5px system-ui, sans-serif', color: '#CBD5E1', lineH: 17 });
    g.restore();
    const btnY = y + h - 56;
    if (st === 'won') {
      hudButton(x + 22, btnY, 170, 42, 'Lanjut Endless', {
        font: '700 14px system-ui, sans-serif',
        run: () => { if (K.S) K.S.endlessMode = true; setFlow('playing'); SFX.play('confirm'); },
      });
      hudButton(x + w - 282, btnY, 260, 42, 'MAIN LAGI', {
        font: '800 15px system-ui, sans-serif',
        run: () => resetRun(),
      });
    } else {
      hudButton(x + w / 2 - 130, btnY, 260, 42, 'MAIN LAGI', {
        font: '800 15px system-ui, sans-serif',
        run: () => resetRun(),
      });
    }
    void cy;
  }

  function drawHUD(now) {
    g.clearRect(0, 0, W, H);
    hitRects.length = 0;
    lastMenuRect = null;
    computeProjections();
    const S = K.S;
    // Panic vignette breathing at the edges when the public is near breaking.
    if (S && S.panic > 75 && !reducedMotion.matches) {
      const strength = Math.min(1, (S.panic - 75) / 25);
      const pulse = 0.72 + 0.28 * Math.sin(now / 650);
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(220,38,38,0)');
      vg.addColorStop(1, `rgba(220,38,38,${(0.4 * strength * pulse).toFixed(3)})`);
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
    }
    drawTopBar(now);
    drawLabels();
    drawEventPill();
    const playing = flow === 'playing' && S && K.api.status() === 'playing';
    if (playing) {
      if (uiSelectedId) drawRegionMenu();
      else if (S.tutorialSkipped) {
        // Idle hint where the menu will appear (hidden while the tutorial pill shows).
        const hint = S.userActed ? 'Klik titik wilayah di globe untuk membuka menu aksi · seret untuk memutar' : t('goal.start');
        g.font = '600 13px system-ui, sans-serif';
        const hw = Math.min(560, g.measureText(hint).width + 36);
        const hx = clamp(W / 2 - hw / 2, 12, W - hw - 12);
        panel(hx, H - 52, hw, 34, 'rgba(34,211,238,0.45)', 'rgba(6,16,28,0.78)');
        text(hint, W / 2, H - 35, { font: '600 13px system-ui, sans-serif', color: '#A5F3FC', align: 'center' });
      }
      if (!S.tutorialSkipped) {
        const str = t(`tutorial.step${S.tutorialStep}`);
        const tw = Math.min(540, W - 24);
        const lines = wrapLines(str, tw - 130, '600 12.5px system-ui, sans-serif');
        const th = Math.max(38, lines.length * 17 + 16);
        const tx = 12; const ty = H - th - 12;
        panel(tx, ty, tw, th, 'rgba(250,204,21,0.8)', 'rgba(28,24,8,0.9)');
        lines.forEach((ln, i) => text(ln, tx + 12, ty + 16 + i * 17, { font: '600 12.5px system-ui, sans-serif', color: '#FDE68A' }));
        hudButton(tx + tw - 104, ty + th / 2 - 15, 92, 30, 'Lewati', {
          font: '700 12px system-ui, sans-serif',
          run: () => { if (K.S) K.S.tutorialSkipped = true; SFX.play('tap'); },
        });
      }
    }
    if (alertState && now < alertState.until && flow === 'playing') {
      drawPillBanner(W / 2, topBarH() + 8, alertState.text, 'bad');
    }
    if (feedback && now < feedback.until && (flow === 'playing' || flow === 'ended')) {
      let fy = H - (W < 720 ? 150 : 64) - (feedback.text.length > 110 ? 34 : 0) - (S.tutorialSkipped ? 0 : 58);
      // Never park the pill on top of the open region menu's buttons: hop
      // above the menu (or below it) instead for as long as it would clash.
      if (lastMenuRect) {
        const estH = wrapLines(feedback.text, Math.min(640, W - 24) - 32, '600 13.5px system-ui, sans-serif').length * 19 + 18;
        const clashY = fy < lastMenuRect.y + lastMenuRect.h + 6 && fy + estH > lastMenuRect.y - 6;
        if (clashY) {
          fy = lastMenuRect.y - estH - 10;
          if (fy < topBarH() + 8) fy = lastMenuRect.y + lastMenuRect.h + 10;
          fy = clamp(fy, topBarH() + 8, Math.max(topBarH() + 8, H - estH - 8));
        }
      }
      drawPillBanner(W / 2, fy, feedback.text, feedback.tone);
    }
    if (eduPathogenId) drawEduCard();
    if (guideOpen) drawGuide();
    if (S && K.api.status() !== 'playing') drawEndOverlay();
    else if (flow === 'ready') drawStartOverlay();
  }

  // =====================================================================
  // POINTER INTERACTION — drag rotate, wheel/pinch zoom, click vs drag,
  // raycast region picking, HUD button dispatch.
  // =====================================================================
  const raycaster = new THREE.Raycaster();
  const pointers = new Map();
  let dragging = false;
  let dragMoved = 0;
  let dragStartAt = 0;
  let lastPX = 0; let lastPY = 0;
  let velYaw = 0; let velPitch = 0;
  let lastInteractAt = 0;
  let faceRegionId = null;
  let pinchDist = 0;
  let lastRotateSnd = 0;
  let lastAlarmAt = 0;
  let lastMonitorAt = 0;

  function rotateGlobe(dx, dy) {
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * 0.0044);
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * 0.0044);
    qy.multiply(qx);
    globeGroup.quaternion.premultiply(qy);
  }
  function updateFaceAlign() {
    if (!faceRegionId) return;
    const ro = regionObjs.get(faceRegionId);
    if (!ro) { faceRegionId = null; return; }
    const worldDir = ro.surface.clone().applyQuaternion(globeGroup.quaternion).normalize();
    const targetDir = new THREE.Vector3(0, 0.18, 1).normalize();
    if (worldDir.angleTo(targetDir) < 0.02) { faceRegionId = null; return; }
    const delta = new THREE.Quaternion().setFromUnitVectors(worldDir, targetDir);
    const desired = delta.multiply(globeGroup.quaternion);
    globeGroup.quaternion.slerp(desired, 0.075);
  }

  function handleClick(x, y) {
    // HUD buttons first (topmost = last drawn/registered).
    for (let i = hitRects.length - 1; i >= 0; i -= 1) {
      if (inRect(x, y, hitRects[i])) { hitRects[i].run(); return; }
    }
    if (flow === 'ready' || (K.S && K.api.status() !== 'playing')) return;
    // Raycast 3D region hit spheres.
    const ndc = new THREE.Vector2((x / W) * 2 - 1, -(y / H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    // Ignore hits on the far side of the globe (occluded by the earth mesh).
    for (const hit of hits) {
      const id = hit.object.userData.regionId;
      const ro = regionObjs.get(id);
      const world = ro.surface.clone().applyQuaternion(globeGroup.quaternion);
      const facing = world.clone().normalize().dot(camera.position.clone().sub(world).normalize());
      if (facing > 0.05) { selectRegion(id); return; }
    }
    // Empty space: hide the action menu.
    if (uiSelectedId) {
      uiSelectedId = null;
      SFX.play('tap');
      syncVisuals();
    }
  }

  hudCanvas.addEventListener('pointerdown', (e) => {
    SFX.startAmbience?.(); // first gesture unlocks the ambient pad layer
    try { hudCanvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointers have no capture */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (pointers.size === 1) {
      dragging = true;
      dragMoved = 0;
      dragStartAt = performance.now();
      lastPX = e.clientX; lastPY = e.clientY;
      velYaw = 0; velPitch = 0;
      faceRegionId = null;
      hudCanvas.style.cursor = 'grabbing';
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      dragMoved = 999; // pinch never counts as a click
    }
    lastInteractAt = performance.now();
  });
  hudCanvas.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (!pointers.has(e.pointerId)) {
      // Hover cursor over HUD buttons.
      const overBtn = hitRects.some((r) => inRect(e.clientX, e.clientY, r));
      hudCanvas.style.cursor = overBtn ? 'pointer' : 'grab';
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastInteractAt = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) targetZoom = clamp(targetZoom * (pinchDist / Math.max(1, d)), 3.4, 9.5);
      pinchDist = d;
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastPX;
    const dy = e.clientY - lastPY;
    lastPX = e.clientX; lastPY = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    if (dragMoved > 4) rotateGlobe(dx, dy);
    velYaw = velYaw * 0.7 + dx * 0.0044 * 0.3;
    velPitch = velPitch * 0.7 + dy * 0.0044 * 0.3;
    // Soft whoosh breath while spinning the globe.
    if (dragMoved > 24 && performance.now() - lastRotateSnd > 320) {
      lastRotateSnd = performance.now();
      SFX.play('whoosh');
    }
  });
  function endPointer(e) {
    const wasDragging = dragging;
    const wasClick = wasDragging && pointers.size === 1 && dragMoved < 7 && (performance.now() - dragStartAt) < 600;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      dragging = false;
      hudCanvas.style.cursor = 'grab';
      if (wasClick) handleClick(e.clientX, e.clientY);
      // Inertia continues in the frame loop from velYaw/velPitch.
    }
    lastInteractAt = performance.now();
  }
  hudCanvas.addEventListener('pointerup', endPointer);
  hudCanvas.addEventListener('pointercancel', endPointer);
  hudCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    targetZoom = clamp(targetZoom + e.deltaY * 0.005, 3.4, 9.5);
    lastInteractAt = performance.now();
  }, { passive: false });
  hudCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.key === 'Escape') {
      if (guideOpen) guideOpen = false;
      else if (eduPathogenId) eduPathogenId = null;
      else if (uiSelectedId) { uiSelectedId = null; syncVisuals(); }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && flow === 'ready' && !e.target.closest?.('button')) {
      e.preventDefault();
      setFlow('playing');
      SFX.play('confirm');
      return;
    }
    if (e.key.toLowerCase() === 'r' && (flow === 'ended' || (K.S && K.api.status() !== 'playing'))) resetRun();
  });

  // =====================================================================
  // RESIZE + FRAME LOOP
  // =====================================================================
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setSize(W, H, false);
    glCanvas.style.width = `${W}px`;
    glCanvas.style.height = `${H}px`;
    hudCanvas.width = Math.round(W * dpr);
    hudCanvas.height = Math.round(H * dpr);
    hudCanvas.style.width = `${W}px`;
    hudCanvas.style.height = `${H}px`;
    camera.aspect = W / Math.max(1, H);
    camera.updateProjectionMatrix();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize);

  let lastFrameAt = 0;
  function frame(now) {
    const dt = clamp(now - (lastFrameAt || now), 0, 50);
    lastFrameAt = now;
    const S = K.S;

    // Inertia after a drag flick.
    if (!dragging && (Math.abs(velYaw) > 0.00005 || Math.abs(velPitch) > 0.00005)) {
      const steps = dt / 16.7;
      rotateGlobe(velYaw / 0.0044 * steps, velPitch / 0.0044 * steps);
      const decay = Math.pow(0.94, steps);
      velYaw *= decay; velPitch *= decay;
    }
    // Auto-face a clicked region, else slow idle rotation.
    if (faceRegionId) updateFaceAlign();
    else if (!dragging && now - lastInteractAt > 3500 && !reducedMotion.matches) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.045 * (dt / 1000));
      globeGroup.quaternion.premultiply(q);
    }
    // Smooth zoom.
    camZoom += (targetZoom - camZoom) * 0.09;
    camera.position.set(0, 0.4, camZoom);
    camera.lookAt(0, 0, 0);
    // Mutation shake.
    if (now < shakeUntil && !reducedMotion.matches) {
      camera.position.x = Math.sin(now / 18) * 0.05;
      camera.position.y = 0.4 + Math.cos(now / 23) * 0.04;
    } else {
      camera.position.x = 0;
    }

    // Region animation: pillar height easing, sonar pulse, bobbing markers.
    const tNow = now / 1000;
    for (const [, ro] of regionObjs) {
      ro.pillarH += (ro.pillarTargetH - ro.pillarH) * 0.08;
      const hgt = Math.max(0.05, ro.pillarH);
      ro.pillar.scale.set(1, hgt, 1);
      ro.pillar.position.z = 0.05 + hgt / 2;
      ro.pillarMat.opacity = 0.28 + 0.12 * Math.sin(tNow * 2.4 + ro.phase);
      const pulse = (tNow * 0.45 + ro.phase) % 1;
      ro.ring.scale.setScalar(1 + pulse * 0.9);
      ro.ringMat.opacity = 0.6 * (1 - pulse);
      if (ro.barrier.visible) ro.barrier.scale.setScalar(1 + Math.sin(tNow * 3 + ro.phase) * 0.06);
      if (ro.rapidMark.visible) {
        ro.rapidMark.rotation.x = tNow * 1.6 + ro.phase;
        ro.rapidMark.rotation.y = tNow * 2.1;
        ro.rapidMark.position.z = 0.32 + Math.sin(tNow * 2.5 + ro.phase) * 0.04;
      }
      if (ro.selRing.visible) {
        ro.selRing.scale.setScalar(1 + Math.sin(tNow * 3) * 0.06);
        ro.selRing.rotation.z = tNow * 0.8;
      }
      if (ro.rainLines.visible) {
        const attr = ro.rainGeo.attributes.position;
        ro.rainSeeds.forEach((sd, i) => {
          const fall = ((sd.z - tNow * sd.sp) % 0.28 + 0.28) % 0.28 + 0.05;
          attr.setXYZ(i * 2, sd.x, sd.y, fall);
          attr.setXYZ(i * 2 + 1, sd.x + 0.015, sd.y + 0.008, fall - 0.06);
        });
        attr.needsUpdate = true;
      }
      if (ro.dustPoints.visible) {
        const attr = ro.dustGeo.attributes.position;
        ro.dustSeeds.forEach((sd, i) => {
          attr.setXYZ(i,
            sd.x + Math.sin(tNow * 0.45 + sd.ph) * 0.05,
            sd.y + Math.cos(tNow * 0.32 + sd.ph) * 0.04,
            sd.z + Math.sin(tNow * 0.6 + sd.ph) * 0.015);
        });
        attr.needsUpdate = true;
      }
    }
    // Vehicles flowing along the bezier arcs: planes soar the arc with a
    // contrail; ships stay flat on the sea surface below the arc with a wake.
    for (const ro of routeObjs) {
      const show = !ro.def.closed;
      for (const p of ro.particles) {
        p.mesh.visible = show;
        if (p.trail) p.trail.points.visible = show;
        if (!show) continue;
        const speed = ro.active ? 0.00016 : 0.00006;
        if (p.kind === 'light') {
          const u = (now * speed + p.offset) % 1;
          p.mesh.position.copy(ro.curve.getPoint(u)).multiplyScalar(1.01);
          p.mesh.scale.setScalar(ro.active ? 1.15 : 0.7);
          continue;
        }
        if (p.bio) p.bio.visible = Boolean(ro.infectedRoute);
        if (p.kind === 'plane') {
          const u = (now * speed * 2.1 + p.offset) % 1;
          const pos = ro.curve.getPoint(u);
          const tan = ro.curve.getTangent(u);
          p.mesh.position.copy(pos).multiplyScalar(1.01);
          orientVehicle(p.mesh, pos, tan);
          p.hist.unshift(pos.clone().multiplyScalar(1.01));
          if (p.hist.length > p.trail.count) p.hist.pop();
          const attr = p.trail.geo.attributes.position;
          for (let i = 0; i < p.trail.count; i += 1) {
            const hp = p.hist[Math.min(i, p.hist.length - 1)] || pos;
            attr.setXYZ(i, hp.x, hp.y, hp.z);
          }
          attr.needsUpdate = true;
        } else if (p.kind === 'ship') {
          const u = (now * speed * 0.85 + p.offset) % 1;
          const surf = ro.curve.getPoint(u).setLength(R * 1.035);
          const ahead = ro.curve.getPoint((u + 0.015) % 1).setLength(R * 1.035);
          const bob = 1 + Math.sin(now * 0.002 + p.offset * 40) * 0.006;
          p.mesh.position.copy(surf).multiplyScalar(bob);
          orientVehicle(p.mesh, surf, ahead.sub(surf));
          p.mesh.rotateX(Math.sin(now * 0.0016 + p.offset * 31) * 0.05);
          p.hist.unshift(surf.clone().setLength(R * 1.012));
          if (p.hist.length > p.trail.count) p.hist.pop();
          const attr = p.trail.geo.attributes.position;
          for (let i = 0; i < p.trail.count; i += 1) {
            const hp = p.hist[Math.min(i, p.hist.length - 1)] || surf;
            attr.setXYZ(i, hp.x, hp.y, hp.z);
          }
          attr.needsUpdate = true;
        }
      }
    }
    // Satellite rings drift slowly (opposite directions), dust counter-rotates.
    for (const orb of orbitSpinners) orb.spin.rotation.z += orb.speed * (dt / 1000);
    cosmicDust.rotation.y += 0.006 * (dt / 1000);
    cosmicDust.rotation.x += 0.002 * (dt / 1000);

    updateEffects(now);

    flushPausedQueue(now);
    renderer.render(scene, camera);
    drawHUD(now);

    // Heartbeat alarm while the public is near breaking (panic > 75%).
    if (S && S.panic > 75 && flow === 'playing' && K.api.status() === 'playing' && now - lastAlarmAt > 1700) {
      lastAlarmAt = now;
      SFX.play('alarm');
    }
    // Hospital monitor pulse while critical cases pile up in the wards.
    if (S && flow === 'playing' && K.api.status() === 'playing' && now - lastMonitorAt > 6500) {
      lastMonitorAt = now;
      const kritisTotal = S.regions.reduce((sum, r) => sum + (r.kritis || 0), 0);
      if (kritisTotal >= 20) SFX.play('monitor');
    }
    // Rain bed only while an extreme-rain event is actually running.
    SFX.setRain?.(Boolean(
      S && flow === 'playing' && S.seasonalEvent
      && S.seasonalEvent.id === 'musim-hujan' && S.day <= S.seasonalEvent.untilDay,
    ));

    // Timed day advance — held while the player is reading anything
    // (guide, education card, the open region menu, or mid-drag) so the
    // world never changes several times while they are deciding.
    const interval = SPEED_MS[simSpeed] || 0;
    const readingHold = guideOpen || Boolean(eduPathogenId) || Boolean(uiSelectedId) || dragging;
    if (!FAST && interval > 0 && flow === 'playing' && S?.userActed && K.api.status() === 'playing' && !readingHold) {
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

  // =====================================================================
  // BOOT + Game-Anything contract
  // =====================================================================
  resize();
  K.api.reset(SEED);
  booting = false;
  window.__GA__ = K.api;
  window.__GA_ART_STAGE__ = () => {
    const proj = computeProjections();
    return {
      scene: 'garda-wabah-globe-3d',
      subjects: K.S.regions.filter((r) => proj.get(r.id)?.visible).map((r) => {
        const p = proj.get(r.id);
        return { id: `wilayah-${r.id}`, x: Math.round(p.x), y: Math.round(p.y), state: r.statusColor };
      }),
    };
  };
  window.__GA_LIFE__ = () => {
    if (!K.S) return { version: 1, actors: [] };
    const proj = computeProjections();
    return {
      version: 1,
      actors: K.S.regions.map((r) => {
        const p = proj.get(r.id) || { x: W / 2, y: H / 2, visible: false };
        const life = actorLife.get(r.id);
        return {
          id: `wilayah-${r.id}`,
          x: Math.round(p.x - 22),
          y: Math.round(p.y - 16),
          height: 32,
          visible: Boolean(p.visible),
          action: life?.action ?? '',
          revision: life?.revision ?? 0,
          state: r.statusColor,
        };
      }),
    };
  };
  setFlow('ready');
  syncVisuals();
  lastInteractAt = performance.now();
  requestAnimationFrame(frame);
})();
