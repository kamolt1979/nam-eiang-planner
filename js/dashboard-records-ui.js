/**
 * dashboard-records-ui.js
 * Auth Screen (Login / Register), Executive Dashboard,
 * Daily Planner Records CRUD (Create / Read / Update / Delete),
 * and User Profile Management UI
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});
  const Auth = NE.Auth;
  const P = NE.Planner;
  const C = NE.Core;

  let recordSearch = '';
  let recordStatusFilter = 'all'; // 'all' | 'in_progress' | 'completed' | 'planned' | 'rest'
  let recordThemeFilter = 'all'; // 'all' | 'auspicious' | 'inauspicious' | 'weekday' | 'weekend'
  let editingRecordIso = '';
  let recordModalDraftTasks = [];
  let authTab = 'login'; // 'login' | 'register'

  const MOOD_META = {
    great: { icon: '😄', label: 'เยี่ยม' },
    good: { icon: '🙂', label: 'ดี' },
    neutral: { icon: '😐', label: 'ปกติ' },
    tired: { icon: '😴', label: 'ล้า' },
    stressed: { icon: '😤', label: 'เครียด' },
    '': { icon: '—', label: 'ยังไม่ระบุ' }
  };

  const STATUS_META = {
    planned: { label: 'วางแผนไว้', tone: 'mid' },
    in_progress: { label: 'กำลังดำเนินการ', tone: 'mid' },
    completed: { label: 'เสร็จสมบูรณ์', tone: 'good' },
    rest: { label: 'วันพักผ่อน', tone: 'warn' }
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(badge, title, body, tone) {
    if (global.App && global.App.showToast) {
      global.App.showToast(badge, title, body, tone);
    }
  }

  function getData() {
    return global.PlannerUI ? global.PlannerUI.getData() : P.loadData();
  }

  function getTodayIso() {
    const now = new Date();
    return P.toIso(now);
  }

  function getBundleForIso(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return global.App.getDayBundle(y, m, d);
  }

  function formatShortThaiDate(iso) {
    return C.formatDDMMYYYY(iso);
  }

  function formatWeekdayDDMM(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const wd = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][dt.getDay()];
    return `${wd} ${C.formatDDMM(y, m, d)}`;
  }

  /* ========================================================= */
  /* 1. AUTH SCREEN (LOGIN / REGISTER)                         */
  /* ========================================================= */
  function populateProvinceSelectById(elId, selectedKey) {
    const sel = document.getElementById(elId);
    if (!sel) return;
    sel.innerHTML = C.THAI_PROVINCES.map(
      (p) => `<option value="${p.key}" ${p.key === (selectedKey || 'bkk') ? 'selected' : ''}>${p.name}</option>`
    ).join('');
  }

  function renderAuthGate() {
    const user = Auth.getCurrentUser();
    const gate = document.getElementById('auth-screen');
    const shell = document.getElementById('app-shell-root');
    if (!gate || !shell) return;

    if (user) {
      gate.classList.add('hidden');
      shell.classList.remove('hidden');
    } else {
      gate.classList.remove('hidden');
      shell.classList.add('hidden');
      populateProvinceSelectById('reg-birth-place', 'bkk');
      renderSavedAccountsHints();
      DashboardUI.previewRegisterAstro();
    }
  }

  function renderSavedAccountsHints() {
    const box = document.getElementById('auth-saved-users');
    if (!box) return;
    const users = Auth.listRegisteredUsernames();
    box.innerHTML = users
      .map(
        (u) =>
          `<button type="button" class="chip" onclick="DashboardUI.fillLoginUsername('${esc(u.username)}')">${esc(u.avatar)} ${esc(u.displayName)} (@${esc(u.username)})</button>`
      )
      .join('');
  }

  /* ========================================================= */
  /* 2. EXECUTIVE DASHBOARD VIEW                               */
  /* ========================================================= */
  function renderDashboard() {
    const view = document.getElementById('view-dashboard');
    if (!view || view.classList.contains('hidden')) return;

    const user = Auth.getCurrentUser();
    const data = getData();
    const todayIso = getTodayIso();
    const metrics = P.getDashboardMetrics(data, todayIso);
    const todayBundle = getBundleForIso(todayIso);
    const profile = global.App.getProfile();

    const greetingEl = document.getElementById('dash-greeting');
    if (greetingEl && user) {
      const hr = new Date().getHours();
      const salutation = hr < 12 ? 'สวัสดีตอนเช้า' : hr < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น';
      greetingEl.innerHTML = `
        <div style="display:flex; align-items:center; gap:12px;">
          <div class="avatar-circle" style="background:${esc(user.avatarColor || '#2563eb')}; width:46px; height:46px; font-size:22px;">${esc(user.avatar || '🙂')}</div>
          <div>
            <h2 style="margin:0; font-size:19px; font-weight:900;">${salutation}, ${esc(user.displayName)}</h2>
            <div style="font-size:12.5px; color:var(--muted); margin-top:2px;">
              วัน${todayBundle.ne.wdTh} ${C.formatDDMMYYYY(todayBundle.y, todayBundle.m, todayBundle.d)} •
              ${user.bio ? esc(user.bio) : `ราศี${profile.rasi} • ดิถี${profile.dayMaster}`}
            </div>
          </div>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <button class="btn btn-primary" onclick="DashboardUI.openRecordModal('')">+ สร้าง Record ใหม่</button>
          <button class="btn" onclick="App.switchView('planner')">✨ เปิด Today's Planner</button>
        </div>`;
    }

    // 4 KPI Cards
    const themeLabelMap = {
      weekday: 'วันธรรมดา',
      weekend: 'วันหยุด',
      auspicious: 'วันมงคล',
      inauspicious: todayBundle.ne.isPersonalClash ? `ชงปี${profile.zodiac}` : 'วันควรระวัง'
    };
    document.getElementById('dash-kpis').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">งานวันนี้</div>
        <div class="kpi-val tabular">${metrics.todayStats.done} / ${metrics.todayStats.total}</div>
        <div class="kpi-sub">สำเร็จ ${metrics.todayStats.pct}% • ตาราง ${metrics.todayStats.scheduledHours} ชม.</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">อัตราสำเร็จ 7 วันล่าสุด</div>
        <div class="kpi-val tabular" style="color:var(--accent);">${metrics.weekPct}%</div>
        <div class="kpi-sub">${metrics.weekDone}/${metrics.weekTotal} งาน • 🔥 Streak ${metrics.streak} วัน</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Daily Records ทั้งหมด</div>
        <div class="kpi-val tabular">${metrics.totalRecords} วัน</div>
        <div class="kpi-sub">งานสะสม ${metrics.totalDoneTasks}/${metrics.totalTasks} • 🍅 ${metrics.totalPomodoros} รอบ</div>
      </div>
      <div class="kpi-card" style="cursor:pointer;" onclick="App.switchView('nameiang')">
        <div class="kpi-label">สถานะน่ำเอี๊ยงวันนี้ 🧧</div>
        <div style="margin:4px 0;"><span class="legend-badge theme-${todayBundle.dayTheme}" style="font-size:13px; padding:4px 10px;">${themeLabelMap[todayBundle.dayTheme]}</span></div>
        <div class="kpi-sub">สีเสริมเงิน: <strong>${todayBundle.ne.colors.money[0].name}</strong> • กดดูเต็มใบ →</div>
      </div>`;

    // 7-Day Activity Bar Chart
    document.getElementById('dash-7day-chart').innerHTML = metrics.last7
      .map((item) => {
        const b = getBundleForIso(item.dateIso);
        const moodIcon = (MOOD_META[item.mood] && MOOD_META[item.mood].icon) || '·';
        const isToday = item.dateIso === todayIso;
        return `
          <button class="weekly-bar-col" style="cursor:pointer; ${isToday ? 'border-color:var(--accent);' : ''}" onclick="DashboardUI.openPlannerOnDate('${item.dateIso}')">
            <span class="legend-badge theme-${b.dayTheme}" style="padding:1px 5px; font-size:10.5px;">${formatWeekdayDDMM(item.dateIso)}</span>
            <div class="weekly-bar-track">
              <div class="weekly-bar-fill" style="height:${item.stats.pct}%;"></div>
            </div>
            <strong class="tabular">${item.stats.done}/${item.stats.total}</strong>
            <span style="font-size:14px;" title="Mood">${moodIcon}</span>
          </button>`;
      })
      .join('');

    // Tag & Priority Breakdown
    const tagEntries = Object.entries(metrics.tagCounts).sort((a, b) => b[1] - a[1]);
    const totalTasksSafe = metrics.totalTasks || 1;
    document.getElementById('dash-tag-breakdown').innerHTML = tagEntries.length
      ? tagEntries
          .map(([tag, cnt]) => {
            const pct = Math.round((cnt / totalTasksSafe) * 100);
            return `
              <div style="font-size:12px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:3px;">
                  <strong>${esc(tag)}</strong>
                  <span class="tabular" style="color:var(--muted);">${cnt} งาน (${pct}%)</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%; background:var(--accent);"></div></div>
              </div>`;
          })
          .join('')
      : '<div style="font-size:12px; color:var(--muted);">ยังไม่มีข้อมูลงาน</div>';

    document.getElementById('dash-prio-breakdown').innerHTML = ['P1', 'P2', 'P3', 'P4']
      .map(
        (pr) => `
        <div class="auto-preview-cell" style="display:flex; justify-content:space-between; align-items:center;">
          <span class="prio-pill prio-${pr}">${pr}</span>
          <strong class="tabular">${metrics.prioCounts[pr] || 0} งาน</strong>
        </div>`
      )
      .join('');

    // Recent Daily Records
    const recEl = document.getElementById('dash-recent-records');
    if (!metrics.recentRecords.length) {
      recEl.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted); font-size:12.5px;">ยังไม่มี Daily Record — กด "+ สร้าง Record ใหม่" ด้านบนได้เลย</div>';
    } else {
      recEl.innerHTML = metrics.recentRecords
        .map((r) => {
          const b = getBundleForIso(r.dateIso);
          const stMeta = STATUS_META[r.status] || STATUS_META.in_progress;
          const mood = MOOD_META[r.mood] || MOOD_META[''];
          return `
            <div class="record-row">
              <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                <span class="legend-badge theme-${b.dayTheme}" style="flex-shrink:0;">${formatShortThaiDate(r.dateIso)}</span>
                <div style="min-width:0;">
                  <div style="font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(r.title)}</div>
                  <div style="font-size:11.5px; color:var(--muted);">งาน ${r.stats.done}/${r.stats.total} (${r.stats.pct}%) • น้ำ ${r.water}/8 • ${mood.icon} ${mood.label}</div>
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                <span class="score-pill ${stMeta.tone}" style="font-size:11px; padding:2px 8px;">${stMeta.label}</span>
                <button class="btn" style="padding:4px 9px; font-size:12px;" onclick="DashboardUI.openPlannerOnDate('${r.dateIso}')">เปิด</button>
                <button class="btn" style="padding:4px 9px; font-size:12px;" onclick="DashboardUI.openRecordModal('${r.dateIso}')">✏️</button>
              </div>
            </div>`;
        })
        .join('');
    }
  }

  /* ========================================================= */
  /* 3. DAILY PLANNER RECORDS CRUD VIEW                        */
  /* ========================================================= */
  function renderRecordsView() {
    const view = document.getElementById('view-records');
    if (!view || view.classList.contains('hidden')) return;

    const data = getData();
    const allRecords = P.listDailyRecords(data);
    const q = recordSearch.trim().toLowerCase();

    const filtered = allRecords.filter((r) => {
      if (recordStatusFilter !== 'all' && r.status !== recordStatusFilter) return false;
      const b = getBundleForIso(r.dateIso);
      if (recordThemeFilter !== 'all' && b.dayTheme !== recordThemeFilter) return false;
      if (q) {
        const hay = `${r.dateIso} ${C.formatDDMMYYYY(r.dateIso)} ${r.title} ${r.notes} ${r.gratitude} ${r.tasks.map((t) => t.title).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    document.getElementById('records-count-label').textContent = `แสดง ${filtered.length} จาก ${allRecords.length} บันทึก`;

    const listEl = document.getElementById('records-crud-list');
    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="card" style="text-align:center; padding:32px; border-style:dashed; color:var(--muted);">
          <div style="font-weight:800; color:var(--text); margin-bottom:4px;">ไม่พบ Daily Planner Record ที่ตรงเงื่อนไข</div>
          <div style="font-size:12.5px; margin-bottom:12px;">ลองเปลี่ยนคำค้นหา หรือกดสร้าง Record วันใหม่ได้เลย</div>
          <button class="btn btn-primary" onclick="DashboardUI.openRecordModal('')">+ สร้าง Record ใหม่</button>
        </div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((r) => {
        const b = getBundleForIso(r.dateIso);
        const stMeta = STATUS_META[r.status] || STATUS_META.in_progress;
        const mood = MOOD_META[r.mood] || MOOD_META[''];
        return `
          <article class="card record-crud-card">
            <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:10px;">
              <div style="display:flex; align-items:flex-start; gap:12px; min-width:0; flex:1;">
                <div class="mp-num-badge theme-${b.dayTheme}" style="width:52px; height:52px; font-size:17px; flex-direction:column; line-height:1.1;">
                  <span class="tabular">${String(b.d).padStart(2, '0')}/${String(b.m).padStart(2, '0')}</span>
                  <span style="font-size:10px; font-weight:700; opacity:0.9;" class="tabular">${b.y}</span>
                </div>
                <div style="min-width:0; flex:1;">
                  <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                    <strong style="font-size:15px;">${esc(r.title)}</strong>
                    <span class="score-pill ${stMeta.tone}" style="font-size:11px; padding:1px 8px;">${stMeta.label}</span>
                  </div>
                  <div style="font-size:12px; color:var(--muted); margin-top:2px;">
                    วัน${b.ne.wdTh} ${C.formatDDMMYYYY(r.dateIso)} • ${b.ne.officer.th.split(' ')[0]} • ${b.lunar.phaseLabel}
                  </div>
                  ${r.notes ? `<div style="font-size:12.5px; color:var(--text); margin-top:6px; background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:7px 10px;">${esc(r.notes)}</div>` : ''}
                  <div style="display:flex; flex-wrap:wrap; gap:10px; font-size:12px; color:var(--muted); margin-top:8px;">
                    <span>☑️ งาน: <strong style="color:var(--text);">${r.stats.done}/${r.stats.total} (${r.stats.pct}%)</strong></span>
                    <span>⏱️ ตาราง: <strong style="color:var(--text);">${r.stats.scheduledHours} ชม.</strong></span>
                    <span>💧 น้ำ: <strong style="color:var(--text);">${r.water}/8</strong></span>
                    <span>${mood.icon} Mood: <strong style="color:var(--text);">${mood.label}</strong></span>
                    <span>⚡ พลังงาน: <strong style="color:var(--text);">${r.energy}/5</strong></span>
                    <span>🍅 <strong style="color:var(--text);">${r.pomodoroCount}</strong></span>
                  </div>
                </div>
              </div>

              <div style="display:flex; flex-wrap:wrap; gap:6px; flex-shrink:0;">
                <button class="btn btn-soft-red" onclick="DashboardUI.openPlannerOnDate('${r.dateIso}')">✨ เปิด Planner</button>
                <button class="btn" onclick="DashboardUI.openRecordModal('${r.dateIso}')">✏️ แก้ไข</button>
                <button class="btn" style="color:var(--error);" onclick="DashboardUI.confirmDeleteRecord('${r.dateIso}')">🗑️ ลบ</button>
              </div>
            </div>
          </article>`;
      })
      .join('');
  }

  function renderRecordModalTasks() {
    const box = document.getElementById('rec-modal-tasks');
    if (!box) return;
    if (!recordModalDraftTasks.length) {
      box.innerHTML = '<div style="font-size:12px; color:var(--muted); padding:6px 0;">ยังไม่มีรายการงานในวันนี้ (พิมพ์เพิ่มด้านล่างได้ทันที)</div>';
      return;
    }
    box.innerHTML = recordModalDraftTasks
      .map(
        (t, idx) => `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 8px; border-radius:8px; border:1px solid var(--border); background:var(--bg); font-size:12.5px;">
          <label style="display:flex; align-items:center; gap:7px; flex:1; min-width:0; cursor:pointer;">
            <input type="checkbox" ${t.done ? 'checked' : ''} onchange="DashboardUI.toggleDraftTask(${idx})" style="accent-color:var(--accent);" />
            <span class="prio-pill prio-${t.priority || 'P2'}">${t.priority || 'P2'}</span>
            <span style="${t.done ? 'text-decoration:line-through; color:var(--muted);' : 'font-weight:600;'} white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(t.title)}</span>
          </label>
          <button type="button" class="edit-mini-btn" style="color:var(--error);" onclick="DashboardUI.removeDraftTask(${idx})">✕</button>
        </div>`
      )
      .join('');
  }

  /* ========================================================= */
  /* 4. MANAGE USER PROFILE VIEW                               */
  /* ========================================================= */
  function renderProfilePage() {
    const view = document.getElementById('view-profile');
    if (!view || view.classList.contains('hidden')) return;

    const user = Auth.getCurrentUser();
    if (!user) return;

    document.getElementById('prof-username-readonly').textContent = '@' + user.username;
    document.getElementById('prof-display-name').value = user.displayName || '';
    document.getElementById('prof-email').value = user.email || '';
    document.getElementById('prof-bio').value = user.bio || '';

    // Avatar picker
    document.getElementById('prof-avatar-picker').innerHTML = Auth.AVATAR_CHOICES.map(
      (av) =>
        `<button type="button" class="edit-mini-btn ${user.avatar === av ? 'active' : ''}" style="font-size:18px; padding:4px 8px;" onclick="DashboardUI.pickProfileAvatar('${av}')">${av}</button>`
    ).join('');

    // Color picker
    document.getElementById('prof-color-picker').innerHTML = Auth.COLOR_CHOICES.map(
      (col) =>
        `<button type="button" onclick="DashboardUI.pickProfileColor('${col}')" style="width:26px; height:26px; border-radius:50%; background:${col}; border:${user.avatarColor === col ? '3px solid var(--text)' : '2px solid var(--border)'};"></button>`
    ).join('');

    // Birth fields
    C.setDateField('prof-birth-date', (user.birth && user.birth.birthDate) || '1992-11-28');
    document.getElementById('prof-birth-time').value = (user.birth && user.birth.birthTime) || '09:30';
    document.getElementById('prof-unknown-time').checked = Boolean(user.birth && user.birth.unknownTime);
    populateProvinceSelectById('prof-birth-place', (user.birth && user.birth.placeKey) || 'bkk');
    DashboardUI.previewProfilePageAstro();
  }

  /* ========================================================= */
  /* PUBLIC API                                                */
  /* ========================================================= */
  const DashboardUI = {
    renderAuthGate,
    renderDashboard,
    renderRecordsView,
    renderProfilePage,

    switchAuthTab(tab) {
      authTab = tab;
      document.getElementById('auth-tab-login').classList.toggle('active', tab === 'login');
      document.getElementById('auth-tab-register').classList.toggle('active', tab === 'register');
      document.getElementById('auth-form-login').classList.toggle('hidden', tab !== 'login');
      document.getElementById('auth-form-register').classList.toggle('hidden', tab !== 'register');
      document.getElementById('auth-error-box').classList.add('hidden');
      if (tab === 'register') DashboardUI.previewRegisterAstro();
    },

    fillLoginUsername(username) {
      DashboardUI.switchAuthTab('login');
      document.getElementById('login-username').value = username;
      if (username === 'demo') {
        document.getElementById('login-password').value = '123456';
      } else {
        document.getElementById('login-password').value = '';
        document.getElementById('login-password').focus();
      }
    },

    previewRegisterAstro() {
      const birthDate = C.parseDateToIso(document.getElementById('reg-birth-date') && document.getElementById('reg-birth-date').value) || '1992-11-28';
      const unknownTime = Boolean(document.getElementById('reg-unknown-time') && document.getElementById('reg-unknown-time').checked);
      const timeEl = document.getElementById('reg-birth-time');
      if (timeEl) {
        timeEl.disabled = unknownTime;
        timeEl.style.opacity = unknownTime ? '0.5' : '1';
      }
      const birthTime = (timeEl && timeEl.value) || '09:30';
      const placeKey = (document.getElementById('reg-birth-place') && document.getElementById('reg-birth-place').value) || 'bkk';
      const p = C.computeUserProfile({ birthDate, birthTime, unknownTime, placeKey });
      const prev = document.getElementById('reg-astro-preview');
      if (prev) {
        prev.textContent = `คำนวณอัตโนมัติ: ดิถี${p.dayMaster} • ราศี${p.rasi} • ${p.unknownTime ? 'ไม่ระบุลัคนา' : 'ลัคนา' + p.lakhana} • ปี${p.zodiac}`;
      }
    },

    async handleLogin(form) {
      const username = form.elements.username.value;
      const password = form.elements.password.value;
      const errBox = document.getElementById('auth-error-box');
      const submitBtn = form.querySelector('button[type="submit"]');
      const origText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'กำลังเชื่อมต่อ Supabase...';
      }
      try {
        const res = await Auth.loginAsync(username, password);
        if (!res.ok) {
          errBox.textContent = res.error;
          errBox.classList.remove('hidden');
          return;
        }
        errBox.classList.add('hidden');
        form.reset();
        global.App.onAuthSessionChanged();
        notify(
          res.user.isCloud ? '☁️ เข้าสู่ระบบ Supabase แล้ว' : '👋 ยินดีต้อนรับกลับมา',
          `สวัสดีคุณ ${res.user.displayName}`,
          res.user.isCloud ? 'ซิงก์ข้อมูล Dashboard, Records และโปรไฟล์จาก PostgreSQL เรียบร้อย' : 'โหลดข้อมูลในเครื่องเรียบร้อย',
          'tone-good'
        );
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origText;
        }
      }
    },

    async handleRegister(form) {
      const username = form.elements.username.value;
      const password = form.elements.password.value;
      const confirmPw = form.elements.confirmPassword.value;
      const displayName = form.elements.displayName.value;
      const errBox = document.getElementById('auth-error-box');

      if (password !== confirmPw) {
        errBox.textContent = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน';
        errBox.classList.remove('hidden');
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      const origText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'กำลังสร้างบัญชีบน Supabase...';
      }
      try {
        const res = await Auth.registerAsync({
          username,
          password,
          displayName,
          birth: {
            birthDate: C.parseDateToIso(form.elements.birthDate.value) || '1992-11-28',
            birthTime: form.elements.birthTime.value || '09:30',
            unknownTime: form.elements.unknownTime.checked,
            placeKey: form.elements.placeKey.value || 'bkk'
          }
        });

        if (!res.ok) {
          errBox.textContent = res.error;
          errBox.classList.remove('hidden');
          return;
        }
        errBox.classList.add('hidden');
        form.reset();
        global.App.onAuthSessionChanged();
        notify(
          '🎉 สร้างบัญชีบน Supabase สำเร็จ!',
          `ยินดีต้อนรับคุณ ${res.user.displayName}`,
          'บันทึกโปรไฟล์และสร้างข้อมูลเริ่มต้นบน PostgreSQL เรียบร้อยแล้ว',
          'tone-good'
        );
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origText;
        }
      }
    },

    loginOfflineDemo() {
      const errBox = document.getElementById('auth-error-box');
      const res = Auth.loginLocalDemo();
      if (!res.ok) {
        errBox.textContent = res.error;
        errBox.classList.remove('hidden');
        return;
      }
      errBox.classList.add('hidden');
      global.App.onAuthSessionChanged();
      notify('💾 เข้าใช้งานโหมด Demo (Local)', 'ข้อมูลโหมดนี้เก็บเฉพาะในเบราว์เซอร์นี้', 'สมัครบัญชีใหม่เพื่อซิงก์ข้อมูลข้ามเครื่องบน Supabase ได้ทันที', 'tone-blue');
    },

    async handleLogout() {
      if (global.App && global.App.closeUserMenu) global.App.closeUserMenu();
      await Auth.logoutAsync();
      renderAuthGate();
      notify('🚪 ออกจากระบบแล้ว', 'สามารถเข้าสู่ระบบใหม่ได้ทุกเมื่อ', '', 'tone-blue');
    },

    // Navigation helpers
    openPlannerOnDate(iso) {
      const [y, m, d] = iso.split('-').map(Number);
      if (y && m && d) {
        global.App.onDatePick(iso);
        global.App.switchView('planner');
      }
    },

    // Records CRUD filters
    setRecordSearch(val) {
      recordSearch = val || '';
      renderRecordsView();
    },

    setRecordStatusFilter(val) {
      recordStatusFilter = val || 'all';
      renderRecordsView();
    },

    setRecordThemeFilter(val) {
      recordThemeFilter = val || 'all';
      renderRecordsView();
    },

    // Create / Update Daily Record Modal
    openRecordModal(dateIso) {
      const data = getData();
      const targetIso = dateIso || global.App.getSelectedDateIso();
      editingRecordIso = dateIso || '';
      const existingMeta = data.dailyMeta && data.dailyMeta[targetIso];
      const existingTasks = P.getTasksForDate(data, targetIso);

      document.getElementById('rec-modal-title').textContent = dateIso
        ? `✏️ แก้ไข Daily Record (${formatShortThaiDate(targetIso)})`
        : '➕ สร้าง Daily Planner Record ใหม่';
      const dateInput = document.getElementById('rec-date');
      C.setDateField('rec-date', targetIso);
      dateInput.disabled = Boolean(dateIso);
      const nativeRec = document.getElementById('rec-date-native');
      if (nativeRec) nativeRec.disabled = Boolean(dateIso);

      document.getElementById('rec-title').value = (existingMeta && existingMeta.title) || '';
      document.getElementById('rec-status').value = (existingMeta && existingMeta.status) || 'in_progress';
      document.getElementById('rec-mood').value = (existingMeta && existingMeta.mood) || 'good';
      document.getElementById('rec-water').value = (existingMeta && existingMeta.water) || 0;
      document.getElementById('rec-energy').value = (existingMeta && existingMeta.energy) || 3;
      document.getElementById('rec-notes').value = (existingMeta && existingMeta.notes) || '';
      document.getElementById('rec-gratitude').value = (existingMeta && existingMeta.gratitude) || '';
      document.getElementById('rec-shutdown').checked = Boolean(existingMeta && existingMeta.shutdownDone);

      // Clone existing tasks of that date into editable draft list
      recordModalDraftTasks = existingTasks.map((t) => ({
        id: t.id,
        title: t.title,
        done: t.done,
        priority: t.priority || 'P2',
        tag: t.tag || 'งาน'
      }));
      renderRecordModalTasks();
      document.getElementById('record-crud-modal').classList.remove('hidden');
    },

    closeRecordModal() {
      document.getElementById('record-crud-modal').classList.add('hidden');
    },

    addDraftTask() {
      const input = document.getElementById('rec-new-task-title');
      const prio = document.getElementById('rec-new-task-prio').value || 'P2';
      const title = (input.value || '').trim();
      if (!title) return;
      recordModalDraftTasks.push({ id: '', title, done: false, priority: prio, tag: 'งาน' });
      input.value = '';
      renderRecordModalTasks();
    },

    toggleDraftTask(idx) {
      if (recordModalDraftTasks[idx]) {
        recordModalDraftTasks[idx].done = !recordModalDraftTasks[idx].done;
        renderRecordModalTasks();
      }
    },

    removeDraftTask(idx) {
      recordModalDraftTasks.splice(idx, 1);
      renderRecordModalTasks();
    },

    saveRecordModal() {
      const data = getData();
      const dateIso = C.parseDateToIso(document.getElementById('rec-date').value);
      if (!dateIso) {
        notify('⚠️ รูปแบบวันที่ไม่ถูกต้อง', 'กรุณากรอกวันที่แบบ DD/MM/YYYY', 'เช่น 11/12/2026', 'tone-blue');
        return;
      }

      const title = (document.getElementById('rec-title').value || '').trim() || `แผนงานวันที่ ${formatShortThaiDate(dateIso)}`;
      const status = document.getElementById('rec-status').value;
      const mood = document.getElementById('rec-mood').value;
      const water = Number(document.getElementById('rec-water').value) || 0;
      const energy = Number(document.getElementById('rec-energy').value) || 3;
      const notes = document.getElementById('rec-notes').value || '';
      const gratitude = document.getElementById('rec-gratitude').value || '';
      const shutdownDone = document.getElementById('rec-shutdown').checked;

      // Reconcile tasks for dateIso with recordModalDraftTasks
      const keptIds = new Set(recordModalDraftTasks.filter((t) => t.id).map((t) => t.id));
      data.tasks = data.tasks.filter((t) => t.dateIso !== dateIso || keptIds.has(t.id));

      const newTasks = [];
      recordModalDraftTasks.forEach((dt) => {
        if (dt.id) {
          const existing = data.tasks.find((t) => t.id === dt.id);
          if (existing) {
            existing.title = dt.title;
            existing.done = dt.done;
            existing.kanbanCol = dt.done ? 'done' : existing.kanbanCol === 'done' ? 'today' : existing.kanbanCol || 'today';
            existing.priority = dt.priority;
          }
        } else {
          newTasks.push(dt);
        }
      });

      P.upsertDailyRecord(data, dateIso, {
        title,
        status,
        mood,
        water,
        energy,
        notes,
        gratitude,
        shutdownDone,
        newTasks
      });

      DashboardUI.closeRecordModal();
      global.App.renderAll();
      notify('💾 บันทึก Daily Record แล้ว', `${formatShortThaiDate(dateIso)} — ${title}`, 'ข้อมูลซิงก์กับ Dashboard และ Planner เรียบร้อย', 'tone-good');
    },

    confirmDeleteRecord(dateIso) {
      const ok = confirm(`ยืนยันการลบ Daily Record ของวันที่ ${formatShortThaiDate(dateIso)} พร้อมรายการงานในวันนั้นทั้งหมดหรือไม่?`);
      if (!ok) return;
      const data = getData();
      P.deleteDailyRecord(data, dateIso, true);
      global.App.renderAll();
      notify('🗑️ ลบ Record เรียบร้อย', `ลบข้อมูลวันที่ ${formatShortThaiDate(dateIso)} แล้ว`, '', 'tone-blue');
    },

    // Manage User Profile actions
    async pickProfileAvatar(av) {
      await Auth.updateProfileAsync({ avatar: av });
      global.App.onProfileUpdated();
      renderProfilePage();
    },

    async pickProfileColor(col) {
      await Auth.updateProfileAsync({ avatarColor: col });
      global.App.onProfileUpdated();
      renderProfilePage();
    },

    previewProfilePageAstro() {
      const birthDate = C.parseDateToIso(document.getElementById('prof-birth-date').value) || '1992-11-28';
      const unknownTime = document.getElementById('prof-unknown-time').checked;
      const timeEl = document.getElementById('prof-birth-time');
      timeEl.disabled = unknownTime;
      timeEl.style.opacity = unknownTime ? '0.5' : '1';
      const birthTime = timeEl.value || '09:30';
      const placeKey = document.getElementById('prof-birth-place').value || 'bkk';
      const p = C.computeUserProfile({ birthDate, birthTime, unknownTime, placeKey });
      document.getElementById('prof-astro-preview').innerHTML = `
        <div class="auto-preview-cell"><div style="color:var(--muted);">ดิถีปาจื่อ</div><strong style="color:var(--ne-red);">${p.dayMaster} (${p.dayPillar})</strong></div>
        <div class="auto-preview-cell"><div style="color:var(--muted);">ราศี (นิรายนะ)</div><strong>ราศี${p.rasi} ${p.rasiDeg}</strong></div>
        <div class="auto-preview-cell"><div style="color:var(--muted);">ลัคนา (นิรายนะ)</div><strong style="color:var(--accent);">${p.unknownTime ? p.lakhana : 'ลัคนาราศี' + p.lakhana} ${p.lakhanaDeg}</strong></div>
        <div class="auto-preview-cell"><div style="color:var(--muted);">วันเกิด / ปีนักษัตร</div><strong>วัน${p.birthDay} • ปี${p.zodiac}</strong></div>`;
    },

    async saveProfilePage() {
      const res = await Auth.updateProfileAsync({
        displayName: document.getElementById('prof-display-name').value,
        email: document.getElementById('prof-email').value,
        bio: document.getElementById('prof-bio').value,
        birth: {
          birthDate: C.parseDateToIso(document.getElementById('prof-birth-date').value) || '1992-11-28',
          birthTime: document.getElementById('prof-birth-time').value || '09:30',
          unknownTime: document.getElementById('prof-unknown-time').checked,
          placeKey: document.getElementById('prof-birth-place').value || 'bkk'
        }
      });
      if (res.ok) {
        global.App.onProfileUpdated();
        notify(
          res.user.isCloud ? '☁️ บันทึกโปรไฟล์ลง Supabase แล้ว' : '✅ อัปเดตโปรไฟล์เรียบร้อย',
          res.user.displayName,
          'คำนวณดิถี ราศี ลัคนา และอัปเดตดวงส่วนตัวใหม่ทั้งหมดแล้ว',
          'tone-good'
        );
      } else {
        notify('⚠️ บันทึกโปรไฟล์ไม่สำเร็จ', res.error || '', '', 'tone-blue');
      }
    },

    async handleChangePassword(form) {
      const oldPw = form.elements.oldPassword.value;
      const newPw = form.elements.newPassword.value;
      const confirmPw = form.elements.confirmPassword.value;
      if (newPw !== confirmPw) {
        notify('⚠️ รหัสผ่านใหม่ไม่ตรงกัน', 'กรุณาตรวจสอบการยืนยันรหัสผ่าน', '', 'tone-blue');
        return;
      }
      const res = await Auth.changePasswordAsync(oldPw, newPw);
      if (!res.ok) {
        notify('⚠️ เปลี่ยนรหัสผ่านไม่สำเร็จ', res.error, '', 'tone-blue');
        return;
      }
      form.reset();
      notify('🔒 เปลี่ยนรหัสผ่านสำเร็จ', 'อัปเดตรหัสผ่านใหม่เรียบร้อยแล้ว', '', 'tone-good');
    },

    exportAccountJSON() {
      const backup = Auth.exportAccountBackup();
      if (!backup) return;
      const user = Auth.getCurrentUser();
      P.downloadTextFile(
        `planora-backup-${user.username}-${getTodayIso()}.json`,
        JSON.stringify(backup, null, 2),
        'application/json;charset=utf-8'
      );
      notify('📦 สำรองข้อมูลทั้งบัญชีสำเร็จ', `ดาวน์โหลดไฟล์ Backup ของ @${user.username} แล้ว`, '', 'tone-good');
    },

    importAccountJSON(fileInput) {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          const res = Auth.importAccountBackup(parsed);
          if (!res.ok) throw new Error(res.error);
          global.App.onAuthSessionChanged();
          if (Auth.isCloudUser() && NE.Cloud) {
            await NE.Cloud.sync.pushPlannerDataNow(P.loadData());
            await NE.Cloud.sync.pushTemplatesNow(P.loadTemplateState());
            await NE.Cloud.sync.pushAlertPrefsNow(NE.Alerts.loadPrefs());
          }
          notify('📥 กู้คืนข้อมูลบัญชีสำเร็จ', 'โหลดและซิงก์โปรไฟล์ งาน Records และ Templates เรียบร้อย', '', 'tone-good');
        } catch (err) {
          notify('⚠️ นำเข้าไฟล์ไม่สำเร็จ', err.message || 'ไฟล์ไม่ถูกต้อง', '', 'tone-blue');
        }
        fileInput.value = '';
      };
      reader.readAsText(file);
    },

    async handleDeleteAccount() {
      const user = Auth.getCurrentUser();
      if (!user) return;
      const ok = confirm(`ยืนยันลบข้อมูลบัญชี "@${user.username}" ทั้งหมดถาวรหรือไม่?`);
      if (!ok) return;
      await Auth.deleteCurrentAccountAsync();
      renderAuthGate();
      notify('🗑️ ลบข้อมูลบัญชีเรียบร้อย', `ลบข้อมูลของ @${user.username} และออกจากระบบแล้ว`, '', 'tone-blue');
    }
  };

  global.DashboardUI = DashboardUI;
})(window);
