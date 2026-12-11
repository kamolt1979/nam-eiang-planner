/**
 * planner-ui.js
 * Phase 2 UI Controller: Bento Grid 12-Column Layout Studio,
 * Yesterday/Today/Tomorrow Short Briefs, 11 Interactive Widgets,
 * Drag & Drop Reordering, Pomodoro Timer, Weekly Review, and JSON/ICS Export
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});
  const P = NE.Planner;
  const C = NE.Core;

  let data = P.loadData();
  let tplState = P.loadTemplateState();
  let plannerMode = 'day'; // 'day' | 'week' | 'month'
  let editMode = false;
  let taskFilter = 'all'; // 'all' | 'pending' | 'done'
  let dragWidgetId = null;

  // Pomodoro runtime state (persists across re-renders)
  const pomo = {
    mode: 'focus25', // 'focus25' | 'focus50' | 'break5'
    secondsLeft: 25 * 60,
    running: false,
    intervalId: null,
    focusTaskId: ''
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getActiveTemplate() {
    let tpl = tplState.templates.find((t) => t.id === tplState.activeTemplateId);
    if (!tpl) {
      tpl = tplState.templates[0];
      tplState.activeTemplateId = tpl.id;
    }
    return tpl;
  }

  function getCurrentDateIso() {
    return global.App ? global.App.getSelectedDateIso() : P.toIso(new Date());
  }

  function getDayBundleByIso(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return global.App.getDayBundle(y, m, d);
  }

  function notify(badge, title, body, tone) {
    if (global.App && global.App.showToast) {
      global.App.showToast(badge, title, body, tone);
    }
  }

  function syncBadges() {
    const iso = getCurrentDateIso();
    const st = P.getDateStats(data, iso);
    const sideBadge = document.getElementById('sidebar-planner-badge');
    if (sideBadge) sideBadge.textContent = String(st.unfinished);

    const dailyBridge = document.getElementById('daily-planner-summary');
    if (dailyBridge) {
      if (st.total === 0) {
        dailyBridge.textContent = 'ยังไม่มีรายการงานวันนี้ • กดเพื่อวางแผนงานและ Timeblock ตามยามมงคล';
      } else {
        dailyBridge.textContent = `วันนี้มี ${st.total} งาน (เสร็จแล้ว ${st.done} • ค้าง ${st.unfinished}) • จัดตารางเวลาไว้ ${st.scheduledHours} ชม.`;
      }
    }
  }

  /* ---------- 1. 3-DAY SHORT BRIEF STRIP (YESTERDAY | SELECTED | TOMORROW) ---------- */
  function render3DayStrip(dateIso) {
    const yestIso = P.addDaysIso(dateIso, -1);
    const tmrIso = P.addDaysIso(dateIso, 1);

    const bYest = getDayBundleByIso(yestIso);
    const bCur = getDayBundleByIso(dateIso);
    const bTmr = getDayBundleByIso(tmrIso);

    const sYest = P.getDateStats(data, yestIso);
    const sCur = P.getDateStats(data, dateIso);
    const sTmr = P.getDateStats(data, tmrIso);

    const themeNames = {
      weekday: 'วันธรรมดา',
      weekend: 'เสาร์–อาทิตย์',
      auspicious: 'วันมงคล',
      inauspicious: 'วันไม่มงคล'
    };

    const yestLabel = `วัน${bYest.ne.wdTh} ${C.formatDDMMYYYY(yestIso)}`;
    const curLabel = `วัน${bCur.ne.wdTh} ${C.formatDDMMYYYY(dateIso)}`;
    const tmrLabel = `วัน${bTmr.ne.wdTh} ${C.formatDDMMYYYY(tmrIso)}`;

    const tmrSignal = bTmr.ne.isPersonalClash
      ? `⚠️ ชงปี${global.App.getProfile().zodiac}`
      : bTmr.lunar.isWanPhra
      ? '🪷 วันพระ'
      : bTmr.lunar.isChineseSpecial
      ? '🏮 วันจีน/ไหว้'
      : bTmr.ne.officer.th.split(' ')[0];

    const overcommitWarn =
      sCur.scheduledHours > 8
        ? '<span style="color:var(--error); font-weight:800;"> • ⚠️ งานล้นเวลา (>8 ชม.)</span>'
        : '';

    document.getElementById('planner-3day-strip').innerHTML = `
      <!-- Yesterday Short Brief -->
      <div class="brief-card">
        <div class="brief-card-head">
          <button class="link-btn" style="color:var(--muted); padding:0;" onclick="App.stepDate(-1)">← เมื่อวาน (${yestLabel})</button>
          <span class="legend-badge theme-${bYest.dayTheme}">${themeNames[bYest.dayTheme]}</span>
        </div>
        <div style="color:var(--text); font-weight:700;">
          ทำเสร็จ ${sYest.done}/${sYest.total} งาน (${sYest.pct}%) ${sYest.unfinished > 0 ? `• <span style="color:var(--ne-red);">ค้าง ${sYest.unfinished} งาน</span>` : '• ครบถ้วน ✓'}
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:2px;">
          <span style="color:var(--muted);">${bYest.ne.officer.th.split(' ')[0]}</span>
          ${
            sYest.unfinished > 0
              ? `<button class="btn btn-soft-red" style="padding:3px 9px; font-size:11.5px;" onclick="PlannerUI.carryOverFromYesterday()">↩ ดึงงานค้างเข้าวันนี้ (${sYest.unfinished})</button>`
              : '<span style="color:var(--success); font-weight:700;">ไม่มีงานค้าง</span>'
          }
        </div>
      </div>

      <!-- Selected Day Focus Card -->
      <div class="brief-card active-day">
        <div class="brief-card-head">
          <strong style="font-size:13.5px; color:var(--ne-red);">● ${curLabel}</strong>
          <span class="legend-badge theme-${bCur.dayTheme}">${themeNames[bCur.dayTheme]}</span>
        </div>
        <div style="font-weight:700;">
          ความคืบหน้า: <span class="tabular">${sCur.done}/${sCur.total} งาน (${sCur.pct}%)</span> • ตารางเวลา <span class="tabular">${sCur.scheduledHours} ชม.</span>${overcommitWarn}
        </div>
        <div style="color:var(--muted); display:flex; align-items:center; justify-content:space-between; gap:6px;">
          <span>${bCur.lunar.phaseLabel} • เหมาะ: <strong>${bCur.ne.officer.doList[0]}</strong></span>
          <span>สีเงิน: <strong>${bCur.ne.colors.money[0].name}</strong></span>
        </div>
      </div>

      <!-- Tomorrow Short Brief -->
      <div class="brief-card">
        <div class="brief-card-head">
          <span class="legend-badge theme-${bTmr.dayTheme}">${tmrSignal}</span>
          <button class="link-btn" style="padding:0;" onclick="App.stepDate(1)">พรุ่งนี้ (${tmrLabel}) →</button>
        </div>
        <div style="font-weight:700;">
          วางแผนไว้แล้ว: <span class="tabular">${sTmr.total} งาน</span> (${sTmr.scheduledHours} ชม.)
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; color:var(--muted);">
          <span>เหมาะ: ${bTmr.ne.officer.doList[0]} • สีเงิน: ${bTmr.ne.colors.money[0].name}</span>
          <button class="link-btn" style="padding:0;" onclick="App.stepDate(1)">วางแผนพรุ่งนี้ →</button>
        </div>
      </div>`;
  }

  /* ---------- 2. VISUAL TEMPLATE PICKER STRIP & STUDIO DRAWER ---------- */
  function renderThumbWire(thumbKey) {
    if (thumbKey === 'trello') {
      return '<div class="tpl-mini-wire" style="grid-template-columns:repeat(4,1fr);"><div class="tpl-mini-block"></div><div class="tpl-mini-block tint"></div><div class="tpl-mini-block tint"></div><div class="tpl-mini-block"></div></div>';
    }
    if (thumbKey === 'goodnotes') {
      return '<div class="tpl-mini-wire" style="grid-template-columns:1fr 1fr;"><div class="tpl-mini-block"></div><div class="tpl-mini-block tint"></div></div>';
    }
    if (thumbKey === 'eisenhower') {
      return '<div class="tpl-mini-wire" style="grid-template-columns:2fr 1fr;"><div class="tpl-mini-wire" style="height:100%; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr;"><div class="tpl-mini-block tint"></div><div class="tpl-mini-block"></div><div class="tpl-mini-block"></div><div class="tpl-mini-block"></div></div><div class="tpl-mini-block"></div></div>';
    }
    if (thumbKey === 'wellness') {
      return '<div class="tpl-mini-wire" style="grid-template-columns:repeat(3,1fr); grid-template-rows:1fr 1fr;"><div class="tpl-mini-block tint"></div><div class="tpl-mini-block"></div><div class="tpl-mini-block"></div><div class="tpl-mini-block" style="grid-column:span 3;"></div></div>';
    }
    if (thumbKey === 'astro') {
      return '<div class="tpl-mini-wire" style="grid-template-columns:1fr 2fr; grid-template-rows:1fr 1fr;"><div class="tpl-mini-block astro" style="grid-row:span 2;"></div><div class="tpl-mini-block"></div><div class="tpl-mini-block tint"></div></div>';
    }
    if (thumbKey === 'blank') {
      return '<div class="tpl-mini-wire" style="grid-template-columns:1fr;"><div class="tpl-mini-block" style="border-style:dashed; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:800; color:var(--accent);">+ Build</div></div>';
    }
    // executive / custom bento default
    return '<div class="tpl-mini-wire" style="grid-template-columns:repeat(3,1fr); grid-template-rows:1fr 1fr;"><div class="tpl-mini-block tint"></div><div class="tpl-mini-block"></div><div class="tpl-mini-block"></div><div class="tpl-mini-block" style="grid-column:span 2;"></div><div class="tpl-mini-block"></div></div>';
  }

  function renderToolbar() {
    const tpl = getActiveTemplate();
    const isBento = !tpl.layoutType || tpl.layoutType === 'bento';

    const descEl = document.getElementById('planner-tpl-desc');
    if (descEl) descEl.textContent = `${tpl.icon} ${tpl.name} — ${tpl.desc || 'Custom Bento Template'}`;

    const stripEl = document.getElementById('template-picker-strip');
    if (stripEl) {
      stripEl.innerHTML = tplState.templates
        .map((t) => {
          const active = t.id === tpl.id;
          return `
            <button class="tpl-thumb-card ${active ? 'active' : ''}" onclick="PlannerUI.selectTemplate('${t.id}')">
              ${renderThumbWire(t.thumbKey || 'executive')}
              <div style="font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:${active ? 'var(--accent)' : 'var(--text)'};">
                ${t.icon} ${esc(t.name)}
              </div>
            </button>`;
        })
        .join('');
    }

    const editBtn = document.getElementById('btn-edit-layout');
    editBtn.className = editMode && isBento ? 'btn btn-primary' : 'btn';
    editBtn.textContent = !isBento
      ? '✏️ Custom Bento'
      : editMode
      ? '✓ กำลังแก้ไข Layout'
      : '✏️ แก้ไข Layout';

    const drawer = document.getElementById('planner-studio-drawer');
    drawer.classList.toggle('hidden', !(editMode && isBento));

    const delBtn = document.getElementById('btn-delete-template');
    if (delBtn) delBtn.classList.toggle('hidden', Boolean(tpl.builtIn));

    if (editMode && isBento) {
      const activeTypes = new Set(tpl.widgets.map((w) => w.type));
      document.getElementById('studio-widget-catalog').innerHTML = P.WIDGET_CATALOG.map((item) => {
        const added = activeTypes.has(item.type);
        return `
          <div class="catalog-item">
            <div style="min-width:0;">
              <div style="font-weight:800;">${item.icon} ${item.name}</div>
              <div style="color:var(--muted); font-size:11.5px; margin-top:2px;">${item.desc}</div>
            </div>
            <button class="btn ${added ? '' : 'btn-soft-red'}" style="padding:4px 9px; font-size:11.5px; flex-shrink:0;" onclick="PlannerUI.addWidget('${item.type}')">
              ${added ? '+ เพิ่มอีก' : '+ เพิ่ม'}
            </button>
          </div>`;
      }).join('');
    }
  }

  /* ---------- 3. WIDGET RENDERERS (11 INTERACTIVE WIDGETS) ---------- */
  function renderWidgetBody(widget, dateIso, bundle, tasks) {
    const meta = P.getDailyMeta(data, dateIso);

    switch (widget.type) {
      case 'top3': {
        const top3 = tasks.filter((t) => t.isTop3).slice(0, 3);
        return `
          <div style="display:flex; flex-direction:column; gap:7px;">
            ${
              top3.length
                ? top3
                    .map(
                      (t, i) => `
                  <div class="task-item ${t.done ? 'done' : ''}">
                    <div class="task-main-row">
                      <label class="task-check-wrap" style="cursor:pointer;">
                        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${t.id}')" />
                        <div>
                          <div class="task-title" style="font-weight:800;">${i + 1}. ${esc(t.title)}</div>
                          <div style="display:flex; gap:5px; margin-top:3px;">
                            <span class="prio-pill prio-${t.priority}">${t.priority}</span>
                            <span class="tag-pill">${esc(t.tag)}</span>
                            ${t.startHour !== null && t.startHour !== undefined ? `<span class="tag-pill">⏱️ ${String(t.startHour).padStart(2, '0')}:00</span>` : ''}
                          </div>
                        </div>
                      </label>
                      <button class="link-btn" style="color:var(--muted);" title="นำออกจาก Top 3" onclick="PlannerUI.toggleTop3('${t.id}')">✕</button>
                    </div>
                  </div>`
                    )
                    .join('')
                : '<div style="font-size:12px; color:var(--muted); padding:8px; border:1px dashed var(--border-strong); border-radius:8px;">ยังไม่ได้เลือกงานสำคัญ Top 3 วันนี้ — พิมพ์เพิ่มด้านล่าง หรือกด 🎯 ใน To-Do List</div>'
            }
            ${
              top3.length < 3
                ? `<form class="quick-add-row" onsubmit="event.preventDefault(); PlannerUI.quickAddTask(this, { isTop3: true, priority: 'P1', quadrant: 'do' });">
                    <input class="field-input" name="title" type="text" placeholder="+ เพิ่มเป้าหมาย Top 3..." required />
                    <button class="btn btn-primary" type="submit">เพิ่ม</button>
                  </form>`
                : '<div style="font-size:11.5px; color:var(--success); font-weight:700;">✓ ครบ 3 เป้าหมายหลักของวันแล้ว (โฟกัสทีละอย่าง!)</div>'
            }
          </div>`;
      }

      case 'tasks': {
        const filtered = tasks.filter((t) =>
          taskFilter === 'pending' ? !t.done : taskFilter === 'done' ? t.done : true
        );
        return `
          <form class="quick-add-row" onsubmit="event.preventDefault(); PlannerUI.quickAddTask(this);">
            <input class="field-input" name="title" type="text" placeholder="+ พิมพ์เพิ่มงานใหม่วันนี้..." required />
            <select class="field-input" name="priority" style="width:auto;">
              <option value="P1">P1 ด่วนมาก</option>
              <option value="P2" selected>P2 สำคัญ</option>
              <option value="P3">P3 ปกติ</option>
              <option value="P4">P4 เบา</option>
            </select>
            <select class="field-input" name="tag" style="width:auto;">
              <option value="งาน">งาน</option>
              <option value="ส่วนตัว">ส่วนตัว</option>
              <option value="การเงิน">การเงิน</option>
              <option value="สุขภาพ">สุขภาพ</option>
              <option value="ครอบครัว">ครอบครัว</option>
            </select>
            <select class="field-input" name="recurring" style="width:auto;" title="งานทำซ้ำ">
              <option value="none">ครั้งเดียว</option>
              <option value="daily">ซ้ำทุกวัน</option>
              <option value="weekdays">ซ้ำ จ.–ศ.</option>
              <option value="weekly">ซ้ำทุกสัปดาห์</option>
            </select>
            <button class="btn btn-primary" type="submit">+ เพิ่ม</button>
          </form>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <div style="display:flex; gap:5px;">
              <button class="chip ${taskFilter === 'all' ? 'active' : ''}" onclick="PlannerUI.setTaskFilter('all')">ทั้งหมด (${tasks.length})</button>
              <button class="chip ${taskFilter === 'pending' ? 'active' : ''}" onclick="PlannerUI.setTaskFilter('pending')">ค้าง (${tasks.filter((t) => !t.done).length})</button>
              <button class="chip ${taskFilter === 'done' ? 'active' : ''}" onclick="PlannerUI.setTaskFilter('done')">เสร็จ (${tasks.filter((t) => t.done).length})</button>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:7px; max-height:360px; overflow-y:auto;">
            ${
              filtered.length
                ? filtered
                    .map((t) => {
                      const subs = t.subtasks || [];
                      return `
                      <div class="task-item ${t.done ? 'done' : ''}">
                        <div class="task-main-row">
                          <label class="task-check-wrap" style="cursor:pointer;">
                            <input type="checkbox" ${t.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${t.id}')" />
                            <div style="min-width:0;">
                              <div class="task-title" style="font-weight:700;">${esc(t.title)}</div>
                              <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:3px;">
                                <span class="prio-pill prio-${t.priority}">${t.priority}</span>
                                <span class="tag-pill">${esc(t.tag)}</span>
                                ${t.isTop3 ? '<span class="tag-pill" style="color:var(--ne-red); border-color:var(--ne-red);">🎯 Top 3</span>' : ''}
                                ${t.startHour !== null && t.startHour !== undefined ? `<span class="tag-pill">⏱️ ${String(t.startHour).padStart(2, '0')}:00 (${t.durationMin || 60}m)</span>` : ''}
                                ${t.recurring && t.recurring !== 'none' ? `<span class="tag-pill">🔁 ${t.recurring}</span>` : ''}
                              </div>
                            </div>
                          </label>
                          <div style="display:flex; gap:4px; flex-shrink:0;">
                            <button class="edit-mini-btn ${t.isTop3 ? 'active' : ''}" title="ปักหมุด Top 3" onclick="PlannerUI.toggleTop3('${t.id}')">🎯</button>
                            <button class="edit-mini-btn" title="เพิ่มงานย่อย" onclick="PlannerUI.promptSubtask('${t.id}')">+ย่อย</button>
                            <button class="edit-mini-btn" title="ลบงาน" onclick="PlannerUI.deleteTask('${t.id}')">🗑️</button>
                          </div>
                        </div>
                        ${
                          subs.length
                            ? `<div style="padding-left:22px; display:flex; flex-direction:column; gap:3px; border-top:1px dashed var(--border); padding-top:5px;">
                                ${subs
                                  .map(
                                    (s) => `
                                  <label style="display:flex; align-items:center; gap:6px; font-size:12px; color:var(--muted); cursor:pointer;">
                                    <input type="checkbox" ${s.done ? 'checked' : ''} onchange="PlannerUI.toggleSubtask('${t.id}','${s.id}')" style="accent-color:var(--ne-red);" />
                                    <span style="${s.done ? 'text-decoration:line-through;' : ''}">${esc(s.text)}</span>
                                  </label>`
                                  )
                                  .join('')}
                              </div>`
                            : ''
                        }
                      </div>`;
                    })
                    .join('')
                : '<div style="font-size:12px; color:var(--muted); text-align:center; padding:16px;">ยังไม่มีรายการงานในหมวดนี้</div>'
            }
          </div>`;
      }

      case 'timeblock': {
        // Map auspicious hours from Nam Eiang engine (daytimeHours covers 05-07 .. 15-17)
        const auspiciousHours = new Set();
        bundle.ne.daytimeHours.forEach((h) => {
          if (h.good) {
            const start = Number(h.label.split('-')[0]);
            auspiciousHours.add(start);
            auspiciousHours.add(start + 1);
          }
        });

        const unscheduled = tasks.filter((t) => !t.done && (t.startHour === null || t.startHour === undefined));
        const slots = [];
        for (let hr = 6; hr <= 22; hr++) {
          const isAusp = auspiciousHours.has(hr);
          const slotTasks = tasks.filter((t) => Number(t.startHour) === hr);
          slots.push(`
            <div class="tb-slot ${isAusp ? 'auspicious-hour' : ''}">
              <div class="tb-hour-col tabular">
                <span>${String(hr).padStart(2, '0')}:00</span>
                ${isAusp ? '<span class="tb-ausp-badge">★ ยามดี</span>' : ''}
              </div>
              <div style="display:flex; flex-direction:column; gap:4px; justify-content:center;">
                ${
                  slotTasks.length
                    ? slotTasks
                        .map(
                          (t) => `
                        <div class="tb-task-chip ${t.done ? 'done' : ''}">
                          <label style="display:flex; align-items:center; gap:6px; min-width:0; cursor:pointer;">
                            <input type="checkbox" ${t.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${t.id}')" style="accent-color:var(--ne-red);" />
                            <strong style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(t.title)}</strong>
                          </label>
                          <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                            <select class="edit-mini-btn" onchange="PlannerUI.setTaskDuration('${t.id}', this.value)" title="ระยะเวลา">
                              ${[30, 60, 90, 120]
                                .map((min) => `<option value="${min}" ${(t.durationMin || 60) === min ? 'selected' : ''}>${min}m</option>`)
                                .join('')}
                            </select>
                            <button class="edit-mini-btn" title="นำออกจากตารางเวลา" onclick="PlannerUI.assignTaskHour('${t.id}', '')">✕</button>
                          </div>
                        </div>`
                        )
                        .join('')
                    : unscheduled.length
                    ? `<select class="field-input" style="padding:3px 7px; font-size:11.5px; color:var(--muted);" onchange="if(this.value) PlannerUI.assignTaskHour(this.value, ${hr});">
                        <option value="">+ ลงงานในช่วง ${String(hr).padStart(2, '0')}:00${isAusp ? ' (ยามมงคล)' : ''}...</option>
                        ${unscheduled.map((u) => `<option value="${u.id}">[${u.priority}] ${esc(u.title)}</option>`).join('')}
                      </select>`
                    : `<span style="font-size:11.5px; color:var(--muted); opacity:0.65;">${isAusp ? 'ช่วงยามมงคลว่าง — เหมาะสำหรับงานสำคัญ' : 'ว่าง'}</span>`
                }
              </div>
            </div>`);
        }

        return `
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px; font-size:12px;">
            <span style="color:var(--muted);"><strong style="color:var(--ne-red);">แถบแดง</strong> = ยามมงคลน่ำเอี๊ยงวันนี้</span>
            <button class="link-btn" onclick="PlannerUI.exportTimeblockICS()">📅 Export ตารางนี้ (.ics)</button>
          </div>
          <div class="timeblock-list">${slots.join('')}</div>`;
      }

      case 'eisenhower': {
        const quads = [
          { key: 'do', title: '🔥 1. ทำทันที', sub: 'ด่วน + สำคัญ', color: 'var(--ne-red)' },
          { key: 'schedule', title: '📅 2. วางแผนทำ', sub: 'ไม่ด่วน + สำคัญ', color: 'var(--ne-blue)' },
          { key: 'delegate', title: '🤝 3. มอบหมาย', sub: 'ด่วน + ไม่สำคัญ', color: 'var(--warning)' },
          { key: 'eliminate', title: '🧹 4. ลด/ตัดออก', sub: 'ไม่ด่วน + ไม่สำคัญ', color: 'var(--muted)' }
        ];
        return `
          <div class="eisen-grid">
            ${quads
              .map((q) => {
                const qTasks = tasks.filter((t) => (t.quadrant || 'do') === q.key);
                return `
                  <div class="eisen-box">
                    <div class="eisen-head">
                      <span style="color:${q.color};">${q.title}</span>
                      <span style="font-size:11px; color:var(--muted); font-weight:600;">${q.sub}</span>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:5px; flex:1;">
                      ${
                        qTasks.length
                          ? qTasks
                              .map(
                                (t) => `
                              <div style="display:flex; align-items:center; justify-content:space-between; gap:5px; background:var(--surface); border:1px solid var(--border); border-radius:7px; padding:4px 7px; font-size:12px;">
                                <label style="display:flex; align-items:center; gap:5px; min-width:0; cursor:pointer; ${t.done ? 'text-decoration:line-through; opacity:0.55;' : ''}">
                                  <input type="checkbox" ${t.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${t.id}')" style="accent-color:var(--ne-red);" />
                                  <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(t.title)}</span>
                                </label>
                                <select class="edit-mini-btn" title="ย้ายช่อง" onchange="PlannerUI.setTaskQuadrant('${t.id}', this.value)">
                                  <option value="do" ${q.key === 'do' ? 'selected' : ''}>1</option>
                                  <option value="schedule" ${q.key === 'schedule' ? 'selected' : ''}>2</option>
                                  <option value="delegate" ${q.key === 'delegate' ? 'selected' : ''}>3</option>
                                  <option value="eliminate" ${q.key === 'eliminate' ? 'selected' : ''}>4</option>
                                </select>
                              </div>`
                              )
                              .join('')
                          : '<div style="font-size:11.5px; color:var(--muted); opacity:0.7;">ว่าง</div>'
                      }
                    </div>
                    <form style="display:flex; gap:4px;" onsubmit="event.preventDefault(); PlannerUI.quickAddTask(this, { quadrant: '${q.key}', priority: '${q.key === 'do' ? 'P1' : q.key === 'schedule' ? 'P2' : 'P3'}' });">
                      <input class="field-input" name="title" type="text" placeholder="+ เพิ่มเข้าช่องนี้" style="padding:4px 7px; font-size:11.5px;" required />
                      <button class="edit-mini-btn active" type="submit">+</button>
                    </form>
                  </div>`;
              })
              .join('')}
          </div>`;
      }

      case 'pomodoro': {
        const mins = Math.floor(pomo.secondsLeft / 60);
        const secs = pomo.secondsLeft % 60;
        const activeTasks = tasks.filter((t) => !t.done);
        return `
          <div class="pomo-display">
            <div style="display:flex; justify-content:center; gap:5px; margin-bottom:10px;">
              <button class="edit-mini-btn ${pomo.mode === 'focus25' ? 'active' : ''}" onclick="PlannerUI.setPomoMode('focus25', 25)">โฟกัส 25m</button>
              <button class="edit-mini-btn ${pomo.mode === 'focus50' ? 'active' : ''}" onclick="PlannerUI.setPomoMode('focus50', 50)">Deep 50m</button>
              <button class="edit-mini-btn ${pomo.mode === 'break5' ? 'active' : ''}" onclick="PlannerUI.setPomoMode('break5', 5)">พัก 5m</button>
            </div>
            <div id="pomo-clock-text" class="pomo-clock tabular">${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}</div>
            <div style="font-size:12px; color:var(--muted); margin-top:6px;">ทำสำเร็จวันนี้: <strong class="tabular">${meta.pomodoroCount || 0} รอบ 🍅</strong></div>
            <div style="display:flex; justify-content:center; gap:8px; margin-top:10px;">
              <button class="btn btn-primary" onclick="PlannerUI.togglePomo()">${pomo.running ? '⏸ หยุดชั่วคราว' : '▶ เริ่มโฟกัส'}</button>
              <button class="btn" onclick="PlannerUI.resetPomo()">↺ รีเซ็ต</button>
            </div>
          </div>
          <div>
            <label class="field-label" style="font-size:11.5px;">งานที่กำลังโฟกัส:</label>
            <select class="field-input" style="font-size:12px; padding:6px 8px;" onchange="PlannerUI.setPomoTask(this.value)">
              <option value="">— เลือกงานจาก To-Do วันนี้ —</option>
              ${activeTasks
                .map((t) => `<option value="${t.id}" ${pomo.focusTaskId === t.id ? 'selected' : ''}>[${t.priority}] ${esc(t.title)}</option>`)
                .join('')}
            </select>
          </div>`;
      }

      case 'habits': {
        const logs = data.habitLogs[dateIso] || {};
        return `
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${data.habits
              .map((h) => {
                const checked = Boolean(logs[h.id]);
                const wk = P.getHabitWeeklyCount(data, h.id, dateIso);
                const pct = Math.min(100, Math.round((wk.count / (h.targetPerWeek || 1)) * 100));
                return `
                  <div class="task-item">
                    <div class="task-main-row">
                      <label class="task-check-wrap" style="cursor:pointer;">
                        <input type="checkbox" ${checked ? 'checked' : ''} onchange="PlannerUI.toggleHabit('${h.id}')" />
                        <div style="flex:1;">
                          <div style="font-weight:800;">${esc(h.icon)} ${esc(h.name)}</div>
                          <div style="font-size:11.5px; color:var(--muted);">สัปดาห์นี้ <strong class="tabular" style="color:${wk.count >= h.targetPerWeek ? 'var(--success)' : 'var(--text)'};">${wk.count}/${h.targetPerWeek} วัน</strong></div>
                          <div class="bar-track" style="margin-top:4px;"><div class="bar-fill" style="width:${pct}%; background:${wk.count >= h.targetPerWeek ? 'var(--success)' : 'var(--ne-red)'};"></div></div>
                        </div>
                      </label>
                      <button class="edit-mini-btn" title="ลบนิสัย" onclick="PlannerUI.deleteHabit('${h.id}')">✕</button>
                    </div>
                  </div>`;
              })
              .join('')}
            <form class="quick-add-row" onsubmit="event.preventDefault(); PlannerUI.addHabit(this);">
              <input class="field-input" name="name" type="text" placeholder="+ เพิ่มนิสัยใหม่..." required />
              <select class="field-input" name="target" style="width:auto;" title="เป้าต่อสัปดาห์">
                <option value="3">3 วัน/สัปดาห์</option>
                <option value="4">4 วัน/สัปดาห์</option>
                <option value="5" selected>5 วัน/สัปดาห์</option>
                <option value="7">ทุกวัน (7)</option>
              </select>
              <button class="btn btn-soft-red" type="submit">+ เพิ่ม</button>
            </form>
          </div>`;
      }

      case 'wellness': {
        const moods = [
          { key: 'great', icon: '😄', label: 'เยี่ยม' },
          { key: 'good', icon: '🙂', label: 'ดี' },
          { key: 'neutral', icon: '😐', label: 'ปกติ' },
          { key: 'tired', icon: '😴', label: 'ล้า' },
          { key: 'stressed', icon: '😤', label: 'เครียด' }
        ];
        return `
          <div style="display:flex; flex-direction:column; gap:10px; font-size:12px;">
            <div>
              <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
                <strong>💧 น้ำดื่มวันนี้</strong>
                <span class="tabular" style="font-weight:800; color:#0284c7;">${meta.water || 0} / 8 แก้ว</span>
              </div>
              <div class="water-row">
                ${Array.from({ length: 8 }, (_, i) => {
                  const filled = i < (meta.water || 0);
                  return `<button class="water-btn ${filled ? 'filled' : ''}" onclick="PlannerUI.setWater(${i + 1 === meta.water ? i : i + 1})" title="${i + 1} แก้ว">💧</button>`;
                }).join('')}
              </div>
            </div>
            <div>
              <strong style="display:block; margin-bottom:6px;">😊 อารมณ์วันนี้</strong>
              <div class="mood-row">
                ${moods
                  .map(
                    (m) => `
                  <button class="mood-btn ${meta.mood === m.key ? 'active' : ''}" onclick="PlannerUI.setMood('${m.key}')">
                    <span style="font-size:18px;">${m.icon}</span>
                    <span>${m.label}</span>
                  </button>`
                  )
                  .join('')}
              </div>
            </div>
            <div>
              <div style="display:flex; justify-content:space-between;">
                <strong>⚡ ระดับพลังงาน</strong>
                <strong class="tabular">${meta.energy || 3} / 5</strong>
              </div>
              <input type="range" min="1" max="5" value="${meta.energy || 3}" style="width:100%; accent-color:var(--ne-red);" oninput="PlannerUI.setEnergy(this.value)" />
            </div>
          </div>`;
      }

      case 'notes': {
        return `
          <div style="display:flex; flex-direction:column; gap:8px; font-size:12px;">
            <div>
              <label class="field-label" style="font-size:12px;">บันทึก / ไอเดียระหว่างวัน</label>
              <textarea class="field-input" rows="3" placeholder="จดบันทึกสำคัญ สรุปประชุม หรือความคิดระหว่างวัน..." oninput="PlannerUI.updateNoteField('notes', this.value)">${esc(meta.notes)}</textarea>
            </div>
            <div>
              <label class="field-label" style="font-size:12px;">✨ เรื่องดี ๆ / ขอบคุณวันนี้ (Gratitude)</label>
              <input class="field-input" type="text" placeholder="วันนี้มีอะไรดี ๆ เกิดขึ้นบ้าง..." value="${esc(meta.gratitude)}" oninput="PlannerUI.updateNoteField('gratitude', this.value)" />
            </div>
            <label style="display:flex; align-items:center; justify-content:space-between; border:1px solid var(--border); background:var(--bg); border-radius:9px; padding:8px 10px; cursor:pointer;">
              <span><strong>🌙 Evening Shutdown</strong> — ทบทวนงานและเตรียมพร้อมปิดวันแล้ว</span>
              <input type="checkbox" ${meta.shutdownDone ? 'checked' : ''} onchange="PlannerUI.toggleShutdown(this.checked)" style="accent-color:var(--success); width:16px; height:16px;" />
            </label>
          </div>`;
      }

      case 'astro_mini': {
        const { lunar, ne, dayTheme } = bundle;
        const hasP1 = tasks.some((t) => !t.done && (t.priority === 'P1' || t.isTop3));
        const clashNudge =
          ne.isPersonalClash && hasP1
            ? `<div style="margin-top:6px; padding:6px 8px; border-radius:7px; background:rgba(22,58,112,0.12); color:var(--ne-blue); font-weight:700;">⚠️ วันนี้ชงปี${global.App.getProfile().zodiac} และคุณมีงานสำคัญ (P1/Top 3) — แนะนำทำช่วงยามมงคลและตรวจทานให้รอบคอบ</div>`
            : '';
        return `
          <div class="legend-badge theme-${dayTheme}" style="width:100%; justify-content:space-between; padding:8px 10px; border-radius:10px; font-size:13px;">
            <span>วัน${ne.wdTh} ${C.formatDDMMYYYY(bundle.y, bundle.m, bundle.d)}</span>
            <span>${ne.officer.th.split(' ')[0]}</span>
          </div>
          <div style="font-size:12px; display:flex; flex-direction:column; gap:5px;">
            <div><strong>จันทรคติ:</strong> ${lunar.phaseLabel} ${lunar.thaiMonthName} • ${lunar.cnShort}</div>
            <div><strong style="color:var(--success);">宜 เหมาะ:</strong> ${ne.officer.doList.slice(0, 3).join(', ')}</div>
            <div><strong style="color:var(--error);">忌 เลี่ยง:</strong> ${ne.officer.dontList.slice(0, 2).join(', ')}</div>
            <div><strong>⚡ ชงประจำวัน:</strong> ปี${ne.clashZodiac} ${ne.isPersonalClash ? '<span class="ne-clash-alert">ชงคุณ!</span>' : ''}</div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong>🎨 สีมงคล:</strong>
              ${ne.colors.money.map((c) => `<span class="swatch"><span class="swatch-dot" style="background:${c.hex};"></span>${c.name}</span>`).join('')}
              <span style="color:var(--error);">(เลี่ยง ${ne.colors.avoid[0].name})</span>
            </div>
            ${clashNudge}
          </div>
          <button class="btn" style="font-size:12px; padding:6px;" onclick="App.switchView('nameiang'); App.switchNamEiangSub('daily');">ดูแผ่นฉีกน่ำเอี๊ยงเต็มใบ →</button>`;
      }

      case 'astro_summary': {
        return `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <span class="score-pill ${bundle.synthesis.score >= 80 ? 'good' : bundle.synthesis.score < 65 ? 'warn' : 'mid'}">พลังวันรวม: ${bundle.synthesis.score}/100</span>
            <button class="link-btn" onclick="App.switchView('nameiang'); App.switchNamEiangSub('daily');">เจาะลึก 4 ศาสตร์ →</button>
          </div>
          <div class="summary-callout" style="font-size:12.5px;">
            <p style="margin:0;">${bundle.synthesis.summaryHtml}</p>
          </div>`;
      }

      case 'countdown': {
        const curDt = P.parseIso(dateIso);
        const diffDays = (targetIso) => {
          const tDt = P.parseIso(targetIso);
          return Math.round((tDt - curDt) / (1000 * 60 * 60 * 24));
        };
        // Find next Wan Phra & next Great Auspicious day from alerts engine
        const nextScan = NE.Alerts.scanUpcomingAlerts(
          curDt,
          20,
          global.App.getProfile(),
          { rules: { buddha: true, auspicious: true, chinese: false, clash: false, draw: false } },
          global.App.getDayBundle
        );
        const nextBuddha = nextScan.events.find((e) => e.type === 'buddha' && e.daysAway > 0 && e.title.includes('วันพระ'));
        const nextGreat = nextScan.events.find((e) => e.type === 'auspicious' && e.daysAway > 0);

        return `
          <div style="display:flex; flex-direction:column; gap:7px; font-size:12px;">
            ${
              nextBuddha
                ? `<div class="channel-row"><span>🪷 วันพระถัดไป (${nextBuddha.dateLabel})</span><strong style="color:var(--ne-red);">อีก ${nextBuddha.daysAway} วัน</strong></div>`
                : ''
            }
            ${
              nextGreat
                ? `<div class="channel-row"><span>⭐ วันมหามงคลถัดไป (${nextGreat.dateLabel})</span><strong style="color:var(--success);">อีก ${nextGreat.daysAway} วัน</strong></div>`
                : ''
            }
            ${data.countdowns
              .map((cd) => {
                const left = diffDays(cd.targetDateIso);
                return `
                  <div class="channel-row">
                    <span>${esc(cd.icon || '🎯')} <strong>${esc(cd.title)}</strong> <span style="color:var(--muted); font-size:11px;">(${C.formatDDMMYYYY(cd.targetDateIso)})</span></span>
                    <div style="display:flex; align-items:center; gap:6px;">
                      <strong class="tabular" style="color:${left >= 0 ? 'var(--ne-blue)' : 'var(--muted)'};">${left > 0 ? `อีก ${left} วัน` : left === 0 ? 'วันนี้!' : `ผ่านมา ${Math.abs(left)} วัน`}</strong>
                      <button class="edit-mini-btn" onclick="PlannerUI.deleteCountdown('${cd.id}')">✕</button>
                    </div>
                  </div>`;
              })
              .join('')}
            <form class="quick-add-row" onsubmit="event.preventDefault(); PlannerUI.addCountdown(this);">
              <input class="field-input" name="title" type="text" placeholder="+ เป้าหมายใหม่..." style="font-size:12px; padding:5px 8px;" required />
              <div class="date-dmy-wrap" style="width:134px; flex-shrink:0;">
                <input id="cd-target-date" class="field-input" name="targetDateIso" data-native-id="cd-target-date-native" type="text" inputmode="numeric" maxlength="10" placeholder="DD/MM/YYYY" style="font-size:12px; padding:5px 28px 5px 8px;" oninput="NamEiang.Core.maskDMYInput(this)" required />
                <label class="date-dmy-trigger" title="เลือกจากปฏิทิน">📅<input id="cd-target-date-native" type="date" tabindex="-1" onchange="NamEiang.Core.syncFromNativePicker(this, 'cd-target-date')" /></label>
              </div>
              <button class="btn btn-soft-red" type="submit">+</button>
            </form>
          </div>`;
      }

      default:
        return '<div style="color:var(--muted);">Unknown Widget</div>';
    }
  }

  /* ---------- 4. MULTI-LAYOUT CANVAS RENDERERS (BENTO / TRELLO KANBAN / GOODNOTES SHEET) ---------- */
  let dragTaskId = null;

  function getTaskKanbanCol(t) {
    if (t.done) return 'done';
    if (t.kanbanCol && ['backlog', 'today', 'doing', 'done'].includes(t.kanbanCol)) return t.kanbanCol;
    return t.isTop3 ? 'doing' : 'today';
  }

  function renderKanbanBoard(dateIso, tasks) {
    const cols = [
      { key: 'backlog', title: '📥 Backlog', next: 'today' },
      { key: 'today', title: '📌 Today', next: 'doing' },
      { key: 'doing', title: '⚡ In Progress', next: 'done' },
      { key: 'done', title: '✓ Done', next: 'today' }
    ];

    return `
      <div class="kanban-board">
        ${cols
          .map((col) => {
            const items = tasks.filter((t) => getTaskKanbanCol(t) === col.key);
            return `
              <div class="kanban-col"
                ondragover="event.preventDefault(); this.classList.add('drag-over');"
                ondragleave="this.classList.remove('drag-over');"
                ondrop="PlannerUI.onKanbanDrop(event, '${col.key}')">
                <div class="kanban-col-head">
                  <span>${col.title}</span>
                  <span class="badge-mvp tabular">${items.length}</span>
                </div>
                <div style="display:flex; flex-direction:column; gap:8px; flex:1;">
                  ${
                    items.length
                      ? items
                          .map(
                            (t) => `
                        <div class="kanban-card ${col.key === 'done' ? 'done' : ''}" draggable="true" ondragstart="PlannerUI.onKanbanDragStart(event, '${t.id}')">
                          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                            <div style="display:flex; gap:5px; align-items:center;">
                              <span class="prio-pill prio-${t.priority}">${t.priority}</span>
                              <span class="tag-pill">${esc(t.tag)}</span>
                            </div>
                            <button class="edit-mini-btn" title="ลบงาน" onclick="PlannerUI.deleteTask('${t.id}')">✕</button>
                          </div>
                          <div style="font-weight:700; ${col.key === 'done' ? 'text-decoration:line-through;' : ''}">${esc(t.title)}</div>
                          <div style="display:flex; align-items:center; justify-content:space-between; padding-top:6px; border-top:1px solid var(--border); font-size:11.5px; color:var(--muted);">
                            <span>${t.startHour !== null && t.startHour !== undefined ? '⏱️ ' + String(t.startHour).padStart(2, '0') + ':00' : (t.subtasks && t.subtasks.length ? '☑ ' + t.subtasks.filter((s) => s.done).length + '/' + t.subtasks.length : 'ลากย้ายคอลัมน์ได้')}</span>
                            <button class="link-btn" style="font-size:11.5px;" onclick="PlannerUI.moveTaskKanban('${t.id}', '${col.next}')">${col.key === 'done' ? '↩ Reopen' : 'ถัดไป →'}</button>
                          </div>
                        </div>`
                          )
                          .join('')
                      : '<div style="font-size:12px; color:var(--muted); text-align:center; padding:18px 8px; border:1px dashed var(--border-strong); border-radius:10px;">ลากการ์ดมาวางที่นี่</div>'
                  }
                </div>
                <form style="display:flex; gap:5px;" onsubmit="event.preventDefault(); PlannerUI.quickAddTask(this, { kanbanCol: '${col.key}', done: ${col.key === 'done'} });">
                  <input class="field-input" name="title" type="text" placeholder="+ Add a card..." style="padding:6px 9px; font-size:12px;" required />
                  <button class="btn btn-primary" type="submit" style="padding:6px 10px;">+</button>
                </form>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function renderGoodNotesSpread(dateIso, bundle, tasks) {
    const meta = P.getDailyMeta(data, dateIso);
    const top3 = tasks.filter((t) => t.isTop3).slice(0, 3);
    const auspiciousHours = new Set();
    bundle.ne.daytimeHours.forEach((h) => {
      if (h.good) {
        const s = Number(h.label.split('-')[0]);
        auspiciousHours.add(s);
        auspiciousHours.add(s + 1);
      }
    });
    const unscheduled = tasks.filter((t) => !t.done && (t.startHour === null || t.startHour === undefined));

    const hoursHtml = Array.from({ length: 14 }, (_, idx) => 7 + idx)
      .map((hr) => {
        const slotTask = tasks.find((t) => Number(t.startHour) === hr);
        const isGood = auspiciousHours.has(hr);
        return `
          <div style="display:flex; align-items:center; gap:10px; padding:7px 0; border-bottom:1px solid var(--border); font-size:12.5px;">
            <span class="tabular" style="width:46px; font-weight:${slotTask ? '800' : '600'}; color:${slotTask ? 'var(--accent)' : 'var(--muted)'};">${String(hr).padStart(2, '0')}:00</span>
            <span style="width:7px; height:7px; border-radius:50%; background:${isGood ? 'var(--ne-red)' : 'transparent'}; flex-shrink:0;" title="${isGood ? 'ยามมงคล' : ''}"></span>
            <div style="flex:1; min-width:0;">
              ${
                slotTask
                  ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                      <label style="display:flex; align-items:center; gap:6px; cursor:pointer; ${slotTask.done ? 'text-decoration:line-through; opacity:0.55;' : 'font-weight:700;'}">
                        <input type="checkbox" ${slotTask.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${slotTask.id}')" style="accent-color:var(--accent);" />
                        <span>${esc(slotTask.title)} (${slotTask.durationMin || 60}m)</span>
                      </label>
                      <button class="edit-mini-btn" onclick="PlannerUI.assignTaskHour('${slotTask.id}', '')">✕</button>
                    </div>`
                  : unscheduled.length
                  ? `<select style="width:100%; border:none; background:transparent; color:var(--muted); font-size:12px;" onchange="if(this.value) PlannerUI.assignTaskHour(this.value, ${hr});">
                      <option value="">${isGood ? '— ว่าง (ยามมงคล) —' : ''}</option>
                      ${unscheduled.map((u) => `<option value="${u.id}">+ ${esc(u.title)}</option>`).join('')}
                    </select>`
                  : `<span style="color:var(--muted); opacity:0.45; font-size:11.5px;">${isGood ? 'ยามมงคล' : ''}</span>`
              }
            </div>
          </div>`;
      })
      .join('');

    return `
      <div class="gn-spread">
        <div class="gn-spread-head">
          <div>
            <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:var(--muted);">GoodNotes Daily Focus Spread</div>
            <div style="font-size:20px; font-weight:900; margin-top:2px;">วัน${bundle.ne.wdTh} ${C.formatDDMMYYYY(dateIso)}</div>
          </div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:14px; font-size:12.5px; color:var(--muted);">
            <span>💧 น้ำ: <button class="link-btn" onclick="PlannerUI.setWater(${(meta.water || 0) >= 8 ? 0 : (meta.water || 0) + 1})">${meta.water || 0}/8 แก้ว (+1)</button></span>
            <span>🎨 สีเสริม: <strong style="color:var(--text);">${bundle.ne.colors.money[0].name}</strong></span>
            <span style="font-size:11.5px;">จุดแดง = ยามมงคล</span>
          </div>
        </div>
        <div class="gn-spread-pages">
          <!-- Left Page: Priorities + Lined Paper Notes -->
          <div class="gn-page">
            <div>
              <div class="gn-section-kicker">Top 3 Priorities</div>
              ${
                top3.length
                  ? top3
                      .map(
                        (t, i) => `
                    <label style="display:flex; align-items:center; gap:8px; padding:8px 0; border-bottom:1px solid var(--border); font-size:13.5px; cursor:pointer;">
                      <input type="checkbox" ${t.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${t.id}')" style="accent-color:var(--accent); width:16px; height:16px;" />
                      <span style="${t.done ? 'text-decoration:line-through; color:var(--muted);' : 'font-weight:700;'}">${i + 1}. ${esc(t.title)}</span>
                    </label>`
                      )
                      .join('')
                  : '<div style="font-size:12.5px; color:var(--muted); padding:8px 0;">ยังไม่ได้กำหนด Top 3</div>'
              }
              <form style="display:flex; gap:6px; margin-top:10px;" onsubmit="event.preventDefault(); PlannerUI.quickAddTask(this, { isTop3: ${top3.length < 3}, priority: 'P1' });">
                <input class="field-input" name="title" type="text" placeholder="+ เพิ่มรายการลงหน้าสมุดวันนี้..." style="font-size:12.5px;" required />
                <button class="btn btn-primary" type="submit">เพิ่ม</button>
              </form>
            </div>

            <div>
              <div class="gn-section-kicker">Lined Paper Notes &amp; Gratitude</div>
              <textarea rows="6" class="field-input gn-lined-paper" style="padding:2px 12px; font-size:13.5px;" placeholder="เขียนบันทึกอิสระ ไอเดีย หรือสิ่งดี ๆ ที่เกิดขึ้นวันนี้..." oninput="PlannerUI.updateNoteField('notes', this.value)">${esc(meta.notes)}</textarea>
            </div>

            <label style="display:flex; align-items:center; justify-content:space-between; border:1px solid var(--border); background:var(--bg); border-radius:10px; padding:9px 12px; font-size:12.5px; cursor:pointer;">
              <span><strong>🌙 Evening Shutdown</strong> — ทบทวนปิดวันเรียบร้อย</span>
              <input type="checkbox" ${meta.shutdownDone ? 'checked' : ''} onchange="PlannerUI.toggleShutdown(this.checked)" style="accent-color:var(--success); width:16px; height:16px;" />
            </label>
          </div>

          <!-- Right Page: Clean Hourly Schedule -->
          <div class="gn-page">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div class="gn-section-kicker" style="margin-bottom:4px;">Hourly Schedule (07:00 – 20:00)</div>
                <button class="link-btn" onclick="PlannerUI.exportTimeblockICS()">📅 .ics</button>
              </div>
              <div>${hoursHtml}</div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderBentoGrid(dateIso) {
    const tpl = getActiveTemplate();
    const bundle = getDayBundleByIso(dateIso);
    const tasks = P.getTasksForDate(data, dateIso);
    const grid = document.getElementById('planner-bento-grid');

    if (tpl.layoutType === 'kanban') {
      grid.className = '';
      grid.innerHTML = renderKanbanBoard(dateIso, tasks);
      return;
    }

    if (tpl.layoutType === 'goodnotes') {
      grid.className = '';
      grid.innerHTML = renderGoodNotesSpread(dateIso, bundle, tasks);
      return;
    }

    grid.className = 'bento-grid';
    if (!tpl.widgets || !tpl.widgets.length) {
      grid.innerHTML = `
        <div class="bento-widget bento-span-12" style="text-align:center; padding:32px; border-style:dashed;">
          <div style="font-size:15px; font-weight:800;">หน้ากระดาษนี้ยังว่างอยู่</div>
          <div style="font-size:12.5px; color:var(--muted);">กดปุ่ม "✏️ แก้ไข Layout" เพื่อเลือกหยิบ Widget จากคลังมาวางสร้าง Template ของคุณเอง</div>
          <div style="margin-top:8px;"><button class="btn btn-primary" onclick="PlannerUI.toggleEditMode()">+ เปิดคลังเครื่องมือ (Template Studio)</button></div>
        </div>`;
      return;
    }

    grid.innerHTML = tpl.widgets
      .map((w, idx) => {
        const meta = P.WIDGET_CATALOG.find((c) => c.type === w.type) || { icon: '🧩', name: w.type };
        const span = [4, 6, 8, 12].includes(w.span) ? w.span : 6;
        const editBar = editMode
          ? `
            <div class="edit-controls">
              <span title="ลากเพื่อสลับตำแหน่ง">⠿</span>
              <button class="edit-mini-btn" title="เลื่อนซ้าย/ขึ้น" ${idx === 0 ? 'disabled' : ''} onclick="PlannerUI.moveWidget('${w.id}', -1)">◀</button>
              <button class="edit-mini-btn" title="เลื่อนขวา/ลง" ${idx === tpl.widgets.length - 1 ? 'disabled' : ''} onclick="PlannerUI.moveWidget('${w.id}', 1)">▶</button>
              <button class="edit-mini-btn ${span === 4 ? 'active' : ''}" onclick="PlannerUI.resizeWidget('${w.id}', 4)">1/3</button>
              <button class="edit-mini-btn ${span === 6 ? 'active' : ''}" onclick="PlannerUI.resizeWidget('${w.id}', 6)">1/2</button>
              <button class="edit-mini-btn ${span === 8 ? 'active' : ''}" onclick="PlannerUI.resizeWidget('${w.id}', 8)">2/3</button>
              <button class="edit-mini-btn ${span === 12 ? 'active' : ''}" onclick="PlannerUI.resizeWidget('${w.id}', 12)">เต็ม</button>
              <button class="edit-mini-btn" title="เปลี่ยนชื่อหัวการ์ด" onclick="PlannerUI.renameWidget('${w.id}')">✎</button>
              <button class="edit-mini-btn" style="color:var(--error);" title="ลบ Widget" onclick="PlannerUI.removeWidget('${w.id}')">✕</button>
            </div>`
          : '';

        return `
          <article class="bento-widget bento-span-${span} ${editMode ? 'edit-mode' : ''}"
            data-widget-id="${w.id}"
            ${editMode ? 'draggable="true" ondragstart="PlannerUI.onDragStart(event, \'' + w.id + '\')" ondragover="PlannerUI.onDragOver(event)" ondragleave="PlannerUI.onDragLeave(event)" ondrop="PlannerUI.onDrop(event, \'' + w.id + '\')"' : ''}>
            <div class="bento-head">
              <div class="bento-title">
                <span>${meta.icon}</span>
                <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(w.title || meta.name)}</span>
              </div>
              ${editBar}
            </div>
            ${renderWidgetBody(w, dateIso, bundle, tasks)}
          </article>`;
      })
      .join('');
  }

  /* ---------- 4.5. DAY / WEEK / MONTH VIEW RENDERERS ---------- */
  function renderPeriodBar(dateIso) {
    const titleEl = document.getElementById('planner-period-title');
    const subEl = document.getElementById('planner-period-sub');
    if (!titleEl || !subEl) return;

    ['day', 'week', 'month'].forEach((m) => {
      const btn = document.getElementById(`planner-mode-${m}`);
      const panel = document.getElementById(`planner-panel-${m}`);
      if (btn) btn.classList.toggle('active', plannerMode === m);
      if (panel) panel.classList.toggle('hidden', plannerMode !== m);
    });

    const themeNames = {
      weekday: 'วันธรรมดา',
      weekend: 'เสาร์–อาทิตย์',
      auspicious: 'วันมงคล',
      inauspicious: 'วันไม่มงคล'
    };

    if (plannerMode === 'day') {
      const b = getDayBundleByIso(dateIso);
      const st = P.getDateStats(data, dateIso);
      titleEl.textContent = `📅 วัน${b.ne.wdTh} ${C.formatDDMMYYYY(dateIso)}`;
      subEl.textContent = `Day View • ${themeNames[b.dayTheme]} • งานเสร็จ ${st.done}/${st.total} (${st.pct}%) • ตาราง ${st.scheduledHours} ชม.`;
    } else if (plannerMode === 'week') {
      const weekIsos = P.getWeekDatesIso(dateIso);
      titleEl.textContent = `📆 สัปดาห์ ${C.formatDDMMYYYY(weekIsos[0])} – ${C.formatDDMMYYYY(weekIsos[6])}`;
      subEl.textContent = 'Week View • ลากการ์ดงานข้ามคอลัมน์วันเพื่อเลื่อนกำหนด หรือเพิ่มงานลงแต่ละวันได้ทันที';
    } else {
      const [y, m] = dateIso.split('-').map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      titleEl.textContent = `🗓️ ${C.MONTHS_TH[m - 1]} ${y} (${C.formatDDMMYYYY(y, m, 1)} – ${C.formatDDMMYYYY(y, m, daysInMonth)})`;
      subEl.textContent = 'Month View • คลิกวันเพื่อจัดการงานด้านขวา ลากงานไปวางข้ามวัน หรือดับเบิลคลิกเพื่อเปิด Day View';
    }
  }

  function renderWeekView(dateIso) {
    const summaryEl = document.getElementById('planner-week-summary');
    const boardEl = document.getElementById('planner-week-board');
    if (!summaryEl || !boardEl) return;

    const weekIsos = P.getWeekDatesIso(dateIso);
    const todayIso = P.toIso(new Date());
    const shortDays = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
    const themeNames = {
      weekday: 'ธรรมดา',
      weekend: 'หยุด',
      auspicious: 'มงคล',
      inauspicious: 'ระวัง'
    };

    let sumDone = 0;
    let sumTotal = 0;
    let sumHours = 0;
    let auspiciousCnt = 0;
    let cautionCnt = 0;

    const colsHtml = weekIsos
      .map((iso, idx) => {
        const b = getDayBundleByIso(iso);
        const tasks = P.getTasksForDate(data, iso).sort((a, z) => {
          if (a.done !== z.done) return a.done ? 1 : -1;
          const ha = a.startHour !== null && a.startHour !== undefined ? a.startHour : 99;
          const hz = z.startHour !== null && z.startHour !== undefined ? z.startHour : 99;
          if (ha !== hz) return ha - hz;
          return (a.priority || 'P2').localeCompare(z.priority || 'P2');
        });
        const st = P.getDateStats(data, iso);
        sumDone += st.done;
        sumTotal += st.total;
        sumHours += st.scheduledHours;
        if (b.dayTheme === 'auspicious') auspiciousCnt++;
        if (b.dayTheme === 'inauspicious') cautionCnt++;

        const isSel = iso === dateIso;
        const isToday = iso === todayIso;

        const cardsHtml = tasks.length
          ? tasks
              .map(
                (t) => `
                <div class="week-task-card ${t.done ? 'done' : ''}" draggable="true" ondragstart="PlannerUI.onKanbanDragStart(event, '${t.id}')">
                  <div style="display:flex; align-items:flex-start; gap:6px;">
                    <input type="checkbox" ${t.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${t.id}')" style="accent-color:var(--accent); margin-top:2px; flex-shrink:0;" />
                    <span style="flex:1; font-weight:700; line-height:1.3; ${t.done ? 'text-decoration:line-through; color:var(--muted);' : ''}">${esc(t.title)}</span>
                  </div>
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:4px; font-size:10.5px;">
                    <div style="display:flex; align-items:center; gap:4px;">
                      <span class="prio-pill prio-${t.priority || 'P2'}">${t.priority || 'P2'}</span>
                      ${t.startHour !== null && t.startHour !== undefined ? `<span style="color:var(--accent); font-weight:700;" class="tabular">${String(t.startHour).padStart(2, '0')}:00</span>` : ''}
                    </div>
                    <button class="edit-mini-btn" style="padding:0 5px; font-size:10px; color:var(--error);" onclick="PlannerUI.deleteTask('${t.id}')" title="ลบงาน">✕</button>
                  </div>
                </div>`
              )
              .join('')
          : '<div style="font-size:11.5px; color:var(--muted); text-align:center; padding:18px 4px; border:1px dashed var(--border); border-radius:10px;">ว่าง — ลากงานมาวางได้</div>';

        return `
          <div class="week-day-col ${isSel ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}"
               ondragover="event.preventDefault(); this.classList.add('drag-over');"
               ondragleave="this.classList.remove('drag-over');"
               ondrop="PlannerUI.onDropTaskToDate(event, '${iso}')">
            <div class="week-day-head">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:4px;">
                <button class="link-btn" style="padding:0; font-size:13.5px; color:${isToday ? 'var(--accent)' : 'var(--text)'};" onclick="PlannerUI.openDayViewOnDate('${iso}')">
                  ${shortDays[idx]} ${C.formatDDMM(iso)}${isToday ? ' • วันนี้' : ''}
                </button>
                <span class="legend-badge theme-${b.dayTheme}" style="font-size:10px; padding:1px 6px;">${themeNames[b.dayTheme]}</span>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; font-size:11px; color:var(--muted);">
                <span class="tabular">เสร็จ ${st.done}/${st.total} (${st.pct}%)</span>
                <span>${b.lunar.isWanPhra ? '🪷' : ''}${b.lunar.isChineseSpecial ? '🏮' : ''}${b.ne.isPersonalClash ? '⚠️' : ''}</span>
              </div>
              <div class="bar-track" style="height:5px; margin-top:0;"><div class="bar-fill" style="width:${st.pct}%; background:var(--accent);"></div></div>
            </div>

            <div class="week-task-list">${cardsHtml}</div>

            <div class="week-day-foot">
              <form onsubmit="event.preventDefault(); PlannerUI.quickAddTaskForDate(this, '${iso}');" style="display:flex; gap:4px;">
                <input name="title" class="field-input" type="text" placeholder="+ เพิ่มงาน..." style="font-size:11.5px; padding:4px 7px;" required />
                <button type="submit" class="btn btn-soft-red" style="padding:4px 8px; font-size:11.5px;">+</button>
              </form>
              <div style="display:flex; justify-content:space-between; gap:4px;">
                <button class="link-btn" style="font-size:11px;" onclick="PlannerUI.openDayViewOnDate('${iso}')">📅 Day View</button>
                <button class="link-btn" style="font-size:11px; color:var(--muted);" onclick="DashboardUI.openRecordModal('${iso}')">✏️ Record</button>
              </div>
            </div>
          </div>`;
      })
      .join('');

    const weekPct = sumTotal ? Math.round((sumDone / sumTotal) * 100) : 0;
    summaryEl.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">งานทั้งสัปดาห์</div>
        <div class="kpi-val tabular">${sumDone} / ${sumTotal}</div>
        <div class="kpi-sub">สำเร็จ ${weekPct}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">เวลาที่ลง Timeblock</div>
        <div class="kpi-val tabular" style="color:var(--accent);">${Number(sumHours.toFixed(1))} ชม.</div>
        <div class="kpi-sub">รวมทุกวันในสัปดาห์นี้</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">⭐ วันมงคลในสัปดาห์</div>
        <div class="kpi-val tabular" style="color:var(--ne-red);">${auspiciousCnt} วัน</div>
        <div class="kpi-sub">เหมาะวางแผนงานสำคัญ</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">🔵 วันควรระวัง / ชง</div>
        <div class="kpi-val tabular" style="color:var(--ne-blue);">${cautionCnt} วัน</div>
        <div class="kpi-sub">ลากย้ายงานไปวันอื่นได้</div>
      </div>`;

    boardEl.innerHTML = colsHtml;
  }

  function renderMonthView(dateIso) {
    const summaryEl = document.getElementById('planner-month-summary');
    const cellsEl = document.getElementById('planner-month-cells');
    const sideEl = document.getElementById('planner-month-side');
    if (!summaryEl || !cellsEl || !sideEl) return;

    const [y, m, selectedD] = dateIso.split('-').map(Number);
    const todayIso = P.toIso(new Date());
    const firstDow = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();

    let mDone = 0;
    let mTotal = 0;
    let mRecords = 0;
    let mAuspicious = 0;
    let mCaution = 0;

    const cells = [];
    for (let b = 0; b < firstDow; b++) {
      cells.push('<div class="pm-cell blank"></div>');
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const b = getDayBundleByIso(iso);
      const tasks = P.getTasksForDate(data, iso);
      const st = P.getDateStats(data, iso);
      const meta = data.dailyMeta && data.dailyMeta[iso];

      mDone += st.done;
      mTotal += st.total;
      if (meta && (meta.title || meta.notes || meta.mood || meta.shutdownDone)) mRecords++;
      if (b.dayTheme === 'auspicious') mAuspicious++;
      if (b.dayTheme === 'inauspicious') mCaution++;

      const isSel = d === selectedD;
      const isToday = iso === todayIso;
      const previewTasks = tasks.slice(0, 3);
      const extraCount = tasks.length - previewTasks.length;

      cells.push(`
        <div class="pm-cell ${isSel ? 'is-selected' : ''}"
             onclick="PlannerUI.selectMonthDay('${iso}')"
             ondblclick="PlannerUI.openDayViewOnDate('${iso}')"
             ondragover="event.preventDefault(); this.classList.add('drag-over');"
             ondragleave="this.classList.remove('drag-over');"
             ondrop="PlannerUI.onDropTaskToDate(event, '${iso}')">
          <div class="pm-cell-head">
            <div style="display:flex; align-items:center; gap:4px;">
              <span class="pm-day-num tabular ${isToday ? 'is-today' : ''}">${d}</span>
              <span class="astro-dot ${b.dayTheme}" title="${b.dayTheme}"></span>
              <span style="font-size:10px;">${b.lunar.isWanPhra ? '🪷' : ''}${b.lunar.isChineseSpecial ? '🏮' : ''}${b.ne.isPersonalClash ? '⚠️' : ''}</span>
            </div>
            ${st.total ? `<span style="font-size:10.5px; font-weight:800; color:${st.done === st.total ? 'var(--success)' : 'var(--muted)'};" class="tabular">${st.done}/${st.total}</span>` : ''}
          </div>
          ${previewTasks
            .map(
              (t) =>
                `<div class="pm-task-pill ${t.done ? 'done' : ''} ${t.priority === 'P1' ? 'p1' : t.priority === 'P2' ? 'p2' : ''}" draggable="true" ondragstart="event.stopPropagation(); PlannerUI.onKanbanDragStart(event, '${t.id}')" title="${esc(t.title)}">${esc(t.title)}</div>`
            )
            .join('')}
          ${extraCount > 0 ? `<div style="font-size:10.5px; font-weight:700; color:var(--accent);">+${extraCount} งานเพิ่มเติม</div>` : ''}
        </div>`);
    }

    const totalCells = firstDow + daysInMonth;
    const trailing = (7 - (totalCells % 7)) % 7;
    for (let t = 0; t < trailing; t++) {
      cells.push('<div class="pm-cell blank"></div>');
    }

    const mPct = mTotal ? Math.round((mDone / mTotal) * 100) : 0;
    summaryEl.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">งานทั้งเดือน (${C.MONTHS_TH[m - 1]})</div>
        <div class="kpi-val tabular">${mDone} / ${mTotal}</div>
        <div class="kpi-sub">สำเร็จ ${mPct}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">🗂️ Daily Records เดือนนี้</div>
        <div class="kpi-val tabular" style="color:var(--accent);">${mRecords} วัน</div>
        <div class="kpi-sub">บันทึกพร้อม Notes / Mood</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">⭐ วันมงคลในเดือน</div>
        <div class="kpi-val tabular" style="color:var(--ne-red);">${mAuspicious} วัน</div>
        <div class="kpi-sub">จุดสีแดงบนปฏิทิน</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">🔵 วันควรระวัง / ชง</div>
        <div class="kpi-val tabular" style="color:var(--ne-blue);">${mCaution} วัน</div>
        <div class="kpi-sub">จุดสีน้ำเงินบนปฏิทิน</div>
      </div>`;

    cellsEl.innerHTML = cells.join('');

    // Right-Side Selected Day Detail Drawer
    const selBundle = getDayBundleByIso(dateIso);
    const selTasks = P.getTasksForDate(data, dateIso);
    const selMeta = (data.dailyMeta && data.dailyMeta[dateIso]) || {};
    const themeNames = {
      weekday: 'วันธรรมดา',
      weekend: 'เสาร์–อาทิตย์',
      auspicious: 'วันมงคล',
      inauspicious: 'วันไม่มงคล'
    };

    sideEl.innerHTML = `
      <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px;">
        <div>
          <div style="font-size:15.5px; font-weight:900;">วัน${selBundle.ne.wdTh} ${C.formatDDMMYYYY(dateIso)}</div>
          <div style="font-size:12px; color:var(--muted); margin-top:2px;">${selBundle.lunar.phaseLabel} • ${selBundle.ne.officer.th.split(' ')[0]}</div>
        </div>
        <span class="legend-badge theme-${selBundle.dayTheme}">${themeNames[selBundle.dayTheme]}</span>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
        <button class="btn btn-primary" onclick="PlannerUI.openDayViewOnDate('${dateIso}')">📅 เปิด Day View →</button>
        <button class="btn" onclick="DashboardUI.openRecordModal('${dateIso}')">✏️ แก้ไข Record</button>
      </div>

      ${
        selMeta.title || selMeta.notes
          ? `<div class="info-box" style="font-size:12px;">
               ${selMeta.title ? `<div style="font-weight:800; margin-bottom:2px;">📌 ${esc(selMeta.title)}</div>` : ''}
               ${selMeta.notes ? `<div style="color:var(--muted);">${esc(selMeta.notes)}</div>` : ''}
             </div>`
          : ''
      }

      <div>
        <div style="font-size:12.5px; font-weight:800; margin-bottom:6px;">☑️ รายการงานวันนี้ (${selTasks.filter((t) => t.done).length}/${selTasks.length})</div>
        <div style="display:flex; flex-direction:column; gap:6px; max-height:280px; overflow-y:auto;">
          ${
            selTasks.length
              ? selTasks
                  .map(
                    (t) => `
                    <div class="week-task-card ${t.done ? 'done' : ''}" draggable="true" ondragstart="PlannerUI.onKanbanDragStart(event, '${t.id}')">
                      <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                        <label style="display:flex; align-items:center; gap:6px; flex:1; min-width:0; cursor:pointer;">
                          <input type="checkbox" ${t.done ? 'checked' : ''} onchange="PlannerUI.toggleTask('${t.id}')" style="accent-color:var(--accent);" />
                          <span class="prio-pill prio-${t.priority || 'P2'}">${t.priority || 'P2'}</span>
                          <span style="${t.done ? 'text-decoration:line-through; color:var(--muted);' : 'font-weight:700;'} white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(t.title)}</span>
                        </label>
                        <button class="edit-mini-btn" style="color:var(--error);" onclick="PlannerUI.deleteTask('${t.id}')">✕</button>
                      </div>
                    </div>`
                  )
                  .join('')
              : '<div style="font-size:12px; color:var(--muted); padding:10px; border:1px dashed var(--border); border-radius:10px; text-align:center;">ยังไม่มีงานในวันนี้</div>'
          }
        </div>
      </div>

      <form onsubmit="event.preventDefault(); PlannerUI.quickAddTaskForDate(this, '${dateIso}');" style="display:flex; gap:6px;">
        <input name="title" class="field-input" type="text" placeholder="+ เพิ่มงานวัน ${C.formatDDMM(dateIso)}..." style="font-size:12.5px;" required />
        <button type="submit" class="btn btn-soft-red">เพิ่ม</button>
      </form>

      <div style="font-size:11.5px; color:var(--muted); border-top:1px dashed var(--border); padding-top:8px;">
        💡 ลากการ์ดงานด้านบนไปวางบนวันอื่นในปฏิทินเพื่อเลื่อนกำหนดได้ทันที
      </div>`;
  }

  /* ---------- 5. PUBLIC API ---------- */
  const PlannerUI = {
    render() {
      syncBadges();
      const view = document.getElementById('view-planner');
      if (!view || view.classList.contains('hidden')) return;
      const dateIso = getCurrentDateIso();
      renderPeriodBar(dateIso);
      if (plannerMode === 'week') {
        renderWeekView(dateIso);
      } else if (plannerMode === 'month') {
        renderMonthView(dateIso);
      } else {
        render3DayStrip(dateIso);
        renderToolbar();
        renderBentoGrid(dateIso);
      }
    },

    getMode() {
      return plannerMode;
    },

    setMode(mode) {
      if (!['day', 'week', 'month'].includes(mode)) return;
      plannerMode = mode;
      PlannerUI.render();
    },

    selectMonthDay(iso) {
      if (global.App && global.App.onDatePick) {
        global.App.onDatePick(iso);
      }
    },

    openDayViewOnDate(iso) {
      if (global.App) {
        global.App.onDatePick(iso);
        global.App.switchPlannerMode('day');
      }
    },

    quickAddTaskForDate(form, targetIso) {
      const title = (form.elements.title && form.elements.title.value || '').trim();
      if (!title || !targetIso) return;
      data.tasks.push({
        id: P.uid('t'),
        title,
        dateIso: targetIso,
        done: false,
        kanbanCol: 'today',
        priority: 'P2',
        tag: 'งาน',
        quadrant: 'schedule',
        isTop3: false,
        startHour: null,
        durationMin: 60,
        recurring: 'none',
        recurringRuleId: null,
        subtasks: []
      });
      P.saveData(data);
      form.reset();
      PlannerUI.render();
    },

    onDropTaskToDate(e, targetIso) {
      e.preventDefault();
      if (e.currentTarget) e.currentTarget.classList.remove('drag-over');
      const id = dragTaskId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
      dragTaskId = null;
      if (!id || !targetIso) return;
      const t = data.tasks.find((x) => x.id === id);
      if (!t || t.dateIso === targetIso) return;
      t.dateIso = targetIso;
      P.saveData(data);
      PlannerUI.render();
      notify('📅 ย้ายวันงานเรียบร้อย', t.title, `เลื่อนไปวันที่ ${C.formatDDMMYYYY(targetIso)} แล้ว`, 'tone-good');
    },

    syncBadges,

    getData() {
      return data;
    },

    reloadUser() {
      data = P.loadData();
      tplState = P.loadTemplateState();
      editMode = false;
      taskFilter = 'all';
      clearInterval(pomo.intervalId);
      pomo.running = false;
      pomo.secondsLeft = 25 * 60;
      syncBadges();
    },

    // Template Studio Controls
    selectTemplate(tplId) {
      tplState.activeTemplateId = tplId;
      editMode = tplId === 'tpl_blank';
      P.saveTemplateState(tplState);
      PlannerUI.render();
    },

    toggleEditMode() {
      const tpl = getActiveTemplate();
      if (tpl.layoutType && tpl.layoutType !== 'bento') {
        tplState.activeTemplateId = 'tpl_blank';
        editMode = true;
        P.saveTemplateState(tplState);
        PlannerUI.render();
        notify('✨ เข้าสู่ Custom Bento Builder', 'สลับเป็นหน้าแก้ไข Layout ให้แล้ว', 'เลือกหยิบ Widget จากคลังมาวางและปรับขนาดได้อิสระ', 'tone-good');
        return;
      }
      editMode = !editMode;
      PlannerUI.render();
    },

    onKanbanDragStart(e, taskId) {
      dragTaskId = taskId;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', taskId);
    },

    onKanbanDrop(e, targetCol) {
      e.preventDefault();
      e.currentTarget.classList.remove('drag-over');
      const id = dragTaskId || e.dataTransfer.getData('text/plain');
      dragTaskId = null;
      if (id) PlannerUI.moveTaskKanban(id, targetCol);
    },

    moveTaskKanban(taskId, targetCol) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t) return;
      t.kanbanCol = targetCol;
      t.done = targetCol === 'done';
      P.saveData(data);
      PlannerUI.render();
    },

    addWidget(type) {
      const cat = P.WIDGET_CATALOG.find((c) => c.type === type);
      if (!cat) return;
      const tpl = getActiveTemplate();
      tpl.widgets.push({
        id: P.uid('w'),
        type: cat.type,
        span: cat.defaultSpan,
        title: cat.name
      });
      P.saveTemplateState(tplState);
      PlannerUI.render();
      notify('🧩 เพิ่ม Widget แล้ว', `${cat.icon} ${cat.name}`, 'สามารถลากสลับตำแหน่งหรือปรับความกว้างได้ทันที', 'tone-good');
    },

    removeWidget(widgetId) {
      const tpl = getActiveTemplate();
      tpl.widgets = tpl.widgets.filter((w) => w.id !== widgetId);
      P.saveTemplateState(tplState);
      PlannerUI.render();
    },

    resizeWidget(widgetId, newSpan) {
      const tpl = getActiveTemplate();
      const w = tpl.widgets.find((x) => x.id === widgetId);
      if (w) {
        w.span = newSpan;
        P.saveTemplateState(tplState);
        PlannerUI.render();
      }
    },

    moveWidget(widgetId, delta) {
      const tpl = getActiveTemplate();
      const idx = tpl.widgets.findIndex((x) => x.id === widgetId);
      const next = idx + delta;
      if (idx < 0 || next < 0 || next >= tpl.widgets.length) return;
      const [item] = tpl.widgets.splice(idx, 1);
      tpl.widgets.splice(next, 0, item);
      P.saveTemplateState(tplState);
      PlannerUI.render();
    },

    renameWidget(widgetId) {
      const tpl = getActiveTemplate();
      const w = tpl.widgets.find((x) => x.id === widgetId);
      if (!w) return;
      const nextName = prompt('ตั้งชื่อหัวการ์ด Widget ใหม่:', w.title || '');
      if (nextName && nextName.trim()) {
        w.title = nextName.trim();
        P.saveTemplateState(tplState);
        PlannerUI.render();
      }
    },

    onDragStart(e, widgetId) {
      dragWidgetId = widgetId;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', widgetId);
    },

    onDragOver(e) {
      e.preventDefault();
      e.currentTarget.classList.add('drag-over');
    },

    onDragLeave(e) {
      e.currentTarget.classList.remove('drag-over');
    },

    onDrop(e, targetId) {
      e.preventDefault();
      e.currentTarget.classList.remove('drag-over');
      if (!dragWidgetId || dragWidgetId === targetId) return;
      const tpl = getActiveTemplate();
      const fromIdx = tpl.widgets.findIndex((w) => w.id === dragWidgetId);
      const toIdx = tpl.widgets.findIndex((w) => w.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return;
      const [moved] = tpl.widgets.splice(fromIdx, 1);
      tpl.widgets.splice(toIdx, 0, moved);
      dragWidgetId = null;
      P.saveTemplateState(tplState);
      PlannerUI.render();
    },

    openSaveTemplateModal() {
      document.getElementById('input-tpl-name').value = '';
      document.getElementById('input-tpl-desc').value = '';
      document.getElementById('save-template-modal').classList.remove('hidden');
    },

    closeSaveTemplateModal() {
      document.getElementById('save-template-modal').classList.add('hidden');
    },

    confirmSaveTemplate() {
      const name = (document.getElementById('input-tpl-name').value || '').trim();
      if (!name) {
        notify('⚠️ กรุณาตั้งชื่อ Template', 'ยังไม่ได้ใส่ชื่อ', 'ใส่ชื่อ เช่น "วันทำงานหนัก" แล้วกดบันทึกอีกครั้ง', 'tone-blue');
        return;
      }
      const icon = document.getElementById('input-tpl-icon').value || '⭐';
      const desc = (document.getElementById('input-tpl-desc').value || '').trim() || 'Template ที่สร้างเอง';
      const cur = getActiveTemplate();
      const newTpl = {
        id: P.uid('tpl'),
        name,
        icon,
        desc,
        builtIn: false,
        widgets: JSON.parse(JSON.stringify(cur.widgets))
      };
      tplState.templates.push(newTpl);
      tplState.activeTemplateId = newTpl.id;
      P.saveTemplateState(tplState);
      PlannerUI.closeSaveTemplateModal();
      PlannerUI.render();
      notify('💾 บันทึก Template สำเร็จ', `${icon} ${name}`, 'สามารถสลับใช้งานได้จากช่องเลือก Template ด้านบนทุกเมื่อ', 'tone-good');
    },

    deleteActiveTemplate() {
      const cur = getActiveTemplate();
      if (cur.builtIn) return;
      tplState.templates = tplState.templates.filter((t) => t.id !== cur.id);
      tplState.activeTemplateId = tplState.templates[0].id;
      P.saveTemplateState(tplState);
      PlannerUI.render();
      notify('🗑️ ลบ Template แล้ว', cur.name, 'สลับกลับไปใช้ Template หลักเรียบร้อย', 'tone-blue');
    },

    resetActiveTemplate() {
      const cur = getActiveTemplate();
      const starter = P.STARTER_TEMPLATES.find((s) => s.id === cur.id);
      if (starter) {
        cur.widgets = JSON.parse(JSON.stringify(starter.widgets));
        P.saveTemplateState(tplState);
        PlannerUI.render();
        notify('↺ คืนค่าเริ่มต้นแล้ว', cur.name, 'รีเซ็ตการจัดวาง Widget กลับเป็นค่าเริ่มต้นเรียบร้อย', 'tone-good');
      }
    },

    exportTemplateJSON() {
      const cur = getActiveTemplate();
      const payload = JSON.stringify(
        { format: 'nam-eiang-planner-template-v1', template: cur },
        null,
        2
      );
      P.downloadTextFile(`template-${cur.id}.json`, payload, 'application/json;charset=utf-8');
      notify('📤 Export Template สำเร็จ', `${cur.icon} ${cur.name}`, 'สามารถส่งไฟล์ JSON เพื่อแชร์หรือสำรอง Layout ได้เลย', 'tone-good');
    },

    importTemplateJSON(fileInput) {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          const tpl = parsed.template || parsed;
          if (!tpl || !Array.isArray(tpl.widgets)) throw new Error('invalid');
          const imported = {
            id: P.uid('tpl'),
            name: (tpl.name || 'Imported Template') + ' (Import)',
            icon: tpl.icon || '📥',
            desc: tpl.desc || 'นำเข้าจากไฟล์ JSON',
            builtIn: false,
            widgets: tpl.widgets.map((w) => ({
              id: P.uid('w'),
              type: w.type,
              span: [4, 6, 8, 12].includes(w.span) ? w.span : 6,
              title: w.title || ''
            }))
          };
          tplState.templates.push(imported);
          tplState.activeTemplateId = imported.id;
          P.saveTemplateState(tplState);
          PlannerUI.render();
          notify('📥 นำเข้า Template สำเร็จ', imported.name, `โหลด ${imported.widgets.length} Widgets เข้าสู่ Bento Grid แล้ว`, 'tone-good');
        } catch (_) {
          notify('⚠️ ไฟล์ Template ไม่ถูกต้อง', 'ไม่สามารถอ่าน JSON ได้', 'กรุณาใช้ไฟล์ที่ Export จากแอพนี้', 'tone-blue');
        }
        fileInput.value = '';
      };
      reader.readAsText(file);
    },

    // Task Actions (Single Source of Truth)
    quickAddTask(form, overrides) {
      const title = (form.elements.title && form.elements.title.value || '').trim();
      if (!title) return;
      const dateIso = getCurrentDateIso();
      const priority = (overrides && overrides.priority) || (form.elements.priority && form.elements.priority.value) || 'P2';
      const tag = (form.elements.tag && form.elements.tag.value) || 'งาน';
      const recurring = (form.elements.recurring && form.elements.recurring.value) || 'none';
      const quadrant = (overrides && overrides.quadrant) || (priority === 'P1' ? 'do' : 'schedule');
      const isTop3 = Boolean(overrides && overrides.isTop3);

      let recurringRuleId = null;
      if (recurring !== 'none') {
        recurringRuleId = P.uid('rec');
        data.recurringRules.push({
          id: recurringRuleId,
          title,
          priority,
          tag,
          quadrant,
          startHour: null,
          durationMin: 60,
          freq: recurring,
          weekday: P.parseIso(dateIso).getDay(),
          createdIso: dateIso
        });
      }

      data.tasks.push({
        id: P.uid('t'),
        title,
        dateIso,
        done: Boolean(overrides && overrides.done),
        kanbanCol: (overrides && overrides.kanbanCol) || (isTop3 ? 'doing' : 'today'),
        priority,
        tag,
        quadrant,
        isTop3,
        startHour: null,
        durationMin: 60,
        recurring,
        recurringRuleId,
        subtasks: []
      });
      P.saveData(data);
      form.reset();
      PlannerUI.render();
    },

    toggleTask(taskId) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t) return;
      t.done = !t.done;
      t.kanbanCol = t.done ? 'done' : (t.isTop3 ? 'doing' : 'today');
      P.saveData(data);
      PlannerUI.render();
    },

    deleteTask(taskId) {
      data.tasks = data.tasks.filter((x) => x.id !== taskId);
      P.saveData(data);
      PlannerUI.render();
    },

    toggleTop3(taskId) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t) return;
      if (!t.isTop3) {
        const curCount = data.tasks.filter((x) => x.dateIso === t.dateIso && x.isTop3).length;
        if (curCount >= 3) {
          notify('🎯 Top 3 เต็มแล้ว', 'เลือกได้สูงสุด 3 งานหลักต่อวัน', 'กด ✕ ที่งานเดิมในกล่อง Top 3 ก่อนปักหมุดงานใหม่ครับ', 'tone-blue');
          return;
        }
      }
      t.isTop3 = !t.isTop3;
      P.saveData(data);
      PlannerUI.render();
    },

    setTaskFilter(f) {
      taskFilter = f;
      PlannerUI.render();
    },

    setTaskQuadrant(taskId, q) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t) return;
      t.quadrant = q;
      P.saveData(data);
      PlannerUI.render();
    },

    assignTaskHour(taskId, hrVal) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t) return;
      t.startHour = hrVal === '' || hrVal === null ? null : Number(hrVal);
      P.saveData(data);
      PlannerUI.render();
    },

    setTaskDuration(taskId, mins) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t) return;
      t.durationMin = Number(mins) || 60;
      P.saveData(data);
      PlannerUI.render();
    },

    promptSubtask(taskId) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t) return;
      const text = prompt(`เพิ่มงานย่อยสำหรับ "${t.title}":`);
      if (text && text.trim()) {
        t.subtasks = t.subtasks || [];
        t.subtasks.push({ id: P.uid('st'), text: text.trim(), done: false });
        P.saveData(data);
        PlannerUI.render();
      }
    },

    toggleSubtask(taskId, subId) {
      const t = data.tasks.find((x) => x.id === taskId);
      if (!t || !t.subtasks) return;
      const st = t.subtasks.find((s) => s.id === subId);
      if (st) {
        st.done = !st.done;
        P.saveData(data);
        PlannerUI.render();
      }
    },

    carryOverFromYesterday() {
      const dateIso = getCurrentDateIso();
      const yestIso = P.addDaysIso(dateIso, -1);
      const moved = P.carryOverUnfinished(data, yestIso, dateIso);
      PlannerUI.render();
      if (moved > 0) {
        notify('↩ ดึงงานค้างสำเร็จ', `ย้าย ${moved} งานจากเมื่อวานเข้าวันนี้แล้ว`, 'สามารถจัดลงช่วงยามมงคลใน Timeblock ได้เลยครับ', 'tone-good');
      }
    },

    // Pomodoro Controls
    setPomoMode(mode, mins) {
      pomo.mode = mode;
      pomo.running = false;
      clearInterval(pomo.intervalId);
      pomo.secondsLeft = mins * 60;
      PlannerUI.render();
    },

    setPomoTask(taskId) {
      pomo.focusTaskId = taskId;
    },

    togglePomo() {
      if (pomo.running) {
        pomo.running = false;
        clearInterval(pomo.intervalId);
        PlannerUI.render();
        return;
      }
      pomo.running = true;
      pomo.intervalId = setInterval(() => {
        pomo.secondsLeft--;
        const el = document.getElementById('pomo-clock-text');
        if (el) {
          const m = Math.floor(Math.max(0, pomo.secondsLeft) / 60);
          const s = Math.max(0, pomo.secondsLeft) % 60;
          el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }
        if (pomo.secondsLeft <= 0) {
          clearInterval(pomo.intervalId);
          pomo.running = false;
          if (pomo.mode !== 'break5') {
            const meta = P.getDailyMeta(data, getCurrentDateIso());
            meta.pomodoroCount = (meta.pomodoroCount || 0) + 1;
            P.saveData(data);
          }
          pomo.secondsLeft = pomo.mode === 'focus50' ? 50 * 60 : pomo.mode === 'break5' ? 5 * 60 : 25 * 60;
          NE.Alerts.fireBrowserNotification('🍅 จบรอบ Pomodoro แล้ว!', 'พักสายตาสักครู่ก่อนเริ่มรอบถัดไป');
          notify('🍅 จบรอบ Pomodoro!', 'บันทึกสถิติโฟกัสวันนี้แล้ว', 'พักสายตา 5 นาทีหรือเริ่มรอบถัดไปได้เลยครับ', 'tone-good');
          PlannerUI.render();
        }
      }, 1000);
      PlannerUI.render();
    },

    resetPomo() {
      pomo.running = false;
      clearInterval(pomo.intervalId);
      pomo.secondsLeft = pomo.mode === 'focus50' ? 50 * 60 : pomo.mode === 'break5' ? 5 * 60 : 25 * 60;
      PlannerUI.render();
    },

    // Habits, Wellness, Notes, Countdowns
    toggleHabit(habitId) {
      const iso = getCurrentDateIso();
      if (!data.habitLogs[iso]) data.habitLogs[iso] = {};
      data.habitLogs[iso][habitId] = !data.habitLogs[iso][habitId];
      P.saveData(data);
      PlannerUI.render();
    },

    addHabit(form) {
      const name = (form.elements.name.value || '').trim();
      if (!name) return;
      const target = Number(form.elements.target.value) || 5;
      data.habits.push({ id: P.uid('h'), name, icon: '✨', targetPerWeek: target });
      P.saveData(data);
      form.reset();
      PlannerUI.render();
    },

    deleteHabit(habitId) {
      data.habits = data.habits.filter((h) => h.id !== habitId);
      P.saveData(data);
      PlannerUI.render();
    },

    setWater(val) {
      const meta = P.getDailyMeta(data, getCurrentDateIso());
      meta.water = val;
      P.saveData(data);
      PlannerUI.render();
    },

    setMood(moodKey) {
      const meta = P.getDailyMeta(data, getCurrentDateIso());
      meta.mood = moodKey;
      P.saveData(data);
      PlannerUI.render();
    },

    setEnergy(val) {
      const meta = P.getDailyMeta(data, getCurrentDateIso());
      meta.energy = Number(val) || 3;
      P.saveData(data);
      PlannerUI.render();
    },

    updateNoteField(field, value) {
      const meta = P.getDailyMeta(data, getCurrentDateIso());
      meta[field] = value;
      P.saveData(data);
    },

    toggleShutdown(checked) {
      const meta = P.getDailyMeta(data, getCurrentDateIso());
      meta.shutdownDone = checked;
      P.saveData(data);
      if (checked) {
        notify('🌙 ปิดวันเรียบร้อย!', 'เยี่ยมมากสำหรับความตั้งใจวันนี้', 'พักผ่อนให้เต็มที่และเจอกันใหม่พรุ่งนี้ครับ', 'tone-good');
      }
    },

    addCountdown(form) {
      const title = (form.elements.title.value || '').trim();
      const targetDateIso = C.parseDateToIso(form.elements.targetDateIso.value);
      if (!title || !targetDateIso) {
        notify('⚠️ รูปแบบวันที่ไม่ถูกต้อง', 'กรุณากรอกวันที่แบบ DD/MM/YYYY', 'เช่น 31/12/2026', 'tone-blue');
        return;
      }
      data.countdowns.push({ id: P.uid('cd'), title, icon: '🎯', targetDateIso });
      P.saveData(data);
      form.reset();
      PlannerUI.render();
    },

    deleteCountdown(cdId) {
      data.countdowns = data.countdowns.filter((c) => c.id !== cdId);
      P.saveData(data);
      PlannerUI.render();
    },

    // Export Timeblock to .ics
    exportTimeblockICS() {
      const dateIso = getCurrentDateIso();
      const tasks = P.getTasksForDate(data, dateIso);
      const scheduled = tasks.filter((t) => t.startHour !== null && t.startHour !== undefined);
      if (!scheduled.length) {
        notify('📅 ยังไม่มีงานในตาราง Timeblock', 'กรุณาลงเวลางานอย่างน้อย 1 รายการ', 'เลือกงานลงช่วงเวลาใน Widget Timeblock ก่อนส่งออก .ics ครับ', 'tone-blue');
        return;
      }
      const ics = P.buildTimeblockICS(dateIso, tasks);
      NE.Alerts.downloadICS(`nam-eiang-timeblock-${dateIso}.ics`, ics);
      notify('📅 ส่งออก Timeblock สำเร็จ', `ดาวน์โหลด ${scheduled.length} ช่วงเวลาของวันที่ ${C.formatDDMMYYYY(dateIso)}`, 'เปิดไฟล์เพื่อเพิ่มเข้า Apple/Google Calendar พร้อมเตือนก่อนเริ่ม 10 นาที', 'tone-good');
    },

    // Weekly Review Modal
    openWeeklyReview() {
      const dateIso = getCurrentDateIso();
      const weekIsos = P.getWeekDatesIso(dateIso);
      const shortDays = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
      let sumDone = 0;
      let sumTotal = 0;
      let sumPomo = 0;
      let auspiciousCount = 0;
      let clashCount = 0;

      const colsHtml = weekIsos
        .map((iso, idx) => {
          const st = P.getDateStats(data, iso);
          const b = getDayBundleByIso(iso);
          const meta = P.getDailyMeta(data, iso);
          sumDone += st.done;
          sumTotal += st.total;
          sumPomo += meta.pomodoroCount || 0;
          if (b.dayTheme === 'auspicious') auspiciousCount++;
          if (b.dayTheme === 'inauspicious') clashCount++;

          return `
            <div class="weekly-bar-col">
              <span class="legend-badge theme-${b.dayTheme}" style="padding:1px 5px; font-size:10.5px;">${shortDays[idx]} ${C.formatDDMM(iso)}</span>
              <div class="weekly-bar-track">
                <div class="weekly-bar-fill" style="height:${st.pct}%;"></div>
              </div>
              <strong class="tabular">${st.done}/${st.total}</strong>
            </div>`;
        })
        .join('');

      const habitRows = data.habits
        .map((h) => {
          const wk = P.getHabitWeeklyCount(data, h.id, dateIso);
          const hit = wk.count >= h.targetPerWeek;
          return `<div class="channel-row"><span>${esc(h.icon)} ${esc(h.name)}</span><strong style="color:${hit ? 'var(--success)' : 'var(--text)'};">${wk.count}/${h.targetPerWeek} วัน ${hit ? '✓' : ''}</strong></div>`;
        })
        .join('');

      document.getElementById('weekly-review-range').textContent = `สัปดาห์ ${C.formatDDMMYYYY(weekIsos[0])} ถึง ${C.formatDDMMYYYY(weekIsos[6])}`;
      document.getElementById('weekly-review-body').innerHTML = `
        <div class="meters-grid" style="margin-bottom:0;">
          <div class="meter-box"><div>งานสำเร็จสัปดาห์นี้</div><div class="meter-val tone-good tabular">${sumDone}/${sumTotal} (${sumTotal ? Math.round((sumDone / sumTotal) * 100) : 0}%)</div></div>
          <div class="meter-box"><div>รอบ Pomodoro รวม</div><div class="meter-val tone-blue tabular">${sumPomo} รอบ 🍅</div></div>
          <div class="meter-box"><div>วันมงคลในสัปดาห์</div><div class="meter-val" style="color:var(--ne-red);">${auspiciousCount} วัน</div></div>
          <div class="meter-box"><div>วันไม่มงคล/ควรระวัง</div><div class="meter-val" style="color:var(--ne-blue);">${clashCount} วัน</div></div>
        </div>
        <div>
          <strong style="font-size:13px; display:block; margin-bottom:8px;">กราฟความสำเร็จรายวัน (เทียบธีมสีวันน่ำเอี๊ยง)</strong>
          <div class="weekly-bars">${colsHtml}</div>
        </div>
        <div>
          <strong style="font-size:13px; display:block; margin-bottom:6px;">สรุป Habit รายสัปดาห์</strong>
          <div style="display:flex; flex-direction:column; gap:6px;">${habitRows || '<div style="color:var(--muted);">ยังไม่มีรายการ Habit</div>'}</div>
        </div>`;
      document.getElementById('weekly-review-modal').classList.remove('hidden');
    },

    closeWeeklyReview() {
      document.getElementById('weekly-review-modal').classList.add('hidden');
    }
  };

  global.PlannerUI = PlannerUI;
})(window);
