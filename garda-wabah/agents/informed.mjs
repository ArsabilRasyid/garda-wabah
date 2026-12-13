// Reference informed commander policy for Garda Wabah.
// Uses only public observation fields and legal action IDs.
export function act({ observation, legal }) {
  const has = (id) => legal.some((a) => a.id === id);
  const { panic, cash, selectedId, regions } = observation;
  const sel = regions.find((r) => r.id === selectedId) || regions[0];

  const untestedAlert = regions.find((r) => !r.tested && r.statusColor !== 'aman');
  if (untestedAlert) {
    if (sel.id !== untestedAlert.id && has(`pilih-${untestedAlert.id}`)) return `pilih-${untestedAlert.id}`;
    // Test the alert before anything else, then open the medical tab. If the test is
    // unaffordable, save up instead of ping-ponging the selection between the alert
    // and the hottest region without ever advancing the day.
    if (has('aksi-rapid-test')) return 'aksi-rapid-test';
    if (has('tab-medis')) return 'tab-medis';
    return 'tunggu';
  }

  // A region on cooldown accepts no operation at all today. Waiting a day
  // always makes progress (cooldowns expire, disease still evolves), while
  // hopping to another region or tab would ping-pong forever when the
  // hottest region is the one cooling down.
  if ((sel.cooldownDaysRemaining || 0) > 0) return 'tunggu';

  if (panic >= 38 && cash >= 55) {
    if (has('aksi-edukasi')) return 'aksi-edukasi';
    if (has('tab-sosial')) return 'tab-sosial';
  }
  // Season-aware defence depth: the rains push water/vector harder and the
  // dry season pushes airborne/dust routes, so the matching defence goes
  // to level 3 exactly when the calendar is against it.
  const seasonId = observation.season || 'hujan';
  const wetTarget = seasonId === 'hujan' ? 3 : 2;
  const dryTarget = seasonId === 'kemarau' ? 3 : 2;

  const threatRank = { kritis: 3, mewabah: 2, waspada: 1, aman: 0 };
  const hottest = [...regions]
    .filter((r) => r.statusColor !== 'aman' || r.kritis > 0)
    .sort((a, b) => (threatRank[b.statusColor] - threatRank[a.statusColor]) || (b.kritis - a.kritis))[0];

  if (hottest && sel.id !== hottest.id && has(`pilih-${hottest.id}`)) {
    return `pilih-${hottest.id}`;
  }

  if (sel && sel.tested && sel.pathogen && cash >= 75) {
    const p = sel.pathogen;
    if (p === 'flu-mutan') {
      if ((sel.maskLevel || 0) < dryTarget) {
        if (has('aksi-masker')) return 'aksi-masker';
        if (has('tab-lingkungan')) return 'tab-lingkungan';
      }
      if (!sel.screening) {
        if (has('aksi-screening')) return 'aksi-screening';
        if (has('tab-transportasi')) return 'tab-transportasi';
      }
    } else if (p === 'kolera-hiper') {
      if ((sel.waterLevel || 0) < wetTarget) {
        if (has('aksi-air')) return 'aksi-air';
        if (has('tab-lingkungan')) return 'tab-lingkungan';
      }
    } else if (p === 'demam-vektor') {
      if ((sel.foggingLevel || 0) < wetTarget) {
        if (has('aksi-fogging')) return 'aksi-fogging';
        if (has('tab-lingkungan')) return 'tab-lingkungan';
      }
    } else if (p === 'spora-klandestin') {
      if ((sel.deconLevel || 0) < dryTarget) {
        if (has('aksi-dekontaminasi')) return 'aksi-dekontaminasi';
        if (has('tab-lingkungan')) return 'tab-lingkungan';
      }
    } else if (p === 'virus-zoonosis') {
      if (sel.kritis > 8 && (sel.icuCap || 12) < 25) {
        if (has('aksi-icu')) return 'aksi-icu';
        if (has('tab-medis')) return 'tab-medis';
      }
      if ((sel.antiviralDays || 0) === 0) {
        if (has('aksi-antivirus')) return 'aksi-antivirus';
        if (has('tab-medis')) return 'tab-medis';
      }
    } else if (p === 'patogen-hibrida') {
      const choices = ['aksi-tim-cepat', 'aksi-antivirus', 'aksi-dekontaminasi', 'aksi-vaksin'];
      const next = choices.find((id) => id !== sel.lastActionUsed);
      if (next === 'aksi-tim-cepat') {
        if (has('aksi-tim-cepat')) return 'aksi-tim-cepat';
        if (has('tab-sosial')) return 'tab-sosial';
      } else if (next === 'aksi-dekontaminasi') {
        if (has('aksi-dekontaminasi')) return 'aksi-dekontaminasi';
        if (has('tab-lingkungan')) return 'tab-lingkungan';
      } else if (next === 'aksi-vaksin' && cash >= 140) {
        if (has('aksi-vaksin')) return 'aksi-vaksin';
        if (has('tab-medis')) return 'tab-medis';
      } else if (next === 'aksi-antivirus') {
        if (has('aksi-antivirus')) return 'aksi-antivirus';
        if (has('tab-medis')) return 'tab-medis';
      }
    }
    // Antivirus/Vaccine stay locked until research hits 100%; the only way
    // there is sampling an infected region with Posko Rapid Test. Farm those
    // samples once the primary defence is up (or no better order is legal).
    if (observation.researchUnlocked === false && (sel.kritis > 0 || sel.pathogen) && cash >= 20) {
      if (has('aksi-rapid-test')) return 'aksi-rapid-test';
      if (has('tab-medis')) return 'tab-medis';
    }
    // Cut the import route once the pathogen is known and the treasury can afford it.
    if (cash >= 120 && panic <= 60) {
      if (has('aksi-tutup-rute')) return 'aksi-tutup-rute';
      if (has('tab-transportasi')) return 'tab-transportasi';
    }
  }

  return 'tunggu';
}
