/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * Anonify — faces.worker.js
 * Detección y verificación de caras en segundo plano (worker clásico con import() dinámico de ES module).
 */
const WORKER_VER = '1.50';
let vision = null;
let fileset = null;
let dets = { far: null, near: null };
let delegates = { far: 'CPU', near: 'CPU' };
const medidas = {};
const roi = new OffscreenCanvas(256, 256);
const roiCtx = roi.getContext('2d', { alpha: false });

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

function closeAll() {
  if (postura) {
    try { postura.close(); } catch (e) {}
    postura = null;
  }
  ['far', 'near'].forEach((k) => {
    if (dets[k]) {
      try { dets[k].close(); } catch (e) {}
      dets[k] = null;
    }
  });
}

// Cabezas por la postura del cuerpo, para cuando la cara no se ve. Se carga la primera vez que hace falta
let postura = null;
async function buscaCabezas(bmp, url) {
  if (!postura) {
    postura = await vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: url, delegate: 'CPU' },
      runningMode: 'IMAGE',
      numPoses: 3,
      minPoseDetectionConfidence: 0.3,
      minPosePresenceConfidence: 0.3
    });
  }
  const W = bmp.width, H = bmp.height, res = postura.detect(bmp), out = [];
  const lista = ((res && res.landmarks) || []).map((L) => {
    const entre = (a, b) => Math.hypot((L[a].x - L[b].x) * W, (L[a].y - L[b].y) * H);
    // Los once primeros puntos son la nariz, los ojos, las orejas y la boca
    const media = (q) => L.slice(0, 11).reduce((s, p) => s + p[q], 0) / 11;
    return { x: clamp(media('x'), 0, 1), y: clamp(media('y'), 0, 1), r: Math.max(entre(7, 8), entre(0, 7), entre(0, 8), entre(11, 12) * 0.45) / W };
  });
  if (res && typeof res.close === 'function') res.close();
  // A veces sale la misma cabeza varias veces: se queda la más grande
  lista.sort((a, b) => b.r - a.r).forEach((h) => {
    if (!out.some((g) => Math.hypot(g.x - h.x, ((g.y - h.y) * H) / W) < Math.max(g.r, h.r))) out.push(h);
  });
  return out;
}

let veces = 0;
function detectRoi(kind) {
  veces++;
  const res = dets[kind].detect(roi);
  return ((res && res.detections) || []).map((d) => ({
    x: (d.boundingBox.originX + d.boundingBox.width / 2) / 256,
    y: (d.boundingBox.originY + d.boundingBox.height / 2) / 256,
    w: d.boundingBox.width / 256,
    score: d.categories && d.categories[0] ? d.categories[0].score : 0
  })).filter((d) => d.w > 0);
}

function detectIn(kind, src, rx, ry, rw, rh) {
  const k = 256 / Math.max(rw, rh);
  if (rw !== rh) {
    roiCtx.fillStyle = '#000';
    roiCtx.fillRect(0, 0, 256, 256);
  }
  roiCtx.drawImage(src, rx, ry, rw, rh, 0, 0, rw * k, rh * k);
  return detectRoi(kind).map((d) => ({
    cx: (rx + (d.x * 256) / k) / src.width,
    cy: (ry + (d.y * 256) / k) / src.height,
    fw: (d.w * 256) / k / src.width,
    score: d.score
  }));
}

function mergeFaces(list, dispW, dispH) {
  const ar = dispH / dispW;
  const out = [];
  list.slice().sort((a, b) => b.score - a.score).forEach((f) => {
    const dup = out.some((g) => Math.hypot(f.cx - g.cx, (f.cy - g.cy) * ar) < 0.6 * Math.max(f.fw, g.fw));
    if (!dup) out.push(f);
  });
  return out;
}

