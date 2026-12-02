// Bobby Carrot Collection — Mod: Unified Player Profile & Per-Level Leaderboards
// Adds profile name selector to the Hub, skips all in-game arcade name-entry screens,
// removes original highscore items from in-game menus, and provides a unified per-level leaderboard.
(function () {
  if (!window.BobbyMods) return;

  const MOD_ID = 'profile-leaderboards';
  const LS_PROFILE = 'bobby_profile_name';
  const LS_PROFILES_HIST = 'bobby_profile_history';
  const LS_RECORDS = 'bobby_unified_records_v1';
  const LS_IMPORTED = 'bobby_unified_legacy_imported_v1';

  let currentProfile = 'PLAYER';
  let profileHistory = ['PLAYER'];
  let recordsDB = {}; // levelKey -> { meta: {...}, entries: [ { player, timeMs, steps, coins, coinsTotal, updatedAt } ] }

  let profileBoxEl = null;
  let profileInputEl = null;
  let profileDatalistEl = null;
  let btnOpenLbEl = null;
  let lbModalEl = null;
  let lbGameSel = null;
  let lbGroupSel = null;
  let lbPlayerSel = null;
  let lbOnlyBeatenChk = null;
  let lbStatsEl = null;
  let lbTableBody = null;
  let uiMounted = false;

  function loadStorage() {
    try {
      const savedName = localStorage.getItem(LS_PROFILE);
      if (savedName && savedName.trim()) currentProfile = savedName.trim().slice(0, 16);
      const hist = JSON.parse(localStorage.getItem(LS_PROFILES_HIST) || '[]');
      if (Array.isArray(hist) && hist.length) profileHistory = hist;
      if (!profileHistory.includes(currentProfile)) profileHistory.unshift(currentProfile);
      const db = JSON.parse(localStorage.getItem(LS_RECORDS) || '{}');
      if (db && typeof db === 'object') recordsDB = db;
    } catch (e) {}
  }

  function saveProfile(name) {
    const clean = String(name || '').trim().slice(0, 16) || 'PLAYER';
    currentProfile = clean;
    profileHistory = [clean, ...profileHistory.filter((n) => n.toLowerCase() !== clean.toLowerCase())].slice(0, 12);
    try {
      localStorage.setItem(LS_PROFILE, currentProfile);
      localStorage.setItem(LS_PROFILES_HIST, JSON.stringify(profileHistory));
    } catch (e) {}
    refreshProfileDatalist();
  }

  function saveRecords() {
    try {
      localStorage.setItem(LS_RECORDS, JSON.stringify(recordsDB));
    } catch (e) {}
  }

  function unpackLegacyMs(packed) {
    if (!packed) return 0;
    const m = (packed >>> 16) & 0xff;
    const s = (packed >>> 8) & 0xff;
    const cs = packed & 0xff;
    return (m * 60 + s) * 1000 + cs * 10;
  }

  function formatTimeMs(ms) {
    if (ms == null || ms < 0) return '—';
    const totalCs = Math.floor(ms / 10);
    const cs = totalCs % 100;
    const totalSec = Math.floor(totalCs / 100);
    const sec = totalSec % 60;
    const min = Math.floor(totalSec / 60);
    const p2 = (n) => (n < 10 ? '0' + n : String(n));
    return `${p2(min)}:${p2(sec)}.${p2(cs)}`;
  }

  function compareEntries(a, b) {
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    const as = a.steps != null ? a.steps : 999999;
    const bs = b.steps != null ? b.steps : 999999;
    if (as !== bs) return as - bs;
    const ac = a.coins != null ? a.coins : 0;
    const bc = b.coins != null ? b.coins : 0;
    return bc - ac;
  }

  function recordLevelResult(rec, silent) {
    if (!rec || !rec.levelKey) return { isNewRecord: false, isPersonalBest: false };
    const player = (rec.player || currentProfile || 'PLAYER').trim() || 'PLAYER';
    const timeMs = Math.max(0, Math.round(rec.timeMs || 0));
    const steps = rec.steps != null ? (rec.steps | 0) : null;
    const coins = rec.coins != null ? (rec.coins | 0) : null;
    const coinsTotal = rec.coinsTotal != null ? (rec.coinsTotal | 0) : null;

    if (!recordsDB[rec.levelKey]) {
      recordsDB[rec.levelKey] = {
        meta: {
          gameId: rec.gameId || 'b1',
          custom: !!rec.custom,
          groupKey: rec.groupKey || 'main',
          groupLabel: rec.groupLabel || '',
          levelNum: rec.levelNum || 0,
          levelLabel: rec.levelLabel || rec.levelKey
        },
        entries: []
      };
    } else {
      Object.assign(recordsDB[rec.levelKey].meta, {
        gameId: rec.gameId || recordsDB[rec.levelKey].meta.gameId,
        groupKey: rec.groupKey || recordsDB[rec.levelKey].meta.groupKey,
        groupLabel: rec.groupLabel || recordsDB[rec.levelKey].meta.groupLabel,
        levelNum: rec.levelNum != null ? rec.levelNum : recordsDB[rec.levelKey].meta.levelNum,
        levelLabel: rec.levelLabel || recordsDB[rec.levelKey].meta.levelLabel
      });
    }

    const bucket = recordsDB[rec.levelKey];
    const prevTop = bucket.entries.length ? bucket.entries[0] : null;
    const newEntry = { player, timeMs, steps, coins, coinsTotal, updatedAt: rec.updatedAt || Date.now() };

    const pIdx = bucket.entries.findIndex((e) => e.player.toLowerCase() === player.toLowerCase());
    let isPersonalBest = false;
    if (pIdx === -1) {
      bucket.entries.push(newEntry);
      isPersonalBest = true;
    } else if (compareEntries(newEntry, bucket.entries[pIdx]) < 0) {
      bucket.entries[pIdx] = newEntry;
      isPersonalBest = true;
    }

    bucket.entries.sort(compareEntries);
    const isNewRecord = isPersonalBest && (!prevTop || compareEntries(newEntry, prevTop) < 0 || bucket.entries[0] === newEntry);

    saveRecords();
    if (!silent && isPersonalBest && window.BobbyStage && typeof window.BobbyStage.showToast === 'function') {
      const badge = isNewRecord ? '🏆 Новый рекорд!' : '⭐ Личный рекорд!';
      window.BobbyStage.showToast(`${badge} ${rec.levelLabel} — ${formatTimeMs(timeMs)} (${player})`);
    }
    return { isNewRecord, isPersonalBest };
  }

  function importLegacyRecordsOnce() {
    try {
      if (localStorage.getItem(LS_IMPORTED)) return;
      const b1 = JSON.parse(localStorage.getItem('bobby1_rms_highscore') || 'null');
      if (b1) {
        (b1.bestTimesNormal || []).forEach((r, i) => {
          if (r && r.packed > 0) {
            recordLevelResult({
              gameId: 'b1', levelKey: `b1:normal:${i + 1}`, groupKey: 'normal', groupLabel: 'Сбор моркови',
              levelNum: i + 1, levelLabel: `Сбор моркови · Ур. ${i + 1}`,
              player: (r.name || 'PLAYER').trim() || 'PLAYER',
              timeMs: unpackLegacyMs(r.packed), steps: r.steps || 0
            }, true);
          }
        });
        (b1.bestTimesEgg || []).forEach((r, i) => {
          if (r && r.packed > 0) {
            recordLevelResult({
              gameId: 'b1', levelKey: `b1:egg:${i + 1}`, groupKey: 'egg', groupLabel: 'Пасхальные яйца',
              levelNum: i + 1, levelLabel: `Пасхальные яйца · Ур. ${i + 1}`,
              player: (r.name || 'PLAYER').trim() || 'PLAYER',
              timeMs: unpackLegacyMs(r.packed), steps: r.steps || 0
            }, true);
          }
        });
      }
      const b2 = JSON.parse(localStorage.getItem('bobby2_rms_highscore') || 'null');
      if (b2 && Array.isArray(b2.bestTimes)) {
        b2.bestTimes.forEach((r, i) => {
          if (r && r.packed > 0) {
            recordLevelResult({
              gameId: 'b2', levelKey: `b2:winter:${i + 1}`, groupKey: 'winter', groupLabel: 'Зимняя страна',
              levelNum: i + 1, levelLabel: `Зимняя страна · Ур. ${i + 1}`,
              player: (r.name || 'PLAYER').trim() || 'PLAYER',
              timeMs: unpackLegacyMs(r.packed), steps: r.steps || 0
            }, true);
          }
        });
      }
      const b3 = JSON.parse(localStorage.getItem('bobby3_rms_data') || 'null');
      if (b3 && Array.isArray(b3.epBestTimes)) {
        b3.epBestTimes.forEach((epArr, epIdx) => {
          if (!Array.isArray(epArr)) return;
          epArr.forEach((r, i) => {
            if (r && r.packed > 0) {
              recordLevelResult({
                gameId: 'b3', levelKey: `b3:ep${epIdx + 1}:${i + 1}`, groupKey: `ep${epIdx + 1}`, groupLabel: `Эпизод ${epIdx + 1}`,
                levelNum: i + 1, levelLabel: `Эпизод ${epIdx + 1} · Ур. ${i + 1}`,
                player: (r.name || 'PLAYER').trim() || 'PLAYER',
                timeMs: unpackLegacyMs(r.packed), steps: r.steps || 0
              }, true);
            }
          });
        });
      }
      localStorage.setItem(LS_IMPORTED, '1');
    } catch (e) {}
  }

  function getCatalogGames() {
    const base = [
      { id: 'all', label: 'Все части коллекции' },
      { id: 'b1', label: 'Bobby Carrot 1 (50 ур.)' },
      { id: 'b2', label: 'Bobby Carrot 2: Winterland (30 ур.)' },
      { id: 'b3', label: 'Bobby Carrot 3: Evolution (66 ур.)' },
      { id: 'b4', label: 'Bobby Carrot 4: Flower Power (60 ур.)' },
      { id: 'b5', label: 'Bobby Carrot 5: Forever (Эп. 1–4)' }
    ];
    for (let i = 1; i <= 9; i++) {
      base.push({ id: `b5_dlc${i}`, label: `BC5 · DLC #${i} (Эп. ${i * 4 + 1}–${i * 4 + 4})` });
    }
    base.push({ id: 'custom', label: '📦 Пользовательские JSON-уровни' });
    return base;
  }

  function buildExpectedLevelsForGame(gameId) {
    const list = [];
    const pushRange = (gId, gKey, gLabel, count, nameFn) => {
      for (let n = 1; n <= count; n++) {
        list.push({
          levelKey: `${gId}:${gKey}:${n}`,
          gameId: gId,
          groupKey: gKey,
          groupLabel: gLabel,
          levelNum: n,
          levelLabel: nameFn ? nameFn(n) : `${gLabel} · Ур. ${n}`
        });
      }
    };

    if (gameId === 'b1') {
      pushRange('b1', 'normal', 'Сбор моркови', 30);
      pushRange('b1', 'egg', 'Пасхальные яйца', 20);
    } else if (gameId === 'b2') {
      pushRange('b2', 'winter', 'Зимняя страна', 30);
    } else if (gameId === 'b3') {
      const counts = [10, 10, 10, 10, 10, 10, 5];
      counts.forEach((cnt, idx) => pushRange('b3', `ep${idx + 1}`, `Эпизод ${idx + 1}`, cnt));
      list.push({ levelKey: 'b3:bonus:1', gameId: 'b3', groupKey: 'bonus', groupLabel: 'Бонус-уровень', levelNum: 1, levelLabel: 'Секретный уровень' });
    } else if (gameId === 'b4') {
      for (let e = 1; e <= 5; e++) pushRange('b4', `ep${e}`, `Эпизод ${e}`, 10);
      pushRange('b4', 'ep6', 'Бонус 1', 5);
      pushRange('b4', 'ep7', 'Бонус 2', 5);
    } else if (gameId === 'b5' || String(gameId).startsWith('b5_dlc')) {
      const m = String(gameId).match(/^b5_dlc(\d+)$/);
      const dlc = m ? parseInt(m[1], 10) : 0;
      for (let e = 1; e <= 4; e++) {
        const dispEp = dlc > 0 ? (dlc * 4 + e) : e;
        pushRange(gameId, `ep${e}`, `Эпизод ${dispEp}`, 12, (n) => `Эпизод ${dispEp} · Ур. ${n}${n >= 11 ? ' (Бонус)' : ''}`);
      }
    }
    return list;
  }

  function gameShortTitle(gameId) {
    if (gameId === 'b1') return 'Ч.1';
    if (gameId === 'b2') return 'Ч.2';
    if (gameId === 'b3') return 'Ч.3';
    if (gameId === 'b4') return 'Ч.4';
    if (gameId === 'b5') return 'Ч.5';
    const m = String(gameId || '').match(/^b5_dlc(\d+)$/);
    if (m) return `Ч.5 DLC${m[1]}`;
    return 'JSON';
  }

  function refreshProfileDatalist() {
    if (!profileDatalistEl) return;
    profileDatalistEl.innerHTML = '';
    for (const nm of profileHistory) {
      const opt = document.createElement('option');
      opt.value = nm;
      profileDatalistEl.appendChild(opt);
    }
  }

  function refreshLeaderboardFilters() {
    if (!lbGroupSel || !lbPlayerSel) return;
    const gId = lbGameSel.value;

    const prevGrp = lbGroupSel.value;
    const groups = new Map();
    if (gId !== 'all' && gId !== 'custom') {
      for (const lv of buildExpectedLevelsForGame(gId)) {
        if (!groups.has(lv.groupKey)) groups.set(lv.groupKey, lv.groupLabel);
      }
    }
    for (const [k, rec] of Object.entries(recordsDB)) {
      const isCust = !!rec.meta.custom || k.startsWith('custom:');
      if (gId === 'custom' && !isCust) continue;
      if (gId !== 'all' && gId !== 'custom' && (isCust || rec.meta.gameId !== gId)) continue;
      if (rec.meta.groupKey && !groups.has(rec.meta.groupKey)) {
        groups.set(rec.meta.groupKey, rec.meta.groupLabel || rec.meta.groupKey);
      }
    }
    lbGroupSel.innerHTML = '<option value="all">Все эпизоды / режимы</option>';
    for (const [gk, gl] of groups.entries()) {
      const opt = document.createElement('option');
      opt.value = gk;
      opt.textContent = gl;
      lbGroupSel.appendChild(opt);
    }
    if ([...lbGroupSel.options].some((o) => o.value === prevGrp)) lbGroupSel.value = prevGrp;

    const prevPl = lbPlayerSel.value;
    const players = new Set([currentProfile]);
    for (const rec of Object.values(recordsDB)) {
      for (const e of (rec.entries || [])) players.add(e.player);
    }
    lbPlayerSel.innerHTML = '<option value="all">Все игроки</option>';
    for (const p of Array.from(players).sort((a, b) => a.localeCompare(b))) {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = p === currentProfile ? `${p} (текущий)` : p;
      lbPlayerSel.appendChild(opt);
    }
    if ([...lbPlayerSel.options].some((o) => o.value === prevPl)) lbPlayerSel.value = prevPl;
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\x22/g, '&quot;')
      .replace(/\x27/g, '&#39;');
  }

  function renderLeaderboardTable() {
    if (!lbTableBody || !lbStatsEl) return;
    const gId = lbGameSel.value;
    const grp = lbGroupSel.value;
    const playerFilter = lbPlayerSel.value;
    const onlyBeaten = lbOnlyBeatenChk.checked;

    const rows = [];
    const seenKeys = new Set();

    if (!onlyBeaten && gId !== 'all' && gId !== 'custom') {
      for (const lv of buildExpectedLevelsForGame(gId)) {
        if (grp !== 'all' && lv.groupKey !== grp) continue;
        seenKeys.add(lv.levelKey);
        const stored = recordsDB[lv.levelKey];
        rows.push({ meta: lv, entries: stored ? stored.entries : [] });
      }
    }

    for (const [k, rec] of Object.entries(recordsDB)) {
      if (seenKeys.has(k)) continue;
      const isCust = !!rec.meta.custom || k.startsWith('custom:');
      if (gId === 'custom' && !isCust) continue;
      if (gId !== 'all' && gId !== 'custom' && (isCust || rec.meta.gameId !== gId)) continue;
      if (grp !== 'all' && rec.meta.groupKey !== grp) continue;
      rows.push({ meta: Object.assign({ levelKey: k }, rec.meta), entries: rec.entries || [] });
    }

    const filtered = rows.filter((r) => {
      if (onlyBeaten && r.entries.length === 0) return false;
      if (playerFilter !== 'all') {
        return r.entries.some((e) => e.player.toLowerCase() === playerFilter.toLowerCase());
      }
      return true;
    });

    const gameOrder = (id) => {
      if (id === 'b1') return 1;
      if (id === 'b2') return 2;
      if (id === 'b3') return 3;
      if (id === 'b4') return 4;
      if (id === 'b5') return 5;
      const m = String(id || '').match(/^b5_dlc(\d+)$/);
      return m ? 10 + parseInt(m[1], 10) : 99;
    };
    filtered.sort((a, b) => {
      const go = gameOrder(a.meta.gameId) - gameOrder(b.meta.gameId);
      if (go !== 0) return go;
      const gk = String(a.meta.groupKey || '').localeCompare(String(b.meta.groupKey || ''), undefined, { numeric: true });
      if (gk !== 0) return gk;
      return (a.meta.levelNum || 0) - (b.meta.levelNum || 0);
    });

    const totalBeatenAll = Object.values(recordsDB).filter((r) => r.entries && r.entries.length > 0).length;
    let currentProfileFirsts = 0;
    const allPlayers = new Set();
    for (const r of Object.values(recordsDB)) {
      if (r.entries && r.entries.length > 0) {
        if (r.entries[0].player.toLowerCase() === currentProfile.toLowerCase()) currentProfileFirsts++;
        for (const e of r.entries) allPlayers.add(e.player);
      }
    }
    lbStatsEl.innerHTML = `
      <span>👤 Профиль: <strong>${escapeHtml(currentProfile)}</strong></span>
      <span>🏁 Пройдено уровней: <strong>${totalBeatenAll}</strong></span>
      <span>🏆 1-х мест у вас: <strong>${currentProfileFirsts}</strong></span>
      <span>👥 Игроков: <strong>${allPlayers.size}</strong></span>
    `;

    lbTableBody.innerHTML = '';
    if (filtered.length === 0) {
      lbTableBody.innerHTML = `<tr><td colspan="6" class="lb-empty">Записей пока нет. Пройдите любой уровень в любой части Bobby Carrot — рекорд сохранится сюда автоматически под именем «${escapeHtml(currentProfile)}»!</td></tr>`;
      return;
    }

    for (const row of filtered) {
      const entries = playerFilter === 'all'
        ? row.entries
        : row.entries.filter((e) => e.player.toLowerCase() === playerFilter.toLowerCase());
      const top = entries[0] || null;
      const tr = document.createElement('tr');
      if (top && top.player.toLowerCase() === currentProfile.toLowerCase()) tr.className = 'lb-mine';
      if (!top) tr.className = 'lb-unbeaten';

      const extraHtml = entries.length > 1
        ? `<div class="lb-sub-ranks">${entries.slice(1, 4).map((e, idx) => `#${idx + 2} ${escapeHtml(e.player)} (${formatTimeMs(e.timeMs)})`).join(' · ')}</div>`
        : '';

      const coinsStr = top && top.coins != null
        ? (top.coinsTotal != null ? `${top.coins}/${top.coinsTotal}` : String(top.coins))
        : '—';
      const dateStr = top && top.updatedAt
        ? new Date(top.updatedAt).toLocaleDateString('ru-RU')
        : '—';

      tr.innerHTML = `
        <td><span class="lb-game-tag">${escapeHtml(row.meta.custom ? 'JSON' : gameShortTitle(row.meta.gameId))}</span></td>
        <td>
          <strong>${escapeHtml(row.meta.levelLabel)}</strong>
          ${extraHtml}
        </td>
        <td>${top ? `<span class="lb-player">${top === row.entries[0] ? '🥇 ' : ''}${escapeHtml(top.player)}</span>` : '<span class="muted">—</span>'}</td>
        <td class="mono">${top ? formatTimeMs(top.timeMs) : '—'}</td>
        <td class="mono">${top && top.steps != null ? top.steps : '—'}</td>
        <td class="mono">${coinsStr} <span class="lb-date">${dateStr !== '—' ? '· ' + dateStr : ''}</span></td>
      `;
      lbTableBody.appendChild(tr);
    }
  }

  function openLeaderboardModal() {
    if (!lbModalEl) return;
    refreshLeaderboardFilters();
    renderLeaderboardTable();
    lbModalEl.hidden = false;
  }

  function closeLeaderboardModal() {
    if (lbModalEl) lbModalEl.hidden = true;
  }

  function mountUI() {
    if (uiMounted) { syncVisibility(); return; }
    const topNav = document.querySelector('.top-nav');
    if (!topNav) return;
    uiMounted = true;

    profileBoxEl = document.createElement('div');
    profileBoxEl.id = 'hub-profile-box';
    profileBoxEl.className = 'profile-pill';
    profileBoxEl.title = 'Имя профиля (автоматически подставляется во все рекорды без ввода в игре)';
    profileBoxEl.innerHTML = `
      <span class="profile-ico">👤</span>
      <input id="hub-profile-input" type="text" maxlength="16" placeholder="Имя игрока" list="hub-profile-list" autocomplete="off">
      <datalist id="hub-profile-list"></datalist>
    `;
    profileInputEl = profileBoxEl.querySelector('#hub-profile-input');
    profileDatalistEl = profileBoxEl.querySelector('#hub-profile-list');
    profileInputEl.value = currentProfile;
    refreshProfileDatalist();

    profileInputEl.addEventListener('change', () => {
      saveProfile(profileInputEl.value);
      profileInputEl.value = currentProfile;
    });
    profileInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        saveProfile(profileInputEl.value);
        profileInputEl.value = currentProfile;
        profileInputEl.blur();
      }
    });

    btnOpenLbEl = document.createElement('button');
    btnOpenLbEl.id = 'btn-open-leaderboards';
    btnOpenLbEl.className = 'nav-btn';
    btnOpenLbEl.textContent = '🏆 Рекорды';
    btnOpenLbEl.addEventListener('click', openLeaderboardModal);

    const modsBtn = document.getElementById('btn-open-mods');
    topNav.insertBefore(profileBoxEl, modsBtn || null);
    topNav.insertBefore(btnOpenLbEl, modsBtn || null);

    lbModalEl = document.createElement('div');
    lbModalEl.id = 'lb-modal';
    lbModalEl.className = 'modal-backdrop';
    lbModalEl.hidden = true;
    lbModalEl.innerHTML = `
      <div class="modal-box lb-modal-box">
        <div class="modal-head">
          <h2>🏆 Общая таблица рекордов (все части и уровни)</h2>
          <button id="btn-lb-close" class="btn tiny">✕</button>
        </div>
        <div id="lb-stats" class="lb-stats"></div>
        <div class="lb-filters">
          <select id="lb-game-sel" class="ctrl-sel"></select>
          <select id="lb-group-sel" class="ctrl-sel"></select>
          <select id="lb-player-sel" class="ctrl-sel"></select>
          <label class="lb-chk"><input id="lb-only-beaten" type="checkbox" checked> Только с рекордами</label>
          <div class="lb-io-btns">
            <button id="btn-lb-export" class="btn tiny" title="Экспорт таблицы в JSON">⬇ Экспорт</button>
            <label class="btn tiny" title="Импорт таблицы из JSON">⬆ Импорт<input id="lb-import-input" type="file" accept=".json" hidden></label>
            <button id="btn-lb-clear" class="btn tiny danger" title="Очистить таблицу рекордов">🗑</button>
          </div>
        </div>
        <div class="lb-table-wrap">
          <table class="lb-table">
            <thead>
              <tr>
                <th>Игра</th>
                <th>Уровень</th>
                <th>Игрок</th>
                <th>Время</th>
                <th>Шаги</th>
                <th>Монеты / Дата</th>
              </tr>
            </thead>
            <tbody id="lb-tbody"></tbody>
          </table>
        </div>
      </div>
    `;
    document.body.appendChild(lbModalEl);

    lbGameSel = lbModalEl.querySelector('#lb-game-sel');
    lbGroupSel = lbModalEl.querySelector('#lb-group-sel');
    lbPlayerSel = lbModalEl.querySelector('#lb-player-sel');
    lbOnlyBeatenChk = lbModalEl.querySelector('#lb-only-beaten');
    lbStatsEl = lbModalEl.querySelector('#lb-stats');
    lbTableBody = lbModalEl.querySelector('#lb-tbody');

    for (const g of getCatalogGames()) {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = g.label;
      lbGameSel.appendChild(opt);
    }

    lbGameSel.addEventListener('change', () => {
      refreshLeaderboardFilters();
      renderLeaderboardTable();
    });
    lbGroupSel.addEventListener('change', renderLeaderboardTable);
    lbPlayerSel.addEventListener('change', renderLeaderboardTable);
    lbOnlyBeatenChk.addEventListener('change', renderLeaderboardTable);

    lbModalEl.querySelector('#btn-lb-close').addEventListener('click', closeLeaderboardModal);
    lbModalEl.addEventListener('click', (e) => { if (e.target === lbModalEl) closeLeaderboardModal(); });

    lbModalEl.querySelector('#btn-lb-export').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ format: 'bobby-leaderboards-v1', profile: currentProfile, records: recordsDB }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bobby-carrot-leaderboards.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    lbModalEl.querySelector('#lb-import-input').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const src = parsed.records || parsed;
        if (!src || typeof src !== 'object') throw new Error('Неверный формат файла');
        let added = 0;
        for (const [k, bucket] of Object.entries(src)) {
          if (!bucket || !Array.isArray(bucket.entries)) continue;
          for (const ent of bucket.entries) {
            recordLevelResult(Object.assign({}, bucket.meta, ent, { levelKey: k }), true);
            added++;
          }
        }
        refreshLeaderboardFilters();
        renderLeaderboardTable();
        alert(`Импортировано записей: ${added}`);
      } catch (err) {
        alert('Ошибка импорта: ' + err.message);
      }
      e.target.value = '';
    });

    lbModalEl.querySelector('#btn-lb-clear').addEventListener('click', () => {
      if (!confirm('Очистить всю общую таблицу рекордов?')) return;
      recordsDB = {};
      saveRecords();
      refreshLeaderboardFilters();
      renderLeaderboardTable();
    });

    mountLevelSelectModal();

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && lbModalEl && !lbModalEl.hidden) {
        e.stopImmediatePropagation();
        closeLeaderboardModal();
        return;
      }
      if (lsModalEl && !lsModalEl.hidden && !(window.BobbyApp && window.BobbyApp.isJarModalOpen())) {
        if (e.code === 'Escape') {
          e.stopImmediatePropagation();
          closeLevelSelectModal();
          return;
        }
        if (isBc5Family(lsSelectedGameId)) {
          if (e.code === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); stepBc5Dlc(1); return; }
          if (e.code === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); stepBc5Dlc(-1); return; }
        }
      }
    }, true);

    syncVisibility();
  }

  // =========================================================================
  // LEVEL SELECTOR, HUB PROGRESS BARS, COIN SPRITES, PREVIEWS & REPLAYS
  // (All live strictly inside this mod — disabled mod = pure vanilla Hub!)
  // =========================================================================
  let lsModalEl = null;
  let lsCardCol = null;
  let lsTitle = null;
  let lsProgressBadge = null;
  let btnLsExportPreviews = null;
  let lsBody = null;
  let lsSelectedGameId = 'b1';

  const coinIconCache = new Map();
  const parsedLevelMetaCache = new Map();

  function invalidateGameCaches(gameId) {
    coinIconCache.delete(gameId);
    parsedLevelMetaCache.delete(gameId);
    if (window.BobbyPreviews) window.BobbyPreviews.clearGameMemoryCache(gameId);
  }

  function getCoinIconDataUrl(gameId) {
    if (coinIconCache.has(gameId)) return coinIconCache.get(gameId);
    const pack = window.BobbyVault.getPack(gameId);
    if (!pack) return null;
    const isB4 = (gameId === 'b4');
    const isB5 = (gameId === 'b5' || String(gameId).startsWith('b5_dlc'));
    if (!isB4 && !isB5) return null;

    const tsImg = window.BobbyVault.getImageWithMods(pack, 'ts.png') || pack.tilesetImg;
    if (!tsImg) return null;

    const sz = isB4 ? 24 : 32;
    const sx = isB4 ? (5 * 24) : (8 * 32);
    const sy = isB4 ? (12 * 24) : (15 * 32);
    if ((tsImg.naturalWidth || tsImg.width) < sx + sz || (tsImg.naturalHeight || tsImg.height) < sy + sz) return null;

    try {
      const c = document.createElement('canvas');
      c.width = sz; c.height = sz;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(tsImg, sx, sy, sz, sz, 0, 0, sz, sz);
      const url = c.toDataURL('image/png');
      coinIconCache.set(gameId, url);
      return url;
    } catch (e) { return null; }
  }

  function getCachedBc4EpisodeCoins(gameId, pack) {
    if (parsedLevelMetaCache.has(gameId)) return parsedLevelMetaCache.get(gameId);
    const map = {};
    for (let ep = 0; ep <= 6; ep++) {
      const fname = `0${ep}.dat`;
      const data = window.BobbyVault.getFileWithMods(pack, fname);
      if (!data) continue;
      const levels = window.BobbyVault.parseBc4DatFile(data);
      for (let i = 0; i < levels.length; i++) {
        const lv = levels[i];
        const coords = new Set();
        if (lv.tiles) {
          for (let y = 0; y < lv.tiles.length; y++) {
            const row = lv.tiles[y];
            for (let x = 0; x < row.length; x++) if (row[x] === 101) coords.add(`${x},${y}`);
          }
        }
        for (const [k, ot] of Object.entries(lv.overlays || {})) {
          if (ot === 2) {
            const [oy, ox] = k.split(',').map(Number);
            coords.add(`${ox},${oy}`);
          }
        }
        map[`${ep}-${i + 1}`] = coords.size;
      }
    }
    parsedLevelMetaCache.set(gameId, map);
    return map;
  }

  function getGameLevelGroups(gameId) {
    const pack = window.BobbyVault.getPack(gameId);
    if (!pack) return [];

    if (gameId === 'b1') {
      return [
        {
          title: 'Сбор моркови (1–30)',
          levels: Array.from({ length: 30 }, (_, i) => ({
            key: `b1:normal:${i + 1}`, num: i + 1, label: String(i + 1).padStart(2, '0'),
            spec: { mode: 'normal', level: i + 1 }
          }))
        },
        {
          title: 'Пасхальные яйца (1–20)',
          levels: Array.from({ length: 20 }, (_, i) => ({
            key: `b1:egg:${i + 1}`, num: i + 1, label: String(i + 1).padStart(2, '0'),
            spec: { mode: 'egg', level: i + 1 }
          }))
        }
      ];
    }

    if (gameId === 'b2') {
      return [{
        title: 'Зимняя страна (1–30)',
        levels: Array.from({ length: 30 }, (_, i) => ({
          key: `b2:winter:${i + 1}`, num: i + 1, label: String(i + 1).padStart(2, '0'),
          spec: { level: i + 1 }
        }))
      }];
    }

    if (gameId === 'b3') {
      const epCounts = [10, 10, 10, 10, 10, 10, 5];
      const groups = epCounts.map((cnt, ep) => ({
        title: `Эпизод ${ep + 1} (1–${cnt})`,
        levels: Array.from({ length: cnt }, (_, i) => ({
          key: `b3:ep${ep + 1}:${i + 1}`, num: i + 1, label: String(i + 1).padStart(2, '0'),
          spec: { episodeIdx: ep, level: i + 1 }
        }))
      }));
      groups.push({
        title: 'Секретный уровень',
        levels: [{ key: 'b3:bonus:1', num: 1, label: '★', sub: 'Бонус', bonus: true, spec: { episodeIdx: -1, level: 1 } }]
      });
      return groups;
    }

    if (gameId === 'b4') {
      const epDefs = [
        { idx: 0, title: 'Эпизод 1', count: 10 },
        { idx: 1, title: 'Эпизод 2', count: 10 },
        { idx: 2, title: 'Эпизод 3', count: 10 },
        { idx: 3, title: 'Эпизод 4', count: 10 },
        { idx: 4, title: 'Эпизод 5', count: 10 },
        { idx: 5, title: 'Бонус 1', count: 5, bonus: true },
        { idx: 6, title: 'Бонус 2', count: 5, bonus: true }
      ];
      const coinTotals = getCachedBc4EpisodeCoins(gameId, pack);
      const coinState = window.BobbyProgress ? window.BobbyProgress.getCoinState(gameId) : { collectedMap: {} };
      return epDefs.map((ed) => ({
        title: `${ed.title} (1–${ed.count})`,
        levels: Array.from({ length: ed.count }, (_, i) => {
          const lvNum = i + 1;
          const ck = `${ed.idx}-${lvNum}`;
          const coinsTotal = coinTotals[ck] || 0;
          const gotArr = coinState.collectedMap[ck];
          const coinsGot = Math.min(coinsTotal, Array.isArray(gotArr) ? gotArr.length : 0);
          return {
            key: `b4:ep${ed.idx + 1}:${lvNum}`, num: lvNum, label: String(lvNum).padStart(2, '0'),
            bonus: !!ed.bonus, coinsTotal, coinsGot,
            spec: { epIdx: ed.idx, level: lvNum }
          };
        })
      }));
    }

    if (gameId === 'b5' || String(gameId).startsWith('b5_dlc')) {
      const m = String(gameId).match(/^b5_dlc(\d+)$/);
      const dlcOrd = m ? parseInt(m[1], 10) : 0;
      const coinState = window.BobbyProgress ? window.BobbyProgress.getCoinState(gameId) : { collectedMap: {} };
      let cachedEps = parsedLevelMetaCache.get(gameId);
      if (!cachedEps) {
        cachedEps = [];
        for (let ep = 1; ep <= 9; ep++) {
          const fname = `0${ep}.dat`;
          const data = window.BobbyVault.getFileWithMods(pack, fname);
          if (!data) continue;
          const parsed = window.BobbyVault.parseBc5DatFile(data);
          if (!parsed || !parsed.levels || !parsed.levels.length) continue;
          const dispEp = dlcOrd > 0 ? (dlcOrd * 4 + ep) : ep;
          const hdrName = parsed.header && parsed.header.langs && (parsed.header.langs[1] || parsed.header.langs[0]);
          const epTitle = hdrName && hdrName.name ? `Эпизод ${dispEp} · ${hdrName.name}` : `Эпизод ${dispEp}`;
          const levelCoins = parsed.levels.map((lv) => {
            let cnt = 0;
            for (const b of Object.values(lv.overlays || {})) if (b === -8) cnt++;
            return cnt;
          });
          cachedEps.push({ ep, epTitle, levelCoins });
        }
        parsedLevelMetaCache.set(gameId, cachedEps);
      }
      return cachedEps.map((entry) => ({
        title: entry.epTitle,
        levels: entry.levelCoins.map((coinsTotal, i) => {
          const lvNum = i + 1;
          const isBonus = lvNum >= 11;
          const ck = `${entry.ep}-${lvNum}`;
          const gotArr = coinState.collectedMap[ck];
          const coinsGot = Math.min(coinsTotal, Array.isArray(gotArr) ? gotArr.length : 0);
          return {
            key: `${gameId}:ep${entry.ep}:${lvNum}`, num: lvNum,
            label: isBonus ? `★${lvNum - 10}` : String(lvNum).padStart(2, '0'),
            sub: isBonus ? 'Бонус' : '', bonus: isBonus, coinsTotal, coinsGot,
            spec: { epNum: entry.ep, level: lvNum }
          };
        })
      }));
    }
    return [];
  }

  function countGameProgress(gameId, completedSet) {
    const groups = getGameLevelGroups(gameId);
    let total = 0, done = 0;
    for (const grp of groups) {
      for (const lv of grp.levels) {
        total++;
        if (completedSet.has(lv.key)) done++;
      }
    }
    return { done, total };
  }

  function isLevelUnlocked(gameId, grpIdx, lvIdx, groups, completedSet) {
    const grp = groups[grpIdx];
    const lv = grp && grp.levels[lvIdx];
    if (!lv) return false;
    if (completedSet.has(lv.key)) return true;

    if (gameId === 'b1' || gameId === 'b2') {
      if (lvIdx === 0) return true;
      return completedSet.has(grp.levels[lvIdx - 1].key);
    }
    if (gameId === 'b3') {
      if (grpIdx === 0 && lvIdx === 0) return true;
      if (lvIdx > 0) return completedSet.has(grp.levels[lvIdx - 1].key);
      try {
        const raw = JSON.parse(localStorage.getItem('bobby3_rms_data') || 'null');
        if (raw && Array.isArray(raw.epUnlocked) && grpIdx < 7 && raw.epUnlocked[grpIdx]) return true;
      } catch (e) {}
      const prevGrp = groups[grpIdx - 1];
      return !!(prevGrp && prevGrp.levels.length && completedSet.has(prevGrp.levels[prevGrp.levels.length - 1].key));
    }
    if (gameId === 'b4') {
      if (grpIdx === 0 && lvIdx === 0) return true;
      if (lvIdx > 0) return completedSet.has(grp.levels[lvIdx - 1].key);
      try {
        const raw = JSON.parse(localStorage.getItem('bobby4_rms_data') || 'null');
        if (raw && Array.isArray(raw.epLevel) && raw.epLevel[grpIdx] >= 0) return true;
      } catch (e) {}
      const prevGrp = groups[grpIdx - 1];
      return !!(prevGrp && prevGrp.levels.length && completedSet.has(prevGrp.levels[prevGrp.levels.length - 1].key));
    }
    if (gameId === 'b5' || String(gameId).startsWith('b5_dlc')) {
      if (lv.num === 1) return true;
      if (lv.num === 11) {
        const lv3 = grp.levels.find((it) => it.num === 3);
        return lv3 ? completedSet.has(lv3.key) : false;
      }
      if (lv.num === 12) {
        const lv6 = grp.levels.find((it) => it.num === 6);
        return lv6 ? completedSet.has(lv6.key) : false;
      }
      const prevMain = grp.levels.find((it) => it.num === lv.num - 1);
      return prevMain ? completedSet.has(prevMain.key) : false;
    }
    return lvIdx === 0 || completedSet.has(grp.levels[lvIdx - 1].key);
  }

  function getBc5Chain() {
    const base = window.BobbyRegistry.getById('b5');
    const dlcs = window.BobbyRegistry.getDlcsFor('b5');
    return [base, ...dlcs].filter(Boolean);
  }

  function isBc5Family(gameId) {
    return gameId === 'b5' || String(gameId).startsWith('b5_dlc');
  }

  function stepBc5Dlc(delta) {
    if (!isBc5Family(lsSelectedGameId)) return;
    const chain = getBc5Chain();
    const curIdx = Math.max(0, chain.findIndex((g) => g.id === lsSelectedGameId));
    const nextIdx = (curIdx + delta + chain.length) % chain.length;
    lsSelectedGameId = chain[nextIdx].id;
    renderLevelSelectModal();
  }

  function confirmAndResetGameProgress(gameDef) {
    if (!gameDef) return false;
    const pack = window.BobbyVault.getPack(gameDef.id);
    const title = (gameDef.isDlc && pack && pack.keyInfo && pack.keyInfo.midletName)
      ? pack.keyInfo.midletName
      : gameDef.title;
    const ok = confirm(
      `Сбросить весь прогресс для «${title}»?\n\n` +
      `Будут удалены: сохранения, монеты, звёзды, покупки в магазине, отметки пройденных уровней, записи повторов и рекорды этой игры.\n` +
      `Лицензионный .jar-ключ и настройки звука сохранятся.`
    );
    if (!ok) return false;
    if (window.BobbyProgress) window.BobbyProgress.resetGameProgress(gameDef.id);
    if (window.BobbyApp) {
      window.BobbyApp.renderHubCards();
      if (window.BobbyApp.isDlcModalOpen()) window.BobbyApp.renderDlcModal(window.BobbyRegistry.getById('b5'));
    }
    if (lsModalEl && !lsModalEl.hidden) renderLevelSelectModal();
    return true;
  }

  function openLevelSelectModal(gameId) {
    if (!window.BobbyMods.isEnabled(MOD_ID) || !lsModalEl) return;
    if (gameId === 'b5' && !window.BobbyVault.hasPack('b5')) {
      const firstDlc = window.BobbyRegistry.getDlcsFor('b5').find((d) => window.BobbyVault.hasPack(d.id));
      lsSelectedGameId = firstDlc ? firstDlc.id : 'b5';
    } else {
      lsSelectedGameId = gameId || 'b1';
    }
    renderLevelSelectModal();
    lsModalEl.hidden = false;
  }

  function closeLevelSelectModal() {
    if (lsModalEl) lsModalEl.hidden = true;
  }

  function renderLevelSelectModal() {
    if (!lsModalEl || !lsCardCol || !lsBody) return;
    const activeDef = window.BobbyRegistry.getById(lsSelectedGameId) || window.BobbyRegistry.getById('b1');
    const pack = window.BobbyVault.getPack(activeDef.id);
    const completedSet = window.BobbyProgress ? window.BobbyProgress.getCompletedSet() : new Set();
    const isB5 = isBc5Family(activeDef.id);

    lsCardCol.style.setProperty('--card-accent', activeDef.accent);
    lsCardCol.style.setProperty('--card-dark', activeDef.accentDark);
    lsCardCol.innerHTML = '';

    const poster = document.createElement('div');
    poster.className = 'ls-poster';
    if (window.BobbyApp && window.BobbyApp.attachCoverImage) {
      window.BobbyApp.attachCoverImage(
        poster, activeDef,
        `<div class="cover-fallback"><div class="cf-num">${activeDef.isDlc ? 'D' + activeDef.order : '0' + activeDef.order}</div><div class="cf-title">${escapeHtml(activeDef.title)}</div><div class="cf-path">${escapeHtml(activeDef.logo)}</div></div>`
      );
    }

    const prog = pack ? countGameProgress(activeDef.id, completedSet) : { done: 0, total: 0 };
    const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
    const realTitle = (activeDef.isDlc && pack && pack.keyInfo && pack.keyInfo.midletName)
      ? pack.keyInfo.midletName
      : activeDef.title;

    const groups = pack ? getGameLevelGroups(activeDef.id) : [];
    const coinIconUrl = pack ? getCoinIconDataUrl(activeDef.id) : null;
    const coinState = (pack && window.BobbyProgress) ? window.BobbyProgress.getCoinState(activeDef.id) : { wallet: 0 };
    let totalMapCoins = 0, gotMapCoins = 0;
    for (const grp of groups) {
      for (const lv of grp.levels) {
        totalMapCoins += (lv.coinsTotal || 0);
        gotMapCoins += (lv.coinsGot || 0);
      }
    }
    const hasCoinsGame = (activeDef.id === 'b4' || isB5);
    const coinIcoHtml = coinIconUrl ? `<img class="ls-coin-ico-lg" src="${coinIconUrl}" alt="Монета">` : '🪙';
    const coinRowHtml = (pack && hasCoinsGame)
      ? `<div class="ls-coin-summary">
           <span class="ls-coin-wallet">${coinIcoHtml} Кошелёк: <strong>${coinState.wallet}</strong></span>
           <span class="ls-coin-found">На картах: <strong>${gotMapCoins}/${totalMapCoins}</strong></span>
         </div>`
      : '';

    const infoBlock = document.createElement('div');
    infoBlock.innerHTML = `
      <div class="ls-card-title">${escapeHtml(realTitle)}</div>
      <div class="ls-card-sub">${escapeHtml(activeDef.subtitle)} · ${escapeHtml(activeDef.year)}</div>
      <div class="card-progress-line" style="margin-top:0.5rem;">
        <span>${pack ? 'Пройдено уровней' : 'Ключ .jar не загружен'}</span>
        <span>${pack ? `${prog.done} / ${prog.total} (${pct}%)` : '🔒'}</span>
      </div>
      <div class="card-progress-bar"><div class="card-progress-fill" style="width:${pct}%"></div></div>
      ${coinRowHtml}
    `;

    const actions = document.createElement('div');
    actions.className = 'ls-card-actions';

    if (isB5) {
      const chain = getBc5Chain();
      const idx = Math.max(0, chain.findIndex((g) => g.id === activeDef.id));
      const curName = activeDef.isDlc ? `DLC #${activeDef.order}` : 'База (Ч.5)';

      const dlcPicker = document.createElement('div');
      dlcPicker.className = 'ls-dlc-picker';

      const head = document.createElement('div');
      head.className = 'ls-dlc-picker-head';

      const btnPrev = document.createElement('button');
      btnPrev.type = 'button';
      btnPrev.className = 'ls-dlc-step-btn';
      btnPrev.textContent = '◀';
      btnPrev.title = 'Предыдущий набор (←)';
      btnPrev.addEventListener('click', () => stepBc5Dlc(-1));

      const curLbl = document.createElement('div');
      curLbl.className = 'ls-dlc-picker-cur';
      curLbl.innerHTML = `<strong>${escapeHtml(curName)}</strong><span>${idx + 1}/${chain.length}</span>`;

      const btnNext = document.createElement('button');
      btnNext.type = 'button';
      btnNext.className = 'ls-dlc-step-btn';
      btnNext.textContent = '▶';
      btnNext.title = 'Следующий набор (→)';
      btnNext.addEventListener('click', () => stepBc5Dlc(1));

      head.append(btnPrev, curLbl, btnNext);

      const pills = document.createElement('div');
      pills.className = 'ls-dlc-pills';

      for (const item of chain) {
        const itemPack = window.BobbyVault.getPack(item.id);
        const isCurrent = item.id === activeDef.id;
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'ls-dlc-pill'
          + (isCurrent ? ' active' : '')
          + (itemPack ? ' loaded' : ' missing');
        pill.textContent = item.isDlc ? `D${item.order}` : 'Ч.5';

        const itemName = (item.isDlc && itemPack && itemPack.keyInfo && itemPack.keyInfo.midletName)
          ? itemPack.keyInfo.midletName
          : item.title;
        if (itemPack) {
          const itemProg = countGameProgress(item.id, completedSet);
          if (itemProg.total > 0 && itemProg.done >= itemProg.total) pill.classList.add('completed');
          pill.title = `${itemName} · Пройдено ${itemProg.done}/${itemProg.total}`;
        } else {
          pill.title = `${itemName} · Ключ .jar не загружен`;
        }

        pill.addEventListener('click', () => {
          if (lsSelectedGameId === item.id) return;
          lsSelectedGameId = item.id;
          renderLevelSelectModal();
        });
        pills.appendChild(pill);
      }

      dlcPicker.append(head, pills);
      actions.appendChild(dlcPicker);
    }

    if (pack && activeDef.engineReady) {
      const btnStart = document.createElement('button');
      btnStart.className = 'btn primary launch-main';
      btnStart.textContent = '▶ Запустить игру';
      btnStart.addEventListener('click', () => {
        closeLevelSelectModal();
        if (window.BobbyApp) window.BobbyApp.launchGame(activeDef, null, null, null);
      });
      actions.appendChild(btnStart);
    } else {
      const btnLoad = document.createElement('button');
      btnLoad.className = 'btn primary launch-main';
      btnLoad.textContent = '🔑 Загрузить .jar';
      btnLoad.addEventListener('click', () => { if (window.BobbyApp) window.BobbyApp.openJarModal(activeDef, null); });
      actions.appendChild(btnLoad);
    }

    const subBtns = document.createElement('div');
    subBtns.className = 'ls-card-sub-btns';
    if (pack) {
      const btnKey = document.createElement('button');
      btnKey.className = 'btn small';
      btnKey.textContent = '🔑 Ключ .jar';
      btnKey.title = pack.filename;
      btnKey.addEventListener('click', () => { if (window.BobbyApp) window.BobbyApp.openJarModal(activeDef, null); });
      subBtns.appendChild(btnKey);
    }
    if (isB5) {
      const btnDlcMgr = document.createElement('button');
      btnDlcMgr.className = 'btn small';
      btnDlcMgr.textContent = '📦 Все 9 DLC';
      btnDlcMgr.title = 'Открыть пакетный менеджер всех 9 DLC';
      btnDlcMgr.addEventListener('click', () => {
        closeLevelSelectModal();
        if (window.BobbyApp) window.BobbyApp.openDlcModal(window.BobbyRegistry.getById('b5'));
      });
      subBtns.appendChild(btnDlcMgr);
    }
    if (subBtns.children.length > 0) actions.appendChild(subBtns);

    if (pack) {
      const btnReset = document.createElement('button');
      btnReset.className = 'btn small danger reset-progress-btn';
      btnReset.textContent = '↺ Сбросить прогресс';
      btnReset.title = 'Удалить сохранения, монеты, покупки в магазине, повторы и отметки пройденных уровней этой игры';
      btnReset.addEventListener('click', () => confirmAndResetGameProgress(activeDef));
      actions.appendChild(btnReset);
    }

    lsCardCol.append(poster, infoBlock, actions);

    lsTitle.textContent = '🗺 Выбор уровней';
    lsProgressBadge.textContent = pack ? `✓ ${prog.done} / ${prog.total}` : '🔒 Нет ключа';
    if (btnLsExportPreviews) btnLsExportPreviews.hidden = !pack;

    lsBody.innerHTML = '';
    if (!pack) {
      const lockBox = document.createElement('div');
      lockBox.className = 'ls-locked-box';
      lockBox.innerHTML = `
        <strong>🔒 ${escapeHtml(activeDef.title)} ещё не активирован</strong>
        <p>Загрузите оригинальный файл <code>.jar</code>, чтобы открыть список уровней и запустить игру.</p>
      `;
      const bUp = document.createElement('button');
      bUp.className = 'btn primary small';
      bUp.textContent = '🔑 Загрузить .jar';
      bUp.addEventListener('click', () => { if (window.BobbyApp) window.BobbyApp.openJarModal(activeDef, null); });
      lockBox.appendChild(bUp);
      lsBody.appendChild(lockBox);
      return;
    }

    for (let grpIdx = 0; grpIdx < groups.length; grpIdx++) {
      const grp = groups[grpIdx];
      const grpDone = grp.levels.filter((lv) => completedSet.has(lv.key)).length;
      const grpCoinsTotal = grp.levels.reduce((acc, lv) => acc + (lv.coinsTotal || 0), 0);
      const grpCoinsGot = grp.levels.reduce((acc, lv) => acc + (lv.coinsGot || 0), 0);
      const box = document.createElement('div');
      box.className = 'ls-group';

      const grpCoinHtml = grpCoinsTotal > 0
        ? `<span class="ls-grp-coins">${coinIconUrl ? `<img class="ls-coin-ico" src="${coinIconUrl}" alt="">` : '🪙'} ${grpCoinsGot}/${grpCoinsTotal}</span>`
        : '';

      const head = document.createElement('div');
      head.className = 'ls-group-head';
      head.innerHTML = `<h3>${escapeHtml(grp.title)}</h3><div class="ls-group-meta">${grpCoinHtml}<span>✓ ${grpDone} / ${grp.levels.length}</span></div>`;
      box.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'ls-card-grid';

      for (let lvIdx = 0; lvIdx < grp.levels.length; lvIdx++) {
        const lv = grp.levels[lvIdx];
        const isDone = completedSet.has(lv.key);
        const isUnlocked = isLevelUnlocked(activeDef.id, grpIdx, lvIdx, groups, completedSet);
        const hasCoins = (lv.coinsTotal || 0) > 0;
        const allCoinsGot = hasCoins && (lv.coinsGot || 0) >= lv.coinsTotal;
        const bestRec = isDone && window.BobbyProgress ? window.BobbyProgress.getBestRecord(lv.key) : null;
        const hasRep = isDone && window.BobbyReplays ? window.BobbyReplays.hasReplay(lv.key) : false;

        const card = document.createElement('div');
        card.className = 'ls-lvl-card'
          + (isDone ? ' done' : (isUnlocked ? ' available' : ' locked'))
          + (lv.bonus ? ' bonus' : '')
          + (isDone && hasCoins ? (allCoinsGot ? ' coins-done' : ' has-coins') : '');

        if (!isUnlocked) {
          card.title = `${activeDef.title} · ${grp.title} · Уровень ${lv.num} — Закрыт (пройдите предыдущий уровень)`;
          card.innerHTML = `
            <div class="ls-lvl-thumb ls-thumb-locked">
              <div class="ls-hidden-overlay">
                <span class="ls-lock-ico">🔒</span>
                <span class="ls-hidden-lbl">Закрыт</span>
              </div>
              <span class="ls-lvl-num-tag">${lv.label}${lv.sub ? ' ' + lv.sub : ''}</span>
            </div>
            <div class="ls-lvl-foot">
              <div class="ls-lvl-rec"><span class="ls-rec-none">🔒 Пройдите пред.</span></div>
            </div>
          `;
        } else if (!isDone) {
          const coinHint = hasCoins ? ` · Монеты на уровне: ${lv.coinsTotal}` : '';
          card.title = `${activeDef.title} · ${grp.title} · Уровень ${lv.num} (Доступен — превью откроется после прохождения)${coinHint}`;
          const coinPill = hasCoins
            ? `<span class="ls-coin-pill avail">${coinIconUrl ? `<img class="ls-coin-ico" src="${coinIconUrl}" alt="">` : '🪙'}<span>${lv.coinsGot}/${lv.coinsTotal}</span></span>`
            : '';
          card.innerHTML = `
            <div class="ls-lvl-thumb ls-thumb-hidden">
              <div class="ls-hidden-overlay">
                <span class="ls-mystery-ico">?</span>
                <span class="ls-hidden-lbl">Скрыто до прохождения</span>
              </div>
              <span class="ls-lvl-num-tag">${lv.label}${lv.sub ? ' ' + lv.sub : ''}</span>
              ${coinPill ? `<div class="ls-lvl-coin-pos">${coinPill}</div>` : ''}
            </div>
            <div class="ls-lvl-foot">
              <div class="ls-lvl-rec"><span class="ls-rec-play">▶ Запустить</span></div>
            </div>
          `;
          card.addEventListener('click', () => {
            closeLevelSelectModal();
            if (window.BobbyApp) window.BobbyApp.launchGame(activeDef, null, lv.spec, null);
          });
        } else {
          const coinTitleNote = hasCoins ? ` · Монеты: ${lv.coinsGot}/${lv.coinsTotal}` : '';
          card.title = `${activeDef.title} · ${grp.title} · Уровень ${lv.num} (Пройден ✓)${coinTitleNote}`;
          const coinPill = hasCoins
            ? `<span class="ls-coin-pill ${allCoinsGot ? 'collected' : 'avail'}">${coinIconUrl ? `<img class="ls-coin-ico" src="${coinIconUrl}" alt="">` : '🪙'}<span>${lv.coinsGot}/${lv.coinsTotal}</span></span>`
            : '';
          const recHtml = bestRec
            ? `<span class="ls-rec-time">🏆 ${bestRec.timeStr}</span>${bestRec.steps != null ? `<span class="ls-rec-steps">${bestRec.steps} ш.</span>` : ''}`
            : `<span class="ls-rec-none">✓ Пройден</span>`;

          card.innerHTML = `
            <div class="ls-lvl-thumb">
              <img class="ls-lvl-img" alt="Уровень ${lv.label}" loading="lazy">
              <span class="ls-lvl-num-tag">${lv.label}${lv.sub ? ' ' + lv.sub : ''}</span>
              <span class="ls-lvl-check">✓</span>
              ${coinPill ? `<div class="ls-lvl-coin-pos">${coinPill}</div>` : ''}
            </div>
            <div class="ls-lvl-foot">
              <div class="ls-lvl-rec">${recHtml}</div>
            </div>
          `;

          const imgEl = card.querySelector('.ls-lvl-img');
          if (window.BobbyPreviews && imgEl) {
            window.BobbyPreviews.getPreviewUrl(activeDef.id, lv.key, lv.spec).then((url) => {
              if (url) { imgEl.src = url; imgEl.classList.add('loaded'); }
            });
          }

          if (hasRep) {
            const foot = card.querySelector('.ls-lvl-foot');
            const repBtn = document.createElement('button');
            repBtn.className = 'btn tiny ls-replay-btn';
            repBtn.textContent = '🎬';
            repBtn.title = 'Смотреть запись прохождения этого уровня';
            repBtn.addEventListener('click', async (e) => {
              e.stopPropagation();
              const rep = await window.BobbyReplays.getReplay(lv.key);
              if (!rep) return;
              closeLevelSelectModal();
              if (window.BobbyApp) window.BobbyApp.launchReplay(activeDef, rep);
            });
            foot.appendChild(repBtn);
          }

          card.addEventListener('click', () => {
            closeLevelSelectModal();
            if (window.BobbyApp) window.BobbyApp.launchGame(activeDef, null, lv.spec, null);
          });
        }

        grid.appendChild(card);
      }

      box.appendChild(grid);
      lsBody.appendChild(box);
    }
  }

  function mountLevelSelectModal() {
    if (lsModalEl) return;
    lsModalEl = document.createElement('div');
    lsModalEl.id = 'level-select-modal';
    lsModalEl.className = 'modal-backdrop';
    lsModalEl.hidden = true;
    lsModalEl.innerHTML = `
      <div class="modal-box ls-modal-box">
        <div class="ls-split">
          <aside id="ls-card-col" class="ls-card-col"></aside>
          <section class="ls-levels-col">
            <div class="ls-right-head">
              <div class="ls-right-title">
                <h2 id="ls-title">🗺 Выбор уровней</h2>
                <span id="ls-progress-badge" class="ls-progress-badge"></span>
              </div>
              <button id="btn-ls-export-previews" class="btn small" title="Собрать и сохранить PNG-превью уровней этой игры в папку imgs/games/">💾 Превью → imgs/games</button>
              <button id="btn-ls-close" class="btn tiny">✕</button>
            </div>
            <div id="ls-body" class="ls-body"></div>
          </section>
        </div>
      </div>
    `;
    document.body.appendChild(lsModalEl);

    lsCardCol = lsModalEl.querySelector('#ls-card-col');
    lsTitle = lsModalEl.querySelector('#ls-title');
    lsProgressBadge = lsModalEl.querySelector('#ls-progress-badge');
    btnLsExportPreviews = lsModalEl.querySelector('#btn-ls-export-previews');
    lsBody = lsModalEl.querySelector('#ls-body');

    lsModalEl.querySelector('#btn-ls-close').addEventListener('click', closeLevelSelectModal);
    lsModalEl.addEventListener('click', (e) => { if (e.target === lsModalEl) closeLevelSelectModal(); });

    btnLsExportPreviews.addEventListener('click', async () => {
      const activeDef = window.BobbyRegistry.getById(lsSelectedGameId);
      if (!activeDef || !window.BobbyVault.hasPack(activeDef.id) || !window.BobbyPreviews) return;
      const groups = getGameLevelGroups(activeDef.id);
      const flat = [];
      for (const g of groups) for (const lv of g.levels) flat.push(lv);
      const origText = btnLsExportPreviews.textContent;
      btnLsExportPreviews.disabled = true;
      try {
        const res = await window.BobbyPreviews.exportGamePreviews(activeDef.id, flat, (cur, tot) => {
          btnLsExportPreviews.textContent = `⏳ ${cur}/${tot}...`;
        });
        if (res.mode === 'fs') {
          alert(`✓ Сохранено ${res.count} PNG-превью в папку ${res.folder}`);
        } else if (res.mode === 'zip') {
          alert(`✓ Собрано ${res.count} PNG-превью в архив ${res.zipName}.\nРаспакуйте его в папку bobby-carrot-web — файлы лягут ровно в ${res.folder}`);
        }
      } catch (err) {
        alert('Ошибка сборки превью: ' + (err && err.message ? err.message : String(err)));
      } finally {
        btnLsExportPreviews.disabled = false;
        btnLsExportPreviews.textContent = origText;
      }
    });
  }

  function syncVisibility() {
    const enabled = window.BobbyMods.isEnabled(MOD_ID);
    if (profileBoxEl) profileBoxEl.hidden = !enabled;
    if (btnOpenLbEl) btnOpenLbEl.hidden = !enabled;
    if (!enabled) {
      if (lbModalEl) lbModalEl.hidden = true;
      if (lsModalEl) lsModalEl.hidden = true;
      if (window.BobbyReplays && window.BobbyReplays.isPlaying()) window.BobbyReplays.stopPlayback();
    }
  }

  function clearGameRecords(gameId) {
    if (!gameId) return;
    const prefix = `${gameId}:`;
    let changed = false;
    for (const [k, rec] of Object.entries(recordsDB)) {
      if (k.startsWith(prefix) || (rec && rec.meta && !rec.meta.custom && rec.meta.gameId === gameId)) {
        delete recordsDB[k];
        changed = true;
      }
    }
    if (changed) {
      saveRecords();
      if (lbModalEl && !lbModalEl.hidden) {
        refreshLeaderboardFilters();
        renderLeaderboardTable();
      }
    }
  }

  function isAnyModalOpen() {
    return !!((lbModalEl && !lbModalEl.hidden) || (lsModalEl && !lsModalEl.hidden));
  }

  function onJarUploaded(gameId) {
    invalidateGameCaches(gameId);
    if (lsModalEl && !lsModalEl.hidden) {
      lsSelectedGameId = gameId;
      renderLevelSelectModal();
      return true;
    }
    return false;
  }

  window.BobbyProfileMod = {
    getProfileName: () => currentProfile,
    setProfileName: (n) => { saveProfile(n); if (profileInputEl) profileInputEl.value = currentProfile; },
    openLeaderboards: openLeaderboardModal,
    openLevelSelectModal,
    closeLevelSelectModal,
    confirmAndResetGameProgress,
    invalidateGameCaches,
    onJarUploaded,
    isAnyModalOpen,
    clearGameRecords,
    syncVisibility
  };

  loadStorage();
  importLegacyRecordsOnce();

  BobbyMods.register({
    id: MOD_ID,
    name: 'Профиль игрока, Выбор уровней и Рекорды',
    version: '2.0',
    author: 'Bobby Collection',
    description: 'Добавляет профиль игрока, окно выбора уровней с PNG-превью (imgs/games/), замками прогрессии, отметками монет, сбросом прогресса и записью/просмотром повторов 🎬, общую таблицу рекордов и убирает старый ввод имени и пункты рекордов из оригинальных игр. Без этого мода игры запускаются напрямую в ванильном режиме.',
    targets: ['*'],
    hooks: {
      onInit(game) {
        if ('playerName' in game) {
          game.playerName = currentProfile.slice(0, 6).padEnd(6, ' ');
        }
      },

      onAutoPlayerName() {
        return currentProfile;
      },

      onFilterMainMenu(game, items) {
        if (!Array.isArray(items)) return items;
        const id = String(game.gameId || '');
        if (id === 'b1' || id === 'b2') {
          return items.filter((it) => it !== 'Top 10 Highscore' && it !== 'Top level times');
        }
        if (id === 'b3') {
          const bestTimesLabel = typeof game.str === 'function' ? game.str(36) : 'Best Times';
          return items.filter((it) => it !== bestTimesLabel && it !== 'Best Times' && it !== 'Рекорды');
        }
        return items;
      },

      onLevelCleared(game, rec) {
        recordLevelResult(rec, false);
      },

      onRenderHubCard(ctx) {
        if (!ctx || !ctx.gameDef || !ctx.pack || !ctx.progSlot) return;
        const completedSet = window.BobbyProgress ? window.BobbyProgress.getCompletedSet() : new Set();
        const prog = countGameProgress(ctx.gameDef.id, completedSet);
        if (prog.total <= 0) return;
        const pct = Math.round((prog.done / prog.total) * 100);
        ctx.progSlot.innerHTML = `
          <div class="card-progress-line"><span>Пройдено уровней</span><span>${prog.done} / ${prog.total} (${pct}%)</span></div>
          <div class="card-progress-bar"><div class="card-progress-fill" style="width:${pct}%"></div></div>
        `;
        if (ctx.vanillaKeyBtn) ctx.vanillaKeyBtn.remove();
        if (ctx.card) ctx.card.title = `Нажмите, чтобы открыть карточку ${ctx.gameDef.title} и выбор уровней`;
      },

      onHubCardClick(ctx) {
        if (!ctx || !ctx.gameDef) return false;
        const { gameDef, pack, dlcList, loadedDlcs } = ctx;
        if (pack || (dlcList && dlcList.length > 0 && loadedDlcs > 0)) {
          openLevelSelectModal(gameDef.id);
          return true;
        }
        return false;
      },

      onJarChanged(gameId) {
        invalidateGameCaches(gameId);
        if (lsModalEl && !lsModalEl.hidden) renderLevelSelectModal();
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI);
  } else {
    mountUI();
  }
})();
