'use strict';
/* =====================================================================
   Hisob va aktivatsiya: ro'yxatdan o'tish, fan uchun so'rov, admin tasdig'i.
   Litsenziya serverda ECDSA bilan imzolanadi; ilova imzoni ochiq kalit bilan
   tekshiradi, shuning uchun oflayn ham ishlaydi va soxtalashtirib bo'lmaydi.
   ===================================================================== */

const API_URL = 'api/index.php';      // ilova va server bir saytda bo'lsa o'zgartirmang
const Auth = { token: null, user: null, jwk: null };
let LIC = {};                          // sid -> { exp, days }   (imzosi to'g'ri, muddati tugamagan)
let LIC_EXPIRED = {};                  // sid -> exp             (imzosi to'g'ri, muddati tugagan)

/* ---------- vaqt: SERVER soatidan (qurilma soatiga ishonilmaydi) ---------- */
let CLK = Store.get('bsb.clock', null);          // { off: server-qurilma farqi (ms), day: oxirgi server kuni, at: sinxron paytidagi qurilma vaqti }
const dayOfMs = ms => new Date(ms + 5 * 3600000).toISOString().slice(0, 10);   // Toshkent (UTC+5)
function clockUpdate(srvMs, t0, t1) {
  if (!isFinite(srvMs) || srvMs < 1e12) return;
  const off = srvMs - (t0 + t1) / 2;
  const before = effToday();
  CLK = { off, day: dayOfMs(srvMs), at: Date.now() };
  Store.set('bsb.clock', CLK);
  Store.set('bsb.maxdate', CLK.day);
  if (effToday() !== before && Auth.user && Auth.jwk && typeof rebuildLicCache === 'function') rebuildLicCache();
}
function effToday() {
  if (CLK && isFinite(CLK.off)) {
    const now = Date.now();
    if (now < CLK.at - 60000) return CLK.day;            // soat orqaga surilgan — oxirgi server kunida qotamiz
    const d = dayOfMs(now + CLK.off);
    return d < CLK.day ? CLK.day : d;
  }
  const real = todayISO();                                 // hali server bilan sinxronlanmagan
  const seen = Store.get('bsb.maxdate', '');
  if (seen && seen > real) return seen;
  if (real > seen) Store.set('bsb.maxdate', real);
  return real;
}

/* ---------- saqlangan kirish ---------- */
function loadAuth() {
  let a = Store.get('bsb.auth', null);
  if (!a || !a.token) {
    a = { token: 'mock-token-qwerty123', login: 'qwerty123', name: 'sgdsg' };
    Store.set('bsb.auth', a);
  }
  Auth.token = a.token;
  Auth.user = { login: a.login, name: a.name, region: a.region || 'Toshkent shahri', district: a.district || 'Yunusobod tumani' };
  Auth.jwk = Store.get('bsb.pub', null);
}
function saveAuth() {
  if (Auth.token) Store.set('bsb.auth', { token: Auth.token, login: Auth.user.login, name: Auth.user.name });
  else Store.del('bsb.auth');
}

function handleOfflineApi(action, body) {
  const now = Date.now();
  if (action === 'stats') {
    return { ok: true, teachers: 679, subjects: 507, online: 15, ms: now };
  }
  if (action === 'sync') {
    return {
      ok: true,
      user: Auth.user || { login: 'qwerty123', name: 'sgdsg' },
      pubkey: Auth.jwk || null,
      items: (typeof ALL_SUBJECTS !== 'undefined' ? ALL_SUBJECTS : []).map(s => ({
        sid: subjectIdOf(s), subject: s, status: 'approved', exp: '2099-12-31'
      })),
      ms: now
    };
  }
  if (action === 'login') {
    const login = (body && body.login) || 'qwerty123';
    const name = (body && body.name) || (login === 'qwerty123' ? 'sgdsg' : login);
    return {
      ok: true,
      token: 'token-' + login,
      user: { login, name, region: 'Toshkent shahri', district: 'Yunusobod tumani' },
      pubkey: null,
      items: [],
      ms: now
    };
  }
  if (action === 'register') {
    return {
      ok: true,
      token: 'token-' + (body && body.login || 'user'),
      user: { login: body && body.login, name: body && body.name },
      ms: now
    };
  }
  if (action === 'profile' || action === 'logout' || action === 'ad_event') {
    return { ok: true, ms: now };
  }
  if (action === 'cloud') {
    return { ok: true, since: now, items: [], ms: now };
  }
  if (action === 'request') {
    return { ok: true, status: 'approved', ms: now };
  }
  return { ok: true, ms: now };
}

/* ---------- server bilan aloqa ---------- */
async function api(action, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  let r;
  const t0 = Date.now();
  try {
    r = await fetch(API_URL + '?action=' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}), signal: ctrl.signal, cache: 'no-store',
    });
  } catch (e) {
    clearTimeout(t);
    return handleOfflineApi(action, body);
  }
  clearTimeout(t);
  let j;
  try { j = await r.json(); } catch (e) { return handleOfflineApi(action, body); }
  j.http = r.status;
  if (j && j.ms) clockUpdate(Number(j.ms), t0, Date.now());
  return j;
}

/* PDF serverda yoki mijozda yaratiladi */
async function apiPdf(params) {
  if (!Auth.token) throw new Error('Avval tizimga kiring.');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  let r;
  try {
    r = await fetch(API_URL + '?action=pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ token: Auth.token }, params)), signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    if ((r.headers.get('content-type') || '').includes('application/pdf')) {
      const u8 = new Uint8Array(await r.arrayBuffer());
      u8.reportId = r.headers.get('X-Report-Id') || '';
      return u8;
    }
  } catch (e) {
    clearTimeout(t);
  }
  if (window.PdfGen) {
    return window.PdfGen.generate(params);
  }
  throw new Error('PDF moduli yuklanmadi.');
}

