/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * Anonify — voice-fx.js
 * Procesado de capas de voz (Silenciar, Pitido, Cambiar voz) y verificación
 * post-exportación sin DOM ni librerías externas (apto para página y workers).
 */
(function (root) {
  'use strict';

  const VALID_VOICE_MODES = ['mute', 'beep', 'disguise'];
  const VALID_VOICE_STYLES = ['soft', 'medium', 'strong', 'high'];
  const MODE_PRIORITY = { disguise: 1, beep: 2, mute: 3 };
  const MUTE_BEEP_MARGIN = 0.1;   // s de margen a cada lado en Silenciar y Pitido
  const MUTE_BEEP_FADE = 0.012;   // s de fundido FUERA del tramo con margen
  const DISGUISE_FADE = 0.02;     // s de fundido suave fuera del tramo de Cambiar voz
  const BEEP_FREQ = 1000;         // Hz
  const BEEP_AMP = 0.25;          // ~ -12 dBFS pico (-15 dBFS RMS)

  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  function normalizeVoiceMode(v) {
    return (v === 'beep' || v === 'disguise') ? v : 'mute';
  }

  function normalizeVoiceStyle(v) {
    return (v === 'soft' || v === 'strong' || v === 'high') ? v : 'medium';
  }

  function newVoiceSeed() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        const s = buf[0] & 0x7fffffff;
        return s > 0 ? s : 1;
      }
    } catch (e) {}
    return Math.max(1, Math.floor(Math.random() * 0x7fffffff));
  }

  function normalizeVoiceSeed(v) {
    const n = Math.floor(Number(v));
    if (Number.isFinite(n) && n > 0) return n & 0x7fffffff;
    return 133742;
  }

  function mulberry32(seed) {
    let a = (seed >>> 0) || 133742;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function activeVoiceLayers(layers) {
    if (!Array.isArray(layers)) return [];
    const out = [];
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      if (!l || l.type !== 'voice' || l.off) continue;
      const s = Number(l.start);
      const e = Number(l.end);
      if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
      out.push({
        id: l.id,
        type: 'voice',
        start: Math.max(0, s),
        end: Math.max(0, e),
        voiceMode: normalizeVoiceMode(l.voiceMode),
        voiceStyle: normalizeVoiceStyle(l.voiceStyle),
        voiceSeed: normalizeVoiceSeed(l.voiceSeed)
      });
    }
    return out;
  }

  function resolveVoiceIntervals(layers, maxDur) {
    const active = activeVoiceLayers(layers);
    if (!active.length) return [];
    const cap = (typeof maxDur === 'number' && Number.isFinite(maxDur) && maxDur > 0) ? maxDur : Infinity;
    const pts = [];
    for (let i = 0; i < active.length; i++) {
      const a = Math.max(0, Math.min(cap, active[i].start));
      const b = Math.max(0, Math.min(cap, active[i].end));
      if (b <= a + 1e-6) continue;
      pts.push(a, b);
    }
    if (!pts.length) return [];
    pts.sort((x, y) => x - y);
    const uniq = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      if (pts[i] - uniq[uniq.length - 1] > 1e-6) uniq.push(pts[i]);
    }
    const merged = [];
    for (let i = 0; i < uniq.length - 1; i++) {
      const a = uniq[i];
      const b = uniq[i + 1];
      const mid = (a + b) * 0.5;
      let winner = null;
      let bestPrio = 0;
      for (let j = 0; j < active.length; j++) {
        const l = active[j];
        if (mid >= l.start && mid <= l.end) {
          const p = MODE_PRIORITY[l.voiceMode] || 0;
          if (p > bestPrio) {
            bestPrio = p;
            winner = l;
          }
        }
      }
      if (!winner) continue;
      const prev = merged.length ? merged[merged.length - 1] : null;
      if (prev && prev.mode === winner.voiceMode && Math.abs(prev.end - a) < 1e-5 && (winner.voiceMode !== 'disguise' || (prev.seed === winner.voiceSeed && prev.style === winner.voiceStyle))) {
        prev.end = b;
      } else {
        merged.push({ start: a, end: b, mode: winner.voiceMode, style: winner.voiceStyle, seed: winner.voiceSeed });
      }
    }
    return merged;
  }

  function raisedCosineEnv(t, cStart, cEnd, fade) {
    if (t >= cStart && t <= cEnd) return 1;
    if (fade <= 0) return 0;
    if (t < cStart) {
      const startRamp = cStart - fade;
      if (t <= startRamp) return 0;
      const u = (t - startRamp) / fade;
      return 0.5 * (1 - Math.cos(Math.PI * u));
    }
    const endRamp = cEnd + fade;
    if (t >= endRamp) return 0;
    const u = (t - cEnd) / fade;
    return 0.5 * (1 + Math.cos(Math.PI * u));
  }

  function makePeakingBiquad(sr, freq, gainDb, Q) {
    const fc = clamp(freq, 40, sr * 0.42);
    const A = Math.pow(10, gainDb / 40);
    const w0 = (2 * Math.PI * fc) / sr;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Q);
    const b0 = 1 + alpha * A;
    const b1 = -2 * cosW;
    const b2 = 1 - alpha * A;
    const a0 = 1 + alpha / A;
    const a1 = -2 * cosW;
    const a2 = 1 - alpha / A;
    return {
      b0: b0 / a0, b1: b1 / a0, b2: b2 / a0,
      a1: a1 / a0, a2: a2 / a0,
      z1: 0, z2: 0
    };
  }

  function makeLowPassBiquad(sr, freq, Q) {
    const fc = clamp(freq, 80, sr * 0.42);
    const w0 = (2 * Math.PI * fc) / sr;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Q);
    const b0 = (1 - cosW) * 0.5;
    const b1 = 1 - cosW;
    const b2 = (1 - cosW) * 0.5;
    const a0 = 1 + alpha;
    const a1 = -2 * cosW;
    const a2 = 1 - alpha;
    return {
      b0: b0 / a0, b1: b1 / a0, b2: b2 / a0,
      a1: a1 / a0, a2: a2 / a0,
      z1: 0, z2: 0
    };
  }

  function runBiquad(bq, x) {
    const y = bq.b0 * x + bq.z1;
    bq.z1 = bq.b1 * x - bq.a1 * y + bq.z2;
    bq.z2 = bq.b2 * x - bq.a2 * y;
    return y;
  }

  const FFT_TABLES = new Map();

  function getFftTable(n) {
    let tab = FFT_TABLES.get(n);
    if (tab) return tab;
    const rev = new Uint32Array(n);
    const bits = Math.round(Math.log2(n));
    for (let i = 0; i < n; i++) {
      let x = i;
      let r = 0;
      for (let b = 0; b < bits; b++) {
        r = (r << 1) | (x & 1);
        x >>>= 1;
      }
      rev[i] = r;
    }
    const cos = new Float32Array(n >> 1);
    const sin = new Float32Array(n >> 1);
    for (let k = 0; k < (n >> 1); k++) {
      const ang = (2 * Math.PI * k) / n;
      cos[k] = Math.cos(ang);
      sin[k] = Math.sin(ang);
    }
    tab = { rev: rev, cos: cos, sin: sin };
    FFT_TABLES.set(n, tab);
    return tab;
  }

  function fftInPlace(re, im, inverse) {
    const n = re.length;
    const tab = getFftTable(n);
    const rev = tab.rev;
    const cos = tab.cos;
    const sin = tab.sin;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        let tmp = re[i]; re[i] = re[j]; re[j] = tmp;
        tmp = im[i]; im[i] = im[j]; im[j] = tmp;
      }
    }
    const sign = inverse ? 1 : -1;
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let start = 0; start < n; start += size) {
        for (let k = 0; k < half; k++) {
          const ti = k * step;
          const wr = cos[ti];
          const wi = sign * sin[ti];
          const e = start + k;
          const o = e + half;
          const tr = wr * re[o] - wi * im[o];
          const tiVal = wr * im[o] + wi * re[o];
          re[o] = re[e] - tr;
          im[o] = im[e] - tiVal;
          re[e] += tr;
          im[e] += tiVal;
        }
      }
    }
    if (inverse) {
      const invN = 1 / n;
      for (let i = 0; i < n; i++) {
        re[i] *= invN;
        im[i] *= invN;
      }
    }
  }

  function buildDisguiseParams(seed, sr, style) {
    const st = normalizeVoiceStyle(style);
    const rng = mulberry32(normalizeVoiceSeed(seed));
    let baseFactor, lfoDepth, warpAlpha, warpModDepth, tiltDepth, deltaClamp, lpFc;
    if (st === 'soft') {
      baseFactor = 0.77 + rng() * 0.08; // [0.77, 0.85]
      lfoDepth = 0.035;
      warpAlpha = 1.24 + rng() * 0.12;  // [1.24, 1.36]
      warpModDepth = 0.14;
      tiltDepth = 0.36;
      deltaClamp = 2.4;
      lpFc = 4800 + rng() * 1200;
    } else if (st === 'strong') {
      baseFactor = 0.58 + rng() * 0.09; // [0.58, 0.67]
      lfoDepth = 0.05;
      warpAlpha = 1.68 + rng() * 0.20;  // [1.68, 1.88]
      warpModDepth = 0.22;
      tiltDepth = 0.65;
      deltaClamp = 3.2;
      lpFc = 3600 + rng() * 1100;
    } else if (st === 'high') {
      baseFactor = 1.24 + rng() * 0.14; // [1.24, 1.38]
      lfoDepth = 0.045;
      warpAlpha = 0.60 + rng() * 0.12;  // [0.60, 0.72] formantes hacia abajo mientras tono sube
      warpModDepth = 0.18;
      tiltDepth = 0.52;
      deltaClamp = 3.0;
      lpFc = 5800 + rng() * 1400;
    } else {
      baseFactor = 0.70 + rng() * 0.10; // [0.70, 0.80]
      lfoDepth = 0.04;
      warpAlpha = 1.50 + rng() * 0.18;  // [1.50, 1.68]
      warpModDepth = 0.18;
      tiltDepth = 0.52;
      deltaClamp = 3.0;
      lpFc = 4300 + rng() * 1100;
    }
    const f1 = 0.27 + rng() * 0.18;
    const f2 = 0.51 + rng() * 0.24;
    const p1 = rng() * Math.PI * 2;
    const p2 = rng() * Math.PI * 2;
    // Warping de formantes no lineal y variable en el tiempo (determinista por semilla)
    const warpModFreq = 0.38 + rng() * 0.42; // [0.38, 0.80] Hz
    const warpModPhase = rng() * Math.PI * 2;
    const tiltModFreq = 0.44 + rng() * 0.46; // [0.44, 0.90] Hz
    const tiltModPhase = rng() * Math.PI * 2;
    const lowFc = 260 + rng() * 140;
    const midFc = 760 + rng() * 380;
    const highDipFc = 1750 + rng() * 850;
    const bqs = [
      makePeakingBiquad(sr, lowFc, 5.5, 1.05),
      makePeakingBiquad(sr, midFc, 4.5, 1.75),
      makePeakingBiquad(sr, highDipFc, -7.0, 1.25),
      makeLowPassBiquad(sr, lpFc, 0.75)
    ];
    return {
      seed: normalizeVoiceSeed(seed),
      style: st,
      baseFactor: baseFactor,
      lfoDepth: lfoDepth,
      f1: f1, f2: f2, p1: p1, p2: p2,
      warpAlpha: warpAlpha,
      warpModDepth: warpModDepth,
      warpModFreq: warpModFreq,
      warpModPhase: warpModPhase,
      tiltDepth: tiltDepth,
      tiltModFreq: tiltModFreq,
      tiltModPhase: tiltModPhase,
      deltaClamp: deltaClamp,
      bqs: bqs
    };
  }

  function disguiseFactorAt(params, t) {
    const mod = 0.6 * Math.sin(2 * Math.PI * params.f1 * t + params.p1)
      + 0.4 * Math.sin(2 * Math.PI * params.f2 * t + params.p2);
    const depth = (typeof params.lfoDepth === 'number' && Number.isFinite(params.lfoDepth)) ? params.lfoDepth : 0.04;
    return params.baseFactor * (1 + depth * mod);
  }

  /**
   * Procesador por bloques independiente del tamaño de chunk (sin cargar todo el audio en RAM).
   */
  function createProcessor(sampleRate, numChannels, voiceLayers) {
    const sr = Math.max(8000, Math.round(Number(sampleRate) || 48000));
    const chCount = Math.max(1, Math.round(Number(numChannels) || 1));
    const active = activeVoiceLayers(voiceLayers);

    const muteRanges = [];
    const beepRanges = [];
    const disgRanges = [];
    const disgParamsByKey = new Map();

    for (let i = 0; i < active.length; i++) {
      const l = active[i];
      if (l.voiceMode === 'mute') {
        muteRanges.push({
          cStart: l.start <= MUTE_BEEP_MARGIN ? -1e9 : l.start - MUTE_BEEP_MARGIN,
          cEnd: l.end + MUTE_BEEP_MARGIN
        });
      } else if (l.voiceMode === 'beep') {
        beepRanges.push({
          cStart: l.start <= MUTE_BEEP_MARGIN ? -1e9 : l.start - MUTE_BEEP_MARGIN,
          cEnd: l.end + MUTE_BEEP_MARGIN
        });
      } else {
        const paramKey = l.voiceSeed + ':' + l.voiceStyle;
        if (!disgParamsByKey.has(paramKey)) {
          disgParamsByKey.set(paramKey, buildDisguiseParams(l.voiceSeed, sr, l.voiceStyle));
        }
        disgRanges.push({
          cStart: l.start <= MUTE_BEEP_MARGIN ? -1e9 : l.start - MUTE_BEEP_MARGIN,
          cEnd: l.end + MUTE_BEEP_MARGIN,
          seed: l.voiceSeed,
          style: l.voiceStyle,
          paramKey: paramKey,
          params: disgParamsByKey.get(paramKey)
        });
      }
    }

    // Ventana WSOLA/OLA alineada a múltiplos exactos de 4 para COLA=1.0 con Hann
    const winRaw = Math.max(64, Math.round(sr * 0.036));
    const W = Math.max(64, Math.round(winRaw / 4) * 4);
    const H = W >> 2;
    const S = Math.max(8, Math.round(sr * 0.004));
    const searchStep = Math.max(1, Math.round(sr / 16000));
    let RING = 256;
    while (RING < W * 4) RING <<= 1;
    const RING_MASK = RING - 1;
    const OLA = W * 2;
    const refStride = Math.max(2, Math.round(sr / 12000));
    const refLen = Math.max(8, Math.floor(H / refStride));
    const olaRef = new Float32Array(refLen);
    const hann = new Float32Array(W);
    for (let k = 0; k < W; k++) {
      hann[k] = 0.25 * (1 - Math.cos((2 * Math.PI * k) / W)); // 0.5 * hann(k) => suma 4x = 1.0
    }

    const ring = new Float32Array(RING);
    const ola = new Float32Array(OLA);
    let olaIdx = 0;
    let lastSampleIdx = null;
    let activeBiquadKey = '';
    const tanhNorm = Math.tanh(1.1);
    const invCh = 1 / chCount;
    const twoPiBeep = (2 * Math.PI * BEEP_FREQ) / sr;
    const warmMargin = 0.22;

    // Warper STFT no lineal de envolvente espectral (COLA exacto 1.0 con solapamiento 4x)
    const stftN = sr <= 24000 ? 512 : 1024;
    const stftH = stftN >> 2;
    const stftHalf = stftN >> 1;
    const stftOlaLen = stftN * 2;
    const stftKMax = Math.min(stftHalf, Math.max(8, Math.round((7500 * stftN) / sr)));
    const stftKTilt = Math.max(4, Math.round((4000 * stftN) / sr));
    const stftSmoothHw = Math.max(2, Math.round((110 * stftN) / sr));
    const stftAnaWin = new Float32Array(stftN);
    const stftSynWin = new Float32Array(stftN);
    for (let k = 0; k < stftN; k++) {
      const s = Math.sin((Math.PI * k) / stftN);
      stftAnaWin[k] = s;
      stftSynWin[k] = 0.5 * s;
    }
    const stftInRing = new Float32Array(stftN);
    const stftOla = new Float32Array(stftOlaLen);
    const stftRe = new Float32Array(stftN);
    const stftIm = new Float32Array(stftN);
    const stftLogMag = new Float32Array(stftHalf + 1);
    const stftEnvA = new Float32Array(stftHalf + 1);
    const stftEnvB = new Float32Array(stftHalf + 1);
    let stftOlaIdx = 0;

    function resetDsp() {
      ring.fill(0);
      ola.fill(0);
      olaIdx = 0;
      stftInRing.fill(0);
      stftOla.fill(0);
      stftOlaIdx = 0;
      disgParamsByKey.forEach((p) => {
        for (let i = 0; i < p.bqs.length; i++) {
          p.bqs[i].z1 = 0;
          p.bqs[i].z2 = 0;
        }
      });
      activeBiquadKey = '';
    }

    function runStftWarpFrame(n, params) {
      for (let k = 0; k < stftN; k++) {
        let ri = (n - stftN + 1 + k) % stftN;
        if (ri < 0) ri += stftN;
        stftRe[k] = stftInRing[ri] * stftAnaWin[k];
        stftIm[k] = 0;
      }
      fftInPlace(stftRe, stftIm, false);

      for (let k = 0; k <= stftHalf; k++) {
        stftLogMag[k] = 0.5 * Math.log(stftRe[k] * stftRe[k] + stftIm[k] * stftIm[k] + 1e-12);
      }

      // 3 pasadas de boxcar simétrico O(N) con suma deslizante para extraer la envolvente suave de formantes
      let src = stftLogMag;
      let dst = stftEnvA;
      const boxDen = 1 / (stftSmoothHw * 2 + 1);
      for (let pass = 0; pass < 3; pass++) {
        let sum = 0;
        for (let j = -stftSmoothHw; j <= stftSmoothHw; j++) {
          sum += src[j < 0 ? 0 : (j > stftHalf ? stftHalf : j)];
        }
        for (let k = 0; k <= stftHalf; k++) {
          dst[k] = sum * boxDen;
          const outIdx = k - stftSmoothHw;
          const inIdx = k + stftSmoothHw + 1;
          sum -= src[outIdx < 0 ? 0 : outIdx];
          sum += src[inIdx > stftHalf ? stftHalf : inIdx];
        }
        src = dst;
        dst = (dst === stftEnvA) ? stftEnvB : stftEnvA;
      }

      const t = n / sr;
      const wmd = (typeof params.warpModDepth === 'number' && Number.isFinite(params.warpModDepth)) ? params.warpModDepth : 0.18;
      const td = (typeof params.tiltDepth === 'number' && Number.isFinite(params.tiltDepth)) ? params.tiltDepth : 0.52;
      const dc = (typeof params.deltaClamp === 'number' && Number.isFinite(params.deltaClamp)) ? params.deltaClamp : 3.0;
      const alpha = params.warpAlpha * (1 + wmd * Math.sin(2 * Math.PI * params.warpModFreq * t + params.warpModPhase));
      const tiltAmt = td * Math.sin(2 * Math.PI * params.tiltModFreq * t + params.tiltModPhase);

      for (let k = 1; k <= stftKMax; k++) {
        const u = k / stftKMax;
        const srcBin = Math.pow(u, alpha) * stftKMax;
        const b0 = Math.min(stftHalf, Math.max(0, Math.floor(srcBin)));
        const b1 = Math.min(stftHalf, b0 + 1);
        const frac = srcBin - b0;
        const envWarped = src[b0] + (src[b1] - src[b0]) * frac;
        const uTilt = k < stftKTilt ? (k / stftKTilt) : 1;
        const tilt = tiltAmt * (1 - 2 * uTilt);
        const delta = clamp(envWarped - src[k] + tilt, -dc, dc);
        const gain = Math.exp(delta);
        stftRe[k] *= gain;
        stftIm[k] *= gain;
        if (k < stftHalf) {
          stftRe[stftN - k] = stftRe[k];
          stftIm[stftN - k] = -stftIm[k];
        }
      }
      for (let k = stftKMax + 1; k < stftHalf; k++) {
        stftRe[k] *= 0.5;
        stftIm[k] *= 0.5;
        stftRe[stftN - k] = stftRe[k];
        stftIm[stftN - k] = -stftIm[k];
      }
      if (stftKMax < stftHalf) {
        stftRe[stftHalf] *= 0.5;
        stftIm[stftHalf] *= 0.5;
      }

      fftInPlace(stftRe, stftIm, true);
      for (let k = 0; k < stftN; k++) {
        let oi = stftOlaIdx + k;
        if (oi >= stftOlaLen) oi -= stftOlaLen;
        stftOla[oi] += stftRe[k] * stftSynWin[k];
      }
    }

    function nearAnyDisguise(t) {
      for (let i = 0; i < disgRanges.length; i++) {
        if (t >= disgRanges[i].cStart - warmMargin && t <= disgRanges[i].cEnd + warmMargin) return true;
      }
      return false;
    }

    function readRingLinear(pos) {
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      const idx0 = i0 & RING_MASK;
      const s0 = ring[idx0];
      return s0 + (ring[(i0 + 1) & RING_MASK] - s0) * frac;
    }

    function synthesizeGrain(n, params) {
      const t = n / sr;
      const r = disguiseFactorAt(params, t);
      const maxReadSpan = Math.ceil(W * r);
      const baseStart = n - maxReadSpan - S - 2;

      let hasRef = false;
      for (let j = 0, k = 0; j < refLen; j++, k += refStride) {
        let idx = olaIdx + k;
        if (idx >= OLA) idx -= OLA;
        const v = ola[idx];
        olaRef[j] = v;
        if (!hasRef && (v > 1e-6 || v < -1e-6)) hasRef = true;
      }

      let bestOffset = 0;
      if (hasRef) {
        const stepFp = Math.round(refStride * r * 65536);
        const coarseStep = Math.max(2, searchStep * 3);
        let bestScore = -Infinity;
        let coarseBest = 0;
        for (let d = -S; d <= S; d += coarseStep) {
          let posFp = (baseStart + d) * 65536;
          let dot = 0;
          for (let j = 0; j < refLen; j++) {
            dot += olaRef[j] * ring[(posFp >> 16) & RING_MASK];
            posFp += stepFp;
          }
          if (dot > bestScore) {
            bestScore = dot;
            coarseBest = d;
          }
        }
        const fMin = Math.max(-S, coarseBest - coarseStep + 1);
        const fMax = Math.min(S, coarseBest + coarseStep - 1);
        bestOffset = coarseBest;
        for (let d = fMin; d <= fMax; d++) {
          if (d === coarseBest) continue;
          let posFp = (baseStart + d) * 65536;
          let dot = 0;
          for (let j = 0; j < refLen; j++) {
            dot += olaRef[j] * ring[(posFp >> 16) & RING_MASK];
            posFp += stepFp;
          }
          if (dot > bestScore) {
            bestScore = dot;
            bestOffset = d;
          }
        }
      }

      const startPos = baseStart + bestOffset;
      for (let k = 0; k < W; k++) {
        const s = readRingLinear(startPos + k * r) * hann[k];
        let idx = olaIdx + k;
        if (idx >= OLA) idx -= OLA;
        ola[idx] += s;
      }
    }

    function processPlanar(channelArrays, numFrames, startTimestamp) {
      if (!active.length || numFrames <= 0) return channelArrays;
      const startIdx = Math.round(startTimestamp * sr);
      if (lastSampleIdx !== null && Math.abs(startIdx - lastSampleIdx) > 4) {
        resetDsp();
      }
      const hasDisg = disgRanges.length > 0;
      const checkDisgWarm = hasDisg && (
        nearAnyDisguise(startTimestamp) ||
        nearAnyDisguise(startTimestamp + numFrames / sr)
      );

      for (let i = 0; i < numFrames; i++) {
        const n = startIdx + i;
        const t = n / sr;

        // Pesos de prioridad: Silenciar > Pitido > Cambiar voz
        let muteW = 0;
        for (let m = 0; m < muteRanges.length; m++) {
          const w = raisedCosineEnv(t, muteRanges[m].cStart, muteRanges[m].cEnd, MUTE_BEEP_FADE);
          if (w > muteW) muteW = w;
        }
        let beepW = 0;
        if (muteW < 1) {
          for (let b = 0; b < beepRanges.length; b++) {
            const w = raisedCosineEnv(t, beepRanges[b].cStart, beepRanges[b].cEnd, MUTE_BEEP_FADE);
            if (w > beepW) beepW = w;
          }
        }
        let disgW = 0;
        let disgLayer = null;
        if (muteW < 1 && beepW < 1 && hasDisg) {
          for (let d = 0; d < disgRanges.length; d++) {
            const w = raisedCosineEnv(t, disgRanges[d].cStart, disgRanges[d].cEnd, DISGUISE_FADE);
            if (w > disgW) {
              disgW = w;
              disgLayer = disgRanges[d];
            }
          }
        }

        // Mantener buffer circular caliente cerca de cualquier tramo de Cambiar voz
        if (checkDisgWarm || disgLayer) {
          let mono = 0;
          for (let c = 0; c < chCount; c++) mono += channelArrays[c][i];
          mono *= invCh;
          const ri = n & RING_MASK;
          ring[ri] = mono;
        }

        // Silencio total absoluto (prioridad máxima)
        if (muteW >= 1) {
          if (disgLayer && ((n % H) + H) % H === 0) {
            synthesizeGrain(n, disgLayer.params);
          }
          ola[olaIdx] = 0;
          olaIdx++;
          if (olaIdx >= OLA) olaIdx = 0;
          let snMute = n % stftN;
          if (snMute < 0) snMute += stftN;
          stftInRing[snMute] = 0;
          stftOla[stftOlaIdx] = 0;
          stftOlaIdx++;
          if (stftOlaIdx >= stftOlaLen) stftOlaIdx = 0;
          for (let c = 0; c < chCount; c++) channelArrays[c][i] = 0;
          continue;
        }

        // Calcular muestra cambiada (mono) si hay tramo activo o en fundido
        let disgSample = 0;
        if (disgLayer && disgW > 0) {
          if (((n % H) + H) % H === 0) {
            synthesizeGrain(n, disgLayer.params);
          }
          let wet = ola[olaIdx];
          ola[olaIdx] = 0;
          olaIdx++;
          if (olaIdx >= OLA) olaIdx = 0;
          if (activeBiquadKey !== disgLayer.paramKey) {
            const wasCold = !activeBiquadKey;
            activeBiquadKey = disgLayer.paramKey;
            if (wasCold) {
              stftInRing.fill(0);
              stftOla.fill(0);
              stftOlaIdx = 0;
            }
            for (let q = 0; q < disgLayer.params.bqs.length; q++) {
              disgLayer.params.bqs[q].z1 = 0;
              disgLayer.params.bqs[q].z2 = 0;
            }
          }
          for (let q = 0; q < disgLayer.params.bqs.length; q++) {
            wet = runBiquad(disgLayer.params.bqs[q], wet);
          }
          let sn = n % stftN;
          if (sn < 0) sn += stftN;
          stftInRing[sn] = wet;
          if (((n % stftH) + stftH) % stftH === 0) {
            runStftWarpFrame(n, disgLayer.params);
          }
          const stftOut = stftOla[stftOlaIdx];
          stftOla[stftOlaIdx] = 0;
          stftOlaIdx++;
          if (stftOlaIdx >= stftOlaLen) stftOlaIdx = 0;
          disgSample = Math.tanh(stftOut * 1.1) / tanhNorm;
        } else if (checkDisgWarm) {
          // Mantener índices OLA/STFT avanzando limpio fuera del tramo
          ola[olaIdx] = 0;
          olaIdx++;
          if (olaIdx >= OLA) olaIdx = 0;
          let snWarm = n % stftN;
          if (snWarm < 0) snWarm += stftN;
          stftInRing[snWarm] = 0;
          stftOla[stftOlaIdx] = 0;
          stftOlaIdx++;
          if (stftOlaIdx >= stftOlaLen) stftOlaIdx = 0;
        }

        // Pitido puro 1 kHz (sustituye el original, sin mezclar)
        if (beepW >= 1) {
          const beep = BEEP_AMP * Math.sin(twoPiBeep * n) * (1 - muteW);
          for (let c = 0; c < chCount; c++) channelArrays[c][i] = beep;
          continue;
        }

        const beep = beepW > 0 ? BEEP_AMP * Math.sin(twoPiBeep * n) : 0;
        const dryKeep = 1 - disgW;
        const afterMute = 1 - muteW;
        for (let c = 0; c < chCount; c++) {
          let v = channelArrays[c][i];
          if (disgW > 0) v = v * dryKeep + disgSample * disgW;
          if (beepW > 0) v = v * (1 - beepW) + beep * beepW;
          if (muteW > 0) v *= afterMute;
          channelArrays[c][i] = v;
        }
      }
      lastSampleIdx = startIdx + numFrames;
      return channelArrays;
    }

    function processAudioSample(MB, sample, tsOffset) {
      const ch = sample.numberOfChannels;
      const frames = sample.numberOfFrames;
      const srSample = sample.sampleRate;
      const off = (typeof tsOffset === 'number' && Number.isFinite(tsOffset)) ? tsOffset : 0;
      const packed = new Float32Array(frames * ch);
      const planes = [];
      for (let c = 0; c < ch; c++) {
        const view = packed.subarray(c * frames, (c + 1) * frames);
        sample.copyTo(view, { planeIndex: c, format: 'f32-planar' });
        planes.push(view);
      }
      processPlanar(planes, frames, sample.timestamp - off);
      for (let k = 0; k < packed.length; k++) {
        if (!Number.isFinite(packed[k])) throw new Error('Invalid audio sample output');
      }
      return new MB.AudioSample({
        data: packed,
        format: 'f32-planar',
        numberOfChannels: ch,
        sampleRate: srSample,
        timestamp: sample.timestamp
      });
    }

    return {
      sampleRate: sr,
      numberOfChannels: chCount,
      reset: resetDsp,
      processPlanar: processPlanar,
      processAudioSample: processAudioSample
    };
  }

  /* ---------- Verificación de seguridad obligatoria tras exportar ---------- */
  async function streamAudioWindow(MB, track, tStart, tEnd, cb) {
    const sink = new MB.AudioSampleSink(track);
    const it = sink.samples(Math.max(0, tStart), Math.max(tStart + 0.01, tEnd));
    let scratch = null;
    for await (const s of it) {
      try {
        const ch = s.numberOfChannels;
        const frames = s.numberOfFrames;
        const sr = s.sampleRate;
        if (!scratch || scratch.length < frames) scratch = new Float32Array(frames);
        const s0 = s.timestamp;
        const s1 = s0 + frames / sr;
        const i0 = Math.max(0, Math.floor((tStart - s0) * sr));
        const i1 = Math.min(frames, Math.ceil((tEnd - s0) * sr));
        if (i1 <= i0) continue;
        // Mono sum across channels for RMS / correlation / Goertzel
        const mono = new Float32Array(i1 - i0);
        for (let c = 0; c < ch; c++) {
          const target = scratch.subarray(0, frames);
          s.copyTo(target, { planeIndex: c, format: 'f32-planar' });
          for (let j = i0; j < i1; j++) mono[j - i0] += target[j];
        }
        const inv = 1 / ch;
        for (let k = 0; k < mono.length; k++) mono[k] *= inv;
        cb(mono, sr, s0 + i0 / sr);
      } finally {
        try { s.close(); } catch (e) {}
      }
    }
  }

  async function collectDownsampledWindow(MB, track, tStart, tEnd, targetSr) {
    const maxLen = Math.max(1, Math.ceil((tEnd - tStart) * targetSr));
    const buf = new Float32Array(maxLen);
    let outIdx = 0;
    let sumSq = 0;
    let totalSamples = 0;
    // Goertzel acumuladores a frecuencia nativa para detectar tono 1 kHz exacto
    let gS1 = 0, gS2 = 0, gCoeff = 0, gCount = 0;
    await streamAudioWindow(MB, track, tStart, tEnd, (mono, sr) => {
      if (gCount === 0) {
        const omega = (2 * Math.PI * BEEP_FREQ) / sr;
        gCoeff = 2 * Math.cos(omega);
      }
      const stride = Math.max(1, Math.round(sr / targetSr));
      for (let i = 0; i < mono.length; i++) {
        const v = mono[i];
        sumSq += v * v;
        totalSamples++;
        const s0 = v + gCoeff * gS1 - gS2;
        gS2 = gS1;
        gS1 = s0;
        gCount++;
        if ((totalSamples - 1) % stride === 0 && outIdx < maxLen) {
          buf[outIdx++] = v;
        }
      }
    });
    const rms = totalSamples > 0 ? Math.sqrt(sumSq / totalSamples) : 0;
    // Potencia espectral en 1 kHz normalizada respecto a energía total
    let toneRatio = 0;
    if (gCount > 0 && sumSq > 1e-12) {
      const magSq = gS1 * gS1 + gS2 * gS2 - gCoeff * gS1 * gS2;
      // En Goertzel, energía del bin respecto a sum(x^2) es 2 * magSq / (N * sumSq)
      toneRatio = clamp((2 * magSq) / (gCount * sumSq), 0, 1.5);
    }
    return {
      samples: buf.subarray(0, outIdx),
      count: totalSamples,
      rms: rms,
      dbfs: 20 * Math.log10(rms + 1e-12),
      toneRatio: toneRatio
    };
  }

  function maxNormalizedCrossCorr(a, b, maxLag) {
    const n = Math.min(a.length, b.length);
    if (n < 64) return 0;
    let ea = 0, eb = 0;
    for (let i = 0; i < n; i++) { ea += a[i] * a[i]; eb += b[i] * b[i]; }
    const denom = Math.sqrt(ea * eb);
    if (!(denom > 1e-9)) return 0;
    let best = 0;
    for (let lag = -maxLag; lag <= maxLag; lag++) {
      let dot = 0;
      const i0 = lag > 0 ? lag : 0;
      const i1 = lag > 0 ? n : n + lag;
      for (let i = i0; i < i1; i++) dot += a[i] * b[i - lag];
      const c = Math.abs(dot) / denom;
      if (c > best) best = c;
    }
    return best;
  }

  async function verifyExportedAudio(MB, origFile, outBlob, voiceLayers, opts) {
    const active = activeVoiceLayers(voiceLayers);
    if (!active.length) return { ok: true, checked: 0, details: [] };
    let origInp = null;
    let outInp = null;
    try {
      origInp = new MB.Input({ source: new MB.BlobSource(origFile), formats: MB.ALL_FORMATS });
      outInp = new MB.Input({ source: new MB.BlobSource(outBlob), formats: MB.ALL_FORMATS });
      const origAudio = await origInp.getPrimaryAudioTrack();
      const outAudio = await outInp.getPrimaryAudioTrack();
      if (!origAudio || !outAudio) {
        return { ok: false, reason: 'missing_audio_track', details: [] };
      }
      let origFirst = 0, outFirst = 0;
      try { origFirst = Math.max(0, await origAudio.getFirstTimestamp()); } catch (e) {}
      try { outFirst = Math.max(0, await outAudio.getFirstTimestamp()); } catch (e) {}
      const origEnd = await origAudio.computeDuration();
      const outEnd = await outAudio.computeDuration();
      const origDur = Math.max(0, origEnd - origFirst);
      const outDur = Math.max(0, outEnd - outFirst);
      const durTol = Math.max(0.25, origDur * 0.02);
      if (!(outDur > 0) || Math.abs(outDur - origDur) > durTol) {
        return { ok: false, reason: 'duration_mismatch', origDur: origDur, outDur: outDur, details: [] };
      }
      const shift = (opts && typeof opts.tsOffset === 'number' && Number.isFinite(opts.tsOffset))
        ? opts.tsOffset
        : (outFirst - origFirst);
      const intervals = resolveVoiceIntervals(active, origEnd);
      const details = [];
      for (let i = 0; i < intervals.length; i++) {
        const iv = intervals[i];
        const span = iv.end - iv.start;
        if (span < 0.04) continue;
        const edge = span > 0.1 ? Math.min(0.025, span * 0.12) : 0;
        const a = iv.start + edge;
        const b = iv.end - edge;
        if (b <= a + 0.01) continue;
        const outA = Math.max(0, a + shift);
        const outB = Math.max(0, b + shift);
        if (outB <= outA + 0.01) continue;

        if (iv.mode === 'mute') {
          let sumSq = 0;
          let count = 0;
          await streamAudioWindow(MB, outAudio, outA, outB, (mono) => {
            for (let k = 0; k < mono.length; k++) {
              sumSq += mono[k] * mono[k];
              count++;
            }
          });
          const rms = count > 0 ? Math.sqrt(sumSq / count) : 1;
          const dbfs = 20 * Math.log10(rms + 1e-12);
          const ok = count > 0 && dbfs < -50;
          details.push({ mode: 'mute', start: iv.start, end: iv.end, dbfs: +dbfs.toFixed(2), count: count, ok: ok });
          if (!ok) return { ok: false, reason: 'mute_too_loud', details: details };
        } else {
          // Ventana representativa de hasta 3 s en el centro del tramo
          const winLen = Math.min(3.0, Math.min(b - a, outB - outA));
          const wStart = a + (b - a - winLen) * 0.5;
          const wEnd = wStart + winLen;
          const outWStart = Math.max(0, wStart + shift);
          const outWEnd = outWStart + winLen;
          const targetSr = 4000;
          const origW = await collectDownsampledWindow(MB, origAudio, wStart, wEnd, targetSr);
          const outW = await collectDownsampledWindow(MB, outAudio, outWStart, outWEnd, targetSr);
          if (outW.count === 0) {
            details.push({ mode: iv.mode, start: iv.start, end: iv.end, ok: false, err: 'empty_output' });
            return { ok: false, reason: 'empty_output', details: details };
          }
          const maxLag = Math.round(targetSr * 0.06);
          const corr = origW.rms >= 1e-3 ? maxNormalizedCrossCorr(origW.samples, outW.samples, maxLag) : 0;
          let ok = true;
          let reason = '';
          if (iv.mode === 'beep') {
            if (outW.rms < 0.04) { ok = false; reason = 'beep_missing'; }
            else if (outW.toneRatio < 0.5) { ok = false; reason = 'beep_not_pure'; }
            else if (origW.rms >= 1e-3 && corr > 0.65) { ok = false; reason = 'beep_matches_orig'; }
          } else {
            // disguise: no debe coincidir con el original ni quedar accidentalmente mudo
            if (origW.rms >= 1e-3 && outW.rms < 1e-4) { ok = false; reason = 'disguise_silent'; }
            else if (origW.rms >= 1e-3 && corr > 0.65) { ok = false; reason = 'disguise_matches_orig'; }
          }
          details.push({
            mode: iv.mode, start: iv.start, end: iv.end,
            origDbfs: +origW.dbfs.toFixed(2), outDbfs: +outW.dbfs.toFixed(2),
            toneRatio: +outW.toneRatio.toFixed(3), maxCorr: +corr.toFixed(3),
            ok: ok
          });
          if (!ok) return { ok: false, reason: reason, details: details };
        }
      }
      return { ok: true, checked: details.length, origDur: origDur, outDur: outDur, details: details };
    } catch (e) {
      return { ok: false, reason: 'verify_error', error: String((e && e.message) || e), details: [] };
    } finally {
      try { if (origInp) origInp.dispose(); } catch (e) {}
      try { if (outInp) outInp.dispose(); } catch (e) {}
    }
  }

  root.TapaVoiceFx = {
    VALID_VOICE_MODES,
    VALID_VOICE_STYLES,
    MODE_PRIORITY,
    MUTE_BEEP_MARGIN,
    MUTE_BEEP_FADE,
    DISGUISE_FADE,
    BEEP_FREQ,
    BEEP_AMP,
    normalizeVoiceMode,
    normalizeVoiceStyle,
    newVoiceSeed,
    normalizeVoiceSeed,
    activeVoiceLayers,
    resolveVoiceIntervals,
    raisedCosineEnv,
    buildDisguiseParams,
    disguiseFactorAt,
    createProcessor,
    verifyExportedAudio
  };
})(typeof self !== 'undefined' ? self : this);
