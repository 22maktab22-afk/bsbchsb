'use strict';
/* =====================================================================
   BSB / CHSB baholash dasturi — telefon ilovasi (PWA)
   main.py, edit_window.py, archive_pdf.py, zavuch_report.py ning to'liq ko'chirmasi
   ===================================================================== */

const SUBJECTS = ALL_SUBJECTS;
const DEFAULT_FANLAR = [
  "Informatika va AT", "Matematika", "Ona tili", "Adabiyot", "Qozoq tili", "Fizika",
  "Astranomiya", "Kimyo", "Biologiya", "Rus tili", "Ingliz tili",
  "Nemis tili", "Tabiiy fan", "Fransuz tili", "Jismoniy tarbiya",
  "Musiqa madaniyati", "Tasviriy san'at", "Texnologiya", "Tarix", "Jahon tarixi",
  "O'zbekiston tarixi", "Geografiya", "Davlat va huquq asoslari",
  "Algebra", "Geometriya", "Tarbiya", "Chizmachilik",
  "Iqtisodiyot", "Tadbirkorlik asoslari",
];
const BSB_TESTS = Array.from({ length: 10 }, (_, i) => `BSB-${i + 1}`);
const CHSB_TESTS = Array.from({ length: 4 }, (_, i) => `CHSB-${i + 1}`);
const TESTS = BSB_TESTS.concat(CHSB_TESTS);
const QUARTERS = ['1-chorak', '2-chorak', '3-chorak', '4-chorak'];
const LETTERS = 'ABCDEFGHIJKLMNOPRQSTV'.split('');
const MANUAL_CHSB_SUBJECTS = ['Jismoniy tarbiya', 'Texnologiya', 'Musiqa madaniyati', 'Tasviriy san\'at', 'Chizmachilik'];

const app = document.getElementById('app');

async function withBusy(fn, text) {
  const sp = h('div', { class: 'spinner', text: text || 'Tayyorlanmoqda…' });
  document.body.append(sp);
  try { return await fn(); } finally { sp.remove(); }
}

/* ---------- ekranlar o'rtasida yurish ---------- */
const stack = [];
function show(el) { app.replaceChildren(el); window.scrollTo(0, 0); }
function push(el) {
  stack.push(app.firstElementChild);
  show(el);
  try { history.pushState({ d: stack.length }, ''); } catch (e) { /* ignore */ }
}
function doPop() {
  const cur = app.firstElementChild; if (cur && cur._leave) { try { cur._leave(); } catch (e) { /* ignore */ } }
  const prev = stack.pop();
  if (prev) { show(prev); if (prev._onShow) prev._onShow(); }
}
function back() {
  try { if (history.state && history.state.d) { history.back(); return; } } catch (e) { /* ignore */ }
  doPop();
}
window.addEventListener('popstate', () => { if (stack.length) doPop(); });

function openComingSoon(title) {
  const el = h('div', { class: 'screen' });
  el.append(topbar(title, 'Tez orada'),
    h('div', { class: 'content' }, h('div', { class: 'card', style: 'text-align:center;padding:28px 18px' },
      h('div', { style: 'font-size:3rem', text: '🚧' }),
      h('h3', { text: 'Bu bo‘lim yaqin orada qo‘shiladi' }),
      h('p', { class: 'msg', text: 'Ustida ishlayapmiz. Yangilanishni kuting — yangi imkoniyat paydo bo‘lishi bilan ilovada ko‘rinadi.' }))));
  push(el);
}
function topbar(title, sub, opts) {
  opts = opts || {};
  const bar = h('div', { class: 'topbar sticky' + (opts.noBack ? '' : ' has-back') });
  if (!opts.noBack) {
    const bb = h('button', { class: 'iconbtn back', type: 'button', 'aria-label': 'Orqaga', onclick: back });
    bb.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span class="bl">Orqaga</span>';
    bar.append(bb);
  }
  bar.append(h('h1', { text: title }));
  if (sub) bar.append(h('div', { class: 'sub', text: sub }));
  return bar;
}
/* Sana tanlagich: brauzerning o'z oynasi ba'zi telefonlarda "OK" tugmasini kesib qo'yadi, shuning uchun 3 ta tanlov (kun / oy / yil) */
function dateField(id, initial) {
  const MON = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
  const y0 = new Date().getFullYear();
  const mk = (cls, label, opts) => { const s = h('select', { class: 'dsel ' + cls, 'aria-label': label }, h('option', { value: '', text: label }), opts.map(o => h('option', { value: o[0], text: o[1] }))); return s; };
  const dd = mk('d', 'Kun', Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)]));
  const mm = mk('m', 'Oy', MON.map((n, i) => [String(i + 1), n]));
  const yy = mk('y', 'Yil', [y0 - 1, y0, y0 + 1].map(y => [String(y), String(y)]));
  const box = h('span', { id, class: 'dsel-box' }, dd, mm, yy);
  const p2 = n => String(n).padStart(2, '0');
  Object.defineProperty(box, 'value', {
    get() { return (dd.value && mm.value && yy.value) ? `${yy.value}-${p2(mm.value)}-${p2(dd.value)}` : ''; },
    set(v) {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
      if (!m) { dd.value = mm.value = yy.value = ''; return; }
      if (![...yy.options].some(o => o.value === String(+m[1]))) yy.append(h('option', { value: String(+m[1]), text: String(+m[1]) }));
      yy.value = String(+m[1]); mm.value = String(+m[2]); dd.value = String(+m[3]);
    },
  });
  box.focus = () => (dd.value ? (mm.value ? yy : mm) : dd).focus();
  const fix = () => { // 31-fevral kabi sanani oxirgi to'g'ri kunga keltiradi
    if (dd.value && mm.value && yy.value) { const last = new Date(+yy.value, +mm.value, 0).getDate(); if (+dd.value > last) dd.value = String(last); }
  };
  [dd, mm, yy].forEach(s => s.addEventListener('change', fix));
  if (initial) box.value = initial;
  return box;
}
function field(label, control, id, cls) {
  return h('div', { class: 'field ' + (cls || '') }, h('label', { for: id, text: label }), control);
}
function selectEl(id, values, current, extra) {
  const s = h('select', Object.assign({ id, class: 'inp' }, extra || {}),
    values.map(v => h('option', { value: v, text: v })));
  s.value = current;
  return s;
}

/* =====================================================================
   ASOSIY EKRAN
   ===================================================================== */
const saved = loadUserSettings();
if (!saved.school) {
  saved.school = '45';
  saved.teacher = saved.teacher || 'sgdsg';
  saveUserSettings('45', saved.teacher);
}
const S = {                         // asosiy ekran holati (ekranlar almashganda saqlanadi)
  school: saved.school || '45', teacher: saved.teacher || (typeof Auth !== 'undefined' && Auth.user && Auth.user.name) || 'sgdsg',
  subject: 'Tanlang', test: 'BSB-1', classNum: '5', classLetter: 'A',
  quarter: '1-chorak', students: '', qn: '5', maxVals: ['10', '10', '10', '10', '10'],
};
function resetMainState() {          // hisob almashganda oldingi foydalanuvchining kiritganlari ekranda qolib ketmasin
  const l = loadUserSettings();
  Object.assign(S, { school: l.school || '45', teacher: l.teacher || 'sgdsg', subject: 'Tanlang', test: 'BSB-1', classNum: '5', classLetter: 'A', quarter: '1-chorak', students: '', qn: '5', maxVals: ['10', '10', '10', '10', '10'] });
}
const capOf = test => (BSB_TESTS.includes(test) ? 50 : 40);
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; const b = $('#install-btn'); if (b) b.hidden = false; });