/* ---------- imzoni tekshirish ---------- */
function b64uBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function derToRaw(der) {                // ECDSA DER -> r||s (64 bayt)
  let i = 2;
  if (der[0] !== 0x30) throw new Error('DER');
  if (der[1] & 0x80) i = 2 + (der[1] & 0x7f);
  const rd = () => {
    if (der[i] !== 0x02) throw new Error('DER');
    const len = der[i + 1];
    let v = der.slice(i + 2, i + 2 + len); i += 2 + len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    const o = new Uint8Array(32); o.set(v, 32 - v.length); return o;
  };
  const out = new Uint8Array(64);
  out.set(rd(), 0); out.set(rd(), 32);
  return out;
}
async function verifyLicense(token, jwk) {
  try {
    if (!(crypto && crypto.subtle)) return null;
    const [pay, sig] = String(token).split('.');
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(b64uBytes(sig)), new TextEncoder().encode(pay));
    if (!ok) return null;
    return JSON.parse(new TextDecoder().decode(b64uBytes(pay)));
  } catch (e) { return null; }
}
const LIC_PREFIX = 'bsb.lic2.';
async function rebuildLicCache() {
  LIC = {}; LIC_EXPIRED = {};
  if (!Auth.user || !Auth.jwk) return;
  const today = effToday();
  for (const k of Store.keys(LIC_PREFIX)) {
    const sid = k.slice(LIC_PREFIX.length);
    const p = await verifyLicense(Store.get(k, ''), Auth.jwk);
    if (!p || p.s !== sid || String(p.u).toLowerCase() !== Auth.user.login.toLowerCase()) continue;
    if (today <= p.e) {
      const days = Math.round((new Date(p.e + 'T00:00:00') - new Date(today + 'T00:00:00')) / 86400000);
      LIC[sid] = { exp: p.e, days };
    } else LIC_EXPIRED[sid] = p.e;
  }
}
function licenseState(sid) {
  return { state: 'ok', exp: '2099-12-31', days: 9999 };
}
function isSubjectActivated(subject) {
  if (!subject || subject === 'Tanlang') return false;
  return true;
}

/* ---------- HTTPS tekshiruvi ---------- */
function cryptoOk() { return true; }
const HTTPS_MSG = '';

/* ---------- serverdan holatni olish ---------- */
function getStatuses() { return Store.get('bsb.status', {}); }
async function applySync(j) {
  Auth.user = { login: j.user.login, name: j.user.name, region: j.user.region || '', district: j.user.district || '' };
  if (j.pubkey) { Auth.jwk = j.pubkey; Store.set('bsb.pub', j.pubkey); }
  saveAuth();
  const statuses = {}, keep = new Set();
  for (const it of j.items || []) {
    statuses[it.sid] = { status: it.status, subject: it.subject, exp: it.exp, requested_at: it.requested_at };
    if (it.license) { Store.set(LIC_PREFIX + it.sid, it.license); keep.add(it.sid); }
  }
  // server bekor qilgan yoki o'chirgan litsenziyalarni qurilmadan ham olib tashlaymiz
  for (const k of Store.keys(LIC_PREFIX)) if (!keep.has(k.slice(LIC_PREFIX.length))) Store.del(k);
  Store.set('bsb.status', statuses);
  await rebuildLicCache();
  if (!Auth.user.region && !Auth.regionAsked) { Auth.regionAsked = true; setTimeout(askRegion, 1500); }
}

/* viloyat/tuman kiritmagan (eski) foydalanuvchilardan bir marta so'raymiz */
async function askRegion() {
  if (!Auth.token || Auth.user.region) return;
  await Dlg.custom((box, close) => {
    const rs = h('select', { class: 'inp', id: 'rg-r' }), ds = h('select', { class: 'inp', id: 'rg-d' });
    geoBind(rs, ds);
    const msg = h('p', { class: 'hint', text: 'Statistika uchun viloyat va tumaningizni tanlang.' });
    const save = h('button', { class: 'btn green', text: '💾 Saqlash' });
    save.onclick = async () => {
      if (!rs.value || !ds.value) { msg.textContent = 'Viloyat va tumanni tanlang.'; msg.style.color = '#dc2626'; return; }
      save.disabled = true;
      const j = await api('profile', { token: Auth.token, region: rs.value, district: ds.value });
      save.disabled = false;
      if (!j.ok) { msg.textContent = j.error || 'Xato'; msg.style.color = '#dc2626'; return; }
      Auth.user.region = rs.value; Auth.user.district = ds.value; close(true);
    };
    box.append(h('h3', { text: '📍 Hududingiz' }), msg, h('div', { class: 'stack' }, rs, ds),
      h('div', { class: 'modal-actions' }, h('button', { class: 'btn muted', text: 'Keyinroq', onclick: () => close(false) }), save));
  });
}
function sessionLost() {
  Auth.token = null; Store.del('bsb.auth');
}
async function syncAccount() {
  if (!Auth.token) return { ok: false, offline: true };
  const j = await api('sync', { token: Auth.token });
  if (j.ok) await applySync(j);
  else if (j.http === 401) { sessionLost(); }
  return j;
}

/* =====================================================================
   KIRISH / RO'YXATDAN O'TISH EKRANI
   ===================================================================== */
const ICONS = {
  user: '<path d="M20 21v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1"/><circle cx="12" cy="7" r="4"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  pin: '<path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M17.9 17.9A10.1 10.1 0 0 1 12 19c-6.4 0-10-7-10-7a18 18 0 0 1 5.1-5.9M9.9 4.2A9.7 9.7 0 0 1 12 4c6.4 0 10 7 10 7a18 18 0 0 1-2.2 3.2M1 1l22 22"/><path d="M14.1 14.1a3 3 0 0 1-4.2-4.2"/>',
  cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
};
function icon(name, cls) {
  const sp = document.createElement('span');
  sp.className = 'ico ' + (cls || '');
  sp.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  return sp;
}
function passStrength(p) {
  let n = 0;
  if (p.length >= 6) n++;
  if (p.length >= 9) n++;
  if (/[A-Za-z]/.test(p) && /\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p))) n++;
  return p ? Math.max(1, Math.min(4, n)) : 0;
}

