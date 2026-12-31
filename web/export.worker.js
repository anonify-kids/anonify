/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
try {
  globalThis[Symbol.for('mediabunny:workerUrl')] = new URL('mediabunny.worker.js', self.location.href).href;
  globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('mediabunny-aac-encoder.worker.js', self.location.href).href;
} catch (e) {}
importScripts('mediabunny.min.js', 'compositor.js', 'voice-fx.js', 'datos.js', 'exporter.js');
const MB = self.Mediabunny;
const Comp = self.TapaCompositor;
const VoiceFx = self.TapaVoiceFx;
const Exp = self.TapaExporter;
const WORKER_VER = '1.48';
let aacEncLoaded = false;
// El lector de la exportación usa el modo que ganó al abrir el vídeo. Mediabunny no deja elegirlo aparte del codificador
let modoLector = null;
if (typeof VideoDecoder === 'function') {
  const configura = VideoDecoder.prototype.configure;
  VideoDecoder.prototype.configure = function (c) {
    self.TapaLectorN = (self.TapaLectorN || 0) + 1;
    return configura.call(this, modoLector ? Object.assign({}, c, { hardwareAcceleration: modoLector }) : c);
  };
}
async function ensureAacEncoder() {
  if (!aacEncLoaded) {
    importScripts('mediabunny-aac-encoder.min.js');
    aacEncLoaded = true;
  }
  if (self.MediabunnyAacEncoder && typeof self.MediabunnyAacEncoder.registerAacEncoder === 'function') {
    self.MediabunnyAacEncoder.registerAacEncoder();
  } else {
    throw new Error('AAC encoder module missing');
  }
}

let activeConv = null;

function collectAndCloseBitmaps(layers) {
  if (!Array.isArray(layers)) return;
  layers.forEach((l) => {
    if (l.media) {
      if (l.media.source && typeof l.media.source.close === 'function') {
        try { l.media.source.close(); } catch (e) {}
      }
      if (Array.isArray(l.media.frames)) {
        l.media.frames.forEach((f) => {
          if (f && f.source && typeof f.source.close === 'function') {
            try { f.source.close(); } catch (e) {}
          }
        });
      }
    }
    if (Array.isArray(l.revealFrames)) {
      l.revealFrames.forEach((bmp) => {
        if (bmp && typeof bmp.close === 'function') {
          try { bmp.close(); } catch (e) {}
        }
      });
    }
  });
}

async function openOpfsTarget(name) {
  if (!self.navigator || !navigator.storage || typeof navigator.storage.getDirectory !== 'function') return null;
  const dir = await navigator.storage.getDirectory();
  const fh = await dir.getFileHandle(name, { create: true });
  if (typeof fh.createSyncAccessHandle === 'function') {
    const handle = await fh.createSyncAccessHandle();
    handle.truncate(0);
    let closed = false;
    let maxEnd = 0;
    const closeHandle = () => {
      if (closed) return;
      closed = true;
      try { handle.flush(); } catch (e) {}
      try { handle.close(); } catch (e) {}
    };
    const writable = new WritableStream({
      write(chunk) {
        if (chunk && chunk.type === 'write' && chunk.data) {
          const pos = Number(chunk.position) || 0;
          const bytes = chunk.data instanceof Uint8Array ? chunk.data : new Uint8Array(chunk.data);
          handle.write(bytes, { at: pos });
          if (pos + bytes.byteLength > maxEnd) maxEnd = pos + bytes.byteLength;
        } else if (chunk instanceof Uint8Array) {
          handle.write(chunk, { at: maxEnd });
          maxEnd += chunk.byteLength;
        }
      },
      close() { closeHandle(); },
      abort() { closeHandle(); }
    });
    return {
      name,
      writable,
      async finish() { closeHandle(); },
      async getSize() {
        if (!closed) { try { return handle.getSize(); } catch (e) {} }
        const f = await fh.getFile();
        return f.size;
      },
      async cleanup() {
        closeHandle();
        try { await dir.removeEntry(name); } catch (e) {}
      }
    };
  }
  if (typeof fh.createWritable === 'function') {
    const writable = await fh.createWritable();
    return {
      name,
      writable,
      async finish() {},
      async getSize() {
        const f = await fh.getFile();
        return f.size;
      },
      async cleanup() {
        try { await writable.abort(); } catch (e) {}
        try { await dir.removeEntry(name); } catch (e) {}
      }
    };
  }
  return null;
}

