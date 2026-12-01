// Bobby Carrot Collection — Mod: Standardized Camera Height & Clean Unified Menu
// Standardizes camera vertical height (in tiles) and smooth follow across Parts 1–5 + 9 DLCs,
// and replaces cluttered J2ME phone menus with a clean, minimalist dark-glass menu in all games.
(function () {
  if (!window.BobbyMods) return;

  const MOD_ID = 'standard-camera-clean-menu';
  const LS_CAM_HEIGHT = 'bobby_std_cam_height_v1';
  const HEIGHT_PRESETS = ['10', '12', '14', '16', '18', '20', 'fit'];

  let camHeightPref = '14'; // default: 14 visible tiles tall in EVERY Bobby Carrot part!
  try {
    const saved = localStorage.getItem(LS_CAM_HEIGHT);
    if (saved && HEIGHT_PRESETS.includes(saved)) camHeightPref = saved;
  } catch (e) {}

  let camSelectEl = null;
  let uiMounted = false;
  const camStates = new WeakMap();

  function getCamState(game) {
    let st = camStates.get(game);
    if (!st) {
      st = { x: 0, y: 0, snap: true, pulse: 0 };
      camStates.set(game, st);
    }
    return st;
  }

  function engineKind(game) {
    const id = String((game && game.gameId) || '');
    if (id === 'b1') return 'b1';
    if (id === 'b2') return 'b2';
    if (id === 'b3') return 'b3';
    if (id === 'b4') return 'b4';
    return 'b5';
  }

  function getTileSize(game) {
    const k = engineKind(game);
    if (k === 'b1' || k === 'b2') return 16;
    if (k === 'b4') return 24;
    return 32;
  }

  function getAccentColor(game) {
    const k = engineKind(game);
    if (k === 'b1') return { hi: '#fb923c', lo: '#ea580c' };
    if (k === 'b2') return { hi: '#38bdf8', lo: '#0284c7' };
    if (k === 'b3') return { hi: '#c084fc', lo: '#9333ea' };
    if (k === 'b4') return { hi: '#f472b6', lo: '#db2777' };
    return { hi: '#facc15', lo: '#ca8a04' };
  }

  function isMenuActive(game) {
    if (!game || !game.menuItems || !game.menuItems.length) return false;
    const k = engineKind(game);
    if (k === 'b1') return game.bc === 3 || game.bc === 6 || game.bc === 11;
    if (k === 'b2') return game.bc === 3 || game.bc === 6;
    if (k === 'b3') return game.bc === 3 || game.bc === 6 || game.bc === 15 || game.bc === 16;
    if (k === 'b4') return !!game.menuOpen;
    return !!(game.menuOpen || (game.state === 12 && game.menuItems.length > 0));
  }

  function isRussianEnabled() {
    return !!(window.BobbyMods && window.BobbyMods.isEnabled('russian-translation'));
  }

  function getMenuTitle(game) {
    const ru = isRussianEnabled();
    const k = engineKind(game);
    if (k === 'b1' || k === 'b2' || k === 'b3') {
      if (game.bc === 6) return ru ? 'ПАУЗА' : 'PAUSE';
      if (game.bc === 11) return ru ? 'РЕЖИМ ИГРЫ' : 'GAME MODE';
      if (game.bc === 15) return ru ? 'ЭПИЗОДЫ' : 'EPISODES';
      if (game.bc === 16) return ru ? 'ЯЗЫК' : 'LANGUAGE';
      return ru ? 'ГЛАВНОЕ МЕНЮ' : 'MAIN MENU';
    }
    if (k === 'b4') {
      if (game.menuKind === 1) return ru ? 'ПАУЗА' : 'PAUSE';
      if (game.menuKind === 2) return ru ? 'ЯЗЫК' : 'LANGUAGE';
      if (game.menuKind === 3) return ru ? 'ЭПИЗОДЫ' : 'EPISODES';
      return ru ? 'ГЛАВНОЕ МЕНЮ' : 'MAIN MENU';
    }
    if (game.state === 12 && !game.menuOpen) return ru ? 'ПОЕЗД' : 'TRAIN';
    if (game.menuKind === 1) return ru ? 'ПАУЗА' : 'PAUSE';
    if (game.menuKind === 2) return ru ? 'ЯЗЫК' : 'LANGUAGE';
    if (game.menuKind === 3) return ru ? 'ЭПИЗОДЫ' : 'EPISODES';
    if (game.menuKind === 5) return ru ? 'МУЗ. АВТОМАТ' : 'JUKEBOX';
    return ru ? 'ГЛАВНОЕ МЕНЮ' : 'MAIN MENU';
  }

  // Exact Clean Menu layout geometry in logical canvas coordinates
  // Shared by BOTH drawCleanMenu() AND mouse hover/click hit-testing!
  function computeMenuLayout(game) {
    if (!window.BobbyMods.isEnabled(MOD_ID) || !isMenuActive(game)) return null;
    const w = game.w || 320;
    const h = game.h || 240;
    const items = game.menuItems;

    // Exact float-precision scaling so HiDPI 4K/1080p vector typography & spacing stay razor-sharp at any tile size!
    const s = h / 360;
    const fontPx = +(Math.max(7.5, 13.5 * s)).toFixed(2);
    const titlePx = +(Math.max(6.5, 10.2 * s)).toFixed(2);
    const hintPx = +(Math.max(5.8, 8.8 * s)).toFixed(2);
    const rowH = +(Math.max(14, 27 * s)).toFixed(2);
    const padX = +(Math.max(8, 16 * s)).toFixed(2);
    const padTop = +(Math.max(16, 30 * s)).toFixed(2);
    const padBot = +(Math.max(14, 24 * s)).toFixed(2);

    const maxVis = Math.max(3, Math.min(items.length, Math.floor((h * 0.82 - padTop - padBot) / rowH)));
    const count = Math.min(maxVis, items.length);

    const k = engineKind(game);
    if (k === 'b1' || k === 'b2') game.visLines = maxVis;
    else game.visMenuRows = maxVis;

    let top = game.menuTop || 0;
    const sel = game.menuSel || 0;
    if (sel < top) top = sel;
    if (sel >= top + count) top = sel - count + 1;
    top = Math.max(0, Math.min(Math.max(0, items.length - count), top));
    game.menuTop = top;

    const panelW = Math.round(Math.max(Math.min(w - 16, 150 * s), Math.min(w - 16, 236 * s)));
    const panelH = padTop + count * rowH + padBot;
    const panelX = Math.round((w - panelW) / 2);
    const panelY = Math.round((h - panelH) / 2);
    const topY = panelY + padTop;

    return {
      s, fontPx, titlePx, hintPx, rowH, padX, padTop, padBot,
      count, maxVis, panelW, panelH, panelX, panelY, topY
    };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function getItemDisplayLabel(game, rawItem) {
    const k = engineKind(game);
    if ((k === 'b1' || k === 'b2') && typeof game.tr === 'function') {
      return game.tr(rawItem);
    }
    return String(rawItem || '');
  }

  function getItemStatusBadge(game, idx) {
    const k = engineKind(game);
    if (k === 'b3' && game.bc === 15) {
      const ep = game.epListMap && game.epListMap[idx];
      if (ep == null) return null;
      if (!game.epUnlocked[ep]) return { text: '🔒', color: '#9ca3af', locked: true };
      if (game.epCleared[ep]) return { text: '✓', color: '#4ade80', locked: false };
      return { text: '●', color: '#fbbf24', locked: false };
    }
    if (k === 'b4' && game.menuKind === 3) {
      const ep = game.menuCodes && game.menuCodes[idx];
      if (ep == null) return null;
      if (game.epLevel[ep] < 0) return { text: '🔒', color: '#9ca3af', locked: true };
      if (game.epCleared[ep]) return { text: '✓', color: '#4ade80', locked: false };
      return { text: '●', color: '#fbbf24', locked: false };
    }
    if (k === 'b5' && game.menuKind === 3) {
      const epIdx = game.menuCodes && game.menuCodes[idx];
      if (epIdx == null) return null;
      if (game.epCleared[epIdx]) return { text: '✓', color: '#4ade80', locked: false };
      return { text: '●', color: '#38bdf8', locked: false };
    }
    return null;
  }

  function drawCleanMenu(game, ctx) {
    const geo = computeMenuLayout(game);
    if (!geo) return false;
    const { s, fontPx, titlePx, hintPx, rowH, padX, panelW, panelH, panelX, panelY, topY, count } = geo;
    const acc = getAccentColor(game);
    const items = game.menuItems;
    const top = game.menuTop || 0;
    const sel = game.menuSel || 0;

    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Soft dark backdrop scrim
    ctx.fillStyle = 'rgba(6, 10, 8, 0.62)';
    ctx.fillRect(0, 0, game.w, game.h);

    // 2. Clean Dark-Glass Menu Card (HiDPI vector shadow & crisp hairline border)
    const radius = +(Math.max(5, 10 * s)).toFixed(2);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 18 * s;
    ctx.shadowOffsetY = 6 * s;
    drawRoundedRect(ctx, panelX, panelY, panelW, panelH, radius);
    ctx.fillStyle = 'rgba(14, 20, 16, 0.93)';
    ctx.fill();
    ctx.restore();
    drawRoundedRect(ctx, panelX, panelY, panelW, panelH, radius);
    ctx.lineWidth = +(Math.max(0.75, 1.15 * s)).toFixed(2);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.34)';
    ctx.stroke();

    // Subtle top accent bar
    const barW = Math.round(panelW * 0.36);
    const barH = Math.max(1.5, Math.round(2.2 * s));
    drawRoundedRect(ctx, (game.w - barW) / 2, panelY + 1, barW, barH, 2);
    ctx.fillStyle = acc.hi;
    ctx.fill();

    // 3. Menu Title
    ctx.font = `700 ${titlePx}px 'Segoe UI', Tahoma, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#98ad9c';
    ctx.fillText(getMenuTitle(game), game.w / 2, panelY + geo.padTop * 0.54);

    // Divider line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + padX, topY - Math.max(2, Math.round(3 * s)));
    ctx.lineTo(panelX + panelW - padX, topY - Math.max(2, Math.round(3 * s)));
    ctx.stroke();

    // 4. Menu Items
    ctx.font = `700 ${fontPx}px 'Segoe UI', Tahoma, Arial, sans-serif`;
    const btnX = panelX + Math.round(padX * 0.65);
    const btnW = panelW - Math.round(padX * 1.3);
    const btnGap = Math.max(2, Math.round(3 * s));
    const btnR = Math.max(4, Math.round(6 * s));

    for (let i = 0; i < count; i++) {
      const idx = top + i;
      const isSel = (idx === sel);
      const y = topY + i * rowH;
      const by = y + btnGap / 2;
      const bh = rowH - btnGap;
      const badge = getItemStatusBadge(game, idx);

      if (isSel) {
        drawRoundedRect(ctx, btnX, by, btnW, bh, btnR);
        const grad = ctx.createLinearGradient(btnX, by, btnX + btnW, by);
        grad.addColorStop(0, acc.lo);
        grad.addColorStop(1, acc.hi);
        ctx.fillStyle = grad;
        ctx.fill();
      } else {
        drawRoundedRect(ctx, btnX, by, btnW, bh, btnR);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();
      }

      const label = getItemDisplayLabel(game, items[idx]);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isSel ? '#0b100c' : (badge && badge.locked ? '#748478' : '#eef5ee');
      ctx.fillText(label, game.w / 2, y + rowH / 2 + 0.5, btnW - (badge ? 26 * s : 10 * s));

      if (badge) {
        ctx.textAlign = 'right';
        ctx.fillStyle = isSel ? '#0b100c' : badge.color;
        ctx.fillText(badge.text, btnX + btnW - Math.max(5, Math.round(8 * s)), y + rowH / 2 + 0.5);
      }
    }

    // 5. Scroll indicators if list overflows
    if (top > 0 || top + count < items.length) {
      ctx.font = `700 ${hintPx}px Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#98ad9c';
      const ind = `${top > 0 ? '▲' : ' '} ${top + count < items.length ? '▼' : ' '}`;
      ctx.fillText(ind, panelX + panelW - padX * 0.7, panelY + geo.padTop * 0.54);
    }

    // 6. Clean footer hint
    const ru = isRussianEnabled();
    const isPause = (engineKind(game) === 'b1' || engineKind(game) === 'b2' || engineKind(game) === 'b3')
      ? (game.bc === 6)
      : (game.menuKind === 1);
    const hint = isPause
      ? (ru ? 'Enter / ЛКМ — Выбор · Esc — Продолжить' : 'Enter / Click · Esc — Resume')
      : (ru ? 'Enter / ЛКМ — Выбор · Esc — Назад' : 'Enter / Click · Esc — Back');
    ctx.font = `600 ${hintPx}px 'Segoe UI', Tahoma, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(152, 173, 156, 0.85)';
    ctx.fillText(hint, game.w / 2, panelY + panelH - geo.padBot * 0.48, panelW - padX);

    ctx.restore();
    return true;
  }

  function drawCleanTitleOverlay(game, ctx) {
    const st = getCamState(game);
    st.pulse = (st.pulse + 1) % 90;
    const alpha = 0.58 + 0.34 * (0.5 + 0.5 * Math.sin((st.pulse / 90) * Math.PI * 2));

    const s = (game.h || 360) / 360;
    const fontPx = +(Math.max(7, 12 * s)).toFixed(2);
    const ru = isRussianEnabled();
    const label = ru ? 'Нажмите любую клавишу или ЛКМ' : 'Press any key or click';

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.font = `700 ${fontPx}px 'Segoe UI', Tahoma, Arial, sans-serif`;
    const tw = Math.ceil(ctx.measureText(label).width);
    const pw = tw + Math.max(16, Math.round(28 * s));
    const ph = Math.max(15, Math.round(24 * s));
    const px = Math.round((game.w - pw) / 2);
    const py = Math.round(game.h - ph - Math.max(8, Math.round(14 * s)));

    ctx.globalAlpha = alpha;
    drawRoundedRect(ctx, px, py, pw, ph, ph / 2);
    ctx.fillStyle = 'rgba(10, 15, 12, 0.82)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, Math.round(1.2 * s));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4faf4';
    ctx.fillText(label, game.w / 2, py + ph / 2 + 0.5);
    ctx.restore();
    return true;
  }

  // ---- Menu Clutter Filter ----
  function filterB123MainMenu(game, items) {
    if (!Array.isArray(items)) return items;
    const k = engineKind(game);
    if (k === 'b1' || k === 'b2') {
      const drop = new Set(['Sound: on', 'Sound: off', 'Manual', 'Credits', 'About']);
      return items.filter((it) => !drop.has(it) && !String(it).startsWith('Sound'));
    }
    if (k === 'b3') {
      const soundPrefix = typeof game.str === 'function' ? game.str(37) : 'Sound';
      const langStr = typeof game.str === 'function' ? game.str(43) : 'Language';
      const aboutStr = typeof game.str === 'function' ? game.str(41) : 'About';
      return items.filter((it) => {
        const s = String(it || '');
        if (soundPrefix && s.startsWith(soundPrefix)) return false;
        if (s === langStr || s === aboutStr) return false;
        return true;
      });
    }
    return items;
  }

  function filterB123PauseMenu(game, items) {
    if (!Array.isArray(items)) return items;
    const k = engineKind(game);
    if (k === 'b1' || k === 'b2') {
      return items.filter((it) => {
        if (String(it).startsWith('Sound')) return false;
        if (it === 'Pause' && game.prevBc === 4) return false;
        return true;
      });
    }
    if (k === 'b3') {
      const soundPrefix = typeof game.str === 'function' ? game.str(37) : 'Sound';
      const pauseStr = typeof game.str === 'function' ? game.str(44) : 'Pause';
      return items.filter((it) => {
        const s = String(it || '');
        if (soundPrefix && s.startsWith(soundPrefix)) return false;
        if (s === pauseStr && game.prevBc === 4) return false;
        return true;
      });
    }
    return items;
  }

  function filterB45MenuPairs(game, payload) {
    if (!payload || !Array.isArray(payload.items) || !Array.isArray(payload.codes)) return payload;
    const { kind, items, codes } = payload;
    if (kind !== 0 && kind !== 1) return payload;
    // Drop redundant J2ME phone items: 11 = Sound, 13 = Volume, 12 = Language, 3 = About
    const DROP_CODES = new Set([11, 13, 12, 3]);
    const outItems = [];
    const outCodes = [];
    for (let i = 0; i < items.length; i++) {
      if (DROP_CODES.has(codes[i])) continue;
      outItems.push(items[i]);
      outCodes.push(codes[i]);
    }
    return { kind, sub: payload.sub, items: outItems, codes: outCodes };
  }

  // ---- Toolbar Camera Height Selector ----
  function setCameraHeight(val, announce) {
    if (!HEIGHT_PRESETS.includes(String(val))) return;
    camHeightPref = String(val);
    try { localStorage.setItem(LS_CAM_HEIGHT, camHeightPref); } catch (e) {}
    if (camSelectEl) camSelectEl.value = camHeightPref;
    if (window.BobbyStage) {
      window.BobbyStage.applyLayout();
      if (announce) {
        const lbl = camHeightPref === 'fit'
          ? '📷 Высота камеры: Вся карта'
          : `📷 Стандартная высота камеры: ${camHeightPref} тайлов`;
        window.BobbyStage.showToast(lbl);
      }
    }
  }

  function stepCameraHeight(delta) {
    const numSteps = ['10', '12', '14', '16', '18', '20'];
    let idx = numSteps.indexOf(camHeightPref);
    if (idx === -1) idx = 2;
    const next = Math.max(0, Math.min(numSteps.length - 1, idx + (delta > 0 ? 1 : -1)));
    setCameraHeight(numSteps[next], true);
  }

  function syncUI() {
    const enabled = window.BobbyMods.isEnabled(MOD_ID);
    if (camSelectEl) camSelectEl.hidden = !enabled;
  }

  function mountUI() {
    if (uiMounted) { syncUI(); return; }
    const playControls = document.querySelector('.play-controls');
    if (!playControls) return;
    uiMounted = true;

    camSelectEl = document.createElement('select');
    camSelectEl.id = 'std-cam-height';
    camSelectEl.className = 'ctrl-sel';
    camSelectEl.title = 'Стандартная высота камеры в тайлах (клавиши [ и ])';
    camSelectEl.innerHTML = `
      <option value="10">📷 10 тайлов (Крупно)</option>
      <option value="12">📷 12 тайлов (Близко)</option>
      <option value="14">📷 14 тайлов (Стандарт)</option>
      <option value="16">📷 16 тайлов (Широко)</option>
      <option value="18">📷 18 тайлов (Дальше)</option>
      <option value="20">📷 20 тайлов (Обзор)</option>
      <option value="fit">📷 Вся карта (Авто)</option>
    `;
    camSelectEl.value = camHeightPref;
    camSelectEl.addEventListener('change', () => setCameraHeight(camSelectEl.value, true));

    const playZoomEl = document.getElementById('play-zoom');
    playControls.insertBefore(camSelectEl, playZoomEl ? playZoomEl.nextSibling : playControls.firstChild);
    syncUI();
  }

  window.BobbyStdCamMod = {
    getMenuGeometry(game) {
      return computeMenuLayout(game);
    },
    getCameraHeight: () => camHeightPref,
    setCameraHeight,
    stepCameraHeight,
    syncUI
  };

  BobbyMods.register({
    id: MOD_ID,
    priority: 15,
    name: 'Стандартизированная камера и Чистое меню',
    version: '1.0',
    author: 'Bobby Collection',
    description: 'Задаёт единую высоту камеры в тайлах (по умолчанию 14) и плавное слежение во всех 5 частях и 9 DLC (одинаковый масштаб Бобби на 1080p и 4K), а также заменяет старые телефонные меню на единое чистое тёмное меню без лишних пунктов и задержек.',
    targets: ['*'],
    hooks: {
      onInit(game) {
        getCamState(game).snap = true;
        if (window.BobbyStage) window.BobbyStage.applyLayout();
      },

      onLevelLoad(game) {
        getCamState(game).snap = true;
        if (camHeightPref === 'fit' && window.BobbyStage) {
          window.BobbyStage.applyLayout();
        }
      },

      onTick(game) {
        // Make Bobby 4 & 5 clean menus instant instead of 550ms J2ME slide-in wait!
        const k = engineKind(game);
        if ((k === 'b4' || k === 'b5') && game.menuOpen && game.easePhase === 1 && game.easeStep > 1) {
          game.easeStep = 1;
        }
      },

      onComputeResolution(game, info) {
        if (!info || info.mode !== 'auto-wide') return undefined;
        const ts = info.ts || getTileSize(game);
        const aspect = Math.max(0.75, Math.min(2.6, (info.sw || 1280) / Math.max(1, info.sh || 720)));

        let targetTilesH;
        if (camHeightPref === 'fit' && game && game.rows && game.cols) {
          const needH = game.rows;
          const needHFromW = Math.ceil(game.cols / aspect);
          targetTilesH = Math.max(10, Math.min(36, Math.max(needH, needHFromW)));
        } else {
          targetTilesH = parseFloat(camHeightPref) || 14;
        }

        if (info.zoomPref && info.zoomPref !== 'auto' && camHeightPref !== 'fit') {
          const z = parseFloat(info.zoomPref) || 2;
          targetTilesH = Math.max(8, Math.min(32, targetTilesH * (2.5 / z)));
        }

        let rh = Math.round(targetTilesH * ts);
        let rw = Math.round(rh * aspect);
        rh = Math.max(176, Math.min(1152, rh)) & ~1;
        rw = Math.max(224, Math.min(2048, rw)) & ~1;
        return [rw, rh];
      },

      onUpdateCamera(game) {
        const k = engineKind(game);
        if (k !== 'b1' && k !== 'b2' && k !== 'b3') return false;
        if (window.BobbyPcMod && window.BobbyPcMod.isFreePanActive(game)) return true;

        const ts = getTileSize(game);
        const st = getCamState(game);
        const targetX = Math.max(0, Math.min(game.maxCamX || 0, (game.px + (ts >> 1)) - (game.w >> 1)));
        const targetY = Math.max(0, Math.min(game.maxCamY || 0, (game.py + (ts >> 1)) - (game.h >> 1)));

        if (st.snap) {
          st.x = targetX;
          st.y = targetY;
          st.snap = false;
        } else {
          const lerp = 0.24;
          st.x += (targetX - st.x) * lerp;
          st.y += (targetY - st.y) * lerp;
          if (Math.abs(targetX - st.x) < 0.35) st.x = targetX;
          if (Math.abs(targetY - st.y) < 0.35) st.y = targetY;
        }
        game.camX = Math.round(st.x);
        game.camY = Math.round(st.y);
        return true;
      },

      onKeyDown(game, e) {
        if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
          if (e.code === 'BracketLeft') { stepCameraHeight(-1); return true; }
          if (e.code === 'BracketRight') { stepCameraHeight(1); return true; }
        }
        return false;
      },

      onFilterMainMenu(game, items) {
        return filterB123MainMenu(game, items);
      },

      onFilterPauseMenu(game, items) {
        return filterB123PauseMenu(game, items);
      },

      onFilterMenuPairs(game, payload) {
        return filterB45MenuPairs(game, payload);
      },

      onDrawBlend(game) {
        return isMenuActive(game);
      },

      onDrawMenu(game, ctx) {
        return drawCleanMenu(game, ctx);
      },

      onDrawTitleOverlay(game, ctx) {
        return drawCleanTitleOverlay(game, ctx);
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI);
  } else {
    mountUI();
  }
})();
