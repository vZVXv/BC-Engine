// Zero-dependency ZIP/JAR Key Extractor & Verifier for Revival 2
window.JarReader = (function () {
  async function inflateRaw(compressed) {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressed);
    writer.close();
    const chunks = [];
    const reader = ds.readable.getReader();
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
    return out;
  }

  function fallbackHashHex(bytes) {
    let h1 = 0x811c9dc5n, h2 = 0xcbf29ce484222325n;
    const prime = 0x100000001b3n;
    const step = Math.max(1, Math.floor(bytes.length / 65536));
    for (let i = 0; i < bytes.length; i += step) {
      h2 = BigInt.asUintN(64, (h2 ^ BigInt(bytes[i])) * prime);
      h1 = BigInt.asUintN(64, (h1 ^ BigInt(bytes[bytes.length - 1 - i])) * prime);
    }
    return h2.toString(16).padStart(16, '0') + h1.toString(16).padStart(16, '0');
  }

  async function computeKeyFingerprint(arrayBuffer) {
    try {
      if (window.crypto && window.crypto.subtle) {
        const digest = await window.crypto.subtle.digest('SHA-256', arrayBuffer);
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {}
    return fallbackHashHex(new Uint8Array(arrayBuffer));
  }

  async function extract(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    let eocdPos = -1;
    const minPos = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocdPos = i; break; }
    }
    if (eocdPos < 0) throw new Error('Файл не является корректным JAR-архивом.');

    const totalEntries = view.getUint16(eocdPos + 10, true);
    const cdOffset = view.getUint32(eocdPos + 16, true);
    const decoder = new TextDecoder('utf-8');
    const files = new Map();
    const classEntries = new Set();

    let pos = cdOffset;
    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const method = view.getUint16(pos + 10, true);
      const compSize = view.getUint32(pos + 20, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localHeaderOffset = view.getUint32(pos + 42, true);
      const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      const cleanName = name.replace(/^\/+/, '');
      if (cleanName.endsWith('/')) continue;
      if (cleanName.endsWith('.class')) { classEntries.add(cleanName); continue; }
      if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const rawSlice = bytes.subarray(dataStart, dataStart + compSize);
      const data = method === 0 ? new Uint8Array(rawSlice) : method === 8 ? await inflateRaw(rawSlice) : null;
      if (data) files.set(cleanName, data);
    }
    const fingerprint = await computeKeyFingerprint(arrayBuffer);
    return { files, classEntries, fingerprint, byteLength: bytes.length };
  }

  function verifyBobbyJar(extracted, gameDef) {
    const { files, classEntries, fingerprint, byteLength } = extracted;
    const lowerMap = new Map();
    for (const [k, v] of files.entries()) lowerMap.set(k.toLowerCase(), v);

    const mfBytes = lowerMap.get('meta-inf/manifest.mf');
    if (!mfBytes) {
      throw new Error('Ключ отклонён: в архиве отсутствует META-INF/MANIFEST.MF (это не оригинальный J2ME .jar).');
    }
    const mfText = new TextDecoder('utf-8').decode(mfBytes);
    const nameMatch = mfText.match(/^MIDlet-Name\s*:\s*(.+)$/mi);
    const vendorMatch = mfText.match(/^MIDlet-Vendor\s*:\s*(.+)$/mi);
    const midletName = nameMatch ? nameMatch[1].trim() : gameDef.title;

    if (classEntries.size === 0) {
      throw new Error('Ключ отклонён: внутри .jar нет скомпилированных Java .class-файлов.');
    }

    // Required files check from data-driven registry
    if (gameDef.requiredFiles && gameDef.requiredFiles.length > 0) {
      const missing = gameDef.requiredFiles.filter((f) => !lowerMap.has(f.toLowerCase()));
      if (missing.length > 0) {
        throw new Error(`Ключ не подходит для «${gameDef.title}»: отсутствуют файлы (${missing.join(', ')}).`);
      }
    }

    if (gameDef.requiredClasses && gameDef.requiredClasses.length > 0) {
      const missingCls = gameDef.requiredClasses.filter((c) => !classEntries.has(c));
      if (missingCls.length > 0) {
        throw new Error(`Ключ не подходит для «${gameDef.title}»: отсутствуют классы (${missingCls.join(', ')}).`);
      }
    }

    // Must contain at least one PNG graphic asset
    let pngCount = 0;
    for (const k of lowerMap.keys()) if (k.endsWith('.png')) pngCount++;
    if (pngCount === 0) {
      throw new Error('Ключ повреждён: внутри .jar не найдены графические ресурсы (.png).');
    }

    return {
      valid: true,
      gameId: gameDef.id,
      midletName,
      vendor: vendorMatch ? vendorMatch[1].trim() : 'FDG',
      fingerprint,
      shortKey: fingerprint.slice(0, 8).toUpperCase() + '…' + fingerprint.slice(-6).toUpperCase(),
      fileCount: files.size,
      pngCount,
      byteLength
    };
  }


  // ---- Zero-dependency STORE ZIP builder (for exporting imgs/games/ PNG previews) ----
  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function createZip(entries) {
    const enc = new TextEncoder();
    const parts = [];
    const cdParts = [];
    let offset = 0;

    for (const ent of entries) {
      const nameBytes = enc.encode(String(ent.path || '').replace(/^\/+/, ''));
      const data = ent.data instanceof Uint8Array ? ent.data : new Uint8Array(ent.data);
      const crc = crc32(data);
      const sz = data.byteLength;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);
      lhv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lhv.setUint16(8, 0, true);      // STORE
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, sz, true);
      lhv.setUint32(22, sz, true);
      lhv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      parts.push(lh, data);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(cd.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, sz, true);
      cdv.setUint32(24, sz, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      cdParts.push(cd);

      offset += lh.byteLength + sz;
    }

    const cdSize = cdParts.reduce((s, p) => s + p.byteLength, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    return new Blob([...parts, ...cdParts, eocd], { type: 'application/zip' });
  }


  function readPngWidth(u8) {
    if (!u8 || u8.length < 24) return 0;
    if (u8[0] !== 0x89 || u8[1] !== 0x50 || u8[2] !== 0x4e || u8[3] !== 0x47) return 0;
    return ((u8[16] << 24) | (u8[17] << 16) | (u8[18] << 8) | u8[19]) >>> 0;
  }

  function extractDlcNumber(text, isFilename) {
    if (!text) return 0;
    const clean = String(text).replace(/\.jar$/i, '').trim();

    // 1. Explicit DLC / Level Up / Extra / Pack / # followed by 1..9
    const m1 = clean.match(/(?:level\s*up!?|levelup|level\s*pack|levelpack|extra(?:\s*level\s*pack)?|dlc|pack|add[- ]?on|addon|vol\.?|#)\s*[-_#.\s]?\s*0?([1-9])(?![0-9])/i);
    if (m1) return parseInt(m1[1], 10);

    // 2. Roman numerals after Level Up / Pack / DLC (I..IX)
    const mRom = clean.match(/(?:level\s*up!?|levelup|level\s*pack|dlc|extra|pack)\s*[-_.\s]+\b(IX|IV|V?I{1,3})\b/i);
    if (mRom) {
      const romMap = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9 };
      const v = romMap[mRom[1].toUpperCase()];
      if (v) return v;
    }

    if (isFilename) {
      // 3. Filename shorthand: d1..d9, dlc1..dlc9
      const m2 = clean.match(/(?:^|[^a-z0-9])(?:d|dlc)0?([1-9])(?![0-9])/i);
      if (m2) return parseInt(m2[1], 10);

      // 4. Filename shorthand: bc5_1, bobby5-2, bobby_carrot_5.3 (ignoring 240x320 or v1)
      const m3 = clean.match(/(?:bobby[\s._-]*carrot[\s._-]*5|bc5|b5)[\s._-]+(?:level[\s._-]*up!?[\s._-]*)?(?!v\d)0?([1-9])(?![0-9x×])/i);
      if (m3) return parseInt(m3[1], 10);
    }
    return 0;
  }

  function detectBobbyGame(extracted, filename) {
    const { files, classEntries } = extracted;
    const lowerMap = new Map();
    for (const [k, v] of files.entries()) lowerMap.set(k.toLowerCase(), v);

    const mfBytes = lowerMap.get('meta-inf/manifest.mf');
    if (!mfBytes) {
      return { ok: false, reason: 'отсутствует META-INF/MANIFEST.MF (не J2ME .jar)' };
    }
    if (classEntries.size === 0) {
      return { ok: false, reason: 'нет скомпилированных .class файлов' };
    }
    let pngCount = 0;
    for (const k of lowerMap.keys()) if (k.endsWith('.png')) pngCount++;
    if (pngCount === 0) {
      return { ok: false, reason: 'нет графических ресурсов (.png)' };
    }
    if (!classEntries.has('Bobby.class') || !classEntries.has('a.class')) {
      return { ok: false, reason: 'не является игрой серии Bobby Carrot (нет Bobby.class / a.class)' };
    }

    const mfText = new TextDecoder('utf-8').decode(mfBytes);
    const nameMatch = mfText.match(/^MIDlet-Name\s*:\s*(.+)$/mi);
    const midletName = nameMatch ? nameMatch[1].trim() : '';

    // 1. Bobby Carrot 1
    if (lowerMap.has('tileset.png') && lowerMap.has('bobby_right.png') && lowerMap.has('normal01.blm')) {
      return { ok: true, kind: 'exact', gameId: 'b1', midletName };
    }

    // 2. Bobby Carrot 2: Winterland
    if (lowerMap.has('tileset.png') && lowerMap.has('bobby_right.png') && lowerMap.has('01.blm') && lowerMap.has('flake.png')) {
      return { ok: true, kind: 'exact', gameId: 'b2', midletName };
    }

    // 3. Bobby Carrot 3: Evolution
    if (lowerMap.has('tileset.png') && lowerMap.has('bobby_dive.png') && lowerMap.has('tile_tide.png') && lowerMap.has('01.dat')) {
      return { ok: true, kind: 'exact', gameId: 'b3', midletName };
    }

    // 4 & 5. Bobby Carrot 4 vs Bobby Carrot 5 / 9 DLCs
    if (lowerMap.has('ts.png') && lowerMap.has('b0.png')) {
      const tsWidth = readPngWidth(lowerMap.get('ts.png'));
      const isBc5Signals =
        tsWidth === 512 ||
        lowerMap.has('b8.png') ||
        lowerMap.has('b9.png') ||
        lowerMap.has('train.png') ||
        lowerMap.has('alarm.png') ||
        lowerMap.has('sleep.png');

      if (!isBc5Signals && lowerMap.has('b7.png') && lowerMap.has('00.dat')) {
        return { ok: true, kind: 'exact', gameId: 'b4', midletName };
      }

      if (isBc5Signals || tsWidth >= 256) {
        const hasSpecial00 = lowerMap.has('00.dat');
        const dlcNum = extractDlcNumber(midletName, false) || extractDlcNumber(filename, true);
        if (dlcNum >= 1 && dlcNum <= 9) {
          return { ok: true, kind: 'exact', gameId: `b5_dlc${dlcNum}`, dlcNum, hasSpecial00, midletName };
        }
        const combined = `${midletName} ${filename || ''}`;
        const looksLikeDlc = /(?:level\s*up|levelup|level\s*pack|levelpack|dlc|extra|add[- ]?on|addon)/i.test(combined) || !hasSpecial00;
        if (looksLikeDlc) {
          return { ok: true, kind: 'bc5_dlc_any', hasSpecial00, midletName };
        }
        return { ok: true, kind: 'bc5_base', hasSpecial00, midletName };
      }
    }

    return { ok: false, reason: `не удалось определить часть Bobby Carrot (${midletName || filename || 'неизвестный .jar'})` };
  }

  return { extract, verifyBobbyJar, detectBobbyGame, createZip };
})();
