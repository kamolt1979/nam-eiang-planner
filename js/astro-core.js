/**
 * astro-core.js
 * Core astronomical, Thai/Chinese lunar calendar, and auto-profile calculation engine
 * (Zero dependencies — works offline, via file://, and on GitHub Pages)
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});

  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  const WEEKDAYS_TH = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const WEEKDAYS_EN = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const WEEKDAYS_CN = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  const MONTHS_TH = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const MONTHS_EN = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];
  const THAI_LUNAR_MONTHS = [
    '', 'เดือนอ้าย (๑)', 'เดือนยี่ (๒)', 'เดือนสาม (๓)', 'เดือนสี่ (๔)',
    'เดือนห้า (๕)', 'เดือนหก (๖)', 'เดือนเจ็ด (๗)', 'เดือนแปด (๘)',
    'เดือนเก้า (๙)', 'เดือนสิบ (๑๐)', 'เดือนสิบเอ็ด (๑๑)', 'เดือนสิบสอง (๑๒)'
  ];
  const CN_MONTH_NAMES = [
    '', '正月', '二月', '三月', '四月', '五月', '六月',
    '七月', '八月', '九月', '十月', '十一月', '臘月'
  ];
  const CN_DAY_NAMES = [
    '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
  ];

  const ZODIACS_TH = ['ชวด', 'ฉลู', 'ขาล', 'เถาะ', 'มะโรง', 'มะเส็ง', 'มะเมีย', 'มะแม', 'วอก', 'ระกา', 'จอ', 'กุน'];
  const ZODIAC_ANIMALS = ['หนู', 'วัว', 'เสือ', 'กระต่าย', 'มังกร', 'งูเล็ก', 'ม้า', 'แพะ', 'ลิง', 'ไก่', 'หมา', 'หมู'];

  const STEMS = [
    { ch: '甲', th: 'ไม้หยาง', short: 'ไม้+', element: 'ไม้', polarity: 'หยาง', color: '#16a34a' },
    { ch: '乙', th: 'ไม้หยิน', short: 'ไม้-', element: 'ไม้', polarity: 'หยิน', color: '#22c55e' },
    { ch: '丙', th: 'ไฟหยาง', short: 'ไฟ+', element: 'ไฟ', polarity: 'หยาง', color: '#dc2626' },
    { ch: '丁', th: 'ไฟหยิน', short: 'ไฟ-', element: 'ไฟ', polarity: 'หยิน', color: '#f97316' },
    { ch: '戊', th: 'ดินหยาง', short: 'ดิน+', element: 'ดิน', polarity: 'หยาง', color: '#b45309' },
    { ch: '己', th: 'ดินหยิน', short: 'ดิน-', element: 'ดิน', polarity: 'หยิน', color: '#d97706' },
    { ch: '庚', th: 'ทองหยาง', short: 'ทอง+', element: 'ทอง', polarity: 'หยาง', color: '#64748b' },
    { ch: '辛', th: 'ทองหยิน', short: 'ทอง-', element: 'ทอง', polarity: 'หยิน', color: '#94a3b8' },
    { ch: '壬', th: 'น้ำหยาง', short: 'น้ำ+', element: 'น้ำ', polarity: 'หยาง', color: '#1d4ed8' },
    { ch: '癸', th: 'น้ำหยิน', short: 'น้ำ-', element: 'น้ำ', polarity: 'หยิน', color: '#0284c7' }
  ];

  const BRANCHES = [
    { ch: '子', th: 'ชวด', element: 'น้ำ', polarity: 'หยาง', hours: '23:00-01:00' },
    { ch: '丑', th: 'ฉลู', element: 'ดิน', polarity: 'หยิน', hours: '01:00-03:00' },
    { ch: '寅', th: 'ขาล', element: 'ไม้', polarity: 'หยาง', hours: '03:00-05:00' },
    { ch: '卯', th: 'เถาะ', element: 'ไม้', polarity: 'หยิน', hours: '05:00-07:00' },
    { ch: '辰', th: 'มะโรง', element: 'ดิน', polarity: 'หยาง', hours: '07:00-09:00' },
    { ch: '巳', th: 'มะเส็ง', element: 'ไฟ', polarity: 'หยิน', hours: '09:00-11:00' },
    { ch: '午', th: 'มะเมีย', element: 'ไฟ', polarity: 'หยาง', hours: '11:00-13:00' },
    { ch: '未', th: 'มะแม', element: 'ดิน', polarity: 'หยิน', hours: '13:00-15:00' },
    { ch: '申', th: 'วอก', element: 'ทอง', polarity: 'หยาง', hours: '15:00-17:00' },
    { ch: '酉', th: 'ระกา', element: 'ทอง', polarity: 'หยิน', hours: '17:00-19:00' },
    { ch: '戌', th: 'จอ', element: 'ดิน', polarity: 'หยาง', hours: '19:00-21:00' },
    { ch: '亥', th: 'กุน', element: 'น้ำ', polarity: 'หยิน', hours: '21:00-23:00' }
  ];

  const THAI_RASIS = [
    'เมษ', 'พฤษภ', 'เมถุน', 'กรกฎ', 'สิงห์', 'กันย์',
    'ตุลย์', 'พิจิก', 'ธนู', 'มังกร', 'กุมภ์', 'มีน'
  ];

  const THAI_PROVINCES = [
    { key: 'bkk', name: 'กรุงเทพมหานคร', lat: 13.7563, lon: 100.5018 },
    { key: 'nbi', name: 'นนทบุรี', lat: 13.8621, lon: 100.5144 },
    { key: 'pte', name: 'ปทุมธานี', lat: 14.0208, lon: 100.5250 },
    { key: 'spk', name: 'สมุทรปราการ', lat: 13.5991, lon: 100.5998 },
    { key: 'cbi', name: 'ชลบุรี', lat: 13.3611, lon: 100.9847 },
    { key: 'ryg', name: 'ระยอง', lat: 12.6814, lon: 101.2816 },
    { key: 'aya', name: 'พระนครศรีอยุธยา', lat: 14.3532, lon: 100.5684 },
    { key: 'npt', name: 'นครปฐม', lat: 13.8196, lon: 100.0443 },
    { key: 'rbr', name: 'ราชบุรี', lat: 13.5283, lon: 99.8134 },
    { key: 'cnx', name: 'เชียงใหม่', lat: 18.7883, lon: 98.9853 },
    { key: 'cei', name: 'เชียงราย', lat: 19.9105, lon: 99.8406 },
    { key: 'lpg', name: 'ลำปาง', lat: 18.2888, lon: 99.4908 },
    { key: 'plk', name: 'พิษณุโลก', lat: 16.8211, lon: 100.2659 },
    { key: 'nsn', name: 'นครสวรรค์', lat: 15.7030, lon: 100.1372 },
    { key: 'nma', name: 'นครราชสีมา', lat: 14.9799, lon: 102.0978 },
    { key: 'kkc', name: 'ขอนแก่น', lat: 16.4419, lon: 102.8359 },
    { key: 'udn', name: 'อุดรธานี', lat: 17.4138, lon: 102.7872 },
    { key: 'ubn', name: 'อุบลราชธานี', lat: 15.2287, lon: 104.8564 },
    { key: 'brm', name: 'บุรีรัมย์', lat: 14.9930, lon: 103.1029 },
    { key: 'sni', name: 'สุราษฎร์ธานี', lat: 9.1382, lon: 99.3217 },
    { key: 'nst', name: 'นครศรีธรรมราช', lat: 8.4304, lon: 99.9631 },
    { key: 'hkt', name: 'ภูเก็ต', lat: 7.8804, lon: 98.3923 },
    { key: 'sgz', name: 'สงขลา / หาดใหญ่', lat: 7.0086, lon: 100.4747 },
    { key: 'trg', name: 'ตรัง', lat: 7.5594, lon: 99.6114 },
    { key: 'kbi', name: 'กระบี่', lat: 8.0863, lon: 98.9063 }
  ];

  function toThaiDigits(num) {
    const map = '๐๑๒๓๔๕๖๗๘๙';
    return String(num).replace(/\d/g, (d) => map[d]);
  }

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function gregorianToJDN(y, m, d) {
    const a = Math.floor((14 - m) / 12);
    const yr = y + 4800 - a;
    const mo = m + 12 * a - 3;
    return (
      d +
      Math.floor((153 * mo + 2) / 5) +
      365 * yr +
      Math.floor(yr / 4) -
      Math.floor(yr / 100) +
      Math.floor(yr / 400) -
      32045
    );
  }

  function formatDegMin(degInSign) {
    const d = Math.floor(degInSign);
    const m = Math.floor((degInSign - d) * 60);
    return `${d}°${String(m).padStart(2, '0')}'`;
  }

  /**
   * Tropical Ecliptic Longitude of the Sun (degrees 0..360) for a given UTC Julian Date
   */
  function sunTropicalLongitude(jdUtc) {
    const n = jdUtc - 2451545.0;
    const L = mod(280.460 + 0.9856474 * n, 360);
    const g = mod(357.528 + 0.9856003 * n, 360) * DEG2RAD;
    return mod(L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g), 360);
  }

  /**
   * Lahiri Ayanamsa (degrees) — standard Sidereal offset used in Thai/Vedic astrology
   */
  function lahiriAyanamsa(jdUtc) {
    const n = jdUtc - 2451545.0;
    return 23.853056 + (n / 365.25) * 0.013969;
  }

  /**
   * Jean Meeus (Astronomical Algorithms Ch. 49) — Accurate New Moon UTC Julian Date for lunation k
   * k = 0 corresponds to New Moon of Jan 6, 2000
   */
  function newMoonJD(k) {
    const T = k / 1236.85;
    const T2 = T * T;
    const T3 = T2 * T;
    const T4 = T3 * T;

    let JDE =
      2451550.09766 +
      29.530588861 * k +
      0.00015437 * T2 -
      0.000000150 * T3 +
      0.00000000073 * T4;

    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    const M = mod(2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3, 360) * DEG2RAD;
    const Mp = mod(201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4, 360) * DEG2RAD;
    const F = mod(160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4, 360) * DEG2RAD;
    const Om = mod(124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3, 360) * DEG2RAD;

    const corr =
      -0.40720 * Math.sin(Mp) +
      0.17241 * E * Math.sin(M) +
      0.01608 * Math.sin(2 * Mp) +
      0.01039 * Math.sin(2 * F) +
      0.00739 * E * Math.sin(Mp - M) -
      0.00514 * E * Math.sin(Mp + M) +
      0.00208 * E * E * Math.sin(2 * M) -
      0.00111 * Math.sin(Mp - 2 * F) -
      0.00057 * Math.sin(Mp + 2 * F) +
      0.00056 * E * Math.sin(2 * Mp + M) -
      0.00042 * Math.sin(3 * Mp) +
      0.00042 * E * Math.sin(M + 2 * F) +
      0.00038 * E * Math.sin(M - 2 * F) -
      0.00024 * E * Math.sin(2 * Mp - M) -
      0.00017 * Math.sin(Om);

    return JDE + corr;
  }

  /**
   * Convert UTC JD to local Thailand date JDN (UTC+7)
   */
  function jdUtcToLocalJdn(jdUtc) {
    return Math.floor(jdUtc + 7 / 24 + 0.5);
  }

  /**
   * Compute Thai & Chinese Lunar Date for any Gregorian (y, m, d)
   */
  function getLunarInfo(y, m, d) {
    const jdn = gregorianToJDN(y, m, d);
    const jdNoonUtc = jdn - 7 / 24; // 12:00 ICT in UTC

    // Estimate lunation k near this date
    const kApprox = Math.floor((jdNoonUtc - 2451550.09766) / 29.530588861);
    let k = kApprox;
    while (jdUtcToLocalJdn(newMoonJD(k + 1)) <= jdn) k++;
    while (jdUtcToLocalJdn(newMoonJD(k)) > jdn) k--;

    const nmStartJdn = jdUtcToLocalJdn(newMoonJD(k));
    const nmNextJdn = jdUtcToLocalJdn(newMoonJD(k + 1));
    const monthLength = nmNextJdn - nmStartJdn; // 29 or 30
    const lunarDay = jdn - nmStartJdn + 1; // 1..30

    // Thai Lunar Phase: Day 1..15 = ขึ้น 1..15 ค่ำ, Day 16..30 = แรม 1..15 ค่ำ
    const isWaxing = lunarDay <= 15;
    const phaseNum = isWaxing ? lunarDay : lunarDay - 15;
    const phaseLabel = isWaxing ? `ขึ้น ${phaseNum} ค่ำ` : `แรม ${phaseNum} ค่ำ`;

    // วันพระ (Wan Phra): ขึ้น 8 ค่ำ, ขึ้น 15 ค่ำ, แรม 8 ค่ำ, แรม 14/15 ค่ำ (last day of month)
    const isWanPhra =
      lunarDay === 8 ||
      lunarDay === 15 ||
      lunarDay === 23 ||
      lunarDay === monthLength;

    const isWanGon =
      lunarDay === 7 ||
      lunarDay === 14 ||
      lunarDay === 22 ||
      lunarDay === monthLength - 1;

    // Derive Chinese Lunar Month (1..12) using Sun's principal longitude at lunation midpoint
    // Winter Solstice (270°) always falls in Chinese Month 11 (十一月)
    const nmMidJd = newMoonJD(k) + 14.5;
    const sunLon = sunTropicalLongitude(nmMidJd);
    // Map sun longitude relative to Winter Solstice (270° -> Month 11)
    // 270°->11, 300°->12, 330°->1, 0°->2, ..., 240°->10
    const offsetFromWS = Math.floor(mod(sunLon - 255, 360) / 30);
    const cnMonth = ((offsetFromWS + 10) % 12) + 1;

    // Thai Lunar Month is traditionally cnMonth + 2 (e.g. Chinese Month 1 = Thai Month 3 มาฆบูชา, Month 10 = Thai Month 12 ลอยกระทง, Month 11 = Thai Month 1 อ้าย)
    const thaiMonth = ((cnMonth + 1) % 12) + 1;

    // Chinese year (turns at Chinese New Year: Month 1 Day 1)
    let cnYear = y;
    if (m <= 2 && cnMonth >= 11) cnYear = y - 1;
    const zodiacIdx = mod(cnYear - 4, 12);
    const stemYearIdx = mod(cnYear - 4, 10);

    // Moon visual icon
    let moonIcon = '🌔';
    if (lunarDay === 1 || lunarDay === monthLength) moonIcon = '🌑';
    else if (lunarDay <= 6) moonIcon = '🌒';
    else if (lunarDay <= 9) moonIcon = '🌓';
    else if (lunarDay <= 14) moonIcon = '🌔';
    else if (lunarDay === 15 || lunarDay === 16) moonIcon = '🌕';
    else if (lunarDay <= 21) moonIcon = '🌖';
    else if (lunarDay <= 24) moonIcon = '🌗';
    else moonIcon = '🌘';

    // Special Chinese / Thai Festival Detection
    const isChiuIk = lunarDay === 1;
    const isChapNgo = lunarDay === 15;
    let festival = '';
    let isHoliday = false;
    let isChineseSpecial = isChiuIk || isChapNgo;

    // Fixed Thai public holidays
    if (m === 1 && d === 1) { festival = 'วันขึ้นปีใหม่'; isHoliday = true; }
    else if (m === 4 && d === 6) { festival = 'วันจักรี'; isHoliday = true; }
    else if (m === 4 && d >= 13 && d <= 15) { festival = 'เทศกาลสงกรานต์'; isHoliday = true; }
    else if (m === 5 && d === 1) { festival = 'วันแรงงานแห่งชาติ'; isHoliday = true; }
    else if (m === 5 && d === 4) { festival = 'วันฉัตรมงคล'; isHoliday = true; }
    else if (m === 6 && d === 3) { festival = 'วันเฉลิมพระชนมพรรษาพระราชินี'; isHoliday = true; }
    else if (m === 7 && d === 28) { festival = 'วันเฉลิมพระชนมพรรษา ร.10'; isHoliday = true; }
    else if (m === 8 && d === 12) { festival = 'วันแม่แห่งชาติ'; isHoliday = true; }
    else if (m === 10 && d === 13) { festival = 'วันนวมินทรมหาราช'; isHoliday = true; }
    else if (m === 10 && d === 23) { festival = 'วันปิยมหาราช'; isHoliday = true; }
    else if (m === 12 && d === 5) { festival = 'วันพ่อแห่งชาติ'; isHoliday = true; }
    else if (m === 12 && d === 10) { festival = 'วันรัฐธรรมนูญ'; isHoliday = true; }
    else if (m === 12 && d === 31) { festival = 'วันสิ้นปี'; isHoliday = true; }

    // Major Chinese Lunar / Solar Festivals
    if (cnMonth === 1 && lunarDay === 1) { festival = '🏮 วันตรุษจีน (ชิวอิก)'; isChineseSpecial = true; isHoliday = true; }
    else if (cnMonth === 1 && lunarDay === 15) { festival = '🏮 เทศกาลหยวนเซียว (โคมไฟ)'; isChineseSpecial = true; }
    else if (m === 4 && (d === 4 || d === 5)) { festival = '🏮 เทศกาลเชงเม้ง'; isChineseSpecial = true; }
    else if (cnMonth === 5 && lunarDay === 5) { festival = '🏮 เทศกาลไหว้บ๊ะจ่าง'; isChineseSpecial = true; }
    else if (cnMonth === 7 && lunarDay === 15) { festival = '🏮 วันสารทจีน'; isChineseSpecial = true; }
    else if (cnMonth === 8 && lunarDay === 15) { festival = '🏮 เทศกาลไหว้พระจันทร์'; isChineseSpecial = true; }
    else if (cnMonth === 9 && lunarDay >= 1 && lunarDay <= 9) { festival = `🏮 เทศกาลกินเจ (วันที่ ${lunarDay})`; isChineseSpecial = true; }
    else if (m === 12 && (d === 21 || d === 22)) { festival = '🏮 วันตงจื้อ (ไหว้บัวลอย / เหมายัน)'; isChineseSpecial = true; }

    // Major Thai Buddhist Days
    if (!festival && thaiMonth === 3 && lunarDay === 15) { festival = '🪷 วันมาฆบูชา'; isHoliday = true; }
    else if (!festival && thaiMonth === 6 && lunarDay === 15) { festival = '🪷 วันวิสาขบูชา'; isHoliday = true; }
    else if (!festival && thaiMonth === 8 && lunarDay === 15) { festival = '🪷 วันอาสาฬหบูชา'; isHoliday = true; }
    else if (!festival && thaiMonth === 8 && lunarDay === 16) { festival = '🪷 วันเข้าพรรษา'; isHoliday = true; }
    else if (!festival && thaiMonth === 11 && lunarDay === 15) { festival = '🪷 วันออกพรรษา'; }
    else if (!festival && thaiMonth === 12 && lunarDay === 15) { festival = '🪷 วันลอยกระทง'; }

    if (!festival) {
      if (isWanPhra) festival = '🪷 วันพระ (ทำบุญ รักษาศีล)';
      else if (isChiuIk) festival = '🏮 วันชิวอิก (ไหว้เจ้า/รับพลังเดือนใหม่)';
      else if (isChapNgo) festival = '🏮 วันจับโหงว (ไหว้เจ้ากลางเดือน)';
      else if (isWanGon) festival = 'วันโกน • เตรียมทำบุญวันพระ';
    }

    return {
      jdn,
      lunarDay,
      monthLength,
      isWaxing,
      phaseNum,
      phaseLabel,
      thaiMonth,
      thaiMonthName: THAI_LUNAR_MONTHS[thaiMonth],
      cnMonth,
      cnMonthName: CN_MONTH_NAMES[cnMonth],
      cnDayChars: CN_DAY_NAMES[lunarDay] || `${lunarDay}`,
      cnFullChars: `${CN_MONTH_NAMES[cnMonth]}${CN_DAY_NAMES[lunarDay] || ''}`,
      cnShort: `จีน ${cnMonth}/${lunarDay}`,
      cnYear,
      yearGanZhi: `${STEMS[stemYearIdx].ch}${BRANCHES[zodiacIdx].ch}`,
      zodiacIdx,
      zodiacTh: ZODIACS_TH[zodiacIdx],
      moonIcon,
      isWanPhra,
      isWanGon,
      isChiuIk,
      isChapNgo,
      isChineseSpecial,
      isHoliday,
      festival
    };
  }

  /**
   * Auto-calculate User's Astrological Profile from Birth Date, Time, and Province
   * Computes: BaZi Day Master (ดิถี), Thai Sidereal Zodiac (ราศี), Sidereal Ascendant (ลัคนา),
   * Thai Maha Thaksa Birth Weekday, and Chinese Zodiac (ปีนักษัตร)
   */
  function computeUserProfile(input) {
    const birthDate = input.birthDate || '1992-11-28';
    const birthTime = input.birthTime || '09:30';
    const unknownTime = Boolean(input.unknownTime);
    const placeKey = input.placeKey || 'bkk';
    const place = THAI_PROVINCES.find((p) => p.key === placeKey) || THAI_PROVINCES[0];

    const parts = birthDate.split('-').map(Number);
    const y = parts[0] || 1992;
    const m = parts[1] || 11;
    const d = parts[2] || 28;
    const timeParts = unknownTime ? [12, 0] : birthTime.split(':').map(Number);
    const hh = Number.isFinite(timeParts[0]) ? timeParts[0] : 9;
    const mm = Number.isFinite(timeParts[1]) ? timeParts[1] : 30;

    const jdn = gregorianToJDN(y, m, d);
    const utcHours = hh + mm / 60 - 7; // ICT = UTC+7
    const jdUtc = jdn - 0.5 + utcHours / 24;
    const n = jdUtc - 2451545.0;

    // 1. BaZi Day Master (ดิถี — ก้านฟ้าเสาวัน)
    const baziJdn = !unknownTime && hh >= 23 ? jdn + 1 : jdn;
    const cycle60 = mod(baziJdn + 49, 60);
    const stemIdx = cycle60 % 10;
    const branchIdx = cycle60 % 12;
    const stemObj = STEMS[stemIdx];
    const branchObj = BRANCHES[branchIdx];
    const dayMaster = `${stemObj.th} (${stemObj.ch})`;
    const dayPillar = `${stemObj.ch}${branchObj.ch}`;

    // 2. Chinese Zodiac (cut at LiChun ~Feb 4)
    const cnYear = m < 2 || (m === 2 && d < 4) ? y - 1 : y;
    const zodiacIdx = mod(cnYear - 4, 12);
    const zodiac = ZODIACS_TH[zodiacIdx];

    // 3. Thai Astrological Weekday for Maha Thaksa (day starts 06:00; Wed splits day/night)
    const astroJdn = !unknownTime && hh < 6 ? jdn - 1 : jdn;
    const wdIdx = mod(astroJdn + 1, 7); // 0=Sun..6=Sat
    let birthDay = WEEKDAYS_TH[wdIdx];
    if (wdIdx === 3) {
      birthDay = !unknownTime && (hh >= 18 || hh < 6) ? 'พุธกลางคืน' : 'พุธกลางวัน';
    }

    // 4. Sidereal Sun Longitude -> Thai Zodiac Sign (ราศี นิรายนะ)
    const sunTrop = sunTropicalLongitude(jdUtc);
    const ayanamsa = lahiriAyanamsa(jdUtc);
    const sunSid = mod(sunTrop - ayanamsa, 360);
    const rasiIdx = Math.floor(sunSid / 30);
    const rasi = THAI_RASIS[rasiIdx];
    const rasiDeg = formatDegMin(sunSid % 30);

    // 5. Sidereal Ascendant -> Thai Ascendant (ลัคนา นิรายนะ)
    let lakhana = 'ต้องระบุเวลาเกิด';
    let lakhanaDeg = '';
    let lakhanaIdx = -1;
    if (!unknownTime) {
      const T = n / 36525.0;
      const gmst = mod(280.46061837 + 360.98564736629 * n + 0.000387933 * T * T, 360);
      const lstRad = mod(gmst + place.lon, 360) * DEG2RAD;
      const epsRad = 23.439291 * DEG2RAD;
      const latRad = place.lat * DEG2RAD;
      const ascRad = Math.atan2(
        Math.cos(lstRad),
        -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
      );
      const ascTrop = mod(ascRad * RAD2DEG, 360);
      const ascSid = mod(ascTrop - ayanamsa, 360);
      lakhanaIdx = Math.floor(ascSid / 30);
      lakhana = THAI_RASIS[lakhanaIdx];
      lakhanaDeg = formatDegMin(ascSid % 30);
    }

    return {
      birthDate,
      birthTime,
      unknownTime,
      placeKey: place.key,
      placeName: place.name,
      birthDay,
      birthWdIdx: wdIdx,
      zodiacIdx,
      zodiac,
      stemIdx,
      branchIdx,
      dayMaster,
      dayMasterElement: stemObj.element,
      dayMasterPolarity: stemObj.polarity,
      dayPillar,
      rasiIdx,
      rasi,
      rasiDeg,
      lakhanaIdx,
      lakhana,
      lakhanaDeg
    };
  }

  /* ========================================================= */
  /* DD/MM/YYYY FORMAT & INPUT HELPERS                         */
  /* ========================================================= */
  function pad2Num(n) {
    return String(n).padStart(2, '0');
  }

  function formatDDMMYYYY(isoOrY, m, d) {
    if (isoOrY instanceof Date) {
      return `${pad2Num(isoOrY.getDate())}/${pad2Num(isoOrY.getMonth() + 1)}/${isoOrY.getFullYear()}`;
    }
    if (typeof isoOrY === 'string') {
      const iso = parseDateToIso(isoOrY);
      if (!iso) return isoOrY;
      const parts = iso.split('-').map(Number);
      return `${pad2Num(parts[2])}/${pad2Num(parts[1])}/${parts[0]}`;
    }
    if (typeof isoOrY === 'number' && typeof m === 'number' && typeof d === 'number') {
      return `${pad2Num(d)}/${pad2Num(m)}/${isoOrY}`;
    }
    return '';
  }

  function formatDDMM(isoOrY, m, d) {
    const full = formatDDMMYYYY(isoOrY, m, d);
    return full ? full.slice(0, 5) : '';
  }

  function parseDateToIso(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    // Accept YYYY-MM-DD
    let mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (mIso) {
      const y = Number(mIso[1]);
      const mo = Number(mIso[2]);
      const da = Number(mIso[3]);
      const dt = new Date(y, mo - 1, da);
      if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === da) {
        return `${y}-${pad2Num(mo)}-${pad2Num(da)}`;
      }
      return '';
    }
    // Accept DD/MM/YYYY or DD-MM-YYYY
    let mDmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (mDmy) {
      const da = Number(mDmy[1]);
      const mo = Number(mDmy[2]);
      const y = Number(mDmy[3]);
      const dt = new Date(y, mo - 1, da);
      if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === da) {
        return `${y}-${pad2Num(mo)}-${pad2Num(da)}`;
      }
      return '';
    }
    return '';
  }

  function maskDMYInput(inputEl) {
    if (!inputEl) return;
    const raw = inputEl.value;
    // Allow direct ISO paste
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      inputEl.value = formatDDMMYYYY(raw);
    } else {
      const digits = raw.replace(/\D/g, '').slice(0, 8);
      let formatted = digits;
      if (digits.length > 4) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
      } else if (digits.length > 2) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
      }
      if (formatted !== raw) inputEl.value = formatted;
    }
    const iso = parseDateToIso(inputEl.value);
    const nativeId = inputEl.getAttribute('data-native-id');
    if (iso && nativeId && typeof document !== 'undefined') {
      const nativeEl = document.getElementById(nativeId);
      if (nativeEl) nativeEl.value = iso;
    }
  }

  function setDateField(textId, isoVal) {
    if (typeof document === 'undefined') return;
    const iso = parseDateToIso(isoVal);
    const textEl = document.getElementById(textId);
    if (textEl) {
      textEl.value = iso ? formatDDMMYYYY(iso) : '';
      const nativeId = textEl.getAttribute('data-native-id');
      if (nativeId) {
        const nativeEl = document.getElementById(nativeId);
        if (nativeEl) nativeEl.value = iso || '';
      }
    }
  }

  function syncFromNativePicker(pickerEl, textId) {
    if (!pickerEl || typeof document === 'undefined') return;
    const iso = pickerEl.value;
    if (!iso) return;
    const textEl = document.getElementById(textId);
    if (textEl) {
      textEl.value = formatDDMMYYYY(iso);
      textEl.dispatchEvent(new Event('input', { bubbles: true }));
      textEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  NE.Core = {
    WEEKDAYS_TH,
    WEEKDAYS_EN,
    WEEKDAYS_CN,
    MONTHS_TH,
    MONTHS_EN,
    THAI_LUNAR_MONTHS,
    CN_MONTH_NAMES,
    CN_DAY_NAMES,
    ZODIACS_TH,
    ZODIAC_ANIMALS,
    STEMS,
    BRANCHES,
    THAI_RASIS,
    THAI_PROVINCES,
    toThaiDigits,
    mod,
    gregorianToJDN,
    sunTropicalLongitude,
    lahiriAyanamsa,
    getLunarInfo,
    computeUserProfile,
    formatDDMMYYYY,
    formatDDMM,
    parseDateToIso,
    maskDMYInput,
    setDateField,
    syncFromNativePicker
  };
})(window);
