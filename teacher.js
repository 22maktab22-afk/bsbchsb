'use strict';
/* =====================================================================
   O'QITUVCHINING CHORAKLIK VA YILLIK HISOBOTI
   Faqat O'ZINGIZ ilovada olgan BSB/ÇSB hisobotlaridagi QR-kod skanerlanadi (QR imzosi hisobingizga bog'langan,
   server tekshiradi). Skanerlangan natijalardan tahlilli choraklik / yillik PDF tayyorlanadi.
   ===================================================================== */
const TSCAN_KEY = 'bsb.scans.teacher';
function loadTScans() { const d = Store.get(TSCAN_KEY, {}); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; }
function saveTScans(d) { Store.set(TSCAN_KEY, d); }
const tKind = r => (/^CHSB/i.test(r.test || '') ? 'CHSB' : 'BSB');
const tKey = r => [r.fan, r.sinf, r.chorak, r.test].map(x => String(x || '').toLowerCase().replace(/['‘’ʻʼ`´\s]/g, '')).join('|');
const tStat = r => r.n > 0 ? { q: (r.g4 + r.g5) / r.n * 100, s: (r.g3 + r.g4 + r.g5) / r.n * 100, a: r.sp / r.n } : { q: 0, s: 0, a: 0 };
const tf1 = v => String(Math.round(v * 10) / 10);
function tEduYear() { const d = new Date(); const y = d.getFullYear(); return d.getMonth() >= 8 ? `${y}–${y + 1}` : `${y - 1}–${y}`; }


/* ===== Tayyorlangan hisobotlar arxivi (SERVERDA saqlanadi, har foydalanuvchiga alohida) ===== */
async function taList() { const r = await api('rep_list', { token: Auth.token }); if (!r || !r.ok) throw new Error((r && r.error) || 'Server bilan aloqa yo‘q'); return r.items || []; }
async function taDelete(id) { const r = await api('rep_del', { token: Auth.token, id }); if (!r || !r.ok) throw new Error((r && r.error) || 'O‘chirib bo‘lmadi'); }
async function taDeleteAll() { const r = await api('rep_del', { token: Auth.token, all: 1 }); if (!r || !r.ok) throw new Error((r && r.error) || 'O‘chirib bo‘lmadi'); }
async function taGet(id) {
  const r = await fetch(API_URL + '?action=rep_get', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: Auth.token, id }), cache: 'no-store' });
  if (!(r.headers.get('content-type') || '').includes('application/pdf')) { let j = {}; try { j = await r.json(); } catch (e) { /* ignore */ } throw new Error(j.error || 'Hisobot topilmadi'); }
  return new Uint8Array(await r.arrayBuffer());
}
const taFmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const taFmtDate = t => { const d = new Date(t), p = x => String(x).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };

