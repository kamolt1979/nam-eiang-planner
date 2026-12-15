/**
 * app.js
 * UI Controller & State Management for Nam Eiang Astro Planner (MVP)
 */
(function (global) {
  'use strict';

  const NE = global.NamEiang;
  const C = NE.Core;
  const STORAGE_KEY = 'nam_eiang_user_birth_input_v1';
  const THEME_KEY = 'planora_theme_v1';

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTheme() {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (_) {}
    if (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function applyTheme(theme, persist) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalized);
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, normalized);
      } catch (_) {}
    }
    const isDark = normalized === 'dark';
    ['btn-theme-toggle', 'btn-auth-theme-toggle'].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const iconEl = btn.querySelector('.theme-icon');
      const labelEl = btn.querySelector('.theme-label-text');
      if (iconEl) iconEl.textContent = isDark ? '☀️' : '🌙';
      if (labelEl) labelEl.textContent = isDark ? 'Light' : 'Dark';
      btn.setAttribute('title', isDark ? 'สลับเป็นธีมสว่าง (Light)' : 'สลับเป็นธีมมืด (Dark)');
    });
    const menuBadge = document.getElementById('user-menu-theme-badge');
    if (menuBadge) {
      menuBadge.textContent = isDark ? '🌙 Dark' : '☀️ Light';
    }
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISODate(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  function loadBirthInput() {
    const authUser = NE.Auth && NE.Auth.getCurrentUser();
    if (authUser && authUser.birth && authUser.birth.birthDate) {
      return authUser.birth;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.birthDate) return parsed;
      }
    } catch (_) {
      // ignore storage access issues
    }
    return {
      birthDate: '1992-11-28',
      birthTime: '09:30',
      unknownTime: false,
      placeKey: 'bkk'
    };
  }

  function saveBirthInput(input) {
    if (NE.Auth && NE.Auth.getCurrentUser()) {
      NE.Auth.updateProfile({ birth: input });
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
    } catch (_) {
      // ignore
    }
  }

  const todayObj = new Date();
  const initialBirth = loadBirthInput();

  const state = {
    view: 'dashboard', // 'dashboard' | 'planner' | 'records' | 'nameiang' | 'alerts' | 'profile'
    plannerMode: 'day', // 'day' | 'week' | 'month' inside Planner
    neSubView: 'daily', // 'daily' | 'monthly' inside Nam Eiang module
    science: 'bazi', // 'bazi' | 'thaksa' | '79'
    alertTab: 'timeline', // 'timeline' | 'settings' | 'export'
    alertFilter: 'all',
    navHistory: [], // stack of { view, plannerMode, neSubView, alertTab }
    selectedDate: new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate()),
    monthFilter: 'all',
    showFull9Base: false,
    profile: C.computeUserProfile(initialBirth),
    alertPrefs: NE.Alerts.loadPrefs(),
    cachedAlerts30: { events: [], countsByType: {} }
  };

  function getNavEntryLabel(entry) {
    if (!entry) return 'ย้อนกลับ';
    if (entry.view === 'dashboard') return 'Dashboard';
    if (entry.view === 'planner') {
      if (entry.plannerMode === 'week') return 'Planner (Week)';
      if (entry.plannerMode === 'month') return 'Planner (Month)';
      return 'Planner (Day)';
    }
    if (entry.view === 'records') return 'Records';
    if (entry.view === 'scrapbook') return 'Scrapbook';
    if (entry.view === 'profile') return 'โปรไฟล์';
    if (entry.view === 'nameiang') {
      return entry.neSubView === 'monthly' ? 'น่ำเอี๊ยง (เดือน)' : 'น่ำเอี๊ยง (วัน)';
    }
    if (entry.view === 'alerts') {
      if (entry.alertTab === 'settings') return 'ตั้งค่าเตือน';
      if (entry.alertTab === 'export') return 'ส่งออก .ics';
      return 'แจ้งเตือน';
    }
    return 'ย้อนกลับ';
  }

  function snapshotNav() {
    return { view: state.view, plannerMode: state.plannerMode, neSubView: state.neSubView, alertTab: state.alertTab };
  }

  function updateBackButton() {
    const btn = document.getElementById('btn-nav-back');
    const lbl = document.getElementById('btn-nav-back-label');
    if (!btn || !lbl) return;
    if (!state.navHistory.length) {
      btn.disabled = true;
      lbl.textContent = 'ย้อนกลับ';
      btn.setAttribute('title', 'อยู่หน้าแรกแล้ว');
    } else {
      const prev = state.navHistory[state.navHistory.length - 1];
      const prevLabel = getNavEntryLabel(prev);
      btn.disabled = false;
      lbl.textContent = prevLabel;
      btn.setAttribute('title', `กลับไปหน้า ${prevLabel} (Alt+←)`);
    }
  }

  function pushNavHistory(entry) {
    const top = state.navHistory[state.navHistory.length - 1];
    if (
      top &&
      top.view === entry.view &&
      top.plannerMode === entry.plannerMode &&
      top.neSubView === entry.neSubView &&
      top.alertTab === entry.alertTab
    ) {
      return;
    }
    state.navHistory.push(entry);
    if (state.navHistory.length > 30) state.navHistory.shift();
    updateBackButton();
  }

  function getDayTheme(lunar, ne, thaksa) {
    // 1. วันไม่มงคล: พื้นน้ำเงิน อักษรสีขาว
    if (ne.isPersonalClash || thaksa.todayRole === 'กาลกิณี' || ne.officer.tier === 'caution') {
      return 'inauspicious';
    }
    // 2. วันมงคล: พื้นแดง อักษรสีขาว
    if (ne.officer.tier === 'great' || lunar.isWanPhra || lunar.isChineseSpecial) {
      return 'auspicious';
    }
    // 3. วันเสาร์อาทิตย์ (หรือวันหยุด): พื้นขาว อักษรสีแดง
    if (ne.wdIdx === 0 || ne.wdIdx === 6 || lunar.isHoliday) {
      return 'weekend';
    }
    // 4. วันธรรมดา: พื้นขาว อักษรสีน้ำเงิน
    return 'weekday';
  }

  function getDayBundle(y, m, d) {
    const lunar = C.getLunarInfo(y, m, d);
    const nowHour =
      y === todayObj.getFullYear() && m === todayObj.getMonth() + 1 && d === todayObj.getDate()
        ? todayObj.getHours()
        : 12;
    const bazi = NE.BaZi.getBaZiForDate(y, m, d, nowHour, state.profile);
    const ne = NE.NamEiangAlmanac.getNamEiangForDate(y, m, d, lunar, bazi, state.profile);
    const thaksa = NE.ThaiAstro.getMahaThaksa(ne.wdIdx, state.profile);
    const sevenNine = NE.ThaiAstro.getSevenNine(ne.wdIdx, lunar, state.profile);
    const synthesis = NE.ThaiAstro.buildDailySynthesis(
      y, m, d, lunar, bazi, ne, thaksa, sevenNine, state.profile
    );
    const dayTheme = getDayTheme(lunar, ne, thaksa);
    return { y, m, d, lunar, bazi, ne, thaksa, sevenNine, synthesis, dayTheme };
  }

  function populateProvinceSelect() {
    const sel = document.getElementById('input-birth-place');
    sel.innerHTML = C.THAI_PROVINCES.map(
      (p) => `<option value="${p.key}">${p.name} (${p.lat.toFixed(2)}°N, ${p.lon.toFixed(2)}°E)</option>`
    ).join('');
  }

  function renderProfileSummary() {
    const p = state.profile;
    const u = NE.Auth && NE.Auth.getCurrentUser();
    const userHead = u
      ? `<div style="display:flex; align-items:center; gap:8px; margin-bottom:6px; padding-bottom:6px; border-bottom:1px solid var(--border);">
           <div class="avatar-circle" style="width:28px; height:28px; font-size:14px; background:${escHtml(u.avatarColor || '#2563eb')};">${escHtml(u.avatar || '🙂')}</div>
           <div style="min-width:0;">
             <div style="font-weight:800; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(u.displayName)}</div>
             <div style="font-size:11px; color:var(--muted);">@${escHtml(u.username)}</div>
           </div>
         </div>`
      : '';
    document.getElementById('sidebar-profile-summary').innerHTML = `
      ${userHead}
      <div>วันเกิด: <strong>วัน${p.birthDay} • ปี${p.zodiac}</strong></div>
      <div>ดิถีปาจื่อ: <strong class="accent">${p.dayMaster}</strong></div>
      <div>ราศี: <strong>ราศี${p.rasi}</strong> <span>${p.rasiDeg}</span></div>
      <div>ลัคนา: <strong class="accent">${p.unknownTime ? 'ไม่ระบุเวลา' : 'ราศี' + p.lakhana}</strong> <span>${p.lakhanaDeg}</span></div>
    `;

    // Sync Topbar Logged-In User Pill & Account Dropdown Menu
    if (u) {
      const avEl = document.getElementById('topbar-user-avatar');
      const nameEl = document.getElementById('topbar-user-name');
      const handleEl = document.getElementById('topbar-user-handle');
      const menuHead = document.getElementById('user-menu-header');
      if (avEl) {
        avEl.textContent = u.avatar || '🙂';
        avEl.style.background = u.avatarColor || '#2563eb';
      }
      if (nameEl) nameEl.textContent = u.displayName || u.username;
      if (handleEl) handleEl.textContent = '@' + u.username;
      if (menuHead) {
        menuHead.innerHTML = `
          <span class="user-avatar-badge">
            <span class="avatar-circle" style="width:40px; height:40px; font-size:20px; background:${escHtml(u.avatarColor || '#2563eb')};">${escHtml(u.avatar || '🙂')}</span>
            <span class="user-online-dot"></span>
          </span>
          <div style="min-width:0; flex:1;">
            <div style="font-weight:800; font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(u.displayName || u.username)}</div>
            <div style="font-size:11.5px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">@${escHtml(u.username)}${u.email ? ' • ' + escHtml(u.email) : ''}</div>
            <div style="font-size:11px; color:var(--success); font-weight:700; margin-top:2px;">● กำลังเข้าสู่ระบบ • ราศี${p.rasi}</div>
          </div>`;
      }
    }
  }

  function renderDaily(bundle) {
    const { y, m, d, lunar, bazi, ne, thaksa, sevenNine, synthesis, dayTheme } = bundle;
    const p = state.profile;

    // Topbar date picker sync (DD/MM/YYYY + hidden native picker)
    C.setDateField('topbar-date-picker', toISODate(state.selectedDate));

    // Row 1: Month & Year
    document.getElementById('ne-year-th').textContent = `พ.ศ. ${C.toThaiDigits(y + 543)}`;
    document.getElementById('ne-month-th').textContent = C.MONTHS_TH[m - 1];
    document.getElementById('ne-cn-year-month').textContent = `${lunar.yearGanZhi}年 • ${lunar.cnMonthName}`;
    document.getElementById('ne-year-en').textContent = String(y);
    document.getElementById('ne-month-en').textContent = C.MONTHS_EN[m - 1];

    // Row 2: Weekday bar (matches 4 day visual themes)
    const wdBar = document.getElementById('ne-weekday-bar');
    wdBar.className = `ne-weekday-bar theme-${dayTheme}`;
    document.getElementById('ne-wd-th').textContent = `วัน${ne.wdTh}`;
    document.getElementById('ne-wd-cn').textContent = ne.wdCn;
    document.getElementById('ne-wd-en').textContent = ne.wdEn;

    // Row 3: Giant Date Hero (matches 4 day visual themes)
    const heroEl = document.getElementById('ne-hero');
    heroEl.className = `ne-hero theme-${dayTheme}`;
    document.getElementById('ne-moon-icon').textContent = lunar.moonIcon;
    document.getElementById('ne-thai-phase').textContent = lunar.phaseLabel;
    document.getElementById('ne-thai-month').textContent = lunar.thaiMonthName;
    document.getElementById('ne-thai-zodiac').textContent = `ปี${lunar.zodiacTh}`;

    const bigNum = document.getElementById('ne-big-number');
    bigNum.textContent = String(d);
    bigNum.className = 'ne-giant-num';

    document.getElementById('ne-special-pill').textContent = lunar.festival || ne.officer.th;
    document.getElementById('ne-chop-seal').textContent = ne.chopChar;
    document.getElementById('ne-cn-date').textContent = lunar.cnFullChars;
    document.getElementById('ne-cn-th').textContent = lunar.cnShort;
    document.getElementById('ne-day-ganzhi').textContent = bazi.dayGanZhi;

    // Row 3.5: 3-Line Daily Summary inside white sheet
    document.getElementById('ne-daily-summary').innerHTML = synthesis.summaryHtml;
    document.getElementById('ne-summary-profile-tag').textContent = p.unknownTime
      ? `ราศี${p.rasi} • ${p.dayMaster.split(' ')[0]}`
      : `ราศี${p.rasi} ลัคนา${p.lakhana}`;

    // Row 4: Do / Don't
    document.getElementById('ne-do-text').textContent = ne.officer.doList.join(' • ');
    document.getElementById('ne-dont-text').textContent = ne.officer.dontList.join(' • ');

    // Row 5: Clash & Directions
    document.getElementById('ne-clash-text').textContent = `ปี${ne.clashZodiac} (${ne.clashAnimal})`;
    document.getElementById('ne-clash-dir').textContent = `ทิศชง: ${ne.clashDir}`;
    document.getElementById('ne-personal-clash-tag').classList.toggle('hidden', !ne.isPersonalClash);
    document.getElementById('ne-dir-wealth').textContent = ne.directions.wealth;
    document.getElementById('ne-dir-noble').textContent = ne.directions.noble;
    document.getElementById('ne-dir-joy').textContent = ne.directions.joy;

    // Row 6: Hours
    document.getElementById('ne-hours-strip').innerHTML = ne.daytimeHours
      .map(
        (h) => `
        <div class="ne-hour-cell ${h.good ? 'good' : ''}">
          <div>${h.label}</div>
          <div style="font-weight:600; font-size:11px;">${h.good ? 'มงคล' : 'ปกติ'}</div>
        </div>`
      )
      .join('');

    // Row 7: Auspicious Colors
    document.getElementById('ne-color-day').textContent = ne.wdTh;
    const colorCats = [
      { label: 'งาน/เดช', list: ne.colors.work, avoid: false },
      { label: 'เงิน/ศรี', list: ne.colors.money, avoid: false },
      { label: 'อุปถัมภ์', list: ne.colors.support, avoid: false },
      { label: 'กาลกิณี', list: ne.colors.avoid, avoid: true }
    ];
    document.getElementById('ne-color-row').innerHTML = colorCats
      .map(
        (c) => `
        <div class="ne-color-item ${c.avoid ? 'avoid' : ''}">
          <span style="font-weight:800; color:${c.avoid ? 'var(--ne-red)' : '#3b3326'};">${c.label}</span>
          <div class="swatch-group">
            ${c.list
              .map(
                (s) =>
                  `<span class="swatch"><span class="swatch-dot" style="background:${s.hex};"></span><span>${s.name}</span></span>`
              )
              .join('')}
          </div>
        </div>`
      )
      .join('');

    // Row 8: Iconic Lucky Numbers Footer
    const luckyHead = document.getElementById('ne-lucky-header');
    const luckyBadge = document.getElementById('ne-lucky-badge');
    const luckyNote = document.getElementById('ne-lucky-note');
    if (ne.isDrawDay) {
      luckyHead.className = 'ne-lucky-head draw-day';
      luckyBadge.textContent = `★ งวดวันที่ ${d} ${C.MONTHS_TH[m - 1]} ★`;
      luckyNote.textContent = `ชุดเลขนำโชคพิเศษประจำวันออกสลาก (${d} ${C.MONTHS_TH[m - 1]})`;
    } else {
      luckyHead.className = 'ne-lucky-head';
      luckyBadge.textContent = 'เลขมงคลประจำวัน';
      luckyNote.textContent = 'อิงกำลังดาวประจำวัน + ฐานน่ำเอี๊ยง';
    }

    document.getElementById('ne-lucky-digits').innerHTML = ne.luckyDigits
      .map(
        (num, idx) =>
          `<div class="ne-medallion tabular ${idx === 0 ? 'primary' : ''}" title="${idx === 0 ? 'เลขเด่นประจำแผ่น' : 'เลขนำโชค'}">${num}</div>`
      )
      .join('');
    document.getElementById('ne-lucky-pairs').textContent = ne.luckyPairs.join(' • ');

    // Right Column: Overall Synthesis
    const scorePill = document.getElementById('overall-score-pill');
    scorePill.textContent = `พลังวันรวม: ${synthesis.score}/100`;
    scorePill.className = `score-pill ${synthesis.score >= 80 ? 'good' : synthesis.score < 65 ? 'warn' : 'mid'}`;

    document.getElementById('synthesis-meters').innerHTML = synthesis.metrics
      .map(
        (item) => `
        <div class="meter-box">
          <div style="color:var(--muted);">${item.label}</div>
          <div class="meter-val ${item.tone}">${item.text}</div>
        </div>`
      )
      .join('');
    document.getElementById('synthesis-tip').innerHTML = synthesis.summaryHtml;

    // Tab 1: BaZi
    renderBaZi(bazi);
    // Tab 2: Maha Thaksa
    renderThaksa(thaksa, ne);
    // Tab 3: 7-Digit 9-Base
    renderSevenNine(sevenNine);
  }

  function renderBaZi(bazi) {
    const p = state.profile;
    const badge = document.getElementById('bazi-relation-badge');
    badge.textContent = bazi.tenGod.name;
    badge.className = `score-pill ${bazi.tenGod.tone === 'good' ? 'good' : bazi.tenGod.tone === 'warn' ? 'warn' : 'mid'}`;

    document.getElementById('bazi-pillars').innerHTML = bazi.pillars
      .map(
        (pil, idx) => `
        <div class="pillar-box ${idx === 2 ? 'day-pillar' : ''}">
          <div style="font-size:12px; color:var(--muted);">${pil.title}</div>
          <div class="pillar-cell" style="color:${pil.stem.color};">${pil.stem.ch} ${pil.stem.short}</div>
          <div class="pillar-cell">${pil.branch.ch} ${pil.branch.th}</div>
        </div>`
      )
      .join('');

    document.getElementById('bazi-elements').innerHTML = bazi.elements
      .map(
        (el) => `
        <div>
          <div style="display:flex; justify-content:space-between;">
            <strong>${el.name}</strong>
            <span class="tabular" style="color:var(--muted);">${el.pct}%</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${Math.min(100, el.pct * 2.4)}%; background:${el.color};"></div>
          </div>
        </div>`
      )
      .join('');

    const extraRelation = bazi.isYearZodiacClash
      ? ' • ⚠️ เสาวันชงกับปีนักษัตรของคุณ ควรเน้นความรอบคอบเป็นพิเศษ'
      : bazi.isHarmony
      ? ' • ✨ เสาวันฮะ (สมพงษ์) กับปีนักษัตรของคุณ เสริมพลังความราบรื่น'
      : '';

    document.getElementById('bazi-personal-note').textContent =
      `ดิถีเจ้าชะตา ${p.dayMaster} (เสาวันเกิด ${p.dayPillar}) พบเสาวัน ${bazi.pillars[2].label} → เกณฑ์ "${bazi.tenGod.name}": ${bazi.tenGod.meaning}${extraRelation}`;
  }

  function renderThaksa(thaksa, ne) {
    const p = state.profile;
    document.getElementById('thaksa-subtitle').textContent = `คนเกิดวัน${p.birthDay} เทียบกับวัน${ne.wdTh}`;
    const roleEl = document.getElementById('thaksa-today-role');
    roleEl.textContent = `วันนี้ตกภูมิ: ${thaksa.todayRole}`;
    roleEl.className = `score-pill ${thaksa.todayRole === 'กาลกิณี' ? 'warn' : 'good'}`;

    document.getElementById('thaksa-grid').innerHTML = thaksa.compassOrder
      .map((cell) => {
        if (!cell) {
          return `
            <div class="thaksa-cell center">
              <strong>มหาทักษา</strong>
              <span style="color:var(--muted); font-size:11.5px;">เกิด${p.birthDay}</span>
            </div>`;
        }
        return `
          <div class="thaksa-cell ${cell.isToday ? 'today' : ''} ${cell.isKalakini ? 'kalakini' : ''}">
            <div style="display:flex; justify-content:space-between; color:var(--muted); font-size:11.5px;">
              <span>${cell.num}</span>
              <span style="color:var(--ne-red); font-weight:800;">${cell.isToday ? '★ วันนี้' : cell.shortDir}</span>
            </div>
            <div style="font-weight:800; color:${cell.isKalakini ? 'var(--ne-red)' : 'var(--text)'};">${cell.role}</div>
            <div style="font-size:11.5px; color:var(--muted);">${cell.key.replace('กลางวัน', '').replace('กลางคืน', '(ราหู)')}</div>
          </div>`;
      })
      .join('');

    document.getElementById('thaksa-meaning').textContent = thaksa.todayDesc;
    document.getElementById('thaksa-highlights').innerHTML = `
      <div>• <strong>ทิศศรี (โชคลาภ):</strong> ${thaksa.sri.dir} (ดาว ${thaksa.sri.num})</div>
      <div>• <strong>ทิศเดช (การงาน):</strong> ${thaksa.dech.dir} (ดาว ${thaksa.dech.num})</div>
      <div>• <strong>ทิศมนตรี (อุปถัมภ์):</strong> ${thaksa.montri.dir} (ดาว ${thaksa.montri.num})</div>
      <div style="color:var(--ne-red);">• <strong>ทิศกาลกิณี (ควรเลี่ยง):</strong> ${thaksa.kalakini.dir} (ดาว ${thaksa.kalakini.num})</div>
    `;
  }

  function renderSevenNine(sn) {
    document.getElementById('seven-nine-head').innerHTML =
      `<th>ฐาน</th>` +
      sn.houses
        .map((h, i) => `<th class="${i === sn.activeCol ? 'active-col' : ''}">${h}</th>`)
        .join('');

    const visibleRows = sn.rows.filter((r) => state.showFull9Base || !r.extra);
    document.getElementById('seven-nine-body').innerHTML = visibleRows
      .map(
        (r) => `
        <tr class="${r.summary ? 'summary-row' : ''}">
          <td>${r.label}</td>
          ${r.data
            .map(
              (val, i) =>
                `<td class="tabular ${i === sn.activeCol ? 'active-col' : ''}" style="${r.bold ? 'font-weight:800;' : ''}">${val}</td>`
            )
            .join('')}
        </tr>`
      )
      .join('');

    document.getElementById('sn-good-house').textContent = sn.goodText;
    document.getElementById('sn-warn-house').textContent = sn.warnText;
  }

  function renderMonthly() {
    const y = state.selectedDate.getFullYear();
    const m = state.selectedDate.getMonth() + 1;
    const selectedD = state.selectedDate.getDate();

    // Filter chip states
    ['all', 'good', 'bad', 'buddha', 'chinese', 'draw', 'clash'].forEach((f) => {
      document.getElementById(`flt-${f}`).classList.toggle('active', state.monthFilter === f);
    });

    // Wall Calendar Header
    const midLunar = C.getLunarInfo(y, m, 15);
    document.getElementById('wall-year-sub').textContent = `พ.ศ. ${C.toThaiDigits(y + 543)} • ปี${midLunar.zodiacTh} (${midLunar.yearGanZhi}年)`;
    document.getElementById('wall-month-title').textContent = `${C.MONTHS_TH[m - 1]} • ${C.MONTHS_EN[m - 1]} ${y}`;
    document.getElementById('wall-cn-month').textContent = midLunar.cnMonthName;

    const firstDow = new Date(y, m - 1, 1).getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells = [];

    for (let b = 0; b < firstDow; b++) {
      cells.push('<div class="ne-day-cell blank"></div>');
    }

    let selectedBundle = null;
    for (let day = 1; day <= daysInMonth; day++) {
      const bundle = getDayBundle(y, m, day);
      if (day === selectedD) selectedBundle = bundle;

      const { lunar, ne, dayTheme } = bundle;
      let matches = true;
      if (state.monthFilter === 'good') matches = dayTheme === 'auspicious';
      else if (state.monthFilter === 'bad') matches = dayTheme === 'inauspicious';
      else if (state.monthFilter === 'buddha') matches = lunar.isWanPhra;
      else if (state.monthFilter === 'chinese') matches = lunar.isChineseSpecial;
      else if (state.monthFilter === 'draw') matches = ne.isDrawDay;
      else if (state.monthFilter === 'clash') matches = ne.isPersonalClash;

      const isToday =
        y === todayObj.getFullYear() && m === todayObj.getMonth() + 1 && day === todayObj.getDate();
      const mainColor = ne.colors.money[0].hex;

      cells.push(`
        <button class="ne-day-cell theme-${dayTheme} ${day === selectedD ? 'selected' : ''} ${matches ? '' : 'dimmed'}" onclick="App.selectDayInMonth(${day})">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; width:100%;">
            <span class="ne-cell-num tabular ${isToday ? 'is-today' : ''}">${day}</span>
            <span class="swatch-dot" style="background:${mainColor}; border-color:rgba(255,255,255,0.65); margin-top:2px;" title="สีมงคลเด่น"></span>
          </div>
          <div style="width:100%; margin-top:4px;">
            <div class="ne-cell-lunar">${lunar.phaseLabel}</div>
            <div class="ne-cell-sub">
              <span>${lunar.cnMonth}/${lunar.lunarDay}</span>
              <span>${ne.isDrawDay ? '🍀' : ''}${lunar.isWanPhra ? '🪷' : ''}${lunar.isChineseSpecial ? '🏮' : ''}${ne.isPersonalClash ? '⚠️' : ''}</span>
            </div>
          </div>
        </button>`);
    }

    const totalCells = firstDow + daysInMonth;
    const trailing = (7 - (totalCells % 7)) % 7;
    for (let t = 0; t < trailing; t++) {
      cells.push('<div class="ne-day-cell blank"></div>');
    }

    document.getElementById('month-grid').innerHTML = cells.join('');

    // Render Side Preview for selected day
    if (selectedBundle) {
      const { d, lunar, bazi, ne, thaksa, sevenNine, synthesis, dayTheme } = selectedBundle;
      const numEl = document.getElementById('mp-big-num');
      numEl.textContent = String(d);
      numEl.className = `mp-num-badge tabular theme-${dayTheme}`;
      numEl.style.color = '';

      document.getElementById('mp-date').textContent = `วัน${ne.wdTh} ${C.formatDDMMYYYY(y, m, d)}`;
      document.getElementById('mp-lunar').textContent = `${lunar.phaseLabel} ${lunar.thaiMonthName} • ${lunar.cnShort}`;

      const tags = [];
      if (ne.isGoodDay) tags.push(`<span class="score-pill good">⭐ ${ne.officer.th.split(' ')[0]}</span>`);
      if (lunar.isWanPhra) tags.push(`<span class="score-pill mid">🪷 วันพระ</span>`);
      if (lunar.isChineseSpecial) tags.push(`<span class="score-pill warn">🏮 วันจีน</span>`);
      if (ne.isDrawDay) tags.push(`<span class="score-pill warn">🍀 วันเลขเด่น</span>`);
      if (ne.isPersonalClash) tags.push(`<span class="score-pill warn" style="background:var(--ne-red); color:#fff;">⚠️ ชงปี${state.profile.zodiac}</span>`);
      document.getElementById('mp-tags').innerHTML =
        tags.join('') || `<span style="font-size:12px; color:var(--muted);">${lunar.festival || ne.officer.th}</span>`;

      document.getElementById('mp-summary').innerHTML = synthesis.summaryHtml;
      document.getElementById('mp-do').textContent = ne.officer.doList.join(', ');
      document.getElementById('mp-dont').textContent = ne.officer.dontList.join(', ');
      document.getElementById('mp-colors').innerHTML = [ne.colors.work[0], ne.colors.money[0]]
        .map(
          (c) => `<span class="swatch"><span class="swatch-dot" style="background:${c.hex};"></span>${c.name}</span>`
        )
        .join('');
      document.getElementById('mp-lucky').textContent = `${ne.luckyDigits.join('-')} (${ne.luckyPairs.join(', ')})`;

      document.getElementById('mp-bazi').textContent = `☯️ ปาจื่อ: เสาวัน ${bazi.pillars[2].label} • ${bazi.tenGod.name}`;
      document.getElementById('mp-thaksa').textContent = `☸️ มหาทักษา: ตกภูมิ "${thaksa.todayRole}"`;
      document.getElementById('mp-79').textContent = `🔢 7 ตัว 9 ฐาน: เด่นภพ${sevenNine.activeHouse} (ฐานรวม ${sevenNine.activeSum})`;
    }
  }

  /* ---------- PHASE 3: ALERTS, BELL POPOVER, BANNER & ICS ---------- */
  function showToast(badge, title, body, tone) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const item = document.createElement('div');
    item.className = `toast-item ${tone || ''}`;
    item.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:3px;">
        <strong>${badge}</strong>
        <button style="border:none; background:transparent; color:var(--muted); font-weight:700;" onclick="this.closest('.toast-item').remove()">✕</button>
      </div>
      <div style="font-weight:800; margin-bottom:2px;">${title}</div>
      <div style="color:var(--muted); font-size:12px; line-height:1.45;">${body}</div>`;
    container.prepend(item);
    setTimeout(() => {
      if (item.parentNode) item.remove();
    }, 5200);
  }

  function refreshAlertsCache() {
    const startToday = new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate());
    state.cachedAlerts30 = NE.Alerts.scanUpcomingAlerts(
      startToday,
      30,
      state.profile,
      state.alertPrefs,
      getDayBundle
    );
  }

  function updatePushButtons() {
    const perm = NE.Alerts.getNotificationPermission();
    const topBtn = document.getElementById('btn-push-status');
    const setBtn = document.getElementById('settings-push-btn');
    if (!topBtn || !setBtn) return;

    if (perm === 'granted') {
      topBtn.textContent = '🌐 แจ้งเตือนเบราว์เซอร์: เปิดอยู่ ✓';
      topBtn.style.borderColor = 'var(--success)';
      topBtn.style.color = 'var(--success)';
      setBtn.textContent = 'เปิดอยู่ ✓';
    } else if (perm === 'denied') {
      topBtn.textContent = '🌐 เบราว์เซอร์บล็อกแจ้งเตือน';
      topBtn.style.borderColor = 'var(--error)';
      topBtn.style.color = 'var(--error)';
      setBtn.textContent = 'ถูกบล็อกในเบราว์เซอร์';
    } else if (perm === 'unsupported') {
      topBtn.textContent = '🌐 ไม่รองรับ Push บนอุปกรณ์นี้';
      setBtn.textContent = 'ไม่รองรับ';
    } else {
      topBtn.textContent = '🌐 แจ้งเตือนเบราว์เซอร์: ยังไม่เปิด';
      topBtn.style.borderColor = '';
      topBtn.style.color = '';
      setBtn.textContent = 'ขอสิทธิ์เปิด';
    }
  }

  function renderBellAndBanner() {
    const mutedSet = new Set(state.alertPrefs.mutedKeys || []);
    const activeEvents = state.cachedAlerts30.events.filter((ev) => !mutedSet.has(ev.key));
    const urgent7 = activeEvents.filter((ev) => ev.daysAway <= 7);

    document.getElementById('sidebar-alert-badge').textContent = String(activeEvents.length);
    document.getElementById('topbar-bell-count').textContent = String(urgent7.length);

    // Popover list
    const popList = document.getElementById('bell-popover-list');
    if (!urgent7.length) {
      popList.innerHTML = '<div style="padding:18px; text-align:center; color:var(--muted); font-size:12px;">ไม่มีแจ้งเตือนใน 7 วันข้างหน้า</div>';
    } else {
      popList.innerHTML = urgent7
        .slice(0, 8)
        .map((ev) => {
          const when = ev.daysAway === 0 ? 'วันนี้' : ev.daysAway === 1 ? 'พรุ่งนี้' : `อีก ${ev.daysAway} วัน`;
          const col = ev.theme === 'inauspicious' ? 'var(--ne-blue)' : 'var(--ne-red)';
          return `
            <button class="bell-item" onclick="App.jumpToAlertDate('${ev.dateIso}')">
              <div style="font-weight:800; color:${col};">${when} • ${ev.dateLabel}</div>
              <div style="font-weight:700; color:var(--text);">${ev.icon} ${ev.title}</div>
              <div style="color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${ev.tip}</div>
            </button>`;
        })
        .join('');
    }

    // Daily View 48-hour Smart Alert Banner (today or tomorrow)
    const bannerEl = document.getElementById('daily-alert-banner');
    const todayIso = toISODate(todayObj);
    const priorityOrder = { clash: 1, chinese: 2, buddha: 3, draw: 4, auspicious: 5 };
    const soon48 = activeEvents
      .filter((ev) => ev.daysAway <= 1)
      .sort((a, b) => a.daysAway - b.daysAway || (priorityOrder[a.type] || 9) - (priorityOrder[b.type] || 9));

    if (!soon48.length || state.alertPrefs.dismissedBannerDate === todayIso) {
      bannerEl.classList.add('hidden');
      bannerEl.innerHTML = '';
      return;
    }

    const topEv = soon48[0];
    const whenBadge = topEv.daysAway === 0 ? 'วันนี้' : 'พรุ่งนี้';
    bannerEl.className = `alert-banner theme-${topEv.theme}`;
    bannerEl.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
        <div class="alert-banner-icon ${topEv.theme}">${topEv.icon}</div>
        <div style="font-size:12.5px; min-width:0;">
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
            <span class="legend-badge theme-${topEv.theme}">${whenBadge} • ${topEv.dateLabel}</span>
            <strong>${topEv.title}</strong>
          </div>
          <div style="color:var(--muted); margin-top:2px;">${topEv.tip}</div>
        </div>
      </div>
      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; flex-shrink:0;">
        <button class="btn" onclick="App.jumpToAlertDate('${topEv.dateIso}')">ดูแผ่นฉีกวันนั้น</button>
        <button class="btn btn-primary" onclick="App.exportSingleICS('${topEv.key}')">📅 + .ics</button>
        <button class="btn btn-icon" style="width:30px; height:30px; font-size:12px;" onclick="App.dismissDailyBanner()" title="ซ่อนวันนี้">✕</button>
      </div>`;
  }

  function renderAlertsView() {
    const prefs = state.alertPrefs;
    const mutedSet = new Set(prefs.mutedKeys || []);
    const p = state.profile;

    document.getElementById('alerts-header-sub').textContent =
      `ผูกกับดวง: วัน${p.birthDay} • ปี${p.zodiac} • ดิถี${p.dayMaster} • ราศี${p.rasi}${p.unknownTime ? '' : ' ลัคนา' + p.lakhana}`;

    const enabledCount = Object.values(prefs.rules).filter(Boolean).length;
    document.getElementById('alerts-active-summary').textContent = `เปิดแจ้งเตือนอยู่ ${enabledCount} / ${NE.Alerts.RULE_DEFINITIONS.length} หมวด`;

    updatePushButtons();

    // Filter chips
    ['all', 'clash', 'buddha', 'chinese', 'auspicious', 'draw'].forEach((f) => {
      document.getElementById(`atf-${f}`).classList.toggle('active', state.alertFilter === f);
    });

    // Timeline list
    const list = state.cachedAlerts30.events.filter(
      (ev) => state.alertFilter === 'all' || ev.type === state.alertFilter
    );
    const listEl = document.getElementById('alerts-timeline-list');
    if (!list.length) {
      listEl.innerHTML =
        '<div class="card" style="text-align:center; color:var(--muted); border-style:dashed;">ไม่มีรายการแจ้งเตือนในหมวดนี้ (ลองเปิดหมวดเพิ่มเติมในแท็บ "ตั้งค่าการแจ้งเตือน")</div>';
    } else {
      listEl.innerHTML = list
        .map((ev) => {
          const isMuted = mutedSet.has(ev.key);
          const countdown = ev.daysAway === 0 ? 'วันนี้!' : ev.daysAway === 1 ? 'พรุ่งนี้' : `อีก ${ev.daysAway} วัน`;
          return `
            <div class="alert-card ${isMuted ? 'muted' : ''}">
              <div style="display:flex; align-items:flex-start; gap:12px; min-width:0;">
                <div class="alert-date-pill ${ev.theme}">
                  <div style="font-weight:700; opacity:0.9;">${countdown}</div>
                  <div style="font-weight:900; margin-top:2px;">${ev.dateLabel}</div>
                </div>
                <div style="font-size:12.5px; min-width:0; display:flex; flex-direction:column; gap:3px;">
                  <div style="font-weight:800; font-size:14px;">${ev.icon} ${ev.title}</div>
                  <div style="color:var(--muted);">${ev.subtitle}</div>
                  <div style="font-weight:700; color:var(--text);">💡 ${ev.tip}</div>
                </div>
              </div>
              <div class="alert-card-actions">
                <button class="btn" onclick="App.jumpToAlertDate('${ev.dateIso}')">🧧 ดูแผ่นฉีก</button>
                <button class="btn btn-soft-red" onclick="App.exportSingleICS('${ev.key}')">📅 + ปฏิทิน (.ics)</button>
                <button class="link-btn" style="color:var(--muted);" onclick="App.toggleMuteAlert('${ev.key}')">${isMuted ? '🔔 เปิดเตือนกลับ' : '🔕 ปิดเตือนวันนี้'}</button>
              </div>
            </div>`;
        })
        .join('');
    }

    // Morning Brief Preview for TODAY
    const todayBundle = getDayBundle(
      todayObj.getFullYear(),
      todayObj.getMonth() + 1,
      todayObj.getDate()
    );
    const tNe = todayBundle.ne;
    const tBoost = tNe.colors.money.map((c) => c.name).join(' / ');
    const tAvoid = tNe.colors.avoid.map((c) => c.name).join(' / ');
    const tHours = tNe.daytimeHours.filter((h) => h.good).slice(0, 2).map((h) => `${h.label} น.`).join(' และ ');
    const nextUrgent = state.cachedAlerts30.events.find((ev) => ev.daysAway >= 1 && !mutedSet.has(ev.key));

    document.getElementById('morning-brief-time').textContent = `${prefs.morningTime || '07:00'} น.`;
    document.getElementById('morning-brief-preview').innerHTML = `
      <div style="font-weight:800; color:var(--ne-red);">วัน${tNe.wdTh} ${C.formatDDMMYYYY(todayBundle.y, todayBundle.m, todayBundle.d)} • ${tNe.officer.th}</div>
      <div>เหมาะทำ: <strong>${tNe.officer.doList.slice(0, 2).join(', ')}</strong></div>
      <div>🎨 สีเสริมเงิน: <strong>${tBoost}</strong> (เลี่ยง${tAvoid}) • 🕒 ยามดี ${tHours || '07-09 น.'}</div>
      ${nextUrgent ? `<div style="border-top:1px dashed var(--border-strong); padding-top:6px; color:var(--ne-blue); font-weight:700;">🔔 ถัดไป (${nextUrgent.daysAway === 1 ? 'พรุ่งนี้' : 'อีก ' + nextUrgent.daysAway + ' วัน'}): ${nextUrgent.icon} ${nextUrgent.title}</div>` : ''}`;

    // 30-day stats
    const cts = state.cachedAlerts30.countsByType;
    document.getElementById('alerts-30d-stats').innerHTML = `
      <div class="auto-preview-cell"><div style="color:var(--muted);">🪷 วันพระ/โกน</div><div style="font-size:18px; font-weight:900;" class="tabular">${cts.buddha || 0} วัน</div></div>
      <div class="auto-preview-cell"><div style="color:var(--muted);">🏮 วันจีน/ไหว้เจ้า</div><div style="font-size:18px; font-weight:900; color:var(--ne-red);" class="tabular">${cts.chinese || 0} วัน</div></div>
      <div class="auto-preview-cell"><div style="color:var(--muted);">⚠️ วันชง/กาลกิณี</div><div style="font-size:18px; font-weight:900; color:var(--ne-blue);" class="tabular">${cts.clash || 0} วัน</div></div>
      <div class="auto-preview-cell"><div style="color:var(--muted);">⭐ วันมหามงคล</div><div style="font-size:18px; font-weight:900; color:var(--success);" class="tabular">${cts.auspicious || 0} วัน</div></div>`;

    // Settings tab rules
    document.getElementById('alerts-rules-list').innerHTML = NE.Alerts.RULE_DEFINITIONS.map((r) => {
      const isOn = Boolean(prefs.rules[r.id]);
      return `
        <div class="rule-row">
          <div style="min-width:0;">
            <div style="font-weight:800; font-size:13.5px; display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
              <span>${r.icon} ${r.name}</span>
              <span style="font-size:11px; font-weight:600; color:var(--muted); background:var(--bg); border:1px solid var(--border); padding:1px 6px; border-radius:6px;">${r.lead}</span>
            </div>
            <div style="font-size:12px; color:var(--muted); margin-top:3px;">${r.desc}</div>
          </div>
          <button class="switch-btn ${isOn ? 'on' : ''}" onclick="App.toggleAlertRule('${r.id}')" aria-label="สลับเปิดปิด ${r.name}">
            <span class="switch-knob"></span>
          </button>
        </div>`;
    }).join('');

    document.getElementById('pref-morning-time').value = prefs.morningTime || '07:00';
    document.getElementById('pref-eve-alarm').value = prefs.eveAlarm || '20:00';

    if (state.alertTab === 'export') {
      App.renderExportSummary();
    }
  }

  function renderAstroWhisper(bundle) {
    const dot = document.getElementById('astro-whisper-dot');
    const txt = document.getElementById('astro-whisper-text');
    if (!dot || !txt) return;
    dot.className = `astro-dot ${bundle.dayTheme}`;
    const labelMap = {
      weekday: 'วันธรรมดา',
      weekend: 'วันหยุด',
      auspicious: 'วันมงคล',
      inauspicious: bundle.ne.isPersonalClash ? `ชงปี${state.profile.zodiac}` : 'วันควรระวัง'
    };
    const firstGoodHr = bundle.ne.daytimeHours.find((h) => h.good);
    const boost = bundle.ne.colors.money[0].name;
    txt.textContent = `${labelMap[bundle.dayTheme]} • สีเสริม: ${boost}${firstGoodHr ? ' • ยามดี ' + firstGoodHr.label : ''} 🧧`;
  }

  function renderAll() {
    renderProfileSummary();
    refreshAlertsCache();
    renderBellAndBanner();
    const y = state.selectedDate.getFullYear();
    const m = state.selectedDate.getMonth() + 1;
    const d = state.selectedDate.getDate();
    const bundle = getDayBundle(y, m, d);
    renderAstroWhisper(bundle);
    renderDaily(bundle);
    if (global.PlannerUI) {
      global.PlannerUI.syncBadges();
      const recBadge = document.getElementById('sidebar-records-badge');
      if (recBadge && NE.Planner) {
        recBadge.textContent = String(NE.Planner.listDailyRecords(global.PlannerUI.getData()).length);
      }
    }
    if (state.view === 'dashboard' && global.DashboardUI) {
      global.DashboardUI.renderDashboard();
    }
    if (state.view === 'records' && global.DashboardUI) {
      global.DashboardUI.renderRecordsView();
    }
    if (state.view === 'scrapbook' && global.ScrapbookUI) {
      global.ScrapbookUI.render();
    } else if (global.ScrapbookUI) {
      global.ScrapbookUI.syncBadges();
    }
    if (state.view === 'profile' && global.DashboardUI) {
      global.DashboardUI.renderProfilePage();
    }
    if (state.view === 'nameiang' && state.neSubView === 'monthly') {
      renderMonthly();
    }
    if (state.view === 'planner' && global.PlannerUI) {
      global.PlannerUI.render();
    }
    if (state.view === 'alerts') {
      renderAlertsView();
    }
  }

  function triggerTearAnim() {
    const sheet = document.getElementById('ne-sheet');
    if (!sheet) return;
    sheet.classList.remove('animate-tear');
    void sheet.offsetWidth;
    sheet.classList.add('animate-tear');
  }

  // Public App API
  const App = {
    getSelectedDateIso() {
      return toISODate(state.selectedDate);
    },

    getDayBundle,

    getProfile() {
      return state.profile;
    },

    renderAll,

    showToast,

    onAuthSessionChanged() {
      state.navHistory = [];
      state.profile = C.computeUserProfile(loadBirthInput());
      state.alertPrefs = NE.Alerts.loadPrefs();
      if (global.PlannerUI && global.PlannerUI.reloadUser) {
        global.PlannerUI.reloadUser();
      }
      if (global.ScrapbookUI && global.ScrapbookUI.reloadUser) {
        global.ScrapbookUI.reloadUser();
      }
      if (global.DashboardUI) {
        global.DashboardUI.renderAuthGate();
      }
      if (NE.Auth && NE.Auth.getCurrentUser()) {
        App.switchView('dashboard', { skipHistory: true });
        renderAll();
      }
      updateBackButton();
    },

    onProfileUpdated() {
      state.profile = C.computeUserProfile(loadBirthInput());
      renderAll();
    },

    goBack() {
      if (state.navHistory.length) {
        const prev = state.navHistory.pop();
        state.plannerMode = prev.plannerMode || 'day';
        state.neSubView = prev.neSubView || 'daily';
        state.alertTab = prev.alertTab || 'timeline';
        if (global.PlannerUI && global.PlannerUI.setMode) {
          global.PlannerUI.setMode(state.plannerMode);
        }
        App.switchView(prev.view, { skipHistory: true });
        if (prev.view === 'alerts') {
          App.switchAlertTab(state.alertTab, { skipHistory: true });
        }
        updateBackButton();
        return;
      }
      if (state.view !== 'dashboard') {
        App.switchView('dashboard', { skipHistory: true });
      }
      updateBackButton();
    },

    switchPlannerMode(mode, opts) {
      if (!['day', 'week', 'month'].includes(mode)) return;
      const skipHistory = Boolean(opts && opts.skipHistory);
      if (!skipHistory && state.view === 'planner' && mode !== state.plannerMode) {
        pushNavHistory(snapshotNav());
      }
      state.plannerMode = mode;
      if (state.view !== 'planner') {
        App.switchView('planner', { skipHistory });
      }
      if (global.PlannerUI && global.PlannerUI.setMode) {
        global.PlannerUI.setMode(mode);
      }
      updateBackButton();
    },

    stepPlannerPeriod(delta) {
      if (state.plannerMode === 'week') {
        App.stepDate(delta * 7);
      } else if (state.plannerMode === 'month') {
        App.stepMonth(delta);
      } else {
        App.stepDate(delta);
      }
    },

    switchView(view, opts) {
      const skipHistory = Boolean(opts && opts.skipHistory);
      const prevSnap = snapshotNav();
      let requestedNeSub = null;

      // Backward compatibility if anything requests 'daily' or 'monthly' directly
      if (view === 'daily' || view === 'monthly') {
        requestedNeSub = view;
        view = 'nameiang';
      }

      if (!skipHistory) {
        const viewChanged = view !== prevSnap.view;
        const subChanged = view === 'nameiang' && requestedNeSub && requestedNeSub !== prevSnap.neSubView;
        if (viewChanged || subChanged) {
          pushNavHistory(prevSnap);
        }
      }

      if (requestedNeSub) {
        state.neSubView = requestedNeSub;
      }
      state.view = view;
      ['dashboard', 'planner', 'records', 'scrapbook', 'nameiang', 'alerts', 'profile'].forEach((v) => {
        const viewEl = document.getElementById(`view-${v}`);
        const tabEl = document.getElementById(`tab-view-${v}`);
        const navEl = document.getElementById(`nav-${v}`);
        if (viewEl) viewEl.classList.toggle('hidden', view !== v);
        if (tabEl) tabEl.classList.toggle('active', view === v);
        if (navEl) navEl.classList.toggle('active', view === v);
      });
      if (view === 'dashboard' && global.DashboardUI) global.DashboardUI.renderDashboard();
      if (view === 'records' && global.DashboardUI) global.DashboardUI.renderRecordsView();
      if (view === 'scrapbook' && global.ScrapbookUI) global.ScrapbookUI.render();
      if (view === 'profile' && global.DashboardUI) global.DashboardUI.renderProfilePage();
      if (view === 'nameiang') {
        App.switchNamEiangSub(state.neSubView, { skipHistory: true });
      }
      if (view === 'planner' && global.PlannerUI) global.PlannerUI.render();
      if (view === 'alerts') renderAlertsView();
      updateBackButton();
    },

    switchNamEiangSub(sub, opts) {
      const skipHistory = Boolean(opts && opts.skipHistory);
      if (!skipHistory && state.view === 'nameiang' && sub !== state.neSubView) {
        pushNavHistory(snapshotNav());
      }
      state.neSubView = sub;
      document.getElementById('view-daily').classList.toggle('hidden', sub !== 'daily');
      document.getElementById('view-monthly').classList.toggle('hidden', sub !== 'monthly');
      document.getElementById('ne-subtab-daily').classList.toggle('active', sub === 'daily');
      document.getElementById('ne-subtab-monthly').classList.toggle('active', sub === 'monthly');
      if (sub === 'monthly') renderMonthly();
      updateBackButton();
    },

    switchAlertTab(tab, opts) {
      const skipHistory = Boolean(opts && opts.skipHistory);
      if (!skipHistory && state.view === 'alerts' && tab !== state.alertTab) {
        pushNavHistory(snapshotNav());
      }
      state.alertTab = tab;
      ['timeline', 'settings', 'export'].forEach((t) => {
        document.getElementById(`alert-panel-${t}`).classList.toggle('hidden', tab !== t);
        document.getElementById(`alert-tab-${t}`).classList.toggle('active', tab === t);
      });
      if (tab === 'export') App.renderExportSummary();
      updateBackButton();
    },

    setAlertFilter(f) {
      state.alertFilter = f;
      renderAlertsView();
    },

    toggleAlertRule(ruleId) {
      state.alertPrefs.rules[ruleId] = !state.alertPrefs.rules[ruleId];
      NE.Alerts.savePrefs(state.alertPrefs);
      refreshAlertsCache();
      renderBellAndBanner();
      renderAlertsView();
    },

    toggleMuteAlert(evKey) {
      const list = new Set(state.alertPrefs.mutedKeys || []);
      if (list.has(evKey)) list.delete(evKey);
      else list.add(evKey);
      state.alertPrefs.mutedKeys = Array.from(list);
      NE.Alerts.savePrefs(state.alertPrefs);
      renderBellAndBanner();
      renderAlertsView();
    },

    updateAlertTiming() {
      state.alertPrefs.morningTime = document.getElementById('pref-morning-time').value || '07:00';
      state.alertPrefs.eveAlarm = document.getElementById('pref-eve-alarm').value || '20:00';
      NE.Alerts.savePrefs(state.alertPrefs);
      renderAlertsView();
      showToast('⏰ บันทึกเวลาแจ้งเตือนแล้ว', `เช้า ${state.alertPrefs.morningTime} น.`, 'ค่าเวลาใหม่จะถูกใช้กับการสร้างไฟล์ปฏิทิน (.ics) ทันที', 'tone-good');
    },

    dismissDailyBanner() {
      state.alertPrefs.dismissedBannerDate = toISODate(todayObj);
      NE.Alerts.savePrefs(state.alertPrefs);
      renderBellAndBanner();
    },

    async manualCloudSync() {
      const cur = NE.Auth && NE.Auth.getCurrentUser();
      if (!cur || !cur.isCloud || !NE.Cloud || !NE.Cloud.isEnabled()) {
        showToast('💾 โหมด Local Cache', 'บัญชีนี้เก็บข้อมูลในเบราว์เซอร์นี้เท่านั้น', 'ออกจากระบบแล้วสร้างบัญชี Supabase เพื่อซิงก์ข้ามเครื่องครับ', 'tone-blue');
        return;
      }
      await NE.Cloud.sync.flushNow();
      const res = await NE.Cloud.sync.pullAllForUser(cur.id);
      if (res.ok) {
        if (global.PlannerUI && global.PlannerUI.reloadUser) global.PlannerUI.reloadUser();
        if (global.ScrapbookUI && global.ScrapbookUI.reloadUser) global.ScrapbookUI.reloadUser();
        state.alertPrefs = NE.Alerts.loadPrefs();
        renderAll();
        showToast('☁️ ซิงก์กับ Supabase สำเร็จ', 'อัปเดตข้อมูลล่าสุดจาก PostgreSQL แล้ว', '', 'tone-good');
      } else {
        showToast('⚠️ ซิงก์ไม่สำเร็จ', res.error || 'ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต', '', 'tone-blue');
      }
    },

    toggleTheme() {
      const next = getTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
      showToast(
        next === 'dark' ? '🌙 เปิดธีมมืด (Dark Mode)' : '☀️ เปิดธีมสว่าง (Light Mode)',
        'บันทึกธีมเรียบร้อยแล้ว',
        'สามารถสลับกลับได้ทุกเมื่อจากปุ่มด้านบนขวา',
        'tone-blue'
      );
    },

    toggleUserMenu() {
      const pop = document.getElementById('user-menu-popover');
      const btn = document.getElementById('btn-user-menu-trigger');
      if (!pop) return;
      App.closeBellPopover();
      const willOpen = pop.classList.contains('hidden');
      pop.classList.toggle('hidden', !willOpen);
      if (btn) {
        btn.classList.toggle('open', willOpen);
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      }
    },

    closeUserMenu() {
      const pop = document.getElementById('user-menu-popover');
      const btn = document.getElementById('btn-user-menu-trigger');
      if (pop) pop.classList.add('hidden');
      if (btn) {
        btn.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    },

    toggleBellPopover() {
      App.closeUserMenu();
      document.getElementById('bell-popover').classList.toggle('hidden');
    },

    closeBellPopover() {
      document.getElementById('bell-popover').classList.add('hidden');
    },

    jumpToAlertDate(dateIso) {
      const [y, m, d] = dateIso.split('-').map(Number);
      if (y && m && d) {
        state.selectedDate = new Date(y, m - 1, d);
        App.closeBellPopover();
        App.switchView('nameiang');
        App.switchNamEiangSub('daily');
        triggerTearAnim();
        renderAll();
      }
    },

    requestBrowserPush() {
      NE.Alerts.requestNotificationPermission().then((perm) => {
        updatePushButtons();
        if (perm === 'granted') {
          App.testMorningNotification();
        } else if (perm === 'denied') {
          showToast('🌐 เบราว์เซอร์ปิดการแจ้งเตือนไว้', 'ไม่สามารถเปิด Push ได้อัตโนมัติ', 'คุณสามารถอนุญาตในตั้งค่าเว็บไซต์ของเบราว์เซอร์ หรือใช้การส่งออกไฟล์ .ics เข้าปฏิทินมือถือแทนได้ครับ', 'tone-blue');
        } else {
          showToast('🌐 ไม่รองรับ Browser Notification', 'แนะนำใช้การส่งออก .ics', 'เบราว์เซอร์นี้ไม่รองรับ Web Notification สามารถส่งออกไฟล์ .ics เข้า Apple/Google Calendar แทนได้ครับ', 'tone-blue');
        }
      });
    },

    testMorningNotification() {
      const todayBundle = getDayBundle(
        todayObj.getFullYear(),
        todayObj.getMonth() + 1,
        todayObj.getDate()
      );
      const ne = todayBundle.ne;
      const boost = ne.colors.money.map((c) => c.name).join('/');
      const avoid = ne.colors.avoid.map((c) => c.name).join('/');
      const title = `น่ำเอี๊ยงวันนี้: วัน${ne.wdTh}ที่ ${todayBundle.d} (${ne.officer.th.split(' ')[0]})`;
      const body = `สีเสริมเงิน: ${boost} (เลี่ยง${avoid}) • เหมาะ${ne.officer.doList.slice(0, 2).join(', ')}`;
      const sentNative = NE.Alerts.fireBrowserNotification(title, body);
      showToast(
        sentNative ? '🌐 ส่ง Browser Notification แล้ว' : '☀️ ตัวอย่าง Morning Brief',
        title,
        body,
        'tone-good'
      );
    },

    exportSingleICS(evKey) {
      const ev = state.cachedAlerts30.events.find((x) => x.key === evKey);
      if (!ev) return;
      const ics = NE.Alerts.buildICS([ev], state.alertPrefs);
      NE.Alerts.downloadICS(`nam-eiang-${ev.dateIso}-${ev.type}.ics`, ics);
      showToast('📅 ดาวน์โหลดไฟล์ .ics แล้ว', `${ev.icon} ${ev.title}`, 'แตะเปิดไฟล์เพื่อเพิ่มลง Apple Calendar หรือ Google Calendar ได้ทันที', 'tone-good');
    },

    renderExportSummary() {
      const days = Number(document.getElementById('export-range').value || 90);
      const startToday = new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate());
      const scan = NE.Alerts.scanUpcomingAlerts(
        startToday,
        days,
        state.profile,
        state.alertPrefs,
        getDayBundle
      );
      const mutedSet = new Set(state.alertPrefs.mutedKeys || []);
      const filtered = scan.events.filter((ev) => !mutedSet.has(ev.key));

      const eveLabel =
        state.alertPrefs.eveAlarm === 'none'
          ? 'ไม่เตือนคืนก่อนหน้า'
          : `คืนก่อนหน้า ${state.alertPrefs.eveAlarm} น.`;
      document.getElementById('export-alarm-desc').textContent =
        `${eveLabel} + เช้า ${state.alertPrefs.morningTime || '07:00'} น.`;

      const byType = {};
      filtered.forEach((ev) => {
        byType[ev.type] = (byType[ev.type] || 0) + 1;
      });

      const activeDefs = NE.Alerts.RULE_DEFINITIONS.filter(
        (r) => r.id !== 'morning' && state.alertPrefs.rules[r.id]
      );
      const countsEl = document.getElementById('export-preview-counts');
      if (!activeDefs.length) {
        countsEl.innerHTML = '<div style="grid-column:1/-1; color:var(--muted);">กรุณาเปิดอย่างน้อย 1 หมวดในแท็บตั้งค่า</div>';
      } else {
        countsEl.innerHTML =
          activeDefs
            .map(
              (r) => `
              <div class="auto-preview-cell" style="display:flex; justify-content:space-between; align-items:center;">
                <span>${r.icon} ${r.shortName}</span>
                <strong class="tabular">${byType[r.id] || 0} วัน</strong>
              </div>`
            )
            .join('') +
          `<div class="auto-preview-cell" style="display:flex; justify-content:space-between; align-items:center; border-color:var(--ne-red);">
            <strong>รวมทั้งหมด</strong>
            <strong class="tabular" style="color:var(--ne-red);">${filtered.length} รายการ</strong>
          </div>`;
      }

      const sample = filtered[0];
      const sampleEl = document.getElementById('export-sample-event');
      if (sample) {
        sampleEl.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <span class="legend-badge theme-${sample.theme}">${sample.icon} ${sample.dateLabel}</span>
            <span style="color:var(--muted); font-size:11.5px;">${sample.fullDateLabel}</span>
          </div>
          <div style="font-weight:800; font-size:14px;">${sample.title}</div>
          <div style="color:var(--muted); line-height:1.5;">
            • ${sample.subtitle}<br/>
            • ${sample.tip}<br/>
            • <strong>VALARM:</strong> ${eveLabel} และเช้า ${state.alertPrefs.morningTime || '07:00'} น.
          </div>`;
      } else {
        sampleEl.innerHTML = '<div style="color:var(--muted);">ไม่มีรายการสำหรับช่วงเวลานี้</div>';
      }
    },

    exportBulkICS() {
      const days = Number(document.getElementById('export-range').value || 90);
      const startToday = new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate());
      const scan = NE.Alerts.scanUpcomingAlerts(
        startToday,
        days,
        state.profile,
        state.alertPrefs,
        getDayBundle
      );
      const mutedSet = new Set(state.alertPrefs.mutedKeys || []);
      const filtered = scan.events.filter((ev) => !mutedSet.has(ev.key));
      if (!filtered.length) {
        showToast('⚠️ ไม่มีรายการให้ส่งออก', 'กรุณาเปิดหมวดแจ้งเตือนอย่างน้อย 1 หมวด', 'เข้าไปเปิดในแท็บ "ตั้งค่าการแจ้งเตือน" ก่อนส่งออกครับ', 'tone-blue');
        return;
      }
      const ics = NE.Alerts.buildICS(filtered, state.alertPrefs);
      NE.Alerts.downloadICS(`nam-eiang-alerts-${days}d.ics`, ics);
      showToast(
        '📅 ส่งออกปฏิทินสำเร็จ!',
        `ดาวน์โหลด ${filtered.length} วันสำคัญ (${days} วันข้างหน้า)`,
        'แตะไฟล์ nam-eiang-alerts.ics เพื่อนำเข้า Apple Calendar หรือ Google Calendar ได้เลยครับ',
        'tone-good'
      );
    },

    switchScience(sci) {
      state.science = sci;
      ['bazi', 'thaksa', '79'].forEach((k) => {
        document.getElementById(`sci-panel-${k}`).classList.toggle('hidden', k !== sci);
        document.getElementById(`sci-tab-${k}`).classList.toggle('active', k === sci);
      });
    },

    stepDate(delta) {
      state.selectedDate = new Date(
        state.selectedDate.getFullYear(),
        state.selectedDate.getMonth(),
        state.selectedDate.getDate() + delta
      );
      triggerTearAnim();
      renderAll();
    },

    stepMonth(delta) {
      const y = state.selectedDate.getFullYear();
      const m = state.selectedDate.getMonth() + delta;
      const d = Math.min(state.selectedDate.getDate(), new Date(y, m + 1, 0).getDate());
      state.selectedDate = new Date(y, m, d);
      renderAll();
    },

    jumpToday() {
      const now = new Date();
      state.selectedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      triggerTearAnim();
      renderAll();
    },

    jumpNextDrawDay() {
      const y = state.selectedDate.getFullYear();
      const m = state.selectedDate.getMonth();
      const curD = state.selectedDate.getDate();
      const nextD = curD === 16 ? 1 : 16;
      state.selectedDate = new Date(y, m, nextD);
      triggerTearAnim();
      renderAll();
    },

    onDatePick(val) {
      const iso = C.parseDateToIso(val);
      if (!iso) return;
      const [y, m, d] = iso.split('-').map(Number);
      if (y && m && d) {
        state.selectedDate = new Date(y, m - 1, d);
        triggerTearAnim();
        renderAll();
      }
    },

    selectDayInMonth(day) {
      state.selectedDate = new Date(
        state.selectedDate.getFullYear(),
        state.selectedDate.getMonth(),
        day
      );
      renderAll();
    },

    setMonthFilter(f) {
      state.monthFilter = f;
      renderMonthly();
    },

    toggleFull9Base() {
      state.showFull9Base = !state.showFull9Base;
      document.getElementById('btn-toggle-9base').textContent = state.showFull9Base
        ? 'ย่อเหลือฐานหลัก (1–4 + 9)'
        : 'แสดงครบ 9 ฐาน';
      renderAll();
    },

    previewAutoProfile() {
      const birthDate = C.parseDateToIso(document.getElementById('input-birth-date').value);
      const unknownTime = document.getElementById('input-unknown-time').checked;
      const timeEl = document.getElementById('input-birth-time');
      timeEl.disabled = unknownTime;
      timeEl.style.opacity = unknownTime ? '0.5' : '1';
      const birthTime = timeEl.value || '09:30';
      const placeKey = document.getElementById('input-birth-place').value;
      if (!birthDate) return;

      const p = C.computeUserProfile({ birthDate, birthTime, unknownTime, placeKey });
      document.getElementById('modal-auto-preview').innerHTML = `
        <div class="auto-preview-cell">
          <div style="color:var(--muted);">ดิถีปาจื่อ (Day Master)</div>
          <div style="font-weight:800; color:var(--ne-red); margin-top:2px;">${p.dayMaster} <span style="font-weight:400; color:var(--muted);">(${p.dayPillar})</span></div>
        </div>
        <div class="auto-preview-cell">
          <div style="color:var(--muted);">ราศี (อาทิตย์สถิต)</div>
          <div style="font-weight:800; margin-top:2px;">ราศี${p.rasi} <span style="font-weight:400; color:var(--muted);">${p.rasiDeg}</span></div>
        </div>
        <div class="auto-preview-cell">
          <div style="color:var(--muted);">ลัคนา (Ascendant)</div>
          <div style="font-weight:800; color:var(--ne-red); margin-top:2px;">${p.unknownTime ? p.lakhana : 'ลัคนาราศี' + p.lakhana} <span style="font-weight:400; color:var(--muted);">${p.lakhanaDeg}</span></div>
        </div>
        <div class="auto-preview-cell">
          <div style="color:var(--muted);">วันเกิด / ปีนักษัตร</div>
          <div style="font-weight:800; margin-top:2px;">วัน${p.birthDay} • ปี${p.zodiac}</div>
        </div>`;
    },

    openProfileModal() {
      C.setDateField('input-birth-date', state.profile.birthDate);
      document.getElementById('input-birth-time').value = state.profile.birthTime;
      document.getElementById('input-unknown-time').checked = state.profile.unknownTime;
      document.getElementById('input-birth-place').value = state.profile.placeKey;
      App.previewAutoProfile();
      document.getElementById('profile-modal').classList.remove('hidden');
    },

    closeProfileModal() {
      document.getElementById('profile-modal').classList.add('hidden');
    },

    saveProfile() {
      const birthDate = C.parseDateToIso(document.getElementById('input-birth-date').value);
      const birthTime = document.getElementById('input-birth-time').value || '09:30';
      const unknownTime = document.getElementById('input-unknown-time').checked;
      const placeKey = document.getElementById('input-birth-place').value;
      if (!birthDate) {
        showToast('⚠️ รูปแบบวันเกิดไม่ถูกต้อง', 'กรุณากรอกวันเกิดแบบ DD/MM/YYYY', 'เช่น 28/11/1992', 'tone-blue');
        return;
      }
      const input = { birthDate, birthTime, unknownTime, placeKey };
      saveBirthInput(input);
      state.profile = C.computeUserProfile(input);
      App.closeProfileModal();
      renderAll();
    }
  };

  global.App = App;

  // Close bell popover & user menu popover when clicking outside
  document.addEventListener('click', (e) => {
    const wrap = document.querySelector('.bell-wrap');
    const pop = document.getElementById('bell-popover');
    if (wrap && pop && !pop.classList.contains('hidden') && !wrap.contains(e.target)) {
      pop.classList.add('hidden');
    }
    const userWrap = document.getElementById('user-menu-wrap');
    const userPop = document.getElementById('user-menu-popover');
    if (userWrap && userPop && !userPop.classList.contains('hidden') && !userWrap.contains(e.target)) {
      App.closeUserMenu();
    }
  });

  // Keyboard arrow navigation for tearing daily sheets
  document.addEventListener('keydown', (e) => {
    const authGate = document.getElementById('auth-screen');
    if (authGate && !authGate.classList.contains('hidden')) return;

    const modalOpen = !document.getElementById('profile-modal').classList.contains('hidden');
    if (modalOpen) {
      if (e.key === 'Escape') App.closeProfileModal();
      return;
    }
    if (e.key === 'Escape') {
      App.closeBellPopover();
      App.closeUserMenu();
      if (global.PlannerUI) {
        global.PlannerUI.closeSaveTemplateModal();
        global.PlannerUI.closeWeeklyReview();
      }
      if (global.DashboardUI) {
        global.DashboardUI.closeRecordModal();
      }
      if (global.ScrapbookUI) {
        global.ScrapbookUI.closeEditModal();
      }
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      App.goBack();
      return;
    }
    if (state.view === 'alerts' || state.view === 'records' || state.view === 'profile' || state.view === 'scrapbook') return;
    if (e.key === 'ArrowLeft') App.stepDate(-1);
    if (e.key === 'ArrowRight') App.stepDate(1);
  });

  // Init (Async Supabase Session Restore + Cloud Hydration)
  applyTheme(getTheme(), false);
  populateProvinceSelect();

  async function bootApp() {
    if (NE.Auth && NE.Auth.initSessionAsync) {
      const user = await NE.Auth.initSessionAsync();
      if (user && user.isCloud && NE.Cloud) {
        await NE.Cloud.sync.pullAllForUser(user.id);
      }
    }
    state.profile = C.computeUserProfile(loadBirthInput());
    state.alertPrefs = NE.Alerts.loadPrefs();
    if (global.PlannerUI && global.PlannerUI.reloadUser) {
      global.PlannerUI.reloadUser();
    }
    if (global.ScrapbookUI && global.ScrapbookUI.reloadUser) {
      global.ScrapbookUI.reloadUser();
    }
    if (global.DashboardUI) {
      global.DashboardUI.renderAuthGate();
    }
    if (NE.Auth && NE.Auth.getCurrentUser()) {
      App.switchView('dashboard', { skipHistory: true });
      renderAll();
    }
    updateBackButton();
  }

  bootApp();
})(window);
