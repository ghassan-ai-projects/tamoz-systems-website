/* Tamoz privacy consent: banner + settings dialog + Google Analytics 4 (direct) or
   Google Tag Manager, with Consent Mode v2.
   No dependencies.

   Categories
     necessary   always on: stores this choice (localStorage "tamoz-consent", 12 months).
                 Strictly necessary, so it needs no consent itself (§ 25 (2) no. 2 TDDDG).
     statistics  Google Analytics 4 (GA_ID direct, or via GTM)  -> analytics_storage
     marketing   Google Ads, Meta Pixel, LinkedIn Insight Tag  -> ad_storage, ad_user_data, ad_personalization

   Nothing from Google, Meta or LinkedIn loads before consent. GTM itself is loaded only once
   the visitor allows at least one category (the GTM script already sends the IP address to
   Google, so it is not loaded on a "reject"). Consent Mode defaults are all "denied" and are
   updated from the stored choice before GTM starts.

   In GTM (Admin > Container settings > "Enable consent overview"):
     - GA4 tags: require analytics_storage.
     - Google Ads tags: built-in consent checks (ad_storage, ad_user_data, ad_personalization).
     - Meta Pixel and LinkedIn Insight Tag (no built-in consent checks): set
       "Require additional consent" = ad_storage, or fire them on the custom event
       "tamoz_consent" / "gtm.js" with the dataLayer variable consent.marketing = true.
   On every page view with consent, and after each decision, the dataLayer gets
     { event: 'tamoz_consent', consent: { statistics: bool, marketing: bool } }.

   Tags placed directly in a page (without GTM) must be gated:
     <script type="text/plain" data-consent="marketing" src="..."></script>
   They are activated only for an allowed category.

   On withdrawal the first-party cookies of these tools are deleted and the page reloads,
   so already-running scripts stop. Third-party cookies (on google.com, facebook.com,
   linkedin.com) can only be deleted by the visitor in their browser.

   While no tool is installed (GA_ID and GTM_ID empty, no gated tag in the page) there is no banner,
   the settings buttons stay hidden and an older stored choice is deleted.

   Adding a tool: describe it in privacy.html and in CATEGORIES, then bump VERSION so
   everyone is asked again. Any element with [data-consent-settings] reopens the settings. */
