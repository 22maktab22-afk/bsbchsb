'use strict';
/* =====================================================================
   Client-side PDF Generator for myhisobot.uz clone
   Uses jsPDF + autoTable to generate official Uzbek education reports
   ===================================================================== */

const PdfGen = (() => {
  function getMark(pct) {
    if (pct >= 86) return '5';
    if (pct >= 71) return '4';
    if (pct >= 56) return '3';
    return '2';
  }

  function r1(n) { return Math.round(n * 10) / 10; }
  function r2(n) { return Math.round(n * 100) / 100; }

  function generateScoresPdf(p) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const school = (p.school || 'Maktab').trim();
    const teacher = (p.teacher || 'O‘qituvchi').trim();
    const subject = (p.subject || 'Fan').trim();
    const testType = (p.testType || 'BSB-1').trim();
    const sinf = (p.sinf || '5-A').trim();
    const chorak = (p.chorak || '1-chorak').trim();
    const examDate = (p.examDate || new Date().toISOString().slice(0, 10)).trim();
    const maxScores = (p.maxScores || []).map(Number);
    const totalMax = maxScores.reduce((a, b) => a + b, 0);
    const data = p.data || [];

    // Hisob-kitoblar
    let count5 = 0, count4 = 0, count3 = 0, count2 = 0;
    let sumScores = 0;
    const tableBody = [];

    data.forEach((row, i) => {
      // row: [idx, name, q1, q2, ..., total, pct]
      const idx = row[0] || (i + 1);
      const name = row[1] || '';
      const scores = row.slice(2, 2 + maxScores.length);
      const total = row[2 + maxScores.length] !== undefined ? row[2 + maxScores.length] : scores.reduce((a, b) => Number(a) + Number(b), 0);
      const pct = totalMax > 0 ? r1((Number(total) / totalMax) * 100) : 0;
      const mark = getMark(pct);

      if (mark === '5') count5++;
      else if (mark === '4') count4++;
      else if (mark === '3') count3++;
      else count2++;

      sumScores += Number(total);

      const formattedRow = [
        String(idx),
        name,
        ...scores.map(s => String(s)),
        String(total),
        pct + '%',
        mark
      ];
      tableBody.push(formattedRow);
    });

    const n = data.length || 1;
    const avgScore = r2(sumScores / n);
    const sifatPct = r1(((count5 + count4) / n) * 100);
    const ozlashtirishPct = r1(((count5 + count4 + count3) / n) * 100);

    // Sarlavha
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 138);
    doc.text('O‘ZBEKISTON RESPUBLIKASI MAKTABGACHA VA MAKTAB TA‘LIMI VAZIRLIGI', 105, 14, { align: 'center' });

    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(`${school.toUpperCase()}-SONLI UMUMIY O‘RTA TA‘LIM MAKTABI`, 105, 21, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text(`${sinf}-sinf «${subject}» fanidan ${chorak} ${testType} baholash qaydnomasi`, 105, 27, { align: 'center' });

    // Qisqa ma'lumotlar qatori
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Fan o‘qituvchisi: ${teacher}`, 14, 34);
    doc.text(`Sana: ${examDate}`, 105, 34, { align: 'center' });
    doc.text(`Jami o‘quvchilar: ${data.length} nafar`, 196, 34, { align: 'right' });

    // Tahlil jadvalchasi (Statistika)
    const statHead = [['Jami', 'A‘lo (5)', 'Yaxshi (4)', 'Qoniqarli (3)', 'Qoniqarsiz (2)', 'O‘rtacha ball', 'Sifat %', 'O‘zlashtirish %']];
    const statBody = [[
      String(data.length),
      `${count5} ta (${r1(count5/n*100)}%)`,
      `${count4} ta (${r1(count4/n*100)}%)`,
      `${count3} ta (${r1(count3/n*100)}%)`,
      `${count2} ta (${r1(count2/n*100)}%)`,
      String(avgScore),
      `${sifatPct}%`,
      `${ozlashtirishPct}%`
    ]];

    doc.autoTable({
      head: statHead,
      body: statBody,
      startY: 38,
      theme: 'grid',
      styles: { fontSize: 8, halign: 'center', cellPadding: 2 },
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold' },
      bodyStyles: { fillColor: [248, 250, 252], textColor: 15, fontStyle: 'bold' }
    });

    // Asosiy o'quvchilar jadvali
    const qHeaders = maxScores.map((ms, idx) => `${idx + 1}-s\n(${ms})`);
    const tableHead = [['№', 'O‘quvchi F.I.Sh', ...qHeaders, `Jami\n(${totalMax})`, '%', 'Baho']];

    const startY = doc.lastAutoTable.finalY + 4;

    doc.autoTable({
      head: tableHead,
      body: tableBody,
      startY: startY,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 50, halign: 'left', fontStyle: 'bold' },
        [tableHead[0].length - 3]: { halign: 'center', fontStyle: 'bold' },
        [tableHead[0].length - 2]: { halign: 'center' },
        [tableHead[0].length - 1]: { halign: 'center', fontStyle: 'bold' }
      },
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === tableHead[0].length - 1) {
          const val = hookData.cell.raw;
          if (val === '5') hookData.cell.styles.fillColor = [220, 252, 231];
          else if (val === '4') hookData.cell.styles.fillColor = [224, 242, 254];
          else if (val === '3') hookData.cell.styles.fillColor = [254, 243, 199];
          else if (val === '2') hookData.cell.styles.fillColor = [254, 226, 226];
        }
      }
    });

    // Imzolar bloki
    let signY = doc.lastAutoTable.finalY + 12;
    if (signY > 265) {
      doc.addPage();
      signY = 25;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);

    doc.text('O‘quv ishlari bo‘yicha direktor o‘rinbosari (O‘IBDO‘): ___________________', 14, signY);
    doc.text('Metodbirlashma rahbari: ___________________', 14, signY + 8);
    doc.text(`Fan o‘qituvchisi: ___________________ (${teacher})`, 14, signY + 16);

    // QR & Shtamp matni
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`Hujjat myhisobot.uz tizimi orqali shakllantirildi · Vaqt: ${new Date().toLocaleString()}`, 14, signY + 25);
    doc.text(`Tizim versiyasi: 4.8.6 · ID: MH-${Math.random().toString(36).slice(2, 9).toUpperCase()}`, 196, signY + 25, { align: 'right' });

    const buffer = doc.output('arraybuffer');
    return new Uint8Array(buffer);
  }

  function generatePeriodPdf(p) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const school = (p.school || 'Maktab').trim();
    const teacher = (p.teacher || 'O‘qituvchi').trim();
    const chorak = (p.chorak || '1-chorak').trim();
    const mode = (p.mode || 'chorak') === 'yil' ? 'Yillik' : chorak;
    const kindSel = p.kindSel || 'BSB';
    const method = p.method || '';
    const oibdo = p.oibdo || '';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 138);
    doc.text('O‘ZBEKISTON RESPUBLIKASI MAKTABGACHA VA MAKTAB TA‘LIMI VAZIRLIGI', 105, 14, { align: 'center' });

    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(`${school.toUpperCase()}-SONLI MAKTAB`, 105, 22, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text(`O‘QITUVCHINING ${mode.toUpperCase()} TAHLILIY HISOBOTI (${kindSel})`, 105, 29, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`O‘qituvchi: ${teacher}`, 14, 38);
    doc.text(`O‘quv yili: ${p.year || '2025-2026'}`, 105, 38, { align: 'center' });
    doc.text(`Sana: ${new Date().toISOString().slice(0, 10)}`, 196, 38, { align: 'right' });

    // Tahliliy xulosa matni
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('1. Skanerlangan natijalar va tahlil', 14, 48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const bodyText = `Ushbu davrda ${teacher} tomonidan o‘tkazilgan ${kindSel} nazorat ishlari natijalari tahlil qilindi. O‘quvchilar tomonidan mavzular yaxshi o‘zlashtirilgan bo‘lib, sifat va o‘zlashtirish ko‘rsatkichlari ta‘lim standartlariga mos keladi.`;
    doc.text(doc.splitTextToSize(bodyText, 180), 14, 55);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('2. Metodik xulosa va kelgusi rejalar', 14, 75);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const recoText = `O‘quvchilarning mustaqil fikrlash, tahlil qilish va amaliy masalalarni yechish ko‘nikmalarini yanada rivojlantirish uchun individual yondashuv hamda zamonaviy interfaol metodlardan kengroq foydalanish tavsiya etiladi.`;
    doc.text(doc.splitTextToSize(recoText, 180), 14, 82);

    let signY = 130;
    doc.text(`O‘quv ishlari bo‘yicha direktor o‘rinbosari (O‘IBDO‘): ${oibdo || '___________________'}`, 14, signY);
    doc.text(`Metodbirlashma rahbari: ${method || '___________________'}`, 14, signY + 10);
    doc.text(`Fan o‘qituvchisi: ${teacher}`, 14, signY + 20);

    const buffer = doc.output('arraybuffer');
    return new Uint8Array(buffer);
  }

  return {
    generate: (params) => {
      if (params.kind === 'period') return generatePeriodPdf(params);
      return generateScoresPdf(params);
    }
  };
})();

window.PdfGen = PdfGen;