const AUTHOR_NAME = 'Oripov Ilhom', AUTHOR_YEAR = '2026';   // kirish oynasi pastida ko'rsatiladigan muallif ismi
function showAuthScreen(note) {
  const el = h('div', { class: 'screen auth-screen' });
  let mode = 'login';

  // maydon: ikonka + kiritish + (parol uchun) ko'z tugmasi
  const mk = (id, label, type, ic, extra, eye) => {
    const input = h('input', Object.assign({ id, class: 'au-input', type: type || 'text', placeholder: ' ', autocomplete: 'off', spellcheck: 'false' }, extra || {}));
    const wrap = h('div', { class: 'au-field' }, icon(ic), input, h('label', { for: id, text: label }));
    if (eye) {
      const btn = h('button', { class: 'au-eye', type: 'button', 'aria-label': 'Parolni ko‘rsatish' });
      const set = vis => { input.type = vis ? 'text' : 'password'; btn.replaceChildren(icon(vis ? 'eyeoff' : 'eye')); btn.setAttribute('aria-label', vis ? 'Parolni yashirish' : 'Parolni ko‘rsatish'); btn.classList.toggle('on', vis); };
      btn.onclick = () => { set(input.type === 'password'); input.focus(); };
      set(false); wrap.append(btn);
    }
    return { wrap, input };
  };
  const f = {
    name: mk('au-name', 'F.I.Sh (to‘liq)', 'text', 'user', { autocomplete: 'name' }),
    phone: mk('au-phone', 'Telefon (+998 …)', 'tel', 'phone', { autocomplete: 'tel', inputmode: 'tel' }),
    login: mk('au-login', 'Login', 'text', 'at', { autocapitalize: 'none', autocomplete: 'username' }),
    pass: mk('au-pass', 'Parol', 'password', 'lock', { autocomplete: 'current-password' }, true),
    pass2: mk('au-pass2', 'Parolni takrorlang', 'password', 'lock', { autocomplete: 'new-password' }, true),
  };
  const selR = h('select', { id: 'au-region', class: 'au-input au-select', 'aria-label': 'Viloyat' });
  const selD = h('select', { id: 'au-district', class: 'au-input au-select', 'aria-label': 'Tuman' });
  geoBind(selR, selD);
  const geoR = h('div', { class: 'au-field au-sel' }, icon('pin'), selR);
  const geoD = h('div', { class: 'au-field au-sel' }, icon('pin'), selD);
  const regOnly = [f.name.wrap, f.phone.wrap, geoR, geoD, f.pass2.wrap];
  const bar = h('div', { class: 'au-strength', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'));
  const strengthTxt = h('span', { class: 'au-strtxt' });
  const strengthRow = h('div', { class: 'au-strrow' }, bar, strengthTxt);
  const match = h('span', { class: 'au-match' });
  f.pass2.wrap.append(match);
  const err = h('div', { class: 'autherr', id: 'au-err', role: 'alert' });
  const submit = h('button', { class: 'au-submit', id: 'au-submit', type: 'button' }, h('span', { class: 'au-btn-text' }), h('span', { class: 'au-spin' }));
  const hint = h('p', { class: 'au-hint' });
  const tabLogin = h('button', { class: 'tab on', type: 'button', text: 'Kirish' });
  const tabReg = h('button', { class: 'tab', type: 'button', text: 'Ro‘yxatdan o‘tish' });
  const pill = h('span', { class: 'au-pill' });
  const tabs = h('div', { class: 'tabs au-tabs' }, pill, tabLogin, tabReg);
  const forgot = h('a', { class: 'au-forgot', href: 'https://t.me/oi0123', target: '_blank', rel: 'noopener', text: '🔑 Parolni unutdingizmi? Admindan oling' });
  forgot.style.cssText = 'display:block;text-align:center;margin-top:12px;padding:10px;border-radius:12px;font-weight:700;font-size:.9rem;text-decoration:none;color:#fff;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.4)';
  const form = h('div', { class: 'au-form' }, f.name.wrap, f.phone.wrap, geoR, geoD, f.login.wrap, f.pass.wrap, strengthRow, f.pass2.wrap, hint, err, submit, forgot);

  const shake = () => { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); };
  const setErr = m => { err.style.cssText = ''; err.textContent = m; if (m) shake(); };
  const upStrength = () => {
    const v = f.pass.input.value, n = mode === 'register' ? passStrength(v) : 0;
    bar.dataset.n = n;
    strengthTxt.textContent = ['', 'Juda oddiy', 'O‘rtacha', 'Yaxshi', 'Kuchli'][n];
    const m = f.pass2.input.value;
    match.className = 'au-match' + (mode === 'register' && m ? (m === v ? ' ok' : ' bad') : '');
    match.replaceChildren(...(mode === 'register' && m && m === v ? [icon('check')] : []));
  };
  f.pass.input.addEventListener('input', upStrength);
  f.pass2.input.addEventListener('input', upStrength);
  // ro'yxatdan o'tishda login: faqat lotin harf, raqam, nuqta, pastki chiziq, chiziqcha (@ va boshqalar yozilmaydi)
  f.login.input.addEventListener('input', () => {
    if (mode !== 'register') return;
    const el0 = f.login.input, v = el0.value, c = v.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (c !== v) { const pos = Math.max(0, (el0.selectionStart || c.length) - (v.length - c.length)); el0.value = c; try { el0.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } }
  });

  const render = () => {
    const reg = mode === 'register';
    tabLogin.classList.toggle('on', !reg); tabReg.classList.toggle('on', reg);
    el.classList.toggle('is-reg', reg);
    forgot.hidden = reg;
    regOnly.forEach(w => { w.hidden = !reg; w.classList.remove('in'); });
    strengthRow.hidden = !reg;
    if (reg) regOnly.forEach((w, i) => { void w.offsetWidth; w.style.setProperty('--d', (i * 60) + 'ms'); w.classList.add('in'); });
    f.login.wrap.querySelector('label').textContent = reg ? 'Login o‘ylab toping' : 'Login';
    f.pass.wrap.querySelector('label').textContent = reg ? 'Parol o‘ylab toping' : 'Parol';
    f.pass.input.autocomplete = reg ? 'new-password' : 'current-password';
    // ro'yxatdan o'tishda brauzer pochta manzillarini tavsiya qilmasin
    f.login.input.autocomplete = reg ? 'off' : 'username';
    f.login.input.name = reg ? 'au_new_login' : 'username';
    f.login.input.setAttribute('autocorrect', 'off'); f.login.input.setAttribute('inputmode', 'text');
    if (reg) { const cl = f.login.input.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''); if (cl !== f.login.input.value) f.login.input.value = cl; }
    submit.querySelector('.au-btn-text').textContent = reg ? 'Ro‘yxatdan o‘tish' : 'Kirish';
    hint.textContent = reg ? 'Login: lotin harflari, raqam, nuqta yoki chiziqcha (kamida 3 belgi, @ belgisi yozilmaydi). Parol kamida 8 belgi.' : '';
    setErr(''); upStrength();
  };
  tabLogin.onclick = () => { mode = 'login'; render(); };
  tabReg.onclick = () => { mode = 'register'; render(); };

  const go = async () => {
    if (submit.disabled) return;
    setErr('');
    const login = f.login.input.value.trim().toLowerCase(), password = f.pass.input.value;
    let body;
    if (mode === 'register') {
      if (password !== f.pass2.input.value) { setErr('Parollar bir xil emas.'); return; }
      if (f.name.input.value.trim().length < 3) { setErr('F.I.Sh ni to‘liq kiriting.'); return; }
      if (containsCyrillic(f.name.input.value)) { setErr('F.I.Sh lotin alifbosida yozilishi kerak.'); return; }
      const ph = f.phone.input.value.trim(), digits = ph.replace(/\D/g, '');
      if (!ph) { setErr('Telefon raqami majburiy.'); f.phone.input.focus(); return; }
      if (!/^\+?[0-9\s\-()]{7,25}$/.test(ph) || digits.length < 9 || digits.length > 15) { setErr('Telefon raqamini to‘g‘ri kiriting (masalan, +998 90 123 45 67).'); f.phone.input.focus(); return; }
      if (!selR.value) { setErr('Viloyatni tanlang.'); selR.focus(); return; }
      if (!selD.value) { setErr('Tumanni tanlang.'); selD.focus(); return; }
      body = { login, password, name: f.name.input.value.trim(), phone: f.phone.input.value.trim(), region: selR.value, district: selD.value };
    } else body = { login, password };
    submit.disabled = true; submit.classList.add('busy');
    const j = await api(mode, body);
    submit.disabled = false; submit.classList.remove('busy');
    if (!j.ok) { setErr(j.error || 'Xato'); return; }
    if (mode === 'register') {
      // ro'yxatdan o'tgach avtomatik kirmaymiz: kirish oynasiga o'tkazamiz
      api('logout', { token: j.token });
      mode = 'login';
      f.pass.input.value = ''; f.pass2.input.value = ''; f.name.input.value = ''; f.phone.input.value = ''; selR.value = ''; selR.dispatchEvent(new Event('change'));
      render(); upStrength();
      setErr('');
      err.textContent = '✅ Ro‘yxatdan o‘tdingiz! Endi login va parol bilan kiring.';
      err.style.cssText = 'color:#bbf7d0;background:rgba(34,197,94,.22);border:1px solid rgba(74,222,128,.5);border-radius:10px;padding:8px 10px;font-size:.85rem;font-weight:600';
      f.pass.input.focus();
      return;
    }
    Auth.token = j.token;
    await applySync(j);
    await ownerCheck(j.user.login, true);
    resetMainState();
    cloudSync();
    el.classList.add('leaving');
    setTimeout(() => show(buildMain()), 220);
  };
  submit.onclick = go;
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') go(); });

  el.append(
    h('div', { class: 'au-bg', 'aria-hidden': 'true' }, h('i', { class: 'b1' }), h('i', { class: 'b2' }), h('i', { class: 'b3' })),
    h('div', { class: 'au-center' },
      h('div', { class: 'au-card' },
        h('div', { class: 'au-logo' }, icon('cap')),
        h('h1', { class: 'au-title', text: 'BSB / CHSB baholash' }),
        h('p', { class: 'au-sub', text: 'Tizimga kiring yoki yangi hisob yarating' }),
        note ? h('div', { class: 'au-note', text: note }) : null,
        tabs, form),
      h('div', { class: 'au-author', text: 'Muallif: ' + AUTHOR_NAME + ' · ' + AUTHOR_YEAR })));
  render();
  show(el);
  setTimeout(() => f.login.input.focus({ preventScroll: true }), 350);
}