function buildMain() {
  const el = h('div', { class: 'screen' });

  const bar = h('div', { class: 'topbar' },
    h('div', { class: 'brand-logo', 'aria-hidden': 'true' }, icon('cap')),
    h('h1', { text: 'BSB / CHSB BAHOLASH DASTURI' }),
    h('button', { class: 'menu-btn', type: 'button', id: 'menu-btn', 'aria-label': 'Menyu', 'aria-expanded': 'false' }, h('i'), h('i'), h('i')),
    h('button', { class: 'game-btn', type: 'button', 'aria-label': 'O‘yin: 2048', title: 'O‘yin: 2048', text: '🎮', onclick: () => openGame2048() }),
  );

  /* maydonlar */
  const school = h('input', { id: 'f-school', class: 'inp', type: 'text', value: S.school, autocomplete: 'organization' });
  if (!S.teacher && Auth.user && Auth.user.name) S.teacher = Auth.user.name;

  const teacherSelect = h('select', { id: 'f-teacher-select', class: 'inp', style: 'flex:1;min-width:0' });
  const teacherBtn = h('button', { class: 'btn sm students', type: 'button', text: '👥 Ro‘yxat / Yuklash', title: 'O‘qituvchilar ro‘yxatini yuklash va boshqarish', style: 'white-space:nowrap;flex:none;min-height:36px;padding:6px 10px' });
  const teacher = h('input', { id: 'f-teacher', class: 'inp', type: 'text', value: S.teacher, autocomplete: 'name', placeholder: 'O‘qituvchi F.I.Sh' });

  const refreshTeacherSelect = () => {
    const list = loadTeachersData();
    teacherSelect.replaceChildren();
    teacherSelect.append(h('option', { value: '', text: `-- O‘qituvchilar ro‘yxati (${list.length} ta) --` }));
    list.forEach(t => {
      const opt = h('option', { value: t, text: t });
      if (t === S.teacher) opt.selected = true;
      teacherSelect.append(opt);
    });
    teacherSelect.append(
      h('option', { value: '__new__', text: '➕ Yangi o‘qituvchi yozish...' }),
      h('option', { value: '__manage__', text: '📁 Ro‘yxatni yuklash / Boshqarish...' })
    );
  };
  refreshTeacherSelect();

  teacherSelect.addEventListener('change', () => {
    const val = teacherSelect.value;
    if (val === '__manage__') {
      teacherBtn.click();
      teacherSelect.value = S.teacher || '';
    } else if (val === '__new__') {
      teacher.value = '';
      teacher.focus();
    } else if (val) {
      teacher.value = val;
      S.teacher = val;
      saveUserSettings(S.school, S.teacher);
    }
  });

  teacherBtn.addEventListener('click', () => {
    openTeacherManager(chosen => {
      if (chosen) {
        teacher.value = chosen;
        S.teacher = chosen;
        saveUserSettings(S.school, S.teacher);
        refreshTeacherSelect();
      }
    });
  });

  const persist = () => { S.school = school.value; S.teacher = teacher.value; saveUserSettings(S.school, S.teacher); };
  school.addEventListener('input', () => { S.school = school.value; });
  teacher.addEventListener('input', () => {
    S.teacher = teacher.value;
    if (teacherSelect.value !== teacher.value) teacherSelect.value = '';
  });
  school.addEventListener('blur', persist);
  teacher.addEventListener('blur', persist);

  const subject = selectEl('f-subject', ['Tanlang'].concat(SUBJECTS), S.subject);
  const test = selectEl('f-test', ['Tanlang'].concat(TESTS), S.test);
  const cNum = selectEl('f-cnum', ['5', '6', '7', '8', '9', '10', '11'], S.classNum);
  const cLet = selectEl('f-clet', LETTERS, S.classLetter);
  const quarter = selectEl('f-quarter', ['Tanlang'].concat(QUARTERS), S.quarter);
  const stud = h('input', { id: 'f-students', class: 'inp', type: 'text', inputmode: 'numeric', value: S.students });
  const qEntry = h('input', { id: 'f-qn', class: 'inp', type: 'text', inputmode: 'numeric', value: S.qn, placeholder: 'masalan: 8' });

  const qGrid = h('div', { class: 'qgrid' });
  const sumSpan = h('span', { id: 'sum', text: '0' });
  const capSpan = h('span', { id: 'cap', text: String(capOf(S.test)) });
  const warnSpan = h('span', { class: 'warn', id: 'warn' });
  const qBox = h('div', { class: 'field full' },
    h('label', { class: 'lbl', text: 'Savollar uchun maksimal ball' }), qGrid,
    h('div', { class: 'sumline' },
      h('span', {}, 'Maks. yig‘indi: ', sumSpan), h('span', {}, 'Limit: ', capSpan), warnSpan));
  qBox.hidden = true;

  const proceedBtn = h('button', { class: 'btn go', id: 'btn-proceed', text: 'Ballarni kiritish', disabled: true });

  /* ---- yordamchi funksiyalar (main.py) ---- */
  const maxInputs = [];
  const recalcSum = () => {
    let total = 0;
    maxInputs.forEach(e => { const v = pyFloat(e.value); if (!isNaN(v)) total += v; });
    S.maxVals = maxInputs.map(e => e.value);
    sumSpan.textContent = fmt(r2(total));
    warnSpan.textContent = r2(total) > capOf(S.test) + 1e-9 ? '⚠️ Limitdan oshdi' : '';
    if (typeof refreshProceed === 'function') refreshProceed();
  };
  const updateCap = () => { capSpan.textContent = String(capOf(S.test)); recalcSum(); };

  const updateQuestionFields = async () => {
    S.qn = qEntry.value;
    maxInputs.length = 0;
    qGrid.replaceChildren();
    let qn = parseInt(qEntry.value, 10);
    if (isNaN(qn) || qn < 1 || !/^\s*\d+\s*$/.test(qEntry.value)) { qBox.hidden = true; return; }
    if (qn > 20) {
      await Dlg.warn('Cheklov', 'Savollar soni 20 tadan oshmasligi kerak!');
      qEntry.value = '20'; S.qn = '20'; qn = 20;
    }
    qBox.hidden = false;
    for (let i = 0; i < qn; i++) {
      const e = h('input', { class: 'inp', type: 'text', inputmode: 'decimal', enterkeyhint: i === qn - 1 ? 'done' : 'next', 'aria-label': `${i + 1}-savol maksimal bali`, value: S.maxVals[i] || '' });
      e.addEventListener('input', recalcSum);
      e.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' || ev.key === 'ArrowRight') { if (maxInputs[i + 1]) { ev.preventDefault(); maxInputs[i + 1].focus(); } else if (ev.key === 'Enter') e.blur(); }
        else if (ev.key === 'ArrowLeft' && maxInputs[i - 1]) { ev.preventDefault(); maxInputs[i - 1].focus(); }
      });
      e.addEventListener('focus', () => e.select());
      maxInputs.push(e);
      qGrid.append(h('div', { class: 'q' }, h('span', { text: `${i + 1}-savol` }), e));
    }
    recalcSum();
  };
  qEntry.addEventListener('input', updateQuestionFields);

  const updateStudentCount = () => {
    const sinf = `${S.classNum}-${S.classLetter}`;
    const count = (loadStudentsData()[sinf] || []).length;
    stud.readOnly = false;
    stud.value = '';
    if (count > 0) { stud.value = String(count); stud.readOnly = true; }
    S.students = stud.value;
  };
  stud.addEventListener('input', () => { S.students = stud.value; });
  cNum.addEventListener('change', () => { S.classNum = cNum.value; updateStudentCount(); });
  cLet.addEventListener('change', () => { S.classLetter = cLet.value; updateStudentCount(); });
  quarter.addEventListener('change', () => { S.quarter = quarter.value; });
  test.addEventListener('change', () => { S.test = test.value; updateCap(); });

  const licHint = h('span', { class: 'hint lic', id: 'lic-hint' });
  const updateSubjectColor = () => {
    subject.classList.toggle('green', isSubjectActivated(S.subject));
    licHint.className = 'hint lic';
    if (!S.subject || S.subject === 'Tanlang') { licHint.textContent = ''; return; }
    const st = licenseState(subjectIdOf(S.subject));
    if (st.state === 'ok') licHint.textContent = `✔ Aktiv: ${st.exp} gacha (${st.days} kun qoldi)`;
    else if (st.state === 'expired') { licHint.textContent = `Muddati ${st.exp} da tugagan`; licHint.classList.add('bad'); }
    else licHint.textContent = '';
  };
  // "Ballarni kiritish" faqat hamma maydon to'ldirilgan va fan faollashtirilgan bo'lsagina yonadi
  const refreshProceed = () => {
    const num = v => /^\s*\d+\s*$/.test(v);
    let ok = !!school.value.trim() && !!teacher.value.trim()
      && S.subject && S.subject !== 'Tanlang' && isSubjectActivated(S.subject)
      && test.value !== 'Tanlang' && quarter.value !== 'Tanlang'
      && num(stud.value) && parseInt(stud.value, 10) > 0
      && num(qEntry.value) && parseInt(qEntry.value, 10) >= 1 && maxInputs.length === Math.min(20, parseInt(qEntry.value, 10));
    if (ok) {
      const vals = maxInputs.map(e => pyFloat(e.value));
      ok = vals.length > 0 && !vals.some(isNaN) && r2(vals.reduce((a, b) => a + b, 0)) <= capOf(S.test) + 1e-9;
    }
    proceedBtn.disabled = !ok;
  };
  const setProceed = () => refreshProceed();
  subject.addEventListener('change', async () => {
    S.subject = subject.value;
    updateSubjectColor();
    const fan = S.subject;
    if (!fan || fan === 'Tanlang') { setProceed(); return; }
    if (isSubjectActivated(fan)) { setProceed(); return; }
    const ok = await forceActivation(fan);
    if (ok) { setProceed(); updateSubjectColor(); }
    else {
      S.subject = 'Tanlang'; subject.value = 'Tanlang'; updateSubjectColor(); setProceed();
      await Dlg.warn('Aktivatsiya talab qilinadi', 'Ushbu fan bilan ishlash uchun administrator tasdig‘i kerak. So‘rov yuborilgan bo‘lsa, tasdiqlanishini kuting.');
    }
  });

  proceedBtn.addEventListener('click', () => proceed(maxInputs));

  const form = h('div', { class: 'form' },
    field('Maktabning to\'liq nomi', school, 'f-school', 'full'),
    h('div', { class: 'field full' },
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:2px' },
        h('label', { for: 'f-teacher-select', text: 'Öqituvçi F.I.Ş (hisobingizdan)' }),
        h('span', { class: 'hint', text: 'Ro‘yxatdan tanlang yoki kiriting' })
      ),
      h('div', { class: 'pair', style: 'margin-bottom:6px' }, teacherSelect, teacherBtn),
      teacher
    ),
    h('div', { class: 'field' }, h('label', { for: 'f-subject', text: 'Fan turi' }), subject, licHint),
    field('Nazorat turi', test, 'f-test'),
    h('div', { class: 'field' }, h('label', { text: 'Sinf' }), h('div', { class: 'pair' }, cNum, cLet)),
    field('O‘quvchilar soni', stud, 'f-students'),
    field('Chorak', quarter, 'f-quarter'),
    field('Savollar soni', qEntry, 'f-qn'),
    qBox
  );

  form.addEventListener('input', refreshProceed);
  form.addEventListener('change', () => setTimeout(refreshProceed, 0));

  const isiOS0 = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone0 = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const installBtn = h('button', { class: 'drawer-item', id: 'install-btn', type: 'button', hidden: !!standalone0,
    onclick: async () => {
      if (deferredInstall) { deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) { /* ignore */ } deferredInstall = null; return; }
      const ua = navigator.userAgent, mob = /android|iphone|ipad|ipod/i.test(ua);
      let msg;
      if (isiOS0) msg = 'iPhone/iPad (Safari): pastdagi “Ulashish” tugmasini bosing va “Bosh ekranga qo‘shish”ni tanlang.';
      else if (mob) msg = 'Telefon (Chrome): brauzer menyusini (⋮) oching va “Ilovani o‘rnatish” yoki “Bosh ekranga qo‘shish”ni tanlang.';
      else msg = 'Kompyuter (Chrome/Edge): manzil qatorining o‘ng chetidagi o‘rnatish belgisini (⊕ yoki 🖥) bosing, yoki menyu (⋮) → “Ilovani o‘rnatish”.';
      await Dlg.info('Ilovani o‘rnatish', msg + '\n\nO‘rnatilgandan keyin ilova alohida oynada, ikonka orqali ochiladi. Agar bunday band ko‘rinmasa, ilova allaqachon o‘rnatilgan bo‘lishi mumkin.');
    } }, h('span', { class: 'ti', text: '📲' }), h('span', { text: 'Ilovani o‘rnatish (telefon / kompyuter)' }));
  const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const iosHint = h('p', { class: 'hint', text: 'iPhone: Safari’da “Ulashish” tugmasini bosing va “Bosh ekranga qo‘shish”ni tanlang.', hidden: true });

  /* ---- yon menyu ---- */
  const overlay = h('div', { class: 'drawer-overlay' });
  const drawer = h('aside', { class: 'drawer', 'aria-hidden': 'true', id: 'drawer' });
  const menuBtn = bar.querySelector('#menu-btn');
  setTimeout(() => { paintStats(); applyTheme(); }, 0);
  const adBox = h('div', { class: 'drawer-ad', 'data-raw': 'true', hidden: true });
  const setDrawer = open => {
    drawer.classList.toggle('open', open); overlay.classList.toggle('open', open);
    if (open) { refreshStats(); paintAd(adBox); }
    drawer.setAttribute('aria-hidden', String(!open)); menuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('no-scroll', open);
    if (open) { const m = drawer.querySelector('.drawer-item:not([hidden])'); if (m) m.focus({ preventScroll: true }); }
  };
  const item = (ic, label, fn, cls) => h('button', { class: 'drawer-item ' + (cls || ''), type: 'button', onclick: () => { setDrawer(false); setTimeout(fn, 120); } },
    h('span', { class: 'ti', text: ic }), h('span', { text: label }));
  const uname = (Auth.user && Auth.user.name) || 'Foydalanuvchi';
  drawer.append(
    h('div', { class: 'drawer-head' },
      h('div', { class: 'av', text: uname.trim().charAt(0).toUpperCase() }),
      h('div', { class: 'who' }, h('b', { text: uname }), h('span', { text: Auth.user ? '@' + Auth.user.login : '' })),
      h('button', { class: 'mode-quick', type: 'button', 'data-mode-btn': '1', 'aria-label': 'Tungi/kunduzgi rejim', text: '🌙', onclick: () => saveTheme({ mode: effectiveMode(themeState().mode) === 'dark' ? 'light' : 'dark' }) }),
      h('button', { class: 'drawer-close', type: 'button', 'aria-label': 'Yopish', text: '✕', onclick: () => setDrawer(false) })),
    h('div', { class: 'drawer-stats' },
      h('div', { class: 'ds' }, h('b', { 'data-stat': 'teachers', text: '–' }), h('span', { text: 'Ro‘yxatdagi ustozlar' })),
      h('div', { class: 'ds' }, h('b', { 'data-stat': 'subjects', text: '–' }), h('span', { text: 'Faol fanlar' })),
      h('div', { class: 'ds on' }, h('b', { 'data-stat': 'online', text: '–' }), h('span', { text: 'Hozir onlayn' }))),
    h('nav', { class: 'drawer-list' },
      item('📂', 'Arxiv', () => openArchive()),
      item('👨‍🏫', 'O‘qituvchilar bazasi', () => openTeacherManager(chosen => { if (chosen) { teacher.value = chosen; S.teacher = chosen; saveUserSettings(S.school, S.teacher); refreshTeacherSelect(); } })),
      item('👨‍🎓', 'O‘quvchilar bazasi', () => openStudentManager()),
      item('👩‍🏫', 'O‘qituvchining choraklik va yillik hisobot', () => openTeacherReport()),
      item('✅', 'Test varaqlarini tekshirish', () => openTestCheck()),
      item('🏫', 'Metodbirlashma hisoboti', () => openComingSoon('Metodbirlashma hisoboti')),
      item('📖', 'Qo‘llanma', () => openGuide()),
      installBtn,
      h('hr'),
      item('👤', 'Hisobim (fanlar holati)', () => openAccount()),
      h('button', { class: 'drawer-item', type: 'button', onclick: async () => { const r = await cloudSync(true); if (r && r.ok === false && SYNC.error) Dlg.warn('Sinxronlash', SYNC.error + '\nInternetni tekshiring.'); } },
        h('span', { class: 'ti', 'data-sync-ico': '1', text: '☁️' }), h('span', { 'data-sync-label': '1', text: syncLabel() })),
      item('🎨', 'Mavzu va tungi rejim', openThemePicker),
      item('📞', 'Admin bilan bog‘lanish', openContact),
      h('a', { class: 'drawer-item', href: 'https://t.me/ad_service01', target: '_blank', rel: 'noopener noreferrer', onclick: () => setDrawer(false) },
        h('span', { class: 'ti', text: '📣' }), h('span', { text: 'Reklama xizmati' })),
      h('button', { class: 'drawer-item danger', type: 'button', onclick: () => { setDrawer(false); setTimeout(doLogout, 120); } },
        h('span', { class: 'ti', text: '🚪' }), h('span', { text: 'Chiqish' })),
      iosHint,
      adBox),
    h('div', { class: 'drawer-foot' }, 'Versiya 4.8.6'));
  // kompyuterda menyu doim ochiq: statistika va reklama ham o'zi yuklanadi
  const wideMq = window.matchMedia ? window.matchMedia('(min-width: 1100px)') : null;
  const paintPinned = () => { if (wideMq && wideMq.matches && el.isConnected) { refreshStats(); paintAd(adBox); } };
  setTimeout(paintPinned, 200);
  if (wideMq && wideMq.addEventListener) wideMq.addEventListener('change', paintPinned);
  menuBtn.onclick = () => setDrawer(!drawer.classList.contains('open'));
  overlay.onclick = () => setDrawer(false);
  el.addEventListener('keydown', e => { if (e.key === 'Escape') setDrawer(false); });
  // chap chetdan surish bilan yopish
  let tx = null;
  drawer.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  drawer.addEventListener('touchend', e => { if (tx !== null && tx - e.changedTouches[0].clientX > 60) setDrawer(false); tx = null; }, { passive: true });

  const draftBox = h('div', { class: 'draft-card', hidden: true });
  const refreshDraft = () => {
    const d = loadDraft();
    if (!d) { draftBox.hidden = true; return; }
    draftBox.hidden = false; draftBox.replaceChildren(
      h('div', { class: 'dc-t' }, h('b', { text: '📝 Tugallanmagan ish' }), h('span', { text: `${d.ctx.sinf} · ${d.ctx.subject} · ${d.ctx.testType} · ${draftFilled(d)}/${d.rows.length} o‘quvchi` })),
      h('div', { class: 'dc-b' },
        h('button', { class: 'btn primary sm', text: '▶ Davom ettirish', onclick: () => resumeDraft(d) }),
        h('button', { class: 'btn muted sm', text: '🗑', 'aria-label': 'O‘chirish', onclick: async () => { if (await Dlg.confirm('O‘chirish', 'Tugallanmagan ish o‘chirilsinmi? Kiritilgan ballar yo‘qoladi.', 'O‘chirish', 'Bekor qilish')) { clearDraft(); refreshDraft(); } } })));
  };
  const buttons = h('div', { class: 'stack' }, proceedBtn, draftBox);

  el.append(bar, h('div', { class: 'content' }, h('div', { class: 'card' }, form), buttons), overlay, drawer);

  // baza o'zgargan bo'lishi mumkin: faqat bazadan kelgan sonni yangilaymiz, qo'lda yozilganini saqlaymiz
  const syncStudentCount = () => {
    const count = (loadStudentsData()[`${S.classNum}-${S.classLetter}`] || []).length;
    if (count > 0) { stud.readOnly = true; stud.value = String(count); }
    else if (stud.readOnly) { stud.readOnly = false; stud.value = ''; }
    S.students = stud.value;
  };
  el._onShow = () => { paintPinned(); refreshDraft(); syncStudentCount(); refreshTeacherSelect(); teacher.value = S.teacher; updateSubjectColor(); refreshProceed(); };
  /* boshlang'ich holat */
  refreshDraft();
  syncStudentCount();
  updateSubjectColor();
  if (S.qn) updateQuestionFields();
  refreshProceed();
  return el;
}

