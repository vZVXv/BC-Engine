// Bobby Carrot Collection — Mod & Patch Manager (folder mods/ + IndexedDB persistence)
window.BobbyMods = (function () {
  const registered = new Map(); // id -> mod descriptor
  const assetFiles = new Map(); // `${gameId}|${normPath}` -> Uint8Array
  const assetImages = new Map(); // `${gameId}|${normPath}` -> HTMLImageElement
  let enabledMap = {};

  try {
    enabledMap = JSON.parse(localStorage.getItem('bobby_mods_enabled') || '{}');
  } catch (e) { enabledMap = {}; }

  function saveEnabled() {
    localStorage.setItem('bobby_mods_enabled', JSON.stringify(enabledMap));
  }

  function isEnabled(id) {
    return enabledMap[id] !== false;
  }

  function setEnabled(id, val) {
    enabledMap[id] = !!val;
    saveEnabled();
    if (window.BobbyStage && typeof window.BobbyStage.onModToggled === 'function') {
      window.BobbyStage.onModToggled(id, !!val);
    }
  }

  function setManyEnabled(ids, val) {
    if (!Array.isArray(ids)) return;
    const b = !!val;
    for (const id of ids) {
      if (registered.has(id)) enabledMap[id] = b;
    }
    saveEnabled();
    if (window.BobbyStage && typeof window.BobbyStage.onModToggled === 'function') {
      for (const id of ids) {
        if (registered.has(id)) window.BobbyStage.onModToggled(id, b);
      }
    }
  }

  function register(mod) {
    if (!mod || !mod.id) throw new Error('Мод должен иметь уникальный id');
    const entry = {
      id: String(mod.id),
      name: mod.name || mod.id,
      version: mod.version || '1.0',
      author: mod.author || 'Community',
      description: mod.description || '',
      targets: Array.isArray(mod.targets) ? mod.targets : ['*'],
      priority: typeof mod.priority === 'number' ? mod.priority : 0,
      source: mod._source || 'local',
      hooks: mod.hooks || {},
      assets: mod.assets || null
    };
    if (!(entry.id in enabledMap)) enabledMap[entry.id] = true;
    registered.set(entry.id, entry);
    saveEnabled();
    return entry;
  }

  function targetsGame(mod, gameId) {
    return mod.targets.includes('*') || mod.targets.includes(gameId);
  }

  const EVENT_HOOKS = new Set(['onCanvasPointer', 'onKeyDown', 'onKeyUp', 'onDrawMenu', 'onDrawTitleOverlay', 'onDrawBlend', 'onUpdateCamera', 'onHubCardClick']);

  function getOrderedMods() {
    return Array.from(registered.values()).sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }

  function emit(hookName, gameId, ctx, arg1, arg2, arg3) {
    const isEventHook = EVENT_HOOKS.has(hookName);
    let result = isEventHook ? false : arg1;
    for (const mod of getOrderedMods()) {
      if (!isEnabled(mod.id) || !targetsGame(mod, gameId)) continue;
      const fn = mod.hooks && mod.hooks[hookName];
      if (typeof fn === 'function') {
        try {
          if (isEventHook) {
            const handled = fn(ctx, arg1, arg2, arg3);
            if (handled === true) return true;
          } else {
            const r = fn(ctx, result, arg2, arg3);
            if (r !== undefined) result = r;
          }
        } catch (err) {
          console.error(`[BobbyMod:${mod.id}] error in ${hookName}:`, err);
        }
      }
    }
    return result;
  }

  async function mountAssetOverride(gameId, normPath, uint8) {
    const key = `${gameId}|${normPath}`;
    assetFiles.set(key, uint8);
    if (normPath.endsWith('.png') || normPath.endsWith('.gif') || normPath.endsWith('.jpg')) {
      const img = await window.BobbyVault.decodeImage(uint8);
      if (img) assetImages.set(key, img);
    }
  }

  function getAssetFile(gameId, normPath) {
    return assetFiles.get(`${gameId}|${normPath}`) || assetFiles.get(`*|${normPath}`) || null;
  }

  function getAssetImage(gameId, normPath) {
    return assetImages.get(`${gameId}|${normPath}`) || assetImages.get(`*|${normPath}`) || null;
  }

  function executeJsMod(code, filename, sourceTag) {
    const prevKeys = new Set(registered.keys());
    const fn = new Function('BobbyMods', 'BobbyRegistry', 'BobbyVault', code);
    fn(window.BobbyMods, window.BobbyRegistry, window.BobbyVault);
    for (const [id, m] of registered.entries()) {
      if (!prevKeys.has(id)) {
        m.source = sourceTag || filename;
        m._filename = filename;
      }
    }
  }

  async function installFile(file, persist = true) {
    const name = file.name || 'mod';
    const lower = name.toLowerCase();

    if (lower.endsWith('.js')) {
      const code = await file.text();
      executeJsMod(code, name, 'user-js');
      if (persist) {
        await window.BobbyVault.dbPut(window.BobbyVault.STORES.MODS, 'js:' + name, {
          type: 'js', name, code, savedAt: Date.now()
        });
      }
      return { kind: 'js', name };
    }

    if (lower.endsWith('.zip')) {
      const buf = await file.arrayBuffer();
      const extracted = await window.JarReader.extract(buf);
      let meta = { id: 'patch_' + name.replace(/[^a-z0-9]/gi, '_'), name, version: '1.0', author: 'Patch', description: 'ZIP-патч ресурсов / кода', targets: ['*'] };
      let modJsCode = null;
      const fileEntries = [];
      for (const [k, data] of extracted.files.entries()) {
        const norm = window.BobbyVault.normalizePath(k);
        if (norm === 'mod.json' || norm.endsWith('/mod.json')) {
          try { meta = Object.assign(meta, JSON.parse(new TextDecoder('utf-8').decode(data))); } catch (e) {}
        } else if (norm === 'mod.js' || norm.endsWith('/mod.js')) {
          modJsCode = new TextDecoder('utf-8').decode(data);
        } else {
          const slashIdx = norm.indexOf('/'); const clean = slashIdx >= 0 ? norm.slice(slashIdx + 1) : norm;
          fileEntries.push([norm, data]);
          if (clean && clean !== norm) fileEntries.push([clean, data]);
        }
      }
      const target = (meta.targets && meta.targets[0]) || '*';
      for (const [p, data] of fileEntries) {
        await mountAssetOverride(target, p, data);
      }
      if (modJsCode) {
        executeJsMod(modJsCode, name, 'user-zip');
      } else {
        register(Object.assign({}, meta, { _source: 'user-zip' }));
      }
      if (persist) {
        await window.BobbyVault.dbPut(window.BobbyVault.STORES.MODS, 'zip:' + name, {
          type: 'zip', name, buf, savedAt: Date.now()
        });
      }
      return { kind: 'zip', name, files: fileEntries.length };
    }

    throw new Error('Поддерживаются моды и патчи в форматах .js и .zip');
  }

  async function removeMod(id) {
    const m = registered.get(id);
    registered.delete(id);
    delete enabledMap[id];
    saveEnabled();
    if (m && m._filename) {
      await window.BobbyVault.dbDelete(window.BobbyVault.STORES.MODS, 'js:' + m._filename);
      await window.BobbyVault.dbDelete(window.BobbyVault.STORES.MODS, 'zip:' + m._filename);
    }
  }

  // Auto-load mods from mods/manifest.json (works on HTTP/localhost) + hydrate IndexedDB mods
  async function init() {
    // 1. Try loading mods/manifest.json from mods/ folder
    try {
      const resp = await fetch('mods/manifest.json', { cache: 'no-store' });
      if (resp.ok) {
        const manifest = await resp.json();
        const list = Array.isArray(manifest.mods) ? manifest.mods : [];
        for (const item of list) {
          const filePath = typeof item === 'string' ? item : item.file;
          if (!filePath) continue;
          const baseId = filePath.split('/').pop().replace(/\.js$/i, '');
          if (registered.has(baseId)) continue;
          try {
            const r2 = await fetch('mods/' + filePath.replace(/^\/+/, ''), { cache: 'no-store' });
            if (r2.ok && filePath.endsWith('.js')) {
              const code = await r2.text();
              executeJsMod(code, filePath, 'mods-folder');
            }
          } catch (e2) {
            console.warn('[BobbyMods] Could not load mods/' + filePath, e2);
          }
        }
      }
    } catch (e) {
      // Expected on file:// protocol — user can load mods manually via button
    }

    // 2. Hydrate user-installed mods from IndexedDB
    const saved = await window.BobbyVault.dbGetAllEntries(window.BobbyVault.STORES.MODS);
    for (const [, rec] of saved) {
      try {
        if (rec.type === 'js' && rec.code) {
          executeJsMod(rec.code, rec.name, 'saved-js');
        } else if (rec.type === 'zip' && rec.buf) {
          const fakeFile = { name: rec.name, arrayBuffer: async () => rec.buf };
          await installFile(fakeFile, false);
        }
      } catch (e) {
        console.warn('[BobbyMods] Failed to hydrate mod', rec.name, e);
      }
    }
  }

  function list() {
    return Array.from(registered.values()).map((m) => Object.assign({}, m, { enabled: isEnabled(m.id) }));
  }

  return { init, register, list, isEnabled, setEnabled, setManyEnabled, emit, installFile, removeMod, getAssetFile, getAssetImage };
})();
