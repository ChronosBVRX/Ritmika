// ═══════════════════════════════════════════════════════════
//  RÍTMIKA · Navegación D-pad unificada para Smart TV / PC
//  Soporta Android TV, Samsung Tizen, LG webOS, Hisense VIDAA,
//  gamepad y teclado. Jerarquía estricta del botón ATRÁS:
//  modal → salir de partida (confirmar) → lobby → menú → app.
// ═══════════════════════════════════════════════════════════

(function () {
  window.__ritmikaDpadNav = true;
  const MODAL_ID = 'mm-modal';
  const TUTORIAL_OVERLAY_ID = 'mm-tutorial-overlay';
  const EXIT_MODAL_ID = 'ritmika-exit-modal';
  let lastTriggerBeforeExitModal = null;

  function isTextInput(el) {
    if (!el) return false;
    const tag = el.tagName;
    if (tag === 'TEXTAREA') return true;
    if (tag === 'INPUT') {
      const t = (el.type || 'text').toLowerCase();
      return !['button', 'submit', 'reset', 'checkbox', 'radio'].includes(t);
    }
    return !!el.isContentEditable;
  }

  function normalizeKey(event) {
    const k = event.key || '';
    const code = event.code || '';
    const kc = event.keyCode || event.which || 0;

    if (k === 'ArrowUp' || k === 'Up' || kc === 38 || kc === 19) return 'ArrowUp';
    if (k === 'ArrowDown' || k === 'Down' || kc === 40 || kc === 20) return 'ArrowDown';
    if (k === 'ArrowLeft' || k === 'Left' || kc === 37 || kc === 21) return 'ArrowLeft';
    if (k === 'ArrowRight' || k === 'Right' || kc === 39 || kc === 22) return 'ArrowRight';
    if (k === 'Enter' || k === ' ' || k === 'Spacebar' || kc === 13 || kc === 32 || kc === 23 || kc === 66) return 'Enter';
    if (k === 'Tab' || kc === 9) return 'Tab';

    // Smart TV Back keys: Escape, Backspace (fuera de inputs), Android/webOS (461), Tizen (10009)
    if (
      k === 'Escape' || k === 'Esc' || k === 'GoBack' || k === 'BrowserBack' ||
      k === 'XF86Back' || k === 'Back' ||
      code === 'BrowserBack' || code === 'GoBack' ||
      kc === 27 || kc === 461 || kc === 10009 ||
      ((k === 'Backspace' || kc === 8) && !isTextInput(event.target))
    ) {
      return 'Back';
    }
    return '';
  }

  function styleVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    return true;
  }

  function visible(el) {
    if (!el || el.disabled) return false;
    if (el.closest('[hidden]')) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    if (!styleVisible(el)) return false;
    if (el.getClientRects().length === 0) return false;
    return true;
  }

  function isDebug(el) {
    return !!(el && (
      (el.id && el.id.indexOf('btn-debug-') === 0) ||
      el.closest('#secret-debug-panel') ||
      el.closest('#ritmika-debug')
    ));
  }

  function focusable(root) {
    if (!root) return [];
    return Array.from(root.querySelectorAll(
      'button, [role="button"], a[href], input, select, textarea, [tabindex="0"]'
    )).filter(el => el.tabIndex >= 0 && !isDebug(el) && visible(el));
  }

  function overlayScreen() {
    const pre = document.getElementById('pre-boot-screen');
    if (pre && styleVisible(pre)) return pre;
    const boot = document.getElementById('bootloader-screen');
    if (boot && styleVisible(boot)) return boot;
    return null;
  }

  function scoreboardVisible() {
    const sb = document.getElementById('scoreboard-overlay');
    return !!(sb && sb.classList.contains('visible'));
  }

  function activeScreen() {
    const podium = document.getElementById('podium-screen');
    if (podium && styleVisible(podium)) return podium;
    if (scoreboardVisible()) return document.getElementById('scoreboard-overlay');
    const active = document.querySelector('.tv-screen.active');
    if (active && styleVisible(active)) return active;
    return null;
  }

  function modalOpen() {
    const modal = document.getElementById(MODAL_ID);
    return !!(modal && modal.classList.contains('is-open'));
  }

  function tutorialOpen() {
    const ov = document.getElementById(TUTORIAL_OVERLAY_ID);
    return !!(ov && ov.classList.contains('is-open'));
  }

  function handleTutorial(key, shift) {
    const ov = document.getElementById(TUTORIAL_OVERLAY_ID);
    if (!ov) return false;
    if (key === 'Back') {
      const skip = document.getElementById('mm-tutorial-skip');
      if (skip) skip.click();
      return true;
    }
    if (key === 'Enter') {
      return clickFocused(document.activeElement);
    }
    return moveInList(focusable(ov), document.activeElement, key, shift);
  }

  function exitModalOpen() {
    const m = document.getElementById(EXIT_MODAL_ID);
    return !!(m && m.classList.contains('is-open'));
  }

  function focusEl(el) {
    if (!el) return false;
    try {
      el.focus({ preventScroll: true });
      if (document.activeElement !== el) el.focus();
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      return document.activeElement === el;
    } catch (_) {
      return false;
    }
  }

  function selectedModeCard(screen) {
    const mode = typeof selectedMode !== 'undefined' ? selectedMode : 'clasico';
    return screen.querySelector(`.mode-card[data-mode="${mode}"]`) ||
      screen.querySelector('.mode-card.is-selected') ||
      screen.querySelector('.mode-card');
  }

  function selectCard(card) {
    const id = card && card.dataset ? card.dataset.mode : null;
    if (!id) return;
    if (typeof selectedMode !== 'undefined' && selectedMode === id) return;
    if (typeof MainMenu !== 'undefined' && typeof MainMenu.selectMode === 'function') {
      MainMenu.selectMode(id, { instant: true });
    }
  }

  function focusCard(card) {
    const ok = focusEl(card);
    if (ok) selectCard(card);
    return ok;
  }

  function defaultFocus(screen) {
    if (!screen) {
      const ov = overlayScreen();
      if (!ov) return false;
      if (ov.id === 'pre-boot-screen') return focusEl(document.getElementById('enter-ritmika-btn'));
      if (ov.id === 'bootloader-screen') {
        const startShow = document.getElementById('start-show-btn');
        if (startShow && visible(startShow)) return focusEl(startShow);
        const retry = document.getElementById('boot-retry');
        if (retry && visible(retry)) return focusEl(retry);
      }
      return false;
    }

    let target = null;
    if (screen.id === 'mode-selection-screen') {
      const cta = document.getElementById('btn-crear-sala-modo');
      target = (cta && !cta.disabled && visible(cta)) ? cta : selectedModeCard(screen);
    } else if (screen.id === 'lobby-screen') {
      target = ['#start-btn', '#btn-back-to-modes', '#btn-lobby-settings']
        .map(sel => screen.querySelector(sel))
        .find(el => visible(el) && !el.disabled);
      if (!target) target = focusable(screen)[0];
    } else if (screen.id === 'roulette-screen') {
      target = screen.querySelector('#spin-btn');
      if (!visible(target)) target = focusable(screen)[0];
    } else if (screen.id === 'scoreboard-overlay') {
      target = screen.querySelector('#continue-btn');
      if (!visible(target)) target = focusable(screen)[0];
    } else if (screen.id === 'karaoke-screen') {
      target = ['#go-karaoke-btn', '#continue-btn']
        .map(sel => screen.querySelector(sel))
        .find(el => visible(el) && !el.disabled);
      if (!target) target = focusable(screen)[0];
    } else if (screen.id === 'podium-screen') {
      target = ['#restart-btn-final', '#restart-btn']
        .map(sel => screen.querySelector(sel))
        .find(el => visible(el) && !el.disabled);
      if (!target) target = focusable(screen)[0];
    } else {
      target = focusable(screen)[0];
    }
    return focusEl(target);
  }

  function moveInList(items, current, key, shift) {
    if (!items.length) return false;
    let idx = items.indexOf(current);
    const forward = key === 'ArrowDown' || key === 'ArrowRight' || (key === 'Tab' && !shift);
    const backward = key === 'ArrowUp' || key === 'ArrowLeft' || (key === 'Tab' && shift);
    if (idx < 0) idx = forward ? 0 : items.length - 1;
    else if (forward) idx = (idx + 1) % items.length;
    else if (backward) idx = (idx <= 0) ? items.length - 1 : idx - 1;
    else return false;
    return focusEl(items[idx]);
  }

  function handleMenu(screen, key) {
    const cards = Array.from(screen.querySelectorAll('.mode-card'));
    const utilities = Array.from(screen.querySelectorAll('.mm-utility button')).filter(visible);
    const cta = document.getElementById('btn-crear-sala-modo');
    const el = document.activeElement;
    const cardIndex = cards.indexOf(el);
    const isCard = cardIndex >= 0;
    const isCta = el === cta;
    const isUtility = utilities.indexOf(el) >= 0;
    const selected = () => focusCard(selectedModeCard(screen));
    const utilityAt = (i) => utilities.length ? focusEl(utilities[(i + utilities.length) % utilities.length]) : false;

    if (!isCard && !isCta && !isUtility) return defaultFocus(screen);

    if (isCard) {
      if (key === 'ArrowDown') {
        if (cardIndex === cards.length - 1) return utilityAt(0) || (cta && !cta.disabled && focusEl(cta));
        return focusCard(cards[cardIndex + 1]);
      }
      if (key === 'ArrowUp') {
        return focusCard(cards[(cardIndex - 1 + cards.length) % cards.length]);
      }
      if (key === 'ArrowRight') {
        return (cta && !cta.disabled && focusEl(cta)) || utilityAt(0) || selected();
      }
      if (key === 'ArrowLeft') return selected();
      return false;
    }

    if (isCta) {
      if (key === 'ArrowLeft' || key === 'ArrowUp') return selected();
      if (key === 'ArrowDown') return utilityAt(0) || selected();
      return false;
    }

    if (isUtility) {
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        return utilityAt(utilities.indexOf(el) + (key === 'ArrowRight' ? 1 : -1));
      }
      if (key === 'ArrowUp') return selected();
      if (key === 'ArrowDown') return (cta && !cta.disabled && focusEl(cta)) || selected();
      return false;
    }
    return false;
  }

  function handleLobby(screen, key) {
    const back = screen.querySelector('#btn-back-to-modes');
    const settings = screen.querySelector('#btn-lobby-settings');
    const start = screen.querySelector('#start-btn');
    const top = [back, settings].filter(visible);
    const rest = focusable(screen).filter(el => !top.includes(el) && el !== start);
    const el = document.activeElement;

    if (top.indexOf(el) >= 0) {
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        if (top.length < 2) return focusEl(top[0]);
        const idx = top.indexOf(el);
        return focusEl(top[(idx + (key === 'ArrowRight' ? 1 : -1) + top.length) % top.length]);
      }
      if (key === 'ArrowDown') {
        if (visible(start) && !start.disabled) return focusEl(start);
        if (rest.length) return focusEl(rest[0]);
        return focusEl(settings && visible(settings) ? settings : back);
      }
      if (key === 'ArrowUp') return focusEl(top[0]);
      return false;
    }

    if (el === start) {
      if (key === 'ArrowUp') return focusEl(settings && visible(settings) ? settings : back);
      if (key === 'ArrowDown' && rest.length) return focusEl(rest[0]);
      return false;
    }

    return moveInList(focusable(screen), el, key, false);
  }

  function handleGeneric(screen, key, shift) {
    return moveInList(focusable(screen), document.activeElement, key, shift);
  }

  function handleModal(key, shift) {
    const modal = document.getElementById(MODAL_ID);
    if (!modal) return false;
    if (key === 'Back') {
      const close = document.getElementById('mm-modal-close');
      if (close) close.click();
      return true;
    }
    const items = focusable(modal);
    if (!items.length) return false;
    return moveInList(items, document.activeElement, key, shift);
  }

  // ── Modal de confirmación al presionar ATRÁS en partida ───
  function ensureExitModal() {
    let m = document.getElementById(EXIT_MODAL_ID);
    if (m) return m;
    m = document.createElement('div');
    m.id = EXIT_MODAL_ID;
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.style.cssText = 'position:fixed;inset:0;z-index:10050;display:none;align-items:center;justify-content:center;background:rgba(6,11,24,0.82);backdrop-filter:blur(6px);';
    m.innerHTML = `
      <div style="background:#0f172a;border:6px solid #111827;box-shadow:14px 14px 0 #111827,0 0 40px rgba(0,229,255,0.28);padding:34px 44px;max-width:520px;width:90%;text-align:center;font-family:'Fredoka',sans-serif;">
        <p style="font-size:13px;font-weight:900;letter-spacing:0.28em;color:#00e5ff;text-transform:uppercase;margin:0 0 8px;">¿VOLVER AL MENÚ?</p>
        <h2 style="font-family:'Paytone One',sans-serif;font-size:34px;color:#ffe600;margin:0 0 12px;line-height:1.1;text-shadow:4px 4px 0 #111827;">¿Salir de la partida?</h2>
        <p style="color:#cbd5e1;font-size:16px;margin:0 0 26px;">Si regresas al menú se cerrará la sala actual.</p>
        <div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;">
          <button id="exit-modal-cancel" tabindex="0" style="background:#22c55e;color:#052e16;border:5px solid #111827;box-shadow:6px 6px 0 #111827;padding:12px 26px;font-family:'Paytone One',sans-serif;font-size:18px;cursor:pointer;text-transform:uppercase;">Seguir jugando</button>
          <button id="exit-modal-confirm" tabindex="0" style="background:#ef4444;color:#ffffff;border:5px solid #111827;box-shadow:6px 6px 0 #111827;padding:12px 26px;font-family:'Paytone One',sans-serif;font-size:18px;cursor:pointer;text-transform:uppercase;">Volver al menú</button>
        </div>
      </div>
    `;
    document.body.appendChild(m);
    m.querySelector('#exit-modal-cancel').addEventListener('click', closeExitModal);
    m.querySelector('#exit-modal-confirm').addEventListener('click', confirmExitToMenu);
    return m;
  }

  function openExitModal() {
    const m = ensureExitModal();
    lastTriggerBeforeExitModal = document.activeElement;
    m.classList.add('is-open');
    m.style.display = 'flex';
    setTimeout(() => focusEl(m.querySelector('#exit-modal-cancel')), 40);
  }

  function closeExitModal() {
    const m = document.getElementById(EXIT_MODAL_ID);
    if (!m) return;
    m.classList.remove('is-open');
    m.style.display = 'none';
    if (lastTriggerBeforeExitModal && visible(lastTriggerBeforeExitModal)) {
      focusEl(lastTriggerBeforeExitModal);
    } else {
      defaultFocus(activeScreen());
    }
    lastTriggerBeforeExitModal = null;
  }

  function confirmExitToMenu() {
    const m = document.getElementById(EXIT_MODAL_ID);
    if (m) { m.classList.remove('is-open'); m.style.display = 'none'; }
    lastTriggerBeforeExitModal = null;

    // Detener audio, video, SFX y overlays activos
    try { if (window.AxoloNarrator && window.AxoloNarrator.stop) window.AxoloNarrator.stop(); } catch (_) {}
    try { if (typeof stopAllSfx === 'function') stopAllSfx(0); } catch (_) {}
    try {
      const video = document.getElementById('karaoke-video');
      if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    } catch (_) {}
    try {
      if (typeof rouletteAutoSpinTimeout !== 'undefined' && rouletteAutoSpinTimeout) { clearTimeout(rouletteAutoSpinTimeout); rouletteAutoSpinTimeout = null; }
      if (typeof rouletteResultTimeout !== 'undefined' && rouletteResultTimeout) { clearTimeout(rouletteResultTimeout); rouletteResultTimeout = null; }
      if (typeof scoreboardTimeout !== 'undefined' && scoreboardTimeout) { clearTimeout(scoreboardTimeout); scoreboardTimeout = null; }
      if (typeof blackoutTimeout !== 'undefined' && blackoutTimeout) { clearTimeout(blackoutTimeout); blackoutTimeout = null; }
    } catch (_) {}

    const sb = document.getElementById('scoreboard-overlay');
    if (sb) sb.classList.remove('visible');
    document.body.classList.remove('scoreboard-open', 'podium-title-open', 'podium-award-open', 'podium-winner-open', 'podium-final-open');
    const podium = document.getElementById('podium-screen');
    if (podium && podium.parentNode) podium.parentNode.removeChild(podium);

    // Cerrar sala actual en el servidor y resetear pantallas hacia el menú
    try { if (typeof socket !== 'undefined' && socket.connected) socket.emit('tv:close_room'); } catch (_) {}
    try {
      if (typeof state !== 'undefined') {
        state.round = 0; state.players = []; state.votes = []; state.currentSingerIdx = 0;
        state.singerQueue = []; state.assignedSongs = {}; state.assignedBy = new Set();
        state.r2AssignmentsDone = false; state.currentChallenge = null; state.currentAssignment = null;
      }
      window.round2Songs = [];
    } catch (_) {}

    document.querySelectorAll('.tv-screen').forEach(s => { s.classList.remove('active'); s.style.display = ''; });
    const menu = document.getElementById('mode-selection-screen');
    if (menu) menu.classList.add('active');
    if (typeof MainMenu !== 'undefined' && typeof MainMenu.init === 'function') {
      try { if (typeof bootMusic !== 'undefined' && bootMusic && window.__RITMIKA_MENU_MUSIC !== false) { bootMusic.volume = 0.34; bootMusic.play().catch(() => {}); } } catch (_) {}
    }
    setTimeout(() => defaultFocus(menu), 120);
  }

  function handleExitModal(key, shift) {
    const m = document.getElementById(EXIT_MODAL_ID);
    if (!m) return false;
    if (key === 'Back') {
      closeExitModal();
      return true;
    }
    if (key === 'Enter') {
      return clickFocused(document.activeElement);
    }
    return moveInList(focusable(m), document.activeElement, key, shift);
  }

  function clickFocused(el) {
    if (!el || el === document.body || el.disabled) return false;
    if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button' || el.tagName === 'A') {
      el.click();
      return true;
    }
    return false;
  }

  function handleBackAction() {
    // 0. Saltar video tutorial si está abierto
    if (tutorialOpen()) {
      const skip = document.getElementById('mm-tutorial-skip');
      if (skip) {
        skip.click();
        return true;
      }
    }
    // 1. Cerrar modal de salida de partida si está abierto
    if (exitModalOpen()) {
      closeExitModal();
      return true;
    }
    // 2. Cerrar modal del menú principal (Ajustes, Cómo jugar, Créditos)
    if (modalOpen()) {
      const close = document.getElementById('mm-modal-close');
      if (close) {
        close.click();
        return true;
      }
    }
    // 3. Salir del lobby hacia el menú principal (sin cerrar toda la app)
    const screen = activeScreen();
    if (screen && screen.id === 'lobby-screen') {
      const back = document.getElementById('btn-back-to-modes');
      if (back) {
        back.click();
        return true;
      }
    }
    // 4. En partida o podio: pedir confirmación en vez de cerrar toda la interfaz
    if (screen && (
      screen.id === 'roulette-screen' ||
      screen.id === 'karaoke-screen' ||
      screen.id === 'scoreboard-overlay' ||
      screen.id === 'podium-screen'
    )) {
      openExitModal();
      return true;
    }
    // 5. En menú principal o preboot (sin modales): avisar al host (Vision+ WebView / iframe)
    // para cerrar el karaoke en pantalla completa y volver a la app.
    try {
      if (window.VisionKaraoke && typeof window.VisionKaraoke.close === 'function') {
        window.VisionKaraoke.close();
        return true;
      }
      if (window.self !== window.top) {
        window.parent.postMessage({ type: 'ritmika:exit' }, '*');
        return true;
      }
    } catch (_) {}
    return false;
  }

  function onKeyDown(event) {
    if (event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const key = normalizeKey(event);
    if (!key) return;

    const isAction = key === 'Enter';
    const isNav = key.indexOf('Arrow') === 0 || key === 'Tab';

    // Prioridad 0: Video tutorial fullscreen
    if (tutorialOpen()) {
      if (handleTutorial(key, event.shiftKey)) event.preventDefault();
      event.stopPropagation();
      return;
    }

    // Prioridad 1: Modal de confirmación de salida
    if (exitModalOpen()) {
      if (handleExitModal(key, event.shiftKey)) event.preventDefault();
      event.stopPropagation();
      return;
    }

    // Prioridad 2: Modal del menú principal (Ajustes, Cómo jugar, Créditos)
    if (modalOpen()) {
      if (isAction) {
        if (clickFocused(document.activeElement)) event.preventDefault();
        else {
          const first = focusable(document.getElementById(MODAL_ID))[0];
          if (first) focusEl(first);
          event.preventDefault();
        }
        event.stopPropagation();
        return;
      }
      if (isNav || key === 'Back') {
        if (handleModal(key, event.shiftKey)) event.preventDefault();
        event.stopPropagation();
      }
      return;
    }

    // Prioridad 3: Botón ATRÁS jerárquico
    if (key === 'Back') {
      if (handleBackAction()) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }

    const screen = activeScreen();
    // Soporte completo para Preboot (#enter-ritmika-btn) y Bootloader (#start-show-btn / #boot-retry)
    if (!screen) {
      if (isAction) {
        const el = document.activeElement;
        if (el && el !== document.body && visible(el) && clickFocused(el)) {
          event.preventDefault();
          event.stopPropagation();
        } else {
          defaultFocus(null);
          const nowFocused = document.activeElement;
          if (nowFocused && nowFocused !== document.body && clickFocused(nowFocused)) {
            event.preventDefault();
            event.stopPropagation();
          }
        }
      } else if (isNav) {
        event.preventDefault();
        event.stopPropagation();
        defaultFocus(null);
      }
      return;
    }

    const current = document.activeElement;
    if (current && current !== document.body && !visible(current)) {
      event.preventDefault();
      defaultFocus(screen);
      return;
    }

    if (isAction) {
      const el = document.activeElement;
      if (el && el !== document.body && screen.contains(el) && clickFocused(el)) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        defaultFocus(screen);
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }

    if (!isNav) return;
    event.preventDefault();
    if (screen.id === 'mode-selection-screen') {
      handleMenu(screen, key);
    } else if (screen.id === 'lobby-screen') {
      handleLobby(screen, key);
    } else {
      handleGeneric(screen, key, event.shiftKey);
    }
  }

  let focusTimer = null;
  function scheduleFocus(delay) {
    clearTimeout(focusTimer);
    focusTimer = setTimeout(() => {
      if (exitModalOpen() || modalOpen()) return;
      const screen = activeScreen();
      if (!screen) {
        const ov = overlayScreen();
        if (!ov) return;
        if (ov.id === 'pre-boot-screen') {
          const enter = document.getElementById('enter-ritmika-btn');
          if (enter && document.activeElement === document.body) focusEl(enter);
          return;
        }
        if (ov.id === 'bootloader-screen') {
          const startShow = document.getElementById('start-show-btn');
          if (startShow && visible(startShow)) { focusEl(startShow); return; }
          const retry = document.getElementById('boot-retry');
          if (retry && visible(retry)) focusEl(retry);
        }
        return;
      }
      const current = document.activeElement;
      if (current && current !== document.body && screen.contains(current) && visible(current)) return;
      defaultFocus(screen);
    }, delay || 120);
  }

  const observedScreens = new WeakSet();
  function observeScreens() {
    document.querySelectorAll('.tv-screen, #scoreboard-overlay').forEach(screen => {
      if (observedScreens.has(screen)) return;
      observedScreens.add(screen);
      new MutationObserver(() => scheduleFocus(140)).observe(screen, {
        attributes: true,
        attributeFilter: ['class'],
      });
    });
    const start = document.getElementById('start-btn');
    if (start && !observedScreens.has(start)) {
      observedScreens.add(start);
      new MutationObserver(() => scheduleFocus(120)).observe(start, {
        attributes: true,
        attributeFilter: ['class', 'disabled'],
      });
    }
  }

  window.__ritmikaHandleBack = handleBackAction;
  window.__ritmikaFocusActive = () => defaultFocus(activeScreen());

  // Captura en fase capture para evitar history.back() del navegador/WebView cuando Back se maneja dentro de Rítmika
  document.addEventListener('keydown', onKeyDown, true);

  // Soporte nativo Samsung Tizen (tizenhwkey: back)
  document.addEventListener('tizenhwkey', (event) => {
    if (event.keyName === 'back') {
      if (handleBackAction()) event.preventDefault();
    }
  });

  window.addEventListener('focus', () => {
    if (document.activeElement === document.body) scheduleFocus(120);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      observeScreens();
      scheduleFocus(300);
    }, { once: true });
  } else {
    observeScreens();
    scheduleFocus(300);
  }

  new MutationObserver(() => {
    observeScreens();
    scheduleFocus(160);
  }).observe(document.body, { childList: true, subtree: true });
})();