function openTArchive() {
  const el = h('div', { class: 'screen' });
  const listEl = h('div', { class: 'sc-list' });
  const draw = async () => {
    listEl.replaceChildren();
    let items = [];
    try { items = await taList(); } catch (e) { listEl.append(h('div', { class: 'empty', text: 'Arxivni ochib bo‘lmadi: ' + e.message })); return; }
    if (!items.length) { listEl.append(h('div', { class: 'empty', text: 'Arxiv bo‘sh. Tayyorlangan hisobotlar shu yerda avtomatik saqlanadi.' })); return; }
    listEl.append(h('div', { class: 'sc-count', text: `Saqlangan hisobotlar: ${items.length} ta` }));
    items.forEach(r => listEl.append(h('div', { class: 'sc-item' },
      h('div', { class: 'sc-badge', text: r.mode === 'yil' ? 'Yil' : (r.chorak || '').slice(0, 1) + '-ch' }),
      h('div', { class: 'sc-body' },
        h('b', { text: r.title }),
        h('span', { class: 'sc-meta', text: `${taFmtDate(r.created)} · ${taFmtSize(r.size)}` })),
      h('button', { class: 'sm-ib', type: 'button', 'aria-label': 'Ochish', text: '📄', onclick: async () => { try { const ab = await withBusy(() => taGet(r.id), 'Yuklanmoqda…'); await savePdfFiles([{ bytes: ab, filename: r.filename }], 'Saqlangan hisobot'); } catch (e) { await Dlg.error('Xatolik', e.message); } } }),
      h('button', { class: 'sm-ib del', type: 'button', 'aria-label': 'O‘chirish', text: '🗑', onclick: async () => { if (!await Dlg.confirm('O‘chirish', `“${r.title}” arxivdan o‘chirilsinmi?`, 'Ha, o‘chirilsin', 'Bekor')) return; try { await taDelete(r.id); } catch (e) { await Dlg.error('Xatolik', e.message); } draw(); } }))));
  };
  const clearAll = async () => {
    const items = await taList().catch(() => []);
    if (!items.length) { await Dlg.warn('Arxiv', 'Arxiv bo‘sh.'); return; }
    if (!await Dlg.confirm('Hammasini o‘chirish', `Arxivdagi ${items.length} ta hisobot o‘chirilsinmi? Bu amalni qaytarib bo‘lmaydi.`, 'Ha, hammasi', 'Bekor')) return;
    try { await taDeleteAll(); } catch (e) { await Dlg.error('Xatolik', e.message); } draw();
  };
  el.append(topbar('🗂 Hisobotlar arxivi', 'Tayyorlangan choraklik va yillik hisobotlar'),
    h('div', { class: 'content' },
      h('div', { class: 'card' }, h('p', { class: 'msg', text: 'Tayyorlangan har bir hisobot shu yerda avtomatik saqlanadi (serverda, istalgan qurilmadan ko‘rinadi; eng oxirgi 40 tasi). 📄 — qayta ochish/yuklash, 🗑 — o‘chirish.' })),
      h('div', { class: 'btnrow' }, h('button', { class: 'btn danger', type: 'button', text: '🗑 Hammasini o‘chirish', onclick: clearAll }), h('button', { class: 'btn amber', type: 'button', text: '⬅ Orqaga', onclick: () => back() })),
      listEl));
  push(el); draw();
}

