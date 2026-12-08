/**
 * app.js
 * UI Controller & State Management for Nam Eiang Astro Planner (MVP)
 */
(function (global) {
  'use strict';

  const NE = global.NamEiang;
  const C = NE.Core;
  const STORAGE_KEY = 'nam_eiang_user_birth_input_v1';

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISODate(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  function loadBirthInput() {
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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
    } catch (_) {
      // ignore
    }
  }

  const todayObj = new Date();
  const initialBirth = loadBirthInput();

  const state = {
    view: 'daily', // 'daily' | 'monthly'
    science: 'bazi', // 'bazi' | 'thaksa' | '79'
    selectedDate: new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate()),
    monthFilter: 'all',
    showFull9Base: false,
    profile: C.computeUserProfile(initialBirth)
  };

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
    document.getElementById('sidebar-profile-summary').innerHTML = `
      <div>วันเกิด: <strong>วัน${p.birthDay} • ปี${p.zodiac}</strong></div>
      <div>ดิถีปาจื่อ: <strong class="accent">${p.dayMaster}</strong></div>
      <div>ราศี: <strong>ราศี${p.rasi}</strong> <span>${p.rasiDeg}</span></div>
      <div>ลัคนา: <strong class="accent">${p.unknownTime ? 'ไม่ระบุเวลา' : 'ราศี' + p.lakhana}</strong> <span>${p.lakhanaDeg}</span></div>
    `;
  }

  function renderDaily(bundle) {
    const { y, m, d, lunar, bazi, ne, thaksa, sevenNine, synthesis, dayTheme } = bundle;
    const p = state.profile;

    // Topbar date picker sync
    document.getElementById('topbar-date-picker').value = toISODate(state.selectedDate);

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

      document.getElementById('mp-date').textContent = `วัน${ne.wdTh}ที่ ${d} ${C.MONTHS_TH[m - 1]} ${y + 543}`;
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

  function renderAll() {
    renderProfileSummary();
    const y = state.selectedDate.getFullYear();
    const m = state.selectedDate.getMonth() + 1;
    const d = state.selectedDate.getDate();
    const bundle = getDayBundle(y, m, d);
    renderDaily(bundle);
    if (state.view === 'monthly') {
      renderMonthly();
    }
  }

  function triggerTearAnim() {
    const sheet = document.getElementById('ne-sheet');
    sheet.classList.remove('animate-tear');
    void sheet.offsetWidth;
    sheet.classList.add('animate-tear');
  }

  // Public App API
  const App = {
    switchView(view) {
      state.view = view;
      document.getElementById('view-daily').classList.toggle('hidden', view !== 'daily');
      document.getElementById('view-monthly').classList.toggle('hidden', view !== 'monthly');
      document.getElementById('tab-view-daily').classList.toggle('active', view === 'daily');
      document.getElementById('tab-view-monthly').classList.toggle('active', view === 'monthly');
      document.getElementById('nav-daily').classList.toggle('active', view === 'daily');
      document.getElementById('nav-monthly').classList.toggle('active', view === 'monthly');
      if (view === 'monthly') renderMonthly();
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
      if (!val) return;
      const [y, m, d] = val.split('-').map(Number);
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
      const birthDate = document.getElementById('input-birth-date').value;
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
      document.getElementById('input-birth-date').value = state.profile.birthDate;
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
      const birthDate = document.getElementById('input-birth-date').value;
      const birthTime = document.getElementById('input-birth-time').value || '09:30';
      const unknownTime = document.getElementById('input-unknown-time').checked;
      const placeKey = document.getElementById('input-birth-place').value;
      if (birthDate) {
        const input = { birthDate, birthTime, unknownTime, placeKey };
        saveBirthInput(input);
        state.profile = C.computeUserProfile(input);
      }
      App.closeProfileModal();
      renderAll();
    }
  };

  global.App = App;

  // Keyboard arrow navigation for tearing daily sheets
  document.addEventListener('keydown', (e) => {
    const modalOpen = !document.getElementById('profile-modal').classList.contains('hidden');
    if (modalOpen) {
      if (e.key === 'Escape') App.closeProfileModal();
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') App.stepDate(-1);
    if (e.key === 'ArrowRight') App.stepDate(1);
  });

  // Init
  populateProvinceSelect();
  renderAll();
})(window);