(function () {
  'use strict';

  var GA_ID = 'G-MQSLPWFSFK';  // e.g. 'G-XXXXXXXXXX'; loaded directly after "Statistics" consent
  var GTM_ID = '';            // e.g. 'GTM-XXXXXXX'; empty = no GTM is loaded
  var KEY = 'tamoz-consent';
  var VERSION = 3;            // bump to ask everyone again
  var MAX_AGE = 365 * 24 * 60 * 60 * 1000;
  var PRIVACY = '/privacy.html';

  var CATEGORIES = [
    {
      id: 'statistics',
      title: 'Statistics',
      text: 'Google Analytics: helps us see how the site is used.',
      signals: ['analytics_storage'],
      cookies: /^(_ga|_gid|_gat)/
    },
    {
      id: 'marketing',
      title: 'Marketing',
      text: 'Google Ads, Meta and LinkedIn: measure our ads and show them to you elsewhere.',
      signals: ['ad_storage', 'ad_user_data', 'ad_personalization'],
      cookies: /^(_gcl|_gac|_fbp|_fbc|li_fat_id|li_gc|_uetsid|_uetvid)/
    }
  ];

  var legal = /^\/(imprint|privacy)(\.html)?$/.test(location.pathname);
  var current = read();
  var banner, overlay, dialog, lastFocus, gtmLoaded = false, gaLoaded = false;

  // A category is offered only when a tool for it is installed.
  function hasTool(id) {
    return !!GTM_ID || (id === 'statistics' && !!GA_ID) ||
      !!document.querySelector('script[type="text/plain"][data-consent="' + id + '"]');
  }
  function active() { return CATEGORIES.filter(function (cat) { return hasTool(cat.id); }); }

  /* ---------- Google Consent Mode v2: defaults before anything loads ---------- */
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    functionality_storage: 'denied',
    personalization_storage: 'denied',
    security_storage: 'granted',
    wait_for_update: 500
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'url_passthrough', false);

  function signals(c) {
    var s = {};
    CATEGORIES.forEach(function (cat) {
      cat.signals.forEach(function (k) { s[k] = c[cat.id] ? 'granted' : 'denied'; });
    });
    return s;
  }
  function any(c) { return !!c && CATEGORIES.some(function (cat) { return c[cat.id]; }); }
  function choice(c) {
    var o = {};
    CATEGORIES.forEach(function (cat) { o[cat.id] = !!c[cat.id]; });
    return o;
  }

  function loadGTM() {
    if (gtmLoaded || !GTM_ID || !any(current)) return;
    gtmLoaded = true;
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM_ID);
    document.head.appendChild(s);
  }

  // Google Analytics 4 without GTM: only after "Statistics" consent.
  function loadGA() {
    if (gaLoaded || !GA_ID || !current || !current.statistics) return;
    gaLoaded = true;
    gtag('js', new Date());
    gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  }

  /* ---------- storage ---------- */
  function read() {
    try {
      var c = JSON.parse(localStorage.getItem(KEY));
      if (!c || c.v !== VERSION || Date.now() - Date.parse(c.ts) > MAX_AGE) return null;
      return c;
    } catch (e) { return null; }
  }
  function write(c) {
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* private mode: ask again next time */ }
  }

  // Delete first-party cookies of a withdrawn category on every domain level they may sit on.
  function purge(cat) {
    var parts = location.hostname.split('.');
    var domains = [''];
    for (var i = 0; i < parts.length - 1; i++) {
      var d = parts.slice(i).join('.');
      domains.push('; domain=' + d, '; domain=.' + d);
    }
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (!name || !cat.cookies.test(name)) return;
      domains.forEach(function (d) { document.cookie = name + '=; Max-Age=0; path=/' + d; });
    });
    try {
      Object.keys(localStorage).forEach(function (k) { if (cat.cookies.test(k)) localStorage.removeItem(k); });
    } catch (e) { /* ignore */ }
  }

  /* ---------- gated inline/direct scripts ---------- */
  function activate() {
    if (!current) return;
    var nodes = document.querySelectorAll('script[type="text/plain"][data-consent]');
    Array.prototype.forEach.call(nodes, function (old) {
      if (!current[old.getAttribute('data-consent')]) return;
      var s = document.createElement('script');
      Array.prototype.forEach.call(old.attributes, function (a) {
        if (a.name !== 'type' && a.name !== 'data-consent') s.setAttribute(a.name, a.value);
      });
      s.text = old.text;
      old.parentNode.replaceChild(s, old);
    });
  }

  function apply() {
    if (!current) return;
    gtag('consent', 'update', signals(current));
    window.dataLayer.push({ event: 'tamoz_consent', consent: choice(current) });
    loadGTM();
    loadGA();
    activate();
  }

  // A returning visitor's choice is applied before GTM loads, so "All Pages" tags see it.
  apply();

  function decide(c) {
    var prev = current;
    current = choice(c);
    current.v = VERSION;
    current.ts = new Date().toISOString();
    write(current);
    hideBanner();
    closeSettings();
    var withdrawn = prev && CATEGORIES.filter(function (cat) { return prev[cat.id] && !current[cat.id]; });
    if (withdrawn && withdrawn.length) {
      gtag('consent', 'update', signals(current));
      withdrawn.forEach(purge);
      // Scripts that already run can't be unloaded: start fresh with the new choice.
      location.reload();
      return;
    }
    apply();
    document.dispatchEvent(new CustomEvent('tamoz:consent', { detail: current }));
  }
  function all(on) {
    var c = {};
    active().forEach(function (cat) { c[cat.id] = on; });
    return c;
  }

  /* ---------- UI ---------- */
  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  function setInert(on) {
    Array.prototype.forEach.call(document.body.children, function (n) {
      if (n === banner || n === overlay || n === dialog || n.tagName === 'SCRIPT') return;
      if (on) n.setAttribute('inert', '');
      else n.removeAttribute('inert');
    });
  }

  function buildBanner() {
    var blocking = !legal;
    banner = el(
      '<section class="tc-banner' + (blocking ? ' tc-banner--blocking' : '') + '" role="dialog"' +
        (blocking ? ' aria-modal="true"' : '') + ' aria-labelledby="tc-title" aria-describedby="tc-text" tabindex="-1">' +
        '<p class="tc-eyebrow">Privacy</p>' +
        '<h2 class="tc-title" id="tc-title">Cookies</h2>' +
        '<p class="tc-text" id="tc-text">We use cookies for ' + active().map(function (c) { return c.title.toLowerCase(); }).join(' and ') + ', but only if you agree. You can change your choice any time under “Privacy settings”. ' +
          '<a href="' + PRIVACY + '">Privacy policy</a> · <a href="/imprint.html">Imprint</a></p>' +
        '<div class="tc-actions">' +
          '<button type="button" class="tc-btn tc-btn--quiet" data-tc="settings">Settings</button>' +
          '<button type="button" class="tc-btn" data-tc="reject">Reject optional</button>' +
          '<button type="button" class="tc-btn" data-tc="accept">Accept all</button>' +
        '</div>' +
      '</section>'
    );
    banner.addEventListener('click', onAction);
    if (blocking) {
      overlay = el('<div class="tc-overlay" aria-hidden="true"></div>');
      document.body.appendChild(overlay);
      document.documentElement.classList.add('tc-locked');
    }
    document.body.appendChild(banner);
    if (blocking) setInert(true);
    requestAnimationFrame(function () {
      banner.classList.add('is-visible');
      if (overlay) overlay.classList.add('is-visible');
      if (blocking) banner.focus({ preventScroll: true });
    });
  }

  function hideBanner() {
    if (!banner) return;
    var b = banner, o = overlay;
    banner = overlay = null;
    b.classList.remove('is-visible');
    if (o) {
      o.classList.remove('is-visible');
      document.documentElement.classList.remove('tc-locked');
      setInert(false);
    }
    setTimeout(function () { b.remove(); if (o) o.remove(); }, 350);
  }

  function row(id, title, text, locked) {
    return '<div class="tc-cat">' +
      '<div class="tc-cat__head">' +
        (locked
          ? '<span class="tc-cat__title">' + title + '</span>'
          : '<label class="tc-cat__title" for="tc-' + id + '">' + title + '</label>') +
        (locked
          ? '<span class="tc-cat__always">Always on</span>'
          : '<input class="tc-switch" type="checkbox" role="switch" id="tc-' + id + '" data-cat="' + id + '">') +
      '</div>' +
      '<p>' + text + '</p>' +
    '</div>';
  }

  function buildDialog() {
    dialog = el(
      '<dialog class="tc-dialog" aria-labelledby="tc-dialog-title">' +
        '<div class="tc-dialog__inner">' +
          '<button type="button" class="tc-close" data-tc="close" aria-label="Close">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
          '</button>' +
          '<p class="tc-eyebrow">Privacy settings</p>' +
          '<h2 class="tc-title" id="tc-dialog-title">Choose what may run</h2>' +
          '<p class="tc-text">You can change this any time. Details in the <a href="' + PRIVACY + '#cookies">privacy policy</a>.</p>' +
          row('necessary', 'Necessary',
            'Remembers your choice.', true) +
          active().map(function (c) { return row(c.id, c.title, c.text, false); }).join('') +
          '<div class="tc-actions">' +
            '<button type="button" class="tc-btn tc-btn--quiet" data-tc="save">Save selection</button>' +
            '<button type="button" class="tc-btn" data-tc="reject">Reject optional</button>' +
            '<button type="button" class="tc-btn" data-tc="accept">Accept all</button>' +
          '</div>' +
        '</div>' +
      '</dialog>'
    );
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) { closeSettings(); return; } // backdrop click
      onAction(e);
    });
    dialog.addEventListener('close', function () {
      if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    });
    document.body.appendChild(dialog);
  }

  function openSettings() {
    if (!dialog) buildDialog();
    var c = current || {};
    active().forEach(function (cat) {
      dialog.querySelector('[data-cat="' + cat.id + '"]').checked = !!c[cat.id];
    });
    lastFocus = document.activeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeSettings() {
    if (!dialog) return;
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function onAction(e) {
    var btn = e.target.closest('[data-tc]');
    if (!btn) return;
    var action = btn.getAttribute('data-tc');
    if (action === 'settings') openSettings();
    else if (action === 'close') closeSettings();
    else if (action === 'accept') decide(all(true));
    else if (action === 'reject') decide(all(false));
    else if (action === 'save') {
      var c = {};
      active().forEach(function (cat) { c[cat.id] = dialog.querySelector('[data-cat="' + cat.id + '"]').checked; });
      decide(c);
    }
  }

  // Nothing to ask about until a tool is installed: no banner, no settings, nothing stored.
  function installed() {
    return active().length > 0;
  }

  function init() {
    if (!installed()) {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      return;
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-consent-settings][hidden]'), function (b) { b.hidden = false; });
    activate(); // page scripts parsed after this file ran
    if (!current) buildBanner();
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-consent-settings]');
      if (!t) return;
      e.preventDefault();
      openSettings();
    });
  }

  window.tamozConsent = {
    open: openSettings,
    get: function () { return current; },
    pending: function () { return !current; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
