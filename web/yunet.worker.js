/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * Anonify — yunet.worker.js
 * Busca caras en la imagen entera de una pasada, solo con el procesador.
 * Modelo YuNet y onnxruntime-web, los dos con licencia MIT. El motor lleva solo las piezas que usa YuNet.
 */
'use strict';
const RAIZ = new URL('mediapipe/yunet-mini/', self.location.href).href;
importScripts(RAIZ + 'ort.js', new URL('seguidor.js', self.location.href).href);
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { mjs: RAIZ + 'ort-mjs.js', wasm: RAIZ + 'ort.wasm' };
const NOTA_MIN = 0.5;
let ses = null, chico = null;
const de0a1 = (v) => Math.min(1, Math.max(0, v));
// Un lienzo y una tabla por tamaño, para no crearlos en cada fotograma
const mesas = new Map();
function mesaDe(W, H) {
  const k = W + 'x' + H;
  let z = mesas.get(k);
  if (!z) {
    z = { ctx: new OffscreenCanvas(W, H).getContext('2d', { alpha: false, willReadFrequently: true }), datos: new Float32Array(W * H * 3) };
    mesas.set(k, z);
  }
  return z;
}

self.onmessage = async (e) => {
  const m = e.data || {};
  try {
    if (m.type === 'init') {
      ses = await ort.InferenceSession.create(RAIZ + 'yunet.ort', { executionProviders: ['wasm'], graphOptimizationLevel: 'disabled' });
      self.postMessage({ id: m.id, listo: true });
      return;
    }
    if (m.type !== 'mira') return;
    const t0 = performance.now();
    // Con m.lado se mira una copia más pequeña, que tarda la mitad
    const esc = m.lado ? Math.min(1, m.lado / Math.max(m.bmp.width, m.bmp.height)) : 1;
    const w = Math.round(m.bmp.width * esc), h = Math.round(m.bmp.height * esc);
    // El modelo quiere lados múltiplos de 32 y los colores en orden azul, verde, rojo
    const W = Math.ceil(w / 32) * 32, H = Math.ceil(h / 32) * 32, N = W * H, z = mesaDe(W, H), datos = z.datos;
    z.ctx.drawImage(m.bmp, 0, 0, w, h);
    m.bmp.close();
    const px = z.ctx.getImageData(0, 0, W, H).data;
    // De paso, la copia pequeña que usa el seguidor de cabezas
    let mini = null;
    if (m.mini) {
      const a = m.mini.w, b = m.mini.h;
      if (!chico || chico.canvas.width !== a || chico.canvas.height !== b) chico = new OffscreenCanvas(a, b).getContext('2d', { alpha: false, willReadFrequently: true });
      chico.drawImage(z.ctx.canvas, 0, 0, w, h, 0, 0, a, b);
      mini = self.TapaSeguidor.empaqueta(chico.getImageData(0, 0, a, b).data, a, b, m.mini.t);
    }
    for (let i = 0, j = 0; i < N; i++, j += 4) {
      datos[i] = px[j + 2];
      datos[N + i] = px[j + 1];
      datos[2 * N + i] = px[j];
    }
    const r = await ses.run({ [ses.inputNames[0]]: new ort.Tensor('float32', datos, [1, 3, H, W]) });
    const lista = [];
    for (const p of [8, 16, 32]) {
      const cls = r['cls_' + p].data, obj = r['obj_' + p].data, caja = r['bbox_' + p].data, cols = W / p;
      for (let i = 0; i < cls.length; i++) {
        const nota = Math.sqrt(de0a1(cls[i]) * de0a1(obj[i]));
        if (nota < NOTA_MIN) continue;
        lista.push({
          x: ((i % cols) + caja[i * 4]) * p,
          y: (Math.floor(i / cols) + caja[i * 4 + 1]) * p,
          w: Math.exp(caja[i * 4 + 2]) * p,
          h: Math.exp(caja[i * 4 + 3]) * p,
          s: nota
        });
      }
    }
    lista.sort((a, b) => b.s - a.s);
    const buenas = [];
    lista.forEach((c) => { if (!buenas.some((g) => Math.hypot(g.x - c.x, g.y - c.y) < 0.6 * Math.max(g.w, c.w))) buenas.push(c); });
    // En las caras pequeñas, este detector da cajas más ajustadas que el otro. Se agrandan para que la máscara no salga corta
    const caras = buenas.map((c) => {
      const lado = Math.max(c.w, c.h / 1.3) / w;
      return { cx: c.x / w, cy: (c.y + c.h * 0.08) / h, fw: lado * (1.16 - 0.12 * de0a1((lado - 0.08) / 0.12)), score: c.s, yu: true };
    });
    self.postMessage({ id: m.id, caras: caras, mini: mini, ms: performance.now() - t0 }, mini ? [mini.d.buffer] : []);
  } catch (err) {
    if (m.bmp && typeof m.bmp.close === 'function') { try { m.bmp.close(); } catch (x) {} }
    self.postMessage({ id: m.id, error: String((err && err.message) || err) });
  }
};