function detectFacesFull(src, dispW, dispH, fino) {
  const W = src.width, H = src.height, s = Math.min(W, H);
  let list = detectIn('far', src, 0, 0, W, H);
  if (W !== H) {
    const span = Math.max(W, H) - s;
    const count = Math.max(2, Math.ceil(span / (s * 0.8)) + 1);
    for (let i = 0; i < count; i++) {
      const off = (span * i) / (count - 1);
      list = list.concat(detectIn('far', src, W > H ? off : 0, H > W ? off : 0, s, s));
    }
  }
  const lados = { foto: [s / 2, s / 3, s / 5], todo: [s / 2, s / 3], medio: [s / 2, s / 3], fina: [s / 3] }[fino];
  if (lados) {
    for (const lado of lados) {
      const nx = Math.ceil((W - lado) / (lado * 0.7)) + 1, ny = Math.ceil((H - lado) / (lado * 0.7)) + 1;
      for (let i = 0; i < nx * ny; i++) {
        // En el repaso normal los trozos pequeños solo van en los bordes, por donde entra la gente
        if (fino === 'medio' && lado < s / 2 && i % nx && i % nx < nx - 1) continue;
        const x = ((W - lado) * (i % nx)) / (nx - 1), y = ((H - lado) * Math.floor(i / nx)) / (ny - 1);
        list = list.concat(detectIn('far', src, x, y, lado, lado).filter((f) => f.fw * W < lado * 0.35));
      }
    }
  }
  return mergeFaces(list, dispW, dispH);
}

function detectFacesNear(src, x, y, fw, grow, lejos) {
  const W = src.width, H = src.height;
  const side = clamp(fw * W * (lejos ? 5 : 3) * grow, 64, Math.min(W, H));
  return detectIn(lejos ? 'far' : 'near', src, clamp(x * W - side / 2, 0, W - side), clamp(y * H - side / 2, 0, H - side), side, side);
}

async function pickDelegate(make, sample, options) {
  let best = null;
  for (const delegate of options) {
    try {
      const det = await make(delegate);
      det.detect(sample);
      const t0 = performance.now();
      for (let i = 0; i < 6; i++) {
        roiCtx.fillStyle = 'rgb(' + i * 40 + ',' + (250 - i * 40) + ',' + i * 25 + ')';
        roiCtx.fillRect(i * 30, i * 20, 90, 120);
        det.detect(sample);
      }
      const ms = (performance.now() - t0) / 6;
      if (!(delegate in medidas)) medidas[delegate] = Math.round(ms);
      if (best && best.ms <= ms) det.close();
      else {
        if (best) best.det.close();
        best = { det: det, ms: ms, delegate: delegate };
      }
    } catch (e) {
      console.warn('worker delegate ' + delegate, e);
    }
  }
  if (!best) throw new Error('errFaceInit');
  return best;
}

async function createDetector(modelUrl, delegate) {
  return await vision.FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelUrl, delegate: delegate },
    runningMode: 'IMAGE',
    minDetectionConfidence: 0.5,
    minSuppressionThreshold: 0.3
  });
}

