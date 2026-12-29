/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
(function () {
  try {
    var pref = localStorage.getItem('anonify_theme_v1') || 'dark';
    var eff = pref === 'auto'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : (pref === 'light' ? 'light' : 'dark');
    document.documentElement.dataset.theme = eff;
    document.documentElement.style.colorScheme = eff;
    var m = document.getElementById('metaThemeColor');
    if (m) m.setAttribute('content', eff === 'light' ? '#f2f4f8' : '#0a0a0e');
    var cPref = localStorage.getItem('anonify_contrast_v1') || 'auto';
    var cEff = (cPref === 'high' || (cPref === 'auto' && window.matchMedia && window.matchMedia('(prefers-contrast: more)').matches)) ? 'high' : 'normal';
    document.documentElement.dataset.contrast = cEff;
    var ts = localStorage.getItem('anonify_text_scale_v1') || '100';
    if (ts !== '100' && ts !== '115' && ts !== '130') ts = '100';
    document.documentElement.dataset.textScale = ts;
  } catch (e) {}
})();
