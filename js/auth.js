// c:\Users\corde\Documents\Dust\js\auth.js
// Language: JavaScript (ES2020) / Cloudflare Pages Functions + Local PBKDF2 Fallback / Target: Dust Global Accounts

(function () {
  const TOKEN_KEY = 'dust_auth_token_v2';
  const LOCAL_USERS_KEY = 'dust_local_users_v2';
  const LOCAL_SESSION_KEY = 'dust_local_session_v2';

  let mode = 'cloud'; // 'cloud' (Cloudflare Pages D1) | 'local' (static preview fallback)

  function randomHex(bytes = 16) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function pbkdf2Hash(password, saltHex) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: enc.encode(saltHex), iterations: 100000, hash: 'SHA-256' },
      keyMat,
      256
    );
    return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function readLocalUsers() {
    try { return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '{}'); } catch (_) { return {}; }
  }
  function writeLocalUsers(obj) {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(obj));
  }

  async function apiFetch(path, options = {}) {
    const token = localStorage.getItem(TOKEN_KEY) || '';
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers['Authorization'] = 'Bearer ' + token;

    const res = await fetch(path, { ...options, headers });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw Object.assign(new Error('CLOUD_UNAVAILABLE'), { code: 'CLOUD_UNAVAILABLE' });
    }
    const data = await res.json();
    if (res.status === 503 && data?.error && /Database binding|DB unavailable/i.test(data.error)) {
      throw Object.assign(new Error('CLOUD_UNAVAILABLE'), { code: 'CLOUD_UNAVAILABLE' });
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    mode = 'cloud';
    return data;
  }

  async function register(usernameRaw, password) {
    const username = String(usernameRaw || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      throw new Error('Username must be 3–20 letters, numbers, or underscores.');
    }
    if (String(password || '').length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }

    try {
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      localStorage.setItem(TOKEN_KEY, data.token);
      return { user: data.user, mode: 'cloud' };
    } catch (err) {
      if (err.code !== 'CLOUD_UNAVAILABLE') throw err;
      // Static preview fallback (github.io / localhost without D1) — still real salted PBKDF2!
      mode = 'local';
      const users = readLocalUsers();
      if (users[username]) throw new Error('That username is already taken.');
      const salt = randomHex(16);
      const hash = await pbkdf2Hash(password, salt);
      const user = {
        username,
        nickname: username,
        bio: '',
        color1: '#f59e0b',
        color2: '#fb923c',
        created_at: Date.now()
      };
      users[username] = { ...user, password_hash: hash, password_salt: salt };
      writeLocalUsers(users);
      localStorage.setItem(LOCAL_SESSION_KEY, username);
      return { user, mode: 'local' };
    }
  }

  async function login(usernameRaw, password) {
    const username = String(usernameRaw || '').trim().toLowerCase();
    if (!username || !password) throw new Error('Enter your username and password.');

    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      localStorage.setItem(TOKEN_KEY, data.token);
      return { user: data.user, mode: 'cloud' };
    } catch (err) {
      if (err.code !== 'CLOUD_UNAVAILABLE') throw err;
      mode = 'local';
      const users = readLocalUsers();
      const rec = users[username];
      if (!rec) throw new Error('Incorrect username or password.');
      const cand = await pbkdf2Hash(password, rec.password_salt);
      if (cand !== rec.password_hash) throw new Error('Incorrect username or password.');
      localStorage.setItem(LOCAL_SESSION_KEY, username);
      const { password_hash, password_salt, ...safe } = rec;
      return { user: safe, mode: 'local' };
    }
  }

  async function getCurrentUser() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      try {
        const data = await apiFetch('/api/auth/me', { method: 'GET' });
        return { user: data.user, mode: 'cloud' };
      } catch (err) {
        if (err.code !== 'CLOUD_UNAVAILABLE') {
          localStorage.removeItem(TOKEN_KEY);
          return { user: null, mode: 'cloud' };
        }
      }
    }
    const localU = localStorage.getItem(LOCAL_SESSION_KEY);
    if (localU) {
      const users = readLocalUsers();
      if (users[localU]) {
        mode = 'local';
        const { password_hash, password_salt, ...safe } = users[localU];
        return { user: safe, mode: 'local' };
      }
    }
    return { user: null, mode };
  }

  async function updateProfile({ nickname, bio, color1, color2, avatar_url, banner_url, name_font }) {
    try {
      const data = await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ nickname, bio, color1, color2, avatar_url, banner_url, name_font })
      });
      return data.user;
    } catch (err) {
      if (err.code !== 'CLOUD_UNAVAILABLE') throw err;
      const u = localStorage.getItem(LOCAL_SESSION_KEY);
      const users = readLocalUsers();
      if (!u || !users[u]) throw new Error('Not signed in.');
      users[u].nickname = String(nickname || u).trim().slice(0, 24) || u;
      users[u].bio = String(bio || '').trim().slice(0, 300);
      users[u].color1 = color1 || users[u].color1;
      users[u].color2 = color2 || users[u].color2;
      if (avatar_url !== undefined) users[u].avatar_url = avatar_url;
      if (banner_url !== undefined) users[u].banner_url = banner_url;
      if (name_font) users[u].name_font = name_font;
      writeLocalUsers(users);
      const { password_hash, password_salt, ...safe } = users[u];
      return safe;
    }
  }

  async function changePassword(currentPassword, newPassword) {
    if (String(newPassword || '').length < 8) {
      throw new Error('New password must be at least 8 characters.');
    }
    try {
      await apiFetch('/api/auth/me', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      return true;
    } catch (err) {
      if (err.code !== 'CLOUD_UNAVAILABLE') throw err;
      const u = localStorage.getItem(LOCAL_SESSION_KEY);
      const users = readLocalUsers();
      if (!u || !users[u]) throw new Error('Not signed in.');
      const check = await pbkdf2Hash(currentPassword, users[u].password_salt);
      if (check !== users[u].password_hash) throw new Error('Current password is incorrect.');
      const newSalt = randomHex(16);
      users[u].password_salt = newSalt;
      users[u].password_hash = await pbkdf2Hash(newPassword, newSalt);
      writeLocalUsers(users);
      return true;
    }
  }

  async function logout() {
    try {
      if (localStorage.getItem(TOKEN_KEY)) {
        await apiFetch('/api/auth/me', { method: 'DELETE' });
      }
    } catch (_) {}
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(LOCAL_SESSION_KEY);
  }

  async function loadCloudData() {
    try {
      return await apiFetch('/api/data', { method: 'GET' });
    } catch (_) {
      return null;
    }
  }

  async function saveCloudData(payload) {
    try {
      return await apiFetch('/api/data', { method: 'PUT', body: JSON.stringify(payload) });
    } catch (_) {
      return null;
    }
  }

  async function fetchCloudChat(channel) {
    try {
      return await apiFetch('/api/chat?channel=' + encodeURIComponent(channel), { method: 'GET' });
    } catch (_) {
      return null;
    }
  }

  async function postCloudChat(payload) {
    try {
      return await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify(payload) });
    } catch (_) {
      return null;
    }
  }

  async function editCloudChat(id, text) {
    try {
      return await apiFetch('/api/chat', { method: 'PATCH', body: JSON.stringify({ id, text }) });
    } catch (_) {
      return null;
    }
  }

  async function deleteCloudChat(id) {
    try {
      return await apiFetch('/api/chat?id=' + encodeURIComponent(id), { method: 'DELETE' });
    } catch (_) {
      return null;
    }
  }

  window.DustAuth = {
    register,
    login,
    getCurrentUser,
    updateProfile,
    changePassword,
    logout,
    loadCloudData,
    saveCloudData,
    fetchCloudChat,
    postCloudChat,
    editCloudChat,
    deleteCloudChat,
    getMode: () => mode
  };
})();
