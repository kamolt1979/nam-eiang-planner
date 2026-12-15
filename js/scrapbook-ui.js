/**
 * scrapbook-ui.js
 * Dedicated Scrapbook (Idea Vault) Engine & UI — Separated from To-Do List
 * Features:
 *  - Notebook Collections (Create / Switch / Delete)
 *  - 5 Tactile Card Types (Sticky Note, Moodboard w/ Image Upload or URL, Quote, Link Clip, Brainstorm)
 *  - 6 GoodNotes Pastel Paper Colors + Decorative Washi Tape
 *  - Dual Views: Masonry Board + Draggable Freeform Pinboard Canvas (saves x/y to Supabase)
 *  - Full CRUD (Quick Capture + Edit Modal + Pin + Delete) + Search & Tag Filters
 *  - 1-Click "Promote Idea → Today's Planner" bridge (keeps original in Scrapbook)
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});
  const C = NE.Core;
  const P = NE.Planner;
  const SCRAP_KEY = 'planora_scrapbook_v1';

  const CARD_TYPES = [
    { id: 'note', icon: '🗒️', label: 'Sticky Note' },
    { id: 'mood', icon: '🖼️', label: 'Moodboard' },
    { id: 'quote', icon: '💬', label: 'Quote' },
    { id: 'link', icon: '🔗', label: 'Link Clip' },
    { id: 'spark', icon: '🧠', label: 'Brainstorm' }
  ];

  const PAPERS = [
    { id: 'white', label: 'ขาว', hex: '#ffffff', tape: '#93c5fd' },
    { id: 'butter', label: 'เหลืองครีม', hex: '#fef3c7', tape: '#f59e0b' },
    { id: 'blush', label: 'ชมพูอ่อน', hex: '#ffe4e6', tape: '#fb7185' },
    { id: 'mint', label: 'เขียวมิ้นต์', hex: '#d1fae5', tape: '#34d399' },
    { id: 'sky', label: 'ฟ้าอ่อน', hex: '#dbeafe', tape: '#60a5fa' },
    { id: 'lavender', label: 'ม่วงลาเวนเดอร์', hex: '#ede9fe', tape: '#a78bfa' }
  ];

  const MOOD_GRADIENTS = [
    { grad: 'linear-gradient(135deg, #f472b6 0%, #fb923c 55%, #facc15 100%)', pal: ['#FDF6EC', '#F472B6', '#FB923C', '#1E293B'] },
    { grad: 'linear-gradient(135deg, #059669 0%, #0ea5e9 100%)', pal: ['#065F46', '#10B981', '#38BDF8', '#ECFDF5'] },
    { grad: 'linear-gradient(135deg, #6366f1 0%, #a855f7 60%, #ec4899 100%)', pal: ['#4F46E5', '#8B5CF6', '#EC4899', '#F5F3FF'] },
    { grad: 'linear-gradient(135deg, #1e293b 0%, #2563eb 100%)', pal: ['#0F172A', '#1E293B', '#2563EB', '#DBEAFE'] }
  ];

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function scopedKey() {
    if (NE.Auth && NE.Auth.getUserStorageKey) {
      return NE.Auth.getUserStorageKey(SCRAP_KEY);
    }
    return SCRAP_KEY;
  }

  function todayDMY() {
    return C && C.formatDDMMYYYY ? C.formatDDMMYYYY(new Date()) : '';
  }

  function createSeedScrapbook() {
    const today = todayDMY() || '15/12/2026';
    return {
      notebooks: [
        { id: 'nb_proj', name: 'โปรเจกต์ & ไอเดียแอพ', color: '#2563eb' },
        { id: 'nb_mood', name: 'ดีไซน์ & Moodboard', color: '#ec4899' },
        { id: 'nb_read', name: 'หนังสือ & คำคม', color: '#f59e0b' },
        { id: 'nb_life', name: 'ทริป & ไลฟ์สไตล์', color: '#10b981' }
      ],
      items: [
        {
          id: 'sb_seed_1',
          notebookId: 'nb_proj',
          type: 'spark',
          paper: 'butter',
          pinned: true,
          title: 'ไอเดียโหมด Focus Ambient ใน Planora',
          body: '• เพิ่มเสียงฝนตก / คาเฟ่เบา ๆ คู่กับ Pomodoro\n• มีปุ่ม Zen Mode ซ่อนเมนูให้เหลือแค่ Top 1 Task\n• เก็บไว้ใน Scrapbook ก่อน ค่อยทำตอนว่าง',
          url: '',
          imageData: '',
          gradient: '',
          palette: [],
          tags: ['#Planora', '#FeatureIdea'],
          x: 28,
          y: 66,
          rot: -1.2,
          date: today
        },
        {
          id: 'sb_seed_2',
          notebookId: 'nb_mood',
          type: 'mood',
          paper: 'blush',
          pinned: true,
          title: 'โทนสี Stationery ญี่ปุ่นสำหรับธีมใหม่',
          body: 'อบอุ่น สบายตา แต่ยังคงความมินิมอลอ่านง่ายเวลาจดไอเดียตอนกลางคืน',
          url: '',
          imageData: '',
          gradient: MOOD_GRADIENTS[0].grad,
          palette: MOOD_GRADIENTS[0].pal,
          tags: ['#UI', '#ColorPalette'],
          x: 310,
          y: 62,
          rot: 1.1,
          date: today
        },
        {
          id: 'sb_seed_3',
          notebookId: 'nb_read',
          type: 'quote',
          paper: 'lavender',
          pinned: false,
          title: 'Atomic Habits — James Clear',
          body: '“You do not rise to the level of your goals. You fall to the level of your systems.”\n\n💭 ระบบ Planner ที่ใช้งานง่ายทุกวัน สำคัญกว่าเป้าหมายใหญ่ที่ไม่ได้ลงมือทำ',
          url: '',
          imageData: '',
          gradient: '',
          palette: [],
          tags: ['#Quote', '#Book'],
          x: 595,
          y: 74,
          rot: -0.9,
          date: today
        },
        {
          id: 'sb_seed_4',
          notebookId: 'nb_life',
          type: 'mood',
          paper: 'mint',
          pinned: false,
          title: 'ลิสต์ทริปเชียงใหม่หน้าหนาว (ยังไม่กำหนดวัน)',
          body: 'แม่กำปอง • คาเฟ่ดอยสะเก็ด • เดินถนนคนเดินวัวลาย • แวะวัดพระธาตุดอยคำ',
          url: '',
          imageData: '',
          gradient: MOOD_GRADIENTS[1].grad,
          palette: MOOD_GRADIENTS[1].pal,
          tags: ['#Travel', '#Life'],
          x: 160,
          y: 340,
          rot: 1.0,
          date: today
        }
      ]
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(scopedKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.notebooks) && Array.isArray(parsed.items)) {
          return parsed;
        }
      }
    } catch (_) {
      // ignore storage issues
    }
    return createSeedScrapbook();
  }

  function saveData(sbData) {
    try {
      localStorage.setItem(scopedKey(), JSON.stringify(sbData));
    } catch (_) {
      // ignore
    }
    if (NE.Cloud && NE.Cloud.isEnabled() && NE.Cloud.sync.schedulePushScrapbook) {
      NE.Cloud.sync.schedulePushScrapbook(sbData);
    }
  }

  NE.Scrapbook = {
    CARD_TYPES,
    PAPERS,
    loadData,
    saveData
  };

  /* ========================================================= */
  /* SCRAPBOOK UI CONTROLLER                                   */
  /* ========================================================= */
  let sbData = loadData();
  let activeNotebook = 'all';
  let activeTag = 'all'; // 'all' | 'pinned' | '#tag'
  let boardMode = 'masonry'; // 'masonry' | 'pinboard'
  let searchQuery = '';
  let captureType = 'note';
  let capturePaper = 'butter';
  let captureImageData = '';
  let editingItemId = '';
  let dragScrapId = null;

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

  function syncBadges() {
    const el = document.getElementById('sidebar-scrapbook-badge');
    if (el) el.textContent = String((sbData.items || []).length);
  }

  function parseTags(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return ['#Idea'];
    return Array.from(
      new Set(
        clean
          .split(/[\s,]+/)
          .filter(Boolean)
          .map((t) => (t.startsWith('#') ? t : '#' + t))
      )
    );
  }

  function compressImageFile(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => callback('');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function renderControls() {
    syncBadges();

    // 1. Notebook Shelf Tabs
    const tabsEl = document.getElementById('sb-notebook-tabs');
    if (tabsEl) {
      const allBtn = `
        <button type="button" class="nb-chip ${activeNotebook === 'all' ? 'active' : ''}" onclick="ScrapbookUI.selectNotebook('all')">
          <span>✨ ทั้งหมด</span>
          <span class="tabular" style="opacity:0.78; font-size:11px;">${sbData.items.length}</span>
        </button>`;
      const nbBtns = sbData.notebooks
        .map((nb) => {
          const cnt = sbData.items.filter((i) => i.notebookId === nb.id).length;
          return `
            <button type="button" class="nb-chip ${activeNotebook === nb.id ? 'active' : ''}" onclick="ScrapbookUI.selectNotebook('${nb.id}')">
              <span class="nb-dot" style="background:${esc(nb.color)};"></span>
              <span>${esc(nb.name)}</span>
              <span class="tabular" style="opacity:0.78; font-size:11px;">${cnt}</span>
            </button>`;
        })
        .join('');
      tabsEl.innerHTML = allBtn + nbBtns;
    }

    // Show delete notebook button only when viewing a specific notebook and >1 notebook exists
    const delNbBtn = document.getElementById('sb-btn-del-notebook');
    if (delNbBtn) {
      delNbBtn.classList.toggle('hidden', activeNotebook === 'all' || sbData.notebooks.length <= 1);
    }

    // 2. Capture Notebook Dropdown
    const nbSel = document.getElementById('sb-cap-notebook');
    if (nbSel) {
      const targetVal = activeNotebook !== 'all' ? activeNotebook : nbSel.value || (sbData.notebooks[0] && sbData.notebooks[0].id);
      nbSel.innerHTML = sbData.notebooks
        .map((n) => `<option value="${n.id}" ${n.id === targetVal ? 'selected' : ''}>สมุด: ${esc(n.name)}</option>`)
        .join('');
    }

    // 3. Capture Card Types
    const typeRow = document.getElementById('sb-capture-types');
    if (typeRow) {
      typeRow.innerHTML = CARD_TYPES.map(
        (t) =>
          `<button type="button" class="sb-type-pill ${captureType === t.id ? 'active' : ''}" onclick="ScrapbookUI.setCaptureType('${t.id}')">${t.icon} ${t.label}</button>`
      ).join('');
    }

    // Show contextual extra input (URL for Link, Image Upload/URL for Moodboard)
    const linkRow = document.getElementById('sb-cap-link-row');
    const moodRow = document.getElementById('sb-cap-mood-row');
    if (linkRow) linkRow.classList.toggle('hidden', captureType !== 'link');
    if (moodRow) moodRow.classList.toggle('hidden', captureType !== 'mood');

    const imgPrev = document.getElementById('sb-cap-img-preview');
    if (imgPrev) {
      if (captureImageData) {
        imgPrev.innerHTML = `<img src="${esc(captureImageData)}" alt="Preview" style="height:44px; border-radius:8px; border:1px solid var(--border);" /><button type="button" class="edit-mini-btn" onclick="ScrapbookUI.clearCaptureImage()">✕ ลบรูป</button>`;
      } else {
        imgPrev.innerHTML = '';
      }
    }

    // 4. Paper Swatches
    const swEl = document.getElementById('sb-cap-swatches');
    if (swEl) {
      swEl.innerHTML = PAPERS.map(
        (p) =>
          `<button type="button" class="sb-paper-swatch ${capturePaper === p.id ? 'active' : ''}" style="background:${p.hex};" onclick="ScrapbookUI.setCapturePaper('${p.id}')" title="สีกระดาษ: ${p.label}"></button>`
      ).join('');
    }

    // 5. Tag Filter Chips
    const tagRow = document.getElementById('sb-tag-filters');
    if (tagRow) {
      const allTags = Array.from(new Set(sbData.items.flatMap((i) => i.tags || [])));
      tagRow.innerHTML =
        `<button type="button" class="chip ${activeTag === 'all' ? 'active' : ''}" onclick="ScrapbookUI.setTagFilter('all')">ทุกแท็ก</button>` +
        `<button type="button" class="chip ${activeTag === 'pinned' ? 'active' : ''}" onclick="ScrapbookUI.setTagFilter('pinned')">📌 ปักหมุด</button>` +
        allTags
          .map(
            (tg) =>
              `<button type="button" class="chip ${activeTag === tg ? 'active' : ''}" onclick="ScrapbookUI.setTagFilter('${esc(tg)}')">${esc(tg)}</button>`
          )
          .join('');
    }

    // 6. Mode Switch Buttons
    const mBtn = document.getElementById('sb-mode-masonry');
    const pBtn = document.getElementById('sb-mode-pinboard');
    if (mBtn) mBtn.classList.toggle('active', boardMode === 'masonry');
    if (pBtn) pBtn.classList.toggle('active', boardMode === 'pinboard');
  }

  function buildCardHtml(item, isPinboard) {
    const typeObj = CARD_TYPES.find((t) => t.id === item.type) || CARD_TYPES[0];
    const paperObj = PAPERS.find((p) => p.id === item.paper) || PAPERS[0];
    const nb = sbData.notebooks.find((n) => n.id === item.notebookId);

    let inner = '';
    if (item.type === 'mood') {
      const pal = (item.palette && item.palette.length ? item.palette : MOOD_GRADIENTS[2].pal)
        .map((c) => `<span class="sb-palette-chip" style="background:${esc(c)};">${esc(c)}</span>`)
        .join('');
      const visual = item.imageData
        ? `<div class="sb-mood-photo"><img src="${esc(item.imageData)}" alt="${esc(item.title)}" /></div>`
        : `<div class="sb-mood-visual" style="background:${esc(item.gradient || MOOD_GRADIENTS[2].grad)};">
             <span>🖼️ Visual Moodboard</span>
             <div class="sb-palette-row">${pal}</div>
           </div>`;
      inner = `
        ${visual}
        <h3 class="sb-card-title">${esc(item.title)}</h3>
        ${item.body ? `<p class="sb-card-body">${esc(item.body)}</p>` : ''}`;
    } else if (item.type === 'quote') {
      inner = `
        <div class="sb-quote-block">${esc(item.body || item.title)}</div>
        ${item.title && item.body ? `<div style="font-size:12px; font-weight:800; color:var(--muted);">— ${esc(item.title)}</div>` : ''}`;
    } else if (item.type === 'link') {
      const safeHref = item.url && /^https?:\/\//i.test(item.url) ? item.url : item.url ? `https://${item.url}` : '';
      inner = `
        <h3 class="sb-card-title">${esc(item.title)}</h3>
        <div class="sb-link-preview">
          ${safeHref ? `<a href="${esc(safeHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:800; text-decoration:none; word-break:break-all;">🔗 ${esc(item.url)}</a>` : ''}
          ${item.body ? `<span style="color:var(--muted);">${esc(item.body)}</span>` : ''}
        </div>`;
    } else {
      inner = `
        <h3 class="sb-card-title">${esc(item.title)}</h3>
        ${item.body ? `<p class="sb-card-body">${esc(item.body)}</p>` : ''}`;
    }

    const styleAttr = isPinboard
      ? `style="left:${Math.round(item.x || 40)}px; top:${Math.round(item.y || 70)}px; transform:rotate(${Number(item.rot || 0)}deg);"`
      : '';

    const dragAttrs = isPinboard
      ? ''
      : `draggable="true" ondragstart="ScrapbookUI.onCardDragStart(event, '${esc(item.id)}')" ondragover="ScrapbookUI.onCardDragOver(event)" ondragleave="ScrapbookUI.onCardDragLeave(event)" ondrop="ScrapbookUI.onCardDrop(event, '${esc(item.id)}')" ondragend="ScrapbookUI.onCardDragEnd(event)"`;

    const moveBar = isPinboard
      ? `<div class="sb-move-bar">
           <span class="sb-drag-handle" title="กดค้างแล้วลากย้ายการ์ดอิสระ">⋮⋮ ลากย้ายอิสระ</span>
           <div class="sb-nudge-group" title="กดลูกศรเพื่อขยับตำแหน่งการ์ดทีละนิด">
             <button type="button" class="sb-nudge-btn" onclick="ScrapbookUI.nudgePinPosition('${esc(item.id)}', -32, 0)" title="ขยับซ้าย">←</button>
             <button type="button" class="sb-nudge-btn" onclick="ScrapbookUI.nudgePinPosition('${esc(item.id)}', 0, -32)" title="ขยับขึ้น">↑</button>
             <button type="button" class="sb-nudge-btn" onclick="ScrapbookUI.nudgePinPosition('${esc(item.id)}', 0, 32)" title="ขยับลง">↓</button>
             <button type="button" class="sb-nudge-btn" onclick="ScrapbookUI.nudgePinPosition('${esc(item.id)}', 32, 0)" title="ขยับขวา">→</button>
           </div>
         </div>`
      : `<div class="sb-move-bar">
           <span class="sb-drag-handle" title="ลากการ์ดนี้ไปวางบนการ์ดอื่นเพื่อสลับลำดับ">⋮⋮ ลากสลับตำแหน่ง</span>
           <div class="sb-nudge-group">
             <button type="button" class="sb-nudge-btn" onclick="ScrapbookUI.moveItemOrder('${esc(item.id)}', -1)" title="ย้ายไปก่อนหน้า">←</button>
             <button type="button" class="sb-nudge-btn" onclick="ScrapbookUI.moveItemOrder('${esc(item.id)}', 1)" title="ย้ายไปถัดไป">→</button>
           </div>
         </div>`;

    return `
      <article class="sb-card paper-${esc(item.paper || 'white')} ${isPinboard ? 'sb-pin-item' : ''}" data-sb-id="${esc(item.id)}" ${styleAttr} ${dragAttrs}>
        ${isPinboard ? '<div class="sb-pushpin"></div>' : `<div class="sb-washi-tape" style="background:${paperObj.tape};"></div>`}
        ${moveBar}
        <div class="sb-card-head">
          <span class="sb-type-badge">${typeObj.icon} ${typeObj.label}</span>
          <div style="display:flex; align-items:center; gap:3px;">
            ${nb ? `<span style="font-weight:700; max-width:96px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(nb.name)}</span>` : ''}
            <button type="button" class="sb-act-btn" onclick="ScrapbookUI.togglePin('${esc(item.id)}')" title="${item.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}">${item.pinned ? '📌' : '📍'}</button>
            <button type="button" class="sb-act-btn" onclick="ScrapbookUI.openEditModal('${esc(item.id)}')" title="แก้ไขไอเดีย">✏️</button>
          </div>
        </div>
        ${inner}
        <div class="sb-card-tags">
          ${(item.tags || []).map((t) => `<span class="sb-hash-tag">${esc(t)}</span>`).join('')}
        </div>
        <div class="sb-card-foot">
          <span class="tabular">${esc(item.date || '')}</span>
          <div style="display:flex; gap:4px;">
            <button type="button" class="sb-act-btn promote" onclick="ScrapbookUI.promoteToPlanner('${esc(item.id)}')" title="ส่งไอเดียไปสร้างเป็น Task ใน Planner วันนี้ (ต้นฉบับยังเก็บอยู่ใน Scrapbook)">→ ส่งเข้า Planner</button>
            <button type="button" class="sb-act-btn" style="color:var(--error);" onclick="ScrapbookUI.deleteItem('${esc(item.id)}')" title="ลบไอเดีย">🗑️</button>
          </div>
        </div>
      </article>`;
  }

  function attachPinboardDrag() {
    document.querySelectorAll('.sb-pin-item').forEach((el) => {
      el.onpointerdown = (e) => {
        if (e.target.closest('button') || e.target.closest('a')) return;
        const id = el.getAttribute('data-sb-id');
        const item = sbData.items.find((x) => x.id === id);
        if (!item) return;
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = Number(item.x) || 40;
        const origY = Number(item.y) || 70;
        let moved = false;
        el.setPointerCapture(e.pointerId);
        el.style.zIndex = '25';
        el.onpointermove = (mv) => {
          moved = true;
          item.x = Math.max(8, Math.round(origX + (mv.clientX - startX)));
          item.y = Math.max(48, Math.round(origY + (mv.clientY - startY)));
          el.style.left = item.x + 'px';
          el.style.top = item.y + 'px';
        };
        el.onpointerup = () => {
          el.onpointermove = null;
          el.style.zIndex = '3';
          if (moved) {
            saveData(sbData);
          }
        };
      };
    });
  }

  function render() {
    const view = document.getElementById('view-scrapbook');
    syncBadges();
    if (!view || view.classList.contains('hidden')) return;

    renderControls();
    const q = searchQuery.trim().toLowerCase();
    const filtered = sbData.items
      .filter((it) => {
        if (activeNotebook !== 'all' && it.notebookId !== activeNotebook) return false;
        if (activeTag === 'pinned' && !it.pinned) return false;
        if (activeTag !== 'all' && activeTag !== 'pinned' && !(it.tags || []).includes(activeTag)) return false;
        if (q) {
          const hay = `${it.title} ${it.body} ${it.url} ${it.date} ${(it.tags || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));

    const cntEl = document.getElementById('sb-count-label');
    if (cntEl) cntEl.textContent = `แสดง ${filtered.length} จาก ${sbData.items.length} ไอเดีย`;

    // Render crystal-clear How-To-Move guide for active view mode
    const guideEl = document.getElementById('sb-move-guide');
    if (guideEl) {
      if (boardMode === 'masonry') {
        guideEl.innerHTML = `
          <div>
            <strong>✋ วิธีเคลื่อนย้าย / สลับลำดับการ์ด:</strong>
            ลากที่แถบ <strong>"⋮⋮ ลากสลับตำแหน่ง"</strong> ไปวางบนการ์ดอื่น หรือกดปุ่ม <strong>← / →</strong> บนการ์ดเพื่อขยับทีละช่อง
          </div>
          <button type="button" class="btn" style="font-size:12px; padding:5px 10px;" onclick="ScrapbookUI.setBoardMode('pinboard')">📌 อยากลากวางอิสระทั่วหน้า? เปิด Freeform Canvas →</button>`;
      } else {
        guideEl.innerHTML = `
          <div>
            <strong>✋ วิธีขยับการ์ดบนกระดานอิสระ:</strong>
            กดค้างที่ตัวการ์ดแล้ว <strong>ลากไปวางตำแหน่งใดก็ได้</strong> หรือกดปุ่มลูกศร <strong>← ↑ ↓ →</strong> บนการ์ดเพื่อเลื่อนทีละนิด (บันทึกพิกัดอัตโนมัติ)
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn" style="font-size:12px; padding:5px 10px;" onclick="ScrapbookUI.autoTidyCanvas()">📐 จัดเรียงอัตโนมัติ</button>
            <button type="button" class="btn" style="font-size:12px; padding:5px 10px;" onclick="ScrapbookUI.setBoardMode('masonry')">🧱 กลับ Masonry Board</button>
          </div>`;
      }
    }

    const masonryEl = document.getElementById('sb-view-masonry');
    const pinWrap = document.getElementById('sb-view-pinboard');
    const pinItemsEl = document.getElementById('sb-pinboard-items');

    if (masonryEl) masonryEl.classList.toggle('hidden', boardMode !== 'masonry');
    if (pinWrap) pinWrap.classList.toggle('hidden', boardMode !== 'pinboard');

    if (boardMode === 'masonry' && masonryEl) {
      masonryEl.innerHTML = filtered.length
        ? filtered.map((it) => buildCardHtml(it, false)).join('')
        : '<div class="card" style="text-align:center; padding:34px; border-style:dashed; color:var(--muted); column-span:all;">ยังไม่มีไอเดียในหมวดนี้ — พิมพ์จดไอเดียใหม่ในช่องด้านบนได้เลยครับ</div>';
    } else if (pinItemsEl) {
      pinItemsEl.innerHTML = filtered.map((it) => buildCardHtml(it, true)).join('');
      attachPinboardDrag();
    }
  }

  const ScrapbookUI = {
    render,
    syncBadges,

    reloadUser() {
      sbData = loadData();
      activeNotebook = 'all';
      activeTag = 'all';
      searchQuery = '';
      syncBadges();
    },

    selectNotebook(nbId) {
      activeNotebook = nbId;
      render();
    },

    setTagFilter(tag) {
      activeTag = tag;
      render();
    },

    setSearch(val) {
      searchQuery = val || '';
      render();
    },

    setBoardMode(mode) {
      if (mode !== 'masonry' && mode !== 'pinboard') return;
      boardMode = mode;
      render();
    },

    // Masonry Board Drag-and-Drop & Button Reordering
    onCardDragStart(e, id) {
      if (e.target && (e.target.closest('button') || e.target.closest('a'))) {
        e.preventDefault();
        return;
      }
      dragScrapId = id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
      if (e.currentTarget) e.currentTarget.classList.add('sb-dragging');
    },

    onCardDragOver(e) {
      e.preventDefault();
      if (e.currentTarget) e.currentTarget.classList.add('sb-drag-over');
    },

    onCardDragLeave(e) {
      if (e.currentTarget) e.currentTarget.classList.remove('sb-drag-over');
    },

    onCardDragEnd(e) {
      dragScrapId = null;
      document.querySelectorAll('.sb-card').forEach((c) => {
        c.classList.remove('sb-dragging', 'sb-drag-over');
      });
    },

    onCardDrop(e, targetId) {
      e.preventDefault();
      if (e.currentTarget) e.currentTarget.classList.remove('sb-drag-over');
      const sourceId = dragScrapId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
      dragScrapId = null;
      if (!sourceId || sourceId === targetId) return;

      const fromIdx = sbData.items.findIndex((x) => x.id === sourceId);
      const toIdx = sbData.items.findIndex((x) => x.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return;

      const [moved] = sbData.items.splice(fromIdx, 1);
      // Match target's pinned state so the card lands exactly where dropped
      const targetItem = sbData.items[toIdx < fromIdx ? toIdx : toIdx - 1];
      if (targetItem) moved.pinned = targetItem.pinned;
      sbData.items.splice(toIdx, 0, moved);

      saveData(sbData);
      render();
      notify('✋ ย้ายตำแหน่งการ์ดแล้ว', moved.title, 'บันทึกลำดับใหม่ลง Supabase เรียบร้อย', 'tone-good');
    },

    moveItemOrder(id, delta) {
      // Reorder within the currently sorted display sequence
      const sorted = [...sbData.items].sort((a, b) => Number(b.pinned) - Number(a.pinned));
      const idx = sorted.findIndex((x) => x.id === id);
      if (idx < 0) return;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= sorted.length) return;

      const [moved] = sorted.splice(idx, 1);
      const neighbor = sorted[delta < 0 ? targetIdx : targetIdx - 1];
      if (neighbor) moved.pinned = neighbor.pinned;
      sorted.splice(targetIdx, 0, moved);

      sbData.items = sorted;
      saveData(sbData);
      render();
    },

    // Freeform Canvas Fine Nudge & Auto-Tidy Grid
    nudgePinPosition(id, dx, dy) {
      const it = sbData.items.find((x) => x.id === id);
      if (!it) return;
      it.x = Math.max(8, Math.round((Number(it.x) || 40) + dx));
      it.y = Math.max(48, Math.round((Number(it.y) || 70) + dy));
      saveData(sbData);
      render();
    },

    autoTidyCanvas() {
      const cols = 3;
      const colW = 284;
      const rowH = 290;
      const sorted = [...sbData.items].sort((a, b) => Number(b.pinned) - Number(a.pinned));
      sorted.forEach((it, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        it.x = 24 + col * colW;
        it.y = 62 + row * rowH;
        it.rot = 0;
      });
      sbData.items = sorted;
      saveData(sbData);
      render();
      notify('📐 จัดเรียงกระดานอัตโนมัติแล้ว', 'จัดตำแหน่งการ์ดทั้งหมดให้เป็นระเบียบเรียบร้อย', '', 'tone-good');
    },

    setCaptureType(t) {
      captureType = t;
      renderControls();
    },

    setCapturePaper(p) {
      capturePaper = p;
      renderControls();
    },

    onCaptureImageFile(input) {
      const file = input.files && input.files[0];
      if (!file) return;
      compressImageFile(file, (dataUrl) => {
        captureImageData = dataUrl;
        renderControls();
      });
      input.value = '';
    },

    clearCaptureImage() {
      captureImageData = '';
      const urlIn = document.getElementById('sb-cap-img-url');
      if (urlIn) urlIn.value = '';
      renderControls();
    },

    createNotebook() {
      const name = prompt('ตั้งชื่อสมุด Scrapbook เล่มใหม่ (เช่น ไอเดียคอนเทนต์ / ทริปเที่ยว / สูตรอาหาร):');
      if (!name || !name.trim()) return;
      const palette = ['#2563eb', '#ec4899', '#10b981', '#f59e0b', '#7c3aed', '#0ea5e9'];
      const id = uid('nb');
      sbData.notebooks.push({
        id,
        name: name.trim(),
        color: palette[sbData.notebooks.length % palette.length]
      });
      saveData(sbData);
      activeNotebook = id;
      render();
      notify('📓 สร้างสมุดเล่มใหม่แล้ว', name.trim(), 'บันทึกและซิงก์เข้าบัญชีของคุณเรียบร้อย', 'tone-good');
    },

    deleteActiveNotebook() {
      if (activeNotebook === 'all' || sbData.notebooks.length <= 1) return;
      const nb = sbData.notebooks.find((n) => n.id === activeNotebook);
      if (!nb) return;
      const ok = confirm(`ยืนยันลบสมุด "${nb.name}" หรือไม่? (ไอเดียในสมุดนี้จะถูกย้ายไปสมุดแรกโดยอัตโนมัติ)`);
      if (!ok) return;
      sbData.notebooks = sbData.notebooks.filter((n) => n.id !== activeNotebook);
      const fallbackId = sbData.notebooks[0].id;
      sbData.items.forEach((it) => {
        if (it.notebookId === activeNotebook) it.notebookId = fallbackId;
      });
      activeNotebook = 'all';
      saveData(sbData);
      render();
      notify('🗑️ ลบสมุดแล้ว', nb.name, 'ย้ายไอเดียเดิมไปเก็บไว้อย่างปลอดภัยแล้ว', 'tone-blue');
    },

    addIdea() {
      const titleEl = document.getElementById('sb-cap-title');
      const bodyEl = document.getElementById('sb-cap-body');
      const tagsEl = document.getElementById('sb-cap-tags');
      const nbEl = document.getElementById('sb-cap-notebook');
      const urlEl = document.getElementById('sb-cap-url');
      const imgUrlEl = document.getElementById('sb-cap-img-url');

      const title = (titleEl && titleEl.value || '').trim();
      const body = (bodyEl && bodyEl.value || '').trim();
      if (!title && !body) {
        notify('💡 กรุณากรอกไอเดีย', 'พิมพ์หัวข้อหรือรายละเอียดอย่างน้อย 1 ช่องครับ', '', 'tone-blue');
        return;
      }

      const randGrad = MOOD_GRADIENTS[sbData.items.length % MOOD_GRADIENTS.length];
      const imgFinal = captureImageData || (imgUrlEl && imgUrlEl.value.trim()) || '';

      sbData.items.unshift({
        id: uid('sb'),
        notebookId: (nbEl && nbEl.value) || (sbData.notebooks[0] && sbData.notebooks[0].id) || 'nb_proj',
        type: captureType,
        paper: capturePaper,
        pinned: false,
        title: title || 'ไอเดียใหม่',
        body: body,
        url: captureType === 'link' ? ((urlEl && urlEl.value.trim()) || '') : '',
        imageData: captureType === 'mood' ? imgFinal : '',
        gradient: captureType === 'mood' ? randGrad.grad : '',
        palette: captureType === 'mood' ? randGrad.pal : [],
        tags: parseTags(tagsEl && tagsEl.value),
        x: 40 + ((sbData.items.length * 75) % 680),
        y: 66 + ((sbData.items.length * 55) % 260),
        rot: Number((Math.random() * 2.4 - 1.2).toFixed(1)),
        date: todayDMY()
      });

      saveData(sbData);
      if (titleEl) titleEl.value = '';
      if (bodyEl) bodyEl.value = '';
      if (tagsEl) tagsEl.value = '';
      if (urlEl) urlEl.value = '';
      if (imgUrlEl) imgUrlEl.value = '';
      captureImageData = '';
      render();
      notify('✨ เก็บเข้า Scrapbook แล้ว', title || 'ไอเดียใหม่', 'บันทึกแยกจาก To-Do List และซิงก์เข้า Supabase เรียบร้อย', 'tone-good');
    },

    togglePin(id) {
      const it = sbData.items.find((x) => x.id === id);
      if (!it) return;
      it.pinned = !it.pinned;
      saveData(sbData);
      render();
    },

    deleteItem(id) {
      const it = sbData.items.find((x) => x.id === id);
      if (!it) return;
      if (!confirm(`ยืนยันลบไอเดีย "${it.title}" ออกจาก Scrapbook หรือไม่?`)) return;
      sbData.items = sbData.items.filter((x) => x.id !== id);
      saveData(sbData);
      render();
      notify('🗑️ ลบไอเดียแล้ว', it.title, '', 'tone-blue');
    },

    openEditModal(id) {
      const it = sbData.items.find((x) => x.id === id);
      if (!it) return;
      editingItemId = id;
      document.getElementById('sb-edit-title').value = it.title || '';
      document.getElementById('sb-edit-body').value = it.body || '';
      document.getElementById('sb-edit-type').value = it.type || 'note';
      document.getElementById('sb-edit-paper').value = it.paper || 'butter';
      document.getElementById('sb-edit-tags').value = (it.tags || []).join(' ');
      document.getElementById('sb-edit-url').value = it.url || '';
      document.getElementById('sb-edit-img-url').value = it.imageData && !it.imageData.startsWith('data:') ? it.imageData : '';

      const nbSel = document.getElementById('sb-edit-notebook');
      nbSel.innerHTML = sbData.notebooks
        .map((n) => `<option value="${n.id}" ${n.id === it.notebookId ? 'selected' : ''}>${esc(n.name)}</option>`)
        .join('');

      document.getElementById('scrapbook-edit-modal').classList.remove('hidden');
    },

    closeEditModal() {
      const m = document.getElementById('scrapbook-edit-modal');
      if (m) m.classList.add('hidden');
      editingItemId = '';
    },

    saveEditModal() {
      const it = sbData.items.find((x) => x.id === editingItemId);
      if (!it) return;
      it.title = (document.getElementById('sb-edit-title').value || '').trim() || 'ไอเดีย';
      it.body = document.getElementById('sb-edit-body').value || '';
      it.type = document.getElementById('sb-edit-type').value || 'note';
      it.paper = document.getElementById('sb-edit-paper').value || 'butter';
      it.notebookId = document.getElementById('sb-edit-notebook').value || it.notebookId;
      it.tags = parseTags(document.getElementById('sb-edit-tags').value);
      it.url = (document.getElementById('sb-edit-url').value || '').trim();
      const newImgUrl = (document.getElementById('sb-edit-img-url').value || '').trim();
      if (newImgUrl) it.imageData = newImgUrl;

      saveData(sbData);
      ScrapbookUI.closeEditModal();
      render();
      notify('💾 อัปเดตไอเดียแล้ว', it.title, 'ซิงก์การเปลี่ยนแปลงลง Supabase เรียบร้อย', 'tone-good');
    },

    promoteToPlanner(id) {
      const it = sbData.items.find((x) => x.id === id);
      if (!it || !global.PlannerUI || !P) return;
      const plannerData = global.PlannerUI.getData();
      const targetIso = global.App ? global.App.getSelectedDateIso() : P.toIso(new Date());

      plannerData.tasks.push({
        id: P.uid('t'),
        title: it.title || it.body.slice(0, 60),
        dateIso: targetIso,
        done: false,
        kanbanCol: 'today',
        priority: 'P2',
        tag: 'ไอเดีย',
        quadrant: 'schedule',
        isTop3: false,
        startHour: null,
        durationMin: 60,
        recurring: 'none',
        recurringRuleId: null,
        subtasks: []
      });
      P.saveData(plannerData);
      global.PlannerUI.syncBadges();
      notify(
        '🚀 ส่งเข้า Planner แล้ว!',
        it.title,
        `เพิ่มเป็น Task ของวันที่ ${C.formatDDMMYYYY(targetIso)} เรียบร้อย (ต้นฉบับยังเก็บอยู่ใน Scrapbook)`,
        'tone-good'
      );
    }
  };

  global.ScrapbookUI = ScrapbookUI;
})(window);