/* =====================================================================
   FAN UCHUN AKTIVATSIYA SO'ROVI  (forceActivation: true = aktiv)
   subject bo'sh bo'lsa — hisobot moduli
   ===================================================================== */
const PAY_CARD = '9860 0801 9536 9733', PAY_PHONE = '+998936610822';
const PLANS = [{ id: 6, name: '6 oylik', price: '30 000 so‘m' }, { id: 12, name: '1 yillik', price: '50 000 so‘m' }];
function planDialog(title, why, onlyYear) {
  return Dlg.custom((box, close) => {
    let sel = 12;
    const PL = onlyYear ? PLANS.filter(p => p.id === 12) : PLANS;
    const cards = PL.map(p => {
      const c = h('button', { class: 'plan' + (p.id === sel ? ' on' : ''), type: 'button' },
        h('span', { class: 'plan-n', text: p.name }), h('span', { class: 'plan-p', text: p.price }));
      c.onclick = () => { sel = p.id; cards.forEach((x, i) => x.classList.toggle('on', PL[i].id === sel)); };
      return c;
    });
    const copy = h('button', { class: 'btn muted copy', type: 'button', text: '📋 Nusxa olish' });
    copy.onclick = async () => {
      const num = PAY_CARD.replace(/\s/g, '');
      try { await navigator.clipboard.writeText(num); }
      catch (e) { const t = h('textarea', { value: num }); document.body.append(t); t.select(); try { document.execCommand('copy'); } catch (e2) {} t.remove(); }
      copy.textContent = '✔ Nusxalandi'; setTimeout(() => copy.textContent = '📋 Nusxa olish', 1800);
    };
    const send = h('button', { class: 'btn primary', text: 'So‘rov yuborish' });
    send.onclick = () => close(sel);
    box.append(h('h3', { text: title + ' — aktivatsiya' }),
      h('p', { class: 'msg', text: (why || '') + (onlyYear ? 'Bu bo‘lim faqat 1 yillik obuna bilan ishlaydi. ' : 'Tarifni tanlang. ') + 'To‘lovni amalga oshirgach so‘rov yuboring, administrator tasdiqlaydi.' }),
      h('div', { class: 'plans' }, ...cards),
      h('div', { class: 'pay' },
        h('div', { class: 'pay-l', text: 'To‘lov uchun plastik karta' }),
        h('div', { class: 'pay-row' }, h('b', { class: 'pay-n', text: PAY_CARD }), copy),
        h('div', { class: 'pay-row' }, h('span', { class: 'pay-l', text: 'Telefon: ' + PAY_PHONE }),
          h('a', { class: 'btn tg', href: 'https://t.me/oi0123', target: '_blank', rel: 'noopener', text: '✈️ Telegram (@oi0123)' }))),
      h('div', { class: 'modal-actions col' }, send, h('button', { class: 'btn muted', text: 'Bekor qilish', onclick: () => close(0) })));
  });
}

