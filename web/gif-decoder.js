/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * gif-decoder.js — Decodificador GIF mínimo 100 % local (sin dependencias).
 */
(function (global) {
  'use strict';

  function lzwDecode(minCodeSize, data, pixelCount) {
    const out = new Uint8Array(pixelCount);
    const clear = 1 << minCodeSize;
    const eoi = clear + 1;
    const prefix = new Int16Array(4096);
    const suffix = new Uint8Array(4096);
    const stack = new Uint8Array(4097);
    for (let i = 0; i < clear; i++) { prefix[i] = -1; suffix[i] = i; }

    let codeSize = minCodeSize + 1;
    let dictSize = eoi + 1;
    let prev = -1, first = 0, op = 0, bits = 0, datum = 0, pos = 0;

    while (op < pixelCount) {
      while (bits < codeSize) {
        if (pos >= data.length) return out;
        datum |= data[pos++] << bits;
        bits += 8;
      }
      let code = datum & ((1 << codeSize) - 1);
      datum >>>= codeSize;
      bits -= codeSize;

      if (code === clear) { codeSize = minCodeSize + 1; dictSize = eoi + 1; prev = -1; continue; }
      if (code === eoi) break;

      if (prev === -1) {
        if (code >= clear) continue;
        out[op++] = suffix[code];
        prev = code; first = code;
        continue;
      }

      const inCode = code;
      let sp = 0;
      if (code >= dictSize) { stack[sp++] = first; code = prev; }
      while (code >= clear) {
        if (sp >= 4096) break;
        stack[sp++] = suffix[code];
        code = prefix[code];
      }
      first = suffix[code];
      stack[sp++] = first;

      if (dictSize < 4096) {
        prefix[dictSize] = prev;
        suffix[dictSize] = first;
        dictSize++;
        if ((dictSize & ((1 << codeSize) - 1)) === 0 && codeSize < 12) codeSize++;
      }
      prev = inCode;
      while (sp > 0 && op < pixelCount) out[op++] = stack[--sp];
    }
    return out;
  }

  function decode(buffer, opts) {
    opts = opts || {};
    const maxFrames = opts.maxFrames > 0 ? opts.maxFrames : 900;
    const maxBytes = opts.maxBytes > 0 ? opts.maxBytes : 192 * 1024 * 1024;
    const b = new Uint8Array(buffer);
    let p = 0;
    const sig = String.fromCharCode(b[0], b[1], b[2]);
    if (sig !== 'GIF') throw new Error('No es un GIF válido');
    p = 6;
    const width = b[p] | (b[p + 1] << 8);
    const height = b[p + 2] | (b[p + 3] << 8);
    const flags = b[p + 4];
    p += 7;
    if (!(width > 0 && height > 0) || width * height > 33554432) throw new Error('GIF demasiado grande');
    const frameBytes = width * height * 4;
    if (frameBytes > maxBytes) throw new Error('GIF demasiado grande');
    let gct = null;
    if (flags & 0x80) {
      const size = 3 * (1 << ((flags & 7) + 1));
      gct = b.subarray(p, p + size);
      p += size;
    }

    const canvasBuf = new Uint8ClampedArray(frameBytes);
    const frames = [];
    let usedBytes = 0;
    let truncated = false;
    let gce = { disposal: 0, transparent: -1, delay: 0.1 };
    let prevDisposal = 0, prevRect = null, savedBuf = null;

    function readSubBlocks() {
      const chunks = [];
      let total = 0;
      while (p < b.length) {
        const len = b[p++];
        if (len === 0) break;
        chunks.push(b.subarray(p, p + len));
        total += len;
        p += len;
      }
      const outArr = new Uint8Array(total);
      let o = 0;
      for (const c of chunks) { outArr.set(c, o); o += c.length; }
      return outArr;
    }

    while (p < b.length) {
      const block = b[p++];
      if (block === 0x3B) break;
      if (block === 0x21) {
        const label = b[p++];
        if (label === 0xF9) {
          const len = b[p++];
          const pf = b[p];
          const delayCs = b[p + 1] | (b[p + 2] << 8);
          gce = {
            disposal: (pf >> 2) & 7,
            transparent: (pf & 1) ? b[p + 3] : -1,
            delay: delayCs > 1 ? delayCs / 100 : 0.1
          };
          p += len;
          readSubBlocks();
        } else {
          readSubBlocks();
        }
      } else if (block === 0x2C) {
        if (frames.length >= maxFrames || usedBytes + frameBytes > maxBytes) {
          truncated = true;
          break;
        }
        const fx = b[p] | (b[p + 1] << 8);
        const fy = b[p + 2] | (b[p + 3] << 8);
        const fw = b[p + 4] | (b[p + 5] << 8);
        const fh = b[p + 6] | (b[p + 7] << 8);
        const iflags = b[p + 8];
        p += 9;
        let table = gct;
        if (iflags & 0x80) {
          const size = 3 * (1 << ((iflags & 7) + 1));
          table = b.subarray(p, p + size);
          p += size;
        }
        const interlaced = !!(iflags & 0x40);
        const minCode = b[p++];
        const data = readSubBlocks();
        const indices = lzwDecode(minCode, data, fw * fh);

        if (prevDisposal === 2 && prevRect) {
          for (let y = prevRect.y; y < prevRect.y + prevRect.h && y < height; y++) {
            for (let x = prevRect.x; x < prevRect.x + prevRect.w && x < width; x++) {
              const i = (y * width + x) * 4;
              canvasBuf[i] = canvasBuf[i + 1] = canvasBuf[i + 2] = canvasBuf[i + 3] = 0;
            }
          }
        } else if (prevDisposal === 3 && savedBuf) {
          canvasBuf.set(savedBuf);
        }
        savedBuf = gce.disposal === 3 ? new Uint8ClampedArray(canvasBuf) : null;

        let rowMap = null;
        if (interlaced) {
          rowMap = new Uint32Array(fh);
          let r = 0;
          const passes = [[0, 8], [4, 8], [2, 4], [1, 2]];
          for (const [start, step] of passes) {
            for (let y = start; y < fh; y += step) rowMap[r++] = y;
          }
        }

        if (table) {
          for (let row = 0; row < fh; row++) {
            const ty = (rowMap ? rowMap[row] : row) + fy;
            if (ty >= height) continue;
            for (let x = 0; x < fw; x++) {
              const tx = x + fx;
              if (tx >= width) continue;
              const idx = indices[row * fw + x];
              if (idx === gce.transparent) continue;
              const ci = idx * 3;
              if (ci + 2 >= table.length) continue;
              const o = (ty * width + tx) * 4;
              canvasBuf[o] = table[ci];
              canvasBuf[o + 1] = table[ci + 1];
              canvasBuf[o + 2] = table[ci + 2];
              canvasBuf[o + 3] = 255;
            }
          }
        }

        frames.push({ imageData: new ImageData(new Uint8ClampedArray(canvasBuf), width, height), delay: gce.delay });
        usedBytes += frameBytes;
        prevDisposal = gce.disposal;
        prevRect = { x: fx, y: fy, w: fw, h: fh };
        gce = { disposal: 0, transparent: -1, delay: 0.1 };
      } else {
        break;
      }
    }
    if (!frames.length) throw new Error('GIF sin fotogramas');
    return { width, height, frames, truncated };
  }

  global.TapaGif = { decode };
})(typeof window !== 'undefined' ? window : self);
