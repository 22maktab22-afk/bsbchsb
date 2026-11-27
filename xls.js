'use strict';
/* =====================================================================
   Minimal .xls (BIFF8 / OLE2) o'quvchi — eMaktab fayllari uchun.
   readXls(arrayBuffer) -> { nrows, cell(r, c) }   (birinchi varaq)
   ===================================================================== */
function readXls(buffer) {
  const u8 = new Uint8Array(buffer);
  const dv = new DataView(buffer);
  const SIG = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
  if (u8.length < 512 || SIG.some((b, i) => u8[i] !== b)) {
    if (u8[0] === 0x50 && u8[1] === 0x4B) throw new Error('Bu .xlsx fayl. eMaktabdan hisobotni .xls (Excel 97-2003) ko‘rinishida yuklab oling.');
    throw new Error('Bu .xls (Excel 97-2003) fayl emas. eMaktabdan yuklangan .xls faylni tanlang.');
  }

  /* ---------- OLE2 konteyner ---------- */
  const secSize = 1 << dv.getUint16(0x1E, true);
  const miniSize = 1 << dv.getUint16(0x20, true);
  const nFat = dv.getUint32(0x2C, true);
  const dirStart = dv.getInt32(0x30, true);
  const cutoff = dv.getUint32(0x38, true);
  const miniFatStart = dv.getInt32(0x3C, true);
  const difStart = dv.getInt32(0x44, true);
  const nDif = dv.getUint32(0x48, true);
  const secOff = s => (s + 1) * secSize;

  const fatSecs = [];
  for (let i = 0; i < 109; i++) { const v = dv.getInt32(0x4C + 4 * i, true); if (v >= 0) fatSecs.push(v); }
  let d = difStart;
  for (let n = 0; n < nDif && d >= 0; n++) {
    const off = secOff(d);
    for (let j = 0; j < secSize / 4 - 1; j++) { const v = dv.getInt32(off + 4 * j, true); if (v >= 0) fatSecs.push(v); }
    d = dv.getInt32(off + secSize - 4, true);
  }
  const fat = [];
  for (const s of fatSecs.slice(0, nFat || fatSecs.length)) {
    const off = secOff(s);
    for (let j = 0; j < secSize / 4; j++) fat.push(dv.getInt32(off + 4 * j, true));
  }
  const chain = (start, table) => {
    const out = []; let s = start;
    while (s >= 0 && s < table.length && out.length <= table.length) { out.push(s); s = table[s]; }
    return out;
  };
  const readChain = (start, size) => {
    const secs = chain(start, fat);
    const out = new Uint8Array(secs.length * secSize);
    secs.forEach((s, i) => out.set(u8.subarray(secOff(s), secOff(s) + secSize), i * secSize));
    return size === undefined ? out : out.subarray(0, size);
  };

  const dirBytes = readChain(dirStart);
  const dirDv = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);
  const entries = [];
  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const nameLen = dirDv.getUint16(off + 64, true);
    let name = '';
    for (let i = 0; i < Math.max(0, nameLen - 2); i += 2) name += String.fromCharCode(dirDv.getUint16(off + i, true));
    entries.push({
      name, type: dirBytes[off + 66],
      start: dirDv.getInt32(off + 116, true), size: dirDv.getUint32(off + 120, true),
    });
  }
  const root = entries.find(e => e.type === 5);
  const wb = entries.find(e => e.type === 2 && /^(workbook|book)$/i.test(e.name));
  if (!wb) throw new Error('Excel kitobi (Workbook) topilmadi.');

  let stream;
  if (wb.size < cutoff && root) {
    const mini = readChain(root.start, root.size);
    const mfatBytes = readChain(miniFatStart);
    const mdv = new DataView(mfatBytes.buffer, mfatBytes.byteOffset, mfatBytes.byteLength);
    const mfat = [];
    for (let i = 0; i + 4 <= mfatBytes.length; i += 4) mfat.push(mdv.getInt32(i, true));
    const secs = chain(wb.start, mfat);
    stream = new Uint8Array(secs.length * miniSize);
    secs.forEach((s, i) => stream.set(mini.subarray(s * miniSize, s * miniSize + miniSize), i * miniSize));
    stream = stream.subarray(0, wb.size);
  } else {
    stream = readChain(wb.start, wb.size);
  }

  /* ---------- BIFF yozuvlari ---------- */
  const sv = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  const records = [];
  for (let p = 0; p + 4 <= stream.length;) {
    const id = sv.getUint16(p, true), len = sv.getUint16(p + 2, true);
    records.push({ id, pos: p + 4, len, off: p });
    p += 4 + len;
  }

  const readUni = (pos, cch, flags) => {            // bitta bo'lakdagi unicode matn
    let s = '';
    if (flags & 1) for (let i = 0; i < cch; i++) s += String.fromCharCode(sv.getUint16(pos + 2 * i, true));
    else for (let i = 0; i < cch; i++) s += String.fromCharCode(stream[pos + i]);
    return s;
  };

  // --- umumiy qism: BOUNDSHEET va SST
  const sheets = [];
  let sstChunks = null;
  let i = 0;
  let depth = 0;
  for (; i < records.length; i++) {
    const r = records[i];
    if (r.id === 0x0809) depth++;
    else if (r.id === 0x000A) { depth--; if (depth <= 0) { i++; break; } }
    else if (r.id === 0x0085 && depth === 1) {
      sheets.push({ offset: sv.getUint32(r.pos, true), kind: stream[r.pos + 5] });
    } else if (r.id === 0x00FC && depth === 1) {
      sstChunks = [{ pos: r.pos, len: r.len }];
      while (i + 1 < records.length && records[i + 1].id === 0x003C) {
        i++; sstChunks.push({ pos: records[i].pos, len: records[i].len });
      }
    }
  }
  const sst = sstChunks ? parseSST(sstChunks) : [];

  function parseSST(chunks) {
    const unique = sv.getUint32(chunks[0].pos + 4, true);
    let ci = 0, p = chunks[0].pos + 8;
    const end = () => chunks[ci].pos + chunks[ci].len;
    const nextChunk = () => { ci++; if (ci >= chunks.length) return false; p = chunks[ci].pos; return true; };
    const skip = n => {
      while (n > 0) {
        if (p >= end() && !nextChunk()) return;
        const take = Math.min(n, end() - p); p += take; n -= take;
      }
    };
    const out = [];
    for (let k = 0; k < unique; k++) {
      if (p >= end() && !nextChunk()) break;
      const cch = sv.getUint16(p, true); p += 2;
      const flags = stream[p]; p += 1;
      let runs = 0, ext = 0;
      if (flags & 8) { runs = sv.getUint16(p, true); p += 2; }
      if (flags & 4) { ext = sv.getUint32(p, true); p += 4; }
      let wide = !!(flags & 1), left = cch, text = '';
      while (left > 0) {
        if (p >= end()) {
          if (!nextChunk()) break;
          wide = !!(stream[p] & 1); p += 1;           // davom bo'lagidagi flag baytı
        }
        const bpc = wide ? 2 : 1;
        const n = Math.min(left, Math.floor((end() - p) / bpc));
        if (n <= 0) { if (!nextChunk()) break; wide = !!(stream[p] & 1); p += 1; continue; }
        text += readUni(p, n, wide ? 1 : 0);
        p += n * bpc; left -= n;
      }
      skip(runs * 4 + ext);
      out.push(text);
    }
    return out;
  }

  // --- birinchi varaq
  const first = sheets.find(s => s.kind === 0) || sheets[0];
  const cells = new Map();
  let maxRow = -1;
  const put = (r, c, v) => { cells.set(r * 256 + c, v); if (r > maxRow) maxRow = r; };

  const tmp = new DataView(new ArrayBuffer(8));
  const rkVal = v => {
    let n;
    if (v & 2) n = (v | 0) >> 2;
    else { tmp.setUint32(0, (v & 0xFFFFFFFC) >>> 0, false); tmp.setUint32(4, 0, false); n = tmp.getFloat64(0, false); }
    return (v & 1) ? n / 100 : n;
  };

  if (first) {
    let k = records.findIndex(r => r.off === first.offset);
    if (k < 0) throw new Error('Varaq topilmadi.');
    let dep = 0, pendingFormula = null;
    for (; k < records.length; k++) {
      const r = records[k], p = r.pos;
      if (r.id === 0x0809) { dep++; continue; }
      if (r.id === 0x000A) { dep--; if (dep <= 0) break; continue; }
      if (dep !== 1) continue;
      switch (r.id) {
        case 0x00FD: {                                        // LABELSST
          const idx = sv.getUint32(p + 6, true);
          put(sv.getUint16(p, true), sv.getUint16(p + 2, true), sst[idx] !== undefined ? sst[idx] : '');
          break;
        }
        case 0x0204: case 0x00D6: {                           // LABEL / RSTRING
          const cch = sv.getUint16(p + 6, true), fl = stream[p + 8];
          put(sv.getUint16(p, true), sv.getUint16(p + 2, true), readUni(p + 9, cch, fl));
          break;
        }
        case 0x0203:                                          // NUMBER
          put(sv.getUint16(p, true), sv.getUint16(p + 2, true), sv.getFloat64(p + 6, true));
          break;
        case 0x027E:                                          // RK
          put(sv.getUint16(p, true), sv.getUint16(p + 2, true), rkVal(sv.getUint32(p + 6, true)));
          break;
        case 0x00BD: {                                        // MULRK
          const row = sv.getUint16(p, true), c0 = sv.getUint16(p + 2, true);
          const n = (r.len - 6) / 6;
          for (let j = 0; j < n; j++) put(row, c0 + j, rkVal(sv.getUint32(p + 4 + j * 6 + 2, true)));
          break;
        }
        case 0x0006: {                                        // FORMULA
          const row = sv.getUint16(p, true), col = sv.getUint16(p + 2, true);
          if (sv.getUint16(p + 12, true) === 0xFFFF) {
            if (stream[p + 6] === 0) pendingFormula = [row, col];   // matn natijasi keyingi STRING da
            else pendingFormula = null;
          } else { put(row, col, sv.getFloat64(p + 6, true)); pendingFormula = null; }
          break;
        }
        case 0x0207:                                          // STRING (formula natijasi)
          if (pendingFormula) {
            const cch = sv.getUint16(p, true), fl = stream[p + 2];
            put(pendingFormula[0], pendingFormula[1], readUni(p + 3, cch, fl));
            pendingFormula = null;
          }
          break;
        default: break;
      }
    }
  }
  return {
    nrows: maxRow + 1,
    cell(r, c) { const v = cells.get(r * 256 + c); return v === undefined ? '' : v; },
  };
}
