/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
const CACHE_NAME = 'anonify-local-v1.50';
const ROOT_PATH = new URL('./', self.location.href).pathname;
const ML_CACHE_NAME = 'anonify-ml-v1';
const ASSETS = [
  './',
  './theme-init.js',
  './styles.css',
  './compositor.js',
  './datos.js',
  './voice-fx.js',
  './exporter.js',
  './metadata-inspector.js',
  './frames.worker.js',
  './export.worker.js',
  './faces.worker.js',
  './yunet.worker.js',
  './seguidor.js',
  './i18n.js',
  './app.js',
  './gif-decoder.js',
  './mediabunny.min.js',
  './mediabunny.worker.js',
  './manifest.webmanifest',
  './ejemplo.jpg',
  './THIRD-PARTY-LICENSES.txt',
  './privacidad/',
  './privacidad/estilo.css',
  './privacidad/docs-i18n.js',
  './privacidad/i18n/ar.js',
  './privacidad/i18n/ast.js',
  './privacidad/i18n/ca.js',
  './privacidad/i18n/cs.js',
  './privacidad/i18n/cy.js',
  './privacidad/i18n/da.js',
  './privacidad/i18n/de.js',
  './privacidad/i18n/el.js',
  './privacidad/i18n/en.js',
  './privacidad/i18n/eu.js',
  './privacidad/i18n/fi.js',
  './privacidad/i18n/fr.js',
  './privacidad/i18n/ga.js',
  './privacidad/i18n/gd.js',
  './privacidad/i18n/gl.js',
  './privacidad/i18n/he.js',
  './privacidad/i18n/hi.js',
  './privacidad/i18n/hu.js',
  './privacidad/i18n/id.js',
  './privacidad/i18n/it.js',
  './privacidad/i18n/ja.js',
  './privacidad/i18n/ko.js',
  './privacidad/i18n/nb.js',
  './privacidad/i18n/nl-BE.js',
  './privacidad/i18n/nl.js',
  './privacidad/i18n/oc.js',
  './privacidad/i18n/pl.js',
  './privacidad/i18n/pt.js',
  './privacidad/i18n/pt-BR.js',
  './privacidad/i18n/ro.js',
  './privacidad/i18n/ru.js',
  './privacidad/i18n/sv.js',
  './privacidad/i18n/th.js',
  './privacidad/i18n/tr.js',
  './privacidad/i18n/uk.js',
  './privacidad/i18n/vi.js',
  './privacidad/i18n/zh-TW.js',
  './privacidad/i18n/zh.js',
  './privacidad/i18n/es.js',
  './menores/',
  './menores/i18n/ar.js',
  './menores/i18n/ast.js',
  './menores/i18n/ca.js',
  './menores/i18n/cs.js',
  './menores/i18n/cy.js',
  './menores/i18n/da.js',
  './menores/i18n/de.js',
  './menores/i18n/el.js',
  './menores/i18n/en.js',
  './menores/i18n/es.js',
  './menores/i18n/eu.js',
  './menores/i18n/fi.js',
  './menores/i18n/fr.js',
  './menores/i18n/ga.js',
  './menores/i18n/gd.js',
  './menores/i18n/gl.js',
  './menores/i18n/he.js',
  './menores/i18n/hi.js',
  './menores/i18n/hu.js',
  './menores/i18n/id.js',
  './menores/i18n/it.js',
  './menores/i18n/ja.js',
  './menores/i18n/ko.js',
  './menores/i18n/nb.js',
  './menores/i18n/nl-BE.js',
  './menores/i18n/nl.js',
  './menores/i18n/oc.js',
  './menores/i18n/pl.js',
  './menores/i18n/pt.js',
  './menores/i18n/pt-BR.js',
  './menores/i18n/ro.js',
  './menores/i18n/ru.js',
  './menores/i18n/sv.js',
  './menores/i18n/th.js',
  './menores/i18n/tr.js',
  './menores/i18n/uk.js',
  './menores/i18n/vi.js',
  './menores/i18n/zh-TW.js',
  './menores/i18n/zh.js',
  './icon.svg?v=3',
  './apple-touch-icon.png?v=3',
  './icon-192.png?v=3',
  './icon-512.png?v=3',
  './lang/ar.js',
  './lang/ast.js',
  './lang/ca.js',
  './lang/cs.js',
  './lang/cy.js',
  './lang/da.js',
  './lang/de.js',
  './lang/el.js',
  './lang/en.js',
  './lang/eu.js',
  './lang/fi.js',
  './lang/fr.js',
  './lang/ga.js',
  './lang/gd.js',
  './lang/gl.js',
  './lang/he.js',
  './lang/hi.js',
  './lang/hu.js',
  './lang/id.js',
  './lang/it.js',
  './lang/ja.js',
  './lang/ko.js',
  './lang/nb.js',
  './lang/nl-BE.js',
  './lang/nl.js',
  './lang/oc.js',
  './lang/pl.js',
  './lang/pt.js',
  './lang/pt-BR.js',
  './lang/ro.js',
  './lang/ru.js',
  './lang/sv.js',
  './lang/th.js',
  './lang/tr.js',
  './lang/uk.js',
  './lang/vi.js',
  './lang/zh-TW.js',
  './lang/zh.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => (k.startsWith('anonify-') || k.startsWith('tapacaras-')) && k !== CACHE_NAME && k !== ML_CACHE_NAME).map((k) => caches.delete(k)));
    // El motor antiguo de YuNet ocupaba 12 MB: se borra del aparato
    const ml = await caches.open(ML_CACHE_NAME);
    await Promise.all((await ml.keys()).filter((r) => r.url.includes('/mediapipe/yunet/')).map((r) => ml.delete(r)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/') || url.pathname.endsWith('/sw.js')) return;

  if (url.pathname.includes('/mediapipe/') || url.pathname.includes('mediabunny-aac-encoder')) {
    event.respondWith(
      caches.open(ML_CACHE_NAME).then((mlCache) =>
        mlCache.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).then((res) => {
            if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
              mlCache.put(event.request, res.clone());
            }
            return res;
          });
        })
      )
    );
    return;
  }

  if (event.request.mode === 'navigate') {
    const esRaiz = url.pathname === ROOT_PATH;
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        (esRaiz ? cache.match('./') : cache.match(event.request, { ignoreSearch: true }))
          .then((c) => c || fetch(event.request).then((res) => {
            if (res && res.status === 200 && res.type === 'basic' && esRaiz) {
              cache.put('./', res.clone());
            }
            return res;
          }))
          .catch(() => cache.match('./'))
      )
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request, url.pathname.includes('/lang/') ? { ignoreSearch: true } : undefined).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
            cache.put(event.request, res.clone());
          }
          return res;
        });
      })
    )
  );
});
