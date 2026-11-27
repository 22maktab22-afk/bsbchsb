'use strict';
/* =====================================================================
   BSB / CHSB — yadro: saqlash, SHA-256, aktivatsiya, oynalar, yordamchilar
   (asl Python dasturidagi activation.py, update_checker.py mantiqi)
   ===================================================================== */

const CURRENT_VERSION = '2.0';

/* ---------- DOM yordamchilari ---------- */
const $ = (sel, root) => (root || document).querySelector(sel);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

/* ---------- Saqlash (localStorage, xato bo'lsa xotira) ---------- */

/* =====================================================================
   YANGI O'ZBEK LOTIN ALIFBOSI: Sh → Ş, Ch → Ç, O‘ → Ö, G‘ → Ğ
   Faqat ko'rinadigan matnga qo'llanadi (ma'lumot kalitlari o'zgarmaydi).
   CHSB / BSB qisqartmalari, @login, havola va fayl nomlari o'zgarmaydi.
   ===================================================================== */
const NA_APOS = '‘’ʻʼ\'`´';
const NA_WORD = new RegExp('[A-Za-z' + NA_APOS + ']+', 'g');
const NA_OG = new RegExp('([oOgG])[' + NA_APOS + ']', 'g');
function NA(s) {
  if (typeof s !== 'string' || s.length < 2) return s;
  if (!/[sScCoOgG]/.test(s)) return s;
  return s.replace(NA_WORD, (w, off) => {
    const prev = off > 0 ? s[off - 1] : '', next = s[off + w.length] || '';
    if (prev === '@' || prev === '/' || prev === '_' || (prev === '.' && !/[A-Z]/.test(s[off - 2] || '')) || /[0-9_@\/]/.test(next)) return w;
    if (/^bsb$/i.test(w)) return w;
    return w
      .replace(NA_OG, (m, c) => ({ o: 'ö', O: 'Ö', g: 'ğ', G: 'Ğ' }[c]))
      .replace(/sh/g, 'ş').replace(/S[hH]/g, 'Ş')
      .replace(/ch/g, 'ç').replace(/C[hH]/g, 'Ç');
  });
}

const Store = {
  mem: {},
  get(key, def) {
    try {
      const v = localStorage.getItem(key);
      if (v !== null) return JSON.parse(v);
    } catch (e) { /* ignore */ }
    return key in this.mem ? this.mem[key] : def;
  },
  set(key, val) {
    this.mem[key] = val;
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  },
  del(key) {
    delete this.mem[key];
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  },
  keys(prefix) {
    const out = new Set(Object.keys(this.mem).filter(k => k.startsWith(prefix)));
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) out.add(k);
      }
    } catch (e) { /* ignore */ }
    // o'chirilganlarni chiqarib tashlash
    return [...out].filter(k => this.get(k, undefined) !== undefined);
  },
};

/* ---------- Sozlamalar, o'quvchilar bazasi, arxiv ---------- */
function loadUserSettings() {
  const d = Store.get('bsb.settings', {});
  return { school: String(d.school || '').trim(), teacher: String(d.teacher || '').trim() };
}
function saveUserSettings(school, teacher) {
  Store.set('bsb.settings', { school: String(school || '').trim(), teacher: String(teacher || '').trim() });
}
function loadStudentsData() {
  const d = Store.get('bsb.students', {});
  return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
}
function saveStudentsData(d) { Store.set('bsb.students', d); }

function loadTeachersData() {
  const d = Store.get('bsb.teachers', null);
  if (Array.isArray(d) && d.length > 0) return d;
  const initial = ['sgdsg'];
  const cur = (loadUserSettings() || {}).teacher;
  if (cur && !initial.includes(cur)) initial.unshift(cur);
  Store.set('bsb.teachers', initial);
  return initial;
}
function saveTeachersData(d) {
  Store.set('bsb.teachers', Array.isArray(d) ? d : []);
}

const ARCH = 'bsb.archive.';
function listArchives() {
  return Store.keys(ARCH).map(k => k.slice(ARCH.length)).filter(n => n.endsWith('.json')).sort().reverse();
}
function readArchive(name) { return Store.get(ARCH + name, null); }
function writeArchive(name, obj) { return Store.set(ARCH + name, obj); }
function deleteArchive(name) { Store.del(ARCH + name); }

