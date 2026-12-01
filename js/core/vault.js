// Unified IndexedDB Vault for per-game JAR keys (Parts 1–5 + 9 DLCs), Mods, Custom Levels & Cross-Part Asset Pool
window.BobbyVault = (function () {
  const DB_NAME = 'BobbyCarrotCollectionDB';
  const DB_VER = 2;
  const STORES = { JARS: 'jars', MODS: 'mods', LEVELS: 'levels', PREVIEWS: 'previews', REPLAYS: 'replays' };
  const loadedPacks = new Map();
  const externalTitles = new Map();

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORES.JARS)) db.createObjectStore(STORES.JARS);
        if (!db.objectStoreNames.contains(STORES.MODS)) db.createObjectStore(STORES.MODS);
        if (!db.objectStoreNames.contains(STORES.LEVELS)) db.createObjectStore(STORES.LEVELS);
        if (!db.objectStoreNames.contains(STORES.PREVIEWS)) db.createObjectStore(STORES.PREVIEWS);
        if (!db.objectStoreNames.contains(STORES.REPLAYS)) db.createObjectStore(STORES.REPLAYS);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { try { db.close(); } catch (e) {} };
        resolve(db);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function dbPut(store, key, val) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(val, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  async function dbGet(store, key) {
    const db = await openDB();
    return new Promise((res) => {
      const q = db.transaction(store, 'readonly').objectStore(store).get(key);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => res(null);
    });
  }
  async function dbDelete(store, key) {
    const db = await openDB();
    return new Promise((res) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    });
  }
  async function dbGetAllEntries(store) {
    const db = await openDB();
    return new Promise((res) => {
      const out = [];
      const cur = db.transaction(store, 'readonly').objectStore(store).openCursor();
      cur.onsuccess = (e) => {
        const c = e.target.result;
        if (c) { out.push([c.key, c.value]); c.continue(); }
        else res(out);
      };
      cur.onerror = () => res(out);
    });
  }

  function decodeImage(uint8) {
    return new Promise((resolve) => {
      const blob = new Blob([uint8], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  function normalizePath(p) { return String(p || '').replace(/^\/+/, '').toLowerCase(); }

  // Parse Bobby Carrot 4 variable-length .dat chunked episodes
  function parseBc4DatFile(data) {
    const out = [];
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let pos = 0;
    while (pos + 2 <= data.length) {
      const chunkLen = view.getUint16(pos); pos += 2;
      if (chunkLen < 4 || pos + chunkLen > data.length) break;
      const end = pos + chunkLen;
      let p = pos;
      const w = data[p++];
      const h = data[p++];
      if (w < 4 || h < 4 || w > 64 || h > 64 || p + w * h > end) break;
      const tiles = [];
      for (let y = 0; y < h; y++) {
        const row = [];
        for (let x = 0; x < w; x++) row.push(data[p++]);
        tiles.push(row);
      }
      const rafts = [];
      if (p < end) {
        const rc = data[p++];
        for (let i = 0; i < rc && p + 2 <= end; i++) {
          const rx = data[p++], ry = data[p++];
          rafts.push({ x: rx, y: ry });
        }
      }
      const overlays = {};
      if (p < end) {
        const oc = data[p++];
        const rawOv = [];
        for (let i = 0; i < oc && p + 3 <= end; i++) {
          let ot = data[p++];
          const a = data[p++], b = data[p++];
          if (ot === 102) ot = 1;
          else if (ot === 101) ot = 2;
          else if (ot === 100) ot = 3;
          rawOv.push({ ot, a, b });
        }
        // Auto-detect (x, y) vs (y, x) overlay coordinate order against the tile grid
        const scoreOrder = (xFirst) => {
          let sc = 0;
          for (const it of rawOv) {
            const ox = xFirst ? it.a : it.b;
            const oy = xFirst ? it.b : it.a;
            if (ox < 0 || oy < 0 || ox >= w || oy >= h) { sc -= 1000; continue; }
            const t = tiles[oy][ox];
            if (it.ot === 3) { // Lawnmower: sits on parking (70) or walkable grass (41..98)
              if (t === 70) sc += 120;
              else if (t >= 41 && t <= 98) sc += 25;
              else sc -= 80;
            } else if (it.ot === 2) { // Golden seed: walkable or tall grass (1, 12)
              if (t === 1 || t === 12 || (t >= 41 && t <= 98)) sc += 8;
              else if (t === 0 || (t >= 32 && t <= 36)) sc -= 30;
            } else if (it.ot === 1) { // Stone blocker
              if (t >= 41 && t <= 98) sc += 4;
            }
          }
          return sc;
        };
        const useXFirst = rawOv.length > 0 && scoreOrder(true) > scoreOrder(false);
        for (const it of rawOv) {
          const ox = useXFirst ? it.a : it.b;
          const oy = useXFirst ? it.b : it.a;
          if (ox >= 0 && oy >= 0 && ox < w && oy < h) {
            overlays[`${oy},${ox}`] = it.ot;
          }
        }
      }
      out.push({ width: w, height: h, tiles, rafts, overlays });
      pos = end;
    }
    return out;
  }

  // Parse Bobby Carrot 5 (and DLCs!) chunked .dat episode files (chunk 0 = header, chunks 1..N = levels)
  function parseBc5DatFile(data) {
    const dec = new TextDecoder('utf-8');
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let pos = 0;
    const result = { header: null, levels: [] };

    // Chunk 0: Episode metadata header (or dummy for 00.dat)
    if (pos + 2 <= data.length) {
      const hdrLen = view.getUint16(pos); pos += 2;
      if (pos + hdrLen <= data.length) {
        const hEnd = pos + hdrLen;
        let hp = pos;
        const diff = hp < hEnd ? data[hp++] : 1;
        const langs = [];
        for (let li = 0; li < 6 && hp + 2 <= hEnd; li++) {
          const l1 = view.getUint16(hp); hp += 2;
          if (hp + l1 > hEnd) break;
          const name = dec.decode(data.subarray(hp, hp + l1)); hp += l1;
          if (hp + 2 > hEnd) { langs.push({ name, outro: '' }); break; }
          const l2 = view.getUint16(hp); hp += 2;
          if (hp + l2 > hEnd) { langs.push({ name, outro: '' }); break; }
          const outro = dec.decode(data.subarray(hp, hp + l2)); hp += l2;
          langs.push({ name, outro });
        }
        result.header = { diff, langs };
        pos = hEnd;
      }
    }

    // Chunks 1..N: Level grids + dynamic objects + overlays
    while (pos + 2 <= data.length) {
      const chunkLen = view.getUint16(pos); pos += 2;
      if (chunkLen < 4 || pos + chunkLen > data.length) break;
      const end = pos + chunkLen;
      let p = pos;
      const w = data[p++];
      const h = data[p++];
      if (w < 4 || h < 4 || w > 64 || h > 64 || p + w * h > end) { pos = end; continue; }
      const tiles = [];
      for (let y = 0; y < h; y++) {
        const row = [];
        for (let x = 0; x < w; x++) row.push((data[p++] << 24) >> 24);
        tiles.push(row);
      }
      const dynCount = p < end ? data[p++] : 0;
      const objCount = (p + 2 <= end) ? view.getUint16(p) : 0;
      p += 2;
      const dynamics = [];
      const overlays = {};
      for (let i = 0; i < objCount && p + 3 <= end; i++) {
        const b = (data[p++] << 24) >> 24;
        const ox = data[p++];
        const oy = data[p++];
        if (b === -32 || b === -31 || b === -30 || b === -20) {
          dynamics.push({ type: b, x: ox, y: oy });
        } else {
          overlays[`${oy},${ox}`] = b;
          if (b === -41) { overlays[`${oy},${ox + 1}`] = -40; overlays[`${oy},${ox + 2}`] = -39; }
          else if (b === -38) { overlays[`${oy + 1},${ox}`] = -22; }
          else if (b === -37) { overlays[`${oy + 1},${ox}`] = -21; }
          else if (b === -25) { overlays[`${oy + 1},${ox}`] = -9; }
        }
      }
      result.levels.push({ width: w, height: h, tiles, dynamics, overlays, dynCount });
      pos = end;
    }
    return result;
  }

  async function mountJarPack(gameId, filename, buf, extracted, keyInfo, persist) {
    if (persist) {
      await dbPut(STORES.JARS, gameId, { gameId, filename, buf, keyInfo, savedAt: Date.now() });
    }
    const files = new Map();
    const images = new Map();
    const blmLevels = new Map();
    const bc4Levels = new Map();
    const bc5Levels = new Map();
    const imgTasks = [];
    const isB5 = (gameId === 'b5' || gameId.startsWith('b5_'));

    for (const [rawName, data] of extracted.files.entries()) {
      const norm = normalizePath(rawName);
      files.set(norm, data);
      if (norm === 'logo.png' || norm.endsWith('/logo.png')) {
        continue;
      }
      if (norm.endsWith('.png') || norm.endsWith('.gif') || norm.endsWith('.jpg')) {
        imgTasks.push(decodeImage(data).then((img) => { if (img) images.set(norm, img); }));
      } else if (norm.endsWith('.blm')) {
        blmLevels.set(norm, data);
      } else if (/^\d\d\.dat$/.test(norm)) {
        const epNum = parseInt(norm.slice(0, 2), 10);
        if (isB5) {
          const parsed = parseBc5DatFile(data);
          for (let k = 0; k < parsed.levels.length; k++) {
            const lbl = epNum === 0 ? `special-${k + 1}` : `ep${epNum}-lv${k + 1 < 10 ? '0' + (k + 1) : (k + 1)}`;
            bc5Levels.set(lbl, parsed.levels[k]);
          }
        } else if (gameId === 'b4') {
          const parsed = parseBc4DatFile(data);
          for (let k = 0; k < parsed.length; k++) {
            const lbl = epNum === 99 ? (k === 0 ? 'shop' : `minigame-${k}`) : `ep${epNum + 1}-lv${k + 1 < 10 ? '0' + (k + 1) : (k + 1)}`;
            bc4Levels.set(lbl, parsed[k]);
          }
        } else if (data.length >= 260 && (data.length % 260) === 0) {
          const count = Math.floor(data.length / 260);
          for (let k = 0; k < count; k++) {
            const slice = data.subarray(k * 260, (k + 1) * 260);
            const lbl = epNum === 0 ? `bonus-${k + 1}` : `ep${epNum}-lv${k + 1 < 10 ? '0' + (k + 1) : (k + 1)}`;
            blmLevels.set(lbl, slice);
          }
        }
      }
    }
    await Promise.all(imgTasks);

    const def = window.BobbyRegistry.getById(gameId);
    let tilesetImg = null, tilesetName = null;
    if (def && def.tilesetCandidates) {
      for (const cand of def.tilesetCandidates) {
        if (images.has(cand)) { tilesetImg = images.get(cand); tilesetName = cand; break; }
      }
    }
    if (!tilesetImg) {
      let bestArea = 0;
      for (const [nm, img] of images.entries()) {
        if (nm.includes('title') || nm.includes('end') || nm.includes('logo')) continue;
        const area = img.naturalWidth * img.naturalHeight;
        if (img.naturalWidth >= 64 && img.naturalHeight >= 48 && area > bestArea) {
          bestArea = area; tilesetImg = img; tilesetName = nm;
        }
      }
    }

    // Exact tileSize detection:
    // BC1/BC2 = 16px (128w, 8 cols), BC4 = 24px (192w, 8 cols), BC3 = 32px (256w, 8 cols), BC5/DLC = 32px (512w, 16 cols)
    let tileSize = (def && def.tileSize) || 16;
    if (tilesetImg) {
      if (tilesetImg.naturalWidth === 512 || tilesetImg.naturalWidth === 256) tileSize = 32;
      else if (tilesetImg.naturalWidth === 192) tileSize = 24;
      else if (tilesetImg.naturalWidth === 128) tileSize = 16;
    }

    const tileCols = tilesetImg ? Math.max(1, Math.floor(tilesetImg.naturalWidth / tileSize)) : (isB5 ? 16 : 8);
    const tileRows = tilesetImg ? Math.max(1, Math.floor(tilesetImg.naturalHeight / tileSize)) : 8;

    const pack = {
      gameId, filename, keyInfo, files, images, blmLevels, bc4Levels, bc5Levels,
      tilesetImg, tilesetName, tileSize, tileCols, tileRows,
      tileCount: tileCols * tileRows
    };
    loadedPacks.set(gameId, pack);
    return pack;
  }

  async function hydrateCachedJars() {
    const rows = await dbGetAllEntries(STORES.JARS);
    const results = [];
    for (const [gameId, rec] of rows) {
      if (!rec || !rec.buf) continue;
      const def = window.BobbyRegistry.getById(gameId);
      if (!def) continue;
      try {
        const extracted = await window.JarReader.extract(rec.buf);
        const keyInfo = window.JarReader.verifyBobbyJar(extracted, def);
        results.push(await mountJarPack(gameId, rec.filename, rec.buf, extracted, keyInfo, false));
      } catch (e) { console.warn('[Vault] Failed to hydrate JAR for', gameId, e); }
    }
    return results;
  }

  async function removeJar(gameId) { loadedPacks.delete(gameId); await dbDelete(STORES.JARS, gameId); }
  function getPack(gameId) { return loadedPacks.get(gameId) || null; }
  function getAllPacks() { return Array.from(loadedPacks.values()); }
  function hasPack(gameId) { return loadedPacks.has(gameId); }

  function probeExternalImage(url) {
    if (window.BobbyBoot && window.BobbyBoot.preloadedImages && window.BobbyBoot.preloadedImages.has(url)) {
      return Promise.resolve(window.BobbyBoot.preloadedImages.get(url));
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if ((img.naturalWidth || img.width) > 0) resolve(img);
        else resolve(null);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function loadExternalTitles() {
    if (!window.BobbyRegistry) return;
    const all = window.BobbyRegistry.getAllIncludingDlcs();
    const urlCache = new Map();
    const fetchUrl = (u) => {
      if (!urlCache.has(u)) urlCache.set(u, probeExternalImage(u));
      return urlCache.get(u);
    };
    await Promise.all(all.map(async (g) => {
      const cands = Array.isArray(g.titleCandidates) ? g.titleCandidates : [];
      for (const u of cands) {
        const img = await fetchUrl(u);
        if (img) {
          img._isCustomTitle = true;
          img._customTitleUrl = u;
          externalTitles.set(g.id, img);
          break;
        }
      }
    }));
  }

  function getCustomTitle(gameId) {
    return externalTitles.get(gameId) || null;
  }

  // Draws either an external custom title (Logos/titles/titleN.png) scaled cleanly to canvas
  // or the original J2ME title.png from the .jar at native 1:1 pixels.
  function drawTitleImage(ctx, img, w, h, opts = {}) {
    if (!img) return null;
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;

    if (!img._isCustomTitle) {
      const dx = (w - iw) >> 1;
      let dy;
      if (opts.alignBottom) dy = h - ih;
      else if (opts.isB5) dy = Math.max(8, Math.floor(((opts.viewH || h) - ih - 80) / 2));
      else if (opts.logoOverlay) dy = Math.floor((h - ih) / 3);
      else dy = (h - ih) >> 1;
      ctx.drawImage(img, dx, dy);
      return { x: dx, y: dy, w: iw, h: ih, fullCover: false };
    }

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';

    const imgAspect = iw / ih;
    const viewH = opts.viewH || h;
    let dw, dh, dx, dy, fullCover = false;

    if (opts.logoOverlay && imgAspect >= 1.9) {
      // Wide transparent logo banner floating over animated grass/clouds (BC4/BC5)
      const maxW = w * 0.84;
      const maxH = viewH * 0.44;
      const sc = Math.min(maxW / iw, maxH / ih);
      dw = Math.round(iw * sc);
      dh = Math.round(ih * sc);
      dx = (w - dw) >> 1;
      dy = opts.isB5 ? Math.max(8, Math.floor((viewH - dh - 72) / 2)) : Math.floor((h - dh) / 3);
    } else {
      // Full-screen title artwork: use cover when aspect is close (zero black bars!), else contain
      const viewAspect = w / Math.max(1, h);
      const diff = Math.abs(imgAspect - viewAspect) / Math.max(0.01, imgAspect);
      const sc = diff <= 0.16 ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
      dw = Math.round(iw * sc);
      dh = Math.round(ih * sc);
      dx = Math.round((w - dw) / 2);
      dy = Math.round((h - dh) / 2);
      fullCover = true;
    }

    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.imageSmoothingEnabled = prevSmooth;
    return { x: dx, y: dy, w: dw, h: dh, fullCover };
  }

  function getImageWithMods(pack, path) {
    const norm = normalizePath(path);
    if (norm === 'logo.png' || norm.endsWith('/logo.png')) return null;
    if (window.BobbyMods) {
      const modImg = window.BobbyMods.getAssetImage(pack.gameId, norm);
      if (modImg) return modImg;
    }
    if (norm === 'title.png') {
      const extTitle = externalTitles.get(pack.gameId);
      if (extTitle) return extTitle;
    }
    return pack.images.get(norm) || null;
  }

  function getFileWithMods(pack, path) {
    const norm = normalizePath(path);
    if (window.BobbyMods) {
      const modFile = window.BobbyMods.getAssetFile(pack.gameId, norm);
      if (modFile) return modFile;
    }
    return pack.files.get(norm) || null;
  }

  async function saveCustomLevel(levelObj) {
    const id = levelObj.id || ('lvl_' + Date.now());
    const copy = Object.assign({}, levelObj, { id, updatedAt: Date.now() });
    await dbPut(STORES.LEVELS, id, copy);
    return copy;
  }
  async function listCustomLevels() {
    const rows = await dbGetAllEntries(STORES.LEVELS);
    return rows.map(([, v]) => v).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }
  async function deleteCustomLevel(id) { await dbDelete(STORES.LEVELS, id); }

  return {
    STORES, dbPut, dbGet, dbDelete, dbGetAllEntries,
    normalizePath, decodeImage, parseBc4DatFile, parseBc5DatFile,
    mountJarPack, hydrateCachedJars,
    removeJar, getPack, getAllPacks, hasPack,
    loadExternalTitles, getCustomTitle, drawTitleImage,
    getImageWithMods, getFileWithMods,
    saveCustomLevel, listCustomLevels, deleteCustomLevel
  };
})();


// Core Level Completion Tracker (independent of any mods!)
window.BobbyProgress = (function () {
  const LS_KEY = 'bobby_completed_levels_v1';
  let completed = {};

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
      if (raw && typeof raw === 'object') completed = raw;
    } catch (e) { completed = {}; }
  }

  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(completed)); } catch (e) {}
  }

  function markCompleted(levelKey) {
    if (!levelKey) return;
    completed[String(levelKey)] = Date.now();
    save();
  }

  // Merge native RMS saves + unified leaderboard records + explicit tracker
  function getCompletedSet() {
    load();
    const set = new Set(Object.keys(completed));
    try {
      // Unified leaderboards records
      const lb = JSON.parse(localStorage.getItem('bobby_unified_records_v1') || '{}');
      for (const [k, rec] of Object.entries(lb)) {
        if (rec && Array.isArray(rec.entries) && rec.entries.length > 0) set.add(k);
      }
    } catch (e) {}

    try {
      // Bobby 1 native saves & best times
      const b1s = JSON.parse(localStorage.getItem('bobby1_rms_savegame') || 'null');
      if (b1s) {
        if (b1s.normal && b1s.normal.level > 1) {
          for (let i = 1; i < b1s.normal.level; i++) set.add(`b1:normal:${i}`);
        }
        if (b1s.egg && b1s.egg.level > 1) {
          for (let i = 1; i < b1s.egg.level; i++) set.add(`b1:egg:${i}`);
        }
      }
      const b1h = JSON.parse(localStorage.getItem('bobby1_rms_highscore') || 'null');
      if (b1h) {
        (b1h.bestTimesNormal || []).forEach((r, i) => { if (r && r.packed > 0) set.add(`b1:normal:${i + 1}`); });
        (b1h.bestTimesEgg || []).forEach((r, i) => { if (r && r.packed > 0) set.add(`b1:egg:${i + 1}`); });
      }
    } catch (e) {}

    try {
      // Bobby 2 native saves & best times
      const b2s = JSON.parse(localStorage.getItem('bobby2_rms_savegame') || 'null');
      if (b2s && b2s.level > 1) {
        for (let i = 1; i < b2s.level; i++) set.add(`b2:winter:${i}`);
      }
      const b2h = JSON.parse(localStorage.getItem('bobby2_rms_highscore') || 'null');
      if (b2h && Array.isArray(b2h.bestTimes)) {
        b2h.bestTimes.forEach((r, i) => { if (r && r.packed > 0) set.add(`b2:winter:${i + 1}`); });
      }
    } catch (e) {}

    try {
      // Bobby 3 native saves & best times
      const b3 = JSON.parse(localStorage.getItem('bobby3_rms_data') || 'null');
      if (b3) {
        const epCounts = [10, 10, 10, 10, 10, 10, 5];
        (b3.epSaveLevel || []).forEach((lv, ep) => {
          for (let i = 1; i < lv; i++) set.add(`b3:ep${ep + 1}:${i}`);
        });
        (b3.epCleared || []).forEach((cl, ep) => {
          if (cl) for (let i = 1; i <= (epCounts[ep] || 10); i++) set.add(`b3:ep${ep + 1}:${i}`);
        });
        (b3.epBestTimes || []).forEach((arr, ep) => {
          if (Array.isArray(arr)) arr.forEach((r, i) => { if (r && r.packed > 0) set.add(`b3:ep${ep + 1}:${i + 1}`); });
        });
      }
    } catch (e) {}

    try {
      // Bobby 4 native saves
      const b4 = JSON.parse(localStorage.getItem('bobby4_rms_data') || 'null');
      if (b4) {
        const epCounts = [10, 10, 10, 10, 10, 5, 5];
        (b4.epLevel || []).forEach((lv, ep) => {
          for (let i = 1; i < lv; i++) set.add(`b4:ep${ep + 1}:${i}`);
        });
        (b4.epCleared || []).forEach((cl, ep) => {
          if (cl) for (let i = 1; i <= (epCounts[ep] || 10); i++) set.add(`b4:ep${ep + 1}:${i}`);
        });
      }
    } catch (e) {}

    try {
      // Bobby 5 + 9 DLCs native saves
      const b5Ids = ['b5', ...Array.from({ length: 9 }, (_, i) => `b5_dlc${i + 1}`)];
      for (const gid of b5Ids) {
        const b5 = JSON.parse(localStorage.getItem('bobby5_rms_' + gid) || 'null');
        if (!b5) continue;
        (b5.epLevel || []).forEach((lv, ep) => {
          const lim = lv === 11 ? 4 : (lv === 12 ? 7 : lv);
          for (let i = 1; i < Math.min(11, lim); i++) set.add(`${gid}:ep${ep + 1}:${i}`);
        });
        (b5.epCleared || []).forEach((cl, ep) => {
          if (cl) for (let i = 1; i <= 10; i++) set.add(`${gid}:ep${ep + 1}:${i}`);
        });
        const mask = b5.starMask | 0;
        for (let ep = 0; ep < 9; ep++) {
          if (mask & (1 << (ep * 3))) set.add(`${gid}:ep${ep + 1}:11`);
          if (mask & (1 << (ep * 3 + 1))) set.add(`${gid}:ep${ep + 1}:12`);
          if (mask & (1 << (ep * 3 + 2))) set.add(`${gid}:ep${ep + 1}:10`);
        }
      }
    } catch (e) {}

    return set;
  }

  function getCoinState(gameId) {
    try {
      if (gameId === 'b4') {
        const raw = JSON.parse(localStorage.getItem('bobby4_rms_data') || 'null');
        return {
          wallet: raw ? (raw.coins | 0) : 0,
          collectedMap: (raw && raw.collectedCoins && typeof raw.collectedCoins === 'object') ? raw.collectedCoins : {}
        };
      }
      if (gameId === 'b5' || String(gameId).startsWith('b5_dlc')) {
        const raw = JSON.parse(localStorage.getItem('bobby5_rms_' + gameId) || 'null');
        return {
          wallet: raw ? (raw.coins | 0) : 0,
          stars: raw ? (raw.stars | 0) : 0,
          collectedMap: (raw && raw.collectedCoins && typeof raw.collectedCoins === 'object') ? raw.collectedCoins : {}
        };
      }
    } catch (e) {}
    return { wallet: 0, collectedMap: {} };
  }

  function resetGameProgress(gameId) {
    if (!gameId) return;
    load();

    // 1. Clear BobbyProgress completed entries for this gameId
    const prefix = `${gameId}:`;
    for (const k of Object.keys(completed)) {
      if (k.startsWith(prefix)) delete completed[k];
    }
    save();

    // 2. Clear native game RMS saves (preserve sound/language preferences & .jar key!)
    try {
      if (gameId === 'b1') {
        localStorage.removeItem('bobby1_rms_savegame');
        localStorage.removeItem('bobby1_rms_highscore');
      } else if (gameId === 'b2') {
        localStorage.removeItem('bobby2_rms_savegame');
        localStorage.removeItem('bobby2_rms_highscore');
      } else if (gameId === 'b3') {
        const prev = JSON.parse(localStorage.getItem('bobby3_rms_data') || 'null');
        if (prev) {
          localStorage.setItem('bobby3_rms_data', JSON.stringify({
            soundOn: typeof prev.soundOn === 'boolean' ? prev.soundOn : true,
            langIdx: typeof prev.langIdx === 'number' ? prev.langIdx : -1
          }));
        } else {
          localStorage.removeItem('bobby3_rms_data');
        }
      } else if (gameId === 'b4') {
        const prev = JSON.parse(localStorage.getItem('bobby4_rms_data') || 'null');
        if (prev) {
          localStorage.setItem('bobby4_rms_data', JSON.stringify({
            soundOn: typeof prev.soundOn === 'boolean' ? prev.soundOn : true,
            langCode: prev.langCode || 'EN'
          }));
        } else {
          localStorage.removeItem('bobby4_rms_data');
        }
      } else if (gameId === 'b5' || String(gameId).startsWith('b5_dlc')) {
        const key = 'bobby5_rms_' + gameId;
        const prev = JSON.parse(localStorage.getItem(key) || 'null');
        if (prev) {
          localStorage.setItem(key, JSON.stringify({
            soundOn: typeof prev.soundOn === 'boolean' ? prev.soundOn : true,
            volumeLevel: typeof prev.volumeLevel === 'number' ? prev.volumeLevel : 3,
            langCode: prev.langCode || 'EN'
          }));
        } else {
          localStorage.removeItem(key);
        }
      }
    } catch (e) {}

    // 2.5. Clear saved completion replays for this gameId
    if (window.BobbyReplays && typeof window.BobbyReplays.clearGameReplays === 'function') {
      window.BobbyReplays.clearGameReplays(gameId);
    }

    // 3. Clear unified leaderboard entries for this gameId (in memory + localStorage)
    if (window.BobbyProfileMod && typeof window.BobbyProfileMod.clearGameRecords === 'function') {
      window.BobbyProfileMod.clearGameRecords(gameId);
    } else {
      try {
        const lb = JSON.parse(localStorage.getItem('bobby_unified_records_v1') || '{}');
        let changed = false;
        for (const [k, rec] of Object.entries(lb)) {
          if (k.startsWith(prefix) || (rec && rec.meta && !rec.meta.custom && rec.meta.gameId === gameId)) {
            delete lb[k];
            changed = true;
          }
        }
        if (changed) localStorage.setItem('bobby_unified_records_v1', JSON.stringify(lb));
      } catch (e) {}
    }
  }

  function unpackLegacyMs(packed) {
    if (!packed) return 0;
    const m = (packed >>> 16) & 0xff;
    const s = (packed >>> 8) & 0xff;
    const cs = packed & 0xff;
    return (m * 60 + s) * 1000 + cs * 10;
  }

  function formatTimeShort(ms) {
    if (ms == null || ms < 0) return '—';
    const totalCs = Math.floor(ms / 10);
    const cs = totalCs % 100;
    const totalSec = Math.floor(totalCs / 100);
    const sec = totalSec % 60;
    const min = Math.floor(totalSec / 60);
    const p2 = (n) => (n < 10 ? '0' + n : String(n));
    return `${p2(min)}:${p2(sec)}.${p2(cs)}`;
  }

  function getBestRecord(levelKey) {
    if (!levelKey) return null;
    try {
      const lb = JSON.parse(localStorage.getItem('bobby_unified_records_v1') || '{}');
      const rec = lb[levelKey];
      if (rec && Array.isArray(rec.entries) && rec.entries.length > 0) {
        const top = rec.entries[0];
        return {
          player: top.player || 'PLAYER',
          timeMs: top.timeMs,
          timeStr: formatTimeShort(top.timeMs),
          steps: top.steps != null ? top.steps : null
        };
      }
    } catch (e) {}

    // Fallback to native RMS best times for Bobby 1–3
    try {
      const parts = String(levelKey).split(':');
      if (parts[0] === 'b1' && parts.length === 3) {
        const raw = JSON.parse(localStorage.getItem('bobby1_rms_highscore') || 'null');
        const arr = raw && (parts[1] === 'egg' ? raw.bestTimesEgg : raw.bestTimesNormal);
        const r = arr && arr[parseInt(parts[2], 10) - 1];
        if (r && r.packed > 0) {
          const ms = unpackLegacyMs(r.packed);
          return { player: (r.name || 'PLAYER').trim(), timeMs: ms, timeStr: formatTimeShort(ms), steps: r.steps || 0 };
        }
      } else if (parts[0] === 'b2' && parts.length === 3) {
        const raw = JSON.parse(localStorage.getItem('bobby2_rms_highscore') || 'null');
        const r = raw && raw.bestTimes && raw.bestTimes[parseInt(parts[2], 10) - 1];
        if (r && r.packed > 0) {
          const ms = unpackLegacyMs(r.packed);
          return { player: (r.name || 'PLAYER').trim(), timeMs: ms, timeStr: formatTimeShort(ms), steps: r.steps || 0 };
        }
      } else if (parts[0] === 'b3' && parts[1] && parts[1].startsWith('ep')) {
        const ep = parseInt(parts[1].slice(2), 10) - 1;
        const lv = parseInt(parts[2], 10) - 1;
        const raw = JSON.parse(localStorage.getItem('bobby3_rms_data') || 'null');
        const r = raw && raw.epBestTimes && raw.epBestTimes[ep] && raw.epBestTimes[ep][lv];
        if (r && r.packed > 0) {
          const ms = unpackLegacyMs(r.packed);
          return { player: (r.name || 'PLAYER').trim(), timeMs: ms, timeStr: formatTimeShort(ms), steps: r.steps || 0 };
        }
      }
    } catch (e) {}
    return null;
  }

  load();
  return { markCompleted, getCompletedSet, getCoinState, getBestRecord, formatTimeShort, resetGameProgress };
})();
