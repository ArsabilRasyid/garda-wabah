// Boot lokalisasi Bahasa Indonesia untuk Garda Wabah.
(() => {
  const requested = new URLSearchParams(location.search).get('lang');
  const lang = requested && /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(requested)
    ? requested
    : (document.documentElement.getAttribute('lang') || 'id');
  document.documentElement.lang = lang;

  window.GAI18n = fetch(new URL(`i18n/${lang}.json`, document.currentScript.src))
    .then((response) => {
      if (!response.ok) return fetch(new URL('i18n/id.json', document.currentScript.src)).then((r) => r.json());
      return response.json();
    })
    .then((table) => {
      function t(key, vars = {}) {
        const raw = Object.hasOwn(table, key) ? table[key] : key;
        return String(raw).replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`));
      }
      for (const element of document.querySelectorAll('[data-i18n]')) {
        element.textContent = t(element.dataset.i18n);
      }
      for (const element of document.querySelectorAll('[data-i18n-label]')) {
        element.setAttribute('aria-label', t(element.dataset.i18nLabel));
      }
      return t;
    });
})();
