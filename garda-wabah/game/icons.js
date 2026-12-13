// Inline vector icons for the Garda Wabah console.
// Every glyph is drawn on a 24x24 grid with currentColor strokes, so an icon
// inherits the state colour of the control that owns it and costs no request.
(function () {
  const P = {
    // HUD meters and clock
    day: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 11h18"/>',
    panic: '<path d="M12 3.5 21.5 20H2.5z"/><path d="M12 9.5v5M12 17.4h.01"/>',
    cash: '<rect x="2.5" y="6" width="19" height="13" rx="2.5"/><path d="M2.5 10.5h19"/><circle cx="17" cy="14.6" r="1.4"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16.2 5.3a3 3 0 0 1 0 5.4M17.8 20c0-2.5-1-4.6-2.6-5.8"/>',
    wait: '<path d="M7 3h10M7 21h10"/><path d="M7.5 3c0 4 4.5 5.5 4.5 9s-4.5 5-4.5 9M16.5 3c0 4-4.5 5.5-4.5 9s4.5 5 4.5 9"/>',
    // Controls
    guide: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.2a2.7 2.7 0 1 1 3.5 2.6c-.6.2-.9.8-.9 1.5v.3"/><path d="M12 17.2h.01"/>',
    pause: '<rect x="7" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2"/>',
    soundOn: '<path d="M4 9.4h3L12 5v14l-5-4.4H4z"/><path d="M16 8.6a5 5 0 0 1 0 6.8M18.6 6a8.6 8.6 0 0 1 0 12"/>',
    soundOff: '<path d="M4 9.4h3L12 5v14l-5-4.4H4z"/><path d="M16.5 9.5 21 15M21 9.5 16.5 15"/>',
    // Tabs
    tabMedis: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.6v8.8M7.6 12h8.8"/>',
    tabLingkungan: '<path d="M12 3s6.2 6.4 6.2 10.2a6.2 6.2 0 0 1-12.4 0C5.8 9.4 12 3 12 3z"/><path d="M9.4 14.2c.4 1.6 1.5 2.6 3 2.9"/>',
    tabTransportasi: '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6S14.4 18.2 12 20.6C9.6 18.2 8.4 15.3 8.4 12S9.6 5.8 12 3.4z"/>',
    tabSosial: '<path d="M4 10.2v3.6l11 4.2V6z"/><path d="M15 6.4 20 4v16l-5-2.4"/><path d="M7 14.4v4.2"/>',
    // Actions
    actRapid: '<circle cx="10.6" cy="10.6" r="6.2"/><path d="M15.2 15.2 21 21M10.6 7.8v5.6M7.8 10.6h5.6"/>',
    actIcu: '<path d="M12 20.2S4.6 15.6 4.6 10.4A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.4 3c0 5.2-7.4 9.8-7.4 9.8z"/>',
    actAntivirus: '<rect x="2.6" y="9" width="18.8" height="6" rx="3"/><path d="M12 9v6"/>',
    actVaksin: '<path d="M14.4 4 20 9.6M17.2 6.8 8.4 15.6l-4.8 1.2 1.2-4.8 8.8-8.8z"/><path d="M8.4 13.6 10.8 16"/>',
    actMasker: '<path d="M4 9c2.8-2 13.2-2 16 0v3.4c0 3.8-3.9 5.8-8 5.8s-8-2-8-5.8z"/><path d="M4 10.8 2.6 13l2.2 1.2M20 10.8 21.4 13l-2.2 1.2"/>',
    actAir: '<path d="M11 3.4s5.4 5.6 5.4 8.9a5.4 5.4 0 0 1-10.8 0C5.6 9 11 3.4 11 3.4z"/><path d="M18.4 15.2l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z"/>',
    actFogging: '<rect x="8.6" y="8.4" width="7" height="12" rx="2.2"/><path d="M10.4 5.2h3.4M4.6 10.6h2.2M17.4 10.6h2.2M3.4 15.6h2.4M18.4 15.6h2.4M10.6 12h2.8"/>',
    actDekon: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="8.2" r="1.9"/><circle cx="8.4" cy="15.2" r="1.9"/><circle cx="15.6" cy="15.2" r="1.9"/>',
    actLockdown: '<rect x="4.8" y="10.4" width="14.4" height="9.8" rx="2.2"/><path d="M8.4 10.4V8a3.6 3.6 0 0 1 7.2 0v2.4"/><path d="M12 14v2.6"/>',
    actRute: '<circle cx="12" cy="12" r="8.6"/><path d="M6 6 18 18"/>',
    actScreening: '<path d="M2.6 12h4.2l2-5.6 3 11.2 2-5.6h7.6"/>',
    actEdukasi: '<path d="M4 5.2h6.6a2 2 0 0 1 2 2v11.6a2 2 0 0 0-2-2H4z"/><path d="M20 5.2h-6.6a2 2 0 0 0-2 2v11.6a2 2 0 0 1 2-2H20z"/>',
    actStimulus: '<ellipse cx="12" cy="6.8" rx="6.8" ry="2.8"/><path d="M5.2 6.8v5c0 1.6 3 2.9 6.8 2.9s6.8-1.3 6.8-2.9v-5"/><path d="M5.2 11.8v5c0 1.6 3 2.9 6.8 2.9s6.8-1.3 6.8-2.9v-5"/>',
    actTim: '<path d="M13.4 2.8 6 13.4h5L10.6 21.2 18 10.6h-5z"/>',
    // Status and results
    statusAman: '<circle cx="12" cy="12" r="8.6"/><path d="M8 12.4 11 15.4 16.4 9.6"/>',
    statusWaspada: '<path d="M12 3.6 21 20H3z"/><path d="M12 10v4.4M12 17.2h.01"/>',
    statusMewabah: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="3.2"/><path d="M12 3.4v3.2M12 17.4v3.2M3.4 12h3.2M17.4 12h3.2"/>',
    statusKritis: '<path d="M12 3.4 21 6.8v5.6c0 4.6-3.7 7.6-9 9.2-5.3-1.6-9-4.6-9-9.2V6.8z"/><path d="M12 8.6v5.2M12 16.6h.01"/>',
    trophy: '<path d="M8 4h8v4.4a4 4 0 0 1-8 0z"/><path d="M8 5.2H5v1.8A3.2 3.2 0 0 0 8.2 10M16 5.2h3v1.8A3.2 3.2 0 0 1 15.8 10"/><path d="M12 12.4v4.8M9 20.2h6"/>',
    skull: '<path d="M6.2 11.2a5.8 5.8 0 1 1 11.6 0v3l-2 1v3.4H8.2V15l-2-1z"/><circle cx="9.6" cy="11" r="1.3"/><circle cx="14.4" cy="11" r="1.3"/>',
    chart: '<path d="M4 3.6V20.4h16.4"/><path d="M7.4 15.4l4-5 3 3 5.2-7"/>',
    shield: '<path d="M12 3 20 6v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M9.4 12 11.4 14 15 9.8"/>',
    virus: '<circle cx="12" cy="12" r="5.6"/><path d="M12 3.2v3M12 17.8v3M3.2 12h3M17.8 12h3M5.8 5.8l2.1 2.1M16.1 16.1l2.1 2.1M18.2 5.8l-2.1 2.1M7.9 16.1l-2.1 2.1"/>',
    droplet: '<path d="M12 3.4s6 6.4 6 10a6 6 0 0 1-12 0c0-3.6 6-10 6-10z"/>',
    bug: '<ellipse cx="12" cy="13.4" rx="3.4" ry="4.6"/><path d="M12 8.8V6M9 10 5.8 7.4M15 10l3.2-2.6M8.6 13H4.4M15.4 13h4.2M9 16.4 5.8 19M15 16.4l3.2 2.6"/><circle cx="12" cy="5.4" r="1.4"/>',
    spore: '<circle cx="9" cy="9" r="2.6"/><circle cx="15.4" cy="8.4" r="1.8"/><circle cx="14.6" cy="15" r="2.4"/><circle cx="8.2" cy="15.6" r="1.6"/><circle cx="12" cy="12" r="1.2"/>',
    paw: '<circle cx="7.2" cy="9" r="1.8"/><circle cx="11" cy="7.2" r="1.8"/><circle cx="15" cy="8.2" r="1.8"/><circle cx="17.6" cy="11.6" r="1.6"/><path d="M12.2 12.4c2.6 0 4.4 2 4.4 4.2s-2.4 3.2-4.4 3.2-4.4-1-4.4-3.2 1.8-4.2 4.4-4.2z"/>',
    hybrid: '<circle cx="9.6" cy="12" r="4.8"/><circle cx="14.4" cy="12" r="4.8"/><path d="M12 7.6v8.8"/>',
    megaphone: '<path d="M4 10.2v3.6l10.6 4V6.2z"/><path d="M14.6 6.6 19.4 4v16l-4.8-2.6"/><path d="M7.2 14.4v4"/>',
    lock: '<rect x="5" y="10.6" width="14" height="9.6" rx="2.2"/><path d="M8.6 10.6V8a3.4 3.4 0 0 1 6.8 0v2.6"/>',
    target: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="3.4"/><path d="M12 3.4v3M12 17.6v3M3.4 12h3M17.6 12h3"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 10.6v6M12 7.6h.01"/>',
  };

  function svg(name, cls) {
    const body = P[name] || P.info;
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"' +
      ' fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }

  window.GAICONS = { svg, has: (name) => Object.prototype.hasOwnProperty.call(P, name), names: Object.keys(P) };
})();
