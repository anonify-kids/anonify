/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/* Pinta las máscaras directamente sobre los datos del fotograma (NV12 o I420), sin pasar por un lienzo. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // Brillo (Y) y color (U y V, a mitad de tamaño)
  function planos(fmt, w, h) {
    const n = w * h, cw = w >> 1, ch = h >> 1, y = { off: 0, fila: w, paso: 1, w: w, h: h, k: 1 };
    const c = (off, fila, paso) => ({ off: off, fila: fila, paso: paso, w: cw, h: ch, k: 2 });
    return fmt === 'NV12' ? [y, c(n, w, 2), c(n + 1, w, 2)] : [y, c(n, cw, 1), c(n + cw * ch, cw, 1)];
  }
  // Endereza el fotograma, por bloques para aprovechar la memoria rápida
  function gira(S, A, D, B, giro) {
    const T = 32;
    for (let c = 0; c < 3; c++) {
      const a = A[c], b = B[c];
      for (let y0 = 0; y0 < b.h; y0 += T) for (let x0 = 0; x0 < b.w; x0 += T) {
        const y1 = Math.min(b.h, y0 + T), x1 = Math.min(b.w, x0 + T);
        for (let y = y0; y < y1; y++) {
          let i = b.off + y * b.fila + x0 * b.paso, j, dj;
          if (giro === 90) { j = a.off + (a.h - 1 - x0) * a.fila + y * a.paso; dj = -a.fila; }
          else if (giro === 270) { j = a.off + x0 * a.fila + (a.w - 1 - y) * a.paso; dj = a.fila; }
          else { j = a.off + (a.h - 1 - y) * a.fila + (a.w - 1 - x0) * a.paso; dj = -a.paso; }
          for (let x = x0; x < x1; x++, i += b.paso, j += dj) D[i] = S[j];
        }
      }
    }
  }
  // Mismas medidas que applyCensorLayer
  function forma(W, H, capa, pose) {
    const rw = Math.max(4, pose.size * W), rh = Math.max(4, rw * clamp(capa.censorAspect || 1.25, 0.25, 2.5));
    const cx = pose.x * W, cy = pose.y * H, g = ((Number(pose.rot) || 0) * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g);
    const bw = rw * Math.abs(c) + rh * Math.abs(s), bh = rw * Math.abs(s) + rh * Math.abs(c), a = 4 / (rw * rw), b = 4 / (rh * rh);
    const f = {
      rw: rw, rh: rh, cx: cx, cy: cy, c: c, s: s, rect: capa.censorShape === 'rect',
      sx: clamp(Math.floor(cx - bw / 2), 0, W), sy: clamp(Math.floor(cy - bh / 2), 0, H),
      ex: clamp(Math.ceil(cx + bw / 2), 0, W), ey: clamp(Math.ceil(cy + bh / 2), 0, H),
      A: c * c * a + s * s * b, B: c * s * (a - b), C: s * s * a + c * c * b
    };
    return f.ex - f.sx < 2 || f.ey - f.sy < 2 ? null : f;
  }
  // Tramo horizontal de la forma a la altura dy, medido desde su centro
  function tramo(f, dy) {
    if (f.rect) {
      let a = -1e9, b = 1e9;
      [[f.c, dy * f.s, f.rw / 2], [-f.s, dy * f.c, f.rh / 2]].forEach(([m, n, lim]) => {
        if (Math.abs(m) < 1e-6) { if (Math.abs(n) > lim) b = -1e9; return; }
        const p = (-lim - n) / m, q = (lim - n) / m;
        a = Math.max(a, Math.min(p, q));
        b = Math.min(b, Math.max(p, q));
      });
      return a < b ? [a, b] : null;
    }
    const q = f.B * dy, d = q * q - f.A * (f.C * dy * dy - 1);
    if (d <= 0) return null;
    const r = Math.sqrt(d);
    return [(-q - r) / f.A, (-q + r) / f.A];
  }
  // Pinta la forma en un plano. fila(y, x0, x1) devuelve los valores de esa fila
  function rellena(D, p, f, op, fila) {
    const y1 = Math.min(p.h, Math.ceil(f.ey / p.k));
    for (let y = Math.floor(f.sy / p.k); y < y1; y++) {
      const r = tramo(f, (y + 0.5) * p.k - f.cy);
      if (!r) continue;
      const a = Math.max(0, (f.cx + r[0]) / p.k), b = Math.min(p.w, (f.cx + r[1]) / p.k);
      if (b <= a) continue;
      const x0 = Math.floor(a), x1 = Math.ceil(b), v = fila(y, x0, x1);
      for (let x = x0, i = p.off + y * p.fila + x0 * p.paso; x < x1; x++, i += p.paso) {
        const c = op * (Math.min(x + 1, b) - Math.max(x, a));
        D[i] = c >= 0.999 ? v[x] : D[i] + (v[x] - D[i]) * c;
      }
    }
  }
  // Media de cada bloque de la zona
  function medias(D, p, rx, ry, rw, rh, tw, th) {
    const x0 = Math.floor(rx / p.k), x1 = Math.min(p.w, Math.ceil((rx + rw) / p.k)), y0 = Math.floor(ry / p.k), y1 = Math.min(p.h, Math.ceil((ry + rh) / p.k));
    const G = new Float32Array(tw * th), N = new Uint32Array(tw * th), col = new Int32Array(x1 - x0);
    const salto = Math.max(1, Math.floor(Math.min((x1 - x0) / tw, (y1 - y0) / th) / 8));
    for (let x = x0; x < x1; x++) col[x - x0] = clamp(Math.floor((((x + 0.5) * p.k - rx) * tw) / rw), 0, tw - 1);
    for (let y = y0; y < y1; y += salto) {
      const r = clamp(Math.floor((((y + 0.5) * p.k - ry) * th) / rh), 0, th - 1) * tw;
      for (let x = x0, i = p.off + y * p.fila + x0 * p.paso; x < x1; x += salto, i += salto * p.paso) {
        G[r + col[x - x0]] += D[i];
        N[r + col[x - x0]]++;
      }
    }
    for (let i = 0; i < G.length; i++) G[i] = N[i] ? G[i] / N[i] : (i ? G[i - 1] : 128);
    return G;
  }
  // Cada punto toma el valor de su bloque
  function cuadros(D, p, f, op, tw, th, G) {
    const v = new Float32Array(p.w), sw = f.ex - f.sx, sh = f.ey - f.sy;
    rellena(D, p, f, op, (y, x0, x1) => {
      const r = clamp(Math.floor((((y + 0.5) * p.k - f.sy) * th) / sh), 0, th - 1) * tw;
      for (let x = x0; x < x1; x++) v[x] = G[r + clamp(Math.floor((((x + 0.5) * p.k - f.sx) * tw) / sw), 0, tw - 1)] + 0.5;
      return v;
    });
  }
  function pesos(u, w, n) {
    const i = Math.floor(u), f = u - i, g = 1 - f;
    w[n] = (g * g * g) / 6;
    w[n + 1] = (3 * f * f * f - 6 * f * f + 4) / 6;
    w[n + 2] = (3 * g * g * g - 6 * g * g + 4) / 6;
    w[n + 3] = (f * f * f) / 6;
    return i;
  }
  // Mismos bloques que el desenfoque del lienzo, unidos con una curva suave
  function desenfoca(D, P, W, H, f, s, op) {
    const pad = Math.ceil(Math.max(f.ex - f.sx, f.ey - f.sy) * 0.12), px = clamp(f.sx - pad, 0, W), py = clamp(f.sy - pad, 0, H);
    const pw = clamp(f.ex + pad, 0, W) - px, ph = clamp(f.ey + pad, 0, H) - py;
    const esc = Math.min(0.45, Math.max(4, Math.round(30 - s * 25)) / Math.max(pw, ph));
    const tw = Math.max(3, Math.round(pw * esc)), th = Math.max(3, Math.round(ph * esc));
    P.forEach((p) => {
      const G = medias(D, p, px, py, pw, ph, tw, th), X0 = Math.floor(f.sx / p.k), X1 = Math.min(p.w, Math.ceil(f.ex / p.k));
      const ix = new Int32Array(X1 - X0), wx = new Float32Array((X1 - X0) * 4), wy = new Float32Array(4), L = new Float32Array(tw + 4), v = new Float32Array(p.w);
      for (let x = X0; x < X1; x++) ix[x - X0] = pesos((((x + 0.5) * p.k - px) * tw) / pw - 0.5, wx, (x - X0) * 4) + 1;
      rellena(D, p, f, op, (y, x0, x1) => {
        const iy = pesos((((y + 0.5) * p.k - py) * th) / ph - 0.5, wy, 0);
        for (let c = -2; c < tw + 2; c++) {
          let z = 0;
          for (let m = 0; m < 4; m++) z += wy[m] * G[clamp(iy - 1 + m, 0, th - 1) * tw + clamp(c, 0, tw - 1)];
          L[c + 2] = z;
        }
        for (let x = x0; x < x1; x++) {
          const n = (x - X0) * 4, i = ix[x - X0];
          v[x] = wx[n] * L[i] + wx[n + 1] * L[i + 1] + wx[n + 2] * L[i + 2] + wx[n + 3] * L[i + 3] + 0.5;
        }
        return v;
      });
    });
  }
  function tapa(D, P, W, H, capa, pose, t, full) {
    const f = forma(W, H, capa, pose), op = clamp(pose.alpha === undefined ? 1 : pose.alpha, 0, 1);
    if (!f || op <= 0.005) return;
    const s = clamp(capa.censorStrength || 55, 10, 100) / 100, modo = capa.censorMode || 'blur', sw = f.ex - f.sx, sh = f.ey - f.sy, mayor = Math.max(f.rw, f.rh);
    const luz = (v) => (full ? v : 16 + (v * 219) / 255);
    if (modo === 'solid') {
      P.forEach((p, c) => cuadros(D, p, f, op, 1, 1, [c ? 128 : luz(0)]));
    } else if (modo === 'pixel') {
      const lado = Math.max(2, mayor / Math.max(3, Math.round(28 - s * 23))), tw = Math.max(2, Math.round(sw / lado)), th = Math.max(2, Math.round(sh / lado));
      P.forEach((p) => cuadros(D, p, f, op, tw, th, medias(D, p, f.sx, f.sy, sw, sh, tw, th)));
    } else if (modo === 'noise') {
      const lado = Math.max(2, mayor / Math.max(6, Math.round(48 - s * 36))), tw = clamp(Math.round(sw / lado), 4, 180), th = clamp(Math.round(sh / lado), 4, 180);
      const G = new Float32Array(tw * th);
      let x = (((Math.floor((t || 0) * 24) + 1) * 2654435761) ^ ((capa.id || 1) * 97531)) >>> 0 || 1;
      for (let i = 0; i < G.length; i++) {
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        G[i] = luz(24 + ((x >>> 0) % 213));
      }
      P.forEach((p, c) => cuadros(D, p, f, op, c ? 1 : tw, c ? 1 : th, c ? [128] : G));
    } else {
      desenfoca(D, P, W, H, f, s, op);
    }
  }
  // Emojis, textos e imágenes: se dibujan en un lienzo pequeño y se mezclan. bx, by y el tamaño son pares
  const MATRIZ = { bt709: [0.2126, 0.0722], smpte170m: [0.299, 0.114], bt470bg: [0.299, 0.114], 'bt2020-ncl': [0.2627, 0.0593] };
  function pega(D, P, img, bx, by, cs, H) {
    const d = img.data, w = img.width, h = img.height, k = MATRIZ[cs.matrix] || MATRIZ[H >= 720 ? 'bt709' : 'smpte170m'], kr = k[0], kb = k[1], kg = 1 - kr - kb;
    const full = !!cs.fullRange, ey = full ? 1 : 219 / 255, ec = full ? 1 : 224 / 255, y0 = full ? 0 : 16, Y = P[0], U = P[1], V = P[2];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      let sa = 0, su = 0, sv = 0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const q = ((y + j) * w + x + i) * 4, a = d[q + 3] / 255;
        if (!a) continue;
        const l = kr * d[q] + kg * d[q + 1] + kb * d[q + 2], o = Y.off + (by + y + j) * Y.fila + bx + x + i;
        D[o] = D[o] * (1 - a) + (y0 + l * ey) * a + 0.5;
        sa += a / 4;
        su += (a * (d[q + 2] - l)) / (8 * (1 - kb));
        sv += (a * (d[q] - l)) / (8 * (1 - kr));
      }
      if (!sa) continue;
      const fy = (by + y) / 2, fx = (bx + x) / 2, u = U.off + fy * U.fila + fx * U.paso, v = V.off + fy * V.fila + fx * V.paso;
      D[u] = D[u] * (1 - sa) + 128 * sa + su * ec + 0.5;
      D[v] = D[v] * (1 - sa) + 128 * sa + sv * ec + 0.5;
    }
  }
  const vale = (s, W, H) => typeof VideoFrame === 'function' && (s.format === 'NV12' || s.format === 'I420') &&
    s.displayWidth === W && s.displayHeight === H && s.allocationSize() === (W * H * 3) / 2;
  function crea(Comp, W, H) {
    let S = null, D = null, c = null, x = null;
    return async function (MB, sample, t, capas, o) {
      if (!vale(sample, W, H)) throw new Error('formato ' + sample.format);
      const giro = sample.rotation || 0, fmt = sample.format, w = giro % 180 ? H : W, h = giro % 180 ? W : H;
      if (!S) S = new Uint8Array((W * H * 3) / 2);
      if (giro && !D) D = new Uint8Array(S.length);
      const A = planos(fmt, w, h), P = planos(fmt, W, H), cs = sample.colorSpace || {}, T = giro ? D : S;
      const lay = await sample.copyTo(S);
      if (lay && lay[1] && (lay[0].offset || lay[0].stride !== w || lay[1].offset !== A[1].off || lay[1].stride !== A[1].fila)) throw new Error('planos en otro orden');
      if (giro) gira(S, A, T, P, giro);
      capas.filter((l) => l.type === 'censor').concat(capas.filter((l) => l.type !== 'censor' && l.type !== 'voice')).forEach((l) => {
        const s = Comp.layerStateAt(l, t, o);
        if (!s) return;
        if (l.type === 'censor') { tapa(T, P, W, H, l, s, t, !!cs.fullRange); return; }
        const src = o.sourceOf(l, t);
        if (!src) return;
        const lw = s.size * W, lh = (lw * ((l.media && l.media.height) || src.height)) / ((l.media && l.media.width) || src.width), g = (s.rot * Math.PI) / 180;
        const mw = (Math.abs(lw * Math.cos(g)) + Math.abs(lh * Math.sin(g))) / 2 + 2, mh = (Math.abs(lw * Math.sin(g)) + Math.abs(lh * Math.cos(g))) / 2 + 2;
        const x0 = clamp(Math.floor((s.x * W - mw) / 2) * 2, 0, W), y0 = clamp(Math.floor((s.y * H - mh) / 2) * 2, 0, H);
        const bw = clamp(Math.ceil((s.x * W + mw) / 2) * 2, 0, W) - x0, bh = clamp(Math.ceil((s.y * H + mh) / 2) * 2, 0, H) - y0;
        if (bw < 2 || bh < 2) return;
        if (!c) { c = Comp.makeCanvas(bw, bh); x = c.getContext('2d', { willReadFrequently: true }); }
        if (c.width < bw || c.height < bh) { c.width = Math.max(c.width, bw); c.height = Math.max(c.height, bh); }
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, bw, bh);
        x.setTransform(1, 0, 0, 1, -x0, -y0);
        Comp.drawLayers(x, W, H, t, [l], o);
        pega(T, P, x.getImageData(0, 0, bw, bh), x0, y0, cs, H);
      });
      const ini = { format: fmt, codedWidth: W, codedHeight: H, timestamp: Math.round(sample.timestamp * 1e6), duration: Math.round((sample.duration || 0) * 1e6) };
      let marco;
      try { marco = new VideoFrame(T, Object.assign({ colorSpace: { primaries: cs.primaries, transfer: cs.transfer, matrix: cs.matrix, fullRange: cs.fullRange } }, ini)); }
      catch (e) { marco = new VideoFrame(T, ini); }
      return { marco: marco, sale: new MB.VideoSample(marco, { timestamp: sample.timestamp, duration: sample.duration }) };
    };
  }
  root.TapaDatos = { vale: vale, crea: crea, planos: planos, gira: gira, tapa: tapa, pega: pega };
  if (typeof module !== 'undefined') module.exports = root.TapaDatos;
})(typeof self !== 'undefined' ? self : globalThis);