/* ---------- proceed() ---------- */
async function proceed(maxInputs) {
  if (!S.school.trim()) { await Dlg.warn('Ogohlantirish', 'Maktabning to‘liq nomini kiriting!'); return; }
  if (!S.teacher.trim()) { await Dlg.warn('Ogohlantirish', 'O‘qituvchi F.I.Sh ni kiriting!'); return; }
  if (containsCyrillic(S.school)) { await Dlg.error('Xato', 'Maktab nomi lotin alifbosida yozilishi kerak!'); return; }
  if (containsCyrillic(S.teacher)) { await Dlg.error('Xato', 'O‘qituvchi F.I.Sh lotin alifbosida yozilishi kerak!'); return; }
  saveUserSettings(S.school, S.teacher);

  let qn, st, maxScores;
  try {
    if (!/^\s*\d+\s*$/.test(S.qn)) throw new Error('Savollar sonini kiriting!');
    if (!/^\s*\d+\s*$/.test(S.students)) throw new Error('O‘quvchilar sonini kiriting!');
    qn = parseInt(S.qn, 10); st = parseInt(S.students, 10);
    maxScores = maxInputs.map(e => pyFloat(e.value));
    if (maxScores.some(isNaN) || maxScores.length === 0) throw new Error('Barcha savollar uchun maksimal ballni kiriting!');
    if (r2(maxScores.reduce((a, b) => a + b, 0)) > capOf(S.test) + 1e-9) throw new Error('Limitdan oshib ketdi');
  } catch (e) { await Dlg.error('Xato', e.message); return; }

  const ctx = {
    subject: S.subject, testType: S.test, sinf: `${S.classNum}-${S.classLetter}`,
    chorak: S.quarter, school: S.school, teacher: S.teacher, qn, st, maxScores,
  };
  const manual = MANUAL_CHSB_SUBJECTS.includes(ctx.subject) && ctx.testType.startsWith('CHSB');
  ctx.autoChsb = ctx.testType.startsWith('CHSB') && !manual;
  push(buildScores(ctx));
}

/* =====================================================================
   MAVZU VA TUNGI REJIM
   ===================================================================== */
const THEMES = [
  { id: 'blue', name: 'Okean', c: ['#3b82f6', '#4338ca'], bar: '#14286b' },
  { id: 'green', name: 'Zumrad', c: ['#10b981', '#0f766e'], bar: '#064e3b' },
  { id: 'purple', name: 'Binafsha', c: ['#8b5cf6', '#c026d3'], bar: '#3b0f7a' },
  { id: 'orange', name: 'Quyosh', c: ['#f97316', '#dc2626'], bar: '#7c2d12' },
  { id: 'rose', name: 'Atirgul', c: ['#f43f5e', '#c026d3'], bar: '#881337' },
];
function themeState() { const t = Store.get('bsb.theme', null) || {}; return { theme: THEMES.some(x => x.id === t.theme) ? t.theme : 'blue', mode: ['light', 'dark', 'auto'].includes(t.mode) ? t.mode : 'light' }; }
function effectiveMode(m) { return m === 'auto' ? ((window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light') : m; }
function applyTheme(st) {
  st = st || themeState();
  const r = document.documentElement, eff = effectiveMode(st.mode);
  r.setAttribute('data-theme', st.theme); r.setAttribute('data-mode', eff);
  const th = THEMES.find(x => x.id === st.theme) || THEMES[0];
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', eff === 'dark' ? '#0b1020' : th.bar);
  document.querySelectorAll('[data-mode-btn]').forEach(b => { b.textContent = eff === 'dark' ? '☀️' : '🌙'; });
}
function saveTheme(patch) { const st = Object.assign(themeState(), patch); Store.set('bsb.theme', st); applyTheme(st); return st; }
try { if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themeState().mode === 'auto') applyTheme(); }); } catch (e) { /* ignore */ }
applyTheme();

function openThemePicker() {
  return Dlg.custom((box, close) => {
    box.classList.add('themebox');
    const st = themeState();
    const sw = h('div', { class: 'th-sw' });
    const modes = h('div', { class: 'th-modes' });
    const paint = () => {
      const s = themeState();
      sw.querySelectorAll('.th-opt').forEach(b => b.classList.toggle('on', b.dataset.id === s.theme));
      modes.querySelectorAll('.th-mode').forEach(b => b.classList.toggle('on', b.dataset.id === s.mode));
    };
    THEMES.forEach(t => {
      const b = h('button', { class: 'th-opt', type: 'button', 'data-id': t.id }, h('i'), h('span', { text: t.name }));
      b.querySelector('i').style.background = `linear-gradient(135deg, ${t.c[0]}, ${t.c[1]})`;
      b.onclick = () => { saveTheme({ theme: t.id }); paint(); };
      sw.append(b);
    });
    [['light', '☀️ Kunduzgi'], ['dark', '🌙 Tungi'], ['auto', '🌓 Avto']].forEach(([id, t]) => {
      const b = h('button', { class: 'th-mode', type: 'button', 'data-id': id, text: t });
      b.onclick = () => { saveTheme({ mode: id }); paint(); };
      modes.append(b);
    });
    box.append(h('h3', { text: '🎨 Mavzu va tungi rejim' }),
      h('div', { class: 'lbl', text: 'Rang mavzusi' }), sw,
      h('div', { class: 'lbl', text: 'Rejim' }), modes,
      h('p', { class: 'hint', text: '“Avto” — telefon yoki kompyuter sozlamasiga qarab o‘zi almashadi.' }),
      h('div', { class: 'modal-actions col' }, h('button', { class: 'btn primary', text: 'Tayyor', onclick: () => close(true) })));
    paint();
  });
}

/* ---------- Admin bilan bog'lanish ---------- */
function openContact() {
  return Dlg.custom((box, close) => {
    box.classList.add('contact');
    const link = (cls, ico, title, sub, href, ext) => h('a', { class: 'ct-btn ' + cls, href, target: ext ? '_blank' : null, rel: ext ? 'noopener' : null },
      h('span', { class: 'ct-ic', text: ico }), h('span', { class: 'ct-tx' }, h('b', { text: title }), h('small', { text: sub })));
    const copy = h('button', { class: 'ct-copy', type: 'button', text: '📋 Nusxa' });
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText('+998936610822'); }
      catch (e) { const t = h('textarea', { value: '+998936610822' }); document.body.append(t); t.select(); try { document.execCommand('copy'); } catch (e2) {} t.remove(); }
      copy.textContent = '✔ Nusxalandi'; setTimeout(() => copy.textContent = '📋 Nusxa', 1600);
    };
    box.append(h('h3', { text: '📞 Admin bilan bog‘lanish' }),
      h('p', { class: 'msg', text: 'Savol, taklif yoki muammo bo‘lsa, quyidagi usullardan birida murojaat qiling.' }),
      h('div', { class: 'ct-list' },
        h('div', { class: 'ct-row' }, link('tel', '📱', '+998 93 661 08 22', 'Qo‘ng‘iroq qilish', 'tel:+998936610822', false), copy),
        link('tg', '✈️', 'Telegram: @oi0123', 'Admin profili', 'https://t.me/oi0123', true),
        link('ch', '📢', 'BSB va CHSB hisoboti kanali', 'Yangiliklar va e‘lonlar', 'https://t.me/bsb_chsb_dastur', true),
        link('gr', '💬', 'BSB va CHSB support guruhi', 'Savol-javob va yordam', 'https://t.me/bsb_chsb_support', true)),
      h('div', { class: 'modal-actions col' }, h('button', { class: 'btn muted', text: 'Yopish', onclick: () => close(false) })));
  });
}

/* =====================================================================
   TUGALLANMAGAN ISH (qoralama): kiritilayotgan ballar avtomatik saqlanadi va
   boshqa qurilmaga (telefon ↔ kompyuter) o'tadi
   ===================================================================== */
const DRAFT_KEY = 'bsb.draft';
const DEV_ID = (() => { let d = Store.get('bsb.device', null); if (!d) { d = Math.random().toString(36).slice(2, 10); Store.set('bsb.device', d); } return d; })();
function loadDraft() {
  const d = Store.get(DRAFT_KEY, null);
  return d && d.ctx && Array.isArray(d.rows) && Array.isArray(d.ctx.maxScores) ? d : null;
}
function draftFilled(d) { return d.rows.filter(r => (r.s || []).some(v => String(v).trim() !== '' && String(v).trim() !== '0') || String(r.n || '').trim()).length; }
function resumeDraft(d) {
  const ctx = Object.assign({}, d.ctx, { restore: d });
  push(buildScores(ctx));
}
function clearDraft() { Store.del(DRAFT_KEY); }

/* =====================================================================
   BALL KIRITISH EKRANI
   ===================================================================== */
