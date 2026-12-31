/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * Anonify — compositor.js
 * Cálculo y dibujado unificado de capas (sin DOM; apto para ventana y workers).
 */
(function (root) {
  'use strict';

  function clamp(v, a, b) {
    return Math.min(b, Math.max(a, v));
  }

  function normDeg(deg) {
    let d = ((Number(deg) || 0) % 360 + 540) % 360 - 180;
    if (d === -180) d = 180;
    return Math.round(d * 10) / 10;
  }

  function lerpAngle(a, b, r) {
    const a0 = Number(a) || 0;
    const b0 = Number(b) || 0;
    const d = ((b0 - a0 + 540) % 360) - 180;
    return normDeg(a0 + d * r);
  }

  function normalizeMotionCurve(v) {
    return (v === 'easeIn' || v === 'easeOut' || v === 'easeInOut' || v === 'arc') ? v : 'linear';
  }

  function applyCurveEase(r, curve) {
    if (curve === 'easeIn') return r * r;
    if (curve === 'easeOut') {
      const inv = 1 - r;
      return 1 - inv * inv;
    }
    if (curve === 'easeInOut' || curve === 'arc') {
      return r < 0.5 ? 2 * r * r : 1 - Math.pow(-2 * r + 2, 2) / 2;
    }
    return r;
  }

  function catmullRom1D(p0, p1, p2, p3, u) {
    const u2 = u * u;
    const u3 = u2 * u;
    return 0.5 * (
      (2 * p1) +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3
    );
  }

  function interpolate(kfs, t, fallback, curve) {
    if (!kfs.length) return { x: fallback.x, y: fallback.y, size: fallback.size, rot: normDeg(fallback.rot || 0) };
    if (t <= kfs[0].time) return { x: kfs[0].x, y: kfs[0].y, size: kfs[0].size, rot: normDeg(kfs[0].rot || 0) };
    const last = kfs[kfs.length - 1];
    if (t >= last.time) return { x: last.x, y: last.y, size: last.size, rot: normDeg(last.rot || 0) };
    const c = normalizeMotionCurve(curve);
    for (let i = 0; i < kfs.length - 1; i++) {
      const k1 = kfs[i], k2 = kfs[i + 1];
      if (t >= k1.time && t <= k2.time) {
        const span = k2.time - k1.time;
        const r = span > 0 ? clamp((t - k1.time) / span, 0, 1) : 0;
        const u = applyCurveEase(r, c);
        let x = k1.x + (k2.x - k1.x) * u;
        let y = k1.y + (k2.y - k1.y) * u;
        if (c === 'arc') {
          if (kfs.length >= 3) {
            const k0 = kfs[Math.max(0, i - 1)];
            const k3 = kfs[Math.min(kfs.length - 1, i + 2)];
            x = clamp(catmullRom1D(k0.x, k1.x, k2.x, k3.x, u), 0, 1);
            y = clamp(catmullRom1D(k0.y, k1.y, k2.y, k3.y, u), 0, 1);
          } else {
            const dist = Math.hypot(k2.x - k1.x, k2.y - k1.y);
            const lift = Math.min(0.22, Math.max(0.06, dist * 0.35));
            y = clamp(y - 4 * u * (1 - u) * lift, 0, 1);
          }
        }
        return {
          x: x,
          y: y,
          size: k1.size + (k2.size - k1.size) * u,
          rot: lerpAngle(k1.rot, k2.rot, u)
        };
      }
    }
    return { x: last.x, y: last.y, size: last.size, rot: normDeg(last.rot || 0) };
  }

  const ANIM_DEFS = [
    { id: 'fade', key: 'animFade' },
    { id: 'zoom', key: 'animZoom' },
    { id: 'pop', key: 'animPop' },
    { id: 'slide-up', key: 'animSlideUp' },
    { id: 'slide-down', key: 'animSlideDown' },
    { id: 'slide-left', key: 'animSlideLeft' },
    { id: 'slide-right', key: 'animSlideRight' },
    { id: 'type-char', key: 'animTypeChar', textOnly: true, inOnly: true },
    { id: 'type-word', key: 'animTypeWord', textOnly: true, inOnly: true }
  ];
  const ANIM_CONFLICTS = {
    'zoom': ['pop'], 'pop': ['zoom'],
    'slide-up': ['slide-down'], 'slide-down': ['slide-up'],
    'slide-left': ['slide-right'], 'slide-right': ['slide-left'],
    'type-char': ['type-word'], 'type-word': ['type-char']
  };

  const VALID_ANIM_TEXT_IN = new Set(ANIM_DEFS.map(d => d.id));
  const VALID_ANIM_TEXT_OUT = new Set(ANIM_DEFS.filter(d => !d.inOnly).map(d => d.id));
  const VALID_ANIM_OTHER_IN = new Set(ANIM_DEFS.filter(d => !d.textOnly).map(d => d.id));
  const VALID_ANIM_OTHER_OUT = new Set(ANIM_DEFS.filter(d => !d.textOnly && !d.inOnly).map(d => d.id));
  const NO_ANIM = Object.freeze({ alpha: 1, scale: 1, dx: 0, dy: 0 });

  function normalizeAnimList(val, isText, isExit) {
    const arr = Array.isArray(val) ? val : (typeof val === 'string' && val && val !== 'none' ? [val] : []);
    if (!arr.length) return [];
    const valid = isText
      ? (isExit ? VALID_ANIM_TEXT_OUT : VALID_ANIM_TEXT_IN)
      : (isExit ? VALID_ANIM_OTHER_OUT : VALID_ANIM_OTHER_IN);
    const out = [];
    for (const item of arr) {
      if (valid.has(item) && !out.includes(item)) out.push(item);
    }
    return out;
  }

  function easeOutCubic(p) {
    const inv = 1 - p;
    return 1 - inv * inv * inv;
  }

  function easeOutBack(p) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }

  function evalAnimList(list, p, isExit) {
    if (!list || !list.length) return { alpha: 1, scale: 1, dx: 0, dy: 0 };
    const e = easeOutCubic(p);
    const hasFade = list.includes('fade');
    const dirY = isExit ? -1 : 1;
    let alpha = 1, scale = 1, dx = 0, dy = 0;
    for (const kind of list) {
      if (kind === 'fade') {
        alpha *= e;
      } else if (kind === 'zoom') {
        scale *= (0.15 + 0.85 * e);
        if (!hasFade) alpha *= Math.min(1, p * 2.2);
      } else if (kind === 'pop') {
        scale *= Math.max(0.05, easeOutBack(p));
        if (!hasFade) alpha *= Math.min(1, p * 3.0);
      } else if (kind === 'slide-up') {
        dy += dirY * (1 - e) * 0.14;
        if (!hasFade) alpha *= Math.min(1, p * 2.8);
      } else if (kind === 'slide-down') {
        dy -= dirY * (1 - e) * 0.14;
        if (!hasFade) alpha *= Math.min(1, p * 2.8);
      } else if (kind === 'slide-left') {
        dx -= (1 - e) * 0.16;
        if (!hasFade) alpha *= Math.min(1, p * 2.8);
      } else if (kind === 'slide-right') {
        dx += (1 - e) * 0.16;
        if (!hasFade) alpha *= Math.min(1, p * 2.8);
      }
    }
    return { alpha: clamp(alpha, 0, 1), scale: Math.max(0.01, scale), dx: dx, dy: dy };
  }

  function animDurOf(layer, isExit) {
    const v = isExit && layer.animDurOut != null ? layer.animDurOut : layer.animDur;
    return clamp(Number(v) || 0.4, 0.15, 3.0);
  }

  function computeLayerAnim(layer, t) {
    const rawIn = layer.animIn;
    const rawOut = layer.animOut;
    if ((!rawIn || !rawIn.length) && (!rawOut || !rawOut.length)) return NO_ANIM;
    const isText = layer.type === 'text';
    const aIn = normalizeAnimList(rawIn, isText, false).filter(x => x !== 'type-char' && x !== 'type-word');
    const aOut = normalizeAnimList(rawOut, isText, true);
    if (!aIn.length && !aOut.length) return NO_ANIM;
    const span = Math.max(0.05, layer.end - layer.start);
    const dur = Math.min(animDurOf(layer, false), span / 2);
    const durOut = Math.min(animDurOf(layer, true), span / 2);
    let alpha = 1, scale = 1, dx = 0, dy = 0;
    if (aIn.length && t - layer.start < dur) {
      const p = clamp((t - layer.start) / dur, 0, 1);
      const v = evalAnimList(aIn, p, false);
      alpha *= v.alpha; scale *= v.scale; dx += v.dx; dy += v.dy;
    }
    if (aOut.length && layer.end - t < durOut) {
      const p = clamp((layer.end - t) / durOut, 0, 1);
      const v = evalAnimList(aOut, p, true);
      alpha *= v.alpha; scale *= v.scale; dx += v.dx; dy += v.dy;
    }
    return { alpha: clamp(alpha, 0, 1), scale: Math.max(0.01, scale), dx: dx, dy: dy };
  }

  function getTextRevealMode(layer) {
    if (!layer || layer.type !== 'text' || !layer.animIn) return null;
    if (Array.isArray(layer.animIn)) {
      if (layer.animIn.includes('type-char')) return 'type-char';
      if (layer.animIn.includes('type-word')) return 'type-word';
      return null;
    }
    if (layer.animIn === 'type-char' || layer.animIn === 'type-word') return layer.animIn;
    return null;
  }

  function getLayerSource(layer, elapsed) {
    const m = layer.media;
    if (!m) return null;
    if (m.kind === 'static') return m.source;
    const t = m.total > 0 ? ((elapsed % m.total) + m.total) % m.total : 0;
    const fr = m.frames;
    if (!fr || !fr.length) return null;
    let lo = 0, hi = fr.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (fr[mid].end > t) hi = mid; else lo = mid + 1;
    }
    return fr[lo].source;
  }

  function makeCanvas(w, h) {
    if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  let censorTmpA = null, censorCtxA = null;
  let censorTmpB = null, censorCtxB = null;
  let censorTmpC = null, censorCtxC = null;
  let censorNoise = null, censorNoiseCtx = null, censorNoiseImgData = null;

  // Copias cada vez más pequeñas del fotograma limpio. Se hacen una vez por fotograma y sirven para todas las máscaras
  function creaPiramide(W, H) {
    const niveles = [];
    for (let d = 4; d <= 128; d *= 2) {
      const c = makeCanvas(Math.max(2, Math.round(W / d)), Math.max(2, Math.round(H / d)));
      niveles.push({ c: c, x: c.getContext('2d', { alpha: false }) });
    }
    let hechos = 0;
    return {
      base(pinta) {
        pinta(niveles[0].x);
        hechos = 1;
      },
      // Devuelve la copia que tiene como mucho ese detalle. Nunca una con más, para no enseñar de más
      para(escala) {
        let i = 0;
        while (i < niveles.length - 1 && niveles[i].c.width / W > escala) i++;
        while (hechos <= i) {
          const n = niveles[hechos], a = niveles[hechos - 1].c;
          n.x.imageSmoothingEnabled = true;
          n.x.drawImage(a, 0, 0, a.width, a.height, 0, 0, n.c.width, n.c.height);
          hechos++;
        }
        return niveles[i].c;
      }
    };
  }

  function ensureAuxCanvases() {
    if (!censorTmpA) {
      censorTmpA = makeCanvas(1, 1); censorCtxA = censorTmpA.getContext('2d');
      censorTmpB = makeCanvas(1, 1); censorCtxB = censorTmpB.getContext('2d');
      censorTmpC = makeCanvas(1, 1); censorCtxC = censorTmpC.getContext('2d');
      censorNoise = makeCanvas(1, 1); censorNoiseCtx = censorNoise.getContext('2d');
    }
  }

  function ensureAuxCanvas(c, w, h) {
    const rw = Math.max(1, w);
    const rh = Math.max(1, h);
    if (c.width < rw || c.height < rh || c.width > Math.max(256, rw * 3) || c.height > Math.max(256, rh * 3)) {
      c.width = rw;
      c.height = rh;
    }
  }

  function drawCensorSource(dst, src, ctx, W, H, x, y, w, h, dw, dh) {
    const c = src || ctx.canvas;
    const kx = c.width / W, ky = c.height / H;
    dst.clearRect(0, 0, dw, dh);
    dst.drawImage(c, x * kx, y * ky, w * kx, h * ky, 0, 0, dw, dh);
  }

  function censorSourceFor(boxes, W, H, l, pose, clean) {
    const w = pose.size * W;
    const r = Math.hypot(w, w * clamp(l.censorAspect || 1.25, 0.25, 2.5)) * 0.63 + 1;
    const x = pose.x * W, y = pose.y * H;
    const clash = boxes.some((b) => Math.abs(b.x - x) < b.r + r && Math.abs(b.y - y) < b.r + r);
    boxes.push({ x: x, y: y, r: r });
    return clash ? null : clean;
  }

  function applyCensorLayer(ctx, W, H, layer, pose, t, alpha, src, limpia) {
    const op = alpha === undefined ? 1 : clamp(alpha, 0, 1);
    if (op <= 0.005) return;
    ensureAuxCanvases();
    const aspect = clamp(layer.censorAspect || 1.25, 0.25, 2.5);
    const rw = Math.max(4, pose.size * W);
    const rh = Math.max(4, rw * aspect);
    const cx = pose.x * W;
    const cy = pose.y * H;
    const rad = (Number(pose.rot) || 0) * Math.PI / 180;
    const cosA = Math.abs(Math.cos(rad));
    const sinA = Math.abs(Math.sin(rad));
    const bboxW = rw * cosA + rh * sinA;
    const bboxH = rw * sinA + rh * cosA;

    const sx = clamp(Math.floor(cx - bboxW / 2), 0, W);
    const sy = clamp(Math.floor(cy - bboxH / 2), 0, H);
    const ex = clamp(Math.ceil(cx + bboxW / 2), 0, W);
    const ey = clamp(Math.ceil(cy + bboxH / 2), 0, H);
    const sw = ex - sx;
    const sh = ey - sy;
    if (sw < 2 || sh < 2) return;

    const s = clamp(layer.censorStrength || 55, 10, 100) / 100;
    const mode = layer.censorMode || 'blur';
    const shape = layer.censorShape || 'oval';

    ctx.save();
    ctx.translate(cx, cy);
    if (rad) ctx.rotate(rad);
    ctx.beginPath();
    if (shape === 'rect') {
      ctx.rect(-rw / 2, -rh / 2, rw, rh);
    } else {
      ctx.ellipse(0, 0, rw / 2, rh / 2, 0, 0, Math.PI * 2);
    }
    ctx.clip();
    if (rad) ctx.rotate(-rad);
    ctx.translate(-cx, -cy);
    ctx.globalAlpha = op;

    if (mode === 'solid') {
      ctx.fillStyle = '#000';
      ctx.fillRect(sx, sy, sw, sh);
    } else if (src && src.para && (mode === 'pixel' || mode === 'blur')) {
      // Al exportar, sin lienzos intermedios para cada máscara
      const grano = mode === 'pixel'
        ? 1 / Math.max(2, Math.max(rw, rh) / Math.max(3, Math.round(28 - s * 23)))
        : Math.min(0.45, Math.max(4, Math.round(30 - s * 25)) / (Math.max(sw, sh) * 1.24));
      const c = src.para(grano), kx = c.width / W, ky = c.height / H;
      const pinta = (dx, dy) => ctx.drawImage(c, sx * kx, sy * ky, sw * kx, sh * ky, sx + dx, sy + dy, sw, sh);
      ctx.imageSmoothingEnabled = mode === 'blur';
      pinta(0, 0);
      if (mode === 'blur') {
        ctx.globalAlpha = op * 0.35;
        pinta(-0.17 / kx, -0.17 / ky);
        pinta(0.17 / kx, 0.17 / ky);
      }
    } else if (mode === 'pixel') {
      const blocks = Math.max(3, Math.round(28 - s * 23));
      const blockSize = Math.max(2, Math.max(rw, rh) / blocks);
      const tw = Math.max(2, Math.round(sw / blockSize));
      const th = Math.max(2, Math.round(sh / blockSize));
      ensureAuxCanvas(censorTmpA, tw, th);
      censorCtxA.imageSmoothingEnabled = true;
      drawCensorSource(censorCtxA, src, ctx, W, H, sx, sy, sw, sh, tw, th);

      ctx.imageSmoothingEnabled = false;
      if (limpia) ctx.clearRect(sx, sy, sw, sh);
      ctx.drawImage(censorTmpA, 0, 0, tw, th, sx, sy, sw, sh);
    } else if (mode === 'noise') {
      const blocks = Math.max(6, Math.round(48 - s * 36));
      const cell = Math.max(2, Math.max(rw, rh) / blocks);
      const tw = clamp(Math.round(sw / cell), 4, 180);
      const th = clamp(Math.round(sh / cell), 4, 180);
      ensureAuxCanvas(censorNoise, tw, th);
      if (!censorNoiseImgData || censorNoiseImgData.width !== tw || censorNoiseImgData.height !== th) {
        censorNoiseImgData = censorNoiseCtx.createImageData(tw, th);
      }
      const imgData = censorNoiseImgData;
      const d = imgData.data;
      let seed = (((Math.floor((t || 0) * 24) + 1) * 2654435761) ^ ((layer.id || 1) * 97531)) >>> 0;
      if (seed === 0) seed = 1;
      for (let i = 0; i < d.length; i += 4) {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        const v = 24 + ((seed >>> 0) % 213);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 255;
      }
      censorNoiseCtx.putImageData(imgData, 0, 0);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(censorNoise, 0, 0, tw, th, sx, sy, sw, sh);
    } else {
      const pad = Math.ceil(Math.max(sw, sh) * 0.12);
      const px = clamp(sx - pad, 0, W);
      const py = clamp(sy - pad, 0, H);
      const pw = clamp(ex + pad, 0, W) - px;
      const ph = clamp(ey + pad, 0, H) - py;

      const minBlocks = Math.max(4, Math.round(30 - s * 25));
      const scale = Math.min(0.45, minBlocks / Math.max(pw, ph));
      const tw = Math.max(3, Math.round(pw * scale));
      const th = Math.max(3, Math.round(ph * scale));
      const mw = Math.max(tw, Math.round(pw * 0.25));
      const mh = Math.max(th, Math.round(ph * 0.25));
      const uw = Math.min(pw, tw * 3);
      const uh = Math.min(ph, th * 3);

      ensureAuxCanvas(censorTmpA, mw, mh);
      censorCtxA.imageSmoothingEnabled = true;
      drawCensorSource(censorCtxA, src, ctx, W, H, px, py, pw, ph, mw, mh);

      ensureAuxCanvas(censorTmpB, tw, th);
      censorCtxB.imageSmoothingEnabled = true;
      censorCtxB.clearRect(0, 0, tw, th);
      censorCtxB.drawImage(censorTmpA, 0, 0, mw, mh, 0, 0, tw, th);

      ensureAuxCanvas(censorTmpC, uw, uh);
      censorCtxC.save();
      censorCtxC.beginPath();
      censorCtxC.rect(0, 0, uw, uh);
      censorCtxC.clip();
      censorCtxC.clearRect(0, 0, uw, uh);
      censorCtxC.imageSmoothingEnabled = true;
      censorCtxC.globalAlpha = 1;
      censorCtxC.drawImage(censorTmpB, 0, 0, tw, th, 0, 0, uw, uh);
      censorCtxC.globalAlpha = 0.35;
      censorCtxC.drawImage(censorTmpB, 0, 0, tw, th, -0.5, -0.5, uw, uh);
      censorCtxC.drawImage(censorTmpB, 0, 0, tw, th, 0.5, 0.5, uw, uh);
      censorCtxC.restore();

      ctx.imageSmoothingEnabled = true;
      if (limpia) ctx.clearRect(sx, sy, sw, sh);
      ctx.drawImage(censorTmpC, 0, 0, uw, uh, px, py, pw, ph);
    }

    ctx.restore();
  }

  function normalizeHiddenRanges(ranges, start, end) {
    if (!Array.isArray(ranges) || !ranges.length) return [];
    const lo = Math.max(0, Number(start) || 0);
    const hi = Math.max(lo, Number(end) || 0);
    const cleaned = [];
    for (let i = 0; i < ranges.length; i++) {
      const r = ranges[i];
      if (!r || r.length < 2) continue;
      const a0 = Number(r[0]);
      const b0 = Number(r[1]);
      if (!Number.isFinite(a0) || !Number.isFinite(b0)) continue;
      const a = +clamp(a0, lo, hi).toFixed(3);
      const b = +clamp(b0, lo, hi).toFixed(3);
      if (b - a >= 0.05) cleaned.push([a, b]);
    }
    if (!cleaned.length) return [];
    cleaned.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const out = [cleaned[0]];
    for (let i = 1; i < cleaned.length; i++) {
      const cur = out[out.length - 1];
      const next = cleaned[i];
      if (next[0] <= cur[1] + 0.02) cur[1] = Math.max(cur[1], next[1]);
      else out.push(next);
    }
    return out;
  }

  function isTimeInHiddenRange(l, t) {
    if (!l || !Array.isArray(l.hiddenRanges) || !l.hiddenRanges.length) return false;
    for (let i = 0; i < l.hiddenRanges.length; i++) {
      const r = l.hiddenRanges[i];
      if (r && r.length >= 2 && t >= r[0] - 1e-4 && t < r[1] - 1e-4) return true;
    }
    return false;
  }

  function layerStateAt(l, t, o) {
    o = o || {};
    if (!l || l.type === 'voice' || l.off) return null;
    if (t + Math.max(o.frameDur || 0, 0.02) <= l.start + 1e-4 || t > l.end + 0.02) return null;
    if (o.live !== l && isTimeInHiddenRange(l, t)) return null;
    const live = o.live === l;
    const p = live || !l.keyframes.length ? l.pos : interpolate(l.keyframes, t, l.pos, l.motionCurve);
    let a = live ? NO_ANIM : computeLayerAnim(l, t);
    if (o.ghost === l && (a.alpha < 0.15 || a.scale < 0.25)) a = { alpha: Math.max(a.alpha, 0.38), scale: 1, dx: 0, dy: 0 };
    if (a.alpha <= 0.005 || a.scale <= 0.01) return null;
    return { x: p.x + a.dx, y: p.y + a.dy, size: p.size * a.scale, rot: Number(p.rot) || 0, alpha: a.alpha };
  }

  function drawLayers(ctx, W, H, t, layers, o) {
    o = o || {};
    const boxes = [];
    const order = layers.filter((l) => l.type === 'censor').concat(layers.filter((l) => l.type !== 'censor' && l.type !== 'voice'));
    order.forEach((l) => {
      const isCensor = l.type === 'censor';
      if (o.only && (o.only === 'censor') !== isCensor) return;
      const s = layerStateAt(l, t, o);
      if (!s) return;
      if (isCensor) {
        const clean = o.cleanOnly ? o.clean : censorSourceFor(boxes, W, H, l, s, o.clean);
        applyCensorLayer(ctx, W, H, l, s, t, s.alpha, clean, o.alpha);
        return;
      }
      const src = o.sourceOf ? o.sourceOf(l, t) : null;
      if (!src) return;
      const sw = (l.media && l.media.width) || src.width;
      const sh = (l.media && l.media.height) || src.height;
      if (!sw || !sh) return;
      const w = s.size * W;
      const h = w * (sh / sw);
      ctx.save();
      ctx.globalAlpha = s.alpha;
      ctx.translate(s.x * W, s.y * H);
      if (s.rot) ctx.rotate((s.rot * Math.PI) / 180);
      ctx.drawImage(src, -w / 2, -h / 2, w, h);
      ctx.restore();
    });
  }

  function textRevealIndex(l, t, count) {
    const span = Math.max(0.05, l.end - l.start);
    const dur = animDurOf(l, false);
    const out = normalizeAnimList(l.animOut, true, true).length ? Math.min(animDurOf(l, true), span / 2) : 0;
    const p = clamp((t - l.start) / Math.min(dur, Math.max(0.1, span - out)), 0, 1);
    const i = clamp(Math.floor(p * count), 0, count - 1);
    return p >= 1 || i >= count - 1 ? -1 : i;
  }

  root.TapaCompositor = {
    clamp,
    normDeg,
    lerpAngle,
    normalizeMotionCurve,
    applyCurveEase,
    catmullRom1D,
    interpolate,
    ANIM_DEFS,
    ANIM_CONFLICTS,
    VALID_ANIM_TEXT_IN,
    VALID_ANIM_TEXT_OUT,
    VALID_ANIM_OTHER_IN,
    VALID_ANIM_OTHER_OUT,
    NO_ANIM,
    normalizeAnimList,
    easeOutCubic,
    easeOutBack,
    evalAnimList,
    computeLayerAnim,
    animDurOf,
    getTextRevealMode,
    getLayerSource,
    makeCanvas,
    ensureAuxCanvas,
    drawCensorSource,
    censorSourceFor,
    creaPiramide,
    applyCensorLayer,
    normalizeHiddenRanges,
    isTimeInHiddenRange,
    layerStateAt,
    drawLayers,
    textRevealIndex
  };
})(typeof self !== 'undefined' ? self : this);
