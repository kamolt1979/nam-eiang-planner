/**
 * supabase-cloud.js
 * Real Supabase Auth + PostgreSQL Cloud Sync Engine for Planora
 * Tables (RLS enabled):
 *   - public.profiles
 *   - public.daily_records
 *   - public.planner_tasks
 *   - public.planner_workspace_state
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});

  const SUPABASE_URL = 'https://ztaddbhgppaalmtxnrnn.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_mezu1iFd9OMCHneilxrPCQ_CwHxILT0';
  const USERNAME_DOMAIN = 'planora.app';

  let client = null;
  if (global.supabase && typeof global.supabase.createClient === 'function') {
    client = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }

  let syncState = {
    status: client ? 'ready' : 'offline', // 'ready' | 'syncing' | 'synced' | 'error' | 'offline'
    lastError: '',
    lastSyncedAt: null
  };

  let knownTaskIds = new Set();
  let knownRecordDates = new Set();
  let knownNotebookIds = new Set();
  let knownScrapItemIds = new Set();
  let pushTimerData = null;
  let pushTimerTpl = null;
  let pushTimerAlerts = null;
  let pushTimerScrapbook = null;
  let pendingDataSnapshot = null;
  let pendingTplSnapshot = null;
  let pendingAlertsSnapshot = null;
  let pendingScrapbookSnapshot = null;
  let suppressPush = false;

  function setSyncStatus(status, detail) {
    syncState.status = status;
    syncState.lastError = status === 'error' ? String(detail || '') : '';
    if (status === 'synced') syncState.lastSyncedAt = new Date().toISOString();

    const pill = typeof document !== 'undefined' && document.getElementById('cloud-sync-pill');
    if (pill) {
      const map = {
        ready: { icon: '☁️', text: 'Supabase Ready', cls: 'sync-ready' },
        syncing: { icon: '🔄', text: 'กำลังซิงก์ DB...', cls: 'sync-busy' },
        synced: { icon: '☁️', text: 'Supabase Synced', cls: 'sync-ok' },
        error: { icon: '⚠️', text: 'Sync Error', cls: 'sync-err' },
        offline: { icon: '💾', text: 'Local Cache', cls: 'sync-off' }
      };
      const m = map[status] || map.ready;
      pill.className = `cloud-sync-pill ${m.cls}`;
      pill.innerHTML = `<span>${m.icon}</span><span class="sync-label-text">${m.text}</span>`;
      pill.title = detail ? `${m.text}: ${detail}` : `${m.text} (PostgreSQL)`;
    }
  }

  function isEnabled() {
    return Boolean(client);
  }

  function normalizeUsername(raw) {
    return String(raw || '').trim().toLowerCase();
  }

  function identifierToEmail(rawInput) {
    const clean = String(rawInput || '').trim().toLowerCase();
    if (!clean) return '';
    if (clean.includes('@')) return clean;
    return `${clean}@${USERNAME_DOMAIN}`;
  }

  function emailToUsername(email) {
    const clean = String(email || '').trim().toLowerCase();
    const at = clean.indexOf('@');
    const local = at > 0 ? clean.slice(0, at) : clean;
    const sanitized = local.replace(/[^a-z0-9_-]/g, '_').slice(0, 24);
    return sanitized.length >= 3 ? sanitized : `user_${sanitized || '01'}`;
  }

  function profileRowToUser(row, authUser) {
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name || row.username,
      email: row.email || (authUser && authUser.email && !authUser.email.endsWith('@' + USERNAME_DOMAIN) ? authUser.email : ''),
      avatar: row.avatar || '🙂',
      avatarColor: row.avatar_color || '#2563eb',
      bio: row.bio || '',
      birth: {
        birthDate: row.birth_date || '1992-11-28',
        birthTime: row.birth_time || '09:30',
        unknownTime: Boolean(row.unknown_time),
        placeKey: row.place_key || 'bkk'
      },
      createdAt: row.created_at,
      isCloud: true
    };
  }

  function friendlyAuthError(err) {
    const msg = String((err && err.message) || err || '');
    if (/invalid login credentials/i.test(msg)) {
      return 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
    }
    if (/email not confirmed/i.test(msg)) {
      return 'บัญชียังไม่ยืนยันอีเมล — กรุณาปิด "Confirm email" ใน Supabase Dashboard (Auth → Providers → Email) เพื่อให้ล็อกอินด้วย Username ได้ทันที';
    }
    if (/user already registered/i.test(msg) || /duplicate key/i.test(msg)) {
      return 'ชื่อผู้ใช้นี้ถูกใช้งานแล้วในระบบ';
    }
    if (/password.*at least/i.test(msg) || /weak_password/i.test(msg)) {
      return 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร';
    }
    if (/rate limit/i.test(msg)) {
      return 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่';
    }
    return msg || 'ไม่สามารถเชื่อมต่อ Supabase ได้ในขณะนี้';
  }

  async function ensureProfileRow(authUser, fallbackInfo) {
    const uid = authUser.id;
    const { data: existing, error: selErr } = await client
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (!selErr && existing) {
      return profileRowToUser(existing, authUser);
    }

    const meta = (authUser && authUser.user_metadata) || {};
    const fb = fallbackInfo || {};
    const uname = normalizeUsername(fb.username || meta.username || emailToUsername(authUser.email));
    const birth = fb.birth || {};

    const insertRow = {
      id: uid,
      username: uname,
      display_name: String(fb.displayName || meta.display_name || uname).trim(),
      email: fb.email || (authUser.email && !authUser.email.endsWith('@' + USERNAME_DOMAIN) ? authUser.email : ''),
      avatar: fb.avatar || '🙂',
      avatar_color: fb.avatarColor || '#2563eb',
      bio: fb.bio || '',
      birth_date: birth.birthDate || '1992-11-28',
      birth_time: birth.birthTime || '09:30',
      unknown_time: Boolean(birth.unknownTime),
      place_key: birth.placeKey || 'bkk'
    };

    const { data: created, error: insErr } = await client
      .from('profiles')
      .upsert(insertRow, { onConflict: 'id' })
      .select('*')
      .single();

    if (insErr) throw insErr;
    return profileRowToUser(created, authUser);
  }

  /* ========================================================= */
  /* 1. SUPABASE AUTH API                                      */
  /* ========================================================= */
  async function getSessionUser() {
    if (!client) return null;
    try {
      const { data, error } = await client.auth.getSession();
      if (error || !data || !data.session || !data.session.user) return null;
      const user = await ensureProfileRow(data.session.user);
      setSyncStatus('ready');
      return user;
    } catch (err) {
      setSyncStatus('error', err.message);
      return null;
    }
  }

  async function signUp({ username, password, displayName, birth, email }) {
    if (!client) return { ok: false, error: 'ไม่สามารถโหลด Supabase SDK ได้' };
    const cleanInput = String(username || '').trim();
    const isRealEmail = cleanInput.includes('@');
    const cleanUsername = isRealEmail ? emailToUsername(cleanInput) : normalizeUsername(cleanInput);

    if (!/^[a-z0-9_-]{3,24}$/.test(cleanUsername)) {
      return { ok: false, error: 'Username ต้องเป็นตัวอักษรอังกฤษ ตัวเลข _ หรือ - ความยาว 3–24 ตัว' };
    }
    if (!password || String(password).length < 6) {
      return { ok: false, error: 'รหัสผ่านบน Supabase ต้องยาวอย่างน้อย 6 ตัวอักษร' };
    }

    const authEmail = identifierToEmail(cleanInput);
    try {
      setSyncStatus('syncing', 'กำลังสร้างบัญชีบน Supabase...');
      const { data, error } = await client.auth.signUp({
        email: authEmail,
        password: String(password),
        options: {
          data: {
            username: cleanUsername,
            display_name: String(displayName || cleanUsername).trim()
          }
        }
      });

      if (error) {
        setSyncStatus('error', error.message);
        return { ok: false, error: friendlyAuthError(error) };
      }

      if (!data || !data.session || !data.user) {
        setSyncStatus('ready');
        return {
          ok: false,
          needsEmailConfirm: true,
          error:
            'สร้างบัญชีบน Supabase แล้ว แต่โปรเจกต์ยังเปิด "Confirm email" อยู่ — กรุณาปิดตัวเลือก Confirm email ที่ Supabase Dashboard → Authentication → Providers → Email แล้วลองเข้าสู่ระบบอีกครั้งครับ'
        };
      }

      const user = await ensureProfileRow(data.user, {
        username: cleanUsername,
        displayName: String(displayName || cleanUsername).trim(),
        email: email || (isRealEmail ? cleanInput : ''),
        birth: birth || {}
      });
      setSyncStatus('synced');
      return { ok: true, user };
    } catch (err) {
      setSyncStatus('error', err.message);
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async function signIn(usernameOrEmail, password) {
    if (!client) return { ok: false, error: 'ไม่สามารถโหลด Supabase SDK ได้' };
    const authEmail = identifierToEmail(usernameOrEmail);
    if (!authEmail || !password) {
      return { ok: false, error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' };
    }
    try {
      setSyncStatus('syncing', 'กำลังยืนยันตัวตน...');
      const { data, error } = await client.auth.signInWithPassword({
        email: authEmail,
        password: String(password)
      });
      if (error) {
        setSyncStatus('error', error.message);
        return { ok: false, error: friendlyAuthError(error) };
      }
      const user = await ensureProfileRow(data.user, {
        username: emailToUsername(authEmail)
      });
      setSyncStatus('synced');
      return { ok: true, user };
    } catch (err) {
      setSyncStatus('error', err.message);
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async function signOut() {
    await flushNow();
    knownTaskIds = new Set();
    knownRecordDates = new Set();
    knownNotebookIds = new Set();
    knownScrapItemIds = new Set();
    if (!client) return;
    try {
      await client.auth.signOut();
    } catch (_) {
      // ignore
    }
    setSyncStatus('ready');
  }

  async function updateProfile(userId, patch) {
    if (!client || !userId) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Supabase' };
    const dbPatch = {};
    if (patch.displayName !== undefined) dbPatch.display_name = String(patch.displayName).trim();
    if (patch.email !== undefined) dbPatch.email = String(patch.email).trim();
    if (patch.avatar !== undefined) dbPatch.avatar = patch.avatar;
    if (patch.avatarColor !== undefined) dbPatch.avatar_color = patch.avatarColor;
    if (patch.bio !== undefined) dbPatch.bio = String(patch.bio).trim();
    if (patch.birth) {
      if (patch.birth.birthDate !== undefined) dbPatch.birth_date = patch.birth.birthDate;
      if (patch.birth.birthTime !== undefined) dbPatch.birth_time = patch.birth.birthTime;
      if (patch.birth.unknownTime !== undefined) dbPatch.unknown_time = Boolean(patch.birth.unknownTime);
      if (patch.birth.placeKey !== undefined) dbPatch.place_key = patch.birth.placeKey;
    }

    try {
      setSyncStatus('syncing', 'บันทึกโปรไฟล์...');
      const { data, error } = await client
        .from('profiles')
        .update(dbPatch)
        .eq('id', userId)
        .select('*')
        .single();
      if (error) {
        setSyncStatus('error', error.message);
        return { ok: false, error: error.message };
      }
      setSyncStatus('synced');
      return { ok: true, user: profileRowToUser(data) };
    } catch (err) {
      setSyncStatus('error', err.message);
      return { ok: false, error: err.message };
    }
  }

  async function changePassword(username, oldPassword, newPassword) {
    if (!client) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Supabase' };
    if (String(newPassword || '').length < 6) {
      return { ok: false, error: 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 6 ตัวอักษร' };
    }
    try {
      const { data: sessionData } = await client.auth.getSession();
      const authEmail =
        (sessionData && sessionData.session && sessionData.session.user && sessionData.session.user.email) ||
        identifierToEmail(username);
      const verify = await client.auth.signInWithPassword({
        email: authEmail,
        password: String(oldPassword || '')
      });
      if (verify.error) {
        return { ok: false, error: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' };
      }
      const { error } = await client.auth.updateUser({ password: String(newPassword) });
      if (error) return { ok: false, error: friendlyAuthError(error) };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyAuthError(err) };
    }
  }

  async function deleteUserCloudData(userId) {
    if (!client || !userId) return { ok: false };
    try {
      await Promise.all([
        client.from('planner_tasks').delete().eq('user_id', userId),
        client.from('daily_records').delete().eq('user_id', userId),
        client.from('planner_workspace_state').delete().eq('user_id', userId),
        client.from('scrapbook_items').delete().eq('user_id', userId),
        client.from('scrapbook_notebooks').delete().eq('user_id', userId),
        client.from('profiles').delete().eq('id', userId)
      ]);
      await client.auth.signOut();
      knownTaskIds = new Set();
      knownRecordDates = new Set();
      knownNotebookIds = new Set();
      knownScrapItemIds = new Set();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  /* ========================================================= */
  /* 2. POSTGRESQL DATA SYNC (PULL & PUSH)                     */
  /* ========================================================= */
  function taskToDbRow(t, userId) {
    const startHr = t.startHour === null || t.startHour === undefined || t.startHour === '' ? null : Number(t.startHour);
    const durHours = Math.max(0.25, Math.min(24, (Number(t.durationMin) || 60) / 60));
    const validCol = ['backlog', 'today', 'doing', 'done'].includes(t.kanbanCol)
      ? t.kanbanCol
      : t.done
      ? 'done'
      : 'today';
    const validQuad = ['do', 'schedule', 'delegate', 'drop'].includes(t.quadrant) ? t.quadrant : 'do';
    const validPrio = ['P1', 'P2', 'P3', 'P4'].includes(t.priority) ? t.priority : 'P2';
    return {
      user_id: userId,
      id: String(t.id),
      date_iso: t.dateIso,
      title: String(t.title || ''),
      done: Boolean(t.done),
      priority: validPrio,
      tag: String(t.tag || 'งาน'),
      top3: Boolean(t.isTop3),
      eisenhower: validQuad,
      kanban_col: validCol,
      start_hour: Number.isFinite(startHr) ? Math.max(0, Math.min(23, Math.floor(startHr))) : null,
      duration_hours: Number(durHours.toFixed(2)),
      subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
      recurring_rule_id: t.recurringRuleId || null
    };
  }

  function dbRowToTask(row) {
    return {
      id: row.id,
      title: row.title,
      dateIso: String(row.date_iso).slice(0, 10),
      done: Boolean(row.done),
      priority: row.priority || 'P2',
      tag: row.tag || 'งาน',
      quadrant: row.eisenhower || 'do',
      kanbanCol: row.kanban_col || (row.done ? 'done' : 'today'),
      isTop3: Boolean(row.top3),
      startHour: row.start_hour === null || row.start_hour === undefined ? null : Number(row.start_hour),
      durationMin: Math.round((Number(row.duration_hours) || 1) * 60),
      recurring: 'none',
      recurringRuleId: row.recurring_rule_id || undefined,
      subtasks: Array.isArray(row.subtasks) ? row.subtasks : []
    };
  }

  function dailyMetaToDbRow(dateIso, m, userId) {
    const validStatus = ['planned', 'in_progress', 'completed', 'rest'].includes(m.status) ? m.status : 'in_progress';
    const validMood = ['', 'great', 'good', 'neutral', 'tired', 'stressed'].includes(m.mood) ? m.mood : '';
    return {
      user_id: userId,
      date_iso: dateIso,
      title: String(m.title || ''),
      status: validStatus,
      mood: validMood,
      water: Math.max(0, Math.min(20, Number(m.water) || 0)),
      energy: Math.max(1, Math.min(5, Number(m.energy) || 3)),
      notes: String(m.notes || ''),
      gratitude: String(m.gratitude || ''),
      pomodoro_count: Math.max(0, Number(m.pomodoroCount) || 0),
      shutdown_done: Boolean(m.shutdownDone)
    };
  }

  function dbRowToDailyMeta(row) {
    return {
      title: row.title || '',
      status: row.status || 'in_progress',
      mood: row.mood || '',
      water: Number(row.water) || 0,
      energy: Number(row.energy) || 3,
      notes: row.notes || '',
      gratitude: row.gratitude || '',
      pomodoroCount: Number(row.pomodoro_count) || 0,
      shutdownDone: Boolean(row.shutdown_done),
      updatedAt: row.updated_at || new Date().toISOString()
    };
  }

  async function getActiveCloudUserId() {
    if (!client) return null;
    const cur = NE.Auth && NE.Auth.getCurrentUser();
    if (!cur || !cur.isCloud) return null;
    return cur.id;
  }

  async function pullAllForUser(userId) {
    if (!client || !userId) return { ok: false };
    try {
      setSyncStatus('syncing', 'กำลังโหลดข้อมูลจาก Supabase...');
      const [recRes, taskRes, wsRes, nbRes, sbRes] = await Promise.all([
        client.from('daily_records').select('*').eq('user_id', userId).order('date_iso', { ascending: false }),
        client.from('planner_tasks').select('*').eq('user_id', userId).order('date_iso', { ascending: false }),
        client.from('planner_workspace_state').select('*').eq('user_id', userId).maybeSingle(),
        client.from('scrapbook_notebooks').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
        client.from('scrapbook_items').select('*').eq('user_id', userId).order('pinned', { ascending: false }).order('sort_order', { ascending: true }).order('created_at', { ascending: false })
      ]);

      if (recRes.error) throw recRes.error;
      if (taskRes.error) throw taskRes.error;
      if (wsRes.error) throw wsRes.error;
      if (nbRes.error) throw nbRes.error;
      if (sbRes.error) throw sbRes.error;

      const records = recRes.data || [];
      const tasks = taskRes.data || [];
      const ws = wsRes.data || null;
      const sbNotebooks = nbRes.data || [];
      const sbItems = sbRes.data || [];

      const hasCloudData = records.length > 0 || tasks.length > 0 || Boolean(ws);

      if (!hasCloudData) {
        // Brand-new cloud account: push initial starter seed to Supabase immediately!
        const seedData = NE.Planner.loadData();
        const seedTpl = NE.Planner.loadTemplateState();
        const seedAlerts = NE.Alerts.loadPrefs();
        await pushPlannerDataNow(seedData, userId);
        await pushTemplatesNow(seedTpl, userId);
        await pushAlertPrefsNow(seedAlerts, userId);
        if (NE.Scrapbook && NE.Scrapbook.loadData) {
          await pushScrapbookNow(NE.Scrapbook.loadData(), userId);
        }
        setSyncStatus('synced', 'สร้างข้อมูลเริ่มต้นบน PostgreSQL แล้ว');
        return { ok: true, seeded: true };
      }

      // Hydrate local warm cache from PostgreSQL rows (without echoing back to cloud)
      suppressPush = true;
      try {
        const dailyMeta = {};
        knownRecordDates = new Set();
        records.forEach((r) => {
          const iso = String(r.date_iso).slice(0, 10);
          dailyMeta[iso] = dbRowToDailyMeta(r);
          knownRecordDates.add(iso);
        });

        knownTaskIds = new Set();
        const mappedTasks = tasks.map((row) => {
          knownTaskIds.add(String(row.id));
          return dbRowToTask(row);
        });

        const baseLocal = NE.Planner.loadData();
        const mergedData = {
          tasks: mappedTasks,
          dailyMeta,
          habits: ws && Array.isArray(ws.habits) && ws.habits.length ? ws.habits : baseLocal.habits,
          habitLogs: ws && ws.habit_logs ? ws.habit_logs : {},
          countdowns: ws && Array.isArray(ws.countdowns) ? ws.countdowns : baseLocal.countdowns,
          recurringRules: ws && Array.isArray(ws.recurring_rules) ? ws.recurring_rules : []
        };
        NE.Planner.saveData(mergedData);

        if (ws && Array.isArray(ws.templates) && ws.templates.length) {
          NE.Planner.saveTemplateState({
            activeTemplateId: ws.active_template_id || ws.templates[0].id,
            templates: ws.templates
          });
        }

        if (ws && ws.alert_prefs && Object.keys(ws.alert_prefs).length) {
          NE.Alerts.savePrefs(ws.alert_prefs);
        }

        // Hydrate Scrapbook (or seed initial Scrapbook if user existed before migration 002)
        if (NE.Scrapbook && NE.Scrapbook.saveData) {
          if (sbNotebooks.length > 0 || sbItems.length > 0) {
            knownNotebookIds = new Set(sbNotebooks.map((n) => String(n.id)));
            knownScrapItemIds = new Set(sbItems.map((it) => String(it.id)));
            NE.Scrapbook.saveData({
              notebooks: sbNotebooks.map((n) => ({
                id: n.id,
                name: n.name,
                color: n.color || '#7c3aed'
              })),
              items: sbItems.map((it) => ({
                id: it.id,
                notebookId: it.notebook_id,
                type: it.card_type || 'note',
                paper: it.paper || 'butter',
                pinned: Boolean(it.pinned),
                title: it.title || '',
                body: it.body || '',
                url: it.url || '',
                imageData: it.image_data || '',
                gradient: it.gradient || '',
                palette: Array.isArray(it.palette) ? it.palette : [],
                tags: Array.isArray(it.tags) ? it.tags : [],
                x: Number.isFinite(Number(it.pos_x)) ? Number(it.pos_x) : 40,
                y: Number.isFinite(Number(it.pos_y)) ? Number(it.pos_y) : 70,
                rot: Number.isFinite(Number(it.rotation)) ? Number(it.rotation) : 0,
                date: it.created_date || ''
              }))
            });
          }
        }
      } finally {
        suppressPush = false;
      }

      if (NE.Scrapbook && NE.Scrapbook.loadData && sbNotebooks.length === 0 && sbItems.length === 0) {
        await pushScrapbookNow(NE.Scrapbook.loadData(), userId);
      }

      setSyncStatus('synced', `โหลด ${records.length} records, ${tasks.length} tasks, ${sbItems.length} ideas`);
      return { ok: true, recordsCount: records.length, tasksCount: tasks.length, ideasCount: sbItems.length };
    } catch (err) {
      setSyncStatus('error', err.message);
      return { ok: false, error: err.message };
    }
  }

  async function pushPlannerDataNow(data, explicitUserId) {
    const userId = explicitUserId || (await getActiveCloudUserId());
    if (!client || !userId || !data) return;
    try {
      setSyncStatus('syncing', 'กำลังบันทึกข้อมูลลง PostgreSQL...');
      const ops = [];

      // 1. Daily records upserts & deletes
      const currentDates = Object.keys(data.dailyMeta || {}).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
      const currentDateSet = new Set(currentDates);
      const recordRows = currentDates.map((iso) => dailyMetaToDbRow(iso, data.dailyMeta[iso], userId));
      if (recordRows.length) {
        ops.push(client.from('daily_records').upsert(recordRows, { onConflict: 'user_id,date_iso' }));
      }
      const removedDates = Array.from(knownRecordDates).filter((d) => !currentDateSet.has(d));
      if (removedDates.length) {
        ops.push(client.from('daily_records').delete().eq('user_id', userId).in('date_iso', removedDates));
      }

      // 2. Tasks upserts & deletes
      const validTasks = (data.tasks || []).filter((t) => t && t.id && /^\d{4}-\d{2}-\d{2}$/.test(t.dateIso));
      const currentTaskIdSet = new Set(validTasks.map((t) => String(t.id)));
      const taskRows = validTasks.map((t) => taskToDbRow(t, userId));
      if (taskRows.length) {
        ops.push(client.from('planner_tasks').upsert(taskRows, { onConflict: 'user_id,id' }));
      }
      const removedTaskIds = Array.from(knownTaskIds).filter((id) => !currentTaskIdSet.has(id));
      if (removedTaskIds.length) {
        ops.push(client.from('planner_tasks').delete().eq('user_id', userId).in('id', removedTaskIds));
      }

      // 3. Workspace state (habits, habit_logs, countdowns, recurring_rules)
      ops.push(
        client.from('planner_workspace_state').upsert(
          {
            user_id: userId,
            habits: data.habits || [],
            habit_logs: data.habitLogs || {},
            countdowns: data.countdowns || [],
            recurring_rules: data.recurringRules || []
          },
          { onConflict: 'user_id' }
        )
      );

      const results = await Promise.all(ops);
      const firstErr = results.find((r) => r && r.error);
      if (firstErr) throw firstErr.error;

      knownRecordDates = currentDateSet;
      knownTaskIds = currentTaskIdSet;
      setSyncStatus('synced', 'บันทึกลง PostgreSQL เรียบร้อย');
    } catch (err) {
      setSyncStatus('error', err.message);
    }
  }

  async function pushTemplatesNow(tplState, explicitUserId) {
    const userId = explicitUserId || (await getActiveCloudUserId());
    if (!client || !userId || !tplState) return;
    try {
      setSyncStatus('syncing', 'บันทึก Templates...');
      const { error } = await client.from('planner_workspace_state').upsert(
        {
          user_id: userId,
          templates: tplState.templates || [],
          active_template_id: tplState.activeTemplateId || 'tpl_executive'
        },
        { onConflict: 'user_id' }
      );
      if (error) throw error;
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error', err.message);
    }
  }

  async function pushAlertPrefsNow(prefs, explicitUserId) {
    const userId = explicitUserId || (await getActiveCloudUserId());
    if (!client || !userId || !prefs) return;
    try {
      setSyncStatus('syncing', 'บันทึกการตั้งค่าแจ้งเตือน...');
      const { error } = await client.from('planner_workspace_state').upsert(
        {
          user_id: userId,
          alert_prefs: prefs
        },
        { onConflict: 'user_id' }
      );
      if (error) throw error;
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error', err.message);
    }
  }

  function schedulePushData(data) {
    if (suppressPush || !client) return;
    pendingDataSnapshot = JSON.parse(JSON.stringify(data));
    clearTimeout(pushTimerData);
    pushTimerData = setTimeout(() => {
      const snap = pendingDataSnapshot;
      pendingDataSnapshot = null;
      pushPlannerDataNow(snap);
    }, 420);
  }

  function schedulePushTemplates(tplState) {
    if (suppressPush || !client) return;
    pendingTplSnapshot = JSON.parse(JSON.stringify(tplState));
    clearTimeout(pushTimerTpl);
    pushTimerTpl = setTimeout(() => {
      const snap = pendingTplSnapshot;
      pendingTplSnapshot = null;
      pushTemplatesNow(snap);
    }, 420);
  }

  function schedulePushAlertPrefs(prefs) {
    if (suppressPush || !client) return;
    pendingAlertsSnapshot = JSON.parse(JSON.stringify(prefs));
    clearTimeout(pushTimerAlerts);
    pushTimerAlerts = setTimeout(() => {
      const snap = pendingAlertsSnapshot;
      pendingAlertsSnapshot = null;
      pushAlertPrefsNow(snap);
    }, 420);
  }

  async function pushScrapbookNow(sbData, explicitUserId) {
    const userId = explicitUserId || (await getActiveCloudUserId());
    if (!client || !userId || !sbData) return;
    try {
      setSyncStatus('syncing', 'กำลังบันทึก Scrapbook ลง PostgreSQL...');
      const ops = [];

      const validNotebooks = (sbData.notebooks || []).filter((n) => n && n.id && n.id !== 'all');
      const curNbSet = new Set(validNotebooks.map((n) => String(n.id)));
      if (validNotebooks.length) {
        ops.push(
          client.from('scrapbook_notebooks').upsert(
            validNotebooks.map((n) => ({
              user_id: userId,
              id: String(n.id),
              name: String(n.name || 'Untitled'),
              color: String(n.color || '#7c3aed')
            })),
            { onConflict: 'user_id,id' }
          )
        );
      }
      const removedNbs = Array.from(knownNotebookIds).filter((id) => !curNbSet.has(id));
      if (removedNbs.length) {
        ops.push(client.from('scrapbook_notebooks').delete().eq('user_id', userId).in('id', removedNbs));
      }

      const validItems = (sbData.items || []).filter((it) => it && it.id);
      const curItemSet = new Set(validItems.map((it) => String(it.id)));
      if (validItems.length) {
        ops.push(
          client.from('scrapbook_items').upsert(
            validItems.map((it, idx) => ({
              user_id: userId,
              id: String(it.id),
              notebook_id: String(it.notebookId || 'nb_proj'),
              card_type: ['note', 'mood', 'quote', 'link', 'spark'].includes(it.type) ? it.type : 'note',
              paper: ['white', 'butter', 'blush', 'mint', 'sky', 'lavender'].includes(it.paper) ? it.paper : 'butter',
              pinned: Boolean(it.pinned),
              title: String(it.title || ''),
              body: String(it.body || ''),
              url: String(it.url || ''),
              image_data: String(it.imageData || ''),
              gradient: String(it.gradient || ''),
              palette: Array.isArray(it.palette) ? it.palette : [],
              tags: Array.isArray(it.tags) ? it.tags : [],
              pos_x: Math.round(Number(it.x) || 40),
              pos_y: Math.round(Number(it.y) || 70),
              rotation: Number((Number(it.rot) || 0).toFixed(1)),
              sort_order: idx,
              created_date: String(it.date || '')
            })),
            { onConflict: 'user_id,id' }
          )
        );
      }
      const removedItems = Array.from(knownScrapItemIds).filter((id) => !curItemSet.has(id));
      if (removedItems.length) {
        ops.push(client.from('scrapbook_items').delete().eq('user_id', userId).in('id', removedItems));
      }

      const results = await Promise.all(ops);
      const firstErr = results.find((r) => r && r.error);
      if (firstErr) throw firstErr.error;

      knownNotebookIds = curNbSet;
      knownScrapItemIds = curItemSet;
      setSyncStatus('synced', 'บันทึก Scrapbook ลง PostgreSQL เรียบร้อย');
    } catch (err) {
      setSyncStatus('error', err.message);
    }
  }

  function schedulePushScrapbook(sbData) {
    if (suppressPush || !client) return;
    pendingScrapbookSnapshot = JSON.parse(JSON.stringify(sbData));
    clearTimeout(pushTimerScrapbook);
    pushTimerScrapbook = setTimeout(() => {
      const snap = pendingScrapbookSnapshot;
      pendingScrapbookSnapshot = null;
      pushScrapbookNow(snap);
    }, 420);
  }

  async function flushNow() {
    clearTimeout(pushTimerData);
    clearTimeout(pushTimerTpl);
    clearTimeout(pushTimerAlerts);
    clearTimeout(pushTimerScrapbook);
    const jobs = [];
    if (pendingDataSnapshot) {
      const s = pendingDataSnapshot;
      pendingDataSnapshot = null;
      jobs.push(pushPlannerDataNow(s));
    }
    if (pendingTplSnapshot) {
      const s = pendingTplSnapshot;
      pendingTplSnapshot = null;
      jobs.push(pushTemplatesNow(s));
    }
    if (pendingAlertsSnapshot) {
      const s = pendingAlertsSnapshot;
      pendingAlertsSnapshot = null;
      jobs.push(pushAlertPrefsNow(s));
    }
    if (pendingScrapbookSnapshot) {
      const s = pendingScrapbookSnapshot;
      pendingScrapbookSnapshot = null;
      jobs.push(pushScrapbookNow(s));
    }
    if (jobs.length) await Promise.all(jobs);
  }

  NE.Cloud = {
    SUPABASE_URL,
    isEnabled,
    getSyncState: () => syncState,
    setSyncStatus,
    auth: {
      getSessionUser,
      signUp,
      signIn,
      signOut,
      updateProfile,
      changePassword,
      deleteUserCloudData
    },
    sync: {
      pullAllForUser,
      schedulePushData,
      schedulePushTemplates,
      schedulePushAlertPrefs,
      schedulePushScrapbook,
      pushPlannerDataNow,
      pushTemplatesNow,
      pushAlertPrefsNow,
      pushScrapbookNow,
      flushNow
    }
  };
})(window);
