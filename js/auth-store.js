/**
 * auth-store.js
 * Client-side Multi-User Authentication & Profile Management Store
 * - Username / Password login & registration with salted SHA-256 hashing
 * - Per-user isolated localStorage namespaces (tasks, records, templates, alerts)
 * - Profile management (display name, avatar, color, bio, auto-calculated birth astro)
 * - Password change, account deletion, and full JSON account backup Export/Import
 */
(function (global) {
  'use strict';

  const NE = (global.NamEiang = global.NamEiang || {});
  const USERS_KEY = 'planora_users_v1';
  const SESSION_KEY = 'planora_session_v1';

  const AVATAR_CHOICES = ['🙂', '🦊', '🐱', '🦉', '🌿', '🚀', '✨', '💼', '🎨', '🧘', '🐉', '🌙'];
  const COLOR_CHOICES = ['#2563eb', '#0f766e', '#7c3aed', '#db2777', '#d97706', '#0f172a'];

  function uid() {
    return 'u_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  /**
   * Pure JS SHA-256 fallback (so password hashing works on HTTPS, localhost, AND offline file://)
   */
  function sha256Sync(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const result = [];
    const words = [];
    const bytes = [];
    // UTF-8 encode
    for (let i = 0; i < ascii.length; i++) {
      let c = ascii.charCodeAt(i);
      if (c < 128) bytes.push(c);
      else if (c < 2048) {
        bytes.push((c >> 6) | 192, (c & 63) | 128);
      } else {
        bytes.push((c >> 12) | 224, ((c >> 6) & 63) | 128, (c & 63) | 128);
      }
    }
    const bitLen = bytes.length * 8;
    const hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 0; i < bytes.length; i += 4) {
      words.push(
        ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0
      );
    }
    words.push(Math.floor(bitLen / maxWord));
    words.push(bitLen >>> 0);

    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16);
      for (let i = 16; i < 64; i++) {
        const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = hash;
      for (let i = 0; i < 64; i++) {
        const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + k[i] + w[i]) >>> 0;
        const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      hash[0] = (hash[0] + a) >>> 0;
      hash[1] = (hash[1] + b) >>> 0;
      hash[2] = (hash[2] + c) >>> 0;
      hash[3] = (hash[3] + d) >>> 0;
      hash[4] = (hash[4] + e) >>> 0;
      hash[5] = (hash[5] + f) >>> 0;
      hash[6] = (hash[6] + g) >>> 0;
      hash[7] = (hash[7] + h) >>> 0;
    }

    for (let i = 0; i < hash.length; i++) {
      result.push(hash[i].toString(16).padStart(8, '0'));
    }
    return result.join('');
  }

  function hashPassword(password, salt) {
    return sha256Sync(`planora::${salt}::${password}`);
  }

  function loadUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {
      // ignore
    }
    // Seed a default demo user so first-time visitors can test immediately or register their own
    const salt = 'demo_salt_v1';
    const demoUser = {
      id: 'u_demo',
      username: 'demo',
      passwordHash: hashPassword('123456', salt),
      salt,
      displayName: 'Demo Planner',
      email: 'demo@planora.app',
      avatar: '✨',
      avatarColor: '#2563eb',
      bio: 'วางแผนชีวิตอย่างมีสมดุล ผสานฤกษ์น่ำเอี๊ยง',
      birth: {
        birthDate: '1992-11-28',
        birthTime: '09:30',
        unknownTime: false,
        placeKey: 'bkk'
      },
      createdAt: new Date().toISOString()
    };
    const list = [demoUser];
    saveUsers(list);
    return list;
  }

  function saveUsers(list) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(list));
    } catch (_) {
      // ignore
    }
  }

  function getSessionUserId() {
    try {
      return localStorage.getItem(SESSION_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setSessionUserId(userId) {
    try {
      if (userId) localStorage.setItem(SESSION_KEY, userId);
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) {
      // ignore
    }
  }

  let activeCloudUser = null;

  function getCurrentUser() {
    if (activeCloudUser) return activeCloudUser;
    const id = getSessionUserId();
    if (!id) return null;
    const users = loadUsers();
    return users.find((u) => u.id === id) || null;
  }

  function isCloudEnabled() {
    return Boolean(NE.Cloud && NE.Cloud.isEnabled());
  }

  function isCloudUser() {
    return Boolean(activeCloudUser && activeCloudUser.isCloud);
  }

  function getUserStorageKey(suffix) {
    const user = getCurrentUser();
    const scope = user ? user.id : 'guest';
    return `planora_u_${scope}_${suffix}`;
  }

  function sanitizeUsername(raw) {
    return String(raw || '').trim().toLowerCase();
  }

  function register(input) {
    const username = sanitizeUsername(input.username);
    const password = String(input.password || '');
    const displayName = String(input.displayName || '').trim() || username;

    if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      return { ok: false, error: 'Username ต้องยาวอย่างน้อย 3 ตัวอักษร (a-z, 0-9, ., _, -)' };
    }
    if (password.length < 4) {
      return { ok: false, error: 'รหัสผ่านต้องยาวอย่างน้อย 4 ตัวอักษร' };
    }

    const users = loadUsers();
    if (users.some((u) => u.username === username)) {
      return { ok: false, error: `ชื่อผู้ใช้ "${username}" ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น` };
    }

    const salt = uid();
    const newUser = {
      id: uid(),
      username,
      passwordHash: hashPassword(password, salt),
      salt,
      displayName,
      email: String(input.email || '').trim(),
      avatar: input.avatar || '🙂',
      avatarColor: input.avatarColor || '#2563eb',
      bio: String(input.bio || '').trim(),
      birth: {
        birthDate: (input.birth && input.birth.birthDate) || '1992-11-28',
        birthTime: (input.birth && input.birth.birthTime) || '09:30',
        unknownTime: Boolean(input.birth && input.birth.unknownTime),
        placeKey: (input.birth && input.birth.placeKey) || 'bkk'
      },
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    saveUsers(users);
    setSessionUserId(newUser.id);
    return { ok: true, user: newUser };
  }

  function login(usernameRaw, passwordRaw) {
    const username = sanitizeUsername(usernameRaw);
    const password = String(passwordRaw || '');
    const users = loadUsers();
    const user = users.find((u) => u.username === username);
    if (!user) {
      return { ok: false, error: 'ไม่พบชื่อผู้ใช้นี้ในระบบ (ลองสมัครสมาชิกใหม่ หรือใช้ demo / 123456)' };
    }
    const candidate = hashPassword(password, user.salt);
    if (candidate !== user.passwordHash) {
      return { ok: false, error: 'รหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง' };
    }
    setSessionUserId(user.id);
    return { ok: true, user };
  }

  function logout() {
    setSessionUserId('');
  }

  function updateProfile(patch) {
    if (activeCloudUser) {
      const merged = {
        ...activeCloudUser,
        ...(patch.displayName !== undefined ? { displayName: String(patch.displayName).trim() || activeCloudUser.username } : {}),
        ...(patch.email !== undefined ? { email: String(patch.email).trim() } : {}),
        ...(patch.avatar !== undefined ? { avatar: patch.avatar } : {}),
        ...(patch.avatarColor !== undefined ? { avatarColor: patch.avatarColor } : {}),
        ...(patch.bio !== undefined ? { bio: String(patch.bio).trim() } : {}),
        ...(patch.birth !== undefined ? { birth: { ...activeCloudUser.birth, ...patch.birth } } : {})
      };
      activeCloudUser = merged;
      if (isCloudEnabled()) {
        NE.Cloud.auth.updateProfile(activeCloudUser.id, patch);
      }
      return { ok: true, user: activeCloudUser };
    }
    const cur = getCurrentUser();
    if (!cur) return { ok: false, error: 'ยังไม่ได้เข้าสู่ระบบ' };
    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === cur.id);
    if (idx < 0) return { ok: false, error: 'ไม่พบข้อมูลผู้ใช้' };

    const u = users[idx];
    if (patch.displayName !== undefined) u.displayName = String(patch.displayName).trim() || u.username;
    if (patch.email !== undefined) u.email = String(patch.email).trim();
    if (patch.avatar !== undefined) u.avatar = patch.avatar;
    if (patch.avatarColor !== undefined) u.avatarColor = patch.avatarColor;
    if (patch.bio !== undefined) u.bio = String(patch.bio).trim();
    if (patch.birth !== undefined) {
      u.birth = {
        ...u.birth,
        ...patch.birth
      };
    }

    users[idx] = u;
    saveUsers(users);
    return { ok: true, user: u };
  }

  function changePassword(oldPassword, newPassword) {
    const cur = getCurrentUser();
    if (!cur) return { ok: false, error: 'ยังไม่ได้เข้าสู่ระบบ' };
    if (String(newPassword || '').length < 4) {
      return { ok: false, error: 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 4 ตัวอักษร' };
    }
    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === cur.id);
    if (idx < 0) return { ok: false, error: 'ไม่พบข้อมูลผู้ใช้' };
    const u = users[idx];
    if (hashPassword(String(oldPassword || ''), u.salt) !== u.passwordHash) {
      return { ok: false, error: 'รหัสผ่านเดิมไม่ถูกต้อง' };
    }
    const newSalt = uid();
    u.salt = newSalt;
    u.passwordHash = hashPassword(String(newPassword), newSalt);
    users[idx] = u;
    saveUsers(users);
    return { ok: true };
  }

  function deleteCurrentAccount() {
    const cur = getCurrentUser();
    if (!cur) return { ok: false, error: 'ยังไม่ได้เข้าสู่ระบบ' };
    const users = loadUsers().filter((u) => u.id !== cur.id);
    saveUsers(users);
    // Clean up user-scoped localStorage keys
    try {
      const prefix = `planora_u_${cur.id}_`;
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch (_) {
      // ignore
    }
    logout();
    return { ok: true };
  }

  function exportAccountBackup() {
    const cur = getCurrentUser();
    if (!cur) return null;
    const prefix = `planora_u_${cur.id}_`;
    const scopedData = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) {
          scopedData[k.slice(prefix.length)] = JSON.parse(localStorage.getItem(k));
        }
      }
    } catch (_) {
      // ignore
    }
    return {
      format: 'planora-account-backup-v1',
      exportedAt: new Date().toISOString(),
      profile: {
        displayName: cur.displayName,
        email: cur.email,
        avatar: cur.avatar,
        avatarColor: cur.avatarColor,
        bio: cur.bio,
        birth: cur.birth
      },
      data: scopedData
    };
  }

  function importAccountBackup(backupObj) {
    const cur = getCurrentUser();
    if (!cur) return { ok: false, error: 'ยังไม่ได้เข้าสู่ระบบ' };
    if (!backupObj || backupObj.format !== 'planora-account-backup-v1') {
      return { ok: false, error: 'รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง' };
    }
    if (backupObj.profile) {
      updateProfile(backupObj.profile);
    }
    if (backupObj.data && typeof backupObj.data === 'object') {
      const prefix = `planora_u_${cur.id}_`;
      Object.keys(backupObj.data).forEach((suffix) => {
        try {
          localStorage.setItem(prefix + suffix, JSON.stringify(backupObj.data[suffix]));
        } catch (_) {
          // ignore
        }
      });
    }
    return { ok: true };
  }

  function listRegisteredUsernames() {
    return loadUsers().map((u) => ({
      username: u.username,
      displayName: u.displayName,
      avatar: u.avatar
    }));
  }

  /* ========================================================= */
  /* SUPABASE CLOUD ASYNC WRAPPERS (WITH LOCAL FALLBACK)       */
  /* ========================================================= */
  async function initSessionAsync() {
    if (isCloudEnabled()) {
      const cloudUser = await NE.Cloud.auth.getSessionUser();
      if (cloudUser) {
        activeCloudUser = cloudUser;
        return cloudUser;
      }
    }
    activeCloudUser = null;
    const localU = getCurrentUser();
    if (localU && NE.Cloud) {
      NE.Cloud.setSyncStatus('offline', 'โหมดบัญชีในเครื่อง (Local)');
    }
    return localU;
  }

  async function registerAsync(input) {
    if (isCloudEnabled()) {
      const res = await NE.Cloud.auth.signUp(input);
      if (!res.ok) return res;
      activeCloudUser = res.user;
      setSessionUserId('');
      await NE.Cloud.sync.pullAllForUser(res.user.id);
      return res;
    }
    return register(input);
  }

  async function loginAsync(usernameRaw, passwordRaw) {
    if (isCloudEnabled()) {
      const res = await NE.Cloud.auth.signIn(usernameRaw, passwordRaw);
      if (!res.ok) return res;
      activeCloudUser = res.user;
      setSessionUserId('');
      await NE.Cloud.sync.pullAllForUser(res.user.id);
      return res;
    }
    return login(usernameRaw, passwordRaw);
  }

  function loginLocalDemo() {
    activeCloudUser = null;
    const res = login('demo', '123456');
    if (res.ok && NE.Cloud) {
      NE.Cloud.setSyncStatus('offline', 'โหมดทดลอง Local (ไม่ซิงก์ Cloud)');
    }
    return res;
  }

  async function logoutAsync() {
    if (activeCloudUser && isCloudEnabled()) {
      await NE.Cloud.auth.signOut();
    }
    activeCloudUser = null;
    logout();
  }

  async function updateProfileAsync(patch) {
    if (activeCloudUser && isCloudEnabled()) {
      const res = await NE.Cloud.auth.updateProfile(activeCloudUser.id, patch);
      if (res.ok && res.user) {
        activeCloudUser = res.user;
      }
      return res;
    }
    return updateProfile(patch);
  }

  async function changePasswordAsync(oldPassword, newPassword) {
    if (activeCloudUser && isCloudEnabled()) {
      return NE.Cloud.auth.changePassword(activeCloudUser.username, oldPassword, newPassword);
    }
    return changePassword(oldPassword, newPassword);
  }

  async function deleteCurrentAccountAsync() {
    if (activeCloudUser && isCloudEnabled()) {
      const uidToRemove = activeCloudUser.id;
      const res = await NE.Cloud.auth.deleteUserCloudData(uidToRemove);
      activeCloudUser = null;
      logout();
      return res;
    }
    return deleteCurrentAccount();
  }

  NE.Auth = {
    AVATAR_CHOICES,
    COLOR_CHOICES,
    hashPassword,
    loadUsers,
    getCurrentUser,
    isCloudEnabled,
    isCloudUser,
    getUserStorageKey,
    register,
    login,
    logout,
    updateProfile,
    changePassword,
    deleteCurrentAccount,
    exportAccountBackup,
    importAccountBackup,
    listRegisteredUsernames,
    initSessionAsync,
    registerAsync,
    loginAsync,
    loginLocalDemo,
    logoutAsync,
    updateProfileAsync,
    changePasswordAsync,
    deleteCurrentAccountAsync
  };
})(window);
