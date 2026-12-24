# Rítmika — Project Context

Karaoke party game estilo Jackbox. Servidor en la nube en un VPS de Oracle Cloud Infrastructure (OCI), los jugadores se conectan desde cualquier lugar con internet. Sin hotspot local, sin WiFi de PC. Render queda descartado.

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Servidor | Node.js + Express + Socket.io + better-sqlite3 + qrcode + compression (puerto 3000) |
| TV (pantalla grande) | HTML/JS vanilla + Tailwind + Anime.js + GSAP + SVG, ~2566 líneas HTML + 9 módulos JS en `public/js/` (~4310 líneas) |
| Control móvil | HTML/JS vanilla + Tailwind, ~1960 líneas en `public/mobile.html` |
| Base de datos | SQLite (`better-sqlite3`, ~1.7MB, 4,501 canciones en `server/songs.db`) |
| Launcher nativo | C# WinForms (.NET Framework 4.x), compilado con csc.exe (sin dependencias externas) |
| Ventana de juego | WebView2 (Edge runtime incluido en Windows 10/11) |
| Build | `build.bat` — genera icono, descarga WebView2, compila C#, copia DLLs |
| Audio | winmm.dll (MCI) via P/Invoke — MP3 con alias `ritmika_bgm` |
| Video storage | Cloudflare R2 (presigned URLs via AWS SDK) |
| Assets | WebP (avatares, vignettes Axolo), MP3 (765 archivos de audio) |

---

## Archivos clave

### Servidor
- `server/index.js` — ~800 líneas. Express + Socket.io + SQLite. Pasarela de eventos JSON entre TV y celulares + endpoints de datos con filtros dinámicos. Compresión gzip. QR con `qrcode` (npm). Presigned URLs de Cloudflare R2 para video. Endpoints: `/`, `/tv`, `/pc`, `/join`, `/qr-game`, `/qr-wifi`, `/api/network-config`, `/api/songs`, `/api/artists`, `/api/artist-map`, `/api/audio-files`, `/api/health`, `/api/video-url`, `/api/game-modes`.
- `server/songs.db` — Base de datos SQLite con 4,501 canciones (deduplicadas y ampliadas con 220 rolas MX verificadas en R2). Columnas: `id`, `title`, `artist`, `genre`, `url`, `duration`, `mode`. Índices en genre y artist.
- `server/game_modes_config.json` — Configuración de 7 modos de juego estructurados con filtros de género.
- `server/deezer_audit.json` — Auditoría de la API de Deezer para resolución de géneros de artistas.

### Frontend
- `public/tv.html` — ~2566 líneas. HTML/CSS + inline JS mínimo (keyboard/gamepad, debug panel, fullscreen). La lógica del juego está modularizada en `public/js/`.
- `public/js/tv/constants.js` — 861 líneas. Configuración: géneros, retos, frases Axolo, presets de audio, colores de ruleta.
- `public/js/tv/game.js` — 1354 líneas. Lógica core: rondas, karaoke, votación, podio, ruleta, song selection server-side.
- `public/js/tv/lobby.js` — 728 líneas. Lobby, QR, joins, sala de espera, bot system.
- `public/js/tv/socket.js` — 463 líneas. Eventos Socket.io, rate limiting, relay TV↔Server.
- `public/js/tv/flow.js` — Director de fases audio-aware. Espera a que termine la voz de Axolo, calcula pausas sobre audio real y transmite `PHASE_STATE` a los celulares para habilitar controles móviles (girar / listo / siguiente).
- `public/js/tv/main-menu.js` — Menú principal Palenque Arcade: selección de show, hero, modales de ajustes/cómo jugar/créditos y transición al lobby.
- `public/js/tv/native-boot.js` — En Android (`?native=1`) oculta preboot/bootloader y entra directo al menú web, sin una UI nativa duplicada.
- `public/js/tv/dpad-nav.js` — Navegación D-pad/teclado unificada con foco visible, trampa de modales y recuperación de foco.
- `public/js/tv/performance.js` — Perfiles Automático/Rendimiento/Calidad; en nativo usa Rendimiento por defecto.
- `public/css/performance.css` — Apaga loops, filtros, halftones y capas decorativas en modo Rendimiento.
- `public/css/premium-fx.css` — Capa visual premium de ruleta, retos, apagón y tomatazos; se carga al final del `<head>` para ganar la cascada y se apaga en Rendimiento.
- `public/js/tv/premium-fx.js` — Envuelve las funciones existentes (sin reescribir la lógica) para añadir escenario, ranking, ganador, reto premium y tomatazo con estela/impacto.
- `public/css/tailwind.build.css` — Tailwind precompilado (~34 KB). Reemplaza el runtime Play CDN; regenerar con `npm run build:css` al agregar clases.
- `public/libs/tailwind.js` — runtime legado sin uso; se conserva solo como respaldo histórico.
- `public/libs/gsap.min.js` — sin uso desde que el latido del bootloader pasó a CSS.
- `public/css/main-menu.css` — Estilos neo-brutalistas del menú, animaciones, modales y responsive para 1366×768 / 1920×1080.
- `public/assets/menu/` — Fondo y portadas de modo generados con ComfyUI/SDXL + `papel_picado.svg` vectorial.
- `public/js/tv/state.js` — 54 líneas. Estado global del juego (players, scores, round, etc.).
- `public/js/tv/ui.js` — 301 líneas. Helpers de UI, cut-in system Axolo, DOM manipulation.
- `public/js/bootloader.js` — 190 líneas. Bootloader de 5 pasos + preboot splash.
- `public/js/animations.js` — 290 líneas. UISounds (Web Audio API synthesizer) + RitmikaStyleFX (confetti, screen-shake, pop-in, stagger, glowPulse, etc.).
- `public/js/styles.js` — 68 líneas. CSS helper functions.
- `public/mobile.html` — ~2015 líneas. Control táctil. 8 pantallas: join, avatar, géneros, artistas, sala de espera, panel de control, asignación R2, podio. Service Worker PWA. Haptic feedback. Fullscreen automático. Deep-linking con `?code=`. Catálogo de artistas vía `/api/artist-map`.
- `public/assets/audio/` — 765 archivos MP3. Voces Axolo por género (20×9 géneros = 180 barks), reacciones de voto (20×4 tiers), 130 audios emo, y el resto intros, premios, variantes de premiación, lobby, rondas y SFX.
- `public/assets/roulette_bg_stage_wide.webp` — Fondo 16:9 del escenario de ruleta (ComfyUI/SDXL).
- `public/assets/tomato_projectile_hd.webp` / `tomato_splat_hd.webp` — Tomate y estallido HD con alfa real.
- `public/assets/avatars/` — 8 WebP de avatares con transparencia alfa real (generados con IA + floodfill, convertidos de PNG a WebP).
- `public/assets/tio_axolo_vignette_<emocion>.webp` — Assets de la mascota en modo RGBA con transparencia real. 6 emociones: `neutral`, `laughing`, `mischievous`, `sad`, `angry`, `singing`. + `tio_axolo_body.webp` para pantalla de carga. + Variantes por modo: `axolo_anime.webp`, `axolo_emo.webp`, `axolo_ranchera.webp`, `axolo_nostalgia.webp`.
- `public/assets/` — También incluye: `logo_ritmika.webp`, fondos (`bg_neon_club.webp`, `bg_neon_y2k.webp`), decoraciones de lobby, assets de podio (`podium_bg_stage_wide.webp`, `podium_crown.webp`, `podium_trophy_ritmika.webp`), assets de ruleta, `loading_bg.mp4`, iconos de modo, favicon, tomato assets (SVG + WebP), fuentes woff2 (Fredoka, Paytone One).
- `public/libs/` — Tailwind.js local + Anime.js local + GSAP local + QRCode.min.js (CDN evitado para rendimiento).