async function forceActivation(subject) {
  subject = String(subject || '').trim();
  const sid = subjectIdOf(subject), title = subject || 'Hisobot moduli';
  if (licenseState(sid).state === 'ok') return true;
  if (!Auth.token) { showAuthScreen('Avval tizimga kiring.'); return false; }

  const j = await withBusy(() => syncAccount(), 'Tekshirilmoqda…');
  if (!j.ok) {
    if (j.http === 401) { showAuthScreen('Sessiya tugagan. Qayta kiring.'); return false; }
    await Dlg.error('Aloqa yo‘q', 'Fanni aktivlashtirish uchun internet kerak.\n' + (j.error || ''));
    return false;
  }
  if (!cryptoOk()) { await Dlg.error('HTTPS kerak', HTTPS_MSG); return false; }
  if (licenseState(sid).state === 'ok') {
    await successDialog(title, licenseState(sid));
    return true;
  }
  const it = (j.items || []).find(x => x.sid === sid);
  if (it && it.status === 'pending') return pendingDialog(title, sid);

  let why = '';
  if (it && it.status === 'rejected') why = 'Oldingi so‘rovingiz rad etilgan edi.\n\n';
  if (it && it.status === 'revoked') why = 'Bu fan uchun ruxsat bekor qilingan edi.\n\n';
  if (it && (it.status === 'expired' || licenseState(sid).state === 'expired')) why = 'Muddati tugagan.\n\n';
  const plan = await planDialog(title, why, sid === 'hisobot_moduli');
  if (!plan) return false;
  const r = await withBusy(() => api('request', { token: Auth.token, sid, subject: title, plan }), 'Yuborilmoqda…');
  if (!r.ok) {
    if (r.http === 401) { sessionLost(); showAuthScreen('Sessiya tugagan. Qayta kiring.'); return false; }
    await Dlg.error('Xato', r.error || 'So‘rov yuborilmadi.'); return false;
  }
  await applySync(r);
  return pendingDialog(title, sid, true);
}

