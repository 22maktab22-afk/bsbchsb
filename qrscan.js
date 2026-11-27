'use strict';
/* =====================================================================
   QR-kod o'qigich (kutubxonasiz). Faqat shu dastur yaratgan kodlar uchun:
   bayt rejimi, xatoni tuzatish darajasi M, 1–16 versiya.
   QRScan.decode(rgba, width, height) -> matn | null
   ===================================================================== */
const QRScan = (() => {
  const QR_M = { 1: [10, 1, 16, 0, 0], 2: [16, 1, 28, 0, 0], 3: [26, 1, 44, 0, 0], 4: [18, 2, 32, 0, 0], 5: [24, 2, 43, 0, 0], 6: [16, 4, 27, 0, 0], 7: [18, 4, 31, 0, 0],
    8: [22, 2, 38, 2, 39], 9: [22, 3, 36, 2, 37], 10: [26, 4, 43, 1, 44], 11: [30, 1, 50, 4, 51], 12: [22, 6, 36, 2, 37], 13: [22, 8, 37, 1, 38],
    14: [24, 4, 40, 5, 41], 15: [24, 5, 41, 5, 42], 16: [28, 7, 45, 3, 46] };
  const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50], 11: [6, 30, 54],
    12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66], 15: [6, 26, 48, 70], 16: [6, 26, 50, 74] };

  /* ---------- GF(256) ---------- */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  const gdiv = (a, b) => (a ? EXP[(LOG[a] + 255 - LOG[b]) % 255] : 0);

  /** Reed–Solomon: block (data+ecc) ni tuzatadi; muvaffaqiyatsiz bo'lsa null */
  function rsCorrect(block, ecc) {
    const n = block.length, S = new Array(ecc).fill(0);
    let bad = false;
    for (let i = 0; i < ecc; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) s = gmul(s, EXP[i]) ^ block[j];
      S[i] = s; if (s) bad = true;
    }
    if (!bad) return block;
    // Berlekamp–Massey
    let C = [1], B = [1], L = 0, m = 1, b = 1;
    for (let i = 0; i < ecc; i++) {
      let d = S[i];
      for (let j = 1; j <= L; j++) d ^= gmul(C[j] || 0, S[i - j]);
      if (d === 0) { m++; continue; }
      const T = C.slice(), coef = gdiv(d, b);
      while (C.length < B.length + m) C.push(0);
      for (let j = 0; j < B.length; j++) C[j + m] ^= gmul(coef, B[j]);
      if (2 * L <= i) { L = i + 1 - L; B = T; b = d; m = 1; } else m++;
    }
    if (L > ecc / 2) return null;
    // Chien: xatolik o'rinlari
    const pos = [];
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let j = 0; j <= L; j++) v ^= gmul(C[j] || 0, EXP[(255 - ((n - 1 - i) % 255)) * j % 255]);
      if (v === 0) pos.push(i);
    }
    if (pos.length !== L) return null;
    // Omega = S(x)*C(x) mod x^ecc
    const om = new Array(ecc).fill(0);
    for (let i = 0; i < ecc; i++) for (let j = 0; j <= i && j <= L; j++) om[i] ^= gmul(C[j] || 0, S[i - j]);
    const out = block.slice();
    for (const p of pos) {
      const xi = EXP[(n - 1 - p) % 255], xinv = EXP[(255 - ((n - 1 - p) % 255)) % 255];
      let num = 0, pw = 1;
      for (let j = 0; j < ecc; j++) { num ^= gmul(om[j], pw); pw = gmul(pw, xinv); }
      let den = 0;
      for (let j = 1; j <= L; j += 2) den ^= gmul(C[j] || 0, EXP[(255 - ((n - 1 - p) % 255)) * (j - 1) % 255]);
      if (!den) return null;
      out[p] ^= gdiv(gmul(num, xi), den);
    }
    // tekshiruv
    for (let i = 0; i < ecc; i++) { let s = 0; for (let j = 0; j < n; j++) s = gmul(s, EXP[i]) ^ out[j]; if (s) return null; }
    return out;
  }

  /* ---------- format / funksiya hududlari ---------- */
  const bchFmt = d => { let v = d << 10; for (let i = 14; i >= 10; i--) if (v & (1 << i)) v ^= 0x537 << (i - 10); return ((d << 10) | v) ^ 0x5412; };
  const FORMATS = []; for (let d = 0; d < 32; d++) FORMATS.push([d, bchFmt(d)]);
  const popc = x => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };

  const funcCache = {};
  function funcMap(ver) {
    if (funcCache[ver]) return funcCache[ver];
    const N = 17 + 4 * ver, F = Array.from({ length: N }, () => new Uint8Array(N));
    const mark = (r0, c0, h, w) => { for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) if (r >= 0 && c >= 0 && r < N && c < N) F[r][c] = 1; };
    mark(0, 0, 9, 9); mark(0, N - 8, 9, 8); mark(N - 8, 0, 8, 9);
    for (let i = 0; i < N; i++) { F[6][i] = 1; F[i][6] = 1; }
    const al = ALIGN[ver];
    for (const ar of al) for (const ac of al) {
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === al[al.length - 1]) || (ac === 6 && ar === al[al.length - 1])) continue;
      mark(ar - 2, ac - 2, 5, 5);
    }
    if (ver >= 7) { mark(0, N - 11, 6, 3); mark(N - 11, 0, 3, 6); }
    return (funcCache[ver] = F);
  }

  /* ---------- matritsadan matn ---------- */
  function readMatrix(M, N) {
    const ver = (N - 17) / 4;
    if (!QR_M[ver]) return null;
    const g = (r, c) => M[r][c];
    // format ma'lumoti (ikki nusxa)
    let f1 = 0, f2 = 0;
    for (let i = 0; i <= 5; i++) f1 |= g(i, 8) << i;
    f1 |= g(7, 8) << 6; f1 |= g(8, 8) << 7; f1 |= g(8, 7) << 8;
    for (let i = 9; i < 15; i++) f1 |= g(8, 14 - i) << i;
    for (let i = 0; i < 8; i++) f2 |= g(8, N - 1 - i) << i;
    for (let i = 8; i < 15; i++) f2 |= g(N - 15 + i, 8) << i;
    let best = null, bd = 99;
    for (const [d, code] of FORMATS) { const x = Math.min(popc(code ^ f1), popc(code ^ f2)); if (x < bd) { bd = x; best = d; } }
    if (bd > 3 || (best >> 3) !== 0) return null;      // faqat M daraja
    const mask = best & 7;
    const mf = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (((r / 2) | 0) + ((c / 3) | 0)) % 2 === 0,
      (r, c) => ((r * c) % 2 + (r * c) % 3) === 0, (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0, (r, c) => ((((r + c) % 2) + (r * c) % 3) % 2) === 0][mask];
    const F = funcMap(ver), bits = [];
    let up = true;
    for (let col = N - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let k = 0; k < N; k++) {
        const r = up ? N - 1 - k : k;
        for (const c of [col, col - 1]) if (!F[r][c]) bits.push(g(r, c) ^ (mf(r, c) ? 1 : 0));
      }
      up = !up;
    }
    const cws = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; cws.push(v); }
    const [ecc, b1, d1, b2, d2] = QR_M[ver];
    const nb = b1 + b2, total = b1 * d1 + b2 * d2;
    const blocks = Array.from({ length: nb }, (_, i) => ({ d: i < b1 ? d1 : d2, data: [], ecc: [] }));
    let p = 0;
    const maxD = Math.max(d1, d2 || 0);
    for (let i = 0; i < maxD; i++) for (const bl of blocks) if (i < bl.d) bl.data.push(cws[p++]);
    for (let i = 0; i < ecc; i++) for (const bl of blocks) bl.ecc.push(cws[p++]);
    const data = [];
    for (const bl of blocks) {
      const fixed = rsCorrect(bl.data.concat(bl.ecc), ecc);
      if (!fixed) return null;
      for (let i = 0; i < bl.d; i++) data.push(fixed[i]);
    }
    if (data.length !== total) return null;
    // bit oqimi
    let bi = 0; const rd = n => { let v = 0; for (let i = 0; i < n; i++) { const byte = data[bi >> 3]; v = (v << 1) | ((byte >> (7 - (bi & 7))) & 1); bi++; } return v; };
    if (rd(4) !== 4) return null;
    const cnt = rd(ver < 10 ? 8 : 16);
    if (cnt * 8 > total * 8 - bi) return null;
    const out = new Uint8Array(cnt);
    for (let i = 0; i < cnt; i++) out[i] = rd(8);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(out); } catch (e) { return null; }
  }

  /* ---------- tasvir: kulrang + adaptiv binarlash ---------- */
  function binarize(rgba, w, h) {
    const gray = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4) gray[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += gray[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    const win = Math.max(15, ((Math.min(w, h) / 6) | 0) | 1), half = win >> 1;
    const bw = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - half), y1 = Math.min(h, y + half + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - half), x1 = Math.min(w, x + half + 1);
        const s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
        const mean = s / ((x1 - x0) * (y1 - y0));
        bw[y * w + x] = gray[y * w + x] < mean * 0.9 - 3 ? 1 : 0;
      }
    }
    return bw;
  }

  /* ---------- finder (1:1:3:1:1) ---------- */
  function ratioOK(r) {
    const tot = r[0] + r[1] + r[2] + r[3] + r[4]; if (tot < 7) return false;
    const u = tot / 7, tol = u * 0.75;
    return Math.abs(r[0] - u) < tol && Math.abs(r[1] - u) < tol && Math.abs(r[2] - 3 * u) < 3 * tol && Math.abs(r[3] - u) < tol && Math.abs(r[4] - u) < tol;
  }
  function vertCheck(bw, w, h, cx, cy) {
    const x = Math.round(cx); const col = y => bw[y * w + x];
    let y = Math.round(cy); if (!col(y)) return null;
    const r = [0, 0, 0, 0, 0];
    let yy = y; while (yy >= 0 && col(yy)) { r[2]++; yy--; }
    while (yy >= 0 && !col(yy)) { r[1]++; yy--; }
    while (yy >= 0 && col(yy)) { r[0]++; yy--; }
    yy = y + 1; while (yy < h && col(yy)) { r[2]++; yy++; }
    while (yy < h && !col(yy)) { r[3]++; yy++; }
    while (yy < h && col(yy)) { r[4]++; yy++; }
    if (!ratioOK(r)) return null;
    return { cy: yy - r[4] - r[3] - r[2] / 2, size: r[0] + r[1] + r[2] + r[3] + r[4] };
  }
  function findFinders(bw, w, h) {
    const cands = [];
    for (let y = 0; y < h; y++) {
      let x = 0; const runs = [];
      let cur = bw[y * w], start = 0;
      for (x = 1; x <= w; x++) {
        const v = x < w ? bw[y * w + x] : -1;
        if (v !== cur) { runs.push([cur, start, x - start]); cur = v; start = x; }
      }
      for (let i = 0; i + 4 < runs.length; i++) {
        if (runs[i][0] !== 1) continue;
        const r = [runs[i][2], runs[i + 1][2], runs[i + 2][2], runs[i + 3][2], runs[i + 4][2]];
        if (!ratioOK(r)) continue;
        const cx = runs[i + 2][1] + runs[i + 2][2] / 2, hs = r[0] + r[1] + r[2] + r[3] + r[4];
        const vc = vertCheck(bw, w, h, cx, y); if (!vc) continue;
        if (Math.abs(vc.size - hs) > hs * 0.6) continue;
        const cy = vc.cy, sz = (hs + vc.size) / 2;
        let m = null;
        for (const c of cands) if (Math.hypot(c.x - cx, c.y - cy) < Math.max(4, c.size / 7 * 2.5)) { m = c; break; }
        if (m) { m.x = (m.x * m.n + cx) / (m.n + 1); m.y = (m.y * m.n + cy) / (m.n + 1); m.size = (m.size * m.n + sz) / (m.n + 1); m.n++; }
        else cands.push({ x: cx, y: cy, size: sz, n: 1 });
      }
    }
    return cands.filter(c => c.n >= 2).sort((a, b) => b.n - a.n).slice(0, 10);
  }

  /* ---------- gomografiya ---------- */
  function homography(src, dst) {     // src: [[u,v]x4] (modul) -> dst: [[x,y]x4] (piksel)
    const A = [], B = [];
    for (let i = 0; i < 4; i++) {
      const [u, v] = src[i], [x, y] = dst[i];
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); B.push(x);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); B.push(y);
    }
    for (let i = 0; i < 8; i++) {
      let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      if (Math.abs(A[p][i]) < 1e-12) return null;
      [A[i], A[p]] = [A[p], A[i]]; [B[i], B[p]] = [B[p], B[i]];
      for (let r = i + 1; r < 8; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c]; B[r] -= f * B[i]; }
    }
    const h = new Array(8);
    for (let i = 7; i >= 0; i--) { let s = B[i]; for (let c = i + 1; c < 8; c++) s -= A[i][c] * h[c]; h[i] = s / A[i][i]; }
    return h;
  }
  const mapPt = (h, u, v) => { const d = h[6] * u + h[7] * v + 1; return [(h[0] * u + h[1] * v + h[2]) / d, (h[3] * u + h[4] * v + h[5]) / d]; };

  function sampleWith(bw, w, h, H, N) {
    const M = Array.from({ length: N }, () => new Uint8Array(N));
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      let s = 0;
      for (const [du, dv] of [[0, 0], [-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]]) {
        const [x, y] = mapPt(H, c + 0.5 + du, r + 0.5 + dv);
        const xi = Math.round(x - 0.5), yi = Math.round(y - 0.5);
        if (xi < 0 || yi < 0 || xi >= w || yi >= h) return null;
        s += bw[yi * w + xi];
      }
      M[r][c] = s >= 3 ? 1 : 0;
    }
    return M;
  }
  function alignScore(bw, w, h, H, ar, ac) {
    let sc = 0;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const [x, y] = mapPt(H, ac + dc + 0.5, ar + dr + 0.5);
      const xi = Math.round(x - 0.5), yi = Math.round(y - 0.5);
      if (xi < 0 || yi < 0 || xi >= w || yi >= h) return -99;
      const want = (Math.max(Math.abs(dr), Math.abs(dc)) !== 1) ? 1 : 0;
      sc += bw[yi * w + xi] === want ? 1 : 0;
    }
    return sc;
  }

  function tryTriple(bw, w, h, tl, tr, bl) {
    const d = Math.hypot(tr.x - tl.x, tr.y - tl.y), d2 = Math.hypot(bl.x - tl.x, bl.y - tl.y);
    const unit = (tl.size + tr.size + bl.size) / 21;
    const est = (d + d2) / 2 / unit + 7, ver0 = Math.round((est - 17) / 4);
    for (const dv of [0, 1, -1, 2, -2]) {
      const ver = ver0 + dv; if (!QR_M[ver]) continue;
      const N = 17 + 4 * ver;
      // 4-nuqta: TL, TR, BL va 4-chi (hizalash yoki parallelogramm)
      const bx = tr.x + bl.x - tl.x, by = tr.y + bl.y - tl.y;
      const src = [[3.5, 3.5], [N - 3.5, 3.5], [3.5, N - 3.5], [N - 3.5, N - 3.5]];
      let H = homography(src, [[tl.x, tl.y], [tr.x, tr.y], [bl.x, bl.y], [bx, by]]);
      if (!H) continue;
      const tries = [H];
      if (ver >= 2) {
        const a = ALIGN[ver], ap = a[a.length - 1];
        let best = -1, bp = null;
        for (let dr = -3; dr <= 3; dr += 0.5) for (let dc = -3; dc <= 3; dc += 0.5) {
          const s = alignScore(bw, w, h, H, ap + dr, ap + dc);
          if (s > best) { best = s; bp = [dr, dc]; }
        }
        if (best >= 19 && bp) {
          const [px, py] = mapPt(H, ap + bp[1] + 0.5, ap + bp[0] + 0.5);
          const H2 = homography([[3.5, 3.5], [N - 3.5, 3.5], [3.5, N - 3.5], [ap + 0.5, ap + 0.5]], [[tl.x, tl.y], [tr.x, tr.y], [bl.x, bl.y], [px, py]]);
          if (H2) tries.unshift(H2);
        }
      }
      for (const HH of tries) {
        const M = sampleWith(bw, w, h, HH, N);
        if (!M) continue;
        const t = readMatrix(M, N);
        if (t !== null) return t;
      }
    }
    return null;
  }

  function decodeBW(bw, w, h) {
    const f = findFinders(bw, w, h);
    if (f.length < 3) return null;
    const combos = [];
    for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) for (let k = j + 1; k < f.length; k++) {
      const P = [f[i], f[j], f[k]];
      const ss = P.map(p => p.size), mx = Math.max(...ss), mn = Math.min(...ss);
      if (mx / mn > 1.6) continue;
      const d = [Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y), Math.hypot(P[1].x - P[2].x, P[1].y - P[2].y), Math.hypot(P[0].x - P[2].x, P[0].y - P[2].y)];
      // to'g'ri burchak: eng uzun tomon qarshisidagi nuqta — TL
      const idx = d.indexOf(Math.max(...d)); const tlIdx = [2, 0, 1][idx];     // d0: P0-P1 -> qarshi P2; d1: P1-P2 -> P0; d2: P0-P2 -> P1
      const tlP = P[tlIdx], others = P.filter((_, q) => q !== tlIdx);
      const a = Math.hypot(others[0].x - tlP.x, others[0].y - tlP.y), b = Math.hypot(others[1].x - tlP.x, others[1].y - tlP.y), c = Math.max(...d);
      const dev = Math.abs(a * a + b * b - c * c) / (c * c) + Math.abs(a - b) / Math.max(a, b);
      if (dev > 0.5) continue;
      combos.push({ dev, tl: tlP, o: others });
    }
    combos.sort((x, y) => x.dev - y.dev);
    for (const cb of combos.slice(0, 6)) {
      let [A, B] = cb.o;
      const cross = (A.x - cb.tl.x) * (B.y - cb.tl.y) - (A.y - cb.tl.y) * (B.x - cb.tl.x);
      const tr = cross > 0 ? A : B, bl = cross > 0 ? B : A;
      const t = tryTriple(bw, w, h, cb.tl, tr, bl);
      if (t !== null) return t;
    }
    return null;
  }

  function decode(rgba, w, h, big) {
    const r = decode1(rgba, w, h, 1100);
    if (r !== null || !big || Math.max(w, h) <= 1100) return r;
    return decode1(rgba, w, h, 2600);
  }
  function decode1(rgba, w, h, MAXD) {
    if (Math.max(w, h) > MAXD) {
      const s = MAXD / Math.max(w, h), nw = Math.round(w * s), nh = Math.round(h * s), out = new Uint8ClampedArray(nw * nh * 4);
      for (let y = 0; y < nh; y++) {
        const sy0 = Math.floor(y / s), sy1 = Math.min(h, Math.max(sy0 + 1, Math.floor((y + 1) / s)));
        for (let x = 0; x < nw; x++) {
          const sx0 = Math.floor(x / s), sx1 = Math.min(w, Math.max(sx0 + 1, Math.floor((x + 1) / s)));
          let r = 0, g = 0, b = 0, n = 0;
          for (let yy = sy0; yy < sy1; yy++) for (let xx = sx0; xx < sx1; xx++) { const i = (yy * w + xx) * 4; r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++; }
          const o = (y * nw + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
        }
      }
      rgba = out; w = nw; h = nh;
    }
    return decodeBW(binarize(rgba, w, h), w, h);
  }
  return { decode };
})();