function openTScanner() {
  const el = h('div', { class: 'screen' });
  const video = h('video', { class: 'sc-video', playsinline: true, muted: true, autoplay: true });
  video.muted = true;
  const frame = h('div', { class: 'sc-frame' }, h('i'), h('i'), h('i'), h('i'));
  const status = h('div', { class: 'sc-status', text: 'Kamerani yoqing va o‘zingiz olgan hisobotdagi QR-kodni ramkaga keltiring' });
  const zoomInp = h('input', { type: 'range', class: 'sc-zoom', min: '1', max: '1', step: '0.1', value: '1', 'aria-label': 'Yaqinlashtirish' });
  const zoomLbl = h('span', { class: 'sc-zl', text: '1×' });
  const torchBtn = h('button', { class: 'btn muted sc-torch', type: 'button', text: '🔦', 'aria-label': 'Chiroq', hidden: true });
  const zoomBox = h('label', { class: 'sc-zoomrow', hidden: true }, h('span', { text: '🔍' }), zoomInp, zoomLbl);
  const snapBtn = h('button', { class: 'btn primary sc-snap', type: 'button', text: '📸 Aniq olish', hidden: true });
  const ctl = h('div', { class: 'sc-ctl', hidden: true }, zoomBox, torchBtn, snapBtn);
  const stage = h('div', { class: 'sc-stage', hidden: true }, video, frame);
  const listEl = h('div', { class: 'sc-list' });
  const camBtn = h('button', { class: 'btn green', type: 'button', text: '📷 Kamerani yoqish' });
  const imgInp = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  let stream = null, timer = null, busy = false, detector = null, last = '', lastAt = 0, track = null, caps = {}, torchOn = false, imgCap = null, hintT = null;
  const canvas = document.createElement('canvas'); const cx = canvas.getContext('2d', { willReadFrequently: true });
  try { if ('BarcodeDetector' in window) detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; }

  const drawList = () => {
    const sc = Object.entries(loadTScans()).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    listEl.replaceChildren();
    if (!sc.length) { listEl.append(h('div', { class: 'empty', text: 'Hozircha skanerlangan hisobot yo‘q' })); return; }
    listEl.append(h('div', { class: 'sc-count', text: `Skanerlangan natijalar: ${sc.length} ta` }));
    sc.forEach(([k, s]) => {
      const r = s.rec, st = tStat(r);
      listEl.append(h('div', { class: 'sc-item' },
        h('div', { class: 'sc-badge', text: r.sinf }),
        h('div', { class: 'sc-body' },
          h('b', { text: `${r.fan} · ${r.chorak} · ${r.test}` }),
          h('span', { class: 'sc-meta', text: `${r.n} ta o‘quvchi · sifat ${tf1(st.q)}% · o‘zlashtirish ${tf1(st.s)}%` }),
          h('span', { class: 'sc-v ok', text: '✔ imzo tasdiqlangan' })),
        h('button', { class: 'sm-ib del', type: 'button', 'aria-label': 'O‘chirish', text: '🗑', onclick: () => { const d = loadTScans(); delete d[k]; saveTScans(d); drawList(); } })));
    });
  };
  const bad = t => { status.textContent = t; status.className = 'sc-status bad'; };

  const accept = async (text) => {
    const now = Date.now();
    if (text === last && now - lastAt < 4000) return;
    last = text; lastAt = now;
    if (!/^(B4|Q4|Q5)\|/.test(String(text).trim())) { bad('⚠ Bu sizning BSB/ÇSB yoki choraklik hisobotingiz QR-kodi emas'); return; }
    if (!Auth.token) { bad('⛔ Skanerlash uchun tizimga kiring'); return; }
    let j;
    try { j = await api('qr_check', { token: Auth.token, payload: String(text).trim() }); } catch (e) { j = null; }
    if (!j || !j.ok || !j.recs || !j.recs.length) { bad('⛔ ' + ((j && j.error) || 'Tekshirib bo‘lmadi. Internetni tekshiring.')); return; }
    const d = loadTScans(); let upd = 0;
    j.recs.forEach((r0, ix) => { const r = Object.assign({}, r0); delete r.date; const k = tKey(r); if (d[k]) upd++; d[k] = { payload: String(text).trim(), k: ix, rec: r, at: Date.now() }; });
    saveTScans(d);
    try { navigator.vibrate && navigator.vibrate(70); } catch (e) { /* ignore */ }
    const r = j.recs[0];
    status.textContent = j.recs.length > 1 ? `✅ ${r.fan} · ${r.chorak} · ${tKind(r)} — ${j.recs.length} ta natija ${upd ? 'yangilandi' : 'qo‘shildi'}` : `✅ ${r.fan} ${r.sinf} ${r.chorak} ${r.test} — ${r.n} ta o‘quvchi ${upd ? 'yangilandi' : 'qo‘shildi'}`;
    status.className = 'sc-status ok';
    drawList();
  };

  let tn = 0;
  // kadrni turli ko'rinishda o'qiymiz: markaz (to'liq piksel), butun kadr, kichik markaz. Aniqlik ko'proq, QR kichik bo'lsa ham topiladi.
  const grab = (mode) => {
    const vw = video.videoWidth, vh = video.videoHeight; if (!vw || !vh) return null;
    const m = Math.min(vw, vh);
    const m2 = mode === 3 ? 0 : mode, boost = mode === 2 || mode === 3;
    const filt = () => { try { cx.filter = boost ? 'grayscale(1) contrast(1.9)' : 'none'; } catch (e) { /* eski brauzer */ } };   // xira QR uchun kontrast oshiriladi (canvas o'lchami o'zgarganda sozlama tiklanadi)
    if (m2 === 1) { const s = Math.min(1, 2000 / Math.max(vw, vh)); canvas.width = Math.round(vw * s); canvas.height = Math.round(vh * s); filt(); cx.drawImage(video, 0, 0, canvas.width, canvas.height); }
    else {
      const frac = m2 === 0 ? 0.72 : 0.46, sz = Math.min(1700, Math.round(m * frac)), sx = Math.round((vw - sz) / 2), sy = Math.round((vh - sz) / 2);
      canvas.width = sz; canvas.height = sz; filt(); cx.drawImage(video, sx, sy, sz, sz, 0, 0, sz, sz);
    }
    return cx.getImageData(0, 0, canvas.width, canvas.height);
  };
  const tick = async () => {
    if (busy || !stream) return; busy = true;
    try {
      let text = null;
      if (detector) { const r = await detector.detect(video); if (r && r.length) text = r[0].rawValue; }
      if (!text) { const im = grab(tn++ % 4); if (im) text = QRScan.decode(im.data, im.width, im.height, true); }
      if (text) await accept(text);
    } catch (e) { /* kadr o'qilmadi */ }
    busy = false;
  };
  const stop = () => {
    clearInterval(timer); timer = null;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    clearTimeout(hintT); imgCap = null;
    video.srcObject = null; stage.hidden = true; ctl.hidden = true; track = null; torchOn = false; camBtn.textContent = '📷 Kamerani yoqish';
  };
  const start = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { await Dlg.warn('Kamera', 'Bu brauzerda kamera ishlamaydi (yoki sahifa HTTPS emas). “Rasmdan o‘qish” tugmasidan foydalaning.'); return; }
    const base = { facingMode: { ideal: 'environment' } };
    try { stream = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 30 } }, base), audio: false }); }
    catch (e1) {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ width: { ideal: 1920 }, height: { ideal: 1080 } }, base), audio: false }); }
      catch (e) { await Dlg.warn('Kamera ruxsati', 'Kameraga ruxsat berilmadi. Brauzer sozlamalarida ruxsat bering yoki “Rasmdan o‘qish” tugmasidan foydalaning.'); return; }
    }
    track = stream.getVideoTracks()[0]; caps = {};
    try { caps = track.getCapabilities ? track.getCapabilities() : {}; } catch (e) { caps = {}; }
    try { if (caps.focusMode && caps.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { /* ignore */ }
    // yaqinlashtirish (agar qurilma qo'llasa)
    try {
      if (caps.zoom && caps.zoom.max > caps.zoom.min) {
        zoomInp.min = String(caps.zoom.min); zoomInp.max = String(Math.min(caps.zoom.max, 6)); zoomInp.step = String(caps.zoom.step || 0.1);
        const z0 = Math.min(caps.zoom.max, Math.max(caps.zoom.min, 1.5)); zoomInp.value = String(z0); zoomLbl.textContent = z0.toFixed(1) + '×';
        await track.applyConstraints({ advanced: [{ zoom: z0 }] }); zoomBox.hidden = false;
      }
    } catch (e) { /* ignore */ }
    try { torchBtn.hidden = !caps.torch; torchOn = false; torchBtn.classList.remove('on'); } catch (e) { /* ignore */ }
    // foto rejimi: video oqimiga qaraganda ancha aniq (avtofokus bilan to'liq o'lchamli surat)
    try { imgCap = (typeof ImageCapture !== 'undefined' && track) ? new ImageCapture(track) : null; } catch (e) { imgCap = null; }
    snapBtn.hidden = !(imgCap && imgCap.takePhoto);
    ctl.hidden = zoomBox.hidden && torchBtn.hidden && snapBtn.hidden;
    video.srcObject = stream; stage.hidden = false; camBtn.textContent = '⏹ To‘xtatish';
    try { await video.play(); } catch (e) { /* ignore */ }
    status.textContent = 'QR-kodni ramkaga keltiring…'; status.className = 'sc-status';
    timer = setInterval(tick, 300);
    clearTimeout(hintT);
    hintT = setTimeout(() => { if (stream && !snapBtn.hidden && !/✅/.test(status.textContent)) { status.textContent = 'QR xira bo‘lsa, “📸 Aniq olish” tugmasini bosing.'; status.className = 'sc-status'; } }, 5000);
  };
  zoomInp.addEventListener('input', async () => {
    const z = parseFloat(zoomInp.value); zoomLbl.textContent = z.toFixed(1) + '×';
    try { if (track) await track.applyConstraints({ advanced: [{ zoom: z }] }); } catch (e) { /* ignore */ }
  });
  torchBtn.onclick = async () => {
    try { torchOn = !torchOn; await track.applyConstraints({ advanced: [{ torch: torchOn }] }); torchBtn.classList.toggle('on', torchOn); } catch (e) { torchOn = false; }
  };
  // ekranga bosish = qayta fokuslash (qurilma qo'llasa)
  stage.addEventListener('click', async () => {
    if (!track || !caps.focusMode) return;
    try {
      if (caps.focusMode.includes('single-shot')) { await track.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] }); setTimeout(() => { try { if (track && caps.focusMode.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { /* ignore */ } }, 1500); }
      else if (caps.focusMode.includes('continuous')) { await track.applyConstraints({ advanced: [{ focusMode: 'manual' }] }); setTimeout(() => { try { track && track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { /* ignore */ } }, 250); }
    } catch (e) { /* ignore */ }
  });
  camBtn.onclick = () => (stream ? stop() : start());
  el._leave = stop;

  // rasmdan o'qish: avval native BarcodeDetector, so'ng o'z dekoderimiz: butun rasm, markaz va bir-birini qoplovchi bo'laklar (to'liq aniqlikda)
  const decodeCanvas = async () => {
    if (detector) { try { const r = await detector.detect(canvas); if (r && r.length) return r[0].rawValue; } catch (e) { /* ignore */ } }
    const im = cx.getImageData(0, 0, canvas.width, canvas.height);
    return QRScan.decode(im.data, im.width, im.height, true);
  };
  const decodeBitmap = async (bmp) => {
    const W = bmp.width, H = bmp.height;
    const draw = (sx, sy, sw, sh, scale) => { canvas.width = Math.max(1, Math.round(sw * scale)); canvas.height = Math.max(1, Math.round(sh * scale)); try { cx.filter = 'none'; } catch (e) { /* ignore */ } cx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height); };
    let t;
    draw(0, 0, W, H, Math.min(1, 2600 / Math.max(W, H))); if ((t = await decodeCanvas())) return t;
    if (Math.max(W, H) > 1500) {
      const T = 1400, st = 700;                              // bo'laklar: QR kichik bo'lsa ham to'liq piksellarda o'qiladi
      for (let y = 0; y < H; y += st) for (let x = 0; x < W; x += st) {
        const sw = Math.min(T, W - x), sh = Math.min(T, H - y); if (sw < 300 || sh < 300) continue;
        draw(x, y, sw, sh, 1); if ((t = await decodeCanvas())) return t;
        if (x + T >= W) break;
      }
    }
    return null;
  };
  const handleFiles = async (files) => {
    let nb = 0; status.textContent = 'Rasm o‘qilmoqda…'; status.className = 'sc-status';
    for (const f of files) {
      try {
        const bmp = await createImageBitmap(f);
        const text = await decodeBitmap(bmp);
        if (text) { last = ''; await accept(text); } else nb++;
      } catch (e) { nb++; }
    }
    if (nb) { status.textContent = 'QR topilmadi'; await Dlg.warn('QR topilmadi', `${nb} ta rasmda QR-kod o‘qilmadi. QR-kod rasmda aniq, to‘liq va yorug‘ bo‘lishi kerak. Yoki telefon kamerasi bilan o‘qib, “QR matnini qo‘yish” tugmasidan foydalaning.`); }
  };
  imgInp.addEventListener('change', async () => { const files = [...(imgInp.files || [])]; imgInp.value = ''; await handleFiles(files); });
  const capInp = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
  capInp.addEventListener('change', async () => { const files = [...(capInp.files || [])]; capInp.value = ''; await handleFiles(files); });
  snapBtn.onclick = async () => {
    if (!imgCap || busy) return; busy = true; snapBtn.disabled = true;
    status.textContent = 'Aniq surat olinmoqda…'; status.className = 'sc-status';
    try {
      const blob = await imgCap.takePhoto({ fillLightMode: 'off' });
      const bmp = await createImageBitmap(blob);
      const text = await decodeBitmap(bmp);
      if (text) { last = ''; await accept(text); }
      else { status.textContent = 'Surat olindi, lekin QR topilmadi. QR ni ramka markaziga keltirib, qayta bosing.'; status.className = 'sc-status bad'; }
    } catch (e) { status.textContent = 'Foto rejimi ishlamadi. “📸 Telefon kamerasi bilan olish” tugmasidan foydalaning.'; status.className = 'sc-status bad'; }
    busy = false; snapBtn.disabled = false;
  };
  // telefonning o'z kamerasi o'qigan matnni nusxalab qo'yish
  const pasteQr = () => Dlg.custom((box, close) => {
    const ta = h('textarea', { class: 'inp', rows: '5', placeholder: 'Telefon kamerasi QR-kodni o‘qigach chiqqan matnni (B4|… yoki Q4|… bilan boshlanadi) shu yerga qo‘ying', style: 'width:100%;min-height:110px' });
    const ok = h('button', { class: 'btn primary', type: 'button', text: 'Qabul qilish' });
    ok.onclick = () => { const v = ta.value.trim(); close(true); if (v) { last = ''; accept(v); } };
    box.append(h('h3', { text: '📋 QR matnini qo‘yish' }),
      h('p', { class: 'msg', text: 'Telefonning oddiy kamerasi bilan QR-kodni o‘qing, chiqqan matnni nusxalab (“Nusxa olish”) shu yerga qo‘ying.' }), ta,
      h('div', { class: 'modal-actions col' }, ok, h('button', { class: 'btn muted', type: 'button', text: 'Bekor qilish', onclick: () => close(false) })));
  });

  el.append(
    topbar('📷 QR skanerlash', 'Faqat o‘zingizning hisobotlaringiz'),
    h('div', { class: 'content' },
      h('div', { class: 'card' },
        h('p', { class: 'msg', text: 'BSB/ÇSB hisobot PDF sining yuqori o‘ng burchagida QR-kod bor (choraklik hisobotda ham: yillik hisobot choraklik hisobotlarning QR-kodlaridan tayyorlanadi). Faqat shu hisobingizdan, ilovada olingan hisobotlar qabul qilinadi (boshqa ustozning yoki o‘zgartirilgan hisobot qabul qilinmaydi). Telefonni 15–25 sm masofada, yorug‘ joyda, qimirlatmasdan ushlang. QR xira ko‘rinsa, ekranni bir marta bosing (fokus) yoki yaqinlashtirish chizig‘idan foydalaning.' }),
        stage, ctl, status),
      h('div', { class: 'btnrow' }, camBtn,
        h('button', { class: 'btn report', type: 'button', text: '📸 Telefon kamerasi bilan olish', onclick: () => capInp.click() }),
        h('button', { class: 'btn report', type: 'button', text: '🖼 Rasmdan o‘qish', onclick: () => imgInp.click() }),
        h('button', { class: 'btn muted', type: 'button', text: '📋 QR matnini qo‘yish', onclick: pasteQr }),
        h('button', { class: 'btn amber', type: 'button', text: '⬅ Hisobotga qaytish', onclick: () => { stop(); back(); } })),
      listEl, imgInp, capInp));
  push(el);
  drawList();
}

