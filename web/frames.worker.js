/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
try {
  globalThis[Symbol.for('mediabunny:workerUrl')] = new URL('mediabunny.worker.js', self.location.href).href;
} catch (e) {}
importScripts('mediabunny.min.js');
const MB = self.Mediabunny;
const WORKER_VER = '1.47';
let track = null;
let input = null;
const sinks = {};
const jobs = new Map();
const canvases = new Map();
const post = (msg, transfer) => self.postMessage(msg, transfer || []);

function sinkFor(mode) {
  if (!sinks[mode]) sinks[mode] = new MB.VideoSampleSink(track, { hardwareAcceleration: mode });
  return sinks[mode];
}
let fullC = null;
function toBitmap(sample, w, h, crop) {
  const key = w + 'x' + h;
  let c = canvases.get(key);
  if (!c) {
    if (canvases.size > 6) canvases.clear();
    const canvas = new OffscreenCanvas(w, h);
    c = { canvas: canvas, ctx: canvas.getContext('2d', { alpha: false }) };
    canvases.set(key, c);
  }
  c.ctx.imageSmoothingEnabled = true;
  if (!crop) {
    sample.drawWithFit(c.ctx, { fit: 'fill' });
    return c.canvas.transferToImageBitmap();
  }
  // Fotograma entero primero y recorte después, de canvas a canvas
  const k = Math.min(1, w / crop.width);
  const fw = Math.max(2, Math.round(crop.fullW * k));
  const fh = Math.max(2, Math.round(crop.fullH * k));
  if (!fullC) {
    const canvas = new OffscreenCanvas(fw, fh);
    fullC = { canvas: canvas, ctx: canvas.getContext('2d', { alpha: false }) };
  }
  if (fullC.canvas.width !== fw) fullC.canvas.width = fw;
  if (fullC.canvas.height !== fh) fullC.canvas.height = fh;
  fullC.ctx.imageSmoothingEnabled = true;
  sample.drawWithFit(fullC.ctx, { fit: 'fill' });
  const kx = fw / crop.fullW, ky = fh / crop.fullH;
  c.ctx.drawImage(fullC.canvas,
    crop.left * kx, crop.top * ky, crop.width * kx, crop.height * ky,
    0, 0, w, h);
  return c.canvas.transferToImageBitmap();
}
function sendSample(type, id, s, w, h, crop) {
  const ts = s.timestamp, dur = s.duration;
  let bmp;
  try { bmp = toBitmap(s, w, h, crop); } finally { s.close(); }
  post({ type: type, id: id, ts: ts, dur: dur, bmp: bmp }, [bmp]);
}
async function iterate(m) {
  const j = { credits: m.credits, now: null, closed: false, wake: null, w: m.w, h: m.h };
  jobs.set(m.id, j);
  const it = sinkFor(m.mode).samples(m.t);
  try {
    while (!j.closed) {
      if (j.credits <= 0) {
        await new Promise((r) => { j.wake = r; });
        j.wake = null;
        continue;
      }
      const n = await it.next();
      const s = n && !n.done ? n.value : null;
      if (j.closed) { if (s) s.close(); break; }
      if (!s) { post({ type: 'done', id: m.id }); break; }
      if (j.now !== null && s.timestamp + s.duration < j.now) { s.close(); continue; }
      j.credits--;
      sendSample('item', m.id, s, j.w, j.h, m.crop);
    }
  } finally {
    jobs.delete(m.id);
    try { await it.return(); } catch (e) {}
  }
}
self.onmessage = async (e) => {
  const m = e.data;
  const job = jobs.get(m.id);
  try {
    if (m.type === 'open') {
      if (m.appVer && m.appVer !== WORKER_VER) {
        post({ type: 'fail', id: m.id, versionMismatch: true, message: 'version_mismatch' });
        return;
      }
      if (input) { try { input.dispose(); } catch (err) {} input = null; }
      Object.keys(sinks).forEach((k) => { delete sinks[k]; });
      track = null;
      input = new MB.Input({ source: new MB.BlobSource(m.file), formats: MB.ALL_FORMATS });
      track = await input.getPrimaryVideoTrack();
      if (!track || !(await track.canDecode())) throw new Error('undecodable');
      post({ type: 'ready', id: m.id });
    } else if (m.type === 'get') {
      const s = await sinkFor(m.mode).getSample(m.t);
      if (s) sendSample('sample', m.id, s, m.w, m.h, m.crop);
      else post({ type: 'sample', id: m.id });
    } else if (m.type === 'iter') {
      await iterate(m);
    } else if (m.type === 'more' && job) {
      job.credits += m.n;
      job.now = m.now;
      if (m.w > 0 && m.h > 0) { job.w = m.w; job.h = m.h; }
      if (job.wake) job.wake();
    } else if (m.type === 'end' && job) {
      job.closed = true;
      if (job.wake) job.wake();
    }
  } catch (err) {
    post({ type: 'fail', id: m.id, message: String((err && err.message) || err) });
  }
};
