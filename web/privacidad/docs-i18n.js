/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
(function () {
  'use strict';

  var STORAGE_KEY = 'anonify_lang_v1';
  var DOCS_VER = '1.36';
  var CF_URL = 'https://www.cloudflare.com/privacypolicy/';
  var AEPD_URL = 'https://www.aepd.es/';
  var ICO_URL = 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/';
  var DPC_URL = 'https://www.dataprotection.ie/en/dpc-guidance/fundamentals-child-oriented-approach-data-processing';
  var CNIL_URL = 'https://cnil.fr/en/sharing-photos-and-videos-your-child-social-networks-what-risks';
  var GARANTE_URL = 'https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9862214';
  var INCIBE_URL = 'https://www.incibe.es/menores/tematicas/sharenting';

  var LANGS = [
    { code: 'oc', name: 'Occitan (aranés)' },
    { code: 'ast', name: 'Asturianu' },
    { code: 'id', name: 'Bahasa Indonesia' },
    { code: 'ca', name: 'Català' },
    { code: 'cs', name: 'Čeština' },
    { code: 'cy', name: 'Cymraeg' },
    { code: 'da', name: 'Dansk' },
    { code: 'de', name: 'Deutsch' },
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Español' },
    { code: 'eu', name: 'Euskara' },
    { code: 'fr', name: 'Français' },
    { code: 'ga', name: 'Gaeilge' },
    { code: 'gd', name: 'Gàidhlig' },
    { code: 'gl', name: 'Galego' },
    { code: 'it', name: 'Italiano' },
    { code: 'hu', name: 'Magyar' },
    { code: 'nl', name: 'Nederlands' },
    { code: 'nb', name: 'Norsk (Bokmål)' },
    { code: 'pl', name: 'Polski' },
    { code: 'pt', name: 'Português (Portugal)' },
    { code: 'pt-BR', name: 'Português (Brasil)' },
    { code: 'ro', name: 'Română' },
    { code: 'fi', name: 'Suomi' },
    { code: 'sv', name: 'Svenska' },
    { code: 'vi', name: 'Tiếng Việt' },
    { code: 'tr', name: 'Türkçe' },
    { code: 'nl-BE', name: 'Vlaams (België)' },
    { code: 'el', name: 'Ελληνικά' },
    { code: 'ru', name: 'Русский' },
    { code: 'uk', name: 'Українська' },
    { code: 'he', name: 'עברית', rtl: true },
    { code: 'ar', name: 'العربية', rtl: true },
    { code: 'hi', name: 'हिन्दी' },
    { code: 'th', name: 'ไทย' },
    { code: 'ko', name: '한국어' },
    { code: 'ja', name: '日本語' },
    { code: 'zh', name: '中文 (简体)' },
    { code: 'zh-TW', name: '繁體中文' }
  ];

  var VALID = {};
  LANGS.forEach(function (l) { VALID[l.code.toLowerCase()] = l; });
  var ALIASES = {
    iw: 'he',
    vls: 'nl-BE',
    'nl-be': 'nl-BE',
    'zh-tw': 'zh-TW',
    'zh-hk': 'zh-TW',
    'zh-mo': 'zh-TW',
    'zh-hant': 'zh-TW',
    aran: 'oc',
    no: 'nb',
    nn: 'nb',
    in: 'id'
  };

  window.TAPA_DOC_PACKS = window.TAPA_DOC_PACKS || {};

  function normalizeCode(raw) {
    if (!raw) return null;
    var c = String(raw).toLowerCase().trim().replace(/_/g, '-');
    if (ALIASES[c]) return ALIASES[c];
    if (c.indexOf('zh-hant-') === 0) return 'zh-TW';
    if (c.indexOf('iw-') === 0) return 'he';
    if (c.indexOf('vls-') === 0) return 'nl-BE';
    if (c.indexOf('oc-') === 0) return 'oc';
    if (c.indexOf('ast-') === 0) return 'ast';
    if (VALID[c]) return VALID[c].code;
    var base = c.split('-')[0];
    if (ALIASES[base]) return ALIASES[base];
    if (VALID[base]) return VALID[base].code;
    return null;
  }

  function detectLang() {
    try {
      var qs = new URLSearchParams(window.location.search);
      var qLang = normalizeCode(qs.get('lang'));
      if (qLang) return qLang;
    } catch (e) {}
    try {
      var saved = normalizeCode(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (e) {}
    var prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'es'];
    for (var i = 0; i < prefs.length; i++) {
      var m = normalizeCode(prefs[i]);
      if (m) return m;
    }
    return 'es';
  }

  function isRTL(code) {
    var l = VALID[String(code || '').toLowerCase()];
    return !!(l && l.rtl);
  }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'className') node.className = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function appendLinkedText(parent, template, links) {
    var s = String(template || '');
    var parts = [s];
    Object.keys(links).forEach(function (token) {
      var next = [];
      parts.forEach(function (item) {
        if (typeof item !== 'string') { next.push(item); return; }
        var idx = item.indexOf(token);
        if (idx < 0) { next.push(item); return; }
        var before = item.slice(0, idx);
        var after = item.slice(idx + token.length);
        if (before) next.push(before);
        next.push(links[token]());
        if (after) next.push(after);
      });
      parts = next;
    });
    parts.forEach(function (p) {
      if (typeof p === 'string') parent.appendChild(document.createTextNode(p));
      else parent.appendChild(p);
    });
  }

  function renderNav(navEl, docType, pack, curCode, onSelect) {
    navEl.innerHTML = '';
    navEl.setAttribute('aria-label', pack.langLabel || 'Language');
    var linksWrap = el('div', { className: 'doc-nav-links' });
    linksWrap.appendChild(el('a', { href: '../' }, 'Anonify'));
    linksWrap.appendChild(el('span', { 'aria-hidden': 'true' }, '·'));
    if (docType === 'privacy') {
      linksWrap.appendChild(el('a', { href: '../menores/' }, pack.navMinors));
    } else {
      linksWrap.appendChild(el('a', { href: '../privacidad/' }, pack.navPrivacy));
    }
    navEl.appendChild(linksWrap);

    var wrap = el('label', { className: 'doc-lang-wrap' });
    wrap.appendChild(el('span', { 'aria-hidden': 'true' }, '🌐'));
    var sel = el('select', { className: 'doc-lang-select', 'aria-label': pack.langLabel || 'Language' });
    LANGS.forEach(function (l) {
      var opt = el('option', { value: l.code }, l.name);
      if (l.code === curCode) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function () {
      try { localStorage.setItem(STORAGE_KEY, sel.value); } catch (e) {}
      onSelect(sel.value);
    });
    wrap.appendChild(sel);
    navEl.appendChild(wrap);
  }

  function renderPrivacy(root, p, notice) {
    root.innerHTML = '';
    root.appendChild(el('h1', null, p.title));
    root.appendChild(el('p', null, p.updated));
    if (notice) root.appendChild(el('p', { className: 'doc-notice' }, notice));
    root.appendChild(el('h2', null, p.hResp));
    root.appendChild(el('p', null, p.resp));
    root.appendChild(el('h2', null, p.hVideos));
    root.appendChild(el('p', null, p.videos));
    root.appendChild(el('h2', null, p.hFaces));
    root.appendChild(el('p', null, p.faces));
    root.appendChild(el('h2', null, p.hStored));
    root.appendChild(el('p', null, p.stored));
    root.appendChild(el('h2', { id: 'cookies' }, p.hCookies));
    root.appendChild(el('p', null, p.cookies));
    root.appendChild(el('h2', null, p.hHost));
    var hp = el('p');
    appendLinkedText(hp, p.host, {
      '{cf}': function () { return el('a', { href: CF_URL, rel: 'noopener noreferrer' }, p.cfLabel); }
    });
    root.appendChild(hp);
    root.appendChild(el('h2', null, p.hRights));
    var rp = el('p');
    appendLinkedText(rp, p.rights, {
      '{aepd}': function () { return el('a', { href: AEPD_URL, rel: 'noopener noreferrer' }, 'AEPD'); }
    });
    root.appendChild(rp);
  }

  function renderGuide(root, g, notice) {
    root.innerHTML = '';
    root.appendChild(el('h1', null, g.title));
    root.appendChild(el('p', null, g.intro));
    if (notice) root.appendChild(el('p', { className: 'doc-notice' }, notice));
    var ol = el('ol', { className: 'guia-pasos' });
    g.steps.forEach(function (s, i) {
      var li = el('li');
      li.appendChild(el('h2', null, (i + 1) + '. ' + s[0]));
      li.appendChild(el('p', null, s[1]));
      if (i < 5) li.appendChild(el('img', { src: 'paso' + (i + 1) + '.jpg', alt: '', loading: 'lazy' }));
      ol.appendChild(li);
    });
    root.appendChild(ol);
    root.appendChild(el('a', { className: 'guia-abrir', href: '../' }, g.open));
  }

  function renderMinors(root, m, notice) {
    root.innerHTML = '';
    root.appendChild(el('h1', null, m.title));
    root.appendChild(el('p', null, m.updated));
    if (notice) root.appendChild(el('p', { className: 'doc-notice' }, notice));
    root.appendChild(el('p', null, m.intro));
    root.appendChild(el('h2', null, m.hKids));
    root.appendChild(el('p', null, m.kids));
    root.appendChild(el('h2', null, m.hRisks));
    var ul = el('ul', { className: 'doc-list' });
    m.risks.forEach(function (pair) {
      var li = el('li');
      li.appendChild(el('strong', null, pair[0] + ' '));
      li.appendChild(document.createTextNode(pair[1]));
      ul.appendChild(li);
    });
    root.appendChild(ul);
    root.appendChild(el('h2', null, m.hStandards));
    var sp = el('p');
    appendLinkedText(sp, m.standardsIntro, {
      '{ico}': function () { return el('a', { href: ICO_URL, rel: 'noopener noreferrer' }, m.icoLabel); }
    });
    root.appendChild(sp);
    var ol = el('ol', { className: 'doc-list' });
    m.standards.forEach(function (pair) {
      var li = el('li');
      li.appendChild(el('strong', null, pair[0] + ' '));
      li.appendChild(document.createTextNode(pair[1]));
      ol.appendChild(li);
    });
    root.appendChild(ol);
    if (m.hOther) {
      root.appendChild(el('h2', null, m.hOther));
      if (m.otherDpc) {
        var dp = el('p');
        appendLinkedText(dp, m.otherDpc, {
          '{dpc}': function () { return el('a', { href: DPC_URL, target: '_blank', rel: 'noopener noreferrer' }, m.dpcLabel); }
        });
        root.appendChild(dp);
      }
      if (m.otherAdvice) {
        var ap = el('p');
        appendLinkedText(ap, m.otherAdvice, {
          '{cnil}': function () { return el('a', { href: CNIL_URL, target: '_blank', rel: 'noopener noreferrer' }, 'CNIL'); },
          '{garante}': function () { return el('a', { href: GARANTE_URL, target: '_blank', rel: 'noopener noreferrer' }, 'Garante'); },
          '{incibe}': function () { return el('a', { href: INCIBE_URL, target: '_blank', rel: 'noopener noreferrer' }, 'INCIBE'); }
        });
        root.appendChild(ap);
      }
    }
  }

  var mainEl = document.querySelector('main[data-doc]');
  if (!mainEl) return;
  var docType = mainEl.getAttribute('data-doc');
  var navEl = document.getElementById('docNav');
  var liveEl = document.getElementById('docLive');
  var staticEl = document.getElementById('docStatic');
  var basePath = 'i18n/';

  function loadPack(code) {
    if (window.TAPA_DOC_PACKS[code]) return Promise.resolve(window.TAPA_DOC_PACKS[code]);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = basePath + code + '.js?v=' + DOCS_VER;
      s.onload = function () {
        if (window.TAPA_DOC_PACKS[code]) resolve(window.TAPA_DOC_PACKS[code]);
        else reject(new Error('missing pack ' + code));
      };
      s.onerror = function () { s.remove(); reject(new Error('failed pack ' + code)); };
      document.head.appendChild(s);
    });
  }

  function showLang(code) {
    var norm = normalizeCode(code) || 'es';
    loadPack(norm).then(function (pack) {
      document.documentElement.lang = norm;
      document.documentElement.dir = isRTL(norm) ? 'rtl' : 'ltr';
      var content = docType === 'privacy' ? pack.privacy : (docType === 'guide' ? pack.guide : pack.minors);
      document.title = content.title + ' · Anonify';
      renderNav(navEl, docType, pack, norm, showLang);
      if (docType === 'privacy') renderPrivacy(liveEl, content, pack.notice);
      else if (docType === 'guide') renderGuide(liveEl, content, pack.notice);
      else renderMinors(liveEl, content, pack.notice);
      liveEl.classList.remove('hidden');
      if (staticEl) staticEl.classList.add('hidden');
      if (window.location.hash === '#cookies') {
        var cEl = document.getElementById('cookies');
        if (cEl && cEl.scrollIntoView) cEl.scrollIntoView();
      }
    }).catch(function () {
      if (staticEl) staticEl.classList.remove('hidden');
      if (liveEl) liveEl.classList.add('hidden');
    });
  }

  showLang(detectLang());
})();
