'use strict';
/* Qo'llanma: yangi baholash tartibi, ilovadan foydalanish, savol-javob */
const GUIDE = [
  { t: '📖 Yangi baholash tartibi', items: [
    ['Asosiy hujjat', 'Maktabgacha va maktab ta’limi vazirining 2025-yil 4-fevraldagi 1-mh-son buyrug‘i (Adliya vazirligida 2025-yil 5-fevralda 2117-2 raqami bilan ro‘yxatdan o‘tgan). Unga ko‘ra reyting tizimi 5–11-sinflarga kengaytirilgan va formativ hamda summativ baholash joriy etilgan. Yangi tizimga o‘tgan maktablar ro‘yxatini vazirlik tasdiqlaydi.'],
    ['100 ballik tizim (chorak bahosi)', 'Formativ baholash — 10 ball (o‘qituvchi)\nBSB (bob bo‘yicha summativ) — 50 ball (o‘qituvchi)\nCHSB (chorak yakuniy summativ) — 40 ball (o‘qituvchi yoki vazirlik)\nJami: 100 ball.'],
    ['Formativ baholash', 'Dars davomida 1 dan 10 gacha ball qo‘yiladi, davr bahosi — o‘rtacha arifmetik qiymat. Har bir o‘quvchi chorakda (yoki yarim yil/yilda, fan soatiga qarab) kamida 4 marta baholanishi kerak. Mezonlarni o‘qituvchi fan va haftalik soatga qarab belgilaydi.'],
    ['BSB nechta o‘tkaziladi', 'Haftalik 1–2 soat — 1 marta\nHaftalik 3–4 soat — 2 marta\nHaftalik 5 va undan ko‘p soat — 3 marta\nYozma, amaliy, laboratoriya, loyiha, ijodiy va og‘zaki topshiriqlar hisobga olinadi. BSB jami 50 ballga to‘g‘ri keladi, shuning uchun bitta BSB maksimal bali sinfdan sinfga farq qilishi mumkin (masalan, 50, 25+25).'],
    ['CHSB', 'Chorak (yarim yil, yil) oxirida, fan soatiga qarab 1 marta o‘tkaziladi. Sinfda bir kunda 3 tadan ortiq fandan summativ baholash o‘tkazilmaydi. Vazirlik uni markazlashtirishi mumkin.'],
    ['Ball → baho', '86–100 ball — «5»\n66–85 ball — «4»\n30–65 ball — «3»\n0–29 ball — «2»\nBu oraliqlar hujjatda yillik jami ball uchun berilgan.'],
    ['Qayta topshirish', 'Sababli sabab bilan (hujjat bilan tasdiqlangan kasallik, yo‘l hodisasi, yaqin qarindosh vafoti, olimpiadada ishtirok, chet elda bo‘lish va h.k.) qatnashmagan yoki topshirolmagan o‘quvchi qayta topshirganda to‘plagan bali to‘liq saqlanadi.\nSababsiz, qoidabuzarlik bilan yoki 30% dan past natija olgan bo‘lsa — qayta topshirish mumkin, lekin maksimal ball 65% bilan cheklanadi.'],
    ['Halollik qoidasi', 'Summativ baholashda xonadan chiqish, gaplashish, ko‘chirish, ruxsat etilmagan material yoki qurilma (telefon ham) ishlatish taqiqlanadi. Kalkulyatorga fan o‘qituvchisi ruxsat berishi mumkin.'],
  ]},
  { t: '📱 Ilovadan foydalanish', items: [
    ['1. Ro‘yxatdan o‘tish va fan faollashtirish', 'Ilovaga kiring yoki ro‘yxatdan o‘ting. Har bir fan alohida litsenziya bilan ishlaydi: «Hisobim (fanlar holati)» bo‘limida fanni tanlab, tarifni belgilang va so‘rov yuboring. To‘lovdan keyin admin tasdiqlaydi.'],
    ['2. Maktab va sinf ma’lumotlari', 'Bosh ekranda maktab nomi, o‘qituvchi, fan, test turi (BSB/CHSB), chorak, sinf va harfni kiriting. Ma’lumotlar profilingizda saqlanadi va boshqa foydalanuvchi bilan aralashmaydi.'],
    ['3. O‘quvchilar bazasi', '«O‘quvchilar bazasi» bo‘limida ro‘yxatni qo‘lda kiriting yoki eMaktabdan yuklangan .xls faylni import qiling. Keyingi safar sinfni tanlasangiz ro‘yxat o‘zi chiqadi.'],
    ['4. Ball kiritish', 'Savollar sonini va har bir savol maksimal balini kiriting, so‘ng o‘quvchilar ballarini yozing. Jami ball, foiz va baho avtomatik hisoblanadi. Ilova chegaralari: 30 dan past — «2», 66 dan past — «3», 85 gacha — «4», undan yuqori — «5».'],
    ['5. Hisobot (PDF)', 'Natijani PDF qilib yuklab oling: o‘quvchilar jadvali, statistika va diagramma bilan. Natijalar «Arxiv»da saqlanadi.'],
    ['6. Metodbirlashma hisoboti', 'Fan o‘qituvchilarining hisobotlaridan sinflar va fanlar kesimida jadval, tahlil, xulosa va tavsiyalar tayyorlanadi. Hozircha bu bo‘lim «yaqin orada» ko‘rinishida; tez orada ishga tushadi.'],
    ['7. Bir nechta qurilma', 'Bir hisob bilan telefon va kompyuterdan kirsangiz, ma’lumotlar bulut orqali sinxronlanadi. Chiqishdan oldin menyudagi «Sinxronlash»ni bosib qo‘ying.'],
    ['8. Ilovani o‘rnatish', 'Menyudagi «Ilovani o‘rnatish» tugmasi orqali telefon ekraniga o‘rnating. iPhone’da Safari’da «Ulashish → Bosh ekranga qo‘shish».'],
  ]},
  { t: '❓ Tez-tez beriladigan savollar', items: [
    ['BSB maksimal bali har sinfda har xil bo‘lishi mumkinmi?', 'Ha. BSB umumiy 50 ball bo‘lib, fan soatiga qarab 1–3 ta BSBga bo‘linadi (masalan 50, 25+25 yoki 20+20+10 loyiha). Ilovada har bir test uchun maksimal ballni o‘zingiz kiritasiz.'],
    ['Qaysi baho beriladi?', 'Chorak bahosi formativ (10) + BSB (50) + CHSB (40) yig‘indisiga ko‘ra: 86–100 → 5, 66–85 → 4, 30–65 → 3, 0–29 → 2.'],
    ['O‘quvchi kasal bo‘lib qatnashmadi, nima qilinadi?', 'Hujjat bilan tasdiqlangan sabab bo‘lsa, qayta topshiradi va olgan bali to‘liq hisoblanadi. Sababsiz bo‘lsa, eng ko‘pi 65% ball.'],
    ['Boshqa profilga kirsam ma’lumot aralashadimi?', 'Yo‘q. Har bir foydalanuvchining ro‘yxati va sozlamalari o‘zida qoladi; chiqishda ilova xotirani tozalaydi.'],
    ['Internet bo‘lmasa ishlaydimi?', 'Ball kiritish va hisoblash ishlaydi. PDF hisobot va sinxronlash uchun internet kerak.'],
    ['Ilova yangilanmay qoldi', 'Brauzerda Ctrl+F5 bosing yoki ilovani yopib qayta oching; menyu pastidagi versiya raqamini tekshiring.'],
  ]},
  { t: '💰 Ustama olish tartibi', items: [
    ['Asosiy hujjat', 'Vazirlar Mahkamasining 2024-yil 6-maydagi 263-son qarori va unga ilova «Sifatli ta’limni ta’minlashda ijobiy natijalarga erishayotgan umumiy o‘rta ta’lim maktablari rahbariyati hamda o‘qituvchilariga ustama berish tartibi to‘g‘risida»gi Nizom. Ustama baholashning yangi tizimi joriy etilgan maktablar rahbar va pedagog kadrlariga beriladi.'],
    ['Ustama miqdori va muddati', 'Tarif stavkasiga nisbatan 40 foizgacha. Ustama oylik maoshga qo‘shib to‘lanadi va baholash o‘tkazilgan o‘quv yilidan keyingi o‘quv yilidan (1-sentabrdan) boshlab bir kalendar yil davomida beriladi. Ustama olish uchun rahbar va pedagog kadrlar baholash o‘tkazilgan o‘quv yilida (I–IV choraklar) to‘liq ishlagan bo‘lishi kerak.'],
    ['Maktablar qanday saralanadi', 'Ikki bosqichda, Monitoring guruhi tomonidan:\n1-bosqich — elektron jurnal ma’lumotlari bo‘yicha o‘quvchilarning barcha fanlar yillik o‘rtacha bahosi tahlil qilinadi va eng yaxshi natija ko‘rsatgan birinchi 20 foiz maktab tanlanadi.\n2-bosqich — tanlangan maktablar 100 ballik mezonlar bo‘yicha tahlil qilinadi.'],
    ['1-bosqich: yillik o‘rtacha baho → ball', 'O‘rtacha baho (olinishi mumkin bo‘lgan maksimal bahoga nisbatan foizda):\n86% va undan yuqori — 100 ball\n71–85% — 80 ball\n55–70% — 60 ball\n40–54% — 40 ball\n30–39% — 20 ball\n30% dan past — 0 ball\nBall teng bo‘lib, maktablar soni 20 foizdan oshib ketsa, choraklar davomida barqaror natija ko‘rsatganlari tanlanadi.'],
    ['2-bosqich: 100 ball mezonlari', '1) Targ‘ibot ishlari va BSB mezoni — 25 ball: stendlarda yangi tizim va sinflar reytingi haqida ma’lumot (2+3), BSB topshiriqlari va ularning mezonlari mavjudligi (5), o‘quvchilar ishlari mavjudligi (10), ishlarning mezon asosida tekshirilganligi (5).\n2) Baholash ishlari to‘g‘ri yo‘lga qo‘yilganligi — 25 ball: CHSB natijalarining haqqoniy qo‘yilgani (10), CHSB yig‘majildlari yuritilishi va natijalar tahlili (5), e-Maktabga BSB va CHSB natijalarining o‘z vaqtida kiritilishi (5), e-Maktabdan samarali foydalanish (5).\n3) Uslubiy birlashmalarda BSB tahlillari va loyiha ishlari — 20 ball: uslubiy birlashma yig‘majildida BSB tahlillari xulosalari (5), xulosalar asosida tavsiyalar (5), fanlar kesimida o‘quvchilar loyiha ishlarining mavjudligi (5) va mezon asosida baholanganligi (5).\n4) So‘rovnomalar — 30 ball: ota-onalar bilan tushuntirish ishlari (10), o‘qituvchilarning yangi tizimdan xabardorligi (10), o‘quvchilarning xabardorligi (10).'],
    ['Foiz qanday belgilanadi', 'Ikki bosqichda to‘plangan jami ballga qarab maktablar reytingi tuziladi:\nBirinchi 5 foiz maktab — 40% ustama\nKeyingi 10 foiz — 30%\nKeyingi 15 foiz — 20%\nTahlil qilingan qolgan maktablar — 10%\nRo‘yxat har o‘quv yili oxirida e’lon qilinadi.'],
    ['Diqqat: ballar bekor bo‘lishi', 'Baholar haqqoniy qo‘yilmaganligi (masalan, CHSB natijalari to‘g‘ri qo‘yilmagani) aniqlansa, maktabning barcha ballari bekor qilinadi va u ustama olinadigan maktablar ro‘yxatidan chiqariladi.'],
    ['Norozi bo‘lsa', 'Monitoring natijasidan norozi maktab Vazirlikdagi Apellyatsiya komissiyasiga shikoyat qilishi mumkin. Ariza ro‘yxatga olingandan boshlab 10 ish kuni ichida ko‘rib chiqiladi; qaror nusxasi 5 ish kuni ichida maktab rahbariga topshiriladi.'],
    ['Ilova bunda qanday yordam beradi', 'Ustama uchun muhim talablar — BSB/CHSB natijalarini aniq yuritish, ularni tahlil qilish va metodbirlashmada xulosa hamda tavsiyalar bilan muhokama qilish. Ilovadagi hisobotlar (tahlil, xulosa, tavsiyalar bilan PDF) shu yig‘majild materiallarini tayyorlashga yordam beradi. Natijalarni e-Maktabga o‘z vaqtida kiritishni unutmang — bu ham ball beradi.'],
  ]},
  { t: '📚 Manbalar', items: [
    ['Rasmiy hujjat', 'Vazirning 2025-yil 4-fevraldagi 1-mh buyrug‘i (Adliya vazirligi ro‘yxati: 2117-2, 05.02.2025) — 5–11-sinflar reyting tizimi to‘g‘risidagi nizomga o‘zgartirishlar (61- va 181–189-bandlar). Matn lex.uz saytida. Ustama bo‘limi: Vazirlar Mahkamasining 2024-yil 6-maydagi 263-son qarori va uning ilovasi. Eslatma: qoidalar maktabingiz yangi tizimga o‘tgan-o‘tmaganiga va yangi o‘quv yilidagi buyruqlarga qarab o‘zgarishi mumkin; shubha bo‘lsa, rasmiy matnni tekshiring.'],
  ]},
];
function openGuide() {
  const el = h('div', { class: 'screen' });
  const body = h('div', { class: 'content' });
  GUIDE.forEach((sec, si) => {
    body.append(h('h3', { text: sec.t, style: 'margin:14px 4px 8px' }));
    sec.items.forEach((it, i) => {
      const d = h('details', { class: 'card', style: 'margin-bottom:8px' });
      if (si === 0 && i === 1) d.open = true;
      d.append(h('summary', { text: it[0], style: 'font-weight:600;cursor:pointer' }));
      d.append(h('p', { text: it[1], style: 'white-space:pre-line;margin:10px 0 0;line-height:1.5' }));
      body.append(d);
    });
  });
  el.append(topbar('Qo‘llanma', 'Yangi baholash va ilova'), body);
  push(el);
}
