/**
 * alerts-engine.js
 * Phase 3: Smart Alerts, 30-Day/Annual Scanner, Preferences Persistence,
 * Browser Notifications helper, and RFC-5545 (.ics) Mobile Calendar Exporter
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});
  const PREFS_KEY = 'nam_eiang_alert_prefs_v1';

  const RULE_DEFINITIONS = [
    {
      id: 'buddha',
      icon: '🪷',
      name: 'วันพระ & วันโกน',
      shortName: 'วันพระ/โกน',
      desc: 'เตือนคืนวันโกนเพื่อเตรียมดอกไม้/พวงมาลัย และเช้าวันพระ (ขึ้น/แรม 8 และ 15 ค่ำ)',
      lead: 'ล่วงหน้า 1 คืน'
    },
    {
      id: 'chinese',
      icon: '🏮',
      name: 'วันชิวอิก / จับโหงว / วันไหว้เจ้า',
      shortName: 'วันจีน/ไหว้',
      desc: 'เตือนวันชิวอิก จับโหงว และเทศกาลไหว้เจ้าสำคัญ (ตรุษจีน เชงเม้ง บ๊ะจ่าง สารทจีน ไหว้พระจันทร์ กินเจ ตงจื้อ) พร้อมไกด์ของไหว้',
      lead: 'ล่วงหน้า 1–3 วัน'
    },
    {
      id: 'clash',
      icon: '⚠️',
      name: 'วันชงส่วนตัว & วันตกกาลกิณี',
      shortName: 'วันชง/กาลกิณี',
      desc: 'คำนวณตรงจากปีนักษัตรและวันเกิดมหาทักษาของคุณ เพื่อช่วยเลี่ยงการตัดสินใจเสี่ยง',
      lead: 'ล่วงหน้า 1 คืน'
    },
    {
      id: 'auspicious',
      icon: '⭐',
      name: 'วันมหามงคล (ฤกษ์ดีเด่น)',
      shortName: 'วันมหามงคล',
      desc: 'เตือนวันหม่าน / วันติ้ง / วันเฉิง / วันไค ที่ไม่ชงกับดวงคุณ เหมาะนัดเซ็นสัญญาหรือเริ่มงานสำคัญ',
      lead: 'ล่วงหน้า 1 วัน'
    },
    {
      id: 'draw',
      icon: '🍀',
      name: 'วันเลขเด่นท้ายแผ่น (วันที่ 1 และ 16)',
      shortName: 'งวด 1/16',
      desc: 'เตือนเปิดดูชุดเลขนำโชคท้ายแผ่นน่ำเอี๊ยงประจำงวดวันที่ 1 และ 16 ของทุกเดือน',
      lead: 'เช้าวันนั้น'
    },
    {
      id: 'morning',
      icon: '🎨',
      name: 'สรุปดวง + สีมงคลประจำวันตอนเช้า',
      shortName: 'สีมงคลทุกเช้า',
      desc: 'แจ้งเตือนสรุปสั้น ๆ ยามมงคล และสีเสื้อผ้าเสริมดวง/กาลกิณีตอนเช้า (ในแอพ & Browser)',
      lead: 'ทุกเช้า'
    }
  ];

  function defaultPrefs() {
    return {
      rules: {
        buddha: true,
        chinese: true,
        clash: true,
        auspicious: true,
        draw: true,
        morning: false
      },
      morningTime: '07:00',
      eveAlarm: '20:00', // '20:00' | '18:00' | '09:00' | 'none'
      mutedKeys: [],
      dismissedBannerDate: ''
    };
  }

  function scopedPrefsKey() {
    if (NE.Auth && NE.Auth.getUserStorageKey) {
      return NE.Auth.getUserStorageKey(PREFS_KEY);
    }
    return PREFS_KEY;
  }

  function loadPrefs() {
    const base = defaultPrefs();
    try {
      const raw = localStorage.getItem(scopedPrefsKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            ...base,
            ...parsed,
            rules: { ...base.rules, ...(parsed.rules || {}) },
            mutedKeys: Array.isArray(parsed.mutedKeys) ? parsed.mutedKeys : []
          };
        }
      }
    } catch (_) {
      // ignore storage issues
    }
    return base;
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(scopedPrefsKey(), JSON.stringify(prefs));
    } catch (_) {
      // ignore
    }
    if (NE.Cloud && NE.Cloud.isEnabled()) {
      NE.Cloud.sync.schedulePushAlertPrefs(prefs);
    }
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatIso(y, m, d) {
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  function getOfferingGuide(lunar) {
    const fest = lunar.festival || '';
    if (fest.includes('ตรุษจีน')) return 'ของไหว้แนะนำ: ซาแซ/โหงวแซ, ผลไม้มงคล 5 อย่าง (ส้ม กล้วย แอปเปิ้ล สาลี่ องุ่น), ขนมเข่ง ขนมเทียน, น้ำชา';
    if (fest.includes('ตงจื้อ')) return 'ของไหว้แนะนำ: บัวลอย 3–5 ถ้วย (สีแดง-ขาว), น้ำชา, ผลไม้มงคล เพื่อความกลมเกลียวในครอบครัว';
    if (fest.includes('บ๊ะจ่าง')) return 'ของไหว้แนะนำ: บ๊ะจ่าง, น้ำชา, ผลไม้มงคล ไหว้เจ้าและบรรพบุรุษช่วงเช้า';
    if (fest.includes('สารทจีน')) return 'ของไหว้แนะนำ: อาหารคาวหวาน, ผลไม้มงคล, ขนมเข่ง-ขนมเทียน, กระดาษเงินกระดาษทอง';
    if (fest.includes('ไหว้พระจันทร์')) return 'ของไหว้แนะนำ: ขนมไหว้พระจันทร์, ส้มโอ/ผลไม้กลม, น้ำชา, ดอกไม้สด ไหว้ช่วงค่ำ';
    if (fest.includes('เชงเม้ง')) return 'ของไหว้แนะนำ: อาหารคาวหวาน, ผลไม้มงคล, น้ำชา และกระดาษไหว้บรรพบุรุษ';
    if (fest.includes('กินเจ')) return 'ข้อปฏิบัติ: ถือศีล งดเนื้อสัตว์และผักกลิ่นฉุน ทำจิตใจให้ผ่องใส';
    if (lunar.isChiuIk || lunar.isChapNgo) return 'ของไหว้แนะนำ: น้ำชา 3–5 ถ้วย, ผลไม้มงคล 3–5 อย่าง (ส้ม/แอปเปิ้ล), จุดธูปขอพรช่วงเช้า';
    return '';
  }

  /**
   * Build alert entries for a single day given pre-computed day bundle
   */
  function extractAlertsForDay(bundle, daysAway, userProfile) {
    const C = NE.Core;
    const { y, m, d, lunar, ne, thaksa, synthesis } = bundle;
    const dateIso = formatIso(y, m, d);
    const shortWd = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][ne.wdIdx];
    const shortMonth = [
      'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
      'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
    ][m - 1];
    const dateLabel = `${shortWd} ${d} ${shortMonth}`;
    const fullDateLabel = `วัน${ne.wdTh}ที่ ${d} ${C.MONTHS_TH[m - 1]} ${y + 543}`;
    const boostColor = ne.colors.money.map((c) => c.name).join(' / ');
    const avoidColor = ne.colors.avoid.map((c) => c.name).join(' / ');
    const goodHours = ne.daytimeHours
      .filter((h) => h.good)
      .slice(0, 2)
      .map((h) => `${h.label} น.`)
      .join(' และ ');
    const summaryPlain = synthesis.summaryLines.join('\n');

    const events = [];

    // 1. Personal Clash or Kalakini (inauspicious — blue/white)
    if (ne.isPersonalClash || thaksa.todayRole === 'กาลกิณี') {
      const reasons = [];
      if (ne.isPersonalClash) reasons.push(`ชงปี${userProfile.zodiac}ของคุณ`);
      if (thaksa.todayRole === 'กาลกิณี') reasons.push('มหาทักษาตกกาลกิณี');
      events.push({
        key: `${dateIso}:clash`,
        type: 'clash',
        theme: 'inauspicious',
        icon: '⚠️',
        y, m, d, dateIso, daysAway, dateLabel, fullDateLabel,
        title: `วันควรระวัง (${reasons.join(' • ')})`,
        subtitle: `${ne.officer.th} • ทิศชง: ${ne.clashDir} • ควรงด${ne.officer.dontList.slice(0, 2).join(', ')}`,
        tip: `สีช่วยเสริมพลัง: ${boostColor} (เลี่ยง${avoidColor}) • เน้นงานเบื้องหลังและตรวจทานให้รอบคอบ`,
        offeringGuide: '',
        summaryPlain
      });
    }

    // 2. Chinese Festival / Chiu-Ik / Chap-Ngo
    if (lunar.isChineseSpecial) {
      const offering = getOfferingGuide(lunar);
      const festTitle = lunar.festival && lunar.festival.includes('🏮')
        ? lunar.festival.replace('🏮 ', '')
        : lunar.isChiuIk
        ? `วันชิวอิก (${lunar.cnFullChars})`
        : `วันจับโหงว (${lunar.cnFullChars})`;
      events.push({
        key: `${dateIso}:chinese`,
        type: 'chinese',
        theme: 'auspicious',
        icon: '🏮',
        y, m, d, dateIso, daysAway, dateLabel, fullDateLabel,
        title: `${festTitle} • ${lunar.cnShort}`,
        subtitle: `${ne.officer.th} • เหมาะสำหรับ ${ne.officer.doList.slice(0, 2).join(', ')}`,
        tip: offering || `สีมงคลเสริมโชค: ${boostColor} • ยามดี ${goodHours || '07-09 น.'}`,
        offeringGuide: offering,
        summaryPlain
      });
    }

    // 3. Wan Phra & Wan Gon
    if (lunar.isWanPhra) {
      events.push({
        key: `${dateIso}:buddha`,
        type: 'buddha',
        theme: 'auspicious',
        icon: '🪷',
        y, m, d, dateIso, daysAway, dateLabel, fullDateLabel,
        title: `วันพระ (${lunar.phaseLabel} ${lunar.thaiMonthName})`,
        subtitle: lunar.festival && lunar.festival.includes('🪷') && !lunar.festival.includes('วันพระ')
          ? `${lunar.festival} • ทำบุญ ตักบาตร รักษาศีล`
          : `ทำบุญ ตักบาตร ถวายพวงมาลัย รักษาศีล เจริญสติ`,
        tip: `สีมงคลวันนี้: ${boostColor} (เลี่ยง${avoidColor}) • ทิศโชคลาภ: ${ne.directions.wealth}`,
        offeringGuide: '',
        summaryPlain
      });
    } else if (lunar.isWanGon && daysAway <= 14) {
      events.push({
        key: `${dateIso}:buddha`,
        type: 'buddha',
        theme: 'weekday',
        icon: '🕯️',
        y, m, d, dateIso, daysAway, dateLabel, fullDateLabel,
        title: `วันโกน (${lunar.phaseLabel} • พรุ่งนี้วันพระ)`,
        subtitle: 'เตือนเตรียมดอกไม้ พวงมาลัย หรือวางแผนตักบาตรสำหรับวันพรุ่งนี้เช้า',
        tip: `สีมงคลวันนี้: ${boostColor} • เหมาะทำ: ${ne.officer.doList.slice(0, 2).join(', ')}`,
        offeringGuide: '',
        summaryPlain
      });
    }

    // 4. Lucky Draw Days (1st & 16th)
    if (ne.isDrawDay) {
      events.push({
        key: `${dateIso}:draw`,
        type: 'draw',
        theme: 'auspicious',
        icon: '🍀',
        y, m, d, dateIso, daysAway, dateLabel, fullDateLabel,
        title: `วันเลขเด่นท้ายแผ่นน่ำเอี๊ยง (งวด ${d} ${shortMonth})`,
        subtitle: `เลขเด่นประจำแผ่น: ${ne.luckyDigits.join(' • ')} | ชุดเลข: ${ne.luckyPairs.join(', ')}`,
        tip: `สีเสริมโชคลาภ: ${boostColor} (เลี่ยง${avoidColor}) • ทิศโชคลาภ: ${ne.directions.wealth}`,
        offeringGuide: '',
        summaryPlain
      });
    }

    // 5. Great Auspicious Days (not clashing with user and not Kalakini)
    if (
      !ne.isPersonalClash &&
      thaksa.todayRole !== 'กาลกิณี' &&
      ne.officer.tier === 'great'
    ) {
      events.push({
        key: `${dateIso}:auspicious`,
        type: 'auspicious',
        theme: 'auspicious',
        icon: '⭐',
        y, m, d, dateIso, daysAway, dateLabel, fullDateLabel,
        title: `วันมหามงคล — ${ne.officer.th}`,
        subtitle: `ไม่ชงกับปี${userProfile.zodiac} • มหาทักษาตกภูมิ "${thaksa.todayRole}" • เหมาะ${ne.officer.doList.slice(0, 2).join(', ')}`,
        tip: `ยามมงคล: ${goodHours || '07-09 น.'} • สีเสริมดวง: ${boostColor}`,
        offeringGuide: '',
        summaryPlain
      });
    }

    return events;
  }

  /**
   * Scan upcoming N days starting from startDate (inclusive)
   */
  function scanUpcomingAlerts(startDate, daysCount, userProfile, prefs, computeDayBundleFn) {
    const enabled = prefs ? prefs.rules : defaultPrefs().rules;
    const allEvents = [];
    const countsByType = { buddha: 0, chinese: 0, clash: 0, auspicious: 0, draw: 0 };

    for (let offset = 0; offset < daysCount; offset++) {
      const dt = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + offset);
      const y = dt.getFullYear();
      const m = dt.getMonth() + 1;
      const d = dt.getDate();
      const bundle = computeDayBundleFn(y, m, d);
      const dayEvents = extractAlertsForDay(bundle, offset, userProfile);

      dayEvents.forEach((ev) => {
        if (countsByType[ev.type] !== undefined) countsByType[ev.type]++;
        if (enabled[ev.type]) {
          allEvents.push(ev);
        }
      });
    }

    return { events: allEvents, countsByType };
  }

  /**
   * Escape text per RFC-5545 for iCalendar (.ics)
   */
  function icsEscape(str) {
    return String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function formatIcsDate(y, m, d) {
    return `${y}${pad2(m)}${pad2(d)}`;
  }

  function formatIcsNextDate(y, m, d) {
    const next = new Date(y, m - 1, d + 1);
    return formatIcsDate(next.getFullYear(), next.getMonth() + 1, next.getDate());
  }

  function buildValarms(prefs) {
    const alarms = [];
    // Morning alarm on the day itself (offset from 00:00 local time)
    const [mh, mm] = (prefs.morningTime || '07:00').split(':').map(Number);
    const mH = Number.isFinite(mh) ? mh : 7;
    const mM = Number.isFinite(mm) ? mm : 0;
    alarms.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:แจ้งเตือนปฏิทินน่ำเอี๊ยงวันนี้',
      `TRIGGER;RELATED=START:PT${mH}H${mM}M`,
      'END:VALARM'
    );

    // Night-before alarm
    if (prefs.eveAlarm && prefs.eveAlarm !== 'none') {
      let negHours = 4; // 20:00 night before = -4h from midnight
      if (prefs.eveAlarm === '18:00') negHours = 6;
      else if (prefs.eveAlarm === '09:00') negHours = 15;
      alarms.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:เตือนล่วงหน้าปฏิทินน่ำเอี๊ยง (พรุ่งนี้)',
        `TRIGGER;RELATED=START:-PT${negHours}H`,
        'END:VALARM'
      );
    }
    return alarms;
  }

  /**
   * Build RFC-5545 .ics string for one or multiple alert events
   */
  function buildICS(events, prefs) {
    const now = new Date();
    const stamp =
      `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}` +
      `T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//NamEiangAstroPlanner//Phase3Alerts//TH',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:ปฏิทินน่ำเอี๊ยง & แจ้งเตือนวันสำคัญ',
      'X-WR-TIMEZONE:Asia/Bangkok'
    ];

    const alarms = buildValarms(prefs || defaultPrefs());

    events.forEach((ev, idx) => {
      const uid = `${ev.dateIso}-${ev.type}-${idx}@nam-eiang-planner`;
      const descParts = [
        ev.subtitle,
        ev.tip,
        '',
        '--- สรุปประจำวัน (4 ศาสตร์) ---',
        ev.summaryPlain
      ].filter((x) => x !== undefined);

      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${formatIcsDate(ev.y, ev.m, ev.d)}`,
        `DTEND;VALUE=DATE:${formatIcsNextDate(ev.y, ev.m, ev.d)}`,
        `SUMMARY:${icsEscape(ev.icon + ' ' + ev.title)}`,
        `DESCRIPTION:${icsEscape(descParts.join('\n'))}`,
        'TRANSP:TRANSPARENT',
        ...alarms,
        'END:VEVENT'
      );
    });

    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  function downloadICS(filename, icsContent) {
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getNotificationPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission; // 'default' | 'granted' | 'denied'
  }

  function requestNotificationPermission() {
    if (typeof Notification === 'undefined') return Promise.resolve('unsupported');
    return Notification.requestPermission();
  }

  function fireBrowserNotification(title, body) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
        return true;
      } catch (_) {
        return false;
      }
    }
    return false;
  }

  NE.Alerts = {
    RULE_DEFINITIONS,
    defaultPrefs,
    loadPrefs,
    savePrefs,
    scanUpcomingAlerts,
    buildICS,
    downloadICS,
    getNotificationPermission,
    requestNotificationPermission,
    fireBrowserNotification
  };
})(window);