self.onmessage = async (e) => {
  const m = e.data || {};
  try {
    if (m.type === 'init') {
      if (m.appVer && m.appVer !== WORKER_VER) {
        self.postMessage({ type: 'fail', id: m.id, versionMismatch: true, message: 'version_mismatch' });
        return;
      }
      closeAll();
      if (!vision) {
        const bundleUrl = new URL('mediapipe/vision_bundle.js', self.location.href).href;
        vision = await import(bundleUrl);
      }
      if (!fileset) {
        const wasmUrl = new URL('mediapipe/wasm', self.location.href).href;
        fileset = await vision.FilesetResolver.forVisionTasks(wasmUrl);
      }
      const tryList = m.isIos
        ? ['CPU']
        : (m.cachedDelegate ? [m.cachedDelegate] : ['CPU', 'GPU']);

      const makeFar = (d) => createDetector(m.farUrl, d);
      const makeNear = (d) => createDetector(m.nearUrl, d);

      let chosenDelegate = null;
      let farBest = null;
      try {
        farBest = await pickDelegate(makeFar, roi, tryList);
      } catch (err) {
        if (tryList.length === 1 && !m.isIos) {
          const alt = tryList[0] === 'GPU' ? 'CPU' : 'GPU';
          farBest = await pickDelegate(makeFar, roi, [alt]);
        } else {
          throw err;
        }
      }
      dets.far = farBest.det;
      delegates.far = farBest.delegate;
      chosenDelegate = farBest.delegate;

      const nearBest = await pickDelegate(makeNear, roi, [chosenDelegate]).catch(() => pickDelegate(makeNear, roi, [chosenDelegate === 'GPU' ? 'CPU' : 'GPU']));
      dets.near = nearBest.det;
      delegates.near = nearBest.delegate;
      self.postMessage({ type: 'ready', id: m.id, delegates: { ...delegates }, preferredDelegate: chosenDelegate, medidas: { ...medidas } });
    } else if (m.type === 'detectFrame') {
      const bmp = m.bmp;
      const t0 = performance.now();
      try {
        veces = 0;
        let faces = m.full === 'rapido' ? mergeFaces(detectIn('far', bmp, 0, 0, bmp.width, bmp.height), m.dispW, m.dispH)
          : (m.full ? detectFacesFull(bmp, m.dispW, m.dispH, m.full) : []);
        if (Array.isArray(m.nearList) && m.nearList.length) {
          for (const q of m.nearList) {
            faces = faces.concat(detectFacesNear(bmp, q.x, q.y, q.fw, q.grow, q.lejos));
          }
          faces = mergeFaces(faces, m.dispW, m.dispH);
        }
        self.postMessage({ type: 'faces', id: m.id, faces: faces, ms: performance.now() - t0, veces: veces });
      } finally {
        if (bmp && typeof bmp.close === 'function') bmp.close();
      }
    } else if (m.type === 'verifyShots') {
      const shots = m.shots || [];
      const checks = m.checks || [];
      const t0 = performance.now();
      let hits = 0, sum = 0, n = 0;
      try {
        for (const bmp of shots) {
          for (const [kind, flip, zoom] of checks) {
            n++;
            const side = 256 * zoom, off = (256 - side) / 2;
            roiCtx.save();
            if (flip) {
              roiCtx.translate(256, 0);
              roiCtx.scale(-1, 1);
            }
            roiCtx.drawImage(bmp, off, off, side, side, 0, 0, 256, 256);
            roiCtx.restore();
            const d = detectRoi(kind).find((v) => Math.hypot(v.x - 0.5, v.y - 0.5) < 0.2 && v.w > 0.2 / zoom && v.w < 0.75 / zoom);
            if (d) { hits++; sum += d.score; }
          }
        }
        self.postMessage({ type: 'verified', id: m.id, hits: hits, sum: sum, n: n, ms: performance.now() - t0 });
      } finally {
        shots.forEach((bmp) => { if (bmp && typeof bmp.close === 'function') bmp.close(); });
      }
    } else if (m.type === 'cabezas') {
      const t0 = performance.now();
      try {
        const cabezas = await buscaCabezas(m.bmp, m.url);
        self.postMessage({ type: 'cabezas', id: m.id, cabezas: cabezas, ms: performance.now() - t0 });
      } finally {
        if (m.bmp && typeof m.bmp.close === 'function') m.bmp.close();
      }
    } else if (m.type === 'close') {
      closeAll();
      self.postMessage({ type: 'closed', id: m.id });
    }
  } catch (err) {
    if (m.bmp && typeof m.bmp.close === 'function') { try { m.bmp.close(); } catch (e) {} }
    if (Array.isArray(m.shots)) m.shots.forEach((b) => { if (b && typeof b.close === 'function') { try { b.close(); } catch (e) {} } });
    self.postMessage({ type: 'fail', id: m.id, message: String((err && err.message) || err) });
  }
};
