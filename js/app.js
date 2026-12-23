// c:\Users\corde\Documents\Dust\js\app.js
// Language: JavaScript (ES2020) / Browser SPA / Target: Dust Phase Two

(function () {
  const STORAGE_KEY = 'dust_state_v2';
  const TABS_STORAGE_KEY = 'dust_held_tabs_v2';

  const DEFAULT_FAVICON = './assets/logo.svg';

  const PRESET_ICONS = {
    classroom: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%2316a34a'/%3E%3Crect x='5' y='7' width='22' height='18' rx='2' fill='%2314532d' stroke='%23facc15' stroke-width='2'/%3E%3Ccircle cx='16' cy='14' r='3' fill='%23fff'/%3E%3Cpath d='M10 22c1.5-3 10.5-3 12 0' fill='%23fff'/%3E%3C/svg%3E",
    docs: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='5' y='2' width='22' height='28' rx='4' fill='%232563eb'/%3E%3Cpath d='M10 12h12M10 17h12M10 22h8' stroke='%23fff' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E",
    ixl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%2315803d'/%3E%3Ctext x='16' y='21' text-anchor='middle' font-family='sans-serif' font-weight='800' font-size='13' fill='%23fff'%3EIXL%3C/text%3E%3C/svg%3E",
    canvas: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23dc2626'/%3E%3Ccircle cx='16' cy='16' r='8' fill='none' stroke='%23fff' stroke-width='3' stroke-dasharray='4 3'/%3E%3C/svg%3E"
  };

  // Exact 4 search engines requested (Screenshot 2)
  const SEARCH_ENGINES = {
    duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
    google: { name: 'Google', url: 'https://www.google.com/search?q=' },
    bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
    brave: { name: 'Brave Search', url: 'https://search.brave.com/search?q=' }
  };

  const SHIELD_DESCS = {
    off: 'Content blocking is turned off.',
    basic: 'Blocks major ad networks and pop-up domains.',
    optimal: 'Adds path rules and hides empty ad slots.',
    complete: 'Strict tracker, telemetry, beacon, and third-party script blocking.'
  };

  const DEFAULT_STATE = {
    settings: {
      searchEngine: 'brave',
      wispServer: '',
      transport: 'epoxy', // 'epoxy' | 'libcurl'
      holdTabs: false,
      keepSiteLogins: false,
      preventClose: true,
      bgPreset: 'dots',
      cursorPreset: 'default',
      sfx: false,
      shieldLevel: 'optimal',
      blockedCount: 0,
      accent: 'ember',
      cloakTitle: 'Dust',
      cloakIcon: '',
      panicUrl: 'https://classroom.google.com'
    },
    scratchpad: '',
    gamePlays: {},
    gameSaves: {},
    recentGames: [],
    favoriteGames: [],
    likedTracks: ['golden-hour'],
    aiModel: 'Llama 3.3 70B',
    aiTokens: 0,
    aiTokensDay: '',
    aiChats: [],
    activeAiChatId: null,
    chatRooms: [],
    activeChannel: 'lobby',
    chatMessages: {
      lobby: [
        {
          id: 'm1',
          author: 'Dust System',
          handle: 'dust',
          color1: '#fde68a',
          color2: '#f59e0b',
          time: 'v2.0',
          text: 'Welcome to Dust Lobby. Use @username to get someone\'s attention.'
        }
      ],
      study: [
        {
          id: 's1',
          author: 'Study Hall',
          handle: 'dust',
          color1: '#38bdf8',
          color2: '#818cf8',
          time: 'Pinned',
          text: 'Share study notes, formulas, or homework tips here.'
        }
      ]
    }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        chatMessages: { ...DEFAULT_STATE.chatMessages, ...(parsed.chatMessages || {}) }
      };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  let state = loadState();
  let currentUser = null;
  let draftAvatarUrl = '';
  let draftBannerUrl = '';
  let allowUnloadOnce = false;

  // Prevent accidental tab close, reload, or redirect (browser native "Leave site?" prompt)
  function handleBeforeUnload(e) {
    if (allowUnloadOnce || !state.settings.preventClose) return undefined;
    e.preventDefault();
    e.returnValue = 'Leave site? Changes you made may not be saved.';
    return e.returnValue;
  }
  window.addEventListener('beforeunload', handleBeforeUnload);
  window.onbeforeunload = handleBeforeUnload;

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  let cloudSyncTimer = null;
  function scheduleCloudSync() {
    if (!currentUser) return;
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      window.DustAuth.saveCloudData({
        saves: state.gameSaves,
        favorites: state.favoriteGames,
        likedTracks: state.likedTracks,
        siteLogins: state.settings.keepSiteLogins ? { enabled: true, updatedAt: Date.now() } : {}
      });
    }, 600);
  }

  /* ==================== TOASTS ==================== */
  const toastStack = document.getElementById('toast-stack');
  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    toastStack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = '0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  /* ==================== ROUTER ==================== */
  const VALID_ROUTES = ['home', 'games', 'ai', 'chat', 'settings'];

  function navigate(route, opts = {}) {
    const clean = VALID_ROUTES.includes(route) ? route : 'home';

    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.dataset.view === clean);
    });
    document.querySelectorAll('.rail-item, .mobile-nav-item').forEach((link) => {
      link.classList.toggle('active', link.dataset.route === clean);
    });

    if (opts.settingsTab && clean === 'settings') {
      switchSettingsTab(opts.settingsTab);
    }
    if (clean === 'chat' && currentUser) {
      refreshCloudChat();
    }
    if (clean === 'settings') {
      renderGameSavesUI();
    }

    if (location.hash !== '#/' + clean) {
      history.replaceState(null, '', '#/' + clean);
    }
  }

  function syncRouteFromHash() {
    const raw = (location.hash || '#/home').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    navigate(VALID_ROUTES.includes(raw) ? raw : 'home');
  }

  window.addEventListener('hashchange', syncRouteFromHash);
  document.querySelectorAll('[data-route]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.route);
    });
  });
  document.querySelectorAll('[data-settings-tab]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate('settings', { settingsTab: el.dataset.settingsTab });
    });
  });

  /* ==================== THEME & CLOAK ==================== */
  function applyAccent(accent) {
    state.settings.accent = accent;
    document.documentElement.setAttribute('data-accent', accent);
    document.querySelectorAll('#accent-swatches .swatch').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.accent === accent);
    });
    applyCursorPreset(state.settings.cursorPreset || 'default');
    saveState();
  }

  let cursorStyleEl = null;
  function applyCursorPreset(preset) {
    const mode = ['dot', 'crosshair', 'prism'].includes(preset) ? preset : 'default';
    state.settings.cursorPreset = mode;
    document.querySelectorAll('#set-cursor-preset .seg-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === mode);
    });

    if (!cursorStyleEl) {
      cursorStyleEl = document.createElement('style');
      cursorStyleEl.id = 'dust-custom-cursor-style';
      document.head.appendChild(cursorStyleEl);
    }

    if (mode === 'default') {
      cursorStyleEl.textContent = '';
      return;
    }

    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#f59e0b';
    const light = getComputedStyle(document.documentElement).getPropertyValue('--accent-light').trim() || '#fde68a';
    const enc = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

    let baseCur = '';
    let ptrCur = '';

    if (mode === 'dot') {
      baseCur = `${enc(`<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'><circle cx='10' cy='10' r='5' fill='${accent}' fill-opacity='0.28'/><circle cx='10' cy='10' r='3.5' fill='${light}' stroke='#050507' stroke-width='1.2'/></svg>`)} 10 10, auto`;
      ptrCur = `${enc(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><circle cx='12' cy='12' r='8' fill='${accent}' fill-opacity='0.25' stroke='${light}' stroke-width='1.4'/><circle cx='12' cy='12' r='3.5' fill='${light}'/></svg>`)} 12 12, pointer`;
    } else if (mode === 'crosshair') {
      baseCur = `${enc(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><path d='M12 3v5M12 16v5M3 12h5M16 12h5' stroke='${light}' stroke-width='1.8' stroke-linecap='round'/><circle cx='12' cy='12' r='1.8' fill='${accent}'/></svg>`)} 12 12, crosshair`;
      ptrCur = `${enc(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><circle cx='12' cy='12' r='6.5' fill='none' stroke='${accent}' stroke-width='1.5'/><path d='M12 2v4M12 18v4M2 12h4M18 12h4' stroke='${light}' stroke-width='1.8' stroke-linecap='round'/><circle cx='12' cy='12' r='2' fill='${light}'/></svg>`)} 12 12, pointer`;
    } else if (mode === 'prism') {
      baseCur = `${enc(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><path d='M4 3l14 9-6.2 1.6L9.5 20 4 3z' fill='${accent}' stroke='#050507' stroke-width='1.5' stroke-linejoin='round'/><path d='M6.2 6.5l8 5.2-3.6.9-1.4 3.5-3-9.6z' fill='${light}' fill-opacity='0.7'/></svg>`)} 4 3, auto`;
      ptrCur = `${enc(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><path d='M4 3l14 9-6.2 1.6L9.5 20 4 3z' fill='${light}' stroke='#050507' stroke-width='1.5' stroke-linejoin='round'/></svg>`)} 4 3, pointer`;
    }

    cursorStyleEl.textContent = `
      html, body, * { cursor: ${baseCur}; }
      a, button, select, label, [role="button"], .game-card, .track-card, .cat-option, .swatch { cursor: ${ptrCur}; }
      input[type="text"], input[type="password"], input[type="url"], textarea { cursor: text; }
    `;
  }

  function applyCloak(title, iconUrl) {
    const finalTitle = (title || 'Dust').trim() || 'Dust';
    state.settings.cloakTitle = finalTitle;
    state.settings.cloakIcon = iconUrl || '';
    document.title = finalTitle;
    const fav = document.getElementById('dynamic-favicon');
    if (fav) fav.href = iconUrl || DEFAULT_FAVICON;

    const hubCloak = document.getElementById('hub-cloak-status');
    const setCloakLabel = document.getElementById('cloak-current-label');
    if (hubCloak) hubCloak.textContent = 'Tab: ' + finalTitle;
    if (setCloakLabel) setCloakLabel.textContent = `The tab shows "${finalTitle}".`;
    saveState();
  }

  /* ==================== MODALS & REAL GLOBAL AUTH ==================== */
  let authTabMode = 'register'; // 'login' | 'register'

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function openAuthModal(mode = 'register') {
    authTabMode = mode === 'login' ? 'login' : 'register';
    syncAuthModalMode();
    document.getElementById('auth-error').classList.add('hidden');
    document.getElementById('auth-password').value = '';
    openModal('auth-modal');
    setTimeout(() => document.getElementById('auth-username').focus(), 40);
  }

  function syncAuthModalMode() {
    const isReg = authTabMode === 'register';
    document.getElementById('auth-modal-title').textContent = isReg ? 'Create your account' : 'Sign in to Dust';
    document.getElementById('auth-submit-btn').textContent = isReg ? 'Create account' : 'Sign in';
    document.getElementById('auth-user-hint').textContent = isReg
      ? "3-20 letters, numbers or underscores. This can't be changed."
      : 'Enter your Dust username.';
    document.getElementById('auth-pw-hint').textContent = isReg ? 'At least 8 characters.' : 'Enter your account password.';
    document.getElementById('auth-password').autocomplete = isReg ? 'new-password' : 'current-password';
    document.querySelectorAll('#auth-mode-switch .seg-opt').forEach((b) => {
      b.classList.toggle('active', b.dataset.authTab === authTabMode);
    });
  }

  document.querySelectorAll('#auth-mode-switch .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      authTabMode = btn.dataset.authTab;
      document.getElementById('auth-error').classList.add('hidden');
      syncAuthModalMode();
    });
  });

  document.querySelectorAll('[data-open-auth]').forEach((btn) => {
    btn.addEventListener('click', () => openAuthModal(btn.dataset.openAuth));
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        if (backdrop.id === 'game-modal') window.DustGames.teardown();
        backdrop.classList.add('hidden');
      }
    });
  });

  document.getElementById('top-auth-btn').addEventListener('click', () => {
    if (currentUser) navigate('settings', { settingsTab: 'account' });
    else openAuthModal('login');
  });
  document.getElementById('rail-user-btn').addEventListener('click', () => {
    if (currentUser) navigate('settings', { settingsTab: 'account' });
    else openAuthModal('login');
  });

  document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('auth-error');
    const submitBtn = document.getElementById('auth-submit-btn');
    const username = document.getElementById('auth-username').value.trim();
    const password = document.getElementById('auth-password').value;

    errEl.classList.add('hidden');
    submitBtn.disabled = true;
    const origText = submitBtn.textContent;
    submitBtn.textContent = authTabMode === 'register' ? 'Creating...' : 'Signing in...';

    try {
      const res = authTabMode === 'register'
        ? await window.DustAuth.register(username, password)
        : await window.DustAuth.login(username, password);
      currentUser = res.user;
      await pullCloudUserData();
      syncAuthAndGates();
      closeModal('auth-modal');
      toast(
        authTabMode === 'register'
          ? `Welcome to Dust, @${currentUser.username}!`
          : `Signed in as @${currentUser.username}`
      );
    } catch (err) {
      errEl.textContent = err.message || 'Authentication failed.';
      errEl.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origText;
    }
  });

  async function pullCloudUserData() {
    if (!currentUser) return;
    const cloud = await window.DustAuth.loadCloudData();
    if (!cloud) return;
    if (cloud.saves && typeof cloud.saves === 'object') {
      state.gameSaves = { ...state.gameSaves, ...cloud.saves };
    }
    if (Array.isArray(cloud.favorites) && cloud.favorites.length) {
      state.favoriteGames = Array.from(new Set([...state.favoriteGames, ...cloud.favorites]));
    }
    if (Array.isArray(cloud.likedTracks) && cloud.likedTracks.length) {
      state.likedTracks = Array.from(new Set([...state.likedTracks, ...cloud.likedTracks]));
    }
    saveState();
    renderGames();
    renderGameSavesUI();
  }

  function syncAuthAndGates() {
    const signedIn = Boolean(currentUser);
    const topBtn = document.getElementById('top-auth-btn');
    const railAv = document.getElementById('rail-avatar');
    const railName = document.getElementById('rail-user-name');
    const railHandle = document.getElementById('rail-user-handle');
    const aiGreet = document.getElementById('ai-greeting');

    // Enforce account gate on AI Chat and Chat
    ['ai', 'chat'].forEach((section) => {
      document.getElementById('gate-' + section)?.classList.toggle('hidden', signedIn);
      document.getElementById('content-' + section)?.classList.toggle('hidden', !signedIn);
    });

    // Account settings panes
    document.getElementById('account-signed-out-card')?.classList.toggle('hidden', signedIn);
    document.getElementById('account-signed-in-wrap')?.classList.toggle('hidden', !signedIn);

    if (signedIn) {
      const initial = (currentUser.nickname || currentUser.username || 'D')[0].toUpperCase();
      topBtn.textContent = currentUser.nickname || currentUser.username;
      railAv.classList.add('signed');
      if (currentUser.avatar_url) {
        railAv.style.background = 'transparent';
        railAv.innerHTML = `<img src="${escapeHtml(currentUser.avatar_url)}" alt="" />`;
      } else {
        railAv.style.background = `linear-gradient(135deg, ${currentUser.color1}, ${currentUser.color2})`;
        railAv.textContent = initial;
      }
      railName.textContent = currentUser.nickname || currentUser.username;
      railHandle.textContent = '@' + currentUser.username;
      if (aiGreet) aiGreet.textContent = `What's up, ${currentUser.nickname || currentUser.username}?`;

      draftAvatarUrl = currentUser.avatar_url || '';
      draftBannerUrl = currentUser.banner_url || '';
      document.getElementById('set-nickname').value = currentUser.nickname || currentUser.username;
      document.getElementById('set-bio').value = currentUser.bio || '';
      document.getElementById('set-color-1').value = currentUser.color1 || '#f59e0b';
      document.getElementById('set-color-2').value = currentUser.color2 || '#fb923c';
      document.getElementById('set-name-font').value = currentUser.name_font || 'Inter';
      document.getElementById('account-signed-handle').textContent = '@' + currentUser.username;
      document.getElementById('auth-mode-pill').textContent =
        window.DustAuth.getMode() === 'cloud' ? 'Global Cloud Account' : 'Local Preview Auth';

      const isOwner = currentUser.username === 'trxinty';
      document.getElementById('owner-panel-card')?.classList.toggle('hidden', !isOwner);
      document.getElementById('owner-clear-chat-btn')?.classList.toggle('hidden', !isOwner);
      if (isOwner) loadOwnerUsers();

      updateProfilePreview();
      refreshCloudChat();
    } else {
      document.getElementById('owner-panel-card')?.classList.add('hidden');
      document.getElementById('owner-clear-chat-btn')?.classList.add('hidden');
      topBtn.textContent = 'Sign in';
      railAv.classList.remove('signed');
      railAv.style.background = '';
      railAv.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      railName.textContent = 'Sign in';
      railHandle.textContent = 'Dust account';
      if (aiGreet) aiGreet.textContent = "What's up?";
    }
  }

  function updateProfilePreview() {
    if (!currentUser) return;
    const nick = (document.getElementById('set-nickname')?.value || currentUser.nickname || currentUser.username).trim();
    const bio = (document.getElementById('set-bio')?.value || '').trim();
    const c1 = document.getElementById('set-color-1')?.value || currentUser.color1;
    const c2 = document.getElementById('set-color-2')?.value || currentUser.color2;
    const font = document.getElementById('set-name-font')?.value || currentUser.name_font || 'Inter';

    document.getElementById('set-color-1-hex').textContent = c1.toUpperCase();
    document.getElementById('set-color-2-hex').textContent = c2.toUpperCase();
    document.getElementById('set-bio-count').textContent = `${bio.length}/300`;

    const grad = `linear-gradient(135deg, ${c1}, ${c2})`;
    const banner = document.getElementById('preview-banner');
    banner.style.background = draftBannerUrl ? `url("${draftBannerUrl}") center/cover no-repeat` : grad;

    const av = document.getElementById('preview-avatar');
    const sav = document.getElementById('preview-sample-av');
    if (draftAvatarUrl) {
      av.style.background = 'transparent';
      av.innerHTML = `<img src="${escapeHtml(draftAvatarUrl)}" alt="" />`;
      sav.style.background = 'transparent';
      sav.innerHTML = `<img src="${escapeHtml(draftAvatarUrl)}" alt="" />`;
    } else {
      av.style.background = grad;
      av.textContent = (nick[0] || 'D').toUpperCase();
      sav.style.background = grad;
      sav.textContent = (nick[0] || 'D').toUpperCase();
    }

    const pName = document.getElementById('preview-name');
    const sName = document.getElementById('preview-sample-name');
    pName.textContent = nick;
    pName.style.color = c1;
    pName.style.fontFamily = `'${font}', sans-serif`;
    sName.textContent = nick;
    sName.style.color = c1;
    sName.style.fontFamily = `'${font}', sans-serif`;
    document.getElementById('preview-handle').textContent = `(@${currentUser.username})`;
    document.getElementById('preview-bio').textContent = bio || 'No bio yet.';
  }

  /* ==================== VIEW 1: BUILT-IN PROXY BROWSER (EPOXY & LIBCURL) ==================== */
  function updateClock() {
    const el = document.getElementById('hub-clock');
    if (el) el.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  updateClock();
  setInterval(updateClock, 15000);

  function resolveDestination(raw) {
    const q = raw.trim();
    if (!q) return null;
    const isUrl = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:\d+)?(\/.*)?$/.test(q);
    if (isUrl) return /^https?:\/\//i.test(q) ? q : 'https://' + q;
    const eng = SEARCH_ENGINES[state.settings.searchEngine] || SEARCH_ENGINES.brave;
    return eng.url + encodeURIComponent(q);
  }

  let browserTabs = [];
  let activeBrowserTabId = null;

  function persistTabsIfEnabled() {
    if (state.settings.holdTabs) {
      try { localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify({ browserTabs, activeBrowserTabId })); } catch (_) {}
    } else {
      localStorage.removeItem(TABS_STORAGE_KEY);
    }
  }

  function restoreHeldTabs() {
    if (!state.settings.holdTabs) return;
    try {
      const saved = JSON.parse(localStorage.getItem(TABS_STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.browserTabs) && saved.browserTabs.length) {
        browserTabs = saved.browserTabs;
        activeBrowserTabId = saved.activeBrowserTabId || browserTabs[0].id;
      }
    } catch (_) {}
  }

  async function applyProxyTransport(showToast = false) {
    const tName = state.settings.transport === 'libcurl' ? 'libcurl' : 'epoxy';
    const wisp = (state.settings.wispServer || '').trim();
    const res = await window.DustProxy.configureTransport(tName, wisp);

    const pretty = tName === 'libcurl' ? 'libcurl' : 'Epoxy';
    document.getElementById('hub-transport-label').textContent = 'Transport: ' + pretty;
    document.getElementById('browser-transport-badge').textContent = `${pretty} • Wisp`;
    document.querySelectorAll('#set-proxy-transport .seg-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === tName);
    });

    if (showToast) {
      toast(res.ok ? `Proxy switched to ${pretty}` : `${pretty} selected (connects over HTTPS)`);
    }
  }

  async function openInProxyStage(rawInput) {
    const destUrl = resolveDestination(rawInput);
    if (!destUrl) return;

    await applyProxyTransport(false);
    const id = 'bt_' + Date.now();
    const label = rawInput.trim().replace(/^https?:\/\//i, '').slice(0, 24);
    browserTabs.push({ id, url: destUrl, label });
    activeBrowserTabId = id;
    persistTabsIfEnabled();
    renderBrowserStage();
  }

  function renderBrowserStage() {
    const stage = document.getElementById('browser-stage');
    if (!browserTabs.length) {
      stage.classList.add('hidden');
      return;
    }
    stage.classList.remove('hidden');
    const list = document.getElementById('browser-tabs-list');
    list.innerHTML = '';

    const activeTab = browserTabs.find((t) => t.id === activeBrowserTabId) || browserTabs[0];
    activeBrowserTabId = activeTab.id;

    browserTabs.forEach((tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'b-tab' + (tab.id === activeBrowserTabId ? ' active' : '');
      btn.innerHTML = `<span>${escapeHtml(tab.label)}</span><span class="b-tab-close" data-close-tab="${tab.id}">&times;</span>`;
      btn.addEventListener('click', (e) => {
        if (e.target.dataset.closeTab) {
          browserTabs = browserTabs.filter((t) => t.id !== tab.id);
          persistTabsIfEnabled();
          renderBrowserStage();
          return;
        }
        activeBrowserTabId = tab.id;
        persistTabsIfEnabled();
        renderBrowserStage();
      });
      list.appendChild(btn);
    });

    document.getElementById('browser-url-input').value = activeTab.url;
    const proxiedSrc = window.DustProxy.encodeProxyUrl(activeTab.url);
    document.getElementById('browser-iframe').src = proxiedSrc;
  }

  // Hub search ALWAYS opens strictly inside Dust's built-in proxy browser
  document.getElementById('hub-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('hub-search-input');
    const val = input.value.trim();
    if (!val) return;
    openInProxyStage(val);
    input.value = '';
  });

  document.getElementById('browser-exit-btn').addEventListener('click', () => {
    if (!state.settings.holdTabs) {
      browserTabs = [];
      document.getElementById('browser-iframe').src = 'about:blank';
    }
    document.getElementById('browser-stage').classList.add('hidden');
  });

  document.getElementById('browser-new-tab').addEventListener('click', () => {
    const eng = SEARCH_ENGINES[state.settings.searchEngine] || SEARCH_ENGINES.brave;
    openInProxyStage(eng.url.replace(/\?q=$|search\?q=$/, ''));
  });
  document.getElementById('browser-back').addEventListener('click', () => {
    try { document.getElementById('browser-iframe').contentWindow.history.back(); } catch (_) {}
  });
  document.getElementById('browser-forward').addEventListener('click', () => {
    try { document.getElementById('browser-iframe').contentWindow.history.forward(); } catch (_) {}
  });
  document.getElementById('browser-reload').addEventListener('click', () => {
    const iframe = document.getElementById('browser-iframe');
    if (iframe.src) iframe.src = iframe.src;
  });
  document.getElementById('browser-fullscreen-btn').addEventListener('click', () => {
    const wrap = document.getElementById('browser-frame-wrap');
    if (document.fullscreenElement) document.exitFullscreen();
    else wrap.requestFullscreen?.();
  });
  document.getElementById('browser-url-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = document.getElementById('browser-url-input').value.trim();
    const url = resolveDestination(val);
    if (!url) return;
    const activeTab = browserTabs.find((t) => t.id === activeBrowserTabId);
    if (activeTab) {
      activeTab.url = url;
      activeTab.label = val.replace(/^https?:\/\//i, '').slice(0, 24);
      persistTabsIfEnabled();
      renderBrowserStage();
    }
  });

  // Shield Sync + Live Blocked Counter
  function syncShieldUI() {
    const lvl = state.settings.shieldLevel || 'optimal';
    const on = lvl !== 'off';
    document.getElementById('hub-shield-btn').classList.toggle('active', on);
    document.getElementById('browser-shield-btn').classList.toggle('active', on);
    document.getElementById('hub-shield-btn').title = `Shield: ${lvl.toUpperCase()} (click to cycle)`;
    document.getElementById('shield-desc-label').textContent = SHIELD_DESCS[lvl] || SHIELD_DESCS.optimal;
    document.getElementById('shield-blocked-count').textContent = (state.settings.blockedCount || 0).toLocaleString();
    document.querySelectorAll('#set-shield-level .seg-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === lvl);
    });
    window.DustProxy.setShieldLevel(lvl);
  }

  function cycleShield() {
    const order = ['off', 'basic', 'optimal', 'complete'];
    state.settings.shieldLevel = order[(order.indexOf(state.settings.shieldLevel) + 1) % order.length];
    saveState();
    syncShieldUI();
    toast(`Shield: ${state.settings.shieldLevel.toUpperCase()}`);
  }
  document.getElementById('hub-shield-btn').addEventListener('click', cycleShield);
  document.getElementById('browser-shield-btn').addEventListener('click', cycleShield);

  window.DustProxy.onBlocked(() => {
    state.settings.blockedCount = (state.settings.blockedCount || 0) + 1;
    saveState();
    const el = document.getElementById('shield-blocked-count');
    if (el) el.textContent = state.settings.blockedCount.toLocaleString();
  });

  /* ==================== QUICK STUDY TOOLS (HUB) ==================== */
  const toolDrawer = document.getElementById('tool-drawer');
  const toolTitle = document.getElementById('tool-drawer-title');
  const toolBody = document.getElementById('tool-drawer-body');
  let activeTool = null;
  let pomoSeconds = 25 * 60;
  let pomoTimer = null;
  let calcExpr = '';

  const formatMMSS = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  function renderToolDrawer(tool) {
    if (activeTool === tool && !toolDrawer.classList.contains('hidden')) {
      toolDrawer.classList.add('hidden');
      activeTool = null;
      document.querySelectorAll('[data-open-tool]').forEach((b) => b.classList.remove('active'));
      return;
    }
    activeTool = tool;
    toolDrawer.classList.remove('hidden');
    document.querySelectorAll('[data-open-tool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.openTool === tool);
    });

    if (tool === 'pomodoro') {
      toolTitle.textContent = 'Focus Timer (Pomodoro)';
      toolBody.innerHTML = `
        <div class="pomo-display" id="pomo-display">${formatMMSS(pomoSeconds)}</div>
        <div class="pomo-controls">
          <button type="button" class="ember-btn" id="pomo-toggle">${pomoTimer ? 'Pause' : 'Start'}</button>
          <button type="button" class="ghost-btn" id="pomo-25">25m Focus</button>
          <button type="button" class="ghost-btn" id="pomo-5">5m Break</button>
          <button type="button" class="ghost-btn" id="pomo-reset">Reset</button>
        </div>`;
      const disp = document.getElementById('pomo-display');
      const tog = document.getElementById('pomo-toggle');
      tog.addEventListener('click', () => {
        if (pomoTimer) { clearInterval(pomoTimer); pomoTimer = null; tog.textContent = 'Start'; }
        else {
          tog.textContent = 'Pause';
          pomoTimer = setInterval(() => {
            if (pomoSeconds > 0) {
              pomoSeconds--;
              const d = document.getElementById('pomo-display');
              if (d) d.textContent = formatMMSS(pomoSeconds);
            } else { clearInterval(pomoTimer); pomoTimer = null; toast('Focus session complete!'); }
          }, 1000);
        }
      });
      document.getElementById('pomo-25').addEventListener('click', () => { clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 25 * 60; disp.textContent = formatMMSS(pomoSeconds); tog.textContent = 'Start'; });
      document.getElementById('pomo-5').addEventListener('click', () => { clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 5 * 60; disp.textContent = formatMMSS(pomoSeconds); tog.textContent = 'Start'; });
      document.getElementById('pomo-reset').addEventListener('click', () => { clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 25 * 60; disp.textContent = formatMMSS(pomoSeconds); tog.textContent = 'Start'; });
    } else if (tool === 'notes') {
      toolTitle.textContent = 'Quick Scratchpad (auto-saved)';
      toolBody.innerHTML = `<textarea class="scratch-area" id="scratch-input" placeholder="Jot down homework notes, due dates, or formulas..."></textarea><div class="scratch-foot"><span id="scratch-chars">0 characters</span><button type="button" class="inline-accent-btn" id="scratch-clear">Clear</button></div>`;
      const area = document.getElementById('scratch-input');
      const count = document.getElementById('scratch-chars');
      area.value = state.scratchpad || '';
      count.textContent = `${area.value.length} characters`;
      area.addEventListener('input', () => { state.scratchpad = area.value; count.textContent = `${area.value.length} characters`; saveState(); });
      document.getElementById('scratch-clear').addEventListener('click', () => { area.value = ''; state.scratchpad = ''; count.textContent = '0 characters'; saveState(); });
    } else if (tool === 'calc') {
      toolTitle.textContent = 'Quick Calculator';
      const keys = ['7','8','9','/','4','5','6','*','1','2','3','-','0','.','C','+','(',')','⌫','='];
      toolBody.innerHTML = `<div class="calc-display" id="calc-display">${calcExpr || '0'}</div><div class="calc-grid" id="calc-grid"></div>`;
      const grid = document.getElementById('calc-grid');
      const disp = document.getElementById('calc-display');
      keys.forEach((k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'calc-key' + ('/*-+()'.includes(k) ? ' op' : '') + (k === '=' ? ' eq' : '');
        b.textContent = k;
        b.addEventListener('click', () => {
          if (k === 'C') calcExpr = '';
          else if (k === '⌫') calcExpr = calcExpr.slice(0, -1);
          else if (k === '=') {
            try {
              if (/^[0-9+\-*/().\s]+$/.test(calcExpr)) {
                const res = Function('"use strict";return (' + calcExpr + ')')();
                calcExpr = Number.isFinite(res) ? String(Math.round(res * 1e8) / 1e8) : 'Error';
              }
            } catch (_) { calcExpr = 'Error'; }
          } else {
            if (calcExpr === 'Error') calcExpr = '';
            calcExpr += k;
          }
          disp.textContent = calcExpr || '0';
        });
        grid.appendChild(b);
      });
    }
  }

  document.querySelectorAll('[data-open-tool]').forEach((btn) => btn.addEventListener('click', () => renderToolDrawer(btn.dataset.openTool)));
  document.getElementById('close-tool-drawer').addEventListener('click', () => {
    toolDrawer.classList.add('hidden'); activeTool = null;
    document.querySelectorAll('[data-open-tool]').forEach((b) => b.classList.remove('active'));
  });
  document.getElementById('hub-disguise-quick').addEventListener('click', () => openModal('disguise-modal'));
  document.getElementById('footer-cloak-btn').addEventListener('click', () => openModal('disguise-modal'));
  document.getElementById('footer-shortcuts').addEventListener('click', () => openCmdPalette());

  /* ==================== VIEW 2: 921 GAMES CATALOG (REAL COVERS) ==================== */
  const gamesGrid = document.getElementById('games-grid');
  const PAGE_SIZE = 60;
  let filteredGames = [];
  let renderedCount = 0;
  let activeGame = null;
  let activeGameProxied = false;
  let selectedCategory = 'all';

  // Global real game stats (plays, likes, dislikes) from Cloudflare D1 /api/games
  let globalGameStats = {};
  const CLIENT_ID_KEY = 'dust_client_id_v1';
  function getClientId() {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = 'cid_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  }

  function getGameStat(gameId) {
    const s = globalGameStats[gameId];
    if (s) return s;
    return { plays: state.gamePlays[gameId] || 0, likes: 0, dislikes: 0 };
  }

  function computeRatingPct(likes, dislikes) {
    const total = likes + dislikes;
    if (!total) return null;
    return Math.round((likes / total) * 100);
  }

  async function fetchGlobalGameStats() {
    try {
      const token = localStorage.getItem('dust_auth_token_v2') || '';
      const headers = token ? { Authorization: 'Bearer ' + token } : {};
      const res = await fetch('/api/games?clientId=' + encodeURIComponent(getClientId()), { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.stats) {
        globalGameStats = data.stats;
        if (data.myVotes) {
          state.gameVotes = { ...(state.gameVotes || {}), ...data.myVotes };
        }
        renderGames();
        syncDockMeta();
      }
    } catch (_) {}
  }

  async function postGameStat(payload) {
    try {
      const token = localStorage.getItem('dust_auth_token_v2') || '';
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = 'Bearer ' + token;
      const res = await fetch('/api/games', {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...payload, clientId: getClientId() })
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.stats && payload.gameId) {
        globalGameStats[payload.gameId] = data.stats;
      }
      return data;
    } catch (_) {
      return null;
    }
  }

  function renderCategoryDropdown() {
    const all = window.DustGames.getCatalog();
    const counts = {};
    all.forEach((g) => { counts[g.category] = (counts[g.category] || 0) + 1; });

    const orderedCats = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const menu = document.getElementById('games-cat-menu');
    const label = document.getElementById('games-cat-label');
    if (!menu || !label) return;

    label.textContent = selectedCategory === 'all' ? 'All categories' : selectedCategory;
    menu.innerHTML = '';

    const items = [['all', 'All categories', all.length], ...orderedCats.map(([c, n]) => [c, c, n])];
    items.forEach(([val, text, count]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-option' + (selectedCategory === val ? ' active' : '');
      btn.innerHTML = `<span>${escapeHtml(text)}</span><span class="cat-count">${count.toLocaleString()}${selectedCategory === val ? ' ✓' : ''}</span>`;
      btn.addEventListener('click', () => {
        selectedCategory = val;
        menu.classList.add('hidden');
        renderCategoryDropdown();
        renderGames();
      });
      menu.appendChild(btn);
    });
  }

  document.getElementById('games-cat-trigger').addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('games-cat-menu').classList.toggle('hidden');
  });
  window.addEventListener('click', () => {
    document.getElementById('games-cat-menu')?.classList.add('hidden');
    document.getElementById('dock-more-menu')?.classList.add('hidden');
  });

  function makeGameCard(g) {
    const card = document.createElement('div');
    card.className = 'game-card';

    const monogram = g.title
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => (w[0] || '').toUpperCase())
      .join('');

    const posterHtml = `
      <div class="game-poster-fallback" style="background:${window.DustGames.posterBackground(g.title)}">
        <span class="poster-monogram">${escapeHtml(monogram)}</span>
        <span class="poster-title">${escapeHtml(g.title)}</span>
        <span class="poster-cat">${escapeHtml(g.category)}</span>
      </div>`;

    card.innerHTML = `
      ${posterHtml}
      ${g.thumb ? `<img class="game-thumb-img" src="${escapeHtml(g.thumb)}" alt="${escapeHtml(g.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` : ''}
      <button type="button" class="game-fav-btn ${g.faved ? 'faved' : ''}" title="Favorite">${g.faved ? '★' : '☆'}</button>
      <div class="game-overlay">
        <strong>${escapeHtml(g.title)}</strong>
        <div class="game-overlay-meta">
          <span>▶ ${g.totalPlays.toLocaleString()}</span>
          ${g.ratingPct !== null ? `<span class="star">👍 ${g.ratingPct}%</span>` : `<span>${escapeHtml(g.category)}</span>`}
        </div>
      </div>
    `;

    const img = card.querySelector('.game-thumb-img');
    if (img) img.addEventListener('error', () => img.remove());

    card.querySelector('.game-fav-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavoriteGame(g.id);
    });

    card.addEventListener('click', () => launchGame(g, false));
    return card;
  }

  function toggleFavoriteGame(gameId) {
    if (state.favoriteGames.includes(gameId)) {
      state.favoriteGames = state.favoriteGames.filter((id) => id !== gameId);
    } else {
      state.favoriteGames.push(gameId);
    }
    saveState();
    scheduleCloudSync();
    renderGames();
    syncDockMeta();
  }

  function appendNextGameBatch() {
    const frag = document.createDocumentFragment();
    const slice = filteredGames.slice(renderedCount, renderedCount + PAGE_SIZE);
    slice.forEach((g) => frag.appendChild(makeGameCard(g)));
    gamesGrid.appendChild(frag);
    renderedCount += slice.length;
    document.getElementById('games-load-more-wrap').classList.toggle('hidden', renderedCount >= filteredGames.length);
  }

  function renderGames() {
    const all = window.DustGames.getCatalog();
    const q = (document.getElementById('games-search').value || '').trim().toLowerCase();
    const sort = document.getElementById('games-sort').value;

    let list = all.map((g) => {
      const st = getGameStat(g.id);
      const likes = st.likes || 0;
      const dislikes = st.dislikes || 0;
      const ratingPct = computeRatingPct(likes, dislikes);
      return {
        ...g,
        totalPlays: st.plays || 0,
        likes,
        dislikes,
        ratingPct,
        ratingScore: likes - dislikes,
        faved: state.favoriteGames.includes(g.id)
      };
    });

    if (q) list = list.filter((g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q));
    if (selectedCategory !== 'all') list = list.filter((g) => g.category === selectedCategory);

    if (sort === 'popular') {
      list.sort((a, b) => b.totalPlays - a.totalPlays || a.title.localeCompare(b.title));
    } else if (sort === 'rating') {
      list.sort((a, b) =>
        b.ratingScore - a.ratingScore ||
        (b.ratingPct ?? -1) - (a.ratingPct ?? -1) ||
        b.likes - a.likes ||
        b.totalPlays - a.totalPlays
      );
    } else if (sort === 'recent') {
      const recentOrder = new Map((state.recentGames || []).map((id, idx) => [id, idx]));
      list = list.filter((g) => recentOrder.has(g.id));
      list.sort((a, b) => recentOrder.get(a.id) - recentOrder.get(b.id));
    } else if (sort === 'az') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sort === 'favorites') {
      list = list.filter((g) => g.faved);
      list.sort((a, b) => b.totalPlays - a.totalPlays || a.title.localeCompare(b.title));
    }

    const totalGlobalPlays = Object.values(globalGameStats).reduce((sum, s) => sum + (s.plays || 0), 0);
    document.getElementById('games-total-count').textContent = all.length.toLocaleString();
    document.getElementById('games-total-plays').textContent = totalGlobalPlays.toLocaleString();
    document.getElementById('games-shown-count').textContent = `${list.length.toLocaleString()} shown`;

    renderFeaturedAndRecentGames(all);

    filteredGames = list;
    renderedCount = 0;
    gamesGrid.innerHTML = '';

    if (!list.length) {
      gamesGrid.innerHTML = '<p class="empty-hint">No games matched those filters.</p>';
      document.getElementById('games-load-more-wrap').classList.add('hidden');
      return;
    }
    appendNextGameBatch();
  }

  function syncDockMeta() {
    if (!activeGame) return;
    const st = getGameStat(activeGame.id);
    document.getElementById('dock-game-title').textContent = activeGame.title;
    document.getElementById('dock-game-plays').textContent = `▶ ${(st.plays || 0).toLocaleString()} plays`;

    const faved = state.favoriteGames.includes(activeGame.id);
    const favBtn = document.getElementById('dock-fav-btn');
    favBtn.textContent = faved ? '♥' : '♡';
    favBtn.classList.toggle('active', faved);

    const votes = state.gameVotes || (state.gameVotes = {});
    const v = votes[activeGame.id] || 0;
    document.getElementById('dock-like-btn').classList.toggle('active', v === 1);
    document.getElementById('dock-dislike-btn').classList.toggle('active', v === -1);
    document.getElementById('dock-like-count').textContent = (st.likes || 0).toLocaleString();
    document.getElementById('dock-dislike-count').textContent = (st.dislikes || 0).toLocaleString();
    document.getElementById('game-proxy-btn').classList.toggle('active', activeGameProxied);
  }

  function closeGameStage() {
    window.DustGames.teardown();
    document.getElementById('game-stage-container').innerHTML = '';
    document.getElementById('game-player-stage').classList.add('hidden');
    activeGame = null;
  }

  function renderFeaturedAndRecentGames(all) {
    const featRow = document.getElementById('games-featured-row');
    if (featRow && all.length) {
      // 1) Most Played globally (fallback to Dust Chess)
      const byPlays = [...all].sort((a, b) => (getGameStat(b.id).plays || 0) - (getGameStat(a.id).plays || 0));
      const mostPlayed = (getGameStat(byPlays[0]?.id).plays || 0) > 0
        ? byPlays[0]
        : (all.find((g) => g.id === 'ohg-chess') || byPlays[0]);

      // 2) Game of the Day (deterministic daily pick from EST date)
      const dayKey = getTodayEST().replace(/-/g, '');
      const seed = Number(dayKey) || 20261223;
      const gotdPool = all.filter((g) => g.thumb);
      const gotd = gotdPool.length ? gotdPool[seed % gotdPool.length] : all[seed % all.length];

      const makeFeatured = (game, badgeLabel, subLabel) => {
        const card = document.createElement('div');
        card.className = 'featured-game-card';
        const bgStyle = game.thumb
          ? `background-image:url('${escapeHtml(game.thumb)}')`
          : `background:${window.DustGames.posterBackground(game.title)}`;
        card.innerHTML = `
          <div class="featured-bg" style="${bgStyle}"></div>
          <div class="featured-scrim"></div>
          <div class="featured-info">
            <span class="featured-pill">${escapeHtml(badgeLabel)}</span>
            <strong>${escapeHtml(game.title)}</strong>
            <small>${escapeHtml(subLabel)}</small>
          </div>
          <span class="featured-play">▶</span>`;
        card.addEventListener('click', () => launchGame(game, false));
        return card;
      };

      featRow.innerHTML = '';
      if (mostPlayed) {
        const mp = getGameStat(mostPlayed.id).plays || 0;
        featRow.appendChild(makeFeatured(mostPlayed, 'Most played', `${mostPlayed.category} / ${mp.toLocaleString()} plays`));
      }
      if (gotd) {
        const gp = getGameStat(gotd.id).plays || 0;
        featRow.appendChild(makeFeatured(gotd, 'Game of the day', `${gotd.category} / ${gp.toLocaleString()} plays`));
      }
    }

    const recentWrap = document.getElementById('games-recent-wrap');
    const recentStrip = document.getElementById('games-recent-strip');
    if (recentWrap && recentStrip) {
      const ids = Array.isArray(state.recentGames) ? state.recentGames : [];
      const recentList = ids
        .map((id) => all.find((g) => g.id === id))
        .filter(Boolean)
        .slice(0, 5)
        .map((g) => {
          const st = getGameStat(g.id);
          return {
            ...g,
            totalPlays: st.plays || 0,
            ratingPct: computeRatingPct(st.likes || 0, st.dislikes || 0),
            faved: state.favoriteGames.includes(g.id)
          };
        });
      recentWrap.classList.toggle('hidden', recentList.length === 0);
      recentStrip.innerHTML = '';
      recentList.forEach((g) => recentStrip.appendChild(makeGameCard(g)));
    }
  }

  document.getElementById('clear-recent-btn')?.addEventListener('click', () => {
    state.recentGames = [];
    saveState();
    renderGames();
    toast('Cleared recently played');
  });

  function launchGame(game, useProxy = false) {
    activeGame = game;
    activeGameProxied = useProxy;
    state.gamePlays[game.id] = (state.gamePlays[game.id] || 0) + 1;
    state.recentGames = [game.id, ...(state.recentGames || []).filter((id) => id !== game.id)].slice(0, 12);
    // Optimistically increment local view of global play count
    const cur = getGameStat(game.id);
    globalGameStats[game.id] = { ...cur, plays: (cur.plays || 0) + 1 };

    state.gameSaves[game.id] = {
      title: game.title,
      lastPlayed: Date.now(),
      plays: state.gamePlays[game.id]
    };
    saveState();
    scheduleCloudSync();
    syncDockMeta();
    renderGames();

    // Persist real global play count to Cloudflare D1
    postGameStat({ action: 'play', gameId: game.id }).then(() => {
      syncDockMeta();
      renderGames();
    });

    document.getElementById('game-player-stage').classList.remove('hidden');
    window.DustGames.launchInStage(game, document.getElementById('game-stage-container'), {
      useProxy
    });
  }

  async function submitGameVote(targetVote) {
    if (!activeGame) return;
    const gameId = activeGame.id;
    state.gameVotes = state.gameVotes || {};
    const prev = state.gameVotes[gameId] || 0;
    const next = prev === targetVote ? 0 : targetVote;
    state.gameVotes[gameId] = next;

    // Optimistic global counter update
    const cur = getGameStat(gameId);
    const likes = Math.max(0, (cur.likes || 0) + (next === 1 ? 1 : 0) - (prev === 1 ? 1 : 0));
    const dislikes = Math.max(0, (cur.dislikes || 0) + (next === -1 ? 1 : 0) - (prev === -1 ? 1 : 0));
    globalGameStats[gameId] = { ...cur, likes, dislikes };
    saveState();
    syncDockMeta();
    renderGames();

    const res = await postGameStat({ action: 'vote', gameId, vote: next });
    if (res && res.stats) {
      syncDockMeta();
      renderGames();
    }
  }

  document.getElementById('games-load-more-btn').addEventListener('click', appendNextGameBatch);
  document.getElementById('close-game-stage').addEventListener('click', closeGameStage);
  document.getElementById('dock-fav-btn').addEventListener('click', () => { if (activeGame) toggleFavoriteGame(activeGame.id); });
  document.getElementById('dock-like-btn').addEventListener('click', () => submitGameVote(1));
  document.getElementById('dock-dislike-btn').addEventListener('click', () => submitGameVote(-1));
  document.getElementById('game-restart-btn').addEventListener('click', () => {
    if (activeGame) launchGame(activeGame, activeGameProxied);
  });
  document.getElementById('game-proxy-btn').addEventListener('click', async () => {
    if (!activeGame) return;
    await applyProxyTransport(false);
    launchGame(activeGame, !activeGameProxied);
    toast(activeGameProxied ? 'Routed via Dust Proxy' : 'Switched to direct mode');
  });
  document.getElementById('game-fullscreen-btn').addEventListener('click', () => {
    const stage = document.getElementById('game-stage-container');
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen?.();
  });
  document.getElementById('dock-more-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('dock-more-menu').classList.toggle('hidden');
  });
  document.getElementById('dock-share-chat').addEventListener('click', () => {
    if (!activeGame) return;
    const title = activeGame.title;
    closeGameStage();
    navigate('chat');
    if (currentUser) {
      const inp = document.getElementById('chat-input');
      inp.value = `Playing ${title} on Dust!`;
      inp.focus();
    }
  });
  document.getElementById('dock-copy-link').addEventListener('click', () => {
    if (!activeGame) return;
    navigator.clipboard?.writeText(location.origin + '/#/games');
    toast(`Copied link for ${activeGame.title}`);
  });
  document.getElementById('dock-open-newtab').addEventListener('click', () => {
    if (!activeGame) return;
    window.open(activeGame.url, '_blank', 'noopener,noreferrer');
  });

  document.getElementById('random-game-btn').addEventListener('click', () => {
    const list = filteredGames.length ? filteredGames : window.DustGames.getCatalog();
    if (!list.length) return;
    launchGame(list[Math.floor(Math.random() * list.length)], false);
  });

  ['games-search', 'games-sort'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderGames);
    document.getElementById(id).addEventListener('change', renderGames);
  });

  // Infinite scroll trigger when browsing Games
  window.addEventListener('scroll', () => {
    if (!document.getElementById('view-games').classList.contains('active')) return;
    if (renderedCount >= filteredGames.length) return;
    if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 500) {
      appendNextGameBatch();
    }
  }, { passive: true });

  /* ==================== VIEW 3: AI CHAT (CLOUDFLARE WORKERS AI) ==================== */
  const VALID_AI_MODELS = ['Llama 3.3 70B', 'Llama 3.1 8B Fast', 'Qwen 2.5 Coder 32B'];
  let aiBusy = false;
  let aiTypeTimer = null;

  function stopAiTyping() {
    if (aiTypeTimer) {
      clearTimeout(aiTypeTimer);
      aiTypeTimer = null;
    }
  }

  function renderAiMarkdown(raw) {
    const src = String(raw || '');
    const codeBlocks = [];
    let text = src.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push({ lang: (lang || 'code').trim(), code: code.replace(/\n$/, '') });
      return `@@DUSTCODE_${idx}@@`;
    });

    text = escapeHtml(text);
    text = text.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    text = text.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

    const lines = text.split('\n');
    let html = '';
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { html += '</ul>'; inUl = false; }
      if (inOl) { html += '</ol>'; inOl = false; }
    };

    for (const line of lines) {
      const codeMatch = line.trim().match(/^@@DUSTCODE_(\d+)@@$/);
      if (codeMatch) {
        closeLists();
        const blk = codeBlocks[Number(codeMatch[1])];
        html += `<div class="ai-code-block"><div class="ai-code-head"><span>${escapeHtml(blk.lang)}</span><button type="button" class="ai-copy-btn">Copy</button></div><pre><code>${escapeHtml(blk.code)}</code></pre></div>`;
      } else if (/^[-*•]\s+/.test(line.trim())) {
        if (inOl) { html += '</ol>'; inOl = false; }
        if (!inUl) { html += '<ul>'; inUl = true; }
        html += `<li>${line.trim().replace(/^[-*•]\s+/, '')}</li>`;
      } else if (/^\d+\.\s+/.test(line.trim())) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (!inOl) { html += '<ol>'; inOl = true; }
        html += `<li>${line.trim().replace(/^\d+\.\s+/, '')}</li>`;
      } else if (!line.trim()) {
        closeLists();
      } else {
        closeLists();
        html += `<p>${line.replace(/^#{1,3}\s+/, '<strong>')}${/^#{1,3}\s+/.test(line) ? '</strong>' : ''}</p>`;
      }
    }
    closeLists();
    return html || '<p></p>';
  }

  function wireAiCopyButtons(container) {
    container.querySelectorAll('.ai-copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.closest('.ai-code-block')?.querySelector('code')?.textContent || '';
        navigator.clipboard?.writeText(code);
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
      });
    });
  }

  function typeAiReply(chat, fullText) {
    stopAiTyping();
    const msg = { role: 'assistant', text: '' };
    chat.messages.push(msg);
    state.aiTokens += Math.round(fullText.length * 1.3);
    saveState();

    renderAi();
    const msgsEl = document.getElementById('ai-messages');
    const bubbles = msgsEl ? msgsEl.querySelectorAll('.ai-msg.assistant .ai-bubble') : [];
    const bubble = bubbles[bubbles.length - 1];
    if (bubble) bubble.classList.add('typing');

    let idx = 0;
    const len = fullText.length;
    const stepSize = len > 1200 ? 6 : len > 600 ? 4 : len > 220 ? 2 : 1;
    const delayMs = len > 1200 ? 12 : len > 400 ? 14 : 18;

    function tick() {
      if (state.activeAiChatId !== chat.id) {
        msg.text = fullText;
        saveState();
        aiTypeTimer = null;
        return;
      }
      idx = Math.min(len, idx + stepSize);
      msg.text = fullText.slice(0, idx);
      if (bubble) {
        bubble.textContent = msg.text;
        msgsEl.scrollTop = msgsEl.scrollHeight;
      }
      if (idx < len) {
        aiTypeTimer = setTimeout(tick, delayMs);
      } else {
        if (bubble) {
          bubble.classList.remove('typing');
          bubble.classList.add('ai-md');
          bubble.innerHTML = renderAiMarkdown(fullText);
          wireAiCopyButtons(bubble);
        }
        aiTypeTimer = null;
        saveState();
      }
    }

    tick();
  }

  function getTodayEST() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (_) {
      return new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
    }
  }

  function syncAiTokenResetEST() {
    const today = getTodayEST();
    if (state.aiTokensDay !== today) {
      state.aiTokens = 0;
      state.aiTokensDay = today;
      saveState();
    }
  }

  function renderAi() {
    syncAiTokenResetEST();
    if (!VALID_AI_MODELS.includes(state.aiModel)) state.aiModel = 'Llama 3.3 70B';
    document.getElementById('ai-model-label').textContent = state.aiModel;
    document.getElementById('ai-token-count').textContent = `${state.aiTokens.toLocaleString()} / 1,000,000`;
    document.getElementById('ai-quota-fill').style.width = `${Math.min(100, Math.max(1, (state.aiTokens / 1000000) * 100))}%`;

    const list = document.getElementById('ai-chat-list');
    list.innerHTML = '';
    if (!state.aiChats.length) {
      list.innerHTML = '<p class="empty-hint">Your chats will be listed here.</p>';
    } else {
      state.aiChats.forEach((c) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chat-history-item' + (c.id === state.activeAiChatId ? ' active' : '');
        btn.innerHTML = `<strong>${escapeHtml(c.title)}</strong><small>${escapeHtml(c.updated)}</small><span class="ai-del-btn" data-del-ai="${escapeHtml(c.id)}" title="Delete chat">&times;</span>`;
        btn.addEventListener('click', (e) => {
          if (e.target.dataset.delAi) {
            e.stopPropagation();
            stopAiTyping();
            state.aiChats = state.aiChats.filter((x) => x.id !== c.id);
            if (state.activeAiChatId === c.id) state.activeAiChatId = state.aiChats[0]?.id || null;
            saveState();
            renderAi();
            toast('Chat deleted');
            return;
          }
          state.activeAiChatId = c.id;
          saveState();
          renderAi();
        });
        list.appendChild(btn);
      });
    }

    const activeChat = state.aiChats.find((c) => c.id === state.activeAiChatId);
    const emptyEl = document.getElementById('ai-empty-state');
    const msgsEl = document.getElementById('ai-messages');

    if (!activeChat || !activeChat.messages.length) {
      emptyEl.classList.remove('hidden');
      msgsEl.classList.add('hidden');
    } else {
      emptyEl.classList.add('hidden');
      msgsEl.classList.remove('hidden');
      msgsEl.innerHTML = '';
      activeChat.messages.forEach((m) => {
        const row = document.createElement('div');
        row.className = 'ai-msg ' + m.role;
        row.innerHTML = m.role === 'assistant'
          ? `<span class="ai-avatar">✦</span><div class="ai-bubble ai-md">${renderAiMarkdown(m.text)}</div>`
          : `<div class="ai-bubble">${escapeHtml(m.text)}</div>`;
        msgsEl.appendChild(row);
      });
      wireAiCopyButtons(msgsEl);
      if (aiBusy) {
        const thinking = document.createElement('div');
        thinking.className = 'ai-msg assistant';
        thinking.innerHTML = `<span class="ai-avatar">✦</span><div class="ai-bubble" style="color:var(--text-muted);">Thinking with ${escapeHtml(state.aiModel)}...</div>`;
        msgsEl.appendChild(thinking);
      }
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
  }

  async function sendAiMessage(text) {
    if (!currentUser) return openAuthModal('login');
    const clean = text.trim();
    if (!clean || aiBusy) return;

    let chat = state.aiChats.find((c) => c.id === state.activeAiChatId);
    if (!chat) {
      chat = { id: 'ai_' + Date.now(), title: clean.slice(0, 32), updated: 'now', messages: [] };
      state.aiChats.unshift(chat);
      state.activeAiChatId = chat.id;
    }

    chat.messages.push({ role: 'user', text: clean });
    chat.updated = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    aiBusy = true;
    saveState();
    renderAi();

    let replyToType = null;
    try {
      const token = localStorage.getItem('dust_auth_token_v2') || '';
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {})
        },
        body: JSON.stringify({ model: state.aiModel, messages: chat.messages })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `AI error (${res.status})`);
      replyToType = data.reply || 'No response returned.';
      state.aiTokens += Math.round(clean.length * 1.3);
    } catch (err) {
      replyToType = `Error: ${err.message || 'Could not reach Dust AI.'}`;
    } finally {
      aiBusy = false;
      saveState();
      if (replyToType !== null) {
        typeAiReply(chat, replyToType);
      } else {
        renderAi();
      }
    }
  }

  const aiModelMenu = document.getElementById('ai-model-menu');
  document.getElementById('ai-model-btn').addEventListener('click', (e) => { e.stopPropagation(); aiModelMenu.classList.toggle('hidden'); });
  aiModelMenu.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => { state.aiModel = b.dataset.model; aiModelMenu.classList.add('hidden'); saveState(); renderAi(); });
  });
  window.addEventListener('click', () => aiModelMenu.classList.add('hidden'));
  document.getElementById('ai-new-chat-btn').addEventListener('click', () => { stopAiTyping(); state.activeAiChatId = null; saveState(); renderAi(); document.getElementById('ai-input').focus(); });
  document.querySelectorAll('.prompt-card').forEach((card) => card.addEventListener('click', () => sendAiMessage(card.dataset.prompt)));
  const aiInput = document.getElementById('ai-input');
  document.getElementById('ai-composer-form').addEventListener('submit', (e) => { e.preventDefault(); sendAiMessage(aiInput.value); aiInput.value = ''; });
  aiInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAiMessage(aiInput.value); aiInput.value = ''; } });

  /* ==================== VIEW 5: GLOBAL CHAT (ACCOUNT GATED) ==================== */
  let chatPollTimer = null;

  function startChatPolling() {
    if (chatPollTimer) return;
    chatPollTimer = setInterval(() => {
      if (currentUser && document.getElementById('view-chat').classList.contains('active')) {
        refreshCloudChat();
      }
    }, 3500);
  }

  let dmChannels = [];
  let dmMetaMap = {};
  const DM_SEEN_KEY = 'dust_dm_seen_v1';
  function getDmSeenMap() {
    try { return JSON.parse(localStorage.getItem(DM_SEEN_KEY) || '{}'); } catch (_) { return {}; }
  }
  function markDmSeen(ch, ts) {
    const map = getDmSeenMap();
    map[ch] = Math.max(map[ch] || 0, ts || Date.now());
    try { localStorage.setItem(DM_SEEN_KEY, JSON.stringify(map)); } catch (_) {}
    syncUnreadDmBadge();
  }
  function isDmUnread(ch) {
    if (!ch || ch === state.activeChannel && document.getElementById('view-chat')?.classList.contains('active')) return false;
    const lastAt = dmMetaMap[ch] || 0;
    const seenAt = getDmSeenMap()[ch] || 0;
    return lastAt > seenAt;
  }
  function syncUnreadDmBadge() {
    const anyUnread = dmChannels.some((ch) => isDmUnread(ch));
    document.getElementById('rail-dm-badge')?.classList.toggle('hidden', !anyUnread);
  }

  function makeDmChannel(u1, u2) {
    const pair = [String(u1).toLowerCase(), String(u2).toLowerCase()].sort();
    return `dm:${pair[0]}:${pair[1]}`;
  }

  function getDmPartner(channel) {
    if (!channel || !channel.startsWith('dm:') || !currentUser) return null;
    const parts = channel.split(':');
    if (parts.length !== 3) return null;
    return parts[1] === currentUser.username ? parts[2] : parts[1];
  }

  async function refreshCloudChat() {
    if (!currentUser) return;
    const data = await window.DustAuth.fetchCloudChat(state.activeChannel);
    if (data) {
      document.getElementById('chat-sync-status').textContent = 'global live';
      if (Array.isArray(data.rooms)) state.chatRooms = data.rooms;
      if (Array.isArray(data.dmChannels)) {
        dmChannels = Array.from(new Set([...dmChannels, ...data.dmChannels]));
      }
      if (Array.isArray(data.dmMeta)) {
        const hadUnread = dmChannels.some((ch) => isDmUnread(ch));
        data.dmMeta.forEach((m) => { dmMetaMap[m.channel] = m.lastAt || 0; });
        const nowUnread = dmChannels.some((ch) => isDmUnread(ch));
        if (!hadUnread && nowUnread) window.DustSFX?.notify();
        syncUnreadDmBadge();
      }
      if (Array.isArray(data.messages)) {
        const nextMsgs = data.messages.map((m) => ({
          ...m,
          time: new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        }));
        const prev = state.chatMessages[state.activeChannel] || [];
        const changed = prev.length !== nextMsgs.length || (prev[prev.length - 1]?.id !== nextMsgs[nextMsgs.length - 1]?.id);
        state.chatMessages[state.activeChannel] = nextMsgs;
        if (state.activeChannel.startsWith('dm:') && nextMsgs.length && document.getElementById('view-chat')?.classList.contains('active')) {
          markDmSeen(state.activeChannel, nextMsgs[nextMsgs.length - 1].createdAt || Date.now());
        }
        if (changed) renderChat();
      }
    } else {
      document.getElementById('chat-sync-status').textContent = 'local preview';
    }
  }

  function renderChat() {
    const roomsList = document.getElementById('custom-rooms-list');
    roomsList.innerHTML = '';
    if (!state.chatRooms.length) {
      roomsList.innerHTML = '<p class="empty-hint">No custom rooms yet.</p>';
    } else {
      state.chatRooms.forEach((r) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'channel-item' + (state.activeChannel === r.id ? ' active' : '');
        btn.innerHTML = `<span class="chan-badge">#</span><span class="chan-meta"><strong>${escapeHtml(r.name)}</strong><small>${escapeHtml(r.topic || 'custom room')}</small></span>`;
        btn.addEventListener('click', () => { state.activeChannel = r.id; saveState(); renderChat(); refreshCloudChat(); });
        roomsList.appendChild(btn);
      });
    }

    // Direct Messages sidebar list
    const dmListEl = document.getElementById('dm-list');
    if (dmListEl) {
      dmListEl.innerHTML = '';
      if (!dmChannels.length) {
        dmListEl.innerHTML = '<p class="empty-hint">No DMs yet.</p>';
      } else {
        dmChannels.forEach((ch) => {
          const partner = getDmPartner(ch) || ch;
          const unread = isDmUnread(ch);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'channel-item' + (state.activeChannel === ch ? ' active' : '');
          btn.innerHTML = `<span class="chan-badge">@</span><span class="chan-meta"><strong>@${escapeHtml(partner)}</strong><small>${unread ? 'new message' : 'direct message'}</small></span>${unread ? '<span class="dm-unread-pill"></span>' : ''}`;
          btn.addEventListener('click', () => {
            state.activeChannel = ch;
            markDmSeen(ch, dmMetaMap[ch] || Date.now());
            saveState();
            renderChat();
            refreshCloudChat();
          });
          dmListEl.appendChild(btn);
        });
      }
    }

    document.querySelectorAll('.channel-group .channel-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.channel === state.activeChannel);
    });

    let activeName = 'Lobby';
    let activeTopic = "Everyone on DUST. Use @username to get someone's attention.";
    let activeIcon = '#';
    if (state.activeChannel === 'study') {
      activeName = 'Study Hall';
      activeTopic = 'Drop study notes, formulas, and assignment checklists.';
      activeIcon = '✦';
    } else if (state.activeChannel.startsWith('dm:')) {
      const partner = getDmPartner(state.activeChannel) || 'user';
      activeName = '@' + partner;
      activeTopic = 'Private direct message conversation.';
      activeIcon = '@';
    } else if (state.activeChannel !== 'lobby') {
      const room = state.chatRooms.find((r) => r.id === state.activeChannel);
      if (room) { activeName = room.name; activeTopic = room.topic || 'Custom room.'; }
    }

    document.getElementById('chat-active-icon').textContent = activeIcon;
    document.getElementById('chat-active-name').textContent = activeName;
    document.getElementById('chat-active-topic').textContent = activeTopic;
    document.getElementById('chat-input').placeholder = state.activeChannel.startsWith('dm:')
      ? `Message ${activeName}...`
      : `Message #${activeName}...`;

    const feed = document.getElementById('chat-feed');
    feed.innerHTML = '';
    const msgs = state.chatMessages[state.activeChannel] || [];
    msgs.forEach((m) => {
      const row = document.createElement('div');
      row.className = 'chat-msg';
      const grad = `linear-gradient(135deg, ${m.color1 || '#f59e0b'}, ${m.color2 || '#fb923c'})`;
      const avInner = m.avatar_url
        ? `<img src="${escapeHtml(m.avatar_url)}" alt="" />`
        : escapeHtml((m.author || 'D')[0].toUpperCase());
      const fontCss = m.name_font ? `font-family:'${escapeHtml(m.name_font)}', sans-serif;` : '';
      let mediaHtml = '';
      if (m.media_url && m.media_type === 'image') {
        mediaHtml = `<div class="chat-msg-media"><img src="${escapeHtml(m.media_url)}" alt="Shared image" loading="lazy" /></div>`;
      } else if (m.media_url && m.media_type === 'video') {
        mediaHtml = `<div class="chat-msg-media"><video src="${escapeHtml(m.media_url)}" controls playsinline preload="metadata"></video></div>`;
      }
      const isMine = currentUser && m.handle === currentUser.username;
      const isOwner = currentUser && currentUser.username === 'trxinty';
      const isMsgOwner = m.handle === 'trxinty';
      const ownerTag = isMsgOwner ? `<span class="owner-badge">OWNER</span>` : '';

      const actionBtns = [];
      if (isMine) actionBtns.push(`<button type="button" class="msg-act-btn edit" data-edit-msg="${escapeHtml(m.id)}">Edit</button>`);
      if (isMine || isOwner) actionBtns.push(`<button type="button" class="msg-act-btn del" data-del-msg="${escapeHtml(m.id)}">Delete</button>`);
      if (isOwner && !isMsgOwner && m.handle !== 'dust') {
        actionBtns.push(`<button type="button" class="msg-act-btn del" data-ban-user="${escapeHtml(m.handle)}">Ban</button>`);
      }
      const actionsHtml = actionBtns.length ? `<span class="chat-msg-actions">${actionBtns.join('')}</span>` : '';

      row.innerHTML = `
        <div class="chat-msg-av" style="background:${m.avatar_url ? 'transparent' : grad}">${avInner}</div>
        <div style="flex:1;min-width:0;">
          <div class="chat-msg-head">
            <span class="chat-msg-name" style="color:${m.color1 || '#f59e0b'};${fontCss}">${escapeHtml(m.author)}</span>${ownerTag}
            <span class="chat-msg-handle">@${escapeHtml(m.handle)}</span>
            <span class="chat-msg-time">${escapeHtml(m.time || '')}</span>
            ${actionsHtml}
          </div>
          ${m.text ? `<div class="chat-msg-text">${escapeHtml(m.text)}</div>` : ''}
          ${mediaHtml}
        </div>`;

      row.querySelector('[data-edit-msg]')?.addEventListener('click', async () => {
        const next = prompt('Edit your message:', m.text || '');
        if (next === null) return;
        const clean = next.trim();
        if (!clean) return;
        await window.DustAuth.editCloudChat(m.id, clean);
        m.text = clean;
        saveState();
        renderChat();
        toast('Message edited');
      });
      row.querySelector('[data-del-msg]')?.addEventListener('click', async () => {
        await window.DustAuth.deleteCloudChat(m.id);
        state.chatMessages[state.activeChannel] = (state.chatMessages[state.activeChannel] || []).filter((x) => x.id !== m.id);
        saveState();
        renderChat();
        toast('Message deleted');
      });
      row.querySelector('[data-ban-user]')?.addEventListener('click', async () => {
        if (!confirm(`Ban @${m.handle}? They will be signed out and blocked.`)) return;
        const ok = await ownerAction({ action: 'ban', username: m.handle });
        if (ok) toast(`Banned @${m.handle}`);
      });
      feed.appendChild(row);
    });
    feed.scrollTop = feed.scrollHeight;
  }

  let pendingChatMedia = null; // { url, type, name }
  function clearChatMedia() {
    pendingChatMedia = null;
    document.getElementById('chat-media-input').value = '';
    document.getElementById('chat-attach-preview').classList.add('hidden');
    document.getElementById('chat-attach-thumb').innerHTML = '';
  }

  document.getElementById('chat-media-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast('File too large — keep images/videos under 4 MB');
      clearChatMedia();
      return;
    }
    const isVid = file.type.startsWith('video/');
    const isImg = file.type.startsWith('image/');
    if (!isImg && !isVid) {
      toast('Only images, GIFs, and videos are supported');
      clearChatMedia();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      pendingChatMedia = { url: String(reader.result), type: isVid ? 'video' : 'image', name: file.name };
      document.getElementById('chat-attach-name').textContent = file.name;
      document.getElementById('chat-attach-thumb').innerHTML = isVid
        ? `<video src="${pendingChatMedia.url}" muted></video>`
        : `<img src="${pendingChatMedia.url}" alt="" />`;
      document.getElementById('chat-attach-preview').classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('chat-attach-clear').addEventListener('click', clearChatMedia);

  document.querySelectorAll('.channel-group .channel-item').forEach((btn) => {
    btn.addEventListener('click', () => { state.activeChannel = btn.dataset.channel; saveState(); renderChat(); refreshCloudChat(); });
  });

  document.getElementById('chat-composer-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return openAuthModal('login');
    const inp = document.getElementById('chat-input');
    const txt = inp.value.trim();
    const media = pendingChatMedia;
    if (!txt && !media) return;
    inp.value = '';
    clearChatMedia();

    const payload = {
      channel: state.activeChannel,
      text: txt,
      media_url: media ? media.url : '',
      media_type: media ? media.type : ''
    };
    const posted = await window.DustAuth.postCloudChat(payload);
    if (posted && posted.message) {
      await refreshCloudChat();
      return;
    }

    if (!state.chatMessages[state.activeChannel]) state.chatMessages[state.activeChannel] = [];
    state.chatMessages[state.activeChannel].push({
      id: 'cm_' + Date.now(),
      author: currentUser.nickname || currentUser.username,
      handle: currentUser.username,
      color1: currentUser.color1,
      color2: currentUser.color2,
      avatar_url: currentUser.avatar_url || '',
      name_font: currentUser.name_font || 'Inter',
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      text: txt,
      media_url: payload.media_url,
      media_type: payload.media_type
    });
    saveState();
    renderChat();
  });

  /* ==================== OWNER CONTROLS (@trxinty ONLY) ==================== */
  async function ownerAction(payload) {
    const token = localStorage.getItem('dust_auth_token_v2') || '';
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {})
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      return true;
    } catch (err) {
      toast(err.message || 'Owner action failed');
      return false;
    }
  }

  async function loadOwnerUsers() {
    const listEl = document.getElementById('owner-users-list');
    if (!listEl || !currentUser || currentUser.username !== 'trxinty') return;
    const token = localStorage.getItem('dust_auth_token_v2') || '';
    try {
      const res = await fetch('/api/admin', {
        headers: token ? { Authorization: 'Bearer ' + token } : {}
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load users');
      const users = data.users || [];
      listEl.innerHTML = '';
      if (!users.length) {
        listEl.innerHTML = '<p class="empty-hint">No accounts found.</p>';
        return;
      }
      users.forEach((u) => {
        const isSelf = u.username === 'trxinty';
        const isBanned = Number(u.banned) === 1;
        const row = document.createElement('div');
        row.className = 'owner-user-row' + (isBanned ? ' banned' : '');
        row.innerHTML = `
          <div class="owner-user-meta">
            <strong style="color:${escapeHtml(u.color1 || '#f59e0b')}">${escapeHtml(u.nickname || u.username)}</strong>
            <small>@${escapeHtml(u.username)}${isSelf ? ' (owner)' : ''}${isBanned ? ' • BANNED' : ''}</small>
          </div>
          ${isSelf ? '' : `<button type="button" class="${isBanned ? 'ghost-btn' : 'danger-btn'} sm-btn">${isBanned ? 'Unban' : 'Ban'}</button>`}
        `;
        if (!isSelf) {
          row.querySelector('button').addEventListener('click', async () => {
            const ok = await ownerAction({ action: isBanned ? 'unban' : 'ban', username: u.username });
            if (ok) {
              toast(isBanned ? `Unbanned @${u.username}` : `Banned @${u.username}`);
              loadOwnerUsers();
            }
          });
        }
        listEl.appendChild(row);
      });
    } catch (err) {
      listEl.innerHTML = `<p class="empty-hint">${escapeHtml(err.message || 'Owner panel unavailable')}</p>`;
    }
  }

  document.getElementById('owner-refresh-users-btn')?.addEventListener('click', () => { loadOwnerUsers(); loadOwnerReports(); });

  async function loadOwnerReports() {
    const listEl = document.getElementById('owner-reports-list');
    if (!listEl || !currentUser || currentUser.username !== 'trxinty') return;
    const token = localStorage.getItem('dust_auth_token_v2') || '';
    try {
      const res = await fetch('/api/reports', {
        headers: token ? { Authorization: 'Bearer ' + token } : {}
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load reports');
      const items = data.reports || [];
      listEl.innerHTML = '';
      if (!items.length) {
        listEl.innerHTML = '<p class="empty-hint">No requests or bug reports yet.</p>';
        return;
      }
      items.forEach((r) => {
        const row = document.createElement('div');
        row.className = 'owner-user-row';
        row.innerHTML = `
          <div class="owner-user-meta" style="min-width:0;">
            <div><span class="report-badge ${escapeHtml(r.kind)}">${escapeHtml(r.kind)}</span><strong>${escapeHtml(r.title)}</strong></div>
            <small>@${escapeHtml(r.username)}${r.details ? ' — ' + escapeHtml(r.details) : ''}</small>
          </div>
          <button type="button" class="ghost-btn sm-btn">Dismiss</button>`;
        row.querySelector('button').addEventListener('click', async () => {
          await fetch('/api/reports?id=' + encodeURIComponent(r.id), {
            method: 'DELETE',
            headers: token ? { Authorization: 'Bearer ' + token } : {}
          });
          row.remove();
          toast('Report dismissed');
        });
        listEl.appendChild(row);
      });
    } catch (_) {
      listEl.innerHTML = '<p class="empty-hint">Reports unavailable.</p>';
    }
  }

  // Game Request / Bug Report modal
  let reportKind = 'request';
  document.getElementById('open-report-btn')?.addEventListener('click', () => {
    reportKind = 'request';
    document.querySelectorAll('#report-kind-switch .seg-opt').forEach((b) => b.classList.toggle('active', b.dataset.val === 'request'));
    document.getElementById('report-title-input').value = '';
    document.getElementById('report-details-input').value = '';
    openModal('report-modal');
    setTimeout(() => document.getElementById('report-title-input').focus(), 40);
  });
  document.querySelectorAll('#report-kind-switch .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      reportKind = btn.dataset.val;
      document.querySelectorAll('#report-kind-switch .seg-opt').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
  document.getElementById('report-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('report-title-input').value.trim();
    const details = document.getElementById('report-details-input').value.trim();
    if (!title) return;
    const token = localStorage.getItem('dust_auth_token_v2') || '';
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {})
        },
        body: JSON.stringify({ kind: reportKind, title, details })
      });
      if (!res.ok) throw new Error('Could not send');
      closeModal('report-modal');
      window.DustSFX?.pop();
      toast(reportKind === 'bug' ? 'Bug report sent!' : 'Game request sent!');
      if (currentUser && currentUser.username === 'trxinty') loadOwnerReports();
    } catch (_) {
      toast('Could not submit report right now');
    }
  });
  document.getElementById('owner-clear-chat-btn')?.addEventListener('click', async () => {
    if (!confirm(`Clear all messages in #${state.activeChannel}?`)) return;
    const ok = await ownerAction({ action: 'clear_channel', channel: state.activeChannel });
    if (ok) {
      state.chatMessages[state.activeChannel] = [];
      renderChat();
      toast('Channel cleared');
    }
  });

  // Direct Messages (DMs) modal + user search
  async function searchDmUsers(query) {
    const resEl = document.getElementById('dm-search-results');
    if (!resEl || !currentUser) return;
    const token = localStorage.getItem('dust_auth_token_v2') || '';
    try {
      const res = await fetch('/api/chat?action=search_users&q=' + encodeURIComponent(query || ''), {
        headers: token ? { Authorization: 'Bearer ' + token } : {}
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');
      const users = data.users || [];
      resEl.innerHTML = '';
      if (!users.length) {
        resEl.innerHTML = '<p class="empty-hint">No matching users found.</p>';
        return;
      }
      users.forEach((u) => {
        const row = document.createElement('div');
        row.className = 'owner-user-row';
        row.innerHTML = `
          <div class="owner-user-meta">
            <strong style="color:${escapeHtml(u.color1 || '#f59e0b')}">${escapeHtml(u.nickname || u.username)}</strong>
            <small>@${escapeHtml(u.username)}</small>
          </div>
          <button type="button" class="ember-btn sm-btn">Message</button>`;
        row.querySelector('button').addEventListener('click', () => {
          const ch = makeDmChannel(currentUser.username, u.username);
          if (!dmChannels.includes(ch)) dmChannels.unshift(ch);
          state.activeChannel = ch;
          saveState();
          closeModal('dm-modal');
          renderChat();
          refreshCloudChat();
          document.getElementById('chat-input')?.focus();
        });
        resEl.appendChild(row);
      });
    } catch (_) {
      resEl.innerHTML = '<p class="empty-hint">Sign in on the live site to search users.</p>';
    }
  }

  document.getElementById('new-dm-btn')?.addEventListener('click', () => {
    openModal('dm-modal');
    const inp = document.getElementById('dm-search-input');
    inp.value = '';
    searchDmUsers('');
    setTimeout(() => inp.focus(), 40);
  });
  document.getElementById('dm-search-input')?.addEventListener('input', (e) => {
    searchDmUsers(e.target.value);
  });

  document.getElementById('new-room-btn').addEventListener('click', () => {
    openModal('room-modal');
    setTimeout(() => document.getElementById('room-name-input').focus(), 40);
  });

  document.getElementById('room-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('room-name-input').value.trim();
    const topic = document.getElementById('room-topic-input').value.trim();
    if (!name) return;

    const created = await window.DustAuth.postCloudChat({ action: 'create_room', name, topic });
    if (created && created.room) {
      state.activeChannel = created.room.id;
      await refreshCloudChat();
    } else {
      const id = 'room_' + Date.now();
      state.chatRooms.push({ id, name, topic });
      state.chatMessages[id] = [{
        id: 'sys_' + Date.now(),
        author: 'Dust System',
        handle: 'dust',
        color1: '#fde68a',
        color2: '#f59e0b',
        time: 'now',
        text: `Room #${name} created.`
      }];
      state.activeChannel = id;
      saveState();
      renderChat();
    }
    document.getElementById('room-name-input').value = '';
    document.getElementById('room-topic-input').value = '';
    closeModal('room-modal');
    toast(`Created room #${name}`);
  });

  /* ==================== VIEW 6: SETTINGS ==================== */
  function switchSettingsTab(tabName) {
    document.querySelectorAll('.settings-tab').forEach((t) => t.classList.toggle('active', t.dataset.stab === tabName));
    document.querySelectorAll('.settings-pane').forEach((p) => p.classList.toggle('active', p.id === 'stab-' + tabName));
    if (tabName === 'data') renderGameSavesUI();
  }
  document.querySelectorAll('.settings-tab').forEach((btn) => btn.addEventListener('click', () => switchSettingsTab(btn.dataset.stab)));

  ['set-nickname', 'set-bio', 'set-color-1', 'set-color-2', 'set-name-font'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateProfilePreview);
    document.getElementById(id).addEventListener('change', updateProfilePreview);
  });

  function readProfileMediaFile(file, maxMB, cb) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Please choose an image or GIF file'); return; }
    if (file.size > maxMB * 1024 * 1024) { toast(`File too large (max ${maxMB} MB)`); return; }
    const reader = new FileReader();
    reader.onload = () => cb(String(reader.result));
    reader.readAsDataURL(file);
  }

  document.getElementById('set-avatar-file').addEventListener('change', (e) => {
    readProfileMediaFile(e.target.files?.[0], 2.5, (url) => {
      draftAvatarUrl = url;
      updateProfilePreview();
      toast('Avatar ready — click Save profile');
    });
  });
  document.getElementById('clear-avatar-btn').addEventListener('click', () => {
    draftAvatarUrl = '';
    document.getElementById('set-avatar-file').value = '';
    updateProfilePreview();
  });

  document.getElementById('set-banner-file').addEventListener('change', (e) => {
    readProfileMediaFile(e.target.files?.[0], 3, (url) => {
      draftBannerUrl = url;
      updateProfilePreview();
      toast('Banner ready — click Save profile');
    });
  });
  document.getElementById('clear-banner-btn').addEventListener('click', () => {
    draftBannerUrl = '';
    document.getElementById('set-banner-file').value = '';
    updateProfilePreview();
  });

  document.getElementById('save-profile-btn').addEventListener('click', async () => {
    if (!currentUser) return openAuthModal('login');
    try {
      currentUser = await window.DustAuth.updateProfile({
        nickname: document.getElementById('set-nickname').value.trim(),
        bio: document.getElementById('set-bio').value.trim(),
        color1: document.getElementById('set-color-1').value,
        color2: document.getElementById('set-color-2').value,
        avatar_url: draftAvatarUrl,
        banner_url: draftBannerUrl,
        name_font: document.getElementById('set-name-font').value
      });
      syncAuthAndGates();
      toast('Profile saved');
    } catch (err) {
      toast(err.message || 'Could not save profile');
    }
  });

  document.getElementById('change-password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('pw-feedback');
    const curPw = document.getElementById('set-cur-pw').value;
    const newPw = document.getElementById('set-new-pw').value;
    fb.className = 'form-feedback hidden';
    try {
      await window.DustAuth.changePassword(curPw, newPw);
      document.getElementById('set-cur-pw').value = '';
      document.getElementById('set-new-pw').value = '';
      fb.textContent = 'Password updated successfully.';
      fb.className = 'form-feedback ok';
      toast('Password changed');
    } catch (err) {
      fb.textContent = err.message || 'Could not change password.';
      fb.className = 'form-feedback error';
    }
  });

  document.getElementById('sign-out-btn').addEventListener('click', async () => {
    await window.DustAuth.logout();
    currentUser = null;
    if (state.settings.keepSiteLogins) {
      await window.DustProxy.clearProxyData();
    }
    syncAuthAndGates();
    toast('Signed out');
  });

  // Proxy Settings Controls (Screenshot 4)
  const engineSel = document.getElementById('set-search-engine');
  engineSel.value = SEARCH_ENGINES[state.settings.searchEngine] ? state.settings.searchEngine : 'brave';
  function syncHubEngineLabel() {
    const eng = SEARCH_ENGINES[state.settings.searchEngine] || SEARCH_ENGINES.brave;
    document.getElementById('hub-engine-label').textContent = 'Engine: ' + eng.name;
  }
  syncHubEngineLabel();
  engineSel.addEventListener('change', () => {
    state.settings.searchEngine = engineSel.value;
    saveState();
    syncHubEngineLabel();
    toast('Search engine updated');
  });

  const wispInput = document.getElementById('set-wisp-server');
  wispInput.value = state.settings.wispServer || '';
  wispInput.addEventListener('change', () => {
    state.settings.wispServer = wispInput.value.trim();
    saveState();
    applyProxyTransport(true);
  });

  document.querySelectorAll('#set-proxy-transport .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.transport = btn.dataset.val;
      saveState();
      applyProxyTransport(true);
    });
  });

  const holdTabsChk = document.getElementById('set-hold-tabs');
  holdTabsChk.checked = Boolean(state.settings.holdTabs);
  holdTabsChk.addEventListener('change', () => {
    state.settings.holdTabs = holdTabsChk.checked;
    saveState();
    persistTabsIfEnabled();
    toast(state.settings.holdTabs ? 'Tabs will stay held' : 'Hold my tabs turned off');
  });

  const keepLoginsChk = document.getElementById('set-keep-logins');
  keepLoginsChk.checked = Boolean(state.settings.keepSiteLogins);
  keepLoginsChk.addEventListener('change', () => {
    state.settings.keepSiteLogins = keepLoginsChk.checked;
    saveState();
    scheduleCloudSync();
    toast(state.settings.keepSiteLogins ? 'Site logins will sync to your account' : 'Synced site logins cleared');
  });

  document.getElementById('clear-proxy-data-btn').addEventListener('click', async () => {
    await window.DustProxy.clearProxyData();
    browserTabs = [];
    localStorage.removeItem(TABS_STORAGE_KEY);
    document.getElementById('browser-iframe').src = 'about:blank';
    document.getElementById('browser-stage').classList.add('hidden');
    toast('Proxy cache and tabs cleared');
  });

  document.querySelectorAll('#set-shield-level .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.shieldLevel = btn.dataset.val;
      saveState();
      syncShieldUI();
    });
  });

  const preventCloseToggle = document.getElementById('set-prevent-close');
  preventCloseToggle.checked = state.settings.preventClose !== false;
  preventCloseToggle.addEventListener('change', () => {
    state.settings.preventClose = preventCloseToggle.checked;
    saveState();
    toast(state.settings.preventClose ? 'Tab close guard enabled' : 'Tab close guard disabled');
  });

  function syncBgPresetUI() {
    const mode = state.settings.bgPreset || 'dots';
    window.DustParticles?.setMode(mode);
    document.querySelectorAll('#set-bg-preset .seg-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === mode);
    });
  }
  syncBgPresetUI();
  document.querySelectorAll('#set-bg-preset .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.bgPreset = btn.dataset.val;
      saveState();
      syncBgPresetUI();
      toast(`Background: ${btn.textContent.trim()}`);
    });
  });

  const sfxToggle = document.getElementById('set-sfx');
  if (sfxToggle) {
    sfxToggle.checked = Boolean(state.settings.sfx);
    window.DustSFX?.setEnabled(sfxToggle.checked);
    sfxToggle.addEventListener('change', () => {
      state.settings.sfx = sfxToggle.checked;
      window.DustSFX?.setEnabled(sfxToggle.checked);
      saveState();
      if (sfxToggle.checked) window.DustSFX?.pop();
      toast(sfxToggle.checked ? 'UI Sound Effects enabled' : 'UI Sound Effects off');
    });
  }

  document.addEventListener('click', (e) => {
    if (!state.settings.sfx) return;
    if (e.target.closest('button, .rail-item, .mobile-nav-item, .game-card, .featured-game-card')) {
      window.DustSFX?.click();
    }
  }, { passive: true });

  document.querySelectorAll('#set-cursor-preset .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyCursorPreset(btn.dataset.val);
      saveState();
      toast(`Cursor: ${btn.textContent.trim()}`);
    });
  });

  // Tab Disguise Modal
  document.getElementById('open-disguise-modal-btn').addEventListener('click', () => {
    document.getElementById('disguise-title-input').value = state.settings.cloakTitle === 'Dust' ? '' : state.settings.cloakTitle;
    document.getElementById('disguise-icon-input').value = state.settings.cloakIcon.startsWith('http') ? state.settings.cloakIcon : '';
    openModal('disguise-modal');
  });
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyCloak(btn.dataset.presetTitle, PRESET_ICONS[btn.dataset.presetIcon] || '');
      closeModal('disguise-modal');
      toast(`Tab disguised as "${btn.dataset.presetTitle}"`);
    });
  });
  document.getElementById('disguise-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = document.getElementById('disguise-title-input').value.trim() || 'Dust';
    const ico = document.getElementById('disguise-icon-input').value.trim();
    applyCloak(t, ico);
    closeModal('disguise-modal');
    toast(`Tab disguised as "${t}"`);
  });
  document.getElementById('disguise-reset-btn').addEventListener('click', () => {
    applyCloak('Dust', '');
    closeModal('disguise-modal');
    toast('Tab reset to Dust');
  });

  const panicInput = document.getElementById('set-panic-url');
  panicInput.value = state.settings.panicUrl;
  panicInput.addEventListener('change', () => {
    state.settings.panicUrl = panicInput.value.trim() || 'https://classroom.google.com';
    saveState();
    toast('Panic URL saved');
  });

  document.querySelectorAll('#accent-swatches .swatch').forEach((btn) => {
    btn.addEventListener('click', () => { applyAccent(btn.dataset.accent); toast(`Accent: ${btn.textContent.trim()}`); });
  });

  // Data Tab (Screenshot 6 — Game Data + Import from Amethyst)
  function renderGameSavesUI() {
    const entries = Object.entries(state.gameSaves || {});
    const bytes = new Blob([JSON.stringify(state.gameSaves || {})]).size;
    const sizeText = bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
    document.getElementById('saves-summary').textContent = `${entries.length} save${entries.length === 1 ? '' : 's'} · ${sizeText} of 47.7 MB`;

    const listEl = document.getElementById('saves-list');
    listEl.innerHTML = '';
    if (!entries.length) {
      listEl.innerHTML = '<p class="empty-hint">Play any game to record its save slot here.</p>';
      return;
    }
    entries.forEach(([id, info]) => {
      const row = document.createElement('div');
      row.className = 'save-item';
      row.innerHTML = `<strong>${escapeHtml(info.title || id)}</strong><span>${info.plays || 1} plays</span>`;
      listEl.appendChild(row);
    });
  }

  document.getElementById('export-data-btn').addEventListener('click', () => {
    const payload = {
      format: 'dust-export-v2',
      exportedAt: Date.now(),
      saves: state.gameSaves,
      favorites: state.favoriteGames,
      likedTracks: state.likedTracks,
      settings: state.settings
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dust-game-data.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Game data exported');
  });

  function handleSaveImport(file, mergeNewerOnly = false) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        const incomingSaves = data.saves || data.gameSaves || {};
        Object.entries(incomingSaves).forEach(([k, v]) => {
          const cur = state.gameSaves[k];
          if (!mergeNewerOnly || !cur || (v.lastPlayed || 0) > (cur.lastPlayed || 0)) {
            state.gameSaves[k] = v;
          }
        });
        const favs = data.favorites || data.favoriteGames || data.favourites || [];
        if (Array.isArray(favs)) state.favoriteGames = Array.from(new Set([...state.favoriteGames, ...favs]));
        const likes = data.likedTracks || data.likes || [];
        if (Array.isArray(likes)) state.likedTracks = Array.from(new Set([...state.likedTracks, ...likes]));
        saveState();
        scheduleCloudSync();
        renderGames();
        renderGameSavesUI();
        toast(mergeNewerOnly ? 'Imported saves, favorites & likes!' : 'Game data imported!');
      } catch (_) {
        toast('Invalid export JSON file');
      }
    };
    reader.readAsText(file);
  }

  document.getElementById('import-data-input').addEventListener('change', (e) => handleSaveImport(e.target.files?.[0], false));
  document.getElementById('import-amethyst-input').addEventListener('change', (e) => handleSaveImport(e.target.files?.[0], true));

  /* ==================== COMMAND PALETTE (CTRL + K) & PANIC KEY ==================== */
  const cmdInput = document.getElementById('cmd-input');
  const cmdResults = document.getElementById('cmd-results');

  const CHANGELOG_SEEN_KEY = 'dust_changelog_seen_v1';
  function openChangelog() {
    openModal('changelog-modal');
  }
  function dismissChangelog() {
    try { localStorage.setItem(CHANGELOG_SEEN_KEY, '1'); } catch (_) {}
    closeModal('changelog-modal');
  }
  document.getElementById('footer-changelog-btn')?.addEventListener('click', openChangelog);
  document.getElementById('about-changelog-btn')?.addEventListener('click', openChangelog);
  document.getElementById('changelog-dismiss-btn')?.addEventListener('click', dismissChangelog);
  document.querySelector('#changelog-modal [data-close-modal="changelog-modal"]')?.addEventListener('click', () => {
    try { localStorage.setItem(CHANGELOG_SEEN_KEY, '1'); } catch (_) {}
  });
  document.getElementById('changelog-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'changelog-modal') {
      try { localStorage.setItem(CHANGELOG_SEEN_KEY, '1'); } catch (_) {}
    }
  });

  function getCommands() {
    return [
      { label: 'Go to Proxy Hub', hint: '#/home', run: () => navigate('home') },
      { label: 'Go to Games (921 titles)', hint: '#/games', run: () => navigate('games') },
      { label: 'Go to AI chat', hint: '#/ai', run: () => navigate('ai') },
      { label: 'Go to Chat', hint: '#/chat', run: () => navigate('chat') },
      { label: 'Go to Settings', hint: '#/settings', run: () => navigate('settings') },
      { label: 'View Changelog (V1.0)', hint: 'What’s New', run: openChangelog },
      { label: 'Background: Dot Depth', hint: 'Visual', run: () => { state.settings.bgPreset = 'dots'; saveState(); syncBgPresetUI(); } },
      { label: 'Background: Aurora', hint: 'Visual', run: () => { state.settings.bgPreset = 'aurora'; saveState(); syncBgPresetUI(); } },
      { label: 'Background: Perspective Grid', hint: 'Visual', run: () => { state.settings.bgPreset = 'grid'; saveState(); syncBgPresetUI(); } },
      { label: 'Background: Rainfall', hint: 'Visual', run: () => { state.settings.bgPreset = 'rain'; saveState(); syncBgPresetUI(); } },
      { label: 'Background: Floating Dust', hint: 'Visual', run: () => { state.settings.bgPreset = 'dust'; saveState(); syncBgPresetUI(); } },
      { label: 'Switch Proxy Transport: Epoxy', hint: 'Proxy', run: () => { state.settings.transport = 'epoxy'; saveState(); applyProxyTransport(true); } },
      { label: 'Switch Proxy Transport: libcurl', hint: 'Proxy', run: () => { state.settings.transport = 'libcurl'; saveState(); applyProxyTransport(true); } },
      { label: 'Disguise Tab: Google Docs', hint: 'Cloak', run: () => { applyCloak('Untitled document - Google Docs', PRESET_ICONS.docs); toast('Tab disguised as Google Docs'); } },
      { label: 'Disguise Tab: Google Classroom', hint: 'Cloak', run: () => { applyCloak('Classes', PRESET_ICONS.classroom); toast('Tab disguised as Google Classroom'); } },
      { label: 'Reset Tab Disguise to Dust', hint: 'Cloak', run: () => { applyCloak('Dust', ''); toast('Tab reset to Dust'); } },
      { label: 'Play a Random Game', hint: 'Arcade', run: () => { navigate('games'); document.getElementById('random-game-btn').click(); } },
      { label: 'Open Focus Timer', hint: 'Tool', run: () => { navigate('home'); renderToolDrawer('pomodoro'); } }
    ];
  }

  function renderCmdList() {
    const q = (cmdInput.value || '').trim().toLowerCase();
    const matches = getCommands().filter((c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
    cmdResults.innerHTML = '';
    matches.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cmd-item' + (idx === 0 ? ' selected' : '');
      btn.innerHTML = `<span>${escapeHtml(item.label)}</span><small>${escapeHtml(item.hint)}</small>`;
      btn.addEventListener('click', () => { closeModal('cmd-modal'); item.run(); });
      cmdResults.appendChild(btn);
    });
  }

  function openCmdPalette() {
    cmdInput.value = '';
    openModal('cmd-modal');
    renderCmdList();
    setTimeout(() => cmdInput.focus(), 30);
  }

  document.getElementById('open-cmd-btn').addEventListener('click', openCmdPalette);
  cmdInput.addEventListener('input', renderCmdList);
  cmdInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') cmdResults.querySelector('.cmd-item')?.click(); });

  let lastBacktick = 0;
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdPalette(); return; }
    if (e.key === 'Escape') {
      window.DustGames.teardown();
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (e.key === '`' && tag !== 'input' && tag !== 'textarea') {
      const now = Date.now();
      if (now - lastBacktick < 450) {
        allowUnloadOnce = true;
        window.location.href = state.settings.panicUrl || 'https://classroom.google.com';
      }
      lastBacktick = now;
    }
  });

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ==================== BOOT ==================== */
  async function boot() {
    applyAccent(state.settings.accent);
    applyCloak(state.settings.cloakTitle, state.settings.cloakIcon);
    syncShieldUI();
    restoreHeldTabs();

    // Load session (Global Cloud or Local Preview)
    const authRes = await window.DustAuth.getCurrentUser();
    currentUser = authRes.user;
    syncAuthAndGates();
    if (currentUser) await pullCloudUserData();

    // Initialize Proxy SW + BareMux transport
    applyProxyTransport(false);

    // Load 921 deduplicated games catalog + real global D1 play/vote stats
    await window.DustGames.loadCatalog();
    renderCategoryDropdown();
    renderGames();
    fetchGlobalGameStats();
    renderAi();
    renderChat();
    renderGameSavesUI();
    startChatPolling();
    syncRouteFromHash();

    // Live active users heartbeat every 30s
    async function sendPresence() {
      try {
        const token = localStorage.getItem('dust_auth_token_v2') || '';
        const res = await fetch('/api/presence', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: 'Bearer ' + token } : {})
          },
          body: JSON.stringify({ clientId: getClientId() })
        });
        if (!res.ok) return;
        const data = await res.json();
        const el = document.getElementById('hub-online-count');
        if (el && typeof data.online === 'number') el.textContent = data.online.toLocaleString();
      } catch (_) {}
    }
    sendPresence();
    setInterval(sendPresence, 30000);

    // Background DM unread polling (even when not inside Chat view)
    if (currentUser) {
      refreshCloudChat();
      if (currentUser.username === 'trxinty') loadOwnerReports();
    }
    setInterval(() => {
      if (currentUser && !document.getElementById('view-chat')?.classList.contains('active')) {
        refreshCloudChat();
      }
    }, 12000);

    // Auto-show V1.0 changelog popup on first visit
    try {
      if (!localStorage.getItem(CHANGELOG_SEEN_KEY)) {
        openChangelog();
      }
    } catch (_) {}
  }

  boot();
})();
