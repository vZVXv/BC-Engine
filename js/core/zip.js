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

  return { extract, verifyBobbyJar, createZip };
})();
