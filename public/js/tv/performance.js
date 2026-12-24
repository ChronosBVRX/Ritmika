// ═══════════════════════════════════════════════════════════
//  RÍTMIKA · PERFILES DE RENDIMIENTO
//  auto · performance · quality
//  Se aplica antes del primer paint para evitar el flash de animaciones.
// ═══════════════════════════════════════════════════════════

(function () {
  const STORAGE_KEY = 'ritmika_perf_mode';
  const VALID = ['auto', 'performance', 'quality'];
  const html = document.documentElement;

  function isLowEndWebView() {
    try {
      const ua = String(navigator.userAgent || '');
      const isWebView = /;\s*wv\)|WebView|Version\/[\d.]+.*Chrome/i.test(ua);
      const isSmartTv = /SmartTV|SMART-TV|Tizen|Web0S|webOS|VIDAA|Hisense|NetCast|Maple|AFT[A-Z0-9]|BRAVIA|GoogleTV|Android TV|CrKey/i.test(ua);
      const isEmbedded = (() => { try { return window.self !== window.top; } catch (_) { return true; } })();
      const mem = Number(navigator.deviceMemory || 0);
      const cores = Number(navigator.hardwareConcurrency || 0);
      const saveData = !!(navigator.connection && navigator.connection.saveData);
      if (mem > 0 && mem <= 2) return true;
      if (saveData) return true;
      if (isWebView || isSmartTv || isEmbedded) return true;
      if (cores > 0 && cores <= 4) return true;
    } catch (_) {}
    return false;
  }

  function isNative() {
    return !!(window.RITMIKA_TV_NATIVE || window.RITMIKA_LITE || isLowEndWebView());
  }

  function autoResolve() {
    // TVs de 2 GB RAM, Smart TVs y WebViews embebidos priorizan fluidez y bajo
    // consumo de memoria; el usuario puede cambiar a Calidad desde Ajustes.
    if (isNative()) return 'performance';
    const mem = navigator.deviceMemory || 8;
    const cores = navigator.hardwareConcurrency || 8;
    return (mem <= 4 || cores <= 4) ? 'performance' : 'quality';
  }

  function readMode() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && VALID.includes(saved)) return saved;
    } catch (_) {}
    return 'auto';
  }

  let rawMode = readMode();
  let resolvedMode = 'quality';

  function apply() {
    resolvedMode = rawMode === 'auto' ? autoResolve() : rawMode;
    html.classList.toggle('ritmika-perf', resolvedMode === 'performance');
    html.classList.toggle('ritmika-quality', resolvedMode === 'quality');
    html.classList.toggle('ritmika-balanced', resolvedMode !== 'quality' && resolvedMode !== 'performance');

    // `?native=1` agrega `ritmika-tv-lite` desde el bootstrap. Calidad debe
    // recuperar los efectos visuales; rendimiento los mantiene apagados.
    if (isNative()) {
      if (rawMode === 'quality') {
        window.RITMIKA_LITE = false;
        html.classList.remove('ritmika-tv-lite');
      } else {
        window.RITMIKA_LITE = true;
        html.classList.add('ritmika-tv-lite');
      }
    }

    window.RITMIKA_PERF_MODE = resolvedMode;
    window.RITMIKA_PERF_RAW = rawMode;
  }

  function setMode(mode) {
    rawMode = VALID.includes(mode) ? mode : 'auto';
    try { localStorage.setItem(STORAGE_KEY, rawMode); } catch (_) {}
    apply();
    try {
      window.dispatchEvent(new CustomEvent('ritmika:perf', {
        detail: { mode: rawMode, resolved: resolvedMode },
      }));
    } catch (_) {}
    console.log('[Perf] modo=' + rawMode + ' resuelto=' + resolvedMode);
    return resolvedMode;
  }

  function cycle() {
    const order = ['auto', 'performance', 'quality'];
    const idx = order.indexOf(rawMode);
    return setMode(order[(idx + 1) % order.length]);
  }

  function label(mode) {
    if (mode === 'performance') return 'RENDIMIENTO';
    if (mode === 'quality') return 'CALIDAD';
    return 'AUTOMÁTICO';
  }

  window.RitmikaPerf = {
    getMode: () => rawMode,
    getResolved: () => resolvedMode,
    isLowEnd: isLowEndWebView,
    setMode,
    cycle,
    label,
    apply,
  };
  window.__ritmikaSetPerfMode = setMode;

  apply();
  document.addEventListener('DOMContentLoaded', apply, { once: true });
  window.addEventListener('load', apply, { once: true });
  setTimeout(apply, 500);
  setTimeout(apply, 1500);
})();
