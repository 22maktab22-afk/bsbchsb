'use strict';
/* =====================================================================
   TEST VARAQLARINI TEKSHIRISH
   - Kalit: har savol uchun to'g'ri javob (A–E) va savol turi (B / Q / M)
   - Har tur uchun ball (B, Q, M)
   - O'quvchilar javoblari tez kiritiladi (masalan: ABCDA) yoki katakchalardan tanlanadi
   - Varaqa rasmi yonida ko'rsatiladi (qo'lda solishtirish uchun)
   - Natija "Ballarni kiritish" jadvaliga o'tkaziladi
   ===================================================================== */
function openTestCheck() {
  const OPT = ['A', 'B', 'C', 'D', 'E'];
  const st = Store.get('bsb.testcheck', null) || {};
  const T = {
    qn: st.qn || 10,
    pts: st.pts || { B: '2', Q: '2.4', M: '5' },
    types: st.types || [],      // 'B' | 'Q' | 'M'
    key: st.key || [],          // 'A'..'E' yoki ''
    students: st.students || [], // { n, a: [..], img }
  };
  const persist = () => Store.set('bsb.testcheck', { qn: T.qn, pts: T.pts, types: T.types, key: T.key,
    students: T.students.map(s => ({ n: s.n, a: s.a })) });

  const el = h('div', { class: 'screen' });
  const bar = topbar('Test varaqlarini tekshirish', `${S.classNum}-${S.classLetter} · ${S.subject && S.subject !== 'Tanlang' ? S.subject : ''} · ${S.test && S.test !== 'Tanlang' ? S.test : ''}`);
  const keyBox = h('div', { class: 'tc-key' });
  const stuBox = h('div', { class: 'tc-stu' });
  const prevBox = h('div', { class: 'tc-prev', hidden: true });
  const infoLine = h('p', { class: 'hint' });

  const ptsOf = i => { const v = pyFloat(T.pts[T.types[i] || 'B']); return isNaN(v) ? 0 : v; };
  const grade = s => {
    let right = 0, ball = 0;
    for (let i = 0; i < T.qn; i++) {
      if (T.key[i] && s.a[i] && s.a[i] === T.key[i]) { right++; ball += ptsOf(i); }
    }
    return { right, ball: r2(ball) };
  };
  const totalMax = () => { let t = 0; for (let i = 0; i < T.qn; i++) t += ptsOf(i); return r2(t); };

  const fit = () => {
    T.types.length = T.qn; T.key.length = T.qn;
    for (let i = 0; i < T.qn; i++) { if (!T.types[i]) T.types[i] = 'B'; if (T.key[i] === undefined) T.key[i] = ''; }
    T.students.forEach(s => { s.a.length = T.qn; for (let i = 0; i < T.qn; i++) if (s.a[i] === undefined) s.a[i] = ''; });
  };

  const sel = (opts, val, onch, cls) => {
    const s = h('select', { class: 'inp ' + (cls || '') });
    opts.forEach(o => s.append(h('option', { value: o, text: o || '–' })));
    s.value = val || ''; s.addEventListener('change', () => onch(s.value));
    return s;
  };

  const paintKey = () => {
    keyBox.replaceChildren();
    const grid = h('div', { class: 'tc-grid' });
    for (let i = 0; i < T.qn; i++) {
      grid.append(h('div', { class: 'tc-q' },
        h('span', { text: `${i + 1}` }),
        sel(['B', 'Q', 'M'], T.types[i], v => { T.types[i] = v; persist(); paintStudents(); }),
        sel([''].concat(OPT), T.key[i], v => { T.key[i] = v; persist(); paintStudents(); })));
    }
    keyBox.append(grid);
  };

  const paintStudents = () => {
    stuBox.replaceChildren();
    infoLine.textContent = `Maks. yig‘indi: ${fmt(totalMax())}`;
    const tbl = h('table', { class: 'sheet tc-tbl' });
    tbl.append(h('thead', {}, h('tr', {},
      h('th', { text: '№' }), h('th', { text: 'O‘quvchi' }), h('th', { text: 'Javoblar (masalan ABCDA)' }),
      h('th', { text: 'To‘g‘ri' }), h('th', { text: 'Ball' }), h('th', { text: '%' }), h('th', { text: '' }))));
    const tb = h('tbody');
    T.students.forEach((s, idx) => {
      const g = grade(s), mx = totalMax();
      const nm = h('input', { class: 'name', type: 'text', value: s.n || '', 'aria-label': 'O‘quvchi F.I.Sh' });
      nm.addEventListener('input', () => { s.n = nm.value; persist(); });
      const ans = h('input', { class: 'inp tc-ans', type: 'text', value: s.a.join('').replace(/ /g, ''), autocomplete: 'off', spellcheck: 'false',
        placeholder: '-'.repeat(T.qn), maxlength: T.qn });
      ans.addEventListener('input', () => {
        const v = ans.value.toUpperCase().replace(/[^A-E\-\.\s]/g, '');
        ans.value = v;
        s.a = Array.from({ length: T.qn }, (_, i) => OPT.includes(v[i]) ? v[i] : '');
        persist();
        const g2 = grade(s), mx2 = totalMax();
        right.textContent = String(g2.right); ball.textContent = num2(g2.ball); pct.textContent = `${num2(mx2 ? r2(g2.ball / mx2 * 100) : 0)} %`;
      });
      ans.addEventListener('keydown', ev => {
        if (ev.key === 'Enter') { ev.preventDefault(); const nx = tb.querySelectorAll('.tc-ans')[idx + 1]; if (nx) nx.focus(); }
      });
      const right = h('td', { text: String(g.right) }), ball = h('td', { class: 'tot', text: num2(g.ball) });
      const pct = h('td', { text: `${num2(mx ? r2(g.ball / mx * 100) : 0)} %` });
      const imgBtn = h('button', { class: 'c', text: '🖼', title: 'Varaqa rasmini ko‘rish', onclick: () => pickImg(s) });
      const del = h('button', { class: 'd', text: '🗑', title: 'O‘chirish', onclick: () => { T.students.splice(idx, 1); persist(); paintStudents(); } });
      tb.append(h('tr', {}, h('td', { text: String(idx + 1) }), h('td', { class: 'stick' }, nm), h('td', {}, ans), right, ball, pct, h('td', { class: 'act' }, imgBtn, del)));
    });
    tbl.append(tb);
    stuBox.append(h('div', { class: 'tablewrap' }, tbl));
  };

  const pickImg = s => {
    const inp = h('input', { type: 'file', accept: 'image/*' });
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      if (s.img) URL.revokeObjectURL(s.img);
      s.img = URL.createObjectURL(f);
      prevBox.hidden = false;
      prevBox.replaceChildren(h('b', { text: `Varaqa: ${s.n || f.name}` }), h('img', { src: s.img, alt: 'Varaqa', style: 'max-width:100%;border-radius:8px' }));
      prevBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    inp.click();
  };

  const loadFromBase = () => {
    const names = loadStudentsData()[`${S.classNum}-${S.classLetter}`] || [];
    if (!names.length) { Dlg.warn('Baza bo‘sh', `${S.classNum}-${S.classLetter} sinfi uchun o‘quvchilar bazasi bo‘sh.`); return; }
    T.students = names.map(n => ({ n, a: Array(T.qn).fill('') }));
    persist(); paintStudents();
  };

  const toScores = async () => {
    if (!T.students.length) { await Dlg.warn('Ogohlantirish', 'Avval o‘quvchilarni qo‘shing.'); return; }
    if (T.key.some(k => !k)) { await Dlg.warn('Ogohlantirish', 'Kalitdagi barcha savollar uchun to‘g‘ri javobni belgilang.'); return; }
    const maxScores = Array.from({ length: T.qn }, (_, i) => ptsOf(i));
    if (maxScores.some(v => !(v > 0))) { await Dlg.warn('Ogohlantirish', 'B, Q, M uchun ballarni kiriting.'); return; }
    if (!S.school.trim() || !S.teacher.trim() || !S.subject || S.subject === 'Tanlang' || !S.test || S.test === 'Tanlang' || !S.quarter || S.quarter === 'Tanlang') {
      await Dlg.warn('Ogohlantirish', 'Asosiy sahifada maktab, o‘qituvchi, fan, nazorat turi va chorakni to‘ldiring, so‘ng qaytib keling.'); return;
    }
    if (r2(totalMax()) > capOf(S.test) + 1e-9) { await Dlg.warn('Limit', `Maksimal yig‘indi (${fmt(totalMax())}) ${S.test} limitidan (${capOf(S.test)}) oshib ketdi.`); return; }
    const ctx = { subject: S.subject, testType: S.test, sinf: `${S.classNum}-${S.classLetter}`, chorak: S.quarter, school: S.school, teacher: S.teacher,
      qn: T.qn, st: T.students.length, maxScores };
    const manual = MANUAL_CHSB_SUBJECTS.includes(ctx.subject) && ctx.testType.startsWith('CHSB');
    ctx.autoChsb = ctx.testType.startsWith('CHSB') && !manual;
    if (ctx.autoChsb) ctx.qtypes = T.types.map(t => ({ B: 0, Q: 1, M: 2 }[t]));
    const rows = T.students.map(s => ({ n: s.n, s: s.a.map((a, i) => (a && a === T.key[i]) ? fmt(maxScores[i]) : '0') }));
    push(buildScores(Object.assign(ctx, { restore: { rows, date: '' } })));
  };

  const qnInp = h('input', { class: 'inp', type: 'text', inputmode: 'numeric', value: String(T.qn) });
  qnInp.addEventListener('input', () => {
    const v = parseInt(qnInp.value, 10);
    if (isNaN(v) || v < 1) return;
    T.qn = Math.min(20, v); fit(); persist(); paintKey(); paintStudents();
  });
  const ptInp = k => { const e = h('input', { class: 'inp', type: 'text', inputmode: 'decimal', value: T.pts[k], 'aria-label': `${k} bali` });
    e.addEventListener('input', () => { T.pts[k] = e.value; persist(); paintStudents(); }); return e; };

  fit();
  el.append(bar, h('div', { class: 'content wide' },
    h('div', { class: 'card' },
      h('h3', { text: '1. Kalit (to‘g‘ri javoblar va savol turlari)' }),
      h('div', { class: 'tc-top' }, h('label', { text: 'Savollar soni' }), qnInp,
        h('label', { text: 'B =' }), ptInp('B'), h('label', { text: 'Q =' }), ptInp('Q'), h('label', { text: 'M =' }), ptInp('M')),
      keyBox, infoLine),
    h('div', { class: 'card' },
      h('h3', { text: '2. O‘quvchilar varaqalari' }),
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn students', text: '👨‍🎓 Bazadan yuklash', onclick: loadFromBase }),
        h('button', { class: 'btn add', text: '➕ O‘quvchi qo‘shish', onclick: () => { T.students.push({ n: '', a: Array(T.qn).fill('') }); persist(); paintStudents(); } }),
        h('button', { class: 'btn danger', text: '🗑 Tozalash', onclick: async () => { if (await Dlg.confirm('Tozalash', 'Barcha o‘quvchilar va javoblar o‘chirilsinmi?', 'O‘chirish', 'Bekor qilish')) { T.students = []; persist(); paintStudents(); } } })),
      stuBox, prevBox),
    h('div', { class: 'btnrow' },
      h('button', { class: 'btn go', text: '✅ Ballarni jadvalga o‘tkazish', onclick: toScores }),
      h('button', { class: 'btn muted', text: '⬅ Yopish', onclick: back }))));
  paintKey(); paintStudents();
  push(el);
}
