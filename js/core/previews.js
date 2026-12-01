// Bobby Carrot Collection — Level Map PNG Preview Renderer, Cache & imgs/games/ Exporter
window.BobbyPreviews = (function () {
  const urlCache = new Map();       // levelKey -> objectURL or static path
  const inflight = new Map();       // levelKey -> Promise<string|null>
  const diskChecked = new Map();    // staticUrl -> boolean

  function getGameFolderName(gameId) {
    if (gameId === 'b1') return '1';
    if (gameId === 'b2') return '2';
    if (gameId === 'b3') return '3';
    if (gameId === 'b4') return '4';
    if (gameId === 'b5') return '5';
    const m = String(gameId || '').match(/^b5_dlc(\d+)$/);
    if (m) return `5_dlc${m[1]}`;
    return String(gameId || 'other').replace(/[^a-z0-9_-]/gi, '_');
  }

  function getLevelFileName(levelKey) {
    // Examples:
    //   b1:normal:1  -> normal_01.png
    //   b1:egg:12    -> egg_12.png
    //   b2:winter:5  -> winter_05.png
    //   b3:ep2:10    -> ep2_10.png
    //   b3:bonus:1   -> bonus_01.png
    //   b4:ep1:3     -> ep1_03.png
    //   b5:ep4:11    -> ep4_11.png
    //   b5_dlc3:ep2:4 -> ep2_04.png
    const parts = String(levelKey || '').split(':');
    const grp = parts[1] || 'lv';
    const num = String(parseInt(parts[2], 10) || 1).padStart(2, '0');
    return `${grp}_${num}.png`;
  }

  function getStaticPath(gameId, levelKey) {
    return `imgs/games/${getGameFolderName(gameId)}/${getLevelFileName(levelKey)}`;
  }

  function probeDiskImage(url) {
    if (diskChecked.has(url)) return Promise.resolve(diskChecked.get(url));
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const ok = (img.naturalWidth || img.width) > 0;
        diskChecked.set(url, ok);
        resolve(ok);
      };
      img.onerror = () => {
        diskChecked.set(url, false);
        resolve(false);
      };
      img.src = url;
    });
  }

  function renderLevelToCanvas(gameId, levelSpec) {
    const pack = window.BobbyVault.getPack(gameId);
    if (!pack || !pack.tilesetImg) return null;

    const tsImg = pack.tilesetImg;
    const isB1 = (gameId === 'b1');
    const isB2 = (gameId === 'b2');
    const isB3 = (gameId === 'b3');
    const isB4 = (gameId === 'b4');
    const isB5 = (gameId === 'b5' || String(gameId).startsWith('b5_dlc'));

    if (isB1 || isB2 || isB3) {
      let raw = null;
      if (isB1) {
        const prefix = levelSpec.mode === 'egg' ? 'egg' : 'normal';
        const num = String(levelSpec.level).padStart(2, '0');
        raw = pack.blmLevels.get(`${prefix}${num}.blm`) || window.BobbyVault.getFileWithMods(pack, `${prefix}${num}.blm`);
      } else if (isB2) {
        const num = String(levelSpec.level).padStart(2, '0');
        raw = pack.blmLevels.get(`${num}.blm`) || window.BobbyVault.getFileWithMods(pack, `${num}.blm`);
      } else if (isB3) {
        const lbl = levelSpec.episodeIdx === -1
          ? 'bonus-1'
          : `ep${levelSpec.episodeIdx + 1}-lv${String(levelSpec.level).padStart(2, '0')}`;
        raw = pack.blmLevels.get(lbl);
      }
      if (!raw || raw.length < 260) return null;

      const srcTs = pack.tileSize || (isB3 ? 32 : 16);
      const cols = pack.tileCols || 8;
      const dstTs = 16; // 16 * 16 = 256x256 crisp preview PNG!
      const c = document.createElement('canvas');
      c.width = 16 * dstTs;
      c.height = 16 * dstTs;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = isB2 ? '#0c1b2e' : '#122014';
      ctx.fillRect(0, 0, c.width, c.height);

      let ptr = 4;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const tid = raw[ptr++];
          const r = Math.floor(tid / cols);
          const col = tid % cols;
          ctx.drawImage(tsImg, col * srcTs, r * srcTs, srcTs, srcTs, x * dstTs, y * dstTs, dstTs, dstTs);
        }
      }
      return c;
    }

    if (isB4) {
      const ep = levelSpec.epIdx != null ? levelSpec.epIdx : 0;
      const lvNum = levelSpec.level || 1;
      const lbl = `ep${ep + 1}-lv${String(lvNum).padStart(2, '0')}`;
      const lv = pack.bc4Levels && pack.bc4Levels.get(lbl);
      if (!lv || !lv.tiles) return null;

      const w = lv.width, h = lv.height;
      const srcTs = 24;
      const dstTs = Math.max(10, Math.min(24, Math.floor(320 / Math.max(w, h))));
      const c = document.createElement('canvas');
      c.width = w * dstTs;
      c.height = h * dstTs;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#142414';
      ctx.fillRect(0, 0, c.width, c.height);

      const drawT = (tid, gx, gy) => {
        const r = tid >> 3, col = tid - (r << 3);
        ctx.drawImage(tsImg, col * srcTs, r * srcTs, srcTs, srcTs, gx * dstTs, gy * dstTs, dstTs, dstTs);
      };

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          drawT(lv.tiles[y][x], x, y);
        }
      }
      for (const [k, ot] of Object.entries(lv.overlays || {})) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy < 0 || ox < 0 || oy >= h || ox >= w) continue;
        const baseT = lv.tiles[oy][ox];
        if (ot === 1) drawT(102, ox, oy);
        else if (ot === 2 && baseT !== 1 && baseT !== 12) drawT(101, ox, oy);
        else if (ot === 3) drawT(100, ox, oy);
      }
      for (const rf of (lv.rafts || [])) {
        if (rf.x >= 0 && rf.y >= 0 && rf.x < w && rf.y < h) drawT(103, rf.x, rf.y);
      }
      return c;
    }

    if (isB5) {
      const ep = levelSpec.epNum || 1;
      const lvNum = levelSpec.level || 1;
      const lbl = `ep${ep}-lv${String(lvNum).padStart(2, '0')}`;
      const lv = pack.bc5Levels && pack.bc5Levels.get(lbl);
      if (!lv || !lv.tiles) return null;

      const w = lv.width, h = lv.height;
      const srcTs = 32;
      const dstTs = Math.max(10, Math.min(24, Math.floor(320 / Math.max(w, h))));
      const c = document.createElement('canvas');
      c.width = w * dstTs;
      c.height = h * dstTs;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0e1d26';
      ctx.fillRect(0, 0, c.width, c.height);

      const drawT = (signedB, gx, gy) => {
        const u = signedB & 255;
        const r = u >> 4, col = u - (r << 4);
        ctx.drawImage(tsImg, col * srcTs, r * srcTs, srcTs, srcTs, gx * dstTs, gy * dstTs, dstTs, dstTs);
      };

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          drawT(lv.tiles[y][x], x, y);
        }
      }
      for (const [k, ov] of Object.entries(lv.overlays || {})) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy < 0 || ox < 0 || oy >= h || ox >= w) continue;
        const baseB = lv.tiles[oy][ox];
        if (ov !== -1 && baseB !== -1 && baseB !== -57) drawT(ov, ox, oy);
      }
      for (const d of (lv.dynamics || [])) {
        if (d.x >= 0 && d.y >= 0 && d.x < w && d.y < h) drawT(d.type, d.x, d.y);
      }
      return c;
    }

    return null;
  }

  function canvasToPngBlob(c) {
    return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
  }

  async function generatePngBlob(gameId, levelKey, levelSpec) {
    const c = renderLevelToCanvas(gameId, levelSpec);
    if (!c) return null;
    const blob = await canvasToPngBlob(c);
    if (blob) {
      try { await window.BobbyVault.dbPut(window.BobbyVault.STORES.PREVIEWS, levelKey, blob); } catch (e) {}
    }
    return blob;
  }

  async function getPreviewUrl(gameId, levelKey, levelSpec) {
    if (urlCache.has(levelKey)) return urlCache.get(levelKey);
    if (inflight.has(levelKey)) return inflight.get(levelKey);

    const task = (async () => {
      // 1. Check static file in imgs/games/<folder>/<file>.png first!
      const staticUrl = getStaticPath(gameId, levelKey);
      if (await probeDiskImage(staticUrl)) {
        urlCache.set(levelKey, staticUrl);
        return staticUrl;
      }

      // 2. Check IndexedDB cached PNG blob
      try {
        const cached = await window.BobbyVault.dbGet(window.BobbyVault.STORES.PREVIEWS, levelKey);
        if (cached instanceof Blob && cached.size > 0) {
          const objUrl = URL.createObjectURL(cached);
          urlCache.set(levelKey, objUrl);
          return objUrl;
        }
      } catch (e) {}

      // 3. Render fresh PNG from mounted .jar & cache in IndexedDB
      const blob = await generatePngBlob(gameId, levelKey, levelSpec);
      if (!blob) return null;
      const objUrl = URL.createObjectURL(blob);
      urlCache.set(levelKey, objUrl);
      return objUrl;
    })();

    inflight.set(levelKey, task);
    try { return await task; }
    finally { inflight.delete(levelKey); }
  }

  async function exportGamePreviews(gameId, levelItems, onProgress) {
    const folder = getGameFolderName(gameId);
    const total = levelItems.length;
    const entries = [];

    for (let i = 0; i < total; i++) {
      const lv = levelItems[i];
      if (onProgress) onProgress(i + 1, total);
      let blob = null;
      try {
        const cached = await window.BobbyVault.dbGet(window.BobbyVault.STORES.PREVIEWS, lv.key);
        if (cached instanceof Blob && cached.size > 0) blob = cached;
      } catch (e) {}
      if (!blob) blob = await generatePngBlob(gameId, lv.key, lv.spec);
      if (blob) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        entries.push({
          fileName: getLevelFileName(lv.key),
          path: `imgs/games/${folder}/${getLevelFileName(lv.key)}`,
          data: buf
        });
      }
      if (i % 6 === 5) await new Promise((r) => setTimeout(r, 0));
    }

    if (entries.length === 0) throw new Error('Не удалось сгенерировать превью (проверьте .jar-ключ).');

    // Try writing directly into user-chosen folder via File System Access API (Chrome/Edge)
    if (typeof window.showDirectoryPicker === 'function') {
      try {
        const rootDir = await window.showDirectoryPicker({ mode: 'readwrite' });
        const imgsDir = await rootDir.getDirectoryHandle('imgs', { create: true });
        const gamesDir = await imgsDir.getDirectoryHandle('games', { create: true });
        const targetDir = await gamesDir.getDirectoryHandle(folder, { create: true });
        for (const ent of entries) {
          const fh = await targetDir.getFileHandle(ent.fileName, { create: true });
          const ws = await fh.createWritable();
          await ws.write(ent.data);
          await ws.close();
          diskChecked.set(ent.path, true);
        }
        return { mode: 'fs', count: entries.length, folder: `imgs/games/${folder}/` };
      } catch (err) {
        if (err && err.name === 'AbortError') return { mode: 'cancelled', count: 0 };
        // On file:// or unsupported security context -> fall through cleanly to ready-to-unzip ZIP download!
      }
    }

    const zipBlob = window.JarReader.createZip(entries);
    const dlUrl = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = `imgs-games-${folder}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 2000);
    return { mode: 'zip', count: entries.length, folder: `imgs/games/${folder}/`, zipName: `imgs-games-${folder}.zip` };
  }

  function clearGameMemoryCache(gameId) {
    const prefix = `${gameId}:`;
    for (const [k, url] of Array.from(urlCache.entries())) {
      if (k.startsWith(prefix)) {
        if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
        urlCache.delete(k);
      }
    }
  }

  return { getGameFolderName, getLevelFileName, getStaticPath, getPreviewUrl, exportGamePreviews, clearGameMemoryCache };
})();
