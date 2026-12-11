/**
 * planner-engine.js
 * Phase 2: Market-Leader Bento Planner & Custom Template Studio Engine
 * - Unified Task Store (Top 3, To-Do/Inbox, Timeblock, Eisenhower Matrix, Recurring, Subtasks)
 * - Flexible Weekly Habit Tracker, Wellness (Water/Mood/Energy), Daily Notes & Shutdown
 * - Countdown Goals & Yesterday/Tomorrow Short Briefs
 * - 12-Column Responsive Bento Grid Template Studio (4 Starters + Unlimited Custom + JSON Export/Import)
 * - Timed Timeblock .ics Export
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});
  const DATA_KEY = 'nam_eiang_planner_data_v1';
  const TPL_KEY = 'nam_eiang_planner_templates_v2';

  const WIDGET_CATALOG = [
    {
      type: 'top3',
      icon: '🎯',
      name: 'Top 3 Priorities (MIT)',
      category: 'งาน & เวลา',
      defaultSpan: 4,
      desc: 'โฟกัสงานสำคัญที่สุด 3 อย่างของวัน เชื่อมตรงกับ Task List'
    },
    {
      type: 'tasks',
      icon: '📥',
      name: 'To-Do List & Quick Inbox',
      category: 'งาน & เวลา',
      defaultSpan: 6,
      desc: 'เพิ่มงานเร็ว Priority P1–P4, Tag, งานซ้ำ, Subtasks และส่งลง Timeblock'
    },
    {
      type: 'timeblock',
      icon: '⏱️',
      name: 'Hourly Timeblock (+ ยามมงคล)',
      category: 'งาน & เวลา',
      defaultSpan: 6,
      desc: 'ตารางเวลารายชั่วโมง 06:00–22:00 ซ้อนแถบยามมงคลน่ำเอี๊ยง + Export .ics'
    },
    {
      type: 'eisenhower',
      icon: '📊',
      name: 'Eisenhower Matrix (4 ช่อง)',
      category: 'งาน & เวลา',
      defaultSpan: 8,
      desc: 'จัดลำดับความสำคัญ 4 ช่อง (ด่วน-สำคัญ / วางแผน / มอบหมาย / ตัดออก)'
    },
    {
      type: 'pomodoro',
      icon: '🍅',
      name: 'Pomodoro Focus Timer',
      category: 'งาน & เวลา',
      defaultSpan: 4,
      desc: 'จับเวลาโฟกัส 25/5 หรือ 50/10 ผูกกับงานที่ทำอยู่พร้อมนับรอบ'
    },
    {
      type: 'habits',
      icon: '✅',
      name: 'Flexible Habit Tracker',
      category: 'นิสัย & สุขภาพ',
      defaultSpan: 6,
      desc: 'ติดตามนิสัยแบบยืดหยุ่น (ตั้งเป้า X วัน/สัปดาห์) ไม่ลงโทษเมื่อพลาดวันเดียว'
    },
    {
      type: 'wellness',
      icon: '💧',
      name: 'Water & Mood Check-in',
      category: 'นิสัย & สุขภาพ',
      defaultSpan: 4,
      desc: 'นับแก้วน้ำ 8 แก้ว + เช็กอารมณ์และระดับพลังงานประจำวัน'
    },
    {
      type: 'notes',
      icon: '📝',
      name: 'Daily Notes & Shutdown',
      category: 'นิสัย & สุขภาพ',
      defaultSpan: 6,
      desc: 'จดบันทึกอิสระ, Gratitude และเช็กลิสต์ปิดวัน (Evening Shutdown)'
    },
    {
      type: 'astro_mini',
      icon: '🧧',
      name: 'Mini น่ำเอี๊ยง & สีมงคล',
      category: 'โหราศาสตร์น่ำเอี๊ยง',
      defaultSpan: 4,
      desc: 'การ์ดน่ำเอี๊ยงย่อ 4 สี + เหมาะทำ/ห้ามทำ + ชง + สีมงคล + คำเตือนวันชง'
    },
    {
      type: 'astro_summary',
      icon: '📖',
      name: 'สรุปดวง 3 บรรทัด (4 ศาสตร์)',
      category: 'โหราศาสตร์น่ำเอี๊ยง',
      defaultSpan: 8,
      desc: 'คำบรรยายสรุปประจำวัน 3 บรรทัดจาก น่ำเอี๊ยง ปาจื่อ มหาทักษา 7 ตัว 9 ฐาน'
    },
    {
      type: 'countdown',
      icon: '⏳',
      name: 'Countdown เป้าหมาย & วันสำคัญ',
      category: 'โหราศาสตร์น่ำเอี๊ยง',
      defaultSpan: 4,
      desc: 'นับถอยหลังวันเป้าหมายของคุณ ควบคู่วันพระและวันมหามงคลถัดไป'
    }
  ];

  const STARTER_TEMPLATES = [
    {
      id: 'tpl_executive',
      name: 'Executive Bento',
      icon: '💼',
      layoutType: 'bento',
      thumbKey: 'executive',
      builtIn: true,
      desc: 'Bento Grid 3 คอลัมน์สมดุล: Top 3 + To-Do + Timeblock ด้านบน และ Daily Note + Pomodoro ด้านล่าง',
      widgets: [
        { id: 'w1', type: 'top3', span: 4, title: 'Top 3 Priorities (MIT)' },
        { id: 'w2', type: 'tasks', span: 4, title: 'To-Do List & Inbox' },
        { id: 'w3', type: 'timeblock', span: 4, title: 'Hourly Timeblock' },
        { id: 'w4', type: 'notes', span: 8, title: 'Daily Note & Shutdown' },
        { id: 'w5', type: 'pomodoro', span: 4, title: 'Pomodoro Focus Timer' }
      ]
    },
    {
      id: 'tpl_trello',
      name: 'Trello Kanban',
      icon: '▥',
      layoutType: 'kanban',
      thumbKey: 'trello',
      builtIn: true,
      desc: 'กระดาน Kanban 4 คอลัมน์สไตล์ Trello (Backlog • Today • In Progress • Done) ลากการ์ดข้ามคอลัมน์ได้ทันที',
      widgets: []
    },
    {
      id: 'tpl_goodnotes',
      name: 'GoodNotes Sheet',
      icon: '📓',
      layoutType: 'goodnotes',
      thumbKey: 'goodnotes',
      builtIn: true,
      desc: 'สมุดโน้ต 2 หน้าซ้าย-ขวา (Stationery Spread): ซ้ายเป็น Top 3 + กระดาษมีเส้นจดบันทึก, ขวาเป็นตารางเวลารายชั่วโมงสะอาดตา',
      widgets: []
    },
    {
      id: 'tpl_eisenhower',
      name: 'Eisenhower 2×2',
      icon: '📊',
      layoutType: 'bento',
      thumbKey: 'eisenhower',
      builtIn: true,
      desc: 'เน้นจัดลำดับความสำคัญ: ตาราง 4 ช่องขนาดใหญ่ (ทำทันที / วางแผน / มอบหมาย / ตัดออก) คู่กับ Top 3 และ Timeblock',
      widgets: [
        { id: 'e1', type: 'eisenhower', span: 8, title: 'Eisenhower Matrix (4 ช่อง)' },
        { id: 'e2', type: 'top3', span: 4, title: 'Top 3 โฟกัสวันนี้' },
        { id: 'e3', type: 'tasks', span: 6, title: 'คลังงานทั้งหมด (Inbox)' },
        { id: 'e4', type: 'timeblock', span: 6, title: 'ตารางเวลารายชั่วโมง' }
      ]
    },
    {
      id: 'tpl_balanced',
      name: 'Balanced Habit',
      icon: '🌿',
      layoutType: 'bento',
      thumbKey: 'wellness',
      builtIn: true,
      desc: 'เน้นสมดุลชีวิตและสุขภาพ: น้ำดื่ม & อารมณ์ + Flexible Weekly Habits + Countdown + Light To-Do + Gratitude',
      widgets: [
        { id: 'b1', type: 'wellness', span: 4, title: 'น้ำดื่ม & เช็กอารมณ์' },
        { id: 'b2', type: 'habits', span: 4, title: 'Flexible Weekly Habits' },
        { id: 'b3', type: 'countdown', span: 4, title: 'Countdown เป้าหมาย' },
        { id: 'b4', type: 'tasks', span: 6, title: 'Light Daily To-Do' },
        { id: 'b5', type: 'notes', span: 6, title: 'Gratitude & บันทึกประจำวัน' }
      ]
    },
    {
      id: 'tpl_astro',
      name: 'Astro-Work Hybrid',
      icon: '🧧',
      layoutType: 'bento',
      thumbKey: 'astro',
      builtIn: true,
      desc: 'ผสาน Minimal Planner กับน่ำเอี๊ยง: Mini น่ำเอี๊ยงย่อ + สรุปดวง 4 ศาสตร์ + Timeblock ยามมงคล + Top 3',
      widgets: [
        { id: 'a1', type: 'astro_mini', span: 4, title: 'น่ำเอี๊ยง & สีมงคลวันนี้' },
        { id: 'a2', type: 'astro_summary', span: 8, title: 'สรุปดวงประจำวัน (4 ศาสตร์)' },
        { id: 'a3', type: 'top3', span: 4, title: 'Top 3 Priorities' },
        { id: 'a4', type: 'tasks', span: 4, title: 'To-Do List' },
        { id: 'a5', type: 'timeblock', span: 4, title: 'Timeblock (+ ยามมงคล)' }
      ]
    },
    {
      id: 'tpl_blank',
      name: 'Custom Builder',
      icon: '✨',
      layoutType: 'bento',
      thumbKey: 'blank',
      builtIn: true,
      desc: 'หน้ากระดาษเปล่าสำหรับกด "✏️ แก้ไข Layout" เพื่อเลือกหยิบ Widget วางเอง ปรับขนาด และเซฟเป็น Template ส่วนตัว',
      widgets: [
        { id: 'k1', type: 'top3', span: 6, title: 'Top 3 Priorities' },
        { id: 'k2', type: 'timeblock', span: 6, title: 'Hourly Timeblock' }
      ]
    }
  ];

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toIso(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseIso(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDaysIso(iso, delta) {
    const dt = parseIso(iso);
    dt.setDate(dt.getDate() + delta);
    return toIso(dt);
  }

  function createSeedData() {
    const today = new Date();
    const todayIso = toIso(today);
    const yestIso = addDaysIso(todayIso, -1);
    const tmrIso = addDaysIso(todayIso, 1);

    return {
      tasks: [
        {
          id: 't_seed_1',
          title: 'ทบทวนเป้าหมายและวางแผนงานสำคัญช่วงเช้า',
          dateIso: todayIso,
          done: false,
          priority: 'P1',
          tag: 'งาน',
          quadrant: 'do',
          isTop3: true,
          startHour: 9,
          durationMin: 60,
          recurring: 'none',
          subtasks: [
            { id: 'st_1', text: 'เช็กตารางนัดและยามมงคลวันนี้', done: true },
            { id: 'st_2', text: 'คัดเลือก Top 3 Priorities', done: false }
          ]
        },
        {
          id: 't_seed_2',
          title: 'สรุปเอกสาร / ส่งอีเมลสำคัญให้ทีม',
          dateIso: todayIso,
          done: false,
          priority: 'P2',
          tag: 'งาน',
          quadrant: 'schedule',
          isTop3: true,
          startHour: 11,
          durationMin: 60,
          recurring: 'none',
          subtasks: []
        },
        {
          id: 't_seed_3',
          title: 'ออกกำลังกายเบา ๆ หรือเดิน 20 นาที',
          dateIso: todayIso,
          done: false,
          priority: 'P3',
          tag: 'สุขภาพ',
          quadrant: 'schedule',
          isTop3: false,
          startHour: 17,
          durationMin: 60,
          recurring: 'none',
          subtasks: []
        },
        {
          id: 't_seed_yest',
          title: 'เคลียร์ไฟล์ค้างจากเมื่อวาน (ตัวอย่างงานค้าง)',
          dateIso: yestIso,
          done: false,
          priority: 'P2',
          tag: 'งาน',
          quadrant: 'do',
          isTop3: false,
          startHour: null,
          durationMin: 30,
          recurring: 'none',
          subtasks: []
        },
        {
          id: 't_seed_yest_done',
          title: 'วางโครงแผนงานประจำสัปดาห์',
          dateIso: yestIso,
          done: true,
          priority: 'P1',
          tag: 'งาน',
          quadrant: 'do',
          isTop3: true,
          startHour: 10,
          durationMin: 60,
          recurring: 'none',
          subtasks: []
        },
        {
          id: 't_seed_tmr',
          title: 'เตรียมหัวข้อประชุมและตรวจเช็กฤกษ์พรุ่งนี้',
          dateIso: tmrIso,
          done: false,
          priority: 'P1',
          tag: 'งาน',
          quadrant: 'schedule',
          isTop3: true,
          startHour: 9,
          durationMin: 60,
          recurring: 'none',
          subtasks: []
        }
      ],
      recurringRules: [
        // e.g. { id, title, priority, tag, quadrant, startHour, durationMin, freq: 'daily'|'weekdays'|'weekly', weekday: 0..6, createdIso }
      ],
      habits: [
        { id: 'h_1', name: 'ดื่มน้ำครบ 8 แก้ว', icon: '💧', targetPerWeek: 6 },
        { id: 'h_2', name: 'ออกกำลังกาย 20 นาที', icon: '🏃', targetPerWeek: 3 },
        { id: 'h_3', name: 'อ่านหนังสือ / เรียนรู้ 15 นาที', icon: '📚', targetPerWeek: 5 },
        { id: 'h_4', name: 'สวดมนต์ / นั่งสมาธิก่อนนอน', icon: '🧘', targetPerWeek: 4 }
      ],
      habitLogs: {
        [yestIso]: { h_1: true, h_3: true }
      },
      dailyMeta: {
        [todayIso]: {
          title: 'วันเริ่มต้นวางแผนประจำสัปดาห์',
          status: 'in_progress',
          water: 3,
          mood: 'good',
          energy: 4,
          notes: 'โฟกัสงานสำคัญ 3 อย่างหลักก่อนช่วงบ่าย',
          gratitude: 'เริ่มต้นวันใหม่ด้วยความสดชื่น',
          pomodoroCount: 1,
          shutdownDone: false,
          updatedAt: new Date().toISOString()
        },
        [yestIso]: {
          title: 'เคลียร์งานค้างและเตรียมแผน',
          status: 'completed',
          water: 6,
          mood: 'great',
          energy: 4,
          notes: 'สรุปภาพรวมงานได้ตามแผน',
          gratitude: 'ทีมงานช่วยกันปิดงานได้ไว',
          pomodoroCount: 3,
          shutdownDone: true,
          updatedAt: new Date().toISOString()
        }
      },
      countdowns: [
        { id: 'cd_1', title: 'วันขึ้นปีใหม่ 2570', icon: '🎉', targetDateIso: `${today.getFullYear() + 1}-01-01` }
      ]
    };
  }

  function scopedKey(suffix) {
    if (NE.Auth && NE.Auth.getUserStorageKey) {
      return NE.Auth.getUserStorageKey(suffix);
    }
    return suffix;
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(scopedKey(DATA_KEY));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks)) {
          return {
            tasks: parsed.tasks,
            recurringRules: Array.isArray(parsed.recurringRules) ? parsed.recurringRules : [],
            habits: Array.isArray(parsed.habits) ? parsed.habits : createSeedData().habits,
            habitLogs: parsed.habitLogs || {},
            dailyMeta: parsed.dailyMeta || {},
            countdowns: Array.isArray(parsed.countdowns) ? parsed.countdowns : createSeedData().countdowns
          };
        }
      }
    } catch (_) {
      // ignore storage errors
    }
    return createSeedData();
  }

  function saveData(data) {
    try {
      localStorage.setItem(scopedKey(DATA_KEY), JSON.stringify(data));
    } catch (_) {
      // ignore
    }
    if (NE.Cloud && NE.Cloud.isEnabled()) {
      NE.Cloud.sync.schedulePushData(data);
    }
  }

  function cloneTemplates(list) {
    return JSON.parse(JSON.stringify(list));
  }

  function loadTemplateState() {
    try {
      const raw = localStorage.getItem(scopedKey(TPL_KEY));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.templates) && parsed.templates.length) {
          return parsed;
        }
      }
    } catch (_) {
      // ignore
    }
    return {
      activeTemplateId: 'tpl_executive',
      templates: cloneTemplates(STARTER_TEMPLATES)
    };
  }

  function saveTemplateState(tplState) {
    try {
      localStorage.setItem(scopedKey(TPL_KEY), JSON.stringify(tplState));
    } catch (_) {
      // ignore
    }
    if (NE.Cloud && NE.Cloud.isEnabled()) {
      NE.Cloud.sync.schedulePushTemplates(tplState);
    }
  }

  function getDailyMeta(data, dateIso) {
    if (!data.dailyMeta[dateIso]) {
      data.dailyMeta[dateIso] = {
        title: '',
        status: 'in_progress',
        water: 0,
        mood: '',
        energy: 3,
        notes: '',
        gratitude: '',
        pomodoroCount: 0,
        shutdownDone: false,
        updatedAt: new Date().toISOString()
      };
    }
    return data.dailyMeta[dateIso];
  }

  /**
   * Ensure recurring task rules are materialized onto dateIso (without duplicating)
   */
  function ensureRecurringForDate(data, dateIso) {
    if (!data.recurringRules || !data.recurringRules.length) return false;
    const dt = parseIso(dateIso);
    const wd = dt.getDay(); // 0=Sun..6=Sat
    let changed = false;

    data.recurringRules.forEach((rule) => {
      if (dateIso < rule.createdIso) return;
      let match = false;
      if (rule.freq === 'daily') match = true;
      else if (rule.freq === 'weekdays') match = wd >= 1 && wd <= 5;
      else if (rule.freq === 'weekly') match = wd === rule.weekday;

      if (!match) return;
      const exists = data.tasks.some((t) => t.dateIso === dateIso && t.recurringRuleId === rule.id);
      if (!exists) {
        data.tasks.push({
          id: uid('t'),
          title: rule.title,
          dateIso,
          done: false,
          priority: rule.priority || 'P2',
          tag: rule.tag || 'งาน',
          quadrant: rule.quadrant || 'do',
          isTop3: false,
          startHour: rule.startHour !== undefined ? rule.startHour : null,
          durationMin: rule.durationMin || 60,
          recurring: rule.freq,
          recurringRuleId: rule.id,
          subtasks: []
        });
        changed = true;
      }
    });

    if (changed) saveData(data);
    return changed;
  }

  function getTasksForDate(data, dateIso) {
    ensureRecurringForDate(data, dateIso);
    const pOrder = { P1: 1, P2: 2, P3: 3, P4: 4 };
    return data.tasks
      .filter((t) => t.dateIso === dateIso)
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (a.isTop3 !== b.isTop3) return a.isTop3 ? -1 : 1;
        return (pOrder[a.priority] || 9) - (pOrder[b.priority] || 9);
      });
  }

  function getDateStats(data, dateIso) {
    const tasks = getTasksForDate(data, dateIso);
    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    const unfinished = total - done;
    const scheduledMin = tasks
      .filter((t) => t.startHour !== null && t.startHour !== undefined)
      .reduce((acc, t) => acc + (t.durationMin || 60), 0);
    return {
      total,
      done,
      unfinished,
      pct: total ? Math.round((done / total) * 100) : 0,
      scheduledHours: Math.round((scheduledMin / 60) * 10) / 10
    };
  }

  function carryOverUnfinished(data, fromIso, toIso) {
    const pending = data.tasks.filter((t) => t.dateIso === fromIso && !t.done);
    let moved = 0;
    pending.forEach((t) => {
      t.dateIso = toIso;
      t.startHour = null; // let user re-timeblock on today's auspicious hours
      moved++;
    });
    if (moved > 0) saveData(data);
    return moved;
  }

  /**
   * Weekly progress for a habit (Monday..Sunday week containing refDateIso)
   */
  function getWeekDatesIso(refDateIso) {
    const dt = parseIso(refDateIso);
    const day = dt.getDay(); // 0=Sun..6=Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    const mon = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + diffToMon);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
      return toIso(d);
    });
  }

  function getHabitWeeklyCount(data, habitId, refDateIso) {
    const weekIsos = getWeekDatesIso(refDateIso);
    let count = 0;
    weekIsos.forEach((iso) => {
      if (data.habitLogs[iso] && data.habitLogs[iso][habitId]) count++;
    });
    return { count, weekIsos };
  }

  /**
   * Build RFC-5545 timed .ics for today's scheduled Timeblock tasks
   */
  function buildTimeblockICS(dateIso, tasks) {
    const scheduled = tasks.filter((t) => t.startHour !== null && t.startHour !== undefined);
    const [y, m, d] = dateIso.split('-').map(Number);
    const now = new Date();
    const stamp =
      `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}` +
      `T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

    const esc = (s) =>
      String(s || '')
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//NamEiangAstroPlanner//Phase2Timeblock//TH',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Nam Eiang Timeblock Schedule',
      'X-WR-TIMEZONE:Asia/Bangkok'
    ];

    scheduled.forEach((t) => {
      const startTotalMin = Number(t.startHour) * 60;
      const endTotalMin = startTotalMin + (Number(t.durationMin) || 60);
      const sh = Math.floor(startTotalMin / 60);
      const sm = startTotalMin % 60;
      const eh = Math.min(23, Math.floor(endTotalMin / 60));
      const em = endTotalMin >= 24 * 60 ? 59 : endTotalMin % 60;

      const dtStart = `${y}${pad2(m)}${pad2(d)}T${pad2(sh)}${pad2(sm)}00`;
      const dtEnd = `${y}${pad2(m)}${pad2(d)}T${pad2(eh)}${pad2(em)}00`;

      lines.push(
        'BEGIN:VEVENT',
        `UID:${t.id}-${dateIso}@nam-eiang-planner`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Asia/Bangkok:${dtStart}`,
        `DTEND;TZID=Asia/Bangkok:${dtEnd}`,
        `SUMMARY:${esc(`[${t.priority}] ${t.title}`)}`,
        `DESCRIPTION:${esc(`หมวด: ${t.tag} • สร้างจาก Nam Eiang Astro Planner`)}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:ถึงเวลาเริ่ม Timeblock ตามแผนแล้ว',
        'TRIGGER:-PT10M',
        'END:VALARM',
        'END:VEVENT'
      );
    });

    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  function downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------- DAILY PLANNER RECORD CRUD & DASHBOARD ANALYTICS ---------- */
  function listDailyRecords(data) {
    const dateSet = new Set();
    Object.keys(data.dailyMeta || {}).forEach((iso) => dateSet.add(iso));
    (data.tasks || []).forEach((t) => {
      if (t.dateIso) dateSet.add(t.dateIso);
    });

    return Array.from(dateSet)
      .sort((a, b) => (a < b ? 1 : -1)) // newest first
      .map((dateIso) => {
        const meta = (data.dailyMeta && data.dailyMeta[dateIso]) || {};
        const stats = getDateStats(data, dateIso);
        const tasks = getTasksForDate(data, dateIso);
        let status = meta.status || (stats.total > 0 && stats.done === stats.total ? 'completed' : 'in_progress');
        if (meta.shutdownDone && status === 'in_progress') status = 'completed';
        return {
          dateIso,
          title: meta.title || (tasks[0] ? tasks[0].title : 'บันทึกประจำวัน'),
          status,
          mood: meta.mood || '',
          energy: meta.energy || 3,
          water: meta.water || 0,
          notes: meta.notes || '',
          gratitude: meta.gratitude || '',
          pomodoroCount: meta.pomodoroCount || 0,
          shutdownDone: Boolean(meta.shutdownDone),
          updatedAt: meta.updatedAt || '',
          stats,
          tasks
        };
      });
  }

  function upsertDailyRecord(data, dateIso, fields) {
    if (!dateIso) return null;
    const meta = getDailyMeta(data, dateIso);
    if (fields.title !== undefined) meta.title = String(fields.title).trim();
    if (fields.status !== undefined) meta.status = fields.status;
    if (fields.mood !== undefined) meta.mood = fields.mood;
    if (fields.energy !== undefined) meta.energy = Number(fields.energy) || 3;
    if (fields.water !== undefined) meta.water = Math.max(0, Math.min(8, Number(fields.water) || 0));
    if (fields.notes !== undefined) meta.notes = String(fields.notes);
    if (fields.gratitude !== undefined) meta.gratitude = String(fields.gratitude);
    if (fields.shutdownDone !== undefined) meta.shutdownDone = Boolean(fields.shutdownDone);
    meta.updatedAt = new Date().toISOString();

    if (Array.isArray(fields.newTasks)) {
      fields.newTasks.forEach((nt) => {
        const title = String(nt.title || '').trim();
        if (!title) return;
        data.tasks.push({
          id: uid('t'),
          title,
          dateIso,
          done: Boolean(nt.done),
          kanbanCol: nt.done ? 'done' : 'today',
          priority: nt.priority || 'P2',
          tag: nt.tag || 'งาน',
          quadrant: nt.priority === 'P1' ? 'do' : 'schedule',
          isTop3: Boolean(nt.isTop3),
          startHour: null,
          durationMin: 60,
          recurring: 'none',
          subtasks: []
        });
      });
    }

    saveData(data);
    return meta;
  }

  function deleteDailyRecord(data, dateIso, deleteTasksToo) {
    if (data.dailyMeta && data.dailyMeta[dateIso]) {
      delete data.dailyMeta[dateIso];
    }
    if (deleteTasksToo) {
      data.tasks = (data.tasks || []).filter((t) => t.dateIso !== dateIso);
    }
    saveData(data);
  }

  function getDashboardMetrics(data, todayIso) {
    const records = listDailyRecords(data);
    const todayStats = getDateStats(data, todayIso);

    // 7-day rolling window ending todayIso
    const last7 = [];
    let weekDone = 0;
    let weekTotal = 0;
    for (let i = 6; i >= 0; i--) {
      const iso = addDaysIso(todayIso, -i);
      const st = getDateStats(data, iso);
      const meta = (data.dailyMeta && data.dailyMeta[iso]) || {};
      weekDone += st.done;
      weekTotal += st.total;
      last7.push({
        dateIso: iso,
        stats: st,
        mood: meta.mood || '',
        water: meta.water || 0,
        pomodoroCount: meta.pomodoroCount || 0
      });
    }

    // Active consecutive streak of days with at least 1 completed task or record
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const iso = addDaysIso(todayIso, -i);
      const st = getDateStats(data, iso);
      const hasMeta = Boolean(data.dailyMeta && data.dailyMeta[iso] && (data.dailyMeta[iso].notes || data.dailyMeta[iso].title || data.dailyMeta[iso].shutdownDone));
      if (st.done > 0 || hasMeta) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }

    // Tag & Priority breakdown across all tasks
    const tagCounts = {};
    const prioCounts = { P1: 0, P2: 0, P3: 0, P4: 0 };
    let totalPomodoros = 0;
    (data.tasks || []).forEach((t) => {
      const tag = t.tag || 'งาน';
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      if (prioCounts[t.priority] !== undefined) prioCounts[t.priority]++;
    });
    Object.values(data.dailyMeta || {}).forEach((m) => {
      totalPomodoros += Number(m.pomodoroCount) || 0;
    });

    return {
      todayStats,
      weekDone,
      weekTotal,
      weekPct: weekTotal ? Math.round((weekDone / weekTotal) * 100) : 0,
      streak,
      totalRecords: records.length,
      totalTasks: (data.tasks || []).length,
      totalDoneTasks: (data.tasks || []).filter((t) => t.done).length,
      totalPomodoros,
      last7,
      tagCounts,
      prioCounts,
      recentRecords: records.slice(0, 6)
    };
  }

  NE.Planner = {
    WIDGET_CATALOG,
    STARTER_TEMPLATES,
    uid,
    toIso,
    parseIso,
    addDaysIso,
    loadData,
    saveData,
    loadTemplateState,
    saveTemplateState,
    getDailyMeta,
    getTasksForDate,
    getDateStats,
    carryOverUnfinished,
    getWeekDatesIso,
    getHabitWeeklyCount,
    listDailyRecords,
    upsertDailyRecord,
    deleteDailyRecord,
    getDashboardMetrics,
    buildTimeblockICS,
    downloadTextFile
  };
})(window);
