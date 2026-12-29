/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
const fs = require('fs'), v = process.argv[2];
if (!/^\d+\.\d+$/.test(v || '')) { console.log('Uso: node version.cjs 1.1'); process.exit(1); }
const re = /((?:APP|LANG|WORKER|DOCS)_VER = '|CACHE_NAME = '[a-z-]+-v|· v)\d+\.\d+/g;
let n = 0;
for (const f of ['app.js', 'index.html', 'i18n.js', 'sw.js', 'faces.worker.js', 'export.worker.js', 'frames.worker.js', 'privacidad/docs-i18n.js']) {
  const p = 'web/' + f;
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(re, (m, a) => { n++; return a + v; }));
}
console.log('Versión', v, 'en', n, 'sitios');