### App Android TV (Kotlin)
- `android/app/src/main/java/party/ritmika/tv/MainActivity.kt` — WebView (`/tv?native=1`) + ExoPlayer + puente JS. La app usa el mismo menú/lobby web que PC; el video y el audio Bluetooth son nativos.
- `android/app/src/main/java/party/ritmika/tv/AudioPanelActivity.kt` — UI nativa neo-brutalista del panel Altavoz/Audio, navegable con D-pad.
- `android/app/src/main/java/party/ritmika/tv/LobbySettingsDialog.kt` — modal nativo de Ajustes sobre el lobby: Altavoz/Audio, música, movimiento reducido y rendimiento.
- `android/app/src/main/java/party/ritmika/tv/BluetoothAudioController.kt` — permisos, discovery, `createBond`, estado A2DP y `AudioDeviceCallback`.
- La bocina preferida se guarda por MAC en `SharedPreferences` (`ritmika_audio_panel`).
- Un APK normal **no puede forzar** `BluetoothA2dp.connect()`; “Reconectar” solo espera y refresca la reconexión automática de Android.
- `android/scripts/publish_ota.sh` — bump de versión, build release firmado y subida del APK + `latest.json` al VPS.

### Launcher Nativo (C#)
- `src/Launcher.cs` — 281 líneas. Arranca servidor Node.js, abre GameWindow directo (sin formulario previo). Limpia puerto 3000 antes de iniciar. Incluye `RButton` y `RPanel` custom controls (sin uso actual). Audio de inicio comentado (no reproduce nada al abrir).
- `src/GameWindow.cs` — 132 líneas. Ventana WebView2 fullscreen sin animación de carga (va directo al servidor). F11 toggle fullscreen. Polling al servidor cada 500ms. Flags de GPU y video acelerado.

### Build
- `npm run build:css` — precompila Tailwind a `public/css/tailwind.build.css`; ejecutarlo después de cambiar clases en HTML/JS. No se necesita el runtime `libs/tailwind.js`.
- `build.bat` — 62 líneas. Un solo paso: icono → dependencias → compilar → copiar DLLs.
- `scripts/migrate_to_sqlite.js` — Upsert seguro de `r2_db.json` a `server/songs.db`; preserva la columna `mode`.
- `scripts/import_party_tyme.js` — Audita/importa colecciones Party Tyme: dry-run, deduplicación contra R2, manifest CSV, subida y upsert en SQLite.
- `scripts/apply_genre_overrides.js` — Aplica correcciones de género por artista desde `server/genre_overrides.json` a `r2_db.json` y `songs.db`.
- `scripts/clean_titles.js` — Limpia títulos legacy (low, multi, estilo de, pista y letra, etc.) en `r2_db.json` y `songs.db`. Modo dry-run por defecto y `--apply`.
- `scripts/apply_artist_overrides.js` — Unifica variantes de artistas desde `server/artist_overrides.json` (Wisin & Yandel, Los Tigres del Norte, etc.).
- `scripts/tag_game_modes.js` — Etiqueta modos (ranchera, nostalgia, emo) sin borrar los existentes.
- `scripts/generate_icon.ps1` — Crea `ritmika.ico` desde `tio_axolo_body.webp`.
- `scripts/download_deps.ps1` — Descarga WebView2 SDK de NuGet, extrae DLLs.
- `scripts/generate_all_audio.js` — Genera voces con ElevenLabs API. Lee API key de `.env`. 172+ frases definidas. Soporta skip si el MP3 ya existe.
- `scripts/generate_podium_audio.js` — Genera audio de ceremonia de podio con ElevenLabs.
- `scripts/generate_audio_variety.js` — Genera variantes de voz para premiación, retos, catálogo y modo emo (mín. 5 por fase).
- `scripts/generate_podium_assets.py` — Genera escenario 16:9 y trofeos 3D de premiación con ComfyUI/SDXL + rembg.
- `scripts/generate_premium_avatars.py` — Genera los 8 avatares con ComfyUI/SDXL, recorte `rembg` y alfa real.
- `scripts/generate_podium_extra.js` — Audio extra de podio.
- `scripts/build_r2_db.py` — Construye la base de datos de Cloudflare R2 (genera r2_db.json).
- `scripts/crawl_drive.py` — Crawler de carpetas de Google Drive para archivos de karaoke.
- `scripts/convert_assets.py` — Convierte assets de imagen (PNG → WebP).
- `scripts/process_green.py` — Procesa assets de fondo verde con floodfill para transparencia.
- `scripts/fix_axolo_transparency.py` — Corrige transparencia de vignettes Axolo (un solo uso, rutas Windows).
- `scripts/audit_asset_transparency.py` — Audita que los assets de primer plano tengan alfa real (revisa los 67 del repo y lista los que tienen fondo horneado).
- `scripts/fix_asset_transparency.py` — Quita fondos horneados (tablero de ajedrez, croma verde, fondos blancos/grises) con floodfill desde el borde, sin perforar los blancos internos del dibujo. Flags: `--check`, `--auto-green`, `--auto-light`, `--from-transparent`, `--tol`, `--grow`.
- `scripts/fix_stars_transparency.py` — Corrige transparencia de assets de estrellas.
- `scripts/gen_lobby_deco.py` — Genera decoraciones de lobby.
- `scripts/generate_tomato_asset.py` — Genera assets de tomate (proyectil + salpicadura).
- `scripts/optimize_logo.py` — Optimiza/comprime imágenes de logo.
- `scripts/download_fonts.py` — Descarga/customiza fuentes web.
- `scripts/check_api.py` — Verifica conectividad/configuración de API.
- `scripts/add_audio.py` — Script para agregar assets de audio.

