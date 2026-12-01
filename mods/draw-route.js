// Bobby Carrot Collection — Mod: Freehand Mouse Route Drawing (Parts 1–5 + 9 DLCs)
// Hold LMB and draw the exact path on the grid — Bobby follows every tile you sketched!
// Supports starting from Bobby or any tile (auto-bridges via BFS), backtracking/erasing,
// self-intersecting routes (keys/switches), dynamic-obstacle warnings, Shift+drag to extend,
// RMB/Esc/WASD to cancel. Toggleable in Mods menu (id: 'draw-route').
(function () {
  if (!window.BobbyMods) return;

  const MOD_ID = 'draw-route';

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

  function getState(game) {
    let st = states.get(game);
    if (!st) {
      st = {
        drawing: false,
        draggedAcrossTiles: false,
        draft: [],          // [{ x, y, warn }] while drawing (includes start tile [0])
        route: [],          // [{ x, y, warn, bump }] active steps to walk (excludes current tile)
        activeProp: null,
        stepStarted: false,
        stallTicks: 0,
        lastPosX: -1,
        lastPosY: -1,
        hoverTile: null,
        mouseInside: false,
        pulseTick: 0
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
    return { ts, offX, offY };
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

  function isBobbyReady(game) {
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

  function releaseMoveInput(game, st) {
    if (st.activeProp) {
      game[st.activeProp] = false;
      st.activeProp = null;
    }
    st.stepStarted = false;
    st.stallTicks = 0;
  }

  function cancelAll(game, st) {
    st.drawing = false;
    st.draggedAcrossTiles = false;
    st.draft = [];
    st.route = [];
    releaseMoveInput(game, st);
  }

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

  // ---- Tile Classification for Freehand Drawing ----
  // Returns:
  //   0 = hard solid wall (trees/borders/hedges — never draw through)
  //   1 = currently walkable
  //   2 = potentially passable / dynamic (locked gate, tall grass, snowdrift, water, trap, crate, mirror, rotary, NPC)
  function classifyTile(game, tx, ty) {
    if (!game.grid || tx < 0 || ty < 0 || tx >= game.cols || ty >= game.rows) return 0;
    const k = engineKind(game);
    const t = game.grid[ty][tx];

    if (k === 'b1') {
      if (t < 18) return 0;
      if (t === 33 || t === 35 || t === 37 || t === 20 || t === 46) return 2;
      return 1;
    }

    if (k === 'b2') {
      if (t < 18) return 0;
      if (t >= 59 && t !== 63) return 2; // melting ice-blocks can open via laser!
      if (t === 33 || t === 35 || t === 37 || t === 20) return 2;
      if (game.laserGrid && game.laserGrid[ty] && game.laserGrid[ty][tx] > 0) return 2;
      return 1;
    }

    if (k === 'b3') {
      if (t < 7 || t === 43) return 0; // forest/walls
      if (t >= 44 && t <= 52) return game.swimming || isIdleRaftAt(game, tx, ty) ? 1 : 2;
      if (t === 39 || t === 40 || t === 41 || t === 24) return 2;
      return 1;
    }

    if (k === 'b4') {
      const ov = game.overlays ? game.overlays[ty][tx] : 0;
      if (ov === 1) return 0; // solid stone
      if (ov === 3 || t === 100) return game.hasMowerKey ? 1 : 2;
      if (t === 1 || t === 12 || t === 40) return game.onMower ? 1 : 2; // grass/crate
      if (t >= 21 && t <= 23) return 2; // closed color gates
      if (t >= 32 && t <= 36) return isIdleRaftAt(game, tx, ty) ? 1 : 2; // water
      if (t === 37 || t === 38 || t === 39) return 2; // shop/gamble NPC
      if (t < 41 || t > 98) return 0;
      if (t === 65) return 2; // armed trap
      return 1;
    }

    // b5 & all 9 DLCs
    const ov = game.overlays ? game.overlays[ty][tx] : -1;
    const ut = t & 255;
    if (ov === -41 || ov === -40 || ov === -38 || ov === -37 || ov === -25 || (ov >= -7 && ov <= -2)) return 0;
    if (ov === -22 || ov === -9 || ov === -21) return 2; // NPC / star
    if (ov === -29 || ov === -19 || ov === -36 || ov === -12 || ov === -51) return 2;
    if (ov === -50 || ov === -44 || ov === -34) return 1; // vine / bridge
    if (t === 77) return game.hasShovel ? 1 : 2; // snowdrift
    if (ut >= 71 && ut <= 76) return isIdleRaftAt(game, tx, ty) || game.gliding ? 1 : 2; // sky / clouds
    if (ut >= 85 && ut <= 93) return isIdleRaftAt(game, tx, ty) ? 1 : 2; // water / waterfalls
    if (ut < 94 || ut > 200) return 0;
    if (t === -61 || t === -59 || t === -57 || t === -56 || t === -81) return 2;
    return 1;
  }

  // Orthogonal shortest bridge between two tiles (used when cursor jumps fast or starts away from Bobby)
  function bridgeOrthogonal(game, sx, sy, tx, ty, allowDynamic) {
    if (sx === tx && sy === ty) return [];
    const cols = game.cols, rows = game.rows;
    const total = cols * rows;
    const visited = new Uint8Array(total);
    const parent = new Int32Array(total).fill(-1);
    const startIdx = sy * cols + sx;
    const goalIdx = ty * cols + tx;

    const queue = new Int32Array(total);
    let qh = 0, qt = 0;
    queue[qt++] = startIdx;
    visited[startIdx] = 1;

    let found = false;
    while (qh < qt) {
      const idx = queue[qh++];
      const x = idx % cols;
      const y = (idx - x) / cols;
      for (let i = 0; i < 4; i++) {
        const d = DIR_DELTAS[i];
        const nx = x + d.dx, ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (visited[nIdx]) continue;
        const cls = classifyTile(game, nx, ny);
        if (cls === 0) continue;
        if (!allowDynamic && cls !== 1 && nIdx !== goalIdx) continue;
        visited[nIdx] = 1;
        parent[nIdx] = idx;
        if (nIdx === goalIdx) {
          found = true;
          qh = qt;
          break;
        }
        queue[qt++] = nIdx;
      }
    }

    if (!found) return null;
    const out = [];
    let cur = goalIdx;
    while (cur !== startIdx && cur !== -1) {
      const cx = cur % cols;
      const cy = (cur - cx) / cols;
      out.push({ x: cx, y: cy, warn: classifyTile(game, cx, cy) === 2 });
      cur = parent[cur];
    }
    out.reverse();
    return out;
  }

  function appendTileToDraft(game, st, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= game.cols || ty >= game.rows) return;
    if (classifyTile(game, tx, ty) === 0) return; // don't enter hard solid walls

    const draft = st.draft;
    if (draft.length === 0) {
      draft.push({ x: game.tileX, y: game.tileY, warn: false });
    }
    const last = draft[draft.length - 1];
    if (last.x === tx && last.y === ty) return;

    // Smart backtracking: if player moves cursor back onto one of the last 2 drawn tiles, erase tail!
    if (draft.length >= 2) {
      const prev1 = draft[draft.length - 2];
      if (prev1.x === tx && prev1.y === ty) {
        draft.pop();
        st.draggedAcrossTiles = true;
        return;
      }
    }
    if (draft.length >= 3) {
      const prev2 = draft[draft.length - 3];
      if (prev2.x === tx && prev2.y === ty) {
        draft.pop();
        draft.pop();
        st.draggedAcrossTiles = true;
        return;
      }
    }

    const manhattan = Math.abs(tx - last.x) + Math.abs(ty - last.y);
    if (manhattan === 1) {
      draft.push({ x: tx, y: ty, warn: classifyTile(game, tx, ty) === 2 });
      st.draggedAcrossTiles = true;
      return;
    }

    // Fast mouse sweep / diagonal jump: bridge cleanly with minimal orthogonal steps (capped at 24)
    const seg = bridgeOrthogonal(game, last.x, last.y, tx, ty, false)
             || bridgeOrthogonal(game, last.x, last.y, tx, ty, true);
    if (seg && seg.length > 0 && seg.length <= 28) {
      for (const s of seg) {
        // Check backtrack within bridged segment too
        if (draft.length >= 2) {
          const p = draft[draft.length - 2];
          if (p.x === s.x && p.y === s.y) { draft.pop(); continue; }
        }
        draft.push(s);
      }
      st.draggedAcrossTiles = true;
    }
  }

  function commitDraftToRoute(game, st) {
    if (st.draft.length <= 1) {
      st.draft = [];
      return false;
    }
    // Slice off draft[0] if it's Bobby's current position
    let startIdx = 0;
    if (st.draft[0].x === game.tileX && st.draft[0].y === game.tileY) {
      startIdx = 1;
    }
    const steps = st.draft.slice(startIdx).map((p) => ({ x: p.x, y: p.y, warn: p.warn }));
    st.draft = [];
    if (!steps.length) return false;

    if (window.BobbyPcMod) window.BobbyPcMod.cancelPath(game);
    releaseMoveInput(game, st);
    st.route = steps;
    st.lastPosX = game.tileX;
    st.lastPosY = game.tileY;
    return true;
  }

  function applyDirection(game, dir) {
    game.inLeft = (dir === 0);
    game.inRight = (dir === 1);
    game.inUp = (dir === 2);
    game.inDown = (dir === 3);
  }

  function isActiveFor(game) {
    const st = states.get(game);
    return !!(st && (st.drawing || st.route.length > 0));
  }

  window.BobbyDrawRoute = {
    isActiveFor,
    cancel(game) {
      const st = states.get(game);
      if (st) cancelAll(game, st);
    }
  };

  BobbyMods.register({
    id: MOD_ID,
    priority: 20,
    name: 'Рисование маршрута мышкой',
    version: '1.0',
    author: 'Bobby Collection',
    description: 'Зажмите ЛКМ и нарисуйте на поле точный маршрут — кролик пройдёт ровно по вашей линии (включая заходы за ключами/кнопками и возвраты). Возврат курсора стирает хвост, Shift+ЛКМ дорисовывает маршрут, ПКМ или Esc отменяют.',
    targets: ['*'],
    hooks: {
      onInit(game) {
        getState(game);
      },

      onLevelLoad(game) {
        const st = getState(game);
        cancelAll(game, st);
      },

      onDestroy(game) {
        const st = getState(game);
        cancelAll(game, st);
      },

      onKeyDown(game, e) {
        if (window.BobbyReplays && window.BobbyReplays.isPlaying(game)) return false;
        const st = getState(game);
        if (e.code === 'Escape' && (st.drawing || st.route.length > 0)) {
          cancelAll(game, st);
          return true;
        }
        if (KEY_TO_DIR[e.code] !== undefined && (st.drawing || st.route.length > 0)) {
          cancelAll(game, st);
          return false; // let normal movement handle the pressed direction!
        }
        return false;
      },

      onCanvasPointer(game, evt) {
        if (window.BobbyReplays && window.BobbyReplays.isPlaying(game)) return false;
        const st = getState(game);
        const { type, lx, ly, button } = evt;

        if (!isInGameplay(game) || isInOverview(game) || game.dir === 5) {
          if (st.drawing || st.route.length > 0) cancelAll(game, st);
          return false;
        }

        if (type === 'mouseleave') {
          st.mouseInside = false;
          st.hoverTile = null;
          return false;
        }

        // Right-click while drawing cancels draft immediately!
        if (type === 'mousedown' && button === 2) {
          if (st.drawing) {
            st.drawing = false;
            st.draft = [];
            st.draggedAcrossTiles = false;
            return true;
          }
          if (st.route.length > 0) {
            cancelAll(game, st);
            return true;
          }
          return false; // let PC mod handle RMB pan / pause menu
        }

        if (type === 'mousedown' && button === 0) {
          if (window.MidiSynth) window.MidiSynth.ensureContext();
          if (game.anyKey !== undefined) game.anyKey = true;

          const { ts, offX, offY } = getPlayfieldOffset(game);
          const tx = Math.floor((lx - offX) / ts);
          const ty = Math.floor((ly - offY) / ts);
          if (tx < 0 || ty < 0 || tx >= game.cols || ty >= game.rows) return false;

          // If Shift is held and there is an active route -> extend from its end!
          if (evt.shiftKey && st.route.length > 0) {
            st.drawing = true;
            st.draggedAcrossTiles = true;
            st.draft = [{ x: game.tileX, y: game.tileY, warn: false }, ...st.route.map((p) => ({ x: p.x, y: p.y, warn: p.warn }))];
            appendTileToDraft(game, st, tx, ty);
            return true;
          }

          // Click on Bobby while walking -> stop cleanly
          if (tx === game.tileX && ty === game.tileY && st.route.length > 0) {
            cancelAll(game, st);
            return true;
          }

          // Start drawing a new route!
          if (window.BobbyPcMod) window.BobbyPcMod.cancelPath(game);
          releaseMoveInput(game, st);
          st.route = [];
          st.drawing = true;
          st.draggedAcrossTiles = false;
          st.draft = [{ x: game.tileX, y: game.tileY, warn: false }];

          if (tx !== game.tileX || ty !== game.tileY) {
            // Started away from Bobby -> auto-bridge from Bobby to start tile
            const bridge = bridgeOrthogonal(game, game.tileX, game.tileY, tx, ty, false)
                        || bridgeOrthogonal(game, game.tileX, game.tileY, tx, ty, true);
            if (bridge && bridge.length > 0) {
              for (const s of bridge) st.draft.push(s);
            } else if (Math.abs(tx - game.tileX) + Math.abs(ty - game.tileY) === 1) {
              // Adjacent bump tile (e.g. NPC/door)
              st.draft.push({ x: tx, y: ty, warn: true });
            }
          }
          return true;
        }

        if (type === 'mousemove') {
          st.mouseInside = true;
          const { ts, offX, offY } = getPlayfieldOffset(game);
          const tx = Math.floor((lx - offX) / ts);
          const ty = Math.floor((ly - offY) / ts);
          if (tx >= 0 && ty >= 0 && tx < game.cols && ty < game.rows) {
            st.hoverTile = { x: tx, y: ty };
          } else {
            st.hoverTile = null;
          }
          if (st.drawing) {
            if (st.hoverTile) appendTileToDraft(game, st, st.hoverTile.x, st.hoverTile.y);
            return true;
          }
          return false;
        }

        if (type === 'mouseup' && button === 0 && st.drawing) {
          st.drawing = false;
          const hadSteps = commitDraftToRoute(game, st);
          if (!hadSteps && !st.draggedAcrossTiles && st.hoverTile && st.hoverTile.x === game.tileX && st.hoverTile.y === game.tileY) {
            // Single click on Bobby himself when idle -> toggle overview just like PC mod
            game.inFire = true;
            setTimeout(() => { game.inFire = false; }, 60);
          }
          st.draggedAcrossTiles = false;
          return true;
        }

        return false;
      },

      onTick(game) {
        const st = getState(game);
        st.pulseTick = (st.pulseTick + 1) & 63;

        if (!isInGameplay(game) || isInOverview(game) || game.dir === 5) {
          if (st.route.length || st.activeProp) cancelAll(game, st);
          return;
        }

        // Wait calmly while user is still sketching the route
        if (st.drawing) return;
        if (!st.route.length) return;

        // Release held input once Bobby actually starts moving
        if (st.activeProp && (game.moveRem || 0) > 0) {
          game[st.activeProp] = false;
          st.activeProp = null;
          st.stepStarted = true;
          st.stallTicks = 0;
          return;
        }

        if (!isBobbyReady(game)) return;

        // Check if Bobby arrived at the next tile (or got slid/conveyed further along the route!)
        const head = st.route[0];
        if (head.x === game.tileX && head.y === game.tileY) {
          st.route.shift();
          st.stepStarted = false;
          st.stallTicks = 0;
          if (!st.route.length) {
            releaseMoveInput(game, st);
            return;
          }
        } else if (st.stepStarted) {
          // Did ice / conveyor / raft carry Bobby further along the drawn route?
          let matchIdx = -1;
          const lookAhead = Math.min(st.route.length, 12);
          for (let i = 1; i < lookAhead; i++) {
            if (st.route[i].x === game.tileX && st.route[i].y === game.tileY) {
              matchIdx = i;
              break;
            }
          }
          if (matchIdx !== -1) {
            st.route.splice(0, matchIdx + 1);
            st.stepStarted = false;
            st.stallTicks = 0;
            if (!st.route.length) { releaseMoveInput(game, st); return; }
          } else if (game.tileX === st.lastPosX && game.tileY === st.lastPosY) {
            // Bobby didn't move — likely hit a closed gate / wall or triggered an interaction
            st.stallTicks++;
            if (st.stallTicks >= 5) {
              cancelAll(game, st);
              return;
            }
          } else {
            // Redirected off the drawn line (e.g. conveyor pushed sideways) -> stop cleanly
            cancelAll(game, st);
            return;
          }
        }

        const next = st.route[0];
        const dx = next.x - game.tileX;
        const dy = next.y - game.tileY;
        if (Math.abs(dx) + Math.abs(dy) !== 1) {
          cancelAll(game, st);
          return;
        }

        const dObj = DIR_DELTAS.find((d) => d.dx === dx && d.dy === dy);
        if (!dObj) { cancelAll(game, st); return; }

        st.lastPosX = game.tileX;
        st.lastPosY = game.tileY;
        applyDirection(game, dObj.dir);
        st.activeProp = dObj.prop;
        st.stepStarted = true;
        st.stallTicks = 0;

        // If this is the final tile and it's a bump/warn tile (e.g. NPC/snowdrift), release cleanly after 2 ticks
        if (st.route.length === 1 && next.warn) {
          const prop = dObj.prop;
          setTimeout(() => {
            if (st.activeProp === prop) {
              game[prop] = false;
              st.activeProp = null;
            }
          }, 70);
        }
      },

      onAfterDraw(game, ctx) {
        const st = getState(game);
        if (!isInGameplay(game) || isInOverview(game) || game.dir === 5) return;

        const isDraft = st.drawing && st.draft.length > 0;
        const points = isDraft
          ? st.draft
          : (st.route.length > 0 ? [{ x: game.tileX, y: game.tileY, warn: false }, ...st.route] : null);

        if (!points || points.length < 2) return;

        const { ts, offX, offY } = getPlayfieldOffset(game);
        const half = ts / 2;
        const stepCount = points.length - 1;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 1. Subtle tile highlight + count self-intersections
        const visitCounts = new Map();
        for (let i = 1; i < points.length; i++) {
          const p = points[i];
          const key = `${p.x},${p.y}`;
          visitCounts.set(key, (visitCounts.get(key) || 0) + 1);
          const rx = offX + p.x * ts;
          const ry = offY + p.y * ts;
          ctx.fillStyle = p.warn
            ? 'rgba(251, 191, 36, 0.22)'
            : (isDraft ? 'rgba(56, 189, 248, 0.20)' : 'rgba(74, 222, 128, 0.18)');
          ctx.fillRect(rx + 1, ry + 1, ts - 2, ts - 2);
        }

        // 2. Dark outer halo for high contrast on any tileset (snow, grass, water)
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.lineWidth = Math.max(4, ts / 5.5);
        ctx.beginPath();
        ctx.moveTo(offX + points[0].x * ts + half, offY + points[0].y * ts + half);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(offX + points[i].x * ts + half, offY + points[i].y * ts + half);
        }
        ctx.stroke();

        // 3. Colored route segments (cyan while drawing, green while walking, amber for dynamic tiles)
        const baseColor = isDraft ? '#38bdf8' : '#4ade80';
        const warnColor = '#fbbf24';
        ctx.lineWidth = Math.max(2, ts / 9);

        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1], b = points[i];
          const ax = offX + a.x * ts + half, ay = offY + a.y * ts + half;
          const bx = offX + b.x * ts + half, by = offY + b.y * ts + half;
          ctx.strokeStyle = b.warn ? warnColor : baseColor;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();

          // Directional chevron in the middle of each segment
          const mx = (ax + bx) * 0.5;
          const my = (ay + by) * 0.5;
          const ang = Math.atan2(by - ay, bx - ax);
          const aw = Math.max(2.5, ts / 7.5);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(mx + Math.cos(ang) * aw, my + Math.sin(ang) * aw);
          ctx.lineTo(mx + Math.cos(ang + 2.4) * aw, my + Math.sin(ang + 2.4) * aw);
          ctx.lineTo(mx + Math.cos(ang - 2.4) * aw, my + Math.sin(ang - 2.4) * aw);
          ctx.closePath();
          ctx.fill();
        }

        // 4. Repeat-visit badges (x2, x3) for self-intersecting routes
        if (ts >= 20) {
          ctx.font = `bold ${Math.max(8, Math.floor(ts / 3.4))}px monospace`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          for (const [k, cnt] of visitCounts.entries()) {
            if (cnt < 2) continue;
            const [vx, vy] = k.split(',').map(Number);
            const rx = offX + vx * ts + 2;
            const ry = offY + vy * ts + 1;
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(rx - 1, ry, 14, 10);
            ctx.fillStyle = '#fef08a';
            ctx.fillText('x' + cnt, rx, ry + 1);
          }
        }

        // 5. Pulsing target reticle on the final tile
        const end = points[points.length - 1];
        const ex = offX + end.x * ts + half;
        const ey = offY + end.y * ts + half;
        const pulse = Math.sin((st.pulseTick / 64) * Math.PI * 2) * 1.4;
        ctx.strokeStyle = isDraft ? '#7dd3fc' : '#86efac';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(3.5, ts * 0.28 + pulse), 0, Math.PI * 2);
        ctx.stroke();

        // 6. Compact step counter pill near destination tile
        const badgeText = (isDraft ? '✎ ' : '▶ ') + stepCount;
        ctx.font = 'bold 10px Tahoma, Arial, sans-serif';
        const tw = Math.ceil(ctx.measureText(badgeText).width) + 10;
        const bh = 14;
        let bx = Math.round(ex - tw / 2);
        let by = Math.round(offY + end.y * ts - bh - 3);
        bx = Math.max(2, Math.min(game.w - tw - 2, bx));
        if (by < 2) by = Math.round(offY + (end.y + 1) * ts + 3);
        ctx.fillStyle = 'rgba(10, 16, 12, 0.85)';
        ctx.fillRect(bx, by, tw, bh);
        ctx.strokeStyle = isDraft ? '#38bdf8' : '#4ade80';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, bh - 1);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx + tw / 2, by + bh / 2 + 0.5);

        ctx.restore();
      }
    }
  });
})();
