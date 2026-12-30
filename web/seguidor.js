/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/* Sigue una cabeza cuando el detector deja de ver la cara. Usa copias pequeñas de los fotogramas, solo en memoria. */
(function (g) {
  'use strict';
  const NX = 18, NY = 23, N = NX * NY;
  const U = new Float32Array(N), V = new Float32Array(N), P = new Float32Array(N), tmp = new Float32Array(N * 2);
  let PT = 0;
  for (let i = 0; i < N; i++) {
    U[i] = (((i % NX) + 0.5) / NX) * 2 - 1;
    V[i] = ((Math.floor(i / NX) + 0.5) / NY) * 2 - 1;
    P[i] = Math.exp(-(U[i] * U[i] + V[i] * V[i]) * 0.8);
    PT += P[i];
  }
  // Brillo y color (rojo menos azul) de cada punto
  function empaqueta(rgba, w, h, t) {
    const d = new Uint8Array(w * h * 2);
    for (let i = 0, j = 0; j < d.length; i += 4, j += 2) {
      d[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
      d[j + 1] = 128 + ((rgba[i] - rgba[i + 2]) >> 1);
    }
    return { t: t, w: w, h: h, d: d };
  }
  // Zona de la cabeza con media 0 y norma 1, para que la luz no influya
  function muestra(f, x, y, mw, out) {
    const W = f.w, H = f.h, d = f.d, mh = mw * 1.3;
    let a = 0, b = 0, e = 0;
    for (let i = 0; i < N; i++) {
      const px = Math.min(W - 1, Math.max(0, Math.round(x + U[i] * mw)));
      const py = Math.min(H - 1, Math.max(0, Math.round(y + V[i] * mh)));
      const q = (py * W + px) * 2;
      out[i] = d[q];
      out[N + i] = d[q + 1];
      a += P[i] * d[q];
      b += P[i] * d[q + 1];
    }
    a /= PT;
    b /= PT;
    for (let i = 0; i < N; i++) {
      out[i] -= a;
      out[N + i] -= b;
      e += P[i] * (out[i] * out[i] + out[N + i] * out[N + i]);
    }
    const n = 1 / Math.sqrt(e || 1);
    for (let i = 0; i < N * 2; i++) out[i] *= n;
  }
  function parecido(a, b) {
    let s = 0;
    for (let i = 0; i < N; i++) s += P[i] * (a[i] * b[i] + a[N + i] * b[N + i]);
    return s;
  }
  // Copia muy pequeña y sin brillo medio, para medir cuánto se mueve la cámara
  function reduce(f) {
    if (f.m) return f.m;
    const q = Math.max(1, Math.round(Math.max(f.w, f.h) / 64)), w = Math.floor(f.w / q), h = Math.floor(f.h / q), v = new Float32Array(w * h);
    let s = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let a = 0;
      for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) a += f.d[((y * q + j) * f.w + x * q + i) * 2];
      v[y * w + x] = a / (q * q);
      s += v[y * w + x];
    }
    s /= w * h;
    for (let i = 0; i < v.length; i++) v[i] -= s;
    f.m = { q: q, w: w, h: h, v: v };
    return f.m;
  }
  // Lo que en a está en (x, y), en b está en (x + dx, y + dy)
  function camara(a, b) {
    if (a.c && a.c.has(b)) return a.c.get(b);
    const A = reduce(a), B = reduce(b), w = A.w, h = A.h, rx = Math.round(w * 0.35), ry = Math.round(h * 0.35);
    const dif = (dx, dy) => {
      const x0 = Math.max(0, -dx), x1 = Math.min(w, w - dx), y0 = Math.max(0, -dy), y1 = Math.min(h, h - dy);
      let s = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += Math.abs(A.v[y * w + x] - B.v[(y + dy) * w + x + dx]);
      return s / ((x1 - x0) * (y1 - y0));
    };
    const quieta = dif(0, 0);
    let m = { dx: 0, dy: 0, d: quieta };
    for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
      const d = dif(dx, dy);
      if (d < m.d) m = { dx: dx, dy: dy, d: d };
    }
    const r = m.d < quieta * 0.8 ? { dx: m.dx * A.q, dy: m.dy * A.q } : { dx: 0, dy: 0 };
    (a.c = a.c || new Map()).set(b, r);
    (b.c = b.c || new Map()).set(a, { dx: -r.dx, dy: -r.dy });
    return r;
  }
  // Busca la cabeza en el fotograma f, cerca de donde la cámara la ha llevado
  function paso(f, e, g) {
    const ox = e.x + g.dx, oy = e.y + g.dy;
    const R = Math.max(5, e.mw * 1.2);
    let m = null;
    const prueba = (x, y, k) => {
      muestra(f, x, y, e.mw * k, tmp);
      const s = parecido(tmp, e.prev);
      const lejos = ((x - ox) * (x - ox) + (y - oy) * (y - oy)) / (R * R);
      const nota = 0.75 * s + 0.25 * parecido(tmp, e.ini) - 0.05 * lejos - (k === 1 ? 0 : 0.01);
      if (!m || nota > m.nota) m = { x: x, y: y, k: k, s: s, nota: nota };
    };
    const cx = ox + e.vx, cy = oy + e.vy;
    let p = Math.max(1, e.mw / 4);
    prueba(ox, oy, 1);
    for (let dy = -R; dy <= R; dy += p) for (let dx = -R; dx <= R; dx += p) prueba(cx + dx, cy + dy, 1);
    for (p /= 2; p > 0.4; p /= 2) {
      const c = m;
      for (let j = 0; j < 9; j++) if (j !== 4) prueba(c.x + ((j % 3) - 1) * p, c.y + (Math.floor(j / 3) - 1) * p, 1);
    }
    const c = m;
    prueba(c.x, c.y, 0.95);
    prueba(c.x, c.y, 1.05);
    return m;
  }
  const PARECIDO = 0.62, VUELTA = 0.5, ESPERA = 25;
  // Avanza por tramos cortos. Cada tramo se recorre de ida y vuelta y solo vale si vuelve al punto de partida
  function sigue(frames, i0, dir, caja, o) {
    const W = frames[i0].w, H = frames[i0].h, base = caja.ancho / 2;
    const choca = o.choca || (() => false), tapada = o.tapada || (() => false);
    const nuevo = (i, x, y, mw) => {
      const e = { i: i, x: x, y: y, mw: mw, vx: 0, vy: 0, s: 1, ini: new Float32Array(N * 2), prev: new Float32Array(N * 2) };
      muestra(frames[i], x, y, mw, e.ini);
      e.prev.set(e.ini);
      return e;
    };
    const mueve = (e, i) => {
      const g = camara(frames[e.i], frames[i]), m = paso(frames[i], e, g);
      if (m.s < PARECIDO) return false;
      Object.assign(e, { i: i, s: m.s, vx: (m.x - e.x - g.dx) / 2, vy: (m.y - e.y - g.dy) / 2, x: m.x, y: m.y, mw: Math.min(base * 1.25, Math.max(base * 0.8, e.mw * m.k)) });
      muestra(frames[i], e.x, e.y, e.mw, e.prev);
      return true;
    };
    const guarda = (e) => ({ i: e.i, x: e.x, y: e.y, mw: e.mw, prev: e.prev.slice() });
    const repone = (e, a) => {
      Object.assign(e, { i: a.i, x: a.x, y: a.y, mw: a.mw, vx: 0, vy: 0 });
      e.prev.set(a.prev);
    };
    const oculta = (e) => e.s < 0.8 && tapada(e.i, e.x, e.y);
    const tope = (i) => (i < 0 || i >= frames.length ? 'extremo' : Math.abs(frames[i].t - frames[i0].t) > o.segundos ? 'limite' : '');
    const punto = (e) => ({ i: e.i, t: frames[e.i].t, x: e.x, y: e.y, ancho: e.mw * 2, s: e.s });
    const e = nuevo(i0, caja.x, caja.y, base), puntos = [];
    let fin = '';
    while (!fin) {
      const ini = guarda(e), tramo = [];
      let perdida = false;
      while (!fin && !perdida && tramo.length < 8) {
        const i = e.i + dir, a = guarda(e);
        fin = tope(i);
        if (fin) break;
        if (!mueve(e, i)) perdida = true;
        else if (e.x < 0 || e.y < 0 || e.x > W || e.y > H) fin = 'borde';
        else if (choca(i, e.x, e.y, e.mw * 2)) { tramo.push(punto(e)); fin = 'otra'; }
        else if (oculta(e)) { repone(e, a); perdida = true; }
        else tramo.push(punto(e));
      }
      if (tramo.length) {
        const u = tramo[tramo.length - 1], v = nuevo(u.i, u.x, u.y, u.ancho / 2);
        let bien = true;
        while (bien && v.i !== ini.i) bien = mueve(v, v.i - dir);
        if (!bien || Math.hypot(v.x - ini.x, v.y - ini.y) > ini.mw * VUELTA) { fin = 'vuelta'; break; }
        puntos.push(...tramo);
      }
      if (!perdida || fin) continue;
      // Puede que alguien la tape un momento: espera donde estaba y la busca otra vez
      const a = guarda(e);
      let ok = false;
      for (let n = 2; n <= ESPERA && !ok && !tope(a.i + dir * n); n++) {
        repone(e, a);
        if (!mueve(e, a.i + dir * n) || oculta(e)) continue;
        const v = nuevo(e.i, e.x, e.y, e.mw);
        ok = mueve(v, a.i) && Math.hypot(v.x - a.x, v.y - a.y) <= a.mw * VUELTA;
      }
      if (ok) puntos.push(punto(e));
      else fin = 'perdida';
    }
    return { puntos: puntos, fin: fin, parecido: puntos.reduce((m, p) => Math.min(m, p.s), 1) };
  }
  g.TapaSeguidor = { empaqueta: empaqueta, sigue: sigue, camara: camara };
  if (typeof module !== 'undefined') module.exports = g.TapaSeguidor;
})(typeof self !== 'undefined' ? self : globalThis);