### Scripts de fix en raíz (15+ archivos)
- `fix_checkall.js`, `fix_conexion.cmd`, `fix_deleted_code.py`, `fix_dupes.js`, `fix_final.js`, `fix_leftover.py`, `fix_leftover_final.py`, `fix_mangled.py`, `fix_paths.js`, `fix_podium_css.py`, `fix_podium_html.py`, `fix_transition_and_keys.py`, `fix_transition_and_keys2.py`, `fix_tv.py`, `fix_video_visibility.py`
- `apply_brutalism.py`, `apply_brutalism2.py` — Aplican estilo neo-brutalismo al TV HTML.
- `check_audio.js`, `fix2.js`, `fix3.js`, `patch_tv.js`, `replace.js` — Scripts de mantenimiento varios.

### Config
- `.env` — `PORT=3000`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, `ADMIN_TOKEN`, `GITHUB_TOKEN`
- `server/genre_overrides.json` / `server/artist_overrides.json` — Correcciones curadas de género y nombres de artista.
- `server/game_modes_config.json` — Modos y filtros para el panel admin y futuros modos.
- `.gitignore` — Excluye `.env`, EXEs, DLLs de WebView2, `libs/webview2/`, `server/songs.db-shm`, `server/songs.db-wal`, `*.log`. Nota: `server/songs.db` **sí está trackeado** (se deploya con el código al VPS OCI).

---

## Arquitectura del juego

```
Servidor en la nube (VPS OCI)
  └── Node.js :3000

PC (TV)
  ├── Ritmika.exe (C# WinForms → GameWindow WebView2)
  │     ├── Abre GameWindow directo
  │     └── Inicia servidor Node.js, mata proceso previo en puerto 3000
  └── WebView2 carga http://localhost:3000

Celulares desde cualquier lugar
  └── http://<url-publica>:3000/join
```

### Flujo
1. Servidor Node.js arranca (local en la PC o en el VPS OCI)
2. GameWindow (WebView2) carga `http://localhost:3000` directo (sin pantalla de carga)
3. La TV muestra pantalla pre-boot → bootloader de 5 pasos → selección de modo
4. Se crea la sala → QR o link de invitación para compartir
5. Celulares abren `http://<IP>:3000/join` (por WiFi local o por internet público)
6. Tío Axolo (host) guía el juego: 3 rondas → podio de 5 fases

### Modos de juego (5)
- **Clásico** — Modo estándar con todos los géneros
- **Fiesta Emo** — IMPLEMENTADO (Rondas 1-3, overlays dramáticos, CSS temático, UI en móvil). `mode='emo'` ya tiene 58 canciones taggeadas.
- **Dolidas & Rancheras** — DATOS LISTOS (1.057 canciones con `mode='ranchera'`); la UI sigue en PRÓXIMAMENTE.
- **Nostalgia Pop** — DATOS LISTOS (299 canciones con `mode='nostalgia'`); la UI sigue en PRÓXIMAMENTE.
- **Fiesta Anime** — PRÓXIMAMENTE

### Rondas
- **Ronda 1 — "Tu Elección, Tu Condena"** — Ruleta, cada quien canta una canción de su preferencia + reto al **35%** (mín. 25 s, máx. 75 s)
- **Ronda 2 — "Fuego Cruzado"** — Los jugadores asignan canciones a otros; si la asignada termina ≥80 el cantante gana +15 y el asignador pierde 10; si ≤30 el asignador gana +5
- **Ronda 3 — "Apagón Mental"** — Igual que R1 pero con blackout de video/letras al **40%** (mín. 30 s, máx. 90 s)
- **Podio** — Ceremonia de 5 fases: título → premios especiales → 3ro/2do → ganador épico → podio final

### Reto, tomatazo y sabotaje (P0)
- El reto de Ronda 1 se envía a **todos los celulares**, queda en un HUD persistente de la TV y se evalúa en la votación con “¿Cumplió?”. Si ≥50% dice sí: **+15 pts**.
- La votación espera votos de score y de reto; los bots votan el reto. El cantante no puede autovotarse.
- El reto y el apagón ya no llevan voz de Axolo encima de la canción: solo un sting corto.
- Tomatazo: cuesta **10 pts**, solo se lanza al cantante actual y resta **−15 pts** a su canción (tope −30). El scoreboard muestra `Votos + Reto − Tomates`.
- Sabotaje real: el audio del video se mutea 3 s; el video no se pausa para no desincronizar.
- **Modo Fiesta 90 s** en Ajustes: recorta la canción y recalcula reto/apagón/voto sobre el clip.
- Escenario de karaoke: diseño 1920×1080 escalado y centrado con `ksApplyViewport()`; evita el video corrido en PC.
- `state.sabotageCounts` alimenta el premio **Vengador Anónimo** (antes se le daba al segundo lugar).
- Eventos nuevos: `player:challenge_vote` → `tv:challenge_vote`; broadcasts `CHALLENGE_START`, `CHALLENGE_CLEAR`, `TOMATO_HIT`.

