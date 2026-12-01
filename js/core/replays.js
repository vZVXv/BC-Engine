// Bobby Carrot Collection — Deterministic Level Completion Replay Recorder & Player
window.BobbyReplays = (function () {
  const metaIndex = new Map(); // levelKey -> { levelKey, gameId, levelLabel, timeMs, steps, player, totalTicks, savedAt, startSpec }

  // Active recording session
  let recState = null; // { game, levelKey, gameId, startSpec, levelLabel, useShoes, rle: [[mask, cnt]], totalTicks }

  // Active playback session
  let playState = null; // { game, replay, tick, rleIdx, rleRem, paused, finished, speed, onRestart, onExit }

  // Replay HUD DOM elements
  let barEl, titleEl, progFillEl, timeEl, btnPauseEl, speedBtns, btnRestartEl, btnExitEl;

  function bindBarDOM() {
    if (barEl) return;
    barEl = document.getElementById('replay-bar');
    titleEl = document.getElementById('replay-title');
    progFillEl = document.getElementById('replay-prog-fill');
    timeEl = document.getElementById('replay-time');
    btnPauseEl = document.getElementById('btn-replay-pause');
    btnRestartEl = document.getElementById('btn-replay-restart');
    btnExitEl = document.getElementById('btn-replay-exit');
    speedBtns = Array.from(document.querySelectorAll('[data-replay-speed]'));

    if (btnPauseEl) btnPauseEl.addEventListener('click', togglePause);
    if (btnRestartEl) btnRestartEl.addEventListener('click', restartPlayback);
    if (btnExitEl) btnExitEl.addEventListener('click', () => {
      const cb = playState && playState.onExit;
      stopPlayback();
      if (cb) cb();
    });
    for (const b of speedBtns) {
      b.addEventListener('click', () => setPlaybackSpeed(parseFloat(b.dataset.replaySpeed) || 1));
    }
  }

  async function init() {
    bindBarDOM();
    metaIndex.clear();
    try {
      const rows = await window.BobbyVault.dbGetAllEntries(window.BobbyVault.STORES.REPLAYS);
      for (const [k, rec] of rows) {
        if (!rec || !Array.isArray(rec.rle)) continue;
        metaIndex.set(k, {
          levelKey: k,
          gameId: rec.gameId,
          levelLabel: rec.levelLabel || k,
          timeMs: rec.timeMs || 0,
          steps: rec.steps != null ? rec.steps : null,
          player: rec.player || 'PLAYER',
          totalTicks: rec.totalTicks || 0,
          savedAt: rec.savedAt || 0,
          startSpec: rec.startSpec || null
        });
      }
    } catch (e) {}
  }

  function hasReplay(levelKey) { return metaIndex.has(levelKey); }
  function getReplayMeta(levelKey) { return metaIndex.get(levelKey) || null; }

  async function getReplay(levelKey) {
    try {
      return await window.BobbyVault.dbGet(window.BobbyVault.STORES.REPLAYS, levelKey);
    } catch (e) { return null; }
  }

  async function clearGameReplays(gameId) {
    const prefix = `${gameId}:`;
    const toDel = [];
    for (const [k, meta] of metaIndex.entries()) {
      if (k.startsWith(prefix) || meta.gameId === gameId) toDel.push(k);
    }
    for (const k of toDel) {
      metaIndex.delete(k);
      try { await window.BobbyVault.dbDelete(window.BobbyVault.STORES.REPLAYS, k); } catch (e) {}
    }
  }

  function isPlaying(game) {
    if (!playState) return false;
    return game ? (playState.game === game) : true;
  }

  function updateBarUI() {
    bindBarDOM();
    if (!barEl) return;
    if (!playState) {
      barEl.hidden = true;
      return;
    }
    barEl.hidden = false;
    const total = Math.max(1, playState.replay.totalTicks || 1);
    const pct = Math.min(100, Math.round((playState.tick / total) * 100));
    if (progFillEl) progFillEl.style.width = `${pct}%`;
    if (titleEl) {
      const status = playState.finished ? '✓ Повтор завершён' : (playState.paused ? '⏸ Пауза' : '🎬 Повтор');
      const tStr = window.BobbyProgress ? window.BobbyProgress.formatTimeShort(playState.replay.timeMs) : '';
      titleEl.textContent = `${status} · ${playState.replay.levelLabel || playState.replay.levelKey} (${tStr} · ${playState.replay.player || 'PLAYER'})`;
    }
    if (timeEl) timeEl.textContent = `${pct}%`;
    if (btnPauseEl) btnPauseEl.textContent = playState.paused ? '▶' : '⏸';
    for (const b of speedBtns) {
      b.classList.toggle('active', parseFloat(b.dataset.replaySpeed) === playState.speed);
    }
  }

  function attachPlayback(game, replay, opts = {}) {
    recState = null;
    playState = {
      game,
      replay,
      tick: 0,
      rleIdx: 0,
      rleRem: (replay.rle && replay.rle.length > 0) ? replay.rle[0][1] : 0,
      paused: false,
      finished: false,
      speed: opts.speed || 1,
      onRestart: opts.onRestart || null,
      onExit: opts.onExit || null
    };
    if (game && typeof game.setSpeed === 'function') game.setSpeed(playState.speed);
    updateBarUI();
  }

  function stopPlayback() {
    playState = null;
    updateBarUI();
  }

  function togglePause() {
    if (!playState || playState.finished) return;
    playState.paused = !playState.paused;
    updateBarUI();
  }

  function setPlaybackSpeed(mult) {
    if (!playState) return;
    playState.speed = Math.max(0.5, Math.min(4, mult || 1));
    if (playState.game && typeof playState.game.setSpeed === 'function') {
      playState.game.setSpeed(playState.speed);
    }
    updateBarUI();
  }

  function restartPlayback() {
    if (!playState) return;
    const cb = playState.onRestart;
    if (cb) cb(playState.replay);
  }

  function onLevelStart(game, info) {
    if (game && game.replayMode && playState && playState.game === game) {
      playState.tick = 0;
      playState.rleIdx = 0;
      playState.rleRem = (playState.replay.rle && playState.replay.rle.length > 0) ? playState.replay.rle[0][1] : 0;
      playState.paused = false;
      playState.finished = false;
      if (typeof playState.replay.useShoes === 'boolean' && 'useShoes' in game) {
        game.useShoes = playState.replay.useShoes;
      }
      updateBarUI();
      return;
    }

    if (!info || !info.levelKey || info.custom || !(window.BobbyMods && window.BobbyMods.isEnabled('profile-leaderboards'))) {
      recState = null;
      return;
    }
    recState = {
      game,
      levelKey: info.levelKey,
      gameId: info.gameId || game.gameId,
      levelLabel: info.levelLabel || info.levelKey,
      startSpec: info.startSpec || null,
      useShoes: ('useShoes' in game) ? !!game.useShoes : false,
      rle: [],
      totalTicks: 0
    };
  }

  function onGameplayTick(game) {
    // 1. Playback mode
    if (game && game.replayMode && playState && playState.game === game) {
      if (playState.paused) return true; // freeze gameplay tick while paused
      const rle = playState.replay.rle || [];
      let mask = 0;
      if (playState.rleIdx < rle.length) {
        mask = rle[playState.rleIdx][0] | 0;
        playState.rleRem--;
        if (playState.rleRem <= 0) {
          playState.rleIdx++;
          playState.rleRem = playState.rleIdx < rle.length ? rle[playState.rleIdx][1] : 0;
        }
      }
      game.inLeft = !!(mask & 1);
      game.inRight = !!(mask & 2);
      game.inUp = !!(mask & 4);
      game.inDown = !!(mask & 8);
      game.inFire = false;
      game.inSoftLeft = false;
      game.inSoftRight = false;
      if ('overview' in game) game.overview = false;
      if ('overviewMode' in game) game.overviewMode = false;

      playState.tick++;
      if ((playState.tick & 7) === 0) updateBarUI();
      return false;
    }

    // 2. Recording mode
    if (!recState || recState.game !== game) return false;
    const inOverview = !!(game.overview || game.overviewMode);
    const mask = inOverview ? 0 : ((game.inLeft ? 1 : 0) | (game.inRight ? 2 : 0) | (game.inUp ? 4 : 0) | (game.inDown ? 8 : 0));
    const rle = recState.rle;
    if (rle.length > 0 && rle[rle.length - 1][0] === mask) {
      rle[rle.length - 1][1]++;
    } else {
      rle.push([mask, 1]);
    }
    recState.totalTicks++;
    return false;
  }

  function onReplayFinished(game) {
    if (!playState || playState.game !== game) return;
    playState.finished = true;
    playState.tick = playState.replay.totalTicks || playState.tick;
    game.inLeft = game.inRight = game.inUp = game.inDown = false;
    updateBarUI();
  }

  async function onLevelCleared(game, info) {
    if (game && game.replayMode) {
      onReplayFinished(game);
      return;
    }
    if (!recState || recState.game !== game || !recState.levelKey || recState.totalTicks < 2) return;
    if (info && info.custom) return;

    const key = recState.levelKey;
    const player = (window.BobbyProfileMod && window.BobbyProfileMod.getProfileName()) || 'PLAYER';
    const timeMs = Math.max(0, Math.round((info && info.timeMs) || 0));
    const steps = (info && info.steps != null) ? (info.steps | 0) : null;

    // Keep the fastest replay (or always save if none exists yet)
    const existing = metaIndex.get(key);
    if (existing && existing.timeMs > 0 && timeMs > existing.timeMs) {
      recState = null;
      return;
    }

    const payload = {
      format: 'bobby-replay-v1',
      levelKey: key,
      gameId: recState.gameId,
      levelLabel: (info && info.levelLabel) || recState.levelLabel,
      startSpec: recState.startSpec,
      useShoes: recState.useShoes,
      timeMs,
      steps,
      player,
      totalTicks: recState.totalTicks,
      rle: recState.rle,
      savedAt: Date.now()
    };
    recState = null;

    metaIndex.set(key, {
      levelKey: key,
      gameId: payload.gameId,
      levelLabel: payload.levelLabel,
      timeMs: payload.timeMs,
      steps: payload.steps,
      player: payload.player,
      totalTicks: payload.totalTicks,
      savedAt: payload.savedAt,
      startSpec: payload.startSpec
    });
    try {
      await window.BobbyVault.dbPut(window.BobbyVault.STORES.REPLAYS, key, payload);
    } catch (e) {}
  }

  return {
    init, hasReplay, getReplayMeta, getReplay, clearGameReplays,
    isPlaying, attachPlayback, stopPlayback, togglePause, setPlaybackSpeed, restartPlayback,
    onLevelStart, onGameplayTick, onLevelCleared, onReplayFinished
  };
})();