const QT_NAMES = ['Bilish', 'Qo‘llash', 'Mulohaza'], QT_SHORT = ['B', 'Q', 'M'];
/* ÇSB: savol turi ballga qarab avtomatik — eng kichik ball Bilish, o'rtacha Qo'llash, eng katta Mulohaza */
function autoQTypes(maxScores) {
  const d = Array.from(new Set(maxScores.map(v => r2(v)))).sort((a, b) => a - b), k = d.length;
  return maxScores.map(v => { const p = d.indexOf(r2(v)); return k === 1 ? 0 : k === 2 ? (p === 0 ? 0 : 2) : Math.min(2, Math.floor(p * 3 / k)); });
}
function buildScores(ctx) {
  const { maxScores, qn } = ctx;
  if (ctx.autoChsb && !(Array.isArray(ctx.qtypes) && ctx.qtypes.length === maxScores.length)) ctx.qtypes = autoQTypes(maxScores);
  const totalMax = r2(maxScores.reduce((a, b) => a + b, 0));
  const rows = [];
  const el = h('div', { class: 'screen score-screen' });

  const dateInp = dateField('exam-date');
  const bar = topbar(
    `Sinf: ${ctx.sinf}  |  Fan: ${ctx.subject}`,
    `Nazorat: ${ctx.testType}  |  Chorak: ${ctx.chorak}`);
  bar.append(h('div', { class: 'datebar' }, h('b', { text: 'Sana:' }), dateInp));

  const tbody = h('tbody');
  const headCells = [h('th', { class: 'stick', text: '№  O‘quvchi F.I.Sh' })];
  maxScores.forEach((_, i) => headCells.push(h('th', { text: String(i + 1) })));
  headCells.push(h('th', { text: 'Jami' }), h('th', { text: '%' }), h('th', { text: '' }));
  const maxCells = [h('th', { class: 'stick', text: 'Ball' })];
  maxScores.forEach(m => maxCells.push(h('th', { text: fmt(m) })));
  maxCells.push(h('th', { text: fmt(totalMax) }), h('th', { text: '100' }), h('th', { text: '' }));
  const typeRow = ctx.autoChsb ? h('tr', { class: 'maxrow' }, [h('th', { class: 'stick', text: 'Tur' })].concat(maxScores.map((_, i) => {
    const b = h('th', { class: 'qtype', title: 'Savol turi (bosib o‘zgartiring)', text: QT_SHORT[ctx.qtypes[i]] });
    b.style.cursor = 'pointer';
    b.onclick = () => { ctx.qtypes[i] = (ctx.qtypes[i] + 1) % 3; b.textContent = QT_SHORT[ctx.qtypes[i]]; draftSave(); };
    return b;
  }), [h('th', { colspan: 3, text: 'B – Bilish · Q – Qo‘llash · M – Mulohaza' })])) : null;
  const table = h('table', { class: 'sheet' },
    h('thead', {}, h('tr', {}, headCells), h('tr', { class: 'maxrow' }, maxCells), typeRow), tbody);

  const parse = s => { const v = pyFloat(s); return isNaN(v) ? 0 : v; };

  const recalcRow = row => {
    let total = 0;
    row.cells.forEach((e, i) => {
      const v = Math.max(0, Math.min(parse(e.value), maxScores[i]));
      total += v;
      e.classList.toggle('pos', v > 0);
    });
    const pct = totalMax ? r2(total / totalMax * 100) : 0;
    row.totalEl.textContent = num2(r2(total));
    row.pctEl.textContent = `${num2(pct)} %`;
  };
  const focusCell = (r, c) => {
    const row = rows[r];
    if (!row || c < 0 || c >= row.cells.length) return;
    row.cells[c].focus();
    try { row.cells[c].select(); } catch (e) { /* ignore */ }
  };
  const clearRow = row => { row.cells.forEach(e => { e.value = ''; }); recalcRow(row); };
  const fillRow40 = row => {
    if (!ctx.autoChsb || totalMax <= 0) return;
    const ratio = 40 / totalMax;
    row.cells.forEach((e, i) => { e.value = fmt(Math.min(r2(maxScores[i] * ratio), maxScores[i])); });
    recalcRow(row);
  };
  const renumber = () => rows.forEach((row, i) => { row.numEl.textContent = String(i + 1); });
  const deleteRow = row => {
    const i = rows.indexOf(row);
    if (i < 0) return;
    rows.splice(i, 1); row.tr.remove(); renumber();
  };

  const addStudent = (name, scores) => {
    const row = { cells: [] };
    row.numEl = h('span', { class: 'num', text: String(rows.length + 1) });
    row.nameEl = h('input', { class: 'name', type: 'text', value: name || '', 'aria-label': 'O‘quvchi F.I.Sh', autocomplete: 'off' });
    const tr = h('tr', {}, h('td', { class: 'stick' }, row.numEl, row.nameEl));
    row.tr = tr;
    for (let c = 0; c < qn; c++) {
      const e = h('input', {
        class: 'sc' + (ctx.autoChsb ? ' tap' : ''), type: 'text', inputmode: ctx.autoChsb ? 'none' : 'decimal',
        enterkeyhint: 'next', autocomplete: 'off', 'aria-label': `${c + 1}-savol`,
      });
      if (scores && scores[c] !== undefined && scores[c] !== '' && scores[c] !== null) e.value = String(scores[c]);
      if (ctx.autoChsb) {
        e.readOnly = true;
        e.addEventListener('click', () => {
          const cur = parse(e.value);
          e.value = cur === 0 ? fmt(maxScores[c]) : '0';
          recalcRow(row);
        });
      } else {
        e.addEventListener('input', () => {
          const raw = e.value.trim();
          const v = pyFloat(raw);
          if (!isNaN(v)) {
            if (v > maxScores[c]) e.value = fmt(maxScores[c]);
            else if (v < 0) e.value = '0';
          }
          recalcRow(row);
        });
        e.addEventListener('blur', () => recalcRow(row));
        e.addEventListener('focus', () => { try { e.select(); } catch (x) { /* ignore */ } });
      }
      e.addEventListener('keydown', ev => {
        const r = rows.indexOf(row);
        const k = ev.key;
        if (k === 'Enter' || k === 'ArrowDown') { ev.preventDefault(); focusCell(r + 1, c); }
        else if (k === 'ArrowUp') { ev.preventDefault(); focusCell(r - 1, c); }
        else if (k === 'ArrowRight') { ev.preventDefault(); focusCell(r, c + 1); }
        else if (k === 'ArrowLeft') { ev.preventDefault(); focusCell(r, c - 1); }
      });
      row.cells.push(e);
      tr.append(h('td', {}, e));
    }
    row.totalEl = h('td', { class: 'tot', text: '0' });
    row.pctEl = h('td', { text: '0 %' });
    const act = h('td', { class: 'act' });
    act.append(h('button', { class: 'c', text: '🧹', title: 'Tozalash', 'aria-label': 'Qatorni tozalash', onclick: () => clearRow(row) }));
    if (ctx.autoChsb) act.append(h('button', { class: 'f', text: '⚡', title: '40 ball', 'aria-label': '40 ball qo‘yish', onclick: () => fillRow40(row) }));
    act.append(h('button', { class: 'd', text: '🗑', title: 'O‘chirish', 'aria-label': 'O‘quvchini o‘chirish', onclick: () => deleteRow(row) }));
    tr.append(row.totalEl, row.pctEl, act);
    tbody.append(tr);
    rows.push(row);
    recalcRow(row);
    return row;
  };

  /* boshlang'ich qatorlar va bazadan ismlar */
  if (ctx.restore) {
    ctx.restore.rows.forEach(r => addStudent(r.n, r.s));
    if (ctx.restore.date) dateInp.value = ctx.restore.date;
  } else {
    for (let i = 0; i < ctx.st; i++) addStudent();
    const names = loadStudentsData()[ctx.sinf] || [];
    names.forEach((nm, i) => { if (i < rows.length) rows[i].nameEl.value = nm; });
  }

  /* avtomatik saqlash (qoralama) */
  let draftT = null, draftDead = false;
  const draftSave = active => {
    if (draftDead) return;
    Store.set(DRAFT_KEY, {
      ctx: { subject: ctx.subject, testType: ctx.testType, sinf: ctx.sinf, chorak: ctx.chorak, school: ctx.school, teacher: ctx.teacher,
             qn: ctx.qn, st: rows.length, maxScores: ctx.maxScores, autoChsb: ctx.autoChsb, qtypes: ctx.qtypes },
      date: dateInp.value, rows: rows.map(r => ({ n: r.nameEl.value, s: r.cells.map(e => e.value) })),
      active: active !== false, dev: DEV_ID, t: Date.now(),
    });
  };
  const draftSched = () => { clearTimeout(draftT); draftT = setTimeout(() => draftSave(true), 500); };
  el.addEventListener('input', draftSched); el.addEventListener('click', draftSched); el.addEventListener('change', draftSched);
  el._leave = () => { clearTimeout(draftT); if (!draftDead && loadDraft()) draftSave(false); };   // chiqishda "faol emas" deb belgilanadi, lekin saqlanib qoladi
  el._drop = () => { clearTimeout(draftT); draftDead = true; };

  const collectData = () => {
    const data = [];
    rows.forEach((row, idx) => {
      const scores = row.cells.map((e, i) => Math.max(0, Math.min(parse(e.value), maxScores[i])));
      const total = scores.reduce((a, b) => a + b, 0);
      const pct = totalMax ? r2(total / totalMax * 100) : 0;
      data.push([idx + 1, row.nameEl.value].concat(scores, [total, pct]));
    });
    return data;
  };

  const archiveSave = async () => {
    const stamp = nowStamp();
    const fname = `${ctx.sinf}_${ctx.subject}_${ctx.testType}_${ctx.chorak}_${stamp.file}.json`;
    const archive = {
      sana: stamp.human, sana_kiritilgan: dateInp.value, maktab: ctx.school, oqituvchi: ctx.teacher,
      sinf: ctx.sinf, fan: ctx.subject, test: ctx.testType, chorak: ctx.chorak,
      max_scores: maxScores, ballar: collectData(),
    };
    if (ctx.autoChsb) archive.qtypes = ctx.qtypes;
    if (!writeArchive(fname, archive)) { await Dlg.error('Xato', 'Arxivga yozib bo‘lmadi (brauzer xotirasi to‘la yoki yopiq).'); return; }
    el._drop(); clearDraft();
    await Dlg.info('Arxiv', 'Ma\'lumot saqlandi ✅');
  };

  const savePdf = async () => {
    if (!dateInp.value.trim()) {
      await Dlg.warn('Ogohlantirish', 'Iltimos, imtihon sanasini kiriting!');
      dateInp.focus();
      return;
    }
    const filename = `${ctx.sinf}_${ctx.subject}_${ctx.testType}_${ctx.chorak}.pdf`;
    try {
      const bytes = await withBusy(() => apiPdf({ kind: 'scores', sid: subjectIdOf(ctx.subject), subject: ctx.subject, data: collectData(), maxScores, qtypes: ctx.autoChsb ? ctx.qtypes : undefined,
        testType: ctx.testType, school: ctx.school, teacher: ctx.teacher, sinf: ctx.sinf, chorak: ctx.chorak, examDate: dateInp.value }), 'PDF serverda tayyorlanmoqda…');
      await savePdfFile(bytes, filename, 'PDF tayyor');
    } catch (e) { console.error(e); await Dlg.error('Xato', 'PDF yaratishda xato:\n' + e.message); }
  };

  const fillAll40 = () => { rows.forEach(fillRow40); };

  const actions = h('div', { class: 'actionbar' },
    h('button', { class: 'btn save', text: '📦 Arxivga olish', onclick: archiveSave }),
    h('button', { class: 'btn add', text: '➕ Yangi o‘quvchi qo‘shish', onclick: () => { const r = addStudent(); r.nameEl.focus(); } }),
    ctx.autoChsb ? h('button', { class: 'btn amber', text: '⚡ Barchaga 40 ball', onclick: fillAll40 }) : null,
    h('button', { class: 'btn pdf', text: 'PDF saqlash', onclick: savePdf }),
    h('button', { class: 'btn muted', text: '⬅ Orqaga', onclick: back })
  );

  const tip = ctx.autoChsb
    ? h('p', { class: 'hint', text: 'CHSB: katakchani bossangiz maksimal ball qo‘yiladi, yana bossangiz 0 bo‘ladi.' }) : null;
  el.append(bar, h('div', { class: 'content wide' }, tip, h('div', { class: 'tablewrap' }, table)), actions);
  return el;
}

/* =====================================================================
   ARXIV
   ===================================================================== */
function openArchive() {
  const el = h('div', { class: 'screen' });
  const listEl = h('div', { class: 'arc-list' });
  const checks = new Map();
  const searchInp = h('input', { class: 'inp', id: 'arc-q', type: 'search', placeholder: '🔍 Fan, sinf, test yoki chorak bo‘yicha qidirish…', autocomplete: 'off' });
  const sortSel = h('select', { class: 'inp', id: 'arc-sort', 'aria-label': 'Tartib' },
    h('option', { value: 'new', text: 'Yangilari birinchi' }), h('option', { value: 'old', text: 'Eskilari birinchi' }), h('option', { value: 'sinf', text: 'Sinf bo‘yicha' }), h('option', { value: 'fan', text: 'Fan bo‘yicha' }));
  const infoEl = h('div', { class: 'arc-info' });
  // filtrlar: fan / sinf / chorak / nazorat (variantlar arxivdagi yozuvlardan olinadi)
  const FKEYS = [['fan', 'Barcha fanlar'], ['sinf', 'Barcha sinflar'], ['chorak', 'Barcha choraklar'], ['test', 'Barcha nazoratlar']];
  const fSel = {};
  FKEYS.forEach(([k, all]) => { fSel[k] = h('select', { class: 'inp', 'aria-label': all, 'data-all': all }); });
  const fClear = h('button', { class: 'arc-link', type: 'button', text: '✖ Filtrlarni tozalash', hidden: true });
  const fillFilters = () => {
    FKEYS.forEach(([k, all]) => {
      const cur = fSel[k].value;
      let vals = [...new Set(metas.map(m => m[k]).filter(Boolean))];
      vals = k === 'sinf' ? vals.sort(cmpSinf) : vals.sort((a, b) => a.localeCompare(b, 'uz', { numeric: true }));
      fSel[k].replaceChildren(h('option', { value: '', text: all }), ...vals.map(v => h('option', { value: v, text: v })));
      fSel[k].value = vals.includes(cur) ? cur : '';
    });
  };
  const filtersBox = h('div', { class: 'arc-filters' }, ...FKEYS.map(([k]) => fSel[k]), fClear);
  const selBtn = h('button', { class: 'arc-link', type: 'button', text: 'Hammasini tanlash' });
  const selCount = h('span', { class: 'arc-sel', text: '' });
  const btnEdit = h('button', { class: 'arc-act amber', type: 'button', text: '✏️ Tahrirlash' });
  const btnPdf = h('button', { class: 'arc-act blue', type: 'button', text: '📄 PDF' });
  const btnDel = h('button', { class: 'arc-act red', type: 'button', text: '🗑 O‘chirish' });
  const bar = h('div', { class: 'arc-bar' }, selCount, h('div', { class: 'arc-acts' }, btnEdit, btnPdf, btnDel));

  const stampOf = f => { const m = /(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})/.exec(f); return m ? m[1] + ' ' + m[2] + ':' + m[3] + ':' + m[4] : ''; };
  const meta = f => {
    const a = readArchive(f) || {};
    const rows = Array.isArray(a.ballar) ? a.ballar : [];
    const pcts = rows.map(r => Number(r[r.length - 1])).filter(x => isFinite(x));
    const avg = pcts.length ? r2(pcts.reduce((s, x) => s + x, 0) / pcts.length) : null;
    return { f, sinf: a.sinf || '', fan: a.fan || '', test: a.test || '', chorak: a.chorak || '', date: a.sana_kiritilgan || '', stamp: stampOf(f), n: rows.length, avg };
  };
  const pctCls = v => v === null ? '' : v < 50 ? 'lo' : v < 75 ? 'mid' : 'hi';
  const updSel = () => {
    const n = [...checks.values()].filter(c => c.checked).length;
    selCount.textContent = n ? `Tanlandi: ${n} ta` : 'Hech narsa tanlanmagan';
    bar.classList.toggle('on', n > 0);
    btnEdit.disabled = n !== 1;
    const boxes = [...checks.values()].filter(c => c.closest('.arc-card').style.display !== 'none');
    selBtn.textContent = boxes.length && boxes.every(c => c.checked) ? 'Tanlovni bekor qilish' : 'Hammasini tanlash';
  };

  let metas = [];
  const draw = () => {
    const q = searchInp.value.trim().toLocaleLowerCase();
    const keep = new Set([...checks.entries()].filter(([, c]) => c.checked).map(([f]) => f));
    listEl.replaceChildren(); checks.clear();
    let arr = metas.filter(m => (!q || [m.sinf, m.fan, m.test, m.chorak, m.date].join(' ').toLocaleLowerCase().includes(q)) && FKEYS.every(([k]) => !fSel[k].value || m[k] === fSel[k].value));
    fClear.hidden = !FKEYS.some(([k]) => fSel[k].value);
    const s = sortSel.value;
    arr.sort((a, b) => s === 'old' ? a.stamp.localeCompare(b.stamp) : s === 'sinf' ? (cmpSinf(a.sinf, b.sinf) || b.stamp.localeCompare(a.stamp)) : s === 'fan' ? (a.fan.localeCompare(b.fan, 'uz') || b.stamp.localeCompare(a.stamp)) : b.stamp.localeCompare(a.stamp));
    if (!metas.length) listEl.append(h('div', { class: 'arc-empty' }, h('div', { class: 'ic', text: '📦' }), h('b', { text: 'Hozircha arxiv bo‘sh' }), h('span', { text: 'Ball kiritish ekranida “📦 Arxivga olish” tugmasini bosing — natijalar shu yerda saqlanadi.' })));
    else if (!arr.length) listEl.append(h('div', { class: 'arc-empty' }, h('div', { class: 'ic', text: '🔍' }), h('b', { text: 'Hech narsa topilmadi' })));
    arr.forEach((m, i) => {
      const cb = h('input', { type: 'checkbox', id: 'arc-' + i });
      cb.checked = keep.has(m.f);
      checks.set(m.f, cb);
      cb.addEventListener('change', updSel);
      listEl.append(h('label', { class: 'arc-card', for: 'arc-' + i },
        cb,
        h('div', { class: 'arc-badge', text: m.sinf || '—' }),
        h('div', { class: 'arc-body' },
          h('div', { class: 'arc-title', text: m.fan || m.f }),
          h('div', { class: 'arc-chips' },
            m.test ? h('span', { class: 'chip t', text: m.test }) : null,
            m.chorak ? h('span', { class: 'chip', text: m.chorak }) : null,
            (m.date || m.stamp) ? h('span', { class: 'chip', text: '📅 ' + (m.date || m.stamp.slice(0, 10)) }) : null),
          h('div', { class: 'arc-meta' }, h('span', { text: `👥 ${m.n} ta o‘quvchi` }), m.avg === null ? null : h('span', { class: 'pc ' + pctCls(m.avg), text: `o‘rtacha ${m.avg}%` })))));
    });
    infoEl.textContent = metas.length ? `Jami ${metas.length} ta arxiv` + (arr.length !== metas.length ? ` · ko‘rsatilmoqda: ${arr.length}` : '') : '';
    updSel();
  };
  const render = () => { metas = listArchives().map(meta); fillFilters(); draw(); };
  const selected = () => [...checks.entries()].filter(([, cb]) => cb.checked).map(([f]) => f);

  selBtn.addEventListener('click', () => {
    const boxes = [...checks.values()];
    const all = boxes.length && boxes.every(c => c.checked);
    boxes.forEach(c => { c.checked = !all; });
    updSel();
  });
  searchInp.addEventListener('input', draw);
  sortSel.addEventListener('change', draw);
  FKEYS.forEach(([k]) => fSel[k].addEventListener('change', draw));
  fClear.addEventListener('click', () => { FKEYS.forEach(([k]) => { fSel[k].value = ''; }); draw(); });

  btnDel.addEventListener('click', async () => {
    const files = selected();
    if (!files.length) { await Dlg.warn('Tanlanmadi', 'Hech qanday arxiv tanlanmadi!'); return; }
    if (!await Dlg.confirm('Tasdiqlash', `${files.length} ta tanlangan arxiv o‘chirilsinmi?\n\nBu amalni qaytarib bo‘lmaydi.`)) return;
    files.forEach(deleteArchive);
    render();
    await Dlg.info('O‘chirildi', 'Tanlangan arxivlar o‘chirildi ✅');
  });
  btnPdf.addEventListener('click', async () => {
    const files = selected();
    if (!files.length) { await Dlg.warn('Tanlanmadi', 'Hech qanday arxiv tanlanmadi!'); return; }
    await archivesToPdf(files);
  });
  btnEdit.addEventListener('click', async () => {
    const files = selected();
    if (files.length !== 1) { await Dlg.warn('Tanlov xato', 'Tahrirlash uchun faqat 1 ta arxivni tanlang!'); return; }
    const archive = readArchive(files[0]);
    if (!archive) { await Dlg.error('Xato', 'Arxiv fayli o‘qilmadi.'); return; }
    show(buildEdit(archive, files[0]));
  });

  el.append(
    topbar('📦 Ballar arxivi', 'Saqlangan natijalar'),
    h('div', { class: 'content arc-content' },
      h('div', { class: 'arc-tools' }, searchInp, sortSel),
      filtersBox,
      h('div', { class: 'arc-head' }, infoEl, selBtn),
      listEl),
    bar);
  render();
  push(el);
}