### Géneros musicales (8 en frontend)
- Frontend (tv.html + mobile.html): reggaeton, banda, ranchera, rock, pop, cumbia, balada, **electronica**
- SQLite: 4,501 canciones (balada 1,051; pop 1,041; ranchera 812; banda 591; rock 370; cumbia 353; reggaeton 258; electrónica 25)
- Electrónica ya cuenta con 25 temas reales (Avicii, Daft Punk, Calvin Harris, Swedish House Mafia, David Guetta, Juan Magán, Nortec Collective, 3Ball MTY) y está reactivada en `mobile.html`

---

## Decisiones importantes

### Git — Commit y Push Automáticos
- **Repositorio remoto**: `https://github.com/ChronosBVRX/Ritmika.git` (origin/main)
- **Regla OBLIGATORIA**: Después de CADA cambio en el código, el agente DEBE hacer commit y push al remoto automáticamente, sin esperar a que el usuario lo pida.
- **Flujo de commit**:
  1. `git add -A`
  2. `git commit -m "mensaje descriptivo"` (explicar QUÉ y POR QUÉ)
  3. `git push`
- **Versionado**: Si se solicita incrementar la versión, usar `npm version patch|minor|major` — esto actualiza `package.json` y crea un tag en Git automáticamente.
- **UI**: La versión del `package.json` se emite a los clientes vía `socket.emit('server_version', ...)`. La web/PC la muestra en `#mm-version` como `v1.1.2 · WEB PC`; el móvil en `#version-display`.

### Dos versiones: Web/PC y Android TV
- **Web / PC**: se sirve en `/tv` (alias `/` y `/pc`). Usa el menú/lobby HTML completos de `public/tv.html`, mouse y teclado. Su versión vive en `package.json` y se muestra como `v1.1.2 · WEB PC`.
- **Android TV**: el APK carga `/tv?native=1` y usa **la misma UI web** que PC; `native-boot.js` entra directo al menú. Solo el video, el panel de audio Bluetooth y el modal de Ajustes son nativos. Su versión vive en `android/app/build.gradle.kts` y se publica con `android/scripts/publish_ota.sh`.
- **Regla de paridad obligatoria:** toda modificación funcional o visual se implementa y verifica en **Web/PC y Android TV** en el mismo cambio. No se acepta dejar una versión atrás.
- La independencia es solo de **versionado**: los números pueden avanzar por separado, pero la funcionalidad debe quedar en paridad. Como la UI es compartida, un cambio de menú/lobby/juego se aplica a ambos canales automáticamente; aun así hay que probarlo en los dos.
- Si un cambio es exclusivo de una plataforma (por ejemplo Bluetooth/A2DP), se documenta la excepción y se verifica que la otra versión siga funcionando.
- Tabla rápida de paridad:
  - **Menú/lobby:** `public/tv.html` + `public/js/tv/main-menu.js` (compartido).
  - **Juego (ruleta, karaoke, votación, podio):** el mismo WebView compartido.
  - **Ajustes:** modal HTML en PC; `LobbySettingsDialog` nativo en Android (abierto desde la web).
  - **Audio Bluetooth:** solo Android (`AudioPanelActivity`); en PC no aplica.
  - **Servidor/API/Socket.io:** compartido; se despliega con la web.
- Checklist mínimo: probar `/tv` en PC, probar el APK en Android, ejecutar `npm run test:all`, desplegar web y publicar OTA si el APK cambió.
- Desplegar la web **antes** del APK cuando el APK cambie de ruta o consuma un endpoint nuevo.
- Guía de release y comandos: `docs/RELEASES.md`.

### Navegación D-pad (WebView Android TV y teclado PC)
- `public/js/tv/dpad-nav.js` es el único dueño de la navegación por teclado/D-pad: menú, modales, lobby, ruleta, karaoke y podio.
- El foco inicial es `CREAR SALA` en el menú, `ATRÁS` en el lobby (o `EMPEZAR` si ya hay jugadores), y la acción principal de cada pantalla de juego.
- El anillo de foco es global y visible: `5px` cian; en Android se fuerza también con `html.ritmika-tv-lite :focus`.
- Menú: arriba/abajo recorre modos; derecha va al CTA; abajo del CTA o del último modo va a utilidades; arriba desde utilidades vuelve al modo seleccionado.
- Lobby: izquierda/derecha alterna Atrás/Ajustes; abajo va a Empezar si está visible; Escape/Back vuelve al menú.
- Los botones ocultos, deshabilitados, decorativos (`tabindex=-1`) y de debug (`btn-debug-*`) quedan fuera del recorrido. Si el foco cae en uno que se ocultó, se recupera al siguiente control válido.
- Modales: foco inicial en cerrar; flechas atrapadas dentro; Enter alterna; Escape/Back cierra y devuelve el foco al botón que lo abrió.
- `KEYCODE_BACK` de Android consulta `window.__ritmikaHandleBack()`: cierra modal → vuelve del lobby → sale de la app. `KEYCODE_BUTTON_B` equivale a Escape.
- Los diálogos nativos de Ajustes y Altavoz conservan su propio foco D-pad; al volver, el WebView recupera el foco.

### Menú principal Palenque Arcade
- La pantalla `#mode-selection-screen` es el menú principal: los modos son las opciones del menú, no un dashboard aparte.
- Sin auto-creado de sala. El show se elige explícitamente con teclado, mando o mouse; `Enter` sobre un modo crea la sala.
- La lista de jugadores vive solo en el lobby. El menú no muestra panel de jugadores.
- El arte del menú se genera con `tools/comfyui-ritmika/scripts/generate_menu_assets.py` (ComfyUI + SDXL) y `scripts/generate_menu_ornaments.py` (papel picado SVG).
- Los assets finales viven en `public/assets/menu/`; los PNG de staging quedan fuera del repo.

