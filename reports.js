'use strict';
/* =====================================================================
   Hisobot yordamchilari. PDF fayllar endi SERVERDA yaratiladi (api/pdfgen.php);
   bu yerda faqat raqam/sinf yordamchilari qoladi.
   ===================================================================== */

function fmt(x) {
  if (x === '' || x === null || x === undefined) return '';
  const n = Number(x);
  if (!isFinite(n)) return String(x);
  return Number.isInteger(n) ? String(n) : num2(n);
}

function normalizeSinfName(s) { return (s === null || s === undefined ? '' : String(s)).trim().toUpperCase().replace(/ /g, ''); }
function sinfSortKey(s) {
  s = normalizeSinfName(s);
  let num = s, harf = '';
  if (s.includes('-')) { const i = s.indexOf('-'); num = s.slice(0, i); harf = s.slice(i + 1); }
  let n = parseInt(num, 10);
  if (!/^\d+$/.test(num)) n = 999;
  return [n, harf];
}
function cmpSinf(a, b) {
  const x = sinfSortKey(a), y = sinfSortKey(b);
  if (x[0] !== y[0]) return x[0] - y[0];
  return x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0;
}
function safeFloat(v, def) {
  if (def === undefined) def = 0;
  if (v === null || v === undefined || String(v).trim() === '') return def;
  const n = typeof v === 'number' ? v : pyFloat(v);
  return isFinite(n) ? n : def;
}
function round2z(x) { return r2(safeFloat(x)); }
function getMaxBallFromTest(name) {
  const s = String(name || '').trim().toUpperCase();
  if (s.startsWith('CHSB')) return 40;
  if (s.startsWith('BSB')) return 50;
  return 100;
}
function calculatePercent(avg, testName, customMax) {
  const mb = (customMax !== null && customMax !== undefined && safeFloat(customMax, 0) > 0)
    ? safeFloat(customMax, 0) : getMaxBallFromTest(testName);
  if (mb <= 0) return 0;
  return round2z(safeFloat(avg) / mb * 100);
}
const f1 = x => Number(x).toFixed(1).replace(/0+$/, '').replace(/\.$/, '');

function buildPdfTitle(maktab, fan, chorak, testType) {
  const parts = [];
  if (maktab) parts.push(maktab);
  if (fan) parts.push(`${fan} fanidan`);
  if (chorak) parts.push(chorak);
  parts.push(testType ? `${testType} natijalari` : 'natijalari');
  return parts.join(' ');
}
