/**
 * bazi-engine.js
 * Authentic Four Pillars of Destiny (BaZi / 四柱八字) calculation engine
 * Computes Year, Month (via Solar Terms), Day (via JDN), Hour Pillars,
 * 5-Element balance, and Ten Gods (十神) vs User's Day Master
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});

  const ELEMENTS_ORDER = ['ไม้', 'ไฟ', 'ดิน', 'ทอง', 'น้ำ'];
  const ELEMENT_COLORS = {
    'ไม้': '#16a34a',
    'ไฟ': '#dc2626',
    'ดิน': '#d97706',
    'ทอง': '#64748b',
    'น้ำ': '#2563eb'
  };

  // Ten Gods names in Thai-Chinese BaZi terminology
  const TEN_GODS = {
    same_same: { name: 'ปี่เกียน (比肩)', meaning: 'พลังมิตรสหาย ความมุ่งมั่น และการพึ่งพาตนเอง', tone: 'neutral' },
    same_diff: { name: 'เกียบใช้ (劫財)', meaning: 'พลังการแข่งขันและเครือข่าย ระวังค่าใช้จ่ายจุกจิก', tone: 'warn' },
    gen_same: { name: 'เส็กซิ้ง (食神)', meaning: 'พลังความคิดสร้างสรรค์ ความราบรื่น และเสน่ห์', tone: 'good' },
    gen_diff: { name: 'เซียงกัว (傷官)', meaning: 'พลังการแสดงออกและไอเดียใหม่ ระวังคำพูดตรงเกินไป', tone: 'neutral' },
    ctrl_same: { name: 'เปียงใช้ (偏財)', meaning: 'พลังโชคลาภ การค้าขาย และโอกาสทางการเงิน', tone: 'good' },
    ctrl_diff: { name: 'เจียใช้ (正財)', meaning: 'พลังรายได้มั่นคง การบริหารทรัพย์ และปิดดีลงาน', tone: 'good' },
    ctrld_same: { name: 'ชิกสั่ว (七殺)', meaning: 'พลังความท้าทายและการตัดสินใจเด็ดขาด ระวังแรงกดดัน', tone: 'warn' },
    ctrld_diff: { name: 'เจียกัว (正官)', meaning: 'พลังหน้าที่การงาน ตำแหน่ง และความน่าเชื่อถือ', tone: 'good' },
    res_same: { name: 'เปียงอิ่ง (偏印)', meaning: 'พลังไหวพริบ การวิเคราะห์เชิงลึก และการเรียนรู้เฉพาะทาง', tone: 'neutral' },
    res_diff: { name: 'เจียอิ่ง (正印)', meaning: 'พลังผู้ใหญ่เมตตา ความรู้ และการสนับสนุนอุปถัมภ์', tone: 'good' }
  };

  function getTenGod(userStemIdx, targetStemIdx) {
    const C = NE.Core;
    const u = C.STEMS[userStemIdx];
    const t = C.STEMS[targetStemIdx];
    const uEl = ELEMENTS_ORDER.indexOf(u.element);
    const tEl = ELEMENTS_ORDER.indexOf(t.element);
    const diff = C.mod(tEl - uEl, 5);
    const samePol = u.polarity === t.polarity;

    if (diff === 0) return samePol ? TEN_GODS.same_same : TEN_GODS.same_diff;
    if (diff === 1) return samePol ? TEN_GODS.gen_same : TEN_GODS.gen_diff;
    if (diff === 2) return samePol ? TEN_GODS.ctrl_same : TEN_GODS.ctrl_diff;
    if (diff === 3) return samePol ? TEN_GODS.ctrld_same : TEN_GODS.ctrld_diff;
    return samePol ? TEN_GODS.res_same : TEN_GODS.res_diff;
  }

  /**
   * Compute full BaZi Four Pillars for a Gregorian date & hour (default 12:00 ICT)
   */
  function getBaZiForDate(y, m, d, hourICT, userProfile) {
    const C = NE.Core;
    const hour = Number.isFinite(hourICT) ? hourICT : 12;
    const jdn = C.gregorianToJDN(y, m, d);
    const jdUtc = jdn - 0.5 + (hour - 7) / 24;
    const sunLon = C.sunTropicalLongitude(jdUtc);

    // 1. Year Pillar (cuts at LiChun: Sun Longitude = 315°, ~Feb 4)
    let baziYear = y;
    if (m === 1 || (m === 2 && sunLon < 315 && sunLon > 270)) {
      baziYear = y - 1;
    }
    const yStemIdx = C.mod(baziYear - 4, 10);
    const yBranchIdx = C.mod(baziYear - 4, 12);

    // 2. Month Pillar (12 Solar Term Months: 315° = 寅 (index 2), every 30°)
    const solarMonthOrder = Math.floor(C.mod(sunLon - 315, 360) / 30); // 0=寅 .. 11=丑
    const mBranchIdx = C.mod(solarMonthOrder + 2, 12);
    // Five Tigers Escape (五虎遁) for Month Stem
    const mStemStart = (yStemIdx % 5) * 2 + 2;
    const mStemIdx = C.mod(mStemStart + solarMonthOrder, 10);

    // 3. Day Pillar (Exact JDN formula verified on 1900/2000/2024)
    const dayCycle = C.mod(jdn + 49, 60);
    const dStemIdx = dayCycle % 10;
    const dBranchIdx = dayCycle % 12;

    // 4. Hour Pillar (Five Rats Escape 五鼠遁)
    const hBranchIdx = C.mod(Math.floor((hour + 1) / 2), 12);
    const hStemStart = (dStemIdx % 5) * 2;
    const hStemIdx = C.mod(hStemStart + hBranchIdx, 10);

    const makePillar = (title, sIdx, bIdx) => ({
      title,
      stemIdx: sIdx,
      branchIdx: bIdx,
      stem: C.STEMS[sIdx],
      branch: C.BRANCHES[bIdx],
      label: `${C.STEMS[sIdx].ch}${C.BRANCHES[bIdx].ch}`
    });

    const pillars = [
      makePillar('เสาปี (年)', yStemIdx, yBranchIdx),
      makePillar('เสาเดือน (月)', mStemIdx, mBranchIdx),
      makePillar('เสาวัน (日)', dStemIdx, dBranchIdx),
      makePillar('เสายาม (時)', hStemIdx, hBranchIdx)
    ];

    // 5 Elements distribution across all 8 characters (weights: Day/Month slightly stronger)
    const counts = { 'ไม้': 0, 'ไฟ': 0, 'ดิน': 0, 'ทอง': 0, 'น้ำ': 0 };
    const weights = [1.0, 1.4, 1.3, 0.9];
    pillars.forEach((p, idx) => {
      counts[p.stem.element] += weights[idx];
      counts[p.branch.element] += weights[idx] * 1.1;
    });
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
    const elements = ELEMENTS_ORDER.map((el) => ({
      name: el,
      pct: Math.round((counts[el] / total) * 100),
      color: ELEMENT_COLORS[el]
    }));

    // Interaction with User's Day Master
    const tenGod = getTenGod(userProfile.stemIdx, dStemIdx);
    const isDayBranchClash = C.mod(userProfile.branchIdx + 6, 12) === dBranchIdx;
    const isYearZodiacClash = C.mod(userProfile.zodiacIdx + 6, 12) === dBranchIdx;
    // Six Harmonies pairs: (0,1), (2,11), (3,10), (4,9), (5,8), (6,7) -> sum mod 12 === 1
    const isHarmony = C.mod(userProfile.zodiacIdx + dBranchIdx, 12) === 1;

    return {
      pillars,
      yearStemIdx: yStemIdx,
      yearBranchIdx: yBranchIdx,
      monthStemIdx: mStemIdx,
      monthBranchIdx: mBranchIdx,
      dayStemIdx: dStemIdx,
      dayBranchIdx: dBranchIdx,
      dayGanZhi: `${C.STEMS[dStemIdx].ch}${C.BRANCHES[dBranchIdx].ch}日`,
      elements,
      tenGod,
      isDayBranchClash,
      isYearZodiacClash,
      isHarmony
    };
  }

  NE.BaZi = {
    ELEMENTS_ORDER,
    ELEMENT_COLORS,
    getTenGod,
    getBaZiForDate
  };
})(window);
