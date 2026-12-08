/**
 * nam-eiang-engine.js
 * Authentic Nam Eiang / Tong Shu (通勝) daily almanac engine:
 * - 12 Day Officers (建除十二神) -> Do (宜) / Don't (忌) & Day Rating
 * - Daily Zodiac Clash (ชงประจำวัน) & Three Killings Direction (ทิศชง)
 * - Lucky Directions (ทิศโชคลาภ / อุปถัมภ์ / เทพเจ้าความสุข) from Day Stem
 * - 12 Double-Hours Yellow Path Auspicious Hours (ยามมงคล)
 * - Daily Auspicious Colors (สีมงคลประจำวัน)
 * - Iconic Nam Eiang Lucky Number Footer Strip (เลขนำโชคท้ายแผ่น)
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});

  // 12 Day Officers (建除十二神) indexed by (dayBranch - monthBranch) mod 12
  const TWELVE_OFFICERS = [
    {
      ch: '建', th: 'วันเจี้ยน (ก่อตั้ง)', tier: 'good', score: 82,
      doList: ['เริ่มแผนงานใหม่', 'เจรจาธุรกิจ', 'ออกเดินทาง', 'พบผู้ใหญ่'],
      dontList: ['ขุดดิน/ลงเสาเอก', 'เปิดเรือ/เดินทางไกลทางน้ำ', 'แต่งงาน']
    },
    {
      ch: '除', th: 'วันฉู (ขจัดอุปสรรค)', tier: 'good', score: 84,
      doList: ['สะสางงานค้าง', 'จัดบ้าน/โต๊ะทำงาน', 'รักษาสุขภาพ', 'ตัดผม/เริ่มสิ่งใหม่'],
      dontList: ['แต่งงาน', 'เปิดกิจการใหญ่', 'กู้ยืมเงิน']
    },
    {
      ch: '滿', th: 'วันหม่าน (สมบูรณ์พูนสุข)', tier: 'great', score: 89,
      doList: ['เซ็นสัญญา', 'เปิดร้าน/เปิดกิจการ', 'จัดงานเลี้ยง', 'เก็บเกี่ยวผลประโยชน์'],
      dontList: ['ขึ้นศาล/ฟ้องร้อง', 'ผ่าตัดไม่เร่งด่วน', 'ลงเสาเอก']
    },
    {
      ch: '平', th: 'วันผิง (ราบรื่นสมดุล)', tier: 'neutral', score: 74,
      doList: ['ซ่อมแซมปรับปรุง', 'วางแผนการเงิน', 'ทำบุญไหว้พระ', 'ทำงานประจำให้เรียบร้อย'],
      dontList: ['ลงทุนเสี่ยงสูง', 'ย้ายบ้าน', 'แต่งงาน']
    },
    {
      ch: '定', th: 'วันติ้ง (มั่นคงแน่วแน่)', tier: 'great', score: 88,
      doList: ['ตกลงเซ็นสัญญา', 'หมั้นหมาย/แต่งงาน', 'รับตำแหน่งใหม่', 'เจรจาปิดดีล'],
      dontList: ['ฟ้องร้องคดีความ', 'เดินทางไกลกะทันหัน', 'รื้อถอน']
    },
    {
      ch: '執', th: 'วันจื๋อ (ยึดมั่น/ก่อสร้าง)', tier: 'good', score: 80,
      doList: ['วางแผนระยะยาว', 'ทำสัญญาธุรกิจ', 'เริ่มต้นโครงการ', 'เก็บออมลงทุน'],
      dontList: ['ย้ายบ้าน', 'ออกเดินทางไกล', 'เปิดโกดัง/จ่ายเงินก้อนใหญ่']
    },
    {
      ch: '破', th: 'วันพั่ว (แตกหัก/ควรระวัง)', tier: 'caution', score: 56,
      doList: ['รื้อถอน/เคลียร์ของเก่า', 'ตรวจเช็กจุดบกพร่อง', 'รักษาโรค', 'ทำงานเบื้องหลัง'],
      dontList: ['แต่งงาน', 'เซ็นสัญญาใหญ่', 'เปิดกิจการ', 'ขึ้นบ้านใหม่']
    },
    {
      ch: '危', th: 'วันเว่ย (ระมัดระวัง)', tier: 'caution', score: 62,
      doList: ['ไหว้พระขอพร', 'วางแผนสำรอง', 'จัดระเบียบเอกสาร', 'ปรึกษาผู้เชี่ยวชาญ'],
      dontList: ['ปีนป่าย/กิจกรรมเสี่ยง', 'เดินทางไกลยามวิกาล', 'เสี่ยงโชคหนัก']
    },
    {
      ch: '成', th: 'วันเฉิง (สำเร็จสมหวัง)', tier: 'great', score: 92,
      doList: ['เปิดกิจการ', 'แต่งงาน/ขึ้นบ้านใหม่', 'เซ็นสัญญาสำคัญ', 'ปิดดีลขาย'],
      dontList: ['ทะเลาะเบาะแว้ง', 'ฟ้องร้องขึ้นศาล', 'รื้อถอน']
    },
    {
      ch: '收', th: 'วันโซว (เก็บเกี่ยวทรัพย์)', tier: 'good', score: 83,
      doList: ['ทวงถาม/รับเงิน', 'สรุปยอดการเงิน', 'ทำบุญเสริมบารมี', 'เจรจาการค้า'],
      dontList: ['ออกงานศพ', 'เริ่มก่อสร้างใหม่', 'ผ่าตัดไม่เร่งด่วน']
    },
    {
      ch: '開', th: 'วันไค (เปิดทางมงคล)', tier: 'great', score: 90,
      doList: ['เปิดธุรกิจ/เปิดตัวสินค้า', 'เดินทาง', 'นัดประชุมใหญ่', 'ขอพรสิ่งศักดิ์สิทธิ์'],
      dontList: ['ขุดดิน/ฝังศพ', 'ทะเลาะวิวาท', 'ค้ำประกัน']
    },
    {
      ch: '閉', th: 'วันปี้ (ปิด/พักสะสมพลัง)', tier: 'neutral', score: 68,
      doList: ['เก็บออม/ปิดบัญชี', 'พักผ่อนฟื้นฟู', 'ซ่อมแซมรั่วไหล', 'วางแผนเงียบ ๆ'],
      dontList: ['เปิดกิจการใหม่', 'ขึ้นบ้านใหม่', 'เจรจาเรื่องใหญ่']
    }
  ];

  // Authentic Lucky Directions mapped by Day Heavenly Stem (0=甲 .. 9=癸)
  const DIRECTIONS_BY_STEM = [
    { wealth: 'ตอ.เฉียงเหนือ', noble: 'ตอ.เฉียงใต้', joy: 'ตอ.เฉียงเหนือ' }, // 甲
    { wealth: 'ตอ.เฉียงเหนือ', noble: 'ตอ.เฉียงใต้', joy: 'ตต.เฉียงเหนือ' }, // 乙
    { wealth: 'ทิศตะวันตก', noble: 'ทิศตะวันออก', joy: 'ตต.เฉียงใต้' },      // 丙
    { wealth: 'ทิศตะวันตก', noble: 'ทิศตะวันออก', joy: 'ทิศใต้' },           // 丁
    { wealth: 'ทิศเหนือ', noble: 'ทิศเหนือ', joy: 'ตอ.เฉียงใต้' },          // 戊
    { wealth: 'ทิศเหนือ', noble: 'ทิศใต้', joy: 'ตอ.เฉียงเหนือ' },          // 己
    { wealth: 'ทิศตะวันออก', noble: 'ตต.เฉียงใต้', joy: 'ตต.เฉียงเหนือ' },  // 庚
    { wealth: 'ทิศตะวันออก', noble: 'ตต.เฉียงใต้', joy: 'ตต.เฉียงใต้' },    // 辛
    { wealth: 'ทิศใต้', noble: 'ตต.เฉียงเหนือ', joy: 'ทิศใต้' },            // 壬
    { wealth: 'ทิศใต้', noble: 'ทิศตะวันตก', joy: 'ตอ.เฉียงใต้' }           // 癸
  ];

  // Three Killings / Clash Direction by Day Earthly Branch (0=子..11=亥)
  // 申子辰 (8,0,4) -> South, 寅午戌 (2,6,10) -> North, 巳酉丑 (5,9,1) -> East, 亥卯未 (11,3,7) -> West
  function getClashDirection(branchIdx) {
    if ([8, 0, 4].includes(branchIdx)) return 'ทิศใต้';
    if ([2, 6, 10].includes(branchIdx)) return 'ทิศเหนือ';
    if ([5, 9, 1].includes(branchIdx)) return 'ทิศตะวันออก';
    return 'ทิศตะวันตก';
  }

  // Yellow Path (黃道六神) starting offsets by Day Branch % 6
  // Good positions in the 12-hour officer cycle: 0 (青龍), 1 (明堂), 4 (金匱), 5 (天德), 7 (玉堂), 10 (司命)
  const GOOD_HOUR_OFFSETS = new Set([0, 1, 4, 5, 7, 10]);
  const YELLOW_PATH_START = [0, 2, 4, 6, 8, 10]; // Zi/Wu->0, Chou/Wei->2, Yin/Shen->4, Mao/You->6, Chen/Xu->8, Si/Hai->10

  // Thai Daily Auspicious Colors by Weekday (0=Sun..6=Sat)
  const WEEKDAY_COLORS = {
    0: {
      work: [{ name: 'ชมพู', hex: '#ec4899' }, { name: 'แดง', hex: '#ef4444' }],
      money: [{ name: 'เขียว', hex: '#16a34a' }, { name: 'ดำ', hex: '#1f2937' }],
      support: [{ name: 'เทา', hex: '#6b7280' }],
      avoid: [{ name: 'น้ำเงิน', hex: '#2563eb' }, { name: 'ฟ้า', hex: '#38bdf8' }]
    },
    1: {
      work: [{ name: 'เขียว', hex: '#22c55e' }, { name: 'เหลือง', hex: '#eab308' }],
      money: [{ name: 'ส้ม', hex: '#f97316' }, { name: 'ม่วง', hex: '#9333ea' }],
      support: [{ name: 'ฟ้า', hex: '#38bdf8' }],
      avoid: [{ name: 'แดง', hex: '#ef4444' }]
    },
    2: {
      work: [{ name: 'ม่วง', hex: '#9333ea' }, { name: 'ดำ', hex: '#1f2937' }],
      money: [{ name: 'ส้ม', hex: '#f97316' }, { name: 'ทอง', hex: '#d97706' }],
      support: [{ name: 'แดง', hex: '#ef4444' }],
      avoid: [{ name: 'ขาว', hex: '#f3f4f6' }, { name: 'เหลืองอ่อน', hex: '#fef08a' }]
    },
    3: {
      work: [{ name: 'ส้ม', hex: '#f97316' }, { name: 'น้ำตาล', hex: '#92400e' }],
      money: [{ name: 'เทา', hex: '#6b7280' }, { name: 'ฟ้า', hex: '#38bdf8' }],
      support: [{ name: 'เหลือง', hex: '#eab308' }],
      avoid: [{ name: 'ชมพู', hex: '#ec4899' }]
    },
    4: {
      work: [{ name: 'ฟ้า', hex: '#38bdf8' }, { name: 'น้ำเงิน', hex: '#2563eb' }],
      money: [{ name: 'แดง', hex: '#ef4444' }, { name: 'ขาว', hex: '#f3f4f6' }],
      support: [{ name: 'เขียว', hex: '#22c55e' }],
      avoid: [{ name: 'ม่วง', hex: '#9333ea' }, { name: 'ดำ', hex: '#1f2937' }]
    },
    5: {
      work: [{ name: 'ขาว', hex: '#f3f4f6' }, { name: 'เหลือง', hex: '#eab308' }],
      money: [{ name: 'ชมพู', hex: '#ec4899' }, { name: 'เขียว', hex: '#22c55e' }],
      support: [{ name: 'ส้ม', hex: '#f97316' }],
      avoid: [{ name: 'ดำ', hex: '#1f2937' }, { name: 'เทาเข้ม', hex: '#4b5563' }]
    },
    6: {
      work: [{ name: 'เทา', hex: '#6b7280' }, { name: 'น้ำตาล', hex: '#92400e' }],
      money: [{ name: 'ฟ้า', hex: '#38bdf8' }, { name: 'แดง', hex: '#ef4444' }],
      support: [{ name: 'ชมพู', hex: '#ec4899' }],
      avoid: [{ name: 'เขียว', hex: '#22c55e' }]
    }
  };

  /**
   * Compute full Nam Eiang daily sheet data for (y, m, d)
   */
  function getNamEiangForDate(y, m, d, lunar, bazi, userProfile) {
    const C = NE.Core;
    const wdIdx = C.mod(lunar.jdn + 1, 7); // 0=Sun..6=Sat

    // 12 Day Officer
    const officerIdx = C.mod(bazi.dayBranchIdx - bazi.monthBranchIdx, 12);
    const officer = TWELVE_OFFICERS[officerIdx];

    // Daily Clash Zodiac (opposite branch +6)
    const clashBranchIdx = C.mod(bazi.dayBranchIdx + 6, 12);
    const clashZodiac = C.ZODIACS_TH[clashBranchIdx];
    const clashAnimal = C.ZODIAC_ANIMALS[clashBranchIdx];
    const clashDir = getClashDirection(bazi.dayBranchIdx);
    const isPersonalClash = clashBranchIdx === userProfile.zodiacIdx;

    // Lucky Directions from Day Stem
    const directions = DIRECTIONS_BY_STEM[bazi.dayStemIdx];

    // 6 Daytime Double-Hours (05-07 Mao .. 15-17 Shen -> branchIdx 3..8) for crisp display
    const ypStart = YELLOW_PATH_START[bazi.dayBranchIdx % 6];
    const daytimeHours = [
      { branchIdx: 3, label: '05-07' },
      { branchIdx: 4, label: '07-09' },
      { branchIdx: 5, label: '09-11' },
      { branchIdx: 6, label: '11-13' },
      { branchIdx: 7, label: '13-15' },
      { branchIdx: 8, label: '15-17' }
    ].map((h) => ({
      label: h.label,
      branch: C.BRANCHES[h.branchIdx].ch,
      good: GOOD_HOUR_OFFSETS.has(C.mod(h.branchIdx - ypStart, 12))
    }));

    // Daily Auspicious Colors
    const colors = WEEKDAY_COLORS[wdIdx];

    // Iconic Nam Eiang Lucky Numbers (deterministic from JDN + lunarDay + stem/branch)
    const isDrawDay = d === 1 || d === 16;
    const luckyDigits = [];
    let seed = lunar.jdn * 17 + lunar.lunarDay * 31 + bazi.dayStemIdx * 7 + bazi.dayBranchIdx * 11;
    while (luckyDigits.length < 4) {
      const cand = C.mod(seed, 10);
      if (!luckyDigits.includes(cand)) luckyDigits.push(cand);
      seed = Math.floor(seed / 3) + 19 + luckyDigits.length * 7;
    }
    const luckyPairs = [
      `${luckyDigits[0]}${luckyDigits[1]}`,
      `${luckyDigits[1]}${luckyDigits[2]}`,
      `${luckyDigits[0]}${luckyDigits[2]}${luckyDigits[3]}`
    ];

    const isGoodDay = officer.tier === 'great' || officer.tier === 'good';
    const isRedNumber = wdIdx === 0 || lunar.isHoliday || lunar.isWanPhra || lunar.isChineseSpecial;

    // Red chop seal character
    let chopChar = '平';
    if (isPersonalClash || officer.tier === 'caution') chopChar = '沖';
    else if (lunar.isWanPhra) chopChar = '佛';
    else if (officer.tier === 'great') chopChar = '吉';
    else if (officer.tier === 'good') chopChar = '福';

    return {
      wdIdx,
      wdTh: C.WEEKDAYS_TH[wdIdx],
      wdEn: C.WEEKDAYS_EN[wdIdx],
      wdCn: C.WEEKDAYS_CN[wdIdx],
      officer,
      isGoodDay,
      isRedNumber,
      clashBranchIdx,
      clashZodiac,
      clashAnimal,
      clashDir,
      isPersonalClash,
      directions,
      daytimeHours,
      colors,
      isDrawDay,
      luckyDigits,
      luckyPairs,
      chopChar
    };
  }

  NE.NamEiangAlmanac = {
    TWELVE_OFFICERS,
    WEEKDAY_COLORS,
    getNamEiangForDate
  };
})(window);