self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === 'cancel') {
    if (activeConv) {
      try { await activeConv.cancel(); } catch (err) {}
    }
    return;
  }
  if (m.type !== 'start') return;
  if (m.appVer && m.appVer !== WORKER_VER) {
    collectAndCloseBitmaps(m.layers);
    self.postMessage({ type: 'fail', versionMismatch: true, message: 'version_mismatch' });
    return;
  }

  modoLector = m.lector === 'prefer-software' ? 'prefer-software' : null;
  const layers = m.layers || [];
  let opfsTarget = null;
  let completed = false;
  let lastUi = 0;
  let lastThumb = 0;
  const totalFrames = Math.max(1, m.totalFrames || 1);
  const dur = m.duration || 0;
  const tw = Math.max(2, m.thumbW || 84);
  const th = Math.max(2, m.thumbH || 84);
  let thumbCanvas = null;
  let thumbCtx = null;
  try {
    thumbCanvas = new OffscreenCanvas(tw, th);
    thumbCtx = thumbCanvas.getContext('2d', { alpha: false });
  } catch (err) {}

  try {
    if (m.useOpfs) {
      try {
        opfsTarget = await openOpfsTarget(m.opfsName || ('anonify_out_' + Date.now() + '.mp4'));
      } catch (opfsErr) {
        console.warn('OPFS no disponible en worker, usando memoria', opfsErr);
        opfsTarget = null;
      }
    }

    const res = await Exp.runConversion(MB, Comp, {
      file: m.file,
      dispW: m.dispW,
      dispH: m.dispH,
      layers: layers,
      withAudio: !!m.withAudio,
      forceWasmAac: !!m.forceWasmAac,
      metodo: m.metodo || null,
      lector: modoLector,
      hwPref: m.hwPref || null,
      opfsTarget: opfsTarget,
      voiceFx: VoiceFx,
      ensureAacEncoder: ensureAacEncoder,
      onConversion(c) { activeConv = c; },
      onFrame(ts, srcCanvas, frames) {
        const now = performance.now();
        if (now - lastUi < 120 && frames < totalFrames) return;
        lastUi = now;
        const pctFrames = (frames / totalFrames) * 100;
        const pctTime = dur > 0 ? (ts / dur) * 100 : 0;
        const pct = Math.min(99, Math.max(pctFrames, pctTime * 0.98));
        let thumb = null;
        if (thumbCtx && srcCanvas && (now - lastThumb >= 350 || frames >= totalFrames)) {
          lastThumb = now;
          try {
            thumbCtx.drawImage(srcCanvas, 0, 0, tw, th);
            thumb = thumbCanvas.transferToImageBitmap();
          } catch (err) { thumb = null; }
        }
        const msg = { type: 'progress', frames, ts, pct, thumb };
        self.postMessage(msg, thumb ? [thumb] : []);
      }
    });

    completed = true;
    const transfer = res.buffer ? [res.buffer] : [];
    self.postMessage({ type: 'done', ...res }, transfer);
  } catch (err) {
    if (opfsTarget && !completed) {
      try { await opfsTarget.cleanup(); } catch (cleanErr) {}
    }
    const canceled = !!(MB.ConversionCanceledError && err instanceof MB.ConversionCanceledError);
    self.postMessage({
      type: 'fail',
      canceled: canceled,
      i18nKey: err && err.i18nKey ? err.i18nKey : null,
      i18nVars: err && err.i18nVars ? err.i18nVars : null,
      discarded: err && err.discarded ? err.discarded : null,
      voiceFatal: !!(err && err.voiceFatal),
      message: String((err && err.message) || err)
    });
  } finally {
    activeConv = null;
    collectAndCloseBitmaps(layers);
  }
};
