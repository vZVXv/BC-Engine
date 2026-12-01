// Bobby Carrot Collection — Mod: PC Controls, BFS Mouse Pathfinding & Widescreen
// Works across Bobby Carrot 1, 2, 3, 4, 5 & all 9 Level Up DLCs.
// Toggleable in the Mods menu (id: 'pc-controls-widescreen').
(function () {
  if (!window.BobbyMods) return;

  const DIR_DELTAS = [
    { dir: 0, dx: -1, dy: 0, prop: 'inLeft' },
    { dir: 1, dx: 1,  dy: 0, prop: 'inRight' },
    { dir: 2, dx: 0,  dy: -1, prop: 'inUp' },
    { dir: 3, dx: 0,  dy: 1,  prop: 'inDown' }
  ];

  const KEY_TO_DIR = {
    ArrowLeft: 0, KeyA: 0, Numpad4: 0,
    ArrowRight: 1, KeyD: 1, Numpad6: 1,
    ArrowUp: 2, KeyW: 2, Numpad8: 2,
    ArrowDown: 3, KeyS: 3, Numpad2: 3
  };

  const states = new WeakMap();

  function getModState(game) {
    let st = states.get(game);
    if (!st) {
      st = {
        path: [],
        pathTarget: null,
        hoverTile: null,
        hoverPath: null,
        hoverReachable: false,
        lastHoverKey: '',
        activeStepProp: null,
        stepStarted: false,
        heldDirs: [],       // recency-ordered held keyboard directions [0..3]
        bufferedDir: -1,
        bufferedUntil: 0,
        lmbDown: false,
        lmbDownAt: 0,
        lmbStartLx: 0,
        lmbStartLy: 0,
        lmbFollow: false,
        dragPan: false,
        dragMoved: false,
        dragBtn: -1,
        dragStartClientX: 0,
        dragStartClientY: 0,
        dragStartCamX: 0,
        dragStartCamY: 0,
        freePanActive: false,
        mouseLx: -1,
        mouseLy: -1,
        mouseInside: false
      };
      states.set(game, st);
    }
    return st;
  }

  function engineKind(game) {
    const id = String(game.gameId || '');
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

  function getPlayfieldOffset(game) {
    const ts = getTileSize(game);
    const mapW = (game.cols || 0) * ts;
    const mapH = (game.rows || 0) * ts;
    const offX = mapW < game.w ? ((game.w - mapW) >> 1) : -(game.camX || 0);
    const offY = mapH < game.h ? ((game.h - mapH) >> 1) : -(game.camY || 0);
    return { ts, offX, offY, mapW, mapH };
  }

  function isInGameplay(game) {
    const k = engineKind(game);
    if (k === 'b1' || k === 'b2' || k === 'b3') return game.bc === 4;
    return game.state === 1 && !game.menuOpen && !game.paused;
  }

  function isInOverview(game) {
    const k = engineKind(game);
    if (k === 'b1' || k === 'b2' || k === 'b3') return !!game.overviewMode;
    return !!game.overview;
  }

  function isMenuOpen(game) {
    const k = engineKind(game);
    if (k === 'b1') return game.bc === 3 || game.bc === 6 || game.bc === 11;
    if (k === 'b2') return game.bc === 3 || game.bc === 6;
    if (k === 'b3') return game.bc === 3 || game.bc === 6 || game.bc === 15 || game.bc === 16;
    if (k === 'b4') return !!game.menuOpen;
    return !!(game.menuOpen || (game.state === 12 && game.menuItems && game.menuItems.length > 0));
  }

  function isTextInputMode(game) {
    const k = engineKind(game);
    return (k === 'b1' && game.bc === 15) || (k === 'b2' && game.bc === 16) || (k === 'b3' && game.bc === 17);
  }

  function isConfirmOrModalScreen(game) {
    const k = engineKind(game);
    if (k === 'b1') return game.bc === 2 || game.bc === 7 || game.bc === 9 || game.bc === 12 || game.bc === 13 || game.bc === 14;
    if (k === 'b2') return game.bc === 2 || game.bc === 7 || game.bc === 9 || game.bc === 11 || game.bc === 14 || game.bc === 15;
    if (k === 'b3') return game.bc === 2 || game.bc === 7 || game.bc === 11 || game.bc === 14;
    if (k === 'b4') return game.state === 2 || game.state === 4 || game.state === 5 || game.state === 7 || game.state === 8 || game.state === 9 || game.state === 10 || game.state === 12 || game.state === 13;
    return game.state === 2 || game.state === 4 || game.state === 5 || game.state === 7 || game.state === 8 || game.state === 9 || game.state === 12 || game.state === 13 || game.state === 15 || game.state === 16;
  }

  function isScrollableTextScreen(game) {
    const k = engineKind(game);
    if (k === 'b1') return game.bc === 10 || game.bc === 12 || game.bc === 13 || game.bc === 14;
    if (k === 'b2') return game.bc === 10 || game.bc === 12 || game.bc === 13 || game.bc === 14 || game.bc === 15;
    if (k === 'b3') return game.bc === 10 || game.bc === 12 || game.bc === 13 || game.bc === 14;
    if (k === 'b4') return game.state === 2 || game.state === 5 || game.state === 8 || game.state === 9 || game.state === 12;
    return game.state === 2 || game.state === 5 || game.state === 8 || game.state === 9 || game.state === 15 || game.state === 16;
  }

  function getMenuGeometry(game) {
    if (window.BobbyStdCamMod && typeof window.BobbyStdCamMod.getMenuGeometry === 'function') {
      const customGeo = window.BobbyStdCamMod.getMenuGeometry(game);
      if (customGeo) return customGeo;
    }
    const k = engineKind(game);
    if (!game.menuItems || !game.menuItems.length) return null;
    if (k === 'b1' || k === 'b2') {
      const count = Math.min(game.visLines || 8, game.menuItems.length);
      const rowH = game.lineH || 15;
      const topY = (game.h - count * rowH) >> 1;
      return { count, rowH, topY };
    }
    if (k === 'b3') {
      const count = Math.min(game.visMenuRows || 8, game.menuItems.length);
      const rowH = (game.menuRowH || 16) + 2;
      const topY = (game.h - count * rowH) >> 1;
      return { count, rowH, topY };
    }
    if (k === 'b4') {
      const count = Math.min(game.visMenuRows || 8, game.menuItems.length);
      return { count, rowH: 19, topY: game.menuTopY || 30 };
    }
    const count = Math.min(game.visMenuRows || 8, game.menuItems.length);
    return { count, rowH: 25, topY: game.menuTopY || 40 };
  }

  function isBobbyReadyForStep(game) {
    if (!isInGameplay(game) || isInOverview(game)) return false;
    if (game.dir > 4) return false;
    if ((game.moveRem || 0) !== 0) return false;
    const k = engineKind(game);
    if (k === 'b5') {
      if ((game.digTicks || 0) > 0 || game.camSnap || (game.camHoldTicks || 0) > 0 || game.gliding) return false;
    } else if (k === 'b4') {
      if (game.camSnap) return false;
    }
    return true;
  }

  function clearMoveInputs(game, st) {
    if (st.activeStepProp) {
      game[st.activeStepProp] = false;
      st.activeStepProp = null;
    }
    st.stepStarted = false;
  }

  function cancelPath(game, st) {
    st.path = [];
    st.pathTarget = null;
    clearMoveInputs(game, st);
  }

  // ---- Pure Read-Only Walkability Check (zero side effects!) ----
  function isIdleRaftAt(game, nx, ny) {
    const k = engineKind(game);
    if (k === 'b3') {
      const px = nx << 5, py = ny << 5;
      return !!(game.rafts && game.rafts.some((r) => r.dir === 4 && r.px === px && r.py === py));
    }
    if (k === 'b4') {
      const px = nx * 24, py = ny * 24;
      return !!(game.rafts && game.rafts.some((r) => r.dir === 4 && r.px === px && r.py === py));
    }
    if (k === 'b5') {
      const px = nx * 32, py = ny * 32;
      return !!(game.dynamics && game.dynamics.some((d) => d.dir === 4 && d.px === px && d.py === py));
    }
    return false;
  }

  function isInteractiveTarget(game, nx, ny) {
    if (!game.grid || ny < 0 || nx < 0 || ny >= game.rows || nx >= game.cols) return false;
    const k = engineKind(game);
    const tgt = game.grid[ny][nx];
    if (k === 'b4') {
      return tgt === 37 || tgt === 38 || tgt === 39 || isIdleRaftAt(game, nx, ny);
    }
    if (k === 'b5') {
      const ov = game.overlays ? game.overlays[ny][nx] : -1;
      if (ov === -22 || ov === -9 || ov === -21) return true;
      if (tgt === 77 && !game.onMower && game.hasShovel) return true;
      if (isIdleRaftAt(game, nx, ny)) return true;
    }
    if (k === 'b3') {
      if (isIdleRaftAt(game, nx, ny)) return true;
    }
    return false;
  }

  function canStepPure(game, x, y, dx, dy, avoidHazards) {
    const nx = x + dx, ny = y + dy;
    if (!game.grid || nx < 0 || ny < 0 || nx >= game.cols || ny >= game.rows) return false;
    const k = engineKind(game);
    const cur = game.grid[y][x];
    const tgt = game.grid[ny][nx];

    if (k === 'b1') {
      if (tgt < 18) return false;
      if (avoidHazards && tgt === 20) return false;
      if (tgt === 28 && dx === 0) return false;
      if (tgt === 29 && dy === 0) return false;
      if (tgt === 24 && !(dx === -1 || dy === -1)) return false;
      if (tgt === 25 && !(dx === 1 || dy === -1)) return false;
      if (tgt === 26 && !(dx === 1 || dy === 1)) return false;
      if (tgt === 27 && !(dx === -1 || dy === 1)) return false;
      if (cur === 28 && dx === 0) return false;
      if (cur === 29 && dy === 0) return false;
      if (cur === 24 && !(dx === 1 || dy === 1)) return false;
      if (cur === 25 && !(dx === -1 || dy === 1)) return false;
      if (cur === 26 && !(dx === -1 || dy === -1)) return false;
      if (cur === 27 && !(dx === 1 || dy === -1)) return false;
      if (tgt === 40 && dx === 1) return false;
      if (tgt === 41 && dx === -1) return false;
      if (tgt === 42 && dy === 1) return false;
      if (tgt === 43 && dy === -1) return false;
      if (tgt === 33 && (game.keys1 || 0) <= 0) return false;
      if (tgt === 35 && (game.keys2 || 0) <= 0) return false;
      if (tgt === 37 && (game.keys3 || 0) <= 0) return false;
      if (tgt === 46) return false;
      return true;
    }

    if (k === 'b2') {
      if (tgt < 18 || tgt >= 59) return tgt === 63;
      if (avoidHazards && tgt === 20) return false;
      if (avoidHazards && game.laserGrid && game.laserGrid[ny] && game.laserGrid[ny][nx] > 0) return false;
      if (tgt === 28 && dx === 0) return false;
      if (tgt === 29 && dy === 0) return false;
      if (tgt === 24 && !(dx === -1 || dy === -1)) return false;
      if (tgt === 25 && !(dx === 1 || dy === -1)) return false;
      if (tgt === 26 && !(dx === 1 || dy === 1)) return false;
      if (tgt === 27 && !(dx === -1 || dy === 1)) return false;
      if (cur === 28 && dx === 0) return false;
      if (cur === 29 && dy === 0) return false;
      if (cur === 24 && !(dx === 1 || dy === 1)) return false;
      if (cur === 25 && !(dx === -1 || dy === 1)) return false;
      if (cur === 26 && !(dx === -1 || dy === -1)) return false;
      if (cur === 27 && !(dx === 1 || dy === -1)) return false;
      if (tgt === 33 && (game.keys1 || 0) <= 0) return false;
      if (tgt === 35 && (game.keys2 || 0) <= 0) return false;
      if (tgt === 37 && (game.keys3 || 0) <= 0) return false;
      return true;
    }

    if (k === 'b3') {
      const swim = !!game.swimming;
      if (swim) {
        if (cur === 51 && dx !== -1) return false;
        if (cur === 50 && dx !== 1) return false;
        if (cur === 49 && dy !== -1) return false;
        if (cur === 48 && dy !== 1) return false;
        if (tgt >= 20 && tgt <= 23) {
          if (tgt === 20) return dy === -1;
          if (tgt === 21) return dx === 1;
          if (tgt === 22) return dy === 1;
          if (tgt === 23) return dx === -1;
        }
        if (tgt < 44 || tgt > 52) return false;
        if (tgt === 51 && dx === 1) return false;
        if (tgt === 50 && dx === -1) return false;
        if (tgt === 49 && dy === 1) return false;
        if (tgt === 48 && dy === -1) return false;
        return true;
      }
      if (cur >= 26 && cur <= 31) {
        if (cur === 30 && dx === 0) return false;
        if (cur === 31 && dy === 0) return false;
        if (cur === 26 && !(dx === 1 || dy === 1)) return false;
        if (cur === 27 && !(dx === -1 || dy === 1)) return false;
        if (cur === 28 && !(dx === -1 || dy === -1)) return false;
        if (cur === 29 && !(dx === 1 || dy === -1)) return false;
      }
      if (isIdleRaftAt(game, nx, ny)) return true;
      if (tgt < 7 || tgt > 42) return false;
      if (avoidHazards && tgt === 24) return false;
      if (tgt >= 26 && tgt <= 31) {
        if (tgt === 30) return dx !== 0;
        if (tgt === 31) return dy !== 0;
        if (tgt === 26) return dx === -1 || dy === -1;
        if (tgt === 27) return dx === 1 || dy === -1;
        if (tgt === 28) return dx === 1 || dy === 1;
        if (tgt === 29) return dx === -1 || dy === 1;
        return false;
      }
      if (tgt === 40) return (game.keys1 || 0) > 0;
      if (tgt === 41) return (game.keys2 || 0) > 0;
      if (tgt === 39) return (game.keys3 || 0) > 0;
      return true;
    }

    if (k === 'b4') {
      const ov = game.overlays ? game.overlays[ny][nx] : 0;
      if (ov === 1) return false;
      if (cur >= 42 && cur <= 47) {
        if (cur === 46 && dx === 0) return false;
        if (cur === 47 && dy === 0) return false;
        if (cur === 42 && !(dx === 1 || dy === 1)) return false;
        if (cur === 43 && !(dx === -1 || dy === 1)) return false;
        if (cur === 44 && !(dx === -1 || dy === -1)) return false;
        if (cur === 45 && !(dx === 1 || dy === -1)) return false;
      }
      if (!game.onMower && (ov === 3 || tgt === 100)) return !!game.hasMowerKey;
      if (!game.onMower && isIdleRaftAt(game, nx, ny)) return true;
      if (tgt < 41 || tgt > 98) {
        if (tgt === 1 || tgt === 12) return !!game.onMower;
        return false;
      }
      if (avoidHazards && !game.onMower && tgt === 65) return false;
      if (tgt >= 42 && tgt <= 47) {
        if (game.onMower) return false;
        if (tgt === 46) return dx !== 0;
        if (tgt === 47) return dy !== 0;
        if (tgt === 42) return dx === -1 || dy === -1;
        if (tgt === 43) return dx === 1 || dy === -1;
        if (tgt === 44) return dx === 1 || dy === 1;
        if (tgt === 45) return dx === -1 || dy === 1;
        return false;
      }
      if (game.onMower && (tgt === 71 || tgt === 79 || tgt === 87)) return false;
      return true;
    }

    // b5 & all 9 DLCs
    if (game.gliding) return true;
    const ov = game.overlays ? game.overlays[ny][nx] : -1;
    if (cur === -66 && dx === 0) return false;
    if (cur === -67 && dy === 0) return false;
    if (cur === -68 && !(dx === 1 || dy === 1)) return false;
    if (cur === -69 && !(dx === -1 || dy === 1)) return false;
    if (cur === -70 && !(dx === -1 || dy === -1)) return false;
    if (cur === -71 && !(dx === 1 || dy === -1)) return false;
    if (!game.onMower && isIdleRaftAt(game, nx, ny)) return true;

    const ut = tgt & 255;
    let walkable = (ut >= 94 && ut <= 200);
    if (walkable) {
      if (ut >= 185 && ut <= 190) {
        if (game.onMower) walkable = false;
        else if (tgt === -71) walkable = (dx === -1 || dy === 1);
        else if (tgt === -70) walkable = (dx === 1 || dy === 1);
        else if (tgt === -69) walkable = (dx === 1 || dy === -1);
        else if (tgt === -68) walkable = (dx === -1 || dy === -1);
        else if (tgt === -67) walkable = dy !== 0;
        else if (tgt === -66) walkable = dx !== 0;
      } else if (ut >= 177 && ut <= 180) {
        walkable = !game.onMower;
      } else if (tgt === -57 || tgt === -56) {
        walkable = !!game.onMower;
      } else if (tgt === -61 || tgt === -59) {
        walkable = false;
      }
    }
    if (!walkable) return !game.onMower && (ov === -50 || ov === -44 || ov === -34);
    if (avoidHazards && !game.onMower && tgt === -81) return false;
    if (ov === -54) return !game.onMower;
    if (ov === -52 || (ov >= -48 && ov <= -45) || ov === -41 || ov === -40 || ov === -38 || ov === -37 || ov === -29 || ov === -25 || (ov >= -7 && ov <= -2)) return false;
    if (ov === -51) return !game.onMower && !!(game.bonusTicket || (game.shopOwned && game.shopOwned[2] > 0));
    if (ov === -36) return !!game.hasMowerKey;
    if (ov === -19) return !!game.onMower && (game.turboLeft || 0) > 0;
    if (ov === -12) return !game.onMower && !!game.hasGlider;
    if (ov === -22 || ov === -9 || ov === -21) return false;
    return true;
  }

  function findPathBFS(game, tx, ty) {
    const sx = game.tileX, sy = game.tileY;
    if (sx == null || sy == null) return null;
    if (tx < 0 || ty < 0 || tx >= game.cols || ty >= game.rows) return null;
    if (tx === sx && ty === sy) return [];

    const interactive = isInteractiveTarget(game, tx, ty);
    const cols = game.cols;
    const total = cols * game.rows;
    const visited = new Uint8Array(total);
    const parent = new Int32Array(total).fill(-1);
    const parentDir = new Int8Array(total).fill(-1);

    const startIdx = sy * cols + sx;
    const goalIdx = ty * cols + tx;
    const queue = new Int32Array(total);
    let qh = 0, qt = 0;
    queue[qt++] = startIdx;
    visited[startIdx] = 1;

    let reached = -1;
    let finalBumpDir = -1;

    while (qh < qt) {
      const idx = queue[qh++];
      const x = idx % cols;
      const y = (idx - x) / cols;

      for (let i = 0; i < 4; i++) {
        const d = DIR_DELTAS[i];
        const nx = x + d.dx, ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= game.rows) continue;
        const nIdx = ny * cols + nx;

        if (interactive && nIdx === goalIdx) {
          reached = idx;
          finalBumpDir = d.dir;
          qh = qt;
          break;
        }

        if (visited[nIdx]) continue;
        if (!canStepPure(game, x, y, d.dx, d.dy, true)) continue;

        visited[nIdx] = 1;
        parent[nIdx] = idx;
        parentDir[nIdx] = d.dir;
        if (nIdx === goalIdx) {
          reached = nIdx;
          qh = qt;
          break;
        }
        queue[qt++] = nIdx;
      }
    }

    if (reached === -1) return null;

    const steps = [];
    let cur = reached;
    while (cur !== startIdx && cur !== -1) {
      const cx = cur % cols;
      const cy = (cur - cx) / cols;
      steps.push({ x: cx, y: cy, dir: parentDir[cur] });
      cur = parent[cur];
    }
    steps.reverse();
    if (finalBumpDir !== -1) {
      steps.push({ x: tx, y: ty, dir: finalBumpDir, bump: true });
    }
    return steps;
  }

  function applyDirection(game, dir) {
    game.inLeft = (dir === 0);
    game.inRight = (dir === 1);
    game.inUp = (dir === 2);
    game.inDown = (dir === 3);
  }

  function syncKeyboardInputs(game, st) {
    if (st.heldDirs.length > 0) {
      applyDirection(game, st.heldDirs[st.heldDirs.length - 1]);
    } else if (!st.path.length && !st.lmbFollow) {
      game.inLeft = false; game.inRight = false; game.inUp = false; game.inDown = false;
    }
  }

  function clampCameraManual(game, cx, cy) {
    const k = engineKind(game);
    const maxX = game.maxCamX || 0;
    const maxY = game.maxCamY || 0;
    const nx = Math.max(0, Math.min(maxX, Math.round(cx)));
    const ny = Math.max(0, Math.min(maxY, Math.round(cy)));
    game.camX = nx;
    game.camY = ny;
    if (k === 'b4' || k === 'b5') {
      game.tgtCamX = nx;
      game.tgtCamY = ny;
      game.velCamX = 0;
      game.velCamY = 0;
      game.decCamX = 0;
      game.decCamY = 0;
    }
  }

  function updateHoverFromCoords(game, st, lx, ly) {
    st.mouseLx = lx;
    st.mouseLy = ly;

    if (isMenuOpen(game)) {
      const geo = getMenuGeometry(game);
      if (geo) {
        const row = Math.floor((ly - geo.topY) / geo.rowH);
        if (row >= 0 && row < geo.count) {
          const newSel = (game.menuTop || 0) + row;
          if (newSel >= 0 && newSel < game.menuItems.length) {
            game.menuSel = newSel;
          }
        }
      }
      st.hoverTile = null;
      st.hoverPath = null;
      return;
    }

    if (!isInGameplay(game) || isInOverview(game)) {
      st.hoverTile = null;
      st.hoverPath = null;
      return;
    }

    const { ts, offX, offY } = getPlayfieldOffset(game);
    const tx = Math.floor((lx - offX) / ts);
    const ty = Math.floor((ly - offY) / ts);
    if (tx < 0 || ty < 0 || tx >= game.cols || ty >= game.rows) {
      st.hoverTile = null;
      st.hoverPath = null;
      return;
    }
    st.hoverTile = { x: tx, y: ty };
    const key = `${game.tileX},${game.tileY}->${tx},${ty}:${game.keys1 || 0}:${game.hasMowerKey ? 1 : 0}:${game.onMower ? 1 : 0}:${game.swimming ? 1 : 0}`;
    if (key !== st.lastHoverKey) {
      st.lastHoverKey = key;
      const p = findPathBFS(game, tx, ty);
      st.hoverPath = p;
      st.hoverReachable = Array.isArray(p);
    }
  }

  window.BobbyPcMod = {
    cancelPath(game) {
      const st = states.get(game);
      if (st) cancelPath(game, st);
    },
    isFreePanActive(game) {
      const st = states.get(game);
      return !!(st && (st.freePanActive || st.dragPan));
    }
  };

  BobbyMods.register({
    id: 'pc-controls-widescreen',
    name: 'ПК-управление, Поиск пути (Мышь) и Широкий экран',
    version: '1.2',
    author: 'Bobby Collection ZVX Edition',
    description: 'Убирает маленькие окошки (авто 16:9 и режим «Всё поле»), добавляет умный клик-ходьбу с поиском пути (BFS) и предпросмотром маршрута, перетаскивание камеры ПКМ/СКМ, наведение и прокрутку меню колесом, буфер поворотов WASD/стрелок и человеческий Esc/Enter/F/V.',
    targets: ['*'],
    hooks: {
      onInit(game) {
        getModState(game);
        if (window.BobbyStage) window.BobbyStage.applyLayout();
      },

      onLevelLoad(game) {
        const st = getModState(game);
        cancelPath(game, st);
        st.freePanActive = false;
        st.lastHoverKey = '';
        st.hoverPath = null;
        if (window.BobbyStage && window.BobbyStage.getMode() === 'fit-level') {
          window.BobbyStage.applyLayout();
        }
      },

      onDestroy(game) {
        const st = getModState(game);
        cancelPath(game, st);
        st.heldDirs = [];
        st.bufferedDir = -1;
        st.lmbDown = false;
        st.dragPan = false;
      },

      onKeyDown(game, e) {
        if (window.BobbyReplays && window.BobbyReplays.isPlaying(game)) return false;
        const st = getModState(game);
        if (isTextInputMode(game)) return false;

        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          if (e.code === 'KeyF' && !e.repeat) {
            if (window.BobbyStage) window.BobbyStage.toggleFullscreen();
            return true;
          }
          if (e.code === 'KeyV' && !e.repeat) {
            if (window.BobbyStage) window.BobbyStage.cycleMode();
            return true;
          }
          if ((e.code === 'Equal' || e.code === 'NumpadAdd') && !e.repeat) {
            if (window.BobbyStage) window.BobbyStage.stepZoom(1);
            return true;
          }
          if ((e.code === 'Minus' || e.code === 'NumpadSubtract') && !e.repeat) {
            if (window.BobbyStage) window.BobbyStage.stepZoom(-1);
            return true;
          }
          if (e.code === 'KeyM' && !e.repeat) {
            if (window.BobbyStage) window.BobbyStage.toggleMute();
            return true;
          }
        }

        if (e.code === 'Escape' && !e.repeat) {
          if (st.path.length) { cancelPath(game, st); return true; }
          if (st.freePanActive) {
            st.freePanActive = false;
            if (game.updateCamera) game.updateCamera();
            else if (game.updateCameraTarget) game.updateCameraTarget();
            return true;
          }
          if (isInGameplay(game)) {
            if (isInOverview(game)) {
              game.inFire = true;
              setTimeout(() => { game.inFire = false; }, 60);
              return true;
            }
            game.inSoftLeft = true;
            return true;
          }
          game.inSoftRight = true;
          return true;
        }

        if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !e.repeat) {
          if (isInGameplay(game)) {
            if (game.dir === 5) {
              if (game.quickRestart) game.quickRestart();
              else game.inSoftLeft = true;
              return true;
            }
            game.inFire = true;
            return true;
          }
          if (game.anyKey !== undefined) game.anyKey = true;
          game.inSoftLeft = true;
          return true;
        }

        if (e.code === 'KeyR' && !e.repeat && isInGameplay(game)) {
          cancelPath(game, st);
          if (game.quickRestart) { game.quickRestart(); return true; }
        }

        const dir = KEY_TO_DIR[e.code];
        if (dir !== undefined) {
          if (game.anyKey !== undefined) game.anyKey = true;
          cancelPath(game, st);
          st.lmbFollow = false;
          if (st.freePanActive) {
            st.freePanActive = false;
            if (game.updateCamera) game.updateCamera();
            else if (game.updateCameraTarget) game.updateCameraTarget();
          }

          if (isInGameplay(game) && !isInOverview(game)) {
            const idx = st.heldDirs.indexOf(dir);
            if (idx !== -1) st.heldDirs.splice(idx, 1);
            st.heldDirs.push(dir);
            st.bufferedDir = dir;
            st.bufferedUntil = performance.now() + 230;
            applyDirection(game, dir);
            return true;
          }
          return false;
        }

        return false;
      },

      onKeyUp(game, e) {
        const st = getModState(game);
        const dir = KEY_TO_DIR[e.code];
        if (dir !== undefined) {
          const idx = st.heldDirs.indexOf(dir);
          if (idx !== -1) st.heldDirs.splice(idx, 1);
          if (isInGameplay(game) && !isInOverview(game)) {
            syncKeyboardInputs(game, st);
            return true;
          }
          return false;
        }
        if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
          game.inFire = false;
        }
        return false;
      },

      onCanvasPointer(game, evt) {
        if (window.BobbyReplays && window.BobbyReplays.isPlaying(game)) return false;
        const st = getModState(game);
        const { type, lx, ly, button, clientX, clientY, deltaY } = evt;

        if (type === 'mouseleave') {
          st.mouseInside = false;
          st.hoverTile = null;
          st.hoverPath = null;
          if (st.lmbFollow) { st.lmbFollow = false; clearMoveInputs(game, st); }
          st.lmbDown = false;
          st.dragPan = false;
          return true;
        }

        if (type === 'wheel') {
          if (isMenuOpen(game) || isScrollableTextScreen(game)) {
            if (deltaY > 0) game.inDown = true;
            else if (deltaY < 0) game.inUp = true;
            setTimeout(() => { game.inUp = false; game.inDown = false; }, 55);
            return true;
          }
          if (isInGameplay(game) && window.BobbyStage) {
            window.BobbyStage.stepZoom(deltaY < 0 ? 1 : -1);
            return true;
          }
          return false;
        }

        if (type === 'mousemove') {
          st.mouseInside = true;
          if (st.dragPan && isInGameplay(game)) {
            const dx = clientX - st.dragStartClientX;
            const dy = clientY - st.dragStartClientY;
            if (Math.hypot(dx, dy) > 5) st.dragMoved = true;
            if (st.dragMoved && evt.scaleX > 0 && evt.scaleY > 0) {
              st.freePanActive = true;
              clampCameraManual(game, st.dragStartCamX - dx / evt.scaleX, st.dragStartCamY - dy / evt.scaleY);
            }
            return true;
          }
          updateHoverFromCoords(game, st, lx, ly);
          if (st.lmbDown && isInGameplay(game) && !isInOverview(game)) {
            if (performance.now() - st.lmbDownAt > 200 || Math.hypot(lx - st.lmbStartLx, ly - st.lmbStartLy) > getTileSize(game) * 0.75) {
              st.lmbFollow = true;
              cancelPath(game, st);
            }
          }
          return true;
        }

        if (type === 'mousedown') {
          if (window.MidiSynth) window.MidiSynth.ensureContext();
          if (game.anyKey !== undefined) game.anyKey = true;

          if (button === 2 || button === 1) {
            if (isInGameplay(game)) {
              st.dragPan = true;
              st.dragMoved = false;
              st.dragBtn = button;
              st.dragStartClientX = clientX;
              st.dragStartClientY = clientY;
              st.dragStartCamX = game.camX || 0;
              st.dragStartCamY = game.camY || 0;
              return true;
            }
            if (button === 2) {
              game.inSoftRight = true;
              return true;
            }
            return true;
          }

          if (button !== 0) return false;

          const k = engineKind(game);
          const barH = k === 'b5' ? 20 : (k === 'b4' ? 15 : 0);
          if (barH > 0 && !isInGameplay(game) && ly >= game.h - barH) {
            if (lx < game.w / 2) game.inSoftLeft = true;
            else game.inSoftRight = true;
            return true;
          }

          if (isMenuOpen(game)) {
            const geo = getMenuGeometry(game);
            if (geo) {
              const row = Math.floor((ly - geo.topY) / geo.rowH);
              if (row >= 0 && row < geo.count) {
                game.menuSel = (game.menuTop || 0) + row;
                game.inSoftLeft = true;
              }
            }
            return true;
          }

          if ((k === 'b4' && game.state === 9) || (k === 'b5' && game.state === 8)) {
            if (ly < 46) {
              if (lx < game.w / 2) game.inLeft = true;
              else game.inRight = true;
              setTimeout(() => { game.inLeft = false; game.inRight = false; }, 55);
            } else {
              game.inSoftRight = true;
            }
            return true;
          }

          if (isConfirmOrModalScreen(game)) {
            if ((k === 'b4' && (game.state === 2 || game.state === 10)) || (k === 'b5' && (game.state === 2 || game.state === 9))) {
              if (lx > game.w * 0.62 && ly > game.h * 0.72) game.inSoftRight = true;
              else game.inSoftLeft = true;
            } else {
              game.inSoftLeft = true;
            }
            return true;
          }

          if (isInGameplay(game)) {
            if (game.dir === 5) {
              if (game.quickRestart) game.quickRestart();
              return true;
            }
            if (isInOverview(game)) {
              game.inFire = true;
              setTimeout(() => { game.inFire = false; }, 60);
              return true;
            }

            st.freePanActive = false;
            st.lmbDown = true;
            st.lmbFollow = false;
            st.lmbDownAt = performance.now();
            st.lmbStartLx = lx;
            st.lmbStartLy = ly;

            const { ts, offX, offY } = getPlayfieldOffset(game);
            const tx = Math.floor((lx - offX) / ts);
            const ty = Math.floor((ly - offY) / ts);

            if (tx === game.tileX && ty === game.tileY) {
              if (st.path.length) {
                cancelPath(game, st);
              } else {
                game.inFire = true;
                setTimeout(() => { game.inFire = false; }, 60);
              }
              return true;
            }

            const found = findPathBFS(game, tx, ty);
            if (found && found.length > 0) {
              cancelPath(game, st);
              st.path = found;
              st.pathTarget = { x: tx, y: ty };
              return true;
            }

            const ddx = tx - game.tileX;
            const ddy = ty - game.tileY;
            if (Math.abs(ddx) + Math.abs(ddy) === 1) {
              const d = DIR_DELTAS.find((it) => it.dx === ddx && it.dy === ddy);
              if (d) {
                cancelPath(game, st);
                st.path = [{ x: tx, y: ty, dir: d.dir, bump: true }];
                st.pathTarget = { x: tx, y: ty };
              }
              return true;
            }

            return true;
          }

          return false;
        }

        if (type === 'mouseup') {
          if (button === 0) {
            st.lmbDown = false;
            if (st.lmbFollow) {
              st.lmbFollow = false;
              clearMoveInputs(game, st);
            }
            return true;
          }
          if ((button === 2 || button === 1) && st.dragPan) {
            const wasShortRmb = (button === 2 && !st.dragMoved);
            st.dragPan = false;
            st.dragMoved = false;
            if (wasShortRmb) {
              if (st.path.length) {
                cancelPath(game, st);
              } else if (st.freePanActive) {
                st.freePanActive = false;
                if (game.updateCamera) game.updateCamera();
                else if (game.updateCameraTarget) game.updateCameraTarget();
              } else if (isInGameplay(game)) {
                game.inSoftLeft = true;
              }
            }
            return true;
          }
          return false;
        }

        return false;
      },

      onTick(game) {
        const st = getModState(game);

        if (st.freePanActive && isInGameplay(game)) {
          const k = engineKind(game);
          if (k === 'b4' || k === 'b5') {
            game.tgtCamX = game.camX;
            game.tgtCamY = game.camY;
          }
        }

        if (!isInGameplay(game) || isInOverview(game)) {
          if (st.path.length || st.activeStepProp) cancelPath(game, st);
          return;
        }

        const now = performance.now();

        if (st.bufferedDir !== -1 && st.heldDirs.length === 0) {
          if (now > st.bufferedUntil) {
            st.bufferedDir = -1;
            if (!st.path.length && !st.lmbFollow) {
              game.inLeft = false; game.inRight = false; game.inUp = false; game.inDown = false;
            }
          } else if (isBobbyReadyForStep(game)) {
            const d = DIR_DELTAS[st.bufferedDir];
            if (canStepPure(game, game.tileX, game.tileY, d.dx, d.dy, false)) {
              applyDirection(game, st.bufferedDir);
              st.bufferedDir = -1;
              setTimeout(() => {
                if (st.heldDirs.length === 0 && !st.path.length && !st.lmbFollow) {
                  game.inLeft = false; game.inRight = false; game.inUp = false; game.inDown = false;
                }
              }, 45);
            }
          }
        }

        if (st.lmbFollow && st.mouseInside) {
          const { ts, offX, offY } = getPlayfieldOffset(game);
          const bx = (game.px || 0) + (ts >> 1) + offX;
          const by = (game.py || 0) + (ts >> 1) + offY;
          const dx = st.mouseLx - bx;
          const dy = st.mouseLy - by;
          if (Math.hypot(dx, dy) > ts * 0.45) {
            let dir;
            if (Math.abs(dx) >= Math.abs(dy)) dir = dx < 0 ? 0 : 1;
            else dir = dy < 0 ? 2 : 3;
            applyDirection(game, dir);
            st.activeStepProp = DIR_DELTAS[dir].prop;
          } else {
            clearMoveInputs(game, st);
          }
          return;
        }

        if (!st.path.length) return;

        if (st.activeStepProp && (game.moveRem || 0) > 0) {
          game[st.activeStepProp] = false;
          st.activeStepProp = null;
          st.stepStarted = true;
          return;
        }

        if (!isBobbyReadyForStep(game)) return;

        const next = st.path[0];
        if (next.x === game.tileX && next.y === game.tileY) {
          st.path.shift();
          st.stepStarted = false;
          if (!st.path.length) {
            cancelPath(game, st);
            return;
          }
        } else if (st.stepStarted) {
          cancelPath(game, st);
          return;
        }

        const step = st.path[0];
        const dx = step.x - game.tileX;
        const dy = step.y - game.tileY;
        if (Math.abs(dx) + Math.abs(dy) !== 1) {
          if (st.pathTarget) {
            const repath = findPathBFS(game, st.pathTarget.x, st.pathTarget.y);
            if (repath && repath.length > 0) {
              st.path = repath;
              return;
            }
          }
          cancelPath(game, st);
          return;
        }

        const dObj = DIR_DELTAS.find((d) => d.dx === dx && d.dy === dy);
        if (!dObj) { cancelPath(game, st); return; }

        applyDirection(game, dObj.dir);
        st.activeStepProp = dObj.prop;
        st.stepStarted = true;

        if (step.bump) {
          st.path.shift();
          const prop = dObj.prop;
          setTimeout(() => {
            if (st.heldDirs.length === 0) game[prop] = false;
            if (st.activeStepProp === prop) st.activeStepProp = null;
          }, 55);
        }
      },

      onAfterDraw(game, ctx) {
        const st = getModState(game);
        if (!isInGameplay(game) || isInOverview(game) || game.dir === 5) return;
        if (window.BobbyMods.isEnabled('draw-route') && window.BobbyDrawRoute && window.BobbyDrawRoute.isActiveFor(game)) return;

        const { ts, offX, offY } = getPlayfieldOffset(game);
        ctx.save();

        if (st.path.length > 0) {
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
          ctx.lineWidth = Math.max(1.5, ts / 14);
          ctx.setLineDash([Math.max(2, ts / 8), Math.max(2, ts / 8)]);
          ctx.beginPath();
          ctx.moveTo(offX + game.tileX * ts + ts / 2, offY + game.tileY * ts + ts / 2);
          for (const p of st.path) {
            ctx.lineTo(offX + p.x * ts + ts / 2, offY + p.y * ts + ts / 2);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          const end = st.path[st.path.length - 1];
          const ex = offX + end.x * ts;
          const ey = offY + end.y * ts;
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(ex + 1.5, ey + 1.5, ts - 3, ts - 3);
        }

        if (st.mouseInside && st.hoverTile && !st.dragPan) {
          const hx = st.hoverTile.x, hy = st.hoverTile.y;
          if (hx !== game.tileX || hy !== game.tileY) {
            const rx = offX + hx * ts;
            const ry = offY + hy * ts;
            if (st.hoverReachable && st.hoverPath && st.hoverPath.length > 0 && st.path.length === 0) {
              ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
              ctx.lineWidth = Math.max(1.25, ts / 16);
              ctx.setLineDash([2, 3]);
              ctx.beginPath();
              ctx.moveTo(offX + game.tileX * ts + ts / 2, offY + game.tileY * ts + ts / 2);
              for (const p of st.hoverPath) {
                ctx.lineTo(offX + p.x * ts + ts / 2, offY + p.y * ts + ts / 2);
              }
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.fillStyle = st.hoverReachable ? 'rgba(74, 222, 128, 0.16)' : 'rgba(239, 68, 68, 0.15)';
            ctx.fillRect(rx + 1, ry + 1, ts - 2, ts - 2);
            ctx.strokeStyle = st.hoverReachable ? 'rgba(134, 239, 172, 0.85)' : 'rgba(248, 113, 113, 0.55)';
            ctx.lineWidth = 1;
            ctx.strokeRect(rx + 0.5, ry + 0.5, ts - 1, ts - 1);
          }
        }

        if (st.freePanActive) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
          ctx.fillRect(game.w / 2 - 54, game.h - 18, 108, 14);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('CAM PAN · RMB/ESC', game.w / 2, game.h - 11);
        }

        ctx.restore();
      }
    }
  });
})();
