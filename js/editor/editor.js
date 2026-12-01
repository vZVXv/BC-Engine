// Bobby Carrot Collection — Full-Screen Studio Level Editor (Zoom, Pan, Line/Rect/Fill/Brush, Cross-Assets)
window.BobbyEditor = (function () {
  const MAX_HISTORY = 60;
  const BASE_TILE_PX = 32;

  let canvas, ctx, vpWrap;
  let paletteEl, statusEl, validationEl, sourceTabsEl, blmSelectEl;
  let titleInput, authorInput, gameSelect, modeSelect, sizeSelect, searchInput;
  let zoomLabelEl, activeTilePreviewEl, activeTileNameEl, gridBtnEl;

  let targetGame = 'b1';
  let width = 16;
  let height = 16;
  let tiles = [];
  let layerOverlays = {};   // "y,x" -> unsigned overlay/dynamic tile ID (BC4: 100..103, BC5: 201..254)
  let visualOverrides = {}; // "y,x" -> { source: "b3", tileId: 12 }
  let tilesetSource = 'b1';

  function isOverlayTileForGame(gameId, tid) {
    if (gameId === 'b4') return tid >= 100 && tid <= 103;
    if (gameId === 'b5' || String(gameId).startsWith('b5_')) return tid >= 201 && tid <= 254;
    return false;
  }

  function defaultBaseUnderOverlay(gameId, tid) {
    if (gameId === 'b4') return tid === 103 ? 32 : 96;
    if (gameId === 'b5' || String(gameId).startsWith('b5_')) {
      if (tid === 236) return 85; // raft on water
      if (tid === 224 || tid === 225 || tid === 226 || tid === 212) return 71; // clouds / bridge on sky
      return 94; // grass
    }
    return window.BobbyRegistry.getDefaultsForGame(gameId).floor;
  }

  let activeTool = 'brush'; // brush | line | rect | fill | erase | pick
  let activeTileId = 18;
  let activeVisualSource = null;
  let activePaletteTab = 'logic';
  let activeCategory = 'all';
  let searchQuery = '';
  let showGrid = true;

  // Interactive viewport state (Zoom & Pan!)
  let zoom = 1.5;
  let panX = 0;
  let panY = 0;
  let spaceHeld = false;
  let isPanning = false;
  let panStartX = 0, panStartY = 0, panOrigX = 0, panOrigY = 0;

  let isDrawing = false;
  let dragStartCell = null;
  let hoverCell = null;
  let undoStack = [];
  let redoStack = [];
  let onTestCallback = null;
  let initialized = false;

  const FALLBACK_COLORS = {
    0: '#1c3318', 18: '#599b38', 19: '#f97316', 20: '#6b4f2b', 21: '#ffffff',
    22: '#ef4444', 23: '#7f1d1d', 24: '#94a3b8', 25: '#94a3b8', 26: '#94a3b8', 27: '#94a3b8',
    28: '#cbd5e1', 29: '#cbd5e1', 30: '#eab308', 31: '#dc2626',
    32: '#fde047', 33: '#a16207', 34: '#cbd5e1', 35: '#475569', 36: '#f87171', 37: '#991b1b',
    38: '#38bdf8', 39: '#075985', 40: '#0284c7', 41: '#0284c7', 42: '#0284c7', 43: '#0284c7',
    44: '#a855f7', 45: '#f472b6', 46: '#be185d', 47: '#c084fc', 48: '#c084fc',
    49: '#22d3ee', 50: '#22d3ee', 51: '#22d3ee', 52: '#22d3ee', 59: '#93c5fd', 63: '#1e3a8a'
  };

  function makeEmptyGrid(w, h) {
    const d = window.BobbyRegistry.getDefaultsForGame(targetGame);
    const g = Array.from({ length: h }, (_, y) =>
      Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? d.wall : d.floor))
    );
    g[Math.min(2, h - 2)][Math.min(2, w - 2)] = d.start;
    g[Math.min(2, h - 2)][Math.max(1, w - 3)] = d.goal;
    g[Math.max(1, h - 3)][Math.max(1, w - 3)] = d.exit;
    return g;
  }

  function snapshot() {
    return {
      width, height, targetGame, tilesetSource,
      tiles: tiles.map((r) => r.slice()),
      layerOverlays: Object.assign({}, layerOverlays),
      visualOverrides: JSON.parse(JSON.stringify(visualOverrides))
    };
  }
  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    const st = undoStack.pop();
    width = st.width; height = st.height; targetGame = st.targetGame; tilesetSource = st.tilesetSource;
    tiles = st.tiles; layerOverlays = st.layerOverlays || {}; visualOverrides = st.visualOverrides;
    if (gameSelect) gameSelect.value = targetGame;
    syncSizeSelect(); rebuildPalette(); updateActiveTileInspector(); render(); updateValidation();
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    const st = redoStack.pop();
    width = st.width; height = st.height; targetGame = st.targetGame; tilesetSource = st.tilesetSource;
    tiles = st.tiles; layerOverlays = st.layerOverlays || {}; visualOverrides = st.visualOverrides;
    if (gameSelect) gameSelect.value = targetGame;
    syncSizeSelect(); rebuildPalette(); updateActiveTileInspector(); render(); updateValidation();
  }

  function syncSizeSelect() {
    if (!sizeSelect) return;
    const val = `${width}x${height}`;
    if (![...sizeSelect.options].some((o) => o.value === val)) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = `${width}×${height}`;
      sizeSelect.appendChild(opt);
    }
    sizeSelect.value = val;
  }

  function resizeViewportCanvas() {
    if (!canvas || !vpWrap) return 1;
    const rect = vpWrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return 1;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const nw = Math.round(rect.width * dpr);
    const nh = Math.round(rect.height * dpr);
    if (canvas.width !== nw || canvas.height !== nh) {
      canvas.width = nw;
      canvas.height = nh;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return dpr;
  }

  function fitToViewport() {
    if (!vpWrap) return;
    const rect = vpWrap.getBoundingClientRect();
    const vw = rect.width || window.innerWidth - 360;
    const vh = rect.height || window.innerHeight - 120;
    const pad = 44;
    const mapW = width * BASE_TILE_PX;
    const mapH = height * BASE_TILE_PX;
    zoom = Math.max(0.45, Math.min(4.0, Math.min((vw - pad * 2) / mapW, (vh - pad * 2) / mapH)));
    panX = Math.round((vw - mapW * zoom) / 2);
    panY = Math.round((vh - mapH * zoom) / 2);
    updateZoomLabel();
    render();
  }

  function setZoomAround(newZoom, pivotX, pivotY) {
    const clamped = Math.max(0.35, Math.min(6.0, newZoom));
    if (!vpWrap) { zoom = clamped; updateZoomLabel(); render(); return; }
    const rect = vpWrap.getBoundingClientRect();
    const px = pivotX != null ? pivotX : rect.width / 2;
    const py = pivotY != null ? pivotY : rect.height / 2;
    const worldX = (px - panX) / zoom;
    const worldY = (py - panY) / zoom;
    zoom = clamped;
    panX = px - worldX * zoom;
    panY = py - worldY * zoom;
    updateZoomLabel();
    render();
  }

  function updateZoomLabel() {
    if (zoomLabelEl) zoomLabelEl.textContent = `${Math.round(zoom * 100)}%`;
  }

  function drawTileBitmap(targetCtx, tileId, dx, dy, size, sourceIdOverride) {
    const packId = sourceIdOverride || tilesetSource || targetGame;
    const pack = window.BobbyVault.getPack(packId) || window.BobbyVault.getAllPacks()[0] || null;
    if (pack && pack.tilesetImg) {
      const cols = pack.tileCols || 8;
      const r = Math.floor(tileId / cols);
      const c = tileId % cols;
      targetCtx.imageSmoothingEnabled = false;
      const ts = pack.tileSize || 16;
      targetCtx.drawImage(pack.tilesetImg, c * ts, r * ts, ts, ts, dx, dy, size, size);
      return;
    }
    targetCtx.fillStyle = FALLBACK_COLORS[tileId] || (tileId < 18 ? '#274623' : '#65a30d');
    targetCtx.fillRect(dx, dy, size, size);
    targetCtx.fillStyle = '#000000';
    targetCtx.font = `bold ${Math.max(9, Math.floor(size * 0.42))}px monospace`;
    targetCtx.textAlign = 'center'; targetCtx.textBaseline = 'middle';
    targetCtx.fillText(String(tileId), dx + size / 2, dy + size / 2);
  }

  function getLineCells(a, b) {
    const out = [];
    let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      out.push({ x: x0, y: y0 });
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    return out;
  }

  function render() {
    if (!canvas || !ctx || !vpWrap) return;
    const dpr = resizeViewportCanvas();
    const vw = canvas.width || 640;
    const vh = canvas.height || 480;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#090e0a';
    ctx.fillRect(0, 0, vw, vh);

    // Compute exact integer physical pixel tile coordinates (zero sub-pixel horizontal/vertical seams!)
    const tp = BASE_TILE_PX * zoom * dpr;
    const ox = Math.round(panX * dpr);
    const oy = Math.round(panY * dpr);
    const mapW = Math.round(width * tp);
    const mapH = Math.round(height * tp);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = Math.round(24 * dpr);
    ctx.fillStyle = '#111812';
    ctx.fillRect(ox, oy, mapW, mapH);
    ctx.restore();

    const startId = window.BobbyRegistry.getDefaultsForGame(targetGame).start;
    const isB4 = (targetGame === 'b4');
    const isB5 = (targetGame === 'b5' || String(targetGame).startsWith('b5_'));

    for (let y = 0; y < height; y++) {
      const dy = oy + Math.round(y * tp);
      const nextY = oy + Math.round((y + 1) * tp);
      if (nextY < 0 || dy > vh) continue;
      const cellH = nextY - dy;
      for (let x = 0; x < width; x++) {
        const dx = ox + Math.round(x * tp);
        const nextX = ox + Math.round((x + 1) * tp);
        if (nextX < 0 || dx > vw) continue;
        const cellW = nextX - dx;
        const tid = tiles[y][x];
        const key = `${y},${x}`;
        const visOv = visualOverrides[key];
        const objOv = layerOverlays[key];

        // 1. Base terrain layer
        if (visOv && visOv.source) {
          drawTileBitmap(ctx, visOv.tileId, dx, dy, cellW, visOv.source);
          ctx.fillStyle = 'rgba(56,189,248,0.92)';
          ctx.fillRect(dx + cellW - Math.max(4, Math.round(5 * dpr)), dy + 1, Math.max(3, Math.round(4 * dpr)), Math.max(3, Math.round(4 * dpr)));
        } else {
          // If BC5 empty tile (255), draw neutral dark sky backdrop instead of raw tile 255
          if (!(isB5 && tid === 255)) {
            drawTileBitmap(ctx, tid, dx, dy, cellW, tilesetSource);
          }
        }

        // 2. Transparent object/overlay layer drawn cleanly ON TOP of base terrain!
        if (objOv != null && objOv !== -1) {
          const isHiddenUnderGrass =
            (isB4 && objOv === 101 && (tid === 1 || tid === 12)) ||
            (isB5 && (tid === 199 || tid === 200));
          if (isHiddenUnderGrass) {
            ctx.save();
            ctx.globalAlpha = 0.65;
            drawTileBitmap(ctx, objOv, dx, dy, cellW, tilesetSource);
            ctx.restore();
          } else {
            drawTileBitmap(ctx, objOv, dx, dy, cellW, tilesetSource);
          }
        }

        if (tid === startId) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.5, Math.round(2 * dpr));
          ctx.strokeRect(dx + 2, dy + 2, cellW - 4, cellH - 4);
        }
      }
    }

    if (showGrid && tp >= 10 * dpr) {
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x++) {
        const px = ox + Math.round(x * tp) + 0.5;
        ctx.beginPath(); ctx.moveTo(px, oy); ctx.lineTo(px, oy + mapH); ctx.stroke();
      }
      for (let y = 0; y <= height; y++) {
        const py = oy + Math.round(y * tp) + 0.5;
        ctx.beginPath(); ctx.moveTo(ox, py); ctx.lineTo(ox + mapW, py); ctx.stroke();
      }
    }

    // Outer map border
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.lineWidth = Math.max(1, Math.round(1.5 * dpr));
    ctx.strokeRect(ox - 0.5, oy - 0.5, mapW + 1, mapH + 1);

    // Ghost preview under cursor for Brush
    if (hoverCell && !isPanning && !spaceHeld) {
      const dx = ox + Math.round(hoverCell.x * tp);
      const dy = oy + Math.round(hoverCell.y * tp);
      const cw = Math.round((hoverCell.x + 1) * tp) - Math.round(hoverCell.x * tp);
      const ch = Math.round((hoverCell.y + 1) * tp) - Math.round(hoverCell.y * tp);

      if (activeTool === 'brush' && !isDrawing) {
        ctx.save();
        ctx.globalAlpha = 0.58;
        if (activeVisualSource) drawTileBitmap(ctx, activeVisualSource.tileId, dx, dy, cw, activeVisualSource.source);
        else drawTileBitmap(ctx, activeTileId, dx, dy, cw, tilesetSource);
        ctx.restore();
      }

      ctx.strokeStyle = activeTool === 'erase' ? '#ef4444' : '#f97316';
      ctx.lineWidth = Math.max(1.5, Math.round(2 * dpr));
      ctx.strokeRect(dx + 1, dy + 1, cw - 2, ch - 2);
    }

    // Rect preview
    if (activeTool === 'rect' && dragStartCell && hoverCell) {
      const x0 = Math.min(dragStartCell.x, hoverCell.x), x1 = Math.max(dragStartCell.x, hoverCell.x);
      const y0 = Math.min(dragStartCell.y, hoverCell.y), y1 = Math.max(dragStartCell.y, hoverCell.y);
      const rx = ox + Math.round(x0 * tp), ry = oy + Math.round(y0 * tp);
      const rw = Math.round((x1 + 1) * tp) - Math.round(x0 * tp);
      const rh = Math.round((y1 + 1) * tp) - Math.round(y0 * tp);
      ctx.fillStyle = 'rgba(56,189,248,0.22)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = Math.max(1.5, Math.round(2 * dpr));
      ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
    }

    // Line preview
    if (activeTool === 'line' && dragStartCell && hoverCell) {
      const pts = getLineCells(dragStartCell, hoverCell);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = Math.max(1, Math.round(1.5 * dpr));
      for (const p of pts) {
        const px = ox + Math.round(p.x * tp), py = oy + Math.round(p.y * tp);
        const cw = Math.round((p.x + 1) * tp) - Math.round(p.x * tp);
        const ch = Math.round((p.y + 1) * tp) - Math.round(p.y * tp);
        ctx.fillRect(px, py, cw, ch);
        ctx.strokeRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
      }
    }
  }

  function applyCell(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const key = `${y},${x}`;
    const def = window.BobbyRegistry.getDefaultsForGame(targetGame);
    if (activeTool === 'erase') {
      if (layerOverlays[key] != null) { delete layerOverlays[key]; return; }
      tiles[y][x] = def.floor;
      delete visualOverrides[key];
      return;
    }
    if (activeVisualSource) { visualOverrides[key] = { source: activeVisualSource.source, tileId: activeVisualSource.tileId }; return; }

    // Placing an overlay/dynamic object in BC4 or BC5 preserves the base terrain underneath!
    if (isOverlayTileForGame(targetGame, activeTileId)) {
      layerOverlays[key] = activeTileId;
      // Ensure non-wall base if placing a raft on solid wall
      if ((targetGame === 'b4' && activeTileId === 103 && tiles[y][x] === 0) ||
          ((targetGame === 'b5' || String(targetGame).startsWith('b5_')) && activeTileId === 236 && tiles[y][x] === 0)) {
        tiles[y][x] = defaultBaseUnderOverlay(targetGame, activeTileId);
      }
      return;
    }

    if (activeTileId === def.start) {
      for (let ry = 0; ry < height; ry++) for (let rx = 0; rx < width; rx++) if (tiles[ry][rx] === def.start) tiles[ry][rx] = def.floor;
    }
    tiles[y][x] = activeTileId;
    // Clear overlay only if replacing with a solid wall
    if (activeTileId === def.wall) delete layerOverlays[key];
    delete visualOverrides[key];
  }

  function floodFill(sx, sy) {
    const target = tiles[sy][sx];
    const repl = activeTool === 'erase' ? window.BobbyRegistry.getDefaultsForGame(targetGame).floor : activeTileId;
    if (target === repl && !activeVisualSource) return;
    const q = [[sx, sy]], seen = new Set();
    while (q.length) {
      const [x, y] = q.pop(), k = `${y},${x}`;
      if (x < 0 || y < 0 || x >= width || y >= height || seen.has(k) || tiles[y][x] !== target) continue;
      seen.add(k); applyCell(x, y);
      q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  }

  function getTileLabel(tid) {
    const catalog = window.BobbyRegistry.getTileCatalog(targetGame);
    const found = catalog.find((c) => c.id === tid);
    return found ? found.name : `Тайл #${tid}`;
  }

  function updateActiveTileInspector() {
    if (!activeTilePreviewEl || !activeTileNameEl) return;
    const pctx = activeTilePreviewEl.getContext('2d');
    pctx.clearRect(0, 0, activeTilePreviewEl.width, activeTilePreviewEl.height);
    if (activeVisualSource) {
      drawTileBitmap(pctx, activeVisualSource.tileId, 0, 0, 32, activeVisualSource.source);
      activeTileNameEl.textContent = `Скин ${activeVisualSource.source.toUpperCase()} #${activeVisualSource.tileId}`;
    } else {
      drawTileBitmap(pctx, activeTileId, 0, 0, 32, targetGame);
      activeTileNameEl.textContent = `#${activeTileId} · ${getTileLabel(activeTileId)}`;
    }
  }

  function updateValidation() {
    if (!validationEl) return;
    let starts = 0, targets = 0, eggs = 0, exits = 0;
    const isB3 = (targetGame === 'b3');
    const isB4 = (targetGame === 'b4');
    const isB5 = (targetGame === 'b5' || targetGame.startsWith('b5_'));
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const b = tiles[y][x];
        const ov = layerOverlays[`${y},${x}`];
        if (isB5) {
          if (b === 149) starts++;
          if (b === 200 || ov === 202 || ov === 203 || ov === 246 || b === 202 || b === 203 || b === 246) targets++;
          if (b === 150) exits++;
        } else if (isB4) {
          if (b === 94) starts++;
          else if (b === 86 || b === 12) targets++;
          else if (b === 95) exits++;
        } else if (isB3) {
          if (b === 18) starts++;
          else if (b === 24 || b === 52) targets++;
          else if (b === 19) exits++;
        } else {
          if (b === 21) starts++;
          else if (b === 19) targets++;
          else if (b === 45) eggs++;
          else if (b === 44) exits++;
        }
      }
    }
    const isEgg = targetGame === 'b1' && modeSelect && modeSelect.value === 'egg';
    const errs = [];
    if (starts !== 1) errs.push(isB5 ? 'Нужен 1 старт (149)' : (isB4 ? 'Нужен 1 старт (94)' : (isB3 ? 'Нужен 1 старт (18)' : 'Нужен 1 старт (21)')));
    if (exits < 1) errs.push(isB5 ? 'Нужен выход (150)' : (isB4 ? 'Нужен выход (95)' : (isB3 ? 'Нужен выход (19)' : 'Нужен выход (44)')));
    if (isEgg && eggs < 1) errs.push('Добавьте гнёзда (45)');
    else if (!isEgg && targets < 1) errs.push(isB5 ? 'Добавьте цели (202/203/246)' : (isB4 ? 'Добавьте клумбы (86/12)' : (isB3 ? 'Добавьте морковки (24/52)' : (targetGame === 'b2' ? 'Добавьте звёзды (19)' : 'Добавьте морковки (19)'))));

    const goalName = isB5 ? 'Целей: ' + targets : (isB4 ? 'Клумб: ' + targets : (targetGame === 'b2' ? 'Звёзд: ' + targets : (isEgg ? 'Гнёзд: ' + eggs : 'Морковок: ' + targets)));
    if (errs.length === 0) {
      validationEl.className = 'ed-valid ok';
      validationEl.textContent = `✓ Готов (${targetGame.toUpperCase()}) · Старт: ${starts} · ${goalName} · Выход: ${exits}`;
    } else {
      validationEl.className = 'ed-valid warn';
      validationEl.textContent = '⚠ ' + errs.join(' · ');
    }
  }

  function rebuildSourceTabs() {
    if (!sourceTabsEl) return;
    sourceTabsEl.innerHTML = '';
    const games = window.BobbyRegistry.getAll();

    const addTab = (id, label, hasAssets) => {
      const btn = document.createElement('button');
      btn.className = 'ed-tab' + (activePaletteTab === id ? ' active' : '') + (hasAssets ? '' : ' dim');
      btn.textContent = label + (hasAssets ? '' : ' (нет)');
      btn.addEventListener('click', () => {
        activePaletteTab = id;
        activeVisualSource = null;
        rebuildSourceTabs();
        rebuildPalette();
        updateActiveTileInspector();
      });
      sourceTabsEl.appendChild(btn);
    };

    addTab('logic', `Логика (${targetGame.toUpperCase()})`, window.BobbyVault.hasPack(targetGame));
    for (const g of games) addTab(g.id, `Ч.${g.order}`, window.BobbyVault.hasPack(g.id));
    for (const dlc of window.BobbyRegistry.getDlcsFor('b5')) {
      if (window.BobbyVault.hasPack(dlc.id)) addTab(dlc.id, `DLC${dlc.order}`, true);
    }

    if (blmSelectEl) {
      blmSelectEl.innerHTML = '<option value="">Импорт оригинального уровня...</option>';
      for (const gid of ['b1', 'b2', 'b3']) {
        const pk = window.BobbyVault.getPack(gid);
        if (pk && pk.blmLevels.size > 0) {
          const grp = document.createElement('optgroup');
          grp.label = gid === 'b1' ? 'Bobby Carrot 1 (.blm)' : (gid === 'b2' ? 'Bobby Carrot 2 (.blm)' : 'Bobby Carrot 3: Evolution (.dat)');
          for (const nm of Array.from(pk.blmLevels.keys()).sort()) {
            const opt = document.createElement('option');
            opt.value = `${gid}|${nm}`;
            opt.textContent = `${gid.toUpperCase()}: ${nm}`;
            grp.appendChild(opt);
          }
          blmSelectEl.appendChild(grp);
        }
      }
      const pk4 = window.BobbyVault.getPack('b4');
      if (pk4 && pk4.bc4Levels && pk4.bc4Levels.size > 0) {
        const grp4 = document.createElement('optgroup');
        grp4.label = 'Bobby Carrot 4: Flower Power (.dat)';
        for (const nm of Array.from(pk4.bc4Levels.keys()).sort()) {
          const opt = document.createElement('option');
          opt.value = `b4|${nm}`;
          opt.textContent = `B4: ${nm}`;
          grp4.appendChild(opt);
        }
        blmSelectEl.appendChild(grp4);
      }
      const b5Ids = ['b5', ...window.BobbyRegistry.getDlcsFor('b5').map((d) => d.id)];
      for (const bid of b5Ids) {
        const pk5 = window.BobbyVault.getPack(bid);
        if (pk5 && pk5.bc5Levels && pk5.bc5Levels.size > 0) {
          const grp5 = document.createElement('optgroup');
          grp5.label = bid === 'b5' ? 'Bobby Carrot 5: Forever (.dat)' : `BC5 ${bid.toUpperCase()} (.dat)`;
          for (const nm of Array.from(pk5.bc5Levels.keys()).sort()) {
            const opt = document.createElement('option');
            opt.value = `${bid}|${nm}`;
            opt.textContent = `${bid.toUpperCase()}: ${nm}`;
            grp5.appendChild(opt);
          }
          blmSelectEl.appendChild(grp5);
        }
      }
    }
  }

  function rebuildPalette() {
    if (!paletteEl) return;
    paletteEl.innerHTML = '';
    const q = searchQuery.trim().toLowerCase();

    if (activePaletteTab === 'logic') {
      const catalog = window.BobbyRegistry.getTileCatalog(targetGame);
      const list = catalog.filter((t) => {
        if (activeCategory !== 'all' && t.cat !== activeCategory) return false;
        if (q && !t.name.toLowerCase().includes(q) && !String(t.id).includes(q)) return false;
        return true;
      });
      if (list.length === 0) {
        paletteEl.innerHTML = '<div class="pal-empty">Ничего не найдено по фильтру.</div>';
        return;
      }
      for (const item of list) {
        const btn = document.createElement('button');
        btn.className = 'pal-tile' + (!activeVisualSource && activeTileId === item.id ? ' active' : '');
        btn.title = `${item.name} [ID ${item.id}]`;
        const c = document.createElement('canvas');
        c.width = 32; c.height = 32;
        drawTileBitmap(c.getContext('2d'), item.id, 0, 0, 32, targetGame);
        btn.appendChild(c);
        const lbl = document.createElement('span');
        lbl.textContent = item.id;
        btn.appendChild(lbl);
        btn.addEventListener('click', () => {
          activeVisualSource = null;
          activeTileId = item.id;
          if (activeTool === 'erase' || activeTool === 'pick') setTool('brush');
          rebuildPalette();
          updateActiveTileInspector();
          if (statusEl) statusEl.textContent = `Тайл #${item.id}: ${item.name}`;
        });
        paletteEl.appendChild(btn);
      }
      return;
    }

    const pack = window.BobbyVault.getPack(activePaletteTab);
    if (!pack || !pack.tilesetImg) {
      paletteEl.innerHTML = `<div class="pal-empty">Загрузите .jar-ключ для этой части в главном меню, чтобы использовать её ассеты.</div>`;
      return;
    }
    const maxTiles = Math.min(256, pack.tileCount);
    for (let tid = 0; tid < maxTiles; tid++) {
      if (q && !String(tid).includes(q)) continue;
      const btn = document.createElement('button');
      const isSel = activeVisualSource && activeVisualSource.source === pack.gameId && activeVisualSource.tileId === tid;
      btn.className = 'pal-tile' + (isSel ? ' active' : '');
      btn.title = `${pack.gameId.toUpperCase()} скин-тайл #${tid} (визуальный слой поверх логики)`;
      const c = document.createElement('canvas');
      c.width = 32; c.height = 32;
      drawTileBitmap(c.getContext('2d'), tid, 0, 0, 32, pack.gameId);
      btn.appendChild(c);
      const lbl = document.createElement('span');
      lbl.textContent = `${pack.gameId}:${tid}`;
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        activeVisualSource = { source: pack.gameId, tileId: tid };
        setTool('brush');
        rebuildPalette();
        updateActiveTileInspector();
        if (statusEl) statusEl.textContent = `Визуальный штамп ${pack.gameId.toUpperCase()} #${tid}`;
      });
      paletteEl.appendChild(btn);
    }
  }

  function setTool(tool) {
    activeTool = tool;
    document.querySelectorAll('[data-ed-tool]').forEach((b) => b.classList.toggle('active', b.dataset.edTool === tool));
    render();
  }

  function exportLevelObject() {
    const out = {
      format: 'bobby-carrot-level-v1',
      title: (titleInput && titleInput.value.trim()) || 'My Bobby Level',
      author: (authorInput && authorInput.value.trim()) || 'Player',
      game: targetGame,
      mode: targetGame === 'b5' ? 'forever' : (targetGame === 'b4' ? 'flower' : (targetGame === 'b3' ? 'evolution' : (targetGame === 'b2' ? 'winter' : ((modeSelect && modeSelect.value) || 'carrot')))),
      width,
      height,
      tilesetSource: targetGame,
      tiles: tiles.map((r) => r.slice()),
      visualOverrides: JSON.parse(JSON.stringify(visualOverrides))
    };

    if (targetGame === 'b4') {
      const overlays = {};
      const rafts = [];
      for (const [k, tid] of Object.entries(layerOverlays)) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy < 0 || ox < 0 || oy >= height || ox >= width) continue;
        if (tid === 103) rafts.push({ x: ox, y: oy });
        else if (tid === 100) overlays[k] = 3;
        else if (tid === 101) overlays[k] = 2;
        else if (tid === 102) overlays[k] = 1;
      }
      if (Object.keys(overlays).length) out.overlays = overlays;
      if (rafts.length) out.rafts = rafts;
    } else if (targetGame === 'b5' || String(targetGame).startsWith('b5_')) {
      const overlays = {};
      const dynamics = [];
      for (const [k, tid] of Object.entries(layerOverlays)) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy < 0 || ox < 0 || oy >= height || ox >= width) continue;
        const sb = (tid << 24) >> 24;
        if (tid === 236 || tid === 224 || tid === 225 || tid === 226) {
          dynamics.push({ type: sb, x: ox, y: oy });
        } else {
          overlays[k] = sb;
        }
      }
      if (Object.keys(overlays).length) out.overlays = overlays;
      if (dynamics.length) out.dynamics = dynamics;
    }
    return out;
  }

  function loadLevelObject(obj) {
    if (!obj || !Array.isArray(obj.tiles) || obj.tiles.length === 0) {
      throw new Error('Неверный формат JSON-уровня: отсутствует массив tiles.');
    }
    pushUndo();
    targetGame = (obj.game === 'b5' || String(obj.game).startsWith('b5_')) ? 'b5' : ((obj.game === 'b4' || obj.game === 'b3' || obj.game === 'b2') ? obj.game : 'b1');
    tilesetSource = obj.tilesetSource || targetGame;
    height = obj.tiles.length;
    width = obj.tiles[0].length;
    layerOverlays = {};

    // Cleanly separate any inline legacy overlay tiles from base terrain so nothing gets black boxes!
    tiles = obj.tiles.map((r, y) => r.map((v, x) => {
      const tid = targetGame === 'b5' ? (v & 255) : (v | 0);
      if (isOverlayTileForGame(targetGame, tid)) {
        layerOverlays[`${y},${x}`] = tid;
        return defaultBaseUnderOverlay(targetGame, tid);
      }
      return tid;
    }));

    // Load explicit two-layer overlays / rafts / dynamics
    if (targetGame === 'b4') {
      for (const r of (obj.rafts || [])) {
        if (r.y >= 0 && r.y < height && r.x >= 0 && r.x < width) layerOverlays[`${r.y},${r.x}`] = 103;
      }
      for (const [k, ot] of Object.entries(obj.overlays || {})) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy >= 0 && oy < height && ox >= 0 && ox < width) {
          if (ot === 3 || ot === 100) layerOverlays[k] = 100;
          else if (ot === 2 || ot === 101) layerOverlays[k] = 101;
          else if (ot === 1 || ot === 102) layerOverlays[k] = 102;
        }
      }
    } else if (targetGame === 'b5') {
      for (const [k, ov] of Object.entries(obj.overlays || {})) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy >= 0 && oy < height && ox >= 0 && ox < width && ov !== -1) {
          layerOverlays[k] = ov & 255;
        }
      }
      for (const d of (obj.dynamics || [])) {
        if (d.y >= 0 && d.y < height && d.x >= 0 && d.x < width) {
          layerOverlays[`${d.y},${d.x}`] = d.type & 255;
        }
      }
    }

    visualOverrides = obj.visualOverrides ? JSON.parse(JSON.stringify(obj.visualOverrides)) : {};
    if (titleInput) titleInput.value = obj.title || 'Custom Level';
    if (authorInput) authorInput.value = obj.author || 'Player';
    if (gameSelect) gameSelect.value = targetGame;
    if (modeSelect) {
      modeSelect.disabled = (targetGame !== 'b1');
      modeSelect.value = obj.mode === 'egg' ? 'egg' : 'carrot';
    }
    syncSizeSelect();
    rebuildSourceTabs(); rebuildPalette(); updateActiveTileInspector(); updateValidation();
    requestAnimationFrame(() => fitToViewport());
  }

  function importBlm(val) {
    const [gid, blmName] = val.split('|');
    const pk = window.BobbyVault.getPack(gid);
    if (!pk) return;
    if ((gid === 'b5' || gid.startsWith('b5_')) && pk.bc5Levels && pk.bc5Levels.has(blmName)) {
      const lv = pk.bc5Levels.get(blmName);
      const baseGrid = lv.tiles.map((r) => r.map((v) => v & 255));
      loadLevelObject({
        title: `Remix ${gid.toUpperCase()} ${blmName}`, author: 'Remix', game: 'b5', mode: 'forever',
        width: lv.width, height: lv.height, tilesetSource: gid,
        tiles: baseGrid,
        overlays: lv.overlays ? Object.assign({}, lv.overlays) : {},
        dynamics: Array.isArray(lv.dynamics) ? lv.dynamics.map((d) => ({ type: d.type, x: d.x, y: d.y })) : [],
        visualOverrides: {}
      });
      return;
    }
    if (gid === 'b4' && pk.bc4Levels && pk.bc4Levels.has(blmName)) {
      const lv = pk.bc4Levels.get(blmName);
      const baseGrid = lv.tiles.map((r) => r.slice());
      loadLevelObject({
        title: `Remix B4 ${blmName}`, author: 'Remix', game: 'b4', mode: 'flower',
        width: lv.width, height: lv.height, tilesetSource: 'b4',
        tiles: baseGrid,
        overlays: lv.overlays ? Object.assign({}, lv.overlays) : {},
        rafts: Array.isArray(lv.rafts) ? lv.rafts.map((r) => ({ x: r.x, y: r.y })) : [],
        visualOverrides: {}
      });
      return;
    }
    const data = pk.blmLevels.get(blmName);
    if (!data || data.length < 260) return;
    const grid = [];
    let ptr = 4;
    for (let y = 0; y < 16; y++) {
      const row = [];
      for (let x = 0; x < 16; x++) row.push((data[ptr++] << 24) >> 24);
      grid.push(row);
    }
    loadLevelObject({
      title: `Remix ${gid.toUpperCase()} ${blmName.replace('.blm', '')}`,
      author: 'Remix',
      game: gid,
      mode: gid === 'b3' ? 'evolution' : (gid === 'b2' ? 'winter' : (blmName.startsWith('egg') ? 'egg' : 'carrot')),
      width: 16, height: 16, tilesetSource: gid, tiles: grid, visualOverrides: {}
    });
  }

  function getCellFromEvent(e) {
    if (!vpWrap) return null;
    const rect = vpWrap.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const tp = BASE_TILE_PX * zoom;
    const x = Math.floor((mx - panX) / tp);
    const y = Math.floor((my - panY) / tp);
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    return { x, y };
  }

  function handleKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return false;
    if (e.code === 'Space') { spaceHeld = true; if (canvas) canvas.style.cursor = 'grab'; return true; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { undo(); return true; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') { redo(); return true; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.code === 'KeyB') { setTool('brush'); return true; }
      if (e.code === 'KeyL') { setTool('line'); return true; }
      if (e.code === 'KeyR') { setTool('rect'); return true; }
      if (e.code === 'KeyG') { setTool('fill'); return true; }
      if (e.code === 'KeyE') { setTool('erase'); return true; }
      if (e.code === 'KeyI') { setTool('pick'); return true; }
      if (e.code === 'Digit0' || e.code === 'Numpad0') { fitToViewport(); return true; }
      if (e.code === 'Digit1' || e.code === 'Numpad1') { setZoomAround(1.5); return true; }
      if (e.code === 'Equal' || e.code === 'NumpadAdd') { setZoomAround(zoom * 1.2); return true; }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') { setZoomAround(zoom / 1.2); return true; }
    }
    return false;
  }

  function handleKeyUp(e) {
    if (e.code === 'Space') {
      spaceHeld = false;
      if (canvas && !isPanning) canvas.style.cursor = 'crosshair';
    }
  }

  function onShow() {
    refreshAssets();
    requestAnimationFrame(() => fitToViewport());
  }

  function init(opts = {}) {
    if (initialized) return;
    initialized = true;
    onTestCallback = opts.onTest || null;
    canvas = document.getElementById('editor-canvas');
    ctx = canvas.getContext('2d');
    vpWrap = document.getElementById('ed-viewport');
    paletteEl = document.getElementById('editor-palette');
    statusEl = document.getElementById('editor-status');
    validationEl = document.getElementById('editor-validation');
    sourceTabsEl = document.getElementById('editor-source-tabs');
    blmSelectEl = document.getElementById('ed-blm-import');
    titleInput = document.getElementById('ed-title');
    authorInput = document.getElementById('ed-author');
    gameSelect = document.getElementById('ed-game');
    modeSelect = document.getElementById('ed-mode');
    sizeSelect = document.getElementById('ed-size');
    searchInput = document.getElementById('ed-pal-search');
    zoomLabelEl = document.getElementById('ed-zoom-label');
    activeTilePreviewEl = document.getElementById('ed-active-tile-canvas');
    activeTileNameEl = document.getElementById('ed-active-tile-name');
    gridBtnEl = document.getElementById('ed-btn-grid');

    tiles = makeEmptyGrid(width, height);
    if (gridBtnEl) gridBtnEl.classList.toggle('active', showGrid);

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = vpWrap.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.18 : (1 / 1.18);
      setZoomAround(zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });

    canvas.addEventListener('mousedown', (e) => {
      // Middle mouse button OR Space+LMB OR Shift+RMB -> Pan!
      if (e.button === 1 || (e.button === 0 && spaceHeld) || (e.button === 2 && e.shiftKey)) {
        e.preventDefault();
        isPanning = true;
        panStartX = e.clientX; panStartY = e.clientY;
        panOrigX = panX; panOrigY = panY;
        canvas.style.cursor = 'grabbing';
        return;
      }

      const cell = getCellFromEvent(e);
      if (!cell) return;

      // RMB -> Quick Pipette (picks overlay object first if present, else base tile)
      if (e.button === 2) {
        const key = `${cell.y},${cell.x}`;
        const vis = visualOverrides[key];
        if (vis && vis.source) {
          activeVisualSource = { source: vis.source, tileId: vis.tileId };
        } else {
          activeVisualSource = null;
          activeTileId = layerOverlays[key] != null ? layerOverlays[key] : tiles[cell.y][cell.x];
        }
        rebuildPalette();
        updateActiveTileInspector();
        if (statusEl) statusEl.textContent = `Пипетка: тайл #${activeTileId} (${getTileLabel(activeTileId)})`;
        return;
      }

      if (e.button !== 0) return;

      if (activeTool === 'pick') {
        const key = `${cell.y},${cell.x}`;
        activeVisualSource = null;
        activeTileId = layerOverlays[key] != null ? layerOverlays[key] : tiles[cell.y][cell.x];
        setTool('brush'); rebuildPalette(); updateActiveTileInspector();
        return;
      }
      pushUndo();
      if (activeTool === 'fill') { floodFill(cell.x, cell.y); render(); updateValidation(); return; }
      if (activeTool === 'rect' || activeTool === 'line') { dragStartCell = cell; isDrawing = true; render(); return; }
      isDrawing = true;
      applyCell(cell.x, cell.y);
      render(); updateValidation();
    });

    window.addEventListener('mousemove', (e) => {
      if (isPanning) {
        panX = panOrigX + (e.clientX - panStartX);
        panY = panOrigY + (e.clientY - panStartY);
        render();
        return;
      }
      const viewEd = document.getElementById('view-editor');
      if (!viewEd || viewEd.hidden) return;
      const cell = getCellFromEvent(e);
      hoverCell = cell;
      if (cell && statusEl) {
        const tid = tiles[cell.y][cell.x];
        const ovId = layerOverlays[`${cell.y},${cell.x}`];
        const ovTxt = ovId != null ? ` + Объект #${ovId} (${getTileLabel(ovId)})` : '';
        statusEl.textContent = `Клетка (${cell.x}, ${cell.y}) · Фон #${tid} (${getTileLabel(tid)})${ovTxt} · ${width}×${height}`;
      }
      if (isDrawing && cell && (activeTool === 'brush' || activeTool === 'erase')) {
        applyCell(cell.x, cell.y);
        updateValidation();
      }
      render();
    });

    window.addEventListener('mouseup', () => {
      if (isPanning) {
        isPanning = false;
        if (canvas) canvas.style.cursor = spaceHeld ? 'grab' : 'crosshair';
        return;
      }
      if (!isDrawing) return;
      if (activeTool === 'rect' && dragStartCell && hoverCell) {
        const x0 = Math.min(dragStartCell.x, hoverCell.x), x1 = Math.max(dragStartCell.x, hoverCell.x);
        const y0 = Math.min(dragStartCell.y, hoverCell.y), y1 = Math.max(dragStartCell.y, hoverCell.y);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) applyCell(x, y);
        updateValidation();
      } else if (activeTool === 'line' && dragStartCell && hoverCell) {
        for (const p of getLineCells(dragStartCell, hoverCell)) applyCell(p.x, p.y);
        updateValidation();
      }
      isDrawing = false; dragStartCell = null; render();
    });

    window.addEventListener('resize', () => {
      const viewEd = document.getElementById('view-editor');
      if (viewEd && !viewEd.hidden) render();
    });

    document.querySelectorAll('[data-ed-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.edTool)));
    document.querySelectorAll('[data-ed-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        activeCategory = b.dataset.edCat;
        document.querySelectorAll('[data-ed-cat]').forEach((x) => x.classList.toggle('active', x === b));
        rebuildPalette();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value || '';
        rebuildPalette();
      });
    }

    document.getElementById('ed-btn-undo').addEventListener('click', undo);
    document.getElementById('ed-btn-redo').addEventListener('click', redo);
    document.getElementById('ed-btn-grid').addEventListener('click', () => {
      showGrid = !showGrid;
      if (gridBtnEl) gridBtnEl.classList.toggle('active', showGrid);
      render();
    });
    document.getElementById('ed-btn-clear').addEventListener('click', () => {
      if (!confirm('Очистить карту до пустого шаблона?')) return;
      pushUndo(); tiles = makeEmptyGrid(width, height); layerOverlays = {}; visualOverrides = {}; render(); updateValidation();
    });
    document.getElementById('ed-btn-zoom-in').addEventListener('click', () => setZoomAround(zoom * 1.25));
    document.getElementById('ed-btn-zoom-out').addEventListener('click', () => setZoomAround(zoom / 1.25));
    document.getElementById('ed-btn-zoom-fit').addEventListener('click', fitToViewport);

    gameSelect.addEventListener('change', () => {
      targetGame = gameSelect.value;
      tilesetSource = targetGame;
      modeSelect.disabled = (targetGame !== 'b1');
      activePaletteTab = 'logic';
      activeVisualSource = null;
      activeTileId = window.BobbyRegistry.getDefaultsForGame(targetGame).floor;
      rebuildSourceTabs(); rebuildPalette(); updateActiveTileInspector(); render(); updateValidation();
    });

    sizeSelect.addEventListener('change', () => {
      const [nw, nh] = sizeSelect.value.split('x').map(Number);
      pushUndo();
      const ng = makeEmptyGrid(nw, nh);
      for (let y = 0; y < Math.min(height, nh); y++) for (let x = 0; x < Math.min(width, nw); x++) ng[y][x] = tiles[y][x];
      const no = {};
      for (const [k, v] of Object.entries(layerOverlays)) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy >= 0 && oy < nh && ox >= 0 && ox < nw) no[k] = v;
      }
      width = nw; height = nh; tiles = ng; layerOverlays = no;
      fitToViewport(); updateValidation();
    });
    modeSelect.addEventListener('change', updateValidation);

    blmSelectEl.addEventListener('change', () => {
      if (blmSelectEl.value) { importBlm(blmSelectEl.value); blmSelectEl.value = ''; }
    });

    document.getElementById('ed-btn-export').addEventListener('click', () => {
      const obj = exportLevelObject();
      const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (obj.title.toLowerCase().replace(/[^a-z0-9а-яё_-]+/gi, '-') || 'bobby-level') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.getElementById('ed-json-import').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try { loadLevelObject(JSON.parse(await f.text())); }
      catch (err) { alert('Ошибка чтения JSON: ' + err.message); }
      e.target.value = '';
    });

    document.getElementById('ed-btn-save-lib').addEventListener('click', async () => {
      const saved = await window.BobbyVault.saveCustomLevel(exportLevelObject());
      if (statusEl) statusEl.textContent = `✓ Уровень «${saved.title}» сохранён в библиотеку!`;
    });

    document.getElementById('ed-btn-test').addEventListener('click', () => {
      if (onTestCallback) onTestCallback(exportLevelObject());
    });

    refreshAssets();
    updateActiveTileInspector();
    updateValidation();
  }

  function refreshAssets() { rebuildSourceTabs(); rebuildPalette(); updateActiveTileInspector(); render(); }

  return { init, onShow, refreshAssets, loadLevelObject, exportLevelObject, undo, redo, handleKeyDown, handleKeyUp, fitToViewport };
})();