/* archive_pdf.archives_to_one_pdf */
async function archivesToPdf(files) {
  if (!files.length) { await Dlg.warn('Tanlanmadi', 'Hech qanday arxiv tanlanmadi!'); return; }
  const results = [], errors = [];
  await withBusy(async () => {
    for (const name of files) {
      try {
        const archive = readArchive(name);
        const data = archive && archive.ballar || [];
        if (!data.length) continue;
        const maxScores = (archive.max_scores || []).map(Number);
        const bytes = await apiPdf({ kind: 'scores', sid: subjectIdOf(archive.fan || ''), subject: archive.fan || '', data, maxScores,
          testType: archive.test || '', school: archive.maktab || '', teacher: archive.oqituvchi || '', sinf: archive.sinf || '',
          chorak: archive.chorak || '', examDate: archive.sana_kiritilgan || '',
          qtypes: (/^CHSB/.test(archive.test || '') && !MANUAL_CHSB_SUBJECTS.includes(archive.fan || '')) ? (Array.isArray(archive.qtypes) && archive.qtypes.length === maxScores.length ? archive.qtypes : autoQTypes(maxScores)) : undefined });
        results.push({ bytes, filename: name.replace(/\.json$/i, '') + '.pdf' });
      } catch (e) { console.error(e); errors.push(`${archive_label(name)}: ${e.message}`); if (/internet|Sessiya/i.test(e.message)) break; }
    }
  }, 'PDF serverda tayyorlanmoqda…');
  if (errors.length) await Dlg.error('Ba‘zi PDF yaratilmadi', errors.slice(0, 4).join('\n\n'));
  if (!results.length) { if (!errors.length) await Dlg.warn('Tayyor', '0 ta arxiv PDF ko‘rinishida chiqarildi'); return; }
  await savePdfFiles(results, `${results.length} ta arxiv PDF ko‘rinishida chiqarildi ✅`);
}
function archive_label(name) { return String(name).replace(/_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/, ''); }

/* =====================================================================
   ARXIVNI TAHRIRLASH (edit_window.py)
   ===================================================================== */
function buildEdit(archive, filename) {
  const maxScores = (archive.max_scores || []).map(Number);
  const nq = maxScores.length;
  const totalMax = r2(maxScores.reduce((a, b) => a + b, 0));
  const rows = [];
  const el = h('div', { class: 'screen' });
  const dateInp = dateField('edit-date', archive.sana_kiritilgan || '');
  const bar = topbar(`Sinf: ${archive.sinf}  |  Fan: ${archive.fan}`, `Nazorat: ${archive.test}  |  Chorak: ${archive.chorak}`);
  bar.append(h('div', { class: 'datebar' }, h('b', { text: 'Sana:' }), dateInp));

  const parse = s => { const v = pyFloat(s); return isNaN(v) ? 0 : v; };
  const tbody = h('tbody');
  const headCells = [h('th', { class: 'stick', text: '№  O‘quvchi' })];
  maxScores.forEach((_, i) => headCells.push(h('th', { text: String(i + 1) })));
  headCells.push(h('th', { text: 'Jami' }), h('th', { text: '%' }), h('th', { text: '' }));
  const maxCells = [h('th', { class: 'stick', text: 'Ball' })];
  maxScores.forEach(m => maxCells.push(h('th', { text: fmt(m) })));
  maxCells.push(h('th', { text: '' }), h('th', { text: '' }), h('th', { text: '' }));
  const table = h('table', { class: 'sheet' },
    h('thead', {}, h('tr', {}, headCells), h('tr', { class: 'maxrow' }, maxCells)), tbody);

  const update = row => {
    let total = 0;
    row.cells.forEach(e => { total += parse(e.value); });
    total = r2(total);
    const pct = totalMax ? r2(total / totalMax * 100) : 0;
    row.totalEl.textContent = num2(total);
    row.pctEl.textContent = `${num2(pct)} %`;
    row.cells.forEach(e => e.classList.toggle('pos', parse(e.value) > 0));
  };
  const focusCell = (r, c) => {
    const row = rows[r];
    if (!row || c < 0 || c >= row.cells.length) return;
    row.cells[c].focus();
    try { row.cells[c].select(); } catch (e) { /* ignore */ }
  };
  const capAndRecalc = (row, c) => {
    const e = row.cells[c];
    const s = e.value.trim();
    if (s !== '') {
      let v = pyFloat(s);
      if (isNaN(v)) e.value = '';
      else { v = Math.max(0, Math.min(v, maxScores[c])); e.value = num2(v); }
    }
    update(row);
  };
  const renumber = () => rows.forEach((row, i) => { row.numEl.textContent = String(i + 1); });

  const addRow = (name, scores) => {
    const row = { cells: [] };
    row.numEl = h('span', { class: 'num', text: String(rows.length + 1) });
    row.nameEl = h('input', { class: 'name', type: 'text', value: name || '', autocomplete: 'off', 'aria-label': 'O‘quvchi F.I.Sh' });
    const tr = h('tr', {}, h('td', { class: 'stick' }, row.numEl, row.nameEl));
    row.tr = tr;
    for (let c = 0; c < nq; c++) {
      let val = pyFloat(scores && scores[c]);
      if (isNaN(val)) val = 0;
      val = Math.max(0, Math.min(val, maxScores[c]));
      const e = h('input', { class: 'sc', type: 'text', inputmode: 'decimal', enterkeyhint: 'next', autocomplete: 'off', value: num2(val), 'aria-label': `${c + 1}-savol` });
      e.addEventListener('input', () => update(row));
      e.addEventListener('blur', () => capAndRecalc(row, c));
      e.addEventListener('focus', () => { try { e.select(); } catch (x) { /* ignore */ } });
      e.addEventListener('keydown', ev => {
        const r = rows.indexOf(row), k = ev.key;
        if (k === 'Enter' || k === 'ArrowRight') { ev.preventDefault(); focusCell(r, c + 1); }
        else if (k === 'ArrowLeft') { ev.preventDefault(); focusCell(r, c - 1); }
        else if (k === 'ArrowDown') { ev.preventDefault(); focusCell(r + 1, c); }
        else if (k === 'ArrowUp') { ev.preventDefault(); focusCell(r - 1, c); }
      });
      row.cells.push(e);
      tr.append(h('td', {}, e));
    }
    row.totalEl = h('td', { class: 'tot' });
    row.pctEl = h('td');
    const act = h('td', { class: 'act' },
      h('button', { class: 'c', text: '🧹', 'aria-label': 'Tozalash', onclick: () => { row.cells.forEach(e => { e.value = ''; }); update(row); } }),
      h('button', { class: 'f', text: '⚡', 'aria-label': 'Maksimal ball', onclick: () => { row.cells.forEach((e, i) => { e.value = fmt(maxScores[i]); }); update(row); } }),
      h('button', { class: 'd', text: '🗑', 'aria-label': 'O‘chirish', onclick: () => { const i = rows.indexOf(row); if (i >= 0) { rows.splice(i, 1); tr.remove(); renumber(); } } }));
    tr.append(row.totalEl, row.pctEl, act);
    tbody.append(tr);
    rows.push(row);
    update(row);
    return row;
  };

  (archive.ballar || []).forEach(r => addRow(r[1], r.slice(2, 2 + nq)));

  const save = async () => {
    const newData = [];
    rows.forEach((row, idx) => {
      const scores = row.cells.map((e, i) => { const v = pyFloat(e.value); return isNaN(v) ? 0 : Math.max(0, Math.min(v, maxScores[i])); });
      const total = r2(scores.reduce((a, b) => a + b, 0));
      const pct = totalMax ? r2(total / totalMax * 100) : 0;
      newData.push([idx + 1, row.nameEl.value].concat(scores, [total, pct]));
    });
    archive.ballar = newData;
    archive.sana_kiritilgan = dateInp.value;
    if (!writeArchive(filename, archive)) { await Dlg.error('Xato', 'Saqlab bo‘lmadi (brauzer xotirasi to‘la yoki yopiq).'); return; }
    await Dlg.info('Tayyor', 'O‘zgarishlar saqlandi ✅');
  };

  const actions = h('div', { class: 'actionbar' },
    h('button', { class: 'btn save', text: '💾 Saqlash', onclick: save }),
    h('button', { class: 'btn add', text: '➕ Yangi o‘quvchi', onclick: () => { const r = addRow('', []); r.nameEl.focus(); } }),
    h('button', { class: 'btn muted', text: '⬅ Orqaga', onclick: back }));
  el.append(bar, h('div', { class: 'content wide' }, h('div', { class: 'tablewrap' }, table)), actions);
  return el;
}

/* =====================================================================
   O'QUVCHILAR BAZASI
   ===================================================================== */