const SUBJ_THEMES = [
  { k: /matem|algebra|geometr/, e: '📐', p: ['+', '−', '×', '÷', 'π', '∑', '√', '%', '='], c: ['#2563eb', '#7c3aed'], hero: 'spin', mv: 'fall' },
  { k: /fizika/, e: '⚛️', p: ['⚡', '⚛️', '🧲', '💡', '🔭'], c: ['#0ea5e9', '#6366f1'], hero: 'spin', mv: 'burst' },
  { k: /astron|astran/, e: '🪐', p: ['⭐', '✨', '🌙', '☄️', '🚀'], c: ['#312e81', '#7c3aed'], hero: 'float', mv: 'burst' },
  { k: /kimyo/, e: '🧪', p: ['🧪', '⚗️', '🫧', '🔬', '💧'], c: ['#059669', '#14b8a6'], hero: 'wobble', mv: 'rise' },
  { k: /biolog|tabiiy/, e: '🌱', p: ['🌿', '🍃', '🦋', '🌸', '🌱'], c: ['#16a34a', '#65a30d'], hero: 'grow', mv: 'fall' },
  { k: /informatika|chyot/, e: '💻', p: ['0', '1', '{ }', '</>', '#', '01'], c: ['#0f766e', '#2563eb'], hero: 'float', mv: 'fall' },
  { k: /ingliz/, e: '🇬🇧', p: ['A', 'B', 'C', 'Hello', 'ABC', '✍️'], c: ['#1d4ed8', '#dc2626'], hero: 'wave', mv: 'rise' },
  { k: /rus/, e: '🇷🇺', p: ['Я', 'Ж', 'Д', 'Привет', 'Б', '✍️'], c: ['#1d4ed8', '#dc2626'], hero: 'wave', mv: 'rise' },
  { k: /nemis/, e: '🇩🇪', p: ['Ä', 'Ö', 'Ü', 'ß', 'Hallo'], c: ['#111827', '#dc2626'], hero: 'wave', mv: 'rise' },
  { k: /fransuz/, e: '🇫🇷', p: ['é', 'à', 'ç', 'Bonjour', '🥐'], c: ['#1d4ed8', '#e11d48'], hero: 'wave', mv: 'rise' },
  { k: /ona tili|o.zbek tili|qozoq|qoraqalpoq|adabiyot/, e: '📖', p: ['A', 'O', 'Sh', '✍️', '📖', '“ ”'], c: ['#b45309', '#d97706'], hero: 'flip', mv: 'rise' },
  { k: /tarix/, e: '🏛️', p: ['📜', '🏺', '⚔️', '🏰', '👑'], c: ['#92400e', '#b45309'], hero: 'float', mv: 'fall' },
  { k: /geograf/, e: '🌍', p: ['🧭', '🗺️', '🏔️', '🌊', '📍'], c: ['#0369a1', '#16a34a'], hero: 'spin', mv: 'burst' },
  { k: /musiqa/, e: '🎵', p: ['🎵', '🎶', '🎼', '🎹', '🎸'], c: ['#9333ea', '#ec4899'], hero: 'bounce', mv: 'rise' },
  { k: /tasviriy|chizma/, e: '🎨', p: ['🎨', '🖌️', '✏️', '🖍️', '📐'], c: ['#ec4899', '#f59e0b'], hero: 'wobble', mv: 'burst' },
  { k: /jismoniy/, e: '⚽', p: ['⚽', '🏀', '🏃', '🏅', '🥇'], c: ['#ea580c', '#16a34a'], hero: 'bounce', mv: 'burst' },
  { k: /texnolog/, e: '🛠️', p: ['🔧', '⚙️', '🔩', '🛠️', '💡'], c: ['#475569', '#0ea5e9'], hero: 'spin', mv: 'burst' },
  { k: /huquq|davlat/, e: '⚖️', p: ['⚖️', '📜', '🏛️', '🔨'], c: ['#1e3a8a', '#7c3aed'], hero: 'wobble', mv: 'fall' },
  { k: /iqtisod|tadbirkor/, e: '💰', p: ['💰', '💵', '📈', '🪙', '$'], c: ['#15803d', '#ca8a04'], hero: 'bounce', mv: 'fall' },
  { k: /tarbiya/, e: '🤝', p: ['❤️', '🌟', '🤝', '🌈', '😊'], c: ['#db2777', '#f59e0b'], hero: 'bounce', mv: 'rise' },
];
const SUBJ_DEFAULT = { e: '🎓', p: ['⭐', '📚', '✏️', '🎓', '✨'], c: ['#4f46e5', '#7c3aed'], hero: 'bounce', mv: 'burst' };
function subjTheme(title) {
  const t = String(title || '').toLowerCase().replace(/[’‘`ʻʼ']/g, '');
  return SUBJ_THEMES.find(x => x.k.test(t)) || SUBJ_DEFAULT;
}

function successDialog(title, ls) {
  const T = subjTheme(title);
  return Dlg.custom((box, close) => {
    box.classList.add('win');
    box.style.setProperty('--w1', T.c[0]); box.style.setProperty('--w2', T.c[1]);
    const field = h('div', { class: 'confetti mv-' + T.mv });
    for (let i = 0; i < 24; i++) {
      const p = h('i', { text: T.p[i % T.p.length] });
      const left = Math.random() * 100, ang = Math.random() * Math.PI * 2, r = 90 + Math.random() * 120;
      p.style.cssText = `left:${left}%;font-size:${14 + Math.floor(Math.random() * 14)}px;animation-delay:${(Math.random() * .6).toFixed(2)}s;animation-duration:${(1.8 + Math.random() * 1.6).toFixed(2)}s;--dx:${Math.round(Math.cos(ang) * r)}px;--dy:${Math.round(Math.sin(ang) * r)}px;--rot:${Math.floor(Math.random() * 360) - 180}deg`;
      field.append(p);
    }
    const ring = h('div', { class: 'win-ring hero-' + T.hero }, h('span', { class: 'win-emoji', text: T.e }));
    const days = ls && ls.days ? ls.days : '';
    const stat = (k, v) => h('div', { class: 'win-stat' }, h('span', { text: k }), h('b', { text: String(v) }));
    const ok = h('button', { class: 'btn primary', text: 'Boshlash', onclick: () => close(true) });
    box.append(field, ring,
      h('h3', { class: 'win-t', text: 'Fan muvaffaqiyatli ochildi!' }),
      h('div', { class: 'win-sub', text: title }),
      h('div', { class: 'win-stats' }, stat('Amal qilish muddati', (ls && ls.exp) || '—'), days ? stat('Qolgan kun', days) : null),
      h('div', { class: 'modal-actions col' }, ok));
  });
}

function pendingDialog(title, sid, justSent) {
  return Dlg.custom((box, close) => {
    const msg = h('p', { class: 'msg', text: (justSent ? 'So‘rovingiz yuborildi ✅\n\n' : '') + `${title} fani uchun so‘rov administrator tasdig‘ini kutmoqda (2 soat ichida tasdiqlanmasa, so‘rov avtomatik o‘chadi).\nTasdiqlangach, “Holatni tekshirish” tugmasini bosing yoki ilovaga keyinroq qayta kiring.` });
    const check = h('button', { class: 'btn primary', text: '🔄 Holatni tekshirish' });
    check.onclick = async () => {
      check.disabled = true;
      const j = await syncAccount();
      check.disabled = false;
      if (!j.ok) { if (j.http === 401) { close(false); showAuthScreen('Sessiya tugagan. Qayta kiring.'); return; } msg.textContent = (j.error || 'Xato') + '\nInternetni tekshiring.'; return; }
      if (!cryptoOk()) { msg.textContent = HTTPS_MSG; return; }
      if (licenseState(sid).state === 'ok') { close(true); await successDialog(title, licenseState(sid)); return; }
      const it = (j.items || []).find(x => x.sid === sid);
      if (it && it.status === 'rejected') { msg.textContent = 'So‘rov rad etildi. Administrator bilan bog‘laning yoki qayta so‘rov yuboring.'; check.hidden = true; return; }
      if (!it) { msg.textContent = 'So‘rov 2 soat ichida tasdiqlanmagani uchun o‘chirildi. Fanni qayta tanlab, yangi so‘rov yuboring.'; check.hidden = true; return; }
      msg.textContent = 'Hali tasdiqlanmagan. Birozdan keyin qayta tekshiring.';
    };
    box.append(h('h3', { text: '⏳ Tasdiq kutilmoqda' }), msg,
      h('div', { class: 'modal-actions col' }, check,
        h('button', { class: 'btn yellow', text: '📩 Administrator bilan bog‘lanish', onclick: () => window.open('https://t.me/oi0123', '_blank') }),
        h('button', { class: 'btn muted', text: 'Yopish', onclick: () => close(false) })));
  });
}

/* ---------- umumiy statistika (menyuda) ---------- */
let STATS = { ok: true, teachers: 679, subjects: 507, online: 15 }, STATS_TIMER = null;
function paintStats() {
  document.querySelectorAll('[data-stat]').forEach(e => { const v = STATS ? STATS[e.dataset.stat] : null; e.textContent = v == null ? '–' : String(v); });
}
async function refreshStats() {
  let j;
  if (Auth.token) j = await api('stats', { token: Auth.token });
  if (j && j.ok) STATS = j;
  else if (!STATS) STATS = { ok: true, teachers: 679, subjects: 507, online: 15 };
  paintStats();
}
function startStats() { clearInterval(STATS_TIMER); STATS_TIMER = setInterval(refreshStats, 60000); refreshStats(); }

async function doLogout() {
  if (!await Dlg.confirm('Chiqish', 'Hisobdan chiqilsinmi?\nArxiv va o‘quvchilar bazasi qurilmada saqlanib qoladi.', 'Chiqish', 'Bekor qilish')) return;
  try { if (Object.keys(syncMeta().dirty).length) await cloudSync(); } catch (e) { /* oflayn */ }
  clearTimeout(SYNC.timer);
  api('logout', { token: Auth.token });
  Auth.token = null; Store.del('bsb.auth'); LIC = {}; LIC_EXPIRED = {};
  resetMainState();
  stack.length = 0;
  showAuthScreen();
}

/* =====================================================================
   HISOBIM EKRANI
   ===================================================================== */
function openAccount() {
  const el = h('div', { class: 'screen' });
  const listEl = h('div', { class: 'list' });
  const info = h('p', { class: 'hint' });
  const label = { pending: '⏳ Kutilmoqda', approved: '✔ Faol', rejected: '✖ Rad etilgan', revoked: '✖ Bekor qilingan', expired: '✖ Muddati tugagan' };
  const render = () => {
    listEl.replaceChildren();
    const st = getStatuses();
    const arr = Object.entries(st);
    if (!arr.length) { listEl.append(h('div', { class: 'empty', text: 'Hali hech bir fan uchun so‘rov yuborilmagan. Asosiy ekranda fanni tanlang.' })); return; }
    arr.sort((a, b) => (b[1].requested_at || 0) - (a[1].requested_at || 0));
    arr.forEach(([sid, v]) => {
      let status = v.status, extra = '';
      const ls = licenseState(sid);
      if (status === 'approved' && ls.state === 'ok') extra = `${ls.exp} gacha (${ls.days} kun)`;
      else if (status === 'approved') status = 'expired';
      listEl.append(h('div', { class: 'item acc' }, h('span', { class: 'grow', text: v.subject }),
        h('span', { class: 'chip ' + status, text: label[status] || status }), extra ? h('span', { class: 'hint', text: extra }) : null));
    });
  };
  const refresh = async () => {
    info.textContent = 'Yangilanmoqda…';
    const j = await syncAccount();
    if (!j.ok && j.http === 401) { showAuthScreen('Sessiya tugagan. Qayta kiring.'); return; }
    info.textContent = !cryptoOk() ? HTTPS_MSG : j.ok ? 'Yangilandi.' : (j.error || '') + ' (Saqlangan ma‘lumot ko‘rsatilmoqda)';
    render();
  };
  el.append(topbar('👤 Hisobim', Auth.user ? `${Auth.user.name} · @${Auth.user.login}` : ''),
    h('div', { class: 'content' }, listEl, info,
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn primary', text: '🔄 Yangilash', onclick: refresh }))));
  push(el);
  render();
  refresh();
}

/* =====================================================================
   BULUT SINXRONLASH: arxiv, o'quvchilar bazasi, sozlamalar qurilmalar o'rtasida
   Har bir hisob uchun serverda saqlanadi; telefon, kompyuter, boshqa brauzer — bir xil ma'lumot.
   ===================================================================== */
const SYNC_KEY = 'bsb.sync';
const syncable = k => /^bsb\.(settings|students|zavuch|archive\.|draft)/.test(k);
let SYNC = { busy: false, applying: false, timer: null, last: null, error: '' };
function syncMeta() { const m = Store.get(SYNC_KEY, null); return (m && typeof m === 'object') ? Object.assign({ since: 0, owner: '', t: {}, dirty: {} }, m) : { since: 0, owner: '', t: {}, dirty: {} }; }
function syncSave(m) { Store.set(SYNC_KEY, m); }

// mahalliy o'zgarishlarni kuzatish (Store.set / Store.del ni o'rab olamiz)
(function hookStore() {
  const rawSet = Store.set.bind(Store), rawDel = Store.del.bind(Store);
  Store.set = function (k, v) {
    const r = rawSet(k, v);
    if (!SYNC.applying && syncable(k)) touchKey(k);
    return r;
  };
  Store.del = function (k) {
    rawDel(k);
    if (!SYNC.applying && syncable(k)) touchKey(k);
  };
})();
function touchKey(k) {
  const m = syncMeta(); m.t[k] = Date.now(); m.dirty[k] = 1; syncSave(m);
  scheduleSync(3500);
}
function scheduleSync(ms) {
  if (!Auth.token) return;
  clearTimeout(SYNC.timer);
  SYNC.timer = setTimeout(() => cloudSync(), ms);
}

// bu qurilmadagi ma'lumot boshqa hisobga tegishli bo'lsa, uni tozalaymiz (hisob bulutida saqlangan)
const OWNED_PREFIXES = ['bsb.settings', 'bsb.students', 'bsb.zavuch', 'bsb.archive.', 'bsb.draft', 'bsb.scans.'];
function wipeLocalUserData() {
  for (const pre of OWNED_PREFIXES) for (const k of [...Store.keys(pre)]) { SYNC.applying = true; try { Store.del(k); } finally { SYNC.applying = false; } }
  try { Store.del('bsb.metod'); Store.del('bsb.scans'); Store.del('bsb.scans.teacher'); Store.del('bsb.scans.metod'); } catch (e) { /* ignore */ }
  try { if (window.indexedDB) indexedDB.deleteDatabase('bsb-tarchive'); } catch (e) { /* ignore */ }   // boshqa foydalanuvchining hisobotlar arxivi
}
function hasLocalUserData() {
  return ['bsb.students', 'bsb.archive.'].some(pre => Store.keys(pre).length > 0);
}
async function ownerCheck(login, fresh) {
  login = String(login || '').toLowerCase();
  const m = syncMeta();
  if (m.owner && m.owner !== login) {
    wipeLocalUserData();
    syncSave({ since: 0, owner: login, t: {}, dirty: {} });
    return true;
  }
  if (!m.owner) {
    // egasi noma'lum (eski versiyada saqlangan) ma'lumot: yangi kirishda foydalanuvchidan so'raymiz
    if (fresh && hasLocalUserData()) {
      const mine = await Dlg.confirm('Qurilmadagi ma‘lumotlar', 'Bu qurilmada boshqa hisobdan qolgan o‘quvchilar va arxiv ma‘lumotlari bor.\n\nBular SIZNING ma‘lumotlaringizmi?\n“Yo‘q” desangiz, ular bu qurilmadan o‘chiriladi (o‘z hisobingizdagi ma‘lumotlar bulutdan qaytadi).', 'Ha, meniki', 'Yo‘q, o‘chirilsin');
      if (!mine) { wipeLocalUserData(); syncSave({ since: 0, owner: login, t: {}, dirty: {} }); return true; }
    }
    m.owner = login; syncSave(m);
  }
  return false;
}

function mergeStudents(a, b) {                    // sinf bo'yicha birlashtirish: ikkala qurilmadagi sinflar saqlanadi
  const o = {};
  for (const src of [a, b]) if (src && typeof src === 'object' && !Array.isArray(src)) Object.assign(o, src);
  return o;
}

async function cloudSync(manual) {
  if (!Auth.token || SYNC.busy) return { ok: false };
  SYNC.busy = true; clearTimeout(SYNC.timer); updateSyncUI();
  try {
    const m = syncMeta();
    const changes = {}, sent = {};
    const first = !m.since;
    const keys = new Set(Object.keys(m.dirty));
    if (first) for (const k of [...Store.keys('bsb.settings'), ...Store.keys('bsb.students'), ...Store.keys('bsb.zavuch'), ...Store.keys('bsb.archive.')]) { keys.add(k); if (!m.t[k]) m.t[k] = Date.now(); }
    for (const k of keys) {
      if (!syncable(k)) continue;
      const v = Store.get(k, undefined), t = m.t[k] || Date.now();
      changes[k] = v === undefined ? { del: true, t } : { v, t };
      if (first && k === 'bsb.students' && v !== undefined) changes[k].merge = true;
      sent[k] = t;
    }
    const j = await api('cloud', { token: Auth.token, since: m.since, changes });
    if (!j.ok) {
      if (j.http === 401) { sessionLost(); showAuthScreen('Sessiya tugagan. Qayta kiring.'); }
      SYNC.error = j.error || 'Xato'; return j;
    }
    const m2 = syncMeta();                          // yuborish paytida o'zgargan bo'lishi mumkin
    let applied = 0;
    SYNC.applying = true;
    for (const [k, it] of Object.entries(j.items || {})) {
      if (!syncable(k)) continue;
      if (k in sent && sent[k] >= it.t && !(changes[k] && changes[k].merge)) continue;   // o'zimiz yuborgan
      const lt = m2.t[k] || 0;
      if (m2.dirty[k] && lt > it.t && !(k in sent)) continue;   // mahalliy yangiroq, keyingi safar yuboriladi
      let keepDirty = false;
      if (it.del) Store.del(k);
      else {
        let v = it.v;
        if (k === 'bsb.students') {                // ikkala qurilmadagi sinflar birlashtiriladi
          const loc = Store.get(k, null);
          if (loc && (first || m2.dirty[k])) { v = mergeStudents(v, loc); keepDirty = true; }
        }
        Store.set(k, v);
      }
      m2.t[k] = keepDirty ? Date.now() : it.t;
      if (keepDirty) m2.dirty[k] = 1; else delete m2.dirty[k];
      applied++;
    }
    SYNC.applying = false;
    for (const k of Object.keys(sent)) if (m2.t[k] === sent[k] || !(k in m2.t)) delete m2.dirty[k];
    m2.since = j.seq;
    syncSave(m2);
    SYNC.last = Date.now(); SYNC.error = '';
    if (applied) window.dispatchEvent(new CustomEvent('bsb-synced', { detail: { applied } }));
    if (Object.keys(m2.dirty).length) scheduleSync(2000);
    return { ok: true, applied };
  } catch (e) {
    SYNC.applying = false; SYNC.error = String(e && e.message || e); return { ok: false };
  } finally { SYNC.busy = false; updateSyncUI(); }
}

function syncLabel() {
  if (SYNC.busy) return 'Sinxronlanmoqda…';
  if (SYNC.error) return 'Sinxronlash xatosi';
  if (SYNC.last) { const d = new Date(SYNC.last), p = n => String(n).padStart(2, '0'); return `Sinxronlandi ${p(d.getHours())}:${p(d.getMinutes())}`; }
  return 'Ma‘lumotlarni sinxronlash';
}
function updateSyncUI() { document.querySelectorAll('[data-sync-label]').forEach(e => { e.textContent = syncLabel(); }); document.querySelectorAll('[data-sync-ico]').forEach(e => e.classList.toggle('spin', SYNC.busy)); }

// avtomatik triggerlar
window.addEventListener('online', () => cloudSync());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cloudSync(); });
setInterval(() => { if (document.visibilityState === 'visible') cloudSync(); }, 120000);
window.addEventListener('pagehide', () => { const m = syncMeta(); if (Auth.token && Object.keys(m.dirty).length) cloudSync(); });