### Perfiles de rendimiento (Android TV)
- `performance.js` corre en `<head>` antes del primer paint y aplica `html.ritmika-perf` o `html.ritmika-quality`.
- En nativo, `auto` resuelve a **Rendimiento**; Calidad es una elección manual.
- Rendimiento apaga loops CSS, filtros grandes, halftones, confetti, screen-shake y transiciones de pantalla; el arte y la lógica se conservan.
- El APK usa `WebView.RENDERER_PRIORITY_IMPORTANT` mientras la TV está visible.
- El selector está en el modal nativo del lobby y también en el modal HTML de Ajustes para web.

### Panel nativo Altavoz / Audio (Android TV)
- Es una `Activity` nativa separada, no HTML: permisos, discovery y diálogos del sistema funcionan mejor con D-pad.
- Solo se abre desde el menú principal o el lobby, nunca durante una canción.
- Se puede abrir con el botón “🔊 ALTAVOZ” (D-pad) o con `KEYCODE_MENU`.
- El lobby tiene un botón **⚙ AJUSTES** (solo Android) que abre `LobbySettingsDialog`, un modal nativo sobre el WebView sin pausar la sala.
- El modal del lobby ofrece Altavoz/Audio, música del menú y movimiento reducido; también es alcanzable con D-pad.
- Los botones decorativos “Entra/Código/Avatar/A cantar” del lobby tienen `tabindex=-1` para no romper el orden de foco.
- El puente JS solo abre el panel; Bluetooth vive en Kotlin.
- No se fuerza A2DP. “Reconectar” reconsulta estado y espera 15 s la decisión de Android.
- “Abrir ajustes de Bluetooth” queda como último recurso explícito.
- La app Android sigue cargando `tv.html` remoto; el panel nativo se actualiza con el APK/OTA.

### Lobby con voz, sin cut-in
- `axoloSay()` sigue bloqueado en lobby para no tapar QR/código/lista con el cut-in.
- Los audios propios del lobby usan `axoloLobbySay()`: suenan sin cut-in, bajan la música y respetan la cola de voz.
- `LOBBY_PRESENTATION_PHRASES` (5) presenta el juego al entrar; `LOBBY_HOW_TO_PHRASES`, `LOBBY_ROUNDS_PHRASES` y `LOBBY_CARRILLA_PHRASES` (5 cada uno) rotan con los idle cada 45 s.
- Las líneas de jugador que se une y de nueva partida también usan `axoloLobbySay()`.
- Al iniciar la partida se detiene la voz del lobby; los diálogos con cut-in vuelven en la ruleta.

### Sin launcher panel — directo a GameWindow
- `Ritmika.exe` abre directo GameWindow (WebView2), sin formulario previo.
- El launcher C# solo inicia servidor y abre la ventana. Audio de inicio comentado.
- `RButton` y `RPanel` aún existen en `Launcher.cs` pero sin uso.

### WebView2 en vez de Chrome kiosk
- WebView2 es parte de Windows 10/11 (Edge runtime).
- F11 toggle fullscreen. Flags de GPU y video acelerado.
- Requiere DLLs: `WebView2Loader.dll`, `Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll` (auto-download por build.bat).

### QR codes locales con qrcode (npm)
- Endpoints: `GET /qr-game` y `GET /qr-wifi` generan QR con `qrcode` (npm).
- 400×400px, visibles desde lejos.

### Cloudflare R2 (Video Storage)
- Videos alojados en Cloudflare R2 (bucket `ritmika`). Las URLs legacy usan `media.pixelhub.party`, que ya no resuelve; el servidor entrega presigned URLs desde el endpoint R2.
- El servidor genera presigned URLs con expiración de 30 minutos vía AWS SDK.
- TV llama a `GET /api/video-url?id=<songId>` para obtener URL firmada.
- Fallback a URL pública si R2 no está configurado.
- Base de datos de canciones: SQLite (`server/songs.db`, 4,501 canciones).

### SQLite — Base de Datos de Canciones
- **Driver**: `better-sqlite3` (síncrono, nativo, rápido).
- **Schema**: Tabla `songs` con columnas `id`, `title`, `artist`, `genre`, `url`, `duration`, `mode`. Índices en `genre` y `artist`.
- **Origen**: Migrada desde `r2_db.json` (~1MB JSON) a `songs.db` (~0.5MB SQLite).
- **Endpoints**:
  - `GET /api/songs?id=X` — canción individual por ID
  - `GET /api/songs?genres=pop,rock&artists=Shakira&exclude=id1,id2&random=true&limit=1` — filtro dinámico con ORDER BY RANDOM()
  - `GET /api/artists?genres=pop` — artistas distintos por género
  - `GET /api/artist-map` — todos los artistas agrupados por género (para mobile)
- **TV**: `pickSongForPlayer()` ahora es async, hace 3 intentos server-side (artista → género → fallback random), pasa `songQueue` como `exclude`. Ya no almacena el catálogo completo en `window.catalogoKaraoke`.
- **Ronda 2**: Pool de canciones se obtiene de `/api/songs?genres=...&limit=60` en vez de filtrar el catálogo completo client-side.

### Controles custom (RButton, RPanel) — sin uso actual
- `RButton` hereda `Control`, dibuja rectángulo redondeado con `GraphicsPath`.
- Efecto hover: suma 20 a cada componente RGB con `Math.Min(255, ...)`.
- `RPanel` hereda `Panel`, dibuja fondo redondeado. No llama `base.OnPaint(e)`.

### Persistencia en TV
- `localStorage` guarda: `ritmika_game_state` (players, scores, round, songs, currentSingerIdx, songQueue, assignedSongs).
- TTL: 4 horas. Auto-guarda en: joins, leaves, cambios de ronda, votación, fin de canción.
- Restore banner al recargar: pregunta si restaurar, mergea por nombre.