function openStudentManager() {
  const el = h('div', { class: 'screen' });
  const cNum = selectEl('sm-num', Array.from({ length: 11 }, (_, i) => String(i + 1)), S.classNum);
  const cLet = selectEl('sm-let', LETTERS, S.classLetter);
  const countEl = h('span', { class: 'count', text: '0 ta o‘quvchi' });
  const nameInp = h('input', { id: 'sm-name', class: 'inp', type: 'text', placeholder: 'O‘quvchi F.I.Sh', autocomplete: 'off', enterkeyhint: 'done' });
  const searchInp = h('input', { id: 'sm-search', class: 'inp', type: 'search', placeholder: '🔍 Ro‘yxatdan qidirish…', autocomplete: 'off' });
  const listEl = h('div', { class: 'list sm-list' });
  const chipsEl = h('div', { class: 'sm-chips' });
  const totalEl = h('div', { class: 'sm-total' });
  const sinf = () => `${cNum.value}-${cLet.value}`;
  const PART = /^(o['‘’ʻʼ`´]?g['‘’ʻʼ`´]?li|qizi|ugli|ogli|o['‘’ʻʼ`´]g['‘’ʻʼ`´]li)$/i;
  const tidy = raw => {
    let s = String(raw || '').replace(/^\s*\d+\s*[.)\-–]\s+/, '').replace(/\s+/g, ' ').trim();
    if (s && (s === s.toLowerCase() || s === s.toUpperCase()))
      s = s.split(' ').map(w => (!w || PART.test(w)) ? w.toLowerCase() : w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase()).join(' ');
    return s;
  };
  const key = s => s.toLocaleLowerCase().replace(/['‘’ʻʼ`´]/g, '');
  const has = (arr, nm, skip) => arr.some((x, i) => i !== skip && key(x) === key(nm));
  const done = (data) => { saveStudentsData(data); loadList(); };

  const renderChips = () => {
    const data = loadStudentsData();
    const all = allSinfValues(data).filter(k => Array.isArray(data[k]) || Object.keys(data).some(z => normalizeSinfName(z) === k));
    chipsEl.replaceChildren();
    let total = 0;
    all.forEach(k => {
      const n = studentsCountBySinf(data, k);
      total += n;
      const m = /^(\d+)-(.+)$/.exec(k);
      chipsEl.append(h('button', {
        class: 'sm-chip' + (k === sinf() ? ' on' : ''), type: 'button',
        text: `${k} · ${n}`,
        onclick: () => { if (m && [...cNum.options].some(o => o.value === m[1]) && [...cLet.options].some(o => o.value === m[2])) { cNum.value = m[1]; cLet.value = m[2]; searchInp.value = ''; loadList(); } },
      }));
    });
    totalEl.textContent = all.length ? `Jami: ${all.length} ta sinf, ${total} ta o‘quvchi` : '';
  };

  function loadList() {
    listEl.replaceChildren();
    const names = loadStudentsData()[sinf()] || [];
    const q = key(searchInp.value.trim());
    let shown = 0;
    names.forEach((nm, i) => {
      if (q && !key(nm).includes(q)) return;
      shown++;
      listEl.append(h('div', { class: 'item sm-item' },
        h('span', { class: 'sm-no', text: String(i + 1) }),
        h('span', { class: 'sm-nm', text: nm }),
        h('button', { class: 'sm-ib', type: 'button', text: '✏️', 'aria-label': 'Tahrirlash', onclick: () => editOne(i) }),
        h('button', { class: 'sm-ib', type: 'button', text: '➡️', 'aria-label': 'Boshqa sinfga ko‘chirish', onclick: () => moveOne(i) }),
        h('button', { class: 'sm-ib del', type: 'button', text: '🗑', 'aria-label': 'O‘chirish', onclick: () => delOne(i) })));
    });
    if (!names.length) listEl.append(h('div', { class: 'empty', text: 'Bu sinfda o‘quvchilar yo‘q' }));
    else if (!shown) listEl.append(h('div', { class: 'empty', text: 'Hech narsa topilmadi' }));
    countEl.textContent = `${names.length} ta o‘quvchi`;
    renderChips();
  }

  const addOne = async () => {
    const name = tidy(nameInp.value);
    if (!name) { await Dlg.warn('Xato', 'O‘quvchi F.I.Sh ni kiriting!'); return; }
    const data = loadStudentsData(), s = sinf();
    data[s] = data[s] || [];
    if (has(data[s], name)) { await Dlg.warn('Takror', 'Bu o‘quvchi ushbu sinfda allaqachon bor!'); return; }
    data[s].push(name);
    nameInp.value = '';
    done(data);
    nameInp.focus();
  };
  nameInp.addEventListener('keydown', e => { if (e.key === 'Enter') addOne(); });
  searchInp.addEventListener('input', loadList);

  const editOne = i => Dlg.custom((box, close) => {
    const data = loadStudentsData(), s = sinf(), cur = (data[s] || [])[i];
    if (cur === undefined) { close(false); return; }
    const inp = h('input', { class: 'inp', type: 'text', value: cur, 'data-autofocus': true });
    const go = async () => {
      const nm = tidy(inp.value);
      if (!nm) { await Dlg.warn('Xato', 'F.I.Sh bo‘sh bo‘lmasin!'); return; }
      if (has(data[s], nm, i)) { await Dlg.warn('Takror', 'Bunday o‘quvchi allaqachon bor!'); return; }
      data[s][i] = nm; close(true); done(data);
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    box.append(h('h3', { text: 'Tahrirlash' }), inp,
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn muted', text: 'Bekor qilish', onclick: () => close(false) }),
        h('button', { class: 'btn green', text: '💾 Saqlash', onclick: go })));
  });

  const moveOne = i => Dlg.custom((box, close) => {
    const data = loadStudentsData(), s = sinf(), nm = (data[s] || [])[i];
    if (nm === undefined) { close(false); return; }
    const n2 = selectEl('mv-num', Array.from({ length: 11 }, (_, k) => String(k + 1)), cNum.value);
    const l2 = selectEl('mv-let', LETTERS, cLet.value);
    const go = async () => {
      const t = `${n2.value}-${l2.value}`;
      if (t === s) { await Dlg.warn('Bir xil sinf', 'Boshqa sinfni tanlang.'); return; }
      data[t] = data[t] || [];
      if (has(data[t], nm)) { await Dlg.warn('Takror', `${t} sinfida bu o‘quvchi bor.`); return; }
      data[t].push(nm); data[s].splice(i, 1); close(true); done(data);
    };
    box.append(h('h3', { text: 'Boshqa sinfga ko‘chirish' }), h('p', { class: 'hint', text: nm }),
      h('div', { class: 'pair3' }, n2, l2),
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn muted', text: 'Bekor qilish', onclick: () => close(false) }),
        h('button', { class: 'btn green', text: '➡️ Ko‘chirish', onclick: go })));
  });

  const delOne = async i => {
    const data = loadStudentsData(), s = sinf();
    if (!data[s] || i >= data[s].length) return;
    if (!await Dlg.confirm('Tasdiqlash', `“${data[s][i]}” o‘chirilsinmi?`)) return;
    data[s].splice(i, 1);
    done(data);
  };

  const sortAz = async () => {
    const data = loadStudentsData(), s = sinf();
    if (!data[s] || data[s].length < 2) return;
    data[s].sort((a, b) => a.localeCompare(b, 'uz'));
    done(data);
  };
  const copyAll = async () => {
    const names = loadStudentsData()[sinf()] || [];
    if (!names.length) { await Dlg.warn('Bo‘sh', 'Nusxa olish uchun o‘quvchi yo‘q.'); return; }
    const txt = names.map((n, i) => `${i + 1}. ${n}`).join('\n');
    try { await navigator.clipboard.writeText(txt); await Dlg.info('Nusxalandi', `${sinf()} sinfi: ${names.length} ta o‘quvchi nusxalandi ✅`); }
    catch (e) { await Dlg.custom((box, close) => { const ta = h('textarea', { readonly: true }); ta.value = txt; box.append(h('h3', { text: sinf() + ' sinf ro‘yxati' }), ta, h('div', { class: 'modal-actions' }, h('button', { class: 'btn green', text: 'Yopish', onclick: () => close(true) }))); setTimeout(() => ta.select(), 50); }); }
  };
  const clearAll = async () => {
    const data = loadStudentsData(), s = sinf();
    const n = (data[s] || []).length;
    if (!n) { await Dlg.warn('Bo‘sh', 'Bu sinfda o‘quvchi yo‘q.'); return; }
    if (!await Dlg.confirm('Diqqat!', `${s} sinfidagi barcha ${n} ta o‘quvchi o‘chirilsinmi?\n\nBu amalni qaytarib bo‘lmaydi.`)) return;
    delete data[s];
    done(data);
  };

  /* eMaktab .xls — sinf fayl ichidan ("Sinf: 9-B ...") yoki fayl nomidan avtomatik aniqlanadi; bir nechta fayl birdan yuklanadi */
  const CYR = { 'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E', 'а': 'A', 'б': 'B', 'в': 'V', 'г': 'G', 'д': 'D', 'е': 'E' };
  const detectSinf = (sheet, fname) => {
    const rx = /(\d{1,2})\s*[-–—]?\s*([A-Za-zА-Яа-я])(?![A-Za-zА-Яа-я])/;
    for (let r = 0; r < Math.min(sheet.nrows, 8); r++) {
      const t = String(sheet.cell(r, 0));
      const m = /Sinf\s*:?\s*(.+)/i.exec(t);
      if (m) { const k = rx.exec(m[1]); if (k) return `${parseInt(k[1], 10)}-${CYR[k[2]] || k[2].toUpperCase()}`; }
    }
    const k = rx.exec(String(fname || '').replace(/\.[^.]+$/, ''));
    return k ? `${parseInt(k[1], 10)}-${CYR[k[2]] || k[2].toUpperCase()}` : '';
  };
  const fileInp = h('input', { type: 'file', multiple: true, hidden: true });   // accept ataylab yo'q: telefonda fayl ko'rinmay qolmasin
  fileInp.addEventListener('change', async () => {
    const files = [...(fileInp.files || [])];
    fileInp.value = '';
    if (!files.length) return;
    const found = [], bad = [];
    for (const f of files) {
      try {
        const sheet = readXls(await f.arrayBuffer());
        const students = [];
        for (let r = 10; r < sheet.nrows; r++) {
          const fio = String(sheet.cell(r, 1)).trim();
          if (!fio) continue;
          if (fio.toLowerCase() === 'jami') break;
          students.push(fio);
        }
        if (!students.length) { bad.push(`${f.name}: o‘quvchilar topilmadi`); continue; }
        let s = detectSinf(sheet, f.name), auto = true;
        if (!s) { s = sinf(); auto = false; }
        found.push({ s, students, auto, name: f.name });
      } catch (e) { console.error(e); bad.push(`${f.name}: ${e.message}`); }
    }
    if (!found.length) { await Dlg.error('Yuklanmadi', bad.join('\n')); return; }
    const data = loadStudentsData();
    const lines = found.map(x => `• ${x.s} — ${x.students.length} ta o‘quvchi` + ((data[x.s] || []).length ? ` (eski ${data[x.s].length} ta almashtiriladi)` : '') + (x.auto ? '' : ' (sinf aniqlanmadi, tanlangan sinfga)'));
    if (!await Dlg.confirm('Yuklash', 'Fayllardan quyidagilar topildi:\n\n' + lines.join('\n') + (bad.length ? '\n\nO‘tkazib yuborildi:\n' + bad.join('\n') : '') + '\n\nDavom etamizmi?', 'Yuklash', 'Bekor qilish')) return;
    found.forEach(x => { data[x.s] = x.students; });
    const last = found[found.length - 1].s, m = /^(\d+)-(.+)$/.exec(last);
    if (m && [...cNum.options].some(o => o.value === m[1]) && [...cLet.options].some(o => o.value === m[2])) { cNum.value = m[1]; cLet.value = m[2]; searchInp.value = ''; }
    done(data);
    await Dlg.info('Tayyor', found.map(x => `${x.s}: ${x.students.length} ta`).join('\n') + '\n\nyuklandi ✅');
  });

  cNum.addEventListener('change', () => { searchInp.value = ''; loadList(); });
  cLet.addEventListener('change', () => { searchInp.value = ''; loadList(); });
  el.append(
    topbar('👨‍🎓 O‘quvchilar bazasi', 'O‘quvchilarni kiritish, tahrirlash va saqlash'),
    h('div', { class: 'content' },
      chipsEl,
      h('div', { class: 'card stack' },
        h('div', { class: 'field' }, h('label', { text: 'Sinf' }), h('div', { class: 'pair3' }, cNum, cLet, countEl)),
        h('div', { class: 'field' }, h('label', { for: 'sm-name', text: 'Yangi o‘quvchi F.I.Sh:' }),
          h('div', { class: 'sm-addrow' }, nameInp, h('button', { class: 'btn green sm-addbtn', type: 'button', text: '➕', 'aria-label': 'Qo‘shish', onclick: addOne })))),
      h('div', { class: 'sm-tools' },
        h('button', { class: 'sm-tb em', type: 'button', text: '📥 eMaktabdan yuklash', onclick: () => fileInp.click() }),
        h('button', { class: 'sm-tb az', type: 'button', text: '🔤 A–Z', onclick: sortAz }),
        h('button', { class: 'sm-tb dg', type: 'button', text: '🧹 Tozalash', onclick: clearAll })),
      searchInp, listEl, totalEl, fileInp));
  push(el);
  loadList();
}

/* =====================================================================
   O'QITUVCHILAR BAZASI (YUKLASH VA ALMASHISH)
   ===================================================================== */
function openTeacherManager(onSelect) {
  const el = h('div', { class: 'screen' });
  const countEl = h('span', { class: 'count', text: '0 ta o‘qituvchi' });
  const nameInp = h('input', { id: 'tm-name', class: 'inp', type: 'text', placeholder: 'O‘qituvchi F.I.Sh', autocomplete: 'off', enterkeyhint: 'done' });
  const searchInp = h('input', { id: 'tm-search', class: 'inp', type: 'search', placeholder: '🔍 Ro‘yxatdan qidirish…', autocomplete: 'off' });
  const listEl = h('div', { class: 'list sm-list' });
  const totalEl = h('div', { class: 'sm-total' });

  const PART = /^(o['‘’ʻʼ`´]?g['‘’ʻʼ`´]?li|qizi|ugli|ogli|o['‘’ʻʼ`´]g['‘’ʻʼ`´]li)$/i;
  const tidy = raw => {
    let s = String(raw || '').replace(/^\s*\d+\s*[.)\-–]\s+/, '').replace(/\s+/g, ' ').trim();
    if (s && (s === s.toLowerCase() || s === s.toUpperCase()))
      s = s.split(' ').map(w => (!w || PART.test(w)) ? w.toLowerCase() : w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase()).join(' ');
    return s;
  };
  const key = s => String(s || '').toLocaleLowerCase().replace(/['‘’ʻʼ`´]/g, '');
  const has = (arr, nm, skip) => (arr || []).some((x, i) => i !== skip && key(x) === key(nm));
  const done = (data) => {
    saveTeachersData(data);
    loadList();
  };

  function loadList() {
    listEl.replaceChildren();
    const list = loadTeachersData();
    const q = key(searchInp.value.trim());
    let shown = 0;
    list.forEach((nm, i) => {
      if (q && !key(nm).includes(q)) return;
      shown++;
      const isCur = key(S.teacher) === key(nm);
      const row = h('div', { class: 'item sm-item' + (isCur ? ' on' : '') },
        h('span', { class: 'sm-no', text: String(i + 1) }),
        h('span', { class: 'sm-nm', text: nm }),
        isCur ? h('span', { class: 'chip approved', text: '✔ Hozirgi tanlangan' }) : null,
        h('button', { class: 'btn sm green', type: 'button', text: '✔ Tanlash', title: 'Asosiy sahifada ushbu o‘qituvchini faollashtirish', onclick: () => {
          S.teacher = nm;
          saveUserSettings(S.school, S.teacher);
          const fT = document.getElementById('f-teacher'); if (fT) fT.value = nm;
          const sT = document.getElementById('f-teacher-select'); if (sT) sT.value = nm;
          if (onSelect) onSelect(nm);
          Dlg.info('Tanlandi', `«${nm}» tanlandi ✅`).then(() => back());
        }}),
        h('button', { class: 'sm-ib', type: 'button', text: '✏️', 'aria-label': 'Tahrirlash', onclick: () => editOne(i) }),
        h('button', { class: 'sm-ib del', type: 'button', text: '🗑', 'aria-label': 'O‘chirish', onclick: () => delOne(i) }));
      listEl.append(row);
    });
    if (!list.length) listEl.append(h('div', { class: 'empty', text: 'O‘qituvchilar ro‘yxati bo‘sh. Qo‘lda qo‘shing yoki fayldan yuklang.' }));
    else if (!shown) listEl.append(h('div', { class: 'empty', text: 'Hech narsa topilmadi' }));
    countEl.textContent = `${list.length} ta o‘qituvchi`;
    totalEl.textContent = `Jami: ${list.length} ta o‘qituvchi`;
  }

  const addOne = async () => {
    const name = tidy(nameInp.value);
    if (!name) { await Dlg.warn('Xato', 'O‘qituvchi F.I.Sh ni kiriting!'); return; }
    if (containsCyrillic(name)) { await Dlg.error('Xato', 'O‘qituvchi F.I.Sh lotin alifbosida yozilishi kerak!'); return; }
    const data = loadTeachersData();
    if (has(data, name)) { await Dlg.warn('Takror', 'Bu o‘qituvchi allaqachon ro‘yxatda bor!'); return; }
    data.push(name);
    nameInp.value = '';
    done(data);
    nameInp.focus();
  };
  nameInp.addEventListener('keydown', e => { if (e.key === 'Enter') addOne(); });
  searchInp.addEventListener('input', loadList);

  const editOne = i => Dlg.custom((box, close) => {
    const data = loadTeachersData(), cur = data[i];
    if (cur === undefined) { close(false); return; }
    const inp = h('input', { class: 'inp', type: 'text', value: cur, 'data-autofocus': true });
    const go = async () => {
      const nm = tidy(inp.value);
      if (!nm) { await Dlg.warn('Xato', 'F.I.Sh bo‘sh bo‘lmasin!'); return; }
      if (containsCyrillic(nm)) { await Dlg.error('Xato', 'F.I.Sh lotin alifbosida bo‘lishi kerak!'); return; }
      if (has(data, nm, i)) { await Dlg.warn('Takror', 'Bunday o‘qituvchi allaqachon bor!'); return; }
      data[i] = nm;
      if (key(S.teacher) === key(cur)) {
        S.teacher = nm;
        saveUserSettings(S.school, S.teacher);
        const fT = document.getElementById('f-teacher'); if (fT) fT.value = nm;
      }
      close(true); done(data);
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    box.append(h('h3', { text: 'O‘qituvchini tahrirlash' }), inp,
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn muted', text: 'Bekor qilish', onclick: () => close(false) }),
        h('button', { class: 'btn green', text: '💾 Saqlash', onclick: go })));
  });

  const delOne = async i => {
    const data = loadTeachersData();
    if (i >= data.length) return;
    if (!await Dlg.confirm('Tasdiqlash', `«${data[i]}» o‘chirilsinmi?`)) return;
    data.splice(i, 1);
    done(data);
  };

  const sortAz = async () => {
    const data = loadTeachersData();
    if (data.length < 2) return;
    data.sort((a, b) => a.localeCompare(b, 'uz'));
    done(data);
  };

  const clearAll = async () => {
    const data = loadTeachersData();
    if (!data.length) { await Dlg.warn('Bo‘sh', 'Ro‘yxatda o‘qituvchi yo‘q.'); return; }
    if (!await Dlg.confirm('Diqqat!', `Barcha ${data.length} ta o‘qituvchi ro‘yxatdan o‘chirilsinmi?\n\nBu amalni qaytarib bo‘lmaydi.`)) return;
    done([]);
  };

  const pasteText = () => Dlg.custom((box, close) => {
    const ta = h('textarea', { class: 'inp', rows: 8, placeholder: 'Har bir qatorga bitta o‘qituvchi F.I.Sh ni yozing yoki nusxalangan ro‘yxatni joylang (Ctrl+V)...' });
    ta.style.width = '100%';
    const go = async () => {
      const lines = ta.value.split(/\r?\n/).map(tidy).filter(s => s && s.length >= 4);
      if (!lines.length) { await Dlg.warn('Bo‘sh', 'Hech qanday o‘qituvchi kiritilmadi.'); return; }
      const data = loadTeachersData();
      let added = 0;
      lines.forEach(name => {
        if (!has(data, name) && !containsCyrillic(name)) { data.push(name); added++; }
      });
      close(true);
      done(data);
      await Dlg.info('Qo‘shildi', `${added} ta yangi o‘qituvchi ro‘yxatga qo‘shildi ✅`);
    };
    box.append(
      h('h3', { text: '📝 Matndan o‘qituvchilar qo‘shish' }),
      h('p', { class: 'hint', text: 'Word, Excel yoki Telegramdan nusxalangan ro‘yxatni joylang:' }),
      ta,
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn muted', text: 'Bekor qilish', onclick: () => close(false) }),
        h('button', { class: 'btn green', text: '📥 Qo‘shish', onclick: go }))
    );
    setTimeout(() => ta.focus(), 50);
  });

  const fileInp = h('input', { type: 'file', accept: '.xls,.xlsx,.csv,.txt', hidden: true });
  fileInp.addEventListener('change', async () => {
    const file = (fileInp.files || [])[0];
    fileInp.value = '';
    if (!file) return;
    try {
      const names = [];
      const fname = file.name.toLowerCase();
      if (fname.endsWith('.xls')) {
        const sheet = readXls(await file.arrayBuffer());
        for (let r = 0; r < sheet.nrows; r++) {
          for (let c = 0; c < 10; c++) {
            const val = tidy(sheet.cell(r, c));
            if (val && val.split(' ').length >= 2 && val.length >= 6 && !/^(jami|sinf|maktab|baho|ball|tartib|nomer)/i.test(val)) {
              names.push(val);
              break;
            }
          }
        }
      } else {
        const text = await file.text();
        const lines = text.split(/\r?\n/);
        for (const line of lines) {
          const parts = line.split(/[;,\t]/);
          for (const p of parts) {
            const val = tidy(p);
            if (val && val.split(' ').length >= 2 && val.length >= 6 && !/^(jami|sinf|maktab|baho|ball|tartib|nomer)/i.test(val)) {
              names.push(val);
              break;
            }
          }
        }
      }
      if (!names.length) { await Dlg.warn('Topilmadi', 'Fayldan o‘qituvchi ism-shariflari topilmadi.'); return; }
      const data = loadTeachersData();
      let added = 0;
      names.forEach(n => {
        if (!has(data, n) && !containsCyrillic(n)) { data.push(n); added++; }
      });
      done(data);
      await Dlg.info('Yuklandi', `Fayldan ${added} ta yangi o‘qituvchi ro‘yxatga qo‘shildi ✅`);
    } catch (e) {
      console.error(e);
      await Dlg.error('Xatolik', 'Faylni o‘qishda xatolik: ' + e.message);
    }
  });

  el.append(
    topbar('👨‍🏫 O‘qituvchilar bazasi', 'O‘qituvchilar ro‘yxati, yuklash va almashish'),
    h('div', { class: 'content' },
      h('div', { class: 'card stack' },
        h('div', { class: 'field' },
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center' },
            h('label', { for: 'tm-name', text: 'Yangi o‘qituvchi F.I.Sh:' }),
            countEl
          ),
          h('div', { class: 'sm-addrow' }, nameInp, h('button', { class: 'btn green sm-addbtn', type: 'button', text: '➕', 'aria-label': 'Qo‘shish', onclick: addOne })))),
      h('div', { class: 'sm-tools' },
        h('button', { class: 'sm-tb em', type: 'button', text: '📥 Fayldan yuklash', onclick: () => fileInp.click() }),
        h('button', { class: 'sm-tb az', type: 'button', text: '📝 Matndan qo‘shish', onclick: pasteText }),
        h('button', { class: 'sm-tb', type: 'button', text: '🔤 A–Z', onclick: sortAz }),
        h('button', { class: 'sm-tb dg', type: 'button', text: '🧹 Tozalash', onclick: clearAll })),
      searchInp, listEl, totalEl, fileInp));
  push(el);
  loadList();
}

/* =====================================================================
   SINFLAR KESIMIDA HISOBOT (zavuch_report.py)
   ===================================================================== */
function loadZavuchMemory() { return Store.get('bsb.zavuch', {}); }
function saveZavuchMemory(d) { Store.set('bsb.zavuch', d); }
function studentsCountBySinf(data, sinf) {
  sinf = normalizeSinfName(sinf);
  if (!sinf) return 0;
  for (const [k, v] of Object.entries(data)) if (normalizeSinfName(k) === sinf && Array.isArray(v)) return v.length;
  return 0;
}
function allSinfValues(data) {
  const set = new Set();
  Object.keys(data).forEach(k => {
    const nk = normalizeSinfName(k);
    if (nk && !['CLASSES', 'SINFLAR', 'CLASSROOMS'].includes(nk)) set.add(nk);
  });
  return [...set].sort(cmpSinf);
}

/** ManualRowDialog — natija: yozuv yoki null */
function manualRowDialog(testName, initial, sinfValues, studentsData) {
  initial = initial || {};
  return Dlg.custom((box, close) => {
    const testUp = String(testName || '').trim().toUpperCase();
    const chsb = testUp.startsWith('CHSB');
    const sinfCtl = sinfValues.length
      ? selectEl('mr-sinf', sinfValues, normalizeSinfName(initial.sinf) || sinfValues[0])
      : h('input', { id: 'mr-sinf', class: 'inp', type: 'text', placeholder: 'masalan: 5-A', value: normalizeSinfName(initial.sinf) });
    const sana = h('input', { id: 'mr-sana', class: 'inp', type: 'text', value: String(initial.sana_short || '').trim(), placeholder: 'masalan: 15.10' });
    const cnt = h('input', { id: 'mr-cnt', class: 'inp', type: 'text', inputmode: 'numeric' });
    const avg = h('input', { id: 'mr-avg', class: 'inp', type: 'text', inputmode: 'decimal', value: initial.avg_ball === undefined ? '' : String(initial.avg_ball) });
    const mx = h('input', { id: 'mr-max', class: 'inp', type: 'text', inputmode: 'decimal' });
    const pct = h('input', { id: 'mr-pct', class: 'inp', type: 'text', readonly: true });
    const teacher = h('input', { id: 'mr-teacher', class: 'inp', type: 'text', value: loadZavuchMemory().fan_oqituvchisi || '' });
    const info = h('p', { class: 'hint' });

    const onSinf = () => {
      const c = studentsCountBySinf(studentsData, sinfCtl.value);
      cnt.value = c > 0 ? String(c) : '';
    };
    if (initial.student_count !== undefined && initial.student_count !== '') cnt.value = String(initial.student_count); else onSinf();
    sinfCtl.addEventListener('change', onSinf);
    sinfCtl.addEventListener('input', () => { if (!sinfValues.length) onSinf(); });

    if (chsb) { mx.value = '40'; mx.readOnly = true; info.textContent = 'CHSB uchun maksimal ball avtomatik 40.'; }
    else {
      const im = initial.max_ball;
      mx.value = (im !== undefined && im !== '' && im !== null) ? String(im) : String(getMaxBallFromTest(testUp));
      info.textContent = 'BSB uchun maksimal ballni qo\'lda kiriting.';
    }
    const upd = () => { pct.value = String(calculatePercent(safeFloat(avg.value, 0), testName, safeFloat(mx.value, 0))); };
    avg.addEventListener('input', upd); mx.addEventListener('input', upd);
    const tv = String(initial.oqituvchi || '').trim();
    if (tv) teacher.value = tv;
    upd();

    const save = async () => {
      const sinf = normalizeSinfName(sinfCtl.value);
      if (!sinf) { await Dlg.warn('Ogohlantirish', 'Sinf tanlanishi kerak.'); return; }
      let sc = pyFloat(cnt.value.trim() || '0');
      if (isNaN(sc) || sc < 0) { await Dlg.warn('Ogohlantirish', 'O\'quvchilar soni noto\'g\'ri.'); return; }
      sc = Math.trunc(sc);
      const avgBall = round2z(avg.value.trim() || '0');
      const maxBall = round2z(mx.value.trim() || '0');
      if (maxBall <= 0) { await Dlg.warn('Ogohlantirish', 'Maksimal ball 0 dan katta bo\'lishi kerak.'); return; }
      const percent = calculatePercent(avgBall, testName, maxBall);
      const mem = loadZavuchMemory();
      mem.fan_oqituvchisi = teacher.value.trim();
      saveZavuchMemory(mem);
      close({
        sinf, sana_short: sana.value.trim(), student_count: sc, avg_ball: avgBall, max_ball: maxBall,
        percent, oqituvchi: teacher.value.trim(), test_prefix: testName,
      });
    };
    box.append(
      h('h3', { text: 'Sinf ma\'lumotlari' }),
      field('Sinf:', sinfCtl, 'mr-sinf'), field('Sana:', sana, 'mr-sana'),
      field('O\'quvchilar soni:', cnt, 'mr-cnt'), field('O\'rtacha ball:', avg, 'mr-avg'),
      field('Maksimal ball:', mx, 'mr-max'), field('Foiz:', pct, 'mr-pct'),
      field('Fan o\'qituvchisi:', teacher, 'mr-teacher'), info,
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn muted', text: 'Bekor qilish', onclick: () => close(null) }),
        h('button', { class: 'btn primary', text: 'Saqlash', onclick: save })));
  });
}

function openZavuchReport() {
  const studentsData = loadStudentsData();
  const sinfValues = allSinfValues(studentsData);
  const fanValues = DEFAULT_FANLAR.slice();
  let records = [];
  let sel = -1;

  const el = h('div', { class: 'screen' });
  const maktab = h('input', { id: 'z-maktab', class: 'inp', type: 'text', value: '' });
  const fan = selectEl('z-fan', fanValues, fanValues[0]);
  const chorak = selectEl('z-chorak', QUARTERS, '1-chorak');
  const test = selectEl('z-test', TESTS, 'BSB-1');
  const director = h('input', { id: 'z-dir', class: 'inp', type: 'text' });
  const oibdo = h('input', { id: 'z-oibdo', class: 'inp', type: 'text' });
  const method = h('input', { id: 'z-method', class: 'inp', type: 'text' });
  const tbody = h('tbody');
  const stClasses = h('span', { text: 'Sinf soni: 0' }), stStud = h('span', { text: 'Jami o\'quvchi: 0' });
  const stAvg = h('span', { text: 'O\'rtacha ball: 0' }), stPct = h('span', { text: 'O\'rtacha foiz: 0' });

  const show_ = () => {
    const cur = test.value.trim() || 'BSB-1';
    records.forEach(r => {
      r.sinf = normalizeSinfName(r.sinf);
      if (!r.test_prefix) r.test_prefix = cur;
      r.percent = calculatePercent(r.avg_ball || 0, r.test_prefix || cur, r.max_ball);
    });
    tbody.replaceChildren();
    let ts = 0, ta = 0, tp = 0;
    records.forEach((r, i) => {
      const sc = Math.trunc(safeFloat(r.student_count, 0)), avg = round2z(r.avg_ball), pc = round2z(r.percent);
      const tr = h('tr', { class: i === sel ? 'sel' : '', onclick: () => { sel = i; show_(); } },
        h('td', { text: String(i + 1) }), h('td', { text: r.sinf }), h('td', { text: String(r.sana_short || '') }),
        h('td', { text: String(sc) }), h('td', { text: String(avg) }), h('td', { text: String(pc) }), h('td', { text: String(r.oqituvchi || '') }));
      tbody.append(tr);
      ts += sc; ta += avg; tp += pc;
    });
    const n = records.length;
    stClasses.textContent = `Sinf soni: ${n}`;
    stStud.textContent = `Jami o'quvchi: ${ts}`;
    stAvg.textContent = `O'rtacha ball: ${n ? r2(ta / n) : 0}`;
    stPct.textContent = `O'rtacha foiz: ${n ? r2(tp / n) : 0}`;
  };
  test.addEventListener('change', show_);

  const add = async () => {
    const res = await manualRowDialog(test.value.trim() || 'BSB-1', null, sinfValues, studentsData);
    if (res) { records.push(res); sel = -1; show_(); }
  };
  const edit = async () => {
    if (sel < 0 || sel >= records.length) { await Dlg.warn('Ogohlantirish', 'Tahrirlash uchun satrni tanlang.'); return; }
    const res = await manualRowDialog(records[sel].test_prefix || test.value.trim() || 'BSB-1', records[sel], sinfValues, studentsData);
    if (res) { records[sel] = res; show_(); }
  };
  const del = async () => {
    if (sel < 0 || sel >= records.length) { await Dlg.warn('Ogohlantirish', 'O\'chirish uchun satrni tanlang.'); return; }
    if (!await Dlg.confirm('Tasdiq', 'Tanlangan satr o\'chirilsinmi?')) return;
    records.splice(sel, 1); sel = -1; show_();
  };
  const clearAll = () => {
    maktab.value = ''; fan.value = fanValues[0]; chorak.value = '1-chorak'; test.value = 'BSB-1';
    director.value = ''; oibdo.value = ''; method.value = '';
    records = []; sel = -1; show_();
  };
  const savePdf = async () => {
    if (!await forceActivation('')) {
      await Dlg.warn('Aktivatsiya', 'Hisobotni saqlash uchun dastur aktivatsiya qilinishi kerak.');
      return;
    }
    if (!records.length) { await Dlg.warn('Ogohlantirish', 'Hisobot uchun ma\'lumot topilmadi.'); return; }
    const mk = maktab.value.trim(), fn = fan.value.trim(), ch = chorak.value.trim(), tt = test.value.trim();
    if (!fn) { await Dlg.warn('Ogohlantirish', 'Fan maydoni bo\'sh.'); return; }
    const title = buildPdfTitle(mk, fn, ch, tt);
    const parts = ['zavuch_hisobot'];
    if (mk) parts.push(mk.replace(/ /g, '_'));
    if (fn) parts.push(fn.replace(/ /g, '_'));
    if (ch) parts.push(ch.replace(/ /g, '_'));
    if (tt) parts.push(tt);
    const filename = parts.join('_').replace(/[\\/:*?"<>|]/g, '_') + '.pdf';
    const pdfRecords = records.map(r => {
      const row = Object.assign({}, r);
      row.sinf = normalizeSinfName(row.sinf);
      row.test_prefix = row.test_prefix || tt || 'BSB-1';
      row.percent = calculatePercent(row.avg_ball || 0, row.test_prefix, row.max_ball);
      return row;
    });
    try {
      const bytes = await withBusy(() => apiPdf({ kind: 'zavuch', records: pdfRecords, title, director: director.value.trim(), oibdo: oibdo.value.trim(), method: method.value.trim() }), 'PDF serverda tayyorlanmoqda…');
      await savePdfFile(bytes, filename, 'Tayyor');
    } catch (e) { console.error(e); await Dlg.error('Xatolik', 'PDF yaratishda xato:\n' + e.message); }
  };

  el.append(
    topbar('📊 Sinflar kesimida hisobot', 'Hisobot yaratish oynasi'),
    h('div', { class: 'content' },
      h('div', { class: 'card' }, h('div', { class: 'form' },
        field('Maktab:', maktab, 'z-maktab', 'full'),
        field('Fan:', fan, 'z-fan'), field('Chorak:', chorak, 'z-chorak'),
        field('Test turi:', test, 'z-test'), field('Direktor:', director, 'z-dir'),
        field('O\'IBDO\':', oibdo, 'z-oibdo'), field('Metodbirlashma rahbari:', method, 'z-method'))),
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn report', text: 'Sinf qo\'shish', onclick: add }),
        h('button', { class: 'btn amber', text: 'Sinfni tahrirlash', onclick: edit }),
        h('button', { class: 'btn danger', text: 'Sinfni o\'chirish', onclick: del }),
        h('button', { class: 'btn muted', text: 'Tozalash', onclick: clearAll }),
        h('button', { class: 'btn green', text: 'Hisobotni saqlash', onclick: savePdf })),
      h('div', { class: 'rtable-wrap' }, h('table', { class: 'rtable' },
        h('thead', {}, h('tr', {}, ['T/r', 'Sinf', 'Sana', 'O\'quvchi soni', 'O\'rtacha ball', 'Foiz', 'Fan o\'qituvchisi'].map(t => h('th', { text: t })))), tbody)),
      h('div', { class: 'stats' }, stClasses, stStud, stAvg, stPct)));
  push(el);
  show_();
}

/* =====================================================================
   ZAXIRA NUSXA (ma'lumotlarni telefon xotirasi tozalanganda yo'qotmaslik uchun)
   ===================================================================== */
function openBackup() {
  const fileInp = h('input', { type: 'file', hidden: true });
  Dlg.custom((box, close) => {
    box.append(
      h('h3', { text: '💾 Zaxira nusxa' }),
      h('p', { class: 'msg', text: 'O‘quvchilar bazasi, arxiv va sozlamalar shu qurilmaning brauzer xotirasida saqlanadi. Telefon xotirasi tozalansa yo‘qolishi mumkin, shuning uchun vaqti-vaqti bilan zaxira nusxa oling.' }),
      h('div', { class: 'modal-actions col' },
        h('button', {
          class: 'btn primary', text: 'Zaxira nusxani yuklab olish',
          onclick: () => {
            const dump = { app: 'bsb-chsb', version: CURRENT_VERSION, data: {} };
            try {
              for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('bsb.') && !/^bsb\.(lic|auth|pub|status|device|maxdate|sync)/.test(k)) dump.data[k] = JSON.parse(localStorage.getItem(k));
              }
            } catch (e) { /* ignore */ }
            const d = new Date(); const p = n => String(n).padStart(2, '0');
            downloadBlob(new Blob([JSON.stringify(dump)], { type: 'application/json' }), `bsb_chsb_zaxira_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`);
          },
        }),
        h('button', { class: 'btn muted', text: 'Zaxiradan tiklash…', onclick: () => fileInp.click() }),
        h('button', { class: 'btn muted', text: 'Yopish', onclick: () => close(true) })));
    fileInp.addEventListener('change', async () => {
      const f = fileInp.files && fileInp.files[0];
      fileInp.value = '';
      if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        if (!obj || obj.app !== 'bsb-chsb' || typeof obj.data !== 'object') throw new Error('Bu zaxira nusxa fayli emas.');
        const keys = Object.keys(obj.data).filter(k => k.startsWith('bsb.'));
        if (!await Dlg.confirm('Tasdiqlash', `${keys.length} ta yozuv tiklanadi. Mavjud bir xil nomli yozuvlar almashtiriladi. Davom etasizmi?`)) return;
        keys.forEach(k => Store.set(k, obj.data[k]));
        close(true);
        const m = app.firstElementChild; if (m && m._onShow) m._onShow();
        await Dlg.info('Tayyor', 'Ma‘lumotlar tiklandi ✅');
      } catch (e) { await Dlg.error('Xato', e.message); }
    });
    box.append(fileInp);
  });
}