/* ---------- Matn / raqam yordamchilari ---------- */
function normalizeSinf(raw) {            // 5A, 5-A, 5 a -> 5-A
  raw = String(raw).trim().toUpperCase().replace(/ /g, '').replace(/-/g, '');
  return raw.length >= 2 ? raw.slice(0, -1) + '-' + raw.slice(-1) : raw;
}
function containsCyrillic(t) { return /[А-Яа-яЁё]/.test(t); }
function pyFloat(s) {                    // float() kabi, vergulni ham qabul qiladi
  const t = String(s).trim().replace(',', '.');
  if (t === '' || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return NaN;
  return parseFloat(t);
}
function num2(val) {                     // '%.2f' % val -> ortiqcha nollarsiz
  return Number(val).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}
function r2(x) { return Math.round((x + Number.EPSILON) * 100) / 100; }
function todayISO() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function nowStamp() {
  const d = new Date(); const p = n => String(n).padStart(2, '0');
  return {
    file: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`,
    human: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`,
  };
}

/* ---------- SHA-256 (sinxron, har qanday kontekstda ishlaydi) ---------- */
const sha256hex = (() => {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  return function (str) {
    const msg = new TextEncoder().encode(str);
    const l = msg.length;
    const total = (((l + 9 + 63) >> 6) << 6);
    const buf = new Uint8Array(total);
    buf.set(msg); buf[l] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, Math.floor((l * 8) / 4294967296), false);
    dv.setUint32(total - 4, (l * 8) >>> 0, false);
    let H0 = 0x6a09e667, H1 = 0xbb67ae85, H2 = 0x3c6ef372, H3 = 0xa54ff53a,
        H4 = 0x510e527f, H5 = 0x9b05688c, H6 = 0x1f83d9ab, H7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H0, b = H1, c = H2, d = H3, e = H4, f = H5, g = H6, hh = H7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H0 = (H0 + a) >>> 0; H1 = (H1 + b) >>> 0; H2 = (H2 + c) >>> 0; H3 = (H3 + d) >>> 0;
      H4 = (H4 + e) >>> 0; H5 = (H5 + f) >>> 0; H6 = (H6 + g) >>> 0; H7 = (H7 + hh) >>> 0;
    }
    return [H0, H1, H2, H3, H4, H5, H6, H7].map(x => x.toString(16).padStart(8, '0')).join('');
  };
})();

/* ---------- Oynalar (messagebox o'rnida) ---------- */
const Dlg = {
  _open(builder) {
    return new Promise(resolve => {
      const back = h('div', { class: 'modal-back' });
      const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' });
      back.append(box);
      const close = v => { back.remove(); resolve(v); };
      builder(box, close);
      document.body.append(back);
      const f = box.querySelector('[data-autofocus]') || box.querySelector('button.primary') || box.querySelector('button');
      if (f) setTimeout(() => f.focus(), 30);
    });
  },
  alert(title, msg, kind) {
    return this._open((box, close) => {
      box.append(
        h('h3', { class: kind || '', text: title }),
        h('p', { class: 'msg', text: msg }),
        h('div', { class: 'modal-actions' }, h('button', { class: 'btn primary', text: 'OK', onclick: () => close(true) }))
      );
    });
  },
  warn(title, msg) { return this.alert(title, msg, 'warn'); },
  error(title, msg) { return this.alert(title, msg, 'err'); },
  info(title, msg) { return this.alert(title, msg, 'ok'); },
  confirm(title, msg, yes, no) {
    return this._open((box, close) => {
      box.append(
        h('h3', { text: title }),
        h('p', { class: 'msg', text: msg }),
        h('div', { class: 'modal-actions' },
          h('button', { class: 'btn muted', text: no || 'Yo‘q', onclick: () => close(false) }),
          h('button', { class: 'btn primary', text: yes || 'Ha', onclick: () => close(true) }))
      );
    });
  },
  /** Ixtiyoriy kontent: builder(box, close) */
  custom(builder) { return this._open(builder); },
};

