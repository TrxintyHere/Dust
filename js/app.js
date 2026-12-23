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
      particles: true,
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
    favoriteGames: [],
    likedTracks: ['golden-hour'],
    aiModel: 'Dust Study 1.0',
    aiTokens: 0,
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
  const VALID_ROUTES = ['home', 'games', 'music', 'ai', 'chat', 'settings'];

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
    saveState();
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
    renderMusic();
    renderGameSavesUI();
  }

  function syncAuthAndGates() {
    const signedIn = Boolean(currentUser);
    const topBtn = document.getElementById('top-auth-btn');
    const railAv = document.getElementById('rail-avatar');
    const railName = document.getElementById('rail-user-name');
    const railHandle = document.getElementById('rail-user-handle');
    const aiGreet = document.getElementById('ai-greeting');

    // Enforce account gate on Music, AI Chat, and Chat (Step 3)
    ['music', 'ai', 'chat'].forEach((section) => {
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
      updateProfilePreview();
      refreshCloudChat();
    } else {
      topBtn.textContent = 'Sign in';
      railAv.classList.remove('signed');
      railAv.style.background = '';
      railAv.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      railName.textContent = 'Sign in';
      railHandle.textContent = 'Dust account';
      if (aiGreet) aiGreet.textContent = "What's up?";
      window.DustAudio.stopAll();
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
          <span>▶ ${g.totalPlays}</span>
          <span class="star">★ ${g.rating}</span>
          <span>${escapeHtml(g.category)}</span>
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

    let list = all.map((g) => ({
      ...g,
      totalPlays: (g.plays || 0) + (state.gamePlays[g.id] || 0),
      faved: state.favoriteGames.includes(g.id)
    }));

    if (q) list = list.filter((g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q));
    if (selectedCategory !== 'all') list = list.filter((g) => g.category === selectedCategory);

    if (sort === 'popular') list.sort((a, b) => b.totalPlays - a.totalPlays);
    else if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
    else if (sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === 'favorites') list.sort((a, b) => Number(b.faved) - Number(a.faved) || b.totalPlays - a.totalPlays);

    const totalLocalPlays = Object.values(state.gamePlays).reduce((a, b) => a + b, 0);
    document.getElementById('games-total-count').textContent = all.length.toLocaleString();
    document.getElementById('games-total-plays').textContent = totalLocalPlays.toLocaleString();
    document.getElementById('games-shown-count').textContent = `${list.length.toLocaleString()} shown`;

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
    const plays = (activeGame.plays || 0) + (state.gamePlays[activeGame.id] || 0);
    document.getElementById('dock-game-title').textContent = activeGame.title;
    document.getElementById('dock-game-plays').textContent = `▶ ${plays.toLocaleString()} plays`;

    const faved = state.favoriteGames.includes(activeGame.id);
    const favBtn = document.getElementById('dock-fav-btn');
    favBtn.textContent = faved ? '♥' : '♡';
    favBtn.classList.toggle('active', faved);

    const votes = state.gameVotes || (state.gameVotes = {});
    const v = votes[activeGame.id] || 0;
    document.getElementById('dock-like-btn').classList.toggle('active', v === 1);
    document.getElementById('dock-dislike-btn').classList.toggle('active', v === -1);
    document.getElementById('dock-like-count').textContent = v === 1 ? '1' : '0';
    document.getElementById('dock-dislike-count').textContent = v === -1 ? '1' : '0';
    document.getElementById('game-proxy-btn').classList.toggle('active', activeGameProxied);
  }

  function closeGameStage() {
    window.DustGames.teardown();
    document.getElementById('game-stage-container').innerHTML = '';
    document.getElementById('game-player-stage').classList.add('hidden');
    activeGame = null;
  }

  function launchGame(game, useProxy = false) {
    activeGame = game;
    activeGameProxied = useProxy;
    state.gamePlays[game.id] = (state.gamePlays[game.id] || 0) + 1;
    state.gameSaves[game.id] = {
      title: game.title,
      lastPlayed: Date.now(),
      plays: state.gamePlays[game.id]
    };
    saveState();
    scheduleCloudSync();
    syncDockMeta();

    document.getElementById('game-player-stage').classList.remove('hidden');
    window.DustGames.launchInStage(game, document.getElementById('game-stage-container'), {
      useProxy
    });
  }

  document.getElementById('games-load-more-btn').addEventListener('click', appendNextGameBatch);
  document.getElementById('close-game-stage').addEventListener('click', closeGameStage);
  document.getElementById('dock-fav-btn').addEventListener('click', () => { if (activeGame) toggleFavoriteGame(activeGame.id); });
  document.getElementById('dock-like-btn').addEventListener('click', () => {
    if (!activeGame) return;
    state.gameVotes = state.gameVotes || {};
    state.gameVotes[activeGame.id] = state.gameVotes[activeGame.id] === 1 ? 0 : 1;
    saveState();
    syncDockMeta();
  });
  document.getElementById('dock-dislike-btn').addEventListener('click', () => {
    if (!activeGame) return;
    state.gameVotes = state.gameVotes || {};
    state.gameVotes[activeGame.id] = state.gameVotes[activeGame.id] === -1 ? 0 : -1;
    saveState();
    syncDockMeta();
  });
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

  /* ==================== VIEW 3: MUSIC (ACCOUNT GATED) ==================== */
  let musicMode = 'discover';
  const featuredTrack = window.DustAudio.TRACKS[0];

  function renderMusic() {
    const q = (document.getElementById('music-search').value || '').trim().toLowerCase();
    const audioState = window.DustAudio.getState();

    document.getElementById('liked-count').textContent = state.likedTracks.length;
    document.getElementById('music-tab-discover').className = musicMode === 'discover' ? 'ember-btn active' : 'ghost-btn';
    document.getElementById('music-tab-library').className = musicMode === 'library' ? 'ember-btn active' : 'ghost-btn';

    const heroCard = document.getElementById('music-hero-card');
    heroCard.classList.toggle('hidden', musicMode === 'library' || q.length > 0);
    document.getElementById('music-hero-art').style.background = featuredTrack.gradient;
    document.getElementById('music-hero-art').textContent = featuredTrack.symbol;
    document.getElementById('music-hero-title').textContent = featuredTrack.title;
    document.getElementById('music-hero-artist').textContent = featuredTrack.artist;
    document.getElementById('music-hero-meta').textContent = `${featuredTrack.album} / ${featuredTrack.mood}`;

    const heroLiked = state.likedTracks.includes(featuredTrack.id);
    const heroLikeBtn = document.getElementById('music-hero-like');
    heroLikeBtn.textContent = heroLiked ? '♥' : '♡';
    heroLikeBtn.classList.toggle('liked', heroLiked);

    const heroPlaying = audioState.isPlaying && audioState.track?.id === featuredTrack.id;
    document.getElementById('music-hero-play').textContent = heroPlaying ? '⏸' : '▶';

    document.getElementById('music-grid-heading').textContent = musicMode === 'library' ? 'Your Liked Tracks' : "Today's picks";
    let tracks = window.DustAudio.TRACKS;
    if (musicMode === 'library') tracks = tracks.filter((t) => state.likedTracks.includes(t.id));
    if (q) tracks = tracks.filter((t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.mood.toLowerCase().includes(q));

    const grid = document.getElementById('music-grid');
    grid.innerHTML = '';
    if (!tracks.length) {
      grid.innerHTML = '<p class="empty-hint">No tracks found.</p>';
      return;
    }

    tracks.forEach((t) => {
      const isCurr = audioState.track?.id === t.id;
      const card = document.createElement('div');
      card.className = 'track-card' + (isCurr && audioState.isPlaying ? ' playing' : '');
      card.innerHTML = `
        <div class="track-cover" style="background:${t.gradient}">
          <span>${t.symbol}</span>
          <span class="track-play-badge">${isCurr && audioState.isPlaying ? '⏸' : '▶'}</span>
        </div>
        <div class="track-title">${escapeHtml(t.title)}</div>
        <div class="track-artist">${escapeHtml(t.artist)} • ${escapeHtml(t.mood)}</div>
      `;
      card.addEventListener('click', () => {
        if (isCurr) window.DustAudio.togglePlay();
        else window.DustAudio.playTrack(t);
      });
      grid.appendChild(card);
    });
  }

  document.getElementById('music-tab-discover').addEventListener('click', () => { musicMode = 'discover'; renderMusic(); });
  document.getElementById('music-tab-library').addEventListener('click', () => { musicMode = 'library'; renderMusic(); });
  document.getElementById('music-search').addEventListener('input', renderMusic);
  document.getElementById('music-hero-play').addEventListener('click', () => {
    const st = window.DustAudio.getState();
    if (st.track?.id === featuredTrack.id) window.DustAudio.togglePlay();
    else window.DustAudio.playTrack(featuredTrack);
  });
  document.getElementById('music-hero-like').addEventListener('click', () => {
    if (state.likedTracks.includes(featuredTrack.id)) {
      state.likedTracks = state.likedTracks.filter((id) => id !== featuredTrack.id);
    } else {
      state.likedTracks.push(featuredTrack.id);
    }
    saveState();
    scheduleCloudSync();
    renderMusic();
  });

  window.DustAudio.subscribe(({ track, isPlaying }) => {
    const bar = document.getElementById('mini-player');
    if (!track) { bar.classList.add('hidden'); renderMusic(); return; }
    bar.classList.remove('hidden');
    const art = document.getElementById('mini-art');
    art.style.background = track.gradient;
    art.textContent = track.symbol;
    document.getElementById('mini-title').textContent = track.title;
    document.getElementById('mini-artist').textContent = track.artist;
    document.getElementById('mini-play').textContent = isPlaying ? '⏸' : '▶';
    document.getElementById('mini-eq').classList.toggle('paused', !isPlaying);
    renderMusic();
  });

  document.getElementById('mini-play').addEventListener('click', () => window.DustAudio.togglePlay());
  document.getElementById('mini-prev').addEventListener('click', () => window.DustAudio.nextTrack(-1));
  document.getElementById('mini-next').addEventListener('click', () => window.DustAudio.nextTrack(1));
  document.getElementById('mini-close').addEventListener('click', () => window.DustAudio.stopAll());
  document.getElementById('mini-volume').addEventListener('input', (e) => window.DustAudio.setVolume(Number(e.target.value) / 100));

  /* ==================== VIEW 4: AI CHAT (ACCOUNT GATED) ==================== */
  function generateLocalStudyReply(prompt, model) {
    const low = prompt.toLowerCase();
    const who = currentUser ? (currentUser.nickname || currentUser.username) : 'there';

    if (low.includes('pomodoro') || low.includes('study plan')) {
      return `Here is a crisp 25-minute Pomodoro block (${model}):\n\n1. 00:00 – 05:00  Skim chapter headings & highlight 3 hard concepts.\n2. 05:00 – 18:00  Active recall: close your notes and write what you remember.\n3. 18:00 – 25:00  Fill gaps & answer 5 quick self-test questions.\n4. 05:00 Break    Step away, stretch, drink water.`;
    }
    if (low.includes('photosynthesis')) {
      return `Photosynthesis in 5 crisp points:\n\n• Chlorophyll inside chloroplasts absorbs sunlight.\n• Roots take in H₂O; leaves absorb CO₂.\n• Light energy converts CO₂ and H₂O into glucose (C₆H₁₂O₆).\n• Oxygen (O₂) is released into the air.\n• Equation: 6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂.`;
    }
    if (low.includes('quiz') || low.includes('history')) {
      return `Quick 3-question history check:\n\n1. Which ~1440 invention accelerated book printing across Europe?\n   A) Steam engine  B) Movable-type printing press  C) Telegraph\n\n2. Which civilization built Machu Picchu?\n   A) Maya  B) Aztec  C) Inca\n\n3. What year did Apollo 11 land on the Moon?\n   A) 1965  B) 1969  C) 1973`;
    }
    if (low.includes('outline') || low.includes('essay')) {
      return `Five-Paragraph Essay Outline:\n\nI. Introduction — Hook, Context, 3-part Thesis\nII. Body 1 — Main Point A + Evidence + Analysis\nIII. Body 2 — Main Point B + Evidence + Analysis\nIV. Body 3 — Counterargument & Rebuttal\nV. Conclusion — Restated thesis + lasting takeaway`;
    }
    if (/^(hi|hey|yo|hello|sup)\b/.test(low)) {
      return `Hi ${who}! Ready to help with homework, study plans, essay outlines, or quick quizzes.`;
    }
    return `[${model}]\n\nGot it: "${prompt.slice(0, 120)}${prompt.length > 120 ? '...' : ''}"\n\nSuggested approach:\n• Break the question into 2–3 core sub-parts.\n• Jot key definitions in the Hub Scratchpad.\n• Ask me for an outline, summary, or practice quiz anytime.`;
  }

  function renderAi() {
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
        btn.innerHTML = `<strong>${escapeHtml(c.title)}</strong><small>${escapeHtml(c.updated)}</small>`;
        btn.addEventListener('click', () => { state.activeAiChatId = c.id; saveState(); renderAi(); });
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
          ? `<span class="ai-avatar">✦</span><div class="ai-bubble">${escapeHtml(m.text)}</div>`
          : `<div class="ai-bubble">${escapeHtml(m.text)}</div>`;
        msgsEl.appendChild(row);
      });
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
  }

  function sendAiMessage(text) {
    if (!currentUser) return openAuthModal('login');
    const clean = text.trim();
    if (!clean) return;
    let chat = state.aiChats.find((c) => c.id === state.activeAiChatId);
    if (!chat) {
      chat = { id: 'ai_' + Date.now(), title: clean.slice(0, 32), updated: 'now', messages: [] };
      state.aiChats.unshift(chat);
      state.activeAiChatId = chat.id;
    }
    chat.messages.push({ role: 'user', text: clean });
    const reply = generateLocalStudyReply(clean, state.aiModel);
    chat.messages.push({ role: 'assistant', text: reply });
    chat.updated = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    state.aiTokens += Math.round((clean.length + reply.length) * 1.4);
    saveState();
    renderAi();
  }

  const aiModelMenu = document.getElementById('ai-model-menu');
  document.getElementById('ai-model-btn').addEventListener('click', (e) => { e.stopPropagation(); aiModelMenu.classList.toggle('hidden'); });
  aiModelMenu.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => { state.aiModel = b.dataset.model; aiModelMenu.classList.add('hidden'); saveState(); renderAi(); });
  });
  window.addEventListener('click', () => aiModelMenu.classList.add('hidden'));
  document.getElementById('ai-new-chat-btn').addEventListener('click', () => { state.activeAiChatId = null; saveState(); renderAi(); document.getElementById('ai-input').focus(); });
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

  async function refreshCloudChat() {
    if (!currentUser) return;
    const data = await window.DustAuth.fetchCloudChat(state.activeChannel);
    if (data) {
      document.getElementById('chat-sync-status').textContent = 'global live';
      if (Array.isArray(data.rooms)) state.chatRooms = data.rooms;
      if (Array.isArray(data.messages)) {
        const nextMsgs = data.messages.map((m) => ({
          ...m,
          time: new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        }));
        const prev = state.chatMessages[state.activeChannel] || [];
        const changed = prev.length !== nextMsgs.length || (prev[prev.length - 1]?.id !== nextMsgs[nextMsgs.length - 1]?.id);
        state.chatMessages[state.activeChannel] = nextMsgs;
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
    } else if (state.activeChannel !== 'lobby') {
      const room = state.chatRooms.find((r) => r.id === state.activeChannel);
      if (room) { activeName = room.name; activeTopic = room.topic || 'Custom room.'; }
    }

    document.getElementById('chat-active-icon').textContent = activeIcon;
    document.getElementById('chat-active-name').textContent = activeName;
    document.getElementById('chat-active-topic').textContent = activeTopic;
    document.getElementById('chat-input').placeholder = `Message #${activeName}...`;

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
      row.innerHTML = `
        <div class="chat-msg-av" style="background:${m.avatar_url ? 'transparent' : grad}">${avInner}</div>
        <div>
          <div class="chat-msg-head">
            <span class="chat-msg-name" style="color:${m.color1 || '#f59e0b'};${fontCss}">${escapeHtml(m.author)}</span>
            <span class="chat-msg-handle">@${escapeHtml(m.handle)}</span>
            <span class="chat-msg-time">${escapeHtml(m.time || '')}</span>
          </div>
          ${m.text ? `<div class="chat-msg-text">${escapeHtml(m.text)}</div>` : ''}
          ${mediaHtml}
        </div>`;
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

  const particlesToggle = document.getElementById('set-particles');
  particlesToggle.checked = state.settings.particles;
  window.DustParticles?.setEnabled(state.settings.particles);
  particlesToggle.addEventListener('change', () => {
    state.settings.particles = particlesToggle.checked;
    window.DustParticles?.setEnabled(state.settings.particles);
    saveState();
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
        renderMusic();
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

  function getCommands() {
    return [
      { label: 'Go to Proxy Hub', hint: '#/home', run: () => navigate('home') },
      { label: 'Go to Games (921 titles)', hint: '#/games', run: () => navigate('games') },
      { label: 'Go to Music', hint: '#/music', run: () => navigate('music') },
      { label: 'Go to AI chat', hint: '#/ai', run: () => navigate('ai') },
      { label: 'Go to Chat', hint: '#/chat', run: () => navigate('chat') },
      { label: 'Go to Settings', hint: '#/settings', run: () => navigate('settings') },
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

    // Load 921 deduplicated games catalog
    await window.DustGames.loadCatalog();
    renderCategoryDropdown();
    renderGames();
    renderMusic();
    renderAi();
    renderChat();
    renderGameSavesUI();
    startChatPolling();
    syncRouteFromHash();
  }

  boot();
})();
