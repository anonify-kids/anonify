/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
/*
 * Anonify — app.js
 * Editor 100 % local: WebCodecs + Canvas + Mediabunny + MediaPipe local. Ningún archivo sale del dispositivo.
 */
(function () {
'use strict';

let MB = null;
const mbReady = new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'mediabunny.min.js';
  s.onload = () => { MB = window.Mediabunny; if (MB) ok(); else no(new Error('mediabunny')); };
  s.onerror = () => no(new Error('mediabunny'));
  document.head.appendChild(s);
});
mbReady.catch(() => {});
{
  try {
    globalThis[Symbol.for('mediabunny:workerUrl')] = new URL('mediabunny.worker.js', location.href).href;
    globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('mediabunny-aac-encoder.worker.js', location.href).href;
  } catch (e) {}
}
const VoiceFx = window.TapaVoiceFx;
const QS = new URLSearchParams(location.search);
const ENGINE2 = QS.get('motor') !== '1';
const MEASURE = QS.get('medir') === '1';
let engineOn = false;

const PUBLIC_URL = 'https://anonify.kids/';
const APP_VER = '1.52';
const IS_PROD_HOST = location.hostname === 'anonify.kids';
if (!IS_PROD_HOST) document.querySelectorAll('[data-verify-block]').forEach((el) => el.classList.add('hidden'));
try { ['anonify_export_ver_v1', 'anonify_proc_mode_v1'].forEach((k) => localStorage.removeItem(k)); } catch (e) {}

const Comp = window.TapaCompositor;
const {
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
  applyCensorLayer,
  normalizeHiddenRanges,
  isTimeInHiddenRange,
  layerStateAt,
  drawLayers,
  textRevealIndex
} = Comp;

function or(a, b) { return a ? a : b; }
function num(v, d) { return v != null && Number.isFinite(Number(v)) ? Number(v) : d; }
function even(n) { return Math.max(2, Math.round(n / 2) * 2); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function fmtTime(sec) {
  const d = Math.round(Math.max(0, or(sec, 0)) * 10);
  const m = Math.floor(d / 600);
  const r = (d - m * 600) / 10;
  return String(m).padStart(2, '0') + ':' + r.toFixed(1).padStart(4, '0');
}
function fmtTick(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}
function fmtBytes(n) {
  if (n > 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return Math.round(n / 1024) + ' KB';
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const $ = (id) => document.getElementById(id);
const I18N = window.TAPA_I18N;
function tr(key, vars) { return I18N ? I18N.t(key, vars) : key; }
const GAP_KEYS = ['hideFromHere', 'showFromHere', 'hiddenRangesLabel', 'hiddenHere', 'hideGap', 'showGap', 'gapStartLabel', 'gapEndLabel'];
// En texto «Ocultar» es correcto; en las capas que tapan hay que decir si queda tapado
const gapKey = (key, l) => (l && l.type === 'text' && GAP_KEYS.includes(key) ? key + 'Txt' : key);
const ojoKey = (l) => (l.type === 'text' ? (l.off ? 'showLayer' : 'hideLayer') : l.type === 'voice' ? (l.off ? 'showGap' : 'hideGap') : (l.off ? 'faceCover' : 'faceUncover'));
function layersWordForCount(n) {
  if (I18N && I18N.getLang() === 'gd' && typeof Intl !== 'undefined' && Intl.PluralRules) {
    try {
      const cat = new Intl.PluralRules('gd').select(n);
      if (cat === 'one' || cat === 'two' || cat === 'other') return tr('layerSingular');
      return tr('layerPlural');
    } catch (e) {}
  }
  return n === 1 ? tr('layerSingular') : tr('layerPlural');
}

/* Registro para diagnosticar fallos: solo en memoria, sin nombres de archivo ni imagenes */
const diario = [];
function apunta(txt) {
  diario.push((performance.now() / 1000).toFixed(1) + ' s  ' + String(txt).slice(0, 300));
  if (diario.length > 80) diario.splice(0, diario.length - 80);
}
['warn', 'error'].forEach((k) => {
  const antes = console[k].bind(console);
  console[k] = (...a) => {
    antes(...a);
    try {
      apunta(k + ': ' + a.map((v) => (v instanceof Error ? v.name + ' ' + v.message + (v.cause ? ' <- ' + (v.cause.message || v.cause) : '') : (v && typeof v === 'object' ? (v.type || '[objeto]') : String(v)))).join(' '));
    } catch (e) {}
  };
});
window.addEventListener('error', (e) => apunta('fallo: ' + (e.message || e.type)));
window.addEventListener('unhandledrejection', (e) => apunta('promesa: ' + ((e.reason && e.reason.message) || e.reason)));
const secureBanner = $('secureBanner');
const stageWrap = $('stageWrap');
const stage = $('stage');
const preview = $('preview');
const pctx = preview.getContext('2d', { alpha: false });
const pathOverlay = $('pathOverlay');
const emptyState = $('emptyState');
const emptyHint = $('emptyHint');
const tourStageDemo = $('tourStageDemo');
const videoInput = $('videoInput');
const videoBtn = $('videoBtn');
const renderBtn = $('renderBtn');
// Se mira antes de que la página guarde nada: así se sabe si quien entra ya usaba la web
const USADA_ANTES = (() => { try { return Object.keys(localStorage).some((k) => k.startsWith('anonify_')); } catch (e) { return false; } })();
const progressWrap = $('progressWrap');
const progressText = $('progressText');
const progressPct = $('progressPct');
const progressFill = $('progressFill');
const progressNote = $('progressNote');
const exportThumbCanvas = $('exportThumbCanvas');
const exportThumbCtx = exportThumbCanvas.getContext('2d');
const cancelBtn = $('cancelBtn');
const clearWorkBtn = $('clearWorkBtn');
const resetModal = $('resetModal');
const closeResetModal = $('closeResetModal');
const resetVideoOnlyBtn = $('resetVideoOnlyBtn');
const resetAllBtn = $('resetAllBtn');
const resetCancelBtn = $('resetCancelBtn');
const statusMsg = $('statusMsg');
const resultBox = $('resultBox');
const resultCard = $('resultCard');
const closeResultModal = $('closeResultModal');
const resultStaleWarn = $('resultStaleWarn');
const resultInfo = $('resultInfo');
const downloadLink = $('downloadLink');
const downloadLinkText = $('downloadLinkText');
const resultModalTitleText = $('resultModalTitleText');
const resultFilenameExt = $('resultFilenameExt');
const resultMetaBox = $('resultMetaBox');
const resultMetaTitle = $('resultMetaTitle');
const resultMetaList = $('resultMetaList');
const resultMetaNote = $('resultMetaNote');
const photoExportModal = $('photoExportModal');
const closePhotoExportModal = $('closePhotoExportModal');
const photoExportFilenameInput = $('photoExportFilenameInput');
const photoExportFilenameExt = $('photoExportFilenameExt');
const photoLoopsInput = $('photoLoopsInput');
const photoLoopsMinus = $('photoLoopsMinus');
const photoLoopsPlus = $('photoLoopsPlus');
const photoLoopsInfo = $('photoLoopsInfo');
const photoExportStaticBtn = $('photoExportStaticBtn');
const photoExportVideoBtn = $('photoExportVideoBtn');
const shareBtn = $('shareBtn');
const timeLabel = $('timeLabel');
const playBtn = $('playBtn');
const muteBtn = $('muteBtn');
const kfToggleBtn = $('kfToggleBtn');
const ruler = $('ruler');
const tracksWrap = $('tracksWrap');
const videoTrackEl = $('videoTrack');
const videoTrackWave = $('videoTrackWave');
const videoTrackWaveCtx = videoTrackWave.getContext('2d');
const videoTrackContent = $('videoTrackContent');
const motionCurveChips = $('motionCurveChips');
const playhead = $('playhead');
const playheadKnob = $('playheadKnob');
const appShell = $('appShell');
const stageDetail = $('stageDetail');
const detailCtx = stageDetail ? stageDetail.getContext('2d', { alpha: false }) : null;
const measureBox = $('measureBox');
const measureText = $('measureText');
const copyMeasureBtn = $('copyMeasureBtn');
const closeMeasureBtn = $('closeMeasureBtn');
const layerTracksBox = $('layerTracksBox');
const layerTracks = $('layerTracks');
const tracksMinimap = $('tracksMinimap');
const tracksMinimapBars = $('tracksMinimapBars');
const tracksMinimapVp = $('tracksMinimapVp');
const tracksMoreBadge = $('tracksMoreBadge');
const tracksScrollPreview = $('tracksScrollPreview');
const facesAllBtn = $('facesAllBtn');
const facesNoneBtn = $('facesNoneBtn');
const facesAgainBtn = $('facesAgainBtn');
const faceKindSeg = $('faceKindSeg');
const censorControls = $('censorControls');
const censorMode = $('censorMode');
const censorShape = $('censorShape');
const censorStrength = $('censorStrength');
const censorStrengthVal = $('censorStrengthVal');
const censorStrengthWarn = $('censorStrengthWarn');
// Medido en caras.mp4 (SFace < 0.30): blur 75%=0.322 / 80%=0.0961; pixel 55%=0.1921; noise 75%=0.3112 / 90%=0.2742
const LOW_STRENGTH_WARN = 90;
function syncCensorStrengthWarn(l) {
  if (!censorStrengthWarn) return;
  const show = !!(l && l.type === 'censor' && (l.censorMode === 'blur' || l.censorMode === 'pixel') && l.censorStrength < LOW_STRENGTH_WARN);
  censorStrengthWarn.classList.toggle('hidden', !show);
}
const censorAspect = $('censorAspect');
const censorAspectVal = $('censorAspectVal');
const emojiControls = $('emojiControls');
const emojiKeyboardBtn = $('emojiKeyboardBtn');
const emojiCatalogBtn = $('emojiCatalogBtn');
const changeImageBtn = $('changeImageBtn');
const emojiCatalog = $('emojiCatalog');
const emojiCatTabs = $('emojiCatTabs');
const emojiCatGrid = $('emojiCatGrid');
const emojiPickerModal = $('emojiPickerModal');
const closeEmojiModal = $('closeEmojiModal');
const emojiPickerInput = $('emojiPickerInput');
const emojiModalHint = $('emojiModalHint');
const emojiModalCatalogBtn = $('emojiModalCatalogBtn');
const emojiModalCatalog = $('emojiModalCatalog');
const emojiModalCatTabs = $('emojiModalCatTabs');
const emojiModalCatGrid = $('emojiModalCatGrid');
const textControls = $('textControls');
const imageControls = $('imageControls');
const imageNameLabel = $('imageNameLabel');
const imageFileInput = $('imageFileInput');
const emojiChar = $('emojiChar');
const textInput = $('textInput');
const fontSelect = $('fontSelect');
const textColor = $('textColor');
const strokeSelect = $('strokeSelect');
const sizeSlider = $('sizeSlider');
const sizeSliderVal = $('sizeSliderVal');
const prevKfBtn = $('prevKfBtn');
const nextKfBtn = $('nextKfBtn');
const togglePathBtn = $('togglePathBtn');
const posXInput = $('posXInput');
const posYInput = $('posYInput');
const posSizeInput = $('posSizeInput');
const layerStartInput = $('layerStartInput');
const layerEndInput = $('layerEndInput');
const layerStartMinus = $('layerStartMinus');
const layerStartPlus = $('layerStartPlus');
const layerStartNow = $('layerStartNow');
const layerEndMinus = $('layerEndMinus');
const layerEndPlus = $('layerEndPlus');
const layerEndNow = $('layerEndNow');
const exportAudioSeg = $('exportAudioSeg');
const exportAudioModal = $('exportAudioModal');
const exportVoiceActiveWarn = $('exportVoiceActiveWarn');
const exportGapsWarn = $('exportGapsWarn');
const exportGapsWarnText = $('exportGapsWarnText');
const exportFirstGapBtn = $('exportFirstGapBtn');
const closeExportAudioModal = $('closeExportAudioModal');
const exportFilenameInput = $('exportFilenameInput');
const resultFilenameInput = $('resultFilenameInput');
const exportAudioRememberChk = $('exportAudioRememberChk');
const exportWithoutAudioBtn = $('exportWithoutAudioBtn');
const exportWithAudioBtn = $('exportWithAudioBtn');
const moveScopeField = $('moveScopeField');
const moveScopeSeg = $('moveScopeSeg');
const layerTypeField = $('layerTypeField');
const layerTypeSeg = $('layerTypeSeg');
let imageConvertLayerId = null;
let moveAllPoints = false;
let moveAllAnchor = null;
function resetMoveAllAnchor() { moveAllAnchor = null; }
const reviewBtn = $('reviewBtn');
const reviewList = $('reviewList');
const faceBoxes = $('faceBoxes');
const faceGridSure = $('faceGridSure');
const faceGridDoubt = $('faceGridDoubt');
const faceDoubtBox = $('faceDoubtBox');
const faceDoubtTitle = $('faceDoubtTitle');
const nudgeLeft = $('nudgeLeft');
const nudgeUp = $('nudgeUp');
const nudgeDown = $('nudgeDown');
const nudgeRight = $('nudgeRight');
const nudgeSizeDown = $('nudgeSizeDown');
const nudgeSizeUp = $('nudgeSizeUp');
const rotSlider = $('rotSlider');
const rotSliderVal = $('rotSliderVal');
const nudgeRotLeft = $('nudgeRotLeft');
const nudgeRotRight = $('nudgeRotRight');
const resetRotBtn = $('resetRotBtn');
const animInChips = $('animInChips');
const animOutChips = $('animOutChips');
const animDurSlider = $('animDurSlider');
const animDurVal = $('animDurVal');
const animDurOutSlider = $('animDurOutSlider');
const animDurOutVal = $('animDurOutVal');
const animDurField = $('animDurField');
const animDurOutField = $('animDurOutField');
const censorAnimWarn = $('censorAnimWarn');
const centerXBtn = $('centerXBtn');
const trackFaceBtn = $('trackFaceBtn');
const trackDetail = $('trackDetail');
const undoTrackBtn = $('undoTrackBtn');
const kfCountLabel = $('kfCountLabel');
const simplifyKfBtn = $('simplifyKfBtn');
const clearKfBtn = $('clearKfBtn');
const kfList = $('kfList');
const previewOffLabel = $('previewOffLabel');
const visSection = $('visSection');
const hideToggleBtn = $('hideToggleBtn');
const hideToggleLabel = $('hideToggleLabel');
const addGapBtn = $('addGapBtn');
const lostGapsBlock = $('lostGapsBlock');
const lostGapsList = $('lostGapsList');
const hiddenRangesBlock = $('hiddenRangesBlock');
const hiddenRangesList = $('hiddenRangesList');
const hiddenRangeEditor = $('hiddenRangeEditor');
const gapStartInput = $('gapStartInput');
const gapStartMinus = $('gapStartMinus');
const gapStartPlus = $('gapStartPlus');
const gapStartNow = $('gapStartNow');
const gapEndInput = $('gapEndInput');
const gapEndMinus = $('gapEndMinus');
const gapEndPlus = $('gapEndPlus');
const gapEndNow = $('gapEndNow');
const splitLayerBtn = $('splitLayerBtn');
let editingHiddenIdx = -1;
let lastVisBtnKey = '';
const settingsModal = $('settingsModal');
const closeSettingsModal = $('closeSettingsModal');
const langSelect = $('langSelect');
const topLangWrap = $('topLangWrap');
const topLangSelect = $('topLangSelect');
const themeSeg = $('themeSeg');
const metaThemeColor = $('metaThemeColor');
const precacheFaceBtn = $('precacheFaceBtn');
const precacheProgressWrap = $('precacheProgressWrap');
const precacheProgressText = $('precacheProgressText');
const precacheProgressPct = $('precacheProgressPct');
const precacheProgressFill = $('precacheProgressFill');
const precacheReadyBadge = $('precacheReadyBadge');
const precacheFaceStatus = $('precacheFaceStatus');
const airplaneModal = $('airplaneModal');
const airplaneLangSelect = $('airplaneLangSelect');
const closeAirplaneModal = $('closeAirplaneModal');
const okAirplaneModalBtn = $('okAirplaneModalBtn');
const dontShowAirplaneChk = $('dontShowAirplaneChk');
const airplaneModalFaceNote = $('airplaneModalFaceNote');
const airplaneModalFaceBtn = $('airplaneModalFaceBtn');
const airplaneModalProgWrap = $('airplaneModalProgWrap');
const airplaneModalProgText = $('airplaneModalProgText');
const airplaneModalProgPct = $('airplaneModalProgPct');
const airplaneModalProgFill = $('airplaneModalProgFill');
const airplaneModalReadyBadge = $('airplaneModalReadyBadge');
const airplaneModalStatus = $('airplaneModalStatus');
const emptySubText = $('emptySubText');
const helpPrivacyText = $('helpPrivacyText');
const airplaneModalTitle = $('airplaneModalTitle');
const airplaneModalTitleIcon = $('airplaneModalTitleIcon');
const airplaneModalTitleText = $('airplaneModalTitleText');
const airplaneModalBodyText = $('airplaneModalBodyText');
const undoBtn = $('undoBtn');
const redoBtn = $('redoBtn');
const stageViewport = $('stageViewport');
const stageZoomRail = $('stageZoomRail');
const stageZoomIn = $('stageZoomIn');
const stageZoomOut = $('stageZoomOut');
const stageZoomReset = $('stageZoomReset');
const stagePanUp = $('stagePanUp');
const stagePanDown = $('stagePanDown');
const stagePanLeft = $('stagePanLeft');
const stagePanRight = $('stagePanRight');
const legalPrivacyBodyText = $('legalPrivacyBodyText');
const contrastSeg = $('contrastSeg');
const textScaleSeg = $('textScaleSeg');
const startModeSeg = $('startModeSeg');
const srAnnounce = $('srAnnounce');
const settingsPrivacyHead = $('settingsPrivacyHead');
const settingsPrivacyIcon = $('settingsPrivacyIcon');
const settingsPrivacyTitle = $('settingsPrivacyTitle');
const settingsPrivacyText = $('settingsPrivacyText');
const emptyTourBtn = $('emptyTourBtn');
const footerTourBtn = $('footerTourBtn');
const footerLegalBtn = $('footerLegalBtn');
const modeToggleBtn = $('modeToggleBtn');
const modeToggleLabel = $('modeToggleLabel');
const modeToggleFullLabel = $('modeToggleFullLabel');
const simpleSheet = $('simpleSheet');
const simpleEmptyCard = $('simpleEmptyCard');
const simpleEditorCard = $('simpleEditorCard');
const simpleFooterTourBtn = $('simpleFooterTourBtn');
const simpleFooterLegalBtn = $('simpleFooterLegalBtn');
const simplePlayBtn = $('simplePlayBtn');
const simpleMuteBtn = $('simpleMuteBtn');
const simpleFilmstripTrack = $('simpleFilmstripTrack');
const simpleFilmstripCanvas = $('simpleFilmstripCanvas');
const simplePlayhead = $('simplePlayhead');
const simpleTimeText = $('simpleTimeText');
const simpleFaceGrid = $('simpleFaceGrid');
const simpleDoubtBox = $('simpleDoubtBox');
const simpleDoubtTitle = $('simpleDoubtTitle');
const simpleDoubtGrid = $('simpleDoubtGrid');
const simpleNoFaces = $('simpleNoFaces');
const simpleNoFacesText = $('simpleNoFacesText');
const simpleScanBtn = $('simpleScanBtn');
const simpleEmptyProBtn = $('simpleEmptyProBtn');
const simpleKindSeg = $('simpleKindSeg');
const simpleEmojiRow = $('simpleEmojiRow');
const simpleToggleAllBtn = $('simpleToggleAllBtn');
const simpleRescanBtn = $('simpleRescanBtn');
const simpleToProBtn = $('simpleToProBtn');
const simpleExportBtn = $('simpleExportBtn');
const UI_MODE_KEY = 'anonify_ui_mode_v1';
const START_MODE_KEY = 'anonify_start_mode_v1';
const PERSON_COLORS = ['#f59e0b', '#38bdf8', '#f43f5e', '#22c55e', '#a855f7', '#fb923c', '#14b8a6', '#ec4899'];
let uiMode = 'simple';
const FILMSTRIP_SLOTS = 8;
let filmstripFilled = new Array(FILMSTRIP_SLOTS).fill(false);
const filmstripCtx = simpleFilmstripCanvas ? simpleFilmstripCanvas.getContext('2d', { alpha: false }) : null;
const settingsTourBtn = $('settingsTourBtn');
const settingsLegalBtn = $('settingsLegalBtn');
const legalModal = $('legalModal');
const closeLegalModal = $('closeLegalModal');
const okLegalModalBtn = $('okLegalModalBtn');
const tourOverlay = $('tourOverlay');
const tourBackdropSvg = $('tourBackdropSvg');
const tourMaskBg = $('tourMaskBg');
const tourBackdropRect = $('tourBackdropRect');
const tourCut1 = $('tourCut1');
const tourCut2 = $('tourCut2');
const tourSpotlight = $('tourSpotlight');
const tourSpotlight2 = $('tourSpotlight2');
const tourCard = $('tourCard');
const tourArrow = $('tourArrow');
const tourStepBadge = $('tourStepBadge');
const tourSkipBtn = $('tourSkipBtn');
const tourTitle = $('tourTitle');
const tourBody = $('tourBody');
const tourDots = $('tourDots');
const tourPrevBtn = $('tourPrevBtn');
const tourNextBtn = $('tourNextBtn');
const tourLangSelect = $('tourLangSelect');
const showTourOnStartChk = $('showTourOnStartChk');
const appDialogModal = $('appDialogModal');
const appDialogTitle = $('appDialogTitle');
const appDialogMsg = $('appDialogMsg');
const closeAppDialogBtn = $('closeAppDialogBtn');
const appDialogCancelBtn = $('appDialogCancelBtn');
const appDialogOkBtn = $('appDialogOkBtn');
const appDialogAltBtn = $('appDialogAltBtn');
const holdMenu = $('holdMenu');
const panelGrab = $('panelGrab');
const inspector = $('inspector');
const inspectorTitle = $('inspectorTitle');
const sizeBar = $('sizeBar');
const coverAllBtn = $('coverAllBtn');
const qNudgeLeft = $('qNudgeLeft');
const qNudgeUp = $('qNudgeUp');
const qNudgeDown = $('qNudgeDown');
const qNudgeRight = $('qNudgeRight');
const qNudgeSizeDown = $('qNudgeSizeDown');
const qNudgeSizeUp = $('qNudgeSizeUp');
const kfCountBadge = $('kfCountBadge');
const tabPointsBtn = $('tabPointsBtn');
const tabAnimBtn = $('tabAnimBtn');
const tabCoordsBtn = $('tabCoordsBtn');
const panelPoints = $('panelPoints');
const panelAnim = $('panelAnim');
const panelCoords = $('panelCoords');
const addCensorBtn = $('addCensorBtn');
const addEmojiBtn = $('addEmojiBtn');
const addTextBtn = $('addTextBtn');
const addImageBtn = $('addImageBtn');
const addVoiceBtn = $('addVoiceBtn');
const voiceControls = $('voiceControls');
const voiceMode = $('voiceMode');
const voiceDisguiseWrap = $('voiceDisguiseWrap');
const voiceStyle = $('voiceStyle');
const muteTipPopover = $('muteTipPopover');
const muteTipArrow = $('muteTipArrow');
const muteTipCloseBtn = $('muteTipCloseBtn');
const muteTipUnmuteBtn = $('muteTipUnmuteBtn');
const voiceStartInput = $('voiceStartInput');
const voiceStartNow = $('voiceStartNow');
const voiceStartMinus = $('voiceStartMinus');
const voiceStartPlus = $('voiceStartPlus');
const voiceEndInput = $('voiceEndInput');
const voiceEndNow = $('voiceEndNow');
const voiceEndMinus = $('voiceEndMinus');
const voiceEndPlus = $('voiceEndPlus');
const voiceFullBtn = $('voiceFullBtn');
const exportCoverVoiceBtn = $('exportCoverVoiceBtn');
const inspTrackRow = document.querySelector('.track-row-controls');
const inspTabsEl = document.querySelector('.insp-tabs');
const dupLayerBtn = $('dupLayerBtn');
const delLayerBtn = $('delLayerBtn');
const layerOrderRow = $('layerOrderRow');
const layerBackBtn = $('layerBackBtn');
const layerFrontBtn = $('layerFrontBtn');
const saveProjBtn = $('saveProjBtn');
const settingsBtn = $('settingsBtn');
const draftBanner = $('draftBanner');
const draftBannerText = $('draftBannerText');
const draftRestoreBtn = $('draftRestoreBtn');
const draftDiscardBtn = $('draftDiscardBtn');
const previewScrubWrap = $('previewScrubWrap');
const previewScrubTrack = $('previewScrubTrack');
const previewScrubRange = $('previewScrubRange');
const previewScrubFill = $('previewScrubFill');
const previewScrubKfs = $('previewScrubKfs');
const previewScrubThumb = $('previewScrubThumb');
const previewScrubTime = $('previewScrubTime');
const facePanel = $('facePanel');
const facesCloseBtn = $('facesCloseBtn');
let dialogResolver = null;
let dialogMode = 'confirm';
let dialogOnOkSync = null;
function closeAppDialog(result) {
  const mode = dialogMode;
  const syncFn = (result === true) ? dialogOnOkSync : null;
  dialogMode = 'confirm';
  dialogOnOkSync = null;
  if (appDialogAltBtn) appDialogAltBtn.classList.add('hidden');
  if (appDialogOkBtn && appDialogOkBtn.parentElement) appDialogOkBtn.parentElement.classList.remove('is-choice');
  if (!dialogResolver) {
    if (appDialogModal && !appDialogModal.classList.contains('hidden')) closeModalA11y(appDialogModal);
    if (syncFn) { try { syncFn(); } catch (e) {} }
    return;
  }
  const fn = dialogResolver;
  dialogResolver = null;
  closeModalA11y(appDialogModal);
  if (syncFn) { try { syncFn(); } catch (e) {} }
  fn(mode === 'choice' && result === false ? null : result);
}
function showAppDialog(msg, isConfirm, okKey, onOkSync) {
  if (dialogResolver) closeAppDialog(false);
  return new Promise((resolve) => {
    dialogMode = isConfirm ? 'confirm' : 'alert';
    dialogOnOkSync = typeof onOkSync === 'function' ? onOkSync : null;
    dialogResolver = resolve;
    appDialogTitle.textContent = tr('dialogTitle');
    appDialogMsg.textContent = msg;
    appDialogCancelBtn.classList.toggle('hidden', !isConfirm);
    if (appDialogAltBtn) appDialogAltBtn.classList.add('hidden');
    if (appDialogOkBtn && appDialogOkBtn.parentElement) appDialogOkBtn.parentElement.classList.remove('is-choice');
    appDialogOkBtn.textContent = tr(okKey || 'ok');
    openModalA11y(appDialogModal, appDialogOkBtn);
  });
}
function showChoiceDialog(msg, altKey, okKey) {
  if (dialogResolver) closeAppDialog(false);
  return new Promise((resolve) => {
    dialogMode = 'choice';
    dialogResolver = resolve;
    appDialogTitle.textContent = tr('dialogTitle');
    appDialogMsg.textContent = msg;
    appDialogCancelBtn.classList.remove('hidden');
    if (appDialogAltBtn) {
      appDialogAltBtn.textContent = tr(altKey);
      appDialogAltBtn.classList.remove('hidden');
    }
    if (appDialogOkBtn && appDialogOkBtn.parentElement) appDialogOkBtn.parentElement.classList.add('is-choice');
    appDialogOkBtn.textContent = tr(okKey);
    openModalA11y(appDialogModal, appDialogAltBtn || appDialogOkBtn);
  });
}
const showAlertDialog = (msg) => showAppDialog(msg, false, 'ok');
const showConfirmDialog = (msg, okKey, onOkSync) => showAppDialog(msg, true, okKey || 'ok', onOkSync);
if (closeAppDialogBtn) closeAppDialogBtn.onclick = () => closeAppDialog(false);
if (appDialogCancelBtn) appDialogCancelBtn.onclick = () => closeAppDialog(false);
if (appDialogAltBtn) appDialogAltBtn.onclick = () => closeAppDialog('alt');
if (appDialogOkBtn) appDialogOkBtn.onclick = () => closeAppDialog(dialogMode === 'choice' ? 'ok' : true);
if (appDialogModal) appDialogModal.addEventListener('click', (e) => { if (e.target === appDialogModal) closeAppDialog(false); });
const HIDE_AIRPLANE_TIP_KEY = 'anonify_hide_airplane_tip_v1';
const TOUR_DONE_KEY = 'anonify_tour_done_v1';
let tourActive = false;
let tourStepIdx = 0;
const ML_CACHE_NAME = 'anonify-ml-v1';
let faceModelState = 'idle';
let faceModelPct = 0;
const ICON_SHIELD_LOCAL = '<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>';
const ICON_PLAY = '<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5l12 7-12 7V5z"/></svg>';
const ICON_PAUSE = '<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
const ICON_VOL_ON = '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9 9 0 0 1 0 13"/></svg>';
const ICON_VOL_OFF = '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M16 9l6 6M22 9l-6 6"/></svg>';
const ICON_PIN = '<svg class="ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/></svg>';
const icoSm = (d) => '<svg class="ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const ICON_FILM = icoSm('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>');
const ICON_BLUR = icoSm('<circle cx="12" cy="12" r="8" stroke-dasharray="2 2.6"/><circle cx="12" cy="12" r="3.5"/>');
const ICON_PIXEL = icoSm('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1" opacity=".45"/><rect x="4" y="13" width="7" height="7" rx="1" opacity=".45"/>');
const ICON_NOISE = icoSm('<path d="M3 12h2l2-6 3 12 3-9 2 6 2-3h4"/>');
const ICON_SOLID = icoSm('<rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" stroke="none"/>');
const ICON_TEXT = icoSm('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>');
const ICON_IMAGE = icoSm('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-6 6-3-3-4 4"/>');
const ICON_GIF = icoSm('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l5 3-5 3V9z"/>');
const ICON_VOICE = icoSm('<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v3M8 21h8M4 4l16 16"/>');
const ICON_PIN_SM = icoSm('<path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>');
const ICON_EYE = icoSm('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>');
const ICON_EYE_OFF = icoSm('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>');

const layerChips = $('layerChips');
const panelMaxBtn = $('panelMaxBtn');
const layerZoomWrap = $('layerZoomWrap');
const layerZoomCanvas = $('layerZoomCanvas');
const layerZoomCtx = layerZoomCanvas.getContext('2d');
const zoomActiveBox = $('zoomActiveBox');
const zoomResizeKnob = $('zoomResizeKnob');
const zoomRotateKnob = $('zoomRotateKnob');
const zoomBackBtn = $('zoomBackBtn');
const zoomLevelBtn = $('zoomLevelBtn');
const addLayerToggle = $('addLayerToggle');
const layerMenu = $('layerMenu');
const layerMenuBackdrop = $('layerMenuBackdrop');
const ZOOM_LEVELS = [{ f: 0, label: 'Todo' }, { f: 2.6, label: '×2' }, { f: 1.5, label: '×3' }];
let zoomLevel = 1;
let stageInView = true;
let panelMax = false;
let panelDragActive = false;
let zoomView = null;
let zoomCropLock = null;
let zoomPinchState = null;
let zoomBlockSingle = false;

function drawZoomOverlays(ctx, W, H, t, sx, sy, k) {
  for (const l of layers) {
    if (l.off || l.type === 'censor' || l.type === 'voice' || !l.media) continue;
    if (t < l.start - 0.02 || t > l.end + 0.02) continue;
    if (draggingLayer !== l && isTimeInHiddenRange(l, t)) continue;
    const isAct = l.id === activeLayerId;
    const rawAnim = (draggingLayer === l) ? { alpha: 1, scale: 1, dx: 0, dy: 0 } : computeLayerAnim(l, t);
    const ghostEdit = (!playing && !snippetActive && isAct && (rawAnim.alpha < 0.15 || rawAnim.scale < 0.25));
    const anim = ghostEdit ? { alpha: Math.max(rawAnim.alpha, 0.38), scale: 1, dx: 0, dy: 0 } : rawAnim;
    if (anim.alpha <= 0.005 || anim.scale <= 0.01) continue;
    const p = (draggingLayer === l || !l.keyframes.length) ? l.pos : interpolate(l.keyframes, t, l.pos, l.motionCurve);
    const src = (l.type === 'text')
      ? (getTextRevealSource(l, t, draggingLayer === l, false) || {}).source
      : getLayerSource(l, t - l.start);
    if (!src) continue;
    const mw = l.media.width || src.width, mh = l.media.height || src.height;
    if (!mw || !mh) continue;
    const w = p.size * anim.scale * W, h = w * (mh / mw);
    const cx = (p.x + anim.dx) * W, cy = (p.y + anim.dy) * H;
    const rotRad = (Number(p.rot) || 0) * Math.PI / 180;
    ctx.save();
    ctx.globalAlpha = anim.alpha;
    ctx.translate((cx - sx) * k, (cy - sy) * k);
    if (rotRad) ctx.rotate(rotRad);
    ctx.drawImage(src, (-w / 2) * k, (-h / 2) * k, w * k, h * k);
    ctx.restore();
  }
}

// Vista previa en el panel: solo cuando el visor principal no se ve
function updateLayerZoom() {
  const show = videoLoaded && hasCleanFrame && !stageInView && !exporting;
  const scrubWasHidden = previewScrubWrap.classList.contains('hidden');
  layerZoomWrap.classList.toggle('hidden', !show);
  previewScrubWrap.classList.toggle('hidden', !show);
  if (show && scrubWasHidden) syncPreviewScrubUI();
  if (!show) {
    zoomActiveBox.classList.add('hidden');
    zoomView = null;
    return;
  }
  const W = preview.width, H = preview.height;
  if (!W || !H) return;
  const r = layerZoomCanvas.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.round(r.width * dpr), ch = Math.round(r.height * dpr);
  if (layerZoomCanvas.width !== cw) layerZoomCanvas.width = cw;
  if (layerZoomCanvas.height !== ch) layerZoomCanvas.height = ch;
  const ar = cw / ch;
  const t = curTime;
  const lRaw = getActiveLayer();
  const l = (lRaw && lRaw.type !== 'voice') ? lRaw : null;
  let sx = 0, sy = 0, sw = W, sh = H, inRange = true, inHidden = false, box = null;
  if (l) {
    inHidden = isTimeInHiddenRange(l, t);
    inRange = t >= l.start - 0.02 && t <= l.end + 0.02 && !inHidden;
    const p = (draggingLayer === l || !l.keyframes.length) ? l.pos : interpolate(l.keyframes, t, l.pos, l.motionCurve);
    const baseCx = p.x * W, baseCy = p.y * H;
    const baseLw = Math.max(8, p.size * W);
    let baseLh = baseLw;
    if (l.type === 'censor') baseLh = baseLw * clamp(l.censorAspect || 1.25, 0.25, 2.5);
    else if (l.media && l.media.width) baseLh = baseLw * (l.media.height / l.media.width);
    box = { cx: baseCx, cy: baseCy, w: baseLw, h: baseLh, rot: Number(p.rot) || 0 };
    if (zoomCropLock) {
      const q = W / (zoomCropLock.W || W); sx = zoomCropLock.sx * q; sy = zoomCropLock.sy * q; sw = zoomCropLock.sw * q; sh = zoomCropLock.sh * q;
    } else {
      const f = ZOOM_LEVELS[zoomLevel].f;
      if (f > 0) {
        sh = Math.max(baseLw / ar, baseLh) * f;
        sw = sh * ar;
        if (sw > W) { sw = W; sh = sw / ar; }
        if (sh > H) { sh = H; sw = sh * ar; }
        sx = clamp(baseCx - sw / 2, 0, Math.max(0, W - sw));
        sy = clamp(baseCy - sh / 2, 0, Math.max(0, H - sh));
      }
    }
  } else if (zoomCropLock) {
    const q = W / (zoomCropLock.W || W); sx = zoomCropLock.sx * q; sy = zoomCropLock.sy * q; sw = zoomCropLock.sw * q; sh = zoomCropLock.sh * q;
  }
  layerZoomWrap.classList.toggle('is-off', !!l && !inRange);
  if (previewOffLabel) previewOffLabel.textContent = inHidden ? tr(gapKey('hiddenHere', l)) : tr('outOfRange');
  const ctx = layerZoomCtx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cw, ch);
  const k = Math.min(cw / sw, ch / sh);
  const ox = (cw - sw * k) / 2, oy = (ch - sh * k) / 2;
  zoomView = { W: W, H: H, sx: sx, sy: sy, sw: sw, sh: sh, ox: ox, oy: oy, k: k, dpr: dpr };
  // El canvas del visor ya lleva la censura aplicada
  ctx.drawImage(preview, sx, sy, sw, sh, ox, oy, sw * k, sh * k);
  ctx.save();
  ctx.translate(ox, oy);
  drawZoomOverlays(ctx, W, H, t, sx, sy, k);
  ctx.restore();
  if (l && inRange && box && !snippetActive) {
    zoomActiveBox.classList.remove('hidden');
    zoomActiveBox.style.left = ((ox + (box.cx - sx) * k) / dpr) + 'px';
    zoomActiveBox.style.top = ((oy + (box.cy - sy) * k) / dpr) + 'px';
    zoomActiveBox.style.width = ((box.w * k) / dpr) + 'px';
    zoomActiveBox.style.height = ((box.h * k) / dpr) + 'px';
    zoomActiveBox.style.borderRadius = (l.type === 'censor' && l.censorShape !== 'rect') ? '50%' : '4px';
    zoomActiveBox.style.transform = box.rot ? ('translate(-50%, -50%) rotate(' + box.rot.toFixed(1) + 'deg)') : 'translate(-50%, -50%)';
  } else {
    zoomActiveBox.classList.add('hidden');
  }
}

if ('IntersectionObserver' in window) {
  new IntersectionObserver((entries) => {
    if (panelDragActive) return;
    const en = entries[entries.length - 1];
    stageInView = en.isIntersecting && en.intersectionRatio >= 0.35;
    updateLayerZoom();
  }, { threshold: [0, 0.35, 0.7] }).observe(stageWrap);
}

zoomLevelBtn.textContent = ZOOM_LEVELS[zoomLevel].label;
['pointerdown', 'touchstart'].forEach(ev => {
  zoomLevelBtn.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  zoomBackBtn.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
});
zoomLevelBtn.onclick = (e) => {
  e.stopPropagation();
  zoomLevel = (zoomLevel + 1) % ZOOM_LEVELS.length;
  zoomLevelBtn.textContent = ZOOM_LEVELS[zoomLevel].label;
  zoomCropLock = null;
  updateLayerZoom();
};

function setPanelMax(on) {
  if (on && !videoLoaded && !layers.length) on = false;
  panelMax = !!on;
  if (panelMax) stageInView = false;
  else stageInView = true;
  appShell.classList.toggle('panel-max', panelMax);
  updateLayerZoom();
  panelMaxBtn.classList.toggle('active', panelMax);
  panelMaxBtn.setAttribute('aria-pressed', panelMax ? 'true' : 'false');
  panelMaxBtn.title = panelMax ? tr('backToVideo') : tr('expandPanel');
  panelMaxBtn.setAttribute('aria-label', panelMax ? tr('backToVideo') : tr('expandPanel'));
  requestAnimationFrame(() => { applyStageTransform(); renderOverlays(); buildRuler(); resetSimpleScrollTop(); syncTopbarLayout(); syncFooterRowFit(); syncFooterSeps(); });
}
panelMaxBtn.onclick = () => { if (!panelDragActive) setPanelMax(!panelMax); };
zoomBackBtn.onclick = (e) => {
  e.stopPropagation();
  if (panelMax) setPanelMax(false);
  else stageWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

function zoomClientToVideoNorm(clientX, clientY) {
  if (!zoomView) return null;
  const r = layerZoomCanvas.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  const px = clientX - r.left;
  const py = clientY - r.top;
  const vx = zoomView.sx + (px * zoomView.dpr - zoomView.ox) / zoomView.k;
  const vy = zoomView.sy + (py * zoomView.dpr - zoomView.oy) / zoomView.k;
  return { x: vx / zoomView.W, y: vy / zoomView.H, vx: vx, vy: vy, px: px, py: py, rect: r };
}

function hitTestZoomLayer(vx, vy) {
  if (!zoomView) return null;
  const t = curTime;
  const pad = (10 * zoomView.dpr) / zoomView.k;
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (l.off || l.type === 'voice') continue;
    if (t < l.start - 0.02 || t > l.end + 0.02) continue;
    if (isTimeInHiddenRange(l, t)) continue;
    const p = (draggingLayer === l || !l.keyframes.length) ? l.pos : interpolate(l.keyframes, t, l.pos, l.motionCurve);
    const anim = (draggingLayer === l || !playing) ? { alpha: 1, scale: 1, dx: 0, dy: 0 } : computeLayerAnim(l, t);
    const cx = (p.x + anim.dx) * zoomView.W;
    const cy = (p.y + anim.dy) * zoomView.H;
    const lw = Math.max(8, p.size * anim.scale * zoomView.W);
    let lh = lw;
    if (l.type === 'censor') lh = lw * clamp(l.censorAspect || 1.25, 0.25, 2.5);
    else if (l.media && l.media.width) lh = lw * (l.media.height / l.media.width);
    const dx = vx - cx, dy = vy - cy;
    const rotRad = -(Number(p.rot) || 0) * Math.PI / 180;
    const lx = dx * Math.cos(rotRad) - dy * Math.sin(rotRad);
    const ly = dx * Math.sin(rotRad) + dy * Math.cos(rotRad);
    if (Math.abs(lx) <= lw / 2 + pad && Math.abs(ly) <= lh / 2 + pad) return l;
  }
  return null;
}

let zoomDragState = null;
function startZoomDrag(el, targetLayer, e) {
  if (zoomPinchState || zoomBlockSingle || exporting || tracking || !zoomView) return;
  const pt = zoomClientToVideoNorm(e.clientX, e.clientY);
  if (!pt) return;
  const l = targetLayer || hitTestZoomLayer(pt.vx, pt.vy);
  if (!l) return;
  e.preventDefault();
  if (playing) pause();
  zoomCropLock = { sx: zoomView.sx, sy: zoomView.sy, sw: zoomView.sw, sh: zoomView.sh, W: zoomView.W };
  if (l.id !== activeLayerId) selectLayer(l.id);
  zoomDragState = { layer: l, dx: pt.x - l.pos.x, dy: pt.y - l.pos.y, el: el };
  draggingLayer = l;
  try { el.setPointerCapture(e.pointerId); } catch (err) {}
}
zoomActiveBox.addEventListener('pointerdown', (e) => {
  if (e.target === zoomResizeKnob || e.target === zoomRotateKnob || zoomRotateKnob.contains(e.target)) return;
  e.stopPropagation();
  startZoomDrag(zoomActiveBox, getActiveLayer(), e);
});
layerZoomCanvas.addEventListener('pointerdown', (e) => {
  startZoomDrag(layerZoomCanvas, null, e);
});
function moveZoomDrag(e) {
  if (zoomPinchState || zoomBlockSingle || !zoomDragState) return;
  const pt = zoomClientToVideoNorm(e.clientX, e.clientY);
  if (!pt) return;
  const l = zoomDragState.layer;
  l.pos.x = clamp(pt.x - zoomDragState.dx, 0, 1);
  l.pos.y = clamp(pt.y - zoomDragState.dy, 0, 1);
  commitPose(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
}
function endZoomDrag() {
  if (!zoomDragState) return;
  zoomDragState = null;
  draggingLayer = null;
  zoomCropLock = null;
  renderOverlays();
  renderTimeline();
  renderKfList();
  pushHistory();
}
[zoomActiveBox, layerZoomCanvas].forEach(el => {
  el.addEventListener('pointermove', moveZoomDrag);
  el.addEventListener('pointerup', endZoomDrag);
  el.addEventListener('pointercancel', endZoomDrag);
  el.addEventListener('lostpointercapture', endZoomDrag);
});

let zoomResizing = null;
zoomResizeKnob.addEventListener('pointerdown', (e) => {
  if (zoomPinchState || zoomBlockSingle || exporting || tracking || !zoomView) return;
  const l = getActiveLayer();
  if (!l) return;
  e.preventDefault();
  e.stopPropagation();
  if (playing) pause();
  zoomCropLock = { sx: zoomView.sx, sy: zoomView.sy, sw: zoomView.sw, sh: zoomView.sh, W: zoomView.W };
  zoomResizing = l;
  draggingLayer = l;
  try { zoomResizeKnob.setPointerCapture(e.pointerId); } catch (err) {}
});
zoomResizeKnob.addEventListener('pointermove', (e) => {
  if (zoomPinchState || zoomBlockSingle || !zoomResizing || !zoomView) return;
  const pt = zoomClientToVideoNorm(e.clientX, e.clientY);
  if (!pt) return;
  const l = zoomResizing;
  const dx = pt.vx - l.pos.x * zoomView.W;
  const dy = pt.vy - l.pos.y * zoomView.H;
  const rotRad = -(Number(l.pos.rot) || 0) * Math.PI / 180;
  const lx = dx * Math.cos(rotRad) - dy * Math.sin(rotRad);
  const ly = dx * Math.sin(rotRad) + dy * Math.cos(rotRad);
  const ar = l.type === 'censor'
    ? l.censorAspect
    : (l.media && l.media.width ? l.media.height / l.media.width : 1);
  const halfW = Math.max(Math.abs(lx), Math.abs(ly) / Math.max(0.05, ar));
  l.pos.size = clamp((halfW * 2) / zoomView.W, 0.03, 1.2);
  syncSizeUI(l);
  commitPose(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
});
function endZoomResize() {
  if (!zoomResizing) return;
  zoomResizing = null;
  draggingLayer = null;
  zoomCropLock = null;
  renderOverlays();
  renderTimeline();
  renderKfList();
  pushHistory();
}
zoomResizeKnob.addEventListener('pointerup', endZoomResize);
zoomResizeKnob.addEventListener('pointercancel', endZoomResize);
zoomResizeKnob.addEventListener('lostpointercapture', endZoomResize);

let zoomRotating = null;
zoomRotateKnob.addEventListener('pointerdown', (e) => {
  if (zoomPinchState || zoomBlockSingle || exporting || tracking || !zoomView) return;
  const l = getActiveLayer();
  if (!l) return;
  e.preventDefault();
  e.stopPropagation();
  if (playing) pause();
  zoomCropLock = { sx: zoomView.sx, sy: zoomView.sy, sw: zoomView.sw, sh: zoomView.sh, W: zoomView.W };
  const r = layerZoomCanvas.getBoundingClientRect();
  const cx = r.left + (zoomView.ox + (l.pos.x * zoomView.W - zoomView.sx) * zoomView.k) / zoomView.dpr;
  const cy = r.top + (zoomView.oy + (l.pos.y * zoomView.H - zoomView.sy) * zoomView.k) / zoomView.dpr;
  zoomRotating = {
    layer: l,
    startAng: Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI,
    origRot: Number(l.pos.rot) || 0
  };
  draggingLayer = l;
  try { zoomRotateKnob.setPointerCapture(e.pointerId); } catch (err) {}
});
zoomRotateKnob.addEventListener('pointermove', (e) => {
  if (zoomPinchState || zoomBlockSingle || !zoomRotating || !zoomView) return;
  const l = zoomRotating.layer;
  const r = layerZoomCanvas.getBoundingClientRect();
  const cx = r.left + (zoomView.ox + (l.pos.x * zoomView.W - zoomView.sx) * zoomView.k) / zoomView.dpr;
  const cy = r.top + (zoomView.oy + (l.pos.y * zoomView.H - zoomView.sy) * zoomView.k) / zoomView.dpr;
  const ang = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
  let next = normDeg(zoomRotating.origRot + (ang - zoomRotating.startAng));
  if (e.shiftKey) {
    next = normDeg(Math.round(next / 15) * 15);
  } else {
    for (const s of [0, 90, -90, 180]) {
      if (Math.abs(next - s) <= 3 || (s === 180 && Math.abs(next + 180) <= 3)) {
        next = s;
        break;
      }
    }
  }
  l.pos.rot = next;
  syncRotUI(l);
  commitPose(l);
  scheduleOverlayRender();
});
function endZoomRotate() {
  if (!zoomRotating) return;
  zoomRotating = null;
  draggingLayer = null;
  zoomCropLock = null;
  renderOverlays();
  renderTimeline();
  renderKfList();
  pushHistory();
}
zoomRotateKnob.addEventListener('pointerup', endZoomRotate);
zoomRotateKnob.addEventListener('pointercancel', endZoomRotate);
zoomRotateKnob.addEventListener('lostpointercapture', endZoomRotate);
 
function isPageZoomed() {
  return !!(window.visualViewport && window.visualViewport.scale > 1.02);
}
['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
  layerZoomWrap.addEventListener(ev, (e) => { if (isPageZoomed()) return; e.preventDefault(); }, { passive: false });
});
layerZoomWrap.addEventListener('touchstart', (e) => {
  if (e.touches.length < 2) return;
  if (e.target.closest('#zoomLevelBtn, #zoomBackBtn')) return;
  if (isPageZoomed()) return;
  e.preventDefault();
  if (!videoLoaded || exporting || tracking || !zoomView) return;
  const l = getActiveLayer();
  if (!l || l.type === 'voice') return;
  if (playing) pause();
  const t1 = e.touches[0], t2 = e.touches[1];
  const dist0 = Math.max(12, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
  const mid0X = (t1.clientX + t2.clientX) / 2;
  const mid0Y = (t1.clientY + t2.clientY) / 2;
  const angle0 = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180 / Math.PI;
  zoomDragState = null; zoomResizing = null; zoomRotating = null;
  zoomCropLock = { sx: zoomView.sx, sy: zoomView.sy, sw: zoomView.sw, sh: zoomView.sh, W: zoomView.W };
  zoomBlockSingle = true;
  draggingLayer = l;
  zoomPinchState = {
    layer: l,
    dist0: dist0,
    mid0X: mid0X,
    mid0Y: mid0Y,
    angle0: angle0,
    origRot: Number(l.pos.rot) || 0,
    rotActive: false,
    origSize: l.pos.size,
    origX: l.pos.x,
    origY: l.pos.y,
    scalePerCssPx: zoomView.dpr / zoomView.k
  };
}, { passive: false });
layerZoomWrap.addEventListener('touchmove', (e) => {
  if (!zoomPinchState || e.touches.length < 2 || !zoomView) return;
  e.preventDefault();
  const t1 = e.touches[0], t2 = e.touches[1];
  const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  const midX = (t1.clientX + t2.clientX) / 2;
  const midY = (t1.clientY + t2.clientY) / 2;
  const ang = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180 / Math.PI;
  const da = ((ang - zoomPinchState.angle0 + 540) % 360) - 180;
  const l = zoomPinchState.layer;
  l.pos.size = clamp(zoomPinchState.origSize * (dist / zoomPinchState.dist0), 0.03, 1.2);
  l.pos.x = clamp(zoomPinchState.origX + ((midX - zoomPinchState.mid0X) * zoomPinchState.scalePerCssPx) / zoomView.W, 0, 1);
  l.pos.y = clamp(zoomPinchState.origY + ((midY - zoomPinchState.mid0Y) * zoomPinchState.scalePerCssPx) / zoomView.H, 0, 1);
  if (!zoomPinchState.rotActive && Math.abs(da) > 4) zoomPinchState.rotActive = true;
  if (zoomPinchState.rotActive) {
    l.pos.rot = normDeg(zoomPinchState.origRot + da);
    syncRotUI(l);
  }
  commitPose(l);
  syncSizeUI(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
}, { passive: false });
function endZoomPinch(e) {
  const isCancel = e.type === 'touchcancel';
  if (zoomPinchState && (isCancel || e.touches.length < 2)) {
    zoomPinchState = null;
    draggingLayer = null;
    zoomCropLock = null;
    renderOverlays();
    renderTimeline();
    renderKfList();
    updateKfButtonState();
    pushHistory();
  }
  if (isCancel || e.touches.length === 0) zoomBlockSingle = false;
}
layerZoomWrap.addEventListener('touchend', endZoomPinch);
layerZoomWrap.addEventListener('touchcancel', endZoomPinch);
layerZoomWrap.addEventListener('wheel', (e) => {
  if (!e.ctrlKey || !videoLoaded || exporting || tracking) return;
  const l = getActiveLayer();
  if (!l || l.type === 'voice') return;
  e.preventDefault();
  if (playing) pause();
  l.pos.size = clamp(l.pos.size * Math.exp(-e.deltaY * 0.01), 0.03, 1.2);
  commitPose(l);
  syncSizeUI(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
  renderTimeline();
  renderKfList();
  updateKfButtonState();
  scheduleHistory();
}, { passive: false });

// Pastillas de capas (selector rápido) + sincronía de los controles segmentados
function getCensorChipInfo(mode) {
  if (mode === 'solid') return [tr('solid'), ICON_SOLID];
  if (mode === 'pixel') return [tr('pixel'), ICON_PIXEL];
  if (mode === 'noise') return [tr('noise'), ICON_NOISE];
  return [tr('blur'), ICON_BLUR];
}
function getVoiceModeLabel(mode) {
  if (mode === 'beep') return tr('voiceBeep');
  if (mode === 'disguise') return tr('voiceDisguise');
  return tr('voiceMute');
}
var chipsScroll = 0;
function renderLayerBar() {
  chipsScroll = layerChips.scrollLeft;
  layerChips.innerHTML = '';
  if (!layers.length) {
    const e = document.createElement('span');
    e.className = 'chip-empty';
    e.textContent = tr('noLayersChip');
    layerChips.appendChild(e);
  }
  let activeChip = null;
  layers.forEach((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    const isAct = l.id === activeLayerId;
    b.className = 'layer-chip chip-' + l.type + (isAct ? ' is-active' : '') + (l.off ? ' is-off' : '');
    b.dataset.id = String(l.id);
    let icon = '', label = '';
    if (l.type === 'censor') { const c = getCensorChipInfo(l.censorMode); label = c[0]; icon = c[1]; }
    else if (l.type === 'voice') { label = getVoiceModeLabel(l.voiceMode); icon = ICON_VOICE; }
    else if (l.type === 'emoji') { label = l.emoji; }
    else if (l.type === 'text') { label = or(l.text, tr('text')); icon = ICON_TEXT; }
    else { label = or(l.fileName, tr('imgGif')); icon = (l.media && l.media.kind === 'anim') ? ICON_GIF : ICON_IMAGE; }
    b.innerHTML = icon + '<span class="chip-lbl">' + escapeHtml(label) + '</span>';
    b.title = label;
    // Los tres puntos abren el mismo menú que dejar pulsado
    const mas = document.createElement('span');
    mas.className = 'chip-mas';
    mas.setAttribute('aria-hidden', 'true');
    mas.textContent = '⋯';
    b.appendChild(mas);
    b.onclick = (e) => {
      if (e.target.closest('.chip-mas')) { openHoldMenu(l.id, e.clientX, e.clientY); return; }
      if (activeLayerId !== l.id) selectLayer(l.id);
    };
    if (isAct) activeChip = b;
    layerChips.appendChild(b);
  });
  if (activeChip) {
    const left = activeChip.offsetLeft, right = left + activeChip.offsetWidth;
    if (left < layerChips.scrollLeft) layerChips.scrollLeft = left - 4;
    else if (right > layerChips.scrollLeft + layerChips.clientWidth) layerChips.scrollLeft = right - layerChips.clientWidth + 4;
  }
  syncSegmentedControls();
}
function syncSegmentedControls() {
  document.querySelectorAll('.seg[data-for]').forEach((seg) => {
    const sel = $(seg.dataset.for);
    if (!sel) return;
    seg.querySelectorAll('button[data-value]').forEach((btn) => {
      const on = btn.dataset.value === sel.value;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });
}
document.querySelectorAll('.seg[data-for]').forEach((seg) => {
  seg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    const sel = $(seg.dataset.for);
    if (!btn || !sel) return;
    if (sel.value !== btn.dataset.value) {
      sel.value = btn.dataset.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    syncSegmentedControls();
  });
});

/* ---------- Menú de capas y caras en el panel de ajustes ---------- */
let openPane = null;
document.querySelectorAll('[data-add]').forEach((b) => {
  b.addEventListener('click', () => { const t = $(b.dataset.add); if (t && !t.disabled) t.click(); });
});

// Menú "Añadir capa" (hoja inferior)
function setLayerMenu(open) {
  const on = !!open;
  const addBtn = $('layersAdd');
  const paneEl = $('layersPane');
  const deskPop = on && appShell && appShell.classList.contains('con-capas') && addBtn && paneEl && addBtn.offsetParent !== null;
  layerMenu.classList.toggle('is-desk-pop', !!deskPop);
  if (deskPop) {
    const mw = Math.min(340, window.innerWidth - 24);
    const rb = addBtn.getBoundingClientRect();
    const rp = paneEl.getBoundingClientRect();
    const left = clamp(Math.round(document.documentElement.dir === 'rtl' ? (rp.right - mw) : rp.left), 12, Math.max(12, window.innerWidth - mw - 12));
    layerMenu.style.width = mw + 'px';
    layerMenu.style.top = Math.round(rb.bottom + 6) + 'px';
    layerMenu.style.bottom = 'auto';
    layerMenu.style.left = left + 'px';
    layerMenu.style.right = 'auto';
  } else {
    layerMenu.style.width = '';
    layerMenu.style.top = '';
    layerMenu.style.bottom = '';
    layerMenu.style.left = '';
    layerMenu.style.right = '';
  }
  layerMenu.classList.toggle('open', on);
  layerMenuBackdrop.classList.toggle('hidden', !on);
  addLayerToggle.setAttribute('aria-expanded', on ? 'true' : 'false');
  if (addBtn) addBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
}
function syncDeskLayerMenu() {
  if (appShell && appShell.classList.contains('con-capas') && activeLayerId === null && openPane !== 'faces' && layerMenu.classList.contains('open')) {
    setLayerMenu(false);
  }
}
addLayerToggle.onclick = () => setLayerMenu(!layerMenu.classList.contains('open'));
layerMenuBackdrop.onclick = () => setLayerMenu(false);
[addCensorBtn, addEmojiBtn, addTextBtn, addImageBtn, addVoiceBtn].forEach(b => { if (b) b.addEventListener('click', () => setLayerMenu(false)); });
function syncSimpleEmojiUI() {
  if (!simpleEmojiRow) return;
  simpleEmojiRow.classList.toggle('hidden', faceKind !== 'emoji');
  simpleEmojiRow.querySelectorAll('button[data-face-emoji]').forEach((b) => {
    const on = b.dataset.faceEmoji === faceEmoji;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
function syncFaceKindSeg() {
  [faceKindSeg, simpleKindSeg].forEach((seg) => {
    if (!seg) return;
    seg.querySelectorAll('button[data-kind]').forEach((b) => {
      const on = b.dataset.kind === faceKind;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });
  syncSimpleEmojiUI();
}
if (simpleEmojiRow) {
  const fijos = () => Array.from(simpleEmojiRow.querySelectorAll('button[data-face-emoji]'));
  const clase = fijos().length ? fijos()[0].className.replace('is-on', '').trim() : '';
  const mas = document.createElement('button');
  mas.type = 'button';
  mas.className = clase;
  mas.textContent = '+';
  mas.setAttribute('data-i18n-aria', 'addEmojiTitle');
  mas.setAttribute('aria-label', tr('addEmojiTitle'));
  mas.onclick = () => {
    if (exporting || tracking) return;
    openNewEmojiModal((em) => {
      let b = fijos().find((v) => v.dataset.faceEmoji === em);
      if (!b) {
        b = simpleEmojiRow.querySelector('button[data-propio]');
        if (!b) {
          b = document.createElement('button');
          b.type = 'button';
          b.className = clase;
          b.dataset.propio = '1';
          simpleEmojiRow.insertBefore(b, mas);
        }
        b.dataset.faceEmoji = em;
        b.textContent = em;
      }
      b.click();
    });
  };
  simpleEmojiRow.appendChild(mas);
  simpleEmojiRow.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-face-emoji]');
    if (!b || exporting || tracking) return;
    faceEmoji = b.dataset.faceEmoji;
    syncSimpleEmojiUI();
    let changed = false;
    layers.forEach((l) => {
      if (l.person && l.type === 'emoji' && l.emoji !== faceEmoji) {
        l.emoji = faceEmoji;
        updateLayerGraphic(l);
        changed = true;
      }
    });
    if (changed) {
      renderOverlays();
      renderTimeline();
      if (people.length) renderPeople();
      pushHistory();
      scheduleAutoDraft();
    }
  });
}
function handleFaceKindSegClick(e) {
  const b = e.target.closest('button[data-kind]');
  if (!b || exporting || tracking) return;
  faceKind = b.dataset.kind;
  syncFaceKindSeg();
  let changed = false;
  layers.forEach((l) => {
    if (l.person) { setLayerKind(l, faceKind); changed = true; }
  });
  if (changed) {
    repaintPreview(true);
    renderOverlays();
    renderTimeline();
    if (people.length) renderPeople();
    pushHistory();
  }
}
if (faceKindSeg) faceKindSeg.addEventListener('click', handleFaceKindSegClick);
if (simpleKindSeg) simpleKindSeg.addEventListener('click', handleFaceKindSegClick);
if (facesAllBtn) facesAllBtn.onclick = () => coverPeople(people.slice(), true);
if (facesNoneBtn) facesNoneBtn.onclick = () => coverPeople(people.slice(), false);
if (facesAgainBtn) facesAgainBtn.onclick = () => findPeople();
function setFacesOpen(on) {
  openPane = on ? 'faces' : null;
  facePanel.classList.toggle('hidden', !on);
  appShell.classList.toggle('faces-open', on);
  if (on) {
    if (activeLayerId !== null) selectLayer(null);
    syncFaceKindSeg();
    renderPeople();
    document.querySelector('.side-scroll').scrollTop = 0;
  } else {
    renderFaceBoxes();
  }
  syncDeskLayerMenu();
}
function onSelection() {
  if (!historyRestoring && activeLayerId !== null && openPane === 'faces') setFacesOpen(false);
  syncDeskLayerMenu();
}
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => { applyStageTransform(); renderOverlays(); }).observe(stageViewport);
}
 
let statusTimer = null;
function scheduleStatusHide() {
  clearTimeout(statusTimer);
  if (statusMsg.classList.contains('hidden') || statusMsg.classList.contains('err') || statusMsg.querySelector('#swUpdateReloadBtn, #updEspera')) return;
  const ms = statusMsg.querySelector('#resultReopenBtn, #avisoNav') ? 12000 : (statusMsg.classList.contains('ok') ? 2400 : (statusMsg.querySelector('.toast-btn') ? 5000 : 4000));
  statusTimer = setTimeout(() => statusMsg.classList.add('hidden'), ms);
}
new MutationObserver(scheduleStatusHide).observe(statusMsg, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
statusMsg.addEventListener('click', () => statusMsg.classList.add('hidden'));
const projectsModal = $('projectsModal');
const closeProjModal = $('closeProjModal');
const projNameInput = $('projNameInput');
const confirmSaveProjBtn = $('confirmSaveProjBtn');
const projList = $('projList');
const exportProjFileBtn = $('exportProjFileBtn');
const importProjFileBtn = $('importProjFileBtn');
const importProjFileInput = $('importProjFileInput');
const projSafariNote = $('projSafariNote');

const cleanFrameCanvas = document.createElement('canvas');
const cleanCtx = cleanFrameCanvas.getContext('2d', { alpha: false });
let hasCleanFrame = false;

const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const PERF_TIER_KEY = 'anonify_perf_tier_v1';
let measuredSlow = false;
try { measuredSlow = localStorage.getItem(PERF_TIER_KEY) === 'slow'; } catch (e) {}
function getFrameCacheMax() { return measuredSlow ? 24 : 48; }
let msDetector = 99;
// Si el detector es rápido se busca en grande, aunque leer el vídeo sea lento
function getScanMaxDim() { return measuredSlow && msDetector > 25 ? 640 : 960; }
function setMeasuredSlow(isSlow) {
  measuredSlow = !!isSlow;
  try { localStorage.setItem(PERF_TIER_KEY, measuredSlow ? 'slow' : 'fast'); } catch (e) {}
}

let playScale = 1;
let playCostAvg = 0;
let playCostFrames = 0;
let playScaleLastChange = 0;
function getPlayDims() {
  if (!playing || playScale >= 0.999) return { w: previewBaseW, h: previewBaseH };
  return {
    w: even(Math.max(160, previewBaseW * playScale)),
    h: even(Math.max(160, previewBaseH * playScale))
  };
}

const HAS_WEBCODECS = typeof window.VideoDecoder === 'function' && typeof window.VideoEncoder === 'function' && typeof window.VideoFrame === 'function';
const IS_SECURE = window.isSecureContext === true;
let envOk = true;
let photoOnly = false;
(function checkEnv() {
  const msgs = [];
  if (!IS_SECURE) {
    const isLocalIp = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(location.hostname) || location.hostname.endsWith('.local');
    const httpsUrl = isLocalIp
      ? PUBLIC_URL
      : 'https://' + location.hostname + location.pathname;
    const link = '<a href="' + escapeHtml(httpsUrl) + '">' + escapeHtml(httpsUrl) + '</a>';
    msgs.push('⚠️ ' + tr('bannerHttps', { url: link }));
  } else if (!HAS_WEBCODECS) {
    photoOnly = true;
    videoInput.accept = 'image/*';
    msgs.push('⚠️ ' + escapeHtml(tr('bannerNoWebCodecs')));
  }
  if (msgs.length) {
    envOk = photoOnly && msgs.length === 1;
    secureBanner.innerHTML = msgs.join('<br>');
    secureBanner.classList.remove('hidden');
    videoBtn.classList.toggle('disabled', !envOk);
    videoInput.disabled = !envOk;
  }
})();

let videoFile = null;
let input = null;
let vTrack = null;
let sampleSink = null;
let sampleDecMode = 'prefer-hardware';
let modoDeco = 'prefer-hardware';
let previewBaseW = 16;
let previewBaseH = 9;
let zoomResW = 16;
let zoomResH = 9;
let isHiResActive = false;
let hiResToken = 0;
let hiResTimer = null;
let cleanFrameRev = 0;
let frameTs = null;
function tCapas() { return (playing || seekBusy) && frameTs !== null ? clamp(frameTs, 0, duration) : curTime; }
let previewPaintedRev = -1;
let activeScrubbing = false;
let playRecoverCount = 0;
let playRafId = 0;
let overlayRafId = 0;
let stageDisplayW = 0;
let stageDisplayH = 0;
let activeNudgeStop = null;
function closeSample(s) {
  if (s && typeof s.close === 'function') {
    try { s.close(); } catch (e) {}
  }
}
let fw = null;
let fwSeq = 0;
const fwWait = new Map();

class RemoteSample {
  constructor(m) { this.timestamp = m.ts; this.duration = m.dur; this.bmp = m.bmp; }
  drawWithFit(ctx) { if (this.bmp) ctx.drawImage(this.bmp, 0, 0, ctx.canvas.width, ctx.canvas.height); }
  close() { if (this.bmp) { this.bmp.close(); this.bmp = null; } }
}
class RemoteSampleSink {
  constructor(mode) { this.mode = mode; }
  request(msg) {
    return new Promise((resolve, reject) => {
      if (!fw) { reject(new Error('sin worker')); return; }
      const id = ++fwSeq;
      fwWait.set(id, { resolve, reject });
      fw.postMessage({ type: 'get', id, mode: this.mode, ...msg });
    });
  }
  getSample(t) { return this.request({ t, w: previewBaseW, h: previewBaseH }); }
  getCrop(t, crop, w, h) { return this.request({ t, w, h, crop }).then((s) => (s ? s.bmp : null)); }
  samples(t) {
    const id = ++fwSeq;
    const ready = [];
    let waiting = null, ended = false, failed = null;
    const take = () => {
      if (fw && !ended) {
        const msg = { type: 'more', id, n: 1, now: playing ? getPlaybackTime() : null };
        if (playing && previewBaseW > 0 && previewBaseH > 0) {
          const pd = getPlayDims();
          msg.w = pd.w;
          msg.h = pd.h;
        }
        fw.postMessage(msg);
      }
      return ready.shift();
    };
    const settle = () => {
      if (!waiting) return;
      const w = waiting;
      if (ready.length) { waiting = null; w.resolve({ value: take(), done: false }); }
      else if (failed) { waiting = null; w.reject(failed); }
      else if (ended) { waiting = null; w.resolve({ value: undefined, done: true }); }
    };
    fwWait.set(id, {
      item(s) { ready.push(s); settle(); },
      done() { ended = true; fwWait.delete(id); settle(); },
      fail(err) { failed = err; fwWait.delete(id); settle(); }
    });
    if (fw) fw.postMessage({ type: 'iter', id, t, w: previewBaseW, h: previewBaseH, mode: this.mode, credits: 4 });
    else failed = new Error('sin worker');
    return {
      next() { return new Promise((resolve, reject) => { waiting = { resolve, reject }; settle(); }); },
      return() {
        ended = true;
        fwWait.delete(id);
        if (fw) fw.postMessage({ type: 'end', id });
        ready.splice(0).forEach((s) => s.close());
        settle();
        return Promise.resolve({ value: undefined, done: true });
      },
      [Symbol.asyncIterator]() { return this; }
    };
  }
}
function fwClose() {
  engineOn = false;
  if (fw) { fw.terminate(); fw = null; }
  const pend = Array.from(fwWait.values());
  fwWait.clear();
  const err = new Error('worker cerrado');
  pend.forEach((w) => { if (w.reject) w.reject(err); else w.fail(err); });
}
function fwOpen(file) {
  fwClose();
  return new Promise((resolve) => {
    let finished = false;
    const timer = setTimeout(() => finish(false), 8000);
    const finish = (ok) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (ok) engineOn = true;
      else fwClose();
      resolve(ok);
    };
    try {
      if (typeof OffscreenCanvas !== 'function') throw new Error('sin OffscreenCanvas');
      fw = new Worker('frames.worker.js');
      const id = ++fwSeq;
      fwWait.set(id, { resolve: () => finish(true), reject: () => finish(false) });
      fw.onerror = () => { if (!finished) finish(false); else { fwClose(); sampleSink = null; } };
      fw.onmessage = (e) => {
        const m = e.data;
        const w = fwWait.get(m.id);
        if (!w) { if (m.bmp) m.bmp.close(); return; }
        if (m.type === 'item') w.item(new RemoteSample(m));
        else if (m.type === 'done') w.done();
        else if (m.type === 'fail' && w.fail) w.fail(new Error(m.message));
        else {
          fwWait.delete(m.id);
          if (m.type === 'fail') w.reject(new Error(m.message));
          else w.resolve(m.bmp ? new RemoteSample(m) : null);
        }
      };
      fw.postMessage({ type: 'open', id, file, appVer: APP_VER });
    } catch (err) {
      console.warn('Motor 2 no disponible', err);
      finish(false);
    }
  });
}

function createSampleSink(preferMode) {
  if (!vTrack) return null;
  sampleDecMode = (!preferMode || preferMode === 'prefer-hardware') ? modoDeco : preferMode;
  if (engineOn) return new RemoteSampleSink(sampleDecMode);
  const opts = { hardwareAcceleration: sampleDecMode };
  if (!IS_IOS) opts.optimizeForLatency = true;
  return new MB.VideoSampleSink(vTrack, opts);
}
// Leer los fotogramas con el procesador suele ser más estable y rápido en hardware modesto
async function mideDeco(modo) {
  modoDeco = modo;
  const it = createSampleSink('prefer-hardware').samples(firstTs);
  const t0 = performance.now();
  let n = 0;
  try {
    while (n < 14 && performance.now() - t0 < 1600) {
      const r = await Promise.race([it.next(), sleep(2500).then(() => { throw new Error('lectura lenta'); })]);
      if (!r || r.done) break;
      closeSample(r.value);
      n++;
    }
  } catch (e) {
    return 0;
  } finally {
    try { await Promise.race([it.return(), sleep(500)]); } catch (e) {}
  }
  return n > 2 ? (n / (performance.now() - t0)) * 1000 : 0;
}
let navLento = false;
function avisaNavegador() {
  if (!navLento && !audioRoto) return;
  if (!/Android/.test(navigator.userAgent) || !/EdgA|SamsungBrowser|OPR|Vivaldi|DuckDuckGo|MiuiBrowser/.test(navigator.userAgent)) return;
  try {
    if (localStorage.getItem('anonify_aviso_nav_v1')) return;
    localStorage.setItem('anonify_aviso_nav_v1', '1');
  } catch (e) { return; }
  showStatus('<span id="avisoNav">' + escapeHtml(tr('navLento')) + '</span>');
}
// Recuerda una semana qué lector ganó con este tipo de vídeo, para no medirlo cada vez
const LECTOR_KEY = 'anonify_lector_v1';
async function eligeDeco(codec) {
  const lado = Math.max(dispW, dispH);
  const base = APP_VER + '|' + (navigator.userAgent.match(/Chrome.[0-9]+/) || ['otro'])[0] + '|';
  const clave = base + codec + '|' + (lado <= 960 ? 'S' : lado <= 1300 ? 'M' : lado <= 2000 ? 'L' : 'XL');
  let todo = {};
  try { todo = JSON.parse(localStorage.getItem(LECTOR_KEY)) || {}; } catch (e) {}
  const visto = todo[clave], vale = !!(visto && Date.now() - visto.t < 604800000);
  let r = visto;
  if (!vale) {
    r = { chip: Math.round(await mideDeco('prefer-hardware')), proc: Math.round(await mideDeco('prefer-software')), t: Date.now() };
    if (r.chip || r.proc) {
      const sigue = {};
      Object.keys(todo).forEach((k) => { if (k.startsWith(base)) sigue[k] = todo[k]; });
      sigue[clave] = r;
      try { localStorage.setItem(LECTOR_KEY, JSON.stringify(sigue)); } catch (e) {}
    }
  }
  // En Android, el chip parece rápido en esta medida, pero luego tarda mucho en entregar cada fotograma
  modoDeco = r.proc > r.chip * (/Android/.test(navigator.userAgent) ? 0.5 : 1.2) ? 'prefer-software' : 'prefer-hardware';
  navLento = r.proc === 0 && codec === 'avc';
  sampleSink = createSampleSink('prefer-hardware');
  apunta('leer video: chip ' + r.chip + ' fps, procesador ' + r.proc + ' fps, elegido ' + modoDeco + (vale ? ', recordado' : ''));
}
function resetTransientInteractions() {
  if (activeNudgeStop) { activeNudgeStop(); activeNudgeStop = null; }
  pinchState = null;
  blockSingleTouch = false;
  dedoMueve = false;
  bgPanState = null;
  zoomPinchState = null;
  zoomBlockSingle = false;
  zoomDragState = null;
  zoomResizing = null;
  zoomRotating = null;
  zoomCropLock = null;
  draggingLayer = null;
  activeScrubbing = false;
  resetMoveAllAnchor();
}
preview.addEventListener('contextrestored', () => {
  clearFrameCache();
  if (videoLoaded && !exporting && !tracking) showFrameAt(curTime);
});
let audioSink = null;
let audioMode = 'none';
let audioRoto = false;
let audioEl = null;
let audioElUrl = null;
let duration = 0;
let firstTs = 0;
let dispW = 0, dispH = 0;
let frameCount = 0;
let fps = 30;
let curTime = 0;
let videoLoaded = false;
let loading = false;
let exporting = false;
let tracking = false;
let trackCancelRequested = false;
let faceDetectors = { far: null, near: null };
let faceDetectorPromises = { far: null, near: null };
let faceDetectorDelegates = { far: 'CPU', near: 'CPU' };
let faceVisionCache = null;
function closeFaceDetectors() {
  ['far', 'near'].forEach((k) => {
    if (faceDetectors[k]) {
      try { faceDetectors[k].close(); } catch (e) {}
      faceDetectors[k] = null;
    }
    faceDetectorPromises[k] = null;
  });
  if (typeof closeFacesWorker === 'function') closeFacesWorker();
}
let currentConversion = null;
let lastResultUrl = null;
let lastResultFile = null;

let layers = [];
let activeLayerId = null;
let nextId = 1;
let draggingLayer = null;
let pinchState = null;
let blockSingleTouch = false;
let imagePickMode = 'new';

const SHOW_PATH_KEY = 'anonify_show_path_v1';
let showMotionPath = true;
try {
  const savedPathPref = localStorage.getItem(SHOW_PATH_KEY);
  if (savedPathPref === '0') showMotionPath = false;
} catch (e) {}

let videoTrackMeta = null;
let audioWaveformPeaks = null;
let voiceRanges = [];
let waveformToken = 0;
let mediaMode = 'none';
const isPhotoMode = () => mediaMode === 'photo';
let photoCanvas = null;
let photoHasAlpha = false;
let sourceMetaReport = null;
const META_KIND_KEYS = {
  gps: 'metaGps',
  device: 'metaDevice',
  lens: 'metaLens',
  date: 'metaDate',
  software: 'metaSoftware',
  author: 'metaAuthor',
  serial: 'metaSerial',
  tracks: 'metaExtraTracks'
};
function renderResultMetaBox() {
  if (!resultMetaBox || !resultMetaTitle || !resultMetaList || !resultMetaNote) return;
  const rep = sourceMetaReport && typeof sourceMetaReport === 'object' ? sourceMetaReport : { items: [], extraCount: 0 };
  const items = Array.isArray(rep.items) ? rep.items : [];
  const extra = Number(rep.extraCount) || 0;
  resultMetaList.innerHTML = '';
  if (items.length > 0) {
    resultMetaTitle.textContent = tr('metaRemovedTitle');
    resultMetaNote.textContent = tr('metaRemovedHint');
    items.forEach((it) => {
      const li = document.createElement('li');
      li.className = 'result-meta-item';
      const kSpan = document.createElement('span');
      kSpan.className = 'result-meta-key';
      kSpan.textContent = tr(META_KIND_KEYS[it.kind] || 'metaExtra');
      if (!it.value) {
        kSpan.style.textDecoration = 'line-through';
        kSpan.style.textDecorationColor = 'var(--danger)';
        li.appendChild(kSpan);
      } else {
        const vText = String(it.value);
        const vSpan = document.createElement('span');
        vSpan.className = /^\s*\d+\s*$/.test(vText) ? 'result-meta-val is-num' : 'result-meta-val';
        vSpan.textContent = vText;
        li.appendChild(kSpan);
        li.appendChild(vSpan);
      }
      resultMetaList.appendChild(li);
    });
    if (extra > 0) {
      const li = document.createElement('li');
      li.className = 'result-meta-item';
      const kSpan = document.createElement('span');
      kSpan.className = 'result-meta-key';
      kSpan.textContent = tr('metaExtra');
      const vSpan = document.createElement('span');
      vSpan.className = 'result-meta-val is-num';
      vSpan.textContent = String(extra);
      li.appendChild(kSpan);
      li.appendChild(vSpan);
      resultMetaList.appendChild(li);
    }
    resultMetaList.classList.remove('hidden');
  } else if (extra > 0) {
    resultMetaTitle.textContent = tr('metaRemovedTitle');
    resultMetaNote.textContent = tr('metaNone');
    resultMetaList.classList.add('hidden');
  } else {
    resultMetaTitle.textContent = tr('metaNoneTitle');
    resultMetaNote.textContent = tr('metaNone');
    resultMetaList.classList.add('hidden');
  }
  resultMetaBox.classList.remove('hidden');
}
const MAX_PHOTO_SIDE = 4096;
const MAX_PHOTO_PIXELS = 16000000;

function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|heic|heif|gif|bmp|avif)$/i.test(file.name || '');
}
function detectCanvasAlpha(canvas) {
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}

function renderVideoTrackLabel() {
  if (!videoLoaded || !videoTrackMeta) {
    videoTrackContent.innerHTML = ICON_FILM + '<span>' + escapeHtml(tr('noVideo')) + '</span>';
    return;
  }
  const m = videoTrackMeta;
  const txt = m.isPhoto
    ? (m.dispW + '×' + m.dispH + ' · ' + tr('photoMetaTag') + ' · ' + m.codecName + ' · ' + m.fileName)
    : (m.dispW + '×' + m.dispH + ' · ' + m.codecName + ' · ' + Math.round(m.fps) + ' fps' +
      (m.rotation ? ' · rot ' + m.rotation + '°' : '') + ' · ' + (m.hasAudio ? tr('withAudio') : tr('noAudio')) + ' · ' + m.fileName);
  videoTrackContent.innerHTML = ICON_FILM + '<span>' + escapeHtml(txt) + '</span>';
}

function clearAudioWaveform() {
  voiceRanges = [];
  videoTrackContent.style.opacity = '';
  videoTrackEl.style.minHeight = '';
  audioWaveformPeaks = null;
  videoTrackWave.classList.add('hidden');
  videoTrackWaveCtx.clearRect(0, 0, videoTrackWave.width, videoTrackWave.height);
}

function drawAudioWaveform() {
  const voiceIntervals = (VoiceFx && videoLoaded && duration > 0) ? VoiceFx.resolveVoiceIntervals(layers, duration) : [];
  const tira = !!(videoLoaded && filmstripCtx && !isPhotoMode() && !layers.some((l) => l.type === 'voice'));
  videoTrackEl.classList.toggle('con-tira', tira);
  if (((!audioWaveformPeaks || !audioWaveformPeaks.length) && !voiceIntervals.length && !tira) || !videoLoaded) {
    videoTrackWave.classList.add('hidden');
    return;
  }
  const w = videoTrackEl.clientWidth;
  const h = videoTrackEl.clientHeight;
  if (w < 8 || h < 6) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.round(w * dpr);
  const ch = Math.round(h * dpr);
  if (videoTrackWave.width !== cw || videoTrackWave.height !== ch) {
    videoTrackWave.width = cw;
    videoTrackWave.height = ch;
  }
  videoTrackWave.classList.remove('hidden');
  const ctx = videoTrackWaveCtx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  const isLight = document.documentElement.dataset.theme === 'light';
  const isHigh = document.documentElement.dataset.contrast === 'high';
  if (tira) pintaTira(ctx, cw, ch);
  else if (audioWaveformPeaks && audioWaveformPeaks.length) {
    ctx.fillStyle = isLight
      ? (isHigh ? 'rgba(14, 116, 144, 1)' : 'rgba(14, 116, 144, 0.8)')
      : (isHigh ? 'rgba(34, 211, 238, 0.95)' : 'rgba(34, 211, 238, 0.7)');
    const n = audioWaveformPeaks.length;
    const slot = cw / n;
    const barW = Math.max(dpr, slot * 0.62);
    const midY = ch / 2;
    const maxBarH = ch * 0.86;
    for (let i = 0; i < n; i++) {
      const amp = audioWaveformPeaks[i];
      if (amp <= 0) continue;
      const bh = Math.max(dpr * 1.5, amp * maxBarH);
      const x = i * slot + (slot - barW) / 2;
      ctx.fillRect(x, midY - bh / 2, barW, bh);
    }
  }
  drawVoiceMarks(ctx, cw, ch, dpr, isLight, voiceIntervals);
  if (voiceIntervals.length && duration > 0) {
    voiceIntervals.forEach((iv) => {
      const x0 = clamp(iv.start / duration, 0, 1) * cw;
      const x1 = clamp(iv.end / duration, 0, 1) * cw;
      const bw = Math.max(dpr * 2, x1 - x0);
      if (iv.mode === 'mute') {
        ctx.fillStyle = isLight ? 'rgba(220, 38, 38, 0.30)' : 'rgba(239, 68, 68, 0.36)';
        ctx.fillRect(x0, 0, bw, ch);
        ctx.fillStyle = isLight ? '#b91c1c' : '#f87171';
      } else if (iv.mode === 'beep') {
        ctx.fillStyle = isLight ? 'rgba(217, 119, 6, 0.32)' : 'rgba(245, 158, 11, 0.36)';
        ctx.fillRect(x0, 0, bw, ch);
        ctx.fillStyle = isLight ? '#b45309' : '#fbbf24';
      } else {
        ctx.fillStyle = isLight ? 'rgba(219, 39, 119, 0.28)' : 'rgba(236, 72, 153, 0.34)';
        ctx.fillRect(x0, 0, bw, ch);
        ctx.fillStyle = isLight ? '#be185d' : '#f472b6';
      }
      ctx.fillRect(x0, 0, bw, Math.max(2, dpr * 2.5));
    });
  }
}

function pintaTira(ctx, cw, ch) {
  const n = FILMSTRIP_SLOTS, sw = simpleFilmstripCanvas.width / n, sh = simpleFilmstripCanvas.height, dw = cw / n, r = dw / ch;
  const w = sw / sh > r ? sh * r : sw, h = sw / sh > r ? sh : sw / r;
  for (let i = 0; i < n; i++) ctx.drawImage(simpleFilmstripCanvas, i * sw + (sw - w) / 2, (sh - h) / 2, w, h, i * dw, 0, dw + 0.5, ch);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, 0, cw, ch);
}
let tiraToken = 0;
async function llenaTira() {
  const token = ++tiraToken;
  if (!filmstripCtx || !videoLoaded || isPhotoMode()) return;
  const c = makeCanvas(even(clamp(96 * (dispW / Math.max(1, dispH)), 32, 240)), 96);
  const cx = c.getContext('2d');
  for (let i = 0; i < FILMSTRIP_SLOTS; i++) {
    while (token === tiraToken && videoLoaded && (playing || tracking || loading || exporting || activeScrubbing || seekBusy || document.hidden)) await sleep(250);
    if (token !== tiraToken || !videoLoaded || !sampleSink) return;
    if (filmstripFilled[i]) continue;
    let s = null;
    try { s = await sampleSink.getSample(Math.max(firstTs, ((i + 0.5) / FILMSTRIP_SLOTS) * duration)); } catch (e) { return; }
    if (token !== tiraToken || !videoLoaded) { closeSample(s); return; }
    if (s) {
      try {
        s.drawWithFit(cx, { fit: 'fill' });
        paintSimpleFilmstripSlot(i, c);
        filmstripFilled[i] = true;
      } catch (e) {} finally { closeSample(s); }
      drawAudioWaveform();
    }
    await sleep(60);
  }
  drawAudioWaveform();
}
function voiceCovered(r, ivs) {
  return ivs.some((iv) => iv.start <= r[0] + 0.1 && iv.end >= r[1] - 0.1);
}
function drawVoiceMarks(ctx, cw, ch, dpr, isLight, ivs) {
  videoTrackContent.style.opacity = audioWaveformPeaks && layers.some((l) => l.type === 'voice') ? '0' : '';
  if (!(duration > 0)) return;
  const h = Math.max(3, Math.round(4 * dpr)), y = ch - h;
  voiceRanges.forEach((r) => {
    const x0 = (r[0] / duration) * cw;
    const w = Math.max(3 * dpr, ((r[1] - r[0]) / duration) * cw);
    ctx.fillStyle = isLight ? '#ffffff' : '#000000';
    ctx.fillRect(x0, y - dpr, w, h + dpr);
    ctx.fillStyle = isLight ? '#111827' : '#ffffff';
    if (!voiceCovered(r, ivs)) { ctx.fillRect(x0, y, w, h); return; }
    for (let x = x0; x < x0 + w; x += 6 * dpr) ctx.fillRect(x, y, Math.min(3 * dpr, x0 + w - x), h);
  });
}
function offerVoiceRange(r) {
  showStatus(escapeHtml(tr('voiceMaybe')) + ' <button type="button" class="toast-btn">' + escapeHtml(tr('coverVoicesBtn')) + '</button>');
  const b = statusMsg.querySelector('.toast-btn');
  if (!b) return;
  b.onclick = (ev) => {
    ev.stopPropagation();
    showStatus('');
    if (exporting || tracking) return;
    if (audioMode !== 'webaudio' && !audioRoto) { showAlertDialog(tr('errAudioBrowserUnsupported')); return; }
    createLayer('voice', { start: +r[0].toFixed(3), end: +r[1].toFixed(3), voiceMode: 'mute' });
    drawAudioWaveform();
    restartPreviewAudioIfPlaying();
    updateMuteHintUI();
  };
}
// Posible voz: bloques de 32 ms con energia, banda baja y tono (autocorrelacion)
function createVoiceFinder(sr) {
  const d = Math.max(1, Math.round(sr / 8000)), fs = sr / d, len = 256;
  const lagMin = Math.floor(fs / 400), lagMax = Math.ceil(fs / 75);
  const a = Math.exp((-2 * Math.PI * 120) / fs);
  const x = new Float32Array(lagMax + len);
  const frames = [];
  let n = 0, k = 0, acc = 0, hp = 0, prev = 0, full = 0, fullN = 0;
  function block(t) {
    let e = 1e-12;
    for (let i = lagMax; i < x.length; i++) e += x[i] * x[i];
    let best = 0, r1 = 1, r2 = 1;
    if (e / len > 1e-7) {
      for (let lag = lagMin; lag <= lagMax; lag++) {
        let c = 0, e2 = 1e-12;
        for (let i = lagMax; i < x.length; i++) { const p = x[i - lag]; c += x[i] * p; e2 += p * p; }
        const r = c / Math.sqrt(e * e2);
        if (r1 > r2 && r1 >= r && r1 > best) best = r1;
        r2 = r1;
        r1 = r;
      }
    }
    frames.push({ t: t, db: 10 * Math.log10(e / len), tono: best, banda: (e / len) / (full / fullN + 1e-12) });
    x.copyWithin(0, len);
    n = 0; full = 0; fullN = 0;
  }
  return {
    frames: frames,
    dur: len / fs,
    push(chans, count, ts) {
      const c0 = chans[0], c1 = chans[1];
      for (let i = 0; i < count; i++) {
        const v = c1 ? (c0[i] + c1[i]) * 0.5 : c0[i];
        full += v * v;
        fullN++;
        acc += v;
        if (++k < d) continue;
        const s = acc / d;
        acc = 0; k = 0;
        hp = a * (hp + s - prev);
        prev = s;
        x[lagMax + n++] = hp;
        if (n === len) block(ts + i / sr - len / fs);
      }
    }
  };
}
function voiceRangesFrom(f) {
  if (f.frames.length < 5) return [];
  const s = f.frames.map((v) => v.db).sort((p, q) => p - q);
  const suelo = s[Math.floor(s.length * 0.1)], alto = s[Math.floor(s.length * 0.95)];
  const umbral = Math.max(-58, Math.min(suelo + 8, alto - 22));
  const out = [];
  f.frames.forEach((v) => {
    if (v.db < umbral || v.tono < 0.4 || v.banda < 0.3) return;
    const u = out[out.length - 1];
    if (u && v.t - u[1] <= 0.5) u[1] = v.t + f.dur;
    else out.push([v.t, v.t + f.dur]);
  });
  return out.filter((r) => r[1] - r[0] >= 0.15)
    .map((r) => [Math.max(0, r[0] - 0.15), Math.min(duration, r[1] + 0.15)]);
}
async function audioSeLee(aTrack) {
  let it = null;
  try {
    it = new MB.AudioBufferSink(aTrack).buffers(0);
    await Promise.race([it.next(), sleep(4000)]);
    return true;
  } catch (e) {
    apunta('audio: este navegador no lo lee, ' + ((e && e.message) || e));
    return false;
  } finally {
    if (it) { try { const p = it.return(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  }
}
function enTramoVoz(t) {
  if (!VoiceFx || !hasActiveVoiceLayers()) return false;
  return VoiceFx.resolveVoiceIntervals(layers, duration).some((iv) => t >= iv.start - 0.2 && t <= iv.end + 0.1);
}
function gananciaAac(d) {
  let b = 0;
  const lee = (n) => { let r = 0; while (n--) { r = (r << 1) | ((d[b >> 3] >> (7 - (b & 7))) & 1); b++; } return r; };
  const tipo = lee(3);
  if (tipo > 1) return null;
  lee(4);
  if (tipo === 1 && lee(1)) {
    lee(1);
    const v = lee(2);
    lee(1);
    let bandas = 0, grupos = 1;
    if (v === 2) {
      bandas = lee(4);
      for (let i = 0; i < 7; i++) if (!lee(1)) grupos++;
    } else {
      bandas = lee(6);
      if (lee(1)) return null;
    }
    if (lee(2) === 1) b += grupos * bandas;
    const g = lee(8);
    return bandas ? g : 0;
  }
  const g = lee(8);
  lee(1);
  const v = lee(2);
  lee(1);
  return lee(v === 2 ? 4 : 6) ? g : 0;
}
async function ondaPorGanancia(aTrack, token) {
  const N = clamp(Math.round(duration * 20), 48, 240);
  const suma = new Float64Array(N), cuenta = new Float64Array(N);
  for await (const p of new MB.EncodedPacketSink(aTrack).packets()) {
    if (token !== waveformToken) return;
    const g = gananciaAac(p.data);
    if (g === null) continue;
    const i = clamp(Math.floor(((p.timestamp + p.duration / 2) / duration) * N), 0, N - 1);
    suma[i] += g;
    cuenta[i]++;
  }
  const v = Array.from(suma, (s, i) => (cuenta[i] ? s / cuenta[i] : 0));
  const o = v.filter((x) => x > 0).sort((p, q) => p - q);
  if (o.length < 8) return;
  const bajo = o[Math.floor(o.length * 0.05)], alto = o[Math.floor(o.length * 0.95)];
  if (!(alto > bajo)) return;
  audioWaveformPeaks = Float32Array.from(v, (x) => clamp(Math.pow(Math.max(0, (x - bajo) / (alto - bajo)), 1.5), 0.06, 1));
  voiceRanges = [];
  videoTrackEl.style.minHeight = '44px';
  apunta('audio: onda aproximada');
  drawAudioWaveform();
}
async function generateAudioWaveform(aTrack, token) {
  if (audioRoto && aTrack && MB && duration > 0) {
    try { await ondaPorGanancia(aTrack, token); } catch (e) { console.warn('onda', e); }
    return;
  }
  if (!aTrack || !MB || typeof MB.AudioBufferSink !== 'function' || !(duration > 0)) return;
  const sigue = async () => {
    while ((playing || tracking) && token === waveformToken) await sleep(300);
    return token === waveformToken && !exporting;
  };
  let decodable = false;
  try { decodable = await aTrack.canDecode(); } catch (e) {}
  if (!decodable || !(await sigue())) return;
  const N = clamp(Math.round(duration * 20), 48, 240);
  const suma = new Float64Array(N), cuenta = new Float64Array(N);
  let finder = null, sr = 0, vueltas = 0;
  try {
    for await (const w of new MB.AudioBufferSink(aTrack).buffers(0)) {
      if (!(await sigue())) return;
      const b = w.buffer;
      if (!b || !b.numberOfChannels || !b.length) continue;
      const chans = [b.getChannelData(0)];
      if (b.numberOfChannels > 1) chans.push(b.getChannelData(1));
      if (!finder) { sr = b.sampleRate; finder = createVoiceFinder(sr); }
      if (b.sampleRate === sr) finder.push(chans, b.length, w.timestamp);
      const i = clamp(Math.floor(((w.timestamp + b.duration / 2) / duration) * N), 0, N - 1);
      for (let j = 0; j < b.length; j += 4) { suma[i] += chans[0][j] * chans[0][j]; cuenta[i]++; }
      if (++vueltas % 40 === 0) await sleep(0);
    }
    if (token !== waveformToken || exporting) return;
    const rms = Array.from(suma, (v, i) => (cuenta[i] ? Math.sqrt(v / cuenta[i]) : 0));
    const orden = rms.slice().sort((p, q) => p - q);
    const p95 = orden[Math.min(N - 1, Math.floor(N * 0.95))];
    if (!(p95 > 1e-5)) return;
    audioWaveformPeaks = Float32Array.from(rms, (v) => clamp(v / p95, 0.06, 1));
    voiceRanges = finder ? voiceRangesFrom(finder) : [];
    videoTrackEl.style.minHeight = '44px';
    drawAudioWaveform();
  } catch (e) {
    console.warn('waveform', e);
  }
}

function updatePathToggleUI() {
  togglePathBtn.classList.toggle('active', showMotionPath);
  togglePathBtn.setAttribute('aria-pressed', showMotionPath ? 'true' : 'false');
  const lbl = showMotionPath ? tr('hidePath') : tr('showPath');
  togglePathBtn.title = lbl;
  togglePathBtn.setAttribute('aria-label', lbl);
}

function setProgress(text, pct) {
  progressWrap.classList.remove('hidden');
  progressText.textContent = text;
  const p = clamp(Math.round(pct), 0, 100);
  progressPct.textContent = p + '%';
  progressFill.style.width = p + '%';
  pintaVistaExp(text, p);
}
function hideProgress() {
  progressWrap.classList.add('hidden');
  cancelBtn.classList.add('hidden');
  exportThumbCanvas.classList.add('hidden');
  if (progressNote) progressNote.classList.add('hidden');
  paraCrono();
}
function situaAvisos() {
  const shell = document.querySelector('.shell');
  const bar = document.querySelector('.topbar');
  if (!shell || !bar) return;
  const s = shell.getBoundingClientRect();
  const raiz = document.documentElement.style;
  raiz.setProperty('--aviso-t', `${Math.round(bar.getBoundingClientRect().bottom - s.top + 8)}px`);
  let tope = s.bottom;
  document.querySelectorAll('.help-pill-row, .simple-export-bar, .result-actions').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.height && r.top > s.top + s.height / 2 && r.top < s.bottom) tope = Math.min(tope, r.top);
  });
  raiz.setProperty('--aviso-b', `${Math.round(s.bottom - tope + 10)}px`);
}
function showStatus(html, kind) {
  statusMsg.classList.remove('ok', 'err');
  if (!html) { statusMsg.classList.add('hidden'); statusMsg.innerHTML = ''; return; }
  if (kind) statusMsg.classList.add(kind);
  situaAvisos();
  statusMsg.classList.remove('hidden');
  statusMsg.innerHTML = html;
  if (kind === 'err' || statusMsg.querySelector('.toast-btn, #avisoNav')) {
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'toast-x';
    x.textContent = '×';
    x.setAttribute('aria-label', tr('close'));
    statusMsg.appendChild(x);
  }
}
let lastOpfsFileName = null;
let pendingCustomExportBase = '';
let lastResultBlob = null;
let lastResultSummary = '';
let lastCommittedBase = '';
let lastResultHistSig = null;
let exportSig = null;
function markExportStart() {
  if (exporting) return;
  if (historyDebounceTimer) pushHistory();
  exportSig = historyStack[historyIdx] ? historyStack[historyIdx].sig : null;
}
function syncResultStaleUI() {
  const curSig = (historyIdx >= 0 && historyStack[historyIdx]) ? historyStack[historyIdx].sig : null;
  const stale = !!(lastResultUrl && lastResultHistSig && curSig && curSig !== lastResultHistSig);
  if (resultCard) resultCard.classList.toggle('is-stale', stale);
  if (resultStaleWarn) resultStaleWarn.classList.toggle('hidden', !stale);
}
const AFTER_EXPORT_KEY = 'anonify_after_v1';
const AFTER_SHARE_URL = 'https://anonify.kids';
const AFTER_SHARE_KEYS = ['shareAsk1', 'shareAsk2', 'shareAsk3'];
const afterExportCard = $('afterExportCard');
const afterCardCloseBtn = $('afterCardCloseBtn');
const afterCardMsg = $('afterCardMsg');
const afterCardShareBtn = $('afterCardShareBtn');
const afterCardCoffeeLink = $('afterCardCoffeeLink');
const afterCardNote = $('afterCardNote');
let resultSaved = false;
let afterCardShownSession = false;
let exportHadFaceWarn = false;
let exportCardHandled = false;
let activeAfterCardKind = null;
let activeAfterCardMsgKey = '';
let activeAfterCardCounted = false;
let activeAfterCardCopied = false;
let afterExportCount = 0;
function loadAfterExportState() {
  const def = { s: 0, c: 0 };
  try {
    const raw = localStorage.getItem(AFTER_EXPORT_KEY);
    if (!raw) return def;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return def;
    const clean = {
      s: Math.min(3, Math.max(0, Math.floor(Number(obj.s) || 0))),
      c: Math.min(3, Math.max(0, Math.floor(Number(obj.c) || 0)))
    };
    if ('e' in obj || 'd' in obj) saveAfterExportState(clean);
    return clean;
  } catch (e) {
    return def;
  }
}
function saveAfterExportState(st) {
  try {
    localStorage.setItem(AFTER_EXPORT_KEY, JSON.stringify({
      s: Math.min(3, Math.max(0, Math.floor(Number(st.s) || 0))),
      c: Math.min(3, Math.max(0, Math.floor(Number(st.c) || 0)))
    }));
  } catch (e) {}
}
function hideAfterExportCard() {
  activeAfterCardKind = null;
  activeAfterCardMsgKey = '';
  activeAfterCardCounted = false;
  activeAfterCardCopied = false;
  if (!afterExportCard) return;
  afterExportCard.classList.add('hidden');
  afterExportCard.classList.remove('is-coffee');
  if (afterCardMsg) afterCardMsg.textContent = '';
  if (afterCardShareBtn) afterCardShareBtn.classList.add('hidden');
  if (afterCardCoffeeLink) afterCardCoffeeLink.classList.add('hidden');
  if (afterCardNote) {
    afterCardNote.textContent = '';
    afterCardNote.classList.add('hidden');
  }
}
function syncAfterExportCardLang() {
  if (!afterExportCard || afterExportCard.classList.contains('hidden') || !activeAfterCardKind) return;
  if (afterCardMsg && activeAfterCardMsgKey) afterCardMsg.textContent = tr(activeAfterCardMsgKey);
  if (afterCardNote && activeAfterCardCopied) afterCardNote.textContent = tr('shareCopied');
}
function showAfterExportCard(kind) {
  if (!afterExportCard || !afterCardMsg || !afterCardShareBtn || !afterCardCoffeeLink) return;
  activeAfterCardKind = kind;
  activeAfterCardCounted = false;
  activeAfterCardCopied = false;
  if (afterCardNote) {
    afterCardNote.textContent = '';
    afterCardNote.classList.add('hidden');
  }
  if (kind === 'share') {
    activeAfterCardMsgKey = AFTER_SHARE_KEYS[Math.floor(Math.random() * AFTER_SHARE_KEYS.length)];
    afterExportCard.classList.remove('is-coffee');
    afterCardShareBtn.classList.remove('hidden');
    afterCardCoffeeLink.classList.add('hidden');
  } else {
    activeAfterCardMsgKey = 'coffeeAsk';
    afterExportCard.classList.add('is-coffee');
    afterCardShareBtn.classList.add('hidden');
    afterCardCoffeeLink.classList.remove('hidden');
  }
  afterCardMsg.textContent = tr(activeAfterCardMsgKey);
  afterExportCard.classList.remove('hidden');
  try { afterExportCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
}
function recordAfterCardTouch(kind) {
  if (!kind || activeAfterCardCounted) return;
  activeAfterCardCounted = true;
  const st = loadAfterExportState();
  if (kind === 'share') st.s = Math.min(3, st.s + 1);
  else if (kind === 'coffee') st.c = Math.min(3, st.c + 1);
  saveAfterExportState(st);
}
function onExportSaved() {
  if (exportCardHandled || exportHadFaceWarn) return;
  exportCardHandled = true;
  const st = loadAfterExportState();
  afterExportCount += 1;
  if (afterCardShownSession) return;
  const canShare = st.s < 3;
  const canCoffee = afterExportCount >= 3 && st.c < 3;
  let kind = null;
  if (afterExportCount === 1) {
    if (canShare) kind = 'share';
  } else {
    const r = Math.random();
    if (canShare && r < 0.25) kind = 'share';
    else if (canCoffee && r < (canShare ? 0.35 : 0.10)) kind = 'coffee';
  }
  if (kind) {
    afterCardShownSession = true;
    showAfterExportCard(kind);
  }
}
if (afterCardCloseBtn) {
  afterCardCloseBtn.addEventListener('click', () => {
    recordAfterCardTouch(activeAfterCardKind);
    hideAfterExportCard();
  });
}
if (afterCardCoffeeLink) {
  afterCardCoffeeLink.addEventListener('click', () => {
    recordAfterCardTouch('coffee');
    setTimeout(hideAfterExportCard, 0);
  });
}
if (afterCardShareBtn) {
  afterCardShareBtn.addEventListener('click', async () => {
    recordAfterCardTouch('share');
    const msg = tr('shareMsg');
    if (navigator.share) {
      try {
        const shareData = /anonify\.kids/i.test(msg)
          ? { title: 'Anonify', text: msg }
          : { title: 'Anonify', text: msg, url: AFTER_SHARE_URL };
        await navigator.share(shareData);
        hideAfterExportCard();
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(msg);
        copied = true;
      } catch (e) {}
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = msg;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch (e) {}
    }
    if (copied && afterCardNote) {
      activeAfterCardCopied = true;
      afterCardNote.textContent = tr('shareCopied');
      afterCardNote.classList.remove('hidden');
    }
  });
}
downloadLink.addEventListener('click', () => {
  if (!lastResultUrl) return;
  resultSaved = true;
  onExportSaved();
});
function closeResultModalFn() {
  const abierta = !resultBox.classList.contains('hidden');
  closeModalA11y(resultBox);
  const v = $('resultPreview');
  if (v && typeof v.pause === 'function') v.pause();
  syncResultStaleUI();
  if (!abierta || !lastResultUrl || resultSaved) return;
  showStatus(escapeHtml(resultModalTitleText.textContent) + ' <button type="button" id="resultReopenBtn" class="toast-btn">' + escapeHtml(ES_IOS ? tr('saveGallery') : downloadLinkText.textContent) + '</button>');
  $('resultReopenBtn').onclick = (e) => { e.stopPropagation(); showStatus(''); openModalA11y(resultBox, downloadLink); };
}
if (closeResultModal) closeResultModal.onclick = closeResultModalFn;
const AGENTE = navigator.userAgent;
const EN_APP = /Android/.test(AGENTE)
  ? /; wv\)|Instagram|FBAN|FBAV|FB_IAB|Barcelona|musical_ly|Bytedance|Snapchat|Pinterest/.test(AGENTE)
  : /Instagram|FBAN|FBAV|Barcelona|musical_ly|Bytedance|Snapchat|Pinterest/.test(AGENTE) && !navigator.canShare;
if (EN_APP) setTimeout(async () => {
  if (await showChoiceDialog(tr('inappNote'), 'inappStay', 'inappOpen') !== 'ok') return;
  const url = location.href.split('#')[0];
  if (/Android/.test(AGENTE)) location.href = url.replace(/^https?/, 'intent') + '#Intent;scheme=https;action=android.intent.action.VIEW;end';
  else if (/Instagram/.test(AGENTE)) location.href = 'instagram://extbrowser/?url=' + encodeURIComponent(url);
  else location.href = 'x-safari-' + url;
}, 600);
const ES_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
{
  const pon = (el, clave) => { el.setAttribute('data-i18n', clave); el.textContent = tr(clave); };
  const pista = $('saveHint'), btn = $('shareBtn');
  if (ES_IOS) {
    resultBox.classList.add('ios-save');
    btn.classList.remove('share-btn');
    pon(btn.querySelector('span'), 'saveGallery');
  }
  if (ES_IOS || /Android/.test(navigator.userAgent)) {
    pon(pista, EN_APP ? 'inappNote' : ES_IOS ? 'saveGalleryIos' : 'saveGalleryAndroid');
    if (EN_APP) resultBox.classList.add('en-app');
    pista.classList.remove('hidden');
  }
}
function vistaResultado(esFoto) {
  const vieja = $('resultPreview');
  if (vieja) vieja.remove();
  if (!lastResultUrl) return;
  const v = document.createElement(esFoto ? 'img' : 'video');
  v.id = 'resultPreview';
  if (esFoto) { v.alt = ''; v.onclick = () => v.classList.toggle('grande'); }
  else { v.controls = true; v.playsInline = true; v.preload = 'metadata'; }
  v.src = lastResultUrl;
  const card = $('resultCard') || resultBox.querySelector('.modal-card');
  if (!card) return;
  const head = card.querySelector('.modal-head');
  if (head) head.insertAdjacentElement('afterend', v);
  else card.prepend(v);
}

function clearResult() {
  const vieja = $('resultPreview');
  if (vieja) vieja.remove();
  resultSaved = false;
  exportCardHandled = false;
  hideAfterExportCard();
  closeModalA11y(resultBox);
  if (lastResultUrl) { URL.revokeObjectURL(lastResultUrl); lastResultUrl = null; }
  lastResultFile = null;
  lastResultBlob = null;
  lastResultSummary = '';
  lastCommittedBase = '';
  lastResultHistSig = null;
  syncResultStaleUI();
  if (lastOpfsFileName) {
    const oldName = lastOpfsFileName;
    lastOpfsFileName = null;
    deleteOpfsFile(oldName);
  }
}
const opfsLocks = new Map();
function holdOpfsLock(name) {
  if (!name || opfsLocks.has(name) || !navigator.locks || typeof navigator.locks.request !== 'function') return Promise.resolve();
  return new Promise((done) => {
    navigator.locks.request(name, () => new Promise((release) => {
      opfsLocks.set(name, release);
      done();
    })).catch(() => done());
  });
}
function releaseOpfsLock(name) {
  const rel = name && opfsLocks.get(name);
  if (rel) { opfsLocks.delete(name); rel(); }
}
async function cleanupOrphanOpfsFiles(forceAll) {
  try {
    if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') return;
    const dir = await navigator.storage.getDirectory();
    if (typeof dir.entries !== 'function') return;
    const held = new Set();
    if (!forceAll && navigator.locks && typeof navigator.locks.query === 'function') {
      try {
        const info = await navigator.locks.query();
        (info && info.held || []).forEach((lk) => { if (lk && lk.name) held.add(lk.name); });
      } catch (e) {}
    }
    const toRemove = [];
    for await (const [name] of dir.entries()) {
      if (name && name.startsWith('anonify_out_') && name.endsWith('.mp4')) toRemove.push(name);
    }
    for (const name of toRemove) {
      if (forceAll || (name !== lastOpfsFileName && !held.has(name))) {
        try { await dir.removeEntry(name); } catch (e) {}
        if (forceAll) releaseOpfsLock(name);
      }
    }
  } catch (e) {}
}
cleanupOrphanOpfsFiles();
function updateVideoTrackSelectionUI() {
  videoTrackEl.classList.toggle('is-selected', videoLoaded && activeLayerId === null);
}

function updateClearWorkBtn() {
  if (!clearWorkBtn) return;
  const hasWork = videoLoaded || layers.length > 0;
  clearWorkBtn.classList.toggle('hidden', !hasWork);
  clearWorkBtn.disabled = loading || exporting || tracking || !hasWork;
  syncHelpVisibility();
  syncTopbarLayout();
}

function openResetModal() {
  if (loading || exporting || tracking || (!videoLoaded && !layers.length)) return;
  resetVideoOnlyBtn.classList.toggle('hidden', !videoLoaded);
  openModalA11y(resetModal);
}
function closeResetModalFn() {
  closeModalA11y(resetModal);
}

async function clearLoadedVideoUI() {
  cancelPreviewSnippet(false);
  await disposeCurrentVideo();
  videoFile = null;
  duration = 0;
  firstTs = 0;
  frameCount = 0;
  curTime = 0;
  fps = 30;
  stage.classList.add('empty');
  stageWrap.classList.remove('has-video', 'is-portrait-video', 'is-landscape-video');
  stageViewport.classList.add('hidden');
  stageZoomRail.classList.add('hidden');
  if (emptyState) emptyState.classList.remove('hidden');
  resetSimpleFilmstrip();
  renderSimpleUI();
  syncTourStageDemo();
  clearResult();
  buildRuler();
  renderTimeline();
  updateTimeUI();
  renderOverlays();
  updateVideoTrackSelectionUI();
  updateClearWorkBtn();
  setBusyUI(false);
}

function syncActiveLayerControls(busy) {
  const isBusy = (busy !== undefined) ? !!busy : (loading || exporting || tracking);
  const active = getActiveLayer();
  const isVoice = !!(active && active.type === 'voice');
  const soleHere = !!(active && !isVoice && active.keyframes.length <= 1 && findNearKf(active, curTime));
  kfToggleBtn.disabled = isBusy || !active || isVoice || soleHere;
  if (simplifyKfBtn) simplifyKfBtn.disabled = isBusy || !active || isVoice || active.keyframes.length <= 3;
  if (clearKfBtn) clearKfBtn.disabled = isBusy || !active || isVoice || active.keyframes.length <= 1;
  [nudgeLeft, nudgeUp, nudgeDown, nudgeRight, nudgeSizeDown, nudgeSizeUp].forEach(b => { if (b) b.disabled = isBusy || !active || isVoice; });
  [qNudgeLeft, qNudgeUp, qNudgeDown, qNudgeRight, qNudgeSizeDown, qNudgeSizeUp, dupLayerBtn, delLayerBtn].forEach(b => {
    if (b === dupLayerBtn || b === delLayerBtn) b.disabled = isBusy || !active;
    else b.disabled = isBusy || !active || isVoice;
  });
  [animDurSlider, animDurOutSlider, centerXBtn, censorStrength, censorAspect, posXInput, posYInput, posSizeInput, layerStartInput, layerEndInput, layerStartMinus, layerStartPlus, layerEndMinus, layerEndPlus, textInput, fontSelect, textColor, strokeSelect, emojiChar, emojiKeyboardBtn, emojiCatalogBtn, changeImageBtn].forEach(el => { if (el) el.disabled = isBusy || !active; });
  [voiceMode, voiceStyle, voiceStartInput, voiceEndInput, voiceStartMinus, voiceStartPlus, voiceEndMinus, voiceEndPlus].forEach(el => { if (el) el.disabled = isBusy || !isVoice; });
  [voiceStartNow, voiceEndNow, voiceFullBtn].forEach(el => { if (el) el.disabled = isBusy || !isVoice || !videoLoaded; });
  [layerStartNow, layerEndNow].forEach(el => { if (el) el.disabled = isBusy || !active || !videoLoaded; });
  [gapStartInput, gapEndInput, gapStartMinus, gapStartPlus, gapEndMinus, gapEndPlus, gapStartNow, gapEndNow].forEach(el => { if (el) el.disabled = isBusy || !active || isVoice || !videoLoaded || editingHiddenIdx < 0; });
  sizeSlider.disabled = isBusy || !active || isVoice;
  rotSlider.disabled = isBusy || !active || isVoice;
  [nudgeRotLeft, nudgeRotRight, resetRotBtn].forEach(b => { if (b) b.disabled = isBusy || !active || isVoice; });
  trackFaceBtn.disabled = isBusy || !videoLoaded || !active || isVoice;
  updateVisAndSplitControls(isBusy);
  updateLayerOrderButtons(isBusy);
  syncLayerTypeUI(isBusy);
  updateUndoTrackBtn();
}

function setBusyUI(busy) {
  const locked = exporting || tracking;
  if (appShell) appShell.classList.toggle('is-busy-lock', locked);
  if (simpleEmojiRow) simpleEmojiRow.querySelectorAll('button').forEach((b) => { b.disabled = locked || busy; });
  renderBtn.disabled = busy ? true : !videoLoaded;
  if (simpleExportBtn) simpleExportBtn.disabled = busy ? true : !videoLoaded;
  if (modeToggleBtn) modeToggleBtn.disabled = locked;
  if (simplePlayBtn) simplePlayBtn.disabled = busy || !videoLoaded;
  if (simpleMuteBtn) simpleMuteBtn.disabled = busy || !videoLoaded;
  if (simpleScanBtn) simpleScanBtn.disabled = busy || !videoLoaded;
  if (simpleRescanBtn) simpleRescanBtn.disabled = busy || !videoLoaded;
  if (simpleToggleAllBtn) simpleToggleAllBtn.disabled = busy || !videoLoaded || !people.length;
  if (simpleToProBtn) simpleToProBtn.disabled = locked;
  if (simpleEmptyProBtn) simpleEmptyProBtn.disabled = locked;
  videoBtn.classList.toggle('disabled', busy ? true : !envOk);
  videoInput.disabled = busy ? true : !envOk;
  [addCensorBtn, addEmojiBtn, addTextBtn, addImageBtn, saveProjBtn, addLayerToggle, panelMaxBtn, settingsBtn, topLangSelect, draftRestoreBtn, draftDiscardBtn].forEach(b => { if (b) b.disabled = busy; });
  const canVoice = !busy && videoLoaded && !isPhotoMode() && !!(videoTrackMeta && videoTrackMeta.hasAudio);
  if (addVoiceBtn) addVoiceBtn.disabled = !canVoice;
  document.querySelectorAll('[data-add="addVoiceBtn"]').forEach(b => { b.disabled = !canVoice; });
  if (exportCoverVoiceBtn) exportCoverVoiceBtn.disabled = !canVoice;
  coverAllBtn.disabled = busy || !videoLoaded;
  precacheFaceBtn.disabled = busy || faceModelState === 'downloading';
  airplaneModalFaceBtn.disabled = busy || faceModelState === 'downloading';
  if (busy) {
    hideMuteTip();
    closeHoldMenu();
    setLayerMenu(false);
    closeResetModalFn();
    closeExportAudioModalFn();
    closePhotoExportModalFn();
    closeResultModalFn();
    if (tourActive) closeTour(false);
    if (locked) {
      closeSettingsModalFn();
      closeProjectsModal();
      closeNewEmojiModal();
    }
  }
  playBtn.disabled = busy || !videoLoaded;
  $('b01').disabled = busy || !videoLoaded;
  $('f01').disabled = busy || !videoLoaded;
  muteBtn.disabled = busy || !videoLoaded;
  togglePathBtn.disabled = busy;
  trackDetail.disabled = busy;
  reviewBtn.disabled = busy || !videoLoaded;
  syncActiveLayerControls(busy);
  updateClearWorkBtn();
  updateVideoTrackSelectionUI();
  updateKfNavButtons();
  updateHistoryButtons();
  applyStageTransform();
}
function updateUndoTrackBtn() {
  const l = getActiveLayer();
  const hasUndo = !!(l && l.prevKeyframes && l.prevKeyframes.length);
  undoTrackBtn.classList.toggle('hidden', !hasUndo);
  undoTrackBtn.disabled = !hasUndo || loading || exporting || tracking;
}

async function disposeCurrentVideo() {
  giroMedia = null;
  pendingCustomExportBase = '';
  cancelPreviewSnippet(false);
  pause();
  dropDetail();
  fwClose();
  clearPeople();
  clearFrameCache();
  clearReview();
  videoLoaded = false;
  mediaMode = 'none';
  photoHasAlpha = false;
  sourceMetaReport = null;
  if (resultMetaBox) resultMetaBox.classList.add('hidden');
  if (photoCanvas) { photoCanvas.width = 0; photoCanvas.height = 0; photoCanvas = null; }
  if (appShell) appShell.classList.remove('mode-photo');
  hasCleanFrame = false;
  cleanFrameRev = 0;
  previewPaintedRev = -1;
  stageDisplayW = 0;
  stageDisplayH = 0;
  stageWrap.classList.remove('is-portrait-video', 'is-landscape-video');
  resetStageZoom();
  closeSample(nextFrame);
  nextFrame = null;
  sampleSink = null;
  audioSink = null;
  isHiResActive = false; hiResToken++;
  if (hiResTimer) { clearTimeout(hiResTimer); hiResTimer = null; }
  if (audioEl) { try { audioEl.pause(); } catch (e) {} audioEl.removeAttribute('src'); audioEl = null; }
  if (audioElUrl) { URL.revokeObjectURL(audioElUrl); audioElUrl = null; }
  audioMode = 'none';
  audioRoto = false;
  waveformToken++;
  clearAudioWaveform();
  videoTrackMeta = null;
  renderVideoTrackLabel();
  if (input) { try { input.dispose(); } catch (e) {} input = null; }
  vTrack = null;
  muteTipShownForVideo = false;
  updateMuteHintUI();
}

async function loadVideo(file) {
  const abreT0 = performance.now();
  demoSobreLaImagen(false);
  demoCapasSobreLaFoto(false);
  if (loading || exporting || tracking) return;
  if (tourActive) closeTour(false);
  loading = true;
  setBusyUI(true);
  showStatus('');
  clearResult();
  try {
    await disposeCurrentVideo();
    videoFile = file;
    muted = true;
    updateMuteUI();
    setProgress(tr('openVideoLocal'), 3);

    try { await mbReady; } catch (e) { throw new Error(tr('bannerNoMediabunny')); }
    input = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });
    try {
      const rawTags = await input.getMetadataTags().catch(() => null);
      sourceMetaReport = window.TapaMeta ? await window.TapaMeta.inspectVideoFile(file, rawTags) : null;
    } catch (e) { sourceMetaReport = null; }
    setProgress(tr('openReadContainer'), 8);
    vTrack = await input.getPrimaryVideoTrack();
    if (!vTrack) throw new Error(tr('errNoVideoTrack'));

    setProgress(tr('openCheckCodec'), 16);
    const codec = await vTrack.getCodec();
    if (!(await vTrack.canDecode())) {
      const hint = codec === 'hevc' ? ' ' + tr('errHevcHint') : '';
      throw new Error(tr('errCannotDecode', { codec: or(codec, tr('unknownCodec')) }) + hint);
    }

    setProgress(tr('openReadDims'), 26);
    dispW = await vTrack.getDisplayWidth();
    dispH = await vTrack.getDisplayHeight();
    const rotation = await vTrack.getRotation();

    setProgress(tr('openCalcDur'), 36);
    firstTs = Math.max(0, await vTrack.getFirstTimestamp());
    duration = await vTrack.computeDuration();
    if (!(duration > 0)) duration = await input.computeDuration();
    if (!(duration > 0)) throw new Error(tr('errNoDuration'));

    setProgress(tr('openAnalyzeFrames'), 48);
    try {
      const stats = await vTrack.computePacketStats(100);
      frameCount = 0;
      fps = or(stats.averagePacketRate, 30);
    } catch (e) {
      frameCount = 0; fps = 30;
    }
    if (!frameCount) frameCount = Math.round(duration * fps);

    setProgress(tr('openPrepAudio'), 60);
    const aTrack = await input.getPrimaryAudioTrack();
    if (aTrack) {
      let decodable = false;
      try { decodable = await aTrack.canDecode(); } catch (e) {}
      const hasAC = window.AudioContext ? window.AudioContext : window.webkitAudioContext;
      if (decodable && hasAC && !(await audioSeLee(aTrack))) {
        audioRoto = true;
        decodable = false;
      }
      if (decodable && hasAC) {
        audioSink = new MB.AudioBufferSink(aTrack);
        audioMode = 'webaudio';
      } else {
        audioElUrl = URL.createObjectURL(file);
        audioEl = new Audio();
        audioEl.preload = 'auto';
        audioEl.setAttribute('playsinline', '');
        audioEl.src = audioElUrl;
        audioEl.muted = muted;
        audioMode = 'element';
      }
    }

    setProgress(tr('openBuildPreview'), 74);
    const isSmallScreen = Math.min(window.innerWidth || 800, window.innerHeight || 800) < 640;
    const maxSide = isSmallScreen ? (measuredSlow ? 480 : 640) : Math.min(1080, Math.round(900 * Math.min(2, or(window.devicePixelRatio, 1)) / 1.4));
    const scale = Math.min(1, maxSide / Math.max(dispW, dispH));
    const pw = even(dispW * scale), ph = even(dispH * scale);
    previewBaseW = pw;
    previewBaseH = ph;
    const zoomMaxSide = measuredSlow
      ? 800
      : ((isSmallScreen || IS_IOS) ? Math.min(1024, Math.max(dispW, dispH)) : Math.min(1440, Math.max(dispW, dispH)));
    const zScale = Math.min(1, zoomMaxSide / Math.max(dispW, dispH));
    zoomResW = even(dispW * zScale);
    zoomResH = even(dispH * zScale);
    isHiResActive = false;
    cleanFrameRev = 0;
    previewPaintedRev = -1;
    preview.width = pw;
    preview.height = ph;
    cleanFrameCanvas.width = pw;
    cleanFrameCanvas.height = ph;
    cleanCtx.fillStyle = '#000';
    cleanCtx.fillRect(0, 0, pw, ph);
    pctx.fillStyle = '#000';
    pctx.fillRect(0, 0, pw, ph);
    modoDeco = 'prefer-hardware';
    navLento = false;
    if (ENGINE2) await fwOpen(file);
    sampleSink = createSampleSink('prefer-hardware');

    setProgress(tr('openFirstFrame'), 88);
    // Si el detector se está preparando, se le espera: si no, falsearía la medida del lector
    if (facesWorkerPrep) await Promise.race([facesWorkerPrep, sleep(6000)]);
    const openT0 = performance.now();
    let first = null;
    try { first = await sampleSink.getSample(firstTs); } catch (e) { console.warn('first sample', e); }
    if (!first) {
      let it0 = null;
      try {
        it0 = sampleSink.samples(0);
        const r0 = await it0.next();
        if (r0 && !r0.done && r0.value) first = r0.value;
      } catch (e) { console.warn('first sample fallback', e); }
      finally { if (it0 && it0.return) { try { await it0.return(); } catch (e) {} } }
    }
    if (!first && engineOn) {
      fwClose();
      sampleSink = createSampleSink('prefer-hardware');
      try { first = await sampleSink.getSample(firstTs); } catch (e) { console.warn('first sample local', e); }
      if (!first) {
        let it1 = null;
        try {
          it1 = sampleSink.samples(0);
          const r1 = await it1.next();
          if (r1 && !r1.done && r1.value) first = r1.value;
        } catch (e) { console.warn('first sample local fallback', e); }
        finally { if (it1 && it1.return) { try { await it1.return(); } catch (e) {} } }
      }
    }
    if (!first && vTrack) {
      for (const hwMode of ['no-preference', 'prefer-software']) {
        sampleSink = createSampleSink(hwMode);
        try { first = await sampleSink.getSample(firstTs); } catch (e) {}
        if (first) break;
      }
    }
    curTime = firstTs;
    mediaMode = 'video';
    if (appShell) appShell.classList.remove('mode-photo');
    videoLoaded = true;
    if (first) {
      drawSample(first, false, previewBaseW, previewBaseH);
      perfMetrics.firstFrameMs = performance.now() - openT0;
      // 9.4: Medir capacidad real con los primeros fotogramas del vídeo
      let avgMs = perfMetrics.firstFrameMs;
      if (duration > 0.25 && sampleSink) {
        const probeTs = [firstTs + Math.min(0.12, duration * 0.2), firstTs + Math.min(0.24, duration * 0.4)];
        const probeTimes = [];
        for (const pt of probeTs) {
          const pt0 = performance.now();
          try {
            const ps = await sampleSink.getSample(pt);
            if (ps) {
              closeSample(ps);
              probeTimes.push(performance.now() - pt0);
            }
          } catch (e) { break; }
        }
        if (probeTimes.length) {
          avgMs = probeTimes.reduce((a, b) => a + b, 0) / probeTimes.length;
        }
      }
      setMeasuredSlow(avgMs > 45 || perfMetrics.firstFrameMs > 320);
      if (measuredSlow) {
        // El tamaño se eligió antes de saber que el móvil es lento
        if (isSmallScreen && Math.max(previewBaseW, previewBaseH) > 480) {
          const r = 480 / Math.max(dispW, dispH);
          previewBaseW = even(dispW * r);
          previewBaseH = even(dispH * r);
        }
        await eligeDeco(codec);
      }
    }
    stage.classList.remove('empty');
    stageWrap.classList.add('has-video');
    stageWrap.classList.toggle('is-portrait-video', dispH > dispW);
    stageWrap.classList.toggle('is-landscape-video', dispW > dispH);
    stageViewport.classList.remove('hidden');
    stageZoomRail.classList.remove('hidden');
    if (emptyState) emptyState.classList.add('hidden');
    resetStageZoom();
    requestAnimationFrame(() => { applyStageTransform(); renderOverlays(); muestraPistaActiva(); });

    layers.forEach(l => {
      if (l.end > duration || l.untouchedEnd) l.end = duration;
      l.start = Math.min(l.start, Math.max(0, duration - 0.2));
    });
    const actAfterLoad = getActiveLayer();
    if (actAfterLoad) syncLayerTimeInputs(actAfterLoad);

    const codecMap = { avc: 'H.264', hevc: 'HEVC', vp9: 'VP9', vp8: 'VP8', av1: 'AV1' };
    const codecName = or(codecMap[codec], or(codec, '?'));
    videoTrackMeta = { dispW: dispW, dispH: dispH, codecName: codecName, fps: fps, rotation: rotation, hasAudio: !!aTrack, audioDecodable: audioMode === 'webaudio', fileName: file.name };
    renderVideoTrackLabel();
    updateVideoTrackSelectionUI();
    updateClearWorkBtn();
    apunta('video: ' + dispW + 'x' + dispH + ' ' + codecName + ' ' + fps.toFixed(1) + ' fps, ' + duration.toFixed(1) + ' s, audio ' + audioMode + ', motor ' + (engineOn ? 2 : 1) + ', primer fotograma ' + (perfMetrics.firstFrameMs || 0).toFixed(0) + ' ms, vista ' + previewBaseW + 'x' + previewBaseH + ', abierto en ' + ((performance.now() - abreT0) / 1000).toFixed(1) + ' s');
    const myWfToken = ++waveformToken;
    if (aTrack) setTimeout(() => generateAudioWaveform(aTrack, myWfToken), 60);

    buildRuler();
    syncPositionsFromTime();
    renderTimeline();
    updateMuteHintUI();
    updateTimeUI();
    resetSimpleFilmstrip();
    if (first && hasCleanFrame) {
      for (let si = 0; si < FILMSTRIP_SLOTS; si++) paintSimpleFilmstripSlot(si, cleanFrameCanvas);
      filmstripFilled = new Array(FILMSTRIP_SLOTS).fill(false);
    }
    videoTrackEl.style.minHeight = '44px';
    setTimeout(llenaTira, measuredSlow ? 2500 : 700);
    renderSimpleUI();
    setProgress(tr('videoReady'), 100);
    setTimeout(() => { if (!exporting && !loading && !tracking) hideProgress(); }, 500);
    if (uiMode === 'simple') {
      const tapa = layers.some((l) => l.type !== 'voice' && l.type !== 'text');
      setTimeout(() => {
        if (videoLoaded && uiMode === 'simple' && !loading && !tracking && !exporting && !people.length) {
          if (tapa) findPeople({});
          else autoScan();
        }
      }, 220);
    }
  } catch (err) {
    console.error(err);
    hideProgress();
    videoLoaded = false;
    hasCleanFrame = false;
    videoTrackMeta = null;
    clearAudioWaveform();
    renderVideoTrackLabel();
    stage.classList.add('empty');
    stageWrap.classList.remove('has-video', 'is-portrait-video', 'is-landscape-video');
    stageViewport.classList.add('hidden');
    stageZoomRail.classList.add('hidden');
    if (emptyState) emptyState.classList.remove('hidden');
    showStatus(escapeHtml(tr('openVideoErr', { msg: err && err.message ? err.message : String(err) })), 'err');
  } finally {
    loading = false;
    setBusyUI(false);
  }
}

function clearLayersForReplace() {
  const oldLayers = layers.slice();
  const mediaToFree = new Set();
  oldLayers.forEach((l) => {
    if (l.el) l.el.remove();
    if (l.type === 'image' && l.media) mediaToFree.add(l.media);
  });
  historyStack.forEach((s) => s.layers.forEach((l) => {
    if (l.type === 'image' && l.media) mediaToFree.add(l.media);
  }));
  layers = [];
  activeLayerId = null;
  historyStack = [];
  historyIdx = -1;
  mediaToFree.forEach((m) => releaseMedia(m));
  clearPeople();
  selectLayer(null);
  syncSegmentedControls();
  hideDraftBanner();
  clearAutoDraft();
  renderTimeline();
  renderOverlays();
  updateClearWorkBtn();
  pushHistory();
}

async function loadPhoto(file) {
  demoSobreLaImagen(false);
  demoCapasSobreLaFoto(false);
  if (loading || exporting || tracking) return;
  if (tourActive) closeTour(false);
  loading = true;
  setBusyUI(true);
  showStatus('');
  clearResult();
  let tempUrl = null;
  let decoded = null;
  try {
    await disposeCurrentVideo();
    videoFile = file;
    muted = true;
    updateMuteUI();
    setProgress(tr('decodingImage', { name: file.name || '' }), 15);
    try {
      sourceMetaReport = window.TapaMeta ? await window.TapaMeta.inspectPhotoFile(file) : null;
    } catch (e) { sourceMetaReport = null; }
    tempUrl = URL.createObjectURL(file);
    decoded = await loadStaticImage(file, tempUrl);
    const natW = decoded.width || 0;
    const natH = decoded.height || 0;
    if (!(natW > 0 && natH > 0)) throw new Error(tr('errReadImage'));
    let fitScale = Math.min(1, MAX_PHOTO_SIDE / Math.max(natW, natH));
    if (natW * fitScale * natH * fitScale > MAX_PHOTO_PIXELS) {
      fitScale = Math.min(fitScale, Math.sqrt(MAX_PHOTO_PIXELS / (natW * natH)));
    }
    const outW = Math.max(2, Math.round(natW * fitScale));
    const outH = Math.max(2, Math.round(natH * fitScale));
    photoCanvas = document.createElement('canvas');
    photoCanvas.width = outW;
    photoCanvas.height = outH;
    const phCtx = photoCanvas.getContext('2d');
    phCtx.clearRect(0, 0, outW, outH);
    phCtx.drawImage(decoded.source, 0, 0, outW, outH);
    if (decoded.source && typeof decoded.source.close === 'function') {
      try { decoded.source.close(); } catch (e) {}
    }
    decoded = null;
    if (tempUrl) { URL.revokeObjectURL(tempUrl); tempUrl = null; }
    photoHasAlpha = /^image\/(jpe?g|hei[cf])$/i.test(file.type || '') ? false : detectCanvasAlpha(photoCanvas);
    setProgress(tr('openBuildPreview'), 72);
    mediaMode = 'photo';
    dispW = outW;
    dispH = outH;
    firstTs = 0;
    duration = 1;
    curTime = 0;
    fps = 30;
    frameCount = 1;
    const isSmallScreen = Math.min(window.innerWidth || 800, window.innerHeight || 800) < 640;
    const maxPrev = isSmallScreen ? 900 : 1280;
    const pScale = Math.min(1, maxPrev / Math.max(outW, outH));
    const pw = Math.max(2, Math.round(outW * pScale));
    const ph = Math.max(2, Math.round(outH * pScale));
    previewBaseW = pw;
    previewBaseH = ph;
    zoomResW = outW;
    zoomResH = outH;
    preview.width = pw;
    preview.height = ph;
    cleanFrameCanvas.width = pw;
    cleanFrameCanvas.height = ph;
    cleanCtx.fillStyle = '#0f172a';
    cleanCtx.fillRect(0, 0, pw, ph);
    cleanCtx.drawImage(photoCanvas, 0, 0, pw, ph);
    hasCleanFrame = true;
    cleanFrameRev++;
    previewPaintedRev = -1;
    videoLoaded = true;
    if (appShell) appShell.classList.add('mode-photo');
    stage.classList.remove('empty');
    stageWrap.classList.add('has-video');
    stageWrap.classList.toggle('is-portrait-video', outH > outW);
    stageWrap.classList.toggle('is-landscape-video', outW > outH);
    stageViewport.classList.remove('hidden');
    stageZoomRail.classList.remove('hidden');
    if (emptyState) emptyState.classList.add('hidden');
    resetStageZoom();
    layers.forEach((l) => {
      if (l.type === 'voice') return;
      l.start = 0;
      l.end = 1;
      l.untouchedEnd = true;
      if (l.keyframes && l.keyframes.length > 1) l.keyframes = [l.keyframes[0]];
      if (l.keyframes && l.keyframes[0]) l.keyframes[0].time = 0;
      l.hiddenRanges = null;
      l.lostRanges = null;
    });
    if (activeInspTab === 'points' || activeInspTab === 'anim') setInspectorTab(null);
    videoTrackMeta = { dispW: outW, dispH: outH, codecName: photoHasAlpha ? 'PNG' : 'JPG', fps: 0, rotation: 0, hasAudio: false, audioDecodable: false, fileName: file.name, isPhoto: true, hasAlpha: photoHasAlpha };
    renderVideoTrackLabel();
    updateVideoTrackSelectionUI();
    updateClearWorkBtn();
    repaintPreview(true);
    requestAnimationFrame(() => { applyStageTransform(); renderOverlays(); muestraPistaActiva(); });
    syncPositionsFromTime();
    renderTimeline();
    updateMuteHintUI();
    updateTimeUI();
    resetSimpleFilmstrip();
    renderSimpleUI();
    setProgress(tr('photoReady'), 100);
    setTimeout(() => { if (!exporting && !loading && !tracking) hideProgress(); }, 450);
    if (uiMode === 'simple') {
      const tapa = layers.some((l) => l.type !== 'voice' && l.type !== 'text');
      setTimeout(() => {
        if (videoLoaded && isPhotoMode() && uiMode === 'simple' && !loading && !tracking && !exporting && !people.length) {
          if (tapa) findPeople({});
          else autoScan();
        }
      }, 180);
    }
  } catch (err) {
    console.error(err);
    if (decoded && decoded.source && typeof decoded.source.close === 'function') { try { decoded.source.close(); } catch (e) {} }
    if (tempUrl) URL.revokeObjectURL(tempUrl);
    if (photoCanvas) { photoCanvas.width = 0; photoCanvas.height = 0; photoCanvas = null; }
    mediaMode = 'none';
    photoHasAlpha = false;
    videoLoaded = false;
    hasCleanFrame = false;
    videoTrackMeta = null;
    if (appShell) appShell.classList.remove('mode-photo');
    stage.classList.add('empty');
    stageWrap.classList.remove('has-video', 'is-portrait-video', 'is-landscape-video');
    stageViewport.classList.add('hidden');
    stageZoomRail.classList.add('hidden');
    if (emptyState) emptyState.classList.remove('hidden');
    hideProgress();
    showStatus(escapeHtml(tr('errOpenPhoto', { msg: err && err.message ? err.message : String(err) })), 'err');
  } finally {
    loading = false;
    setBusyUI(false);
  }
}

let replaceConfirmedForPicker = false;
videoBtn.addEventListener('click', (e) => {
  if (!videoLoaded || !envOk || loading || exporting || tracking) return;
  e.preventDefault();
  showConfirmDialog(tr('replaceWorkConfirm'), 'ok', () => {
    replaceConfirmedForPicker = true;
    videoInput.click();
  });
});
videoInput.addEventListener('cancel', () => { replaceConfirmedForPicker = false; });
window.addEventListener('focus', () => {
  if (replaceConfirmedForPicker) setTimeout(() => { replaceConfirmedForPicker = false; }, 400);
});
async function motivoNoAbre(file) {
  if (isImageFile(file)) {
    const url = URL.createObjectURL(file);
    try {
      const d = await loadStaticImage(file, url);
      if (d.source && d.source.close) d.source.close();
      return '';
    } catch (e) { return tr('errOpenPhoto', { msg: tr('errReadImage') }); }
    finally { URL.revokeObjectURL(url); }
  }
  if (photoOnly) return tr('bannerNoWebCodecs');
  let i = null;
  try {
    await mbReady;
    i = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });
    const v = await i.getPrimaryVideoTrack();
    if (!v) return tr('openVideoErr', { msg: tr('errNoVideoTrack') });
    if (!(await v.canDecode())) return tr('openVideoErr', { msg: tr('errCannotDecode', { codec: or(await v.getCodec(), tr('unknownCodec')) }) });
    return '';
  } catch (e) { return tr('openVideoErr', { msg: e && e.message ? e.message : String(e) }); }
  finally { if (i) { try { i.dispose(); } catch (e) {} } }
}
async function recibeArchivo(file, confirmado) {
  if (!file || !envOk || loading || exporting || tracking) return;
  if (videoLoaded) {
    if (!confirmado && !(await showConfirmDialog(tr('replaceWorkConfirm')))) return;
    const motivo = await motivoNoAbre(file);
    if (motivo) { showStatus(escapeHtml(motivo), 'err'); return; }
    if (loading || exporting || tracking) return;
    clearLayersForReplace();
  }
  if (isImageFile(file)) await loadPhoto(file);
  else if (photoOnly) showStatus(escapeHtml(tr('bannerNoWebCodecs')), 'err');
  else await loadVideo(file);
}
videoInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  videoInput.value = '';
  const alreadyConfirmed = replaceConfirmedForPicker;
  replaceConfirmedForPicker = false;
  await recibeArchivo(file, alreadyConfirmed);
});
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
});
window.addEventListener('drop', (e) => {
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (!f) return;
  e.preventDefault();
  if (isImageFile(f) || /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name)) recibeArchivo(f, false);
});

/* ---------- Panel de medición (?medir=1) ---------- */
const perfMetrics = {
  motor: ENGINE2 ? '2' : '1',
  firstFrameMs: null,
  playFrames: 0,
  playDropped: 0,
  playStartMs: 0,
  playFps: null,
  seekSamples: [],
  detectMsTotal: 0,
  detectFrames: 0,
  detecciones: 0,
  maxBlockMs: 0,
  exportFps: null,
  lastExportMs: null,
  lastExportFrames: null,
  exportTiming: null,
  facesWorkerUsed: false,
  exportWorkerUsed: false
};
function percentile(arr, p) {
  if (!arr.length) return null;
  const s = arr.slice().sort((a, b) => a - b);
  return +s[clamp(Math.ceil((p / 100) * s.length) - 1, 0, s.length - 1)].toFixed(1);
}
function getMetricsSummary() {
  const seekP50 = percentile(perfMetrics.seekSamples, 50);
  const seekP95 = percentile(perfMetrics.seekSamples, 95);
  const detAvg = perfMetrics.detectFrames > 0 ? +(perfMetrics.detectMsTotal / perfMetrics.detectFrames).toFixed(1) : null;
  return {
    motor: engineOn ? 'motor2 (workers)' : (ENGINE2 ? 'motor1 (respaldo)' : 'motor1 (?motor=1)'),
    facesWorker: perfMetrics.facesWorkerUsed,
    exportWorker: perfMetrics.exportWorkerUsed,
    firstFrameMs: perfMetrics.firstFrameMs !== null ? +perfMetrics.firstFrameMs.toFixed(1) : null,
    playFps: perfMetrics.playFps !== null ? +perfMetrics.playFps.toFixed(1) : null,
    playDropped: perfMetrics.playDropped,
    seekP50Ms: seekP50,
    seekP95Ms: seekP95,
    detectMsPerFrame: detAvg,
    detectFrames: perfMetrics.detectFrames,
    maxBlockMs: +perfMetrics.maxBlockMs.toFixed(1),
    voiceRanges: voiceRanges,
    exportFps: perfMetrics.exportFps !== null ? +perfMetrics.exportFps.toFixed(1) : null,
    exportTiming: perfMetrics.exportTiming
  };
}
window.__TAPA_METRICS__ = getMetricsSummary;
let measureUiTimer = null;
function updateMeasureBox() {
  if (!MEASURE || !measureBox || !measureText) return;
  const m = getMetricsSummary();
  const fmt = (v, unit) => (v === null || v === undefined ? '—' : v + (unit || ''));
  const lines = [
    'motor: ' + m.motor,
    '1er fotograma: ' + fmt(m.firstFrameMs, ' ms'),
    'play: ' + fmt(m.playFps, ' fps') + ' (perdidos ' + m.playDropped + ')',
    'buscar p50/p95: ' + fmt(m.seekP50Ms, ' ms') + ' / ' + fmt(m.seekP95Ms, ' ms'),
    'detectar/frame: ' + fmt(m.detectMsPerFrame, ' ms') + ' (' + m.detectFrames + ')',
    'bloqueo máx: ' + fmt(m.maxBlockMs, ' ms'),
    'exportar: ' + fmt(m.exportFps, ' fps')
  ];
  if (m.exportTiming) {
    const et = m.exportTiming;
    lines.push('fases export: draw ' + et.drawMs + ' / capas ' + et.layersMs + ' / miniatura ' + et.thumbMs + ' / total ' + et.totalMs + ' ms');
  }
  measureText.textContent = lines.join('\n');
}
if (MEASURE && measureBox) {
  updateMeasureBox();
  measureUiTimer = setInterval(updateMeasureBox, 500);
  if (closeMeasureBtn) closeMeasureBtn.onclick = () => {
    measureBox.classList.add('hidden');
    if (measureUiTimer) { clearInterval(measureUiTimer); measureUiTimer = null; }
  };
  if (copyMeasureBtn) copyMeasureBtn.onclick = async () => {
    updateMeasureBox();
    try {
      await navigator.clipboard.writeText(measureText.textContent);
      showStatus(tr('metricsCopied'), 'ok');
    } catch (e) {
      showStatus(escapeHtml(measureText.textContent));
    }
  };
}
if (MEASURE) {
  if (typeof PerformanceObserver === 'function') {
    try {
      const po = new PerformanceObserver((list) => {
        list.getEntries().forEach((en) => {
          if (en.duration > perfMetrics.maxBlockMs) perfMetrics.maxBlockMs = en.duration;
        });
      });
      po.observe({ entryTypes: ['longtask'] });
    } catch (e) {}
  }
  let lastRafAt = performance.now();
  const rafWatch = (now) => {
    const gap = now - lastRafAt;
    lastRafAt = now;
    if (!document.hidden && gap > 50 && gap > perfMetrics.maxBlockMs) perfMetrics.maxBlockMs = gap;
    requestAnimationFrame(rafWatch);
  };
  requestAnimationFrame(rafWatch);
}

/* ---------- Zoom nítido en pausa (#stageDetail) ---------- */
let detail = null;
let detailTimer = null;
let detailSeq = 0;
function dropDetail() {
  detailSeq++;
  clearTimeout(detailTimer);
  detailTimer = null;
  if (detail) {
    try {
      if (detail.bmp && typeof detail.bmp.close === 'function') detail.bmp.close();
      else if (detail.bmp && 'width' in detail.bmp) { detail.bmp.width = 0; detail.bmp.height = 0; }
    } catch (e) {}
    detail = null;
  }
  if (stageDetail) stageDetail.classList.add('hidden');
}
function paintDetail() {
  if (!detail || !detailCtx || !stageDetail) return;
  const cw = stageDetail.width, ch = stageDetail.height;
  const W = cw / detail.w, H = ch / detail.h;
  detailCtx.setTransform(1, 0, 0, 1, 0, 0);
  detailCtx.globalAlpha = 1;
  detailCtx.drawImage(detail.bmp, 0, 0, cw, ch);
  detailCtx.translate(-detail.x * W, -detail.y * H);
  drawLayers(detailCtx, W, H, curTime, layers, { only: 'censor', live: draggingLayer, clean: cleanFrameCanvas, cleanOnly: true, frameDur: 1 / (fps || 30) });
  detailCtx.setTransform(1, 0, 0, 1, 0, 0);
}
function requestDetail() {
  dropDetail();
  const usePhoto = isPhotoMode() && !!photoCanvas;
  if ((!usePhoto && (!engineOn || !sampleSink || !sampleSink.getCrop)) || !videoLoaded || stageZoom <= 1 || playing || activeScrubbing || exporting || tracking || !stageDetail) return;
  const seq = detailSeq;
  detailTimer = setTimeout(async () => {
    const vw = stageViewport.clientWidth, vh = stageViewport.clientHeight;
    if (!(stageDisplayW > 0) || !(stageDisplayH > 0) || !(dispW > 0) || !(dispH > 0)) return;
    const left = clamp(stageDisplayW / 2 - vw / 2 - stagePanX * stageBaseW, 0, stageDisplayW);
    const top = clamp(stageDisplayH / 2 - vh / 2 - stagePanY * stageBaseH, 0, stageDisplayH);
    const x = left / stageDisplayW, y = top / stageDisplayH;
    const w = Math.min(vw, stageDisplayW - left) / stageDisplayW;
    const h = Math.min(vh, stageDisplayH - top) / stageDisplayH;
    if (!(w > 0) || !(h > 0)) return;
    const cLeft = clamp(Math.floor(x * dispW), 0, Math.max(0, dispW - 1));
    const cTop = clamp(Math.floor(y * dispH), 0, Math.max(0, dispH - 1));
    const cWidth = clamp(Math.ceil((x + w) * dispW) - cLeft, 1, Math.max(1, dispW - cLeft));
    const cHeight = clamp(Math.ceil((y + h) * dispH) - cTop, 1, Math.max(1, dispH - cTop));
    const ax = cLeft / dispW, ay = cTop / dispH, aw = cWidth / dispW, ah = cHeight / dispH;
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    const pw = Math.max(2, Math.round(aw * stageDisplayW * dpr));
    const ph = Math.max(2, Math.round(ah * stageDisplayH * dpr));
    try {
      let bmp = null;
      if (usePhoto) {
        const cropC = document.createElement('canvas');
        cropC.width = pw;
        cropC.height = ph;
        const cctx = cropC.getContext('2d');
        cctx.fillStyle = '#0f172a';
        cctx.fillRect(0, 0, pw, ph);
        cctx.drawImage(photoCanvas, cLeft, cTop, cWidth, cHeight, 0, 0, pw, ph);
        bmp = cropC;
      } else {
        const crop = { left: cLeft, top: cTop, width: cWidth, height: cHeight, fullW: dispW, fullH: dispH };
        bmp = await sampleSink.getCrop(Math.max(firstTs, curTime), crop, pw, ph);
      }
      if (!bmp) return;
      if (seq !== detailSeq || playing || !videoLoaded || exporting || tracking) {
        if (typeof bmp.close === 'function') bmp.close();
        else { bmp.width = 0; bmp.height = 0; }
        return;
      }
      detail = { bmp: bmp, x: ax, y: ay, w: aw, h: ah };
      stageDetail.width = pw;
      stageDetail.height = ph;
      Object.assign(stageDetail.style, { left: ax * 100 + '%', top: ay * 100 + '%', width: aw * 100 + '%', height: ah * 100 + '%' });
      paintDetail();
      stageDetail.classList.remove('hidden');
    } catch (e) { console.warn('detalle', e); }
  }, usePhoto ? 80 : 140);
}

/* ---------- Escala de gráficos al exportar ---------- */
function graphicScaleFor(l, outW) {
  const c = generateLayerCanvas(l, 1);
  const biggest = Math.max(l.pos.size, ...l.keyframes.map((k) => k.size));
  return clamp((biggest * outW) / Math.max(1, c.width), 1, 4096 / Math.max(1, c.width, c.height));
}
async function cloneToBitmap(src) {
  if (!src) return null;
  if (typeof createImageBitmap === 'function') {
    return await createImageBitmap(src);
  }
  const c = makeCanvas(src.width || src.naturalWidth || 1, src.height || src.naturalHeight || 1);
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}
async function buildExportLayers(outW, forWorker) {
  const MAX_REVEAL_BYTES = 64 * 1024 * 1024;
  const jobs = [];
  const revealItems = [];
  let totalRevealBytes = 0;

  for (const l of layers) {
    if (l.off) continue;
    if (l.type === 'voice') {
      if (exportSinVoz) continue;
      jobs.push({
        id: l.id,
        type: 'voice',
        start: l.start,
        end: l.end,
        off: false,
        voiceMode: VoiceFx ? VoiceFx.normalizeVoiceMode(l.voiceMode) : 'mute',
        voiceStyle: VoiceFx ? VoiceFx.normalizeVoiceStyle(l.voiceStyle) : 'medium',
        voiceSeed: VoiceFx ? VoiceFx.normalizeVoiceSeed(l.voiceSeed) : 133742,
        keyframes: []
      });
      continue;
    }
    const base = {
      id: l.id,
      type: l.type,
      censorMode: l.censorMode,
      censorShape: l.censorShape,
      censorStrength: l.censorStrength,
      censorAspect: l.censorAspect,
      start: l.start,
      end: l.end,
      pos: { x: l.pos.x, y: l.pos.y, size: l.pos.size, rot: normDeg(l.pos.rot || 0) },
      animIn: normalizeAnimList(l.animIn, l.type === 'text', false),
      animOut: normalizeAnimList(l.animOut, l.type === 'text', true),
      animDur: l.animDur !== undefined ? l.animDur : 0.4,
      animDurOut: animDurOf(l, true),
      motionCurve: normalizeMotionCurve(l.motionCurve),
      keyframes: l.keyframes.map((k) => ({ time: k.time, x: k.x, y: k.y, size: k.size, rot: normDeg(k.rot || 0) })),
      hiddenRanges: normalizeHiddenRanges(l.hiddenRanges, l.start, l.end),
      media: null,
      revealFrames: null
    };
    if (l.type === 'censor') {
      jobs.push(base);
      continue;
    }
    if (l.type === 'emoji' || l.type === 'text') {
      const k = graphicScaleFor(l, outW);
      const c = generateLayerCanvas(l, k);
      base.media = {
        kind: 'static',
        source: forWorker ? await cloneToBitmap(c) : c,
        width: c.width,
        height: c.height
      };
      if (l.type === 'text') {
        const mode = getTextRevealMode(l);
        if (mode) {
          const txt = or(or(l.text, '').trim(), tr('text'));
          const slices = splitTextRevealSlices(txt, mode);
          const estBytes = c.width * c.height * 4 * slices.length;
          totalRevealBytes += estBytes;
          revealItems.push({ base, l, txt, slices, k, estBytes });
        }
      }
      jobs.push(base);
      continue;
    }
    if (l.type === 'image' && l.media) {
      if (l.media.kind === 'anim' && l.media.frames && l.media.frames.length) {
        const frames = [];
        for (const f of l.media.frames) {
          frames.push({ source: forWorker ? await cloneToBitmap(f.source) : f.source, end: f.end });
        }
        base.media = { kind: 'anim', frames, total: l.media.total, width: l.media.width, height: l.media.height };
      } else if (l.media.source) {
        base.media = { kind: 'static', source: forWorker ? await cloneToBitmap(l.media.source) : l.media.source, width: l.media.width, height: l.media.height };
      }
      jobs.push(base);
    }
  }

  if (revealItems.length) {
    const scaleDown = totalRevealBytes > MAX_REVEAL_BYTES
      ? Math.sqrt(MAX_REVEAL_BYTES / totalRevealBytes)
      : 1;
    for (const item of revealItems) {
      const rk = Math.max(0.25, item.k * scaleDown);
      const frames = [];
      for (let i = 0; i < item.slices.length; i++) {
        const pc = renderTextPartialCanvas(item.l, item.txt, item.slices[i], null, rk);
        frames.push(forWorker ? await cloneToBitmap(pc) : pc);
      }
      item.base.revealFrames = frames;
    }
  }
  return jobs;
}

/* ---------- Censura universal compatible con Safari iOS (delegada en compositor.js) ---------- */
const sourceOf = (l, t) => (l.type === 'text'
  ? (getTextRevealSource(l, t, draggingLayer === l, false) || {}).source
  : getLayerSource(l, t - l.start));

function restoreBasePreviewRes() {
  if (hiResTimer) { clearTimeout(hiResTimer); hiResTimer = null; }
  hiResToken++;
  if (!isHiResActive) return;
  if (hasCleanFrame && previewBaseW > 0 && previewBaseH > 0) {
    const tmp = document.createElement('canvas');
    tmp.width = previewBaseW;
    tmp.height = previewBaseH;
    const tctx = tmp.getContext('2d', { alpha: false });
    tctx.imageSmoothingEnabled = true;
    tctx.drawImage(cleanFrameCanvas, 0, 0, previewBaseW, previewBaseH);
    preview.width = previewBaseW;
    preview.height = previewBaseH;
    cleanFrameCanvas.width = previewBaseW;
    cleanFrameCanvas.height = previewBaseH;
    cleanCtx.drawImage(tmp, 0, 0);
    tmp.width = 0;
    tmp.height = 0;
  } else {
    preview.width = previewBaseW;
    preview.height = previewBaseH;
    cleanFrameCanvas.width = previewBaseW;
    cleanFrameCanvas.height = previewBaseH;
  }
  isHiResActive = false;
  cleanFrameRev++;
  repaintPreview(true);
}

function requestZoomResFrame(t, delayMs) {
  if (engineOn) return;
  if (hiResTimer) { clearTimeout(hiResTimer); hiResTimer = null; }
  const token = ++hiResToken;
  if (!videoLoaded || playing || exporting || tracking || stageZoom <= 1 || panelMax || !stageInView || activeScrubbing) return;
  if (zoomResW <= previewBaseW && zoomResH <= previewBaseH) return;
  const run = async () => {
    hiResTimer = null;
    if (token !== hiResToken || !videoLoaded || playing || exporting || tracking || stageZoom <= 1 || panelMax || !stageInView || activeScrubbing) return;
    if (!sampleSink && vTrack) sampleSink = createSampleSink('prefer-hardware');
    if (!sampleSink) return;
    const sink = sampleSink;
    let s = null;
    try {
      if (!seekBusy) closeFrameReader();
      s = await sink.getSample(Math.max(firstTs, t));
      if (token !== hiResToken || !videoLoaded || playing || exporting || tracking || stageZoom <= 1 || sink !== sampleSink || activeScrubbing) {
        closeSample(s);
        return;
      }
      if (s) drawSample(s, false, zoomResW, zoomResH);
    } catch (e) {
      closeSample(s);
      console.warn('zoomRes', e);
    }
  };
  if (delayMs > 0) hiResTimer = setTimeout(run, delayMs);
  else run();
}

function drawSample(sample, skipPaint, targetW, targetH) {
  if (!sample) return;
  try {
    const w = targetW || previewBaseW;
    const h = targetH || previewBaseH;
    if (cleanFrameCanvas.width !== w || cleanFrameCanvas.height !== h) {
      cleanFrameCanvas.width = w;
      cleanFrameCanvas.height = h;
    }
    if (preview.width !== w || preview.height !== h) {
      preview.width = w;
      preview.height = h;
    }
    isHiResActive = (w > previewBaseW || h > previewBaseH);
    cleanCtx.globalAlpha = 1;
    cleanCtx.imageSmoothingEnabled = true;
    sample.drawWithFit(cleanCtx, { fit: 'fill' });
    frameTs = sample.timestamp;
    hasCleanFrame = true;
    cleanFrameRev++;
  } finally {
    closeSample(sample);
  }
  if (!skipPaint) repaintPreview(true);
}

function repaintPreview(force) {
  if (!videoLoaded || !hasCleanFrame) { updateLayerZoom(); return; }
  const hasCensor = layers.some(l => l.type === 'censor' && !l.off);
  if (!force && (playing || !hasCensor) && previewPaintedRev === cleanFrameRev) {
    if (!stageInView) updateLayerZoom();
    return;
  }
  const W = preview.width;
  const H = preview.height;
  pctx.globalAlpha = 1;
  pctx.imageSmoothingEnabled = true;
  pctx.drawImage(cleanFrameCanvas, 0, 0, W, H);
  if (hasCensor) {
    drawLayers(pctx, W, H, tCapas(), layers, { only: 'censor', live: draggingLayer, clean: cleanFrameCanvas, frameDur: 1 / (fps || 30) });
  }
  previewPaintedRev = cleanFrameRev;
  paintDetail();
  updateLayerZoom();
}

const FRAME_EPS = 6e-4;
const frameCache = [];
let frameReader = null;
let frameReaderTimer = null;
let lastReadT = null;

function closeFrameReader() {
  if (frameReaderTimer) { clearTimeout(frameReaderTimer); frameReaderTimer = null; }
  const r = frameReader;
  frameReader = null;
  if (!r) return;
  closeSample(r.ahead);
  r.ahead = null;
  try {
    const p = r.it.return();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
function clearFrameCache() {
  closeFrameReader();
  frameCache.forEach((f) => { f.canvas.width = 0; f.canvas.height = 0; });
  frameCache.length = 0;
  lastReadT = null;
}
function findCachedFrame(t) {
  const q = t + FRAME_EPS;
  return frameCache.find((f) => f.ts <= q && q < f.end) || null;
}
function storeCachedFrame(sample, end, center) {
  try {
    let f = frameCache.find((x) => Math.abs(x.ts - sample.timestamp) < 1e-5);
    if (f) { f.end = end; return f; }
    if (frameCache.length < getFrameCacheMax()) {
      const c = document.createElement('canvas');
      f = { ts: Infinity, end: -1, canvas: c, ctx: c.getContext('2d', { alpha: false }) };
      frameCache.push(f);
    } else {
      f = frameCache.reduce((a, b) => (Math.abs(b.ts - center) > Math.abs(a.ts - center) ? b : a));
    }
    f.ts = Infinity;
    f.end = -1;
    if (f.canvas.width !== previewBaseW) f.canvas.width = previewBaseW;
    if (f.canvas.height !== previewBaseH) f.canvas.height = previewBaseH;
    sample.drawWithFit(f.ctx, { fit: 'fill' });
    f.ts = sample.timestamp;
    f.end = end;
    return f;
  } finally {
    closeSample(sample);
  }
}
async function readCachedFrame(t) {
  if (frameReaderTimer) { clearTimeout(frameReaderTimer); frameReaderTimer = null; }
  const q = t + FRAME_EPS;
  const back = lastReadT !== null && t < lastReadT && lastReadT - t < 1.5;
  lastReadT = t;
  const span = back ? Math.min(0.7, (getFrameCacheMax() * 0.7) / (fps || 30)) : 0;
  let r = frameReader;
  if (!r || r.sink !== sampleSink || r.done || !r.ahead || q < r.ahead.timestamp || q - r.ahead.timestamp > 0.6) {
    closeFrameReader();
    r = { it: sampleSink.samples(Math.max(firstTs, t - span)), sink: sampleSink, ahead: null, done: false };
    frameReader = r;
  }
  let cand = null;
  let out = null;
  try {
    while (!out) {
      let s = r.ahead;
      r.ahead = null;
      if (!s) {
        const n = await r.it.next();
        if (frameReader !== r) {
          closeSample(n && n.value);
          closeSample(cand);
          return null;
        }
        s = n && !n.done && n.value ? n.value : null;
      }
      if (!s) {
        r.done = true;
        if (!cand) return null;
        out = storeCachedFrame(cand, Infinity, t);
        cand = null;
      } else if (cand && s.timestamp > q) {
        r.ahead = s;
        out = storeCachedFrame(cand, s.timestamp, t);
        cand = null;
      } else {
        if (cand) {
          if (cand.timestamp >= t - span - 0.05) storeCachedFrame(cand, s.timestamp, t);
          else closeSample(cand);
        }
        cand = s;
      }
    }
  } catch (e) {
    closeSample(cand);
    throw e;
  }
  frameReaderTimer = setTimeout(closeFrameReader, 1500);
  return out;
}
function drawCachedFrame(f) {
  const w = previewBaseW, h = previewBaseH;
  if (cleanFrameCanvas.width !== w || cleanFrameCanvas.height !== h) { cleanFrameCanvas.width = w; cleanFrameCanvas.height = h; }
  if (preview.width !== w || preview.height !== h) { preview.width = w; preview.height = h; }
  isHiResActive = false;
  cleanCtx.globalAlpha = 1;
  cleanCtx.imageSmoothingEnabled = true;
  cleanCtx.drawImage(f.canvas, 0, 0, w, h);
  frameTs = f.ts;
  hasCleanFrame = true;
  cleanFrameRev++;
  repaintPreview(true);
}

let seekBusy = false;
let seekPending = null;
async function showFrameAt(t) {
  if (isPhotoMode()) { repaintPreview(true); renderOverlays(); return; }
  seekPending = t;
  if (seekBusy) return;
  seekBusy = true;
  try {
    const seekT0 = performance.now();
    while (seekPending !== null && !exporting) {
      if (!sampleSink && vTrack) sampleSink = createSampleSink('prefer-hardware');
      if (!sampleSink) break;
      const tt = Math.max(firstTs, seekPending);
      seekPending = null;
      const wantHi = !engineOn && !activeScrubbing && stageZoom > 1 && !playing && !panelMax && stageInView && (zoomResW > previewBaseW || zoomResH > previewBaseH);
      if (!wantHi && !playing) {
        let fr = findCachedFrame(tt);
        if (!fr) {
          try { fr = await readCachedFrame(tt); }
          catch (e) { console.warn('frame reader', e); closeFrameReader(); }
          if (playing || exporting || !videoLoaded) continue;
        }
        if (fr) {
          drawCachedFrame(fr);
          if (MEASURE) {
            perfMetrics.seekSamples.push(performance.now() - seekT0);
            if (perfMetrics.seekSamples.length > 60) perfMetrics.seekSamples.shift();
          }
          if (stageZoom > 1) {
            if (engineOn) requestDetail();
            else if (activeScrubbing) requestZoomResFrame(tt, 140);
          }
          continue;
        }
      }
      closeFrameReader();
      let sink = sampleSink;
      let s = null;
      try {
        s = await sink.getSample(Math.max(firstTs, tt));
      } catch (decErr) {
        console.warn('seek retry', decErr);
        if (sampleDecMode !== 'no-preference' && !playing && vTrack) {
          sampleSink = createSampleSink('no-preference');
          sink = sampleSink;
          s = await sink.getSample(Math.max(firstTs, tt));
        } else {
          throw decErr;
        }
      }
      if (playing || sink !== sampleSink) { closeSample(s); continue; }
      if (s) {
        drawSample(s, false, wantHi ? zoomResW : previewBaseW, wantHi ? zoomResH : previewBaseH);
        if (MEASURE) {
          perfMetrics.seekSamples.push(performance.now() - seekT0);
          if (perfMetrics.seekSamples.length > 60) perfMetrics.seekSamples.shift();
        }
        if (stageZoom > 1 && !playing) {
          if (engineOn) requestDetail();
          else if (activeScrubbing) requestZoomResFrame(tt, 140);
        }
      }
    }
  } catch (e) {
    console.warn('seek', e);
  } finally {
    seekBusy = false;
    if (!playing) scheduleOverlayRender();
  }
}

let audioCtx = null;
let gainNode = null;
let playing = false;
let clockStart = 0;
let timeAtStart = 0;
let playToken = 0;
let audioIterToken = 0;
let videoIter = null;
let audioIter = null;
let nextFrame = null;
let fetchingToken = -1;
let playUseAudioClock = false;
let playWallStart = 0;
let muted = true;
let muteTipShownForVideo = false;
let muteTipOpen = false;
const queuedNodes = new Set();

function clockNow() {
  return (playUseAudioClock && audioCtx && audioCtx.state === 'running') ? audioCtx.currentTime : performance.now() / 1000;
}
function getPlaybackTime() {
  if (!playing) return curTime;
  const wallNow = performance.now() / 1000;
  if (playUseAudioClock) {
    if (!audioCtx || audioCtx.state !== 'running' || ((wallNow - playWallStart) > 0.35 && (audioCtx.currentTime - clockStart) < 0.01)) {
      timeAtStart = curTime;
      playWallStart = wallNow;
      clockStart = wallNow;
      playUseAudioClock = false;
      return timeAtStart;
    }
    return timeAtStart + (audioCtx.currentTime - clockStart);
  }
  return timeAtStart + (wallNow - clockStart);
}

function ensureAudioCtx() {
  if (audioMode !== 'webaudio') return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  if (!audioCtx) {
    const AC = window.AudioContext ? window.AudioContext : window.webkitAudioContext;
    audioCtx = new AC();
    gainNode = audioCtx.createGain();
    gainNode.connect(audioCtx.destination);
    gainNode.gain.value = muted ? 0 : 1;
  }
  if (audioCtx.state !== 'running') { try { audioCtx.resume(); } catch (e) {} }
}

function startPlayLoop() {
  if (playRafId) return;
  playRafId = requestAnimationFrame(loop);
}
function stopPlayLoop() {
  if (playRafId) { cancelAnimationFrame(playRafId); playRafId = 0; }
}

async function play() {
  if (!videoLoaded || isPhotoMode() || playing || exporting || tracking) return;
  if (!sampleSink && vTrack) sampleSink = createSampleSink('prefer-hardware');
  if (!sampleSink) return;
  avisaNavegador();
  frameTs = curTime;
  if (curTime >= duration - 0.05) curTime = firstTs;
  seekPending = null;
  playRecoverCount = 0;
  dropDetail();
  closeFrameReader();
  restoreBasePreviewRes();
  playScale = 1;
  playCostAvg = 0;
  playCostFrames = 0;
  playScaleLastChange = performance.now();
  perfMetrics.playFrames = 0;
  perfMetrics.playDropped = 0;
  perfMetrics.playStartMs = performance.now();
  perfMetrics.playFps = null;
  const token = ++playToken;
  if (!muted && audioMode === 'webaudio') {
    ensureAudioCtx();
    if (audioCtx && audioCtx.state !== 'running') {
      try { await Promise.race([audioCtx.resume(), sleep(200)]); } catch (e) {}
    }
  }
  if (token !== playToken) return;
  if (!muted && audioMode === 'element' && audioEl) {
    try { audioEl.currentTime = curTime; } catch (e) {}
    audioEl.muted = enTramoVoz(curTime);
    const p = audioEl.play();
    if (p && p.catch) p.catch(() => {});
  } else if (audioEl) {
    audioEl.muted = true;
    if (muted) { try { audioEl.pause(); } catch (e) {} }
  }
  playUseAudioClock = (!muted && audioMode === 'webaudio' && !!audioCtx && audioCtx.state === 'running');
  playWallStart = performance.now() / 1000;
  timeAtStart = curTime;
  clockStart = playUseAudioClock ? audioCtx.currentTime : playWallStart;
  playing = true;
  playBtn.innerHTML = ICON_PAUSE;
  syncSimplePlayUI();
  renderFaceBoxes();
  startPlayLoop();
  startVideoIterator(token);
  if (playUseAudioClock && audioSink) runAudioIterator(token, ++audioIterToken);
  if (muted && hasActiveVoiceLayers() && !muteTipShownForVideo) showMuteTip();
}

let snippetActive = false;
let snippetEndAt = 0;
let snippetReturnTime = null;
let snippetSavedMuted = null;
let snippetUnwinding = false;

function computeSafeEffectReturnTime(l, isExit, origin) {
  if (!l) return origin;
  const span = Math.max(0.05, l.end - l.start);
  const aDur = Math.min(animDurOf(l, isExit), span / 2);
  if (!isExit) {
    if (origin >= l.start + aDur + 0.02 && origin <= l.end - 0.02) {
      const a = computeLayerAnim(l, origin);
      if (a.alpha >= 0.5 && a.scale >= 0.75) return origin;
    }
    return clamp(l.start + aDur + 0.06, l.start, Math.max(l.start, l.end - 0.05));
  }
  if (origin >= l.start + 0.02 && origin <= l.end - aDur - 0.02) {
    const a = computeLayerAnim(l, origin);
    if (a.alpha >= 0.5 && a.scale >= 0.75) return origin;
  }
  return clamp(l.end - aDur - 0.06, l.start, l.end);
}

function cancelPreviewSnippet(restoreTime) {
  if (!snippetActive || snippetUnwinding) return;
  snippetUnwinding = true;
  const ret = snippetReturnTime;
  const prevMuted = snippetSavedMuted;
  snippetActive = false;
  snippetEndAt = 0;
  snippetReturnTime = null;
  snippetSavedMuted = null;
  if (playing) pause();
  if (prevMuted !== null) {
    muted = prevMuted;
    updateMuteUI();
  }
  zoomCropLock = null;
  snippetUnwinding = false;
  if (restoreTime && ret !== null && videoLoaded && !exporting && !tracking) {
    seekTo(clamp(ret, 0, duration));
  } else if (videoLoaded && hasCleanFrame) {
    updateLayerZoom();
  }
}

function playPreviewSnippet(startT, endT, returnT) {
  if (!videoLoaded || exporting || tracking || !(duration > 0)) return;
  const origin = (snippetActive && snippetReturnTime !== null) ? snippetReturnTime : curTime;
  const finalReturn = (typeof returnT === 'number' && Number.isFinite(returnT)) ? returnT : origin;
  const prevMuted = (snippetActive && snippetSavedMuted !== null) ? snippetSavedMuted : muted;
  if (snippetActive) cancelPreviewSnippet(false);
  else if (playing) pause();
  const sT = clamp(startT, firstTs, Math.max(firstTs, duration - 0.12));
  const eT = clamp(endT, sT + 0.12, duration);
  if (eT <= sT + 0.05) return;
  snippetSavedMuted = prevMuted;
  muted = true;
  updateMuteUI();
  snippetActive = true;
  snippetEndAt = eT;
  snippetReturnTime = finalReturn;
  curTime = sT;
  syncPositionsFromTime();
  updateTimeUI();
  play();
}

function pause() {
  if (!playing) { playToken++; stopPlayLoop(); return; }
  apunta('reproducir: ' + (perfMetrics.playFps ? perfMetrics.playFps.toFixed(1) : '?') + ' fps, perdidos ' + perfMetrics.playDropped + ', coste ' + playCostAvg.toFixed(1) + ' ms, escala ' + playScale);
  const wasScaled = playScale < 0.999;
  playScale = 1;
  playCostAvg = 0;
  playCostFrames = 0;
  const reloj = clamp(getPlaybackTime(), 0, duration);
  const cabe = frameTs !== null && frameTs <= reloj + 0.001 && (reloj < duration - 0.05 || reloj - frameTs < 0.05);
  curTime = cabe ? clamp(frameTs, 0, duration) : reloj;
  lastReadT = curTime;
  playing = false;
  playUseAudioClock = false;
  playToken++;
  audioIterToken++;
  stopPlayLoop();
  for (const n of queuedNodes) { try { n.stop(); } catch (e) {} }
  queuedNodes.clear();
  if (audioIter) { try { audioIter.return(); } catch (e) {} audioIter = null; }
  if (videoIter) { try { videoIter.return(); } catch (e) {} videoIter = null; }
  closeSample(nextFrame);
  nextFrame = null;
  if (audioEl) { try { audioEl.pause(); } catch (e) {} }
  playBtn.innerHTML = ICON_PLAY;
  syncSimplePlayUI();
  renderFaceBoxes();
  if (snippetActive && !snippetUnwinding) {
    const prevMuted = snippetSavedMuted;
    snippetActive = false;
    snippetEndAt = 0;
    snippetReturnTime = null;
    snippetSavedMuted = null;
    if (prevMuted !== null) {
      muted = prevMuted;
      updateMuteUI();
    }
  }
  if (stageZoom > 1) {
    if (engineOn) requestDetail();
    else requestZoomResFrame(curTime, 120);
  }
  requestAnimationFrame(() => {
    if (!playing && videoLoaded && !exporting && !tracking) {
      if (wasScaled || !cabe) showFrameAt(curTime);
      syncPositionsFromTime();
    }
  });
}

async function startVideoIterator(token, fromTime) {
  if (!sampleSink) return;
  const startWall = performance.now() / 1000;
  const startPos = Math.max(firstTs, fromTime !== undefined ? fromTime : timeAtStart);
  const it = sampleSink.samples(startPos);
  videoIter = it;
  try {
    const r1 = await it.next();
    const a = (r1 && !r1.done && r1.value) ? r1.value : null;
    if (token !== playToken) { closeSample(a); try { it.return(); } catch (e) {} return; }
    if (!audioIter && ((performance.now() / 1000) - startWall) > 0.18) {
      const wn = performance.now() / 1000;
      playWallStart = wn;
      clockStart = playUseAudioClock && audioCtx && audioCtx.state === 'running' ? audioCtx.currentTime : wn;
    }
    if (a) { const pd = getPlayDims(); drawSample(a, false, pd.w, pd.h); }
    const r2 = await it.next();
    const b = (r2 && !r2.done && r2.value) ? r2.value : null;
    if (token !== playToken) { closeSample(b); try { it.return(); } catch (e) {} return; }
    closeSample(nextFrame);
    nextFrame = b;
    if (b && b.timestamp <= getPlaybackTime()) fetchNext(token);
  } catch (e) {
    console.warn('video iter', e);
    if (videoIter === it) { try { it.return(); } catch (err) {} videoIter = null; }
    if (token === playToken && playing && playRecoverCount < 2 && vTrack) {
      playRecoverCount++;
      sampleSink = createSampleSink(playRecoverCount >= 2 ? 'no-preference' : sampleDecMode);
      startVideoIterator(token, getPlaybackTime());
    }
  }
}

let ultimaTarde = 0;
async function fetchNext(token) {
  if (fetchingToken === token) return;
  fetchingToken = token;
  let latest = null;
  try {
    while (token === playToken && videoIter) {
      const r = await videoIter.next();
      if (token !== playToken) { closeSample(r && r.value); break; }
      const f = (r && !r.done && r.value) ? r.value : null;
      if (!f) { videoIter = null; break; }
      if (f.timestamp <= getPlaybackTime()) {
        if (latest) perfMetrics.playDropped++;
        closeSample(latest);
        latest = f;
        if (playing && performance.now() - ultimaTarde > 60) {
          const pd = getPlayDims();
          drawSample(latest, true, pd.w, pd.h);
          latest = null;
          ultimaTarde = performance.now();
          perfMetrics.playFrames++;
          perfMetrics.playFps = perfMetrics.playFrames / Math.max(0.25, (ultimaTarde - perfMetrics.playStartMs) / 1000);
        }
        continue;
      }
      closeSample(nextFrame);
      nextFrame = f;
      break;
    }
    if (latest) {
      if (token === playToken && playing) { const pd = getPlayDims(); drawSample(latest, true, pd.w, pd.h); }
      else closeSample(latest);
      latest = null;
    }
  } catch (e) {
    console.warn('fetchNext', e);
    closeSample(latest);
    latest = null;
    closeSample(nextFrame);
    nextFrame = null;
    if (videoIter) { try { videoIter.return(); } catch (err) {} videoIter = null; }
    if (token === playToken && playing && playRecoverCount < 2 && vTrack) {
      playRecoverCount++;
      sampleSink = createSampleSink(playRecoverCount >= 2 ? 'no-preference' : sampleDecMode);
      startVideoIterator(token, getPlaybackTime());
    }
  } finally {
    closeSample(latest);
    if (fetchingToken === token) fetchingToken = -1;
  }
}

async function runAudioIterator(token, aToken = ++audioIterToken) {
  if (!audioCtx || audioCtx.state !== 'running' || !audioSink) return;
  const tBase = getPlaybackTime();
  const aBase = audioCtx.currentTime;
  const vLayers = VoiceFx ? VoiceFx.activeVoiceLayers(layers) : [];
  let voiceProc = null;
  let scratchPlanes = null;
  const it = audioSink.buffers(Math.max(0, tBase));
  audioIter = it;
  try {
    for await (const wrapped of it) {
      if (token !== playToken || aToken !== audioIterToken) break;
      let buffer = wrapped.buffer;
      const ts = wrapped.timestamp;
      if (vLayers.length && buffer && buffer.numberOfChannels > 0 && buffer.length > 0) {
        if (!voiceProc || voiceProc.sampleRate !== buffer.sampleRate || voiceProc.numberOfChannels !== buffer.numberOfChannels) {
          voiceProc = VoiceFx.createProcessor(buffer.sampleRate, buffer.numberOfChannels, vLayers);
        }
        const ch = buffer.numberOfChannels;
        const len = buffer.length;
        const processed = audioCtx.createBuffer(ch, len, buffer.sampleRate);
        if (!scratchPlanes || scratchPlanes.length !== ch || scratchPlanes[0].length < len) {
          scratchPlanes = [];
          for (let c = 0; c < ch; c++) scratchPlanes.push(new Float32Array(Math.max(len, 4096)));
        }
        const views = [];
        for (let c = 0; c < ch; c++) {
          const v = scratchPlanes[c].subarray(0, len);
          v.set(buffer.getChannelData(c));
          views.push(v);
        }
        voiceProc.processPlanar(views, len, ts);
        for (let c = 0; c < ch; c++) {
          processed.copyToChannel(views[c], c);
        }
        buffer = processed;
      }
      const node = audioCtx.createBufferSource();
      node.buffer = buffer;
      node.connect(gainNode);
      const startAt = aBase + (ts - tBase);
      const now = audioCtx.currentTime;
      if (startAt >= now) node.start(startAt);
      else {
        const off = now - startAt;
        if (off >= buffer.duration) continue;
        node.start(now, off);
      }
      queuedNodes.add(node);
      node.onended = () => queuedNodes.delete(node);
      while (token === playToken && aToken === audioIterToken && ts - getPlaybackTime() >= 1.0) await sleep(100);
      if (token !== playToken || aToken !== audioIterToken) break;
    }
  } catch (e) {
    console.warn('audio iter', e);
  } finally {
    if (audioIter === it) audioIter = null;
  }
}
function restartPreviewAudioIfPlaying() {
  if (!playing || muted || !audioCtx || audioCtx.state !== 'running' || !audioSink) return;
  const aTok = ++audioIterToken;
  for (const n of queuedNodes) { try { n.stop(); } catch (e) {} }
  queuedNodes.clear();
  if (audioIter) { try { audioIter.return(); } catch (e) {} audioIter = null; }
  runAudioIterator(playToken, aTok);
}

let lastPlayDraw = 0;
function loop() {
  playRafId = 0;
  if (!playing) return;
  playRafId = requestAnimationFrame(loop);
  try {
    let t = getPlaybackTime();
    if (snippetActive && t >= snippetEndAt) {
      cancelPreviewSnippet(true);
      return;
    }
    let drewNew = (cleanFrameRev !== previewPaintedRev);
    let syncedThisTick = false;
    if (t >= duration) {
      curTime = duration;
      pause();
      t = duration;
    } else {
      curTime = t;
      if (audioMode === 'element' && audioEl) audioEl.muted = muted || enTramoVoz(t);
      if (nextFrame && nextFrame.timestamp <= t) {
        const f = nextFrame;
        nextFrame = null;
        const frameT0 = performance.now();
        const pd = getPlayDims();
        drawSample(f, true, pd.w, pd.h);
        drewNew = true;
        perfMetrics.playFrames++;
        const nowDraw = performance.now();
        const elapsedSec = (nowDraw - perfMetrics.playStartMs) / 1000;
        if (elapsedSec > 0.25) perfMetrics.playFps = perfMetrics.playFrames / elapsedSec;
        lastPlayDraw = nowDraw;
        syncPositionsFromTime();
        syncedThisTick = true;
        const cost = performance.now() - frameT0;
        playCostAvg = playCostFrames === 0 ? cost : (playCostAvg * 0.8 + cost * 0.2);
        playCostFrames++;
        if (playCostFrames >= 8 && (nowDraw - playScaleLastChange) >= 900 && playScale > 0.5) {
          const budget = 1000 / clamp(fps || 30, 15, 60);
          if (playCostAvg > budget * 0.7) {
            playScale = playScale > 0.8 ? 0.75 : 0.5;
            playCostAvg = 0;
            playCostFrames = 0;
            playScaleLastChange = nowDraw;
          }
        }
        fetchNext(playToken);
      } else if (!nextFrame && videoIter && fetchingToken !== playToken && t < duration - 0.02) {
        fetchNext(playToken);
      }
    }
    const now = performance.now();
    if (!syncedThisTick && (drewNew || !playing || now - lastPlayDraw >= 32)) {
      lastPlayDraw = now;
      syncPositionsFromTime();
    }
    updateTimeUI();
  } catch (e) {
    console.warn('loop', e);
  }
}

function seekTo(t) {
  if (!videoLoaded || isPhotoMode() || exporting || tracking) return;
  if (snippetActive && !snippetUnwinding) cancelPreviewSnippet(false);
  if (playing) pause();
  dropDetail();
  curTime = clamp(t, 0, duration);
  showFrameAt(curTime);
  syncPositionsFromTime();
  updateTimeUI();
}

playBtn.onclick = () => {
  if (exporting || tracking) return;
  if (snippetActive) cancelPreviewSnippet(false);
  if (playing) pause(); else play();
};
function bindRepeatStep(el, delta) {
  if (!el) return;
  let holdTimer = null;
  let repeatTimer = null;
  let holding = false;
  let repeating = false;
  const stop = () => {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    if (repeatTimer) { clearInterval(repeatTimer); repeatTimer = null; }
    if (!holding) return;
    const wasRepeating = repeating;
    holding = false;
    repeating = false;
    activeScrubbing = false;
    if (wasRepeating && stageZoom > 1 && !playing && videoLoaded) {
      requestZoomResFrame(curTime, 80);
    }
  };
  const stepOnce = () => {
    if (el.disabled || exporting || tracking || !videoLoaded) { stop(); return false; }
    if ((delta < 0 && curTime <= 0.001) || (delta > 0 && curTime >= duration - 0.001)) {
      stop();
      return false;
    }
    seekTo(curTime + delta);
    if ((delta < 0 && curTime <= 0.001) || (delta > 0 && curTime >= duration - 0.001)) {
      stop();
      return false;
    }
    return true;
  };
  el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || exporting || tracking || !videoLoaded) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    stop();
    holding = true;
    repeating = false;
    activeScrubbing = true;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    if (!stepOnce()) return;
    holdTimer = setTimeout(() => {
      if (!holding) return;
      repeating = true;
      repeatTimer = setInterval(() => {
        if (!holding) { stop(); return; }
        stepOnce();
      }, 90);
    }, 280);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(ev => el.addEventListener(ev, stop));
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
  el.addEventListener('keydown', (e) => {
    if (el.disabled || exporting || tracking || !videoLoaded) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      stepOnce();
    }
  });
}
bindRepeatStep($('b01'), -0.1);
bindRepeatStep($('f01'), 0.1);
function positionMuteTip() {
  if (!muteTipPopover || muteTipPopover.classList.contains('hidden') || !muteBtn) return;
  const br = muteBtn.getBoundingClientRect();
  if (!br.width && !br.height) return;
  const pr = muteTipPopover.getBoundingClientRect();
  const margin = 12;
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = document.documentElement.clientHeight || window.innerHeight;
  let left = br.left + br.width / 2 - pr.width / 2;
  left = clamp(left, margin, Math.max(margin, vw - pr.width - margin));
  const belowTop = br.bottom + 10;
  const aboveTop = br.top - pr.height - 10;
  const placeBelow = (belowTop + pr.height <= vh - margin) || aboveTop < margin;
  const top = placeBelow ? clamp(belowTop, margin, Math.max(margin, vh - pr.height - margin)) : clamp(aboveTop, margin, vh - pr.height - margin);
  muteTipPopover.style.left = Math.round(left) + 'px';
  muteTipPopover.style.top = Math.round(top) + 'px';
  if (muteTipArrow) {
    const arrowX = clamp(br.left + br.width / 2 - left, 16, Math.max(16, pr.width - 16));
    muteTipArrow.style.left = Math.round(arrowX) + 'px';
    muteTipArrow.classList.toggle('is-top', placeBelow);
    muteTipArrow.classList.toggle('is-bottom', !placeBelow);
  }
}
function hideMuteTip() {
  muteTipOpen = false;
  if (muteTipPopover) muteTipPopover.classList.add('hidden');
  if (muteBtn) muteBtn.classList.remove('is-mute-spotlight');
}
function showMuteTip() {
  if (!muteTipPopover || !videoLoaded || !muted || !hasActiveVoiceLayers() || tourActive || exporting || tracking || activeModalEl) return;
  muteTipShownForVideo = true;
  muteTipOpen = true;
  muteTipPopover.classList.remove('hidden');
  if (muteBtn) muteBtn.classList.add('is-mute-spotlight');
  positionMuteTip();
}
function updateMuteHintUI() {
  if (!muteBtn) return;
  const showRing = !!(videoLoaded && muted && hasActiveVoiceLayers());
  muteBtn.classList.toggle('is-voice-muted-hint', showRing);
  if (!showRing && muteTipOpen) hideMuteTip();
}
if (muteTipCloseBtn) muteTipCloseBtn.onclick = hideMuteTip;
if (muteTipUnmuteBtn) {
  muteTipUnmuteBtn.onclick = () => {
    muted = false;
    updateMuteUI();
    hideMuteTip();
  };
}
window.addEventListener('resize', () => { if (muteTipOpen) positionMuteTip(); });
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => { if (muteTipOpen) positionMuteTip(); });
  window.visualViewport.addEventListener('scroll', () => { if (muteTipOpen) positionMuteTip(); });
}

function updateMuteUI() {
  muteBtn.innerHTML = muted ? ICON_VOL_OFF : ICON_VOL_ON;
  muteBtn.classList.toggle('is-muted', muted);
  muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  if (simpleMuteBtn) {
    simpleMuteBtn.innerHTML = muted ? ICON_VOL_OFF : ICON_VOL_ON;
    simpleMuteBtn.classList.toggle('is-muted', muted);
    simpleMuteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }
  updateMuteHintUI();
  if (gainNode) gainNode.gain.value = muted ? 0 : 1;
  const blockElementAudio = false;
  if (audioEl) {
    audioEl.muted = muted || blockElementAudio;
    if (audioEl.muted) { try { audioEl.pause(); } catch (e) {} }
  }
  if (muted && audioIter) {
    audioIterToken++;
    for (const n of queuedNodes) { try { n.stop(); } catch (e) {} }
    queuedNodes.clear();
    try { audioIter.return(); } catch (e) {}
    audioIter = null;
  }
  if (playing && !muted && audioMode === 'webaudio' && audioSink && !audioIter) {
    const token = playToken;
    ensureAudioCtx();
    if (audioCtx && audioCtx.state !== 'running') {
      Promise.race([audioCtx.resume(), sleep(200)]).then(() => {
        if (playing && !muted && token === playToken && audioCtx && audioCtx.state === 'running' && !audioIter) {
          runAudioIterator(token, ++audioIterToken);
        }
      }).catch(() => {});
    } else if (audioCtx && audioCtx.state === 'running') {
      runAudioIterator(token, ++audioIterToken);
    }
  } else if (playing && !muted && audioMode === 'element' && audioEl && !blockElementAudio) {
    try { audioEl.currentTime = getPlaybackTime(); } catch (e) {}
    const p = audioEl.play();
    if (p && p.catch) p.catch(() => {});
  }
}
muteBtn.onclick = () => {
  if (exporting || tracking) return;
  muted = !muted;
  updateMuteUI();
};

function buildRuler() {
  ruler.innerHTML = '';
  if (!duration) return;
  const width = or(ruler.clientWidth, 600);
  const maxSteps = width < 420 ? 4 : 6;
  const steps = Math.max(1, Math.min(maxSteps, Math.round(duration * 10) || 1));
  const showTenths = (duration / steps) < 1;
  for (let i = 0; i <= steps; i++) {
    const pct = (i / steps) * 100;
    const t = (i / steps) * duration;
    const tick = document.createElement('span');
    tick.className = 'ruler-tick';
    tick.style.left = pct + '%';
    if (i === 0) tick.style.transform = 'translateX(0%)';
    if (i === steps) tick.style.transform = 'translateX(-100%)';
    tick.textContent = showTenths ? fmtTime(t) : fmtTick(t);
    ruler.appendChild(tick);
  }
  for (let i = 0; i <= steps * 4; i++) {
    const m = document.createElement('span');
    m.className = 'ruler-mark';
    m.style.left = (i / (steps * 4)) * 100 + '%';
    if (i % 4 === 0) m.style.height = '8px';
    ruler.appendChild(m);
  }
}

function attachScrub(el, opts) {
  let scrubbing = false;
  const doScrub = (e) => {
    if (!duration) return;
    const rect = tracksWrap.getBoundingClientRect();
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    seekTo(ratio * duration);
  };
  el.addEventListener('pointerdown', (e) => {
    if (exporting || tracking || holdMenuOpen) return;
    if (e.target !== el && !el.contains(e.target)) return;
    e.preventDefault();
    if (snippetActive) cancelPreviewSnippet(false);
    if (opts && opts.deselectOnPointerDown && activeLayerId !== null) {
      selectLayer(null);
      return;
    }
    scrubbing = true;
    activeScrubbing = true;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    doScrub(e);
  });
  el.addEventListener('pointermove', (e) => { if (scrubbing) doScrub(e); });
  const end = () => {
    if (!scrubbing) return;
    scrubbing = false;
    activeScrubbing = false;
    if (stageZoom > 1 && !playing) requestZoomResFrame(curTime, 60);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
attachScrub(ruler);
attachScrub(videoTrackEl, { deselectOnPointerDown: true });
videoTrackEl.addEventListener('pointerdown', (e) => {
  const x = e.clientX, y = e.clientY;
  videoTrackEl.addEventListener('pointerup', (ev) => {
    if (Math.hypot(ev.clientX - x, ev.clientY - y) > 8 || !duration || exporting || tracking || !VoiceFx) return;
    const rect = tracksWrap.getBoundingClientRect();
    if (!rect.width) return;
    const t = clamp((x - rect.left) / rect.width, 0, 1) * duration;
    const margen = (10 / rect.width) * duration;
    const r = voiceRanges.find((v) => t >= v[0] - margen && t <= v[1] + margen);
    if (r && !voiceCovered(r, VoiceFx.resolveVoiceIntervals(layers, duration))) offerVoiceRange(r);
  }, { once: true });
});
attachScrub(playheadKnob);

let lastTimeKey = '';
let lastPlayheadPct = '';
let lastScrubPct = '';
let lastScrubTime = '';

function syncPreviewScrubUI(fCur) {
  const curStr = fCur !== undefined ? fCur : fmtTime(curTime);
  if (duration > 0) {
    const pct = clamp((curTime / duration) * 100, 0, 100).toFixed(2);
    if (pct !== lastScrubPct) {
      lastScrubPct = pct;
      previewScrubFill.style.width = pct + '%';
      previewScrubThumb.style.left = pct + '%';
    }
  } else if (lastScrubPct !== '0') {
    lastScrubPct = '0';
    previewScrubFill.style.width = '0%';
    previewScrubThumb.style.left = '0%';
  }
  if (curStr !== lastScrubTime) {
    lastScrubTime = curStr;
    previewScrubTime.textContent = curStr;
  }
}
function updateTimeUI() {
  const fCur = fmtTime(curTime);
  const fDur = fmtTime(duration);
  const key = fCur + '|' + fDur;
  if (key !== lastTimeKey) {
    lastTimeKey = key;
    timeLabel.innerHTML = '<b>' + fCur + '</b><span>' + fDur + '</span>';
  }
  if (duration > 0) {
    const pct = clamp((curTime / duration) * 100, 0, 100).toFixed(2);
    if (pct !== lastPlayheadPct) {
      lastPlayheadPct = pct;
      playhead.style.left = pct + '%';
    }
  }
  if (!previewScrubWrap.classList.contains('hidden')) syncPreviewScrubUI(fCur);
  if (simpleTimeText) simpleTimeText.textContent = fCur;
  if (simplePlayhead && duration > 0) {
    const spPct = clamp((curTime / duration) * 100, 0, 100);
    simplePlayhead.style.left = spPct.toFixed(2) + '%';
    if (simpleFilmstripTrack) simpleFilmstripTrack.setAttribute('aria-valuenow', String(Math.round(spPct)));
  }
  if (uiMode === 'pro') updateKfButtonState();
}


(function attachPreviewScrub() {
  let active = false;
  const doScrub = (e) => {
    if (!duration) return;
    const rect = previewScrubTrack.getBoundingClientRect();
    if (!rect.width) return;
    seekTo(clamp((e.clientX - rect.left) / rect.width, 0, 1) * duration);
  };
  previewScrubTrack.addEventListener('pointerdown', (e) => {
    if (!videoLoaded || !duration || exporting || tracking) return;
    e.preventDefault();
    if (snippetActive) cancelPreviewSnippet(false);
    active = true;
    activeScrubbing = true;
    try { previewScrubTrack.setPointerCapture(e.pointerId); } catch (err) {}
    doScrub(e);
  });
  previewScrubTrack.addEventListener('pointermove', (e) => { if (active) doScrub(e); });
  const end = () => {
    if (!active) return;
    active = false;
    activeScrubbing = false;
    if (stageZoom > 1 && !playing) requestZoomResFrame(curTime, 60);
  };
  previewScrubTrack.addEventListener('pointerup', end);
  previewScrubTrack.addEventListener('pointercancel', end);
  previewScrubTrack.addEventListener('lostpointercapture', end);
})();

function renderPreviewScrubMeta() {
  const l = getActiveLayer();
  previewScrubKfs.innerHTML = '';
  if (!l || !(duration > 0)) {
    previewScrubRange.classList.add('hidden');
    return;
  }
  previewScrubRange.classList.remove('hidden');
  const left = clamp((l.start / duration) * 100, 0, 100);
  const width = clamp(((l.end - l.start) / duration) * 100, 1, 100 - left);
  previewScrubRange.style.left = left + '%';
  previewScrubRange.style.width = width + '%';
  l.keyframes.forEach((kf) => {
    const dot = document.createElement('span');
    dot.className = 'preview-scrub-kf';
    dot.style.left = clamp((kf.time / duration) * 100, 1, 99) + '%';
    previewScrubKfs.appendChild(dot);
  });
  (l.lostRanges || []).forEach(([a, b]) => {
    const m = document.createElement('span');
    m.className = 'preview-scrub-lost';
    m.style.left = clamp((a / duration) * 100, 0, 100) + '%';
    m.style.width = clamp(((b - a) / duration) * 100, 0.5, 100) + '%';
    previewScrubKfs.prepend(m);
  });
  (l.hiddenRanges || []).forEach(([a, b]) => {
    const m = document.createElement('span');
    m.className = 'preview-scrub-hidden';
    m.style.left = clamp((a / duration) * 100, 0, 100) + '%';
    m.style.width = clamp(((b - a) / duration) * 100, 0.5, 100) + '%';
    previewScrubKfs.prepend(m);
  });
}
 
const EMOJI_CATALOG = {
  'Caras': ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','😉','😊','😇','🥰','😍','🤩','😘','😗','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑','😶','😏','😒','🙄','😬','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤮','🤧','🥵','🥶','🥴','😵','🤯','🤠','🥳','🥸','😎','🤓','🧐','😕','😟','🙁','😮','😯','😲','😳','🥺','😦','😨','😰','😥','😢','😭','😱','😖','😣','😞','😓','😩','😫','😤','😡','😠','🤬','😈','👿','💀','☠️','💩','🤡','👹','👺','👻','👽','👾','🤖','🙈','🙉','🙊'],
  'Animales': ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐻‍❄️','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔','🐧','🐦','🦆','🦅','🦉','🦇','🐺','🐗','🐴','🦄','🐝','🐛','🦋','🐌','🐞','🐢','🐍','🦎','🦖','🐙','🦑','🐬','🐳','🦈','🐊','🐘','🦒','🦘','🐾'],
  'Corazones': ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟','✨','💫','⭐','🌟','💥','💯','👍','👎','👏','🙌','🫶','🤝','✌️','🤞','👌','🤙','💪','🙏'],
  'Objetos': ['👑','🎩','🧢','🕶️','👓','🎀','🎁','🎈','🎉','🎊','🎵','🎶','🎤','🎧','📷','📱','💡','💎','🔑','🔒','🛡️','⚽','🏀','🎾','🏆','🥇','🚗','✈️','🚀','🛸'],
  'Diversión': ['🔥','⚡','🌈','☀️','🌙','⭐','☁️','❄️','💧','🍀','🌹','🌸','🌺','🌻','🌼','🌷','🍓','🍉','🍕','🍔','🍟','🍩','🍪','🎂','🍦','🍭','🍿','☕','🧃'],
  'Símbolos': ['🚫','⛔','❌','⭕','❗','❓','⚠️','✅','✔️','✖️','➕','➖','➡️','⬅️','⬆️','⬇️','🔴','🟠','🟡','🟢','🔵','🟣','⚫','⚪','◼️','◻️','💬','💭']
};

function splitGraphemes(str) {
  if (!str) return [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('es', { granularity: 'grapheme' });
    return Array.from(seg.segment(str), s => s.segment).filter(s => s.trim().length > 0);
  }
  return Array.from(str).filter(s => s.trim().length > 0);
}

function isEmojiGrapheme(g) {
  if (!g) return false;
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g) || /^[0-9#*]\uFE0F?\u20E3$/.test(g);
}

function extractLastEmoji(str, ignoreEmoji) {
  const gs = splitGraphemes(String(str || '').trim()).filter(isEmojiGrapheme);
  if (!gs.length) return null;
  if (gs.length >= 2 && ignoreEmoji) {
    const diff = gs.filter(g => g !== ignoreEmoji);
    if (diff.length) return diff[diff.length - 1];
  }
  return gs[gs.length - 1];
}

function setLayerEmoji(em) {
  const clean = extractLastEmoji(em, null);
  if (!clean) return;
  emojiChar.value = clean;
  const l = getActiveLayer();
  if (l && l.type === 'emoji') {
    l.emoji = clean;
    updateLayerGraphic(l);
    renderOverlays();
    renderTimeline();
    pushHistory();
  }
}

const EMOJI_CAT_KEYS = {
  'Caras': 'catFaces',
  'Animales': 'catAnimals',
  'Corazones': 'catHearts',
  'Objetos': 'catObjects',
  'Diversión': 'catFun',
  'Símbolos': 'catSymbols'
};
let activeEmojiCat = 'Caras';
function renderCatalogInto(tabsEl, gridEl, onPick) {
  tabsEl.innerHTML = '';
  Object.keys(EMOJI_CATALOG).forEach(cat => {
    const t = document.createElement('button');
    t.type = 'button';
    t.className = 'emoji-cat-tab' + (cat === activeEmojiCat ? ' active' : '');
    t.textContent = tr(or(EMOJI_CAT_KEYS[cat], cat));
    t.onclick = () => { activeEmojiCat = cat; renderCatalogInto(tabsEl, gridEl, onPick); };
    tabsEl.appendChild(t);
  });
  gridEl.innerHTML = '';
  (EMOJI_CATALOG[activeEmojiCat] || []).forEach(em => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = em;
    b.onclick = () => onPick(em);
    gridEl.appendChild(b);
  });
}

renderCatalogInto(emojiCatTabs, emojiCatGrid, setLayerEmoji);

emojiCatalogBtn.onclick = () => {
  const willOpen = emojiCatalog.classList.contains('hidden');
  emojiCatalog.classList.toggle('hidden', !willOpen);
  if (willOpen) renderCatalogInto(emojiCatTabs, emojiCatGrid, setLayerEmoji);
};

emojiKeyboardBtn.onclick = () => {
  emojiChar.focus();
  try { emojiChar.select(); } catch (e) {}
  showStatus(tr('onlyEmojisHint'));
};

function announceSR(text) {
  if (!srAnnounce || !text) return;
  srAnnounce.textContent = '';
  requestAnimationFrame(() => { srAnnounce.textContent = String(text); });
}
let activeModalEl = null;
let lastModalTriggerEl = null;
function getModalFocusables(modalEl) {
  if (!modalEl) return [];
  return Array.from(modalEl.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not(.hidden), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    .filter((el) => el.offsetParent !== null && !el.closest('.hidden'));
}
function openModalA11y(modalEl, focusTarget) {
  if (!modalEl) return;
  hideMuteTip();
  if (!activeModalEl) lastModalTriggerEl = document.activeElement;
  activeModalEl = modalEl;
  modalEl.classList.remove('hidden');
  modalEl.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => {
    const target = focusTarget || modalEl.querySelector('.modal-close, button:not([disabled]), input:not([disabled]), select:not([disabled])');
    if (target && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch (e) { try { target.focus(); } catch (e2) {} }
    }
  });
}
function closeModalA11y(modalEl) {
  if (!modalEl) return;
  const wasOpen = !modalEl.classList.contains('hidden');
  modalEl.classList.add('hidden');
  modalEl.setAttribute('aria-hidden', 'true');
  if (activeModalEl === modalEl) {
    activeModalEl = null;
    const prev = lastModalTriggerEl;
    lastModalTriggerEl = null;
    if (wasOpen && prev && typeof prev.focus === 'function' && document.contains(prev)) {
      try { prev.focus({ preventScroll: true }); } catch (e) { try { prev.focus(); } catch (e2) {} }
    }
  }
}
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !activeModalEl || activeModalEl.classList.contains('hidden')) return;
  const focusables = getModalFocusables(activeModalEl);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey) {
    if (document.activeElement === first || !activeModalEl.contains(document.activeElement)) {
      e.preventDefault();
      last.focus();
    }
  } else {
    if (document.activeElement === last || !activeModalEl.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }
});

function closeNewEmojiModal() {
  closeModalA11y(emojiPickerModal);
}

let emojiPickCb = null;
function pickNewEmoji(em) {
  const cb = emojiPickCb;
  emojiPickCb = null;
  if (cb) cb(em);
  else createLayer('emoji', { value: em });
}
function openNewEmojiModal(cb) {
  emojiPickCb = typeof cb === 'function' ? cb : null;
  emojiPickerInput.value = '';
  emojiModalHint.textContent = tr('emojiHint');
  emojiModalCatalog.classList.add('hidden');
  openModalA11y(emojiPickerModal, emojiPickerInput);
}

closeEmojiModal.onclick = closeNewEmojiModal;
emojiPickerModal.addEventListener('click', (e) => { if (e.target === emojiPickerModal) closeNewEmojiModal(); });
emojiModalCatalogBtn.onclick = () => {
  const willOpen = emojiModalCatalog.classList.contains('hidden');
  emojiModalCatalog.classList.toggle('hidden', !willOpen);
  if (willOpen) {
    renderCatalogInto(emojiModalCatTabs, emojiModalCatGrid, (em) => {
      closeNewEmojiModal();
      pickNewEmoji(em);
    });
  }
};

let pickerComposing = false;
function handleNewEmojiInput(allowClear) {
  const raw = emojiPickerInput.value;
  if (!raw || !raw.trim()) return;
  const picked = extractLastEmoji(raw, null);
  if (picked) {
    pickerComposing = false;
    emojiPickerInput.value = '';
    emojiPickerInput.blur();
    closeNewEmojiModal();
    pickNewEmoji(picked);
  } else if (allowClear) {
    emojiPickerInput.value = '';
    emojiModalHint.textContent = tr('onlyEmojisHint');
  }
}
emojiPickerInput.addEventListener('compositionstart', () => { pickerComposing = true; });
emojiPickerInput.addEventListener('compositionend', () => { pickerComposing = false; handleNewEmojiInput(true); });
emojiPickerInput.addEventListener('input', (e) => { handleNewEmojiInput(!pickerComposing && !e.isComposing); });

function generateLayerCanvas(layer, k = 1) {
  const s = k > 0 ? k : 1;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (layer.type === 'emoji') {
    const dim = Math.max(16, Math.round(512 * s));
    c.width = dim; c.height = dim;
    ctx.font = (400 * s) + 'px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(or(layer.emoji, '😎'), 256 * s, 280 * s);
    return c;
  }
  const txt = or(or(layer.text, '').trim(), tr('text'));
  const fontSize = 110 * s;
  const fontStr = '900 ' + fontSize + 'px ' + layer.font;
  ctx.font = fontStr;
  const metrics = ctx.measureText(txt);
  const pad = 34 * s;
  c.width = Math.max(Math.ceil(80 * s), Math.ceil(metrics.width + pad * 2));
  c.height = Math.ceil(fontSize * 1.45 + pad);
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const cx = c.width / 2;
  const cy = c.height / 2 + 4 * s;
  if (layer.stroke !== 'none') {
    ctx.strokeStyle = layer.stroke === 'white' ? '#ffffff' : '#000000';
    ctx.lineWidth = 18 * s;
    ctx.strokeText(txt, cx, cy);
  }
  ctx.fillStyle = or(layer.color, '#ffffff');
  ctx.fillText(txt, cx, cy);
  return c;
}

function splitTextRevealSlices(txt, mode) {
  if (!txt) return [''];
  if (mode === 'type-word') {
    const out = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(txt)) !== null) {
      out.push(txt.slice(0, m.index + m[0].length));
    }
    return out.length ? out : [txt];
  }
  let graphemes;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter(I18N ? I18N.getLang() : 'es', { granularity: 'grapheme' });
    graphemes = Array.from(seg.segment(txt), s => s.segment);
  } else {
    graphemes = Array.from(txt);
  }
  const out = [];
  let acc = '';
  for (let i = 0; i < graphemes.length; i++) {
    acc += graphemes[i];
    if (/\S/.test(graphemes[i])) out.push(acc);
  }
  return out.length ? out : [txt];
}

function renderTextPartialCanvas(layer, fullTxt, sliceTxt, canvas, k = 1) {
  const s = k > 0 ? k : 1;
  const c = canvas || document.createElement('canvas');
  const ctx = c.getContext('2d');
  const fontSize = 110 * s;
  const fontStr = '900 ' + fontSize + 'px ' + layer.font;
  ctx.font = fontStr;
  const fullW = ctx.measureText(fullTxt).width;
  const pad = 34 * s;
  const w = Math.max(Math.ceil(80 * s), Math.ceil(fullW + pad * 2));
  const h = Math.ceil(fontSize * 1.45 + pad);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  ctx.clearRect(0, 0, w, h);
  ctx.font = fontStr;
  const isRtl = /[\u0590-\u08FF]/.test(fullTxt);
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const x = isRtl ? (w + fullW) / 2 : (w - fullW) / 2;
  const y = h / 2 + 4 * s;
  if (layer.stroke !== 'none') {
    ctx.strokeStyle = layer.stroke === 'white' ? '#ffffff' : '#000000';
    ctx.lineWidth = 18 * s;
    ctx.strokeText(sliceTxt, x, y);
  }
  ctx.fillStyle = or(layer.color, '#ffffff');
  ctx.fillText(sliceTxt, x, y);
  return c;
}

function getTextRevealSource(layer, t, isEditing, needUrl) {
  if (!layer.media) return null;
  const mode = getTextRevealMode(layer);
  if (!mode || isEditing) {
    return { source: layer.media.source, url: layer.media.url };
  }
  const txt = or(or(layer.text, '').trim(), tr('text'));
  const slices = splitTextRevealSlices(txt, mode);
  const idx = textRevealIndex(layer, t, slices.length);
  if (idx < 0) return { source: layer.media.source, url: layer.media.url };
  const key = mode + '|' + idx + '|' + txt + '|' + layer.font + '|' + layer.color + '|' + layer.stroke;
  if (layer._revealKey !== key) {
    layer._revealCanvas = renderTextPartialCanvas(layer, txt, slices[idx], layer._revealCanvas, 2);
    layer._revealKey = key;
    layer._revealUrl = null;
  }
  if (needUrl && !layer._revealUrl) {
    layer._revealUrl = layer._revealCanvas.toDataURL('image/png');
  }
  return { source: layer._revealCanvas, url: layer._revealUrl };
}

function renderAnimChips(layer) {
  updateAnimTabIndicator(layer);
  const isText = !!(layer && layer.type === 'text');
  const inList = layer ? normalizeAnimList(layer.animIn, isText, false) : [];
  const outList = layer ? normalizeAnimList(layer.animOut, isText, true) : [];
  animDurField.classList.toggle('hidden', !inList.length);
  animDurOutField.classList.toggle('hidden', !outList.length);
  if (censorAnimWarn) {
    const risky = !!(layer && layer.type === 'censor' && (
      inList.length || outList.length
    ));
    censorAnimWarn.classList.toggle('hidden', !risky);
  }
  syncAnimDurUI(layer);
  const build = (container, current, isExit) => {
    container.innerHTML = '';
    ANIM_DEFS.filter(d => (!d.textOnly || isText) && (!d.inOnly || !isExit)).forEach((def) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const on = current.includes(def.id);
      btn.className = 'anim-chip' + (on ? ' is-on' : '');
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = tr(def.key);
      btn.onclick = () => {
        if (exporting || tracking) return;
        const l = getActiveLayer();
        if (!l) return;
        const prop = isExit ? 'animOut' : 'animIn';
        let list = normalizeAnimList(l[prop], l.type === 'text', isExit);
        let added = false;
        if (list.includes(def.id)) {
          list = list.filter(x => x !== def.id);
        } else {
          const conflicts = ANIM_CONFLICTS[def.id] || [];
          list = list.filter(x => !conflicts.includes(x));
          list.push(def.id);
          added = true;
          if (!isExit && (def.id === 'type-char' || def.id === 'type-word') && (Number(l.animDur) || 0.4) <= 0.45) {
            l.animDur = 1.2;
            animDurSlider.value = '1.20';
            animDurVal.textContent = '1.20s';
          }
        }
        l[prop] = list;
        renderAnimChips(l);
        pushHistory();
        if (added && videoLoaded && duration > 0) {
          const origin = (snippetActive && snippetReturnTime !== null) ? snippetReturnTime : curTime;
          const retT = computeSafeEffectReturnTime(l, isExit, origin);
          const dur = clamp(animDurOf(l, isExit) + 0.65, 0.9, 3.7);
          if (!isExit) {
            const sT = clamp(l.start, firstTs, duration);
            playPreviewSnippet(sT, Math.min(l.end, sT + dur), retT);
          } else {
            const sT = Math.max(l.start, l.end - dur);
            playPreviewSnippet(sT, Math.min(duration, l.end + 0.25), retT);
          }
        } else {
          renderOverlays();
        }
      };
      container.appendChild(btn);
    });
  };
  build(animInChips, inList, false);
  build(animOutChips, outList, true);
}

function updateLayerGraphic(layer) {
  if (layer.type === 'censor') return;
  layer._revealKey = '';
  layer._revealUrl = null;
  layer._shownUrl = null;
  if (layer.type === 'image') {
    if (layer.media && layer.media.url) layer.img.src = layer.media.url;
  } else {
    const c = generateLayerCanvas(layer, layer.type === 'text' ? 2 : 1);
    layer.media = { kind: 'static', source: c, width: c.width, height: c.height, url: c.toDataURL('image/png') };
    layer.img.src = layer.media.url;
  }
  if (videoLoaded && hasCleanFrame) updateLayerZoom();
}

function guessImageType(file) {
  if (file.type) return file.type;
  const n = or(file.name, '').toLowerCase();
  if (n.endsWith('.gif')) return 'image/gif';
  if (n.endsWith('.png') ? true : n.endsWith('.apng')) return 'image/png';
  if (n.endsWith('.webp')) return 'image/webp';
  if (n.endsWith('.jpg') ? true : n.endsWith('.jpeg')) return 'image/jpeg';
  return 'image/png';
}

async function loadStaticImage(file, url) {
  try {
    if (window.createImageBitmap) {
      let bmp;
      try {
        bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch (e) {
        bmp = await createImageBitmap(file);
      }
      return { kind: 'static', source: bmp, width: bmp.width, height: bmp.height };
    }
  } catch (e) {}
  const img = new Image();
  img.src = url;
  await img.decode();
  return { kind: 'static', source: img, width: img.naturalWidth, height: img.naturalHeight };
}

function isAnimatedWebpOrApng(buf, type) {
  if (!buf || !buf.byteLength) return false;
  const b = new Uint8Array(buf);
  if (type === 'image/webp' && b.length >= 21) {
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
        b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
      if (b[12] === 0x56 && b[13] === 0x50 && b[14] === 0x38 && b[15] === 0x58 && (b[20] & 0x02)) return true;
      const lim = Math.min(b.length - 4, 128);
      for (let i = 12; i < lim; i++) {
        if (b[i] === 0x41 && b[i + 1] === 0x4E && b[i + 2] === 0x49 && b[i + 3] === 0x4D) return true;
      }
    }
    return false;
  }
  if (type === 'image/png' && b.length >= 16) {
    if (b[0] !== 0x89 || b[1] !== 0x50 || b[2] !== 0x4E || b[3] !== 0x47 ||
        b[4] !== 0x0D || b[5] !== 0x0A || b[6] !== 0x1A || b[7] !== 0x0A) return false;
    let p = 8;
    while (p + 8 <= b.length) {
      const len = ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
      const tag = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
      if (tag === 'acTL') return true;
      if (tag === 'IDAT' || tag === 'IEND') return false;
      const next = p + 12 + len;
      if (next <= p) break;
      p = next;
    }
  }
  return false;
}

async function staticUrlFromSource(src) {
  const w = src.width || src.naturalWidth;
  const h = src.height || src.naturalHeight;
  if (!(w > 0 && h > 0)) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(src, 0, 0, w, h);
  const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
  c.width = 0;
  c.height = 0;
  return blob ? URL.createObjectURL(blob) : null;
}

async function decodeImageFile(file) {
  let url = URL.createObjectURL(file);
  const type = guessImageType(file);
  const MAX_FRAMES = 900;
  const MAX_ANIM_BYTES = (IS_IOS || measuredSlow || (navigator.deviceMemory && navigator.deviceMemory <= 4)) ? 64 * 1024 * 1024 : 192 * 1024 * 1024;
  let fileBuf = null;
  try {
    if (type !== 'image/jpeg' && typeof window.ImageDecoder === 'function') {
      try {
        const supported = await ImageDecoder.isTypeSupported(type);
        if (supported) {
          if (!fileBuf) fileBuf = await file.arrayBuffer();
          const dec = new ImageDecoder({ data: fileBuf, type: type });
          await dec.tracks.ready;
          try { await dec.completed; } catch (e) {}
          const track = dec.tracks.selectedTrack;
          const n = Math.min(MAX_FRAMES, track ? track.frameCount : 1);
          if (n > 1) {
            const frames = [];
            let acc = 0;
            let usedBytes = 0;
            let truncated = (track && track.frameCount > MAX_FRAMES);
            for (let i = 0; i < n; i++) {
              const res = await dec.decode({ frameIndex: i });
              const vf = res.image;
              const fb = (vf.displayWidth || vf.codedWidth || 1) * (vf.displayHeight || vf.codedHeight || 1) * 4;
              if (frames.length > 0 && usedBytes + fb > MAX_ANIM_BYTES) {
                vf.close();
                truncated = true;
                break;
              }
              usedBytes += fb;
              const d = vf.duration ? vf.duration / 1e6 : 0.1;
              const bmp = await createImageBitmap(vf);
              vf.close();
              acc += d > 0.015 ? d : 0.1;
              frames.push({ source: bmp, end: acc });
            }
            dec.close();
            if (truncated) showStatus(tr('animImageTruncated'));
            return { kind: 'anim', frames: frames, total: acc, width: frames[0].source.width, height: frames[0].source.height, url: url };
          }
          dec.close();
        }
      } catch (e) {
        console.warn('ImageDecoder falló, usando respaldo', e);
      }
    }

    if (type === 'image/gif' && window.TapaGif) {
      try {
        if (!fileBuf) fileBuf = await file.arrayBuffer();
        const g = TapaGif.decode(fileBuf, { maxFrames: MAX_FRAMES, maxBytes: MAX_ANIM_BYTES });
        if (g.frames.length > 1) {
          const frames = [];
          let acc = 0;
          const list = g.frames.slice(0, MAX_FRAMES);
          for (let i = 0; i < list.length; i++) {
            const f = list[i];
            let src;
            if (window.createImageBitmap) src = await createImageBitmap(f.imageData);
            else {
              src = document.createElement('canvas');
              src.width = g.width; src.height = g.height;
              src.getContext('2d').putImageData(f.imageData, 0, 0);
            }
            f.imageData = null;
            acc += f.delay;
            frames.push({ source: src, end: acc });
          }
          if (g.truncated) showStatus(tr('animImageTruncated'));
          return { kind: 'anim', frames: frames, total: acc, width: g.width, height: g.height, url: url };
        }
      } catch (e) {
        console.warn('Decodificador GIF de respaldo falló', e);
      }
    }

    const st = await loadStaticImage(file, url);
    if (type === 'image/gif' || type === 'image/webp' || type === 'image/png') {
      let isAnim = type === 'image/gif';
      if (!isAnim) {
        try {
          if (!fileBuf) fileBuf = await file.arrayBuffer();
          isAnim = isAnimatedWebpOrApng(fileBuf, type);
        } catch (e) {}
      }
      if (isAnim) {
        try {
          const staticUrl = await staticUrlFromSource(st.source);
          if (staticUrl) {
            URL.revokeObjectURL(url);
            url = staticUrl;
          }
        } catch (e) {}
        showStatus(tr('animFallbackStatic'));
      }
    }
    st.url = url;
    return st;
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function defaultSize(type) {
  if (type === 'censor') return 0.24;
  if (type === 'emoji') return 0.18;
  if (type === 'text') return 0.40;
  return 0.30;
}

function syncSizeUI(layer) {
  if (!layer) return;
  sizeSlider.value = layer.pos.size;
  sizeSliderVal.textContent = Math.round(layer.pos.size * 100) + '%';
}
function syncRotUI(layer) {
  if (!layer) return;
  const r = Math.round(Number(layer.pos.rot) || 0);
  rotSlider.value = String(clamp(r, -180, 180));
  rotSliderVal.textContent = r + '°';
}

function syncLayerTimeInputs(layer) {
  if (!layer) return;
  const maxStr = duration > 0 ? duration.toFixed(1) : '';
  if (layerStartInput) {
    layerStartInput.max = maxStr;
    if (document.activeElement !== layerStartInput) layerStartInput.value = layer.start.toFixed(1);
  }
  if (layerEndInput) {
    layerEndInput.max = maxStr;
    if (document.activeElement !== layerEndInput) layerEndInput.value = layer.end.toFixed(1);
  }
  if (voiceStartInput) {
    voiceStartInput.max = maxStr;
    if (document.activeElement !== voiceStartInput) voiceStartInput.value = layer.start.toFixed(1);
  }
  if (voiceEndInput) {
    voiceEndInput.max = maxStr;
    if (document.activeElement !== voiceEndInput) voiceEndInput.value = layer.end.toFixed(1);
  }
}

function syncCoordInputs(layer) {
  if (!layer) return;
  if (document.activeElement !== posXInput) posXInput.value = (layer.pos.x * 100).toFixed(1);
  if (document.activeElement !== posYInput) posYInput.value = (layer.pos.y * 100).toFixed(1);
  if (document.activeElement !== posSizeInput) posSizeInput.value = String(Math.round(layer.pos.size * 100));
  syncLayerTimeInputs(layer);
}

function createLayer(type, opts) {
  opts = or(opts, {});
  const id = nextId++;
  const isVoice = type === 'voice';
  let el = null;
  let img = null;
  if (!isVoice) {
    el = document.createElement('div');
    el.className = 'layer-item' + (type === 'censor' ? ' type-censor' : '');
    el.dataset.id = String(id);
    img = document.createElement('img');
    img.draggable = false;
    img.alt = '';
    el.appendChild(img);
    const knob = document.createElement('div');
    knob.className = 'resize-knob';
    el.appendChild(knob);
    const rotKnob = document.createElement('div');
    rotKnob.className = 'rotate-knob';
    rotKnob.title = tr('rotation');
    rotKnob.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';
    el.appendChild(rotKnob);
    stage.appendChild(el);
  }

  const curT = videoLoaded ? curTime : 0;
  const endT = duration > 0 ? duration : 10;
  const size = opts.size ? opts.size : defaultSize(type);
  const rot = normDeg(opts.rot || 0);
  const voiceStart = isVoice ? Math.max(0, opts.start !== undefined ? Number(opts.start) : curT) : Math.min(curT, Math.max(0, endT - 0.5));
  const voiceEnd = isVoice ? Math.max(voiceStart + 0.1, opts.end !== undefined ? Number(opts.end) : Math.min(endT, voiceStart + 2.0)) : endT;
  const initStart = isVoice ? voiceStart : (type === 'censor' ? 0 : Math.min(curT, Math.max(0, endT - 0.5)));
  const initEnd = isVoice ? Math.min(endT, voiceEnd) : endT;

  const layer = {
    id: id,
    type: type,
    censorMode: or(opts.censorMode, 'blur'),
    censorShape: or(opts.censorShape, 'oval'),
    censorStrength: opts.censorStrength !== undefined ? opts.censorStrength : 90,
    censorAspect: opts.censorAspect !== undefined ? opts.censorAspect : 1.25,
    voiceMode: VoiceFx ? VoiceFx.normalizeVoiceMode(opts.voiceMode) : 'mute',
    voiceStyle: VoiceFx ? VoiceFx.normalizeVoiceStyle(opts.voiceStyle) : 'medium',
    voiceSeed: VoiceFx ? VoiceFx.normalizeVoiceSeed(opts.voiceSeed !== undefined ? opts.voiceSeed : VoiceFx.newVoiceSeed()) : 133742,
    emoji: type === 'emoji' ? or(opts.value, '😎') : '😎',
    text: type === 'text' ? or(opts.value, tr('text')) : tr('text'),
    font: 'system-ui, -apple-system, sans-serif',
    color: '#ffffff',
    stroke: 'black',
    fileName: or(opts.fileName, ''),
    file: or(opts.file, null),
    media: or(opts.media, null),
    start: initStart,
    end: initEnd,
    untouchedEnd: isVoice ? (opts.untouchedEnd === true) : true,
    pos: { x: 0.5, y: 0.5, size: size, rot: rot },
    animIn: isVoice ? [] : normalizeAnimList(opts.animIn, type === 'text', false),
    animOut: isVoice ? [] : normalizeAnimList(opts.animOut, type === 'text', true),
    animDur: opts.animDur !== undefined ? clamp(Number(opts.animDur) || 0.4, 0.15, 3.0) : 0.4,
    animDurOut: animDurOf({ animDur: opts.animDur, animDurOut: opts.animDurOut }, true),
    motionCurve: normalizeMotionCurve(opts.motionCurve),
    person: opts.person || null,
    off: !!opts.off,
    hiddenRanges: isVoice ? [] : normalizeHiddenRanges(opts.hiddenRanges, initStart, initEnd),
    keyframes: isVoice ? [] : [{ time: +curT.toFixed(3), x: 0.5, y: 0.5, size: size, rot: rot }],
    prevKeyframes: null,
    _revealKey: '',
    _revealCanvas: null,
    _revealUrl: null,
    el: el,
    img: img
  };
  if (isVoice || type === 'censor') {
    // sin imagen auxiliar
  } else if (type !== 'image') {
    updateLayerGraphic(layer);
  } else if (layer.media) {
    img.src = layer.media.url;
  }

  const knob = el ? el.querySelector('.resize-knob') : null;
  const rotKnob = el ? el.querySelector('.rotate-knob') : null;
  let dragOffset = null;
  if (el) el.addEventListener('pointerdown', (e) => {
    if (exporting || tracking || holdMenuOpen) return;
    if (e.target === knob || e.target === rotKnob || rotKnob.contains(e.target)) return;
    if (pinchState || blockSingleTouch) return;
    e.preventDefault();
    if (snippetActive) cancelPreviewSnippet(false);
    if (playing) pause();
    selectLayer(layer.id);
    const rect = preview.getBoundingClientRect();
    dragOffset = {
      dx: (e.clientX - rect.left) / rect.width - layer.pos.x,
      dy: (e.clientY - rect.top) / rect.height - layer.pos.y
    };
    draggingLayer = layer;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
  });
  if (el) el.addEventListener('pointermove', (e) => {
    if (pinchState || blockSingleTouch || holdMenuOpen) return;
    if (draggingLayer !== layer || !dragOffset) return;
    const rect = preview.getBoundingClientRect();
    if (!rect.width) return;
    layer.pos.x = clamp((e.clientX - rect.left) / rect.width - dragOffset.dx, 0, 1);
    layer.pos.y = clamp((e.clientY - rect.top) / rect.height - dragOffset.dy, 0, 1);
    commitPose(layer);
    syncCoordInputs(layer);
    scheduleOverlayRender();
  });
  const endDrag = () => {
    if (draggingLayer === layer) { draggingLayer = null; dragOffset = null; renderOverlays(); renderTimeline(); renderKfList(); pushHistory(); }
  };
  if (el) {
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('lostpointercapture', endDrag);
  }

  let resizing = false;
  if (knob) knob.addEventListener('pointerdown', (e) => {
    if (exporting || tracking || holdMenuOpen) return;
    if (pinchState || blockSingleTouch) return;
    e.preventDefault();
    e.stopPropagation();
    if (snippetActive) cancelPreviewSnippet(false);
    if (playing) pause();
    selectLayer(layer.id);
    resizing = true;
    draggingLayer = layer;
    try { knob.setPointerCapture(e.pointerId); } catch (err) {}
  });
  if (knob) knob.addEventListener('pointermove', (e) => {
    if (pinchState || blockSingleTouch) return;
    if (!resizing) return;
    const rect = preview.getBoundingClientRect();
    if (!rect.width) return;
    const cx = rect.left + layer.pos.x * rect.width;
    const cy = rect.top + layer.pos.y * rect.height;
    const ar = layer.type === 'censor'
      ? layer.censorAspect
      : (layer.media && layer.media.width ? layer.media.height / layer.media.width : 1);
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const rotRad = -(Number(layer.pos.rot) || 0) * Math.PI / 180;
    const lx = dx * Math.cos(rotRad) - dy * Math.sin(rotRad);
    const ly = dx * Math.sin(rotRad) + dy * Math.cos(rotRad);
    const halfW = Math.max(Math.abs(lx), Math.abs(ly) / Math.max(0.05, ar));
    layer.pos.size = clamp((halfW * 2) / rect.width, 0.03, 1.2);
    syncSizeUI(layer);
    commitPose(layer);
    syncCoordInputs(layer);
    scheduleOverlayRender();
  });
  const endResize = () => {
    if (!resizing) return;
    resizing = false;
    draggingLayer = null;
    renderOverlays();
    renderTimeline();
    renderKfList();
    pushHistory();
  };
  if (knob) {
    knob.addEventListener('pointerup', endResize);
    knob.addEventListener('pointercancel', endResize);
    knob.addEventListener('lostpointercapture', endResize);
  }

  let rotating = false;
  let rotStartAng = 0;
  let rotOrigDeg = 0;
  if (rotKnob) rotKnob.addEventListener('pointerdown', (e) => {
    if (exporting || tracking || holdMenuOpen) return;
    if (pinchState || blockSingleTouch) return;
    e.preventDefault();
    e.stopPropagation();
    if (snippetActive) cancelPreviewSnippet(false);
    if (playing) pause();
    selectLayer(layer.id);
    const rect = preview.getBoundingClientRect();
    if (!rect.width) return;
    const cx = rect.left + layer.pos.x * rect.width;
    const cy = rect.top + layer.pos.y * rect.height;
    rotating = true;
    rotStartAng = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
    rotOrigDeg = Number(layer.pos.rot) || 0;
    draggingLayer = layer;
    try { rotKnob.setPointerCapture(e.pointerId); } catch (err) {}
  });
  if (rotKnob) rotKnob.addEventListener('pointermove', (e) => {
    if (pinchState || blockSingleTouch || !rotating) return;
    const rect = preview.getBoundingClientRect();
    if (!rect.width) return;
    const cx = rect.left + layer.pos.x * rect.width;
    const cy = rect.top + layer.pos.y * rect.height;
    const ang = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
    let next = normDeg(rotOrigDeg + (ang - rotStartAng));
    if (e.shiftKey) {
      next = normDeg(Math.round(next / 15) * 15);
    } else {
      for (const s of [0, 90, -90, 180]) {
        if (Math.abs(next - s) <= 3 || (s === 180 && Math.abs(next + 180) <= 3)) {
          next = s;
          break;
        }
      }
    }
    layer.pos.rot = next;
    syncRotUI(layer);
    commitPose(layer);
    scheduleOverlayRender();
  });
  const endRotate = () => {
    if (!rotating) return;
    rotating = false;
    draggingLayer = null;
    renderOverlays();
    renderTimeline();
    renderKfList();
    pushHistory();
  };
  if (rotKnob) {
    rotKnob.addEventListener('pointerup', endRotate);
    rotKnob.addEventListener('pointercancel', endRotate);
    rotKnob.addEventListener('lostpointercapture', endRotate);
  }

  layers.push(layer);
  if (isVoice) drawAudioWaveform();
  if (!opts.noSelect) selectLayer(id);
  if (!opts.skipHistory) {
    pushHistory();
    announceSR(tr(type === 'censor' ? 'selCensor' : (type === 'voice' ? 'selVoice' : (type === 'emoji' ? 'selEmoji' : (type === 'text' ? 'selText' : 'selImage')))));
  }
  return layer;
}

function getActiveLayer() { return or(layers.find(l => l.id === activeLayerId), null); }

function selectLayer(id) {
  resetMoveAllAnchor();
  if (id !== activeLayerId) editingHiddenIdx = -1;
  activeLayerId = id;
  const l = getActiveLayer();
  const isVoice = !!(l && l.type === 'voice');
  sizeBar.classList.toggle('hidden', !l || isVoice);
  inspector.classList.toggle('hidden', !l);
  if (l) {
    censorControls.classList.toggle('hidden', l.type !== 'censor');
    emojiControls.classList.toggle('hidden', l.type !== 'emoji');
    textControls.classList.toggle('hidden', l.type !== 'text');
    imageControls.classList.toggle('hidden', l.type !== 'image');
    if (voiceControls) voiceControls.classList.toggle('hidden', !isVoice);
    centerXBtn.classList.toggle('hidden', l.type === 'censor' || isVoice);
    if (inspTrackRow) inspTrackRow.classList.toggle('hidden', isVoice);
    if (inspTabsEl) inspTabsEl.classList.toggle('hidden', isVoice);
    if (isVoice) {
      moveScopeField.classList.add('hidden');
      panelPoints.classList.add('hidden');
      panelAnim.classList.add('hidden');
      panelCoords.classList.add('hidden');
    } else if (activeInspTab) {
      if (isPhotoMode() && (activeInspTab === 'points' || activeInspTab === 'anim')) activeInspTab = null;
      panelPoints.classList.toggle('hidden', activeInspTab !== 'points');
      panelAnim.classList.toggle('hidden', activeInspTab !== 'anim');
      panelCoords.classList.toggle('hidden', activeInspTab !== 'coords');
    }
    const titleMap = { censor: tr('selCensor'), emoji: tr('selEmoji'), text: tr('selText'), image: tr('selImage'), voice: tr('selVoice') };
    inspectorTitle.textContent = or(titleMap[l.type], tr('selLayer'));
    inspector.dataset.type = l.type;
    if (l.type === 'censor') {
      censorMode.value = l.censorMode;
      censorShape.value = l.censorShape;
      censorStrength.value = String(l.censorStrength);
      censorStrengthVal.textContent = l.censorStrength + '%';
      censorAspect.value = String(l.censorAspect);
      censorAspectVal.textContent = Number(l.censorAspect).toFixed(2) + '×';
      censorStrength.closest('.slider-row').classList.toggle('hidden', l.censorMode === 'solid');
      syncCensorStrengthWarn(l);
    } else if (l.type === 'voice') {
      if (voiceMode) voiceMode.value = VoiceFx ? VoiceFx.normalizeVoiceMode(l.voiceMode) : 'mute';
      syncVoiceStyleUI(l);
      syncLayerTimeInputs(l);
    } else if (l.type === 'emoji') {
      emojiChar.value = l.emoji;
    } else if (l.type === 'text') {
      textInput.value = l.text;
      fontSelect.value = l.font;
      textColor.value = l.color;
      strokeSelect.value = l.stroke;
    } else {
      imageNameLabel.textContent = or(l.fileName, tr('imgGif')) + (l.media && l.media.kind === 'anim' ? ' · ' + tr('animFramesInfo', { n: l.media.frames.length }) : '');
    }
    if (!isVoice) {
      syncSizeUI(l);
      syncRotUI(l);
      syncCoordInputs(l);
      renderAnimChips(l);
      renderMotionCurveChips(l);
      const ad = clamp(Number(l.animDur) || 0.4, 0.15, 3.0);
      animDurSlider.value = String(ad);
      animDurVal.textContent = ad.toFixed(2) + 's';
    }
  } else {
    if (voiceControls) voiceControls.classList.add('hidden');
    if (inspTrackRow) inspTrackRow.classList.remove('hidden');
    if (inspTabsEl) inspTabsEl.classList.remove('hidden');
    renderAnimChips(null);
    renderMotionCurveChips(null);
  }
  syncSegmentedControls();
  syncActiveLayerControls();
  syncLayerTypeUI();
  updateVideoTrackSelectionUI();
  updateClearWorkBtn();
  renderTimeline();
  muestraPistaActiva();
  renderKfList();
  renderVisRanges();
  updateKfButtonState();
  updateVisAndSplitControls();
  renderOverlays();
  onSelection();
}

const KF_EPS = 0.06;
function findNearKf(layer, t) { return or(layer.keyframes.find(k => Math.abs(k.time - t) < KF_EPS), null); }

function punchLostRanges(ranges, t) {
  if (!Array.isArray(ranges) || !ranges.length) return [];
  const lo = t - 0.35, hi = t + 0.35;
  const out = [];
  for (let i = 0; i < ranges.length; i++) {
    const a = Number(ranges[i][0]) || 0;
    const b = Number(ranges[i][1]) || 0;
    if (b <= lo || a >= hi) {
      if (b > a) out.push([+a.toFixed(3), +b.toFixed(3)]);
    } else {
      if (lo - a >= 0.25) out.push([+a.toFixed(3), +lo.toFixed(3)]);
      if (b - hi >= 0.25) out.push([+hi.toFixed(3), +b.toFixed(3)]);
    }
  }
  return out;
}

function commitPose(layer) {
  const t = curTime;
  const r = normDeg(layer.pos.rot || 0);
  if (moveAllPoints && layer.keyframes.length > 1) {
    if (!moveAllAnchor || moveAllAnchor.layerId !== layer.id || Math.abs(moveAllAnchor.t - t) > 1e-4 || moveAllAnchor.kfs.length !== layer.keyframes.length) {
      const kfs = layer.keyframes.map((k) => ({ time: k.time, x: k.x, y: k.y, size: k.size, rot: Number(k.rot) || 0 }));
      moveAllAnchor = {
        layerId: layer.id,
        t: t,
        base: interpolate(kfs, t, layer.pos, layer.motionCurve),
        kfs: kfs
      };
    }
    const base = moveAllAnchor.base;
    const dx = layer.pos.x - base.x;
    const dy = layer.pos.y - base.y;
    const fs = layer.pos.size / Math.max(0.01, base.size);
    const dr = normDeg(r - base.rot);
    for (let i = 0; i < layer.keyframes.length; i++) {
      const src = moveAllAnchor.kfs[i];
      const dst = layer.keyframes[i];
      dst.x = clamp(src.x + dx, 0, 1);
      dst.y = clamp(src.y + dy, 0, 1);
      dst.size = clamp(src.size * fs, 0.03, 1.2);
      dst.rot = normDeg(src.rot + dr);
    }
    return;
  }
  if (layer.lostRanges && layer.lostRanges.length) {
    const prevSig = JSON.stringify(layer.lostRanges);
    const nextLost = punchLostRanges(layer.lostRanges, t);
    layer.lostRanges = nextLost.length ? nextLost : null;
    if (JSON.stringify(layer.lostRanges || []) !== prevSig && layer.id === activeLayerId) renderVisRanges();
  }
  const near = findNearKf(layer, t);
  if (near) {
    near.x = layer.pos.x; near.y = layer.pos.y; near.size = layer.pos.size; near.rot = r;
  } else if (layer.keyframes.length === 0) {
    layer.keyframes.push({ time: +t.toFixed(3), x: layer.pos.x, y: layer.pos.y, size: layer.pos.size, rot: r });
  } else if (layer.keyframes.length === 1) {
    const k = layer.keyframes[0];
    k.x = layer.pos.x; k.y = layer.pos.y; k.size = layer.pos.size; k.rot = r;
  } else {
    layer.keyframes.push({ time: +t.toFixed(3), x: layer.pos.x, y: layer.pos.y, size: layer.pos.size, rot: r });
    layer.keyframes.sort((a, b) => a.time - b.time);
    renderTimeline();
    renderKfList();
    updateKfButtonState();
  }
}

const MOTION_CURVES = [
  { id: 'linear', labelKey: 'curveLinear', icon: '<svg class="ico" width="14" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 10L14 2"/></svg>' },
  { id: 'easeIn', labelKey: 'curveEaseIn', icon: '<svg class="ico" width="14" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 10Q10 10 14 2"/></svg>' },
  { id: 'easeOut', labelKey: 'curveEaseOut', icon: '<svg class="ico" width="14" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 10Q6 2 14 2"/></svg>' },
  { id: 'easeInOut', labelKey: 'curveEaseInOut', icon: '<svg class="ico" width="14" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 10C7 10 9 2 14 2"/></svg>' },
  { id: 'arc', labelKey: 'curveArc', icon: '<svg class="ico" width="14" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 10Q8 -1 14 10"/></svg>' }
];

function renderMotionCurveChips(layer) {
  if (!motionCurveChips) return;
  motionCurveChips.innerHTML = '';
  const activeCurve = layer ? normalizeMotionCurve(layer.motionCurve) : 'linear';
  MOTION_CURVES.forEach((mc) => {
    const b = document.createElement('button');
    b.type = 'button';
    const isOn = activeCurve === mc.id;
    b.className = 'anim-chip' + (isOn ? ' is-on' : '');
    b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
    b.disabled = !layer;
    b.innerHTML = mc.icon + '<span>' + escapeHtml(tr(mc.labelKey)) + '</span>';
    b.onclick = () => {
      if (exporting || tracking) return;
      const l = getActiveLayer();
      if (!l) return;
      l.motionCurve = mc.id;
      renderMotionCurveChips(l);
      syncPositionsFromTime();
      repaintPreview(true);
      renderOverlays();
      pushHistory();
      announceSR(tr('motionCurveLabel') + ': ' + tr(mc.labelKey));
      if (videoLoaded && duration > 0 && l.keyframes.length >= 2) {
        const refT = (snippetActive && snippetReturnTime !== null) ? snippetReturnTime : curTime;
        let prevIdx = -1;
        for (let i = 0; i < l.keyframes.length; i++) {
          if (l.keyframes[i].time < refT - 0.02) prevIdx = i;
        }
        const i0 = (prevIdx >= 0 && prevIdx + 1 < l.keyframes.length) ? prevIdx : 0;
        const segStart = l.keyframes[i0].time;
        const segEnd = l.keyframes[i0 + 1].time;
        playPreviewSnippet(segStart, Math.min(segEnd, segStart + 2.4));
      }
    };
    motionCurveChips.appendChild(b);
  });
}

function updateKfNavButtons() {
  const busy = loading || exporting || tracking;
  const l = getActiveLayer();
  const kfs = l ? l.keyframes : [];
  prevKfBtn.disabled = busy || !videoLoaded || !kfs.some(k => k.time < curTime - 0.02);
  nextKfBtn.disabled = busy || !videoLoaded || !kfs.some(k => k.time > curTime + 0.02);
}

let activeInspTab = null;
function setInspectorTab(tab) {
  activeInspTab = (activeInspTab === tab) ? null : tab;
  panelPoints.classList.toggle('hidden', activeInspTab !== 'points');
  panelAnim.classList.toggle('hidden', activeInspTab !== 'anim');
  panelCoords.classList.toggle('hidden', activeInspTab !== 'coords');
  tabPointsBtn.classList.toggle('active', activeInspTab === 'points');
  tabAnimBtn.classList.toggle('active', activeInspTab === 'anim');
  tabCoordsBtn.classList.toggle('active', activeInspTab === 'coords');
  tabPointsBtn.setAttribute('aria-selected', activeInspTab === 'points' ? 'true' : 'false');
  tabAnimBtn.setAttribute('aria-selected', activeInspTab === 'anim' ? 'true' : 'false');
  tabCoordsBtn.setAttribute('aria-selected', activeInspTab === 'coords' ? 'true' : 'false');
  if (activeInspTab === 'points') scrollCurrentChipIntoView();
}
function updateAnimTabIndicator(l) {
  const hasAnim = !!(l && (normalizeAnimList(l.animIn, l.type === 'text', false).length || normalizeAnimList(l.animOut, l.type === 'text', true).length));
  tabAnimBtn.classList.toggle('has-value', hasAnim);
}
tabPointsBtn.onclick = () => setInspectorTab('points');
tabAnimBtn.onclick = () => setInspectorTab('anim');
tabCoordsBtn.onclick = () => setInspectorTab('coords');
 
function scrollCurrentChipIntoView() {
  if (panelPoints.classList.contains('hidden')) return;
  const chip = kfList.querySelector('.kf-chip.current');
  if (!chip) return;
  kfList.scrollTop = chip.offsetTop - kfList.clientHeight / 2 + chip.offsetHeight / 2;
}

function jumpToPrevKf() {
  const l = getActiveLayer();
  if (!l || !videoLoaded || loading || exporting || tracking) return;
  let target = null;
  for (let i = l.keyframes.length - 1; i >= 0; i--) {
    if (l.keyframes[i].time < curTime - 0.02) { target = l.keyframes[i]; break; }
  }
  if (!target) return;
  seekTo(target.time);
  renderTimeline();
  renderKfList();
  scrollCurrentChipIntoView();
}

function jumpToNextKf() {
  const l = getActiveLayer();
  if (!l || !videoLoaded || loading || exporting || tracking) return;
  const target = l.keyframes.find(k => k.time > curTime + 0.02);
  if (!target) return;
  seekTo(target.time);
  renderTimeline();
  renderKfList();
  scrollCurrentChipIntoView();
}

prevKfBtn.onclick = jumpToPrevKf;
nextKfBtn.onclick = jumpToNextKf;

togglePathBtn.onclick = () => {
  if (exporting || tracking) return;
  showMotionPath = !showMotionPath;
  try { localStorage.setItem(SHOW_PATH_KEY, showMotionPath ? '1' : '0'); } catch (e) {}
  updatePathToggleUI();
  renderOverlays();
  if (showMotionPath) {
    const hasPath = layers.some(l => l.keyframes && l.keyframes.length >= 2);
    showStatus(hasPath ? tr('pathVisible') : tr('pathEmptyHint'));
  } else {
    showStatus(tr('pathHidden'));
  }
};

window.addEventListener('keydown', (e) => {
  if (exporting || tracking) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target && e.target.tagName ? e.target.tagName : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.key === '[' || e.key === ',') { e.preventDefault(); jumpToPrevKf(); }
  else if (e.key === ']' || e.key === '.') { e.preventDefault(); jumpToNextKf(); }
});

let lastKfBtnKey = '';
function updateKfButtonState() {
  const l = getActiveLayer();
  const isVoice = !!(l && l.type === 'voice');
  const near = l && !isVoice ? findNearKf(l, curTime) : null;
  const key = !l || isVoice ? 'none' : (near && l.keyframes.length > 1 ? 'on' : 'off');
  if (key !== lastKfBtnKey) {
    lastKfBtnKey = key;
    if (key === 'on') {
      kfToggleBtn.innerHTML = ICON_PIN + '<span>' + escapeHtml(tr('removePoint')) + '</span>';
      kfToggleBtn.classList.add('on-kf');
    } else {
      kfToggleBtn.innerHTML = ICON_PIN + '<span>' + escapeHtml(tr('addPoint')) + '</span>';
      kfToggleBtn.classList.remove('on-kf');
    }
  }
  kfToggleBtn.disabled = loading || exporting || tracking || !l || isVoice || !!(near && l.keyframes.length <= 1);
  updateKfNavButtons();
  updateVisAndSplitControls();
}

kfToggleBtn.onclick = () => {
  if (exporting || tracking) return;
  const l = getActiveLayer();
  if (!l) return;
  if (playing) pause();
  const t = +curTime.toFixed(3);
  const idx = l.keyframes.findIndex(k => Math.abs(k.time - t) < KF_EPS);
  if (idx !== -1) {
    if (l.keyframes.length > 1) { l.keyframes.splice(idx, 1); announceSR(tr('removePoint')); }
  } else {
    l.keyframes.push({ time: t, x: l.pos.x, y: l.pos.y, size: l.pos.size, rot: normDeg(l.pos.rot || 0) });
    l.keyframes.sort((a, b) => a.time - b.time);
    announceSR(tr('addPoint'));
  }
  syncPositionsFromTime();
  renderTimeline();
  renderKfList();
  updateKfButtonState();
  pushHistory();
};

function syncPositionsFromTime() {
  const t = curTime;
  layers.forEach(l => {
    if (l.type !== 'voice' && draggingLayer !== l && l.keyframes.length > 0) l.pos = interpolate(l.keyframes, t, l.pos, l.motionCurve);
  });
  const active = getActiveLayer();
  if (active && active.type !== 'voice' && draggingLayer !== active) {
    syncSizeUI(active);
    syncRotUI(active);
    syncCoordInputs(active);
  }
  renderOverlays();
}

let lastPathSig = '';
let lastPathPlayKey = '';
function renderMotionPath(rect) {
  if (!showMotionPath || !videoLoaded || activeLayerId === null || !rect || rect.width <= 10 || rect.height <= 10) {
    lastPathPlayKey = '';
    if (lastPathSig === 'EMPTY') return;
    lastPathSig = 'EMPTY';
    pathOverlay.innerHTML = '';
    pathOverlay.classList.add('hidden');
    return;
  }
  const W = rect.width;
  const H = rect.height;
  const playKey = W.toFixed(1) + 'x' + H.toFixed(1) + '|' + activeLayerId;
  if (playing && playKey === lastPathPlayKey) return;
  lastPathPlayKey = playKey;
  let sig = W.toFixed(1) + 'x' + H.toFixed(1) + '|' + String(activeLayerId);
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if (!l.keyframes || l.keyframes.length < 2) continue;
    sig += ';' + l.id + ':' + l.type + ':' + normalizeMotionCurve(l.motionCurve) + ':';
    for (let j = 0; j < l.keyframes.length; j++) {
      const k = l.keyframes[j];
      const isCur = (l.id === activeLayerId && Math.abs(k.time - curTime) < KF_EPS) ? 1 : 0;
      sig += k.time.toFixed(2) + ',' + k.x.toFixed(3) + ',' + k.y.toFixed(3) + ',' + isCur + '|';
    }
  }
  if (sig === lastPathSig) return;
  lastPathSig = sig;
  pathOverlay.classList.remove('hidden');
  pathOverlay.setAttribute('viewBox', '0 0 ' + W.toFixed(1) + ' ' + H.toFixed(1));
  pathOverlay.innerHTML = '';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(k => el.setAttribute(k, String(attrs[k])));
    return el;
  };
  const colors = { censor: '#22d3ee', emoji: '#facc15', text: '#fb923c', image: '#a78bfa' };

  const samplePathPts = (l) => {
    const curve = normalizeMotionCurve(l.motionCurve);
    if (curve !== 'arc') {
      return l.keyframes.map(k => (k.x * W).toFixed(1) + ',' + (k.y * H).toFixed(1)).join(' ');
    }
    const out = [];
    const steps = 10;
    for (let i = 0; i < l.keyframes.length - 1; i++) {
      const k1 = l.keyframes[i], k2 = l.keyframes[i + 1];
      for (let s = 0; s < steps; s++) {
        const segT = k1.time + (k2.time - k1.time) * (s / steps);
        const pt = interpolate(l.keyframes, segT, l.pos, curve);
        out.push((pt.x * W).toFixed(1) + ',' + (pt.y * H).toFixed(1));
      }
    }
    const last = l.keyframes[l.keyframes.length - 1];
    out.push((last.x * W).toFixed(1) + ',' + (last.y * H).toFixed(1));
    return out.join(' ');
  };

  const ordered = layers.filter(l => l.id !== activeLayerId).concat(layers.filter(l => l.id === activeLayerId));
  ordered.forEach(l => {
    if (!l.keyframes || l.keyframes.length < 2) return;
    const isAct = l.id === activeLayerId;
    const curve = normalizeMotionCurve(l.motionCurve);
    const pts = samplePathPts(l);
    const strokeCol = isAct ? '#00d2d3' : or(colors[l.type], '#9ca3af');

    if (isAct) {
      pathOverlay.appendChild(mk('polyline', {
        points: pts,
        fill: 'none',
        stroke: 'rgba(0,0,0,0.72)',
        'stroke-width': '4.2',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }));
      pathOverlay.appendChild(mk('polyline', {
        points: pts,
        fill: 'none',
        stroke: strokeCol,
        'stroke-width': '2.2',
        'stroke-dasharray': '6 4',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }));

      for (let i = 0; i < l.keyframes.length - 1; i++) {
        const k1 = l.keyframes[i], k2 = l.keyframes[i + 1];
        const span = k2.time - k1.time;
        const approxLen = Math.hypot((k2.x - k1.x) * W, (k2.y - k1.y) * H);
        if (approxLen >= 28 && span > 0) {
          const tMid = k1.time + span * 0.5;
          const dt = Math.max(0.001, span * 0.04);
          const pMid = interpolate(l.keyframes, tMid, l.pos, curve);
          const pA = interpolate(l.keyframes, Math.max(k1.time, tMid - dt), l.pos, curve);
          const pB = interpolate(l.keyframes, Math.min(k2.time, tMid + dt), l.pos, curve);
          const dx = (pB.x - pA.x) * W, dy = (pB.y - pA.y) * H;
          const len = Math.hypot(dx, dy);
          if (len > 0.5) {
            const mx = pMid.x * W, my = pMid.y * H;
            const ux = dx / len, uy = dy / len;
            const px = -uy, py = ux;
            const d = 'M' + (mx - ux * 4 + px * 4).toFixed(1) + ' ' + (my - uy * 4 + py * 4).toFixed(1) +
              'L' + (mx + ux * 4).toFixed(1) + ' ' + (my + uy * 4).toFixed(1) +
              'L' + (mx - ux * 4 - px * 4).toFixed(1) + ' ' + (my - uy * 4 - py * 4).toFixed(1);
            pathOverlay.appendChild(mk('path', {
              d: d,
              fill: 'none',
              stroke: strokeCol,
              'stroke-width': '2',
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round'
            }));
          }
        }
      }

      l.keyframes.forEach((kf, idx) => {
        const isCur = Math.abs(kf.time - curTime) < KF_EPS;
        const fill = isCur ? '#ef4444' : (idx === 0 ? '#22c55e' : '#ffffff');
        const c = mk('circle', {
          cx: (kf.x * W).toFixed(1),
          cy: (kf.y * H).toFixed(1),
          r: isCur ? '6' : '4.5',
          fill: fill,
          stroke: isCur ? '#ffffff' : '#091315',
          'stroke-width': '1.8',
          class: 'path-node'
        });
        const title = document.createElementNS(SVG_NS, 'title');
        title.textContent = tr('pointAtTime', { t: kf.time.toFixed(2) });
        c.appendChild(title);
        c.addEventListener('pointerdown', (e) => {
          if (exporting || tracking || pinchState || blockSingleTouch) return;
          e.stopPropagation();
          e.preventDefault();
          seekTo(kf.time);
          renderTimeline();
          renderKfList();
          scrollCurrentChipIntoView();
        });
        pathOverlay.appendChild(c);
      });
    } else {
      const g = mk('g', { opacity: '0.38' });
      g.appendChild(mk('polyline', {
        points: pts,
        fill: 'none',
        stroke: strokeCol,
        'stroke-width': '1.8',
        'stroke-dasharray': '4 4',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }));
      l.keyframes.forEach(kf => {
        g.appendChild(mk('circle', {
          cx: (kf.x * W).toFixed(1),
          cy: (kf.y * H).toFixed(1),
          r: '3',
          fill: strokeCol
        }));
      });
      pathOverlay.appendChild(g);
    }
  });
}

function scheduleOverlayRender() {
  if (overlayRafId) return;
  overlayRafId = requestAnimationFrame(() => {
    overlayRafId = 0;
    renderOverlays();
  });
}

function renderOverlays() {
  const baseW = stageDisplayW || preview.offsetWidth || preview.getBoundingClientRect().width;
  const baseH = stageDisplayH || preview.offsetHeight || preview.getBoundingClientRect().height;
  const rect = { width: baseW, height: baseH };
  if (layers.length) {
    const t = tCapas();
    const fDur = 1 / (fps || 30);
    const active = (!playing && !snippetActive) ? getActiveLayer() : null;
    let censorZ = 1;
    let overlayZ = 100;
    layers.forEach(l => {
      if (!l.el || l.type === 'voice') return;
      l.el.style.zIndex = l.type === 'censor' ? String(censorZ++) : String(overlayZ++);
      const s = videoLoaded ? layerStateAt(l, t, { live: draggingLayer, ghost: active, frameDur: fDur }) : null;
      l.el.style.display = s ? 'block' : 'none';
      const isAct = l.id === activeLayerId;
      l.el.classList.toggle('active', isAct);
      if (s && baseW > 10) {
        const wPx = s.size * baseW;
        l.el.style.left = (s.x * 100) + '%';
        l.el.style.top = (s.y * 100) + '%';
        l.el.style.width = wPx + 'px';
        const rot = normDeg(s.rot || 0);
        l.el.style.transform = rot ? ('translate(-50%, -50%) rotate(' + rot.toFixed(1) + 'deg)') : 'translate(-50%, -50%)';
        if (l.type === 'censor') {
          l.el.style.height = (wPx * l.censorAspect) + 'px';
          l.el.style.borderRadius = l.censorShape === 'oval' ? '50%' : '6px';
          l.img.style.opacity = '';
          l.el.style.opacity = (playing && !isAct) ? s.alpha.toFixed(3) : '';
        } else {
          if (l.type === 'text') {
            const rev = getTextRevealSource(l, t, draggingLayer === l, true);
            if (rev && rev.url && l._shownUrl !== rev.url) { l._shownUrl = rev.url; l.img.src = rev.url; }
          }
          l.el.style.height = '';
          l.el.style.borderRadius = '';
          l.img.style.opacity = s.alpha.toFixed(3);
          l.el.style.opacity = (playing && !isAct) ? s.alpha.toFixed(3) : '';
        }
      }
    });
  }
  renderMotionPath(rect);
  renderFaceBoxes();
  repaintPreview(false);
}
let resizeRafId = 0;
let orientTimer = null;
window.addEventListener('resize', () => {
  if (resizeRafId) return;
  resizeRafId = requestAnimationFrame(() => {
    resizeRafId = 0;
    applyStageTransform();
    renderOverlays();
    buildRuler();
    drawAudioWaveform();
    updateTracksScrollUI(false);
  });
});
window.addEventListener('orientationchange', () => {
  if (orientTimer) clearTimeout(orientTimer);
  orientTimer = setTimeout(() => {
    orientTimer = null;
    applyStageTransform();
    renderOverlays();
    buildRuler();
    drawAudioWaveform();
  }, 150);
});

/* ---------- Ampliar la imagen con dos dedos si no hay capa seleccionada ---------- */
let stagePinch = null;
let stagePinchRaf = 0;
let stageWheelTimer = null;
const zoomPill = document.createElement('button');
zoomPill.type = 'button';
zoomPill.id = 'zoomPill';
zoomPill.className = 'zoom-pill hidden';
zoomPill.textContent = '1×';
zoomPill.setAttribute('data-i18n-aria', 'zoomReset');
zoomPill.setAttribute('aria-label', tr('zoomReset'));
zoomPill.onclick = () => { if (!exporting && !tracking) resetStageZoom(); };
stageWrap.appendChild(zoomPill);
function syncZoomPill() {
  const railVis = !!(stageZoomRail && !stageZoomRail.classList.contains('hidden') && getComputedStyle(stageZoomRail).display !== 'none');
  const ver = !railVis && videoLoaded && uiMode === 'simple' && stageZoom > 1.01;
  zoomPill.classList.toggle('hidden', !ver);
  if (ver) zoomPill.textContent = stageZoom.toLocaleString(I18N ? I18N.getLang() : 'es', { maximumFractionDigits: 1 }) + '× ↺';
}
function canStagePinch() {
  if (!videoLoaded || loading || exporting || tracking) return false;
  if (uiMode === 'simple') return true;
  const l = getActiveLayer();
  return !l || l.type === 'voice';
}
function stagePoint(x, y) {
  const r = stageViewport.getBoundingClientRect();
  return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
}
function stageOrigin(x, y) {
  const p = stagePoint(x, y);
  return { z: stageZoom, x: p.x, y: p.y, px: stagePanX * stageBaseW, py: stagePanY * stageBaseH };
}
function freeStageZoom(z, from, to) {
  const k = z / from.z;
  stageZoom = z;
  stageZoomIdx = STAGE_ZOOMS.reduce((b, v, i) => (Math.abs(v - z) < Math.abs(STAGE_ZOOMS[b] - z) ? i : b), 0);
  stagePanX = stageBaseW > 0 ? (to.x - (from.x - from.px) * k) / stageBaseW : 0;
  stagePanY = stageBaseH > 0 ? (to.y - (from.y - from.py) * k) / stageBaseH : 0;
  if (!stagePinchRaf) stagePinchRaf = requestAnimationFrame(() => { stagePinchRaf = 0; applyStageTransform(); renderOverlays(); });
}
function settleStageZoom() {
  if (stageZoom < 1.08) { resetStageZoom(); return; }
  requestDetail();
  requestZoomResFrame(curTime, 120);
}
stageWrap.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 2 || isPageZoomed() || !canStagePinch()) return;
  e.preventDefault();
  if (playing) pause();
  blockSingleTouch = true;
  bgPanState = null;
  const a = e.touches[0], b = e.touches[1];
  stagePinch = stageOrigin((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
  stagePinch.d = Math.max(12, Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY));
}, { passive: false });
stageWrap.addEventListener('touchmove', (e) => {
  if (!stagePinch || e.touches.length < 2) return;
  e.preventDefault();
  const a = e.touches[0], b = e.touches[1];
  const d = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
  freeStageZoom(clamp(stagePinch.z * d / stagePinch.d, 1, 4), stagePinch, stagePoint((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2));
}, { passive: false });
const endStagePinch = (e) => {
  if (!stagePinch || (e.type !== 'touchcancel' && e.touches.length >= 2)) return;
  stagePinch = null;
  settleStageZoom();
};
stageWrap.addEventListener('touchend', endStagePinch);
stageWrap.addEventListener('touchcancel', endStagePinch);
window.addEventListener('pointerdown', (e) => {
  if (e.isPrimary && e.pointerType === 'touch') blockSingleTouch = false;
}, true);
stageWrap.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) {
    if (stageZoom > 1.01 && videoLoaded && !loading && !exporting && !tracking) {
      e.preventDefault();
      const baseW = stageBaseW || preview.offsetWidth || 1;
      const baseH = stageBaseH || preview.offsetHeight || 1;
      stagePanX -= e.deltaX / baseW;
      stagePanY -= e.deltaY / baseH;
      if (!stagePinchRaf) stagePinchRaf = requestAnimationFrame(() => { stagePinchRaf = 0; applyStageTransform(); renderOverlays(); });
      clearTimeout(stageWheelTimer);
      stageWheelTimer = setTimeout(() => { if (stageZoom > 1) requestDetail(); }, 180);
    }
    return;
  }
  if (!canStagePinch()) return;
  e.preventDefault();
  if (playing) pause();
  const from = stageOrigin(e.clientX, e.clientY);
  freeStageZoom(clamp(stageZoom * Math.exp(-e.deltaY * 0.01), 1, 4), from, from);
  clearTimeout(stageWheelTimer);
  stageWheelTimer = setTimeout(settleStageZoom, 220);
}, { passive: false });

/* ---------- Pellizco con 2 dedos (móvil) y trackpad (escritorio) ---------- */
['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
  stageWrap.addEventListener(ev, (e) => { if (isPageZoomed()) return; e.preventDefault(); }, { passive: false });
});

stageWrap.addEventListener('touchstart', (e) => {
  if (e.touches.length < 2) return;
  if (isPageZoomed()) return;
  e.preventDefault();
  if (!videoLoaded || exporting || tracking || uiMode === 'simple') return;
  const l = getActiveLayer();
  if (!l || l.type === 'voice') return;
  if (playing) pause();
  const t1 = e.touches[0], t2 = e.touches[1];
  const dist0 = Math.max(12, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
  const mid0X = (t1.clientX + t2.clientX) / 2;
  const mid0Y = (t1.clientY + t2.clientY) / 2;
  const angle0 = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180 / Math.PI;
  blockSingleTouch = true;
  draggingLayer = l;
  pinchState = {
    layer: l,
    dist0: dist0,
    mid0X: mid0X,
    mid0Y: mid0Y,
    angle0: angle0,
    origRot: Number(l.pos.rot) || 0,
    rotActive: false,
    origSize: l.pos.size,
    origX: l.pos.x,
    origY: l.pos.y
  };
}, { passive: false });

stageWrap.addEventListener('touchmove', (e) => {
  if (!pinchState || e.touches.length < 2) return;
  e.preventDefault();
  const rect = preview.getBoundingClientRect();
  if (!rect.width) return;
  const t1 = e.touches[0], t2 = e.touches[1];
  const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  const midX = (t1.clientX + t2.clientX) / 2;
  const midY = (t1.clientY + t2.clientY) / 2;
  const ang = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180 / Math.PI;
  const da = ((ang - pinchState.angle0 + 540) % 360) - 180;
  const l = pinchState.layer;
  l.pos.size = clamp(pinchState.origSize * (dist / pinchState.dist0), 0.03, 1.2);
  l.pos.x = clamp(pinchState.origX + (midX - pinchState.mid0X) / rect.width, 0, 1);
  l.pos.y = clamp(pinchState.origY + (midY - pinchState.mid0Y) / rect.height, 0, 1);
  if (!pinchState.rotActive && Math.abs(da) > 4) pinchState.rotActive = true;
  if (pinchState.rotActive) {
    l.pos.rot = normDeg(pinchState.origRot + da);
    syncRotUI(l);
  }
  commitPose(l);
  syncSizeUI(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
}, { passive: false });

function endPinchTouch(e) {
  const isCancel = e.type === 'touchcancel';
  if (pinchState && (isCancel || e.touches.length < 2)) {
    pinchState = null;
    draggingLayer = null;
    renderTimeline();
    renderKfList();
    updateKfButtonState();
    pushHistory();
  }
  if (isCancel || e.touches.length === 0) {
    blockSingleTouch = false;
  }
}
stageWrap.addEventListener('touchend', endPinchTouch);
stageWrap.addEventListener('touchcancel', endPinchTouch);

/* ---------- Protección global anti-zoom de página en iOS Safari ---------- */
['touchstart', 'touchmove'].forEach((ev) => {
  stageViewport.addEventListener(ev, (e) => {
    if (isPageZoomed() && e.touches && e.touches.length >= 2) return;
    e.preventDefault();
  }, { passive: false });
});
['touchstart', 'touchmove'].forEach((ev) => {
  layerZoomWrap.addEventListener(ev, (e) => {
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (isPageZoomed() && e.touches && e.touches.length >= 2) return;
    e.preventDefault();
  }, { passive: false });
});
function attachDoubleTapZoomGuard(container) {
  let lastTapAt = 0;
  container.addEventListener('touchend', (e) => {
    if (e.touches.length !== 0 || e.changedTouches.length !== 1) return;
    if (e.target && e.target.closest && e.target.closest('button, a, input, select, label')) return;
    const now = Date.now();
    if (now - lastTapAt > 0 && now - lastTapAt < 550) e.preventDefault();
    lastTapAt = now;
  }, { passive: false });
}
attachDoubleTapZoomGuard(appShell);
['touchend', 'touchcancel'].forEach((ev) => {
  window.addEventListener(ev, (e) => {
    if (!e.touches || e.touches.length === 0) {
      blockSingleTouch = false;
      zoomBlockSingle = false;
    }
  }, { passive: true });
  stageWrap.addEventListener(ev, (e) => {
    if ((!e.touches || e.touches.length === 0) && isPageZoomed() && !isEditableActive()) {
      scheduleZoomReset(140);
    }
  }, { passive: true });
  layerZoomWrap.addEventListener(ev, (e) => {
    if ((!e.touches || e.touches.length === 0) && isPageZoomed() && !isEditableActive()) {
      scheduleZoomReset(140);
    }
  }, { passive: true });
});
const _vpMeta = document.querySelector('meta[name="viewport"]');
const _vpBaseContent = _vpMeta ? _vpMeta.getAttribute('content') : '';
let vpResetTimer = null;
let vpRestoreTimer = null;
function isEditableActive() {
  const a = document.activeElement;
  if (!a) return false;
  const tag = a.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || a.isContentEditable;
}
function resetSafariPageZoom() {
  if (!_vpMeta || !_vpBaseContent || !isPageZoomed() || isEditableActive()) return;
  if (vpRestoreTimer) { clearTimeout(vpRestoreTimer); vpRestoreTimer = null; }
  _vpMeta.setAttribute('content', _vpBaseContent + ', maximum-scale=1.0');
  vpRestoreTimer = setTimeout(() => {
    vpRestoreTimer = null;
    _vpMeta.setAttribute('content', _vpBaseContent);
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    if (tourActive) positionTourStep();
    if (muteTipOpen) positionMuteTip();
  }, 60);
}
function scheduleZoomReset(delayMs) {
  if (vpResetTimer) clearTimeout(vpResetTimer);
  vpResetTimer = setTimeout(() => {
    vpResetTimer = null;
    resetSafariPageZoom();
  }, delayMs || 180);
}
window.addEventListener('focusout', () => scheduleZoomReset(100));
window.addEventListener('pageshow', () => {
  if (isPageZoomed() && !isEditableActive()) scheduleZoomReset(120);
});

let layerWheelTimer = null;
stageWrap.addEventListener('wheel', (e) => {
  if (!e.ctrlKey || !videoLoaded || exporting || tracking) return;
  const l = getActiveLayer();
  if (!l || l.type === 'voice') return;
  e.preventDefault();
  if (playing) pause();
  l.pos.size = clamp(l.pos.size * Math.exp(-e.deltaY * 0.01), 0.03, 1.2);
  commitPose(l);
  syncSizeUI(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
  clearTimeout(layerWheelTimer);
  layerWheelTimer = setTimeout(() => {
    renderTimeline();
    renderKfList();
    updateKfButtonState();
  }, 140);
  scheduleHistory();
}, { passive: false });

let lastScrolledTrackId = null;
let tracksPreviewTimer = null;

function getTrackShortLabel(l) {
  if (l.type === 'censor') return getCensorChipInfo(l.censorMode)[0];
  if (l.type === 'voice') return getVoiceModeLabel(l.voiceMode);
  if (l.type === 'emoji') return l.emoji;
  if (l.type === 'text') return or(l.text, tr('text'));
  return or(l.fileName, tr('imgGif'));
}

function renderTracksMinimap() {
  if (!tracksMinimapBars) return;
  tracksMinimapBars.innerHTML = '';
  const total = duration > 0 ? duration : 10;
  layers.forEach((l) => {
    const wrap = document.createElement('div');
    wrap.className = 'tracks-minimap-bar-wrap';
    const bar = document.createElement('div');
    const isAct = l.id === activeLayerId;
    bar.className = 'tracks-minimap-bar type-' + l.type + (isAct ? ' is-active' : '') + (l.off ? ' is-off' : '');
    const lp = clamp((l.start / total) * 100, 0, 100);
    const wp = Math.min(100 - lp, Math.max(8, ((l.end - l.start) / total) * 100));
    bar.style.left = lp + '%';
    bar.style.width = wp + '%';
    wrap.appendChild(bar);
    tracksMinimapBars.appendChild(wrap);
  });
}

function updateTracksScrollUI(showPreview) {
  if (!layerTracksBox || !layerTracks) return;
  const ch = layerTracks.clientHeight;
  const sh = layerTracks.scrollHeight;
  const st = layerTracks.scrollTop;
  const overflow = ch > 0 && sh - ch > 2 && layers.length > 0;
  if (!overflow) {
    layerTracksBox.classList.remove('has-above', 'has-below');
    if (tracksMinimap) tracksMinimap.classList.add('hidden');
    if (tracksMoreBadge) tracksMoreBadge.classList.add('hidden');
    if (tracksScrollPreview) tracksScrollPreview.classList.add('hidden');
    return;
  }
  const hasAbove = st > 2;
  const hasBelow = st + ch < sh - 2;
  layerTracksBox.classList.toggle('has-above', hasAbove);
  layerTracksBox.classList.toggle('has-below', hasBelow);

  if (tracksMinimap && tracksMinimapVp) {
    tracksMinimap.classList.remove('hidden');
    const vpH = clamp((ch / sh) * 100, 16, 100);
    const maxTop = 100 - vpH;
    const maxScroll = Math.max(1, sh - ch);
    tracksMinimapVp.style.height = vpH.toFixed(2) + '%';
    tracksMinimapVp.style.top = (clamp(st / maxScroll, 0, 1) * maxTop).toFixed(2) + '%';
  }

  const rows = Array.from(layerTracks.children).filter(el => el.classList && el.classList.contains('track-row'));
  let aboveCount = 0, belowCount = 0, firstVis = -1, lastVis = -1;
  rows.forEach((row, idx) => {
    const rt = row.offsetTop;
    const rb = rt + row.offsetHeight;
    if (rb <= st + 4) aboveCount++;
    else if (rt >= st + ch - 4) belowCount++;
    else {
      if (firstVis === -1) firstVis = idx;
      lastVis = idx;
    }
  });
  if (firstVis === -1 && rows.length) { firstVis = 0; lastVis = 0; }

  if (tracksMoreBadge) {
    if (belowCount > 0) {
      tracksMoreBadge.textContent = '▼ +' + belowCount;
      tracksMoreBadge.classList.remove('hidden', 'is-up');
      tracksMoreBadge.dataset.dir = 'down';
    } else if (aboveCount > 0) {
      tracksMoreBadge.textContent = '▲ +' + aboveCount;
      tracksMoreBadge.classList.add('is-up');
      tracksMoreBadge.classList.remove('hidden');
      tracksMoreBadge.dataset.dir = 'up';
    } else {
      tracksMoreBadge.classList.add('hidden');
    }
  }

  if (showPreview && tracksScrollPreview && layers.length) {
    const maxShow = 6;
    let s = 0, e = layers.length;
    if (layers.length > maxShow) {
      const center = Math.round((firstVis + lastVis) / 2);
      s = clamp(center - Math.floor(maxShow / 2), 0, layers.length - maxShow);
      e = s + maxShow;
    }
    tracksScrollPreview.innerHTML = '';
    const hdr = document.createElement('div');
    hdr.className = 'tsp-hdr';
    hdr.textContent = tr('tracksPreviewHdr', { a: firstVis + 1, b: lastVis + 1, n: layers.length });
    tracksScrollPreview.appendChild(hdr);
    for (let i = s; i < e; i++) {
      const l = layers[i];
      if (!l) continue;
      const rEl = document.createElement('div');
      const isVis = i >= firstVis && i <= lastVis;
      const isAct = l.id === activeLayerId;
      rEl.className = 'tsp-row' + (isVis ? ' is-vis' : '') + (isAct ? ' is-active' : '');
      const dot = document.createElement('span');
      dot.className = 'tsp-dot type-' + l.type;
      const lbl = document.createElement('span');
      lbl.className = 'tsp-lbl';
      lbl.textContent = (i + 1) + '. ' + getTrackShortLabel(l);
      const tm = document.createElement('span');
      tm.className = 'tsp-time';
      tm.textContent = fmtTime(l.start) + '–' + fmtTime(l.end);
      rEl.appendChild(dot);
      rEl.appendChild(lbl);
      rEl.appendChild(tm);
      tracksScrollPreview.appendChild(rEl);
    }
    tracksScrollPreview.classList.remove('hidden');
    clearTimeout(tracksPreviewTimer);
    tracksPreviewTimer = setTimeout(() => {
      if (tracksScrollPreview) tracksScrollPreview.classList.add('hidden');
    }, 950);
  }
}

if (layerTracks) {
  layerTracks.addEventListener('scroll', () => updateTracksScrollUI(true), { passive: true });
}
if (tracksMoreBadge) {
  tracksMoreBadge.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!layerTracks) return;
    if (tracksMoreBadge.dataset.dir === 'up') {
      layerTracks.scrollTop = 0;
    } else {
      layerTracks.scrollTop = Math.min(layerTracks.scrollHeight, layerTracks.scrollTop + Math.max(28, layerTracks.clientHeight * 0.8));
    }
    updateTracksScrollUI(true);
  });
}
if (tracksMinimap) {
  let mmDragging = false;
  const scrubMinimap = (clientY) => {
    const rect = tracksMinimap.getBoundingClientRect();
    if (rect.height <= 0) return;
    const maxScroll = Math.max(0, layerTracks.scrollHeight - layerTracks.clientHeight);
    if (maxScroll <= 0) return;
    const r = clamp((clientY - rect.top) / rect.height, 0, 1);
    layerTracks.scrollTop = r * maxScroll;
    updateTracksScrollUI(true);
  };
  tracksMinimap.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.stopPropagation();
    e.preventDefault();
    mmDragging = true;
    try { tracksMinimap.setPointerCapture(e.pointerId); } catch (err) {}
    scrubMinimap(e.clientY);
  });
  tracksMinimap.addEventListener('pointermove', (e) => { if (mmDragging) scrubMinimap(e.clientY); });
  const endMm = () => { mmDragging = false; };
  tracksMinimap.addEventListener('pointerup', endMm);
  tracksMinimap.addEventListener('pointercancel', endMm);
  tracksMinimap.addEventListener('lostpointercapture', endMm);
}

/* ---------- Lista de capas en escritorio ---------- */
const escritorio = window.matchMedia('(min-width: 960px)');
const layersPane = document.createElement('section');
const layersTitle = document.createElement('span');
const layersAdd = document.createElement('button');
const layersList = document.createElement('div');
const splitLeft = document.createElement('div');
const splitRight = document.createElement('div');
let layersSig = '';
const refrescaTrasTirador = () => {
  requestAnimationFrame(() => {
    applyStageTransform();
    renderOverlays();
    buildRuler();
    drawAudioWaveform();
    if (uiMode === 'simple' && typeof drawSimpleFilmstrip === 'function') drawSimpleFilmstrip();
    if (typeof syncFooterRowFit === 'function') syncFooterRowFit();
    if (typeof syncSimpleScrollCues === 'function') syncSimpleScrollCues();
  });
};
const syncSplitLabels = () => {
  const lblCapas = tr('layersLabel') + ' · ' + tr('size');
  const lblPanel = tr('size');
  splitLeft.title = lblCapas;
  splitLeft.setAttribute('aria-label', lblCapas);
  splitRight.title = lblPanel;
  splitRight.setAttribute('aria-label', lblPanel);
};
const enganchaTirador = (el, lado) => {
  const esIzq = lado === 'left';
  const prop = esIzq ? '--w-capas' : '--w-panel';
  el.id = esIzq ? 'splitLeft' : 'splitRight';
  el.className = 'col-resizer';
  el.setAttribute('role', 'separator');
  el.setAttribute('aria-orientation', 'vertical');
  el.tabIndex = 0;
  const mideActual = () => {
    if (esIzq) return layersPane.offsetWidth || 205;
    const panel = uiMode === 'simple' ? $('simpleSheet') : document.querySelector('.sidepanel');
    return (panel && panel.offsetWidth) || 320;
  };
  const limites = () => {
    const vw = window.innerWidth;
    const minVideo = Math.max(360, Math.round(vw * 0.34));
    if (esIzq) {
      const side = document.querySelector('.sidepanel');
      const sideW = (side && side.offsetWidth) || 300;
      return { min: 168, max: Math.max(168, Math.min(Math.round(vw * 0.32), vw - 48 - sideW - minVideo)) };
    }
    const tres = vw >= 1180 && appShell.classList.contains('con-capas');
    const leftW = tres ? (layersPane.offsetWidth || 205) : 0;
    const margen = tres ? 48 : 36;
    return { min: 264, max: Math.max(264, Math.min(Math.round(vw * (tres ? 0.38 : 0.48)), vw - margen - leftW - minVideo)) };
  };
  const aplicaAncho = (w) => {
    const lim = limites();
    appShell.style.setProperty(prop, Math.round(clamp(w, lim.min, lim.max)) + 'px');
    refrescaTrasTirador();
  };
  const restablece = () => {
    appShell.style.removeProperty(prop);
    refrescaTrasTirador();
  };
  let activo = false, pid = null, x0 = 0, w0 = 0;
  const termina = () => {
    if (!activo) return;
    activo = false;
    pid = null;
    el.classList.remove('is-dragging');
    document.body.classList.remove('is-col-resizing');
    refrescaTrasTirador();
  };
  el.addEventListener('pointerdown', (e) => {
    if (loading || exporting || tracking || !escritorio.matches) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    activo = true;
    pid = e.pointerId;
    x0 = e.clientX;
    w0 = mideActual();
    el.classList.add('is-dragging');
    document.body.classList.add('is-col-resizing');
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
  });
  el.addEventListener('pointermove', (e) => {
    if (!activo || (pid !== null && e.pointerId !== pid)) return;
    const signo = document.documentElement.dir === 'rtl' ? -1 : 1;
    const dx = (e.clientX - x0) * signo;
    aplicaAncho(esIzq ? w0 + dx : w0 - dx);
  });
  el.addEventListener('pointerup', termina);
  el.addEventListener('pointercancel', termina);
  el.addEventListener('lostpointercapture', termina);
  el.addEventListener('dblclick', (e) => { e.preventDefault(); restablece(); });
  el.addEventListener('keydown', (e) => {
    if (loading || exporting || tracking || !escritorio.matches) return;
    if (e.key === 'Home' || e.key === 'Enter') { e.preventDefault(); restablece(); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const signo = document.documentElement.dir === 'rtl' ? -1 : 1;
    const paso = (e.shiftKey ? 40 : 16) * (e.key === 'ArrowRight' ? 1 : -1) * signo;
    aplicaAncho(esIzq ? mideActual() + paso : mideActual() - paso);
  });
};
{
  layersPane.id = 'layersPane';
  layersPane.className = 'layers-pane hidden';
  const cabecera = document.createElement('div');
  cabecera.className = 'layers-head';
  layersAdd.id = 'layersAdd';
  layersAdd.type = 'button';
  layersAdd.className = 'icon-btn icon-btn-accent';
  layersAdd.setAttribute('aria-expanded', 'false');
  layersAdd.setAttribute('aria-controls', 'layerMenu');
  layersAdd.textContent = '+';
  layersAdd.onclick = () => addLayerToggle.click();
  layersList.className = 'layers-list';
  layersList.addEventListener('click', (e) => {
    if (e.target === layersList && activeLayerId !== null && !loading && !exporting && !tracking) selectLayer(null);
  });
  cabecera.append(layersTitle, layersAdd);
  layersPane.append(cabecera, layersList);
  document.querySelector('.workspace').insertAdjacentElement('afterend', layersPane);
  layersPane.insertAdjacentElement('afterend', splitLeft);
  splitLeft.insertAdjacentElement('afterend', splitRight);
  enganchaTirador(splitLeft, 'left');
  enganchaTirador(splitRight, 'right');
  syncSplitLabels();
  escritorio.addEventListener('change', () => renderLayerList());
  window.addEventListener('resize', () => {
    if (!escritorio.matches && layerMenu.classList.contains('is-desk-pop')) setLayerMenu(false);
  });
}
function capaMini(l) {
  if (l.type === 'voice') return null;
  const c = makeCanvas(216, 216), x = c.getContext('2d');
  x.scale(3, 3);
  const p = l.person ? people.find((v) => v.id === l.person) : null;
  const shot = p ? p.tracks.map((k) => k.shots[0]).filter((s) => s && s.c && s.c.width).sort((a, b) => b.q - a.q)[0] : null;
  if (shot) { x.drawImage(shot.c, 46, 46, 164, 164, 0, 0, 72, 72); return c; }
  const m = l.type !== 'censor' && l.media ? (l.media.source || (l.media.frames && l.media.frames[0] && l.media.frames[0].source)) : null;
  if (m) {
    const w = m.width || m.naturalWidth || 1, h = m.height || m.naturalHeight || 1, k = Math.min(64 / w, 64 / h);
    x.drawImage(m, 36 - (w * k) / 2, 36 - (h * k) / 2, w * k, h * k);
    return c;
  }
  const src = isPhotoMode() && photoCanvas ? photoCanvas : (hasCleanFrame ? cleanFrameCanvas : null);
  if (src) {
    const lado = Math.max(8, l.pos.size * src.width * 1.5);
    x.drawImage(src, l.pos.x * src.width - lado / 2, l.pos.y * src.height - lado / 2, lado, lado, 0, 0, 72, 72);
  }
  return c;
}
const chipCaras = new Map();
function chipsConCara() {
  if (appShell.classList.contains('con-capas')) return;
  const foto = isPhotoMode();
  const vivos = new Set();
  layerChips.querySelectorAll('.layer-chip').forEach((chip) => {
    const l = layers.find((v) => String(v.id) === chip.dataset.id);
    if (!l || (l.type !== 'censor' && l.type !== 'image')) return;
    const sitio = l.person ? 'p' + l.person : l.pos.x.toFixed(2) + '/' + l.pos.y.toFixed(2) + '/' + l.pos.size.toFixed(2);
    const clave = [l.type, foto, l.fileName, sitio].join('|');
    let c = chipCaras.get(l.id);
    if (!c || c.clave !== clave) {
      c = { clave: clave, nodo: capaMini(l) };
      chipCaras.set(l.id, c);
    }
    vivos.add(l.id);
    const p = l.person ? people.find((v) => v.id === l.person) : null;
    if (p) chip.style.setProperty('--chip-c', getPersonColor(p, people.indexOf(p)));
    chip.classList.add('con-cara');
    chip.querySelectorAll('.ico, canvas').forEach((n) => n.remove());
    chip.prepend(c.nodo);
    chip.title = (layers.indexOf(l) + 1) + '. ' + getTrackShortLabel(l);
    chip.setAttribute('aria-label', chip.title);
  });
  chipCaras.forEach((v, id) => { if (!vivos.has(id)) chipCaras.delete(id); });
  layerChips.classList.toggle('grandes', layers.length > 6);
  layerChips.scrollLeft = chipsScroll;
  const act = layerChips.querySelector('.layer-chip.is-active');
  if (act) {
    const a = act.offsetLeft, b = a + act.offsetWidth;
    if (a < layerChips.scrollLeft) layerChips.scrollLeft = a - 4;
    else if (b > layerChips.scrollLeft + layerChips.clientWidth) layerChips.scrollLeft = b - layerChips.clientWidth + 4;
  }
}
function alternaCapa(l) {
  l.off = !l.off;
  repaintPreview(true);
  renderOverlays();
  renderTimeline();
  if (l.type === 'voice') { drawAudioWaveform(); restartPreviewAudioIfPlaying(); updateMuteHintUI(); }
  if (openPane === 'faces') renderPeople();
  pushHistory();
}
function renderLayerList() {
  syncSplitLabels();
  const ver = escritorio.matches && uiMode === 'pro' && (videoLoaded || layers.length > 0);
  layersPane.classList.toggle('hidden', !ver);
  if (appShell.classList.contains('con-capas') !== ver) {
    appShell.classList.toggle('con-capas', ver);
    requestAnimationFrame(() => { applyStageTransform(); renderOverlays(); buildRuler(); drawAudioWaveform(); });
  }
  if (!ver) { layersSig = ''; return; }
  const foto = isPhotoMode();
  const sig = [I18N ? I18N.getLang() : '', activeLayerId, foto].concat(layers.map((l) => [l.id, l.type, getTrackShortLabel(l), l.off ? 1 : 0, l.start, l.end,
    l.person || (l.pos.x.toFixed(2) + '/' + l.pos.y.toFixed(2) + '/' + l.pos.size.toFixed(2))].join(','))).join('|');
  if (sig === layersSig) return;
  layersSig = sig;
  layers.forEach((l) => { if (l.el) l.el.classList.remove('is-hint'); });
  layersTitle.textContent = tr('layerPlural') + ' · ' + layers.length;
  layersAdd.title = addLayerToggle.getAttribute('aria-label') || addLayerToggle.title || '+';
  layersAdd.setAttribute('aria-label', layersAdd.title);
  if (!layers.length) {
    const vacio = document.createElement('p');
    vacio.className = 'timeline-empty';
    vacio.textContent = tr('timelineEmpty');
    layersList.replaceChildren(vacio);
    return;
  }
  layersList.replaceChildren(...layers.map((l, i) => {
    const id = l.id;
    const capa = () => layers.find((v) => v.id === id);
    const libre = () => !loading && !exporting && !tracking;
    const p = l.person ? people.find((v) => v.id === l.person) : null;
    const fila = document.createElement('div');
    fila.className = 'capa' + (id === activeLayerId ? ' is-active' : '') + (l.off ? ' is-off' : '');
    fila.style.setProperty('--capa-color', p ? getPersonColor(p, people.indexOf(p)) : 'var(--c-' + l.type + ')');
    const sel = document.createElement('button');
    sel.type = 'button';
    sel.className = 'capa-sel';
    sel.setAttribute('aria-pressed', id === activeLayerId ? 'true' : 'false');
    const mini = document.createElement('span');
    mini.className = 'capa-mini';
    const c = capaMini(l);
    if (c) mini.appendChild(c); else mini.innerHTML = ICON_VOICE;
    const txt = document.createElement('span');
    txt.className = 'capa-txt';
    const nombre = document.createElement('strong');
    nombre.textContent = (i + 1) + '. ' + getTrackShortLabel(l);
    txt.appendChild(nombre);
    if (!foto) {
      const t = document.createElement('small');
      t.textContent = fmtTime(l.start) + '–' + fmtTime(l.end);
      txt.appendChild(t);
    }
    sel.append(mini, txt);
    sel.onclick = () => {
      const v = capa();
      if (!v || !libre()) return;
      selectLayer(id);
      if (!isPhotoMode() && duration > 0 && (curTime < v.start || curTime > v.end)) seekTo(Math.min(v.start + 0.02, v.end));
    };
    const boton = (html, clave, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'capa-btn';
      b.innerHTML = html;
      b.title = tr(clave);
      b.setAttribute('aria-label', b.title + ': ' + nombre.textContent);
      b.onclick = () => { const v = capa(); if (v && libre()) fn(v); };
      return b;
    };
    fila.append(sel,
      boton(l.off ? ICON_EYE_OFF : ICON_EYE, ojoKey(l), alternaCapa),
      boton('×', 'delete', () => removeLayer(id)));
    fila.onpointerenter = () => { const v = capa(); if (v && v.el) v.el.classList.add('is-hint'); };
    fila.onpointerleave = () => { const v = capa(); if (v && v.el) v.el.classList.remove('is-hint'); };
    fila.oncontextmenu = (e) => { e.preventDefault(); if (libre()) openHoldMenu(id, e.clientX, e.clientY); };
    return fila;
  }));
  const act = layersList.querySelector('.is-active');
  if (act && layersList.scrollHeight > layersList.clientHeight) {
    const a = act.offsetTop - layersList.offsetTop, b = a + act.offsetHeight;
    if (a < layersList.scrollTop) layersList.scrollTop = a;
    else if (b > layersList.scrollTop + layersList.clientHeight) layersList.scrollTop = b - layersList.clientHeight;
  }
}

function renderTimeline() {
  renderLayerBar();
  renderLayerList();
  chipsConCara();
  syncSideEmptySub();
  renderPreviewScrubMeta();
  const prevScrollTop = layerTracks.scrollTop;
  let activeRowEl = null;
  layerTracks.innerHTML = '';
  const total = duration > 0 ? duration : 10;

  if (!layers.length) {
    lastScrolledTrackId = null;
    const empty = document.createElement('div');
    empty.className = 'timeline-empty';
    empty.textContent = tr('timelineEmpty');
    layerTracks.appendChild(empty);
    renderTracksMinimap();
    updateTracksScrollUI(false);
    drawAudioWaveform();
    updateLayerOrderButtons();
    return;
  }

  layers.forEach((l) => {
    const row = document.createElement('div');
    row.className = 'track-row';
    attachRowScrub(row);

    const bar = document.createElement('div');
    const isAct = l.id === activeLayerId;
    if (isAct) activeRowEl = row;
    bar.className = 'track-bar type-' + l.type + (isAct ? ' active' : '') + (l.off ? ' is-off' : '');
    bar.dataset.id = String(l.id);

    const leftPct = clamp((l.start / total) * 100, 0, 100);
    const widthPct = Math.min(100 - leftPct, Math.max(3, ((l.end - l.start) / total) * 100));
    bar.style.left = leftPct + '%';
    bar.style.width = widthPct + '%';

    const lbl = document.createElement('span');
    lbl.className = 'track-bar-label';
    if (l.type === 'censor') {
      const c = getCensorChipInfo(l.censorMode);
      lbl.innerHTML = c[1] + escapeHtml(c[0]);
    } else if (l.type === 'voice') {
      lbl.innerHTML = ICON_VOICE + escapeHtml(getVoiceModeLabel(l.voiceMode));
    } else if (l.type === 'emoji') {
      lbl.textContent = l.emoji;
    } else if (l.type === 'text') {
      lbl.innerHTML = ICON_TEXT + escapeHtml(l.text);
    } else {
      lbl.innerHTML = (l.media && l.media.kind === 'anim' ? ICON_GIF : ICON_IMAGE) + escapeHtml(or(l.fileName, tr('imgGif')));
    }
    bar.appendChild(lbl);

    const span = Math.max(0.05, l.end - l.start);
    l.keyframes.forEach(kf => {
      if (kf.time >= l.start - 0.05 && kf.time <= l.end + 0.05) {
        const dot = document.createElement('div');
        dot.className = 'kf-dot' + (l.keyframes.length > 25 ? ' dense' : '') + (Math.abs(kf.time - curTime) < KF_EPS ? ' current' : '');
        dot.style.left = clamp(((kf.time - l.start) / span) * 100, 2, 98) + '%';
        dot.title = tr('pointWord') + ' · ' + kf.time.toFixed(2) + ' s';
        dot.addEventListener('pointerdown', (e) => {
          if (e.button > 0 || exporting || tracking || holdMenuOpen) return;
          e.stopPropagation();
          const pid = e.pointerId, sx = e.clientX, sy = e.clientY;
          const onUp = (ev) => {
            if (ev.pointerId !== pid) return;
            cleanup();
            if (ev.type === 'pointerup' && !holdMenuOpen && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) {
              if (activeLayerId !== l.id) selectLayer(l.id);
              seekTo(kf.time);
              renderTimeline();
              renderKfList();
            }
          };
          const cleanup = () => {
            window.removeEventListener('pointerup', onUp, true);
            window.removeEventListener('pointercancel', onUp, true);
          };
          window.addEventListener('pointerup', onUp, true);
          window.addEventListener('pointercancel', onUp, true);
        });
        bar.appendChild(dot);
      }
    });
    (l.lostRanges || []).forEach(([a, b]) => {
      const x0 = clamp((a - l.start) / span, 0, 1), x1 = clamp((b - l.start) / span, 0, 1);
      if (x1 <= x0) return;
      const m = document.createElement('div');
      m.className = 'lost-mark';
      m.style.left = x0 * 100 + '%';
      m.style.width = (x1 - x0) * 100 + '%';
      bar.appendChild(m);
    });
    (l.hiddenRanges || []).forEach(([a, b]) => {
      const x0 = clamp((a - l.start) / span, 0, 1), x1 = clamp((b - l.start) / span, 0, 1);
      if (x1 <= x0) return;
      const m = document.createElement('div');
      m.className = 'hidden-mark';
      m.style.left = x0 * 100 + '%';
      m.style.width = (x1 - x0) * 100 + '%';
      bar.appendChild(m);
    });

    bar.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || exporting || tracking || holdMenuOpen) return;
      if (e.target.closest('.handle, .kf-dot')) return;
      e.stopPropagation();
      if (e.pointerType === 'mouse') e.preventDefault();
      const pid = e.pointerId;
      const sx = e.clientX;
      const sy = e.clientY;
      const origStart = l.start;
      const origEnd = l.end;
      const origKfs = l.keyframes.map(k => ({ ...k }));
      const origHidden = (l.hiddenRanges || []).map(r => r.slice());
      const origLost = (l.lostRanges || []).map(r => r.slice());
      const el = e.currentTarget;
      let mode = null;
      let moved = false;

      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        if (holdMenuOpen) {
          if (mode === 'drag' && moved) {
            l.start = origStart; l.end = origEnd; l.keyframes = origKfs;
            l.hiddenRanges = origHidden.map(r => r.slice());
            l.lostRanges = origLost.length ? origLost.map(r => r.slice()) : null;
            renderTimeline(); syncPositionsFromTime();
          }
          cleanup();
          return;
        }
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (!mode) {
          if (Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)) {
            mode = 'scroll';
            cleanup();
            return;
          }
          if (Math.abs(dx) > 5 && Math.abs(dx) >= Math.abs(dy)) {
            if (activeLayerId === l.id && !l.person) {
              mode = 'drag';
              moved = true;
              if (snippetActive) cancelPreviewSnippet(false);
              try { el.setPointerCapture(pid); } catch (err) {}
            } else {
              mode = 'ignore';
              cleanup();
              return;
            }
          } else {
            return;
          }
        }
        if (mode !== 'drag') return;
        if (ev.cancelable) ev.preventDefault();
        const rect = tracksWrap.getBoundingClientRect();
        const dt = (dx / rect.width) * total;
        const len = origEnd - origStart;
        let newStart = origStart + dt;
        if (newStart < 0) newStart = 0;
        if (newStart + len > total) newStart = total - len;
        const appliedDt = newStart - origStart;
        l.start = +newStart.toFixed(3);
        l.end = +(newStart + len).toFixed(3);
        l.untouchedEnd = false;
        l.hiddenRanges = normalizeHiddenRanges(origHidden.map(([a, b]) => [a + appliedDt, b + appliedDt]), l.start, l.end);
        const shiftedLost = origLost.length ? clipRanges(origLost.map(([a, b]) => [a + appliedDt, b + appliedDt]), l.start, l.end) : [];
        l.lostRanges = shiftedLost.length ? shiftedLost : null;
        l.keyframes = origKfs.map(k => ({
          time: +clamp(k.time + appliedDt, 0, total).toFixed(3),
          x: k.x, y: k.y, size: k.size, rot: normDeg(k.rot || 0)
        }));
        el.style.left = ((l.start / total) * 100) + '%';
        if (l.id === activeLayerId) syncLayerTimeInputs(l);
        if (l.type === 'voice') drawAudioWaveform();
        syncPositionsFromTime();
      };
      const onUp = (ev) => {
        if (ev.pointerId !== pid) return;
        const finalMode = mode;
        const didMove = moved;
        cleanup();
        if (holdMenuOpen) return;
        if (finalMode === 'drag' && didMove) {
          if (l.id === activeLayerId) { syncLayerTimeInputs(l); renderVisRanges(); }
          renderTimeline(); renderKfList(); updateKfButtonState(); pushHistory();
          if (l.type === 'voice') restartPreviewAudioIfPlaying();
        } else if (!finalMode) {
          if (snippetActive) cancelPreviewSnippet(false);
          if (activeLayerId !== l.id) selectLayer(l.id);
        }
      };
      const onCancel = (ev) => {
        if (ev.pointerId !== pid) return;
        if (mode === 'drag' && moved) {
          l.start = origStart; l.end = origEnd; l.keyframes = origKfs;
          l.hiddenRanges = origHidden.map(r => r.slice());
          l.lostRanges = origLost.length ? origLost.map(r => r.slice()) : null;
          if (l.id === activeLayerId) renderVisRanges();
          renderTimeline(); syncPositionsFromTime();
        }
        cleanup();
      };
      const cleanup = () => {
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onCancel, true);
      };
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onCancel, true);
    });

    if (isAct) {
      const hLeft = document.createElement('div');
      hLeft.className = 'handle handle-left';
      attachTrimHandle(hLeft, l, 'left', total);
      bar.appendChild(hLeft);
      const hRight = document.createElement('div');
      hRight.className = 'handle handle-right';
      attachTrimHandle(hRight, l, 'right', total);
      bar.appendChild(hRight);
    }

    row.appendChild(bar);
    layerTracks.appendChild(row);
  });

  layerTracks.scrollTop = prevScrollTop;
  if (activeLayerId !== lastScrolledTrackId) {
    lastScrolledTrackId = activeLayerId;
    if (activeRowEl && layerTracks.scrollHeight > layerTracks.clientHeight) {
      const top = activeRowEl.offsetTop - 2;
      const bot = activeRowEl.offsetTop + activeRowEl.offsetHeight + 2;
      if (top < layerTracks.scrollTop) layerTracks.scrollTop = Math.max(0, top);
      else if (bot > layerTracks.scrollTop + layerTracks.clientHeight) layerTracks.scrollTop = bot - layerTracks.clientHeight;
    }
  }
  renderTracksMinimap();
  updateTracksScrollUI(false);
  drawAudioWaveform();
  updateLayerOrderButtons();
}

function attachRowScrub(row) {
  const doScrub = (clientX) => {
    if (!duration) return;
    const rect = tracksWrap.getBoundingClientRect();
    seekTo(clamp((clientX - rect.left) / rect.width, 0, 1) * duration);
  };
  row.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || exporting || tracking || holdMenuOpen) return;
    if (e.target !== row) return;
    const pid = e.pointerId, sx = e.clientX, sy = e.clientY;
    let mode = e.pointerType === 'mouse' ? 'scrub' : null;
    if (mode === 'scrub') {
      if (snippetActive) cancelPreviewSnippet(false);
      activeScrubbing = true;
      try { row.setPointerCapture(pid); } catch (err) {}
      doScrub(e.clientX);
    }
    const onMove = (ev) => {
      if (ev.pointerId !== pid) return;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!mode) {
        if (Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)) { cleanup(); return; }
        if (Math.abs(dx) > 5 && Math.abs(dx) >= Math.abs(dy)) {
          mode = 'scrub';
          if (snippetActive) cancelPreviewSnippet(false);
          activeScrubbing = true;
          try { row.setPointerCapture(pid); } catch (err) {}
        } else return;
      }
      if (ev.cancelable) ev.preventDefault();
      doScrub(ev.clientX);
    };
    const onUp = (ev) => {
      if (ev.pointerId !== pid) return;
      const wasScrub = mode === 'scrub';
      cleanup();
      if (!wasScrub && ev.type === 'pointerup' && !holdMenuOpen && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) {
        if (snippetActive) cancelPreviewSnippet(false);
        doScrub(ev.clientX);
      } else if (wasScrub) {
        activeScrubbing = false;
        if (stageZoom > 1 && !playing) requestZoomResFrame(curTime, 60);
      }
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
  });
}

function attachTrimHandle(handle, layer, side, total) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || exporting || tracking || holdMenuOpen) return;
    e.stopPropagation();
    const pid = e.pointerId, sx = e.clientX, sy = e.clientY;
    let mode = e.pointerType === 'mouse' ? 'trim' : null;
    if (mode === 'trim') {
      e.preventDefault();
      if (snippetActive) cancelPreviewSnippet(false);
      activeScrubbing = true;
      try { handle.setPointerCapture(pid); } catch (err) {}
    }
    const applyTrim = (clientX) => {
      const rect = tracksWrap.getBoundingClientRect();
      const t = clamp(((clientX - rect.left) / rect.width) * total, 0, total);
      if (side === 'left') {
        layer.start = +Math.min(t, layer.end - 0.1).toFixed(3);
        if (duration > 0) seekTo(layer.start);
      } else {
        layer.end = +Math.max(t, layer.start + 0.1).toFixed(3);
        layer.untouchedEnd = false;
        if (duration > 0) seekTo(layer.end);
      }
      if (layer.id === activeLayerId) syncLayerTimeInputs(layer);
      const bar = handle.parentElement;
      bar.style.left = (layer.start / total) * 100 + '%';
      bar.style.width = Math.max(3, ((layer.end - layer.start) / total) * 100) + '%';
      if (layer.type === 'voice') drawAudioWaveform();
      scheduleOverlayRender();
    };
    const onMove = (ev) => {
      if (ev.pointerId !== pid) return;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!mode) {
        if (Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)) { cleanup(); return; }
        if (Math.abs(dx) > 4 && Math.abs(dx) >= Math.abs(dy)) {
          mode = 'trim';
          if (snippetActive) cancelPreviewSnippet(false);
          activeScrubbing = true;
          try { handle.setPointerCapture(pid); } catch (err) {}
        } else return;
      }
      if (ev.cancelable) ev.preventDefault();
      applyTrim(ev.clientX);
    };
    const onEnd = (ev) => {
      if (ev.pointerId !== pid) return;
      const wasTrim = mode === 'trim';
      cleanup();
      if (!wasTrim) return;
      activeScrubbing = false;
      layer.hiddenRanges = normalizeHiddenRanges(layer.hiddenRanges, layer.start, layer.end);
      const trimmedLost = clipRanges(layer.lostRanges, layer.start, layer.end);
      layer.lostRanges = trimmedLost.length ? trimmedLost : null;
      if (layer.id === activeLayerId) { syncLayerTimeInputs(layer); renderVisRanges(); updateVisAndSplitControls(); }
      renderOverlays();
      renderTimeline();
      if (layer.type === 'voice') restartPreviewAudioIfPlaying();
      pushHistory();
      if (stageZoom > 1 && !playing) requestZoomResFrame(curTime, 60);
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onEnd, true);
      window.removeEventListener('pointercancel', onEnd, true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onEnd, true);
    window.addEventListener('pointercancel', onEnd, true);
  });
}

function updateMoveScopeUI() {
  const l = getActiveLayer();
  moveScopeField.classList.toggle('hidden', !l || l.keyframes.length < 2);
  moveScopeSeg.querySelectorAll('button[data-scope-val]').forEach((b) => {
    const on = (b.dataset.scopeVal === 'all') === moveAllPoints;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
moveScopeSeg.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-scope-val]');
  if (!b) return;
  resetMoveAllAnchor();
  moveAllPoints = b.dataset.scopeVal === 'all';
  updateMoveScopeUI();
});

function renderKfList() {
  updateMoveScopeUI();
  kfList.innerHTML = '';
  const l = getActiveLayer();
  if (!l) {
    kfCountLabel.textContent = tr('points') + ' (0)';
    kfCountBadge.textContent = '0';
    simplifyKfBtn.classList.add('hidden');
    clearKfBtn.classList.add('hidden');
    return;
  }
  kfCountLabel.textContent = tr('points') + ' (' + l.keyframes.length + ')';
  kfCountBadge.textContent = String(l.keyframes.length);
  const isBusy = loading || exporting || tracking;
  simplifyKfBtn.classList.toggle('hidden', l.keyframes.length <= 3);
  clearKfBtn.classList.toggle('hidden', l.keyframes.length <= 1);
  simplifyKfBtn.disabled = isBusy || l.keyframes.length <= 3;
  clearKfBtn.disabled = isBusy || l.keyframes.length <= 1;
  l.keyframes.forEach((kf, idx) => {
    const div = document.createElement('div');
    div.className = 'kf-chip' + (Math.abs(kf.time - curTime) < KF_EPS ? ' current' : '');
    const sp = document.createElement('span');
    sp.innerHTML = ICON_PIN_SM + kf.time.toFixed(2) + ' s';
    div.onclick = () => { seekTo(kf.time); renderKfList(); renderTimeline(); };
    div.appendChild(sp);
    if (l.keyframes.length > 1) {
      const del = document.createElement('button');
      del.textContent = '×';
      del.title = tr('delete');
      del.onclick = (e) => {
        e.stopPropagation();
        l.keyframes.splice(idx, 1);
        syncPositionsFromTime();
        renderTimeline();
        renderKfList();
        updateKfButtonState();
        pushHistory();
      };
      div.appendChild(del);
    }
    kfList.appendChild(div);
  });
}

simplifyKfBtn.onclick = () => {
  const l = getActiveLayer();
  if (!l || l.keyframes.length <= 2) return;
  const backup = l.keyframes.map(k => ({ ...k }));
  const tam = backup.map((k) => k.size).sort((a, b) => a - b);
  const mid = tam[Math.floor(tam.length / 2)];
  const levels = [0.08, 0.12, 0.15].map((f) => [mid * f, mid * f * 1.33]);
  let reduced = backup;
  for (const [ep, es] of levels) {
    const cand = simplifyTrackRDP(backup, ep, es);
    if (cand.length < backup.length) {
      reduced = cand;
      break;
    }
  }
  if (reduced.length >= backup.length) {
    showStatus(tr('pointsAlreadySimple', { n: backup.length }));
    return;
  }
  l.prevKeyframes = backup;
  l.keyframes = reduced;
  syncPositionsFromTime();
  renderTimeline();
  renderKfList();
  updateKfButtonState();
  updateUndoTrackBtn();
  pushHistory();
  showStatus(tr('pointsReduced', { a: backup.length, b: reduced.length }), 'ok');
};

clearKfBtn.onclick = () => {
  const l = getActiveLayer();
  if (!l || l.keyframes.length <= 1) return;
  const backup = l.keyframes.map(k => ({ ...k }));
  l.prevKeyframes = backup;
  l.keyframes = [{ time: +curTime.toFixed(3), x: l.pos.x, y: l.pos.y, size: l.pos.size, rot: normDeg(l.pos.rot || 0) }];
  l.lostRanges = null;
  syncPositionsFromTime();
  renderTimeline();
  renderKfList();
  renderVisRanges();
  updateKfButtonState();
  updateUndoTrackBtn();
  pushHistory();
  showStatus(tr('pointsReset'));
};

function addVoiceLayer() {
  if (!videoLoaded || !(videoTrackMeta && videoTrackMeta.hasAudio) || exporting || tracking) return null;
  if (audioMode !== 'webaudio' && !audioRoto) {
    showAlertDialog(tr('errAudioBrowserUnsupported'));
    return null;
  }
  let startT = clamp(curTime, 0, Math.max(0, duration - 0.1));
  if (duration - startT < 0.2) startT = Math.max(0, duration - 2.0);
  const endT = Math.min(duration, startT + 2.0);
  const l = createLayer('voice', {
    start: +startT.toFixed(3),
    end: +endT.toFixed(3),
    untouchedEnd: false,
    voiceMode: 'mute',
    voiceStyle: 'medium',
    voiceSeed: VoiceFx ? VoiceFx.newVoiceSeed() : 133742
  });
  drawAudioWaveform();
  restartPreviewAudioIfPlaying();
  updateMuteHintUI();
  if (muted && !muteTipShownForVideo) showMuteTip();
  return l;
}
function syncVoiceStyleUI(l) {
  if (!l || l.type !== 'voice') {
    if (voiceDisguiseWrap) voiceDisguiseWrap.classList.add('hidden');
    return;
  }
  const mode = VoiceFx ? VoiceFx.normalizeVoiceMode(l.voiceMode) : 'mute';
  if (voiceStyle) voiceStyle.value = VoiceFx ? VoiceFx.normalizeVoiceStyle(l.voiceStyle) : 'medium';
  if (voiceDisguiseWrap) voiceDisguiseWrap.classList.toggle('hidden', mode !== 'disguise');
  syncSegmentedControls();
}
addCensorBtn.onclick = () => createLayer('censor');
addEmojiBtn.onclick = openNewEmojiModal;
addTextBtn.onclick = () => createLayer('text', { value: tr('defaultTextSample') });
addImageBtn.onclick = () => { imagePickMode = 'new'; imageFileInput.value = ''; imageFileInput.click(); };
if (addVoiceBtn) addVoiceBtn.onclick = addVoiceLayer;
if (voiceMode) {
  voiceMode.addEventListener('change', () => {
    const l = getActiveLayer();
    if (!l || l.type !== 'voice') return;
    l.voiceMode = VoiceFx ? VoiceFx.normalizeVoiceMode(voiceMode.value) : 'mute';
    syncVoiceStyleUI(l);
    renderTimeline();
    drawAudioWaveform();
    restartPreviewAudioIfPlaying();
    pushHistory();
  });
}
if (voiceStyle) {
  voiceStyle.addEventListener('change', () => {
    const l = getActiveLayer();
    if (!l || l.type !== 'voice') return;
    l.voiceStyle = VoiceFx ? VoiceFx.normalizeVoiceStyle(voiceStyle.value) : 'medium';
    syncSegmentedControls();
    restartPreviewAudioIfPlaying();
    pushHistory();
  });
}
if (voiceFullBtn) {
  voiceFullBtn.onclick = () => {
    const l = getActiveLayer();
    if (!l || l.type !== 'voice' || !videoLoaded || !(duration > 0) || exporting || tracking) return;
    l.start = 0;
    l.end = +duration.toFixed(3);
    l.untouchedEnd = true;
    syncLayerTimeInputs(l);
    renderTimeline();
    drawAudioWaveform();
    restartPreviewAudioIfPlaying();
    pushHistory();
  };
}
[
  [voiceStartInput, 'start'],
  [voiceEndInput, 'end']
].forEach(([el, which]) => {
  if (!el) return;
  el.addEventListener('focus', guardaTiempo);
  el.addEventListener('input', () => {
    const raw = String(el.value).trim();
    if (raw === '' || raw === '-' || raw.endsWith('.') || raw.endsWith(',')) return;
    reponTiempo();
    applyLayerTimeRange(which, raw, false, false);
  });
  el.addEventListener('change', () => {
    const l = getActiveLayer();
    if (!l || l.type !== 'voice') return;
    reponTiempo();
    const raw = String(el.value).trim();
    if (!raw) { el.value = (which === 'start' ? l.start : l.end).toFixed(1); renderTimeline(); renderVisRanges(); return; }
    applyLayerTimeRange(which, raw, false, true);
    el.value = (which === 'start' ? l.start : l.end).toFixed(1);
  });
});
if (voiceStartMinus) voiceStartMinus.onclick = () => { const l = getActiveLayer(); if (l && l.type === 'voice') applyLayerTimeRange('start', l.start - 0.1, false, true); };
if (voiceStartPlus) voiceStartPlus.onclick = () => { const l = getActiveLayer(); if (l && l.type === 'voice') applyLayerTimeRange('start', l.start + 0.1, false, true); };
if (voiceEndMinus) voiceEndMinus.onclick = () => { const l = getActiveLayer(); if (l && l.type === 'voice') applyLayerTimeRange('end', l.end - 0.1, false, true); };
if (voiceEndPlus) voiceEndPlus.onclick = () => { const l = getActiveLayer(); if (l && l.type === 'voice') applyLayerTimeRange('end', l.end + 0.1, false, true); };
if (voiceStartNow) voiceStartNow.onclick = () => { if (videoLoaded) applyLayerTimeRange('start', curTime, false, true); };
if (voiceEndNow) voiceEndNow.onclick = () => { if (videoLoaded) applyLayerTimeRange('end', curTime, false, true); };
function layerVisualGroup(l) {
  if (!l || l.type === 'voice') return null;
  return l.type === 'censor' ? 'censor' : 'overlay';
}
function getLayerOrderNeighbors(id) {
  const idx = layers.findIndex((v) => v.id === id);
  if (idx < 0) return { group: null, groupCount: 0, idx: -1, prevIdx: -1, nextIdx: -1 };
  const group = layerVisualGroup(layers[idx]);
  if (!group) return { group: null, groupCount: 0, idx, prevIdx: -1, nextIdx: -1 };
  const same = [];
  for (let i = 0; i < layers.length; i++) {
    if (layerVisualGroup(layers[i]) === group) same.push(i);
  }
  const pos = same.indexOf(idx);
  return {
    group,
    groupCount: same.length,
    idx,
    prevIdx: pos > 0 ? same[pos - 1] : -1,
    nextIdx: pos >= 0 && pos < same.length - 1 ? same[pos + 1] : -1
  };
}
function updateLayerOrderButtons(busy) {
  if (!layerOrderRow || !layerBackBtn || !layerFrontBtn) return;
  const isBusy = (busy !== undefined) ? !!busy : (loading || exporting || tracking);
  const active = getActiveLayer();
  const info = active ? getLayerOrderNeighbors(active.id) : { group: null, groupCount: 0, prevIdx: -1, nextIdx: -1 };
  const show = !!(info.group && info.groupCount > 1);
  layerOrderRow.classList.toggle('hidden', !show);
  layerBackBtn.disabled = isBusy || !show || info.prevIdx < 0;
  layerFrontBtn.disabled = isBusy || !show || info.nextIdx < 0;
}
function moveLayerOrder(id, dir) {
  if (loading || exporting || tracking) return false;
  const info = getLayerOrderNeighbors(id);
  const targetIdx = dir < 0 ? info.prevIdx : info.nextIdx;
  if (info.idx < 0 || targetIdx < 0) return false;
  const tmp = layers[info.idx];
  layers[info.idx] = layers[targetIdx];
  layers[targetIdx] = tmp;
  repaintPreview(true);
  renderOverlays();
  renderTimeline();
  updateLayerOrderButtons();
  pushHistory();
  announceSR(tr(dir < 0 ? 'layerSendBack' : 'layerBringForward'));
  return true;
}
function syncLayerTypeUI(busy) {
  if (!layerTypeField || !layerTypeSeg) return;
  const isBusy = (busy !== undefined) ? !!busy : (loading || exporting || tracking);
  const active = getActiveLayer();
  const show = !!(active && active.type !== 'voice');
  layerTypeField.classList.toggle('hidden', !show);
  layerTypeSeg.querySelectorAll('button[data-ltype]').forEach((b) => {
    const on = !!(active && b.dataset.ltype === active.type);
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.disabled = isBusy || !show;
  });
}
function convertLayerType(l, newType, imageOpts) {
  if (!l || l.type === 'voice' || newType === 'voice' || newType === l.type || loading || exporting || tracking) return false;
  if (newType === 'image' && !imageOpts) {
    imagePickMode = 'convert';
    imageConvertLayerId = l.id;
    imageFileInput.value = '';
    imageFileInput.click();
    return false;
  }
  const wasCensor = l.type === 'censor';
  const toCensor = newType === 'censor';
  if (wasCensor !== toCensor) {
    const f = wasCensor ? 1.25 : 1 / 1.25;
    l.pos.size = clamp(l.pos.size * f, 0.03, 1.2);
    l.keyframes.forEach((k) => { k.size = clamp(k.size * f, 0.03, 1.2); });
  }
  const oldImgMedia = (l.type === 'image' && l.media) ? l.media : null;
  l.type = newType;
  l.animIn = normalizeAnimList(l.animIn, newType === 'text', false);
  l.animOut = normalizeAnimList(l.animOut, newType === 'text', true);
  if (l.el) l.el.classList.toggle('type-censor', newType === 'censor');
  if (newType === 'censor') {
    l.media = null;
    l.file = null;
    l.fileName = '';
    if (l.img) l.img.removeAttribute('src');
    l.censorMode = l.censorMode || 'blur';
    l.censorShape = l.censorShape || 'oval';
    l.censorStrength = l.censorStrength || 90;
    l.censorAspect = l.censorAspect || 1.25;
  } else if (newType === 'emoji') {
    l.file = null;
    l.fileName = '';
    if (!l.emoji) l.emoji = '😎';
    updateLayerGraphic(l);
  } else if (newType === 'text') {
    l.file = null;
    l.fileName = '';
    if (!l.text || !l.text.trim()) l.text = tr('defaultTextSample');
    l.font = l.font || 'system-ui, -apple-system, sans-serif';
    l.color = l.color || '#ffffff';
    l.stroke = l.stroke || 'black';
    updateLayerGraphic(l);
  } else if (newType === 'image') {
    l.media = imageOpts.media;
    l.file = imageOpts.file;
    l.fileName = imageOpts.fileName;
    updateLayerGraphic(l);
  }
  selectLayer(l.id);
  repaintPreview(true);
  renderOverlays();
  renderTimeline();
  updateLayerOrderButtons();
  if (people.length) renderPeople();
  pushHistory();
  if (oldImgMedia && !isMediaInHistory(oldImgMedia)) releaseMedia(oldImgMedia);
  showStatus(tr('layerTypeChanged'), 'ok');
  announceSR(tr('layerTypeChanged'));
  return true;
}
if (layerTypeSeg) {
  layerTypeSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-ltype]');
    if (!b) return;
    convertLayerType(getActiveLayer(), b.dataset.ltype);
  });
}

if (layerBackBtn) layerBackBtn.onclick = () => { if (activeLayerId !== null) moveLayerOrder(activeLayerId, -1); };
if (layerFrontBtn) layerFrontBtn.onclick = () => { if (activeLayerId !== null) moveLayerOrder(activeLayerId, 1); };
dupLayerBtn.onclick = duplicateLayer;
delLayerBtn.onclick = () => {
  const idx = layers.findIndex((l) => l.id === activeLayerId);
  if (idx === -1) return;
  const near = layers[idx > 0 ? idx - 1 : 1];
  removeLayer(activeLayerId, near ? near.id : null);
};
changeImageBtn.onclick = () => { imagePickMode = 'replace'; imageFileInput.value = ''; imageFileInput.click(); };

function duplicateLayer() {
  const src = getActiveLayer();
  if (!src) return;
  const copy = createLayer(src.type, {
    censorMode: src.censorMode,
    censorShape: src.censorShape,
    censorStrength: src.censorStrength,
    censorAspect: src.censorAspect,
    voiceMode: src.voiceMode,
    voiceStyle: src.voiceStyle,
    voiceSeed: src.type === 'voice' ? (VoiceFx ? VoiceFx.newVoiceSeed() : src.voiceSeed) : src.voiceSeed,
    start: src.start,
    end: src.end,
    untouchedEnd: src.untouchedEnd,
    value: src.type === 'emoji' ? src.emoji : src.text,
    media: src.type === 'image' ? src.media : null,
    file: src.type === 'image' ? src.file : null,
    fileName: src.fileName,
    motionCurve: src.motionCurve,
    size: src.pos.size,
    rot: src.pos.rot,
    off: !!src.off,
    skipHistory: true
  });
  copy.font = src.font;
  copy.color = src.color;
  copy.stroke = src.stroke;
  copy.start = src.start;
  copy.end = src.end;
  copy.untouchedEnd = src.untouchedEnd;
  copy.off = !!src.off;
  copy.hiddenRanges = normalizeHiddenRanges(src.hiddenRanges, copy.start, copy.end);
  if (copy.type === 'voice') {
    copy.keyframes = [];
    drawAudioWaveform();
    restartPreviewAudioIfPlaying();
  } else {
    copy.animIn = normalizeAnimList(src.animIn, src.type === 'text', false);
    copy.animOut = normalizeAnimList(src.animOut, src.type === 'text', true);
    copy.animDur = src.animDur !== undefined ? src.animDur : 0.4;
    copy.animDurOut = animDurOf(src, true);
    copy.pos = { x: Math.min(0.95, src.pos.x + 0.05), y: Math.min(0.95, src.pos.y + 0.05), size: src.pos.size, rot: normDeg(src.pos.rot || 0) };
    copy.keyframes = src.keyframes.map(k => ({ time: k.time, x: Math.min(0.95, k.x + 0.05), y: Math.min(0.95, k.y + 0.05), size: k.size, rot: normDeg(k.rot || 0) }));
    if (copy.type !== 'image' && copy.type !== 'censor') updateLayerGraphic(copy);
  }
  selectLayer(copy.id);
  syncPositionsFromTime();
  pushHistory();
  announceSR(tr('duplicate'));
}

/* ---------- Pulsación larga, ocultar y borrar con Deshacer ---------- */
let holdMenuOpen = false;
function updateEmpty() {
  updateClearWorkBtn();
  updateVideoTrackSelectionUI();
  if (typeof openPane !== 'undefined' && openPane === 'faces') renderPeople();
}
function watchLongPress(root, selector, fn) {
  if (!root) return;
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest(selector);
    if (!el || e.button > 0) return;
    if (e.target.closest('.handle, .kf-dot, .resize-knob, .rotate-knob')) return;
    const id = el.dataset.id, x = e.clientX, y = e.clientY;
    const timer = setTimeout(() => { stop(); if (navigator.vibrate) navigator.vibrate(12); fn(Number(id), x, y); }, 450);
    const move = (ev) => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > 8) stop(); };
    function stop() {
      clearTimeout(timer);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', stop, true);
      window.removeEventListener('pointercancel', stop, true);
      root.removeEventListener('scroll', stop, true);
    }
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', stop, true);
    window.addEventListener('pointercancel', stop, true);
    root.addEventListener('scroll', stop, true);
  }, true);
  root.addEventListener('contextmenu', (e) => { if (e.target.closest(selector)) e.preventDefault(); });
}
function closeHoldMenu() {
  if (holdMenu) holdMenu.classList.add('hidden');
  setTimeout(() => { holdMenuOpen = false; }, 0);
}
function openHoldMenu(id, x, y) {
  const l = layers.find((v) => v.id === id);
  if (!l || exporting || tracking || loading || !holdMenu) return;
  draggingLayer = null;
  holdMenuOpen = true;
  holdMenu.innerHTML = '';
  const actions = [
    [ojoKey(l), () => { l.off = !l.off; repaintPreview(true); renderOverlays(); renderTimeline(); if (l.type === 'voice') { drawAudioWaveform(); restartPreviewAudioIfPlaying(); updateMuteHintUI(); } if (typeof openPane !== 'undefined' && openPane === 'faces') renderPeople(); pushHistory(); }]
  ];
  if (videoLoaded && duration > 0 && curTime > l.start + 0.1 && curTime < l.end - 0.1) {
    actions.push(['splitLayer', () => splitLayer(id)]);
  }
  const ord = getLayerOrderNeighbors(id);
  if (ord.nextIdx >= 0) actions.push(['layerBringForward', () => moveLayerOrder(id, 1)]);
  if (ord.prevIdx >= 0) actions.push(['layerSendBack', () => moveLayerOrder(id, -1)]);
  actions.push(
    ['duplicate', () => { selectLayer(id); duplicateLayer(); }],
    ['delete', () => removeLayer(id)]
  );
  actions.forEach(([key, run]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = key === 'delete' ? 'is-danger' : '';
    b.textContent = tr(key);
    b.onclick = () => { closeHoldMenu(); run(); };
    holdMenu.appendChild(b);
  });
  holdMenu.classList.remove('hidden');
  const r = holdMenu.getBoundingClientRect();
  holdMenu.style.left = clamp(x - r.width / 2, 8, Math.max(8, innerWidth - r.width - 8)) + 'px';
  holdMenu.style.top = clamp(y - r.height - 18, 8, innerHeight - r.height - 8) + 'px';
}
window.addEventListener('pointerdown', (e) => {
  if (!holdMenuOpen || (holdMenu && holdMenu.contains(e.target))) return;
  e.preventDefault();
  e.stopPropagation();
  closeHoldMenu();
}, true);
function removeLayer(id, nextSel) {
  const l = layers.find((v) => v.id === id);
  if (!l) return;
  const wasVoice = l.type === 'voice';
  dropLayer(l);
  if (activeLayerId === id) selectLayer(nextSel === undefined ? null : nextSel);
  repaintPreview(true);
  renderOverlays();
  renderTimeline();
  if (wasVoice) { drawAudioWaveform(); restartPreviewAudioIfPlaying(); updateMuteHintUI(); }
  if (typeof openPane !== 'undefined' && openPane === 'faces') renderPeople();
  updateEmpty();
  pushHistory();
  showStatus(escapeHtml(tr('layerDeleted')) + ' <button type="button" class="toast-btn">' + escapeHtml(tr('undo')) + '</button>');
  const btn = statusMsg.querySelector('.toast-btn');
  if (btn) btn.onclick = (e) => { e.stopPropagation(); showStatus(''); undoAction(); };
}
watchLongPress(layerTracks, '.track-bar', openHoldMenu);
watchLongPress(stage, '.layer-item', openHoldMenu);
watchLongPress(layerChips, '.layer-chip', openHoldMenu);

function releaseMedia(media) {
  if (!media || media.kind === undefined) return;
  if (layers.some(l => l.media === media)) return;
  if (isMediaInHistory(media)) return;
  if (media.url && media.url.startsWith('blob:')) URL.revokeObjectURL(media.url);
  const close = (s) => { if (s && typeof s.close === 'function') { try { s.close(); } catch (e) {} } };
  if (media.kind === 'static') close(media.source);
  else if (media.frames) media.frames.forEach(f => close(f.source));
}

imageFileInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const mode = imagePickMode;
  setProgress(tr('decodingImage', { name: file.name }), 30);
  try {
    const media = await decodeImageFile(file);
    const cleanFile = media.kind === 'static' ? null : file;
    if (mode === 'new') {
      createLayer('image', { media: media, file: cleanFile, fileName: file.name });
    } else if (mode === 'convert') {
      const target = layers.find((x) => x.id === imageConvertLayerId);
      imageConvertLayerId = null;
      if (target && target.type !== 'voice') {
        if (!convertLayerType(target, 'image', { media: media, file: cleanFile, fileName: file.name })) {
          releaseMedia(media);
        }
      } else {
        releaseMedia(media);
      }
    } else {
      const l = getActiveLayer();
      if (l && l.type === 'image') {
        const old = l.media;
        l.media = media;
        l.file = cleanFile;
        l.fileName = file.name;
        updateLayerGraphic(l);
        selectLayer(l.id);
        pushHistory();
        releaseMedia(old);
      }
    }
    if (media.kind === 'anim' && statusMsg.textContent !== tr('animImageTruncated')) showStatus(escapeHtml(tr('gifLoadedInfo', { n: media.frames.length, s: media.total.toFixed(2) })), 'ok');
    setProgress(tr('imageReady'), 100);
    setTimeout(() => { if (!exporting && !loading && !tracking) hideProgress(); }, 400);
  } catch (err) {
    console.error(err);
    hideProgress();
    showStatus(escapeHtml(tr('openImageErr', { msg: err && err.message ? err.message : String(err) })), 'err');
  }
});

function onCensorStyleChange(deferPaint) {
  const l = getActiveLayer();
  if (!l || l.type !== 'censor') return;
  l.censorMode = censorMode.value;
  l.censorShape = censorShape.value;
  l.censorStrength = clamp(parseInt(censorStrength.value, 10) || 55, 10, 100);
  l.censorAspect = clamp(parseFloat(censorAspect.value) || 1.25, 0.25, 2.0);
  censorStrengthVal.textContent = l.censorStrength + '%';
  censorAspectVal.textContent = l.censorAspect.toFixed(2) + '×';
  censorStrength.closest('.slider-row').classList.toggle('hidden', l.censorMode === 'solid');
  syncCensorStrengthWarn(l);
  if (deferPaint !== true) renderTimeline();
  if (deferPaint === true) scheduleOverlayRender();
  else renderOverlays();
  scheduleHistory();
}
censorMode.addEventListener('change', () => onCensorStyleChange(false));
censorShape.addEventListener('change', () => onCensorStyleChange(false));
censorStrength.addEventListener('input', () => onCensorStyleChange(true));
censorAspect.addEventListener('input', () => onCensorStyleChange(true));

let emojiComposing = false;
function handleEmojiInputValue(allowClear) {
  const l = getActiveLayer();
  if (!l || l.type !== 'emoji') return;
  const raw = emojiChar.value;
  if (!raw || !raw.trim()) return;
  const picked = extractLastEmoji(raw, l.emoji);
  if (!picked) {
    if (allowClear) {
      emojiChar.value = l.emoji;
      showStatus(tr('onlyEmojisHint'));
    }
    return;
  }
  emojiComposing = false;
  emojiChar.value = picked;
  setLayerEmoji(picked);
}
emojiChar.addEventListener('compositionstart', () => { emojiComposing = true; });
emojiChar.addEventListener('compositionend', () => { emojiComposing = false; handleEmojiInputValue(true); });
emojiChar.addEventListener('focus', () => { setTimeout(() => { try { emojiChar.select(); } catch (e) {} }, 0); });
emojiChar.addEventListener('input', (e) => { handleEmojiInputValue(!emojiComposing && !e.isComposing); });
emojiChar.addEventListener('blur', () => {
  const l = getActiveLayer();
  if (l && l.type === 'emoji' && !emojiChar.value.trim()) emojiChar.value = l.emoji;
});

function syncAnimDurUI(layer) {
  const dIn = layer ? animDurOf(layer, false) : 0.4;
  const dOut = layer ? animDurOf(layer, true) : 0.4;
  animDurSlider.value = String(dIn);
  animDurVal.textContent = dIn.toFixed(2) + 's';
  animDurOutSlider.value = String(dOut);
  animDurOutVal.textContent = dOut.toFixed(2) + 's';
}
function previewAnimSide(l, isExit) {
  if (!l || exporting || tracking || !videoLoaded || !(duration > 0)) return;
  if (!normalizeAnimList(isExit ? l.animOut : l.animIn, l.type === 'text', isExit).length) return;
  const origin = (snippetActive && snippetReturnTime !== null) ? snippetReturnTime : curTime;
  const retT = computeSafeEffectReturnTime(l, isExit, origin);
  const dur = clamp(animDurOf(l, isExit) + 0.65, 0.9, 3.7);
  if (isExit) {
    playPreviewSnippet(Math.max(l.start, l.end - dur), Math.min(duration, l.end + 0.25), retT);
  } else {
    const sT = clamp(l.start, firstTs, duration);
    playPreviewSnippet(sT, Math.min(l.end, sT + dur), retT);
  }
}
[[animDurSlider, false], [animDurOutSlider, true]].forEach(([el, isExit]) => {
  el.addEventListener('input', () => {
    const l = getActiveLayer();
    if (!l) return;
    const v = clamp(parseFloat(el.value) || 0.4, 0.15, 3.0);
    if (isExit) l.animDurOut = v;
    else l.animDur = v;
    syncAnimDurUI(l);
    renderOverlays();
    scheduleHistory();
  });
  el.addEventListener('change', () => previewAnimSide(getActiveLayer(), isExit));
});

function onTextStyleChange() {
  const l = getActiveLayer();
  if (!l || l.type !== 'text') return;
  const nextText = or(textInput.value, tr('text'));
  const nextFont = fontSelect.value;
  const nextColor = textColor.value;
  const nextStroke = strokeSelect.value;
  if (nextText === l.text && nextFont === l.font && nextColor === l.color && nextStroke === l.stroke) return;
  l.text = nextText;
  l.font = nextFont;
  l.color = nextColor;
  l.stroke = nextStroke;
  updateLayerGraphic(l);
  renderOverlays();
  renderTimeline();
  scheduleHistory();
}
textInput.addEventListener('input', onTextStyleChange);
textInput.addEventListener('change', onTextStyleChange);
fontSelect.addEventListener('change', onTextStyleChange);
textColor.addEventListener('input', onTextStyleChange);
textColor.addEventListener('change', onTextStyleChange);
strokeSelect.addEventListener('change', onTextStyleChange);

sizeSlider.addEventListener('input', () => {
  const l = getActiveLayer();
  if (!l) return;
  if (playing) pause();
  l.pos.size = parseFloat(sizeSlider.value);
  draggingLayer = l;
  commitPose(l);
  syncSizeUI(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
});
sizeSlider.addEventListener('change', () => { draggingLayer = null; renderOverlays(); renderTimeline(); renderKfList(); pushHistory(); });

rotSlider.addEventListener('input', () => {
  const l = getActiveLayer();
  if (!l) return;
  if (playing) pause();
  l.pos.rot = normDeg(parseFloat(rotSlider.value));
  draggingLayer = l;
  commitPose(l);
  syncRotUI(l);
  scheduleOverlayRender();
});
rotSlider.addEventListener('change', () => { draggingLayer = null; renderOverlays(); renderTimeline(); renderKfList(); pushHistory(); });

/* ---------- Control manual preciso por coordenadas ---------- */
function applyCoordChange(axis, rawVal) {
  const l = getActiveLayer();
  if (!l) return;
  const v = parseFloat(String(rawVal).replace(',', '.'));
  if (!isFinite(v)) return;
  if (playing) pause();
  if (axis === 'x') l.pos.x = clamp(v / 100, 0, 1);
  else if (axis === 'y') l.pos.y = clamp(v / 100, 0, 1);
  else if (axis === 'size') {
    l.pos.size = clamp(v / 100, 0.03, 1.2);
    syncSizeUI(l);
  }
  commitPose(l);
  renderOverlays();
  renderTimeline();
  renderKfList();
  updateKfButtonState();
  scheduleHistory();
}
[
  [posXInput, 'x'],
  [posYInput, 'y'],
  [posSizeInput, 'size']
].forEach(([el, axis]) => {
  el.addEventListener('input', () => applyCoordChange(axis, el.value));
  el.addEventListener('change', () => {
    applyCoordChange(axis, el.value);
    const l = getActiveLayer();
    if (l) {
      if (axis === 'x') el.value = (l.pos.x * 100).toFixed(1);
      else if (axis === 'y') el.value = (l.pos.y * 100).toFixed(1);
      else el.value = String(Math.round(l.pos.size * 100));
    }
  });
});

/* ---------- Inicio y fin exacto de capa (décimas de segundo) ---------- */
let tiempoPrevio = null;
function guardaTiempo() {
  const l = getActiveLayer();
  tiempoPrevio = l ? {
    id: l.id, start: l.start, end: l.end, u: l.untouchedEnd,
    h: (l.hiddenRanges || []).map((r) => r.slice()),
    p: l.lostRanges ? l.lostRanges.map((r) => r.slice()) : null
  } : null;
}
function reponTiempo() {
  const l = getActiveLayer(), o = tiempoPrevio;
  if (!l || !o || o.id !== l.id) return;
  l.start = o.start;
  l.end = o.end;
  l.untouchedEnd = o.u;
  l.hiddenRanges = o.h.map((r) => r.slice());
  l.lostRanges = o.p ? o.p.map((r) => r.slice()) : null;
}
function marcaCambio(...els) {
  els.forEach((el) => {
    if (!el) return;
    el.classList.remove('cambio');
    void el.offsetWidth;
    el.classList.add('cambio');
    setTimeout(() => el.classList.remove('cambio'), 1400);
  });
}

function applyLayerTimeRange(which, rawVal, seekPreview, immediateHistory) {
  const l = getActiveLayer();
  if (!l || loading || exporting || tracking) return;
  const v = parseFloat(String(rawVal).replace(',', '.'));
  if (!isFinite(v)) return;
  if (playing) pause();
  const rounded = which === 'start'
    ? Math.floor(v * 10 + 1e-6) / 10
    : Math.ceil(v * 10 - 1e-6) / 10;
  const upper = duration > 0 ? duration : 3600;
  const largo = Math.max(0.1, l.end - l.start);
  if (which === 'start') {
    l.start = +clamp(rounded, 0, Math.max(0, upper - 0.1)).toFixed(3);
    if (l.end < l.start + 0.1) {
      l.end = +Math.min(upper, l.start + largo).toFixed(3);
      l.untouchedEnd = false;
      marcaCambio(layerEndInput, voiceEndInput);
    }
  } else {
    l.end = +clamp(rounded, Math.min(upper, 0.1), upper).toFixed(3);
    l.untouchedEnd = false;
    if (l.start > l.end - 0.1) {
      l.start = +Math.max(0, l.end - largo).toFixed(3);
      marcaCambio(layerStartInput, voiceStartInput);
    }
  }
  l.hiddenRanges = normalizeHiddenRanges(l.hiddenRanges, l.start, l.end);
  const rangedLost = clipRanges(l.lostRanges, l.start, l.end);
  l.lostRanges = rangedLost.length ? rangedLost : null;
  syncLayerTimeInputs(l);
  if (seekPreview && duration > 0) {
    seekTo(which === 'start' ? l.start : l.end);
  } else {
    renderOverlays();
  }
  renderTimeline();
  renderVisRanges();
  if (l.type === 'voice') { drawAudioWaveform(); restartPreviewAudioIfPlaying(); }
  updateKfButtonState();
  updateVisAndSplitControls();
  if (immediateHistory) pushHistory();
  else scheduleHistory();
  if (immediateHistory) guardaTiempo();
}
[
  [layerStartInput, 'start'],
  [layerEndInput, 'end']
].forEach(([el, which]) => {
  if (!el) return;
  el.addEventListener('focus', guardaTiempo);
  el.addEventListener('input', () => {
    const raw = String(el.value).trim();
    if (raw === '' || raw === '-' || raw.endsWith('.') || raw.endsWith(',')) return;
    reponTiempo();
    applyLayerTimeRange(which, raw, false, false);
  });
  el.addEventListener('change', () => {
    const l = getActiveLayer();
    if (!l) return;
    reponTiempo();
    const raw = String(el.value).trim();
    if (!raw) { el.value = (which === 'start' ? l.start : l.end).toFixed(1); renderTimeline(); renderVisRanges(); return; }
    applyLayerTimeRange(which, raw, true, true);
    el.value = (which === 'start' ? l.start : l.end).toFixed(1);
  });
});
if (layerStartMinus) layerStartMinus.onclick = () => { const l = getActiveLayer(); if (l) applyLayerTimeRange('start', l.start - 0.1, true, true); };
if (layerStartPlus) layerStartPlus.onclick = () => { const l = getActiveLayer(); if (l) applyLayerTimeRange('start', l.start + 0.1, true, true); };
if (layerEndMinus) layerEndMinus.onclick = () => { const l = getActiveLayer(); if (l) applyLayerTimeRange('end', l.end - 0.1, true, true); };
if (layerEndPlus) layerEndPlus.onclick = () => { const l = getActiveLayer(); if (l) applyLayerTimeRange('end', l.end + 0.1, true, true); };
if (layerStartNow) layerStartNow.onclick = () => { if (videoLoaded) applyLayerTimeRange('start', curTime, false, true); };
if (layerEndNow) layerEndNow.onclick = () => { if (videoLoaded) applyLayerTimeRange('end', curTime, false, true); };

/* ---------- Tramos ocultos y dividir capa ---------- */
function clipRanges(ranges, lo, hi) {
  if (!Array.isArray(ranges) || !ranges.length) return [];
  const out = [];
  for (let i = 0; i < ranges.length; i++) {
    const a = Math.max(lo, Number(ranges[i][0]) || 0);
    const b = Math.min(hi, Number(ranges[i][1]) || 0);
    if (b - a >= 0.05) out.push([+a.toFixed(3), +b.toFixed(3)]);
  }
  return out;
}

function subtractHiddenRange(ranges, a, b) {
  if (!Array.isArray(ranges) || !ranges.length) return [];
  const out = [];
  for (let i = 0; i < ranges.length; i++) {
    const r0 = Number(ranges[i][0]);
    const r1 = Number(ranges[i][1]);
    if (r1 <= a + 1e-4 || r0 >= b - 1e-4) {
      out.push([r0, r1]);
    } else {
      if (a - r0 >= 0.05) out.push([+r0.toFixed(3), +a.toFixed(3)]);
      if (r1 - b >= 0.05) out.push([+b.toFixed(3), +r1.toFixed(3)]);
    }
  }
  return out;
}

function isLostRangeHidden(l, a, b) {
  if (!l || !Array.isArray(l.hiddenRanges) || !l.hiddenRanges.length) return false;
  return l.hiddenRanges.some(([ha, hb]) => ha <= a + 0.08 && hb >= b - 0.08);
}

function findHiddenRangeIdx(l, t) {
  if (!l || !Array.isArray(l.hiddenRanges) || !l.hiddenRanges.length) return -1;
  return l.hiddenRanges.findIndex(([a, b]) => t >= a - 1e-4 && t < b - 1e-4);
}

function applyHiddenRangesChange(l, nextRanges, focusMidT, openEditor) {
  if (!l) return;
  l.hiddenRanges = normalizeHiddenRanges(nextRanges, l.start, l.end);
  if (openEditor && focusMidT != null && l.hiddenRanges.length) {
    let found = l.hiddenRanges.findIndex(([a, b]) => focusMidT >= a - 1e-4 && focusMidT <= b + 1e-4);
    if (found < 0) {
      let bestDist = Infinity;
      l.hiddenRanges.forEach(([a, b], i) => {
        const d = Math.abs((a + b) / 2 - focusMidT);
        if (d < bestDist) { bestDist = d; found = i; }
      });
    }
    editingHiddenIdx = found;
  } else if (editingHiddenIdx >= l.hiddenRanges.length) {
    editingHiddenIdx = l.hiddenRanges.length - 1;
  }
  repaintPreview(true);
  renderOverlays();
  renderTimeline();
  renderVisRanges();
  updateVisAndSplitControls();
  pushHistory();
}

function syncHiddenGapInputs(l) {
  if (!hiddenRangeEditor) return;
  const r = (l && l.hiddenRanges && editingHiddenIdx >= 0) ? l.hiddenRanges[editingHiddenIdx] : null;
  if (!r) {
    hiddenRangeEditor.classList.add('hidden');
    return;
  }
  hiddenRangeEditor.classList.remove('hidden');
  if (gapStartInput) {
    gapStartInput.min = l.start.toFixed(1);
    gapStartInput.max = Math.max(l.start, r[1] - 0.1).toFixed(1);
    if (document.activeElement !== gapStartInput) gapStartInput.value = r[0].toFixed(1);
  }
  if (gapEndInput) {
    gapEndInput.min = Math.min(l.end, r[0] + 0.1).toFixed(1);
    gapEndInput.max = l.end.toFixed(1);
    if (document.activeElement !== gapEndInput) gapEndInput.value = r[1].toFixed(1);
  }
}

function renderVisRanges() {
  if (!visSection) return;
  const l = getActiveLayer();
  if (!l || l.type === 'voice') {
    visSection.classList.add('hidden');
    return;
  }
  visSection.classList.remove('hidden');
  ['hiddenRangesLabel', 'gapStartLabel', 'gapEndLabel'].forEach((base) => {
    const k = gapKey(base, l);
    visSection.querySelectorAll('[data-i18n="' + base + '"], [data-i18n="' + base + 'Txt"]').forEach((el) => {
      el.setAttribute('data-i18n', k);
      el.textContent = tr(k);
    });
  });

  const lost = Array.isArray(l.lostRanges) ? l.lostRanges.filter((r) => r && r.length >= 2 && r[1] > r[0]) : [];
  if (lostGapsBlock && lostGapsList) {
    lostGapsBlock.classList.toggle('hidden', !lost.length);
    lostGapsList.innerHTML = '';
    lost.forEach(([a, b]) => {
      const hidden = isLostRangeHidden(l, a, b);
      const chip = document.createElement('div');
      chip.className = 'kf-chip vis-chip-lost' + (hidden ? ' is-hidden-gap' : '');
      const sp = document.createElement('span');
      sp.textContent = fmtTime(a) + '–' + fmtTime(b);
      sp.title = tr('jumpToGap');
      sp.onclick = () => { if (videoLoaded) seekTo(clamp(a, 0, duration)); };
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = hidden ? ICON_EYE : ICON_EYE_OFF;
      btn.title = tr(gapKey(hidden ? 'showGap' : 'hideGap', l));
      btn.setAttribute('aria-label', btn.title);
      btn.onclick = (e) => {
        e.stopPropagation();
        if (exporting || tracking || loading) return;
        const cur = (l.hiddenRanges || []).map(r => r.slice());
        if (hidden) {
          applyHiddenRangesChange(l, subtractHiddenRange(cur, a, b), null, false);
        } else {
          cur.push([a, b]);
          applyHiddenRangesChange(l, cur, (a + b) / 2, true);
        }
      };
      chip.appendChild(sp);
      chip.appendChild(btn);
      lostGapsList.appendChild(chip);
    });
  }

  const hiddenList = Array.isArray(l.hiddenRanges) ? l.hiddenRanges : [];
  if (editingHiddenIdx >= hiddenList.length) editingHiddenIdx = -1;
  if (hiddenRangesBlock && hiddenRangesList) {
    hiddenRangesBlock.classList.toggle('hidden', !hiddenList.length);
    hiddenRangesList.innerHTML = '';
    hiddenList.forEach(([a, b], idx) => {
      const isEditing = idx === editingHiddenIdx;
      const chip = document.createElement('div');
      chip.className = 'kf-chip vis-chip-hidden' + (isEditing ? ' is-editing' : '');
      const sp = document.createElement('span');
      sp.innerHTML = ICON_EYE_OFF + escapeHtml(fmtTime(a) + '–' + fmtTime(b));
      sp.title = tr('jumpToGap');
      sp.onclick = () => {
        editingHiddenIdx = isEditing ? -1 : idx;
        if (!isEditing && videoLoaded) seekTo(clamp(a, 0, duration));
        renderVisRanges();
        updateVisAndSplitControls();
      };
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = '×';
      del.title = tr(gapKey('showGap', l));
      del.setAttribute('aria-label', tr(gapKey('showGap', l)));
      del.onclick = (e) => {
        e.stopPropagation();
        if (exporting || tracking || loading) return;
        const next = hiddenList.map(r => r.slice());
        next.splice(idx, 1);
        if (editingHiddenIdx === idx) editingHiddenIdx = -1;
        else if (editingHiddenIdx > idx) editingHiddenIdx--;
        applyHiddenRangesChange(l, next, null, false);
      };
      chip.appendChild(sp);
      chip.appendChild(del);
      hiddenRangesList.appendChild(chip);
    });
    syncHiddenGapInputs(l);
  }
}

function updateVisAndSplitControls(busy) {
  const isBusy = (busy !== undefined) ? !!busy : (loading || exporting || tracking);
  const active = getActiveLayer();
  const isVoice = !!(active && active.type === 'voice');
  const canSplit = !isBusy && !!active && videoLoaded && duration > 0 && curTime > active.start + 0.1 && curTime < active.end - 0.1;
  if (splitLayerBtn) splitLayerBtn.disabled = !canSplit;

  const canVis = !isBusy && !!active && !isVoice && videoLoaded && duration > 0;
  const inHidden = canVis && isTimeInHiddenRange(active, curTime);
  const canHideNow = canVis && (inHidden || (curTime >= active.start - 0.02 && curTime <= active.end - 0.08));
  const canGapNow = canVis && !inHidden && (active.end - active.start >= 0.15) && curTime >= active.start - 0.02 && curTime <= active.end - 0.02;
  const key = (active ? active.type : '') + '|' + (inHidden ? '1' : '0') + '|' + (canHideNow ? '1' : '0') + '|' + (canGapNow ? '1' : '0');
  if (hideToggleBtn && key !== lastVisBtnKey) {
    lastVisBtnKey = key;
    hideToggleBtn.classList.toggle('is-active', inHidden);
    hideToggleBtn.setAttribute('aria-pressed', inHidden ? 'true' : 'false');
    if (hideToggleLabel) hideToggleLabel.textContent = tr(gapKey(inHidden ? 'showFromHere' : 'hideFromHere', active));
    const svg = hideToggleBtn.querySelector('svg');
    if (svg) {
      svg.innerHTML = inHidden
        ? '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>'
        : '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>';
    }
  }
  if (hideToggleBtn) hideToggleBtn.disabled = !canHideNow;
  if (addGapBtn) addGapBtn.disabled = !canGapNow;
  const gapEdDis = isBusy || !active || isVoice || !videoLoaded || editingHiddenIdx < 0 || !active.hiddenRanges || !active.hiddenRanges[editingHiddenIdx];
  [gapStartInput, gapEndInput, gapStartMinus, gapStartPlus, gapEndMinus, gapEndPlus, gapStartNow, gapEndNow].forEach(el => { if (el) el.disabled = gapEdDis; });
}

function applyHiddenGapBound(which, rawVal, seekPreview, immediateHistory) {
  const l = getActiveLayer();
  if (!l || l.type === 'voice' || loading || exporting || tracking || editingHiddenIdx < 0) return;
  if (!l.hiddenRanges || !l.hiddenRanges[editingHiddenIdx]) return;
  const v = parseFloat(String(rawVal).replace(',', '.'));
  if (!isFinite(v)) return;
  if (playing) pause();
  const r = l.hiddenRanges[editingHiddenIdx];
  const rounded = which === 'start'
    ? Math.floor(v * 10 + 1e-6) / 10
    : Math.ceil(v * 10 - 1e-6) / 10;
  let nextA = r[0], nextB = r[1];
  if (which === 'start') {
    nextA = +clamp(rounded, l.start, Math.max(l.start, r[1] - 0.1)).toFixed(3);
  } else {
    nextB = +clamp(rounded, Math.min(l.end, r[0] + 0.1), l.end).toFixed(3);
  }
  if (nextB - nextA < 0.05) return;
  const next = l.hiddenRanges.map(x => x.slice());
  next[editingHiddenIdx] = [nextA, nextB];
  const mid = (nextA + nextB) / 2;
  l.hiddenRanges = normalizeHiddenRanges(next, l.start, l.end);
  const found = l.hiddenRanges.findIndex(([a, b]) => mid >= a - 1e-4 && mid <= b + 1e-4);
  if (found >= 0) editingHiddenIdx = found;
  repaintPreview(true);
  renderOverlays();
  renderTimeline();
  renderVisRanges();
  updateVisAndSplitControls();
  if (seekPreview && duration > 0) seekTo(which === 'start' ? nextA : nextB);
  if (immediateHistory) pushHistory();
  else scheduleHistory();
}

if (hideToggleBtn) {
  hideToggleBtn.onclick = () => {
    const l = getActiveLayer();
    if (!l || l.type === 'voice' || !videoLoaded || !(duration > 0) || loading || exporting || tracking) return;
    if (playing) pause();
    const t = +clamp(curTime, l.start, l.end).toFixed(3);
    const curIdx = findHiddenRangeIdx(l, t);
    if (curIdx !== -1) {
      const r = l.hiddenRanges[curIdx];
      const next = l.hiddenRanges.map(x => x.slice());
      if (t - r[0] < 0.08) {
        next.splice(curIdx, 1);
        editingHiddenIdx = -1;
        applyHiddenRangesChange(l, next, null, false);
      } else {
        next[curIdx][1] = t;
        applyHiddenRangesChange(l, next, (r[0] + t) / 2, true);
      }
      return;
    }
    if (t > l.end - 0.08) return;
    const nextExisting = (l.hiddenRanges || []).find(r => r[0] > t + 1e-4);
    const targetEnd = nextExisting
      ? (nextExisting[0] - t > 0.2 ? +(nextExisting[0] - 0.1).toFixed(3) : nextExisting[0])
      : +l.end.toFixed(3);
    if (targetEnd - t < 0.05) return;
    const next = (l.hiddenRanges || []).map(x => x.slice());
    next.push([t, targetEnd]);
    applyHiddenRangesChange(l, next, (t + targetEnd) / 2, true);
  };
}

if (addGapBtn) {
  addGapBtn.onclick = () => {
    const l = getActiveLayer();
    if (!l || l.type === 'voice' || !videoLoaded || !(duration > 0) || loading || exporting || tracking) return;
    if (isTimeInHiddenRange(l, curTime)) return;
    if (playing) pause();
    let a = +clamp(curTime, l.start, Math.max(l.start, l.end - 0.1)).toFixed(3);
    const nextExisting = (l.hiddenRanges || []).find(r => r[0] > a + 1e-4);
    const maxEnd = nextExisting ? Math.max(a + 0.1, +(nextExisting[0] - 0.05).toFixed(3)) : l.end;
    let b = +Math.min(maxEnd, a + 1.0).toFixed(3);
    if (b - a < 0.1) a = Math.max(l.start, +(b - 1.0).toFixed(3));
    if (b - a < 0.08) return;
    const next = (l.hiddenRanges || []).map(x => x.slice());
    next.push([a, b]);
    applyHiddenRangesChange(l, next, (a + b) / 2, true);
  };
}

[
  [gapStartInput, 'start'],
  [gapEndInput, 'end']
].forEach(([el, which]) => {
  if (!el) return;
  el.addEventListener('input', () => {
    const raw = String(el.value).trim();
    if (raw === '' || raw === '-' || raw.endsWith('.') || raw.endsWith(',')) return;
    applyHiddenGapBound(which, raw, false, false);
  });
  el.addEventListener('change', () => {
    const l = getActiveLayer();
    if (!l || editingHiddenIdx < 0 || !l.hiddenRanges || !l.hiddenRanges[editingHiddenIdx]) return;
    const raw = String(el.value).trim();
    const cur = l.hiddenRanges[editingHiddenIdx];
    if (!raw) { el.value = (which === 'start' ? cur[0] : cur[1]).toFixed(1); return; }
    applyHiddenGapBound(which, raw, true, true);
    const upd = l.hiddenRanges[editingHiddenIdx];
    if (upd) el.value = (which === 'start' ? upd[0] : upd[1]).toFixed(1);
  });
});
if (gapStartMinus) gapStartMinus.onclick = () => { const l = getActiveLayer(); const r = l && l.hiddenRanges && l.hiddenRanges[editingHiddenIdx]; if (r) applyHiddenGapBound('start', r[0] - 0.1, true, true); };
if (gapStartPlus) gapStartPlus.onclick = () => { const l = getActiveLayer(); const r = l && l.hiddenRanges && l.hiddenRanges[editingHiddenIdx]; if (r) applyHiddenGapBound('start', r[0] + 0.1, true, true); };
if (gapEndMinus) gapEndMinus.onclick = () => { const l = getActiveLayer(); const r = l && l.hiddenRanges && l.hiddenRanges[editingHiddenIdx]; if (r) applyHiddenGapBound('end', r[1] - 0.1, true, true); };
if (gapEndPlus) gapEndPlus.onclick = () => { const l = getActiveLayer(); const r = l && l.hiddenRanges && l.hiddenRanges[editingHiddenIdx]; if (r) applyHiddenGapBound('end', r[1] + 0.1, true, true); };
if (gapStartNow) gapStartNow.onclick = () => { if (videoLoaded) applyHiddenGapBound('start', curTime, false, true); };
if (gapEndNow) gapEndNow.onclick = () => { if (videoLoaded) applyHiddenGapBound('end', curTime, false, true); };

function splitLayer(id) {
  const src = id !== undefined ? layers.find(v => v.id === id) : getActiveLayer();
  if (!src || loading || exporting || tracking) return null;
  if (!videoLoaded || !(duration > 0) || curTime <= src.start + 0.1 || curTime >= src.end - 0.1) {
    showStatus(tr('splitMoveInside'));
    return null;
  }
  if (playing) pause();
  const t = +curTime.toFixed(3);
  const origEnd = src.end;
  const origUntouchedEnd = src.untouchedEnd === true;
  const isVoice = src.type === 'voice';
  const splitPose = isVoice
    ? { x: 0.5, y: 0.5, size: 0.18, rot: 0 }
    : (src.keyframes.length ? interpolate(src.keyframes, t, src.pos, src.motionCurve) : { ...src.pos });
  const splitKf = { time: t, x: splitPose.x, y: splitPose.y, size: splitPose.size, rot: normDeg(splitPose.rot || 0) };

  const right = createLayer(src.type, {
    censorMode: src.censorMode,
    censorShape: src.censorShape,
    censorStrength: src.censorStrength,
    censorAspect: src.censorAspect,
    voiceMode: src.voiceMode,
    voiceStyle: src.voiceStyle,
    voiceSeed: src.voiceSeed,
    start: t,
    end: origEnd,
    untouchedEnd: origUntouchedEnd,
    value: src.type === 'emoji' ? src.emoji : src.text,
    media: src.type === 'image' ? src.media : null,
    file: src.type === 'image' ? src.file : null,
    fileName: src.fileName,
    motionCurve: src.motionCurve,
    size: splitPose.size,
    rot: splitPose.rot,
    person: src.person || null,
    off: !!src.off,
    skipHistory: true,
    noSelect: true
  });
  right.font = src.font;
  right.color = src.color;
  right.stroke = src.stroke;
  right.start = t;
  right.end = origEnd;
  right.untouchedEnd = origUntouchedEnd;
  right.person = src.person || null;
  right.off = !!src.off;

  src.end = t;
  src.untouchedEnd = false;

  const leftLost = clipRanges(src.lostRanges, src.start, t);
  const rightLost = clipRanges(src.lostRanges, t, origEnd);
  src.lostRanges = leftLost.length ? leftLost : null;
  right.lostRanges = rightLost.length ? rightLost : null;

  const leftHidden = normalizeHiddenRanges(clipRanges(src.hiddenRanges, src.start, t), src.start, t);
  const rightHidden = normalizeHiddenRanges(clipRanges(src.hiddenRanges, t, origEnd), t, origEnd);
  src.hiddenRanges = leftHidden;
  right.hiddenRanges = rightHidden;

  if (!isVoice) {
    right.animIn = [];
    right.animOut = normalizeAnimList(src.animOut, src.type === 'text', true);
    src.animOut = [];
    right.animDur = src.animDur !== undefined ? src.animDur : 0.4;
    right.animDurOut = animDurOf(src, true);
    const leftKfs = src.keyframes.filter(k => k.time < t - 0.02).map(k => ({ ...k }));
    leftKfs.push({ ...splitKf });
    const rightKfs = [{ ...splitKf }].concat(src.keyframes.filter(k => k.time > t + 0.02).map(k => ({ ...k })));
    src.keyframes = leftKfs;
    right.keyframes = rightKfs;
    src.prevKeyframes = null;
    right.prevKeyframes = null;
    right.pos = { x: splitPose.x, y: splitPose.y, size: splitPose.size, rot: normDeg(splitPose.rot || 0) };
    if (right.type !== 'image' && right.type !== 'censor') updateLayerGraphic(right);
  } else {
    right.keyframes = [];
  }

  const srcIdx = layers.indexOf(src);
  const rightIdx = layers.indexOf(right);
  if (srcIdx !== -1 && rightIdx !== -1 && rightIdx !== srcIdx + 1) {
    layers.splice(rightIdx, 1);
    layers.splice(srcIdx + 1, 0, right);
  }
  if (src.el && right.el && src.el.parentNode) src.el.after(right.el);

  editingHiddenIdx = -1;
  if (isVoice) {
    drawAudioWaveform();
    restartPreviewAudioIfPlaying();
  }
  selectLayer(right.id);
  syncPositionsFromTime();
  repaintPreview(true);
  pushHistory();
  showStatus(tr('layerSplitDone'), 'ok');
  announceSR(tr('layerSplitDone'));
  return right;
}
if (splitLayerBtn) splitLayerBtn.onclick = () => splitLayer();

let listsTimer = null;
function scheduleListsRender() {
  clearTimeout(listsTimer);
  listsTimer = setTimeout(() => { renderTimeline(); renderKfList(); updateKfButtonState(); }, 200);
}

function nudgeActiveLayer(dx, dy, ds, dr) {
  const l = getActiveLayer();
  if (!l || loading || exporting || tracking) return;
  if (playing) pause();
  if (dx) l.pos.x = clamp(l.pos.x + dx, 0, 1);
  if (dy) l.pos.y = clamp(l.pos.y + dy, 0, 1);
  if (ds) {
    l.pos.size = clamp(Math.round((l.pos.size + ds) * 100) / 100, 0.03, 1.2);
    syncSizeUI(l);
  }
  if (dr) {
    l.pos.rot = normDeg((Number(l.pos.rot) || 0) + dr);
    syncRotUI(l);
  }
  commitPose(l);
  syncCoordInputs(l);
  scheduleOverlayRender();
  scheduleListsRender();
  updateKfButtonState();
  scheduleHistory();
}
window.addEventListener('pointerup', () => { if (activeNudgeStop) activeNudgeStop(); });
window.addEventListener('pointercancel', () => { if (activeNudgeStop) activeNudgeStop(); });
function bindRepeatNudge(el, fn) {
  let holdTimer = null;
  let repeatTimer = null;
  const stop = () => {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    if (repeatTimer) { clearInterval(repeatTimer); repeatTimer = null; }
    if (activeNudgeStop === stop) activeNudgeStop = null;
  };
  el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || (e.button !== undefined && e.button !== 0)) return;
    e.preventDefault();
    if (activeNudgeStop) activeNudgeStop();
    stop();
    activeNudgeStop = stop;
    fn();
    holdTimer = setTimeout(() => {
      repeatTimer = setInterval(() => {
        if (el.disabled) { stop(); return; }
        fn();
      }, 70);
    }, 300);
  });
  ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(ev => el.addEventListener(ev, stop));
  el.addEventListener('keydown', (e) => {
    if (el.disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  });
}
[
  [qNudgeLeft, -0.005, 0, 0],
  [qNudgeRight, 0.005, 0, 0],
  [qNudgeUp, 0, -0.005, 0],
  [qNudgeDown, 0, 0.005, 0],
  [qNudgeSizeDown, 0, 0, -0.01],
  [qNudgeSizeUp, 0, 0, 0.01],
  [nudgeLeft, -0.005, 0, 0],
  [nudgeRight, 0.005, 0, 0],
  [nudgeUp, 0, -0.005, 0],
  [nudgeDown, 0, 0.005, 0],
  [nudgeSizeDown, 0, 0, -0.01, 0],
  [nudgeSizeUp, 0, 0, 0.01, 0],
  [nudgeRotLeft, 0, 0, 0, -1],
  [nudgeRotRight, 0, 0, 0, 1]
].forEach(([el, dx, dy, ds, dr]) => bindRepeatNudge(el, () => nudgeActiveLayer(dx, dy, ds, dr)));

centerXBtn.onclick = () => {
  const l = getActiveLayer();
  if (!l || loading || exporting || tracking) return;
  if (snippetActive) cancelPreviewSnippet(false);
  if (playing) pause();
  l.pos.x = 0.5;
  commitPose(l);
  syncCoordInputs(l);
  renderOverlays();
  renderTimeline();
  renderKfList();
  updateKfButtonState();
  pushHistory();
};

resetRotBtn.onclick = () => {
  const l = getActiveLayer();
  if (!l || loading || exporting || tracking) return;
  if (playing) pause();
  l.pos.rot = 0;
  commitPose(l);
  syncRotUI(l);
  renderOverlays();
  renderTimeline();
  renderKfList();
  updateKfButtonState();
  pushHistory();
};

/* ---------- Seguimiento automático de caras 100 % local (MediaPipe: 2 modelos) ---------- */
async function browserNeedsAacEncoder() {
  await mbReady.catch(() => {});
  if (!MB || typeof MB.canEncodeAudio !== 'function') return false;
  try {
    return !(await MB.canEncodeAudio('aac', { sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }));
  } catch (e) {
    return true;
  }
}

async function isFaceModelCached() {
  if (!('caches' in window)) return false;
  try {
    const mlCache = await caches.open(ML_CACHE_NAME);
    const matchAny = async (url) => mlCache.match(url);
    let mpReady = !!(faceDetectors.far && faceDetectors.near);
    if (!mpReady) {
      const bundleUrl = new URL('mediapipe/vision_bundle.js', location.href).href;
      const nearUrl = new URL('mediapipe/blaze_face_short_range.tflite', location.href).href;
      const farUrl = new URL('mediapipe/blaze_face_full_range.tflite', location.href).href;
      const wasmSimd = new URL('mediapipe/wasm/vision_wasm_internal.wasm', location.href).href;
      const wasmNoSimd = new URL('mediapipe/wasm/vision_wasm_nosimd_internal.wasm', location.href).href;
      const wasmSimdJs = new URL('mediapipe/wasm/vision_wasm_internal.js', location.href).href;
      const wasmNoSimdJs = new URL('mediapipe/wasm/vision_wasm_nosimd_internal.js', location.href).href;
      const [b, mn, mf, w1, w2, j1, j2] = await Promise.all([
        matchAny(bundleUrl),
        matchAny(nearUrl),
        matchAny(farUrl),
        matchAny(wasmSimd),
        matchAny(wasmNoSimd),
        matchAny(wasmSimdJs),
        matchAny(wasmNoSimdJs)
      ]);
      mpReady = !!(b && mn && mf && ((w1 && j1) || (w2 && j2)));
    }
    if (!mpReady) return false;
    if (usaYunet() && !(await Promise.all(YUNET_ARCHIVOS.map(([f]) => matchAny(yunetUrl(f))))).every(Boolean)) return false;
    carasGuardadas = true;
    if (await browserNeedsAacEncoder()) {
      const aacMin = new URL('mediabunny-aac-encoder.min.js', location.href).href;
      const aacWkr = new URL('mediabunny-aac-encoder.worker.js', location.href).href;
      const [am, aw] = await Promise.all([matchAny(aacMin), matchAny(aacWkr)]);
      if (!am || !aw) return false;
    }
    if (usaYunet() && !(await matchAny(posturaUrl()))) return false;
    return true;
  } catch (e) {
    return false;
  }
}

async function fetchAndCacheWithProgress(rawUrl, onBytes, fallbackMime, signal) {
  if (signal && signal.aborted) throw new Error('__CANCEL__');
  const url = new URL(rawUrl, location.href).href;
  let mlCache = null;
  if ('caches' in window) {
    try {
      mlCache = await caches.open(ML_CACHE_NAME);
      const cached = await mlCache.match(url);
      if (cached) {
        if (onBytes) onBytes(0, 0, true);
        return;
      }
    } catch (e) {}
  }
  if (signal && signal.aborted) throw new Error('__CANCEL__');
  let res;
  try {
    res = await fetch(url, signal ? { signal } : undefined);
  } catch (err) {
    if ((signal && signal.aborted) || (err && err.name === 'AbortError')) throw new Error('__CANCEL__');
    throw err;
  }
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const lenHeader = parseInt(res.headers.get('content-length') || '0', 10);
  const contentLength = isFinite(lenHeader) && lenHeader > 0 ? lenHeader : 0;
  const rawCt = res.headers.get('content-type') || '';
  const ct = (fallbackMime === 'application/wasm' && rawCt.indexOf('wasm') === -1)
    ? 'application/wasm'
    : (rawCt || fallbackMime || 'application/octet-stream');
  let blob = null;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks = [];
    try {
      while (true) {
        if (signal && signal.aborted) {
          try { await reader.cancel(); } catch (e) {}
          throw new Error('__CANCEL__');
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength) {
          chunks.push(value);
          if (onBytes) onBytes(value.byteLength, contentLength, false);
        }
      }
    } catch (err) {
      if ((signal && signal.aborted) || (err && err.name === 'AbortError')) throw new Error('__CANCEL__');
      throw err;
    }
    blob = new Blob(chunks, { type: ct });
  } else {
    try {
      blob = await res.blob();
    } catch (err) {
      if ((signal && signal.aborted) || (err && err.name === 'AbortError')) throw new Error('__CANCEL__');
      throw err;
    }
    if (onBytes) onBytes(blob.size || 0, contentLength || blob.size || 0, false);
  }
  if (mlCache) {
    try {
      await mlCache.put(url, new Response(blob, { status: 200, headers: { 'Content-Type': ct } }));
    } catch (e) {}
  }
}

// Archivos de YuNet, el detector rápido: nombre, tipo y tamaño
const YUNET_ARCHIVOS = [["ort.js","text/javascript",46627],["ort-mjs.js","text/javascript",13000],["ort.wasm","application/wasm",1320836],["yunet.ort","application/octet-stream",293000]];
const yunetUrl = (f) => new URL('mediapipe/yunet-mini/' + f, location.href).href;
// Se usa en todos los aparatos, con el de siempre de ayudante. Con ?yunet=0 busca solo el de siempre
function usaYunet() { return QS.get('yunet') !== '0'; }
// El modelo de la postura. Al buscar caras se descarga solo si hace falta. Al preparar el modo avión, siempre
const posturaUrl = () => new URL('mediapipe/pose_landmarker_lite.task', location.href).href;
var carasGuardadas = false;
async function ensureFaceModelCached(onProgress, signal) {
  let bajando = false;
  const report = (pct) => { if (typeof onProgress === 'function') onProgress(clamp(pct, 2, 95), bajando); };
  if (signal && signal.aborted) throw new Error('__CANCEL__');
  report(2);
  const bundleUrl = new URL('mediapipe/vision_bundle.js', location.href).href;
  const wasmDir = new URL('mediapipe/wasm', location.href).href.replace(/\/$/, '');
  const nearUrl = new URL('mediapipe/blaze_face_short_range.tflite', location.href).href;
  const farUrl = new URL('mediapipe/blaze_face_full_range.tflite', location.href).href;

  if (!faceVisionCache) {
    await fetchAndCacheWithProgress(bundleUrl, null, 'text/javascript', signal);
    if (signal && signal.aborted) throw new Error('__CANCEL__');
    report(5);
    const vision = await import(bundleUrl);
    if (signal && signal.aborted) throw new Error('__CANCEL__');
    const fileset = await vision.FilesetResolver.forVisionTasks(wasmDir);
    if (signal && signal.aborted) throw new Error('__CANCEL__');
    faceVisionCache = { vision, fileset, nearUrl, farUrl };
  }
  const { vision, fileset } = faceVisionCache;

  const targets = [
    { url: fileset.wasmLoaderPath, mime: 'text/javascript', est: 320 * 1024 },
    { url: fileset.wasmBinaryPath, mime: 'application/wasm', est: 11.0 * 1024 * 1024 },
    { url: nearUrl, mime: 'application/octet-stream', est: 230 * 1024 },
    { url: farUrl, mime: 'application/octet-stream', est: 1084 * 1024 }
  ];
  // También se baja el detector rápido. Si falla, se sigue con el de siempre
  if (usaYunet()) YUNET_ARCHIVOS.forEach(([f, mime, est]) => targets.push({ url: yunetUrl(f), mime: mime, est: est, opcional: true }));
  if (usaYunet() && !tracking && !adelantando) targets.push({ url: posturaUrl(), mime: 'application/octet-stream', est: 5777746, opcional: true });
  const fallbackTotal = 12.7 * 1024 * 1024;
  let doneBytes = 0;
  let knownTotal = 0;
  let estRemaining = targets.reduce((a, t) => a + t.est, 0);

  for (const item of targets) {
    if (signal && signal.aborted) throw new Error('__CANCEL__');
    let fileLoaded = 0;
    let fileLenRecorded = false;
    const baja = () => fetchAndCacheWithProgress(item.url, (chunkLen, contentLength, wasCached) => {
      if (!wasCached) bajando = true;
      if (wasCached) {
        doneBytes += item.est;
        estRemaining = Math.max(0, estRemaining - item.est);
        const denom = Math.max(fallbackTotal, knownTotal + estRemaining, doneBytes);
        report(5 + (doneBytes / denom) * 87);
        return;
      }
      if (!fileLenRecorded && contentLength > 0) {
        fileLenRecorded = true;
        knownTotal += contentLength;
        estRemaining = Math.max(0, estRemaining - item.est);
      }
      fileLoaded += chunkLen;
      const current = doneBytes + fileLoaded;
      const denom = Math.max(fallbackTotal, knownTotal + estRemaining, current * 1.04);
      report(5 + (current / denom) * 87);
    }, item.mime, signal);
    try { await baja(); } catch (e) { if (!item.opcional || (signal && signal.aborted) || (e && e.message === '__CANCEL__')) throw e; }
    doneBytes += fileLoaded;
    if (!fileLenRecorded) estRemaining = Math.max(0, estRemaining - item.est);
  }
  report(92);
  return { vision, fileset, nearUrl, farUrl };
}

const MP_DELEGATE_KEY = 'anonify_mp_delegate_v1';
function getCachedMpDelegate() {
  if (IS_IOS) return 'CPU';
  try {
    const v = localStorage.getItem(MP_DELEGATE_KEY);
    return (v === 'CPU' || v === 'GPU') ? v : null;
  } catch (e) { return null; }
}
function saveCachedMpDelegate(d) {
  if (d === 'CPU' || d === 'GPU') {
    try { localStorage.setItem(MP_DELEGATE_KEY, d); } catch (e) {}
  }
}

async function pickDelegate(make, sample, options) {
  let best = null;
  for (const delegate of options) {
    try {
      const det = await make(delegate);
      det.detect(sample);
      const t0 = performance.now();
      for (let i = 0; i < 6; i++) det.detect(sample);
      const ms = (performance.now() - t0) / 6;
      if (best && best.ms <= ms) det.close();
      else { if (best) best.det.close(); best = { det: det, ms: ms, delegate: delegate }; }
    } catch (e) { console.warn('delegate ' + delegate, e); }
  }
  if (!best) throw new Error(tr('errFaceInit'));
  return best;
}

let faceFetchAbort = null;
let facesWorker = null;
let facesWorkerSeq = 0;
let facesWorkerReady = false;
let facesWorkerFailed = false;
const facesWorkerWait = new Map();

function closeFacesWorker() {
  facesWorkerReady = false;
  if (facesWorker) {
    try { facesWorker.postMessage({ type: 'close', id: ++facesWorkerSeq }); } catch (e) {}
    try { facesWorker.terminate(); } catch (e) {}
    facesWorker = null;
  }
  const pend = Array.from(facesWorkerWait.values());
  facesWorkerWait.clear();
  const err = new Error('faces worker cerrado');
  pend.forEach((w) => {
    if (w.timer) clearTimeout(w.timer);
    w.reject(err);
  });
}
function facesWorkerCall(msg, transfer, timeoutMs) {
  return new Promise((resolve, reject) => {
    if (!facesWorker) { reject(new Error('sin faces worker')); return; }
    const id = ++facesWorkerSeq;
    const ms = timeoutMs || (msg && msg.type === 'init' ? 30000 : 15000);
    const timer = setTimeout(() => {
      if (!facesWorkerWait.has(id)) return;
      facesWorkerWait.delete(id);
      facesWorkerFailed = true;
      closeFacesWorker();
      reject(new Error('faces worker timeout'));
    }, ms);
    facesWorkerWait.set(id, { resolve, reject, timer });
    try {
      facesWorker.postMessage({ ...msg, id }, transfer || []);
    } catch (e) {
      clearTimeout(timer);
      facesWorkerWait.delete(id);
      reject(e);
    }
  });
}
function yaMedido() {
  try { return localStorage.getItem('anonify_delegado_medido_v3') === '1'; } catch (e) { return false; }
}
// Si ya se está preparando, todos esperan al mismo
let facesWorkerPrep = null;
function ensureFacesWorker(nearUrl, farUrl) {
  if (!facesWorkerPrep) facesWorkerPrep = preparaFacesWorker(nearUrl, farUrl).finally(() => { facesWorkerPrep = null; });
  return facesWorkerPrep;
}
async function preparaFacesWorker(nearUrl, farUrl) {
  if (!ENGINE2 || facesWorkerFailed || typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function' || typeof createImageBitmap !== 'function') {
    return false;
  }
  if (facesWorker && facesWorkerReady) return true;
  closeFacesWorker();
  try {
    facesWorker = new Worker('faces.worker.js');
    facesWorker.onerror = (ev) => {
      console.warn('faces.worker error', ev);
      facesWorkerFailed = true;
      closeFacesWorker();
    };
    facesWorker.onmessage = (ev) => {
      const m = ev.data || {};
      const w = facesWorkerWait.get(m.id);
      if (!w) return;
      if (w.timer) clearTimeout(w.timer);
      facesWorkerWait.delete(m.id);
      if (m.type === 'fail') w.reject(new Error(m.message || 'faces worker fail'));
      else w.resolve(m);
    };
    const res = await facesWorkerCall({
      type: 'init',
      appVer: APP_VER,
      nearUrl: nearUrl,
      farUrl: farUrl,
      isIos: IS_IOS,
      cachedDelegate: yaMedido() ? getCachedMpDelegate() : null
    });
    if (res && res.preferredDelegate) {
      saveCachedMpDelegate(res.preferredDelegate);
      try { localStorage.setItem('anonify_delegado_medido_v3', '1'); } catch (e) {}
      apunta('detector: ' + JSON.stringify(res.medidas || {}) + ' ms, elegido ' + res.preferredDelegate);
      msDetector = Math.min(99, ...Object.values(res.medidas || {}));
    }
    facesWorkerReady = true;
    return true;
  } catch (err) {
    // Si se cerró a propósito (cancelar o exportar) no es un fallo: la próxima vez se prepara de nuevo
    if (!/cerrado/.test(String(err && err.message))) {
      console.warn('faces.worker no disponible, usando pagina', err);
      facesWorkerFailed = true;
    }
    closeFacesWorker();
    return false;
  }
}

// Deja el detector listo mientras se elige el vídeo: en un móvil lento son 4 o 5 segundos menos de espera
let adelantando = false;
async function adelantaDetector() {
  if (adelantando || facesWorkerReady || facesWorkerFailed || loading || exporting || tracking || uiMode !== 'simple' || (faceModelState !== 'ready' && !carasGuardadas)) return;
  adelantando = true;
  try {
    const { nearUrl, farUrl } = await ensureFaceModelCached(null, null);
    if (!exporting && !tracking && !(await ensureFacesWorker(nearUrl, farUrl))) facesWorkerFailed = false;
  } catch (e) {} finally { adelantando = false; }
}
videoBtn.addEventListener('click', adelantaDetector);
videoInput.addEventListener('click', adelantaDetector);

async function getFaceDetector(kind, forceCpu, onDownloadProgress) {
  const k = kind === 'near' ? 'near' : 'far';
  if (forceCpu && faceDetectors[k] && faceDetectorDelegates[k] === 'GPU') {
    try { faceDetectors[k].close(); } catch (e) {}
    faceDetectors[k] = null;
    faceDetectorPromises[k] = null;
  }
  if (!forceCpu && faceDetectors[k]) return faceDetectors[k];
  if (!forceCpu && faceDetectorPromises[k]) return faceDetectorPromises[k];
  faceDetectorPromises[k] = (async () => {
    const progressCb = onDownloadProgress || ((pct, bajando) => {
      setProgress(forceCpu ? tr('faceSwitchCpu') : tr(bajando ? 'airplaneDownloading' : 'preparingEllipsis'), Math.max(5, Math.round(pct * 0.9)));
    });
    if (!onDownloadProgress) {
      setProgress(forceCpu ? tr('faceSwitchCpu') : tr('preparingEllipsis'), 5);
    }
    const { vision, fileset, nearUrl, farUrl } = await ensureFaceModelCached(progressCb);
    const modelUrl = k === 'near' ? nearUrl : farUrl;
    const cached = getCachedMpDelegate();
    const tryDelegates = (IS_IOS || forceCpu) ? ['CPU'] : (cached ? [cached] : ['CPU', 'GPU']);
    const makeDet = (delegate) => vision.FaceDetector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: modelUrl, delegate: delegate },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.5,
      minSuppressionThreshold: 0.3
    });
    let best = null;
    try {
      best = await pickDelegate(makeDet, faceRoi, tryDelegates);
    } catch (err) {
      if (tryDelegates.length === 1 && !IS_IOS && !forceCpu) {
        best = await pickDelegate(makeDet, faceRoi, [tryDelegates[0] === 'GPU' ? 'CPU' : 'GPU']);
      } else {
        throw err;
      }
    }
    if (!forceCpu && !IS_IOS) saveCachedMpDelegate(best.delegate);
    faceDetectorDelegates[k] = best.delegate;
    faceDetectors[k] = best.det;
    if (faceDetectors.far && faceDetectors.near) {
      checkFaceModelCached();
    }
    return best.det;
  })().catch((err) => {
    faceDetectorPromises[k] = null;
    throw err;
  });
  return faceDetectorPromises[k];
}

function smoothTrackPoints(raw) {
  const n = raw.length;
  if (n <= 2) return raw.map(p => ({ ...p }));
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i === 0 || i === n - 1) {
      out.push({ ...raw[i] });
    } else if (i === 1 || i === n - 2) {
      const a = raw[i - 1], b = raw[i], c = raw[i + 1];
      out.push({
        time: b.time,
        x: clamp(0.25 * a.x + 0.50 * b.x + 0.25 * c.x, 0, 1),
        y: clamp(0.25 * a.y + 0.50 * b.y + 0.25 * c.y, 0, 1),
        size: clamp(0.25 * a.size + 0.50 * b.size + 0.25 * c.size, 0.03, 1.2),
        rot: normDeg(b.rot || 0)
      });
    } else {
      const p0 = raw[i - 2], p1 = raw[i - 1], p2 = raw[i], p3 = raw[i + 1], p4 = raw[i + 2];
      out.push({
        time: p2.time,
        x: clamp(0.10 * p0.x + 0.20 * p1.x + 0.40 * p2.x + 0.20 * p3.x + 0.10 * p4.x, 0, 1),
        y: clamp(0.10 * p0.y + 0.20 * p1.y + 0.40 * p2.y + 0.20 * p3.y + 0.10 * p4.y, 0, 1),
        size: clamp(0.10 * p0.size + 0.20 * p1.size + 0.40 * p2.size + 0.20 * p3.size + 0.10 * p4.size, 0.03, 1.2),
        rot: normDeg(p2.rot || 0)
      });
    }
  }
  // Quita el temblor, pero si la cara se mueve deprisa manda la posición real
  return out.map((p, i) => {
    const q = raw[i], r = clamp((entrePuntos(p, q) / Math.max(0.03, q.size) - 0.03) / 0.06, 0, 1);
    return { ...p, x: p.x + (q.x - p.x) * r, y: p.y + (q.y - p.y) * r };
  });
}

function simplifyTrackRDP(pts, epsPos, epsSize) {
  if (pts.length <= 2) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop();
    if (end - start <= 1) continue;
    const a = pts[start];
    const b = pts[end];
    const span = b.time - a.time;
    let maxErr = 0;
    let maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const p = pts[i];
      const r = span > 0 ? (p.time - a.time) / span : 0;
      const errPos = Math.hypot(
        p.x - (a.x + (b.x - a.x) * r),
        p.y - (a.y + (b.y - a.y) * r)
      );
      const errSize = Math.abs(p.size - (a.size + (b.size - a.size) * r));
      const errRot = Math.abs((((Number(p.rot) || 0) - lerpAngle(a.rot, b.rot, r)) + 540) % 360 - 180) / 180;
      const err = Math.max(errPos / epsPos, errSize / epsSize, errRot / epsPos);
      if (err > maxErr) {
        maxErr = err;
        maxIdx = i;
      }
    }
    if (maxErr > 1.0 && maxIdx !== -1) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

function getTrackTolerances() {
  const mode = or(trackDetail.value, 'normal');
  if (mode === 'smooth') return { epsPos: 0.036, epsSize: 0.055 };
  if (mode === 'fine') return { epsPos: 0.011, epsSize: 0.018 };
  return { epsPos: 0.022, epsSize: 0.035 };
}

const faceRoi = document.createElement('canvas');
faceRoi.width = 256;
faceRoi.height = 256;
const faceRoiCtx = faceRoi.getContext('2d', { alpha: false });

function detectRoi(st, kind) {
  const res = st[kind].detect(faceRoi);
  return ((res && res.detections) || []).map((d) => ({
    x: (d.boundingBox.originX + d.boundingBox.width / 2) / 256,
    y: (d.boundingBox.originY + d.boundingBox.height / 2) / 256,
    w: d.boundingBox.width / 256,
    score: d.categories && d.categories[0] ? d.categories[0].score : 0
  })).filter((d) => d.w > 0);
}
function detectIn(st, kind, src, rx, ry, rw, rh) {
  const k = 256 / Math.max(rw, rh);
  if (rw !== rh) { faceRoiCtx.fillStyle = '#000'; faceRoiCtx.fillRect(0, 0, 256, 256); }
  faceRoiCtx.drawImage(src, rx, ry, rw, rh, 0, 0, rw * k, rh * k);
  return detectRoi(st, kind).map((d) => ({
    cx: (rx + (d.x * 256) / k) / src.width,
    cy: (ry + (d.y * 256) / k) / src.height,
    fw: (d.w * 256) / k / src.width,
    score: d.score
  }));
}
function mergeFaces(list) {
  const ar = dispH / dispW;
  const out = [];
  list.slice().sort((a, b) => b.score - a.score).forEach((f) => {
    const dup = out.some((g) => Math.hypot(f.cx - g.cx, (f.cy - g.cy) * ar) < 0.6 * Math.max(f.fw, g.fw));
    if (!dup) out.push(f);
  });
  return out;
}
function detectFacesNear(st, canvas, x, y, fw, grow, lejos) {
  const W = canvas.width, H = canvas.height;
  const side = clamp(fw * W * (lejos ? 5 : 3) * grow, 64, Math.min(W, H));
  return detectIn(st, lejos ? 'far' : 'near', canvas, clamp(x * W - side / 2, 0, W - side), clamp(y * H - side / 2, 0, H - side), side, side);
}
function detectFacesFull(st, canvas, fino) {
  const W = canvas.width, H = canvas.height, s = Math.min(W, H);
  let list = detectIn(st, 'far', canvas, 0, 0, W, H);
  if (W !== H) {
    const span = Math.max(W, H) - s;
    const count = Math.max(2, Math.ceil(span / (s * 0.8)) + 1);
    for (let i = 0; i < count; i++) {
      const off = (span * i) / (count - 1);
      list = list.concat(detectIn(st, 'far', canvas, W > H ? off : 0, H > W ? off : 0, s, s));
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
        list = list.concat(detectIn(st, 'far', canvas, x, y, lado, lado).filter((f) => f.fw * W < lado * 0.35));
      }
    }
  }
  return mergeFaces(list);
}
function pickFace(faces, x, y, fw, maxR) {
  const ar = dispH / dispW;
  const diag = Math.hypot(1, ar);
  let best = null, bestScore = Infinity;
  for (const f of faces) {
    let s = Math.hypot(f.cx - x, (f.cy - y) * ar) / diag;
    if (s > maxR) continue;
    if (fw) {
      const sd = Math.abs(Math.log(Math.max(0.005, f.fw) / Math.max(0.005, fw)));
      if (sd > 1.1) continue;
      s += 0.18 * sd;
    }
    if (s < bestScore) { bestScore = s; best = f; }
  }
  return best;
}
async function scanVideoFrames(from, to, step, progressKey, onFrame, claves) {
  const start = Math.max(firstTs, from);
  const end = Math.max(start, Math.min(to, duration));
  const times = [];
  for (let t = start; t < end - 0.02; t += step) times.push(t);
  if (!times.length || end - times[times.length - 1] > 0.02) times.push(end);
  // Para saber el sentido bastan fotogramas clave, que se leen sin pasar por los anteriores. Si no hay bastantes, todo sigue igual
  if (claves) {
    try {
      const sink = new MB.EncodedPacketSink(vTrack), ks = [];
      for (const t of times) {
        const p = await sink.getKeyPacket(t, { metadataOnly: true });
        if (p) ks.push(Math.max(firstTs, p.timestamp));
      }
      if (new Set(ks).size === times.length) ks.forEach((t, i) => { times[i] = t; });
    } catch (e) {}
  }
  const k = Math.min(1, getScanMaxDim() / Math.max(dispW, dispH));
  const w = even(dispW * k), h = even(dispH * k);
  let done = 0, analyzed = 0, lastUi = 0;
  const slots = [makeCanvas(w, h), makeCanvas(w, h)];
  const slotCtxs = slots.map((c) => c.getContext('2d', { alpha: false }));
  try {
    for (const hw of (modoDeco === 'prefer-software' ? ['prefer-software'] : []).concat(['prefer-hardware', 'no-preference'])) {
      const sink = new MB.CanvasSink(vTrack, { width: w, height: h, fit: 'fill', poolSize: 2, decoderOptions: { hardwareAcceleration: hw } });
      const it = sink.canvasesAtTimestamps(times.slice(done));
      try {
        let nRes = await it.next();
        while (nRes && !nRes.done) {
          if (trackCancelRequested) throw new Error('__CANCEL__');
          const cur = nRes.value;
          const idx = done;
          const t = times[Math.min(idx, times.length - 1)];
          done++;
          const slotIdx = idx % 2;
          let slotCanvas = null;
          if (cur && cur.canvas) {
            slotCtxs[slotIdx].drawImage(cur.canvas, 0, 0, w, h);
            slotCanvas = slots[slotIdx];
          }
          // 9.2: Solapar decodificación del siguiente fotograma con la detección actual (máx. 2 en vuelo)
          const nextPromise = it.next();
          nextPromise.catch(() => {});
          if (slotCanvas) {
            analyzed++;
            if (progressKey === 'scanProgress' && end > start) {
              const fIdx = clamp(Math.floor(((t - start) / Math.max(0.05, end - start)) * FILMSTRIP_SLOTS), 0, FILMSTRIP_SLOTS - 1);
              if (!filmstripFilled[fIdx]) {
                paintSimpleFilmstripSlot(fIdx, slotCanvas);
                filmstripFilled[fIdx] = true;
              }
            }
            await onFrame(slotCanvas, t);
          }
          const now = performance.now();
          if (now - lastUi >= 80 || done >= times.length) {
            lastUi = now;
            setProgress(tr(claves ? 'preparingEllipsis' : progressKey, { cur: done, total: times.length }), claves ? 8 + (done / times.length) * 2 : 10 + (done / times.length) * (progressKey === 'scanProgress' ? 78 : 89));
            if (progressKey !== 'facesChecking') cronoPaso(done, times.length);
            await sleep(0);
          }
          nRes = await nextPromise;
        }
        if (analyzed === 0 && times.length > 0 && hw !== 'no-preference') {
          done = 0;
          console.warn('Reintentando el análisis sin preferir hardware (0 fotogramas)');
          continue;
        }
        return { total: times.length, analyzed, missed: Math.max(0, times.length - analyzed) };
      } catch (err) {
        if (trackCancelRequested || hw === 'no-preference') throw err;
        console.warn('Reintentando el análisis sin preferir hardware', err);
      } finally {
        try { await it.return(); } catch (e) {}
      }
    }
    return { total: times.length, analyzed, missed: Math.max(0, times.length - analyzed) };
  } finally {
    slots.forEach((c) => { c.width = 0; c.height = 0; });
  }
}
// YuNet mira la imagen entera de una pasada, con el procesador. Trabajan dos a la vez
let yunet = null;
function cierraYunet() {
  const y = yunet;
  yunet = null;
  if (!y) return;
  y.obreros.forEach((o) => {
    try { o.w.terminate(); } catch (e) {}
    const q = [...o.cola.values()];
    o.cola.clear();
    q.forEach((p) => p.no(new Error('yunet cerrado')));
  });
}
async function abreYunet(cuantos) {
  cierraYunet();
  const y = { obreros: [], n: 0, ms: 0 }, t0 = performance.now();
  let seq = 0, turno = 0;
  const manda = (o, msg, pasa, tope) => new Promise((ok, no) => {
    const id = ++seq, reloj = setTimeout(() => { o.cola.delete(id); no(new Error('yunet no contesta')); }, tope);
    o.cola.set(id, { ok: (m) => { clearTimeout(reloj); ok(m); }, no: (e) => { clearTimeout(reloj); no(e); } });
    o.w.postMessage(Object.assign({ id: id }, msg), pasa || []);
  });
  for (let i = 0; i < cuantos; i++) {
    const o = { w: new Worker('yunet.worker.js'), cola: new Map() };
    o.w.onmessage = (e) => {
      const m = e.data || {}, p = o.cola.get(m.id);
      if (!p) return;
      o.cola.delete(m.id);
      if (m.error) p.no(new Error(m.error)); else p.ok(m);
    };
    o.w.onerror = (e) => {
      const q = [...o.cola.values()];
      o.cola.clear();
      q.forEach((p) => p.no(new Error((e && e.message) || 'yunet no arranca')));
    };
    y.obreros.push(o);
  }
  yunet = y;
  try { await Promise.all(y.obreros.map((o) => manda(o, { type: 'init' }, null, 120000))); }
  catch (e) { if (yunet === y) cierraYunet(); throw e; }
  apunta('yunet: listo en ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s');
  y.mira = async (canvas, lado, mini) => {
    const o = y.obreros[turno++ % y.obreros.length], bmp = await createImageBitmap(canvas);
    const r = await manda(o, { type: 'mira', bmp: bmp, lado: lado || 0, mini: mini || null }, [bmp], 30000);
    y.n++;
    y.ms += r.ms;
    if (r.mini) r.caras.mini = r.mini;
    return r.caras;
  };
  return y;
}
// Como scanVideoFrames, pero el detector va mirando los fotogramas siguientes mientras se atiende el actual
async function scanAdelantado(paso, mira, onFrame) {
  const start = firstTs, end = Math.max(start, duration), times = [], N = 4;
  for (let t = start; t < end - 0.02; t += paso) times.push(t);
  if (!times.length || end - times[times.length - 1] > 0.02) times.push(end);
  const k = Math.min(1, getScanMaxDim() / Math.max(dispW, dispH)), w = even(dispW * k), h = even(dispH * k);
  const slots = Array.from({ length: N + 1 }, () => makeCanvas(w, h)), ctxs = slots.map((c) => c.getContext('2d', { alpha: false }));
  // Si el aparato no puede leer el vídeo de la forma elegida, o Safari lo corta al cambiar de app, se sigue desde ahí de otra forma
  const lector = (hw, lista) => new MB.CanvasSink(vTrack, { width: w, height: h, fit: 'fill', poolSize: 2, decoderOptions: { hardwareAcceleration: hw } }).canvasesAtTimestamps(lista);
  const cola = [];
  let it = lector(modoDeco, times), otra = 0, leidos = 0, done = 0, analyzed = 0, lastUi = 0;
  const leeOtro = async () => {
    for (;;) {
      try { return await it.next(); } catch (e) {
        if (trackCancelRequested || otra++ >= 2) throw e;
        console.warn('Reintentando la lectura sin preferir hardware', e);
        try { await it.return(); } catch (x) {}
        it = lector('no-preference', times.slice(leidos));
      }
    }
  };
  let pend = leeOtro();
  pend.catch(() => {});
  try {
    for (;;) {
      if (trackCancelRequested) throw new Error('__CANCEL__');
      if (pend && cola.length < N) {
        const r = await pend;
        if (!r || r.done) pend = null;
        else {
          const i = leidos++, q = { t: times[Math.min(i, times.length - 1)], canvas: null, vista: null };
          if (r.value && r.value.canvas) {
            ctxs[i % slots.length].drawImage(r.value.canvas, 0, 0, w, h);
            q.canvas = slots[i % slots.length];
            q.vista = mira(q.canvas, i, q.t);
            q.vista.catch(() => {});
          }
          cola.push(q);
          pend = leeOtro();
          pend.catch(() => {});
        }
        if (pend && cola.length < N) continue;
      }
      if (!cola.length) break;
      const q = cola.shift();
      done++;
      if (q.canvas) {
        const vista = await q.vista;
        analyzed++;
        const hueco = clamp(Math.floor(((q.t - start) / Math.max(0.05, end - start)) * FILMSTRIP_SLOTS), 0, FILMSTRIP_SLOTS - 1);
        if (!filmstripFilled[hueco]) {
          paintSimpleFilmstripSlot(hueco, q.canvas);
          filmstripFilled[hueco] = true;
        }
        await onFrame(q.canvas, q.t, vista);
      }
      const now = performance.now();
      if (now - lastUi >= 80 || !cola.length) {
        lastUi = now;
        setProgress(tr('scanProgress', { cur: done, total: times.length }), 10 + (done / times.length) * 78);
        cronoPaso(done, times.length);
        await sleep(0);
      }
    }
    if (!analyzed) throw new Error('no sale ningún fotograma');
    return { total: times.length, analyzed: analyzed, missed: Math.max(0, times.length - analyzed) };
  } finally {
    try { await it.return(); } catch (e) {}
    slots.forEach((c) => { c.width = 0; c.height = 0; });
  }
}
async function detectOnBackend(st, canvas, full, nearList, dw, dh) {
  if (st && st.worker) {
    try {
      const bmp = await createImageBitmap(canvas);
      const res = await facesWorkerCall({ type: 'detectFrame', bmp: bmp, dispW: dw || dispW, dispH: dh || dispH, full: full, nearList: nearList || [] }, [bmp], full === 'foto' ? 60000 : 0);
      perfMetrics.detectMsTotal += (res && res.ms) || 0;
      perfMetrics.detecciones += (res && res.veces) || 0;
      perfMetrics.detectFrames++;
      return (res && res.faces) || [];
    } catch (err) {
      if (trackCancelRequested) throw new Error('__CANCEL__');
      console.warn('faces.worker falló en detectFrame, usando página', err);
      st.worker = false;
      facesWorkerFailed = true;
      closeFacesWorker();
      st.far = await getFaceDetector('far', false);
      st.near = await getFaceDetector('near', false);
    }
  }
  const t0 = performance.now();
  let faces = full === 'rapido' ? mergeFaces(detectIn(st, 'far', canvas, 0, 0, canvas.width, canvas.height))
    : (full ? detectFacesFull(st, canvas, full) : []);
  if (Array.isArray(nearList) && nearList.length) {
    nearList.forEach((q) => { faces = faces.concat(detectFacesNear(st, canvas, q.x, q.y, q.fw, q.grow, q.lejos)); });
    faces = mergeFaces(faces);
  }
  perfMetrics.detectMsTotal += performance.now() - t0;
  perfMetrics.detectFrames++;
  return faces;
}
// El detector se descarga de la propia web y se queda en el aparato. La primera vez se pregunta antes, con lo que pesa
async function permisoDescarga() {
  try { if (sessionStorage.getItem('anonify_descarga') === '1') return true; } catch (e) {}
  if (facesWorkerReady || faceDetectors.far) return true;
  try {
    const c = await caches.open(ML_CACHE_NAME);
    if (await c.match(new URL('mediapipe/blaze_face_full_range.tflite', location.href).href)) return true;
  } catch (e) {}
  if (navigator.onLine === false) {
    showStatus(escapeHtml(tr('airplaneOfflineErr')), 'err');
    return false;
  }
  if (!(await showConfirmDialog(tr('descargaAsk'), 'simpleScanFaces'))) return false;
  try { sessionStorage.setItem('anonify_descarga', '1'); } catch (e) {}
  return true;
}
async function runFaceJob(job) {
  if (!(await permisoDescarga())) return;
  closeFrameReader();
  tracking = true;
  iniciaCrono();
  trackCancelRequested = false;
  setBusyUI(true);
  showStatus('');
  cancelBtn.classList.remove('hidden');
  setProgress(tr('preparingEllipsis'), 2);
  await requestWakeLock();
  faceFetchAbort = typeof AbortController === 'function' ? new AbortController() : null;
  try {
    const { nearUrl, farUrl } = await ensureFaceModelCached((pct, bajando) => {
      setProgress(tr(bajando ? 'airplaneDownloading' : 'preparingEllipsis'), bajando ? Math.max(5, Math.round(pct * 0.9)) : 5);
    }, faceFetchAbort ? faceFetchAbort.signal : null);
    faceFetchAbort = null;
    setProgress(tr('preparingEllipsis'), 8);
    if (trackCancelRequested) throw new Error('__CANCEL__');
    let st = null;
    const listo = await ensureFacesWorker(nearUrl, farUrl);
    if (trackCancelRequested) throw new Error('__CANCEL__');
    if (listo) {
      perfMetrics.facesWorkerUsed = true;
      checkFaceModelCached();
      st = { worker: true };
    } else {
      perfMetrics.facesWorkerUsed = false;
      st = {
        worker: false,
        far: await getFaceDetector('far', false),
        near: await getFaceDetector('near', false)
      };
    }
    if (trackCancelRequested) throw new Error('__CANCEL__');
    await job(st);
  } catch (err) {
    hideProgress();
    if (trackCancelRequested || (err && err.message === '__CANCEL__')) {
      showStatus(tr('trackCancelled'));
    } else {
      console.error(err);
      showStatus(escapeHtml(tr('trackErr', { msg: err && err.message ? err.message : String(err) })), 'err');
    }
  } finally {
    faceFetchAbort = null;
    tracking = false;
    trackCancelRequested = false;
    releaseWakeLock();
    setBusyUI(false);
    updateUndoTrackBtn();
    cancelBtn.classList.add('hidden');
  }
}
function finishFaceJob(text) {
  setProgress(text, 100);
  setTimeout(() => { if (!exporting && !loading && !tracking) hideProgress(); }, 500);
}
// Suaviza cada tramo por separado para no mezclar puntos separados por un hueco
function smoothBySegments(raw) {
  const out = [];
  let seg = [];
  raw.forEach((p, i) => {
    if (i && p.time - raw[i - 1].time > 0.35) { out.push(...smoothTrackPoints(seg)); seg = []; }
    seg.push(p);
  });
  out.push(...smoothTrackPoints(seg));
  return out;
}
// Donde se perdió la cara, la máscara crece un poco
function padLostGaps(pts, lost) {
  const out = pts.slice();
  lost.forEach(([, b]) => {
    const i = pts.findIndex((p) => p.time >= b - 0.001);
    if (i <= 0) return;
    const p = pts[i - 1], q = pts[i];
    [0.25, 0.75].forEach((r) => out.push({
      time: +(p.time + (q.time - p.time) * r).toFixed(3),
      x: p.x + (q.x - p.x) * r,
      y: p.y + (q.y - p.y) * r,
      size: clamp((p.size + (q.size - p.size) * r) * 1.25, 0.03, 1.2),
      rot: p.rot || 0
    }));
  });
  return out.sort((m, n) => m.time - n.time);
}
// La tolerancia depende del tamaño de la cara: con una fija, las pequeñas quedaban mal cubiertas
function tolerancesFor(raw) {
  const tol = getTrackTolerances();
  const sizes = raw.map((p) => p.size).sort((a, b) => a - b);
  const mid = sizes[Math.floor(sizes.length / 2)] || 0.2;
  return { epsPos: Math.min(tol.epsPos, mid * 0.15), epsSize: Math.min(tol.epsSize, mid * 0.2) };
}
// Un tamaño suelto muy distinto de los de al lado no cuenta
function tamanoEstable(raw) {
  return raw.map((p) => {
    const s = raw.filter((q) => Math.abs(q.time - p.time) <= 1.5).map((q) => q.size).sort((a, b) => a - b), m = s[(s.length - 1) >> 1];
    return { ...p, size: clamp(p.size, m * 0.8, m * 1.25) };
  });
}
// Si la cara se mueve deprisa, la máscara crece un poco, como mucho un 20 %
function creceConPrisa(pts) {
  return pts.map((p, i) => {
    let v = 0;
    [pts[i - 1], pts[i + 1]].forEach((q) => {
      const dt = q ? Math.abs(q.time - p.time) : 1;
      if (dt < 0.35) v = Math.max(v, entrePuntos(p, q) / Math.max(0.05, dt));
    });
    return { ...p, size: clamp(p.size * (1 + clamp((v * 0.1) / p.size - 0.1, 0, 0.2)), 0.03, 1.2) };
  });
}
function buildFaceKeyframes(raw, lost) {
  const tol = tolerancesFor(raw);
  return simplifyTrackRDP(padLostGaps(creceConPrisa(smoothBySegments(tamanoEstable(raw))), lost), tol.epsPos, tol.epsSize);
}

async function trackActiveLayerFace() {
  const layer = getActiveLayer();
  if (!videoLoaded || !vTrack || !layer || layer.type === 'voice' || exporting || loading || tracking) return;
  pause();
  const layerStart = clamp(layer.start, firstTs, duration);
  const layerEnd = clamp(layer.end, layerStart, duration);
  let trackWhole = false;
  if (curTime > layer.start + 0.3 && layerEnd - layerStart >= 0.16) {
    const choice = await showChoiceDialog(tr('trackScopePrompt'), 'trackScopeForward', 'trackScopeWhole');
    if (!choice) return;
    trackWhole = choice === 'ok';
  }
  const startT = trackWhole ? layerStart : clamp(curTime, layer.start, layer.end);
  const endT = clamp(layer.end, startT, duration);
  const anchorT = clamp(curTime, layerStart, layerEnd);
  if (endT - startT < 0.08) { showStatus(tr('trackMoveBeforeEnd')); return; }
  const init = { x: layer.pos.x, y: layer.pos.y, size: layer.pos.size, rot: normDeg(layer.pos.rot || 0) };
  const ar = dispH / dispW;
  const tracks = [];
  let tk = null, tkStart = startT, idx = 0;
  let ratio = 1, offX = 0, offY = 0;
  let anchorFaces = [], anchorDist = Infinity;
  await runFaceJob(async (st) => {
    let scanStats = null;
    try {
      if (giroMedia === null) {
        giroMedia = await sentidoDe(st, 1.5, async (mira) => {
          const paso = Math.max(0.2, (duration - firstTs) / 2);
          await scanVideoFrames(firstTs + paso / 2, duration, paso, 'facesChecking', mira, true);
        });
      }
      scanStats = await scanVideoFrames(startT, endT, 0.14, 'trackProgress', async (canvas, t) => {
        if (trackWhole) {
          const nearAnchor = Math.abs(t - anchorT) <= 0.2;
          const doFull = idx++ % 2 === 0 || Math.abs(t - anchorT) <= 0.16;
          let faces = doFull ? await buscaCaras(st, canvas, true, [], giroMedia) : [];
          const nearList = nearAnchor ? [{ x: init.x, y: init.y, fw: init.size, grow: 0.8 }] : [];
          tracks.forEach((k) => {
            if (t - k.t > 1.5 || faces.some((f) => trackDist(f, k) < k.fw * 0.7)) return;
            nearList.push({ x: k.x, y: k.y, fw: k.fw, grow: 1 + k.missed * 0.25 });
          });
          if (nearList.length) faces = mergeFaces(faces.concat(await buscaCaras(st, canvas, false, nearList, giroMedia)));
          const dAnchor = Math.abs(t - anchorT);
          if (faces.length && dAnchor < anchorDist && dAnchor <= 0.6) {
            anchorDist = dAnchor;
            anchorFaces = faces.slice();
          }
          matchFaces(tracks, faces, canvas, t);
          return;
        }
        if (!tk) {
          let faces = await buscaCaras(st, canvas, true, [{ x: init.x, y: init.y, fw: init.size, grow: 0.8 }], giroMedia);
          const best = pickFace(faces, init.x, init.y, 0, 0.35);
          matchFaces(tracks, faces, canvas, t);
          if (!best) return;
          ratio = clamp(init.size / Math.max(0.01, best.fw), 0.5, 4);
          const ox = (init.x - best.cx) / best.fw;
          const oy = ((init.y - best.cy) * ar) / best.fw;
          if (Math.hypot(ox, oy) <= 0.35) { offX = ox; offY = oy; }
          tkStart = t;
          tk = tracks.find((k) => Math.abs(k.t - t) < 1e-4 && Math.hypot(k.x - best.cx, k.y - best.cy) < 1e-3) || null;
          return;
        }
        const doFull = idx++ % 2 === 0;
        let faces = doFull ? await buscaCaras(st, canvas, true, [], giroMedia) : [];
        const nearList = [];
        tracks.forEach((k) => {
          if (t - k.t > 1.5 || faces.some((f) => trackDist(f, k) < k.fw * 0.7)) return;
          nearList.push({ x: k.x, y: k.y, fw: k.fw, grow: 1 + k.missed * 0.25 });
        });
        if (nearList.length) faces = mergeFaces(faces.concat(await buscaCaras(st, canvas, false, nearList, giroMedia)));
        matchFaces(tracks, faces, canvas, t);
      });
    } finally {
      tracks.forEach((k) => k.shots.forEach((s) => { if (s.c) { s.c.width = 0; s.c.height = 0; } }));
    }
    if (!scanStats || scanStats.analyzed === 0) { hideProgress(); showStatus(escapeHtml(tr('reviewScanFail')), 'err'); return; }
    if (trackWhole) {
      let best = pickFace(anchorFaces, init.x, init.y, 0, 0.35);
      let bestTrack = null, bestPt = null, bestScore = Infinity;
      for (const k of tracks) {
        for (const p of k.raw) {
          const dt = Math.abs(p.time - anchorT);
          if (dt > 0.6) continue;
          const fw = p.size / 1.5;
          const cy = p.y + (fw * 0.1) / ar;
          const dist = Math.hypot(p.x - init.x, (cy - init.y) * ar) / Math.hypot(1, ar);
          if (dist > 0.35) continue;
          const sc = dist + dt * 0.25;
          if (sc < bestScore) { bestScore = sc; bestTrack = k; bestPt = { cx: p.x, cy, fw }; }
        }
      }
      if (best && !bestTrack) {
        bestTrack = tracks.find((k) => k.raw.some((p) => Math.hypot(p.x - best.cx, (p.y + (p.size / 1.5 * 0.1) / ar) - best.cy) < 0.04)) || null;
        bestPt = best;
      }
      if (bestTrack && bestPt) {
        tk = bestTrack;
        tkStart = startT;
        ratio = clamp(init.size / Math.max(0.01, bestPt.fw), 0.5, 4);
        const ox = (init.x - bestPt.cx) / bestPt.fw;
        const oy = ((init.y - bestPt.cy) * ar) / bestPt.fw;
        if (Math.hypot(ox, oy) <= 0.35) { offX = ox; offY = oy; }
      }
    }
    if (!tk || !tk.raw.length) { hideProgress(); showStatus(tr('trackNoFace')); return; }
    const raw = [];
    tk.raw.forEach((p) => {
      if (p.time < tkStart - 1e-4) return;
      const fw = p.size / 1.5;
      const cy = p.y + (fw * 0.1) / ar;
      raw.push({
        time: p.time,
        x: clamp(p.x + offX * fw, 0, 1),
        y: clamp(cy + (offY * fw) / ar, 0, 1),
        size: clamp(fw * ratio, 0.03, 1.2),
        rot: init.rot
      });
    });
    if (!raw.length) { hideProgress(); showStatus(tr('trackNoFace')); return; }
    const lost = tk.lost.filter(([a]) => a >= tkStart - 1e-4);
    if (raw[0].time - startT > 0.35) lost.unshift([startT, raw[0].time]);
    if (endT - raw[raw.length - 1].time > 0.35) lost.push([raw[raw.length - 1].time, endT]);
    const kept = buildFaceKeyframes(raw, lost);
    const before = layer.keyframes.filter((k) => k.time < startT - 0.01);
    const after = layer.keyframes.filter((k) => k.time > endT + 0.01);
    layer.prevKeyframes = layer.keyframes.map((k) => ({ ...k }));
    layer.keyframes = before.concat(kept, after).sort((a, b) => a.time - b.time);
    layer.lostRanges = lost.length ? lost : null;
    syncPositionsFromTime();
    renderTimeline();
    renderKfList();
    renderVisRanges();
    updateKfButtonState();
    pushHistory();
    finishFaceJob(tr('trackDone', { n: kept.length }));
    if (lost.length) showStatus(escapeHtml(tr('trackLost', { n: lost.length, t: fmtTime(lost[0][0]) })));
    else showStatus(tr('trackDone', { n: kept.length }), 'ok');
  });
}

function opacoEn(media, nx, ny) {
  if (!media) return true;
  if (!media.mascara) {
    const m = new Uint8Array(576).fill(255);
    try {
      const fr = media.kind === 'anim' && media.frames ? media.frames : [media];
      const salto = Math.max(1, Math.ceil(fr.length / 12));
      const c = makeCanvas(24, 24), x = c.getContext('2d', { willReadFrequently: true });
      for (let i = 0; i < fr.length; i += salto) {
        if (!fr[i].source) continue;
        x.clearRect(0, 0, 24, 24);
        x.drawImage(fr[i].source, 0, 0, 24, 24);
        const d = x.getImageData(0, 0, 24, 24).data;
        for (let j = 0; j < 576; j++) m[j] = Math.min(m[j], d[j * 4 + 3]);
      }
    } catch (e) { return true; }
    media.mascara = m;
  }
  const px = clamp(Math.floor((nx + 1) * 12), 0, 23), py = clamp(Math.floor((ny + 1) * 12), 0, 23);
  return media.mascara[py * 24 + px] > 200;
}
function isCoveredAt(x, y, t, estricto, solo) {
  const ar = dispH / dispW;
  const fDur = 1 / (fps || 30);
  return (solo ? [solo] : layers).some((l) => {
    if (l.type === 'text' || l.type === 'voice') return false;
    if (estricto && l.type === 'censor' && (l.censorMode === 'blur' || l.censorMode === 'pixel') && l.censorStrength < LOW_STRENGTH_WARN) return false;
    const s = layerStateAt(l, t, { frameDur: fDur });
    if (!s || s.alpha < 0.9) return false;
    const hw = s.size / 2;
    const ratio = l.type === 'censor'
      ? clamp(l.censorAspect || 1.25, 0.25, 2.5)
      : (l.media && l.media.width ? l.media.height / l.media.width : 1);
    const dx = x - s.x;
    const dy = (y - s.y) * ar;
    const g = (-(Number(s.rot) || 0) * Math.PI) / 180;
    const nx = (dx * Math.cos(g) - dy * Math.sin(g)) / hw;
    const ny = (dx * Math.sin(g) + dy * Math.cos(g)) / (hw * ratio);
    if (l.type === 'image' || l.type === 'emoji') return Math.abs(nx) <= 1 && Math.abs(ny) <= 1 && opacoEn(l.media, nx, ny);
    if (l.type === 'censor' && l.censorShape === 'rect') return Math.abs(nx) <= 1 && Math.abs(ny) <= 1;
    return nx * nx + ny * ny <= (l.type === 'emoji' ? 0.6 : 1);
  });
}
const FACE_COVER_MIN = 0.85;
function faceCoverage(f, t, estricto, solo) {
  const hw = f.fw * 0.45;
  const hh = (f.fw * 0.55 * dispW) / dispH;
  let hit = 0, n = 0;
  for (let iy = -1; iy <= 1; iy += 0.5) {
    for (let ix = -1; ix <= 1; ix += 0.5) {
      if (ix * ix + iy * iy > 1) continue;
      n++;
      if (isCoveredAt(f.cx + ix * hw, f.cy + iy * hh, t, estricto, solo)) hit++;
    }
  }
  return hit / n;
}
function facePoint(f, t) {
  const s = f.fw * 0.1, v = (s * dispW) / dispH;
  const [dx, dy] = [[0, -v], [-s, 0], [0, v], [s, 0]][f.g || 0];
  return {
    time: +t.toFixed(3),
    x: clamp(f.cx + dx, 0, 1),
    y: clamp(f.cy + dy, 0, 1),
    size: clamp(f.fw * 1.5, 0.03, 1.2),
    rot: 0
  };
}
const SAME_LOOK = 0.65;
// Las máscaras automáticas tapan un poco más que la cara, porque al moverse pueden ir algo por detrás
const MASCARA_EXTRA = 1.15;
// En las caras grandes sobra margen: al moverse, se desplazan poco para lo que miden
const conMargen = (s) => clamp(s * (MASCARA_EXTRA - 0.25 * clamp((s - 0.35) / 0.35, 0, 1)), 0.03, 1.2);
let people = [];
let scanState = 'idle';
const medidas = (m) => (m ? { duration: m.duration, width: m.width, height: m.height } : null);
let personSeq = 1;
const trackDist = (f, k) => Math.hypot(f.cx - k.x, ((f.cy - k.y) * dispH) / dispW);

let dedoMueve = false;
function colocaDedo(p, x, y) {
  const k = p.tracks[0];
  [k.raw[0], k.kfs[0]].forEach((q) => { q.x = x; q.y = y; });
  k.x = x;
  k.y = y;
}
function arrastraDedo(p, e, caja) {
  const l = layers.find((v) => v.person === p.id && !v.off);
  const r = preview.getBoundingClientRect();
  if (!l || !r.width || !r.height) return;
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, px = l.pos.x, py = l.pos.y, t0 = performance.now();
  const eventos = ['pointermove', 'pointerup', 'pointercancel'];
  let movido = false;
  const pon = (x, y) => {
    l.pos.x = x;
    l.pos.y = y;
    l.keyframes.forEach((q) => { q.x = x; q.y = y; });
    colocaDedo(p, x, y);
    caja.style.left = x * 100 + '%';
    caja.style.top = y * 100 + '%';
    scheduleOverlayRender();
  };
  const sigue = (ev) => {
    if (ev.pointerId !== id) return;
    const cortado = stagePinch || blockSingleTouch || ev.type === 'pointercancel';
    if (!cortado && ev.type === 'pointermove') {
      if (!movido && Math.hypot(ev.clientX - x0, ev.clientY - y0) <= 8) return;
      movido = true;
      pon(clamp(px + (ev.clientX - x0) / r.width, 0, 1), clamp(py + (ev.clientY - y0) / r.height, 0, 1));
      return;
    }
    eventos.forEach((t) => window.removeEventListener(t, sigue, true));
    dedoMueve = false;
    if (cortado) {
      if (movido) pon(px, py);
      renderFaceBoxes();
      return;
    }
    if (!movido) {
      if (performance.now() - t0 < 700) coverPeople([p], false, true);
      return;
    }
    const k = p.tracks[0];
    k.shots.forEach((s) => { if (s.c) { s.c.width = 0; s.c.height = 0; } });
    k.shots = [];
    addShot(k, photoCanvas, { cx: l.pos.x, cy: l.pos.y, fw: k.fw, score: 1 }, 0);
    renderTimeline();
    renderPeople();
    pushHistory();
  };
  dedoMueve = true;
  eventos.forEach((t) => window.addEventListener(t, sigue, true));
}

const aDedo = new Map();
function sincronizaDedo() {
  people = people.filter((p) => !p.manual || layers.some((l) => l.person === p.id));
  aDedo.forEach((p, id) => {
    if (!people.includes(p) && layers.some((l) => l.person === id)) people.push(p);
  });
  people.forEach((p) => {
    const l = p.manual && layers.find((v) => v.person === p.id);
    if (l) colocaDedo(p, l.pos.x, l.pos.y);
  });
}
function tapaDedo(cx, cy, anchoPx) {
  const sizes = people.filter((p) => !p.manual && p.tracks && p.tracks[0] && p.tracks[0].raw && p.tracks[0].raw[0])
    .map((p) => p.tracks[0].raw[0].size).sort((a, b) => a - b);
  const med = sizes.length ? (sizes.length % 2 ? sizes[(sizes.length - 1) / 2] : (sizes[sizes.length / 2 - 1] + sizes[sizes.length / 2]) / 2) : 0;
  const punto = { time: 0, x: cx, y: cy, size: clamp(Math.max(44 / anchoPx, med * MASCARA_EXTRA), 0.03, 0.6), rot: 0 };
  const f = { cx: cx, cy: cy, fw: punto.size / 1.5, score: 1 };
  const k = { x: cx, y: cy, fw: f.fw, t: 0, missed: 0, lost: [], raw: [punto], shots: [], sure: true };
  addShot(k, photoCanvas, f, 0);
  k.look = lookOf(k);
  k.kfs = [{ ...punto }];
  const p = { id: personSeq++, colorIdx: people.length, tracks: [k], sure: true, first: 0, manual: true };
  aDedo.set(p.id, p);
  people.push(p);
  coverPeople([p], true);
  announceSR(tr('simpleFaceHidden'));
}
stageViewport.addEventListener('pointerdown', (e) => {
  if (uiMode !== 'simple' || !videoLoaded || !e.isPrimary || e.button > 0 || (!isPhotoMode() && playing)) return;
  if (loading || exporting || tracking || tourActive || e.target.closest('.face-box, button')) return;
  const id = e.pointerId, x = e.clientX, y = e.clientY, t0 = performance.now();
  const fin = (ev) => {
    if (ev.pointerId !== id) return;
    window.removeEventListener('pointerup', fin, true);
    window.removeEventListener('pointercancel', fin, true);
    if (ev.type !== 'pointerup' || stagePinch || blockSingleTouch) return;
    if (performance.now() - t0 > 700 || Math.hypot(ev.clientX - x, ev.clientY - y) > 10) return;
    const r = preview.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const cx = (x - r.left) / r.width, cy = (y - r.top) / r.height;
    if (cx < 0 || cx > 1 || cy < 0 || cy > 1) return;
    if (isPhotoMode()) tapaDedo(cx, cy, r.width);
    else tapaEnVideo(cx, cy);
  };
  window.addEventListener('pointerup', fin, true);
  window.addEventListener('pointercancel', fin, true);
});

// Copias pequeñas del último análisis: sirven para seguir una cara que se toca con el dedo
let miniVideo = null;
// Caras que se han tocado a mano en un vídeo
var tocadas = [];
// Último sitio tocado sobre una máscara, para pasar a la siguiente si coinciden varias
var ultimoToque = null;
// En los vídeos, tocar una cara que ya está tapada no la destapa de golpe: se marca la máscara y se ofrece quitarla.
// Mientras dura el toque, coverPeople no deja que el recuadro de la cara la quite
var toqueEnCaja = null;
stageViewport.addEventListener('pointerdown', (e) => {
  toqueEnCaja = null;
  if (uiMode !== 'simple' || !videoLoaded || isPhotoMode() || playing || !e.isPrimary || !e.target.closest('.face-box')) return;
  const r = preview.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (!layers.some((l) => !l.off && l.type !== 'voice' && l.type !== 'text' && isCoveredAt(x, y, curTime, false, l))) return;
  toqueEnCaja = { x: x, y: y, px: e.clientX, py: e.clientY, t: performance.now(), hecho: false };
}, true);
window.addEventListener('pointerup', (e) => {
  const c = toqueEnCaja;
  if (!c || c.hecho || !e.isPrimary) return;
  c.hecho = true;
  setTimeout(() => { if (toqueEnCaja === c) toqueEnCaja = null; }, 500);
  if (stagePinch || blockSingleTouch || performance.now() - c.t > 700 || Math.hypot(e.clientX - c.px, e.clientY - c.py) > 10) return;
  tapaEnVideo(c.x, c.y);
}, true);
// Cabezas por la postura del cuerpo. El modelo se descarga la primera vez que hace falta
const porCuerpo = { n: 0, ms: 0, vistas: 0, falla: false, lista: false, cada: 0.3 };
async function cabezasPorPostura(st, canvas) {
  if (porCuerpo.falla || !st || !st.worker) return [];
  try {
    const url = new URL('mediapipe/pose_landmarker_lite.task', location.href).href, primera = !porCuerpo.lista;
    if (primera) await fetchAndCacheWithProgress(url, null, 'application/octet-stream', null);
    const bmp = await createImageBitmap(canvas);
    const r = await facesWorkerCall({ type: 'cabezas', bmp: bmp, url: url }, [bmp], primera ? 90000 : 20000);
    porCuerpo.lista = true;
    // La primera vez incluye la carga del modelo y no cuenta para el tiempo
    if (!primera) {
      porCuerpo.n++;
      porCuerpo.ms += r.ms || 0;
      porCuerpo.cada = clamp(porCuerpo.ms / porCuerpo.n / 250, 0.3, 0.7);
    }
    porCuerpo.vistas += (r.cabezas || []).length;
    return r.cabezas || [];
  } catch (e) {
    if (trackCancelRequested) throw new Error('__CANCEL__');
    porCuerpo.falla = true;
    apunta('yunet: postura, falla, ' + String((e && e.message) || e).slice(0, 120));
    return [];
  }
}
// Vídeo en Sencillo: se toca una cara que falta, se tapa y la máscara sigue a la cabeza hacia atrás y hacia delante
async function tapaEnVideo(cx, cy) {
  if (tracking || exporting || loading) return;
  pause();
  const ahora = curTime;
  // Si ahí ya hay una máscara, no se pone otra encima: se marca y se ofrece quitarla
  const lejos = (l) => {
    const s = layerStateAt(l, ahora, { frameDur: 1 / (fps || 30) });
    return s ? Math.hypot(cx - s.x, ((cy - s.y) * dispH) / dispW) / Math.max(0.01, s.size) : 9;
  };
  const capas = layers.filter((l) => !l.off && l.type !== 'voice' && l.type !== 'text' && isCoveredAt(cx, cy, ahora, false, l)).sort((a, b) => lejos(a) - lejos(b));
  if (capas.length) {
    // Si coinciden varias, cada toque en el mismo sitio pasa a la siguiente
    const u = ultimoToque, repite = u && Math.abs(u.t - ahora) < 0.05 && Math.hypot(cx - u.x, cy - u.y) < 0.08;
    let ids = repite ? u.ids.filter((id) => layers.some((l) => l.id === id)) : [], n = ids.length ? (u.n + 1) % ids.length : 0;
    if (!ids.length) { ids = capas.map((l) => l.id); n = 0; }
    ultimoToque = { x: cx, y: cy, t: ahora, n: n, ids: ids };
    marcaMascara(layers.find((l) => l.id === ids[n]), ahora, ids.length > 1 ? ' ' + (n + 1) + '/' + ids.length : '');
    return;
  }
  ultimoToque = null;
  tracking = true;
  trackCancelRequested = false;
  setBusyUI(true);
  showStatus('');
  setProgress(tr('facesChecking'), 90);
  try {
    let fr = miniVideo;
    if (!fr || !fr.length) {
      // Sin esas copias, por ejemplo al recuperar un borrador, se leen 12 s a cada lado
      closeFrameReader();
      const m = creaMinis(0.17);
      await scanVideoFrames(ahora - 12, ahora + 12, 0.17, 'facesChecking', async (c, t) => { m.guarda(c, t); });
      fr = m.lista.slice();
      m.cierra();
    }
    const cerca = fr.reduce((a, f) => (!a || Math.abs(f.t - ahora) < Math.abs(a.t - ahora) ? f : a), null);
    const t = cerca && Math.abs(cerca.t - ahora) <= 0.3 ? cerca.t : +ahora.toFixed(3);
    // El tamaño más normal entre las caras tapadas más cercanas en el tiempo, sin contar las muy pequeñas si hay otras
    const vistas = [];
    people.forEach((p) => {
      if (personCoverState(p) === 'none') return;
      p.tracks.forEach((k) => k.raw.forEach((q) => { if (Math.abs(q.time - t) <= 20) vistas.push(q); }));
    });
    const grandes = vistas.filter((q) => q.size >= 0.1);
    const medidasCerca = (grandes.length ? grandes : vistas).sort((a, b) => Math.abs(a.time - t) - Math.abs(b.time - t)).slice(0, 15).map((q) => q.size).sort((a, b) => a - b);
    let s = medidasCerca.length ? medidasCerca[medidasCerca.length >> 1] : 0;
    s = clamp(Math.max(44 / Math.max(1, preview.getBoundingClientRect().width), s || (dispH > dispW ? 0.3 : 0.16)), 0.05, 0.5);
    const punto = { time: t, x: cx, y: cy, size: s, rot: 0 }, f = { cx: cx, cy: cy, fw: s / 1.5, score: 1 };
    const k = { x: cx, y: cy, fw: f.fw, t: t, missed: 0, max: 1, confirm: 1, nota: 1, lost: [], raw: [punto], shots: [], sure: true };
    try { addShot(k, preview, f, t); } catch (e) { k.shots = []; }
    k.look = lookOf(k);
    k.kfs = [{ ...punto }];
    const p = { id: personSeq++, colorIdx: people.length, tracks: [k], sure: true, first: t, mejor: 1, tocada: true };
    tocadas.push(p);
    people.push(p);
    if (fr.length > 1 && cerca && t === cerca.t) await sigueCabezas([p], fr, true);
    coverPeople([p], true);
    apunta('tocada en ' + t.toFixed(2) + ' s, tam ' + Math.round(s * 100) + '%, sigue de ' + (k.antes && k.antes.length ? k.antes[0].time : t).toFixed(2) + ' a ' + (k.despues && k.despues.length ? k.despues[k.despues.length - 1].time : t).toFixed(2) + ' s, ' + (k.finAntes || '-') + ' / ' + (k.finDespues || '-'));
    showStatus('✓ ' + escapeHtml(tr('simpleFaceHidden')), 'ok');
  } catch (e) {
    console.error(e);
    if (!trackCancelRequested) showStatus(escapeHtml(tr('trackErr', { msg: String((e && e.message) || e) })), 'err');
  } finally {
    tracking = false;
    trackCancelRequested = false;
    hideProgress();
    setBusyUI(false);
    renderSimpleUI();
    renderFaceBoxes();
  }
}
// Marca una máscara ya puesta y ofrece quitarla. En dos pasos, para que un toque sin querer no deje una cara a la vista
function marcaMascara(l, t, cual) {
  const quien = people.find((q) => q.id === l.person), color = quien ? getPersonColor(quien, people.indexOf(quien)) : '#fff';
  const s = layerStateAt(l, t, { frameDur: 1 / (fps || 30) });
  let m = null;
  renderFaceBoxes();
  if (s && faceBoxes) {
    const alto = (s.size * (l.type === 'censor' ? clamp(l.censorAspect || 1.25, 0.25, 2.5) : 1) * dispW) / dispH;
    m = document.createElement('div');
    Object.assign(m.style, {
      position: 'absolute', left: (s.x - s.size / 2) * 100 + '%', top: (s.y - alto / 2) * 100 + '%',
      width: s.size * 100 + '%', height: alto * 100 + '%', border: '4px dashed ' + color, borderRadius: '50%',
      boxSizing: 'border-box', boxShadow: '0 0 0 2px rgba(0, 0, 0, 0.6)', pointerEvents: 'none'
    });
    faceBoxes.appendChild(m);
    setTimeout(() => m.remove(), 6000);
  }
  showStatus(escapeHtml(tr('simpleFaceHidden') + (cual || '')) + ' <button type="button" class="toast-btn">' + escapeHtml(tr('delete')) + '</button>');
  const b = statusMsg.querySelector('.toast-btn');
  if (b) b.onclick = (e) => {
    e.stopPropagation();
    if (m) m.remove();
    showStatus('');
    borraMascara(l);
  };
}
// Quita solo esa máscara. Las demás de la misma persona se quedan
function borraMascara(l) {
  if (tracking || exporting || !layers.includes(l)) return;
  const p = people.find((q) => q.id === l.person);
  dropLayer(l);
  if (p && !p.sure) p.aceptada = true;
  if (activeLayerId !== null && !layers.some((x) => x.id === activeLayerId)) selectLayer(null);
  syncPositionsFromTime();
  repaintPreview(true);
  renderTimeline();
  renderVisRanges();
  renderPeople();
  pushHistory();
}
// Dudosas que ya quedan debajo de la máscara de otra cara: no hay nada que decidir y, al tocarlas, no cambiaba nada.
// No se enseñan. Si esa máscara se quita, vuelven a salir
var debajo;
function separaDebajo() {
  // Las que se tocaron a mano solo están en la lista mientras tengan máscara, como en las fotos
  (tocadas || []).forEach((p) => {
    const hay = layers.some((l) => l.person === p.id);
    if (hay && !people.includes(p)) people.push(p);
    else if (!hay && people.includes(p)) people = people.filter((q) => q !== p);
  });
  const todas = people.concat(debajo || []);
  todas.forEach((p, i) => { if (p.orden === undefined) p.orden = i; });
  debajo = todas.filter((p) => !p.sure && !p.manual && !layers.some((l) => l.person === p.id) && personCoverState(p) === 'full');
  if (debajo.length || todas.length !== people.length) people = todas.filter((p) => !debajo.includes(p)).sort((a, b) => a.orden - b.orden);
}
// La misma persona puede salir partida en varias. Son la misma si al seguir la cabeza de una se llega a la otra y al revés también,
// o si solo pasa en un sentido, pero se parecen y no coinciden en el tiempo
function juntaPersonas(lista) {
  const dueno = new Map(), pares = [], fuera = new Set();
  lista.forEach((p) => p.tracks.forEach((k) => dueno.set(k, p)));
  const media = (k) => { const s = k.raw.map((q) => q.size).sort((a, b) => a - b); return s[s.length >> 1]; };
  const parecido = (a, b) => (a.look && b.look ? a.look.reduce((m, v, i) => m + Math.min(v, b.look[i]), 0) : 0);
  lista.forEach((p) => p.tracks.forEach((a) => {
    [[a.chocaAntes, 'chocaDespues'], [a.chocaDespues, 'chocaAntes']].forEach(([b, vuelta]) => {
      if (!b || !dueno.has(b) || Math.abs(Math.log(media(a) / media(b))) > 0.55) return;
      const aLaVez = a.raw[0].time < b.t - 0.05 && b.raw[0].time < a.t - 0.05;
      if (b[vuelta] === a || (!aLaVez && parecido(a, b) >= 0.45)) pares.push([a, b]);
    });
  }));
  const peso = (p) => p.tracks.reduce((m, k) => m + k.raw.length, 0) + (p.sure ? 1e6 : 0);
  pares.forEach(([a, b]) => {
    const p = dueno.get(a), q = dueno.get(b);
    if (p === q) return;
    // Se queda la más segura y, si no, la que más se ha visto
    const [gana, pierde] = peso(p) >= peso(q) ? [p, q] : [q, p];
    pierde.tracks.forEach((k) => dueno.set(k, gana));
    gana.tracks = gana.tracks.concat(pierde.tracks);
    gana.sure = gana.sure || pierde.sure;
    gana.first = Math.min(gana.first, pierde.first);
    gana.mejor = Math.max(gana.mejor || 0, pierde.mejor || 0);
    fuera.add(pierde);
  });
  if (!fuera.size) return lista;
  apunta('caras juntadas: ' + fuera.size);
  people = people.filter((p) => !fuera.has(p));
  return lista.filter((p) => !fuera.has(p));
}
function clearPeople() {
  (debajo || []).forEach((p) => p.tracks.forEach((k) => k.shots.forEach((s) => { if (s.c) { s.c.width = 0; s.c.height = 0; } })));
  debajo = [];
  tocadas = [];
  miniVideo = null;
  aDedo.clear();
  scanState = 'idle';
  people.forEach((p) => p.tracks.forEach((k) => k.shots.forEach((s) => {
    if (s.c) { s.c.width = 0; s.c.height = 0; }
  })));
  people = [];
  if (openPane) setFacesOpen(false);
  if (faceBoxes) faceBoxes.innerHTML = '';
  if (faceGridSure) faceGridSure.innerHTML = '';
  if (faceGridDoubt) faceGridDoubt.innerHTML = '';
  if (faceDoubtBox) faceDoubtBox.classList.add('hidden');
  renderSimpleUI();
}

function addShot(k, canvas, f, t) {
  const q = f.score * Math.min(1, (f.fw * canvas.width) / 48);
  let s = k.shots.find((v) => Math.abs(v.t - t) < 0.5);
  if (s && s.q >= q) return;
  if (!s) {
    if (k.shots.length >= 3) {
      if (k.shots[2].q >= q) return;
      s = k.shots[2];
    } else {
      s = { c: makeCanvas(256, 256) };
      k.shots.push(s);
    }
  }
  s.q = q;
  s.t = t;
  const side = f.fw * canvas.width * 2.5;
  const x = s.c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#777';
  x.fillRect(0, 0, 256, 256);
  x.save();
  x.translate(128, 128);
  x.rotate(((f.g || 0) * Math.PI) / 2);
  x.translate(-128, -128);
  x.drawImage(canvas, f.cx * canvas.width - side / 2, f.cy * canvas.height - side / 2, side, side, 0, 0, 256, 256);
  x.restore();
  k.shots.sort((a, b) => b.q - a.q);
}

const vigila = { n: 0, no: 0, ms: 0 };
// Adónde ha ido la cabeza desde la última vez que se vio la cara. null si no se sabe
function cabezaEn(k, fr) {
  const fin = fr.length - 1, q = k.raw[k.raw.length - 1];
  let i = fin;
  while (i >= 0 && Math.abs(fr[i].t - q.time) > 0.002) i--;
  if (i < 0 || i === fin) return null;
  const t0 = performance.now(), W = fr[i].w, H = fr[i].h;
  const r = self.TapaSeguidor.sigue(fr, i, 1, { x: q.x * W, y: q.y * H, ancho: q.size * W }, { segundos: fr[fin].t - fr[i].t + 0.05 });
  const u = r.puntos[r.puntos.length - 1];
  vigila.ms += performance.now() - t0;
  return u && u.i === fin ? { x: u.x / W, y: u.y / H, size: q.size } : null;
}
function matchFaces(tracks, faces, canvas, t, fr) {
  const cabezas = new Map();
  const live = tracks.filter((k) => t - k.t <= 1.5);
  const pairs = [];
  live.forEach((k) => faces.forEach((f) => {
    const lim = Math.max(0.04, k.fw * (t - k.t > 0.6 ? 1.5 : 1.3 + k.missed * 0.4));
    const d = trackDist(f, k), sd = Math.abs(Math.log(f.fw / k.fw));
    // Una detección floja solo vale donde ya estaba la cara. Si no, al girarse alguien, la máscara se iba a un adorno cercano
    const floja = f.yu && f.score < 0.68;
    if (!(d <= (floja ? Math.min(lim, Math.max(0.02, k.fw * 0.6)) : lim) && sd <= (floja ? 0.35 : 0.9))) return;
    // Entre la cara y la postura solo se pasa si están pegadas: si no, una arruga de la ropa se enganchaba a la cabeza
    const pegada = f.cuerpo || (k.raw[k.raw.length - 1] || {}).cuerpo;
    if (pegada && d > 0.9 * Math.max(k.fw, f.fw)) return;
    // Si la cara reaparece en otro sitio, la cabeza tiene que haber ido hacia allí. Si no, es otra cara, una mano o un dibujo
    if (fr && !f.cuerpo && k.fw >= 0.08 && d > k.fw * (k.missed ? 0.35 : 0.5)) {
      if (!cabezas.has(k)) cabezas.set(k, cabezaEn(k, fr));
      const c = cabezas.get(k), v = facePoint(f, t);
      vigila.n++;
      if (c ? entrePuntos(c, v) > 0.6 * Math.max(c.size, v.size) : d > k.fw * 0.6 || sd > 0.35) { vigila.no++; return; }
    }
    pairs.push({ k: k, f: f, c: d / lim + 0.4 * sd });
  }));
  pairs.sort((a, b) => a.c - b.c);
  const used = new Set();
  pairs.forEach(({ k, f }) => {
    if (used.has(k) || used.has(f)) return;
    used.add(k);
    used.add(f);
    if (t - k.t > (f.cuerpo || (k.raw[k.raw.length - 1] || {}).cuerpo ? 0.8 : 0.35)) k.lost.push([k.t, t]);
    Object.assign(k, { x: f.cx, y: f.cy, fw: f.fw, t: t, missed: 0, max: Math.max(k.max || 0, f.score) });
    if (f.yu) {
      k.yu = (k.yu || 0) + 1;
      k.yuSuma = (k.yuSuma || 0) + f.score;
      k.yuMax = Math.max(k.yuMax || 0, f.score);
    }
    if (f.cuerpo) k.cuerpo = (k.cuerpo || 0) + 1;
    k.raw.push(Object.assign(facePoint(f, t), f.cuerpo ? { cuerpo: true } : null));
    addShot(k, canvas, f, t);
  });
  live.forEach((k) => { if (!used.has(k)) k.missed++; });
  faces.forEach((f) => {
    // Con mala nota, el detector nuevo puede seguir a una cara que ya se veía, pero no empezar una nueva
    if (used.has(f) || f.cerca || (f.yu && f.score < 0.6)) return;
    const k = { x: f.cx, y: f.cy, fw: f.fw, t: t, missed: 0, max: f.score, lost: [], raw: [Object.assign(facePoint(f, t), f.cuerpo ? { cuerpo: true } : null)], shots: [], yu: f.yu ? 1 : 0, yuSuma: f.yu ? f.score : 0, yuMax: f.yu ? f.score : 0, cuerpo: f.cuerpo ? 1 : 0 };
    addShot(k, canvas, f, t);
    tracks.push(k);
  });
}

// Dónde estaba una cara en un momento, entre los dos puntos más cercanos. null si no se sabe
function posicionEn(k, t) {
  const r = k.raw;
  if (t < r[0].time || t > r[r.length - 1].time) return null;
  let i = 0;
  while (i < r.length - 2 && r[i + 1].time < t) i++;
  const a = r[i], b = r[i + 1] || a;
  if (b.time - a.time > 1.6) return null;
  const u = b.time > a.time ? clamp((t - a.time) / (b.time - a.time), 0, 1) : 0;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, size: a.size + (b.size - a.size) * u };
}
// Un punto suelto, lejos de los de antes y de los de después, es un despiste: fuera
function quitaSaltos(k) {
  if (!k.cuerpo || k.raw.length < 5) return;
  const medio = (l) => l.sort((a, b) => a - b)[l.length >> 1];
  const malos = k.raw.filter((p, i) => {
    const antes = k.raw.slice(0, i).filter((q) => p.time - q.time <= 1.2), luego = k.raw.slice(i + 1).filter((q) => q.time - p.time <= 1.2), v = antes.concat(luego);
    if (!antes.length || !luego.length || v.length < 3) return false;
    const m = { x: medio(v.map((q) => q.x)), y: medio(v.map((q) => q.y)) };
    return entrePuntos(p, m) > 0.6 * Math.max(p.size, medio(v.map((q) => q.size)));
  });
  if (!malos.length || malos.length > k.raw.length * 0.25) return;
  k.raw = k.raw.filter((p) => !malos.includes(p));
  k.lost = [];
  k.raw.forEach((p, i) => {
    const q = k.raw[i - 1];
    if (q && p.time - q.time > (p.cuerpo || q.cuerpo ? 0.8 : 0.35)) k.lost.push([q.time, p.time]);
  });
  apunta('saltos quitados: ' + malos.length + ', en ' + malos.slice(0, 6).map((p) => p.time.toFixed(1)).join(' / ') + ' s');
}
// La postura se queda corta con el tamaño de la cabeza: se usa uno de los más grandes de ese rato, con algo de margen
function tallaCabezas(k) {
  if (!k.cuerpo) return;
  const tallas = k.raw.map((p) => {
    const l = k.raw.filter((q) => Math.abs(q.time - p.time) <= 2.5).map((q) => q.size).sort((a, b) => a - b);
    return l[Math.min(l.length - 1, Math.floor(l.length * 0.8))];
  });
  k.raw.forEach((p, i) => { if (p.cuerpo) p.size = clamp(Math.max(p.size, tallas[i]) * 1.15, 0.03, 0.6); });
}
// Una cara vista pocas veces, y siempre encima de otra que se ha visto mucho, es la misma repetida
function quitaRepetidas(lista) {
  for (let i = lista.length - 1; i >= 0; i--) {
    const k = lista[i];
    if (k.raw.length > 5) continue;
    const repetida = lista.some((o) => {
      if (o === k || o.raw.length < 8) return false;
      let n = 0, c = 0;
      k.raw.forEach((p) => {
        const w = posicionEn(o, p.time);
        if (!w) return;
        n++;
        if (entrePuntos(p, w) <= 0.5 * Math.max(p.size, w.size)) c++;
      });
      return n >= Math.max(1, k.raw.length * 0.6) && c >= n * 0.8;
    });
    if (repetida) lista.splice(i, 1);
  }
}
// Dos recorridos que van por el mismo sitio a la vez son la misma cabeza: se funden en uno
function fundeRecorridos(tracks) {
  const en = (k, t) => {
    const r = k.raw;
    if (t < r[0].time || t > r[r.length - 1].time) return null;
    let i = 0;
    while (i < r.length - 2 && r[i + 1].time < t) i++;
    const a = r[i], b = r[i + 1] || a;
    if (b.time - a.time > 1.6) return null;
    const u = b.time > a.time ? clamp((t - a.time) / (b.time - a.time), 0, 1) : 0;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, size: a.size + (b.size - a.size) * u };
  };
  let fundidos = 0;
  for (let i = 0; i < tracks.length; i++) {
    for (let j = i + 1; j < tracks.length; j++) {
      const a = tracks[i], b = tracks[j];
      if (!a.cuerpo && !b.cuerpo) continue;
      // Si salen las dos en el mismo fotograma y separadas, son dos cabezas de verdad, por ejemplo mejilla con mejilla
      if (a.raw.filter((v) => b.raw.some((w) => Math.abs(w.time - v.time) < 0.01 && entrePuntos(v, w) > (v.cuerpo && w.cuerpo ? 0.7 : 0.35) * Math.max(v.size, w.size))).length >= 2) continue;
      let n = 0, c = 0;
      [[a, b], [b, a]].forEach(([p, q]) => p.raw.forEach((v) => {
        const w = en(q, v.time);
        if (!w) return;
        n++;
        if (entrePuntos(v, w) <= 0.75 * Math.min(0.5, Math.max(v.size, w.size))) c++;
      }));
      if (!n || c < n * 0.6) continue;
      const raw = [];
      a.raw.concat(b.raw).sort((p, q) => p.time - q.time).forEach((v) => {
        const u = raw[raw.length - 1];
        // En el mismo fotograma manda la cara, no la postura
        if (u && v.time - u.time < 0.01) { if (u.cuerpo && !v.cuerpo) raw[raw.length - 1] = v; return; }
        raw.push(v);
      });
      const ult = a.t >= b.t ? a : b, shots = a.shots.concat(b.shots).sort((p, q) => q.q - p.q);
      shots.slice(3).forEach((s) => { if (s.c) { s.c.width = 0; s.c.height = 0; } });
      Object.assign(a, {
        x: ult.x, y: ult.y, fw: ult.fw, t: raw[raw.length - 1].time, raw: raw, lost: [], shots: shots.slice(0, 3),
        max: Math.max(a.max || 0, b.max || 0), yu: (a.yu || 0) + (b.yu || 0), yuSuma: (a.yuSuma || 0) + (b.yuSuma || 0),
        yuMax: Math.max(a.yuMax || 0, b.yuMax || 0), cuerpo: (a.cuerpo || 0) + (b.cuerpo || 0)
      });
      raw.forEach((v, m) => {
        if (m && v.time - raw[m - 1].time > (v.cuerpo || raw[m - 1].cuerpo ? 0.8 : 0.35)) a.lost.push([raw[m - 1].time, v.time]);
      });
      tracks.splice(j, 1);
      j = i;
      fundidos++;
    }
  }
  if (fundidos) apunta('recorridos fundidos: ' + fundidos);
}

const CHECKS = [['near', false, 1], ['near', true, 1], ['near', false, 0.72], ['far', false, 1], ['far', true, 1]];
function verifyTrack(st, k, opts) {
  const singleFrame = !!(opts && opts.singleFrame);
  let hits = 0, sum = 0, n = 0;
  k.shots.forEach((s) => CHECKS.forEach(([kind, flip, zoom]) => {
    n++;
    const side = 256 * zoom, off = (256 - side) / 2;
    faceRoiCtx.save();
    if (flip) { faceRoiCtx.translate(256, 0); faceRoiCtx.scale(-1, 1); }
    faceRoiCtx.drawImage(s.c, off, off, side, side, 0, 0, 256, 256);
    faceRoiCtx.restore();
    const d = detectRoi(st, kind).find((v) => Math.hypot(v.x - 0.5, v.y - 0.5) < 0.2 && v.w > 0.2 / zoom && v.w < 0.75 / zoom);
    if (d) { hits++; sum += d.score; }
  }));
  k.confirm = n ? hits / n : 0;
  k.nota = sum / Math.max(1, hits);
  k.sure = singleFrame
    ? (k.confirm >= 0.4 && k.nota >= 0.55)
    : (k.confirm >= 0.6 && k.nota >= 0.6 && k.raw.length >= 4);
  return hits > 0;
}

function lookOf(k) {
  const h = new Array(108).fill(0);
  const x = makeCanvas(24, 24).getContext('2d', { willReadFrequently: true });
  k.shots.forEach((s) => {
    x.drawImage(s.c, 0, 0, 24, 24);
    const px = x.getImageData(0, 0, 24, 24).data;
    for (let i = 0; i < 576; i++) {
      const cx = i % 24, cy = (i / 24) | 0;
      if (!((cy >= 17 && cx >= 5 && cx <= 18) || (cy >= 3 && cy <= 7 && cx >= 7 && cx <= 16))) continue;
      const r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
      const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
      const hue = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h[Math.min(11, (hue * 2) | 0) * 9 + Math.min(2, ((mx ? d / mx : 0) * 3) | 0) * 3 + Math.min(2, (mx * 3) | 0)]++;
    }
  });
  const tot = h.reduce((a, b) => a + b, 0) || 1;
  return h.map((v) => v / tot);
}

const HUECO_MAX = 5;
const entrePuntos = (p, q) => Math.hypot(q.x - p.x, ((q.y - p.y) * dispH) / dispW);
// La cara vuelve enseguida y cerca de donde se perdió
function vuelveCerca(a, b) {
  const p = a.raw[a.raw.length - 1], q = b.raw[0], hueco = q.time - p.time;
  const talla = (l) => l.map((v) => v.size).sort((x, y) => x - y)[l.length >> 1], sp = talla(a.raw.slice(-5)), sq = talla(b.raw.slice(0, 5));
  return hueco > 0 && hueco <= HUECO_MAX && entrePuntos(p, q) <= Math.max(sp, sq) && Math.abs(Math.log(sq / sp)) <= 0.7;
}
function buscaPuentes(list) {
  list.forEach((a) => {
    a.puente = null;
    let min = Infinity;
    list.forEach((b) => {
      if (a === b || !vuelveCerca(a, b)) return;
      const d = entrePuntos(a.raw[a.raw.length - 1], b.raw[0]);
      if (d < min) { min = d; a.puente = { ...b.raw[0] }; }
    });
  });
}
function groupPeople(list) {
  buscaPuentes(list);
  const out = [];
  list.sort((a, b) => a.raw[0].time - b.raw[0].time).forEach((k) => {
    k.look = lookOf(k);
    k.kfs = buildFaceKeyframes(k.raw, k.lost);
    let best = null, bs = SAME_LOOK;
    out.forEach((p) => {
      if (p.tracks.some((q) => k.raw[0].time <= q.t + 0.1 && k.t >= q.raw[0].time - 0.1)) return;
      if (!p.tracks.some((q) => vuelveCerca(q, k) || vuelveCerca(k, q))) return;
      const s = Math.max(...p.tracks.map((q) => q.look.reduce((m, v, i) => m + Math.min(v, k.look[i]), 0))) + (k.cuerpo || p.tracks.some((q) => q.cuerpo) ? 0.35 : 0);
      if (s > bs) { bs = s; best = p; }
    });
    if (best) { best.tracks.push(k); best.sure = best.sure || k.sure; }
    else out.push({ id: personSeq++, colorIdx: out.length, tracks: [k], sure: k.sure });
  });
  out.forEach((p, idx) => {
    if (p.colorIdx === undefined) p.colorIdx = idx;
    p.first = Math.min(...p.tracks.map((k) => k.raw[0].time));
    p.mejor = Math.max(0, ...p.tracks.map((k) => k.confirm || 0));
  });
  return out.sort((a, b) => b.sure - a.sure || (a.sure ? a.first - b.first : b.mejor - a.mejor || a.first - b.first));
}

function firmaCapas() {
  let s = '';
  layers.forEach((l) => {
    if (l.type === 'voice' || l.type === 'text') return;
    let n = l.pos.x * 5 + l.pos.y * 7 + l.pos.size * 11;
    l.keyframes.forEach((q, i) => { n += (q.time * 3 + q.x * 5 + q.y * 7 + q.size * 11 + (q.rot || 0)) * (i + 1); });
    s += [l.id, l.type, l.type === 'emoji' ? l.emoji : '', l.media ? getMediaUid(l.media) : 0, l.off ? 1 : 0, l.start, l.end, l.censorAspect, l.censorShape, l.motionCurve, l.animIn, l.animOut, l.animDur, n.toFixed(5), JSON.stringify(l.hiddenRanges || 0)].join() + ';';
  });
  return s;
}
// Dos o mas puntos seguidos con menos del 70 % de la cara tapado
function expuestos(k) {
  const f = firmaCapas();
  if (k.expFirma === f) return k.exp;
  const out = [];
  let racha = [];
  const cierra = () => { if (racha.length > 1) out.push(...racha); racha = []; };
  (k.raw || []).forEach((q) => {
    const fw = q.size / 1.5;
    if (faceCoverage({ cx: q.x, cy: q.y + (fw * 0.1 * dispW) / dispH, fw: fw }, q.time) < 0.7) racha.push(q.time);
    else cierra();
  });
  cierra();
  k.expFirma = f;
  k.exp = out;
  return out;
}
function enlazaCapas() {
  const ids = new Set(people.map((p) => p.id));
  const libres = layers.filter((l) => l.type !== 'voice' && l.type !== 'text' && !l.off && !ids.has(l.person));
  if (!libres.length) return;
  const cubre = (q, solo) => {
    const fw = q.size / 1.5;
    return faceCoverage({ cx: q.x, cy: q.y + (fw * 0.1 * dispW) / dispH, fw: fw }, q.time, false, solo);
  };
  people.forEach((p) => p.tracks.forEach((k) => {
    const t0 = k.raw[0].time, t1 = k.t;
    k.suelta = false;
    if (layers.some((l) => l.person === p.id && l.start <= t0 + 0.35 && l.end >= t1 - 0.35)) return;
    const salto = Math.max(1, Math.floor(k.raw.length / 12));
    let mejor = null, max = 0.5;
    libres.forEach((l) => {
      if (l.start > t0 + 0.35 || l.end < t1 - 0.35) return;
      let n = 0, c = 0;
      for (let j = 0; j < k.raw.length; j += salto) {
        n++;
        if (cubre(k.raw[j], l) >= 0.5) c++;
      }
      if (c / n >= max) { max = c / n + 1e-6; mejor = l; }
    });
    if (mejor) {
      mejor.person = p.id;
      k.capa = mejor.id;
      libres.splice(libres.indexOf(mejor), 1);
    } else {
      // Tapada entre varias capas o por una que ya es de otra persona
      k.suelta = !expuestos(k).length && k.raw.filter((q) => cubre(q) >= FACE_COVER_MIN).length >= k.raw.length * 0.7;
    }
  }));
  if (historyIdx >= 0 && historyStack[historyIdx]) historyStack[historyIdx] = buildSnapshot();
}
function trackIsCovered(k, personId) {
  const pts = k.raw || [];
  if (!pts.length) return false;
  const t0 = pts[0].time, t1 = k.t;
  const suyas = layers.filter((l) => !l.off && l.person === personId && l.start <= t1 && l.end >= t0 &&
    !(l.hiddenRanges && l.hiddenRanges.some(([a, b]) => a <= t0 + 0.05 && b >= t1 - 0.05)))
    .sort((a, b) => a.start - b.start);
  let hasta = suyas.length && suyas[0].start <= t0 + 0.35 ? suyas[0].end : -1;
  suyas.forEach((l) => { if (l.start <= hasta + 0.05) hasta = Math.max(hasta, l.end); });
  const hasPersonLayer = hasta >= t1 - 0.35;
  if (!hasPersonLayer && !k.suelta) return false;
  const step = Math.max(1, Math.floor(pts.length / 8));
  let total = 0, hit = 0;
  for (let i = 0; i < pts.length; i += step) {
    const q = pts[i];
    total++;
    if (faceCoverage({ cx: q.x, cy: q.y, fw: q.size / 1.5 }, q.time) >= FACE_COVER_MIN) hit++;
  }
  return total > 0 && hit >= total * 0.7;
}
function personCoverState(p) {
  if (p && p.manual) return layers.some((l) => l.person === p.id && !l.off) ? 'full' : 'none';
  if (!p || !p.tracks || !p.tracks.length) return 'none';
  let hit = 0;
  for (const k of p.tracks) if (trackIsCovered(k, p.id)) hit++;
  if (hit === p.tracks.length) return p.tracks.some((k) => expuestos(k).length) ? 'partial' : 'full';
  return hit > 0 ? 'partial' : 'none';
}
const isCovered = (p) => personCoverState(p) === 'full';

async function verifyTrackBackend(st, k, opts) {
  const singleFrame = !!(opts && opts.singleFrame);
  if (st && st.worker) {
    try {
      const bitmaps = await Promise.all((measuredSlow ? k.shots.slice(0, 2) : k.shots).map((s) => createImageBitmap(s.c)));
      const res = await facesWorkerCall({ type: 'verifyShots', shots: bitmaps, checks: CHECKS }, bitmaps);
      const hits = res.hits || 0, sum = res.sum || 0, n = res.n || 0;
      perfMetrics.detectMsTotal += res.ms || 0;
      k.confirm = n ? hits / n : 0;
      k.nota = sum / Math.max(1, hits);
      k.sure = singleFrame
        ? (k.confirm >= 0.4 && k.nota >= 0.55)
        : (k.confirm >= 0.6 && k.nota >= 0.6 && k.raw.length >= 4);
      return hits > 0;
    } catch (err) {
      if (trackCancelRequested) throw new Error('__CANCEL__');
      console.warn('faces.worker falló en verifyShots, usando página', err);
      st.worker = false;
      facesWorkerFailed = true;
      closeFacesWorker();
      st.far = await getFaceDetector('far', false);
      st.near = await getFaceDetector('near', false);
    }
  }
  return verifyTrack(st, k, opts);
}

let lienzoGiro = null;
function girado(c, g) {
  const w = g % 2 ? c.height : c.width, h = g % 2 ? c.width : c.height;
  if (!lienzoGiro) lienzoGiro = makeCanvas(w, h);
  if (lienzoGiro.width !== w) lienzoGiro.width = w;
  if (lienzoGiro.height !== h) lienzoGiro.height = h;
  const x = lienzoGiro.getContext('2d', { alpha: false });
  x.setTransform(...[[1, 0, 0, 1, 0, 0], [0, 1, -1, 0, c.height, 0], [-1, 0, 0, -1, c.width, c.height], [0, -1, 1, 0, 0, c.width]][g]);
  x.drawImage(c, 0, 0);
  x.setTransform(1, 0, 0, 1, 0, 0);
  return lienzoGiro;
}
const aGirado = (u, v, g) => [[u, v], [1 - v, u], [1 - u, 1 - v], [v, 1 - u]][g];
const deGirado = (u, v, g) => [[u, v], [v, 1 - u], [1 - u, 1 - v], [1 - v, u]][g];
// Busca en la imagen enderezada y devuelve las caras en las coordenadas originales
let giroMedia = null;
async function buscaCaras(st, canvas, full, nearList, g) {
  if (!g) return detectOnBackend(st, canvas, full, nearList);
  const r = girado(canvas, g), k = canvas.width / r.width;
  const cerca = (nearList || []).map((q) => {
    const [x, y] = aGirado(q.x, q.y, g);
    return { x: x, y: y, fw: q.fw * k, grow: q.grow, lejos: q.lejos };
  });
  const caras = await detectOnBackend(st, r, full, cerca, g % 2 ? dispH : dispW, g % 2 ? dispW : dispH);
  return mergeFaces(caras.map((f) => {
    const [cx, cy] = deGirado(f.cx, f.cy, g);
    return { cx: cx, cy: cy, fw: f.fw / k, score: f.score, g: g };
  }));
}
async function sentidoDe(st, minimo, recorre) {
  const s = [0, 0, 0, 0];
  await recorre(async (c) => {
    for (let g = 0; g < 4; g++) {
      const caras = await buscaCaras(st, c, measuredSlow ? 'rapido' : true, [], g);
      s[g] += caras.reduce((a, f) => a + f.score, 0);
    }
  });
  const m = s.indexOf(Math.max(...s));
  const g = m && s[m] >= minimo && s[m] > s[0] * 1.3 ? m : 0;
  apunta('sentido: ' + s.map((v) => v.toFixed(1)).join(' / ') + ', giro ' + g * 90);
  return g;
}
const MINI_TOPE = 48 * 1024 * 1024;
function creaMinis(paso) {
  const n = Math.ceil((duration - firstTs) / paso) + 2;
  const k = Math.min(1, 360 / Math.max(dispW, dispH), Math.sqrt(MINI_TOPE / (2 * n * dispW * dispH)));
  const w = Math.max(2, Math.round(dispW * k)), h = Math.max(2, Math.round(dispH * k));
  const c = makeCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }), lista = [];
  return {
    lista: lista,
    w: w,
    h: h,
    guarda(src, t) {
      x.drawImage(src, 0, 0, w, h);
      lista.push(self.TapaSeguidor.empaqueta(x.getImageData(0, 0, w, h).data, w, h, +t.toFixed(3)));
    },
    cierra() { lista.length = 0; c.width = 0; c.height = 0; }
  };
}
// Donde no se ve la cara, la máscara sigue a la cabeza, hacia atrás y hacia delante
async function sigueCabezas(personas, fr, soloTapadas) {
  if (fr.length < 2) return;
  const W = fr[0].w, H = fr[0].h, t0 = performance.now(), tope = measuredSlow ? 8000 : 15000;
  const donde = new Map(fr.map((f, i) => [f.t, i])), vistas = fr.map(() => []);
  people.filter((p) => !soloTapadas || personCoverState(p) !== 'none').forEach((p) => p.tracks.forEach((k) => k.raw.forEach((q) => {
    const i = donde.get(q.time);
    if (i !== undefined) vistas[i].push({ k: k, x: q.x * W, y: q.y * H, ancho: q.size * W });
  })));
  let choque = null;
  const sigueDesde = (k, q, i0, dir, seg) => self.TapaSeguidor.sigue(fr, i0, dir, { x: q.x * W, y: q.y * H, ancho: q.size * W }, {
    segundos: seg,
    choca: (i, x, y, ancho) => {
      const v = vistas[i].find((c) => c.k !== k && Math.hypot(c.x - x, c.y - y) < ancho * 0.35);
      if (v) choque = v.k;
      return !!v;
    },
    tapada: (i, x, y) => vistas[i].some((v) => v.k !== k && Math.abs(v.x - x) < v.ancho * 0.5 && Math.abs(v.y - y) < v.ancho * 0.7)
  });
  const tareas = [];
  personas.forEach((p) => {
    const mejor = Math.max(0, ...p.tracks.map((k) => k.confirm || 0));
    p.mejor = mejor;
    p.tracks.forEach((k) => tareas.push({ k: k, sure: !!p.sure, mejor: mejor }));
  });
  tareas.sort((a, b) => b.sure - a.sure || b.mejor - a.mejor || b.k.raw.length - a.k.raw.length);
  for (const [i, { k, sure, mejor }] of tareas.entries()) {
    setProgress(tr('facesChecking'), 95 + (4 * i) / tareas.length);
    k.antes = [];
    k.despues = [];
    k.finAntes = k.finDespues = 'tiempo';
    k.parAntes = k.parDespues = null;
    k.camAntes = k.camDespues = false;
    const seg = soloTapadas ? 30 : porCuerpo.n ? (sure ? 6 : k.raw.length >= 4 ? 2 : 0.7) : (sure ? 30 : mejor >= 0.4 && k.raw.length >= 8 ? 10 : 2);
    for (const dir of [-1, 1]) {
      if (trackCancelRequested) throw new Error('__CANCEL__');
      const q = dir < 0 ? k.raw[0] : k.raw[k.raw.length - 1], i0 = donde.get(q.time);
      if (i0 === undefined || performance.now() - t0 > tope) continue;
      choque = null;
      const r = sigueDesde(k, q, i0, dir, seg);
      k[dir < 0 ? 'chocaAntes' : 'chocaDespues'] = r.fin === 'otra' ? choque : null;
      let pts = r.puntos.map((p) => ({ time: p.t, x: clamp(p.x / W, 0, 1), y: clamp(p.y / H, 0, 1), size: clamp(q.size * 1.05 * clamp(p.ancho / (q.size * W), 0.95, 1.15), 0.03, 1.2), rot: 0 }));
      if (dir < 0) pts.reverse();
      if (pts.length > 2) pts = buildFaceKeyframes(pts, []);
      // El margen de 0,3 s acompaña a la cámara
      const borde = (dir < 0 ? pts[0] : pts[pts.length - 1]) || q, mas = [];
      let j = donde.get(borde.time), x = borde.x * W, y = borde.y * H;
      while (j !== undefined && fr[j + dir] && Math.abs(fr[j + dir].t - borde.time) <= 0.31) {
        const g = self.TapaSeguidor.camara(fr[j], fr[j + dir]);
        x += g.dx;
        y += g.dy;
        j += dir;
        mas.push({ time: fr[j].t, x: clamp(x / W, 0, 1), y: clamp(y / H, 0, 1), size: borde.size, rot: 0 });
      }
      if (mas.some((p) => Math.abs(p.x - borde.x) + Math.abs(p.y - borde.y) > 0.04)) {
        pts = dir < 0 ? mas.reverse().concat(pts) : pts.concat(mas);
        k[dir < 0 ? 'camAntes' : 'camDespues'] = true;
      }
      if (dir < 0) { k.antes = pts; k.finAntes = r.fin; k.parAntes = r.parecido; }
      else { k.despues = pts; k.finDespues = r.fin; k.parDespues = r.parecido; }
      await sleep(0);
    }
    // Los huecos de dentro de la pista también siguen la cabeza, desde los dos lados
    const relleno = [], huecos = [];
    k.lost.forEach((h) => {
      const a = k.raw.find((q) => Math.abs(q.time - h[0]) < 0.002), b = k.raw.find((q) => Math.abs(q.time - h[1]) < 0.002), lados = [];
      if (a && b && performance.now() - t0 <= tope) [[a, 1, b], [b, -1, a]].forEach(([q, dir, fin], n) => {
        const i0 = donde.get(q.time);
        if (i0 === undefined) return;
        const l = [{ time: q.time, x: q.x, y: q.y }].concat(sigueDesde(k, q, i0, dir, h[1] - h[0] + 0.05).puntos.map((p) => ({ time: p.t, x: p.x / W, y: p.y / H })));
        const u = l.find((p) => Math.abs(p.time - fin.time) < 0.002);
        if (u && entrePuntos(u, fin) <= 0.6 * fin.size) lados[n] = { l: l, dx: fin.x - u.x, dy: fin.y - u.y };
      });
      if (!lados[0] && !lados[1]) { huecos.push(h); return; }
      fr.forEach((f) => {
        if (f.t < h[0] + 0.01 || f.t > h[1] - 0.01) return;
        const u = (f.t - h[0]) / (h[1] - h[0]);
        const [m, n] = [0, 1].map((i) => {
          const s = lados[i], v = s && s.l.find((p) => Math.abs(p.time - f.t) < 0.002), r = i ? 1 - u : u;
          return v ? { x: v.x + s.dx * r, y: v.y + s.dy * r } : null;
        });
        const p = m && n ? { x: m.x + (n.x - m.x) * u, y: m.y + (n.y - m.y) * u } : m || n;
        if (p) relleno.push({ time: f.t, x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1), size: 1.1 * (a.size + (b.size - a.size) * u), rot: 0 });
      });
    });
    if (relleno.length) {
      k.kfs = buildFaceKeyframes(k.raw.concat(relleno).sort((p, q) => p.time - q.time), huecos);
      k.huecos = huecos;
    }
  }
  apunta('seguir cabezas: ' + tareas.length + ' caras en ' + Math.round(performance.now() - t0) + ' ms');
}
// Mientras busca, va enseñando las caras que encuentra
let vivoT = 0;
function carasEnVivo(tracks) {
  const t = performance.now();
  if (uiMode !== 'simple' || !simpleFaceGrid || t - vivoT < 900) return;
  vivoT = t;
  try {
    const lista = tracks.filter((k) => k.raw.length >= 6 && (k.max || 0) >= 0.6 && k.shots[0] && k.shots[0].c).sort((a, b) => b.raw.length - a.raw.length).slice(0, 12);
    simpleFaceGrid.replaceChildren(...lista.map((k) => {
      const caja = document.createElement('div'), mini = document.createElement('span'), c = makeCanvas(96, 96);
      caja.className = 'simple-face-card face-tile';
      caja.setAttribute('aria-hidden', 'true');
      mini.className = 'simple-face-thumb';
      c.getContext('2d').drawImage(k.shots[0].c, 46, 46, 164, 164, 0, 0, 96, 96);
      mini.appendChild(c);
      caja.appendChild(mini);
      return caja;
    }));
  } catch (e) {}
}
async function findPeople(opts) {
  opts = opts || {};
  const photoModeNow = isPhotoMode() && !!photoCanvas;
  if (!videoLoaded || (!vTrack && !photoModeNow) || exporting || loading || tracking) return;
  pause();
  scanState = 'busy';
  renderSimpleUI();
  await runFaceJob(async (st) => {
    const tracks = [];
    let scanStats = null;
    let giro = 0;
    const paso = duration <= 30 ? 0.1 : (measuredSlow ? 0.17 : 0.14);
    // Tiempos por fase, para el registro
    const fases = [], fase = (n) => { const t = performance.now(); fases.push(n + ' ' + ((t - fase.t) / 1000).toFixed(1) + ' s'); fase.t = t; };
    fase.t = performance.now();
    Object.assign(vigila, { n: 0, no: 0, ms: 0 });
    debajo = [];
    Object.assign(porCuerpo, { n: 0, ms: 0, vistas: 0, falla: false });
    perfMetrics.detectMsTotal = perfMetrics.detectFrames = perfMetrics.detecciones = 0;
    const minis = !photoModeNow ? creaMinis(paso) : null;
    try {
    if (photoModeNow) {
      setProgress(tr('facesChecking'), 35);
      const pScale = Math.min(1, 2560 / Math.max(photoCanvas.width, photoCanvas.height));
      const workC = makeCanvas(Math.max(2, Math.round(photoCanvas.width * pScale)), Math.max(2, Math.round(photoCanvas.height * pScale)));
      try {
        const wctx = workC.getContext('2d');
        wctx.fillStyle = '#000';
        wctx.fillRect(0, 0, workC.width, workC.height);
        wctx.drawImage(photoCanvas, 0, 0, workC.width, workC.height);
        giro = await sentidoDe(st, 0.6, (mira) => mira(workC));
        giroMedia = giro;
        const cerca = [{ x: 0.5, y: 0.5, fw: 0.95, grow: 1.0 }];
        let faces = await detectOnBackend(st, workC, 'foto', cerca);
        if (giro) faces = mergeFaces(faces.concat(await buscaCaras(st, workC, 'foto', cerca, giro)));
        apunta('foto: ' + faces.map((f) => (f.g || 0) * 90 + '/' + f.fw.toFixed(2) + '/' + f.score.toFixed(2)).join(' '));
        faces.forEach((f) => {
          const k = { x: f.cx, y: f.cy, fw: f.fw, t: 0, missed: 0, lost: [], raw: [facePoint(f, 0)], shots: [] };
          addShot(k, workC, f, 0);
          tracks.push(k);
        });
        scanStats = { total: 1, analyzed: 1, missed: 0 };
      } finally {
        workC.width = 0;
        workC.height = 0;
      }
    } else {
      // Las caras pequeñas se buscan a trozos cada poco. Con un detector lento, más espaciado
      const cadaFina = clamp(msDetector * 0.045, 0.6, 2) * (duration > 60 ? 1.6 : 1);
      let idx = 0, proxFina = 0, finas = 0;
      // En aparatos lentos se usa el detector de una pasada. Arranca mientras se mira el sentido del vídeo
      const prepYu = usaYunet()
        ? abreYunet(2).catch((e) => { apunta('yunet: no arranca, ' + String((e && e.message) || e).slice(0, 120)); return null; })
        : null;
      giro = await sentidoDe(st, 1.5, async (mira) => {
        const pasoG = Math.max(0.2, (duration - firstTs) / 2);
        await scanVideoFrames(firstTs + pasoG / 2, duration, pasoG, 'facesChecking', mira, true);
      });
      giroMedia = giro;
      fase('sentido');
      const yu = prepYu ? await prepYu : null;
      if (yu && !giro) {
        const escalas = [];
        const sinMirar = [];
        const repasos = { n: 0, caras: 0 };
        let ultimo = firstTs, intentos = 0, vuelta = 0, pideCuerpo = 0, proxCuerpo = 0;
        const vivos = () => tracks.filter((k) => ultimo - k.t <= 1.5 && k.raw.length >= 3).length;
        try {
          // Con una o dos caras ya localizadas, uno de cada dos fotogramas se resuelve mirando solo donde estaban
          scanStats = await scanAdelantado(paso, (c, i, tt) => (i % 2 && modoDeco === 'prefer-software' && vivos() <= 2 ? Promise.resolve(sinMirar) : yu.mira(c, i % 2 ? 448 : 0, minis && { w: minis.w, h: minis.h, t: +tt.toFixed(3) })), async (canvas, t, vista) => {
            ultimo = t;
            if (minis && vista.mini) minis.lista.push(vista.mini);
            else if (minis) minis.guarda(canvas, t);
            let faces = vista;
            const nearList = [], miro = vista !== sinMirar;
            // El de siempre mira la imagen entera cada medio segundo. Si el nuevo no ve a nadie claro, mira en todos los fotogramas,
            // por si es una de las caras que el nuevo no ve
            const vez = vuelta++, repasa = vez % 3 === 0, nadie = miro && !vista.some((f) => f.score >= 0.68);
            if (repasa || nadie) {
              const otras = await buscaCaras(st, canvas, 'rapido', [], 0);
              const solo = otras.filter((g) => !vista.some((f) => trackDist(f, { x: g.cx, y: g.cy }) < 0.7 * Math.max(f.fw, g.fw)));
              faces = vista.concat(solo);
              repasos.n++;
              repasos.caras += solo.length;
            }
            // Las caras que el detector nuevo no ve en este fotograma las sigue el de siempre
            tracks.forEach((k) => {
              // Un fallo suelto no se persigue, porque el hueco se rellena solo. A las que el nuevo nunca ve, solo si son grandes
              if (t - k.t > 1.5 || k.missed >= (k.raw.length < 3 ? 2 : 4) || (miro && !k.missed && k.raw.length >= 3) || (!k.yu && k.fw < 0.25) || faces.some((f) => trackDist(f, k) < k.fw * 0.7)) return;
              nearList.push({ x: k.x, y: k.y, fw: k.fw, grow: 1 + k.missed * 0.25 });
            });
            nearList.splice(4);
            // Mirar cerca sirve para seguir a quien ya se veía, no para empezar caras nuevas
            if (nearList.length) faces = mergeFaces(faces.concat((await buscaCaras(st, canvas, false, nearList, 0)).map((f) => ({ ...f, cerca: true }))));
            // Quien se acaba de perder puede volver por el mismo sitio: se mira ahí durante 6 s
            const perdidas = !repasa ? [] : tracks.filter((k) => t - k.t > 0.6 && t - k.t <= 6 && k.raw.length >= 4 && !faces.some((f) => trackDist(f, k) < k.fw * 2))
              .sort((a, b) => b.t - a.t).slice(0, 2).map((k) => ({ x: k.x, y: k.y, fw: k.fw, grow: 1, lejos: true }));
            if (perdidas.length) faces = mergeFaces(faces.concat(await buscaCaras(st, canvas, false, perdidas, 0)));
            // Compara el tamaño de la misma cara en los dos detectores, para el registro
            const clara = escalas.length < 10 && intentos < 25 ? vista.find((f) => f.score >= 0.75) : null;
            if (clara) {
              intentos++;
              const otras = await buscaCaras(st, canvas, false, [{ x: clara.cx, y: clara.cy, fw: clara.fw, grow: 1 }], 0);
              const g = otras.find((f) => trackDist(f, { x: clara.cx, y: clara.cy }) < clara.fw * 0.5);
              if (g) escalas.push(g.fw / clara.fw);
            }
            // Si falta alguien a quien se seguía, o no se ve ninguna cara clara, la postura del cuerpo dice dónde está la cabeza
            const falta = tracks.some((k) => k.raw.length >= 3 && k.t < t && t - k.t <= 1.5 && !faces.some((f) => trackDist(f, k) < k.fw * 0.9));
            // Una cara nueva con nota justa puede no serlo: hasta verla varias veces, se sigue mirando la postura
            const caraBuena = faces.some((f) => f.score >= 0.8 || (f.score >= 0.68 && tracks.some((k) => (k.yu || 0) >= 5 && trackDist(f, k) < k.fw * 0.7)));
            pideCuerpo = falta || !caraBuena ? pideCuerpo + 1 : 0;
            if ((pideCuerpo >= 2 || QS.get('postura') === '1') && t >= proxCuerpo) {
              proxCuerpo = t + porCuerpo.cada - 0.01;
              const cabezas = [];
              (await cabezasPorPostura(st, canvas)).forEach((h) => {
                const c = { x: h.x, y: h.y }, d = (v) => trackDist({ cx: h.x, cy: h.y }, v);
                // Si ya se ve su cara, no hace falta
                if (faces.some((f) => trackDist(f, c) < 0.9 * Math.max(f.fw, h.r))) return;
                if (cabezas.some((o) => trackDist(o, c) < 1.1 * Math.max(o.fw, h.r))) return;
                const k = tracks.filter((v) => t - v.t <= 1.5 && d(v) < 1.2 * Math.max(v.fw, h.r)).sort((a, b) => d(a) - d(b))[0];
                // El tamaño, el de su cara si ya se vio. Si no, el que dice la postura, sin encoger de golpe
                const propio = clamp(1.16 * h.r, 0.08, 0.34);
                cabezas.push({ cx: h.x, cy: h.y, fw: !k ? propio : (k.cuerpo === k.raw.length ? clamp(Math.max(k.fw * 0.97, propio), 0.08, 0.34) : k.fw), score: 0.5, cuerpo: true });
              });
              faces = faces.concat(cabezas);
            }
            matchFaces(tracks, faces, canvas, t, minis && minis.lista);
            carasEnVivo(tracks);
          });
          escalas.sort((a, b) => a - b);
          apunta('yunet: repasos del de siempre ' + repasos.n + ', caras que solo vio él ' + repasos.caras);
          apunta('yunet: postura, ' + porCuerpo.n + ' fotogramas, ' + Math.round(porCuerpo.ms / Math.max(1, porCuerpo.n)) + ' ms cada uno, ' + porCuerpo.vistas + ' cabezas');
          apunta('yunet: ' + yu.n + ' fotogramas, ' + Math.round(yu.ms / Math.max(1, yu.n)) + ' ms cada uno, escala ' + (escalas.length ? escalas[escalas.length >> 1].toFixed(2) : '?') + ' con ' + escalas.length);
        } catch (err) {
          if (trackCancelRequested || (err && err.message === '__CANCEL__')) throw err;
          apunta('yunet: falla, ' + String((err && err.message) || err).slice(0, 120));
          tracks.length = 0;
          if (minis) minis.lista.length = 0;
          scanStats = null;
        }
      }
      cierraYunet();
      if (!scanStats) scanStats = await scanVideoFrames(firstTs, duration, paso, 'scanProgress', async (canvas, t) => {
        if (minis) minis.guarda(canvas, t);
        const doFull = idx++ % 2 === 0, fina = doFull && t >= proxFina;
        if (fina) { proxFina = t + cadaFina - 0.01; finas++; }
        let faces = doFull ? await buscaCaras(st, canvas, fina ? (finas % 2 ? 'medio' : 'fina') : true, [], giro) : (measuredSlow && tracks.length > 1 ? await buscaCaras(st, canvas, 'rapido', [], giro) : []);
        if (giro && doFull) faces = mergeFaces(faces.concat(await detectOnBackend(st, canvas, 'rapido', [])));
        const nearList = [];
        tracks.forEach((k) => {
          if (t - k.t > 1.5 || (k.raw.length < 3 && k.missed >= 5) || faces.some((f) => trackDist(f, k) < k.fw * 0.7)) return;
          nearList.push({ x: k.x, y: k.y, fw: k.fw, grow: 1 + k.missed * 0.25 });
        });
        // Quien se acaba de perder puede volver por el mismo sitio: se mira ahí durante 6 s
        if (doFull) tracks.filter((k) => t - k.t > 1.5 && t - k.t <= 6 && k.raw.length >= 4 && !faces.some((f) => trackDist(f, k) < k.fw * 2))
          .sort((a, b) => b.t - a.t).slice(0, 3)
          .forEach((k) => nearList.push({ x: k.x, y: k.y, fw: k.fw, grow: 1, lejos: true }));
        if (nearList.length) faces = mergeFaces(faces.concat(await buscaCaras(st, canvas, false, nearList, giro)));
        matchFaces(tracks, faces, canvas, t, minis && minis.lista);
        carasEnVivo(tracks);
      });
      fase('barrer');
      apunta('cambios de sitio: ' + vigila.n + ' mirados, ' + vigila.no + ' rechazados, ' + Math.round(vigila.ms) + ' ms');
      apunta('buscar: ' + getScanMaxDim() + ' px, ' + finas + ' repasos de caras pequeñas');
    }
    if (!scanStats || scanStats.analyzed === 0) {
      hideProgress();
      setFacesOpen(people.length > 0);
      showStatus(escapeHtml(tr('reviewScanFail')), 'err');
      return;
    }
    setProgress(tr('facesChecking'), 90);
    if (porCuerpo.n) {
      fundeRecorridos(tracks);
      tracks.forEach((k) => { quitaSaltos(k); tallaCabezas(k); });
    }
    const keep = [];
    for (const [i, k] of tracks.entries()) {
      if (trackCancelRequested) throw new Error('__CANCEL__');
      setProgress(tr('facesChecking'), 90 + (5 * i) / tracks.length);
      const brief = !photoModeNow && k.raw.length < 3 && duration >= 1;
      // Lo que ve el detector nuevo necesita indicios claros: que la viera bien varias veces o que el de siempre la confirme
      const yuNota = k.yu ? k.yuSuma / k.yu : 0, muyClara = k.yu >= 8 && yuNota >= 0.72 && k.yuMax >= 0.8;
      let pasa = muyClara || await verifyTrackBackend(st, k, { singleFrame: photoModeNow });
      if (k.yu) {
        const c = k.confirm || 0, porYu = muyClara || (k.yu >= 3 && k.yuMax >= 0.8) || (k.yu >= 5 && yuNota >= 0.66);
        pasa = porYu || c >= 0.4 || (c >= 0.2 && k.yu >= 3 && yuNota >= 0.6) || (c > 0 && k.raw.length - k.yu >= 5);
        if (porYu) {
          k.confirm = Math.max(c, Math.min(1, k.yu / k.raw.length) * yuNota);
          k.nota = Math.max(k.nota || 0, yuNota);
        }
        if (muyClara) k.sure = true;
        else if (!porYu && k.yuMax < 0.7) k.sure = false;
      }
      // Una cabeza que solo se ve por la postura cuenta si sale varias veces
      if (!pasa && k.cuerpo >= 4) {
        pasa = true;
        k.confirm = Math.max(k.confirm || 0, 0.4);
        k.sure = false;
      }
      if (pasa) {
        if (brief && k.confirm < 0.4 && (k.max || 0) < 0.6) continue;
        if (brief) k.sure = false;
        keep.push(k);
      }
      await sleep(0);
    }
    if (!photoModeNow) quitaRepetidas(keep);
    fase('comprobar');
    const fuera = photoModeNow ? [] : tracks.filter((k) => !keep.includes(k)).sort((a, b) => (b.max || 0) - (a.max || 0));
    if (fuera.length) apunta('descartadas ' + fuera.length + ': ' + fuera.slice(0, 15).map((k) => k.raw[0].time.toFixed(1) + 's en ' + Math.round(k.raw[0].x * 100) + ',' + Math.round(k.raw[0].y * 100) + ' nota ' + Math.round((k.max || 0) * 100) + ' comp ' + Math.round((k.confirm || 0) * 100) + (k.yu ? ' yu ' + k.yu + '/' + Math.round(100 * (k.yuMax || 0)) : '')).join(' | '));
    const isNew = (k) => k.raw.filter((q) => faceCoverage({ cx: q.x, cy: q.y, fw: q.size / 1.5 }, q.time) >= FACE_COVER_MIN).length < k.raw.length * 0.7 || (!prevKeep.length && expuestos(k).length > 0);
    const prevKeep = people.filter((p) => personCoverState(p) !== 'none');
    const prevKeepSet = new Set(prevKeep);
    people.filter((p) => !prevKeepSet.has(p)).forEach((p) => p.tracks.forEach((k) => k.shots.forEach((s) => { if (s.c) { s.c.width = 0; s.c.height = 0; } })));
    let nuevas;
    if (prevKeep.length) {
      nuevas = groupPeople(keep.filter(isNew));
      people = prevKeep.concat(nuevas);
    } else {
      nuevas = groupPeople(keep);
      people = nuevas;
      enlazaCapas();
    }
    if (minis && nuevas.length) {
      setProgress(tr('facesChecking'), 95);
      await sigueCabezas(nuevas, minis.lista);
      nuevas = juntaPersonas(nuevas);
    }
    fase('seguir');
    if (!photoModeNow) nuevas.forEach(unePistas);
    scanState = 'done';
    apunta('caras: ' + people.length + ', ' + perfMetrics.detectFrames + ' analisis, ' + (perfMetrics.detectFrames ? (perfMetrics.detectMsTotal / perfMetrics.detectFrames).toFixed(0) : '?') + ' ms cada uno, ' + (perfMetrics.facesWorkerUsed ? 'worker' : 'pagina') + ', ' + getCachedMpDelegate());
    hideProgress();
    apunta('tiempos: ' + fases.join(', ') + '; ' + perfMetrics.detecciones + ' detecciones');
    if (opts.autoCoverSure && people.length) {
      coverPeople(people.slice(), true);
      if (debajo && debajo.length) apunta('debajo de otra máscara: ' + debajo.length);
    }
    people.forEach((p, i) => p.tracks.forEach((k) => {
      const l = layers.find((v) => v.id === k.capa) || layers.find((v) => v.person === p.id && !v.off);
      const tIni = k.desde !== undefined ? k.desde : (l ? l.start : null);
      const tFin = k.hasta !== undefined ? k.hasta : (l ? l.end : null);
      const covTxt = (tIni !== null && tFin !== null) ? (tIni.toFixed(2) + '-' + tFin.toFixed(2) + 's') : 'sin-capa';
      const tam = l ? (l.keyframes.length ? l.keyframes : [l.pos]).map((q) => q.size) : [];
      const tamTxt = tam.length ? ', tam ' + Math.round(Math.min(...tam) * 100) + '-' + Math.round(Math.max(...tam) * 100) + '%' : '';
      apunta('cara ' + (i + 1) + ': ' + (p.sure ? 'segura' : 'dudosa') +
        ', vista ' + k.raw[0].time.toFixed(2) + '-' + k.t.toFixed(2) + 's' +
        ', ' + k.raw.length + ' pts' +
        ', comp ' + Math.round((k.confirm || 0) * 100) + '%' +
        ', nota ' + Math.round((k.nota || 0) * 100) + '%' +
        (k.yu ? ', yu ' + k.yu + ' media ' + Math.round((100 * k.yuSuma) / k.yu) + ' max ' + Math.round(100 * (k.yuMax || 0)) : '') +
        (k.cuerpo ? ', cuerpo ' + k.cuerpo : '') +
        ', tapada ' + covTxt + tamTxt +
        ', finAntes ' + (k.finAntes || '-') + (k.parAntes != null ? ' (' + k.parAntes.toFixed(2) + ')' : '') +
        ', finDespues ' + (k.finDespues || '-') + (k.parDespues != null ? ' (' + k.parDespues.toFixed(2) + ')' : ''));
    }));
    apunta('caras a la vista tras tapar: ' + people.map((p) => p.tracks.reduce((n, k) => n + expuestos(k).length, 0)).join(', '));
    if (uiMode === 'pro') setFacesOpen(people.length > 0);
    else renderPeople();
    if (people.some((p) => !p.sure)) {
      if (faceDoubtBox) faceDoubtBox.open = true;
      if (simpleDoubtBox) simpleDoubtBox.open = true;
    }
    resetSimpleScrollTop();
    const incomplete = scanStats.total > 0 && (scanStats.missed / scanStats.total) > 0.05;
    if (!people.length) {
      if (incomplete) showStatus(escapeHtml(tr('reviewIncomplete', { analyzed: scanStats.analyzed, total: scanStats.total })), 'err');
      else showStatus(tr(keep.length ? 'coverAllNone' : 'facesNone'));
    } else if (incomplete) {
      showStatus(escapeHtml(tr('reviewIncomplete', { analyzed: scanStats.analyzed, total: scanStats.total })), 'err');
    }
    } finally {
      cierraYunet();
      if (minis) { miniVideo = scanState === 'done' ? minis.lista.slice() : null; minis.cierra(); }
    }
  });
  if (scanState === 'busy') scanState = 'idle';
  renderSimpleUI();
}

async function autoScan() {
  const d = pendingDraft, m = d && d.videoMeta;
  if (!isPhotoMode() && m && m.width === dispW && m.height === dispH && Math.abs(m.duration - duration) < 0.05) {
    const n = d.layers.length;
    const c = await showChoiceDialog(tr('draftFoundText', { n: n, layersWord: layersWordForCount(n) }), 'draftDiscardBtn', 'draftRestoreBtn');
    if (c === 'ok') { draftRestoreBtn.click(); return; }
    if (c === 'alt') clearAutoDraft();
  }
  hideDraftBanner();
  findPeople({ autoCoverSure: true });
}

let faceKind = 'blur';
let faceEmoji = '😎';
function dropLayer(l) {
  layers = layers.filter((x) => x !== l);
  if (l.el) l.el.remove();
  if (l.type === 'image') releaseMedia(l.media);
}
function setLayerKind(l, kind) {
  const toEmoji = kind === 'emoji';
  if (toEmoji !== (l.type === 'emoji')) {
    const f = toEmoji ? 1.35 : 1 / 1.35;
    l.pos.size = clamp(l.pos.size * f, 0.03, 1.2);
    l.keyframes.forEach((k) => { k.size = clamp(k.size * f, 0.03, 1.2); });
    l.type = toEmoji ? 'emoji' : 'censor';
    l.el.classList.toggle('type-censor', !toEmoji);
    if (toEmoji) { l.emoji = faceEmoji; updateLayerGraphic(l); }
    else { l.media = null; l.img.removeAttribute('src'); }
  }
  if (!toEmoji) l.censorMode = kind;
}
// En los huecos junta los recorridos de la misma persona
function unePistas(p) {
  const ks = p.tracks.slice().sort((a, b) => a.raw[0].time - b.raw[0].time);
  const ult = (k) => k.raw[k.raw.length - 1];
  const atras = ks.map((k) => (k.antes || []).concat(k.raw[0]));
  const adelante = ks.map((k) => [ult(k)].concat(k.despues || []));
  const mezcla = (a, b, r, g) => ({ x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r, size: (a.size + (b.size - a.size) * r) * g });
  const en = (l, t) => {
    if (t < l[0].time - 0.001 || t > l[l.length - 1].time + 0.001) return null;
    let i = 0;
    while (i < l.length - 2 && l[i + 1].time < t) i++;
    const a = l[i], b = l[i + 1] || a;
    return mezcla(a, b, b.time > a.time ? clamp((t - a.time) / (b.time - a.time), 0, 1) : 0, 1);
  };
  const punto = (t, m) => ({ time: +t.toFixed(3), x: m.x, y: m.y, size: clamp(m.size, 0.03, 1.2), rot: 0 });
  const simple = (l) => (l.length > 2 ? buildFaceKeyframes(l, []) : l);
  for (let n = 0; n + 1 < ks.length; n++) {
    const A = ks[n], B = ks[n + 1], t0 = ult(A).time, t1 = B.raw[0].time, medio = (t0 + t1) / 2;
    // Dos tramos que se pisan ya se tapan cada uno por su lado
    if (t1 <= t0 + 0.05) continue;
    // Cada recorrido se comprueba donde sí se vio la cara, a los dos lados del hueco
    const pasa = (l, t, q) => {
      const m = en(l, t);
      return !m ? 0 : Math.hypot(m.x - q.x, ((m.y - q.y) * dispH) / dispW / 1.3) <= 0.6 * Math.max(m.size, q.size) ? 1 : -1;
    };
    const rutas = adelante.slice(0, n + 1).map((l) => ({ l: l, de: l[0].time }))
      .concat(atras.slice(n + 1).map((l) => ({ l: l, de: l[l.length - 1].time })));
    rutas.forEach((r) => {
      const a = pasa(r.l, t0, ult(A)), b = pasa(r.l, t1, B.raw[0]);
      r.bien = a > 0 && b > 0;
      r.mal = a < 0 || b < 0;
      // Un recorrido fiable se corrige para que pase justo por donde se vio la cara
      if (r.bien) {
        const p = en(r.l, t0), q = en(r.l, t1);
        r.o0 = { x: ult(A).x - p.x, y: ult(A).y - p.y };
        r.o1 = { x: B.raw[0].x - q.x, y: B.raw[0].y - q.y };
      }
    });
    const fiables = rutas.filter((r) => r.bien).length;
    const puente = A.puente && Math.abs(A.puente.time - t1) < 0.01;
    if (!fiables && !puente && t1 - t0 > 2.6) {
      // Nadie sabe dónde está la cabeza: se tapa 1 s a cada lado y en medio no hay capa
      A.despues = simple(adelante[n].slice(1).filter((q) => q.time <= t0 + 1));
      B.antes = simple(atras[n + 1].slice(0, -1).filter((q) => q.time >= t1 - 1));
      A.finDespues = B.finAntes = 'perdida';
      apunta('hueco ' + t0.toFixed(2) + '-' + t1.toFixed(2) + 's: ' + fiables + ' de ' + rutas.length + ' recorridos fiables, sin capa');
      continue;
    }
    const mediana = (l) => l.map((q) => q.size).sort((a, b) => a - b)[l.length >> 1];
    const sA = mediana(A.raw.slice(-5)), sB = mediana(B.raw.slice(0, 5));
    const pasos = Math.max(2, Math.ceil((t1 - t0) / 0.1)), pts = [];
    for (let i = 0; i <= pasos; i++) {
      const t = t0 + ((t1 - t0) * i) / pasos;
      // Manda el recorrido fiable y, si no, el que viene de más cerca. El que se fue a otro sitio solo vale en su mitad
      const c = rutas.filter((r) => !r.mal || Math.abs(t - r.de) <= (t1 - t0) / 2 + 0.01)
        .map((r) => ({ m: en(r.l, t), bien: r.bien, lejos: Math.abs(t - r.de), r: r })).filter((q) => q.m)
        .sort((a, b) => b.bien - a.bien || a.lejos - b.lejos);
      // El tamaño va del último visto al siguiente. El seguidor no lo cambia
      const u = i / pasos, r = c.length ? c[0].r : null;
      const m = r ? {
        x: clamp(c[0].m.x + (r.bien ? r.o0.x + (r.o1.x - r.o0.x) * u : 0), 0, 1),
        y: clamp(c[0].m.y + (r.bien ? r.o0.y + (r.o1.y - r.o0.y) * u : 0), 0, 1),
        size: 1.15 * (sA + (sB - sA) * u)
      } : null;
      pts.push(!fiables && puente && i > 0 && i < pasos ? null : m && punto(t, m));
    }
    let ia = 0, ib = pasos;
    while (ia < pasos && pts[ia + 1]) ia++;
    while (ib > 0 && pts[ib - 1]) ib--;
    let usadoPuente = false;
    if (ia < ib && puente) {
      for (let i = ia + 1; i < ib; i++) pts[i] = punto(t0 + ((t1 - t0) * i) / pasos, mezcla(pts[ia], pts[ib], (i - ia) / (ib - ia), 1.15));
      ia = pasos;
      usadoPuente = true;
    }
    const lleno = ia >= ib;
    const corte = lleno ? medio : (pts[ib].time - pts[ia].time <= 0.6 ? (pts[ia].time + pts[ib].time) / 2 : null);
    // En el relevo las dos capas comparten los mismos dos puntos: mientras coinciden, están en el mismo sitio
    const lista = creceConPrisa(pts.filter(Boolean)), r0 = corte - 0.02, r1 = corte + 0.02;
    const rel = corte === null ? [] : [punto(r0, en(lista, r0)), punto(r1, en(lista, r1))];
    const deA = lleno ? pts.slice(1) : pts.slice(1, ia + 1), deB = lleno ? pts.slice(0, -1) : pts.slice(ib, -1);
    A.despues = simple(corte === null ? deA : deA.filter((q) => q.time < r0 - 0.01)).concat(rel);
    B.antes = rel.concat(simple(corte === null ? deB : deB.filter((q) => q.time > r1 + 0.01)));
    if (corte !== null) {
      A.hasta = rel[1].time;
      B.desde = rel[0].time;
      A.finDespues = B.finAntes = 'relevo';
      if (!fiables && !puente) A.dudaFin = B.dudaIni = true;
    }
    const accion = usadoPuente ? 'puente' : (fiables ? 'sigue' : (corte !== null ? 'relevo' : 'sin capa'));
    apunta('hueco ' + t0.toFixed(2) + '-' + t1.toFixed(2) + 's: ' + fiables + ' de ' + rutas.length + ' recorridos fiables, ' + accion);
  }
}
function coverPeople(list, on, rehacer) {
  if (exporting) return;
  if (toqueEnCaja && !on && list.length === 1) return;
  list.forEach((p) => {
    if (on) p.aceptada = false;
    if (on && personCoverState(p) === 'full') return;
    if (!on) {
      layers.filter((l) => l.person === p.id).forEach(dropLayer);
      if (!p.sure && list.length === 1) p.aceptada = true;
      if (p.manual && list.length === 1) people = people.filter((v) => v !== p);
      return;
    }
    p.tracks.forEach((k) => {
      if (trackIsCovered(k, p.id) && !(rehacer && expuestos(k).length)) return;
      // Una cara dudosa que ya queda tapada por la máscara de otra no necesita la suya
      if (!p.sure && !rehacer && !isPhotoMode() && !layers.some((l) => l.person === p.id) &&
        k.raw.every((q) => faceCoverage({ cx: q.x, cy: q.y + ((q.size / 1.5) * 0.1 * dispW) / dispH, fw: q.size / 1.5 }, q.time) >= FACE_COVER_MIN)) {
        k.suelta = true;
        return;
      }
      const t0 = k.raw[0].time, t1 = k.t;
      const dentro = (l) => { const fin = Math.min(l.end, t1 + 0.3); return Math.min(fin, t1) - Math.max(l.start, t0) > (fin - l.start) / 2; };
      const quita = layers.filter((l) => l.person === p.id && ((l.off && l.end >= t0 && l.start <= t1) || (rehacer && (l.id === k.capa || dentro(l)))));
      const previa = quita.find((l) => !l.off && l.type === 'censor');
      quita.forEach(dropLayer);
      const l = createLayer('censor', { size: k.kfs[0].size, censorAspect: 1.3, skipHistory: true, noSelect: true });
      if (isPhotoMode()) {
        l.start = 0;
        l.end = 1;
        l.untouchedEnd = true;
      } else {
        l.start = +Math.max(0, t0 - 0.3).toFixed(3);
        l.end = +Math.min(duration, t1 + 0.3).toFixed(3);
        l.untouchedEnd = false;
      }
      l.keyframes = k.kfs.map((q) => ({ time: q.time, x: q.x, y: q.y, size: q.size, rot: 0 }));
      l.lostRanges = (k.huecos || k.lost).length ? (k.huecos || k.lost).map((r) => r.slice()) : null;
      if (!isPhotoMode()) {
        const copia = (q) => ({ time: q.time, x: q.x, y: q.y, size: q.size, rot: 0 });
        if (k.antes && k.antes.length) {
          l.keyframes = k.antes.map(copia).concat(l.keyframes);
          l.start = k.camAntes ? k.antes[0].time : +Math.max(0, k.antes[0].time - 0.3).toFixed(3);
        }
        if (k.despues && k.despues.length) {
          l.keyframes = l.keyframes.concat(k.despues.map(copia));
          l.end = k.camDespues ? k.despues[k.despues.length - 1].time : +Math.min(duration, k.despues[k.despues.length - 1].time + 0.3).toFixed(3);
        }
      }
      if (k.desde !== undefined) l.start = k.desde;
      if (k.hasta !== undefined) l.end = k.hasta;
      if (k.puente && k.hasta === undefined && !isPhotoMode()) {
        const u = l.keyframes[l.keyframes.length - 1], v = k.puente;
        if (u && u.time < v.time - 0.05) {
          [0.25, 0.75].forEach((r) => l.keyframes.push({ time: +(u.time + (v.time - u.time) * r).toFixed(3), x: u.x + (v.x - u.x) * r, y: u.y + (v.y - u.y) * r, size: clamp((u.size + (v.size - u.size) * r) * 1.25, 0.03, 1.2), rot: 0 }));
          l.keyframes.push({ time: v.time, x: v.x, y: v.y, size: v.size, rot: 0 });
          l.end = +Math.min(duration, v.time).toFixed(3);
          l.lostRanges = (l.lostRanges || []).concat([[u.time, v.time]]);
        }
      }
      if (!p.manual) {
        l.pos.size = conMargen(l.pos.size);
        l.keyframes.forEach((q) => { q.size = conMargen(q.size); });
      }
      const enBorde = (q) => q && (q.x - q.size * 0.6 <= 0.02 || q.x + q.size * 0.6 >= 0.98 || q.y - q.size * 0.78 <= 0.02 || q.y + q.size * 0.78 >= 0.98);
      if (!isPhotoMode() && p.sure && l.end - l.start > 0.35) {
        if (k.dudaFin || (!k.puente && (k.finDespues === 'perdida' || k.finDespues === 'vuelta') && !enBorde(l.keyframes[l.keyframes.length - 1]))) {
          l.lostRanges = (l.lostRanges || []).concat([[+(l.end - 0.3).toFixed(3), l.end]]);
        }
        if (k.dudaIni || ((k.finAntes === 'perdida' || k.finAntes === 'vuelta') && !enBorde(l.keyframes[0]))) {
          l.lostRanges = (l.lostRanges || []).concat([[l.start, +(l.start + 0.3).toFixed(3)]]);
        }
      }
      k.capa = l.id;
      l.person = p.id;
      setLayerKind(l, faceKind);
      if (previa && l.type === 'censor') ['censorMode', 'censorShape', 'censorStrength'].forEach((c) => { l[c] = previa[c]; });
    });
  });
  if (activeLayerId !== null && !layers.some((l) => l.id === activeLayerId)) selectLayer(null);
  syncPositionsFromTime();
  repaintPreview(true);
  renderTimeline();
  renderVisRanges();
  renderPeople();
  pushHistory();
}

function faceTile(p, idx) {
  const st = personCoverState(p);
  const on = st === 'full';
  const part = st === 'partial';
  const col = getPersonColor(p, idx);
  const stateTxt = tr(on ? 'simpleFaceHidden' : (part ? 'simpleFacePartial' : 'simpleFaceShown'));
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'simple-face-card face-tile' + (on ? ' is-covered is-on' : (part ? ' is-partial' : ' is-uncovered'));
  b.style.setProperty('--person-color', col);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.setAttribute('aria-label', stateTxt + ' — ' + tr(on ? 'faceUncover' : 'faceCover'));
  const thumb = document.createElement('span');
  thumb.className = 'simple-face-thumb';
  const best = p.tracks.map((k) => k.shots[0]).sort((x, y) => y.q - x.q)[0];
  const c = makeCanvas(96, 96);
  if (best && best.c) c.getContext('2d').drawImage(best.c, 46, 46, 164, 164, 0, 0, 96, 96);
  thumb.appendChild(c);
  const badge = document.createElement('span');
  badge.className = 'simple-face-badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = on ? '✓' : (part ? '½' : '○');
  thumb.appendChild(badge);
  const lbl = document.createElement('span');
  lbl.className = 'simple-face-state';
  lbl.textContent = stateTxt;
  b.appendChild(thumb);
  b.appendChild(lbl);
  b.onclick = () => coverPeople([p], !isCovered(p), true);
  return b;
}

function getPersonColor(p, idx) {
  const i = p && typeof p.colorIdx === 'number' ? p.colorIdx : (idx || 0);
  return PERSON_COLORS[((i % PERSON_COLORS.length) + PERSON_COLORS.length) % PERSON_COLORS.length];
}
function getUiModePref() {
  try {
    const v = localStorage.getItem(UI_MODE_KEY);
    if (v === 'simple' || v === 'pro') return v;
  } catch (e) {}
  return 'simple';
}
function getStartModePref() {
  try {
    const v = localStorage.getItem(START_MODE_KEY);
    if (v === 'simple' || v === 'pro' || v === 'last') return v;
  } catch (e) {}
  return 'simple';
}
function resolveInitialUiMode() {
  const pref = getStartModePref();
  if (pref === 'pro') return 'pro';
  if (pref === 'last') return getUiModePref();
  return 'simple';
}
function applyStartModePref(val) {
  let mode = val;
  if (mode === 'simple' || mode === 'pro' || mode === 'last') {
    try { localStorage.setItem(START_MODE_KEY, mode); } catch (e) {}
  } else {
    mode = getStartModePref();
  }
  if (startModeSeg) {
    startModeSeg.querySelectorAll('button[data-start-mode-val]').forEach((btn) => {
      const on = btn.dataset.startModeVal === mode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  if (val) {
    const key = mode === 'pro' ? 'modePro' : (mode === 'last' ? 'startModeLast' : 'modeSimple');
    announceSR(tr('startModeLabel') + ': ' + tr(key));
  }
}
if (startModeSeg) {
  startModeSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-start-mode-val]');
    if (!btn) return;
    applyStartModePref(btn.dataset.startModeVal);
  });
}
function syncModeToggleUI() {
  if (!modeToggleBtn) return;
  const isPro = uiMode === 'pro';
  const shortKey = isPro ? 'modeSimple' : 'modePro';
  const fullKey = isPro ? 'modeGoSimple' : 'modeGoPro';
  modeToggleBtn.dataset.mode = uiMode;
  modeToggleBtn.setAttribute('data-i18n-title', fullKey);
  modeToggleBtn.title = tr(fullKey);
  if (modeToggleLabel) {
    modeToggleLabel.setAttribute('data-i18n', shortKey);
    modeToggleLabel.textContent = tr(shortKey);
  }
  if (modeToggleFullLabel) {
    modeToggleFullLabel.setAttribute('data-i18n', fullKey);
    modeToggleFullLabel.textContent = tr(fullKey);
  }
  const ems = document.getElementById('emptyModeSimpleBtn');
  const emp = document.getElementById('emptyModeProBtn');
  if (ems) ems.setAttribute('aria-pressed', uiMode === 'simple' ? 'true' : 'false');
  if (emp) emp.setAttribute('aria-pressed', uiMode === 'pro' ? 'true' : 'false');
  syncTopbarLayout();
}
function syncSimplePlayUI() {
  if (simplePlayBtn) simplePlayBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
}
function resetSimpleFilmstrip() {
  filmstripFilled = new Array(FILMSTRIP_SLOTS).fill(false);
  if (filmstripCtx && simpleFilmstripCanvas) {
    filmstripCtx.fillStyle = '#0f172a';
    filmstripCtx.fillRect(0, 0, simpleFilmstripCanvas.width, simpleFilmstripCanvas.height);
  }
}
function paintSimpleFilmstripSlot(slotIdx, src) {
  if (!filmstripCtx || !simpleFilmstripCanvas || !src) return;
  const sw = src.width || src.videoWidth || 0;
  const sh = src.height || src.videoHeight || 0;
  if (!sw || !sh) return;
  const cw = simpleFilmstripCanvas.width;
  const ch = simpleFilmstripCanvas.height;
  const tw = cw / FILMSTRIP_SLOTS;
  const dx = slotIdx * tw;
  const srcRatio = sw / sh;
  const dstRatio = tw / ch;
  let sx = 0, sy = 0, sW = sw, sH = sh;
  if (srcRatio > dstRatio) {
    sW = sh * dstRatio;
    sx = (sw - sW) / 2;
  } else {
    sH = sw / dstRatio;
    sy = (sh - sH) / 2;
  }
  try {
    filmstripCtx.drawImage(src, sx, sy, sW, sH, dx, 0, tw + 0.5, ch);
  } catch (e) {}
}
let prevSimpleLoaded = false;
function renderSimpleUI() {
  if (simpleEmptyCard) simpleEmptyCard.classList.toggle('hidden', videoLoaded);
  if (simpleEditorCard) simpleEditorCard.classList.toggle('hidden', !videoLoaded);
  const justLoaded = videoLoaded && !prevSimpleLoaded;
  prevSimpleLoaded = videoLoaded;
  syncModeToggleUI();
  syncHelpVisibility();
  syncSimplePlayUI();
  if (!videoLoaded) return;
  const sure = people.filter((p) => p.sure);
  const doubt = people.filter((p) => !p.sure);
  if (simpleFaceGrid) simpleFaceGrid.replaceChildren(...sure.map((p, i) => faceTile(p, i)));
  const simpleTapHintEl = $('simpleTapHint');
  if (simpleTapHintEl) {
    const clave = isPhotoMode() ? 'simpleTapHint' : 'simpleTapHintVideo';
    simpleTapHintEl.classList.toggle('hidden', !videoLoaded || scanState === 'busy');
    simpleTapHintEl.setAttribute('data-i18n', clave);
    simpleTapHintEl.textContent = tr(clave);
  }
  if (simpleDoubtGrid) simpleDoubtGrid.replaceChildren(...doubt.map((p, i) => faceTile(p, sure.length + i)));
  if (simpleDoubtBox) simpleDoubtBox.classList.toggle('hidden', !doubt.length);
  if (simpleDoubtTitle) simpleDoubtTitle.textContent = tr('facesDoubt', { n: doubt.length });
  if (simpleNoFaces) simpleNoFaces.classList.toggle('hidden', people.length > 0 || scanState === 'busy');
  if (justLoaded) resetSimpleScrollTop();
  else requestAnimationFrame(syncSimpleScrollCues);
  if (simpleNoFacesText) {
    const key = isPhotoMode() ? 'simpleNoFacesPhotoHint' : 'simpleNoFacesHint';
    simpleNoFacesText.setAttribute('data-i18n', key);
    simpleNoFacesText.textContent = tr(key);
    simpleNoFacesText.classList.toggle('hidden', scanState !== 'done' || layers.some((l) => l.type !== 'voice'));
  }
  if (simpleToggleAllBtn) {
    const anyCovered = people.some((p) => personCoverState(p) !== 'none');
    simpleToggleAllBtn.textContent = tr(anyCovered ? 'simpleShowAll' : 'simpleHideAll');
    simpleToggleAllBtn.disabled = loading || exporting || tracking || !people.length;
  }
  syncFaceKindSeg();
}
function applyUiMode(mode, notify) {
  demoSobreLaImagen(false);
  demoCapasSobreLaFoto(false);
  const next = mode === 'pro' ? 'pro' : 'simple';
  const prev = uiMode;
  uiMode = next;
  try { localStorage.setItem(UI_MODE_KEY, next); } catch (e) {}
  if (appShell) appShell.classList.toggle('mode-simple', next === 'simple');
  if (next === 'simple') {
    if (panelMax) setPanelMax(false);
    resetStageZoom();
    if (activeLayerId !== null) selectLayer(null);
    if (openPane === 'faces') setFacesOpen(false);
  }
  syncModeToggleUI();
  renderSimpleUI();
  renderFaceBoxes();
  renderLayerList();
  requestAnimationFrame(() => {
    applyStageTransform();
    renderOverlays();
    if (next === 'pro') {
      buildRuler();
      renderTimeline();
      const ss = document.querySelector('.side-scroll');
      if (ss) ss.scrollTop = 0;
    } else {
      resetSimpleScrollTop();
    }
    situaAvisos();
    syncSimpleScrollCues();
  });
  if (notify && prev !== next) {
    showModeToast(next);
  }
  if (notify && prev === 'simple' && next === 'pro' && layers.length > 0) {
    showStatus(escapeHtml(tr('simpleToProKept')), 'ok');
    announceSR(tr('simpleToProKept'));
  }
}
let modeToastTimer = null;
function showModeToast(mode) {
  const el = document.getElementById('modeToast');
  if (!el) return;
  if (modeToastTimer) { clearTimeout(modeToastTimer); modeToastTimer = null; }
  el.textContent = tr(mode === 'simple' ? 'modeSimpleMsg' : 'modeProMsg');
  situaAvisos();
  el.classList.remove('hidden');
  modeToastTimer = setTimeout(() => {
    el.classList.add('hidden');
    modeToastTimer = null;
  }, 3000);
}
{
  const ems = document.getElementById('emptyModeSimpleBtn');
  const emp = document.getElementById('emptyModeProBtn');
  if (ems) ems.onclick = () => { if (!exporting && !tracking && uiMode !== 'simple') applyUiMode('simple', true); };
  if (emp) emp.onclick = () => { if (!exporting && !tracking && uiMode !== 'pro') applyUiMode('pro', true); };
}
if (modeToggleBtn) modeToggleBtn.onclick = () => { if (!exporting && !tracking) applyUiMode(uiMode === 'simple' ? 'pro' : 'simple', true); };
if (simpleEmptyProBtn) simpleEmptyProBtn.onclick = () => applyUiMode('pro', true);
if (simpleToProBtn) simpleToProBtn.onclick = () => applyUiMode('pro', true);
if (simpleFooterTourBtn) simpleFooterTourBtn.onclick = () => startTour(0);
if (simpleFooterLegalBtn) simpleFooterLegalBtn.onclick = openLegalModal;
if (simplePlayBtn) simplePlayBtn.onclick = () => { if (playing) pause(); else play(); };
if (simpleMuteBtn) simpleMuteBtn.onclick = () => { muted = !muted; updateMuteUI(); };
if (simpleScanBtn) simpleScanBtn.onclick = () => findPeople({ autoCoverSure: true });
if (simpleRescanBtn) simpleRescanBtn.onclick = () => findPeople({ autoCoverSure: true });
if (simpleToggleAllBtn) {
  simpleToggleAllBtn.onclick = () => {
    const anyCovered = people.some((p) => personCoverState(p) !== 'none');
    coverPeople(people.slice(), !anyCovered);
  };
}
// En ordenador, el selector de archivos solo enseña lo que la web sabe abrir. En el móvil sigue igual, para no perder la galería
{
  const COMPATIBLES = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,video/mp4,video/quicktime,video/webm,video/x-matroska,video/mp2t,.mp4,.m4v,.mov,.mkv,.webm,.ts';
  const ua = navigator.userAgent, movil = /Android|iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
  const safariMac = /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  if (!movil) videoInput.accept = COMPATIBLES + (safariMac ? ',image/heic,image/heif,.heic,.heif' : '');
}
// En pantallas anchas, la versión, la ayuda y el café van en la barra de arriba, donde sobra sitio
{
  const pantallaAncha = window.matchMedia('(min-width: 960px) and (min-height: 561px)'), fila = $('proHelpVerRow'), medio = document.querySelector('.topbar-mid');
  if (fila && medio) {
    const sitio = document.createComment('pie de Avanzado');
    fila.before(sitio);
    const coloca = () => {
      if (pantallaAncha.matches) medio.after(fila); else sitio.after(fila);
      requestAnimationFrame(() => {
        if (typeof syncFooterRowFit === 'function') syncFooterRowFit();
        if (typeof syncTopbarLang === 'function') syncTopbarLang();
      });
    };
    coloca();
    pantallaAncha.addEventListener('change', coloca);
  }
}
// Alto real de la barra de arriba (y aviso de borrador si está abierto), para que en ordenador todo quepa justo en la pantalla
{
  const barra = document.querySelector('.topbar'), borrador = $('draftBanner');
  const mideBarra = () => {
    const extra = borrador && !borrador.classList.contains('hidden') ? borrador.offsetHeight : 0;
    document.documentElement.style.setProperty('--barra', (barra.offsetHeight + extra) + 'px');
    if (topbarReady) requestAnimationFrame(syncTopbarLang);
  };
  mideBarra();
  if (window.ResizeObserver) {
    const roBarra = new ResizeObserver(mideBarra);
    roBarra.observe(barra);
    if (borrador) roBarra.observe(borrador);
  }
  if (borrador && window.MutationObserver) {
    new MutationObserver(mideBarra).observe(borrador, { attributes: true, attributeFilter: ['class'] });
  }
}
// Cuándo se tocó por última vez un botón de tamaño, para no contar el mismo toque dos veces
var dedoPaso = 0;
// En Sencillo, dos botones para ir de 0,1 en 0,1 s, a la derecha del play. El sonido va a la derecha de la tira, con la hora debajo
{
  const tira = $('simpleFilmstripTrack'), sonido = $('simpleMuteBtn'), hora = $('simpleTimeText');
  if (tira && sonido && hora) {
    const lado = document.createElement('div'), grupo = document.createElement('div');
    lado.className = 'simple-lado';
    grupo.className = 'simple-pasos';
    tira.before(grupo);
    tira.after(lado);
    lado.append(sonido, hora);
    [['b01', -0.1], ['f01', 0.1]].forEach(([id, d]) => {
      const b = $(id).cloneNode(true);
      b.removeAttribute('id');
      b.disabled = false;
      bindRepeatNudge(b, () => {
        if (!videoLoaded || isPhotoMode() || loading || exporting || tracking) return;
        if (playing) pause();
        seekTo(clamp(+(curTime + d).toFixed(3), 0, duration));
      });
      grupo.appendChild(b);
    });
  }
}
// La pista de tocar la cara, en una sola línea. Si en un idioma no cabe, la letra baja un poco, y si aun así no cabe, pasa a dos
{
  const pista = $('simpleTapHint');
  const ajusta = () => {
    pista.style.fontSize = pista.style.whiteSpace = '';
    if (!pista.clientWidth) return;
    const base = parseFloat(getComputedStyle(pista).fontSize);
    let t = base;
    while (pista.scrollWidth > pista.clientWidth + 1 && t > base * 0.84) {
      t -= 0.25;
      pista.style.fontSize = t + 'px';
    }
    if (pista.scrollWidth > pista.clientWidth + 1) {
      pista.style.fontSize = '';
      pista.style.whiteSpace = 'normal';
    }
  };
  if (pista) {
    new MutationObserver(ajusta).observe(pista, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', ajusta);
  }
}
// La detección puede fallar: se recuerda justo cuando se va a compartir
{
  const p = document.createElement('p');
  p.className = 'result-hint';
  p.setAttribute('data-i18n', 'resultReview');
  p.textContent = tr('resultReview');
  resultInfo.insertAdjacentElement('afterend', p);
}
// Si la web se ha actualizado desde la última visita, lo dice abajo, en pequeño
{
  let vista = '';
  try { vista = localStorage.getItem('anonify_version_vista') || ''; localStorage.setItem('anonify_version_vista', APP_VER); } catch (e) {}
  const avisa = () => {
    if (videoLoaded || loading || exporting || tracking) return;
    if (activeModalEl || tourActive || statusMsg.getBoundingClientRect().height > 2) { setTimeout(avisa, 1000); return; }
    showStatus(escapeHtml(tr('updNone')) + ' (' + APP_VER + ')', 'ok');
  };
  if (USADA_ANTES && vista !== APP_VER) window.addEventListener('load', () => setTimeout(avisa, 1200));
}
// En Sencillo, Exportar va antes que la versión, la ayuda y el café, y se queda pegado abajo al deslizar
{
  const cuerpo = $('simpleScrollBody'), barra = document.querySelector('.simple-export-bar'), pie = cuerpo && cuerpo.querySelector('.simple-loaded-footer');
  if (barra && pie) pie.before(barra);
}
// En ordenador, Sencillo deja fijos arriba el vídeo y los estilos, abajo las acciones y Exportar, y solo deslizan las caras
{
  const escritorioSimple = window.matchMedia('(min-width: 960px) and (min-height: 561px)');
  const card = $('simpleEditorCard'), cuerpo = $('simpleScrollBody');
  const scrub = cuerpo && cuerpo.querySelector('.simple-scrub-row');
  const estilo = cuerpo && cuerpo.querySelector('.simple-style-row');
  const acciones = cuerpo && cuerpo.querySelector('.simple-actions-row');
  const barra = cuerpo && cuerpo.querySelector('.simple-export-bar');
  if (card && cuerpo && scrub && estilo && acciones && barra) {
    const head = document.createElement('div'), foot = document.createElement('div');
    head.className = 'simple-desk-head';
    foot.className = 'simple-desk-foot';
    const sScrub = document.createComment('scrub'), sEstilo = document.createComment('estilo');
    const sAcciones = document.createComment('acciones'), sBarra = document.createComment('exportar');
    scrub.before(sScrub);
    estilo.before(sEstilo);
    acciones.before(sAcciones);
    barra.before(sBarra);
    const colocaSimple = () => {
      if (escritorioSimple.matches) {
        if (!head.parentNode) cuerpo.before(head);
        if (!foot.parentNode) cuerpo.after(foot);
        head.append(scrub, estilo);
        foot.append(acciones, barra);
      } else {
        sScrub.after(scrub);
        sEstilo.after(estilo);
        sAcciones.after(acciones);
        sBarra.after(barra);
        head.remove();
        foot.remove();
      }
      requestAnimationFrame(() => { if (typeof syncSimpleScrollCues === 'function') syncSimpleScrollCues(); });
    };
    colocaSimple();
    escritorioSimple.addEventListener('change', colocaSimple);
  }
}
if (simpleExportBtn) simpleExportBtn.onclick = () => { if (!renderBtn.disabled) renderBtn.click(); };
if (simpleFilmstripTrack) {
  let fsScrub = false;
  const scrubFs = (clientX) => {
    if (!duration) return;
    const rect = simpleFilmstripTrack.getBoundingClientRect();
    if (!rect.width) return;
    seekTo(clamp((clientX - rect.left) / rect.width, 0, 1) * duration);
  };
  simpleFilmstripTrack.addEventListener('pointerdown', (e) => {
    if (!videoLoaded || !duration || exporting || tracking) return;
    e.preventDefault();
    fsScrub = true;
    activeScrubbing = true;
    try { simpleFilmstripTrack.setPointerCapture(e.pointerId); } catch (err) {}
    scrubFs(e.clientX);
  });
  simpleFilmstripTrack.addEventListener('pointermove', (e) => {
    if (!fsScrub) return;
    e.preventDefault();
    scrubFs(e.clientX);
  });
  const endFs = () => {
    if (!fsScrub) return;
    fsScrub = false;
    activeScrubbing = false;
    if (!playing) { syncPositionsFromTime(); requestDetail(); }
  };
  simpleFilmstripTrack.addEventListener('pointerup', endFs);
  simpleFilmstripTrack.addEventListener('pointercancel', endFs);
  simpleFilmstripTrack.addEventListener('lostpointercapture', endFs);
  simpleFilmstripTrack.addEventListener('keydown', (e) => {
    if (!videoLoaded || !duration) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); seekTo(clamp(curTime + 0.5, 0, duration)); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo(clamp(curTime - 0.5, 0, duration)); }
  });
}

function renderPeople() {
  separaDebajo();
  if (!faceGridSure || !faceGridDoubt || !faceDoubtBox || !faceDoubtTitle) return;
  const sure = people.filter((p) => p.sure), doubt = people.filter((p) => !p.sure);
  faceGridSure.replaceChildren(...sure.map((p, i) => faceTile(p, i)));
  faceGridDoubt.replaceChildren(...doubt.map((p, i) => faceTile(p, sure.length + i)));
  faceDoubtBox.classList.toggle('hidden', !doubt.length);
  faceDoubtTitle.textContent = tr('facesDoubt', { n: doubt.length });
  renderSimpleUI();
  renderFaceBoxes();
}

function renderFaceBoxes() {
  if (!faceBoxes) return;
  const showSimple = uiMode === 'simple' && videoLoaded && people.length > 0;
  const showPro = typeof openPane !== 'undefined' && openPane === 'faces';
  if ((!showSimple && !showPro) || playing) {
    if (faceBoxes.childNodes.length) faceBoxes.innerHTML = '';
    return;
  }
  if (stagePinch || dedoMueve) return;
  faceBoxes.innerHTML = '';
  people.forEach((p, idx) => {
    const cov = isCovered(p);
    if (!showSimple && cov) return;
    const tf = tCapas();
    const lMan = (p.manual || p.tocada)
      ? layers.find((v) => v.person === p.id && !v.off && (p.manual || (tf >= v.start - 0.05 && tf <= v.end + 0.05)))
      : null;
    const k = p.tracks.find((q) => tf >= q.raw[0].time - 0.2 && tf <= q.t + 0.2) || (p.tocada && lMan ? p.tracks[0] : null);
    if (!k) return;
    const s = lMan
      ? (p.manual ? lMan.pos : (layerStateAt(lMan, tf, { frameDur: 1 / (fps || 30) }) || lMan.pos))
      : interpolate(k.kfs, tf, k.kfs[0], 'linear');
    if (!s) return;
    const col = getPersonColor(p, idx);
    const b = document.createElement('button');
    const toggle = (e) => { e.preventDefault(); e.stopPropagation(); coverPeople([p], !cov, true); };
    b.type = 'button';
    b.className = 'face-box' + (cov ? ' is-covered' : '') + (p.sure ? '' : ' is-doubt') + (p.id === caraAviso ? ' is-aviso' : '');
    Object.assign(b.style, { left: s.x * 100 + '%', top: s.y * 100 + '%', width: (p.manual || (p.tocada && lMan) ? s.size : conMargen(s.size)) * 100 + '%', aspectRatio: '1 / 1.3', borderColor: col });
    b.setAttribute('aria-label', tr(cov ? 'faceUncover' : 'faceCover'));
    b.onpointerdown = (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      if (p.manual && cov) {
        e.stopPropagation();
        if (e.isPrimary && !exporting && !tracking && !loading && !blockSingleTouch) arrastraDedo(p, e, b);
        return;
      }
      if (stageZoom <= 1) e.stopPropagation();
      const id = e.pointerId, x = e.clientX, y = e.clientY, t0 = performance.now();
      const fin = (ev) => {
        if (ev.pointerId !== id) return;
        window.removeEventListener('pointerup', fin, true);
        window.removeEventListener('pointercancel', fin, true);
        if (ev.type !== 'pointerup' || stagePinch || blockSingleTouch || exporting || tracking || loading) return;
        if (performance.now() - t0 > 700 || Math.hypot(ev.clientX - x, ev.clientY - y) > 10) return;
        coverPeople([p], !isCovered(p), true);
      };
      window.addEventListener('pointerup', fin, true);
      window.addEventListener('pointercancel', fin, true);
    };
    b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') toggle(e); };
    faceBoxes.appendChild(b);
    if (showSimple && ((isPhotoMode() && p.manual) || (!isPhotoMode() && p.tocada)) && cov && lMan) {
      const bar = document.createElement('div');
      bar.className = 'dedo-size-btns';
      bar.style.pointerEvents = 'auto';
      const asp = lMan.type === 'censor' ? clamp(lMan.censorAspect || 1.3, 0.25, 2.5) : 1;
      const boxH = s.size * asp * (dispW / dispH);
      const topPct = s.y * 100 + boxH * 50;
      if (topPct > 84) {
        bar.style.top = Math.max(2, s.y * 100 - boxH * 50) + '%';
        bar.classList.add('is-above');
      } else {
        bar.style.top = Math.min(98, topPct) + '%';
      }
      bar.style.left = clamp(s.x * 100, 14, 86) + '%';
      const escala = (f) => {
        if (exporting || tracking || loading) return;
        if (p.manual) {
          const l = layers.find((v) => v.person === p.id && !v.off);
          if (!l) return;
          const next = clamp(l.pos.size * f, 0.03, 1.2);
          const base = l.type === 'emoji' ? next / 1.35 : next;
          l.pos.size = next;
          l.keyframes.forEach((q) => { q.size = next; });
          const pk = p.tracks[0];
          pk.raw[0].size = base;
          pk.kfs[0].size = base;
          pk.fw = base / 1.5;
          repaintPreview(true);
          renderTimeline();
          renderFaceBoxes();
          pushHistory();
        } else {
          const pLayers = layers.filter((v) => v.person === p.id && !v.off);
          if (!pLayers.length) return;
          pLayers.forEach((l) => {
            l.pos.size = clamp(l.pos.size * f, 0.03, 1.2);
            l.keyframes.forEach((q) => { q.size = clamp(q.size * f, 0.03, 1.2); });
          });
          p.tracks.forEach((pk) => {
            ['raw', 'kfs', 'antes', 'despues'].forEach((key) => {
              if (Array.isArray(pk[key])) {
                pk[key].forEach((q) => { if (q && typeof q.size === 'number') q.size = clamp(q.size * f, 0.03, 1.2); });
              }
            });
            if (pk.fw) pk.fw = clamp(pk.fw * f, 0.02, 0.8);
          });
          syncPositionsFromTime();
          repaintPreview(true);
          renderTimeline();
          renderFaceBoxes();
          pushHistory();
        }
      };
      [['−', 0.85], ['+', 1.15]].forEach(([txt, factor]) => {
        const sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'dedo-size-btn';
        sb.textContent = txt;
        sb.setAttribute('aria-label', tr('size'));
        // En el móvil, la imagen se queda con el toque y el clic no llega: se atiende al levantar el dedo
        sb.style.pointerEvents = 'auto';
        sb.onpointerdown = (e) => { e.stopPropagation(); };
        sb.onpointerup = (e) => { if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); dedoPaso = performance.now(); escala(factor); };
        sb.onclick = (e) => { e.preventDefault(); e.stopPropagation(); if (performance.now() - dedoPaso > 700) escala(factor); };
        bar.appendChild(sb);
      });
      faceBoxes.appendChild(bar);
    }
  });
}

function clearReview() {
  reviewList.innerHTML = '';
  reviewList.classList.add('hidden');
}
async function reviewUncoveredFaces() {
  const photoModeNow = isPhotoMode() && !!photoCanvas;
  if (!videoLoaded || (!vTrack && !photoModeNow) || exporting || loading || tracking) return;
  pause();
  clearReview();
  const ranges = [];
  let ok = false;
  await runFaceJob(async (st) => {
    let scanStats = null;
    if (photoModeNow) {
      setProgress(tr('facesChecking'), 50);
      const pScale = Math.min(1, 2560 / Math.max(photoCanvas.width, photoCanvas.height));
      const workC = makeCanvas(Math.max(2, Math.round(photoCanvas.width * pScale)), Math.max(2, Math.round(photoCanvas.height * pScale)));
      try {
        const wctx = workC.getContext('2d');
        wctx.fillStyle = '#000';
        wctx.fillRect(0, 0, workC.width, workC.height);
        wctx.drawImage(photoCanvas, 0, 0, workC.width, workC.height);
        const cerca = [{ x: 0.5, y: 0.5, fw: 0.95, grow: 1.0 }];
        if (giroMedia === null) giroMedia = await sentidoDe(st, 0.6, (mira) => mira(workC));
        let faces = await detectOnBackend(st, workC, 'foto', cerca);
        if (giroMedia) faces = mergeFaces(faces.concat(await buscaCaras(st, workC, 'foto', cerca, giroMedia)));
        if (faces.some((f) => f.score >= 0.5 && faceCoverage(f, 0, true) < FACE_COVER_MIN)) ranges.push([0, 0]);
        scanStats = { total: 1, analyzed: 1, missed: 0 };
      } finally {
        workC.width = 0;
        workC.height = 0;
      }
    } else {
      if (giroMedia === null) {
        giroMedia = await sentidoDe(st, 1.5, async (mira) => {
          const paso = Math.max(0.2, (duration - firstTs) / 2);
          await scanVideoFrames(firstTs + paso / 2, duration, paso, 'facesChecking', mira, true);
        });
      }
      scanStats = await scanVideoFrames(firstTs, duration, 0.5, 'scanProgress', async (canvas, t) => {
        const faces = await buscaCaras(st, canvas, 'todo', [], giroMedia);
        if (!faces.some((f) => f.score >= 0.5 && faceCoverage(f, t, true) < FACE_COVER_MIN)) return;
        const last = ranges[ranges.length - 1];
        if (last && t - last[1] <= 0.6) last[1] = t;
        else ranges.push([t, t]);
      });
    }
    ok = true;
    hideProgress();
    if (!scanStats || scanStats.analyzed === 0) {
      showStatus(escapeHtml(tr('reviewScanFail')), 'err');
      return;
    }
    const incomplete = scanStats.total > 0 && (scanStats.missed / scanStats.total) > 0.05;
    if (!ranges.length) {
      if (incomplete) showStatus(escapeHtml(tr('reviewIncomplete', { analyzed: scanStats.analyzed, total: scanStats.total })), 'err');
      else showStatus(tr('reviewOk'), 'ok');
      return;
    }
    // Título, para que se entienda qué son los botones con tiempos
    const tit = document.createElement('p');
    tit.textContent = tr('reviewFound', { n: ranges.length });
    Object.assign(tit.style, { flex: '0 0 100%', gridColumn: '1 / -1', margin: '0 0 4px' });
    reviewList.appendChild(tit);
    ranges.slice(0, 30).forEach(([a]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'kf-chip review-chip';
      b.textContent = fmtTime(a);
      b.onclick = () => { seekTo(a); renderTimeline(); };
      reviewList.appendChild(b);
    });
    reviewList.classList.remove('hidden');
    const msg = incomplete
      ? tr('reviewFound', { n: ranges.length }) + ' ' + tr('reviewIncomplete', { analyzed: scanStats.analyzed, total: scanStats.total })
      : tr('reviewFound', { n: ranges.length });
    showStatus(escapeHtml(msg));
  });
  if (ok && ranges.length) {
    if (uiMode === 'simple') applyUiMode('pro');
    seekTo(ranges[0][0]);
  }
}
reviewBtn.onclick = reviewUncoveredFaces;
coverAllBtn.onclick = () => { if (people.length) setFacesOpen(true); else findPeople(); };
facesCloseBtn.onclick = () => setFacesOpen(false);

trackFaceBtn.onclick = trackActiveLayerFace;
undoTrackBtn.onclick = () => {
  const l = getActiveLayer();
  if (!l || !l.prevKeyframes) return;
  l.keyframes = l.prevKeyframes.map(k => ({ ...k }));
  l.prevKeyframes = null;
  l.lostRanges = null;
  syncPositionsFromTime();
  renderTimeline();
  renderKfList();
  renderVisRanges();
  updateKfButtonState();
  updateUndoTrackBtn();
  pushHistory();
  showStatus(tr('trackUndone'));
};

/* ---------- Exportación (delegada en exporter.js / export.worker.js) ---------- */
const Exp = self.TapaExporter;
let activeExportWorker = null;
let exportCancelTimer = null;

function formatExportNote(n) {
  if (!n) return '';
  if (typeof n === 'string') return n;
  const txt = escapeHtml(tr(n.key, n.vars || undefined));
  return n.warn ? ('⚠️ ' + txt) : txt;
}
function formatExportError(err) {
  if (!err) return '';
  if (err.i18nKey === 'errInvalidConv' && Array.isArray(err.discarded)) {
    const reasons = err.discarded.map((d) => (d.isVideo ? tr('video') : tr('audioTrackWord')) + ': ' + d.reason).join(', ');
    return tr('errInvalidConv', { reasons: reasons });
  }
  if (err.i18nKey) return tr(err.i18nKey, err.i18nVars || undefined) + (err.cause && err.cause.message ? ' (' + String(err.cause.message).slice(0, 140) + ')' : '');
  return err.message ? String(err.message) : String(err);
}
function collectLayerBitmaps(exportLayers) {
  const list = [];
  if (!Array.isArray(exportLayers)) return list;
  exportLayers.forEach((l) => {
    if (l.media) {
      if (l.media.source && typeof ImageBitmap !== 'undefined' && l.media.source instanceof ImageBitmap) list.push(l.media.source);
      if (Array.isArray(l.media.frames)) {
        l.media.frames.forEach((f) => {
          if (f && f.source && typeof ImageBitmap !== 'undefined' && f.source instanceof ImageBitmap) list.push(f.source);
        });
      }
    }
    if (Array.isArray(l.revealFrames)) {
      l.revealFrames.forEach((bmp) => {
        if (bmp && typeof ImageBitmap !== 'undefined' && bmp instanceof ImageBitmap) list.push(bmp);
      });
    }
  });
  return list;
}
function closeLayerBitmaps(exportLayers) {
  collectLayerBitmaps(exportLayers).forEach((bmp) => {
    try { bmp.close(); } catch (e) {}
  });
}

async function chooseVideoCodec(w, h, hwPref) {
  return Exp.chooseVideoCodec(MB, w, h, hwPref);
}

let pageAacEncPromise = null;
function ensurePageAacEncoder() {
  if (window.MediabunnyAacEncoder && typeof window.MediabunnyAacEncoder.registerAacEncoder === 'function') {
    window.MediabunnyAacEncoder.registerAacEncoder();
    return Promise.resolve();
  }
  if (pageAacEncPromise) return pageAacEncPromise;
  pageAacEncPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'mediabunny-aac-encoder.min.js';
    s.onload = () => {
      if (window.MediabunnyAacEncoder && typeof window.MediabunnyAacEncoder.registerAacEncoder === 'function') {
        window.MediabunnyAacEncoder.registerAacEncoder();
        if ('caches' in window) {
          caches.open(ML_CACHE_NAME).then((c) => Promise.all([
            c.match('mediabunny-aac-encoder.worker.js').then((hit) => hit ? null : fetch('mediabunny-aac-encoder.worker.js').then((r) => (r && r.ok ? c.put('mediabunny-aac-encoder.worker.js', r) : null)))
          ])).catch(() => {});
        }
        resolve();
      } else {
        pageAacEncPromise = null;
        reject(new Error('AAC encoder missing'));
      }
    };
    s.onerror = () => {
      s.remove();
      pageAacEncPromise = null;
      reject(new Error('Failed to load AAC encoder'));
    };
    document.head.appendChild(s);
  });
  return pageAacEncPromise;
}

let exportWasmAac = false;
let exportSinVoz = false;
// Garantiza que una pista solicitada como silenciada se silencie o devuelva error
const tramosVoz = () => VoiceFx.resolveVoiceIntervals(layers, duration).map((r) => Object.assign({}, r, {
  start: r.start <= 0.1 ? -1e6 : r.start,
  end: r.end >= duration - 0.05 ? 1e6 : r.end
}));
async function conSilencio(promesa) {
  const r = await promesa;
  if (!exportSinVoz) return r;
  if (r.opfsName) {
    await deleteOpfsFile(r.opfsName);
    throw new Error('silencio por paquetes: archivo demasiado grande');
  }
  if (!r.hasAudio || !r.buffer) throw new Error('silencio por paquetes: sin audio');
  const buffer = await Exp.silenciaPaquetes(MB, r.buffer, tramosVoz(), r.tsOffset || 0);
  apunta('silencio por paquetes: hecho');
  return Object.assign({}, r, { buffer: buffer, voiceProcessed: true });
}
async function runConversion(withAudio, onFrame, hwPref, exportLayers, opfsTarget) {
  const list = exportLayers || (await buildExportLayers(even(dispW), false));
  return Exp.runConversion(MB, self.TapaCompositor, {
    file: videoFile,
    dispW: dispW,
    dispH: dispH,
    layers: list,
    withAudio: withAudio,
    hwPref: hwPref,
    opfsTarget: opfsTarget || null,
    voiceFx: VoiceFx,
    ensureAacEncoder: ensurePageAacEncoder,
    forceWasmAac: exportWasmAac,
    onConversion(c) { currentConversion = c; },
    metodo: QS.get('metodo'),
    onProgress(p) { lastConvProgress = p; },
    onFrame(ts, c, count) { if (onFrame) onFrame(ts, c, count); }
  });
}

async function runExportInWorker(opts) {
  const exportLayers = await buildExportLayers(even(dispW), true);
  const transfer = collectLayerBitmaps(exportLayers);
  return new Promise((resolve, reject) => {
    let settled = false;
    let w = null;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      if (exportCancelTimer) { clearTimeout(exportCancelTimer); exportCancelTimer = null; }
      if (activeExportWorker === w) activeExportWorker = null;
      if (w) { try { w.terminate(); } catch (e) {} w = null; }
      if (err) reject(err);
      else resolve(val);
    };
    try {
      w = new Worker('export.worker.js');
    } catch (e) {
      closeLayerBitmaps(exportLayers);
      const we = new Error(String((e && e.message) || e));
      we.workerFailed = true;
      reject(we);
      return;
    }
    activeExportWorker = w;
    w._onForcedCancel = () => {
      const ce = MB.ConversionCanceledError ? new MB.ConversionCanceledError() : new Error('canceled');
      ce.canceled = true;
      finish(ce);
    };
    w.onerror = (ev) => {
      const we = new Error((ev && ev.message) || 'worker export error');
      we.workerFailed = true;
      finish(we);
    };
    w.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === 'progress') {
        if (opts.onProgress) opts.onProgress(m);
      } else if (m.type === 'done') {
        finish(null, m);
      } else if (m.type === 'fail') {
        if (m.canceled) {
          const ce = MB.ConversionCanceledError ? new MB.ConversionCanceledError() : new Error('canceled');
          ce.canceled = true;
          finish(ce);
        } else if (m.i18nKey) {
          finish(new Exp.ExportError(m.i18nKey, m.i18nVars, Object.assign({}, m.discarded ? { discarded: m.discarded } : null, m.voiceFatal ? { voiceFatal: true } : null)));
        } else {
          const we = new Error(m.message || 'export worker failed');
          we.workerFailed = true;
          finish(we);
        }
      }
    };
    try {
      w.postMessage({
        type: 'start',
        appVer: APP_VER,
        file: videoFile,
        dispW: dispW,
        dispH: dispH,
        layers: exportLayers,
        withAudio: !!opts.withAudio,
        forceWasmAac: exportWasmAac,
        hwPref: opts.hwPref || null,
        metodo: QS.get('metodo'),
        lector: opts.hwPref === 'no-preference' ? null : modoDeco,
        totalFrames: opts.totalFrames,
        duration: duration,
        thumbW: opts.thumbW,
        thumbH: opts.thumbH,
        useOpfs: !!opts.useOpfs,
        opfsName: opts.opfsName || null
      }, transfer);
    } catch (e) {
      closeLayerBitmaps(exportLayers);
      const we = new Error(String((e && e.message) || e));
      we.workerFailed = true;
      finish(we);
    }
  });
}

async function getOpfsFile(name) {
  const dir = await navigator.storage.getDirectory();
  const fh = await dir.getFileHandle(name);
  return await fh.getFile();
}
async function deleteOpfsFile(name) {
  if (!name) return;
  try {
    const dir = await navigator.storage.getDirectory();
    await dir.removeEntry(name);
  } catch (e) {}
  releaseOpfsLock(name);
}

async function openPageOpfsTarget(name) {
  if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') return null;
  const dir = await navigator.storage.getDirectory();
  const fh = await dir.getFileHandle(name, { create: true });
  if (typeof fh.createWritable !== 'function') return null;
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

let lastConvProgress = 0;
let cancelRequested = false;
let wakeLock = null;

async function requestWakeLock() {
  try {
    if (navigator.wakeLock) {
      const wl = await navigator.wakeLock.request('screen');
      wakeLock = wl;
      wl.addEventListener('release', () => { if (wakeLock === wl) wakeLock = null; });
    }
  } catch (e) { wakeLock = null; }
}
function releaseWakeLock() { try { if (wakeLock) wakeLock.release(); } catch (e) {} wakeLock = null; }

let exportWasBackgrounded = false;
let resolveVisibleWait = null;
function wakeVisibleWait() {
  if (resolveVisibleWait) {
    const fn = resolveVisibleWait;
    resolveVisibleWait = null;
    fn();
  }
}
function waitForVisible() {
  if (!document.hidden || cancelRequested) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      document.removeEventListener('visibilitychange', onVis);
      if (resolveVisibleWait === done) resolveVisibleWait = null;
      resolve();
    };
    const onVis = () => { if (!document.hidden) done(); };
    resolveVisibleWait = done;
    document.addEventListener('visibilitychange', onVis);
  });
}

cancelBtn.onclick = async () => {
  if (tracking) {
    trackCancelRequested = true;
    if (faceFetchAbort) { try { faceFetchAbort.abort(); } catch (e) {} }
    if (facesWorker && !facesWorkerReady) closeFacesWorker();
    return;
  }
  cancelRequested = true;
  wakeVisibleWait();
  
  if (activeExportWorker) {
    const w = activeExportWorker;
    try { w.postMessage({ type: 'cancel' }); } catch (e) {}
    if (!exportCancelTimer) {
      exportCancelTimer = setTimeout(() => {
        exportCancelTimer = null;
        if (activeExportWorker === w) {
          activeExportWorker = null;
          try { w.terminate(); } catch (e) {}
          const onCancel = w._onForcedCancel;
          if (onCancel) onCancel();
        }
      }, 1500);
    }
  }
  if (currentConversion) { try { await currentConversion.cancel(); } catch (e) {} }
};

const exportVerMap = {}; // solo en memoria
let lastResultExt = '.mp4';
let lastResultMime = 'video/mp4';
function getExportBaseName() {
  return 'anonify';
}
function loadExportVerMap() { return exportVerMap; }
function formatDefacedName(base, ver, ext) {
  const e = ext || '.mp4';
  return ver <= 1 ? (base + e) : (base + '-' + ver + e);
}
function peekNextExportName(ext) {
  const base = getExportBaseName();
  const map = loadExportVerMap();
  const prev = Number(map[base.toLowerCase()]) || 0;
  return formatDefacedName(base, prev + 1, ext || '.mp4');
}
function stripExportExt(name) {
  return String(name || '').replace(/\.(mp4|jpg|jpeg|png)$/i, '').trim();
}
function stripMp4Ext(name) {
  return stripExportExt(name);
}
function sanitizeExportBase(raw) {
  return stripExportExt(raw).replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').replace(/\s+/g, ' ').trim();
}
function resolveExportOutputName(ext) {
  const e = ext || '.mp4';
  if (pendingCustomExportBase) {
    const custom = pendingCustomExportBase;
    pendingCustomExportBase = '';
    lastCommittedBase = custom;
    return custom + e;
  }
  const autoName = commitExportName(e);
  lastCommittedBase = stripExportExt(autoName);
  return autoName;
}
function applyResultFilename(rawBase, commitInput) {
  const base = sanitizeExportBase(rawBase) || lastCommittedBase || getExportBaseName();
  const finalName = base + lastResultExt;
  if (commitInput && resultFilenameInput) resultFilenameInput.value = base;
  downloadLink.download = finalName;
  if (lastResultBlob) {
    try { lastResultFile = new File([lastResultBlob], finalName, { type: lastResultMime }); } catch (e) {}
  }
  if (lastResultSummary) resultInfo.textContent = lastResultSummary;
}
function commitExportName(ext) {
  const base = getExportBaseName();
  const key = base.toLowerCase();
  const map = loadExportVerMap();
  const next = (Number(map[key]) || 0) + 1;
  map[key] = next;
  const keys = Object.keys(map);
  if (keys.length > 80) {
    keys.slice(0, keys.length - 80).forEach(k => { delete map[k]; });
  }
  return formatDefacedName(base, next, ext || '.mp4');
}
function setResultModalKind(kind) {
  const isImg = kind === 'image';
  if (resultModalTitleText) {
    const k = isImg ? 'photoReady' : 'videoReady';
    resultModalTitleText.setAttribute('data-i18n', k);
    resultModalTitleText.textContent = tr(k);
  }
  if (downloadLinkText) {
    const k = isImg ? 'downloadImage' : 'downloadMp4';
    downloadLinkText.setAttribute('data-i18n', k);
    downloadLinkText.textContent = tr(k);
  }
  if (resultFilenameExt) resultFilenameExt.textContent = lastResultExt;
}

var crono = { t0: 0, hist: [], pinta: 0, queda: null };
var cronoLinea = document.createElement('div');
cronoLinea.className = 'crono-linea hidden';
progressNote.insertAdjacentElement('beforebegin', cronoLinea);
var vistaExp = (function () {
  const d = document.createElement('div');
  d.className = 'export-view hidden';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'exportViewText');
  d.innerHTML = '<div class="ev-video"></div><div class="ev-panel" tabindex="-1"><div class="ev-fila"><span id="exportViewText"></span><b class="ev-pct"></b></div><div class="ev-barra"><i></i></div><div class="ev-tiempos"><div><span></span><b></b></div><div><span></span><b></b></div></div><p class="ev-nota"></p><button type="button" class="ev-cancelar"></button></div>';
  document.body.appendChild(d);
  const q = (s) => d.querySelector(s), c = d.querySelectorAll('.ev-tiempos > div');
  q('.ev-video').appendChild(exportThumbCanvas);
  q('.ev-cancelar').onclick = () => cancelBtn.click();
  return { caja: d, panel: q('.ev-panel'), texto: q('#exportViewText'), pct: q('.ev-pct'), barra: q('.ev-barra i'), t1: c[0].firstChild, queda: c[0].lastChild, t2: c[1].firstChild, pasado: c[1].lastChild, nota: q('.ev-nota'), cancelar: q('.ev-cancelar'), foco: null };
})();
function abreVistaExp() {
  const v = vistaExp;
  iniciaCrono();
  v.t1.textContent = tr('timeLeft');
  v.t2.textContent = tr('timeElapsed');
  v.queda.textContent = v.pasado.textContent = '…';
  v.nota.textContent = progressNote.textContent;
  v.cancelar.textContent = cancelBtn.textContent.trim();
  v.foco = document.activeElement;
  v.caja.classList.remove('hidden');
  if (appShell) appShell.inert = true;
  v.panel.focus({ preventScroll: true });
}
function cierraVistaExp() {
  const v = vistaExp;
  if (v.caja.classList.contains('hidden')) return;
  v.caja.classList.add('hidden');
  if (appShell) appShell.inert = false;
  if (v.foco && v.foco.focus) v.foco.focus({ preventScroll: true });
}
function pintaVistaExp(texto, pct) {
  if (!vistaExp || !exporting) return;
  const p = clamp(Math.round(Number(pct) || 0), 0, 100);
  vistaExp.texto.textContent = texto;
  vistaExp.pct.textContent = p + '%';
  vistaExp.barra.style.width = p + '%';
}
function duraTxt(s) {
  const u = (n, unidad) => {
    try { return new Intl.NumberFormat(document.documentElement.lang || 'es', { style: 'unit', unit: unidad, unitDisplay: 'short' }).format(n); }
    catch (e) { return n + (unidad === 'minute' ? ' min' : ' s'); }
  };
  const t = Math.max(0, Math.round(s)), m = Math.floor(t / 60), r = t % 60;
  return m ? u(m, 'minute') + (r && m < 10 ? ' ' + u(r, 'second') : '') : u(r, 'second');
}
function iniciaCrono() { crono = { t0: performance.now(), hist: [], pinta: 0, queda: null }; }
function paraCrono() {
  if (!crono) return;
  crono.t0 = 0;
  cronoLinea.classList.add('hidden');
}
// Calcula lo que falta con el ritmo de los últimos 6 segundos
function cronoPaso(hechos, total) {
  if (!crono || !crono.t0 || !(total > 0)) return;
  const t = performance.now(), h = crono.hist, u = h[h.length - 1];
  if (u && (hechos < u.n || t - u.t > 15000)) { h.length = 0; crono.queda = null; }
  h.push({ t: t, n: hechos });
  while (h.length > 2 && t - h[0].t > 6000) h.shift();
  if (t - crono.pinta < 1000 && hechos < total) return;
  const dt = (t - h[0].t) / 1000, dn = hechos - h[0].n;
  let queda = hechos < total && dt >= 1.5 && dn > 0 ? ((total - hechos) * dt) / dn : null;
  if (queda !== null && crono.queda !== null) queda = (queda + Math.max(0, crono.queda - (t - crono.pinta) / 1000)) / 2;
  crono.pinta = t;
  crono.queda = queda;
  const r = queda === null ? '…' : '≈ ' + duraTxt(queda < 10 ? Math.max(1, Math.ceil(queda)) : queda < 60 ? Math.ceil(queda / 5) * 5 : Math.ceil(queda / 10) * 10);
  const p = duraTxt((t - crono.t0) / 1000);
  if (exporting) {
    vistaExp.queda.textContent = r;
    vistaExp.pasado.textContent = p;
  } else {
    cronoLinea.textContent = tr('timeLeft') + ': ' + r + ' · ' + tr('timeElapsed') + ': ' + p;
    cronoLinea.classList.remove('hidden');
  }
}
async function startLocalExport(includeAudio) {
  markExportStart();
  if (!videoLoaded || !videoFile || exporting || tracking) return;
  cancelPreviewSnippet(false);
  pause();
  dropDetail();
  clearFrameCache();
  exporting = true;
  cancelRequested = false;
  exportWasBackgrounded = false;
  setBusyUI(true);
  clearResult();
  showStatus('');
  cancelBtn.classList.remove('hidden');
  if (progressNote) progressNote.classList.remove('hidden');
  if (hiResTimer) { clearTimeout(hiResTimer); hiResTimer = null; }
  hiResToken++;
  waveformToken++;
  seekPending = null;
  const waitEnd = performance.now() + 600;
  while (seekBusy && performance.now() < waitEnd) await sleep(20);
  sampleSink = null;
  closeFaceDetectors();
  if (isHiResActive) restoreBasePreviewRes();
  layerZoomCanvas.width = 1;
  layerZoomCanvas.height = 1;
  const kv = Math.min(1, 640 / Math.max(dispW, dispH));
  exportThumbCanvas.width = Math.max(2, Math.round(dispW * kv));
  exportThumbCanvas.height = Math.max(2, Math.round(dispH * kv));
  exportThumbCtx.fillStyle = '#000';
  exportThumbCtx.fillRect(0, 0, exportThumbCanvas.width, exportThumbCanvas.height);
  exportThumbCanvas.classList.remove('hidden');
  await requestWakeLock();

  let frames = 0;
  let lastUi = 0;
  let lastThumb = 0;
  const totalFrames = Math.max(1, frameCount);
  const onFrame = (ts, srcCanvas) => {
    frames++;
    const now = performance.now();
    if (now - lastUi < 100 && frames < totalFrames) return;
    lastUi = now;
    const pctFrames = (frames / totalFrames) * 100;
    const pctTime = duration > 0 ? (ts / duration) * 100 : 0;
    const pct = Math.min(99, Math.max(pctFrames, pctTime * 0.98));
    setProgress(tr('exportFrameProgress', { cur: Math.min(frames, totalFrames), total: totalFrames }), pct);
    cronoPaso(Math.min(frames, totalFrames), totalFrames);
    if (srcCanvas && (now - lastThumb >= 350 || frames >= totalFrames)) {
      lastThumb = now;
      try { exportThumbCtx.drawImage(srcCanvas, 0, 0, exportThumbCanvas.width, exportThumbCanvas.height); } catch (e) {}
    }
  };

  abreVistaExp();
  const t0 = performance.now();
  setProgress(tr('exportPrep'), 0);
  let result = null;
  let opfsName = null;
  let audioFallbackMsg = '';
  apunta('exportar: audio ' + !!includeAudio + ', capas ' + layers.map((l) => l.type).join(' '));
  const tapan = layers.filter((l) => !l.off && l.type !== 'voice' && l.type !== 'text');
  apunta('exportar: mascaras por fotograma ' + (tapan.reduce((s, l) => s + Math.max(0, Math.min(l.end, duration) - l.start), 0) / duration).toFixed(1) + ', codificador ' + (modoDeco === 'prefer-software' ? 'software' : 'chip'));
  try {
    let bgRetries = 0;
    let hwPref = modoDeco === 'prefer-software' ? 'prefer-software' : null;
    let withAudio = !!includeAudio;
    const activeVoiceList = VoiceFx ? VoiceFx.activeVoiceLayers(layers) : [];
    activeVoiceList.forEach((l) => { if (l.end >= duration - 0.05) l.end = 1e6; });
    const hasActiveVoice = !!(withAudio && activeVoiceList.length > 0 && videoTrackMeta && videoTrackMeta.hasAudio);
    let compatRetried = false;
    let vozReintento = 0;
    const soloSilencio = activeVoiceList.length > 0 && activeVoiceList.every((l) => VoiceFx.normalizeVoiceMode(l.voiceMode) === 'mute');
    exportSinVoz = audioRoto && soloSilencio;
    if (exportSinVoz) vozReintento = 1;
    exportWasmAac = false;
    let useWorker = ENGINE2 && typeof OffscreenCanvas === 'function' && typeof Worker === 'function';
    let workerFallbackDone = false;
    const estOutBytes = Math.max(
      ((videoFile && videoFile.size) || 0) * 1.15,
      (even(dispW) * even(dispH) * clamp(fps || 30, 15, 60) * 0.14 / 8) * Math.max(0.1, duration)
    );
    const useOpfs = (estOutBytes > 150 * 1024 * 1024 || QS.get('opfs') === '1') && !!(navigator.storage && typeof navigator.storage.getDirectory === 'function');
    opfsName = useOpfs ? ('anonify_out_' + Date.now() + '.mp4') : null;
    if (opfsName) await holdOpfsLock(opfsName);
    perfMetrics.exportWorkerUsed = false;
    while (!result) {
      try {
        if (useWorker) {
          result = await conSilencio(runExportInWorker({
            withAudio: withAudio,
            hwPref: hwPref,
            totalFrames: totalFrames,
            thumbW: exportThumbCanvas.width,
            thumbH: exportThumbCanvas.height,
            useOpfs: useOpfs && !exportSinVoz,
            opfsName: opfsName,
            onProgress(m) {
              frames = m.frames;
              setProgress(tr('exportFrameProgress', { cur: Math.min(frames, totalFrames), total: totalFrames }), m.pct);
              cronoPaso(Math.min(frames, totalFrames), totalFrames);
              if (m.thumb) {
                try { exportThumbCtx.drawImage(m.thumb, 0, 0, exportThumbCanvas.width, exportThumbCanvas.height); } catch (e) {}
                try { m.thumb.close(); } catch (e) {}
              }
            }
          }));
          perfMetrics.exportWorkerUsed = true;
          if (result && typeof result.frames === 'number' && result.frames > 0) frames = result.frames;
        } else {
          const pageLayers = await buildExportLayers(even(dispW), false);
          let pageOpfs = null;
          if (useOpfs && !exportSinVoz && opfsName) {
            try { pageOpfs = await openPageOpfsTarget(opfsName); } catch (e) { pageOpfs = null; }
          }
          try {
            result = await conSilencio(runConversion(withAudio, onFrame, hwPref, pageLayers, pageOpfs));
          } catch (pageErr) {
            if (pageOpfs) { try { await pageOpfs.cleanup(); } catch (e) {} }
            throw pageErr;
          }
          if (result && typeof result.frames === 'number' && result.frames > 0) frames = result.frames;
        }
      } catch (err) {
        if (cancelRequested || (err && err.canceled) || (MB.ConversionCanceledError && err instanceof MB.ConversionCanceledError)) throw err;
        if (err && err.voiceFatal) throw err;
        if ((document.hidden || exportWasBackgrounded) && bgRetries < 2) {
          bgRetries++;
          console.warn('Exportación interrumpida en segundo plano, esperando primer plano', err);
          await waitForVisible();
          if (cancelRequested) throw err;
          await sleep(250);
          if (cancelRequested) throw err;
          exportWasBackgrounded = false;
          frames = 0;
          lastUi = 0;
          setProgress(tr('exportResumedBg'), 0);
          continue;
        }
        if (hasActiveVoice && vozReintento < (soloSilencio ? 2 : 1)) {
          vozReintento++;
          exportSinVoz = soloSilencio && vozReintento === 1;
          exportWasmAac = !exportSinVoz;
          hwPref = 'no-preference';
          console.warn('Exportación con voz tapada falló, reintentando en modo compatible', err);
          await sleep(150);
          if (cancelRequested) throw err;
          frames = 0;
          lastUi = 0;
          setProgress(tr('exportRetryCompat'), 0);
          continue;
        }
        if (err && err.workerFailed && !workerFallbackDone) {
          workerFallbackDone = true;
          useWorker = false;
          perfMetrics.exportWorkerUsed = false;
          console.warn('Worker de exportación falló, reintentando en la página', err);
          frames = 0;
          lastUi = 0;
          continue;
        }
        const errMsg = formatExportError(err);
        const rawErrText = [
          err && err.i18nKey,
          err && err.name,
          err && err.message,
          err && err.cause && err.cause.name,
          err && err.cause && err.cause.message
        ].filter(Boolean).join(' ');
        const isVideoOrMemErr = /decoder|decode|encoder|encode|video|memory|quota/i.test(rawErrText || errMsg);
        if (isVideoOrMemErr && !compatRetried) {
          compatRetried = true;
          hwPref = 'no-preference';
          console.warn('Exportación hardware falló, reintentando en modo compatible', err);
          await sleep(150);
          if (cancelRequested) throw err;
          frames = 0;
          lastUi = 0;
          setProgress(tr('exportRetryCompat'), 0);
          continue;
        }
        const aTrack = (withAudio && input) ? await input.getPrimaryAudioTrack() : null;
        if (hasActiveVoice) throw new Exp.ExportError('errVoiceProcessFail', null, { voiceFatal: true, cause: err });
        if (!withAudio || !aTrack || isVideoOrMemErr) throw err;
        console.warn('Exportación con audio falló, reintentando sin audio', err);
        audioFallbackMsg = '⚠️ ' + escapeHtml(tr('exportAudioFallback', { msg: errMsg }));
        withAudio = false;
        hwPref = 'no-preference';
        frames = 0;
        lastUi = 0;
        setProgress(tr('exportRetryNoAudio'), 0);
      }
    }

    setProgress(tr('exportFinalizing'), 100);
    let blob = null;
    let outFile = null;
    if (result.opfsName) {
      outFile = await getOpfsFile(result.opfsName);
      blob = outFile;
      lastOpfsFileName = result.opfsName;
    } else {
      if (opfsName) releaseOpfsLock(opfsName);
      blob = new Blob([result.buffer], { type: 'video/mp4' });
    }
    if (hasActiveVoice) {
      setProgress(tr('exportVerifyAudio'), 99);
      const vres = exportSinVoz
        ? await Exp.compruebaSilencio(MB, blob, tramosVoz(), result.tsOffset || 0)
        : await VoiceFx.verifyExportedAudio(MB, videoFile, blob, activeVoiceList, { tsOffset: result.tsOffset });
      if (!vres || !vres.ok) {
        console.error('Voice verification failed', vres);
        if (result.opfsName) {
          lastOpfsFileName = null;
          await deleteOpfsFile(result.opfsName);
        }
        throw new Exp.ExportError('errVoiceVerifyFail', null, { voiceFatal: true, verify: vres });
      }
    }
    const outName = resolveExportOutputName('.mp4');
    lastResultExt = '.mp4';
    lastResultMime = 'video/mp4';
    setResultModalKind('video');
    try { outFile = new File([blob], outName, { type: 'video/mp4' }); } catch (e) {}
    lastResultUrl = URL.createObjectURL(blob);
    vistaResultado(false);
    lastResultBlob = blob;
    lastResultFile = outFile;

    downloadLink.href = lastResultUrl;
    downloadLink.download = outName;
    if (resultFilenameInput) resultFilenameInput.value = stripExportExt(outName);
    let canShare = false;
    try { canShare = !!(outFile && navigator.canShare && navigator.share && navigator.canShare({ files: [outFile] })); } catch (e) {}
    shareBtn.classList.toggle('hidden', !canShare);

    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    if (frames > 0) perfMetrics.exportFps = frames / Math.max(0.05, (performance.now() - t0) / 1000);
    perfMetrics.exportTiming = result.timing || null;
    apunta('exportar: bien, ' + result.width + 'x' + result.height + ' ' + result.codec + ', ' + frames + ' fotogramas en ' + secs + ' s, ' + (perfMetrics.exportWorkerUsed ? 'worker' : 'pagina') + ', aac propio ' + exportWasmAac + ', ' + JSON.stringify(result.timing || {}));
    lastResultSummary = result.width + '×' + result.height + ' · ' + fmtBytes(blob.size) +
      ' · ' + (result.hasAudio ? (result.voiceProcessed ? tr('resultAudioEdited') : tr('resultAudioOrig')) : tr('noAudio')) + ' · ' + secs + ' s';
    resultInfo.textContent = lastResultSummary;
    lastResultHistSig = exportSig;
    syncResultStaleUI();
    renderResultMetaBox();
    cierraVistaExp();
    openModalA11y(resultBox, downloadLink);
    hideProgress();
    const notes = (result.notes || []).map(formatExportNote);
    if (audioFallbackMsg) notes.unshift(audioFallbackMsg);
    if (notes.length) showStatus(notes.join('<br>'));
    else showStatus('');
  } catch (err) {
    console.error(err);
    hideProgress();
    if (cancelRequested || (err && err.canceled) || (MB.ConversionCanceledError && err instanceof MB.ConversionCanceledError)) showStatus(tr('exportCancelled'));
    else {
      apunta('exportar: ERROR ' + formatExportError(err));
      showStatus(
        escapeHtml(tr('exportErr', { msg: formatExportError(err) })) +
        '<br><small>' + escapeHtml(tr('logNote')) + '</small>' +
        ' <button type="button" class="toast-btn">' + escapeHtml(tr('logTitle')) + '</button>',
        'err'
      );
      const b = statusMsg.querySelector('.toast-btn');
      if (b) b.onclick = (e) => { e.stopPropagation(); abreDiario(); };
    }
  } finally {
    cierraVistaExp();
    if (opfsName && lastOpfsFileName !== opfsName) releaseOpfsLock(opfsName);
    exporting = false;
    exportWasBackgrounded = false;
    wakeVisibleWait();
    exportThumbCanvas.classList.add('hidden');
    if (progressNote) progressNote.classList.add('hidden');
    releaseWakeLock();
    setBusyUI(false);
    cancelBtn.classList.add('hidden');
  }
}

function getPhotoAnimCycleDur() {
  let maxDur = 0;
  for (const l of layers) {
    if (l.off || l.type !== 'image' || !l.media || l.media.kind !== 'anim' || !l.media.frames || l.media.frames.length < 2) continue;
    const d = Number(l.media.total) || 0;
    if (d > maxDur) maxDur = d;
  }
  return maxDur;
}
function updatePhotoLoopsInfo() {
  if (!photoLoopsInput || !photoLoopsInfo) return;
  const loops = clamp(Math.round(Number(photoLoopsInput.value) || 1), 1, 10);
  photoLoopsInput.value = String(loops);
  const cyc = getPhotoAnimCycleDur() || 1;
  const tot = clamp(cyc * loops, 0.4, 60);
  photoLoopsInfo.textContent = tr('photoLoopsInfo', { n: loops, s: tot.toFixed(1) });
}
function closePhotoExportModalFn() {
  if (photoExportModal && !photoExportModal.classList.contains('hidden')) closeModalA11y(photoExportModal);
}
function openPhotoExportModal() {
  if (!photoExportModal) return;
  const ext = photoHasAlpha ? '.png' : '.jpg';
  if (photoExportFilenameExt) photoExportFilenameExt.textContent = ext;
  if (photoExportFilenameInput) {
    const suggested = stripExportExt(peekNextExportName(ext));
    photoExportFilenameInput.dataset.suggested = suggested;
    photoExportFilenameInput.value = pendingCustomExportBase || suggested;
  }
  const cyc = getPhotoAnimCycleDur() || 1;
  if (photoLoopsInput) photoLoopsInput.value = String(clamp(Math.ceil(3 / cyc), 1, 5));
  updatePhotoLoopsInfo();
  openModalA11y(photoExportModal);
}
function buildPhotoExportLayers(outW, totalDur) {
  const list = [];
  for (const l of layers) {
    if (l.off || l.type === 'voice') continue;
    const item = {
      id: l.id,
      type: l.type,
      censorMode: l.censorMode,
      censorShape: l.censorShape,
      censorStrength: l.censorStrength,
      censorAspect: l.censorAspect,
      start: 0,
      end: totalDur,
      pos: { x: l.pos.x, y: l.pos.y, size: l.pos.size, rot: normDeg(l.pos.rot || 0) },
      animIn: [],
      animOut: [],
      animDur: 0.4,
      animDurOut: 0.4,
      motionCurve: 'linear',
      keyframes: [{ time: 0, x: l.pos.x, y: l.pos.y, size: l.pos.size, rot: normDeg(l.pos.rot || 0) }],
      hiddenRanges: null,
      media: null,
      revealFrames: null
    };
    if (l.type === 'emoji' || l.type === 'text') {
      const k = graphicScaleFor(l, outW);
      const c = generateLayerCanvas(l, k);
      item.media = { kind: 'static', source: c, width: c.width, height: c.height };
    } else if (l.type === 'image' && l.media) {
      item.media = l.media;
    }
    list.push(item);
  }
  return list;
}
async function exportPhotoStatic() {
  markExportStart();
  if (!videoLoaded || !photoCanvas || exporting || tracking) return;
  exporting = true;
  clearResult();
  setBusyUI(true);
  setProgress(tr('exportPrep'), 20);
  const t0 = performance.now();
  let outC = null;
  try {
    const outW = photoCanvas.width;
    const outH = photoCanvas.height;
    const expLayers = buildPhotoExportLayers(outW, 1);
    outC = document.createElement('canvas');
    outC.width = outW;
    outC.height = outH;
    const octx = outC.getContext('2d');
    if (photoHasAlpha) octx.clearRect(0, 0, outW, outH);
    else { octx.fillStyle = '#000'; octx.fillRect(0, 0, outW, outH); }
    octx.drawImage(photoCanvas, 0, 0, outW, outH);
    const Comp = self.TapaCompositor;
    Comp.drawLayers(octx, outW, outH, 0, expLayers, { frameDur: 1, alpha: photoHasAlpha, clean: photoCanvas, sourceOf: (l, t) => Comp.getLayerSource(l, t) });
    const mime = photoHasAlpha ? 'image/png' : 'image/jpeg';
    const ext = photoHasAlpha ? '.png' : '.jpg';
    const blob = await new Promise((resolve) => outC.toBlob(resolve, mime, photoHasAlpha ? undefined : 0.92));
    if (!blob || !blob.size) throw new Error(tr('errEmptyOutput'));
    expLayers.forEach((item) => {
      if ((item.type === 'emoji' || item.type === 'text') && item.media && item.media.source) {
        item.media.source.width = 0; item.media.source.height = 0;
      }
    });
    const outName = resolveExportOutputName(ext);
    lastResultExt = ext;
    lastResultMime = mime;
    setResultModalKind('image');
    let outFile = null;
    try { outFile = new File([blob], outName, { type: mime }); } catch (e) {}
    lastResultUrl = URL.createObjectURL(blob);
    vistaResultado(true);
    lastResultBlob = blob;
    lastResultFile = outFile;
    downloadLink.href = lastResultUrl;
    downloadLink.download = outName;
    if (resultFilenameInput) resultFilenameInput.value = stripExportExt(outName);
    let canShare = false;
    try { canShare = !!(outFile && navigator.canShare && navigator.share && navigator.canShare({ files: [outFile] })); } catch (e) {}
    shareBtn.classList.toggle('hidden', !canShare);
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    lastResultSummary = outW + '×' + outH + ' · ' + fmtBytes(blob.size) + ' · ' + (photoHasAlpha ? 'PNG' : 'JPG') + ' · ' + secs + ' s';
    resultInfo.textContent = lastResultSummary;
    lastResultHistSig = exportSig;
    syncResultStaleUI();
    renderResultMetaBox();
    openModalA11y(resultBox, downloadLink);
    hideProgress();
    showStatus('');
  } catch (err) {
    console.error(err);
    hideProgress();
    showStatus(escapeHtml(tr('exportErr', { msg: formatExportError(err) })), 'err');
  } finally {
    if (outC) { outC.width = 0; outC.height = 0; }
    exporting = false;
    setBusyUI(false);
  }
}
async function exportPhotoAnimatedMp4(loops) {
  try { await mbReady; } catch (e) { showStatus(escapeHtml(tr('bannerNoMediabunny')), 'err'); return; }
  markExportStart();
  if (!videoLoaded || !photoCanvas || exporting || tracking) return;
  exporting = true;
  cancelRequested = false;
  clearResult();
  setBusyUI(true);
  cancelBtn.classList.remove('hidden');
  setProgress(tr('exportPrep'), 0);
  if (progressNote) progressNote.classList.remove('hidden');
  await requestWakeLock();
  abreVistaExp();
  const t0 = performance.now();
  let expLayers = [];
  try {
    const cyc = getPhotoAnimCycleDur() || 1;
    const nLoops = clamp(Math.round(Number(loops) || 3), 1, 10);
    const totalDur = clamp(cyc * nLoops, 0.4, 60);
    const maxScale = Math.min(1, 1920 / Math.max(photoCanvas.width, photoCanvas.height));
    const estW = even(photoCanvas.width * maxScale);
    expLayers = buildPhotoExportLayers(estW, totalDur + 1);
    let lastUi = 0;
    const onFrame = (ts, c, count, total) => {
      const now = performance.now();
      if (now - lastUi < 120 && count < total) return;
      lastUi = now;
      const pct = Math.min(99, Math.round((count / Math.max(1, total)) * 100));
      setProgress(tr('exportFrameProgress', { cur: count, total: total }), pct);
      cronoPaso(count, total);
      if (c && exportThumbCanvas) {
        exportThumbCanvas.classList.remove('hidden');
        try {
          const s = Math.min(1, 640 / c.width, 640 / c.height);
          const tw = Math.max(2, Math.round(c.width * s));
          const th = Math.max(2, Math.round(c.height * s));
          exportThumbCanvas.width = tw;
          exportThumbCanvas.height = th;
          exportThumbCtx.drawImage(c, 0, 0, tw, th);
        } catch (e) {}
      }
    };
    let result = null;
    try {
      result = await Exp.runPhotoVideoExport(MB, self.TapaCompositor, {
        baseCanvas: photoCanvas,
        layers: expLayers,
        duration: totalDur,
        fps: 25,
        hwPref: 'prefer-hardware',
        onProgress: (p) => setProgress(tr('exportFrameProgress', { cur: Math.round(p * totalDur * 25), total: Math.round(totalDur * 25) }), Math.min(99, Math.round(p * 100))),
        onFrame: onFrame,
        isCancelled: () => cancelRequested
      });
    } catch (err) {
      if (cancelRequested || (err && err.canceled)) throw err;
      setProgress(tr('exportRetryCompat'), 0);
      result = await Exp.runPhotoVideoExport(MB, self.TapaCompositor, {
        baseCanvas: photoCanvas,
        layers: expLayers,
        duration: totalDur,
        fps: 25,
        hwPref: 'no-preference',
        onProgress: (p) => setProgress(tr('exportFrameProgress', { cur: Math.round(p * totalDur * 25), total: Math.round(totalDur * 25) }), Math.min(99, Math.round(p * 100))),
        onFrame: onFrame,
        isCancelled: () => cancelRequested
      });
    }
    const blob = new Blob([result.buffer], { type: 'video/mp4' });
    const outName = resolveExportOutputName('.mp4');
    lastResultExt = '.mp4';
    lastResultMime = 'video/mp4';
    setResultModalKind('video');
    let outFile = null;
    try { outFile = new File([blob], outName, { type: 'video/mp4' }); } catch (e) {}
    lastResultUrl = URL.createObjectURL(blob);
    vistaResultado(false);
    lastResultBlob = blob;
    lastResultFile = outFile;
    downloadLink.href = lastResultUrl;
    downloadLink.download = outName;
    if (resultFilenameInput) resultFilenameInput.value = stripExportExt(outName);
    let canShare = false;
    try { canShare = !!(outFile && navigator.canShare && navigator.share && navigator.canShare({ files: [outFile] })); } catch (e) {}
    shareBtn.classList.toggle('hidden', !canShare);
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    lastResultSummary = result.width + '×' + result.height + ' · ' + fmtBytes(blob.size) + ' · ' + result.duration.toFixed(1) + ' s · ' + tr('noAudio') + ' · ' + secs + ' s';
    resultInfo.textContent = lastResultSummary;
    lastResultHistSig = exportSig;
    syncResultStaleUI();
    renderResultMetaBox();
    cierraVistaExp();
    openModalA11y(resultBox, downloadLink);
    hideProgress();
    showStatus('');
  } catch (err) {
    console.error(err);
    hideProgress();
    if (cancelRequested || (err && err.canceled) || (MB.ConversionCanceledError && err instanceof MB.ConversionCanceledError)) showStatus(tr('exportCancelled'));
    else showStatus(escapeHtml(tr('exportErr', { msg: formatExportError(err) })), 'err');
  } finally {
    cierraVistaExp();
    expLayers.forEach((item) => {
      if ((item.type === 'emoji' || item.type === 'text') && item.media && item.media.source) {
        item.media.source.width = 0; item.media.source.height = 0;
      }
    });
    exporting = false;
    exportThumbCanvas.classList.add('hidden');
    if (progressNote) progressNote.classList.add('hidden');
    releaseWakeLock();
    setBusyUI(false);
    cancelBtn.classList.add('hidden');
  }
}

let buscandoVersion = false;
function avisaVersionLista() {
  showStatus(escapeHtml(tr('appUpdateReady')) + ' <button type="button" id="swUpdateReloadBtn" class="toast-btn">' + escapeHtml(tr('appUpdateBtn')) + '</button>');
  const b = $('swUpdateReloadBtn');
  if (b) b.onclick = (ev) => { ev.stopPropagation(); location.reload(); };
}
async function buscaActualizacion() {
  if (buscandoVersion || exporting || tracking) return;
  buscandoVersion = true;
  showStatus('<span id="updEspera">' + escapeHtml(tr('preparingEllipsis')) + '</span>');
  try {
    const red = await fetch('sw.js', { cache: 'no-store' });
    if (!red.ok) throw new Error('HTTP ' + red.status);
    const hay = ((await red.text()).match(/CACHE_NAME = '([^']+)'/) || [])[1];
    if (!hay) throw new Error('version desconocida');
    const mia = 'anonify-local-v' + APP_VER;
    if (hay === mia || (hay.startsWith(mia + '-') && (await caches.keys()).includes(hay))) {
      showStatus(escapeHtml(tr('updNone')) + ' (' + APP_VER + ')', 'ok');
      return;
    }
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) { location.reload(); return; }
    await reg.update();
    const w = reg.installing || reg.waiting;
    if (!w) {
      if (!(await caches.keys()).includes(hay)) throw new Error('no se ha instalado ' + hay);
      avisaVersionLista();
      return;
    }
    await new Promise((ok) => {
      const reloj = setTimeout(ok, 60000);
      const mira = () => { if (w.state === 'activated' || w.state === 'redundant') { clearTimeout(reloj); ok(); } };
      w.addEventListener('statechange', mira);
      mira();
    });
    await sleep(1500);
    if (statusMsg.querySelector('#updEspera')) {
      if (w.state === 'activated') avisaVersionLista();
      else showStatus(escapeHtml(tr('airplaneOfflineErr')), 'err');
    }
  } catch (e) {
    console.warn('actualizar', e);
    showStatus(escapeHtml(tr('airplaneOfflineErr')), 'err');
  } finally { buscandoVersion = false; }
}
document.querySelectorAll('.help-ver').forEach((el) => {
  el.setAttribute('role', 'button');
  el.setAttribute('data-i18n-title', 'updCheck');
  el.title = tr('updCheck');
  el.tabIndex = 0;
  el.style.cursor = 'pointer';
  el.addEventListener('click', buscaActualizacion);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buscaActualizacion(); } });
});
let caraAviso = null;
let caraAvisoTimer = null;
const puntoVisto = (q) => {
  const fw = q.size / 1.5;
  return faceCoverage({ cx: q.x, cy: q.y + (fw * 0.1 * dispW) / dispH, fw: fw }, q.time);
};
// Tramos [desde, hasta] en los que se ve la cara de una persona
function momentosVistos(p) {
  const ts = [];
  p.tracks.forEach((k) => {
    const e = expuestos(k);
    if (e.length) ts.push(...e);
    else if (!trackIsCovered(k, p.id)) ts.push(k.raw[0].time);
  });
  ts.sort((a, b) => a - b);
  const out = [];
  ts.forEach((t) => {
    const u = out[out.length - 1];
    if (u && t - u[1] <= 0.5) u[1] = t;
    else out.push([t, t]);
  });
  return out;
}
// Si hay un punto de la mascara en el tramo, ese es el que hay que mover
function peorMomento(p, [a, b]) {
  let peor = null, min = 2;
  p.tracks.forEach((k) => k.raw.forEach((q) => {
    if (q.time < a - 0.01 || q.time > b + 0.01) return;
    const c = puntoVisto(q);
    if (c < min) { min = c; peor = q.time; }
  }));
  if (peor === null) return a;
  let mejor = null;
  layers.forEach((l) => {
    if (l.off || l.person !== p.id) return;
    l.keyframes.forEach((q) => {
      if (q.time < a - 0.1 || q.time > b + 0.1) return;
      if (mejor === null || Math.abs(q.time - peor) < Math.abs(mejor - peor)) mejor = q.time;
    });
  });
  return mejor === null ? peor : mejor;
}
function ensenaCara(p) {
  if (!p || !p.tracks.length) return;
  const tramos = isPhotoMode() ? [] : momentosVistos(p);
  if (panelMax) setPanelMax(false);
  resetStageZoom();
  if (tramos.length) seekTo(peorMomento(p, tramos[0]));
  if (uiMode === 'pro') setFacesOpen(true);
  else if (!p.sure && simpleDoubtBox) simpleDoubtBox.open = true;
  caraAviso = p.id;
  renderFaceBoxes();
  clearTimeout(caraAvisoTimer);
  caraAvisoTimer = setTimeout(() => { caraAviso = null; renderFaceBoxes(); }, 5000);
  if (tramos.length > 1) {
    showStatus('<span id="avisoNav">' + escapeHtml(tr('simpleFacePartial')) + ':</span> ' +
      tramos.slice(0, 6).map((t) => '<button type="button" class="toast-btn momento">' + escapeHtml(fmtTime(t[0])) + '</button>').join(' '));
    statusMsg.querySelectorAll('.momento').forEach((b, i) => {
      b.onclick = (e) => { e.stopPropagation(); seekTo(peorMomento(p, tramos[i])); };
    });
  }
}
async function confirmaCaras(faltan) {
  const fila = document.createElement('div');
  fila.className = 'aviso-caras';
  let destino = null;
  faltan.forEach((p) => {
    const b = faceTile(p, people.indexOf(p));
    b.onclick = () => { destino = p; closeAppDialog(false); };
    fila.appendChild(b);
  });
  const espera = showConfirmDialog(tr('exportFacesVisible', { n: faltan.length }));
  appDialogMsg.insertAdjacentElement('afterend', fila);
  let tapar = false;
  const bt = appDialogOkBtn.cloneNode(false);
  ['id', 'data-i18n', 'data-i18n-title', 'data-i18n-aria', 'title', 'aria-label'].forEach((a) => bt.removeAttribute(a));
  bt.textContent = tr('simpleHideAll');
  Object.assign(bt.style, { width: '100%', minHeight: '44px', flex: 'none' });
  bt.onclick = () => { tapar = true; closeAppDialog(false); };
  fila.insertAdjacentElement('afterend', bt);
  const clase = appDialogOkBtn.className;
  const otro = Array.from(appDialogOkBtn.parentNode.children).find((e) => e !== appDialogOkBtn && e !== bt && e.tagName === 'BUTTON' && !e.classList.contains('hidden'));
  if (otro) appDialogOkBtn.className = otro.className;
  if (simpleExportBtn) appDialogOkBtn.textContent = simpleExportBtn.textContent.trim();
  const ok = await espera;
  appDialogOkBtn.className = clase;
  fila.remove();
  bt.remove();
  if (tapar) {
    coverPeople(faltan, true, true);
    const conHuecos = layers.filter((l) => l.type === 'emoji' && faltan.some((p) => p.id === l.person && personCoverState(p) !== 'full'));
    if (conHuecos.length) {
      conHuecos.forEach((l) => setLayerKind(l, 'blur'));
      syncPositionsFromTime();
      repaintPreview(true);
      renderTimeline();
      renderPeople();
      pushHistory();
    }
    const queda = faltan.find((p) => personCoverState(p) !== 'full');
    if (queda) ensenaCara(queda);
    else showStatus('✓ ' + escapeHtml(tr('simpleFaceHidden')), 'ok');
    return false;
  }
  if (ok) faltan.forEach((p) => { p.aceptada = true; });
  if (!ok) ensenaCara(destino || faltan[0]);
  return ok;
}
renderBtn.onclick = async () => {
  if (!videoLoaded || !videoFile) { await showAlertDialog(tr('loadVideoFirst')); return; }
  if (exporting || tracking) return;
  separaDebajo();
  const faltan = people.filter((p) => personCoverState(p) !== 'full' && (p.sure || !p.aceptada));
  const vis = faltan.length;
  exportHadFaceWarn = vis > 0;
  if (vis && !(await confirmaCaras(faltan))) return;
  if (layers.some((l) => !l.off && l.type === 'censor' && (l.censorMode === 'blur' || l.censorMode === 'pixel') && l.censorStrength < LOW_STRENGTH_WARN) && !(await showConfirmDialog(tr('lowStrengthWarn')))) return;
  if (isPhotoMode()) {
    const g = collectExportGaps();
    if (g.total && !(await showConfirmDialog(tr('exportGapsWarn', { n: g.total })))) return;
    if (!vis && !layers.some(l => !l.off && (l.type === 'censor' || l.media))) {
      if (!(await showConfirmDialog(tr('noLayersPhotoExportConfirm')))) return;
    }
    if (getPhotoAnimCycleDur() > 0) openPhotoExportModal();
    else await exportPhotoStatic();
    return;
  }
  if (!vis && !layers.some(l => !l.off && (((l.type === 'censor' || l.media) && l.keyframes.length) || l.type === 'voice'))) {
    if (!(await showConfirmDialog(tr('noLayersExportConfirm')))) return;
  }
  const videoHasAudio = !!(videoTrackMeta && videoTrackMeta.hasAudio);
  const pref = getExportAudioPref();
  const willSkipModal = !videoHasAudio || pref === 'with' || pref === 'without';
  if (willSkipModal) {
    const gaps = collectExportGaps();
    if (gaps.total > 0 && !(await showConfirmDialog(tr('exportGapsWarn', { n: gaps.total })))) {
      jumpToExportGap(gaps.first);
      return;
    }
  }
  if (!videoHasAudio) {
    await startLocalExport(false);
  } else if (pref === 'with') {
    await startLocalExport(true);
  } else if (pref === 'without') {
    if (hasActiveVoiceLayers()) {
      if (!(await showConfirmDialog(tr('exportNoAudioVoiceWarn')))) {
        openExportAudioModal();
        return;
      }
    }
    await startLocalExport(false);
  } else {
    openExportAudioModal();
  }
};

{
  const makeRow = (id, svgInner, key) => {
    const btn = settingsTourBtn.cloneNode(false);
    ['data-i18n', 'data-i18n-title', 'data-i18n-aria', 'title', 'aria-label'].forEach((a) => btn.removeAttribute(a));
    btn.id = id;
    btn.innerHTML = '<svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svgInner + '</svg>';
    const sp = document.createElement('span');
    sp.setAttribute('data-i18n', key);
    sp.textContent = tr(key);
    btn.appendChild(sp);
    return { btn, sp };
  };
  const g = makeRow('guideBtn', '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 3.8"/><circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none"/>', 'guideBtn').btn;
  g.addEventListener('click', () => { window.open('guia/', '_blank', 'noopener'); });
  settingsTourBtn.insertAdjacentElement('afterend', g);

  const u = makeRow('updateBtn', '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', 'updCheck').btn;
  u.addEventListener('click', buscaActualizacion);
  settingsLegalBtn.insertAdjacentElement('afterend', u);

  const sh = makeRow('shareAppBtn', '<path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>', 'shareApp');
  sh.btn.addEventListener('click', async () => {
    const texto = tr('shareText');
    if (navigator.share) {
      try { await navigator.share({ title: 'Anonify', text: texto, url: PUBLIC_URL }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(texto + ' ' + PUBLIC_URL);
      sh.sp.textContent = tr('metricsCopied') + ': anonify.kids';
    } catch (e) { sh.sp.textContent = PUBLIC_URL; }
    setTimeout(() => { sh.sp.textContent = tr('shareApp'); }, 2500);
  });
  const wipe = $('wipeBtn');
  if (wipe) wipe.insertAdjacentElement('afterend', sh.btn);
  else u.insertAdjacentElement('afterend', sh.btn);
}
/* ---------- Ayuda contextual, menú de clic derecho y atajos en escritorio ---------- */
{
  const ayuda = document.querySelector('.sidepanel .help');
  const visor = document.querySelector('.workspace');
  if (ayuda && visor) {
    const sitioAyuda = document.createComment('ayuda');
    ayuda.before(sitioAyuda);
    const coloca = () => { if (escritorio.matches) visor.appendChild(ayuda); else sitioAyuda.after(ayuda); };
    coloca();
    escritorio.addEventListener('change', coloca);
  }
}
stage.addEventListener('contextmenu', (e) => {
  const el = e.target.closest('.layer-item');
  if (!el || !escritorio.matches || uiMode !== 'pro') return;
  e.preventDefault();
  openHoldMenu(Number(el.dataset.id), e.clientX, e.clientY);
});
window.addEventListener('keydown', (e) => {
  if (!escritorio.matches || uiMode !== 'pro' || !videoLoaded || tourActive || activeModalEl || holdMenuOpen || loading || exporting || tracking) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  const tag = e.target && e.target.tagName ? e.target.tagName : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.key === ' ') {
    if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || isPhotoMode()) return;
    e.preventDefault();
    playBtn.click();
    return;
  }
  const l = getActiveLayer();
  if (!l) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delLayerBtn.click(); return; }
  if (e.key === 'Escape') { selectLayer(null); return; }
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!dir || l.type === 'voice') return;
  e.preventDefault();
  const paso = e.shiftKey ? 0.025 : 0.005;
  nudgeActiveLayer(dir[0] * paso, dir[1] * paso, 0, 0);
});
const tradBox = document.createElement('p');
const tradLink = document.createElement('a');
function syncTradLink() {
  const c = I18N ? I18N.getLang() : 'es';
  tradLink.href = 'mailto:info@anonify.kids?subject=' + encodeURIComponent('Anonify ' + APP_VER + ' · ' + c);
  tradBox.classList.toggle('hidden', ['es', 'ca', 'en'].includes(c));
}
{
  tradLink.id = 'tradLink';
  tradLink.setAttribute('data-i18n', 'tradError');
  tradLink.textContent = tr('tradError');
  Object.assign(tradLink.style, { color: 'inherit', textDecoration: 'underline' });
  Object.assign(tradBox.style, { margin: '6px 0 0', fontSize: '0.85em' });
  tradBox.appendChild(tradLink);
  langSelect.parentNode.insertAdjacentElement('afterend', tradBox);
  syncTradLink();
  const b = emptyTourBtn.cloneNode(false);
  ['data-i18n', 'data-i18n-title', 'data-i18n-aria', 'title', 'aria-label'].forEach((a) => b.removeAttribute(a));
  b.id = 'sampleBtn';
  b.setAttribute('data-i18n', 'sampleBtn');
  b.textContent = tr('sampleBtn');
  b.addEventListener('click', async () => {
    if (loading || exporting || tracking || videoLoaded) return;
    const quiere = photoOnly ? 'alt' : await showChoiceDialog(tr('sampleBtn'), 'photoMetaTag', 'sampleVideo');
    if (!quiere || loading || videoLoaded) return;
    const esVideo = quiere === 'ok';
    b.disabled = true;
    try {
      const r = await fetch(esVideo ? 'ejemplo.mp4' : 'ejemplo.jpg');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const datos = await r.blob();
      if (esVideo) await loadVideo(new File([datos], 'ejemplo.mp4', { type: 'video/mp4' }));
      else await loadPhoto(new File([datos], 'ejemplo.jpg', { type: 'image/jpeg' }));
    } catch (e) {
      showStatus(escapeHtml(tr('errOpenPhoto', { msg: e && e.message ? e.message : String(e) })), 'err');
    } finally { b.disabled = false; }
  });
  emptyTourBtn.parentNode.insertBefore(b, emptyTourBtn);
}
shareBtn.onclick = async () => {
  if (!lastResultFile) return;
  try {
    await navigator.share({ files: [lastResultFile] });
    resultSaved = true;
    onExportSaved();
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    showStatus(escapeHtml(tr('shareErr', { msg: err && err.message ? err.message : String(err) })), 'err');
  }
};

window.addEventListener('beforeunload', (e) => {
  if (exporting || tracking) { e.preventDefault(); e.returnValue = ''; }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (exporting) exportWasBackgrounded = true;
    if (playing) pause();
    dropDetail();
    clearFrameCache();
    resetTransientInteractions();
  } else {
    if ((exporting || tracking) && wakeLock === null) requestWakeLock();
    if (videoLoaded && !playing && !exporting && !tracking && !loading) showFrameAt(curTime);
  }
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted && videoLoaded && !playing && !exporting && !tracking && !loading) showFrameAt(curTime);
});
window.addEventListener('blur', resetTransientInteractions);

/* ---------- Guardado y carga local (IndexedDB + archivo .json portable) ---------- */
const PROJ_DB_NAME = 'anonify_local_db';
const PROJ_DB_VER = 1;
const PROJ_STORE = 'projects';
const PROJ_LS_FALLBACK = 'anonify_projects_fallback_v1';
const AUTO_DRAFT_ID = '__anonify_autosave_draft__';
const AUTO_DRAFT_LS_KEY = 'anonify_autosave_draft_v1';
const AUTO_DRAFT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
let autoDraftTimer = null;
let autoDraftSeq = 0;
let autoDraftReady = false;
let pendingDraft = null;

function openProjDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error(tr('errNoIndexedDb'))); return; }
    const req = indexedDB.open(PROJ_DB_NAME, PROJ_DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJ_STORE)) {
        db.createObjectStore(PROJ_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error(tr('errNoIndexedDb')));
  });
}

function readProjFallbackList() {
  try {
    const list = JSON.parse(localStorage.getItem(PROJ_LS_FALLBACK) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}
function writeProjFallbackList(list) {
  localStorage.setItem(PROJ_LS_FALLBACK, JSON.stringify(list));
}
function removeProjFromFallback(id) {
  try {
    const prev = readProjFallbackList();
    const next = prev.filter((x) => x && x.id !== id);
    if (next.length !== prev.length) writeProjFallbackList(next);
  } catch (e) {}
}

async function projGetAll() {
  let idbList = [];
  try {
    const db = await openProjDb();
    idbList = await new Promise((resolve, reject) => {
      const tx = db.transaction(PROJ_STORE, 'readonly');
      const req = tx.objectStore(PROJ_STORE).getAll();
      let res = [];
      req.onsuccess = () => { res = req.result || []; };
      tx.oncomplete = () => { db.close(); resolve(res); };
      tx.onerror = () => { db.close(); reject(tx.error || req.error); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error('tx_abort')); };
    });
  } catch (e) {
    idbList = [];
  }
  const lsList = readProjFallbackList();
  const byId = new Map();
  idbList.concat(lsList).forEach((rec) => {
    if (!rec || !rec.id || rec.id === AUTO_DRAFT_ID) return;
    const prev = byId.get(rec.id);
    if (!prev || (rec.savedAt || 0) >= (prev.savedAt || 0)) byId.set(rec.id, rec);
  });
  return Array.from(byId.values()).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}

async function projPut(rec) {
  try {
    const db = await openProjDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PROJ_STORE, 'readwrite');
      const req = tx.objectStore(PROJ_STORE).put(rec);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error || req.error); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error('tx_abort')); };
    });
    removeProjFromFallback(rec.id);
  } catch (e) {
    const jsonRec = await serializeCurrentProject(rec.name, true);
    jsonRec.id = rec.id;
    jsonRec.savedAt = rec.savedAt || Date.now();
    const list = readProjFallbackList().filter((x) => x && x.id !== rec.id);
    list.unshift(jsonRec);
    writeProjFallbackList(list);
  }
}

async function projDelete(id) {
  try {
    const db = await openProjDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PROJ_STORE, 'readwrite');
      const req = tx.objectStore(PROJ_STORE).delete(id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error || req.error); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error('tx_abort')); };
    });
  } catch (e) {}
  removeProjFromFallback(id);
}

function renderDraftBannerText() {
  if (!pendingDraft || !draftBannerText || !Array.isArray(pendingDraft.layers)) return;
  const n = pendingDraft.layers.length;
  const lw = layersWordForCount(n);
  draftBannerText.textContent = tr('draftFoundText', { n, layersWord: lw });
}
function hideDraftBanner() {
  pendingDraft = null;
  if (draftBanner) draftBanner.classList.add('hidden');
}
async function clearAutoDraft() {
  clearTimeout(autoDraftTimer);
  autoDraftTimer = null;
  autoDraftSeq++;
  try { localStorage.removeItem(AUTO_DRAFT_LS_KEY); } catch (e) {}
  try {
    const db = await openProjDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PROJ_STORE, 'readwrite');
      const req = tx.objectStore(PROJ_STORE).delete(AUTO_DRAFT_ID);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error || req.error); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error('tx_abort')); };
    });
  } catch (e) {}
}
async function saveAutoDraft() {
  const seq = ++autoDraftSeq;
  if (!layers.length) {
    await clearAutoDraft();
    return;
  }
  try {
    const rec = await serializeCurrentProject('', false);
    if (seq !== autoDraftSeq || !layers.length) return;
    rec.id = AUTO_DRAFT_ID;
    rec.name = '';
    rec.videoMeta = medidas(rec.videoMeta);
    try {
      const db = await openProjDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(PROJ_STORE, 'readwrite');
        const req = tx.objectStore(PROJ_STORE).put(rec);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error || req.error); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('tx_abort')); };
      });
      try { localStorage.removeItem(AUTO_DRAFT_LS_KEY); } catch (e) {}
    } catch (e) {
      const jsonRec = await serializeCurrentProject('', true);
      if (seq !== autoDraftSeq || !layers.length) return;
      jsonRec.id = AUTO_DRAFT_ID;
      jsonRec.name = '';
      jsonRec.videoMeta = medidas(jsonRec.videoMeta);
      const raw = JSON.stringify(jsonRec);
      if (raw.length < 1500000) localStorage.setItem(AUTO_DRAFT_LS_KEY, raw);
    }
  } catch (e) {}
}
async function loadAutoDraft() {
  let idbRec = null;
  let lsRec = null;
  try {
    const db = await openProjDb();
    idbRec = await new Promise((resolve, reject) => {
      const tx = db.transaction(PROJ_STORE, 'readonly');
      const req = tx.objectStore(PROJ_STORE).get(AUTO_DRAFT_ID);
      let res = null;
      req.onsuccess = () => { res = req.result || null; };
      tx.oncomplete = () => { db.close(); resolve(res); };
      tx.onerror = () => { db.close(); reject(tx.error || req.error); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error('tx_abort')); };
    });
  } catch (e) {
    idbRec = null;
  }
  try {
    const raw = localStorage.getItem(AUTO_DRAFT_LS_KEY);
    if (raw) lsRec = JSON.parse(raw);
  } catch (e) {
    lsRec = null;
  }
  const valid = [idbRec, lsRec].filter((r) => r && typeof r === 'object' && Array.isArray(r.layers) && r.layers.length > 0);
  if (!valid.length) return null;
  valid.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  const rec = valid[0];
  if (!rec.savedAt || Date.now() - rec.savedAt > AUTO_DRAFT_MAX_AGE) {
    await clearAutoDraft();
    return null;
  }
  rec.videoMeta = medidas(rec.videoMeta);
  return rec;
}
function scheduleAutoDraft(immediate) {
  if (!autoDraftReady) return;
  if (layers.length > 0 && pendingDraft) hideDraftBanner();
  if (!layers.length) {
    if (!pendingDraft) clearAutoDraft();
    return;
  }
  clearTimeout(autoDraftTimer);
  if (immediate) {
    autoDraftTimer = null;
    saveAutoDraft();
  } else {
    autoDraftTimer = setTimeout(() => {
      autoDraftTimer = null;
      saveAutoDraft();
    }, 1500);
  }
}
async function initAutoDraft() {
  const rec = await loadAutoDraft();
  if (rec && !layers.length && draftBanner) {
    pendingDraft = rec;
    renderDraftBannerText();
    draftBanner.classList.remove('hidden');
  }
  autoDraftReady = true;
  if (layers.length > 0) scheduleAutoDraft();
}
if (draftRestoreBtn) {
  draftRestoreBtn.onclick = async () => {
    if (!pendingDraft || loading || exporting || tracking) return;
    const d = pendingDraft;
    hideDraftBanner();
    try {
      await restoreProject(d, { isDraft: true });
    } catch (e) {
      showStatus(escapeHtml(tr('errLoadProj', { msg: e && e.message ? e.message : String(e) })), 'err');
    }
  };
}
if (draftDiscardBtn) {
  draftDiscardBtn.onclick = async () => {
    if (loading || exporting || tracking) return;
    hideDraftBanner();
    await clearAutoDraft();
  };
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error || new Error(tr('errReadImage')));
    r.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl).split(',');
  const mimeMatch = (parts[0] || '').match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const bin = atob(parts[1] || '');
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: mime });
}

async function canvasSourceToBlob(src) {
  const w = src.width || src.naturalWidth;
  const h = src.height || src.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(src, 0, 0, w, h);
  let hasAlpha = false;
  try {
    const data = cx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) { hasAlpha = true; break; }
    }
  } catch (e) { hasAlpha = true; }
  const blob = await new Promise(resolve => c.toBlob(resolve, hasAlpha ? 'image/png' : 'image/jpeg', hasAlpha ? undefined : 0.92));
  c.width = 0;
  c.height = 0;
  return blob;
}

async function serializeCurrentProject(name, forJsonFile) {
  const outLayers = [];
  for (const l of layers) {
    const item = {
      type: l.type,
      censorMode: l.censorMode,
      censorShape: l.censorShape,
      censorStrength: l.censorStrength,
      censorAspect: l.censorAspect,
      voiceMode: l.type === 'voice' ? (VoiceFx ? VoiceFx.normalizeVoiceMode(l.voiceMode) : 'mute') : undefined,
      voiceStyle: l.type === 'voice' ? (VoiceFx ? VoiceFx.normalizeVoiceStyle(l.voiceStyle) : 'medium') : undefined,
      voiceSeed: l.type === 'voice' ? (VoiceFx ? VoiceFx.normalizeVoiceSeed(l.voiceSeed) : 133742) : undefined,
      emoji: l.emoji,
      text: l.text,
      font: l.font,
      color: l.color,
      stroke: l.stroke,
      fileName: l.fileName,
      start: l.start,
      end: l.end,
      untouchedEnd: l.untouchedEnd === true,
      off: !!l.off,
      animIn: normalizeAnimList(l.animIn, l.type === 'text', false),
      animOut: normalizeAnimList(l.animOut, l.type === 'text', true),
      animDur: l.animDur !== undefined ? l.animDur : 0.4,
      animDurOut: animDurOf(l, true),
      motionCurve: normalizeMotionCurve(l.motionCurve),
      pos: { x: l.pos.x, y: l.pos.y, size: l.pos.size, rot: normDeg(l.pos.rot || 0) },
      keyframes: l.keyframes.map(k => ({ time: k.time, x: k.x, y: k.y, size: k.size, rot: normDeg(k.rot || 0) })),
      hiddenRanges: (l.hiddenRanges && l.hiddenRanges.length) ? l.hiddenRanges.map(r => r.slice()) : undefined,
      lostRanges: (l.lostRanges && l.lostRanges.length) ? l.lostRanges.map(r => r.slice()) : undefined
    };
    if (l.type === 'image') {
      let blob = (l.media && l.media.kind === 'static' && l.media.source) ? null : (l.file || null);
      if (!blob && l.media && l.media.source) {
        try { blob = l.media.blob || (l.media.blob = await canvasSourceToBlob(l.media.source)); } catch (e) {}
      }
      if (blob) {
        if (forJsonFile) {
          item.imageDataUrl = await blobToDataUrl(blob);
          item.imageMime = or(blob.type, 'image/png');
        } else {
          item.imageBlob = blob;
        }
      }
    }
    outLayers.push(item);
  }
  return {
    id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    version: 1,
    name: or(String(name || '').trim(), defaultProjName()),
    savedAt: Date.now(),
    videoMeta: videoFile ? { name: videoFile.name, size: videoFile.size, duration: duration, width: dispW, height: dispH } : null,
    layers: outLayers
  };
}

function defaultProjName() {
  if (videoFile && videoFile.name) return videoFile.name.replace(/\.[^.]+$/, '');
  const d = new Date();
  const loc = (I18N && I18N.getLang) ? I18N.getLang() : 'es';
  return tr('projectDefaultPrefix') + ' ' + d.toLocaleDateString(loc) + ' ' + d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
}

const VALID_LAYER_TYPES = new Set(['censor', 'emoji', 'text', 'image', 'voice']);
async function restoreProject(proj, opts) {
  opts = opts || {};
  if (!proj || typeof proj !== 'object' || !Array.isArray(proj.layers)) throw new Error(tr('errInvalidConfig'));
  for (const s of proj.layers) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error(tr('errInvalidConfig'));
    if (s.type !== undefined && s.type !== null && !VALID_LAYER_TYPES.has(s.type)) throw new Error(tr('errInvalidConfig'));
  }

  // Pre-decode images before touching current editor layers
  const prepared = [];
  try {
    for (const s of proj.layers) {
      let media = null;
      let fileObj = null;
      if (s.type === 'image') {
        let blob = null;
        try {
          if (s.imageBlob instanceof Blob) blob = s.imageBlob;
          else if (s.imageDataUrl) blob = dataUrlToBlob(s.imageDataUrl);
          if (blob) {
            if (!blob.name && s.fileName) {
              try { fileObj = new File([blob], s.fileName, { type: or(s.imageMime, or(blob.type, 'image/png')) }); }
              catch (e) { fileObj = blob; }
            } else {
              fileObj = blob;
            }
            media = await decodeImageFile(fileObj);
          }
        } catch (e) {
          console.warn('No se pudo restaurar imagen guardada', e);
        }
        if (!media) continue;
      }
      prepared.push({ s, media, fileObj });
    }
  } catch (err) {
    prepared.forEach((p) => { if (p.media) releaseMedia(p.media); });
    throw err;
  }

  pause();
  historyRestoring = true;
  const oldLayers = layers.slice();
  try {
    layers = [];
    activeLayerId = null;
    oldLayers.forEach((l) => { if (l.el) l.el.remove(); });

    for (const { s, media, fileObj } of prepared) {
      const startVal = typeof s.start === 'number' && isFinite(s.start) ? Math.max(0, s.start) : 0;
      let endVal = typeof s.end === 'number' && isFinite(s.end) ? Math.max(startVal + 0.15, s.end) : (duration > 0 ? duration : 10);
      if (videoLoaded && duration > 0 && endVal > duration) endVal = duration;

      const l = createLayer(or(s.type, 'emoji'), {
        censorMode: s.censorMode,
        censorShape: s.censorShape,
        censorStrength: s.censorStrength,
        censorAspect: s.censorAspect,
        voiceMode: s.voiceMode,
        voiceStyle: s.voiceStyle,
        voiceSeed: s.voiceSeed,
        start: startVal,
        end: endVal,
        untouchedEnd: s.untouchedEnd === true,
        value: s.type === 'emoji' ? s.emoji : s.text,
        media: media,
        file: fileObj,
        fileName: s.fileName,
        animIn: s.animIn,
        animOut: s.animOut,
        animDur: s.animDur, animDurOut: s.animDurOut,
        motionCurve: normalizeMotionCurve(s.motionCurve),
        size: s.pos && typeof s.pos.size === 'number' ? s.pos.size : defaultSize(s.type),
        noSelect: true,
        skipHistory: true
      });
      l.font = or(s.font, 'system-ui, -apple-system, sans-serif');
      l.color = or(s.color, '#ffffff');
      l.stroke = or(s.stroke, 'black');
      l.start = videoLoaded && duration > 0 ? Math.min(startVal, Math.max(0, duration - 0.15)) : startVal;
      l.untouchedEnd = s.untouchedEnd === true;
      l.end = l.untouchedEnd && duration > 0 ? duration : endVal;
      l.off = !!s.off;
      l.hiddenRanges = normalizeHiddenRanges(s.hiddenRanges, l.start, l.end);
      const restoredLost = clipRanges(s.lostRanges, l.start, l.end);
      l.lostRanges = restoredLost.length ? restoredLost : null;
      if (s.pos) {
        l.pos = {
          x: clamp(num(s.pos.x, 0.5), 0, 1),
          y: clamp(num(s.pos.y, 0.5), 0, 1),
          size: clamp(Number(s.pos.size) || defaultSize(l.type), 0.03, 1.2),
          rot: normDeg(s.pos.rot || 0)
        };
      }
      if (Array.isArray(s.keyframes) && s.keyframes.length) {
        l.keyframes = s.keyframes
          .map(k => ({
            time: +Math.max(0, Number(k.time) || 0).toFixed(3),
            x: clamp(num(k.x, 0.5), 0, 1),
            y: clamp(num(k.y, 0.5), 0, 1),
            size: clamp(Number(k.size) || defaultSize(l.type), 0.03, 1.2),
            rot: normDeg(k.rot || 0)
          }))
          .sort((a, b) => a.time - b.time);
      }
      if (l.type !== 'image' && l.type !== 'censor' && l.type !== 'voice') updateLayerGraphic(l);
    }
  } finally {
    historyRestoring = false;
  }

  editingHiddenIdx = -1;
  selectLayer(layers.length && uiMode === 'pro' ? layers[0].id : null);
  syncPositionsFromTime();
  renderTimeline();
  renderKfList();
  updateKfButtonState();
  renderOverlays();
  pushHistory();
  updateMuteHintUI();
  drawAudioWaveform();
  restartPreviewAudioIfPlaying();
  oldLayers.forEach(l => { if (l.type === 'image') releaseMedia(l.media); });
  setBusyUI(false);

  const lw = layersWordForCount(layers.length);
  let msg = '';
  if (opts.isDraft) {
    msg = escapeHtml(tr('draftRestored', { n: layers.length, layersWord: lw }));
  } else {
    const vm = proj.videoMeta && proj.videoMeta.name ? proj.videoMeta.name : '';
    msg = escapeHtml(tr('projLoaded', { name: or(proj.name, tr('unnamed')), n: layers.length, layersWord: lw }));
    if (!videoLoaded && vm) msg += ' ' + escapeHtml(tr('projLoadedOpenVideo', { video: vm }));
    else if (videoLoaded && vm && videoFile && videoFile.name !== vm) msg += ' ' + escapeHtml(tr('projLoadedDiffVideo', { video: vm }));
  }
  showStatus(msg, 'ok');
  if (videoLoaded && layers.some((l) => l.type !== 'voice' && l.type !== 'text')) {
    if (people.length) { enlazaCapas(); renderPeople(); }
    else setTimeout(() => findPeople({}), 0);
  }
}

function fmtSavedDate(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const loc = (I18N && I18N.getLang) ? I18N.getLang() : 'es';
    return d.toLocaleDateString(loc) + ' ' + d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return ''; }
}

async function renderProjList() {
  projList.innerHTML = '<div class="proj-empty">' + escapeHtml(tr('loadingEllipsis')) + '</div>';
  const list = await projGetAll();
  if (!list.length) {
    projList.innerHTML = '<div class="proj-empty">' + escapeHtml(tr('projEmpty')) + '</div>';
    return;
  }
  projList.innerHTML = '';
  list.forEach(p => {
    const item = document.createElement('div');
    item.className = 'proj-item';

    const meta = document.createElement('div');
    meta.className = 'proj-item-meta';
    const nm = document.createElement('span');
    nm.className = 'proj-item-name';
    nm.textContent = or(p.name, tr('unnamed'));
    const dt = document.createElement('span');
    dt.className = 'proj-item-info';
    dt.textContent = fmtSavedDate(p.savedAt);
    meta.appendChild(nm);
    meta.appendChild(dt);
    item.appendChild(meta);

    const info = document.createElement('div');
    info.className = 'proj-item-info';
    const nLayers = Array.isArray(p.layers) ? p.layers.length : 0;
    const vName = p.videoMeta && p.videoMeta.name ? ' · ' + p.videoMeta.name : '';
    info.textContent = nLayers + ' ' + layersWordForCount(nLayers) + vName;
    item.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'proj-item-actions';

    const loadB = document.createElement('button');
    loadB.type = 'button';
    loadB.className = 'btn-track';
    loadB.textContent = tr('load');
    loadB.onclick = async () => {
      try {
        closeProjectsModal();
        await restoreProject(p);
      } catch (err) {
        showStatus(escapeHtml(tr('errLoadProj', { msg: err && err.message ? err.message : String(err) })), 'err');
      }
    };

    const updB = document.createElement('button');
    updB.type = 'button';
    updB.className = 'btn-add';
    updB.textContent = tr('update');
    updB.onclick = async () => {
      const pName = or(p.name, tr('unnamed'));
      if (!(await showConfirmDialog(tr('projUpdateConfirm', { name: pName })))) return;
      try {
        const rec = await serializeCurrentProject(p.name, false);
        rec.id = p.id;
        await projPut(rec);
        await renderProjList();
        showStatus(escapeHtml(tr('projUpdated', { name: p.name })), 'ok');
      } catch (err) {
        console.error(err);
        showStatus(escapeHtml(tr('errSaveProj', { msg: err && err.message ? err.message : String(err) })), 'err');
      }
    };

    const delB = document.createElement('button');
    delB.type = 'button';
    delB.className = 'btn-mini btn-mini-danger';
    delB.style.padding = '7px 10px';
    delB.textContent = tr('delete');
    delB.onclick = async () => {
      const pName = or(p.name, tr('unnamed'));
      if (!(await showConfirmDialog(tr('projDeleteConfirm', { name: pName }), 'delete'))) return;
      await projDelete(p.id);
      await renderProjList();
    };

    actions.appendChild(loadB);
    actions.appendChild(updB);
    actions.appendChild(delB);
    item.appendChild(actions);
    projList.appendChild(item);
  });
}

function openProjectsModal(focusSave) {
  if (projSafariNote) {
    const isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent || '');
    const isStandalone = !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
    projSafariNote.classList.toggle('hidden', !(isSafari && !isStandalone));
  }
  openModalA11y(projectsModal, focusSave ? projNameInput : null);
  if (!projNameInput.value.trim()) projNameInput.value = defaultProjName();
  renderProjList();
  if (focusSave) setTimeout(() => { try { projNameInput.focus(); projNameInput.select(); } catch (e) {} }, 50);
}
function closeProjectsModal() {
  closeModalA11y(projectsModal);
}

saveProjBtn.onclick = () => openProjectsModal(false);
closeProjModal.onclick = closeProjectsModal;
projectsModal.addEventListener('click', (e) => { if (e.target === projectsModal) closeProjectsModal(); });

confirmSaveProjBtn.onclick = async () => {
  try {
    const rec = await serializeCurrentProject(projNameInput.value, false);
    await projPut(rec);
    projNameInput.value = '';
    await renderProjList();
    showStatus(escapeHtml(tr('projSavedLocal', { name: rec.name })), 'ok');
  } catch (err) {
    console.error(err);
    showStatus(escapeHtml(tr('errSaveProj', { msg: err && err.message ? err.message : String(err) })), 'err');
  }
};

exportProjFileBtn.onclick = async () => {
  try {
    const rec = await serializeCurrentProject(or(projNameInput.value.trim(), defaultProjName()), true);
    const json = JSON.stringify(rec);
    const blob = new Blob([json], { type: 'application/json' });
    const safeName = rec.name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'proyecto';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'anonify_' + safeName + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showStatus(escapeHtml(tr('projExportedFile', { file: 'anonify_' + safeName + '.json' })), 'ok');
  } catch (err) {
    console.error(err);
    showStatus(escapeHtml(tr('errExportProj', { msg: err && err.message ? err.message : String(err) })), 'err');
  }
};

importProjFileBtn.onclick = () => { importProjFileInput.value = ''; importProjFileInput.click(); };
importProjFileInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    closeProjectsModal();
    await restoreProject(data);
  } catch (err) {
    console.error(err);
    showStatus(escapeHtml(tr('errInvalidFile', { msg: err && err.message ? err.message : String(err) })), 'err');
  }
});

if ('serviceWorker' in navigator && IS_SECURE) {
  const hadController = !!navigator.serviceWorker.controller;
  let swReloaded = false, tocada = false;
  // Si ya se ha tocado algo, no se recarga sola: podría cortar a quien está eligiendo el vídeo
  ['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, () => { tocada = true; }, { once: true, capture: true, passive: true }));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || swReloaded) return;
    swReloaded = true;
    if (!tocada && !videoLoaded && !loading && !exporting && !tracking && !layers.length && !activeModalEl && !tourActive && faceModelState !== 'downloading') {
      location.reload();
    } else {
      showStatus(
        escapeHtml(tr('appUpdateReady')) +
        ' <button type="button" id="swUpdateReloadBtn" class="toast-btn">' +
        escapeHtml(tr('appUpdateBtn')) +
        '</button>'
      );
      const b = $('swUpdateReloadBtn');
      if (b) b.onclick = (ev) => { ev.stopPropagation(); location.reload(); };
    }
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then((reg) => { try { reg.update(); } catch (e) {} })
      .catch(() => {});
    navigator.serviceWorker.ready.then(() => {
      const c = I18N ? I18N.getLang() : 'es';
      const v = I18N && I18N.LANG_VER ? ('?v=' + I18N.LANG_VER) : '';
      if (c !== 'es') fetch('lang/' + c + '.js' + v).catch(() => {});
    }).catch(() => {});
  });
}

/* ---------- Configuración, tema, idiomas y preparación offline ---------- */
const THEME_KEY = 'anonify_theme_v1';
const themeMql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

function getThemePref() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'auto' || v === 'dark' || v === 'light') return v;
  } catch (e) {}
  return 'dark';
}

function applyTheme(pref) {
  let mode = pref;
  if (mode === 'auto' || mode === 'dark' || mode === 'light') {
    try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
  } else {
    mode = getThemePref();
  }
  const eff = mode === 'auto'
    ? (themeMql && themeMql.matches ? 'light' : 'dark')
    : mode;
  document.documentElement.dataset.theme = eff;
  document.documentElement.style.colorScheme = eff;
  if (metaThemeColor) metaThemeColor.setAttribute('content', eff === 'light' ? '#f2f4f8' : '#0a0a0e');
  if (themeSeg) {
    themeSeg.querySelectorAll('button[data-theme-val]').forEach((btn) => {
      const on = btn.dataset.themeVal === mode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  drawAudioWaveform();
}

if (themeSeg) {
  themeSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-theme-val]');
    if (!btn) return;
    applyTheme(btn.dataset.themeVal);
  });
}
if (themeMql && typeof themeMql.addEventListener === 'function') {
  themeMql.addEventListener('change', () => {
    if (getThemePref() === 'auto') applyTheme();
  });
}

function renderFaceModelUI() {
  const busy = loading || exporting || tracking;
  const p = clamp(Math.round(faceModelPct), 0, 100);
  if (faceModelState === 'downloading') {
    precacheFaceBtn.classList.add('hidden');
    precacheFaceBtn.disabled = true;
    precacheProgressWrap.classList.remove('hidden');
    precacheProgressText.textContent = tr('airplaneDownloading');
    precacheProgressPct.textContent = p + '%';
    precacheProgressFill.style.width = p + '%';
    precacheReadyBadge.classList.add('hidden');
    precacheFaceStatus.classList.add('hidden');

    airplaneModalFaceNote.classList.remove('hidden');
    airplaneModalFaceBtn.classList.add('hidden');
    airplaneModalFaceBtn.disabled = true;
    airplaneModalProgWrap.classList.remove('hidden');
    airplaneModalProgText.textContent = tr('airplaneDownloading');
    airplaneModalProgPct.textContent = p + '%';
    airplaneModalProgFill.style.width = p + '%';
    airplaneModalReadyBadge.classList.add('hidden');
    airplaneModalStatus.classList.add('hidden');
  } else if (faceModelState === 'ready') {
    precacheFaceBtn.classList.add('hidden');
    precacheProgressWrap.classList.add('hidden');
    precacheReadyBadge.classList.remove('hidden');
    precacheFaceStatus.classList.remove('hidden');
    precacheFaceStatus.textContent = tr('airplaneReadyOk');

    airplaneModalFaceNote.classList.add('hidden');
    airplaneModalFaceBtn.classList.add('hidden');
    airplaneModalProgWrap.classList.add('hidden');
    airplaneModalReadyBadge.classList.remove('hidden');
    airplaneModalStatus.classList.add('hidden');
    airplaneModalStatus.textContent = tr('airplaneReadyOk');
  } else if (faceModelState === 'error') {
    precacheFaceBtn.classList.remove('hidden');
    precacheFaceBtn.disabled = busy;
    precacheProgressWrap.classList.add('hidden');
    precacheReadyBadge.classList.add('hidden');
    precacheFaceStatus.classList.remove('hidden');
    precacheFaceStatus.textContent = tr('airplaneOfflineErr');

    airplaneModalFaceNote.classList.remove('hidden');
    airplaneModalFaceBtn.classList.remove('hidden');
    airplaneModalFaceBtn.disabled = busy;
    airplaneModalProgWrap.classList.add('hidden');
    airplaneModalReadyBadge.classList.add('hidden');
    airplaneModalStatus.classList.remove('hidden');
    airplaneModalStatus.textContent = tr('airplaneOfflineErr');
  } else {
    precacheFaceBtn.classList.remove('hidden');
    precacheFaceBtn.disabled = busy;
    precacheProgressWrap.classList.add('hidden');
    precacheReadyBadge.classList.add('hidden');
    precacheFaceStatus.classList.add('hidden');

    airplaneModalFaceNote.classList.remove('hidden');
    airplaneModalFaceBtn.classList.remove('hidden');
    airplaneModalFaceBtn.disabled = busy;
    airplaneModalProgWrap.classList.add('hidden');
    airplaneModalReadyBadge.classList.add('hidden');
    airplaneModalStatus.classList.add('hidden');
  }
}

async function checkFaceModelCached() {
  if (faceModelState === 'downloading') return;
  const cached = await isFaceModelCached();
  if (faceModelState === 'downloading') return;
  if (cached) {
    faceModelState = 'ready';
    faceModelPct = 100;
  } else if (faceModelState === 'ready') {
    faceModelState = 'idle';
  }
  renderFaceModelUI();
}

if (I18N) {
  [langSelect, airplaneLangSelect, tourLangSelect, topLangSelect].forEach((sel) => {
    if (!sel) return;
    sel.innerHTML = '';
    I18N.LANGS.forEach((lang) => {
      const opt = document.createElement('option');
      opt.value = lang.code;
      opt.textContent = lang.name;
      sel.appendChild(opt);
    });
    sel.value = I18N.getLang();
  });
}

function applyLanguage(code) {
  if (I18N) {
    if (code) I18N.setLang(code);
    I18N.applyDOM();
    if (langSelect) langSelect.value = I18N.getLang();
    if (topLangSelect) topLangSelect.value = I18N.getLang();
    if (airplaneLangSelect) airplaneLangSelect.value = I18N.getLang();
    if (tourLangSelect) tourLangSelect.value = I18N.getLang();
    syncTradLink();
  }
  syncAfterExportCardLang();
  lastKfBtnKey = '';
  lastVisBtnKey = '';
  updateKfButtonState();
  updateVisAndSplitControls();
  renderVideoTrackLabel();
  syncSegmentedControls();
  syncFaceKindSeg();
  ZOOM_LEVELS[0].label = tr('zoomAll');
  zoomLevelBtn.textContent = ZOOM_LEVELS[zoomLevel].label;
  panelMaxBtn.title = panelMax ? tr('backToVideo') : tr('expandPanel');
  panelMaxBtn.setAttribute('aria-label', panelMaxBtn.title);
  if (openPane === 'faces') renderPeople();
  if (videoLoaded && duration > 0 && VoiceFx && VoiceFx.activeVoiceLayers(layers).length) drawAudioWaveform();
  renderTimeline();
  renderKfList();
  renderVisRanges();
  updatePathToggleUI();
  if (activeLayerId !== null) selectLayer(activeLayerId);
  else { renderAnimChips(null); renderMotionCurveChips(null); }
  renderCatalogInto(emojiCatTabs, emojiCatGrid, setLayerEmoji);
  if (!emojiModalCatalog.classList.contains('hidden')) {
    renderCatalogInto(emojiModalCatTabs, emojiModalCatGrid, (em) => {
      closeNewEmojiModal();
      pickNewEmoji(em);
    });
  }
  if (!projectsModal.classList.contains('hidden')) renderProjList();
  if (lastResultUrl) renderResultMetaBox();
  if (pendingDraft) renderDraftBannerText();
  syncModeToggleUI();
  renderSimpleUI();
  renderFaceModelUI();
  renderHelpModalSteps();
  syncHelpVisibility();
  syncTopbarLayout();
  if (tourActive) renderTourStep();
}

async function changeLanguage(code) {
  const ok = I18N && I18N.loadLang ? await I18N.loadLang(code) : true;
  applyLanguage(ok ? code : undefined);
  if (ok && code && location.search) {
    try {
      const u = new URL(location.href);
      if (u.searchParams.has('lang')) {
        u.searchParams.delete('lang');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      }
    } catch (e) {}
  }
}

const CONTRAST_KEY = 'anonify_contrast_v1';
const TEXT_SCALE_KEY = 'anonify_text_scale_v1';
const EXPORT_AUDIO_PREF_KEY = 'anonify_export_audio_v1';
const contrastMql = window.matchMedia ? window.matchMedia('(prefers-contrast: more)') : null;

function getContrastPref() {
  try {
    const v = localStorage.getItem(CONTRAST_KEY);
    if (v === 'auto' || v === 'normal' || v === 'high') return v;
  } catch (e) {}
  return 'auto';
}
function applyContrast(pref) {
  let mode = pref;
  if (mode === 'auto' || mode === 'normal' || mode === 'high') {
    try { localStorage.setItem(CONTRAST_KEY, mode); } catch (e) {}
  } else {
    mode = getContrastPref();
  }
  const eff = (mode === 'high' || (mode === 'auto' && contrastMql && contrastMql.matches)) ? 'high' : 'normal';
  document.documentElement.dataset.contrast = eff;
  if (contrastSeg) {
    contrastSeg.querySelectorAll('button[data-contrast-val]').forEach((btn) => {
      const on = btn.dataset.contrastVal === mode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  drawAudioWaveform();
  if (pref) announceSR(tr('contrastLabel') + ': ' + tr(mode === 'high' ? 'contrastHigh' : (mode === 'normal' ? 'contrastNormal' : 'contrastAuto')));
}
if (contrastSeg) {
  contrastSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-contrast-val]');
    if (!btn) return;
    applyContrast(btn.dataset.contrastVal);
  });
}
if (contrastMql && typeof contrastMql.addEventListener === 'function') {
  contrastMql.addEventListener('change', () => {
    if (getContrastPref() === 'auto') applyContrast();
  });
}

function getTextScalePref() {
  try {
    const v = localStorage.getItem(TEXT_SCALE_KEY);
    if (v === '100' || v === '115' || v === '130') return v;
  } catch (e) {}
  return '100';
}
function applyTextScale(val) {
  let mode = val;
  if (mode === '100' || mode === '115' || mode === '130') {
    try { localStorage.setItem(TEXT_SCALE_KEY, mode); } catch (e) {}
  } else {
    mode = getTextScalePref();
  }
  document.documentElement.dataset.textScale = mode;
  if (textScaleSeg) {
    textScaleSeg.querySelectorAll('button[data-text-scale-val]').forEach((btn) => {
      const on = btn.dataset.textScaleVal === mode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  requestAnimationFrame(() => { applyStageTransform(); renderOverlays(); buildRuler(); resetSimpleScrollTop(); syncTopbarLayout(); syncFooterRowFit(); syncFooterSeps(); });
  if (val) announceSR(tr('textScaleLabel') + ': ' + tr(mode === '130' ? 'textScaleXL' : (mode === '115' ? 'textScaleLarge' : 'textScaleNormal')));
}
if (textScaleSeg) {
  textScaleSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-text-scale-val]');
    if (!btn) return;
    applyTextScale(btn.dataset.textScaleVal);
  });
}

function openSettingsModal() {
  if (I18N && langSelect) langSelect.value = I18N.getLang();
  applyTheme();
  applyContrast();
  applyTextScale();
  applyStartModePref();
  applyExportAudioPref();
  renderFaceModelUI();
  if (faceModelState !== 'downloading') checkFaceModelCached();
  openModalA11y(settingsModal);
}
function closeSettingsModalFn() {
  closeModalA11y(settingsModal);
}

settingsBtn.onclick = openSettingsModal;
let cachesActivas = '?';
async function leeCaches() {
  try { if (window.caches) cachesActivas = (await caches.keys()).join(', ') || 'ninguna'; } catch (e) { cachesActivas = 'error'; }
}
leeCaches();
function textoDiario() {
  const n = navigator, m = getMetricsSummary();
  delete m.voiceRanges;
  let t = ['Anonify ' + APP_VER + ' (' + location.hostname + ')', 'cache ' + cachesActivas, n.userAgent,
    'nucleos ' + (n.hardwareConcurrency || '?') + ', memoria ' + (n.deviceMemory || '?') + ' GB, pantalla ' + screen.width + 'x' + screen.height + ' @' + (window.devicePixelRatio || 1),
    'lento ' + measuredSlow + ', instalada ' + window.matchMedia('(display-mode: standalone)').matches + ', modo ' + uiMode,
    JSON.stringify(m), ''].concat(diario).join('\n');
  if (videoFile && videoFile.name) t = t.split(videoFile.name).join('[archivo]');
  return t;
}
function copiaDiario() {
  const bien = () => showStatus(tr('metricsCopied'), 'ok');
  leeCaches().then(() => {
    try { navigator.clipboard.writeText(textoDiario()).then(bien, () => abreDiario()); } catch (e) { abreDiario(); }
  });
}
async function abreDiario() {
  await leeCaches();
  const pre = document.createElement('pre');
  pre.className = 'diario';
  pre.textContent = textoDiario();
  const espera = showConfirmDialog(tr('logNote'), 'ok', () => {
    try { navigator.clipboard.writeText(pre.textContent).then(() => showStatus(tr('metricsCopied'), 'ok'), () => {}); } catch (e) {}
  });
  appDialogTitle.textContent = tr('logTitle');
  if (appDialogCancelBtn) appDialogCancelBtn.textContent = tr('close');
  if (copyMeasureBtn) appDialogOkBtn.textContent = copyMeasureBtn.textContent.trim();
  appDialogMsg.insertAdjacentElement('afterend', pre);
  espera.then(() => {
    pre.remove();
    if (!dialogResolver && appDialogCancelBtn) appDialogCancelBtn.textContent = tr('cancel');
  });
}
if (!IS_PROD_HOST || MEASURE) {
  let reloj = null, abierto = false;
  settingsBtn.addEventListener('pointerdown', () => {
    abierto = false;
    clearTimeout(reloj);
    reloj = setTimeout(() => { abierto = true; abreDiario(); }, 900);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => settingsBtn.addEventListener(ev, () => clearTimeout(reloj)));
  settingsBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  settingsBtn.addEventListener('click', (e) => {
    if (!abierto) return;
    abierto = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}
closeSettingsModal.onclick = closeSettingsModalFn;
settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeSettingsModalFn(); });
langSelect.onchange = () => { changeLanguage(langSelect.value); if (document.activeElement === langSelect) langSelect.blur(); scheduleZoomReset(120); };
if (topLangSelect) topLangSelect.onchange = () => { changeLanguage(topLangSelect.value); if (document.activeElement === topLangSelect) topLangSelect.blur(); scheduleZoomReset(120); };
airplaneLangSelect.onchange = () => { changeLanguage(airplaneLangSelect.value); if (document.activeElement === airplaneLangSelect) airplaneLangSelect.blur(); scheduleZoomReset(120); };
tourLangSelect.onchange = () => { changeLanguage(tourLangSelect.value); if (document.activeElement === tourLangSelect) tourLangSelect.blur(); scheduleZoomReset(120); };

async function startFaceModelPrecache() {
  if (loading || exporting || tracking || faceModelState === 'downloading') return;
  faceModelState = 'downloading';
  faceModelPct = 2;
  renderFaceModelUI();
  try {
    await ensureFaceModelCached((pct) => {
      faceModelPct = clamp(Math.round(pct * 0.9), 2, 90);
      renderFaceModelUI();
    });
    if ((await browserNeedsAacEncoder()) && 'caches' in window) {
      const mlCache = await caches.open(ML_CACHE_NAME);
      const aacFiles = [
        ['mediabunny-aac-encoder.min.js', 95],
        ['mediabunny-aac-encoder.worker.js', 99]
      ];
      for (const [u, pct] of aacFiles) {
        const absUrl = new URL(u, location.href).href;
        const hit = await mlCache.match(absUrl);
        if (!hit) {
          const resp = await fetch(absUrl);
          if (!resp || !resp.ok) throw new Error('AAC precache failed: ' + u);
          await mlCache.put(absUrl, resp);
        }
        faceModelPct = pct;
        renderFaceModelUI();
      }
    }
    faceModelState = 'ready';
    faceModelPct = 100;
    renderFaceModelUI();
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
  } catch (err) {
    console.warn(err);
    faceModelState = 'error';
    renderFaceModelUI();
  } finally {
    hideProgress();
  }
}
precacheFaceBtn.onclick = startFaceModelPrecache;
airplaneModalFaceBtn.onclick = startFaceModelPrecache;

function saveAirplaneTipPref() {
  try {
    localStorage.setItem(HIDE_AIRPLANE_TIP_KEY, dontShowAirplaneChk.checked ? '1' : '0');
  } catch (e) {}
}
dontShowAirplaneChk.onchange = saveAirplaneTipPref;
function openAirplaneModal() {
  try { dontShowAirplaneChk.checked = localStorage.getItem(HIDE_AIRPLANE_TIP_KEY) !== '0'; } catch (e) { dontShowAirplaneChk.checked = true; }
  renderFaceModelUI();
  openModalA11y(airplaneModal);
}
function closeAirplaneModalFn() {
  saveAirplaneTipPref();
  closeModalA11y(airplaneModal);
  if (!videoLoaded && envOk && isTourShowOnStart()) {
    requestAnimationFrame(() => startTour(0));
  }
}
closeAirplaneModal.onclick = closeAirplaneModalFn;
okAirplaneModalBtn.onclick = closeAirplaneModalFn;
airplaneModal.addEventListener('click', (e) => { if (e.target === airplaneModal) closeAirplaneModalFn(); });

/* ---------- Modal legal / licencias ---------- */
function openLegalModal() {
  closeSettingsModalFn();
  openModalA11y(legalModal);
}
function closeLegalModalFn() {
  closeModalA11y(legalModal);
}
footerLegalBtn.onclick = openLegalModal;
settingsLegalBtn.onclick = openLegalModal;
closeLegalModal.onclick = closeLegalModalFn;
okLegalModalBtn.onclick = closeLegalModalFn;
legalModal.addEventListener('click', (e) => { if (e.target === legalModal) closeLegalModalFn(); });

/* ---------- Tutorial interactivo paso a paso (coachmarks) ---------- */
const TOUR_STEPS = [
  { targets: () => [videoBtn], title: 'tourStep1Title', body: 'tourStep1Body' },
  { targets: () => [(!videoLoaded && document.getElementById('emptyModeSeg')) ? document.getElementById('emptyModeSeg') : (modeToggleBtn || addLayerToggle)], title: 'tourStep2Title', body: 'tourStep2Body' },
  { targets: () => [(!videoLoaded && tourStageDemo && tourStageDemo.querySelector('.tour-demo-screen')) || stageWrap], title: 'tourStep3Title', body: 'tourStep3Body' },
  { targets: () => [(!videoLoaded && demoCapas && demoCapas.querySelector('.tour-capas-screen')) || ((!videoLoaded || isPhotoMode()) ? stageWrap : (uiMode === 'simple' ? (document.getElementById('simpleFilmstripTrack') || simpleSheet) : document.querySelector('.timeline-box')))], title: 'tourStep4Title', body: 'tourStep4Body' },
  { targets: () => [saveProjBtn], title: 'tourStep6Title', body: 'tourStep6Body' },
  { targets: () => [uiMode === 'simple' && videoLoaded && simpleExportBtn ? simpleExportBtn : renderBtn], title: 'tourStep7Title', body: 'tourStep7BodyLocal' }
];

function isTourShowOnStart() {
  try { return localStorage.getItem(TOUR_DONE_KEY) !== '1'; } catch (e) { return true; }
}
function saveTourStartupPref() {
  try {
    localStorage.setItem(TOUR_DONE_KEY, showTourOnStartChk.checked ? '0' : '1');
  } catch (e) {}
}
showTourOnStartChk.onchange = saveTourStartupPref;

const isWide = () => !!(window.matchMedia && window.matchMedia('(min-width: 960px), (orientation: landscape) and (max-height: 560px) and (min-width: 640px)').matches);
let tourPosTimer = null;

function getTourRect(el, ov, pad) {
  const r = el.getBoundingClientRect();
  const vw = ov.width;
  const vh = ov.height;
  const sl = clamp(r.left - ov.left - pad, 2, Math.max(2, vw - 16));
  const st = clamp(r.top - ov.top - pad, 2, Math.max(2, vh - 16));
  const sr = clamp(r.right - ov.left + pad, sl + 12, vw - 2);
  const sb = clamp(r.bottom - ov.top + pad, st + 12, vh - 2);
  return { sl, st, sr, sb, sw: sr - sl, sh: sb - st };
}

function setTourRectEl(spotEl, cutEl, box) {
  if (!box) {
    spotEl.classList.add('hidden');
    cutEl.setAttribute('width', '0');
    cutEl.setAttribute('height', '0');
    return;
  }
  spotEl.classList.remove('hidden');
  spotEl.style.left = box.sl + 'px';
  spotEl.style.top = box.st + 'px';
  spotEl.style.width = box.sw + 'px';
  spotEl.style.height = box.sh + 'px';
  cutEl.setAttribute('x', box.sl.toFixed(1));
  cutEl.setAttribute('y', box.st.toFixed(1));
  cutEl.setAttribute('width', box.sw.toFixed(1));
  cutEl.setAttribute('height', box.sh.toFixed(1));
}

function muestraPistaActiva() {
  const caja = document.querySelector('.layer-tracks');
  const barra = caja && caja.querySelector('.track-bar.active');
  const fila = barra && barra.closest('.track-row');
  if (!fila) return;
  const c = caja.getBoundingClientRect();
  const f = fila.getBoundingClientRect();
  if (f.top < c.top) caja.scrollTop -= c.top - f.top + 2;
  else if (f.bottom > c.bottom) caja.scrollTop += f.bottom - c.bottom + 2;
}

function sitioDelGlobo(foco, alto, arriba, abajo, margen = 10) {
  const sitioAbajo = abajo - foco.bottom - margen;
  const sitioArriba = foco.top - arriba - margen;
  if (sitioAbajo >= alto) return { top: foco.bottom + margen, lado: 'abajo' };
  if (sitioArriba >= alto) return { top: foco.top - margen - alto, lado: 'arriba' };
  if (sitioAbajo >= sitioArriba) return { top: Math.max(arriba + margen, abajo - alto - margen), lado: 'borde' };
  return { top: arriba + margen, lado: 'borde' };
}

function recortaFoco(foco, globo, margen = 10) {
  let { top, bottom } = foco;
  if (globo.top > top && globo.top - margen < bottom) bottom = globo.top - margen;
  else if (globo.bottom < bottom && globo.bottom + margen > top) top = globo.bottom + margen;
  if (bottom - top < 40) return foco;
  return { left: foco.left, right: foco.right, width: foco.width, top, bottom, height: bottom - top };
}

function ajustaDemo(globoTop) {
  const caja = document.querySelector('.stage-wrap.is-tour-demo');
  const demo = caja && caja.querySelector('.tour-demo:not(.hidden) .tour-demo-screen, .tour-demo:not(.hidden) .tour-capas-screen');
  if (!demo) return;
  const ratio = demo.classList.contains('tour-capas-screen') ? (320 / 170) : 1.6;
  const hueco = globoTop - caja.getBoundingClientRect().top - 28;
  const ancho = Math.min(340, caja.clientWidth - 28, Math.round(hueco * ratio));
  demo.style.width = `${Math.max(160, ancho)}px`;
}

function leeSafePx(nombre) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:var(' + nombre + ',0px)';
  document.body.appendChild(d);
  const v = parseFloat(getComputedStyle(d).paddingTop) || 0;
  d.remove();
  return v;
}

function positionTourStep() {
  if (!tourActive) return;
  const step = TOUR_STEPS[tourStepIdx];
  if (!step) return;
  const targets = step.targets().filter((el) => el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0);
  if (!targets.length) return;
  if (isWide() || targets[0].closest('.side-scroll') || targets[0].closest('#simpleScrollBody')) {
    try { targets[0].scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
  }
  const ovRect = tourOverlay.getBoundingClientRect();
  const ov = {
    left: ovRect.left,
    top: ovRect.top,
    width: ovRect.width || window.innerWidth || document.documentElement.clientWidth || 360,
    height: ovRect.height || window.innerHeight || document.documentElement.clientHeight || 640
  };
  const vw = ov.width;
  const vh = ov.height;
  tourBackdropSvg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
  tourMaskBg.setAttribute('width', String(vw));
  tourMaskBg.setAttribute('height', String(vh));
  tourBackdropRect.setAttribute('width', String(vw));
  tourBackdropRect.setAttribute('height', String(vh));

  let visL = 0, visT = 0, visW = vw, visH = vh;
  if (window.visualViewport && window.visualViewport.scale > 1.02) {
    visL = clamp(-ov.left, 0, vw);
    visT = clamp(-ov.top, 0, vh);
    visW = Math.min(vw - visL, window.visualViewport.width || vw);
    visH = Math.min(vh - visT, window.visualViewport.height || vh);
  }
  const visR = visL + visW;
  const visB = visT + visH;

  const cardRect = tourCard.getBoundingClientRect();
  const cw = cardRect.width || Math.min(340, visW - 24);
  const ch = cardRect.height || 170;
  const margin = 12;
  const arriba = visT + leeSafePx('--sat');
  const abajo = visB - leeSafePx('--sab');
  const esDemoPaso34 = !videoLoaded && (tourStepIdx === 2 || tourStepIdx === 3);
  if (esDemoPaso34) ajustaDemo(abajo - ch - 10);

  const pad = 6;
  const box1 = getTourRect(targets[0], ov, pad);
  const box2 = targets[1] ? getTourRect(targets[1], ov, pad) : null;

  const focoRaw = box2
    ? {
        left: Math.min(box1.sl, box2.sl),
        right: Math.max(box1.sr, box2.sr),
        width: Math.max(box1.sr, box2.sr) - Math.min(box1.sl, box2.sl),
        top: Math.min(box1.st, box2.st),
        bottom: Math.max(box1.sb, box2.sb),
        height: Math.max(box1.sb, box2.sb) - Math.min(box1.st, box2.st),
      }
    : {
        left: box1.sl,
        right: box1.sr,
        width: box1.sw,
        top: box1.st,
        bottom: box1.sb,
        height: box1.sh,
      };
  const sitio = sitioDelGlobo(focoRaw, ch, arriba, abajo, 10);
  const top = sitio.top;
  const rec = recortaFoco(focoRaw, { top, bottom: top + ch }, 10);
  const boxDraw = { sl: rec.left, st: rec.top, sr: rec.right, sb: rec.bottom, sw: rec.width, sh: rec.height };
  if (box2) {
    const clip = (b) => {
      const st = Math.max(b.st, rec.top);
      const sb = Math.min(b.sb, rec.bottom);
      return sb > st ? { sl: b.sl, st, sr: b.sr, sb, sw: b.sw, sh: sb - st } : null;
    };
    setTourRectEl(tourSpotlight, tourCut1, clip(box1));
    setTourRectEl(tourSpotlight2, tourCut2, clip(box2));
  } else {
    setTourRectEl(tourSpotlight, tourCut1, boxDraw);
    setTourRectEl(tourSpotlight2, tourCut2, null);
  }
  let arrowMode = 'hidden';
  let left = clamp(visL + (visW - cw) / 2, visL + margin, Math.max(visL + margin, visR - cw - margin));
  if (!box2) {
    if (sitio.lado === 'abajo') arrowMode = 'top';
    else if (sitio.lado === 'arriba') arrowMode = 'bottom';
    const tcx = boxDraw.sl + boxDraw.sw / 2;
    left = clamp(tcx - cw / 2, visL + margin, Math.max(visL + margin, visR - cw - margin));
    if (arrowMode !== 'hidden') {
      const arrowLeft = clamp(tcx - left - 6, 18, Math.max(18, cw - 30));
      tourArrow.style.left = arrowLeft + 'px';
    }
  }
  tourCard.style.left = left + 'px';
  tourCard.style.top = top + 'px';
  tourArrow.classList.toggle('is-top', arrowMode === 'top');
  tourArrow.classList.toggle('is-bottom', arrowMode === 'bottom');
  tourArrow.classList.toggle('is-hidden', arrowMode === 'hidden');
  if (!esDemoPaso34) ajustaDemo(top);
}

function demoSobreLaImagen(mostrar) {
  document.querySelectorAll('.tour-demo-layer.is-over-media').forEach((el) => el.remove());
  if (!mostrar) return;
  const visor = document.querySelector('.stage-wrap.has-video .stage-viewport');
  const modelo = document.querySelector('.tour-demo .tour-demo-layer');
  if (!visor || !modelo) return;
  const copia = modelo.cloneNode(true);
  copia.innerHTML = copia.innerHTML
    .replace(/\bid="([^"]+)"/g, 'id="$1-m"')
    .replace(/url\(#([^)]+)\)/g, 'url(#$1-m)')
    .replace(/href="#([^"]+)"/g, 'href="#$1-m"');
  copia.removeAttribute('id');
  copia.classList.add('is-over-media');
  copia.setAttribute('aria-hidden', 'true');
  visor.appendChild(copia);
}

const demoCapas = tourStageDemo ? tourStageDemo.cloneNode(false) : document.createElement('div');
{
  demoCapas.id = 'tourCapasDemo';
  demoCapas.classList.add('hidden');
  demoCapas.setAttribute('aria-hidden', 'true');
  let onda = '';
  for (let i = 0; i < 44; i++) {
    const h = 3 + Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.23)) * 20;
    onda += '<rect x="' + (20 + i * 6.4).toFixed(1) + '" y="' + (39 - h / 2).toFixed(1) + '" width="4" height="' + h.toFixed(1) + '" rx="2" fill="#22d3ee" opacity=".75"/>';
  }
  const flecha = (x, y, s) => '<path d="M' + x + ' ' + y + 'h' + 16 * s + 'm' + -5 * s + ' -5l' + 5 * s + ' 5l' + -5 * s + ' 5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
  const barra = (x, y, w, c, e) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="28" rx="7" fill="' + c + '" fill-opacity=".28" stroke="' + c + '" stroke-width="1.5"/>' +
    '<rect x="' + (x - 3) + '" y="' + (y + 4) + '" width="6" height="20" rx="3" fill="#ffffff"/>' +
    '<rect x="' + (x + w - 3) + '" y="' + (y + 4) + '" width="6" height="20" rx="3" fill="#ffffff"/>' +
    '<text x="' + (x + w / 2) + '" y="' + (y + 20) + '" font-size="16" text-anchor="middle">' + e + '</text>' +
    flecha(x - 9, y + 14, -1) + flecha(x + w + 9, y + 14, 1);
  const caja = document.createElement('div');
  caja.className = 'tour-capas-screen';
  caja.innerHTML = '<svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="4" y="6" width="312" height="158" rx="14" fill="#16161c" stroke="#33333d"/>' +
    '<rect x="16" y="22" width="288" height="34" rx="7" fill="#0c2e38"/>' + onda +
    barra(56, 72, 132, '#22d3ee', '😎') + barra(142, 116, 122, '#facc15', '🐶') +
    '<path d="M166 14v142" stroke="#f43f5e" stroke-width="2"/><circle cx="166" cy="14" r="5" fill="#f43f5e"/></svg>';
  demoCapas.appendChild(caja);
  if (tourStageDemo) tourStageDemo.insertAdjacentElement('afterend', demoCapas);
  else stageWrap.appendChild(demoCapas);
}
function demoCapasSobreLaFoto(mostrar) {
  document.querySelectorAll('.tour-capas-over-photo').forEach((el) => el.remove());
  if (!mostrar) return;
  const visor = document.querySelector('.stage-wrap.has-video .stage-viewport');
  const modelo = demoCapas && demoCapas.querySelector('.tour-capas-screen');
  if (!visor || !modelo) return;
  const wrap = document.createElement('div');
  wrap.className = 'tour-capas-over-photo';
  wrap.setAttribute('aria-hidden', 'true');
  const copia = modelo.cloneNode(true);
  copia.style.width = '';
  copia.innerHTML = copia.innerHTML
    .replace(/\bid="([^"]+)"/g, 'id="$1-p"')
    .replace(/url\(#([^)]+)\)/g, 'url(#$1-p)')
    .replace(/href="#([^"]+)"/g, 'href="#$1-p"');
  copia.removeAttribute('id');
  wrap.appendChild(copia);
  visor.appendChild(wrap);
}
function syncTourStageDemo() {
  const paso4 = !!(tourActive && !videoLoaded && tourStepIdx === 3);
  demoCapas.classList.toggle('hidden', !paso4);
  const show = !!(tourActive && !videoLoaded && tourStepIdx === 2);
  if (tourStageDemo) tourStageDemo.classList.toggle('hidden', !show);
  stageWrap.classList.toggle('is-tour-demo', show || paso4);
  if (!videoLoaded && emptyState) {
    emptyState.classList.toggle('hidden', show || paso4);
  }
  demoSobreLaImagen(!!(tourActive && videoLoaded && tourStepIdx === 2));
  demoCapasSobreLaFoto(!!(tourActive && videoLoaded && isPhotoMode() && tourStepIdx === 3));
}

function renderTourStep() {
  if (!tourActive) return;
  const total = TOUR_STEPS.length;
  tourStepIdx = clamp(tourStepIdx, 0, total - 1);
  appShell.classList.toggle('tour-reveal-video', tourStepIdx === 0);
  appShell.classList.toggle('tour-reveal-export', tourStepIdx === 5 && (!videoLoaded || uiMode === 'pro'));
  syncTopbarLayout();
  syncTourStageDemo();
  const step = TOUR_STEPS[tourStepIdx];
  tourStepBadge.textContent = (tourStepIdx + 1) + ' / ' + total;
  tourTitle.textContent = tr(step.title).replace(/^\s*\p{Nd}+\s*[.):．、]\s*/u, '');
  tourBody.textContent = tr(step.body, { A: tr('modePro'), S: tr('modeSimple') });
  tourPrevBtn.disabled = tourStepIdx === 0;
  tourPrevBtn.classList.toggle('hidden', tourStepIdx === 0);
  tourNextBtn.textContent = tourStepIdx === total - 1 ? tr('tourDone') : tr('tourNext');
  tourDots.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'tour-dot' + (i === tourStepIdx ? ' active' : '');
    d.setAttribute('aria-label', (i + 1) + ' / ' + total);
    d.onclick = () => { tourStepIdx = i; renderTourStep(); };
    tourDots.appendChild(d);
  }
  positionTourStep();
  requestAnimationFrame(positionTourStep);
  if (tourPosTimer) clearTimeout(tourPosTimer);
  tourPosTimer = setTimeout(() => { tourPosTimer = null; positionTourStep(); }, 120);
}

function onTourResize() {
  if (tourActive) positionTourStep();
}

function startTour(index) {
  if (loading || exporting || tracking) return;
  closeHoldMenu();
  closeNewEmojiModal();
  closeProjectsModal();
  closeSettingsModalFn();
  closeLegalModalFn();
  closeHelpModalFn();
  closeExportAudioModalFn();
  airplaneModal.classList.add('hidden');
  setLayerMenu(false);
  if (panelMax) setPanelMax(false);
  try { showTourOnStartChk.checked = localStorage.getItem(TOUR_DONE_KEY) === '0'; } catch (e) { showTourOnStartChk.checked = false; }
  if (I18N && tourLangSelect) tourLangSelect.value = I18N.getLang();
  tourActive = true;
  tourStepIdx = clamp(or(index, 0), 0, TOUR_STEPS.length - 1);
  tourOverlay.classList.remove('hidden');
  tourOverlay.setAttribute('aria-hidden', 'false');
  window.addEventListener('resize', onTourResize);
  window.addEventListener('orientationchange', onTourResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onTourResize);
    window.visualViewport.addEventListener('scroll', onTourResize);
  }
  renderTourStep();
}

function closeTour(savePref) {
  saveTourStartupPref();
  tourActive = false;
  if (tourPosTimer) { clearTimeout(tourPosTimer); tourPosTimer = null; }
  syncTourStageDemo();
  demoSobreLaImagen(false);
  demoCapasSobreLaFoto(false);
  tourOverlay.classList.add('hidden');
  tourOverlay.setAttribute('aria-hidden', 'true');
  appShell.classList.remove('tour-reveal-video', 'tour-reveal-export');
  syncTopbarLayout();
  window.removeEventListener('resize', onTourResize);
  window.removeEventListener('orientationchange', onTourResize);
  if (window.visualViewport) {
    window.visualViewport.removeEventListener('resize', onTourResize);
    window.visualViewport.removeEventListener('scroll', onTourResize);
  }
}

if (emptyTourBtn) emptyTourBtn.onclick = () => startTour(0);
if (footerTourBtn) footerTourBtn.onclick = () => startTour(0);
if (settingsTourBtn) settingsTourBtn.onclick = () => startTour(0);
tourSkipBtn.onclick = () => closeTour();
tourPrevBtn.onclick = () => {
  if (tourStepIdx > 0) { tourStepIdx--; renderTourStep(); }
};
tourNextBtn.onclick = () => {
  if (tourStepIdx < TOUR_STEPS.length - 1) { tourStepIdx++; renderTourStep(); }
  else closeTour();
};

window.addEventListener('keydown', (e) => {
  if (tourActive) {
    if (e.key === 'Escape') { e.preventDefault(); closeTour(); return; }
    if (e.target && e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight' || e.key === 'Enter') {
      if (e.target && e.target.tagName === 'BUTTON' && e.key === 'Enter') return;
      e.preventDefault();
      if (tourStepIdx < TOUR_STEPS.length - 1) { tourStepIdx++; renderTourStep(); }
      else closeTour();
      return;
    }
    if (e.key === 'ArrowLeft' && tourStepIdx > 0) {
      e.preventDefault();
      tourStepIdx--;
      renderTourStep();
      return;
    }
    return;
  }
  if (e.key !== 'Escape') return;
  if (muteTipOpen) { hideMuteTip(); return; }
  if (holdMenuOpen) { closeHoldMenu(); return; }
  if (layerMenu.classList.contains('open')) setLayerMenu(false);
  if (appDialogModal && !appDialogModal.classList.contains('hidden')) { closeAppDialog(false); return; }
  if (!emojiPickerModal.classList.contains('hidden')) closeNewEmojiModal();
  if (!projectsModal.classList.contains('hidden')) closeProjectsModal();
  if (!resetModal.classList.contains('hidden')) closeResetModalFn();
  if (!exportAudioModal.classList.contains('hidden')) closeExportAudioModalFn();
  if (photoExportModal && !photoExportModal.classList.contains('hidden')) closePhotoExportModalFn();
  if (!resultBox.classList.contains('hidden')) { closeResultModalFn(); return; }
  if (!settingsModal.classList.contains('hidden')) closeSettingsModalFn();
  if (!legalModal.classList.contains('hidden')) closeLegalModalFn();
  if (helpModal && !helpModal.classList.contains('hidden')) { closeHelpModalFn(); return; }
  if (!airplaneModal.classList.contains('hidden')) closeAirplaneModalFn();
  
});


/* ---------- Barra superior adaptable, ayuda contextual y separadores de pie ---------- */
const topbarEl = document.querySelector('.topbar');
const topbarInnerEl = document.querySelector('.topbar-inner');
const proHelpInline = $('proHelpInline');
const helpOpenBtn = $('helpOpenBtn');
const simpleHelpOpenBtn = $('simpleHelpOpenBtn');
const simpleLoadedFooter = $('simpleLoadedFooter');
const simpleLoadedVer = $('simpleLoadedVer');
const helpModal = $('helpModal');
const closeHelpModal = $('closeHelpModal');
const helpModalSteps = $('helpModalSteps');
const sideEmptySubEl = document.querySelector('.side-empty-sub');

function renderHelpModalSteps() {
  if (!helpModalSteps) return;
  const raw = String(tr('helpFlow') || '');
  const parts = raw.split(/\s*·\s*(?=<b>)/).filter((s) => s.trim());
  helpModalSteps.innerHTML = '';
  parts.forEach((p) => {
    const li = document.createElement('li');
    const clean = p.replace(/<\/?b>/gi, '').replace(/^\s*\d+[.)]?\s*/, '').trim();
    li.textContent = clean;
    helpModalSteps.appendChild(li);
  });
}

function openHelpModalFn() {
  if (!helpModal) return;
  const isSimple = uiMode === 'simple';
  const sDesc = $('helpModalSimpleDesc');
  const pPriv = $('helpModalPrivacy');
  if (sDesc) sDesc.classList.toggle('hidden', !isSimple);
  if (helpModalSteps) helpModalSteps.classList.toggle('hidden', isSimple);
  if (pPriv) pPriv.classList.toggle('hidden', isSimple);
  if (!isSimple) renderHelpModalSteps();
  openModalA11y(helpModal);
}

function closeHelpModalFn() {
  if (!helpModal) return;
  closeModalA11y(helpModal);
}

const simpleEmptyHelpOpenBtn = $('simpleEmptyHelpOpenBtn');
const proEmptyHelpOpenBtn = $('proEmptyHelpOpenBtn');
const proEmptyFooterRows = $('proEmptyFooterRows');
const proEmptyRow1 = $('proEmptyRow1');
const proEmptyRow2 = $('proEmptyRow2');
const proVerLabelEmpty = $('proVerLabelEmpty');
const simpleEmptyRow1 = $('simpleEmptyRow1');
const simpleEmptyRow2 = $('simpleEmptyRow2');
const simpleVerLabelEl = $('simpleVerLabel');
const helpTourBtn = $('helpTourBtn');
const helpGuideBtn = $('helpGuideBtn');
const helpLegalBtn = $('helpLegalBtn');
if (helpOpenBtn) helpOpenBtn.addEventListener('click', openHelpModalFn);
if (simpleHelpOpenBtn) simpleHelpOpenBtn.addEventListener('click', openHelpModalFn);
if (simpleEmptyHelpOpenBtn) simpleEmptyHelpOpenBtn.addEventListener('click', openHelpModalFn);
if (proEmptyHelpOpenBtn) proEmptyHelpOpenBtn.addEventListener('click', openHelpModalFn);
if (closeHelpModal) closeHelpModal.addEventListener('click', closeHelpModalFn);
if (helpModal) helpModal.addEventListener('click', (e) => { if (e.target === helpModal) closeHelpModalFn(); });
if (helpTourBtn) helpTourBtn.addEventListener('click', () => { closeHelpModalFn(); startTour(0); });
if (helpGuideBtn) helpGuideBtn.addEventListener('click', () => { closeHelpModalFn(); window.open('guia/', '_blank', 'noopener'); });
if (helpLegalBtn) helpLegalBtn.addEventListener('click', () => { closeHelpModalFn(); openLegalModal(); });

const proHelpVerRow = $('proHelpVerRow');
const proVerLabel = $('proVerLabel');
const proRowCoffeeLink = $('proRowCoffeeLink');
const footerCoffeeLink = $('footerCoffeeLink');
const footerCoffeeSep = $('footerCoffeeSep');
const simpleHelpVerRow = $('simpleHelpVerRow');
const simpleRowCoffeeLink = $('simpleRowCoffeeLink');
const simpleSheetEl = $('simpleSheet');
const FULL_VER_TEXT = (proVerLabel && proVerLabel.textContent.trim()) || (document.getElementById('simpleVerLabel') && document.getElementById('simpleVerLabel').textContent.trim()) || '';
const SHORT_VER_TEXT = (FULL_VER_TEXT.match(/v\d+\.\d+/) || [FULL_VER_TEXT])[0];

function syncSideEmptySub() {
  if (appShell) appShell.classList.toggle('has-layers', layers.length > 0);
  if (sideEmptySubEl) sideEmptySubEl.classList.toggle('hidden', layers.length === 0);
}

function footerRowOverflows(row) {
  const kids = row.children;
  let total = 0, visCount = 0;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    if (k.classList.contains('hidden') || getComputedStyle(k).display === 'none') continue;
    visCount++;
    if (k.classList.contains('is-q-icon')) { total += k.getBoundingClientRect().width; continue; }
    if (k.scrollWidth > k.clientWidth + 0.5) return true;
    total += k.getBoundingClientRect().width;
  }
  const gap = parseFloat(getComputedStyle(row).columnGap || getComputedStyle(row).gap) || 0;
  if (visCount > 1) total += gap * (visCount - 1);
  return total > row.clientWidth + 0.5;
}

function syncFooterRowFit() {
  // Fila con archivo: [Anonify · vX.XX] [?] [☕ ...] -> vX.XX -> solo taza
  [[proHelpVerRow, proVerLabel], [simpleHelpVerRow, simpleLoadedVer]].forEach(([row, verEl]) => {
    if (!row || !verEl || row.classList.contains('hidden')) return;
    if (getComputedStyle(row).display === 'none' || row.closest('.hidden')) return;
    row.classList.remove('is-icon-coffee');
    if (FULL_VER_TEXT) verEl.textContent = FULL_VER_TEXT;
    if (footerRowOverflows(row) && SHORT_VER_TEXT) verEl.textContent = SHORT_VER_TEXT;
    if (footerRowOverflows(row)) row.classList.add('is-icon-coffee');
  });
  // Fila 1 sin archivo: «Privacidad y licencias» en una sola línea; antes de partirla, vX.XX
  [[proEmptyRow1, proVerLabelEmpty], [simpleEmptyRow1, simpleVerLabelEl]].forEach(([row, verEl]) => {
    if (!row || !verEl || row.closest('.hidden')) return;
    if (getComputedStyle(row).display === 'none') return;
    row.classList.remove('is-wrap-legal');
    if (FULL_VER_TEXT) verEl.textContent = FULL_VER_TEXT;
    if (footerRowOverflows(row) && SHORT_VER_TEXT) verEl.textContent = SHORT_VER_TEXT;
    if (footerRowOverflows(row)) row.classList.add('is-wrap-legal');
  });
  // Fila 2 sin archivo: [? Ayuda] [☕ ...] -> solo ? -> solo taza
  [proEmptyRow2, simpleEmptyRow2].forEach((row) => {
    if (!row || row.closest('.hidden') || getComputedStyle(row).display === 'none') return;
    row.classList.remove('is-icon-q', 'is-icon-coffee');
    if (footerRowOverflows(row)) row.classList.add('is-icon-q');
    if (footerRowOverflows(row)) row.classList.add('is-icon-coffee');
  });
}

function syncHelpVisibility() {
  const wasMedia = appShell && appShell.classList.contains('has-media');
  if (appShell) {
    appShell.classList.toggle('has-media', videoLoaded);
    appShell.classList.toggle('has-layers', layers.length > 0);
  }
  if (!videoLoaded && !layers.length && panelMax) setPanelMax(false);
  if (videoLoaded && !wasMedia && panelMax) setPanelMax(false);
  if (proVerLabelEmpty && FULL_VER_TEXT) proVerLabelEmpty.textContent = FULL_VER_TEXT;
  if (simpleLoadedVer && FULL_VER_TEXT) simpleLoadedVer.textContent = FULL_VER_TEXT;
  if (proEmptyFooterRows) proEmptyFooterRows.classList.toggle('hidden', videoLoaded);
  if (proHelpVerRow) proHelpVerRow.classList.toggle('hidden', !videoLoaded);
  if (simpleLoadedFooter) simpleLoadedFooter.classList.toggle('hidden', !videoLoaded);
  syncSideEmptySub();
  syncFooterRowFit();
  syncTopbarLang();
  syncSimpleScrollCues();
}

function syncFooterSeps() {
  document.querySelectorAll('.help-links').forEach((wrap) => {
    const seps = wrap.querySelectorAll('.help-sep');
    seps.forEach((s) => s.classList.remove('is-eol'));
    seps.forEach((s) => {
      if (s.classList.contains('hidden')) return;
      const prev = s.previousElementSibling;
      let next = s.nextElementSibling;
      while (next && next.classList.contains('hidden')) next = next.nextElementSibling;
      if (!prev || !next) return;
      const pr = prev.getBoundingClientRect();
      const nr = next.getBoundingClientRect();
      const sr = s.getBoundingClientRect();
      if (!pr.width || !nr.width) return;
      if (sr.top < nr.top - 4 || pr.top < sr.top - 4) s.classList.add('is-eol');
    });
  });
}

const simpleScrollBodyEl = $('simpleScrollBody');
const customScrollbars = [];
function attachCustomScrollbar(el, axis, hostEl) {
  if (!el || !hostEl) return;
  el.classList.add('has-custom-sb-' + axis);
  const track = document.createElement('div');
  track.className = 'custom-sb-track axis-' + axis;
  track.setAttribute('aria-hidden', 'true');
  const thumb = document.createElement('div');
  thumb.className = 'custom-sb-thumb';
  track.appendChild(thumb);
  if (getComputedStyle(hostEl).position === 'static') hostEl.style.position = 'relative';
  hostEl.appendChild(track);
  const update = () => {
    if (axis === 'y') {
      const sh = el.scrollHeight, ch = el.clientHeight;
      if (sh <= ch + 2 || ch <= 0) { track.classList.remove('is-vis'); return; }
      track.classList.add('is-vis');
      const th = track.clientHeight || ch;
      const thumbH = Math.max(24, (ch / sh) * th);
      const maxTop = Math.max(0, th - thumbH);
      const ratio = Math.min(1, Math.max(0, el.scrollTop / (sh - ch)));
      thumb.style.height = thumbH + 'px';
      thumb.style.top = (ratio * maxTop) + 'px';
      // Posicionar carril justo en la altura real del área desplazable
      track.style.top = el.offsetTop + 6 + 'px';
      track.style.bottom = 'auto';
      track.style.height = Math.max(12, ch - 12) + 'px';
    } else {
      const sw = el.scrollWidth, cw = el.clientWidth;
      if (sw <= cw + 2 || cw <= 0) { track.classList.remove('is-vis'); return; }
      track.classList.add('is-vis');
      const tw = track.clientWidth || cw;
      const thumbW = Math.max(24, (cw / sw) * tw);
      const maxL = Math.max(0, tw - thumbW);
      const rtl = getComputedStyle(el).direction === 'rtl';
      const absSL = Math.abs(el.scrollLeft);
      const ratio = Math.min(1, Math.max(0, absSL / (sw - cw)));
      thumb.style.width = thumbW + 'px';
      if (rtl) {
        thumb.style.right = (ratio * maxL) + 'px';
        thumb.style.left = 'auto';
      } else {
        thumb.style.left = (ratio * maxL) + 'px';
        thumb.style.right = 'auto';
      }
    }
  };
  el.addEventListener('scroll', update, { passive: true });
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => requestAnimationFrame(update));
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
  }
  customScrollbars.push(update);
  requestAnimationFrame(update);
}

function setupSimpleScrollCues() {
  if (simpleScrollBodyEl) attachCustomScrollbar(simpleScrollBodyEl, 'y', simpleScrollBodyEl.parentElement);
  const sideScrollEl = document.querySelector('.side-scroll');
  if (sideScrollEl) attachCustomScrollbar(sideScrollEl, 'y', sideScrollEl.parentElement);
  const chipsEl = document.querySelector('.layer-chips');
  if (chipsEl && chipsEl.parentElement) attachCustomScrollbar(chipsEl, 'x', chipsEl.parentElement);
  const emRowEl = document.querySelector('.simple-emoji-row');
  if (emRowEl && emRowEl.parentElement) attachCustomScrollbar(emRowEl, 'x', emRowEl.parentElement);
  if (simpleDoubtBox) simpleDoubtBox.addEventListener('toggle', () => requestAnimationFrame(syncSimpleScrollCues));
}

function syncSimpleScrollCues() {
  customScrollbars.forEach((fn) => { try { fn(); } catch (e) {} });
}

function resetSimpleScrollTop() {
  if (simpleScrollBodyEl) simpleScrollBodyEl.scrollTop = 0;
  if (simpleSheetEl) simpleSheetEl.scrollTop = 0;
  [simpleFaceGrid, simpleDoubtGrid].forEach((g) => {
    if (!g) return;
    g.scrollTop = 0;
    g.scrollLeft = 0;
  });
  syncSimpleScrollCues();
}

function topbarSingleRowFits() {
  void topbarInnerEl.offsetWidth;
  if (topbarInnerEl.scrollWidth > topbarInnerEl.clientWidth + 0.5) return false;
  const emSeg = document.getElementById('emptyModeSeg');
  if (!videoLoaded && emSeg && getComputedStyle(emSeg).display !== 'none') {
    if (emSeg.scrollWidth > emSeg.clientWidth + 0.5) return false;
    const btns = emSeg.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) {
      if (btns[i].scrollWidth > btns[i].clientWidth + 0.5) return false;
    }
  }
  if (videoLoaded && modeToggleBtn) {
    if (modeToggleBtn.scrollWidth > modeToggleBtn.clientWidth + 0.5) return false;
    const lbls = modeToggleBtn.querySelectorAll('span');
    for (let i = 0; i < lbls.length; i++) {
      if (getComputedStyle(lbls[i]).display !== 'none' && lbls[i].scrollWidth > lbls[i].clientWidth + 0.5) return false;
    }
  }
  if (getComputedStyle(renderBtn).display !== 'none' && renderBtn.scrollWidth > renderBtn.clientWidth + 0.5) return false;
  return true;
}

var topbarReady = false;
function syncTopbarLang() {
  if (!topbarReady || !topLangWrap || !topbarInnerEl) return;
  topLangWrap.classList.add('hidden');
  if (window.innerWidth < 960 || window.innerHeight < 561) return;
  const proRowVis = proHelpVerRow && !proHelpVerRow.classList.contains('hidden') && topbarInnerEl.contains(proHelpVerRow) && getComputedStyle(proHelpVerRow).display !== 'none';
  if (proRowVis && (proHelpVerRow.classList.contains('is-icon-coffee') || (proVerLabel && FULL_VER_TEXT && proVerLabel.textContent !== FULL_VER_TEXT))) return;
  const mid = topbarInnerEl.querySelector('.topbar-mid');
  if (!mid) return;
  topLangWrap.classList.remove('hidden');
  const midKids = Array.from(mid.children).filter((k) => !k.classList.contains('hidden') && getComputedStyle(k).display !== 'none');
  const midGap = parseFloat(getComputedStyle(mid).columnGap || getComputedStyle(mid).gap) || 0;
  const midUsed = midKids.reduce((sum, k) => sum + Math.max(k.getBoundingClientRect().width, k.scrollWidth), 0) + Math.max(0, midKids.length - 1) * midGap;
  const freeSpace = mid.clientWidth - midUsed;
  const overflow = topbarInnerEl.scrollWidth > topbarInnerEl.clientWidth + 0.5 || (proRowVis && footerRowOverflows(proHelpVerRow));
  if (overflow || freeSpace < 24) topLangWrap.classList.add('hidden');
}

let topbarSyncBusy = false;
function syncTopbarLayout() {
  if (!topbarEl || !topbarInnerEl || !renderBtn || topbarSyncBusy) return;
  topbarSyncBusy = true;
  try {
    const exportHidden = getComputedStyle(renderBtn).display === 'none';
    const simpleLoaded = exportHidden && videoLoaded;
    topbarEl.classList.remove('is-two-rows', 'is-compact');
    appShell.classList.remove('topbar-two-rows');
    if (simpleLoaded || window.innerWidth >= 960) {
      syncFooterRowFit();
      syncFooterSeps();
      syncTopbarLang();
      return;
    }
    topbarEl.classList.add('is-measuring');
    let fits = topbarSingleRowFits();
    const isNormalScale = document.documentElement.dataset.textScale !== '115' && document.documentElement.dataset.textScale !== '130';
    let useCompact = false;
    if (!fits && isNormalScale) {
      topbarEl.classList.add('is-compact');
      if (topbarSingleRowFits()) {
        fits = true;
        useCompact = true;
      } else {
        topbarEl.classList.remove('is-compact');
      }
    }
    topbarEl.classList.remove('is-measuring');
    if (!fits) {
      topbarEl.classList.add('is-two-rows');
      appShell.classList.add('topbar-two-rows');
    } else if (useCompact) {
      topbarEl.classList.add('is-compact');
    }
    syncFooterRowFit();
    syncFooterSeps();
    syncTopbarLang();
  } finally {
    topbarSyncBusy = false;
  }
}

function onViewportRefit() {
  situaAvisos();
  syncTopbarLayout();
  syncFooterRowFit();
  syncFooterSeps();
  syncSimpleScrollCues();
  requestAnimationFrame(() => {
    applyStageTransform();
    renderOverlays();
    situaAvisos();
    muestraPistaActiva();
  });
}
window.addEventListener('resize', onViewportRefit);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', onViewportRefit);
}
setupSimpleScrollCues();
renderHelpModalSteps();
topbarReady = true;
syncHelpVisibility();
syncTopbarLayout();

/* ---------- Zoom y desplazamiento en vista normal ---------- */
const STAGE_ZOOMS = [1, 1.5, 2, 3, 4];
let stageZoomIdx = 0;
let stageZoom = 1;
let stagePanX = 0;
let stagePanY = 0;
let stageBaseW = 0;
let stageBaseH = 0;

function applyStageTransform() {
  syncZoomPill();
  const busy = loading || exporting || tracking || !videoLoaded;
  if (!videoLoaded || !dispW || !dispH) {
    stageBaseW = 0;
    stageBaseH = 0;
    stageDisplayW = 0;
    stageDisplayH = 0;
    preview.style.width = '';
    preview.style.height = '';
    stage.style.transform = '';
    stage.style.setProperty('--stage-zoom', '1');
    stageZoomReset.textContent = '1×';
    stageZoomReset.setAttribute('aria-label', '1× · ' + tr('zoomReset'));
    stageZoomIn.disabled = true;
    stageZoomOut.disabled = true;
    stageZoomReset.disabled = true;
    stagePanLeft.disabled = true;
    stagePanRight.disabled = true;
    stagePanUp.disabled = true;
    stagePanDown.disabled = true;
    return;
  }
  const vpW = stageViewport.clientWidth;
  const vpH = stageViewport.clientHeight;
  if (vpW < 4 || vpH < 4) {
    const zLbl = (stageZoom % 1 === 0 ? stageZoom : stageZoom.toFixed(1)) + '×';
    stageZoomReset.textContent = zLbl;
    stageZoomReset.setAttribute('aria-label', zLbl + ' · ' + tr('zoomReset'));
    stageZoomIn.disabled = busy || stageZoomIdx >= STAGE_ZOOMS.length - 1;
    stageZoomOut.disabled = busy || stageZoomIdx <= 0;
    stageZoomReset.disabled = busy || stageZoomIdx === 0;
    stagePanLeft.disabled = busy || stageZoom <= 1;
    stagePanRight.disabled = busy || stageZoom <= 1;
    stagePanUp.disabled = busy || stageZoom <= 1;
    stagePanDown.disabled = busy || stageZoom <= 1;
    return;
  }
  const ar = dispW / dispH;
  if (vpW / vpH > ar) {
    stageBaseH = vpH;
    stageBaseW = stageBaseH * ar;
  } else {
    stageBaseW = vpW;
    stageBaseH = stageBaseW / ar;
  }
  const zoomW = stageBaseW * stageZoom;
  const zoomH = stageBaseH * stageZoom;
  stageDisplayW = zoomW;
  stageDisplayH = zoomH;
  preview.style.width = zoomW.toFixed(1) + 'px';
  preview.style.height = zoomH.toFixed(1) + 'px';
  const maxTx = stageZoom > 1 ? Math.max(0, (zoomW - vpW) / 2) : 0;
  const maxTy = stageZoom > 1 ? Math.max(0, (zoomH - vpH) / 2) : 0;
  const maxPanX = stageBaseW > 0 ? maxTx / stageBaseW : 0;
  const maxPanY = stageBaseH > 0 ? maxTy / stageBaseH : 0;
  stagePanX = stageZoom > 1 ? clamp(stagePanX, -maxPanX, maxPanX) : 0;
  stagePanY = stageZoom > 1 ? clamp(stagePanY, -maxPanY, maxPanY) : 0;
  const tx = stagePanX * stageBaseW;
  const ty = stagePanY * stageBaseH;
  stage.style.transform = (stageZoom > 1 && (Math.abs(tx) > 0.1 || Math.abs(ty) > 0.1))
    ? 'translate(' + tx.toFixed(1) + 'px, ' + ty.toFixed(1) + 'px)'
    : '';
  stage.style.setProperty('--stage-zoom', String(stageZoom));
  const zLbl = (stageZoom % 1 === 0 ? stageZoom : stageZoom.toFixed(1)) + '×';
  stageZoomReset.textContent = zLbl;
  stageZoomReset.setAttribute('aria-label', zLbl + ' · ' + tr('zoomReset'));
  stageZoomIn.disabled = busy || stageZoomIdx >= STAGE_ZOOMS.length - 1;
  stageZoomOut.disabled = busy || stageZoomIdx <= 0;
  stageZoomReset.disabled = busy || stageZoomIdx === 0;
  stagePanLeft.disabled = busy || maxTx < 1;
  stagePanRight.disabled = busy || maxTx < 1;
  stagePanUp.disabled = busy || maxTy < 1;
  stagePanDown.disabled = busy || maxTy < 1;
  if (engineOn && stageZoom > 1 && !playing && !activeScrubbing) requestDetail();
  else if (stageZoom <= 1) dropDetail();
}

function setStageZoomIdx(idx) {
  stageZoomIdx = clamp(idx, 0, STAGE_ZOOMS.length - 1);
  stageZoom = STAGE_ZOOMS[stageZoomIdx];
  applyStageTransform();
  renderOverlays();
  if (stageZoom > 1 && !playing) requestZoomResFrame(curTime, 120);
  else if (stageZoom <= 1) restoreBasePreviewRes();
}
function resetStageZoom() {
  stageZoomIdx = 0;
  stageZoom = 1;
  stagePanX = 0;
  stagePanY = 0;
  applyStageTransform();
  renderOverlays();
  restoreBasePreviewRes();
}
function panStage(dx, dy) {
  if (stageZoom <= 1) return;
  stagePanX += dx;
  stagePanY += dy;
  applyStageTransform();
}

stageZoomIn.onclick = () => setStageZoomIdx(stageZoomIdx + 1);
stageZoomOut.onclick = () => setStageZoomIdx(stageZoomIdx - 1);
stageZoomReset.onclick = resetStageZoom;
[
  [stagePanUp, 0, 0.14],
  [stagePanDown, 0, -0.14],
  [stagePanLeft, 0.14, 0],
  [stagePanRight, -0.14, 0]
].forEach(([el, dx, dy]) => bindRepeatNudge(el, () => panStage(dx, dy)));

let bgPanState = null;
stageViewport.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.layer-item, .path-node') || (stageZoom <= 1 && e.target.closest('.face-box'))) return;
  if (uiMode === 'simple' && playing) { pause(); return; }
  if (stageZoom <= 1 || pinchState || blockSingleTouch || !videoLoaded) return;
  e.preventDefault();
  bgPanState = { x: e.clientX, y: e.clientY, panX: stagePanX, panY: stagePanY };
  try { stageViewport.setPointerCapture(e.pointerId); } catch (err) {}
});
stageViewport.addEventListener('pointermove', (e) => {
  if (!bgPanState) return;
  const baseW = stageBaseW || preview.offsetWidth || 1;
  const baseH = stageBaseH || preview.offsetHeight || 1;
  stagePanX = bgPanState.panX + (e.clientX - bgPanState.x) / baseW;
  stagePanY = bgPanState.panY + (e.clientY - bgPanState.y) / baseH;
  applyStageTransform();
});
const endBgPan = () => { if (bgPanState && stageZoom > 1) requestDetail(); bgPanState = null; };
stageViewport.addEventListener('pointerup', endBgPan);
stageViewport.addEventListener('pointercancel', endBgPan);
stageViewport.addEventListener('lostpointercapture', endBgPan);

/* ---------- Historial global Deshacer / Rehacer ---------- */
const HISTORY_MAX = 40;
let historyStack = [];
let historyIdx = -1;
let historyRestoring = false;
let historyDebounceTimer = null;
let mediaUidSeq = 1;

function getMediaUid(media) {
  if (!media) return 0;
  if (!media._uid) media._uid = mediaUidSeq++;
  return media._uid;
}

function isMediaInHistory(media) {
  return historyStack.some(s => s.layers.some(l => l.media === media));
}

function buildSnapshot() {
  const data = layers.map((l) => ({
    id: l.id,
    type: l.type,
    censorMode: l.censorMode,
    censorShape: l.censorShape,
    censorStrength: l.censorStrength,
    censorAspect: l.censorAspect,
    voiceMode: l.voiceMode,
    voiceStyle: l.voiceStyle,
    voiceSeed: l.voiceSeed,
    emoji: l.emoji,
    text: l.text,
    font: l.font,
    color: l.color,
    stroke: l.stroke,
    fileName: l.fileName,
    file: l.file,
    media: l.media,
    mediaUid: getMediaUid(l.media),
    start: l.start,
    end: l.end,
    untouchedEnd: l.untouchedEnd,
    person: l.person || null,
    off: !!l.off,
    pos: { x: l.pos.x, y: l.pos.y, size: l.pos.size, rot: normDeg(l.pos.rot || 0) },
    animIn: normalizeAnimList(l.animIn, l.type === 'text', false),
    animOut: normalizeAnimList(l.animOut, l.type === 'text', true),
    animDur: l.animDur, animDurOut: l.animDurOut,
    motionCurve: normalizeMotionCurve(l.motionCurve),
    lostRanges: l.lostRanges ? l.lostRanges.map(r => r.slice()) : null,
    hiddenRanges: (l.hiddenRanges || []).map(r => r.slice()),
    keyframes: l.keyframes.map(k => ({ time: k.time, x: k.x, y: k.y, size: k.size, rot: normDeg(k.rot || 0) }))
  }));
  const sig = JSON.stringify({
    activeLayerId: activeLayerId,
    layers: data.map((d) => ({
      id: d.id, type: d.type, censorMode: d.censorMode, censorShape: d.censorShape,
      censorStrength: d.censorStrength, censorAspect: d.censorAspect,
      voiceMode: d.voiceMode, voiceStyle: d.voiceStyle, voiceSeed: d.voiceSeed,
      emoji: d.emoji, text: d.text, font: d.font, color: d.color, stroke: d.stroke,
      fileName: d.fileName, mediaUid: d.mediaUid, start: d.start, end: d.end, person: d.person, off: d.off,
      pos: d.pos, animIn: d.animIn, animOut: d.animOut, animDur: d.animDur, animDurOut: d.animDurOut, motionCurve: d.motionCurve, hiddenRanges: d.hiddenRanges, lostRanges: d.lostRanges, keyframes: d.keyframes
    }))
  });
  return { activeLayerId: activeLayerId, layers: data, sig: sig };
}

function updateHistoryButtons() {
  const busy = loading || exporting || tracking;
  undoBtn.disabled = busy || (historyIdx <= 0 && !historyDebounceTimer);
  redoBtn.disabled = busy || historyIdx >= historyStack.length - 1;
  if (appShell) appShell.classList.toggle('has-undo', !undoBtn.disabled);
}

function pushHistory() {
  resetMoveAllAnchor();
  if (historyRestoring) return;
  clearTimeout(historyDebounceTimer);
  historyDebounceTimer = null;
  const snap = buildSnapshot();
  if (historyIdx >= 0 && historyStack[historyIdx] && historyStack[historyIdx].sig === snap.sig) return;
  const dropped = historyStack.slice(historyIdx + 1);
  historyStack = historyStack.slice(0, historyIdx + 1);
  historyStack.push(snap);
  if (historyStack.length > HISTORY_MAX) dropped.push(historyStack.shift());
  historyIdx = historyStack.length - 1;
  dropped.forEach(s => s.layers.forEach(l => { if (l.type === 'image') releaseMedia(l.media); }));
  updateHistoryButtons();
  syncResultStaleUI();
  scheduleAutoDraft();
}

function scheduleHistory() {
  if (historyRestoring) return;
  clearTimeout(historyDebounceTimer);
  historyDebounceTimer = setTimeout(pushHistory, 350);
  updateHistoryButtons();
}

function applyHistorySnapshot(snap) {
  resetMoveAllAnchor();
  clearTimeout(historyDebounceTimer);
  historyDebounceTimer = null;
  if (!snap) return;
  historyRestoring = true;
  try {
    pause();
    layers.forEach(l => { if (l.el) l.el.remove(); });
    layers = [];
    activeLayerId = null;
    snap.layers.forEach((s) => {
      const l = createLayer(s.type, {
        censorMode: s.censorMode,
        censorShape: s.censorShape,
        censorStrength: s.censorStrength,
        censorAspect: s.censorAspect,
        voiceMode: s.voiceMode,
        voiceStyle: s.voiceStyle,
        voiceSeed: s.voiceSeed,
        start: s.start,
        end: s.end,
        untouchedEnd: s.untouchedEnd,
        value: s.type === 'emoji' ? s.emoji : s.text,
        media: s.type === 'image' ? s.media : null,
        file: s.type === 'image' ? s.file : null,
        fileName: s.fileName,
        animIn: s.animIn,
        animOut: s.animOut,
        animDur: s.animDur, animDurOut: s.animDurOut,
        motionCurve: normalizeMotionCurve(s.motionCurve),
        size: s.pos.size,
        rot: s.pos.rot,
        noSelect: true,
        skipHistory: true
      });
      l.id = s.id;
      if (l.el) l.el.dataset.id = String(s.id);
      if (s.id >= nextId) nextId = s.id + 1;
      l.font = s.font;
      l.color = s.color;
      l.stroke = s.stroke;
      l.start = s.start;
      l.end = s.untouchedEnd && duration > 0 ? duration : s.end;
      l.untouchedEnd = s.untouchedEnd;
      l.person = s.person || null;
      l.off = !!s.off;
      l.lostRanges = s.lostRanges ? s.lostRanges.map(r => r.slice()) : null;
      l.hiddenRanges = normalizeHiddenRanges(s.hiddenRanges, l.start, l.end);
      l.pos = { x: s.pos.x, y: s.pos.y, size: s.pos.size, rot: normDeg(s.pos.rot || 0) };
      l.keyframes = s.keyframes.map(k => ({ time: k.time, x: k.x, y: k.y, size: k.size, rot: normDeg(k.rot || 0) }));
      if (l.type !== 'image' && l.type !== 'censor' && l.type !== 'voice') updateLayerGraphic(l);
    });
    const targetId = snap.activeLayerId === null || layers.some(l => l.id === snap.activeLayerId)
      ? snap.activeLayerId
      : (layers[0] ? layers[0].id : null);
    editingHiddenIdx = -1;
    selectLayer(targetId);
    syncPositionsFromTime();
    renderTimeline();
    renderKfList();
    renderVisRanges();
    updateKfButtonState();
    updateVisAndSplitControls();
    renderOverlays();
    drawAudioWaveform();
    restartPreviewAudioIfPlaying();
    updateMuteHintUI();
  } finally {
    historyRestoring = false;
    updateHistoryButtons();
    syncResultStaleUI();
    onSelection();
    scheduleAutoDraft();
    sincronizaDedo();
    renderPeople();
  }
}

function undoAction() {
  if (loading || exporting || tracking) return;
  if (historyDebounceTimer) pushHistory();
  if (historyIdx <= 0) return;
  historyIdx--;
  applyHistorySnapshot(historyStack[historyIdx]);
  if (typeof openPane !== 'undefined' && openPane === 'faces') renderPeople();
  showStatus(tr('undoDone'));
  announceSR(tr('undoDone'));
}
function redoAction() {
  if (loading || exporting || tracking) return;
  if (historyDebounceTimer) pushHistory();
  if (historyIdx >= historyStack.length - 1) return;
  historyIdx++;
  applyHistorySnapshot(historyStack[historyIdx]);
  if (typeof openPane !== 'undefined' && openPane === 'faces') renderPeople();
  showStatus(tr('redoDone'));
  announceSR(tr('redoDone'));
}

undoBtn.onclick = undoAction;
redoBtn.onclick = redoAction;

window.addEventListener('keydown', (e) => {
  if (tourActive || exporting || tracking) return;
  const tag = e.target && e.target.tagName ? e.target.tagName : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    const k = (e.key || '').toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undoAction(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redoAction(); }
  }
});

/* ---------- Preferencia y modal de audio al exportar ---------- */
function getExportAudioPref() {
  try {
    const v = localStorage.getItem(EXPORT_AUDIO_PREF_KEY);
    if (v === 'ask' || v === 'with' || v === 'without') return v;
  } catch (e) {}
  return 'ask';
}
function applyExportAudioPref(val) {
  let mode = val;
  if (mode === 'ask' || mode === 'with' || mode === 'without') {
    try { localStorage.setItem(EXPORT_AUDIO_PREF_KEY, mode); } catch (e) {}
  } else {
    mode = getExportAudioPref();
  }
  if (exportAudioSeg) {
    exportAudioSeg.querySelectorAll('button[data-audio-val]').forEach((btn) => {
      const on = btn.dataset.audioVal === mode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  if (val) announceSR(tr('exportAudioLabel') + ': ' + tr(mode === 'with' ? 'exportAudioWith' : (mode === 'without' ? 'exportAudioWithout' : 'exportAudioAsk')));
}
if (exportAudioSeg) {
  exportAudioSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-audio-val]');
    if (!btn) return;
    applyExportAudioPref(btn.dataset.audioVal);
  });
}
function syncPendingExportNameFromInput() {
  if (!exportFilenameInput) return;
  const cleaned = sanitizeExportBase(exportFilenameInput.value);
  const suggested = exportFilenameInput.dataset.suggested || '';
  pendingCustomExportBase = (cleaned && cleaned !== suggested) ? cleaned : '';
}
if (exportFilenameInput) {
  exportFilenameInput.addEventListener('input', syncPendingExportNameFromInput);
  exportFilenameInput.addEventListener('change', syncPendingExportNameFromInput);
  exportFilenameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') exportFilenameInput.blur(); });
}
if (resultFilenameInput) {
  resultFilenameInput.addEventListener('input', () => applyResultFilename(resultFilenameInput.value, false));
  resultFilenameInput.addEventListener('change', () => applyResultFilename(resultFilenameInput.value, true));
  resultFilenameInput.addEventListener('blur', () => applyResultFilename(resultFilenameInput.value, true));
  resultFilenameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') resultFilenameInput.blur(); });
}
function hasActiveVoiceLayers() {
  return !!(VoiceFx && VoiceFx.activeVoiceLayers(layers).length > 0);
}
function collectExportGaps() {
  let offLayers = 0, lostGaps = 0, hiddenGaps = 0;
  let firstLost = null, firstOff = null, firstHidden = null;
  for (const l of layers) {
    if (l.off) {
      offLayers++;
      if (!firstOff || l.start < firstOff.time) firstOff = { layerId: l.id, time: l.start };
      continue;
    }
    if (l.type === 'voice') continue;
    if (Array.isArray(l.lostRanges)) {
      for (const r of l.lostRanges) {
        if (r && r.length >= 2 && r[1] > r[0]) {
          lostGaps++;
          if (!firstLost || r[0] < firstLost.time) firstLost = { layerId: l.id, time: r[0] };
        }
      }
    }
    if (Array.isArray(l.hiddenRanges)) {
      for (const r of l.hiddenRanges) {
        if (r && r.length >= 2 && r[1] > r[0]) {
          hiddenGaps++;
          if (!firstHidden || r[0] < firstHidden.time) firstHidden = { layerId: l.id, time: r[0] };
        }
      }
    }
  }
  const total = offLayers + lostGaps + hiddenGaps;
  return { total, offLayers, lostGaps, hiddenGaps, first: firstLost || firstOff || firstHidden };
}
function jumpToExportGap(gap) {
  if (!gap) return;
  if (uiMode === 'simple') applyUiMode('pro');
  selectLayer(gap.layerId);
  if (duration > 0) seekTo(clamp(gap.time, 0, duration));
  renderTimeline();
  renderVisRanges();
}
function openExportAudioModal() {
  if (exportFilenameInput) {
    const suggested = stripMp4Ext(peekNextExportName());
    exportFilenameInput.dataset.suggested = suggested;
    exportFilenameInput.value = pendingCustomExportBase || suggested;
  }
  if (exportAudioRememberChk) exportAudioRememberChk.checked = false;
  if (exportVoiceActiveWarn) exportVoiceActiveWarn.classList.toggle('hidden', !hasActiveVoiceLayers());
  const gaps = collectExportGaps();
  if (exportGapsWarn) {
    exportGapsWarn.classList.toggle('hidden', !gaps.total);
    if (gaps.total && exportGapsWarnText) exportGapsWarnText.textContent = tr('exportGapsWarn', { n: gaps.total });
  }
  openModalA11y(exportAudioModal);
}
function closeExportAudioModalFn() {
  if (exportAudioModal && !exportAudioModal.classList.contains('hidden')) closeModalA11y(exportAudioModal);
}
if (closeExportAudioModal) closeExportAudioModal.onclick = closeExportAudioModalFn;
if (exportFirstGapBtn) exportFirstGapBtn.onclick = () => {
  const gaps = collectExportGaps();
  closeExportAudioModalFn();
  jumpToExportGap(gaps.first);
};
if (closePhotoExportModal) closePhotoExportModal.onclick = closePhotoExportModalFn;
if (photoExportModal) photoExportModal.addEventListener('click', (e) => { if (e.target === photoExportModal) closePhotoExportModalFn(); });
if (photoExportFilenameInput) {
  const syncPhotoName = () => {
    const cleaned = sanitizeExportBase(photoExportFilenameInput.value);
    const suggested = photoExportFilenameInput.dataset.suggested || '';
    pendingCustomExportBase = (cleaned && cleaned !== suggested) ? cleaned : '';
  };
  photoExportFilenameInput.addEventListener('input', syncPhotoName);
  photoExportFilenameInput.addEventListener('change', syncPhotoName);
  photoExportFilenameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') photoExportFilenameInput.blur(); });
}
if (photoLoopsInput) {
  photoLoopsInput.addEventListener('input', () => {
    const cyc = getPhotoAnimCycleDur() || 1;
    const raw = Number(photoLoopsInput.value);
    if (Number.isFinite(raw) && raw >= 1 && raw <= 10 && photoLoopsInfo) {
      photoLoopsInfo.textContent = tr('photoLoopsInfo', { n: Math.round(raw), s: clamp(cyc * Math.round(raw), 0.4, 60).toFixed(1) });
    }
  });
  photoLoopsInput.addEventListener('change', updatePhotoLoopsInfo);
}
if (photoLoopsMinus) photoLoopsMinus.onclick = () => { if (photoLoopsInput) { photoLoopsInput.value = String(clamp((Number(photoLoopsInput.value) || 3) - 1, 1, 10)); updatePhotoLoopsInfo(); } };
if (photoLoopsPlus) photoLoopsPlus.onclick = () => { if (photoLoopsInput) { photoLoopsInput.value = String(clamp((Number(photoLoopsInput.value) || 3) + 1, 1, 10)); updatePhotoLoopsInfo(); } };
if (photoExportStaticBtn) {
  photoExportStaticBtn.onclick = async () => {
    closePhotoExportModalFn();
    await exportPhotoStatic();
  };
}
if (photoExportVideoBtn) {
  photoExportVideoBtn.onclick = async () => {
    const loops = photoLoopsInput ? clamp(Math.round(Number(photoLoopsInput.value) || 3), 1, 10) : 3;
    closePhotoExportModalFn();
    await exportPhotoAnimatedMp4(loops);
  };
}
if (exportAudioModal) exportAudioModal.addEventListener('click', (e) => { if (e.target === exportAudioModal) closeExportAudioModalFn(); });
if (exportWithoutAudioBtn) {
  exportWithoutAudioBtn.onclick = async () => {
    const remember = !!(exportAudioRememberChk && exportAudioRememberChk.checked);
    closeExportAudioModalFn();
    if (hasActiveVoiceLayers()) {
      if (!(await showConfirmDialog(tr('exportNoAudioVoiceWarn')))) {
        openExportAudioModal();
        if (exportAudioRememberChk) exportAudioRememberChk.checked = remember;
        return;
      }
    }
    if (remember) applyExportAudioPref('without');
    startLocalExport(false);
  };
}
if (exportWithAudioBtn) {
  exportWithAudioBtn.onclick = () => {
    if (exportAudioRememberChk && exportAudioRememberChk.checked) applyExportAudioPref('with');
    closeExportAudioModalFn();
    startLocalExport(true);
  };
}

/* ---------- Botón quitar vídeo y gesto deslizar arriba/abajo en barra de capas ---------- */
clearWorkBtn.onclick = openResetModal;
closeResetModal.onclick = closeResetModalFn;
resetCancelBtn.onclick = closeResetModalFn;
resetModal.addEventListener('click', (e) => { if (e.target === resetModal) closeResetModalFn(); });
resetVideoOnlyBtn.onclick = async () => {
  closeResetModalFn();
  await clearLoadedVideoUI();
  showStatus(tr('videoRemovedStatus'), 'ok');
  announceSR(tr('videoRemovedStatus'));
};
resetAllBtn.onclick = async () => {
  closeResetModalFn();
  const oldLayers = layers.slice();
  const mediaToFree = new Set();
  oldLayers.forEach((l) => {
    if (l.el) l.el.remove();
    if (l.type === 'image' && l.media) mediaToFree.add(l.media);
  });
  historyStack.forEach((s) => s.layers.forEach((l) => {
    if (l.type === 'image' && l.media) mediaToFree.add(l.media);
  }));
  layers = [];
  activeLayerId = null;
  historyStack = [];
  historyIdx = -1;
  mediaToFree.forEach((m) => releaseMedia(m));
  clearPeople();
  await clearLoadedVideoUI();
  selectLayer(null);
  syncSegmentedControls();
  pushHistory();
  hideDraftBanner();
  clearAutoDraft();
  showStatus(tr('allClearedStatus'), 'ok');
  announceSR(tr('allClearedStatus'));
};



(function attachPanelSwipe() {
  const sidepanel = document.querySelector('.sidepanel');
  const workspaceEl = document.querySelector('.workspace');
  const timelineBox = document.querySelector('.timeline-box');
  const layerBar = document.querySelector('.layer-bar');
  if (!sidepanel || !workspaceEl) return;
  let suppressClick = false;
  let snapping = false;
  let active = false;
  let locked = false;
  let pointerId = null;
  let sourceEl = null;
  let fromExpanded = false;
  let startX = 0, startY = 0, lastY = 0, lastTime = 0, vy = 0;
  let expandedTop = 0, maxTravel = 1, startOffset = 0, curY = 0;
  let snapTimer = 0;

  function cleanupInline() {
    if (snapTimer) { clearTimeout(snapTimer); snapTimer = 0; }
    sidepanel.classList.remove('is-dragging', 'is-snapping');
    sidepanel.style.top = '';
    sidepanel.style.transform = '';
    workspaceEl.style.opacity = '';
    workspaceEl.style.transition = '';
    appShell.classList.remove('is-panel-dragging');
  }

  function finishSnap(targetExpanded) {
    if (!snapping && !panelDragActive) return;
    cleanupInline();
    panelDragActive = false;
    snapping = false;
    setPanelMax(targetExpanded);
    setTimeout(() => { suppressClick = false; }, 120);
  }

  function abortImmediate(targetExpanded) {
    active = false;
    locked = false;
    pointerId = null;
    sourceEl = null;
    if (!panelDragActive && !snapping) return;
    cleanupInline();
    panelDragActive = false;
    snapping = false;
    setPanelMax(targetExpanded);
    suppressClick = false;
  }

  function lockDrag(e) {
    locked = true;
    panelDragActive = true;
    suppressClick = true;
    if (sourceEl && pointerId !== null) {
      try { sourceEl.setPointerCapture(pointerId); } catch (err) {}
    }
    appShell.classList.add('is-panel-dragging');
    if (!fromExpanded) {
      const collapsedTop = sidepanel.offsetTop;
      const stageH = stageWrap.offsetHeight;
      const tlH = timelineBox ? timelineBox.offsetHeight : 0;
      expandedTop = Math.max(0, collapsedTop - stageH - tlH);
      maxTravel = Math.max(80, collapsedTop - expandedTop);
      startOffset = maxTravel;
      sidepanel.classList.add('is-dragging');
      sidepanel.style.top = expandedTop + 'px';
      curY = startOffset;
      sidepanel.style.transform = 'translate3d(0,' + curY.toFixed(1) + 'px,0)';
    } else {
      expandedTop = sidepanel.offsetTop;
      sidepanel.classList.add('is-dragging');
      sidepanel.style.top = expandedTop + 'px';
      sidepanel.style.transform = 'translate3d(0,0,0)';
      appShell.classList.remove('panel-max');
      applyStageTransform();
      renderOverlays();
      const collapsedTop = workspaceEl.offsetHeight;
      maxTravel = Math.max(80, collapsedTop - expandedTop);
      startOffset = 0;
      curY = 0;
    }
    lastY = e.clientY;
    lastTime = performance.now();
    vy = 0;
  }

  function onMove(e) {
    if (!active || snapping || (pointerId !== null && e.pointerId !== pointerId)) return;
    if (exporting || tracking || isWide()) { abortImmediate(fromExpanded); return; }
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!locked) {
      if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      if (Math.abs(dx) * 1.2 >= Math.abs(dy)) { active = false; pointerId = null; sourceEl = null; return; }
      const validDir = (!fromExpanded && dy < -8) || (fromExpanded && dy > 8);
      if (!validDir) { active = false; pointerId = null; sourceEl = null; return; }
      lockDrag(e);
    }
    const now = performance.now();
    const dt = Math.max(1, now - lastTime);
    const instVy = (e.clientY - lastY) / dt;
    vy = vy * 0.6 + instVy * 0.4;
    lastY = e.clientY;
    lastTime = now;
    const rawY = startOffset + dy;
    if (rawY < 0) curY = Math.max(-14, rawY * 0.14);
    else if (rawY > maxTravel) curY = maxTravel + Math.min(14, (rawY - maxTravel) * 0.14);
    else curY = rawY;
    sidepanel.style.transform = 'translate3d(0,' + curY.toFixed(1) + 'px,0)';
    const p = clamp(1 - curY / maxTravel, 0, 1);
    workspaceEl.style.opacity = (1 - p * 0.42).toFixed(3);
  }

  function onEnd(e) {
    if (!active || (pointerId !== null && e.pointerId !== undefined && e.pointerId !== pointerId)) return;
    active = false;
    pointerId = null;
    sourceEl = null;
    if (!locked) return;
    locked = false;
    let targetExpanded = fromExpanded;
    if (e.type !== 'pointercancel') {
      if (!fromExpanded) {
        const pulled = maxTravel - curY;
        targetExpanded = (pulled > maxTravel * 0.28) || (vy < -0.4 && pulled > 28);
      } else {
        const pulled = curY;
        targetExpanded = !((pulled > maxTravel * 0.25) || (vy > 0.4 && pulled > 28));
      }
    }
    const finalY = targetExpanded ? 0 : maxTravel;
    snapping = true;
    sidepanel.classList.add('is-snapping');
    workspaceEl.style.transition = 'opacity 0.22s ease';
    workspaceEl.style.opacity = '';
    void sidepanel.offsetWidth;
    sidepanel.style.transform = 'translate3d(0,' + finalY.toFixed(1) + 'px,0)';
    let done = false;
    const complete = () => {
      if (done) return;
      done = true;
      sidepanel.removeEventListener('transitionend', onTransEnd);
      finishSnap(targetExpanded);
    };
    const onTransEnd = (ev) => {
      if (ev.target === sidepanel && ev.propertyName === 'transform') complete();
    };
    const durStr = window.getComputedStyle ? getComputedStyle(sidepanel).transitionDuration : '0.24s';
    const durMs = parseFloat(durStr) * (durStr.endsWith('ms') ? 1 : 1000);
    if (!durMs || durMs <= 0) {
      requestAnimationFrame(complete);
    } else {
      sidepanel.addEventListener('transitionend', onTransEnd);
      snapTimer = setTimeout(complete, 280);
    }
  }

  const attach = (el) => {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      if (exporting || tracking || isWide() || panelDragActive || snapping) return;
      if (e.target.closest('#addLayerToggle, #panelMaxBtn')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      active = true;
      locked = false;
      pointerId = e.pointerId;
      sourceEl = el;
      fromExpanded = panelMax;
      startX = e.clientX;
      startY = e.clientY;
      lastY = e.clientY;
      lastTime = performance.now();
      vy = 0;
    }, { passive: true });
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerup', onEnd, { passive: true });
    el.addEventListener('pointercancel', onEnd, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (locked && e.cancelable) e.preventDefault();
    }, { passive: false });
  };
  attach(panelGrab);
  attach(layerBar);
  if (layerBar) {
    layerBar.addEventListener('click', (e) => {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }
  window.addEventListener('resize', () => {
    if (panelDragActive || snapping) abortImmediate(fromExpanded);
  });
})();
 
$('exportReviewBtn').onclick = () => { closeExportAudioModalFn(); reviewUncoveredFaces(); };
if (exportCoverVoiceBtn) exportCoverVoiceBtn.onclick = async () => {
  closeExportAudioModalFn();
  if (uiMode !== 'simple') { addVoiceLayer(); return; }
  const c = await showChoiceDialog(tr('voiceHelp'), 'voiceDisguise', 'voiceMute');
  if (!c) { openExportAudioModal(); return; }
  if (c === 'ok') { startLocalExport(false); return; }
  if (audioMode !== 'webaudio') { showAlertDialog(tr('errAudioBrowserUnsupported')); return; }
  const v = createLayer('voice', { start: 0, end: duration, untouchedEnd: true, voiceMode: 'disguise', skipHistory: true, noSelect: true });
  try { await startLocalExport(true); } finally { dropLayer(v); drawAudioWaveform(); }
};
$('wipeBtn').onclick = async () => {
  if (loading || exporting || tracking) return;
  closeSettingsModalFn();
  if (!(await showConfirmDialog(tr('wipeConfirm')))) return;
  clearTimeout(autoDraftTimer);
  autoDraftTimer = null;
  try { localStorage.clear(); } catch (e) {}
  try { sessionStorage.clear(); } catch (e) {}
  const dbs = new Set([PROJ_DB_NAME]);
  try {
    if (indexedDB.databases) {
      for (const d of await indexedDB.databases()) if (d && d.name) dbs.add(d.name);
    }
  } catch (e) {}
  for (const name of dbs) {
    await new Promise((ok) => {
      try { const q = indexedDB.deleteDatabase(name); q.onsuccess = q.onerror = q.onblocked = ok; } catch (e) { ok(); }
    });
  }
  lastOpfsFileName = null;
  await cleanupOrphanOpfsFiles(true);
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
  location.reload();
};
applyTheme();
applyContrast();
applyTextScale();
applyStartModePref();
applyExportAudioPref();
applyLanguage();
applyUiMode(resolveInitialUiMode(), false);
updateMuteUI();
checkFaceModelCached().then(() => {
  if (!envOk || videoLoaded) return;
  let hiddenPref = false;
  try { hiddenPref = localStorage.getItem(HIDE_AIRPLANE_TIP_KEY) === '1'; } catch (e) {}
  if (!hiddenPref) {
    openAirplaneModal();
  } else if (isTourShowOnStart()) {
    requestAnimationFrame(() => startTour(0));
  }
});
updatePathToggleUI();
selectLayer(null);
pushHistory();
initAutoDraft();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && autoDraftTimer) scheduleAutoDraft(true);
});
window.addEventListener('pagehide', () => {
  if (autoDraftTimer) scheduleAutoDraft(true);
});
setBusyUI(false);
updateTimeUI();
})();
