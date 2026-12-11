/**
 * thaksa-and-79.js
 * Authentic Thai Maha Thaksa (มหาทักษา), 7-Digit 9-Base (เลข 7 ตัว 9 ฐาน),
 * and 4-Science Daily 3-Line Narrative Summary Engine
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});

  // Maha Thaksa 8 positions clockwise starting at Sunday (NE)
  const THAKSA_ORDER = [
    { key: 'อาทิตย์', num: 1, dir: 'ตะวันออกเฉียงเหนือ', shortDir: 'ตอ.เหนือ' },
    { key: 'จันทร์', num: 2, dir: 'ตะวันออก', shortDir: 'ตะวันออก' },
    { key: 'อังคาร', num: 3, dir: 'ตะวันออกเฉียงใต้', shortDir: 'ตอ.ใต้' },
    { key: 'พุธกลางวัน', num: 4, dir: 'ทิศใต้', shortDir: 'ใต้' },
    { key: 'เสาร์', num: 7, dir: 'ตะวันตกเฉียงใต้', shortDir: 'ตต.ใต้' },
    { key: 'พฤหัสบดี', num: 5, dir: 'ทิศตะวันตก', shortDir: 'ตะวันตก' },
    { key: 'พุธกลางคืน', num: 8, dir: 'ตะวันตกเฉียงเหนือ', shortDir: 'ตต.เหนือ' },
    { key: 'ศุกร์', num: 6, dir: 'ทิศเหนือ', shortDir: 'เหนือ' }
  ];

  const THAKSA_ROLES = ['บริวาร', 'อายุ', 'เดช', 'ศรี', 'มูละ', 'อุตสาหะ', 'มนตรี', 'กาลกิณี'];

  const THAKSA_ROLE_DESC = {
    'บริวาร': 'เด่นเรื่องทีมงาน คนรอบข้าง การประสานงาน และการสร้างเครือข่าย',
    'อายุ': 'เด่นเรื่องสุขภาพ ความมั่นคง งานระยะยาว และความสม่ำเสมอ',
    'เดช': 'เด่นเรื่องอำนาจ บารมี การนำเสนอ การตัดสินใจ และความก้าวหน้าในงาน',
    'ศรี': 'เด่นเรื่องโชคลาภ เสน่ห์ การเงิน ปิดดีล และความราบรื่นเป็นพิเศษ',
    'มูละ': 'เด่นเรื่องทรัพย์สิน การวางแผนการเงิน การลงทุน และรากฐานชีวิต',
    'อุตสาหะ': 'เด่นเรื่องความขยัน เริ่มต้นโปรเจกต์ใหม่ และผลักดันงานค้างให้จบ',
    'มนตรี': 'เด่นเรื่องผู้ใหญ่เมตตา ขอความช่วยเหลือ และได้รับคำปรึกษาที่ดี',
    'กาลกิณี': 'ควรชะลอเรื่องเสี่ยง หลีกเลี่ยงความขัดแย้ง และตรวจทานงานให้รอบคอบ'
  };

  /**
   * Compute Maha Thaksa 8-Direction Grid & Today's Role for User
   */
  function getMahaThaksa(wdIdx, userProfile) {
    const C = NE.Core;
    const todayWdName = C.WEEKDAYS_TH[wdIdx];
    const todayKey = todayWdName === 'พุธ' ? 'พุธกลางวัน' : todayWdName;
    const startIdx = THAKSA_ORDER.findIndex((x) => x.key === userProfile.birthDay);
    const safeStart = startIdx >= 0 ? startIdx : 3;
    const targetIdx = THAKSA_ORDER.findIndex((x) => x.key === todayKey);

    const cells = THAKSA_ORDER.map((item, idx) => {
      const role = THAKSA_ROLES[C.mod(idx - safeStart, 8)];
      return {
        ...item,
        role,
        isToday: item.key === todayKey,
        isKalakini: role === 'กาลกิณี'
      };
    });

    const todayRole = THAKSA_ROLES[C.mod(targetIdx - safeStart, 8)];
    const sri = cells.find((c) => c.role === 'ศรี');
    const dech = cells.find((c) => c.role === 'เดช');
    const montri = cells.find((c) => c.role === 'มนตรี');
    const kalakini = cells.find((c) => c.role === 'กาลกิณี');

    // Compass layout for 3x3 grid: NW(6), N(7), NE(0) / W(5), Center, E(1) / SW(4), S(3), SE(2)
    const compassOrder = [cells[6], cells[7], cells[0], cells[5], null, cells[1], cells[4], cells[3], cells[2]];

    return {
      todayRole,
      todayDesc: THAKSA_ROLE_DESC[todayRole],
      cells,
      compassOrder,
      sri,
      dech,
      montri,
      kalakini
    };
  }

  /**
   * Compute 7-Digit 9-Base (เลข 7 ตัว 9 ฐาน) Matrix for a given day + user profile
   */
  const SEVEN_HOUSES_ROW1 = ['อัตตะ', 'หินะ', 'ธนัง', 'ปิตา', 'มาตา', 'โภคา', 'มัชฌิมา'];
  const SEVEN_HOUSES_MEANING = [
    { good: 'ภพอัตตะ-ศุภะ เด่นเรื่องตัวตน ความมั่นใจ และการตัดสินใจด้วยตนเอง', warn: 'ระวังความใจร้อนหรือยึดความคิดตัวเองมากเกินไป' },
    { good: 'ภพหินะ-กัมมะ เหมาะกับการสะสางปัญหาเก่าและวางระบบงานให้รัดกุม', warn: 'ระวังอุปสรรคจุกจิกหรือความล่าช้าจากเอกสาร' },
    { good: 'ภพธนัง-ลาภะ เด่นเรื่องการเงิน รายรับ และการเจรจาผลประโยชน์', warn: 'ระวังรายจ่ายตามใจหรือการรับปากเรื่องเงินโดยไม่ตรวจสัญญา' },
    { good: 'ภพปิตา-ศุภะ เด่นเรื่องผู้ใหญ่สนับสนุน หัวหน้าเมตตา และชื่อเสียง', warn: 'ระวังความเห็นต่างกับผู้ใหญ่ ควรสื่อสารด้วยเหตุผล' },
    { good: 'ภพมาตา-พันธุ เด่นเรื่องครอบครัว ทีมงาน และความร่วมมือที่อบอุ่น', warn: 'ระวังภาระงานของผู้อื่นที่อาจดึงเวลาส่วนตัว' },
    { good: 'ภพโภคา-กัมมะ เด่นเรื่องทรัพย์สิน โครงการระยะยาว และความมั่นคง', warn: 'ระวังการลงทุนเร่งรีบโดยยังไม่ได้ศึกษาข้อมูลครบถ้วน' },
    { good: 'ภพมัชฌิมา-ลาภะ เด่นเรื่องความสมดุล การเดินทาง และการเจรจาต่อรอง', warn: 'ระวังความลังเล ทำให้เสียจังหวะในการปิดงานสำคัญ' }
  ];

  // Planetary power (กำลังพระเคราะห์) for digits 1..7 -> 6, 15, 8, 17, 19, 21, 10
  const PLANET_POWER = [0, 6, 15, 8, 17, 19, 21, 10];

  function getSevenNine(wdIdx, lunar, userProfile) {
    const C = NE.Core;
    // Thai planetary day number: Sun=1 .. Sat=7
    const dayNum = wdIdx + 1;
    // Thai lunar month mapped to 1..7 cycle
    const monthNum = C.mod(lunar.thaiMonth - 1, 7) + 1;
    // Year zodiac mapped to 1..7 cycle (ชวด=1 .. มะเมีย=7, มะแม=1 ..)
    const yearNum = C.mod(lunar.zodiacIdx, 7) + 1;

    const base1 = Array.from({ length: 7 }, (_, i) => C.mod(dayNum - 1 + i, 7) + 1);
    const base2 = Array.from({ length: 7 }, (_, i) => C.mod(monthNum - 1 + i, 7) + 1);
    const base3 = Array.from({ length: 7 }, (_, i) => C.mod(yearNum - 1 + i, 7) + 1);
    const base4 = base1.map((v, i) => v + base2[i] + base3[i]);
    const base5 = base4.map((v) => C.mod(v - 1, 7) + 1);
    const base6 = base5.map((v) => PLANET_POWER[v]);
    const base7 = base1.map((v, i) => C.mod(v + userProfile.birthWdIdx + i, 7) + 1);
    const base8 = base4.map((v, i) => C.mod(v + base7[i] - 1, 7) + 1);
    const base9 = base4.map((v, i) => C.mod(v + base5[i] + base8[i] - 1, 7) + 1);

    const activeCol = C.mod(lunar.lunarDay + userProfile.birthWdIdx, 7);
    const warnCol = C.mod(activeCol + 1, 7);

    return {
      houses: SEVEN_HOUSES_ROW1,
      rows: [
        { label: 'ฐาน 1 (วัน)', data: base1 },
        { label: 'ฐาน 2 (เดือน)', data: base2 },
        { label: 'ฐาน 3 (ปี)', data: base3 },
        { label: 'ฐาน 4 (รวม)', data: base4, bold: true },
        { label: 'ฐาน 5 (เศษ)', data: base5, extra: true },
        { label: 'ฐาน 6 (กำลัง)', data: base6, extra: true },
        { label: 'ฐาน 7 (จร)', data: base7, extra: true },
        { label: 'ฐาน 8 (สัมพันธ์)', data: base8, extra: true },
        { label: 'ฐาน 9 (สรุป)', data: base9, summary: true }
      ],
      activeCol,
      warnCol,
      activeHouse: SEVEN_HOUSES_ROW1[activeCol],
      warnHouse: SEVEN_HOUSES_ROW1[warnCol],
      activeSum: base4[activeCol],
      warnSum: base4[warnCol],
      goodText: `ดาวจรเด่นคอลัมน์ "${SEVEN_HOUSES_ROW1[activeCol]}" (ฐานรวม ${base4[activeCol]}) — ${SEVEN_HOUSES_MEANING[activeCol].good}`,
      warnText: `ระวังคอลัมน์ "${SEVEN_HOUSES_ROW1[warnCol]}" (ฐานรวม ${base4[warnCol]}) — ${SEVEN_HOUSES_MEANING[warnCol].warn}`
    };
  }

  /**
   * Combine all 4 Sciences into Overall Score, 4 Quick Metrics, and the 3-Line Daily Narrative Summary
   */
  function buildDailySynthesis(y, m, d, lunar, bazi, ne, thaksa, sevenNine, userProfile) {
    let score = ne.officer.score;
    if (thaksa.todayRole === 'ศรี' || thaksa.todayRole === 'เดช' || thaksa.todayRole === 'มนตรี') score += 5;
    if (bazi.tenGod.tone === 'good') score += 4;
    if (bazi.isHarmony) score += 3;
    if (ne.isPersonalClash) score -= 18;
    if (thaksa.todayRole === 'กาลกิณี') score -= 14;
    if (bazi.tenGod.tone === 'warn') score -= 5;
    score = Math.max(38, Math.min(98, score));

    const workVal =
      ne.isPersonalClash || thaksa.todayRole === 'กาลกิณี'
        ? { text: 'รอบคอบ', tone: 'tone-warn' }
        : thaksa.todayRole === 'เดช' || thaksa.todayRole === 'อุตสาหะ' || bazi.tenGod.name.includes('กัว')
        ? { text: 'เด่นมาก', tone: 'tone-good' }
        : { text: 'ราบรื่น', tone: 'tone-good' };

    const moneyVal =
      thaksa.todayRole === 'ศรี' || thaksa.todayRole === 'มูละ' || bazi.tenGod.name.includes('ใช้')
        ? { text: 'เด่นมาก', tone: 'tone-good' }
        : ne.officer.tier === 'caution'
        ? { text: 'ประคองตัว', tone: 'tone-warn' }
        : { text: 'ปานกลาง', tone: 'tone-blue' };

    const socialVal =
      thaksa.todayRole === 'มนตรี' || bazi.isHarmony || ne.isGoodDay
        ? { text: 'เกื้อหนุนดี', tone: 'tone-blue' }
        : { text: 'ปกติ', tone: 'tone-muted' };

    const cautionVal = ne.isPersonalClash
      ? { text: `ชงปี${userProfile.zodiac}`, tone: 'tone-err' }
      : thaksa.todayRole === 'กาลกิณี'
      ? { text: 'ตกกาลกิณี', tone: 'tone-err' }
      : ne.officer.tier === 'caution'
      ? { text: ne.officer.th.split(' ')[0], tone: 'tone-warn' }
      : { text: 'ไม่มีเกณฑ์หนัก', tone: 'tone-muted' };

    const goodHours = ne.daytimeHours
      .filter((h) => h.good)
      .slice(0, 2)
      .map((h) => `${h.label} น.`)
      .join(' และ ');
    const boostColor = ne.colors.money[0].name;
    const avoidColor = ne.colors.avoid[0].name;
    const rasiLabel = userProfile.unknownTime
      ? `ราศี${userProfile.rasi}`
      : `ราศี${userProfile.rasi} ลัคนา${userProfile.lakhana}`;

    // 3-Line Daily Narrative Summary (combining all 4 sciences + user's auto-calculated chart)
    const line1 = `ภาพรวมวัน${ne.wdTh}ที่ ${d} ${NE.Core.MONTHS_TH[m - 1]} (${lunar.phaseLabel}) น่ำเอี๊ยงตรงกับ${ne.officer.th} เหมาะแก่การ${ne.officer.doList.slice(0, 2).join('และ')} แต่ควรงดเว้นเรื่อง${ne.officer.dontList[0]}`;
    const line2 = `สำหรับดวง${rasiLabel} (ดิถี${userProfile.dayMaster}) ปาจื่อวันให้เกณฑ์ "${bazi.tenGod.name}" ผสานมหาทักษาตกภูมิ "${thaksa.todayRole}" และเลข 7 ตัว 9 ฐานเด่นภพ${sevenNine.activeHouse}`;
    const wealthDir = ne.directions.wealth.startsWith('ทิศ') ? ne.directions.wealth : `ทิศ${ne.directions.wealth}`;
    const line3 = ne.isPersonalClash
      ? `ข้อควรระวัง: วันนี้ชงกับปี${userProfile.zodiac}ของคุณ แนะนำเดินเกมอย่างรอบคอบ เลี่ยงการเสี่ยงหนัก และเสริมพลังด้วยสี${boostColor} (เลี่ยงสี${avoidColor}) ช่วงเวลาดีคือ ${goodHours || '07-09 น.'}`
      : `แนวทางลงมือทำ: ใช้ช่วงยามมงคล ${goodHours || '07-09 น.'} สำหรับงานสำคัญหรือการเจรจา เสริมดวงด้วยโทนสี${boostColor} (เลี่ยงสี${avoidColor}) และรับพลังดีจาก${wealthDir}`;

    return {
      score,
      metrics: [
        { label: 'การงาน', ...workVal },
        { label: 'การเงิน / โชค', ...moneyVal },
        { label: 'เจรจา / ผู้ใหญ่', ...socialVal },
        { label: 'ข้อควรระวัง', ...cautionVal }
      ],
      summaryLines: [line1, line2, line3],
      summaryHtml: `${line1}<br/>${line2}<br/>${line3}`
    };
  }

  NE.ThaiAstro = {
    THAKSA_ORDER,
    THAKSA_ROLES,
    THAKSA_ROLE_DESC,
    getMahaThaksa,
    getSevenNine,
    buildDailySynthesis
  };
})(window);
