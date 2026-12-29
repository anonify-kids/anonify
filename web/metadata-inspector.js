/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * Anonify — metadata-inspector.js
 * Lectura local de metadatos (EXIF, XMP, QuickTime, Android, 3GPP loci y pistas extra)
 * sin dependencias ni acceso a red, apto para navegador y Node.
 */
(function (root) {
  'use strict';

  const MAX_SLICE = 262144;
  const STRUCTURAL_TIFF_TAGS = new Set([
    0x00FE, 0x00FF, 0x0100, 0x0101, 0x0102, 0x0103, 0x0106, 0x0111, 0x0112,
    0x0115, 0x0116, 0x0117, 0x011A, 0x011B, 0x0128, 0x012D, 0x013E, 0x013F,
    0x0201, 0x0202, 0x0211, 0x0212, 0x0213, 0x0214, 0x8769, 0x8825, 0xA001,
    0xA002, 0xA003, 0xA005, 0x9000, 0x9101, 0xA000
  ]);
  const STRUCTURAL_VIDEO_KEYS = new Set([
    'major_brand', 'minor_version', 'compatible_brands', 'iTunSMPB',
    'handler_name', 'language', 'vendor_id', 'creation_time'
  ]);

  function sanitizeText(val, maxLen) {
    if (val == null) return '';
    const s = String(val).replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim();
    const lim = maxLen || 80;
    return s.length > lim ? s.slice(0, lim - 1) + '…' : s;
  }

  function decodeXmlEntities(str) {
    return String(str || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  }

  function cleanDate(val) {
    if (!val) return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      if (val.getUTCFullYear() < 1980) return '';
      return val.toISOString().slice(0, 19).replace('T', ' ');
    }
    const raw = sanitizeText(val, 40);
    if (!raw) return '';
    let m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(raw);
    if (m) {
      if (Number(m[1]) < 1980) return '';
      return m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4];
    }
    m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}:\d{2})/.exec(raw);
    if (m) {
      if (Number(m[1]) < 1980) return '';
      return m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4];
    }
    m = /^(\d{4})[:-](\d{2})[:-](\d{2})$/.exec(raw);
    if (m) {
      if (Number(m[1]) < 1980) return '';
      return m[1] + '-' + m[2] + '-' + m[3];
    }
    return '';
  }

  function mergeDevice(make, model) {
    const mk = sanitizeText(make, 40);
    const md = sanitizeText(model, 50);
    if (!mk && !md) return '';
    if (!mk) return md;
    if (!md) return mk;
    if (md.toLowerCase().includes(mk.toLowerCase())) return md;
    return sanitizeText(mk + ' ' + md, 80);
  }

  function formatGps(lat, lon, alt) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '';
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return '';
    if (Math.abs(lat) < 1e-6 && Math.abs(lon) < 1e-6) return '';
    let out = lat.toFixed(4) + '°, ' + lon.toFixed(4) + '°';
    if (Number.isFinite(alt) && Math.abs(alt) >= 1 && Math.abs(alt) < 20000) {
      out += ' · ' + Math.round(alt) + ' m';
    }
    return out;
  }

  function readAscii(view, start, len) {
    let out = '';
    const end = Math.min(view.byteLength, start + len);
    for (let i = Math.max(0, start); i < end; i++) {
      const c = view.getUint8(i);
      if (c === 0) break;
      out += String.fromCharCode(c);
    }
    return out;
  }

  function readUtf8(bytes, start, len) {
    const slice = bytes.subarray(Math.max(0, start), Math.min(bytes.length, start + len));
    if (typeof TextDecoder === 'function') {
      try { return new TextDecoder('utf-8', { fatal: false }).decode(slice); } catch (e) {}
    }
    let s = '';
    for (let i = 0; i < slice.length; i++) s += String.fromCharCode(slice[i]);
    return s;
  }

  function parseIso6709(str) {
    if (typeof str !== 'string') return null;
    const m = /^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?/.exec(str.trim());
    if (!m) return null;
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    const alt = m[3] !== undefined ? Number(m[3]) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat, lon, alt };
  }

  function parseLociBox(raw) {
    let bytes = null;
    if (raw instanceof Uint8Array) bytes = raw;
    else if (ArrayBuffer.isView(raw)) bytes = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    else if (Array.isArray(raw)) bytes = Uint8Array.from(raw);
    else if (raw && typeof raw === 'object') {
      const vals = [];
      for (let i = 0; i < 256; i++) {
        if (!(i in raw)) break;
        vals.push(Number(raw[i]) & 0xFF);
      }
      if (vals.length >= 16) bytes = Uint8Array.from(vals);
    }
    if (!bytes || bytes.length < 20) return null;
    let p = 6; // version+flags (4) + language (2)
    while (p < bytes.length && bytes[p] !== 0) p++;
    p += 2; // null terminator + role byte
    if (p + 12 > bytes.length) return null;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const lon = dv.getInt32(p, false) / 65536;
    const lat = dv.getInt32(p + 4, false) / 65536;
    const alt = dv.getInt32(p + 8, false) / 65536;
    return { lat, lon, alt };
  }

  function parseXmpCoord(raw) {
    if (raw == null) return NaN;
    const s = String(raw).trim();
    if (!s) return NaN;
    if (/^[+-]?\d+(?:\.\d+)?$/.test(s)) return Number(s);
    const m = /^(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*([NSEW])$/i.exec(s);
    if (m) {
      const deg = Number(m[1]) + Number(m[2]) / 60 + (m[3] ? Number(m[3]) / 3600 : 0);
      const ref = m[4].toUpperCase();
      return (ref === 'S' || ref === 'W') ? -deg : deg;
    }
    const r = /^(\d+)\s*\/\s*(\d+)$/.exec(s);
    if (r && Number(r[2]) !== 0) return Number(r[1]) / Number(r[2]);
    return NaN;
  }

  function extractXmpField(xml, tag) {
    const esc = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let m = new RegExp('<' + esc + '(?:\\s[^>]*)?>([^<]+)<\\/' + esc + '>', 'i').exec(xml);
    if (m && m[1]) return decodeXmlEntities(m[1]).trim();
    m = new RegExp('<' + esc + '(?:\\s[^>]*)?>\\s*<rdf:Alt>\\s*<rdf:li[^>]*>([^<]+)<\\/rdf:li>', 'i').exec(xml);
    if (m && m[1]) return decodeXmlEntities(m[1]).trim();
    m = new RegExp('<' + esc + '(?:\\s[^>]*)?>\\s*<rdf:Seq>\\s*<rdf:li[^>]*>([^<]+)<\\/rdf:li>', 'i').exec(xml);
    if (m && m[1]) return decodeXmlEntities(m[1]).trim();
    m = new RegExp('\\b' + esc + '\\s*=\\s*"([^"]+)"', 'i').exec(xml);
    if (m && m[1]) return decodeXmlEntities(m[1]).trim();
    return '';
  }

  function createCollector() {
    return {
      gps: null,
      make: '',
      model: '',
      lens: '',
      date: '',
      software: '',
      author: '',
      serial: '',
      tracks: false,
      extraCount: 0
    };
  }

  function applyXmpText(col, text) {
    if (!text) return;
    const start = text.indexOf('<x:xmpmeta');
    const end = text.indexOf('</x:xmpmeta>');
    const xml = (start >= 0 && end > start) ? text.slice(start, end + 12) : text;
    if (!col.make) col.make = sanitizeText(extractXmpField(xml, 'tiff:Make'), 40);
    if (!col.model) col.model = sanitizeText(extractXmpField(xml, 'tiff:Model'), 50);
    if (!col.lens) col.lens = sanitizeText(extractXmpField(xml, 'aux:Lens'), 60);
    if (!col.date) col.date = cleanDate(extractXmpField(xml, 'exif:DateTimeOriginal') || extractXmpField(xml, 'xmp:CreateDate') || extractXmpField(xml, 'photoshop:DateCreated'));
    if (!col.software) col.software = sanitizeText(extractXmpField(xml, 'xmp:CreatorTool'), 60);
    if (!col.author) col.author = sanitizeText(extractXmpField(xml, 'dc:creator') || extractXmpField(xml, 'dc:rights'), 60);
    if (!col.gps) {
      const lat = parseXmpCoord(extractXmpField(xml, 'exif:GPSLatitude'));
      const lon = parseXmpCoord(extractXmpField(xml, 'exif:GPSLongitude'));
      const alt = parseXmpCoord(extractXmpField(xml, 'exif:GPSAltitude'));
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const g = formatGps(lat, lon, alt);
        if (g) col.gps = g;
      }
    }
  }

  function parseTiffExif(view, tiffStart, maxEnd, col) {
    const end = Math.min(view.byteLength, maxEnd);
    if (tiffStart < 0 || tiffStart + 8 > end) return;
    const bo = view.getUint16(tiffStart, false);
    const le = bo === 0x4949 ? true : (bo === 0x4D4D ? false : null);
    if (le === null) return;
    if (view.getUint16(tiffStart + 2, le) !== 42) return;
    const ifd0Off = view.getUint32(tiffStart + 4, le);

    function typeSize(t) {
      if (t === 1 || t === 2 || t === 6 || t === 7) return 1;
      if (t === 3 || t === 8) return 2;
      if (t === 4 || t === 9 || t === 11) return 4;
      if (t === 5 || t === 10 || t === 12) return 8;
      return 0;
    }

    function readEntryValue(entryOff, type, count) {
      const sz = typeSize(type);
      if (!sz || count <= 0 || count > 256) return null;
      const total = sz * count;
      const valPos = total <= 4 ? entryOff + 8 : tiffStart + view.getUint32(entryOff + 8, le);
      if (valPos < tiffStart || valPos + total > end) return null;
      if (type === 2) return sanitizeText(readAscii(view, valPos, count), 80);
      if (type === 1 && count === 1) return view.getUint8(valPos);
      if (type === 3 && count === 1) return view.getUint16(valPos, le);
      if (type === 4 && count === 1) return view.getUint32(valPos, le);
      if (type === 5) {
        const arr = [];
        for (let i = 0; i < count; i++) {
          const num = view.getUint32(valPos + i * 8, le);
          const den = view.getUint32(valPos + i * 8 + 4, le);
          if (!den) return null;
          arr.push(num / den);
        }
        return count === 1 ? arr[0] : arr;
      }
      return null;
    }

    function walkIfd(relOff, kind) {
      const pos = tiffStart + relOff;
      if (relOff <= 0 || pos + 2 > end) return;
      const count = Math.min(256, view.getUint16(pos, le));
      let gpsData = kind === 'gps' ? {} : null;
      for (let i = 0; i < count; i++) {
        const ep = pos + 2 + i * 12;
        if (ep + 12 > end) break;
        const tag = view.getUint16(ep, le);
        const type = view.getUint16(ep + 2, le);
        const cnt = view.getUint32(ep + 4, le);

        if (kind === 'ifd0') {
          if (tag === 0x8769) {
            const sub = readEntryValue(ep, 4, 1);
            if (sub) walkIfd(sub, 'exif');
          } else if (tag === 0x8825) {
            const sub = readEntryValue(ep, 4, 1);
            if (sub) walkIfd(sub, 'gps');
          } else if (tag === 0x010F && !col.make) {
            col.make = sanitizeText(readEntryValue(ep, type, cnt), 40);
          } else if (tag === 0x0110 && !col.model) {
            col.model = sanitizeText(readEntryValue(ep, type, cnt), 50);
          } else if (tag === 0x0131 && !col.software) {
            col.software = sanitizeText(readEntryValue(ep, type, cnt), 60);
          } else if (tag === 0x0132 && !col.date) {
            col.date = cleanDate(readEntryValue(ep, type, cnt));
          } else if ((tag === 0x013B || tag === 0x8298) && !col.author) {
            col.author = sanitizeText(readEntryValue(ep, type, cnt), 60);
          } else if (!STRUCTURAL_TIFF_TAGS.has(tag)) {
            col.extraCount++;
          }
        } else if (kind === 'exif') {
          if ((tag === 0x9003 || tag === 0x9004) && !col.date) {
            col.date = cleanDate(readEntryValue(ep, type, cnt));
          } else if (tag === 0xA434 && !col.lens) {
            col.lens = sanitizeText(readEntryValue(ep, type, cnt), 60);
          } else if ((tag === 0xA431 || tag === 0xA435) && !col.serial) {
            col.serial = sanitizeText(readEntryValue(ep, type, cnt), 40);
          } else if (!STRUCTURAL_TIFF_TAGS.has(tag)) {
            col.extraCount++;
          }
        } else if (kind === 'gps') {
          const val = readEntryValue(ep, type, cnt);
          if (tag === 0x0001) gpsData.latRef = String(val || '').toUpperCase();
          else if (tag === 0x0002) gpsData.lat = val;
          else if (tag === 0x0003) gpsData.lonRef = String(val || '').toUpperCase();
          else if (tag === 0x0004) gpsData.lon = val;
          else if (tag === 0x0005) gpsData.altRef = Number(val) || 0;
          else if (tag === 0x0006) gpsData.alt = Number(val);
        }
      }
      if (kind === 'gps' && !col.gps && Array.isArray(gpsData.lat) && gpsData.lat.length === 3 && Array.isArray(gpsData.lon) && gpsData.lon.length === 3) {
        let lat = gpsData.lat[0] + gpsData.lat[1] / 60 + gpsData.lat[2] / 3600;
        let lon = gpsData.lon[0] + gpsData.lon[1] / 60 + gpsData.lon[2] / 3600;
        if (gpsData.latRef === 'S') lat = -lat;
        if (gpsData.lonRef === 'W') lon = -lon;
        const alt = Number.isFinite(gpsData.alt) ? (gpsData.altRef === 1 ? -gpsData.alt : gpsData.alt) : NaN;
        const g = formatGps(lat, lon, alt);
        if (g) col.gps = g;
      }
    }

    walkIfd(ifd0Off, 'ifd0');
  }

  function finalizeReport(col) {
    const items = [];
    if (col.gps) items.push({ kind: 'gps', value: col.gps });
    const dev = mergeDevice(col.make, col.model);
    if (dev) items.push({ kind: 'device', value: dev });
    if (col.lens) items.push({ kind: 'lens', value: col.lens });
    if (col.date) items.push({ kind: 'date', value: col.date });
    if (col.software) items.push({ kind: 'software', value: col.software });
    if (col.author) items.push({ kind: 'author', value: col.author });
    if (col.serial) items.push({ kind: 'serial', value: col.serial });
    if (col.tracks) items.push({ kind: 'tracks', value: '' });
    return { items, extraCount: col.extraCount };
  }

  function findAscii(bytes, needle, desde) {
    const nlen = needle.length;
    for (let i = desde || 0; i <= bytes.length - nlen; i++) {
      let ok = true;
      for (let j = 0; j < nlen; j++) {
        if (bytes[i + j] !== needle.charCodeAt(j)) { ok = false; break; }
      }
      if (ok) return i;
    }
    return -1;
  }

  function inspectPhotoBuffer(buf) {
    const col = createCollector();
    if (!buf || !buf.byteLength) return finalizeReport(col);
    const bytes = new Uint8Array(buf);
    const view = new DataView(buf);

    // JPEG
    if (bytes.length >= 4 && bytes[0] === 0xFF && bytes[1] === 0xD8) {
      let p = 2;
      while (p + 4 <= bytes.length) {
        if (bytes[p] !== 0xFF) break;
        const marker = bytes[p + 1];
        if (marker === 0xDA || marker === 0xD9) break;
        if (marker === 0xD8 || (marker >= 0xD0 && marker <= 0xD7)) { p += 2; continue; }
        const len = view.getUint16(p + 2, false);
        if (len < 2) break;
        const dataStart = p + 4;
        const dataEnd = Math.min(bytes.length, p + 2 + len);
        if (marker === 0xE1) {
          if (readAscii(view, dataStart, 6) === 'Exif') {
            parseTiffExif(view, dataStart + 6, dataEnd, col);
          } else {
            const hdr = readAscii(view, dataStart, 29);
            if (hdr === 'http://ns.adobe.com/xap/1.0/') {
              applyXmpText(col, readUtf8(bytes, dataStart + 29, dataEnd - (dataStart + 29)));
            }
          }
        } else if (marker === 0xED || marker === 0xFE) {
          col.extraCount++;
        }
        p = p + 2 + len;
      }
      return finalizeReport(col);
    }

    // PNG
    if (bytes.length >= 16 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
      let p = 8;
      while (p + 12 <= bytes.length) {
        const len = view.getUint32(p, false);
        const tag = readAscii(view, p + 4, 4);
        const ds = p + 8;
        const de = Math.min(bytes.length, ds + len);
        if (tag === 'eXIf') {
          parseTiffExif(view, ds, de, col);
        } else if (tag === 'tEXt' || tag === 'iTXt') {
          const text = readUtf8(bytes, ds, de - ds);
          const nul = text.indexOf('\0');
          if (nul > 0) {
            const key = text.slice(0, nul);
            const val = text.slice(nul + 1).replace(/^\0+/, '');
            if (key === 'XML:com.adobe.xmp') applyXmpText(col, val);
            else if (/^software$/i.test(key) && !col.software) col.software = sanitizeText(val, 60);
            else if (/^(author|artist|copyright)$/i.test(key) && !col.author) col.author = sanitizeText(val, 60);
            else if (/^creation\s*time$/i.test(key) && !col.date) col.date = cleanDate(val);
            else if (/^(description|comment|title)$/i.test(key)) col.extraCount++;
          }
        } else if (tag === 'IEND') {
          break;
        }
        const next = p + 12 + len;
        if (next <= p) break;
        p = next;
      }
      return finalizeReport(col);
    }

    // WebP
    if (bytes.length >= 16 && readAscii(view, 0, 4) === 'RIFF' && readAscii(view, 8, 4) === 'WEBP') {
      let p = 12;
      while (p + 8 <= bytes.length) {
        const tag = readAscii(view, p, 4);
        const len = view.getUint32(p + 4, true);
        const ds = p + 8;
        const de = Math.min(bytes.length, ds + len);
        if (tag === 'EXIF') {
          const off = readAscii(view, ds, 6) === 'Exif' ? ds + 6 : ds;
          parseTiffExif(view, off, de, col);
        } else if (tag === 'XMP ') {
          applyXmpText(col, readUtf8(bytes, ds, de - ds));
        }
        const next = p + 8 + len + (len & 1);
        if (next <= p) break;
        p = next;
      }
      return finalizeReport(col);
    }

    // HEIC / HEIF / AVIF fallback scan
    for (let i = findAscii(bytes, 'Exif\0\0'); i >= 0; i = findAscii(bytes, 'Exif\0\0', i + 4)) {
      const c = bytes[i + 6];
      if (c !== bytes[i + 7] || (c !== 0x49 && c !== 0x4D)) continue;
      parseTiffExif(view, i + 6, bytes.length, col);
      break;
    }
    const xmpIdx = findAscii(bytes, '<x:xmpmeta');
    if (xmpIdx >= 0) applyXmpText(col, readUtf8(bytes, xmpIdx, Math.min(65536, bytes.length - xmpIdx)));
    return finalizeReport(col);
  }

  function scanBufferForVideoHints(buf, col) {
    if (!buf || !buf.byteLength) return;
    const bytes = new Uint8Array(buf);
    const view = new DataView(buf);
    const xmpIdx = findAscii(bytes, '<x:xmpmeta');
    if (xmpIdx >= 0) applyXmpText(col, readUtf8(bytes, xmpIdx, Math.min(65536, bytes.length - xmpIdx)));

    // Scan for MP4 'hdlr' boxes pointing to subtitle/text/timecode tracks
    for (let i = 4; i <= bytes.length - 16; i++) {
      if (bytes[i] === 0x68 && bytes[i + 1] === 0x64 && bytes[i + 2] === 0x6C && bytes[i + 3] === 0x72) {
        const boxSize = view.getUint32(i - 4, false);
        if (boxSize < 24 || boxSize > 4096) continue;
        const hType = readAscii(view, i + 12, 4);
        if (hType === 'sbtl' || hType === 'text' || hType === 'tmcd' || hType === 'meta') {
          col.tracks = true;
        }
      }
    }
  }

  function inspectVideoMetadata(tags, headBuf, tailBuf) {
    const col = createCollector();
    if (tags && typeof tags === 'object') {
      if (tags.creationTime && !col.date) col.date = cleanDate(tags.creationTime);
      if (tags.date && !col.date) col.date = cleanDate(tags.date);
      if (tags.artist && !col.author) col.author = sanitizeText(tags.artist, 60);
      const raw = tags.raw && typeof tags.raw === 'object' ? tags.raw : {};

      // Location: QuickTime ISO6709, ©xyz, location, 3GPP loci
      const locStr = raw['com.apple.quicktime.location.ISO6709'] || raw['©xyz'] || raw.location;
      if (typeof locStr === 'string' && !col.gps) {
        const p = parseIso6709(locStr);
        if (p) col.gps = formatGps(p.lat, p.lon, p.alt);
      }
      if (!col.gps && raw.loci) {
        const p = parseLociBox(raw.loci);
        if (p) col.gps = formatGps(p.lat, p.lon, p.alt);
      }

      // Device Make / Model
      const mk = raw['com.apple.quicktime.make'] || raw['com.android.manufacturer'];
      const md = raw['com.apple.quicktime.model'] || raw['com.android.model'];
      if (mk && !col.make) col.make = sanitizeText(mk, 40);
      if (md && !col.model) col.model = sanitizeText(md, 50);

      // Software / OS / Encoder
      if (!col.software) {
        if (raw['com.android.version']) col.software = sanitizeText('Android ' + raw['com.android.version'], 60);
        else if (raw['com.apple.quicktime.software']) col.software = sanitizeText(raw['com.apple.quicktime.software'], 60);
      }

      // Date
      if (!col.date) {
        col.date = cleanDate(raw['com.apple.quicktime.creationdate'] || raw.creation_time);
      }

      // Author / copyright
      if (!col.author) {
        col.author = sanitizeText(raw['©ART'] || raw.artist || raw.cprt || raw.copyright, 60);
      }

      // Count other informative raw tags (skip structural / pure muxer Lavf noise)
      Object.keys(raw).forEach((k) => {
        if (STRUCTURAL_VIDEO_KEYS.has(k)) return;
        if (/^(com\.apple\.quicktime\.(make|model|software|creationdate|location\.ISO6709)|com\.android\.(manufacturer|model|version)|©xyz|location|loci|©ART|cprt|artist|copyright)$/i.test(k)) return;
        if ((k === '©too' || k === 'encoder') && /^Lavf/i.test(String(raw[k] || ''))) return;
        col.extraCount++;
      });
    }
    scanBufferForVideoHints(headBuf, col);
    scanBufferForVideoHints(tailBuf, col);
    return finalizeReport(col);
  }

  async function inspectPhotoFile(file) {
    if (!file || typeof file.slice !== 'function') return finalizeReport(createCollector());
    try {
      const head = await file.slice(0, file.size > 4e7 ? MAX_SLICE : file.size).arrayBuffer();
      return inspectPhotoBuffer(head);
    } catch (e) {
      return finalizeReport(createCollector());
    }
  }

  async function inspectVideoFile(file, tags) {
    let head = null;
    let tail = null;
    try {
      if (file && typeof file.slice === 'function') {
        head = await file.slice(0, MAX_SLICE).arrayBuffer();
        if (file.size > MAX_SLICE) {
          tail = await file.slice(Math.max(0, file.size - MAX_SLICE)).arrayBuffer();
        }
      }
    } catch (e) {}
    return inspectVideoMetadata(tags, head, tail);
  }

  root.TapaMeta = { inspectPhotoFile, inspectVideoFile, inspectPhotoBuffer, inspectVideoMetadata };
})(typeof self !== 'undefined' ? self : this);