### Rate limiting (server)
- Tomatazo: 2s por socket
- Emoji: 500ms
- Sabotaje: 3s
- Video URLs: 30 requests/IP/minuto
- Cleanup en disconnect.

### Scores por voto
- Solo 10, 30, 60, 100. Valores inválidos → clamped a 10.

### Compresión y caching
- Compresión gzip activa en todas las respuestas HTTP (`compression` npm).
- HTML: `no-store, no-cache, must-revalidate, private`.
- Assets estáticos: `public, max-age=31536000, immutable` (1 año).

### Audio
- `AudioPlayer` clase estática en Launcher.cs: P/Invoke a `winmm.dll` (`mciSendString`). Alias: `ritmika_bgm`.
- `PlayOnce()` abre y reproduce una vez. `PlayLoop()` añade "repeat". `Stop()` detiene y cierra.
- **Audio de inicio desactivado**: `new_game.mp3` está comentado en el código.
- **`menu_music.mp3` SÍ existe** en `public/assets/audio/`.

### Variedad de audio (mín. 5 por fase)
- Lobby: 5 presentaciones, 5 explicaciones de cómo jugar, 5 de rondas y 5 de carrilla; rotan sin cut-in.
- `PODIUM_VOICE` en `game.js` elige al azar entre 5 variantes para intro, Gallo, Tomate, Vengador, 3.º, 2.º, buildup y revelación del ganador.
- `emo/` tiene 5 variantes para rondas, podio, premios y carrilla; los archivos que faltaban de reto/diario/dedicatoria ya existen.
- `challenge_intro`, `catalog_ready`, `award_rey` y los prompts/reacciones emo también llegan a 5.
- `AXOLO_PRESET_MAP` se resolvió con `axoloMoodForFile()` para que las variantes nuevas conserven la emoción del cut-in.

### Sistema de voces Axolo (`public/js/tv/ui.js` + `tv.html`)
- `axoloSay(text, moodOrDuration)` → función principal. Reproduce audio MP3 y muestra cut-in.
- `hacerHablarAlAxolo(texto, audioFile)` → normaliza `.wav` a `.mp3` en runtime. Todos los archivos reales son MP3.
- `AXOLO_PRESET_MAP` → mapea archivo de audio a emoción del retrato (talking, mischievous, laughing, angry). Sad y singing manejados en el cut-in handler.
- `GENRE_BARKS` → 9 géneros × 20 frases cada uno = 180 barks totales.
- SFX ducking: el volumen de todos los SFX baja cuando Axolo habla (`duckSfx()`/`unduckSfx()`).

### Avatares de jugadores (`public/assets/avatars/`)
- 8 WebP de 768×768 con transparencia alfa real, estilo **figura 3D coleccionable de fiesta** (cabeza de objeto + cuerpo party) y encuadre busto para chips pequeños, generados con ComfyUI/SDXL Juggernaut XL.
- Recorte con `rembg` (u2netp) y limpieza de sombra de contacto; sin piso, sin sombra horneada y con margen uniforme. Script: `scripts/generate_premium_avatars.py`.
- Nombres: `avatar_0_taco_rockero.webp` … `avatar_7_pulpo_salsero.webp`.
- Catálogo de avatares (id → emoji, label, color):
  - 0: 🌮 Taco Rockero — `#f97316`
  - 1: 🌶️ Chile Enmascarado — `#ef4444`
  - 2: 🍹 Tequila Fiestero — `#a855f7`
  - 3: ⭐ Estrella de Rock — `#facc15`
  - 4: 🦜 Loro Cumbiambero — `#22c55e`
  - 5: 🎸 Guitarra Mágica — `#3b82f6`
  - 6: 👑 Rey del Palenque — `#ec4899`
  - 7: 🐙 Pulpo Salsero — `#06b6d4`

### Tío Axolo — Character Cut-in System (Estilo Persona / RPG)
- **Modo Oculto por Defecto**: Tío Axolo no se visualiza de forma permanente. Su retrato y cuadro de diálogo se disparan dinámicamente al hablar.
- **Activos de Expresión WebP**: Archivos de imagen transparente por contexto (`tio_axolo_vignette_<mood>.webp`): `neutral`, `laughing`, `mischievous`, `sad`, `angry`, `singing`. + Variantes por modo de juego.
- **6 emociones** con colores: talking (yellow `#ffe600`), mischievous (purple `#9b00ff`), laughing (magenta `#f0047f`), angry (red `#ef4444`), sad (slate `#1e293b`), singing (cyan `#22d3ee`).

#### Estructura HTML del Cut-in:
```html
<div id="axolo-cutin-overlay" class="pointer-events-none">
  <div id="axolo-cutin-bar">
    <div id="axolo-cutin-portrait-wrap">
      <img id="axolo-cutin-portrait" src="/assets/tio_axolo_vignette_neutral.webp" />
    </div>
    <div id="axolo-cutin-textbox">
      <div id="axolo-cutin-text">...</div>
    </div>
  </div>
</div>
```

#### CSS clave de la franja inclinada (Skewed & Un-skewed):
- La franja diagonal `#axolo-cutin-bar` aplica una inclinación de `-12deg` (`transform: skewX(-12deg)`).
- El retrato y la caja de texto aplican `skewX(12deg)` para contrarrestar.
- Entrada elástica con `filter: blur(10px)` a `blur(0)`.

#### Efecto de Sonido Sintetizado ("Swoosh"):
- Web Audio API en `playSwooshSound()`. Barrido de sierra de 80Hz a 1400Hz con filtro paso bajo.

### Estilo visual — Neo-Brutalismo (Jackbox-style)
- Paneles con `border: 4px solid #111827; box-shadow: N px N px 0px #111827`.
- Tipografía: `Paytone One` (títulos) y `Fredoka` (instrucciones).
- Colores: fondo `#0f172a`, acento `#ffe600` (amarillo), `#00e5ff` (cian), `#f0047f` (magenta), `#ec4899` (rosa).

