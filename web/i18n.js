/* Copyright 2026 Adolfo Mallenco. PolyForm Strict 1.0.0, ver LICENSE. */
(function () {
  'use strict';

  var STORAGE_KEY = 'anonify_lang_v1';
  var LANG_VER = '1.52';

  var LANGS = [
    { code: 'oc', name: 'Occitan (aranés)' },
    { code: 'ast', name: 'Asturianu' },
    { code: 'id', name: 'Bahasa Indonesia' },
    { code: 'ca', name: 'Català' },
    { code: 'cs', name: 'Čeština' },
    { code: 'cy', name: 'Cymraeg' },
    { code: 'da', name: 'Dansk' },
    { code: 'de', name: 'Deutsch' },
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Español' },
    { code: 'eu', name: 'Euskara' },
    { code: 'fr', name: 'Français' },
    { code: 'ga', name: 'Gaeilge' },
    { code: 'gd', name: 'Gàidhlig' },
    { code: 'gl', name: 'Galego' },
    { code: 'it', name: 'Italiano' },
    { code: 'hu', name: 'Magyar' },
    { code: 'nl', name: 'Nederlands' },
    { code: 'nb', name: 'Norsk (Bokmål)' },
    { code: 'pl', name: 'Polski' },
    { code: 'pt', name: 'Português (Portugal)' },
    { code: 'pt-BR', name: 'Português (Brasil)' },
    { code: 'ro', name: 'Română' },
    { code: 'fi', name: 'Suomi' },
    { code: 'sv', name: 'Svenska' },
    { code: 'vi', name: 'Tiếng Việt' },
    { code: 'tr', name: 'Türkçe' },
    { code: 'nl-BE', name: 'Vlaams (België)' },
    { code: 'el', name: 'Ελληνικά' },
    { code: 'ru', name: 'Русский' },
    { code: 'uk', name: 'Українська' },
    { code: 'he', name: 'עברית', rtl: true },
    { code: 'ar', name: 'العربية', rtl: true },
    { code: 'hi', name: 'हिन्दी' },
    { code: 'th', name: 'ไทย' },
    { code: 'ko', name: '한국어' },
    { code: 'ja', name: '日本語' },
    { code: 'zh', name: '中文 (简体)' },
    { code: 'zh-TW', name: '繁體中文' }
  ];

  var DICT = {
    es: {
  "video": "Foto/Vídeo",
  "save": "Guardar",
  "localBadge": "100 % local",
  "localBadgeTitle": "Todo se procesa en tu dispositivo. Nada se sube a ningún servidor.",
  "export": "Exportar",
  "settings": "Configuración",
  "settingsTitle": "Configuración",
  "emptyTitle": "Elige un vídeo o una foto",
  "emptySub": "Se procesa solo en tu dispositivo, sin subir nada y eliminando metadatos (EXIF y ubicación).",
  "chooseVideo": "Elegir vídeo o foto",
  "noVideo": "Sin archivo cargado",
  "addPoint": "+ Punto",
  "removePoint": "− Punto",
  "noLayersChip": "Sin capas: pulsa +",
  "timelineEmpty": "Añade una capa con + Censura, + Emoji, + Texto, + Img/GIF o + Voz",
  "previewTag": "Vista previa",
  "outOfRange": "Fuera de su tramo",
  "zoomAll": "Todo",
  "pointWord": "Punto",
  "cancel": "Cancelar",
  "downloadMp4": "Descargar MP4",
  "saveShare": "Guardar / Compartir",
  "withAudio": "con audio",
  "noAudio": "sin audio",
  "addLayer": "Añadir capa",
  "censor": "Censura",
  "emoji": "Emoji",
  "text": "Texto",
  "imgGif": "Img/GIF",
  "sideEmptyTitle": "Añade una capa",
  "sideEmptySub": "Para editar una capa existente, tócala en la vista previa o en la fila de capas de arriba.",
  "selLayer": "Capa seleccionada",
  "selCensor": "Censura seleccionada",
  "selEmoji": "Emoji seleccionado",
  "selText": "Texto seleccionado",
  "selImage": "Imagen / GIF seleccionado",
  "blur": "Desenfoque",
  "pixel": "Pixelado",
  "noise": "Ruido",
  "oval": "Óvalo",
  "rect": "Rectángulo",
  "strength": "Intensidad",
  "aspect": "Proporción",
  "keyboard": "Teclado",
  "catalog": "Catálogo",
  "textPlaceholder": "Escribe tu texto…",
  "fontModern": "Moderna",
  "fontImpact": "Impact",
  "fontElegant": "Elegante",
  "fontFun": "Divertida",
  "fontMono": "Máquina",
  "strokeBlack": "Borde negro",
  "strokeWhite": "Borde blanco",
  "strokeNone": "Sin borde",
  "changeFile": "Cambiar archivo",
  "trackFace": "Seguir cara",
  "trackSmooth": "Pocos puntos",
  "trackNormal": "Normal",
  "trackFine": "Preciso",
  "undo": "Deshacer",
  "duplicate": "Duplicar",
  "delete": "Eliminar",
  "points": "Puntos",
  "effects": "Efectos",
  "precision": "Precisión",
  "reduce": "Reducir",
  "clear": "Limpiar",
  "animIn": "Entrada",
  "animOut": "Salida",
  "animNone": "Ninguno",
  "animFade": "Fundido",
  "animZoom": "Zoom",
  "animPop": "Rebote",
  "animSlideUp": "Subir",
  "animSlideDown": "Bajar",
  "animSlideLeft": "Desde izq.",
  "animSlideRight": "Desde der.",
  "duration": "Duración",
  "size": "Tamaño",
  "addEmojiTitle": "Añadir emoji",
  "emojiPlaceholder": "Toca la tecla de emojis del teclado",
  "emojiHint": "Abre el teclado de emojis de tu dispositivo y toca el emoji que quieras (solo admite emojis).",
  "viewCatalog": "Ver catálogo",
  "projectsTitle": "Guardar y cargar proyectos",
  "projectNamePlaceholder": "Nombre del proyecto…",
  "exportFile": "Exportar archivo",
  "importFile": "Importar archivo",
  "projNote": "Todo se guarda en tu navegador o en un archivo local .json, incluidas imágenes y GIFs. El vídeo o la foto nunca se guarda ni se sube.",
  "projEmpty": "No hay proyectos guardados en este navegador todavía.",
  "load": "Cargar",
  "update": "Actualizar",
  "layerSingular": "capa",
  "layerPlural": "capas",
  "catFaces": "Caras",
  "catAnimals": "Animales",
  "catHearts": "Corazones",
  "catObjects": "Objetos",
  "catFun": "Diversión",
  "catSymbols": "Símbolos",
  "languageLabel": "Idioma",
  "privacyTitle": "Privacidad y modo avión",
  "privacyText": "Nada sale de tu dispositivo. Una vez cargada la página, puedes activar el modo avión y seguir eligiendo vídeos o fotos, editando y exportando sin conexión. El seguimiento automático de caras (~15–20 MB) y el codificador de audio opcional para tapar voces (~2 MB) se descargan localmente la primera vez si hacen falta.",
  "airplaneReadyBtn": "Preparar modo avión completo",
  "airplaneDownloading": "Descargando archivos locales (~15–22 MB)…",
  "airplaneReadyOk": "Los archivos locales (seguimiento de caras y codificador de audio si tu navegador lo necesita) ya están guardados en tu dispositivo. Ya tienes todas las funciones listas en modo avión.",
  "airplaneOfflineErr": "No se pudo descargar (¿estás sin conexión?). Conéctate una vez para prepararlo.",
  "helpFlow": "<b>1.</b> Elige tu vídeo o foto · <b>2.</b> Añade las capas que quieras · <b>3.</b> Ajusta posición, tamaño o seguimiento · <b>4.</b> Exporta.",
  "helpPrivacy": "Privacidad total: ningún archivo sale de tu dispositivo y al exportar se eliminan los metadatos (EXIF, ubicación, cámara y fecha), incluso sin añadir capas. Una vez cargada la web, puedes activar el modo avión y seguirá funcionando.",
  "videoReady": "Vídeo listo",
  "exportDone": "¡Vídeo exportado en tu dispositivo! Nada ha salido de él.",
  "exportCancelled": "Exportación cancelada.",
  "trackDone": "Seguimiento completado: {n} puntos creados.",
  "trackNoFace": "No se detectó ninguna cara cerca de la capa en este tramo.",
  "trackCancelled": "Seguimiento cancelado.",
  "trackUndone": "Seguimiento deshecho.",
  "loadVideoFirst": "Carga un vídeo o una foto primero.",
  "noLayersExportConfirm": "No has añadido capas. ¿Exportar el vídeo igualmente sin metadatos (ubicación, modelo ni fecha)?",
  "pathVisible": "Trayectoria visible.",
  "pathEmptyHint": "Trayectoria activada (añade 2 o más puntos o usa «Seguir cara» para ver el recorrido).",
  "pathHidden": "Trayectoria oculta.",
  "pointsReset": "Puntos reiniciados (puedes pulsar Deshacer).",
  "pointsReduced": "Puntos reducidos: de {a} a {b}.",
  "pointsAlreadySimple": "Los puntos actuales ya están muy simplificados ({n}).",
  "onlyEmojisHint": "Solo se admiten emojis (usa la tecla de emojis del teclado o Catálogo).",
  "close": "Cerrar",
  "themeLabel": "Tema",
  "themeAuto": "Auto",
  "themeDark": "Oscuro",
  "themeLight": "Claro",
  "airplaneReadyBadge": "Todas las funciones listas sin conexión",
  "animTypeChar": "Letra a letra",
  "animTypeWord": "Palabra a palabra",
  "rotation": "Rotación",
  "resetRotation": "Restablecer rotación (0°)",
  "backToVideo": "Volver a la vista previa",
  "airplaneModalBody": "Todo el procesado ocurre en tu móvil u ordenador, sin subir nada a ningún servidor. No hace falta desconectarse, pero si quieres quedarte aún más tranquilo, ahora que la web ya ha cargado puedes activar el modo avión antes de elegir tu vídeo o foto y trabajar igualmente sin conexión.",
  "airplaneModalFaceNote": "Si además quieres todas las funciones sin conexión (seguir caras automáticamente y tapar voces en cualquier navegador), guarda antes estos archivos locales (~20–22 MB) y luego activa el modo avión. Si solo vas a tapar caras a mano o exportar sin audio, no hace falta bajar nada.",
  "dontShowAgain": "No volver a mostrar este aviso",
  "airplaneGotIt": "Entendido",
  "tourBtnTitle": "Tutorial paso a paso",
  "tourBtnLabel": "Tutorial",
  "emptyTourBtn": "¿Primera vez? Ver guía rápida",
  "settingsTourBtn": "Ver tutorial paso a paso",
  "tourSkip": "Saltar",
  "tourPrev": "Anterior",
  "tourNext": "Siguiente",
  "tourDone": "¡Empezar!",
  "tourStep1Title": "1. Elige vídeo o foto",
  "tourStep1Body": "Pulsa aquí para cargar un vídeo o una foto. En Modo Sencillo busca y tapa caras automáticamente en tu dispositivo. Nada se sube.",
  "tourStep2Title": "2. Modo Sencillo o Avanzado",
  "tourStep2Body": "Cambia entre Modo Sencillo (piloto automático con un toque) y Modo Avanzado (capas manuales: censura, texto, emojis, imágenes/GIFs y voz). Al cambiar de modo se conserva lo ya tapado.",
  "tourStep3Title": "3. Coloca, redimensiona y rota",
  "tourStep3Body": "En Sencillo, toca cada cara para taparla o mostrarla. En Avanzado, arrastra, redimensiona y rota cada capa sobre la foto o el vídeo.",
  "tourStep4Title": "4. Cuándo aparece (en vídeo)",
  "tourStep4Body": "En vídeos, desliza la tira o línea vertical para recortar bordes, dividir capas o añadir huecos ocultos. En fotos, todo se aplica directo a la imagen.",
  "tourStep5Title": "5. Sigue el movimiento",
  "tourStep5Body": "En vídeos, el seguimiento sigue a cada persona. En Avanzado puedes cambiar el tipo de una capa ya seguida (Censura, Emoji, Texto o Img/GIF) conservando sus puntos.",
  "tourStep6Title": "6. Guarda tu proyecto",
  "tourStep6Body": "Pulsa el disquete para guardar capas y puntos en el navegador o en .json. Además se guarda un borrador automático local (sin archivo ni nombre).",
  "tourStep7Title": "7. Exporta en tu dispositivo",
  "legalLink": "Privacidad y licencias",
  "settingsLegalBtn": "Privacidad, aviso legal y licencias",
  "legalModalTitle": "Privacidad, aviso legal y licencias",
  "legalPrivacyHeading": "Privacidad y cookies",
  "legalTermsHeading": "Uso responsable y sin garantía",
  "legalTermsBody": "Esta herramienta se ofrece «tal cual», sin garantías de ningún tipo. Revisa siempre el archivo exportado antes de compartirlo y asegúrate de contar con los derechos o permisos necesarios sobre el contenido.",
  "legalLicensesHeading": "Licencias de código abierto",
  "legalMediabunnyDesc": "Demux/mux MP4 y MOV en navegador (sin modificar). Licencia MPL-2.0 — código fuente:",
  "legalMediapipeDesc": "Detección facial local y modelo BlazeFace / BlazePose (Google LLC). Licencia Apache-2.0 — código fuente:",
  "legalOwnDesc": "El resto del código, el procesado de voz, el decodificador GIF y los iconos vectoriales son propios de Anonify. La codificación de vídeo usa WebCodecs nativo del navegador y los emojis provienen del sistema operativo.",
  "legalFullTextBtn": "Ver textos completos de licencias (THIRD-PARTY-LICENSES.txt)",
  "tourShowOnStart": "Mostrar tutorial al inicio",
  "undoAction": "Deshacer último cambio",
  "redoAction": "Rehacer cambio",
  "undoDone": "Último cambio deshecho.",
  "redoDone": "Cambio rehecho.",
  "stageZoomTools": "Zoom y desplazamiento",
  "zoomIn": "Ampliar",
  "zoomOut": "Alejar",
  "zoomReset": "Restablecer zoom (1×)",
  "panUp": "Desplazar arriba",
  "panDown": "Desplazar abajo",
  "panLeft": "Desplazar izquierda",
  "panRight": "Desplazar derecha",
  "previewScrubAria": "Barra de progreso del vídeo",
  "animCombineHint": "Puedes activar varios efectos a la vez (p. ej. Letra a letra + Fundido + Rebote).",
  "airplaneModalTitleLocal": "Tus fotos y vídeos nunca salen de tu dispositivo",
  "tourStep7BodyLocal": "Pulsa Exportar para crear JPG/PNG en fotos (o MP4 en bucle si añadiste un GIF animado) y MP4 en vídeos, sin subir nada y eliminando EXIF, GPS, cámara y fecha incluso sin añadir capas. En equipos modestos el vídeo puede ir más lento.",
  "legalPrivacyBodyLocal": "Todo el procesado de vídeo, audio, imágenes y detección facial ocurre exclusivamente en tu navegador y ningún archivo sale de tu dispositivo. No hay cookies publicitarias ni de analítica; el almacenamiento local guarda idioma, tema, preferencias, proyectos guardados, un borrador automático de capas (sin el archivo ni su nombre) y archivos para uso sin conexión.",
  "contrastLabel": "Contraste",
  "contrastAuto": "Auto",
  "contrastNormal": "Normal",
  "contrastHigh": "Alto",
  "textScaleLabel": "Tamaño de texto",
  "textScaleNormal": "Normal",
  "textScaleLarge": "Grande",
  "textScaleXL": "Muy grande",
  "exportPrep": "Preparando codificador local…",
  "exportFrameProgress": "Exportando fotograma {cur} / {total} (local)…",
  "exportRetryCompat": "Reintentando en modo compatible…",
  "exportRetryNoAudio": "Reintentando sin audio…",
  "exportFinalizing": "Finalizando MP4…",
  "exportErr": "Error en la exportación: {msg}",
  "resultAudioOrig": "audio original (sin recomprimir)",
  "exportResReduced": "La resolución se ha reducido a {w}×{h} porque este dispositivo no puede codificar la original.",
  "errCannotEncode": "Este navegador no puede codificar vídeo H.264/HEVC con WebCodecs.",
  "exportAudioIncompat": "El códec de audio original no es compatible con MP4: se exporta sin audio.",
  "exportAudioDiscarded": "La pista de audio se ha descartado ({reason}): se exporta sin audio.",
  "exportAudioFallback": "La pista de audio falló ({msg}). Se ha exportado el vídeo sin audio.",
  "errInvalidConv": "Conversión no válida ({reasons}).",
  "errEmptyOutput": "La salida está vacía.",
  "shareErr": "No se pudo compartir ({msg}). Usa «Descargar MP4».",
  "audioTrackWord": "audio",
  "preparingEllipsis": "Preparando…",
  "navLento": "A este navegador le faltan funciones de vídeo que Anonify necesita y puede ir a saltos. En Chrome o Brave va mejor.",
  "updCheck": "Buscar actualizaciones",
  "updNone": "Ya tienes la última versión",
  "openVideoLocal": "Abriendo vídeo (local)…",
  "openReadContainer": "Leyendo contenedor…",
  "errNoVideoTrack": "No se encontró ninguna pista de vídeo en el archivo.",
  "openCheckCodec": "Comprobando códec…",
  "unknownCodec": "códec desconocido",
  "errCannotDecode": "Este navegador no puede decodificar el vídeo ({codec}).",
  "errHevcHint": "Tu navegador no decodifica HEVC (H.265). Prueba con Chrome/Edge o Safari con aceleración por hardware, o desactiva HEVC / H.265 en los ajustes de la cámara.",
  "openReadDims": "Leyendo dimensiones y rotación…",
  "openCalcDur": "Calculando duración…",
  "errNoDuration": "No se pudo determinar la duración del vídeo.",
  "openAnalyzeFrames": "Analizando fotogramas…",
  "openPrepAudio": "Preparando audio…",
  "openBuildPreview": "Generando vista previa…",
  "openFirstFrame": "Decodificando primer fotograma…",
  "openVideoErr": "Error al abrir el vídeo: {msg}",
  "faceSwitchCpu": "Cambiando detector de caras a CPU…",
  "errFaceInit": "No se pudo inicializar el detector de caras.",
  "trackMoveBeforeEnd": "Sitúa el cabezal antes del final de la barra de esta capa para seguir la cara.",
  "trackPrep": "Preparando seguimiento local…",
  "trackProgress": "Siguiendo cara {cur} / {total} (local)…",
  "trackErr": "Error en el seguimiento facial: {msg}",
  "decodingImage": "Decodificando imagen {name}…",
  "imageReady": "Imagen lista",
  "gifLoadedInfo": "GIF animado cargado: {n} fotogramas, {s} s por ciclo (se repetirá en bucle).",
  "openImageErr": "No se pudo abrir la imagen: {msg}",
  "errReadImage": "Error leyendo imagen",
  "animFramesInfo": "animado ({n} fotogramas)",
  "bannerHttps": "Esta aplicación requiere HTTPS (conexión cifrada): el navegador solo activa WebCodecs en contextos seguros. Ábrela desde {url}.",
  "bannerNoWebCodecs": "Tu navegador no soporta WebCodecs (VideoDecoder/VideoEncoder). Actualiza a Safari 16.4+ (iOS/macOS), Chrome/Edge 94+ o Firefox 130+. Recuerda que también requiere HTTPS.",
  "bannerNoMediabunny": "No se pudo cargar la librería local mediabunny.min.js.",
  "expandPanel": "Ampliar el panel de ajustes",
  "showPath": "Mostrar trayectoria de movimiento",
  "hidePath": "Ocultar trayectoria de movimiento",
  "pointAtTime": "Punto · {t} s",
  "defaultTextSample": "¡Hola!",
  "loadingEllipsis": "Cargando…",
  "unnamed": "Sin nombre",
  "projectDefaultPrefix": "Proyecto",
  "errInvalidConfig": "Archivo de configuración no válido.",
  "errLoadProj": "Error al cargar: {msg}",
  "errSaveProj": "No se pudo guardar: {msg}",
  "errExportProj": "No se pudo exportar: {msg}",
  "errInvalidFile": "Archivo no válido: {msg}",
  "projUpdated": "Configuración «{name}» actualizada.",
  "projSavedLocal": "Configuración «{name}» guardada localmente.",
  "projExportedFile": "Archivo exportado: {file}",
  "projLoaded": "Configuración «{name}» cargada ({n} {layersWord}).",
  "projLoadedOpenVideo": "Abre el vídeo «{video}» para verla aplicada.",
  "projLoadedDiffVideo": "(Se guardó para «{video}».)",
  "errNoIndexedDb": "Almacenamiento local (IndexedDB) no disponible.",
  "playPause": "Reproducir / Pausa",
  "muteAudio": "Audio / Silencio",
  "stepBack01": "Retroceder 0,1 s",
  "stepFwd01": "Avanzar 0,1 s",
  "prevPoint": "Ir al punto anterior",
  "nextPoint": "Ir al punto siguiente",
  "layersLabel": "Capas",
  "deselectVideoHint": "Toca la pista del vídeo para ver la vista limpia sin tiradores",
  "motionCurveLabel": "Curva de movimiento",
  "curveLinear": "Lineal",
  "curveEaseIn": "Acelerar",
  "curveEaseOut": "Frenar",
  "curveEaseInOut": "Suave",
  "curveArc": "Parábola",
  "motionCurveHint": "Define cómo se mueve la capa entre dos o más puntos (velocidad o trayectoria curva).",
  "exportKeepOpenHint": "Mantén esta pantalla abierta mientras exporta. Todo se procesa en tu dispositivo: en móviles o equipos modestos puede tardar más.",
  "exportResumedBg": "Se interrumpió al cambiar de app. Reanudando exportación…",
  "clearWorkTitle": "Quitar archivo o reiniciar",
  "clearWorkBtnTitle": "Quitar archivo o limpiar todo",
  "clearWorkBody": "¿Qué quieres quitar? Ningún archivo se borra de tu dispositivo, solo se limpia el editor.",
  "removeVideoOnlyBtn": "Quitar solo el vídeo o foto",
  "removeVideoOnlyHint": "Conserva las capas actuales para usarlas en otro archivo.",
  "clearEverythingBtn": "Eliminar todo (archivo y capas)",
  "videoRemovedStatus": "Archivo retirado del editor.",
  "allClearedStatus": "Editor limpiado por completo.",
  "swipePanelHint": "Desliza arriba o abajo para ampliar o reducir los ajustes",
  "exportAudioLabel": "Audio al exportar",
  "exportAudioAsk": "Preguntar",
  "exportAudioWith": "Con audio",
  "exportAudioWithout": "Sin audio",
  "exportAudioSettingsNote": "Si luego vas a subir el vídeo a una red social con otra música o audio encima, exportar sin audio ahorra memoria y recursos del dispositivo.",
  "exportModalTitle": "Opciones de exportación",
  "exportAudioModalBody": "¿Quieres mantener el audio original? Si vas a subir el vídeo a una red social poniendo otra música o audio encima, exportar sin audio ahorra memoria y recursos de tu dispositivo.",
  "exportAudioRemember": "Recordar mi elección (puedes cambiarlo en Configuración)",
  "exportWithAudioBtn": "Con audio",
  "exportWithoutAudioBtn": "Sin audio (más ligero)",
  "layerStartLabel": "Inicio capa (s)",
  "layerEndLabel": "Fin capa (s)",
  "setToCurrentTime": "Usar instante actual",
  "buyCoffeeLink": "Invítame a un café",
  "buyCoffeeBtn": "Apoyar el proyecto (Buy Me a Coffee)",
  "solid": "Sólido",
  "moveScopeLabel": "Al recolocar, mover",
  "moveScopePoint": "Solo este punto",
  "moveScopeAll": "Todo el recorrido",
  "coverAll": "Tapar todas las caras",
  "reviewFaces": "Buscar caras sin tapar",
  "scanProgress": "Buscando caras {cur} / {total} (local)…",
  "coverAllDone": "Caras tapadas: {n}. Borra la capa de quien no quieras tapar y revisa el resultado.",
  "coverAllNone": "No se ha encontrado ninguna cara nueva que tapar.",
  "reviewOk": "No se han detectado caras sin tapar. La detección puede fallar: revisa el resultado igualmente.",
  "reviewFound": "Posibles caras sin tapar: {n}. Toca cada tiempo para ir a ese momento.",
  "trackLost": "Seguimiento creado, pero la cara se perdió en algunos momentos ({n}, en rojo). Revisa desde {t}.",
  "fontLabel": "Tipo de letra",
  "textColorLabel": "Color de letra",
  "strokeLabel": "Reborde",
  "ok": "Aceptar",
  "dialogTitle": "Aviso",
  "dockFaces": "Caras",
  "dockZone": "Zona",
  "dockProjects": "Proyectos",
  "dockSettings": "Ajustes",
  "dockMore": "Más",
  "dockStyle": "Estilo",
  "dockMove": "Mover",
  "dockTrack": "Seguir",
  "dockTime": "Tiempo",
  "facesTitle": "¿A quién tapamos?",
  "facesAll": "Todas",
  "facesNoneBtn": "Ninguna",
  "facesDoubt": "Puede que no sean caras ({n})",
  "facesAgain": "Volver a buscar",
  "facesChecking": "Comprobando cuáles son caras de verdad…",
  "facesNone": "No se ha encontrado ninguna cara. Puedes añadir una zona a mano.",
  "faceCover": "Tapar esta cara",
  "faceUncover": "Destapar esta cara",
  "hideLayer": "Ocultar",
  "showLayer": "Mostrar",
  "layerDeleted": "Máscara eliminada",
  "copyMetrics": "Copiar",
  "metricsCopied": "Copiado",
  "outputNameLabel": "Nombre del archivo de salida",
  "tracksPreviewHdr": "Capas {a}–{b} de {n}",
  "voice": "Voz",
  "selVoice": "Voz seleccionada",
  "voiceMute": "Silenciar",
  "voiceBeep": "Pitido",
  "voiceDisguise": "Cambiar voz",
  "voiceFullVideo": "Todo el vídeo",
  "voiceHelp": "Lo más seguro es silenciar. La voz cambiada cuesta más de reconocer, pero no es imposible.",
  "coverVoicesBtn": "Tapar voces",
  "errAudioBrowserUnsupported": "Este navegador no puede cambiar el audio. Actualízalo o exporta sin audio.",
  "errVoiceProcessFail": "No se ha podido procesar el audio. Prueba a exportar sin audio.",
  "errVoiceVerifyFail": "No se ha podido tapar la voz. Prueba a exportar sin audio.",
  "exportVerifyAudio": "Comprobando audio…",
  "resultAudioEdited": "audio editado",
  "voiceMutedTip": "El audio está silenciado. Activa el sonido para oír cómo queda la capa de voz.",
  "voiceUnmuteBtn": "Activar sonido",
  "voiceDistortionLabel": "Distorsión",
  "voiceStyleSoft": "Suave",
  "voiceStyleMedium": "Normal",
  "voiceStyleStrong": "Fuerte",
  "voiceStyleHigh": "Aguda",
  "exportVoiceActiveHint": "Tienes capas de voz activas. Elige «Con audio» para aplicarlas; si exportas sin audio se eliminará todo el sonido.",
  "exportNoAudioVoiceWarn": "Tienes capas de voz en este vídeo. Si exportas sin audio se quitará todo el sonido y esas capas no tendrán efecto. ¿Exportar sin audio igualmente?",
  "legalAacDesc": "Codificador AAC opcional bajo demanda (sin modificar). MPL-2.0 + FFmpeg LGPL-2.1 — código fuente:"
}
  };

  Object.assign(DICT.es, {
 "lowStrengthWarn": "Con esta intensidad se puede reconocer la cara.",
 "appUpdateReady": "Hay una versión nueva lista.",
 "appUpdateBtn": "Actualizar",
 "minorsLink": "Protección de menores",
 "verifyTitle": "Compruébalo tú mismo",
 "verifyNote": "Estas pruebas miran la seguridad web y los rastreadores. No certifican el cumplimiento del RGPD.",
 "identWarn": "La voz y los nombres también identifican. Revisa uniformes, carteles y matrículas.",
 "solidHint": "Para menores, lo más seguro es Sólido.",
 "wipeBtn": "Borrar todo lo guardado en este navegador",
 "wipeConfirm": "Se borrarán tus proyectos y ajustes de este navegador. Necesitarás conexión para volver a abrir la web.",
 "centerH": "Centrar en horizontal",
 "previewZoomAria": "Cambiar aumento de la vista previa",
 "splitLayer": "Dividir",
 "splitLayerTitle": "Dividir capa aquí",
 "layerSplitDone": "Capa dividida en dos tramos.",
 "splitMoveInside": "Mueve el cabezal dentro del tramo de la capa para dividirla.",
 "hideFromHere": "Ocultar desde aquí",
 "showFromHere": "Mostrar desde aquí",
 "addHiddenGap": "Hueco 1 s",
 "lostGapsLabel": "Sin cara detectada",
 "hiddenRangesLabel": "Tramos ocultos",
 "hideGap": "Ocultar este tramo",
 "showGap": "Mostrar este tramo",
 "gapStartLabel": "Ocultar desde (s)",
 "gapEndLabel": "Mostrar en (s)",
 "hiddenHere": "Oculta en este tramo",
 "jumpToGap": "Ir a este tramo",
 "resultStaleWarn": "Has hecho cambios después de exportar. Vuelve a exportar para aplicarlos.",
 "reviewScanFail": "No se pudieron analizar los fotogramas del vídeo. Revísalo manualmente.",
 "reviewIncomplete": "Solo se analizaron {analyzed} de {total} fotogramas. Revisa el vídeo manualmente.",
 "exportGapsWarn": "Hay {n} capas ocultas o tramos sin cubrir (huecos o cara perdida). Revísalos antes de exportar.",
 "exportReviewFirstGap": "Ir al primer tramo",
 "trackScopePrompt": "¿Qué parte de la capa quieres seguir?",
 "trackScopeForward": "Desde aquí hacia delante",
 "trackScopeWhole": "Todo el tramo (atrás y delante)",
 "censorAnimWarn": "Los efectos de entrada y salida pueden dejar ver la cara.",
 "projUpdateConfirm": "¿Sobrescribir el proyecto «{name}» con las capas actuales?",
 "projDeleteConfirm": "¿Eliminar el proyecto «{name}»? No se puede deshacer.",
 "projSafariNote": "En Safari, lo guardado en el navegador puede borrarse tras 7 días sin uso si no añades la web a la pantalla de inicio. Usa «Exportar archivo» para copias seguras.",
 "animImageTruncated": "La imagen animada era demasiado grande: se han cargado solo los primeros fotogramas para ahorrar memoria.",
 "animFallbackStatic": "Este navegador no puede animar este archivo al exportar: se usará fijo (primer fotograma).",
 "layerSendBack": "Detrás",
 "layerBringForward": "Delante",
 "draftBannerLabel": "Borrador guardado",
 "draftFoundText": "Tienes un borrador guardado ({n} {layersWord}).",
 "draftRestoreBtn": "Restaurar",
 "draftDiscardBtn": "Descartar",
 "draftRestored": "Borrador restaurado: {n} {layersWord}.",
 "layerTypeLabel": "Tipo de capa",
 "layerTypeChanged": "Tipo de capa cambiado (se conservan los puntos).",
 "modeSimple": "Sencillo",
 "modePro": "Avanzado",
 "modeToggleTitle": "Cambiar entre modo Sencillo y Avanzado",
 "simpleEmptyDesc": "Elige un vídeo o una foto: tapa caras automáticamente y elimina metadatos (EXIF, ubicación, cámara y fecha), incluso sin añadir capas. Nada se sube.",
 "simpleFaceHidden": "Tapada",
 "simpleFaceShown": "Visible",
 "simpleFacePartial": "Parcial",
 "simpleShowAll": "Mostrar todas",
 "simpleHideAll": "Tapar todas",
 "simpleToPro": "Ajustar en Avanzado",
 "simpleToProKept": "Modo Avanzado activo: se conservan las caras ya tapadas.",
 "simpleNoFacesHint": "No se han detectado caras todavía. Puedes buscar de nuevo o pasar a Avanzado.",
 "simpleScanFaces": "Buscar caras",
 "cookiesLink": "Cookies",
 "replaceWorkConfirm": "Ya hay un vídeo o foto cargado. Si abres otro archivo se perderá lo hecho. ¿Continuar?",
 "photoReady": "Foto lista",
 "downloadImage": "Descargar imagen",
 "photoExportTitle": "Exportar foto con GIF",
 "photoExportBody": "Has añadido un GIF animado sobre la foto. Elige si quieres guardarla como foto estática (primer fotograma) o como vídeo MP4 en bucle.",
 "photoExportStaticBtn": "Foto estática",
 "photoExportVideoBtn": "Vídeo animado (MP4)",
 "photoLoopsLabel": "Repeticiones del GIF",
 "photoLoopsInfo": "{n} repeticiones · {s} s",
 "errOpenPhoto": "No se pudo abrir la imagen: {msg}",
 "photoMetaTag": "Foto",
 "noLayersPhotoExportConfirm": "No has añadido capas. ¿Exportar la foto limpia sin metadatos (EXIF, ubicación, cámara ni fecha)?",
 "simpleNoFacesPhotoHint": "No se han detectado caras. Puedes pulsar Exportar directamente para limpiar los metadatos (EXIF y ubicación) o pasar a Avanzado.",
 "metaRemovedTitle": "Metadatos eliminados",
 "metaRemovedHint": "Estos datos iban ocultos en el archivo original y ya no están en el exportado.",
 "metaNoneTitle": "Archivo exportado sin metadatos",
 "metaNoneBody": "No se detectaron datos personales (GPS, cámara ni fecha) en el original.",
 "metaNone": "El original no llevaba ubicación, cámara ni fecha.",
 "helpTitle": "Ayuda",
 "modeSimpleMsg": "Modo sencillo: elige qué caras tapar",
 "modeProMsg": "Modo avanzado: capas, voz y efectos",
  "simpleTapHint": "¿Falta una cara? Tócala en la foto.",
 "metaGps": "Ubicación GPS",
 "metaDevice": "Dispositivo",
 "metaLens": "Lente",
 "metaDate": "Fecha y hora",
 "metaSoftware": "Software",
 "metaAuthor": "Autor",
 "metaSerial": "Nº de serie",
 "metaExtra": "Otras etiquetas",
 "metaExtraTracks": "Pistas extra",
 "modeGoPro": "Ir a Avanzado",
 "modeGoSimple": "Ir a Sencillo",
 "startModeLabel": "Modo al abrir",
 "startModeLast": "Último",
 "exportFacesVisible": "Caras detectadas sin tapar: {n}. ¿Exportar igualmente?",
 "kidsSelf": "Hemos comprobado por nuestra cuenta que la web sigue estas guías. Ningún organismo la ha revisado ni certificado: certificarse cuesta dinero y este es un proyecto personal sin ánimo de lucro.",
 "kidsAdvice": "Estos organismos públicos aconsejan que no se reconozca a los menores en las fotos y vídeos que se publican:"
});

  Object.assign(DICT.es, {
 "saveGallery": "Guardar en la galería",
 "saveGalleryIos": "En el menú que se abre, elige guardar el vídeo o la imagen.",
 "saveGalleryAndroid": "Lo encontrarás en la galería, en la carpeta de descargas."
});

  Object.assign(DICT.es, {
 "inappNote": "Estás en el navegador de otra app. Aquí no se pueden guardar fotos ni vídeos, y esa app puede ver lo que haces. Toca el menú de arriba (⋮) y elige abrir en el navegador.",
 "inappOpen": "Abrir en mi navegador",
 "inappStay": "Seguir aquí"
});

  Object.assign(DICT.es, {
 "voiceMaybe": "Posible voz. Puede fallar: escucha el vídeo entero.",
 "shareApp": "Compartir Anonify",
 "shareText": "Mira esta web que uso para tapar caras en fotos y vídeos. Es gratis y no se sube nada a ningún servidor: todo se ejecuta en tu dispositivo. Funciona en modo avión."
});

  Object.assign(DICT.es, {
 "sampleBtn": "Probar con un ejemplo (foto creada con IA)",
 "tradError": "¿Ves un error de traducción?"
});

  Object.assign(DICT.es, {
 "sampleBtn": "Probar con un ejemplo (creado con IA)",
 "sampleVideo": "Vídeo",
 "tourStep4Body": "En vídeo, cada capa tiene su barra en la línea de tiempo de «{A}». Arrastra sus bordes para elegir cuándo empieza y cuándo acaba.",
 "tourStep5Body": "En vídeo, lo que tapa una cara se mueve con ella. En «{A}», toca una capa para cambiarla, por ejemplo de emoji a desenfoque. Seguirá a la misma cara."
});

  DICT.es.guideBtn = "Guía con imágenes";

  Object.assign(DICT.es, {
 "tourStep2Body": "Empieza en «{S}»: tapa las caras solo. Pasa a «{A}» si quieres retocar a mano, añadir texto o tapar voces. No pierdes lo que ya has hecho.",
 "tourStep4Body": "En «{S}» no tienes que hacer nada: las caras se tapan en todo el vídeo. En «{A}», cada capa tiene su barra. Arrastra sus bordes para elegir cuándo empieza y cuándo acaba."
});

  Object.assign(DICT.es, {
 "shareAsk1": "¿Te ha sido útil? Compártela con otras familias.",
 "shareAsk2": "Si te ha funcionado, pásasela a otras familias.",
 "shareAsk3": "¿Conoces a otras familias que comparten fotos de sus hijos? Pásales Anonify.",
 "shareBtn": "Compartir",
 "shareMsg": "Para tapar caras y voces en fotos y vídeos sin subir nada: anonify.kids",
 "shareCopied": "Copiado. Pégalo donde quieras.",
 "coffeeAsk": "¿Te ha sido útil? Anonify es gratis y sin anuncios. Si quieres, puedes invitarme a un café.",
 "coffeeBtn": "Invitar a un café"
});

  Object.assign(DICT.es, {
 "logTitle": "Datos técnicos",
 "logNote": "Solo sirven para arreglar fallos. No se envía nada: se quedan en tu dispositivo, a no ser que los copies tú."
});

  Object.assign(DICT.es, {
 "hideFromHereTxt": "Ocultar desde aquí",
 "hideFromHere": "Dejar de tapar desde aquí",
 "showFromHereTxt": "Mostrar desde aquí",
 "showFromHere": "Volver a tapar desde aquí",
 "hiddenRangesLabelTxt": "Tramos ocultos",
 "hiddenRangesLabel": "Tramos sin tapar",
 "hiddenHereTxt": "Oculta en este tramo",
 "hiddenHere": "Sin tapar en este tramo",
 "hideGapTxt": "Ocultar este tramo",
 "hideGap": "Destapar este tramo",
 "showGapTxt": "Mostrar este tramo",
 "showGap": "Tapar este tramo",
 "gapStartLabelTxt": "Ocultar desde (s)",
 "gapStartLabel": "Sin tapar desde (s)",
 "gapEndLabelTxt": "Mostrar en (s)",
 "gapEndLabel": "Volver a tapar en (s)",
 "projNote": "Todo se guarda en tu navegador o en un archivo local .json, incluidas imágenes y GIFs. El vídeo o la foto no se incluyen en el proyecto y nunca se suben."
});

  Object.assign(DICT.es, {"timeLeft":"Tiempo restante","timeElapsed":"Tiempo transcurrido"});

  Object.assign(DICT.es, {"simpleTapHintVideo":"¿Falta una cara? Pausa el vídeo y tócala."});
  Object.assign(DICT.es, {"resultReview":"Revísalo entero antes de compartirlo: alguna cara puede haberse escapado."});
  Object.assign(DICT.es, {"legalYunetDesc":"Detección facial local en vídeos (Shiqi Yu). Licencia MIT — código fuente:","legalOnnxDesc":"Motor que ejecuta YuNet en el navegador (Microsoft). Licencia MIT — código fuente:"});

  Object.assign(DICT.es, {"descargaAsk":"Para encontrar las caras hay que descargar el buscador en tu dispositivo (~15–20 MB). Solo la primera vez. Si prefieres no hacerlo, puedes tapar las caras tocándolas."});

  var EXTRA = {};

  var VALID = {};
  LANGS.forEach(function (l) { VALID[l.code.toLowerCase()] = l; });
  var ALIASES = {
    iw: 'he',
    vls: 'nl-BE',
    'nl-be': 'nl-BE',
    'zh-tw': 'zh-TW',
    'zh-hk': 'zh-TW',
    'zh-mo': 'zh-TW',
    'zh-hant': 'zh-TW',
    aran: 'oc',
    no: 'nb',
    nn: 'nb',
    in: 'id'
  };

  function normalizeCode(raw) {
    if (!raw) return null;
    var c = String(raw).toLowerCase().trim().replace(/_/g, '-');
    if (ALIASES[c]) return ALIASES[c];
    if (c.indexOf('zh-hant-') === 0) return 'zh-TW';
    if (c.indexOf('iw-') === 0) return 'he';
    if (c.indexOf('vls-') === 0) return 'nl-BE';
    if (c.indexOf('oc-') === 0) return 'oc';
    if (c.indexOf('ast-') === 0) return 'ast';
    if (VALID[c]) return VALID[c].code;
    var base = c.split('-')[0];
    if (ALIASES[base]) return ALIASES[base];
    if (VALID[base]) return VALID[base].code;
    return null;
  }

  function resolveUrlLang() {
    try {
      var raw = new URLSearchParams(window.location.search).get('lang');
      if (!raw) return null;
      var k = String(raw).trim().toLowerCase();
      return Object.prototype.hasOwnProperty.call(VALID, k) ? VALID[k].code : null;
    } catch (e) {
      return null;
    }
  }

  function detectLang() {
    var fromUrl = resolveUrlLang();
    if (fromUrl) return fromUrl;
    try {
      var saved = normalizeCode(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (e) {}
    var prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || navigator.userLanguage || 'es'];
    for (var i = 0; i < prefs.length; i++) {
      var m = normalizeCode(prefs[i]);
      if (m) return m;
    }
    return 'es';
  }

  var currentLang = detectLang();

  function isRTL(code) {
    var k = String(code || currentLang).toLowerCase();
    var l = VALID[k];
    return !!(l && l.rtl);
  }

  function t(key, vars) {
    var pack = DICT[currentLang] || DICT.es;
    var s = '';
    if (Object.prototype.hasOwnProperty.call(pack, key)) {
      s = pack[key];
    } else if (EXTRA[key]) {
      s = EXTRA[key][currentLang] || EXTRA[key][/^(ca|gl|eu|ast|oc)$/.test(currentLang) ? 'es' : 'en'];
    } else if (Object.prototype.hasOwnProperty.call(DICT.es, key)) {
      s = DICT.es[key];
    } else {
      if (typeof console !== 'undefined' && console.warn) console.warn('[i18n] missing key:', key);
      return '';
    }
    if (vars && typeof s === 'string') {
      Object.keys(vars).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(vars[k]));
      });
    }
    return s;
  }

  function applyDOM() {
    document.documentElement.lang = currentLang;
    document.documentElement.dir = isRTL(currentLang) ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n'));
      if (v) el.textContent = v;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-html'));
      if (v) el.innerHTML = v;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-placeholder'));
      if (v) el.setAttribute('placeholder', v);
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-title'));
      if (v) el.setAttribute('title', v);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-aria'));
      if (v) el.setAttribute('aria-label', v);
    });
  }

  function loadLang(code) {
    var c = normalizeCode(code) || 'es';
    if (DICT[c]) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'lang/' + c + '.js?v=' + LANG_VER;
      s.onload = function () { resolve(!!DICT[c]); };
      s.onerror = function () { s.remove(); resolve(false); };
      document.head.appendChild(s);
    });
  }

  window.TAPA_I18N = {
    LANGS: LANGS,
    DICT: DICT,
    LANG_VER: LANG_VER,
    getLang: function () { return currentLang; },
    setLang: function (code) {
      var norm = normalizeCode(code) || 'es';
      currentLang = norm;
      try { localStorage.setItem(STORAGE_KEY, norm); } catch (e) {}
      return norm;
    },
    loadLang: loadLang,
    isRTL: isRTL,
    t: t,
    applyDOM: applyDOM
  };
  if (currentLang !== 'es' && document.readyState === 'loading') document.write('<script src="lang/' + currentLang + '.js?v=' + LANG_VER + '"><\/script>');
})();
