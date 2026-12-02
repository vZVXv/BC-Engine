// Bobby Carrot Collection — Main Controller (Hub + Play View + Dedicated Editor Window)
(function () {
  const viewHub = document.getElementById('view-hub');
  const viewPlay = document.getElementById('view-play');
  const viewEditor = document.getElementById('view-editor');
  const btnOpenEditor = document.getElementById('btn-open-editor');
  const btnEditorClose = document.getElementById('btn-editor-close');
  const btnBulkKeys = document.getElementById('btn-bulk-keys');
  const brandHomeEl = document.querySelector('.topbar .brand');

  // Bulk Auto-Detect JAR Keys Modal
  const bulkKeysModal = document.getElementById('bulk-keys-modal');
  const bulkKeysPill = document.getElementById('bulk-keys-pill');
  const bulkKeysSlots = document.getElementById('bulk-keys-slots');
  const bulkDropZone = document.getElementById('bulk-drop-zone');
  const bulkJarFiles = document.getElementById('bulk-jar-files');
  const bulkJarFolder = document.getElementById('bulk-jar-folder');
  const bulkRemember = document.getElementById('bulk-remember');
  const bulkOverwrite = document.getElementById('bulk-overwrite');
  const bulkSummary = document.getElementById('bulk-summary');
  const bulkLog = document.getElementById('bulk-log');
  const btnBulkClose = document.getElementById('btn-bulk-close');

  const gamesGrid = document.getElementById('games-grid');
  const hubStatus = document.getElementById('hub-status');
  const customLevelsList = document.getElementById('custom-levels-list');
  const jsonFileInput = document.getElementById('hub-json-upload');

  // Custom JSON Modal

  const btnOpenJson = document.getElementById('btn-open-json');
  const jsonModal = document.getElementById('json-modal');
  const btnJsonClose = document.getElementById('btn-json-close');
  const btnJsonToEditor = document.getElementById('btn-json-to-editor');

  // License JAR Modal
  const jarModal = document.getElementById('jar-modal');
  const jarModalTitle = document.getElementById('jar-modal-title');
  const jarModalDesc = document.getElementById('jar-modal-desc');
  const jarDropZone = document.getElementById('jar-drop-zone');
  const jarFileInput = document.getElementById('jar-file-input');
  const jarRemember = document.getElementById('jar-remember');
  const jarError = document.getElementById('jar-error');
  const jarCachedRow = document.getElementById('jar-cached-row');
  const jarCachedInfo = document.getElementById('jar-cached-info');
  const btnJarLaunch = document.getElementById('btn-jar-launch');
  const btnJarRemove = document.getElementById('btn-jar-remove');
  const btnJarClose = document.getElementById('btn-jar-close');

  // Bobby Carrot 5 & 9 DLC Hub Modal
  const dlcModal = document.getElementById('dlc-modal');
  const dlcBaseRow = document.getElementById('dlc-base-row');
  const dlcGridEl = document.getElementById('dlc-grid');
  const dlcBatchInput = document.getElementById('dlc-batch-input');
  const dlcStatusEl = document.getElementById('dlc-status');
  const btnDlcClose = document.getElementById('btn-dlc-close');

  // Mods Modal
  const modsModal = document.getElementById('mods-modal');
  const modsModalBox = document.getElementById('mods-modal-box');
  const modsDropOverlay = document.getElementById('mods-drop-overlay');
  const modsListEl = document.getElementById('mods-list');
  const modFileInput = document.getElementById('mod-file-input');
  const btnOpenMods = document.getElementById('btn-open-mods');
  const btnModsClose = document.getElementById('btn-mods-close');
  const modsBadge = document.getElementById('mods-count-badge');
  const modsActivePill = document.getElementById('mods-active-pill');
  const modsGlobalStatus = document.getElementById('mods-global-status');
  const modsSearchInput = document.getElementById('mods-search');
  const modsCntAll = document.getElementById('mods-cnt-all');
  const modsCntZvx = document.getElementById('mods-cnt-zvx');
  const modsCntCustom = document.getElementById('mods-cnt-custom');
  const modsCntEnabled = document.getElementById('mods-cnt-enabled');
  const btnModsAllOn = document.getElementById('btn-mods-all-on');
  const btnModsAllOff = document.getElementById('btn-mods-all-off');
  const btnOpenOnboarding = document.getElementById('btn-open-onboarding');

  // Post-Terminal Onboarding (Legal Agreement + Classic / ZVX Edition Choice)
  const legalModal = document.getElementById('legal-modal');
  const legalRemember = document.getElementById('legal-remember');
  const btnLegalAgree = document.getElementById('btn-legal-agree');
  const editionModal = document.getElementById('edition-modal');
  const editionRemember = document.getElementById('edition-remember');
  const btnChooseClassic = document.getElementById('btn-choose-classic');
  const btnChooseZvx = document.getElementById('btn-choose-zvx');

  // Play View Controls
  const playCanvas = document.getElementById('game-canvas');
  const playTitle = document.getElementById('play-title');
  const playKeyBadge = document.getElementById('play-key-badge');
  const btnSoftLeft = document.getElementById('btn-soft-left');
  const btnSoftRight = document.getElementById('btn-soft-right');
  const btnPlayBack = document.getElementById('btn-play-back');
  const btnPlayRestart = document.getElementById('btn-play-restart');
  const btnPlayMute = document.getElementById('btn-play-mute');
  const playVol = document.getElementById('play-vol');
  const playRes = document.getElementById('play-res');
  const playZoom = document.getElementById('play-zoom');
  const canvasHost = document.getElementById('canvas-host');
  const stageToast = document.getElementById('stage-toast');
  const playSpeed = document.getElementById('play-speed');
  const btnPlayFs = document.getElementById('btn-play-fs');
  const playBanner = document.getElementById('play-custom-banner');

  let activeGame = null;
  let modalGameDef = null;
  let pendingCustomLevel = null;
  let returnToEditor = false;
  let isMuted = false;

  function showHub() {
    if (window.BobbyReplays) window.BobbyReplays.stopPlayback();
    if (activeGame) {
      window.BobbyMods.emit('onDestroy', activeGame.gameId, activeGame);
      activeGame.stop();
      activeGame = null;
    }
    window.BobbyAudio.stopAll();
    document.body.classList.remove('playing-mode', 'editor-mode');
    viewPlay.hidden = true;
    viewEditor.hidden = true;
    viewHub.hidden = false;
    renderHubCards();
    renderCustomLevels();
  }

  function showPlay() {
    viewEditor.hidden = true;
    if (window.BobbyProfileMod) window.BobbyProfileMod.closeLevelSelectModal();
    jsonModal.hidden = true;
    dlcModal.hidden = true;
    if (bulkKeysModal) bulkKeysModal.hidden = true;
    document.body.classList.remove('editor-mode');
    document.body.classList.add('playing-mode');
    viewHub.hidden = true;
    viewPlay.hidden = false;
  }

  function openEditorWindow() {
    if (window.BobbyReplays) window.BobbyReplays.stopPlayback();
    if (activeGame) {
      window.BobbyMods.emit('onDestroy', activeGame.gameId, activeGame);
      activeGame.stop();
      activeGame = null;
    }
    window.BobbyAudio.stopAll();
    if (window.BobbyProfileMod) window.BobbyProfileMod.closeLevelSelectModal();
    jsonModal.hidden = true;
    dlcModal.hidden = true;
    if (bulkKeysModal) bulkKeysModal.hidden = true;
    document.body.classList.remove('playing-mode');
    document.body.classList.add('editor-mode');
    viewHub.hidden = true;
    viewPlay.hidden = true;
    viewEditor.hidden = false;
    window.BobbyEditor.onShow();
  }

  function closeEditorWindow() {
    if (viewEditor.hidden) return;
    showHub();
  }

  if (brandHomeEl) { brandHomeEl.style.cursor = 'pointer'; brandHomeEl.addEventListener('click', () => showHub()); }
  btnOpenEditor.addEventListener('click', openEditorWindow);
  btnEditorClose.addEventListener('click', closeEditorWindow);

  function attachCoverImage(container, gameDef, fallbackHtml) {
    const img = document.createElement('img');
    const fallbacks = Array.isArray(gameDef.logoFallbacks)
      ? gameDef.logoFallbacks.slice()
      : (gameDef.logoFallback ? [gameDef.logoFallback] : []);
    let fbIdx = 0;
    img.src = gameDef.logo;
    img.alt = gameDef.title;
    img.onerror = () => {
      if (fbIdx < fallbacks.length) {
        img.src = fallbacks[fbIdx++];
        return;
      }
      img.remove();
      container.innerHTML = fallbackHtml;
    };
    container.appendChild(img);
  }

  // ---- Hub Cover Grid (5 Sleek Rectangular Poster Cards — Vanilla Direct Launch by default) ----
  function renderHubCards() {
    gamesGrid.innerHTML = '';
    const games = window.BobbyRegistry.getAll();
    const profileModOn = window.BobbyMods.isEnabled('profile-leaderboards');
    let loadedCount = 0;

    for (const g of games) {
      const pack = window.BobbyVault.getPack(g.id);
      if (pack) loadedCount++;
      const dlcList = g.dlcs || [];
      const loadedDlcs = dlcList.filter((d) => window.BobbyVault.hasPack(d.id)).length;

      const card = document.createElement('article');
      card.className = 'game-card' + (pack ? ' unlocked' : '');
      card.style.setProperty('--card-accent', g.accent);
      card.style.setProperty('--card-dark', g.accentDark);
      card.title = pack ? `Нажмите, чтобы запустить ${g.title}` : `Загрузите .jar для ${g.title}`;

      const coverWrap = document.createElement('div');
      coverWrap.className = 'card-cover';

      attachCoverImage(
        coverWrap, g,
        `<div class="cover-fallback"><div class="cf-num">0${g.order}</div><div class="cf-title">${g.title}</div><div class="cf-path">${g.logo}</div></div>`
      );

      const body = document.createElement('div');
      body.className = 'card-body';
      body.innerHTML = `
        <div class="card-head">
          <h3>${g.title}</h3>
          <span class="card-year">${g.year}</span>
        </div>
        <div class="card-sub">${g.subtitle}</div>
        <div class="card-prog-slot">
          <div class="card-progress-line"><span>${pack ? 'Ключ активен' : 'Требуется оригинальный .jar'}</span><span>${g.year}</span></div>
        </div>
        <div class="card-footer">
          <div class="ready-pill ${pack ? 'ready' : 'locked'}">${pack ? '✓ Готово к запуску' : '🔒 Загрузить .jar'}</div>
        </div>
      `;

      const progSlot = body.querySelector('.card-prog-slot');
      const footer = body.querySelector('.card-footer');
      if (dlcList.length > 0) {
        const dlcBtn = document.createElement('button');
        dlcBtn.className = 'card-mini-btn dlc-btn';
        dlcBtn.textContent = `DLC ${loadedDlcs}/${dlcList.length}`;
        dlcBtn.title = 'Открыть менеджер 9 дополнений Bobby Carrot 5';
        dlcBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openDlcModal(g);
        });
        footer.appendChild(dlcBtn);
      }

      // In pure Vanilla mode (no Level Selector modal), keep a small key button on the card to swap/remove .jar
      let vanillaKeyBtn = null;
      if (pack) {
        vanillaKeyBtn = document.createElement('button');
        vanillaKeyBtn.className = 'card-mini-btn';
        vanillaKeyBtn.textContent = '🔑';
        vanillaKeyBtn.title = `Управление ключом .jar (${pack.filename})`;
        vanillaKeyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openJarModal(g, null);
        });
        footer.appendChild(vanillaKeyBtn);
      }

      card.appendChild(coverWrap);
      card.appendChild(body);

      window.BobbyMods.emit('onRenderHubCard', g.id, { gameDef: g, pack, dlcList, loadedDlcs, card, body, progSlot, footer, vanillaKeyBtn });

      card.addEventListener('click', () => {
        const handled = window.BobbyMods.emit('onHubCardClick', g.id, { gameDef: g, pack, dlcList, loadedDlcs });
        if (handled === true) return;

        // Pure Vanilla direct launch (no level selector!)
        if (pack && g.engineReady) {
          launchGame(g, null, null, null);
        } else if (dlcList.length > 0 && loadedDlcs > 0) {
          openDlcModal(g);
        } else {
          openJarModal(g, null);
        }
      });

      gamesGrid.appendChild(card);
    }

    const totalDlcsLoaded = window.BobbyRegistry.getDlcsFor('b5').filter((d) => window.BobbyVault.hasPack(d.id)).length;
    hubStatus.textContent = profileModOn
      ? `Активировано игр: ${loadedCount}/5 частей + ${totalDlcsLoaded}/9 DLC · Нажмите на карточку игры для запуска или выбора уровня`
      : `Активировано игр: ${loadedCount}/5 частей + ${totalDlcsLoaded}/9 DLC · Ванильный режим: клик по карточке сразу запускает игру`;
  }

  // ---- Tucked Custom JSON Levels Modal ----
  function openJsonModal() {
    renderCustomLevels();
    jsonModal.hidden = false;
  }
  btnOpenJson.addEventListener('click', openJsonModal);
  btnJsonClose.addEventListener('click', () => { jsonModal.hidden = true; });
  jsonModal.addEventListener('click', (e) => { if (e.target === jsonModal) jsonModal.hidden = true; });
  btnJsonToEditor.addEventListener('click', () => { jsonModal.hidden = true; openEditorWindow(); });


  // ---- Bobby Carrot 5 & 9 Standalone DLCs Hub Modal ----
  function openDlcModal(baseGameDef) {
    renderDlcModal(baseGameDef || window.BobbyRegistry.getById('b5'));
    dlcModal.hidden = false;
  }

  function renderDlcModal(baseGameDef) {
    const basePack = window.BobbyVault.getPack(baseGameDef.id);
    const dlcs = window.BobbyRegistry.getDlcsFor(baseGameDef.id);
    const loadedDlcs = dlcs.filter((d) => window.BobbyVault.hasPack(d.id)).length;

    dlcStatusEl.textContent = `Основная игра: ${basePack ? 'загружена ✓' : 'нет .jar'} · Дополнения (DLC): ${loadedDlcs} / ${dlcs.length}`;

    // Base Game Row
    dlcBaseRow.innerHTML = '';
    const baseInfo = document.createElement('div');
    baseInfo.className = 'dlc-base-info';
    baseInfo.innerHTML = `
      <strong>🥕 ${basePack ? basePack.keyInfo.midletName : baseGameDef.title} <span class="muted">(Основная игра)</span></strong>
      <div class="muted">${basePack ? `Ключ: ${basePack.filename} · ${basePack.keyInfo.shortKey}` : 'Предоставьте оригинальный .jar Bobby Carrot 5: Forever'}</div>
    `;
    const baseBtns = document.createElement('div');
    baseBtns.className = 'cached-btns';
    if (basePack) {
      const bPlay = document.createElement('button');
      bPlay.className = 'btn primary small';
      bPlay.textContent = '▶ Играть Ч.5';
      bPlay.addEventListener('click', () => { dlcModal.hidden = true; launchGame(baseGameDef, null); });
      const bKey = document.createElement('button');
      bKey.className = 'btn small';
      bKey.textContent = '🔑 Сменить .jar';
      bKey.addEventListener('click', () => openJarModal(baseGameDef, null));
      baseBtns.append(bPlay, bKey);
    } else {
      const bLoad = document.createElement('button');
      bLoad.className = 'btn primary small';
      bLoad.textContent = '🔑 Загрузить .jar базы';
      bLoad.addEventListener('click', () => openJarModal(baseGameDef, null));
      baseBtns.append(bLoad);
    }
    dlcBaseRow.append(baseInfo, baseBtns);

    // 3x3 Grid of 9 Standalone DLC JARs
    dlcGridEl.innerHTML = '';
    for (const dlc of dlcs) {
      const pk = window.BobbyVault.getPack(dlc.id);
      const tile = document.createElement('div');
      tile.className = 'dlc-card' + (pk ? ' unlocked' : '');

      const thumb = document.createElement('div');
      thumb.className = 'dlc-thumb';
      attachCoverImage(
        thumb, dlc,
        `<div class="dlc-fallback"><div class="dlc-num">D${dlc.order}</div><div class="dlc-path">${dlc.logo}</div></div>`
      );

      const realName = pk ? pk.keyInfo.midletName : dlc.title;
      const meta = document.createElement('div');
      meta.className = 'dlc-meta';
      meta.innerHTML = `
        <strong title="${realName}">${realName}</strong>
        <span>${pk ? `🔑 ${pk.keyInfo.shortKey}` : 'Отдельный .jar'}</span>
      `;

      const acts = document.createElement('div');
      acts.className = 'dlc-acts';
      if (pk) {
        thumb.style.cursor = 'pointer';
        thumb.addEventListener('click', () => { dlcModal.hidden = true; launchGame(dlc, null, null); });
        const bp = document.createElement('button');
        bp.className = 'btn tiny primary';
        bp.textContent = '✓ Готово к запуску';
        bp.addEventListener('click', () => { dlcModal.hidden = true; launchGame(dlc, null, null); });
        const br = document.createElement('button');
        br.className = 'btn tiny danger';
        br.title = 'Вынуть .jar';
        br.textContent = '✕';
        br.style.flex = '0 0 auto';
        br.addEventListener('click', async () => {
          await window.BobbyVault.removeJar(dlc.id);
          window.BobbyMods.emit('onJarChanged', '*', dlc.id);
          renderHubCards();
          renderDlcModal(baseGameDef);
          window.BobbyEditor.refreshAssets();
        });
        if (window.BobbyMods.isEnabled('profile-leaderboards') && window.BobbyProfileMod) {
          const bres = document.createElement('button');
          bres.className = 'btn tiny';
          bres.title = `Сбросить прогресс ${realName}`;
          bres.textContent = '↺';
          bres.style.flex = '0 0 auto';
          bres.addEventListener('click', () => window.BobbyProfileMod.confirmAndResetGameProgress(dlc));
          acts.append(bp, bres, br);
        } else {
          acts.append(bp, br);
        }
      } else {
        const bl = document.createElement('button');
        bl.className = 'btn tiny';
        bl.textContent = '🔑 Загрузить .jar';
        bl.addEventListener('click', () => openJarModal(dlc, null));
        acts.append(bl);
      }

      tile.append(thumb, meta, acts);
      dlcGridEl.appendChild(tile);
    }
  }

  btnDlcClose.addEventListener('click', () => { dlcModal.hidden = true; });
  dlcModal.addEventListener('click', (e) => { if (e.target === dlcModal) dlcModal.hidden = true; });

  // Batch upload multiple DLC .jar files at once into free DLC slots!
  dlcBatchInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const dlcs = window.BobbyRegistry.getDlcsFor('b5');
    let okCount = 0;
    const errs = [];
    for (const file of files) {
      const target = dlcs.find((d) => !window.BobbyVault.hasPack(d.id));
      if (!target) { errs.push(`${file.name}: все 9 слотов DLC уже заняты`); break; }
      try {
        const buf = await file.arrayBuffer();
        const extracted = await window.JarReader.extract(buf);
        const keyInfo = window.JarReader.verifyBobbyJar(extracted, target);
        await window.BobbyVault.mountJarPack(target.id, file.name, buf, extracted, keyInfo, true);
        okCount++;
      } catch (err) {
        errs.push(`${file.name}: ${err.message}`);
      }
    }
    e.target.value = '';
    renderHubCards();
    renderDlcModal(window.BobbyRegistry.getById('b5'));
    window.BobbyEditor.refreshAssets();
    if (errs.length) alert(`Загружено DLC: ${okCount}\nОшибки:\n` + errs.join('\n'));
  });

  // ---- License JAR Modal ----
  function openJarModal(gameDef, customLvl) {
    modalGameDef = gameDef;
    pendingCustomLevel = customLvl || null;
    jarError.hidden = true;
    jarModalTitle.textContent = `Лицензионный .jar — ${gameDef.title}`;
    jarModalDesc.textContent = customLvl
      ? `Для запуска уровня «${customLvl.title}» требуется оригинальный .jar-ключ ${gameDef.title}.`
      : `Движок не содержит защищённых авторским правом ресурсов. Предоставьте ваш оригинальный .jar файл для «${gameDef.title}».`;

    const pack = window.BobbyVault.getPack(gameDef.id);
    if (pack) {
      jarCachedRow.hidden = false;
      jarCachedInfo.textContent = `Ключ: ${pack.filename} (${pack.keyInfo.shortKey} · ${pack.keyInfo.pngCount} PNG)`;
      btnJarLaunch.textContent = gameDef.engineReady ? (customLvl ? '▶ Запустить уровень' : '▶ Запустить игру') : '🎨 Открыть в редакторе';
    } else {
      jarCachedRow.hidden = true;
    }
    jarModal.hidden = false;
  }

  function closeJarModal() { jarModal.hidden = true; modalGameDef = null; pendingCustomLevel = null; }
  btnJarClose.addEventListener('click', closeJarModal);
  jarModal.addEventListener('click', (e) => { if (e.target === jarModal) closeJarModal(); });

  btnJarLaunch.addEventListener('click', () => {
    if (!modalGameDef) return;
    const g = modalGameDef, lvl = pendingCustomLevel;
    closeJarModal();
    if (g.engineReady) launchGame(g, lvl);
    else openEditorWindow();
  });

  btnJarRemove.addEventListener('click', async () => {
    if (!modalGameDef) return;
    await window.BobbyVault.removeJar(modalGameDef.id);
    window.BobbyMods.emit('onJarChanged', '*', modalGameDef.id);
    renderHubCards();
    window.BobbyEditor.refreshAssets();
    if (!dlcModal.hidden) renderDlcModal(window.BobbyRegistry.getById('b5'));
    openJarModal(modalGameDef, pendingCustomLevel);
  });

  async function processJarUpload(file) {
    if (!modalGameDef || !file) return;
    try {
      jarError.hidden = true;
      const buf = await file.arrayBuffer();
      const extracted = await window.JarReader.extract(buf);
      const keyInfo = window.JarReader.verifyBobbyJar(extracted, modalGameDef);
      await window.BobbyVault.mountJarPack(modalGameDef.id, file.name, buf, extracted, keyInfo, jarRemember.checked);
      window.BobbyMods.emit('onJarChanged', '*', modalGameDef.id);
      renderHubCards();
      window.BobbyEditor.refreshAssets();
      if (!dlcModal.hidden) renderDlcModal(window.BobbyRegistry.getById('b5'));
      const g = modalGameDef, lvl = pendingCustomLevel;
      closeJarModal();
      if (window.BobbyProfileMod && window.BobbyProfileMod.onJarUploaded(g.id)) {
        return;
      }
      if (g.engineReady) { dlcModal.hidden = true; launchGame(g, lvl, null); }
      else hubStatus.textContent = `✓ Ключ «${g.title}» принят (${keyInfo.pngCount} PNG добавлено в Редактор уровней).`;
    } catch (err) {
      jarError.hidden = false;
      jarError.textContent = err.message || String(err);
    }
  }

  jarDropZone.addEventListener('dragover', (e) => { e.preventDefault(); jarDropZone.classList.add('dragover'); });
  jarDropZone.addEventListener('dragleave', () => jarDropZone.classList.remove('dragover'));
  jarDropZone.addEventListener('drop', (e) => { e.preventDefault(); jarDropZone.classList.remove('dragover'); if (e.dataTransfer.files[0]) processJarUpload(e.dataTransfer.files[0]); });
  jarFileInput.addEventListener('change', (e) => { if (e.target.files[0]) processJarUpload(e.target.files[0]); e.target.value = ''; });

  // ---- Bulk Auto-Detect & Mount All JAR Keys Modal ----
  let bulkBusy = false;

  function renderBulkSlotsStatus() {
    if (!bulkKeysSlots) return;
    const mainGames = window.BobbyRegistry.getAll();
    const dlcs = window.BobbyRegistry.getDlcsFor('b5');
    const allSlots = [
      ...mainGames.map((g) => ({ id: g.id, short: `Ч.${g.order}`, title: g.title })),
      ...dlcs.map((d) => ({ id: d.id, short: `D${d.order}`, title: d.title, isDlc: true }))
    ];
    const mainLoaded = mainGames.filter((g) => window.BobbyVault.hasPack(g.id)).length;
    const dlcLoaded = dlcs.filter((d) => window.BobbyVault.hasPack(d.id)).length;
    if (bulkKeysPill) bulkKeysPill.textContent = `${mainLoaded}/5 игр + ${dlcLoaded}/9 DLC`;

    bulkKeysSlots.innerHTML = '';
    for (const s of allSlots) {
      const pk = window.BobbyVault.getPack(s.id);
      const chip = document.createElement('span');
      chip.className = 'bulk-slot' + (pk ? ' ok' : '') + (s.isDlc ? ' dlc' : '');
      chip.title = pk ? `${s.title} · Активен (${pk.filename})` : `${s.title} · Не загружен`;
      chip.textContent = (pk ? '✓ ' : '○ ') + s.short;
      bulkKeysSlots.appendChild(chip);
    }
  }

  function openBulkKeysModal() {
    renderBulkSlotsStatus();
    if (bulkKeysModal) bulkKeysModal.hidden = false;
  }

  function closeBulkKeysModal() {
    if (bulkKeysModal) bulkKeysModal.hidden = true;
  }

  function appendBulkLogRow(kind, badge, text, detail) {
    if (!bulkLog) return;
    bulkLog.hidden = false;
    const row = document.createElement('div');
    row.className = 'bulk-log-row ' + kind;
    row.innerHTML = `<span class="bulk-log-badge"></span><span class="bulk-log-main"></span><span class="bulk-log-det"></span>`;
    row.querySelector('.bulk-log-badge').textContent = badge;
    row.querySelector('.bulk-log-main').textContent = text;
    row.querySelector('.bulk-log-det').textContent = detail || '';
    bulkLog.appendChild(row);
    bulkLog.scrollTop = bulkLog.scrollHeight;
  }

  async function collectFilesFromDataTransfer(dataTransfer) {
    const out = [];
    const items = dataTransfer && dataTransfer.items ? Array.from(dataTransfer.items) : [];
    const hasEntries = items.some((it) => typeof it.webkitGetAsEntry === 'function');

    if (hasEntries) {
      const readEntry = (entry) => new Promise((resolve) => {
        if (!entry) return resolve();
        if (entry.isFile) {
          entry.file((f) => { if (f) out.push(f); resolve(); }, () => resolve());
          return;
        }
        if (entry.isDirectory) {
          const reader = entry.createReader();
          const readChunk = () => {
            reader.readEntries(async (entries) => {
              if (!entries || entries.length === 0) return resolve();
              for (const ent of entries) await readEntry(ent);
              readChunk();
            }, () => resolve());
          };
          readChunk();
          return;
        }
        resolve();
      });
      for (const it of items) {
        const entry = it.webkitGetAsEntry ? it.webkitGetAsEntry() : null;
        if (entry) await readEntry(entry);
        else if (it.kind === 'file') {
          const f = it.getAsFile();
          if (f) out.push(f);
        }
      }
      return out;
    }

    return dataTransfer && dataTransfer.files ? Array.from(dataTransfer.files) : [];
  }

  async function processBulkJarFiles(rawFiles) {
    if (bulkBusy) return;
    const allFiles = Array.from(rawFiles || []);
    if (!allFiles.length) return;

    const jarFiles = allFiles.filter((f) => /\.jar$/i.test(f.name || ''));
    const skippedNonJar = allFiles.length - jarFiles.length;

    bulkBusy = true;
    if (bulkLog) { bulkLog.innerHTML = ''; bulkLog.hidden = false; }
    if (bulkSummary) {
      bulkSummary.hidden = false;
      bulkSummary.className = 'bulk-summary scanning';
      bulkSummary.textContent = jarFiles.length > 0
        ? `⏳ Сканирование ${jarFiles.length} .jar файлов...`
        : '⚠ Среди выбранных файлов нет ни одного .jar архива.';
    }

    if (jarFiles.length === 0) {
      bulkBusy = false;
      return;
    }

    const remember = !bulkRemember || bulkRemember.checked;
    const overwrite = !bulkOverwrite || bulkOverwrite.checked;

    // Pass 1: Extract & detect every JAR file
    const candidates = [];
    let failCount = 0;
    const seenBatchFp = new Set();

    for (let i = 0; i < jarFiles.length; i++) {
      const file = jarFiles[i];
      if (bulkSummary) bulkSummary.textContent = `⏳ Проверка ${i + 1} / ${jarFiles.length}: ${file.name}`;
      try {
        const buf = await file.arrayBuffer();
        const extracted = await window.JarReader.extract(buf);
        if (seenBatchFp.has(extracted.fingerprint)) {
          appendBulkLogRow('skip', 'ДУБЛЬ', file.name, 'одинаковый файл уже в этом списке');
          continue;
        }
        seenBatchFp.add(extracted.fingerprint);
        const det = window.JarReader.detectBobbyGame(extracted, file.name);
        if (!det.ok) {
          failCount++;
          appendBulkLogRow('fail', 'ПРОПУСК', file.name, det.reason);
          continue;
        }
        candidates.push({ file, buf, extracted, det });
      } catch (err) {
        failCount++;
        appendBulkLogRow('fail', 'ОШИБКА', file.name, err && err.message ? err.message : 'повреждённый архив');
      }
    }

    // Build map of already-mounted fingerprints so we never duplicate an existing pack into another DLC slot
    const mountedFpToId = new Map();
    for (const pk of window.BobbyVault.getAllPacks()) {
      if (pk && pk.keyInfo && pk.keyInfo.fingerprint) {
        mountedFpToId.set(pk.keyInfo.fingerprint, pk.gameId);
      }
    }

    const allDlcIds = window.BobbyRegistry.getDlcsFor('b5').map((d) => d.id);
    const assignedInBatch = new Set();
    let mountedCount = 0;
    let alreadyCount = 0;

    async function mountCandidateTo(cand, targetId) {
      const def = window.BobbyRegistry.getById(targetId);
      if (!def) {
        failCount++;
        appendBulkLogRow('fail', 'ОШИБКА', cand.file.name, `неизвестный слот ${targetId}`);
        return;
      }
      const existing = window.BobbyVault.getPack(targetId);
      if (existing && existing.keyInfo && existing.keyInfo.fingerprint === cand.extracted.fingerprint) {
        alreadyCount++;
        appendBulkLogRow('same', 'УЖЕ ЕСТЬ', `${cand.file.name} → ${def.title}`, 'ключ уже активен');
        assignedInBatch.add(targetId);
        return;
      }
      if (existing && !overwrite) {
        alreadyCount++;
        appendBulkLogRow('skip', 'ЗАНЯТО', `${cand.file.name} → ${def.title}`, 'слот уже заполнен');
        return;
      }
      try {
        const keyInfo = window.JarReader.verifyBobbyJar(cand.extracted, def);
        await window.BobbyVault.mountJarPack(def.id, cand.file.name, cand.buf, cand.extracted, keyInfo, remember);
        window.BobbyMods.emit('onJarChanged', '*', def.id);
        mountedFpToId.set(keyInfo.fingerprint, def.id);
        assignedInBatch.add(def.id);
        mountedCount++;
        const shortTag = def.isDlc ? `DLC #${def.order}` : `Ч.${def.order}`;
        const label = (def.isDlc && keyInfo.midletName) ? `${def.title} (${keyInfo.midletName})` : def.title;
        appendBulkLogRow('ok', shortTag, `${cand.file.name} → ${label}`, `🔑 ${keyInfo.shortKey}`);
        renderBulkSlotsStatus();
      } catch (err) {
        failCount++;
        appendBulkLogRow('fail', 'ОТКЛОНЁН', cand.file.name, err && err.message ? err.message : 'ошибка проверки');
      }
    }

    // Pass 2A: Exact matches first (b1..b4, numbered b5_dlc1..9)
    const exactCands = candidates.filter((c) => c.det.kind === 'exact');
    const bc5BaseCands = candidates.filter((c) => c.det.kind === 'bc5_base');
    const bc5DlcAnyCands = candidates.filter((c) => c.det.kind === 'bc5_dlc_any');

    for (const cand of exactCands) {
      const existingId = mountedFpToId.get(cand.extracted.fingerprint);
      if (existingId && existingId !== cand.det.gameId && !overwrite) {
        alreadyCount++;
        const exDef = window.BobbyRegistry.getById(existingId);
        appendBulkLogRow('same', 'УЖЕ ЕСТЬ', cand.file.name, `уже подключён как ${exDef ? exDef.title : existingId}`);
        continue;
      }
      await mountCandidateTo(cand, cand.det.gameId);
    }

    // Pass 2B: BC5 Base candidates (first goes to 'b5', extra distinct ones fall through to free DLC slots!)
    // Prefer candidates that have 00.dat for the base 'b5' slot
    bc5BaseCands.sort((a, b) => (b.det.hasSpecial00 ? 1 : 0) - (a.det.hasSpecial00 ? 1 : 0));
    for (const cand of bc5BaseCands) {
      const existingId = mountedFpToId.get(cand.extracted.fingerprint);
      if (existingId) {
        alreadyCount++;
        const exDef = window.BobbyRegistry.getById(existingId);
        appendBulkLogRow('same', 'УЖЕ ЕСТЬ', `${cand.file.name} → ${exDef ? exDef.title : existingId}`, 'ключ уже активен');
        assignedInBatch.add(existingId);
        continue;
      }
      const b5Free = !assignedInBatch.has('b5') && (!window.BobbyVault.hasPack('b5') || overwrite);
      if (b5Free) {
        await mountCandidateTo(cand, 'b5');
      } else {
        bc5DlcAnyCands.push(cand);
      }
    }

    // Pass 2C: Unnumbered BC5 DLCs -> fill remaining free DLC slots (b5_dlc1..b5_dlc9)
    for (const cand of bc5DlcAnyCands) {
      const existingId = mountedFpToId.get(cand.extracted.fingerprint);
      if (existingId) {
        alreadyCount++;
        const exDef = window.BobbyRegistry.getById(existingId);
        appendBulkLogRow('same', 'УЖЕ ЕСТЬ', `${cand.file.name} → ${exDef ? exDef.title : existingId}`, 'ключ уже активен');
        continue;
      }
      let freeSlot = allDlcIds.find((id) => !window.BobbyVault.hasPack(id) && !assignedInBatch.has(id));
      if (!freeSlot && overwrite) {
        freeSlot = allDlcIds.find((id) => !assignedInBatch.has(id));
      }
      if (!freeSlot) {
        failCount++;
        appendBulkLogRow('fail', 'НЕТ МЕСТА', cand.file.name, 'все 9 слотов DLC Bobby Carrot 5 уже заняты');
        continue;
      }
      await mountCandidateTo(cand, freeSlot);
    }

    renderHubCards();
    renderBulkSlotsStatus();
    if (!dlcModal.hidden) renderDlcModal(window.BobbyRegistry.getById('b5'));
    window.BobbyEditor.refreshAssets();

    if (bulkSummary) {
      const parts = [];
      parts.push(`✓ Подключено новых: ${mountedCount}`);
      if (alreadyCount > 0) parts.push(`уже активных: ${alreadyCount}`);
      if (failCount > 0) parts.push(`пропущено .jar: ${failCount}`);
      if (skippedNonJar > 0) parts.push(`проигнорировано не-.jar: ${skippedNonJar}`);
      bulkSummary.className = 'bulk-summary ' + (mountedCount > 0 ? 'ok' : (alreadyCount > 0 ? 'info' : 'warn'));
      bulkSummary.textContent = parts.join(' · ');
    }
    bulkBusy = false;
  }

  if (btnBulkKeys) btnBulkKeys.addEventListener('click', openBulkKeysModal);
  if (btnBulkClose) btnBulkClose.addEventListener('click', closeBulkKeysModal);
  if (bulkKeysModal) bulkKeysModal.addEventListener('click', (e) => { if (e.target === bulkKeysModal) closeBulkKeysModal(); });
  if (bulkJarFiles) {
    bulkJarFiles.addEventListener('change', async (e) => {
      await processBulkJarFiles(e.target.files);
      e.target.value = '';
    });
  }
  if (bulkJarFolder) {
    bulkJarFolder.addEventListener('change', async (e) => {
      await processBulkJarFiles(e.target.files);
      e.target.value = '';
    });
  }
  if (bulkDropZone) {
    bulkDropZone.addEventListener('dragover', (e) => { e.preventDefault(); bulkDropZone.classList.add('dragover'); });
    bulkDropZone.addEventListener('dragleave', () => bulkDropZone.classList.remove('dragover'));
    bulkDropZone.addEventListener('drop', async (e) => {
      e.preventDefault();
      bulkDropZone.classList.remove('dragover');
      const dropped = await collectFilesFromDataTransfer(e.dataTransfer);
      await processBulkJarFiles(dropped);
    });
  }


  // ---- Launching Game ----
  // ---- Stage Resolution, Widescreen & Zoom Manager ----
  const ZOOM_STEPS = ['auto', '1.5', '2', '2.5', '3', '4', '5', '6'];
  let toastTimer = null;

  try {
    const savedMode = localStorage.getItem('bobby_pc_res_mode');
    if (savedMode && [...playRes.options].some((o) => o.value === savedMode)) playRes.value = savedMode;
    const savedZoom = localStorage.getItem('bobby_pc_zoom');
    if (savedZoom && [...playZoom.options].some((o) => o.value === savedZoom)) playZoom.value = savedZoom;
  } catch (e) {}

  function showToast(msg) {
    if (!stageToast) return;
    stageToast.textContent = msg;
    stageToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { stageToast.hidden = true; }, 1600);
  }

  function getGameTileSize(game) {
    if (!game) return 32;
    const id = String(game.gameId || '');
    if (id === 'b1' || id === 'b2') return 16;
    if (id === 'b4') return 24;
    return 32;
  }

  function computeTargetResolution(game) {
    const mode = playRes.value;
    const host = canvasHost || playCanvas.parentElement;
    const rect = host ? host.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight - 90 };
    const sw = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const sh = Math.max(240, Math.floor(rect.height || (window.innerHeight - 90)));

    const modRes = window.BobbyMods.emit('onComputeResolution', game ? game.gameId : '*', game, {
      mode, sw, sh, ts: getGameTileSize(game), zoomPref: playZoom.value
    });
    if (Array.isArray(modRes) && modRes.length === 2 && modRes[0] >= 176 && modRes[1] >= 176) {
      return [modRes[0] | 0, modRes[1] | 0];
    }

    if (mode === 'auto-wide') {
      const ts = getGameTileSize(game);
      const targetH = ts === 16 ? 272 : (ts === 24 ? 384 : 448);
      const zPref = playZoom.value;
      // Scale manual zoom proportionally to viewport height (1080p ref = 960px stage) so 1080p & 4K match identically
      const refScale = Math.max(0.75, sh / 960);
      const effZoom = (zPref === 'auto') ? Math.max(1.25, sh / targetH) : (parseFloat(zPref) * refScale);
      let rw = Math.round(sw / effZoom);
      let rh = Math.round(sh / effZoom);
      rw = Math.max(256, Math.min(1440, rw)) & ~1;
      rh = Math.max(208, Math.min(900, rh)) & ~1;
      return [rw, rh];
    }

    if (mode === 'fit-level' && game && game.cols && game.rows) {
      const ts = getGameTileSize(game);
      const id = String(game.gameId || '');
      const hudPad = id === 'b4' ? 16 : (id.startsWith('b5') ? 22 : 0);
      const rw = Math.max(256, Math.min(1440, game.cols * ts));
      const rh = Math.max(224, Math.min(960, game.rows * ts + hudPad));
      return [rw, rh];
    }

    if (mode.includes('x')) {
      const parts = mode.split('x').map(Number);
      if (parts[0] >= 176 && parts[1] >= 176) return parts;
    }
    return [800, 450];
  }

  function computeRenderScale(rw, rh) {
    const host = canvasHost || playCanvas.parentElement;
    const rect = host ? host.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight - 90 };
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const physW = Math.max(320, Math.round((rect.width || window.innerWidth) * dpr));
    const physH = Math.max(240, Math.round((rect.height || (window.innerHeight - 90)) * dpr));
    // Exact integer HiDPI scale: keeps pixel-art tiles seam-free while rendering titles, menus & text at native 1080p/4K!
    let s = Math.ceil(Math.min(physW / Math.max(1, rw), physH / Math.max(1, rh)));
    while (s > 1 && (rw * s > 4096 || rh * s > 2560)) s--;
    return Math.max(1, Math.min(10, s));
  }

  function applyStageLayout(announce) {
    playZoom.hidden = (playRes.value !== 'auto-wide');
    if (viewPlay.hidden) return;
    const [rw, rh] = computeTargetResolution(activeGame);
    const rs = computeRenderScale(rw, rh);
    playCanvas.classList.toggle('hidpi-canvas', rs >= 2);
    if (activeGame) {
      if (activeGame.w !== rw || activeGame.h !== rh || activeGame.renderScale !== rs) {
        activeGame.setResolution(rw, rh, rs);
      }
    } else {
      playCanvas.width = rw * rs;
      playCanvas.height = rh * rs;
    }
    if (announce) {
      const hdTag = rs >= 2 ? ` · HD ${rw * rs}×${rh * rs}` : '';
      const label = playRes.value === 'auto-wide'
        ? `Широкий экран · ${rw}×${rh}${hdTag}`
        : (playRes.value === 'fit-level' ? `Всё поле · ${rw}×${rh}${hdTag}` : `Разрешение · ${rw}×${rh}${hdTag}`);
      showToast(label);
    }
  }

  function mapClientToCanvas(clientX, clientY) {
    const rect = playCanvas.getBoundingClientRect();
    const cw = (activeGame && activeGame.w) ? activeGame.w : (playCanvas.width || 1);
    const ch = (activeGame && activeGame.h) ? activeGame.h : (playCanvas.height || 1);
    const boxAspect = rect.width / Math.max(1, rect.height);
    const imgAspect = cw / ch;
    let drawW = rect.width, drawH = rect.height, padX = 0, padY = 0;
    if (boxAspect > imgAspect) {
      drawW = rect.height * imgAspect;
      padX = (rect.width - drawW) / 2;
    } else {
      drawH = rect.width / imgAspect;
      padY = (rect.height - drawH) / 2;
    }
    const scaleX = drawW / cw;
    const scaleY = drawH / ch;
    const lx = (clientX - rect.left - padX) / Math.max(0.0001, scaleX);
    const ly = (clientY - rect.top - padY) / Math.max(0.0001, scaleY);
    return { lx, ly, scaleX, scaleY };
  }

  window.BobbyStage = {
    getMode: () => playRes.value,
    setMode(m) {
      if ([...playRes.options].some((o) => o.value === m)) {
        playRes.value = m;
        try { localStorage.setItem('bobby_pc_res_mode', m); } catch (e) {}
        applyStageLayout(true);
      }
    },
    cycleMode() {
      const order = ['auto-wide', 'fit-level', '800x450', '512x512', '240x320'];
      const idx = order.indexOf(playRes.value);
      const next = order[(idx + 1) % order.length];
      this.setMode(next);
    },
    getZoom: () => playZoom.value,
    setZoom(z) {
      const str = String(z);
      if ([...playZoom.options].some((o) => o.value === str)) {
        playRes.value = 'auto-wide';
        playZoom.value = str;
        try {
          localStorage.setItem('bobby_pc_res_mode', 'auto-wide');
          localStorage.setItem('bobby_pc_zoom', str);
        } catch (e) {}
        applyStageLayout(true);
      }
    },
    stepZoom(dir) {
      if (playRes.value !== 'auto-wide') {
        playRes.value = 'auto-wide';
        try { localStorage.setItem('bobby_pc_res_mode', 'auto-wide'); } catch (e) {}
      }
      let curIdx = ZOOM_STEPS.indexOf(playZoom.value);
      if (curIdx <= 0) {
        const host = canvasHost || playCanvas.parentElement;
        const sh = host ? host.getBoundingClientRect().height : window.innerHeight;
        const refScale = Math.max(0.75, sh / 960);
        const curZ = (sh / refScale) / Math.max(1, (activeGame && activeGame.h) || playCanvas.height);
        let best = 1, bestDiff = 999;
        for (let i = 1; i < ZOOM_STEPS.length; i++) {
          const d = Math.abs(parseFloat(ZOOM_STEPS[i]) - curZ);
          if (d < bestDiff) { bestDiff = d; best = i; }
        }
        curIdx = best;
      }
      const nextIdx = Math.max(1, Math.min(ZOOM_STEPS.length - 1, curIdx + (dir > 0 ? 1 : -1)));
      this.setZoom(ZOOM_STEPS[nextIdx]);
    },
    toggleFullscreen() {
      const el = document.getElementById('play-stage-wrap');
      if (!document.fullscreenElement) el.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    },
    toggleMute() {
      isMuted = !isMuted;
      window.BobbyAudio.setMuted(isMuted);
      btnPlayMute.textContent = isMuted ? '🔇' : '🔊';
      showToast(isMuted ? '🔇 Звук выкл' : '🔊 Звук вкл');
    },
    applyLayout: () => applyStageLayout(false),
    showToast,
    onModToggled(id, enabled) {
      if (id === 'pc-controls-widescreen' && !viewPlay.hidden) {
        showToast(enabled ? '🧩 ПК-управление и 16:9 включены' : '🧩 ПК-мод отключён (классический режим)');
        applyStageLayout(false);
      }
      if (id === 'russian-translation' && !viewPlay.hidden && activeGame) {
        showToast(enabled ? '🇷🇺 Русификатор включён' : '🌐 Оригинальный язык');
        if (typeof activeGame.render === 'function') activeGame.render();
      }
      if (id === 'profile-leaderboards' && window.BobbyProfileMod) {
        window.BobbyProfileMod.syncVisibility();
        if (!viewHub.hidden) renderHubCards();
        if (!dlcModal.hidden) renderDlcModal(window.BobbyRegistry.getById('b5'));
      }
      if (id === 'draw-route' && !viewPlay.hidden) {
        if (!enabled && window.BobbyDrawRoute && activeGame) window.BobbyDrawRoute.cancel(activeGame);
        showToast(enabled ? '✎ Рисование маршрута мышкой включено' : '✎ Рисование маршрута отключено');
      }
      if (id === 'standard-camera-clean-menu') {
        if (window.BobbyStdCamMod) window.BobbyStdCamMod.syncUI();
        if (!viewPlay.hidden) {
          applyStageLayout(false);
          if (activeGame && typeof activeGame.render === 'function') activeGame.render();
          showToast(enabled ? '📷 Стандартная камера и чистое меню включены' : '📷 Стандартная камера и чистое меню отключены');
        }
      }
    }
  };

  function launchGame(gameDef, customLevel, startLevelSpec, replayData) {
    const pack = window.BobbyVault.getPack(gameDef.id);
    if (!pack) { openJarModal(gameDef, customLevel); return; }
    const factory = gameDef.engineFactory();
    if (!factory) { alert(`Движок для ${gameDef.title} ещё не подключён.`); return; }

    showPlay();
    const anyWideMod = window.BobbyMods.isEnabled('pc-controls-widescreen') || window.BobbyMods.isEnabled('standard-camera-clean-menu');
    if (!anyWideMod && gameDef.defaultRes && [...playRes.options].some((o) => o.value === gameDef.defaultRes)) {
      playRes.value = gameDef.defaultRes;
    } else if (anyWideMod) {
      try {
        const savedMode = localStorage.getItem('bobby_pc_res_mode');
        if (savedMode && [...playRes.options].some((o) => o.value === savedMode)) playRes.value = savedMode;
        else playRes.value = 'auto-wide';
      } catch (e) { playRes.value = 'auto-wide'; }
    }
    playZoom.hidden = (playRes.value !== 'auto-wide');
    const [rw, rh] = computeTargetResolution({ gameId: gameDef.id, cols: 16, rows: 16 });
    const rs = computeRenderScale(rw, rh);
    playCanvas.classList.toggle('hidpi-canvas', rs >= 2);
    playCanvas.width = rw * rs;
    playCanvas.height = rh * rs;

    playTitle.textContent = replayData
      ? `🎬 Повтор · ${gameDef.title} · ${replayData.levelLabel || ''}`
      : (customLevel ? `${gameDef.title} · Уровень: ${customLevel.title}` : gameDef.title);
    playKeyBadge.textContent = `🔑 ${pack.keyInfo.shortKey}`;
    playBanner.hidden = !customLevel;
    if (customLevel) {
      playBanner.textContent = `Пользовательский JSON-уровень «${customLevel.title}» (${customLevel.width}×${customLevel.height}) · Автор: ${customLevel.author || 'Player'}`;
    }

    if (window.BobbyReplays && !replayData) window.BobbyReplays.stopPlayback();
    activeGame = factory.create(playCanvas, pack, {
      logicalW: rw,
      logicalH: rh,
      renderScale: rs,
      customLevel: customLevel || null,
      startLevel: startLevelSpec || null,
      replayMode: !!replayData,
      speed: parseFloat(playSpeed.value) || 1,
      onSoftkeysChange(left, right) {
        btnSoftLeft.textContent = left ? `${left} (Q / Enter)` : '—';
        btnSoftLeft.disabled = !left;
        btnSoftRight.textContent = right ? `${right} (Esc / ПКМ)` : '—';
        btnSoftRight.disabled = !right;
      },
      onExit() {
        showHub();
        if (returnToEditor) { returnToEditor = false; openEditorWindow(); }
      }
    });
    if (replayData && window.BobbyReplays) {
      window.BobbyReplays.attachPlayback(activeGame, replayData, {
        speed: 1,
        onRestart: (rep) => launchReplay(gameDef, rep),
        onExit: () => {
          showHub();
          if (window.BobbyProfileMod && window.BobbyMods.isEnabled('profile-leaderboards')) window.BobbyProfileMod.openLevelSelectModal(gameDef.id);
        }
      });
    }
    activeGame.start();
    requestAnimationFrame(() => applyStageLayout(false));
  }

  function launchReplay(gameDef, replayObj) {
    if (!gameDef || !replayObj || !replayObj.startSpec) return;
    launchGame(gameDef, null, replayObj.startSpec, replayObj);
  }

  btnPlayBack.addEventListener('click', () => {
    const goEd = returnToEditor;
    returnToEditor = false;
    showHub();
    if (goEd) openEditorWindow();
  });
  btnPlayRestart.addEventListener('click', () => { if (activeGame) activeGame.quickRestart(); });
  btnSoftLeft.addEventListener('click', () => { if (activeGame) activeGame.triggerSoftLeft(); });
  btnSoftRight.addEventListener('click', () => { if (activeGame) activeGame.triggerSoftRight(); });

  btnPlayMute.addEventListener('click', () => window.BobbyStage.toggleMute());
  playVol.addEventListener('input', () => window.BobbyAudio.setVolume(parseFloat(playVol.value)));
  playSpeed.addEventListener('change', () => { if (activeGame) activeGame.setSpeed(parseFloat(playSpeed.value)); });
  playRes.addEventListener('change', () => {
    try { localStorage.setItem('bobby_pc_res_mode', playRes.value); } catch (e) {}
    applyStageLayout(true);
  });
  playZoom.addEventListener('change', () => {
    try { localStorage.setItem('bobby_pc_zoom', playZoom.value); } catch (e) {}
    applyStageLayout(true);
  });
  btnPlayFs.addEventListener('click', () => window.BobbyStage.toggleFullscreen());

  let resizeRaf = 0;
  function scheduleResizeLayout() {
    if (viewPlay.hidden || !activeGame) return;
    // Always recompute layout & HiDPI renderScale on resize
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => applyStageLayout(false));
  }
  window.addEventListener('resize', scheduleResizeLayout);
  document.addEventListener('fullscreenchange', () => {
    setTimeout(scheduleResizeLayout, 60);
  });

  playCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function forwardPointer(type, e) {
    if (!activeGame) return;
    if (window.BobbyReplays && window.BobbyReplays.isPlaying(activeGame)) return;
    const m = mapClientToCanvas(e.clientX, e.clientY);
    const handled = window.BobbyMods.emit('onCanvasPointer', activeGame.gameId, activeGame, {
      type,
      lx: m.lx,
      ly: m.ly,
      scaleX: m.scaleX,
      scaleY: m.scaleY,
      button: e.button,
      clientX: e.clientX,
      clientY: e.clientY,
      deltaY: e.deltaY || 0,
      ctrlKey: !!e.ctrlKey
    });
    if (handled === true) return true;
    if (type === 'mousedown') {
      activeGame.handleCanvasClick(m.lx, m.ly, e.button);
      return true;
    }
    return false;
  }

  playCanvas.addEventListener('mousedown', (e) => {
    if (e.button === 1) e.preventDefault();
    forwardPointer('mousedown', e);
  });
  window.addEventListener('mousemove', (e) => {
    if (!viewPlay.hidden && activeGame) forwardPointer('mousemove', e);
  });
  window.addEventListener('mouseup', (e) => {
    if (!viewPlay.hidden && activeGame) forwardPointer('mouseup', e);
  });
  playCanvas.addEventListener('mouseleave', (e) => {
    if (!viewPlay.hidden && activeGame) forwardPointer('mouseleave', e);
  });
  playCanvas.addEventListener('wheel', (e) => {
    if (!viewPlay.hidden && activeGame) {
      if (forwardPointer('wheel', e)) e.preventDefault();
    }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (!jarModal.hidden) { closeJarModal(); return; }
      if (bulkKeysModal && !bulkKeysModal.hidden) { closeBulkKeysModal(); return; }
      if (!jsonModal.hidden) { jsonModal.hidden = true; return; }
      if (!dlcModal.hidden) { dlcModal.hidden = true; return; }
      if (!modsModal.hidden) { modsModal.hidden = true; return; }
      if (!viewPlay.hidden && window.BobbyReplays && window.BobbyReplays.isPlaying()) {
        e.preventDefault();
        const gid = activeGame ? activeGame.gameId : 'b1';
        window.BobbyReplays.stopPlayback();
        showHub();
        if (window.BobbyProfileMod && window.BobbyMods.isEnabled('profile-leaderboards')) window.BobbyProfileMod.openLevelSelectModal(gid);
        return;
      }
    }
    if (!viewPlay.hidden && activeGame && jarModal.hidden && (!bulkKeysModal || bulkKeysModal.hidden) && legalModal.hidden && editionModal.hidden && !(window.BobbyProfileMod && window.BobbyProfileMod.isAnyModalOpen()) && jsonModal.hidden && dlcModal.hidden && modsModal.hidden && viewEditor.hidden) {
      if (window.BobbyReplays && window.BobbyReplays.isPlaying(activeGame)) {
        if (e.code === 'Space' && !e.repeat) { e.preventDefault(); window.BobbyReplays.togglePause(); return; }
        if (e.code === 'KeyR' && !e.repeat) { e.preventDefault(); window.BobbyReplays.restartPlayback(); return; }
        if (e.code === 'KeyF' && !e.repeat) { e.preventDefault(); window.BobbyStage.toggleFullscreen(); return; }
        return;
      }
      const modHandled = window.BobbyMods.emit('onKeyDown', activeGame.gameId, activeGame, e);
      if (modHandled === true) { e.preventDefault(); return; }
      if (activeGame.handleKeyDown(e)) e.preventDefault();
    } else if (!viewEditor.hidden) {
      if (window.BobbyEditor.handleKeyDown(e)) e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (!viewEditor.hidden) {
      window.BobbyEditor.handleKeyUp(e);
      return;
    }
    if (!viewPlay.hidden && activeGame) {
      if (window.BobbyReplays && window.BobbyReplays.isPlaying(activeGame)) return;
      const modHandled = window.BobbyMods.emit('onKeyUp', activeGame.gameId, activeGame, e);
      if (modHandled === true) return;
      activeGame.handleKeyUp(e);
    }
  });

  // ---- Custom JSON Levels ----
  async function playJsonLevel(lvlObj, fromEditor) {
    returnToEditor = !!fromEditor;
    const g = window.BobbyRegistry.getById(lvlObj.game || 'b1') || window.BobbyRegistry.getById('b1');
    if (window.BobbyVault.hasPack(g.id)) launchGame(g, lvlObj);
    else openJarModal(g, lvlObj);
  }

  jsonFileInput.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!Array.isArray(obj.tiles)) throw new Error('В JSON отсутствует массив tiles');
      await window.BobbyVault.saveCustomLevel(obj);
      renderCustomLevels();
      playJsonLevel(obj, false);
    } catch (err) { alert('Ошибка загрузки JSON-уровня: ' + err.message); }
    e.target.value = '';
  });

  async function renderCustomLevels() {
    const list = await window.BobbyVault.listCustomLevels();
    customLevelsList.innerHTML = '';
    if (list.length === 0) {
      customLevelsList.innerHTML = '<div class="empty-note">Нет сохранённых уровней. Нажмите «Редактор уровней (JSON)» или «Играть свой .json».</div>';
      return;
    }
    for (const lvl of list) {
      const row = document.createElement('div');
      row.className = 'lvl-row';
      const gBadge = (lvl.game || 'b1').toUpperCase();
      row.innerHTML = `
        <div class="lvl-info">
          <strong>[${gBadge}] ${lvl.title || 'Без названия'}</strong>
          <span>${lvl.width || 16}×${lvl.height || 16} · ${(lvl.game === 'b5' || String(lvl.game).startsWith('b5_')) ? 'Forever' : (lvl.game === 'b4' ? 'Flower Power' : (lvl.game === 'b3' ? 'Evolution' : (lvl.game === 'b2' ? 'Winterland' : (lvl.mode === 'egg' ? 'Easter Eggs' : 'Carrot Harvest'))))} · ${lvl.author || 'Player'}</span>
        </div>
        <div class="lvl-actions">
          <button class="btn tiny primary" data-act="play">▶ Играть</button>
          <button class="btn tiny" data-act="edit">✏ Править</button>
          <button class="btn tiny danger" data-act="del">✕</button>
        </div>
      `;
      row.querySelector('[data-act="play"]').addEventListener('click', () => playJsonLevel(lvl, false));
      row.querySelector('[data-act="edit"]').addEventListener('click', () => {
        window.BobbyEditor.loadLevelObject(lvl);
        openEditorWindow();
      });
      row.querySelector('[data-act="del"]').addEventListener('click', async () => {
        await window.BobbyVault.deleteCustomLevel(lvl.id);
        renderCustomLevels();
      });
      customLevelsList.appendChild(row);
    }
  }

  // ---- Public Core API for Enhancement Mods ----
  window.BobbyApp = {
    launchGame,
    launchReplay,
    openJarModal,
    openDlcModal,
    attachCoverImage,
    renderHubCards,
    renderDlcModal,
    showHub,
    isJarModalOpen: () => !jarModal.hidden,
    isDlcModalOpen: () => !dlcModal.hidden
  };

  // ---- Mods Modal & Global Enhancement Pack Toggle ----
  const ENHANCEMENT_MOD_IDS = [
    'profile-leaderboards',
    'standard-camera-clean-menu',
    'pc-controls-widescreen',
    'draw-route',
    'russian-translation'
  ];

  const MOD_ICONS = {
    'profile-leaderboards': '🏆',
    'standard-camera-clean-menu': '📷',
    'pc-controls-widescreen': '🖥',
    'draw-route': '✎',
    'russian-translation': '🇷🇺'
  };

  let activeModFilter = 'all';
  let activeModQuery = '';

  function formatModTargets(targets) {
    if (!Array.isArray(targets) || targets.length === 0 || targets.includes('*')) return 'Все 5 частей + 9 DLC';
    return targets.map((t) => String(t).toUpperCase()).join(', ');
  }

  function formatModSource(m, isBuiltin) {
    if (isBuiltin) return 'ZVX Edition';
    if (m.source === 'mods-folder') return 'Папка mods/';
    if (m.source === 'saved-zip' || m.source === 'zip') return 'ZIP-архив';
    if (m.source === 'saved-js' || m.source === 'js') return 'JS-скрипт';
    return m.source || 'Пользовательский';
  }

  function buildModCard(m, isBuiltin) {
    const card = document.createElement('div');
    card.className = 'mod-card'
      + (isBuiltin ? ' builtin-enh' : ' custom-mod')
      + (m.enabled ? ' is-on' : ' is-off');

    const ico = MOD_ICONS[m.id] || '🧩';
    const srcLbl = formatModSource(m, isBuiltin);
    const tgtLbl = formatModTargets(m.targets);

    card.innerHTML = `
      <div class="mod-card-head">
        <span class="mod-card-ico">${ico}</span>
        <div class="mod-card-title-wrap">
          <div class="mod-card-title">
            <strong></strong>
            <span class="mod-ver">v${m.version}</span>
          </div>
          <div class="mod-card-author"></div>
        </div>
        <label class="mod-switch" title="${m.enabled ? 'Отключить мод' : 'Включить мод'}">
          <input type="checkbox" ${m.enabled ? 'checked' : ''}>
          <span class="mod-switch-slider"></span>
        </label>
      </div>
      <div class="mod-card-desc"></div>
      <div class="mod-card-foot">
        <div class="mod-card-tags">
          <span class="mod-pill ${isBuiltin ? 'zvx' : 'custom'}">${srcLbl}</span>
          <span class="mod-pill">${tgtLbl}</span>
        </div>
        ${isBuiltin ? '' : '<button type="button" class="btn tiny danger mod-del-btn">🗑 Удалить</button>'}
      </div>
    `;

    card.querySelector('.mod-card-title strong').textContent = m.name;
    card.querySelector('.mod-card-author').textContent = m.author;
    card.querySelector('.mod-card-desc').textContent = m.description;

    const chk = card.querySelector('.mod-switch input');
    chk.addEventListener('change', (e) => {
      window.BobbyMods.setEnabled(m.id, e.target.checked);
      renderModsList();
    });

    // Clicking anywhere on the card (except interactive buttons/switch) toggles the mod conveniently
    card.addEventListener('click', (e) => {
      if (e.target.closest('.mod-switch') || e.target.closest('button')) return;
      const next = !chk.checked;
      window.BobbyMods.setEnabled(m.id, next);
      renderModsList();
    });

    const delBtn = card.querySelector('.mod-del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!confirm(`Удалить мод «${m.name}»?`)) return;
        await window.BobbyMods.removeMod(m.id);
        renderModsList();
        window.BobbyEditor.refreshAssets();
      });
    }
    return card;
  }

  function renderModsList() {
    const list = window.BobbyMods.list();
    const totalActive = list.filter((m) => m.enabled).length;
    modsBadge.textContent = String(totalActive);
    if (modsActivePill) modsActivePill.textContent = `Активно: ${totalActive} / ${list.length}`;

    const zvxMods = list.filter((m) => ENHANCEMENT_MOD_IDS.includes(m.id));
    const customMods = list.filter((m) => !ENHANCEMENT_MOD_IDS.includes(m.id));
    const enabledEnh = zvxMods.filter((m) => m.enabled).length;

    if (modsCntAll) modsCntAll.textContent = String(list.length);
    if (modsCntZvx) modsCntZvx.textContent = String(zvxMods.length);
    if (modsCntCustom) modsCntCustom.textContent = String(customMods.length);
    if (modsCntEnabled) modsCntEnabled.textContent = String(totalActive);

    if (modsGlobalStatus) {
      if (enabledEnh === zvxMods.length && zvxMods.length > 0) {
        modsGlobalStatus.textContent = `${enabledEnh}/${zvxMods.length} · Полный пакет ZVX Edition`;
        modsGlobalStatus.className = 'mods-global-status full';
      } else if (enabledEnh === 0) {
        modsGlobalStatus.textContent = `0/${zvxMods.length} · Классический режим J2ME`;
        modsGlobalStatus.className = 'mods-global-status classic';
      } else {
        modsGlobalStatus.textContent = `${enabledEnh}/${zvxMods.length} · Выборочная сборка`;
        modsGlobalStatus.className = 'mods-global-status partial';
      }
    }

    const q = activeModQuery.trim().toLowerCase();
    const matchesSearch = (m) => {
      if (!q) return true;
      return (m.name && m.name.toLowerCase().includes(q))
        || (m.description && m.description.toLowerCase().includes(q))
        || (m.author && m.author.toLowerCase().includes(q))
        || (m.id && m.id.toLowerCase().includes(q));
    };

    const filteredZvx = (activeModFilter === 'custom')
      ? []
      : zvxMods.filter((m) => (activeModFilter !== 'enabled' || m.enabled) && matchesSearch(m));
    const filteredCustom = (activeModFilter === 'zvx')
      ? []
      : customMods.filter((m) => (activeModFilter !== 'enabled' || m.enabled) && matchesSearch(m));

    modsListEl.innerHTML = '';

    const appendSection = (title, subtitle, items, isBuiltin, emptyMsg) => {
      const sec = document.createElement('section');
      sec.className = 'mods-section';
      sec.innerHTML = `
        <div class="mods-section-head">
          <h3>${title}</h3>
          <span class="muted">${subtitle}</span>
        </div>
      `;
      if (items.length === 0) {
        if (emptyMsg) {
          const empty = document.createElement('div');
          empty.className = 'mods-empty-box';
          empty.innerHTML = emptyMsg;
          sec.appendChild(empty);
          modsListEl.appendChild(sec);
        }
        return;
      }
      const grid = document.createElement('div');
      grid.className = 'mods-grid';
      for (const m of items) grid.appendChild(buildModCard(m, isBuiltin));
      sec.appendChild(grid);
      modsListEl.appendChild(sec);
    };

    if (activeModFilter !== 'custom') {
      appendSection(
        '✨ Модули ZVX Edition',
        `Включено ${enabledEnh} из ${zvxMods.length} · клик по карточке переключает модуль`,
        filteredZvx,
        true,
        q ? 'Среди модулей ZVX Edition ничего не найдено.' : (activeModFilter === 'enabled' ? 'Все модули ZVX Edition сейчас выключены.' : '')
      );
    }

    if (activeModFilter !== 'zvx') {
      const showCustomEmpty = (activeModFilter === 'custom') || (customMods.length === 0 && !q && activeModFilter === 'all');
      appendSection(
        '🔌 Пользовательские моды и патчи',
        `${customMods.length} установлено`,
        filteredCustom,
        false,
        showCustomEmpty
          ? 'Сторонних модов пока нет. Перетащите <code>.js</code> или <code>.zip</code> файл прямо в это окно или нажмите <strong>«+ Загрузить .js / .zip»</strong> сверху.'
          : (q ? 'Среди пользовательских модов ничего не найдено.' : '')
      );
    }

    if (modsListEl.children.length === 0) {
      modsListEl.innerHTML = '<div class="mods-empty-box">По выбранному фильтру моды не найдены.</div>';
    }
  }

  if (btnModsAllOn) {
    btnModsAllOn.addEventListener('click', () => {
      window.BobbyMods.setManyEnabled(ENHANCEMENT_MOD_IDS, true);
      renderModsList();
    });
  }
  if (btnModsAllOff) {
    btnModsAllOff.addEventListener('click', () => {
      window.BobbyMods.setManyEnabled(ENHANCEMENT_MOD_IDS, false);
      renderModsList();
    });
  }

  // ---- Post-Terminal Legal Notice & Edition Picker (Classic vs ZVX Edition) ----
  const LS_LEGAL_OK = 'bc_engine_legal_accepted_v1';
  const LS_EDITION = 'bc_engine_edition_v1';

  function hasAcceptedLegal() {
    try { return localStorage.getItem(LS_LEGAL_OK) === '1'; } catch (e) { return false; }
  }
  function hasChosenEdition() {
    try {
      const v = localStorage.getItem(LS_EDITION);
      return v === 'classic' || v === 'zvx';
    } catch (e) { return false; }
  }

  function startOnboardingFlow(forceBoth) {
    if (forceBoth || !hasAcceptedLegal()) {
      if (editionModal) editionModal.hidden = true;
      if (legalModal) legalModal.hidden = false;
      return;
    }
    if (!hasChosenEdition()) {
      if (editionModal) editionModal.hidden = false;
    }
  }

  if (btnLegalAgree) {
    btnLegalAgree.addEventListener('click', () => {
      if (legalRemember && legalRemember.checked) {
        try { localStorage.setItem(LS_LEGAL_OK, '1'); } catch (e) {}
      }
      if (legalModal) legalModal.hidden = true;
      // Immediately proceed to Classic vs ZVX Edition choice!
      if (editionModal) editionModal.hidden = false;
    });
  }

  function applyEditionChoice(edition) {
    const isZvx = (edition === 'zvx');
    window.BobbyMods.setManyEnabled(ENHANCEMENT_MOD_IDS, isZvx);
    if (editionRemember && editionRemember.checked) {
      try { localStorage.setItem(LS_EDITION, isZvx ? 'zvx' : 'classic'); } catch (e) {}
    } else {
      try { localStorage.removeItem(LS_EDITION); } catch (e) {}
    }
    if (editionModal) editionModal.hidden = true;
    renderModsList();
    renderHubCards();
  }

  if (btnChooseClassic) btnChooseClassic.addEventListener('click', () => applyEditionChoice('classic'));
  if (btnChooseZvx) btnChooseZvx.addEventListener('click', () => applyEditionChoice('zvx'));

  if (btnOpenOnboarding) {
    btnOpenOnboarding.addEventListener('click', () => {
      modsModal.hidden = true;
      startOnboardingFlow(true);
    });
  }

  btnOpenMods.addEventListener('click', () => { renderModsList(); modsModal.hidden = false; });
  btnModsClose.addEventListener('click', () => { modsModal.hidden = true; });
  modsModal.addEventListener('click', (e) => { if (e.target === modsModal) modsModal.hidden = true; });

  async function installModFiles(fileList) {
    const arr = Array.from(fileList || []);
    if (!arr.length) return;
    for (const f of arr) {
      try { await window.BobbyMods.installFile(f, true); }
      catch (err) { alert(`Ошибка установки мода ${f.name}: ` + err.message); }
    }
    renderModsList();
    window.BobbyEditor.refreshAssets();
  }

  modFileInput.addEventListener('change', async (e) => {
    await installModFiles(e.target.files);
    e.target.value = '';
  });

  document.querySelectorAll('[data-mod-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeModFilter = btn.dataset.modFilter || 'all';
      document.querySelectorAll('[data-mod-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderModsList();
    });
  });

  if (modsSearchInput) {
    modsSearchInput.addEventListener('input', () => {
      activeModQuery = modsSearchInput.value || '';
      renderModsList();
    });
  }

  if (modsModalBox && modsDropOverlay) {
    let dragDepth = 0;
    modsModalBox.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragDepth++;
      modsDropOverlay.hidden = false;
    });
    modsModalBox.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    modsModalBox.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) modsDropOverlay.hidden = true;
    });
    modsModalBox.addEventListener('drop', async (e) => {
      e.preventDefault();
      dragDepth = 0;
      modsDropOverlay.hidden = true;
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        await installModFiles(e.dataTransfer.files);
      }
    });
  }

  // ---- Boot ----
  (async function boot() {
    const bb = window.BobbyBoot;
    const runStep = async (tag, label, fn) => {
      if (bb && typeof bb.runStep === 'function') return bb.runStep(tag, label, fn);
      return fn();
    };
    try {
      await runStep('MODS', 'mods/manifest.json & IndexedDB моды', async () => {
        await window.BobbyMods.init();
        const cnt = window.BobbyMods.list().filter((m) => m.enabled).length;
        return `активно ${cnt}`;
      });
      await runStep('JARS', 'IndexedDB: кэшированные .jar-ключи', async () => {
        await window.BobbyVault.hydrateCachedJars();
        const mainCnt = window.BobbyRegistry.getAll().filter((g) => window.BobbyVault.hasPack(g.id)).length;
        const dlcCnt = window.BobbyRegistry.getDlcsFor('b5').filter((d) => window.BobbyVault.hasPack(d.id)).length;
        return `${mainCnt}/5 + ${dlcCnt}/9 DLC`;
      });
      await runStep('TITL', 'Титульные экраны Logos/titles/', async () => {
        await window.BobbyVault.loadExternalTitles();
        const cnt = window.BobbyRegistry.getAll().filter((g) => !!window.BobbyVault.getCustomTitle(g.id)).length;
        return `${cnt}/5 HD`;
      });
      await runStep('REPL', 'База записей прохождений (IndexedDB)', async () => {
        if (window.BobbyReplays) await window.BobbyReplays.init();
        return 'готово';
      });
      await runStep('EDIT', 'Инициализация полноэкранного редактора', async () => {
        window.BobbyEditor.init({
          onTest(lvlObj) { playJsonLevel(lvlObj, true); }
        });
        return 'готово';
      });
      renderModsList();
      showHub();
      if (bb && typeof bb.setOnDone === 'function') {
        bb.setOnDone(() => startOnboardingFlow(false));
      } else {
        startOnboardingFlow(false);
      }
      if (bb && typeof bb.complete === 'function') bb.complete();
    } catch (err) {
      console.error('[BobbyHub] Boot error:', err);
      if (hubStatus) hubStatus.textContent = 'Ошибка запуска: ' + (err && err.message ? err.message : String(err));
      try { renderHubCards(); } catch (e2) {}
      if (bb && typeof bb.completeWithWarning === 'function') {
        bb.completeWithWarning(err && err.message ? err.message : String(err));
      }
    }
  })();
})();