### Pantalla Pre-boot y Bootloader (`public/js/bootloader.js` + `tv.html`)
- **Pre-boot**: Splash con imagen de Axolo y botón "Entrar a Ritmika" que desbloquea el AudioContext del navegador.
- **Bootloader**: Secuencia de 5 pasos: 1) Conectar al servidor, 2) Crear sala, 3) Verificar catálogo (vía `/api/health`), 4) Verificar FFmpeg, 5) Optimizar motor de juego. Incluye retry button y done banner.

### Audio Preloader (`public/js/bootloader.js`)
- Durante el boot, pre-descarga todos los MP3s de `public/assets/audio/` vía `/api/audio-files`.
- Max 6 descargas concurrentes. Evita buffers durante el juego.

### Debug Panel (inline en `tv.html`, ~50 líneas)
- Ctrl+Shift+D activa un overlay con info de debug: estado de video, código de sala, etc.

### Service Worker (mobile.html)
- Registra `/service-worker.js` para soporte PWA.
- Deep-linking: `?code=ABCD` pre-llena el código de sala.

### Haptic Feedback (mobile.html)
- `navigator.vibrate()` en: tomatazo (`[50,30,80,30,50]`), tomatazo rechazado (`[100,50,100]`), voto (`40ms`), sabotaje (`[30,20,80]`).

---

## Build & Deploy

### Dos canales de release

| Canal | Entrada | Versión | Deploy |
|-------|---------|---------|--------|
| **Web / PC** | `/tv` (alias `/`, `/pc`) | `package.json` (`1.1.2`) | `systemd` en `prod-micro-1` (`karaoke.pixelhub.party`) |
| **Android TV** | APK `/download/ritmika-tv.apk` | `android/app/build.gradle.kts` (`1.0.13`, code 14) | `android/scripts/publish_ota.sh` |

**Web / PC (`prod-micro-1`, `140.84.162.159` — `/opt/ritmika`, `ritmika.service` detrás de Caddy en `:3010`):**
```bash
ssh -i ~/.ssh/id_ed25519 ubuntu@140.84.162.159 \
  'cd /opt/ritmika && git pull --ff-only origin main && sudo systemctl restart ritmika.service'
```
*(La IP anterior `159.54.146.146` / `ritmika.duckdns.org` quedó obsoleta. `prod-micro-2` (`160.34.222.66`) solo corre `vision-edge-cache`.)*

**Android TV:**
```bash
export ANDROID_HOME="$HOME/Android/sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
android/scripts/publish_ota.sh patch "notas de la version"
```

Los detalles y la verificación de cada canal están en `docs/RELEASES.md`.