/* ---------- Fayl saqlash / ulashish ---------- */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  setTimeout(() => { a.remove(); }, 1000);
  return url;                       // URL ni keyinroq "Ochish" uchun qoldiramiz
}
/** PDF tayyor bo'lgach: foydalanuvchi o'zi bosadigan tugmalar (telefon brauzerlari avtomatik yuklashni bloklaydi) */
async function savePdfFiles(items, title) {
  // items: [{ bytes, filename }]
  const made = items.map(it => {
    const blob = new Blob([it.bytes], { type: 'application/pdf' });
    let file = null;
    try { file = new File([blob], it.filename, { type: 'application/pdf' }); } catch (e) { /* eski brauzer */ }
    return { name: it.filename, blob, file, url: URL.createObjectURL(blob) };
  });
  const isPhone = (() => { try { return matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent); } catch (e) { return false; } })();
  const canShare = f => { try { return !!(f && navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } };
  await Dlg.custom((box, close) => {
    box.append(h('h3', { class: 'ok', text: title || 'PDF tayyor' }),
      h('p', { class: 'msg', text: made.length > 1 ? `${made.length} ta PDF tayyor ✅` : 'PDF tayyor ✅\n' + made[0].name }));
    const list = h('div', { class: 'modal-actions col' });
    made.forEach(m => {
      if (made.length > 1) list.append(h('p', { class: 'hint', text: m.name }));
      if (isPhone && m.file && navigator.share) {
        list.append(h('button', {
          class: 'btn primary', text: '📤 Ulashish',
          onclick: async () => {
            try { await navigator.share(canShare(m.file) ? { files: [m.file], title: m.name } : { title: m.name, text: m.name, files: [m.file] }); }
            catch (e) {
              if (e && e.name === 'AbortError') return;      // foydalanuvchi bekor qildi
              downloadBlob(m.blob, m.name);                  // qurilma ulashishni qo'llamasa — yuklab beramiz
            }
          },
        }));
      }
      list.append(h('a', { class: 'btn ' + (isPhone && m.file && navigator.share ? 'muted' : 'primary'), href: m.url, download: m.name, text: '⬇ Yuklab olish' }));
      if (!isPhone) list.append(h('a', { class: 'btn muted', href: m.url, target: '_blank', rel: 'noopener', text: '👁 Ochish' }));   // telefon brauzerida blob PDF ko'rinmaydi
    });
    list.append(h('button', { class: 'btn muted', text: 'Yopish', onclick: () => close(true) }));
    box.append(list);
  });
  setTimeout(() => made.forEach(m => URL.revokeObjectURL(m.url)), 600000);
}
function savePdfFile(bytes, filename, title) { return savePdfFiles([{ bytes, filename }], title); }

/* =====================================================================
   FANLAR RO'YXATI (aktivatsiya tizimi auth.js da)
   ===================================================================== */
const ALL_SUBJECTS = [
  "Informatika va AT", "Matematika", "Ona tili", "Adabiyot", "O'zbek tili", "Qozoq tili", "Qoraqalpoq tili", "Fizika",
  "Astranomiya", "Kimyo", "Biologiya", "Rus tili", "Ingliz tili",
  "Nemis tili", "Tabiiy fan", "Fransuz tili", "Jismoniy tarbiya",
  "Musiqa madaniyati", "Tasviriy san'at", "Texnologiya", "Tarix", "Jahon tarixi",
  "O'zbekiston tarixi", "Geografiya", "Davlat va huquq asoslari",
  "Algebra", "Geometriya", "Tarbiya", "Chizmachilik",
  "Iqtisodiyot", "Tadbirkorlik asoslari", "ChYOT",
];
function subjectIdOf(subject) {
  subject = String(subject || '').trim();
  return subject ? subject.replace(/ /g, '_').toLowerCase() : 'hisobot_moduli';
}

/* =====================================================================
   YANGILANISHNI TEKSHIRISH (ilova fayllari serverdan yangilanadi)
   ===================================================================== */
let __swUpdated = false;
try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => { __swUpdated = true; }); } catch (e) { /* ignore */ }
async function checkUpdate() {
  try {
    if (!('serviceWorker' in navigator)) throw new Error('no sw');
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) throw new Error('no reg');
    await reg.update();
    await new Promise(r => setTimeout(r, 2000));
    if (__swUpdated || reg.waiting || reg.installing) {
      if (await Dlg.confirm('Yangilanish', 'Yangi versiya yuklandi.\nHozir qayta ishga tushirilsinmi?', 'Ha', 'Keyinroq')) {
        if (reg.waiting) reg.waiting.postMessage('skip');
        setTimeout(() => location.reload(), 300);
      }
      return;
    }
    await Dlg.info('Yangilanish', 'Dasturingiz so‘nggi versiyada.\nYangilanish talab etilmaydi.');
  } catch (e) {
    console.log('Update error:', e);
    await Dlg.error('Xato', 'Yangilanishni tekshirib bo‘lmadi.');
  }
}