/* =====================================================================
   YANGI ALIFBO: ko'rinadigan matnni avtomatik o'zgartirish (DOM)
   ===================================================================== */
(function newAlphabet() {
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);
  const skipEl = el => !el || SKIP.has(el.tagName) || (el.closest && el.closest('[data-raw]'));
  const fixText = n => { const p = n.parentNode; if (!p || skipEl(p)) return; const v = NA(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; };
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const fixAttrs = el => { if (skipEl(el)) return; for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v) { const nv = NA(v); if (nv !== v) el.setAttribute(a, nv); } } };
  const walk = root => {
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    fixAttrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) fixText(n);
      else if (skipEl(n)) { /* ichiga kirmaymiz — keyingi tugunlarda tekshiriladi */ } else fixAttrs(n);
    }
  };
  document.title = NA(document.title);
  walk(document.body);
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') fixText(m.target);
      else if (m.type === 'attributes') fixAttrs(m.target);
    }
  }).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });
})();

/* =====================================================================
   REKLAMA (admin panelidan boshqariladi; menyuda “Chiqish” dan keyin)
   ===================================================================== */
async function paintAd(box) {
  try {
    let ads = Store.get('bsb.ads', []);
    const j = await api('ads');
    if (j && j.ok && Array.isArray(j.ads)) { ads = j.ads; Store.set('bsb.ads', ads); }
    ads = (ads || []).filter(a => a && (a.title || a.text || a.image) && (!a.url || /^https:\/\//.test(a.url)));
    if (!ads.length) { box.hidden = true; box.replaceChildren(); return; }
    const i = (Store.get('bsb.adi', 0) | 0) % ads.length;
    Store.set('bsb.adi', i + 1);
    const a = ads[i];
    const card = h('div', { class: 'ad-card' }, h('span', { class: 'ad-tag', text: 'Reklama' }));
    if (a.image && /^(https:\/\/|ads\/ad_)/.test(a.image)) {
      const im = h('img', { class: 'ad-img', src: a.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
      im.onerror = () => im.remove();
      card.append(im);
    }
    if (a.title) card.append(h('b', { class: 'ad-title', text: a.title }));
    if (a.text) card.append(h('p', { class: 'ad-text', text: a.text }));
    if (a.url) {
      const btn = h('a', { class: 'ad-btn', href: a.url, target: '_blank', rel: 'noopener noreferrer sponsored', text: a.btn || 'Batafsil' });
      btn.addEventListener('click', () => { api('ad_event', { id: a.id, type: 'click' }); });
      card.append(btn);
    }
    box.replaceChildren(card); box.hidden = false;
    const seen = Store.get('bsb.adv', {}), today = todayISO();
    if (seen[a.id] !== today) { seen[a.id] = today; Store.set('bsb.adv', seen); api('ad_event', { id: a.id, type: 'view' }); }
  } catch (e) { box.hidden = true; }
}

/* =====================================================================
   ISHGA TUSHIRISH
   ===================================================================== */
window.addEventListener('bsb-synced', () => {      // boshqa qurilmadan yangi ma'lumot kelganda ekranni yangilash
  const l = loadUserSettings(); S.school = l.school;
  const sc = document.getElementById('f-school'); if (sc && document.activeElement !== sc) sc.value = S.school;
  const scr = app.firstElementChild; if (scr && scr._onShow) scr._onShow();
  // boshqa qurilmada ball kiritilayotgan bo'lsa — shu yerda davom ettirishni taklif qilamiz
  const d = loadDraft();
  if (d && d.active && d.dev !== DEV_ID && d.t > (window.__draftAsked || 0) && scr && !scr.classList.contains('score-screen') && !scr.classList.contains('auth-screen')) {
    window.__draftAsked = d.t;
    Dlg.confirm('Davom ettirish', `Boshqa qurilmada ball kiritilayotgan edi:\n${d.ctx.sinf} · ${d.ctx.subject} · ${d.ctx.testType}\nShu yerda davom ettirasizmi?`, 'Davom ettirish', 'Keyinroq').then(ok => { if (ok) resumeDraft(d); });
  }
});
(async function init() {
  loadAuth();
  startStats();
  await rebuildLicCache();
  if (!Auth.token) showAuthScreen();
  else {
    ownerCheck(Auth.user.login);
    if (!S.teacher && Auth.user) S.teacher = Auth.user.name;
    show(buildMain());
    { const d0 = loadDraft(); if (d0 && d0.active) resumeDraft(d0); }
    // fon rejimida holatni yangilash (oflayn bo'lsa jim o'tadi)
    syncAccount().then(j => {
      if (j && j.http === 401) { showAuthScreen('Sessiya tugagan. Qayta kiring.'); return; }
      const scr = app.firstElementChild; if (scr && scr._onShow) scr._onShow();
      cloudSync();
    });
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(err => console.log('SW:', err));
  }
})();
