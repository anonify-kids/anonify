/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * Anonify — exporter.js
 * Codificación y composición de exportación sin DOM ni i18n (apto para página y workers).
 */
(function (root) {
  'use strict';

  function even(v) {
    return Math.max(2, Math.round(v / 2) * 2);
  }

  class ExportError extends Error {
    constructor(key, vars, extra) {
      super(key);
      this.name = 'ExportError';
      this.i18nKey = key;
      this.i18nVars = vars || null;
      if (extra && typeof extra === 'object') Object.assign(this, extra);
    }
  }

  async function chooseVideoCodec(MB, w, h, hwPref) {
    const prefs = hwPref === 'prefer-software' ? ['prefer-software', 'prefer-hardware', 'no-preference'] : (hwPref ? [hwPref] : ['prefer-hardware', 'no-preference']);
    for (const hw of prefs) {
      const opts = { width: w, height: h, quality: MB.QUALITY_HIGH, hardwareAcceleration: hw };
      try {
        const c = await MB.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], opts);
        if (c) return { codec: c, hardwareAcceleration: hw };
      } catch (e) {}
    }
    return null;
  }

  // Si el vídeo solo está girado, no lo pases por otro lienzo: drawWithFit ya aplica el giro al pintar
  const soloGiro = (s, o) => (s.displayWidth === o.width && s.displayHeight === o.height ? s.clone() : null);

  async function runConversion(MB, Comp, opts) {
    const file = opts.file;
    const dispW = opts.dispW;
    const dispH = opts.dispH;
    const layers = opts.layers || [];
    const withAudio = !!opts.withAudio;
    const hwPref = opts.hwPref || null;
    const opfsTarget = opts.opfsTarget || null;
    const voiceFx = opts.voiceFx || (typeof self !== 'undefined' ? self.TapaVoiceFx : null);
    const ensureAacEncoder = typeof opts.ensureAacEncoder === 'function' ? opts.ensureAacEncoder : null;
    const onConversion = typeof opts.onConversion === 'function' ? opts.onConversion : null;
    const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
    const onFrame = typeof opts.onFrame === 'function' ? opts.onFrame : null;
    const voiceLayers = (withAudio && voiceFx) ? voiceFx.activeVoiceLayers(layers) : [];
    const wantVoiceProcess = voiceLayers.length > 0;

    const inp = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });
    if (typeof MB.registerVideoSampleTransformer === 'function') MB.registerVideoSampleTransformer(soloGiro);
    const useStream = !!(opfsTarget && opfsTarget.writable && typeof MB.StreamTarget === 'function');
    const format = useStream
      ? new MB.Mp4OutputFormat({ fastStart: false })
      : new MB.Mp4OutputFormat({ fastStart: 'in-memory' });
    const target = useStream
      ? new MB.StreamTarget(opfsTarget.writable, { chunked: true, chunkSize: 4 * 1024 * 1024 })
      : new MB.BufferTarget();
    const output = new MB.Output({ format: format, target: target });
    const notes = [];
    let canvas = null;
    let frames = 0;
    let drawMs = 0, layersMs = 0, thumbMs = 0, pasoMs = 0;
    const execT0 = performance.now();

    const sourceOf = (l, t) => {
      if (l.type === 'text' && l.revealFrames && l.revealFrames.length) {
        const idx = Comp.textRevealIndex(l, t, l.revealFrames.length);
        if (idx >= 0) return l.revealFrames[idx];
      }
      return Comp.getLayerSource(l, t - l.start);
    };

    try {
      const vt = await inp.getPrimaryVideoTrack();
      if (!vt) throw new ExportError('errNoVideoTrack');
      const giro = await vt.getRotation();
      if (voiceLayers.length) {
        const finVideo = await vt.computeDuration();
        voiceLayers.forEach((l) => { if (l.end >= finVideo - 0.05) l.end = 1e6; });
      }

      let outW = even(dispW), outH = even(dispH);
      let chosen = await chooseVideoCodec(MB, outW, outH, hwPref);
      if (!chosen) {
        const origW = outW, origH = outH;
        for (const maxDim of [1920, 1280]) {
          const s = maxDim / Math.max(origW, origH);
          if (s < 1) {
            outW = even(origW * s); outH = even(origH * s);
            chosen = await chooseVideoCodec(MB, outW, outH, hwPref);
            if (chosen) {
              notes.push({ key: 'exportResReduced', vars: { w: outW, h: outH }, warn: false });
              break;
            }
          }
        }
      }
      if (!chosen) throw new ExportError('errCannotEncode');

      let chosenAudio = null;
      let voiceProc = null;
      let audioSr = 0;
      let audioCh = 0;
      if (withAudio) {
        const audioTracks = await inp.getAudioTracks();
        if (audioTracks.length) {
          if (wantVoiceProcess) {
            chosenAudio = audioTracks[0];
            let decodable = false;
            try { decodable = await chosenAudio.canDecode(); } catch (e) {}
            if (!decodable) throw new ExportError('errAudioBrowserUnsupported', null, { voiceFatal: true });
            audioSr = await chosenAudio.getSampleRate();
            audioCh = await chosenAudio.getNumberOfChannels();
            const encCfg = { sampleRate: audioSr, numberOfChannels: audioCh, bitrate: 128000 };
            let canAac = false;
            try { canAac = await MB.canEncodeAudio('aac', encCfg); } catch (e) {}
            if (!canAac || opts.forceWasmAac) {
              if (!ensureAacEncoder) throw new ExportError('errAudioBrowserUnsupported', null, { voiceFatal: true });
              try {
                await ensureAacEncoder();
              } catch (encErr) {
                throw new ExportError('errAudioBrowserUnsupported', null, { voiceFatal: true, cause: encErr });
              }
              try { canAac = await MB.canEncodeAudio('aac', encCfg); } catch (e) { canAac = false; }
            }
            if (!canAac) throw new ExportError('errAudioBrowserUnsupported', null, { voiceFatal: true });
          } else {
            const supported = format.getSupportedAudioCodecs();
            for (const at of audioTracks) {
              let c = null;
              try { c = await at.getCodec(); } catch (e) {}
              if (c && supported.includes(c)) { chosenAudio = at; break; }
            }
            if (!chosenAudio) notes.push({ key: 'exportAudioIncompat', vars: null, warn: true });
          }
        }
      }
      const processingAudio = !!(wantVoiceProcess && chosenAudio);

      canvas = Comp.makeCanvas(outW, outH);
      const ctx = canvas.getContext('2d', { alpha: false });
      let tsOffset = 0;
      // Qué va más rápido en este aparato: los datos del fotograma o el lienzo. Se mide con un fotograma real, sus máscaras y el codificador
      const Datos = root.TapaDatos, pintor = Datos ? Datos.crea(Comp, outW, outH) : null;
      const opcionesDe = (s) => ({ frameDur: s.duration, clean: null, sourceOf: sourceOf });
      let metodo = 'lienzo', prueba = null, datosMs = 0, fallo = '';
      const mide = async (haz) => {
        const n = 10, out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
        const src = new MB.VideoSampleSource({ codec: chosen.codec, quality: MB.QUALITY_HIGH, hardwareAcceleration: chosen.hardwareAcceleration });
        try {
          out.addVideoTrack(src);
          await out.start();
          const t0 = performance.now();
          for (let i = 0; i < n; i++) {
            const v = await haz();
            v.setTimestamp(i / 30);
            await src.add(v);
            v.close();
          }
          src.close();
          await out.finalize();
          return Math.round((performance.now() - t0) / n);
        } catch (e) {
          try { await out.cancel(); } catch (x) {}
          throw e;
        }
      };
      // Las máscaras desenfocadas salen de unas copias pequeñas del fotograma limpio, hechas una vez por fotograma.
      // Pintar cada máscara por su cuenta, con lienzos intermedios, es lo que más tarda en un móvil lento.
      // Solo si todas son iguales: así una máscara floja nunca destapa lo que otra tapa más
      const tapas = layers.filter((l) => l.type === 'censor' && !l.off), modelo = tapas[0] || {};
      const iguales = tapas.length > 0 && ['blur', 'pixel'].includes(modelo.censorMode || 'blur') &&
        tapas.every((l) => (l.censorMode || 'blur') === (modelo.censorMode || 'blur') && l.censorStrength === modelo.censorStrength);
      const piramide = iguales ? Comp.creaPiramide(outW, outH) : null;
      const pintura = piramide ? 'piramide' : 'lienzo';
      const pintaEn = (s, t) => {
        s.drawWithFit(ctx, { fit: 'fill' });
        if (piramide) piramide.base((x) => s.drawWithFit(x, { fit: 'fill' }));
        Comp.drawLayers(ctx, outW, outH, t, layers, { frameDur: s.duration, clean: piramide, cleanOnly: !!piramide, sourceOf: sourceOf });
      };
      const activas = (t) => tapas.filter((l) => t >= l.start && t <= l.end).length;
      let tPrueba = 0;
      tapas.forEach((l) => { if (activas(l.start + 0.1) > activas(tPrueba)) tPrueba = l.start + 0.1; });
      // Al leer con el procesador puede escribir más rápido el chip: se prueban los dos con fotogramas reales y sus máscaras
      let escritor = null;
      const ritmoDe = async (como) => {
        const tp = [], out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
        const src = new MB.VideoSampleSource({ codec: como.codec, quality: MB.QUALITY_HIGH, hardwareAcceleration: como.hardwareAcceleration, onEncodedPacket: () => { tp.push(performance.now()); } });
        const it = new MB.VideoSampleSink(vt, { hardwareAcceleration: 'prefer-software' }).samples();
        try {
          out.addVideoTrack(src);
          await out.start();
          for (let i = 0; i < 20; i++) {
            const r = await it.next();
            if (r.done) break;
            const s = r.value;
            pintaEn(s, tPrueba + i / 30);
            s.close();
            const v = new MB.VideoSample(canvas, { timestamp: i / 30, duration: 1 / 30 });
            await src.add(v);
            v.close();
          }
          src.close();
          await out.finalize();
          return tp.length > 4 ? Math.round((tp[tp.length - 1] - tp[0]) / (tp.length - 1)) : 9999;
        } catch (e) {
          try { await out.cancel(); } catch (x) {}
          return 9999;
        } finally {
          try { await it.return(); } catch (e) {}
        }
      };
      const conTope = (p) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(9999), 10000))]);
      if (opts.lector === 'prefer-software' && chosen.hardwareAcceleration === 'prefer-software') {
        const chip = await chooseVideoCodec(MB, outW, outH, 'prefer-hardware');
        if (chip) {
          const antes = root.TapaLectorN || 0;
          escritor = { procesador: await conTope(ritmoDe(chosen)), chip: await conTope(ritmoDe(chip)) };
          // Solo vale si el vídeo se lee en este mismo hilo, donde el lector se puede fijar aparte del codificador
          if ((root.TapaLectorN || 0) > antes && escritor.chip < escritor.procesador * 0.9) chosen = chip;
          escritor.elegido = chosen === chip ? 'chip' : 'procesador';
          escritor.mascaras = activas(tPrueba);
        }
      }
      // El método rápido va en Safari y en iPhone, y en los demás si se lee y se escribe con el procesador: el fotograma ya está en memoria
      const nav = navigator.userAgent, safari = /AppleWebKit/.test(nav) && !/Chrome|Chromium|Android/.test(nav);
      const enMemoria = !/Android/.test(nav) && opts.lector === 'prefer-software' && chosen.hardwareAcceleration === 'prefer-software';
      if (pintor && (opts.metodo === 'datos' || (opts.metodo !== 'lienzo' && (safari || enMemoria)))) {
        let s = null;
        try {
          const l = layers.find((v) => v.type !== 'voice' && !v.off), t = l ? l.start + Math.min(1, (l.end - l.start) / 2) : 0;
          s = await new MB.VideoSampleSink(vt, enMemoria ? { hardwareAcceleration: 'prefer-software' } : undefined).getSample(Math.max(await vt.getFirstTimestamp(), t));
          if (!s || !Datos.vale(s, outW, outH)) throw new Error('formato ' + (s && s.format));
          prueba = { datos: await mide(async () => (await pintor(MB, s, t, layers, opcionesDe(s))).sale) };
          if (opts.metodo !== 'datos' && (enMemoria || prueba.datos > 50)) {
            prueba.lienzo = await mide(async () => {
              s.drawWithFit(ctx, { fit: 'fill' });
              Comp.drawLayers(ctx, outW, outH, t, layers, opcionesDe(s));
              return new MB.VideoSample(canvas, { timestamp: 0, duration: s.duration });
            });
          }
          if (opts.metodo === 'datos' || !(prueba.lienzo < prueba.datos)) metodo = 'datos';
        } catch (e) {
          fallo = String((e && e.message) || e);
        } finally {
          if (s) s.close();
        }
      }

      const conv = await MB.Conversion.init({
        input: inp,
        output: output,
        tags: { creationTime: null },
        showWarnings: false,
        copy: { shiftTolerance: 0.1 },
        video: (track) => {
          if (track.id !== vt.id) return { discard: true };
          return {
            codec: chosen.codec,
            hardwareAcceleration: chosen.hardwareAcceleration,
            quality: MB.QUALITY_HIGH,
            width: outW,
            height: outH,
            fit: 'fill',
            allowTransformationMetadata: false,
            forceTranscode: true,
            processedWidth: outW,
            processedHeight: outH,
            process: async (sample) => {
              const tIn = sample.timestamp - tsOffset;
              if (metodo === 'datos') {
                const a = performance.now();
                let r = null;
                try { r = await pintor(MB, sample, tIn, layers, opcionesDe(sample)); }
                catch (e) { metodo = 'lienzo'; fallo = String((e && e.message) || e); }
                if (r) {
                  const b = performance.now();
                  datosMs += b - a;
                  frames++;
                  if (onFrame) {
                    onFrame(tIn, r.marco, frames);
                    thumbMs += performance.now() - b;
                  }
                  return r.sale;
                }
              }
              const t0 = performance.now();
              const t1 = t0;
              pintaEn(sample, tIn);
              const t2 = performance.now();
              layersMs += t2 - t1;
              frames++;
              if (onFrame) {
                onFrame(tIn, canvas, frames);
                thumbMs += performance.now() - t2;
              }
              const t3 = performance.now();
              const sale = new MB.VideoSample(canvas, { timestamp: sample.timestamp, duration: sample.duration });
              pasoMs += performance.now() - t3;
              return sale;
            }
          };
        },
        audio: (track) => {
          if (chosenAudio && track.id === chosenAudio.id) {
            if (processingAudio) {
              return {
                forceTranscode: true,
                codec: 'aac',
                bitrate: 128000,
                numberOfChannels: audioCh,
                sampleRate: audioSr,
                sampleFormat: 'f32',
                processedNumberOfChannels: audioCh,
                processedSampleRate: audioSr,
                process: (sample) => {
                  try {
                    const sr = sample.sampleRate || audioSr;
                    const ch = sample.numberOfChannels || audioCh;
                    if (!voiceProc || voiceProc.sampleRate !== sr || voiceProc.numberOfChannels !== ch) {
                      voiceProc = voiceFx.createProcessor(sr, ch, voiceLayers);
                    }
                    return voiceProc.processAudioSample(MB, sample, tsOffset);
                  } catch (e) {
                    throw new ExportError('errVoiceProcessFail', null, { voiceFatal: true, cause: e });
                  }
                }
              };
            }
            return { forceTranscode: false };
          }
          return { discard: true };
        }
      });

      if (!conv.isValid) {
        const discarded = conv.discardedTracks.map((d) => ({
          isVideo: d.track.isVideoTrack(),
          reason: d.reason
        }));
        throw new ExportError('errInvalidConv', null, { discarded: discarded });
      }
      if (chosenAudio && conv.discardedTracks.some((d) => d.track.id === chosenAudio.id)) {
        if (processingAudio) throw new ExportError('errAudioBrowserUnsupported', null, { voiceFatal: true });
        const d = conv.discardedTracks.find((x) => x.track.id === chosenAudio.id);
        notes.push({ key: 'exportAudioDiscarded', vars: { reason: d.reason }, warn: true });
        chosenAudio = null;
      }

      if (typeof conv._timestampOffset === 'number' && isFinite(conv._timestampOffset)) tsOffset = conv._timestampOffset;
      else throw new Error('Mediabunny: falta _timestampOffset');
      if (onConversion) onConversion(conv);
      if (onProgress) conv.onProgress = onProgress;
      try {
        await conv.execute();
      } catch (execErr) {
        if (processingAudio && !(execErr instanceof ExportError)) {
          if (MB.ConversionCanceledError && execErr instanceof MB.ConversionCanceledError) throw execErr;
        }
        throw execErr;
      }
      if (onConversion) onConversion(null);
      const timing = {
        totalMs: +(performance.now() - execT0).toFixed(1),
        drawMs: +drawMs.toFixed(1),
        layersMs: +layersMs.toFixed(1),
        thumbMs: +thumbMs.toFixed(1),
        pasoMs: +pasoMs.toFixed(1),
        giro: giro,
        frames: frames,
        metodo: metodo,
        prueba: prueba,
        datosMs: Math.round(datosMs),
        fallo: fallo,
        escritor: escritor,
        pintura: pintura
      };

      if (useStream) {
        if (opfsTarget.finish) await opfsTarget.finish();
        if (opfsTarget.getSize && (await opfsTarget.getSize()) <= 0) throw new ExportError('errEmptyOutput');
        return { buffer: null, opfsName: opfsTarget.name, notes: notes, hasAudio: !!chosenAudio, voiceProcessed: processingAudio, tsOffset: tsOffset, width: outW, height: outH, codec: chosen.codec, frames: frames, timing: timing };
      }

      const buf = target.buffer;
      if (!buf || !buf.byteLength) throw new ExportError('errEmptyOutput');
      return { buffer: buf, opfsName: null, notes: notes, hasAudio: !!chosenAudio, voiceProcessed: processingAudio, tsOffset: tsOffset, width: outW, height: outH, codec: chosen.codec, frames: frames, timing: timing };
    } finally {
      if (onConversion) onConversion(null);
      if (canvas) { canvas.width = 0; canvas.height = 0; canvas = null; }
      try { inp.dispose(); } catch (e) {}
    }
  }

  async function runPhotoVideoExport(MB, Comp, opts) {
    const baseSource = opts.baseCanvas;
    const layers = opts.layers || [];
    const totalDur = Math.max(0.4, Math.min(60, Number(opts.duration) || 3));
    const fps = opts.fps > 0 ? opts.fps : 25;
    const hwPref = opts.hwPref || null;
    const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
    const onFrame = typeof opts.onFrame === 'function' ? opts.onFrame : null;
    const isCancelled = typeof opts.isCancelled === 'function' ? opts.isCancelled : () => false;

    const origW = baseSource.width || 2;
    const origH = baseSource.height || 2;
    const maxScale = Math.min(1, 1920 / Math.max(origW, origH));
    let outW = even(origW * maxScale);
    let outH = even(origH * maxScale);
    let chosen = await chooseVideoCodec(MB, outW, outH, hwPref);
    if (!chosen) {
      for (const maxDim of [1280, 960]) {
        const s = Math.min(1, maxDim / Math.max(origW, origH));
        if (s < maxScale) {
          outW = even(origW * s);
          outH = even(origH * s);
          chosen = await chooseVideoCodec(MB, outW, outH, hwPref);
          if (chosen) break;
        }
      }
    }
    if (!chosen) throw new ExportError('errCannotEncode');

    const scaledBase = Comp.makeCanvas(outW, outH);
    const sbCtx = scaledBase.getContext('2d', { alpha: false });
    sbCtx.fillStyle = '#000';
    sbCtx.fillRect(0, 0, outW, outH);
    sbCtx.drawImage(baseSource, 0, 0, outW, outH);

    const canvas = Comp.makeCanvas(outW, outH);
    const ctx = canvas.getContext('2d', { alpha: false });

    const sourceOf = (l, t) => Comp.getLayerSource(l, t);
    const format = new MB.Mp4OutputFormat({ fastStart: 'in-memory' });
    const target = new MB.BufferTarget();
    const output = new MB.Output({ format: format, target: target });
    if (typeof output.setMetadataTags === 'function') {
      try { output.setMetadataTags({ creationTime: null }); } catch (e) {}
    }
    const vSource = new MB.CanvasSource(canvas, {
      codec: chosen.codec,
      quality: MB.QUALITY_HIGH,
      hardwareAcceleration: chosen.hardwareAcceleration
    });
    output.addVideoTrack(vSource, { frameRate: fps });

    const totalFrames = Math.max(2, Math.round(totalDur * fps));
    const frameDur = 1 / fps;
    let canceled = false;
    try {
      await output.start();
      for (let i = 0; i < totalFrames; i++) {
        if (isCancelled()) {
          canceled = true;
          break;
        }
        const t = i * frameDur;
        ctx.globalAlpha = 1;
        ctx.drawImage(scaledBase, 0, 0, outW, outH);
        Comp.drawLayers(ctx, outW, outH, t, layers, { frameDur: frameDur, clean: scaledBase, sourceOf: sourceOf });
        await vSource.add(t, frameDur);
        if (onProgress) onProgress((i + 1) / totalFrames);
        if (onFrame) onFrame(t, canvas, i + 1, totalFrames);
      }
      if (canceled) {
        try { if (typeof output.cancel === 'function') await output.cancel(); } catch (e) {}
        const ce = MB.ConversionCanceledError ? new MB.ConversionCanceledError() : new Error('canceled');
        ce.canceled = true;
        throw ce;
      }
      vSource.close();
      await output.finalize();
      const buf = target.buffer;
      if (!buf || !buf.byteLength) throw new ExportError('errEmptyOutput');
      return { buffer: buf, width: outW, height: outH, frames: totalFrames, duration: totalDur, codec: chosen.codec, hasAudio: false };
    } finally {
      canvas.width = 0; canvas.height = 0;
      scaledBase.width = 0; scaledBase.height = 0;
    }
  }

  /* Silenciar sin decodificar: los paquetes AAC del tramo se cambian por paquetes mudos */
  const AAC_MUDO = {
    1: [0x00, 0xc8, 0x00, 0x80, 0x23, 0x80],
    2: [0x21, 0x00, 0x49, 0x90, 0x02, 0x19, 0x00, 0x23, 0x80]
  };
  function tocaTramo(p, tramos, desfase, margen) {
    const t = p.timestamp - desfase;
    return tramos.some((r) => t < r.end + margen && t + (p.duration || 0.0214) > r.start - margen);
  }
  async function mudoDe(at) {
    const cfg = await at.getDecoderConfig();
    const ch = cfg ? cfg.numberOfChannels : 0;
    if (!cfg || String(cfg.codec).toLowerCase() !== 'mp4a.40.2' || !AAC_MUDO[ch]) throw new Error('sin paquete mudo para ' + (cfg && cfg.codec) + ', ' + ch + ' canales');
    return { cfg: cfg, mudo: new Uint8Array(AAC_MUDO[ch]) };
  }
  async function silenciaPaquetes(MB, buffer, tramos, desfase) {
    if (!tramos.length) throw new Error('sin tramos que silenciar');
    const inp = new MB.Input({ source: new MB.BlobSource(new Blob([buffer])), formats: MB.ALL_FORMATS });
    try {
      const vt = await inp.getPrimaryVideoTrack(), at = await inp.getPrimaryAudioTrack();
      if (!vt || !at) throw new Error('faltan pistas');
      const m = await mudoDe(at);
      const vcfg = await vt.getDecoderConfig();
      const target = new MB.BufferTarget();
      const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: target });
      if (typeof out.setMetadataTags === 'function') { try { out.setMetadataTags({ creationTime: null }); } catch (e) {} }
      const vs = new MB.EncodedVideoPacketSource(await vt.getCodec());
      const as = new MB.EncodedAudioPacketSource('aac');
      out.addVideoTrack(vs, { rotation: await vt.getRotation() });
      out.addAudioTrack(as);
      await out.start();
      let cambiados = 0;
      const video = async () => {
        let primero = true;
        for await (const p of new MB.EncodedPacketSink(vt).packets()) {
          await vs.add(p, primero ? { decoderConfig: vcfg } : undefined);
          primero = false;
        }
        vs.close();
      };
      const audio = async () => {
        let primero = true;
        for await (const p of new MB.EncodedPacketSink(at).packets()) {
          let q = p;
          if (tocaTramo(p, tramos, desfase, 0.05)) {
            q = new MB.EncodedPacket(m.mudo.slice(), 'key', p.timestamp, p.duration);
            cambiados++;
          }
          await as.add(q, primero ? { decoderConfig: m.cfg } : undefined);
          primero = false;
        }
        as.close();
      };
      await Promise.all([video(), audio()]);
      if (!cambiados) throw new Error('ningun paquete silenciado');
      await out.finalize();
      if (!target.buffer || !target.buffer.byteLength) throw new Error('salida vacia');
      return target.buffer;
    } finally {
      try { inp.dispose(); } catch (e) {}
    }
  }
  async function compruebaSilencio(MB, blob, tramos, desfase) {
    const inp = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS });
    try {
      const at = await inp.getPrimaryAudioTrack();
      if (!at) return { ok: false };
      const mudo = (await mudoDe(at)).mudo;
      let n = 0;
      for await (const p of new MB.EncodedPacketSink(at).packets()) {
        if (!tocaTramo(p, tramos, desfase, 0.02)) continue;
        n++;
        if (p.data.byteLength !== mudo.byteLength || !mudo.every((b, i) => b === p.data[i])) return { ok: false, paquete: p.timestamp };
      }
      return { ok: n > 0, paquetes: n };
    } finally {
      try { inp.dispose(); } catch (e) {}
    }
  }

  root.TapaExporter = { even, chooseVideoCodec, ExportError, runConversion, runPhotoVideoExport, silenciaPaquetes, compruebaSilencio };
})(typeof self !== 'undefined' ? self : this);