function openTeacherReport() {
  const el = h('div', { class: 'screen' });
  const mode = selectEl('t-mode', QUARTERS.concat(['Yillik hisobot']), '1-chorak');
  const kind = selectEl('t-kind', ['BSB', 'CHSB'], 'BSB');
  const fan = h('select', { id: 't-fan', class: 'inp' });
  const maktab = h('input', { id: 't-maktab', class: 'inp', type: 'text', value: S.school || '', autocomplete: 'organization' });
  const teacher = h('input', { id: 't-teacher', class: 'inp', type: 'text', value: S.teacher || (Auth.user ? Auth.user.name || '' : '') });
  const method = h('input', { id: 't-method', class: 'inp', type: 'text' });
  const oibdo = h('input', { id: 't-oibdo', class: 'inp', type: 'text' });
  const infoEl = h('div', { class: 'p-info', style: 'white-space:pre-line' });
  const prev = h('div', { class: 'rtable-wrap' });
  const isYear = () => mode.value === 'Yillik hisobot';
  const scanned = () => Object.entries(loadTScans()).map(([k, s]) => Object.assign({ _k: k, _p: s.payload, _i: s.k || 0 }, s.rec)).filter(x => tKind(x) === kind.value);
  const inPeriod = x => isYear() || x.chorak === mode.value;
  const view = () => scanned().filter(x => inPeriod(x) && (!fan.value || x.fan === fan.value));

  const refresh = () => {
    const all = scanned();
    const fans = [...new Set(all.map(x => x.fan))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'uz'));
    const cur = fan.value;
    fan.replaceChildren(h('option', { value: '', text: 'Hamma fanlar' }), ...fans.map(f => h('option', { value: f, text: f })));
    fan.value = fans.includes(cur) ? cur : '';
    const rows = view().sort((a, b) => a.fan.localeCompare(b.fan, 'uz') || cmpSinf(a.sinf, b.sinf) || a.chorak.localeCompare(b.chorak) || a.test.localeCompare(b.test));
    const cov = QUARTERS.map(c => all.some(x => x.chorak === c) ? '✔' : '—');
    infoEl.textContent = `${kind.value} bo‘yicha skanerlangan choraklar: ${QUARTERS.map((c, i) => c[0] + '-ch ' + cov[i]).join('   ')}` +
      (isYear() && cov.some(c => c === '—') ? '\nYillik hisobot uchun yetishmayotgan choraklarning hisobotlarini ham skanerlang.' : '');
    prev.replaceChildren();
    if (!rows.length) { prev.append(h('div', { class: 'empty', text: Object.keys(loadTScans()).length ? 'Tanlangan davr, tur yoki fan uchun skanerlangan natija yo‘q.' : 'Hozircha skanerlangan hisobot yo‘q. “📷 QR skanerlash” tugmasini bosing.' })); return; }
    const tot = rows.reduce((t, x) => { t.n += x.n; t.g45 += x.g4 + x.g5; t.g345 += x.g3 + x.g4 + x.g5; return t; }, { n: 0, g45: 0, g345: 0 });
    prev.append(h('table', { class: 'rtable' },
      h('thead', {}, h('tr', {}, ['Sinf', 'Fan', 'Chorak', 'Test', 'Soni', 'Sifat %', 'O‘zl. %', ''].map(t => h('th', { text: t })))),
      h('tbody', {}, rows.map(r => { const st = tStat(r); return h('tr', {}, ...[r.sinf, r.fan, r.chorak.slice(0, 1) + '-ch', r.test, r.n, tf1(st.q), tf1(st.s)].map(t => h('td', { text: String(t) })),
        h('td', {}, h('button', { class: 'sm-ib del', type: 'button', 'aria-label': 'O‘chirish', text: '🗑', onclick: () => { const d = loadTScans(); delete d[r._k]; saveTScans(d); refresh(); } }))); }))));
    prev.append(h('div', { class: 'stats' }, h('span', { text: `Natijalar: ${tot.n}` }), h('span', { text: `Sifat: ${tf1(tot.n ? tot.g45 / tot.n * 100 : 0)}%` }), h('span', { text: `O‘zlashtirish: ${tf1(tot.n ? tot.g345 / tot.n * 100 : 0)}%` })));
  };
  [mode, kind, fan].forEach(c => c.addEventListener('change', refresh));

  const clearSel = async () => {
    const rows = view();
    if (!rows.length) { await Dlg.warn('O‘chirish', 'Tanlangan davr, tur va fan bo‘yicha o‘chiriladigan skanerlangan natija yo‘q.'); return; }
    const what = `${isYear() ? 'yillik (hamma choraklar)' : mode.value} · ${kind.value}${fan.value ? ' · ' + fan.value : ''}`;
    if (!await Dlg.confirm('O‘chirish', `Skanerlangan ${rows.length} ta natija o‘chirilsinmi?\n(${what})\n\nO‘quvchilar bazasi va arxiv o‘zgarmaydi.`, 'Ha, o‘chirilsin', 'Bekor')) return;
    const d = loadTScans(); rows.forEach(r => { delete d[r._k]; }); saveTScans(d); refresh();
  };

  const savePdf = async () => {
    if (!Auth.token) { showAuthScreen('Avval tizimga kiring.'); return; }
    const isCh = !isYear(), qi0 = QUARTERS.indexOf(mode.value);
    // choraklikda oldingi chorak ham yuboriladi (tahlilda solishtirish uchun)
    const use = scanned().filter(x => (!fan.value || x.fan === fan.value) && (!isCh || x.chorak === mode.value || (qi0 > 0 && x.chorak === QUARTERS[qi0 - 1])));
    if (!use.some(x => !isCh || x.chorak === mode.value)) { await Dlg.warn('Ogohlantirish', `${kind.value} bo‘yicha tanlangan davr uchun skanerlangan natija topilmadi. Avval hisobotlardagi QR-kodlarni skanerlang.`); return; }
    if (teacher.value.trim().length < 3) { await Dlg.warn('Ustoz nomi', '“Fan o‘qituvchisi (F.I.Sh)” maydonini to‘ldiring.'); teacher.focus(); return; }
    try {
      let bytes;
      const filename = ['hisobot', 'oqituvchi', isCh ? mode.value : 'yillik', kind.value, fan.value || ''].filter(Boolean).join('_').replace(/[\\/:*?"<>|\s]+/g, '_') + '.pdf';
      const meta = { title: `${isCh ? mode.value : 'Yillik'} · ${kind.value}${fan.value ? ' · ' + fan.value : ''}`, filename, fan: fan.value || '' };
      await withBusy(async () => {
        bytes = await apiPdf({ meta, kind: 'period', role: 'teacher', school: maktab.value.trim(), year: tEduYear(), mode: isCh ? 'chorak' : 'yil', chorak: isCh ? mode.value : '1-chorak', kindSel: kind.value,
          recs: [], scans: use.map(x => ({ p: x._p, k: x._i })), teacher: teacher.value.trim(), method: method.value.trim(), oibdo: oibdo.value.trim() });
      }, 'PDF serverda tayyorlanmoqda…');
      await savePdfFiles([{ bytes, filename }], bytes.reportId ? 'Tayyor (arxivga saqlandi 🗂)' : 'Tayyor');
    } catch (e) { console.error(e); await Dlg.error('Xatolik', 'PDF yaratishda xato:\n' + e.message); }
  };

  el.append(
    topbar('👩‍🏫 O‘qituvchining choraklik va yillik hisobot', 'Skanerlangan BSB / ÇSB natijalari asosida tahlil'),
    h('div', { class: 'content' },
      h('div', { class: 'card' },
        h('p', { class: 'msg', text: 'Hisobot BEPUL. Choraklik hisobot — o‘zingiz olgan BSB/ÇSB hisobotlaridagi QR-kodlardan; yillik hisobot — 4 ta choraklik hisobotingizdagi QR-kodlardan tayyorlanadi (tahlil, xulosa va tavsiyalar bilan). Faqat o‘z fanlaringiz va hisobotlaringiz qabul qilinadi.' }),
        h('div', { class: 'form' },
          field('Hisobot davri:', mode, 't-mode'), field('Turi:', kind, 't-kind'),
          field('Fan:', fan, 't-fan', 'full'),
          field('Maktab:', maktab, 't-maktab', 'full'),
          field('Fan o‘qituvchisi (F.I.Sh):', teacher, 't-teacher', 'full'),
          field('O‘IBDO‘:', oibdo, 't-oibdo', 'full'),
          field('Metodbirlashma rahbari:', method, 't-method', 'full'),
          infoEl)),
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn report', type: 'button', text: '📷 QR skanerlash', onclick: () => openTScanner() }),
        h('button', { class: 'btn danger', type: 'button', text: '🗑 O‘chirish', onclick: clearSel })),
      h('div', { class: 'btnrow' }, h('button', { class: 'btn amber', type: 'button', text: '🗂 Hisobotlar arxivi', onclick: () => openTArchive() })),
      h('div', { class: 'btnrow' }, h('button', { class: 'btn green', type: 'button', text: '📄 PDF hisobot (tahlil bilan)', onclick: savePdf })),
      prev));
  el._onShow = refresh;   // skanerdan qaytganda ro'yxat yangilanadi
  push(el);
  refresh();
}