### Requisitos
- Windows 10/11
- .NET Framework 4.6.2+ (csc.exe en `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\`)
- Node.js + npm (para servidor y dependencias)
- Python 3 + Pillow (para procesado de assets de imagen)

### Compilar
```bat
build.bat
```
Pasos:
1. Verifica dependencias
2. Genera `ritmika.ico` desde `tio_axolo_body.webp`
3. Busca csc.exe
4. Compila `src/Launcher.cs` + `src/GameWindow.cs` → `Ritmika.exe`
5. Copia `WebView2Loader.dll` y `Microsoft.Web.WebView2.*.dll` junto al EXE

### Migración de Base de Datos
```bash
node scripts/migrate_to_sqlite.js   # Genera server/songs.db desde r2_db.json
```

### Resultado
- `Ritmika.exe` (~24KB) + DLLs de WebView2 (~2MB total)

---

## Bugs conocidos / Gotchas

1. **RButton hover crash (fixed)** — `Color.FromArgb(bg.R + 20, ...)` se desborda si el color base tiene componentes > 235. Usar `Math.Min(255, ...)`. Bug ya corregido en `Launcher.cs:168-171`.
2. **Rounded panel children painting** — `RPanel.OnPaint` no llama `base.OnPaint(e)`. Si algún control hijo no se renderiza, agregar `base.OnPaint(e)`.
3. **MP3 decoding** — MCI puede fallar con ciertos MP3. Si no suena, probar con WAV o instalar codec.
4. **WebView2 no disponible** — En Windows 10 sin Edge/WebView2 runtime, GameWindow falla. Windows Update lo instala.
5. **Multi-monitor** — `Screen.PrimaryScreen.Bounds` puede no ser el monitor deseado.
6. **Inclinación de Franjas (Skew & Un-skew)** — Aplicar sesgo inverso (`skewX(12deg)`) en capas internas.
7. **Sintetizador Web Audio API** — Osciladores nativos con rampas de ganancia y frecuencia exponenciales para efectos offline.
8. **tio_axolo_vignette_*.webp deben ser RGBA** — Generadas con IA sobre verde plano, procesadas con Pillow floodfill.
9. **Origen de rotación SVG (transform-origin)** — Usar valores absolutos en px (ej: `250px 250px`), nunca `center`.
10. **Colapso de altura en video por Tailwind Preflight** — Forzar dimensiones en contenedor `.tv-screen` y `position: absolute` en `<video>`.
11. **Electrónica sin canciones en DB** — *(Resuelto 2026-12-23)* Ahora hay 25 canciones reales de electrónica y el género está reactivado en `mobile.html`.
12. **Podio no se veía (fixed)** — Eliminar `#podium-screen` antiguo del DOM y recrear elemento nuevo con CSS inline.
13. **Entidades HTML (`textContent` vs `innerHTML`)** — Usar `.innerHTML` al inyectar entidades como `&#127942;`.
14. **Assets de Premiación Premium** — Procesados con floodfill para transparencia perfecta.
15. **Audio de inicio desactivado** — `new_game.mp3` está comentado en Launcher.cs. No suena nada al abrir.
16. **Formato de assets: PNG → WebP** — Todos los avatares y vignettes Axolo fueron convertidos de PNG a WebP.
17. **DB principal: SQLite** — El servidor carga `songs.db` (ya no `r2_db.json`). URLs apuntan a `media.pixelhub.party` (Cloudflare R2).
18. **Referencias `.wav` en GENRE_BARKS pero archivos `.mp3`** — Funciona gracias a normalización en runtime, pero es frágil.
19. **Video black screen en WebView2** — El compositor de Chromium a veces no detecta la fuente de video. Fix: asignar `video.src` antes del double `requestAnimationFrame`.
20. **Ronda 2 — Asignaciones lentas** — El spin button se oculta hasta que todos asignan o pasan 30s. Si un jugador no responde, la rueda gira igual.

---

## Próximos pasos sugeridos

- [x] Integrar avatares como imágenes reales en player cards, ruleta y móvil
- [x] Launcher detecta si Node.js está instalado
- [x] `menu_music.mp3` — Ahora SÍ existe
- [x] Premiación Premium inmersiva
- [x] Limpiar scripts legacy
- [x] Filtro dinámico en Ronda 2 (Fuego Cruzado)
- [x] Convertir assets de PNG a WebP
- [x] Integrar Cloudflare R2 para video
- [x] Migrar DB de JSON a SQLite (better-sqlite3)
- [x] Eliminar almacenamiento de catálogo completo en TV (server-side filtering)
- [ ] **Flujo del juego roto** — Investigar por qué después de la ruleta no empiezan los videos
- [ ] **Activar audio de inicio** — `new_game.mp3` está comentado, decidir si reactivar
- [ ] **Probar restore banner en TV** (recargar en medio del juego)
- [ ] **Probar Ronda 2 (Fuego Cruzado)** completa
- [ ] **Probar con 4+ jugadores simultáneos**
- [x] Implementar modo de juego Fiesta Emo (No es una fase)
- [x] Importar colección Party Tyme (670 pistas nuevas, catálogo en 4,515)
- [ ] Implementar otros modos de juego (Anime, Ranchera, Nostalgia)

---

## Estado actual (resumen ejecutivo)

| Componente | Estado | Notas |
|-----------|--------|-------|
| **Web / PC** | **COMPLETO** | `/tv` (alias `/`, `/pc`), menú/lobby HTML, versión `1.1.2` |
| **Android TV** | **COMPLETO** | Misma UI web que PC + audio/Ajustes nativos, versión `1.0.13` (code 14), OTA |
| Server | **COMPLETO** | ~800 líneas, Express + Socket.io + SQLite, R2 presigned URLs, endpoints filtrados |
| TV Frontend | **COMPLETO** | ~2566 líneas HTML + 9 módulos JS (~4310 líneas), server-side song selection, sin catálogo en memoria |
| Mobile Frontend | **COMPLETO** | ~1960 líneas, artist map via API, 8 pantallas, PWA, haptic |
| Launcher C# | **COMPLETO** | 281 líneas, bug de RButton corregido, audio desactivado |
| GameWindow | **COMPLETO** | 132 líneas, WebView2, sin animación de carga |
| Build System | **COMPLETO** | EXE compilado y funcional, DLLs presentes |
| Audio Assets | **COMPLETO** | 765 MP3s (180 genre barks + 80 vote reactions + 130 emo + variantes/SFX) |
| Avatar Assets | **COMPLETO** | 8 WebP presentes |
| Axolo Assets | **COMPLETO** | 6 vignettes WebP + body + variantes por modo |
| Karaoke DB | **COMPLETO** | 4,501 canciones (742 artistas) en SQLite (`songs.db`), deduplicadas y ampliadas con 220 rolas MX verificadas en R2 |
| menu_music.mp3 | **EXISTE** | Archivo presente en public/assets/audio/ |
| Audio de inicio | **DESACTIVADO** | new_game.mp3 comentado en Launcher.cs |

---

## Convenciones de código
- Server: `server/index.js` — CommonJS (require), sin TypeScript
- TV/Mobile: HTML vanilla, sin frameworks. Tailwind + Anime.js + GSAP para animaciones.
- C#: .NET Framework 4.x, WinForms, sin librerías externas.
- Sin comentarios en código a menos que sea necesario.
- `camelCase` en JS, `PascalCase` en C#.

---

## Guía de Estética, Diseño y Animaciones (Estándar: Persona 5)

### 1. Sistema de Diálogos y Cut-ins
- **Estilo Inclinado (Skew)**: Usar `skewX(-12deg)` en contenedores, `skewX(12deg)` en contenido interno.
- **Movimiento y Velocidad**: Entradas/salidas rápidas con `filter: blur(10px)` a `blur(0)`.
- **Sonido Sincronizado**: Swoosh sintetizado con Web Audio API.

### 2. Estilo Visual: Jackbox + Persona 5
- **Paleta**: Fondo oscuro (`#0f172a`) + bloques vibrantes: `#ffe600`, `#00e5ff`, `#f0047f`, `#ec4899`.
- **Tipografía**: `Paytone One` (títulos), `Fredoka` (instrucciones).
- **Neo-Brutalismo**: `border: 4px solid #111827; box-shadow: 7px 7px 0px #111827`.

### 3. Microinteracciones (Anime.js + GSAP)
- **Pop-ins**: Rebotes elásticos con `elasticity`. `stagger` para apariciones en cadena.
- **Eventos**: `screen-shake`, `glowPulse`, confetti bursts.
- **Feedback**: Botones móviles con translate al hacer tap.

### 4. Manejo de Assets
- **Transparencia RGBA**: Floodfill desde esquinas, formato WebP final.
- **SVG**: Usar `<image>` con `transform-origin` en px absolutos.

### 5. Pipeline de Generación de Imágenes (IA + Transparencia)
- Prompt: "sobre un fondo verde plano y sólido"
- Estilo: 3D cartoon / mascota de fiesta
- Procesamiento: Pillow floodfill desde esquinas
- Formato final: `.webp` (convertido desde PNG RGBA)

### REGLA ESTRICTA DE EDICIÓN EN tv.html
**NUNCA** usar herramientas de reemplazo difuso (fuzzy replace) en `public/tv.html` para bloques de código que contengan llaves repetitivas, arrays o listeners genéricos. **SOLUCIÓN OBLIGATORIA**: Usar scripts de Node.js (`node -e`) con expresiones regulares seguras o `indexOf`/`splice` basado en líneas precisas. Verificar sintaxis después de cada edición.
