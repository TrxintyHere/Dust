// c:\Users\corde\Documents\Dust\js\app.js
// Language: JavaScript (ES2020) / Browser SPA / Target: Dust Phase One

(function () {
  const STORAGE_KEY = 'dust_state_v1';

  const DEFAULT_FAVICON =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23050507'/%3E%3Ccircle cx='16' cy='16' r='7' fill='%23f59e0b'/%3E%3Ccircle cx='22' cy='10' r='2.5' fill='%23fde68a'/%3E%3Ccircle cx='10' cy='22' r='1.8' fill='%23fb923c'/%3E%3C/svg%3E";

  const PRESET_ICONS = {
    classroom: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%2316a34a'/%3E%3Crect x='5' y='7' width='22' height='18' rx='2' fill='%2314532d' stroke='%23facc15' stroke-width='2'/%3E%3Ccircle cx='16' cy='14' r='3' fill='%23fff'/%3E%3Cpath d='M10 22c1.5-3 10.5-3 12 0' fill='%23fff'/%3E%3C/svg%3E",
    docs: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='5' y='2' width='22' height='28' rx='4' fill='%232563eb'/%3E%3Cpath d='M10 12h12M10 17h12M10 22h8' stroke='%23fff' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E",
    ixl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%2315803d'/%3E%3Ctext x='16' y='21' text-anchor='middle' font-family='sans-serif' font-weight='800' font-size='13' fill='%23fff'%3EIXL%3C/text%3E%3C/svg%3E",
    canvas: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23dc2626'/%3E%3Ccircle cx='16' cy='16' r='8' fill='none' stroke='%23fff' stroke-width='3' stroke-dasharray='4 3'/%3E%3C/svg%3E"
  };

  const SEARCH_ENGINES = {
    duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
    brave: { name: 'Brave Search', url: 'https://search.brave.com/search?q=' },
    google: { name: 'Google', url: 'https://www.google.com/search?q=' },
    wikipedia: { name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search=' }
  };

  const DEFAULT_STATE = {
    user: {
      signedIn: false,
      username: 'guest',
      nickname: 'Guest',
      bio: '',
      color1: '#f59e0b',
      color2: '#fb923c'
    },
    settings: {
      searchEngine: 'duckduckgo',
      openMode: 'newtab',
      particles: true,
      shieldLevel: 'optimal',
      accent: 'ember',
      cloakTitle: 'Dust',
      cloakIcon: '',
      panicUrl: 'https://classroom.google.com'
    },
    scratchpad: '',
    gamePlays: {},
    favoriteGames: ['dust-snake', 'ember-2048'],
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
          time: 'Phase 1',
          text: 'Welcome to the Dust Lounge. Messages here persist locally until Phase 2 real-time sync is connected.'
        },
        {
          id: 'm2',
          author: 'Study Bot',
          handle: 'helper',
          color1: '#38bdf8',
          color2: '#818cf8',
          time: 'Tip',
          text: 'Press Ctrl+K anywhere to open the Quick Jump command palette, or double-tap ` for the panic shortcut.'
        }
      ],
      study: [
        {
          id: 's1',
          author: 'Study Bot',
          handle: 'helper',
          color1: '#10b981',
          color2: '#34d399',
          time: 'Pinned',
          text: 'Drop homework reminders, formulas, or essay outlines here to keep them handy during class.'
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
        user: { ...DEFAULT_STATE.user, ...(parsed.user || {}) },
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        chatMessages: { ...DEFAULT_STATE.chatMessages, ...(parsed.chatMessages || {}) }
      };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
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
  let currentRoute = 'home';

  function navigate(route, opts = {}) {
    const clean = VALID_ROUTES.includes(route) ? route : 'home';
    currentRoute = clean;

    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.dataset.view === clean);
    });
    document.querySelectorAll('.rail-item, .mobile-nav-item').forEach((link) => {
      link.classList.toggle('active', link.dataset.route === clean);
    });

    if (opts.settingsTab && clean === 'settings') {
      switchSettingsTab(opts.settingsTab);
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

  /* ==================== USER / AUTH UI ==================== */
  function syncUserUI() {
    const u = state.user;
    const topBtn = document.getElementById('top-auth-btn');
    const railAv = document.getElementById('rail-avatar');
    const railName = document.getElementById('rail-user-name');
    const railHandle = document.getElementById('rail-user-handle');
    const aiGreet = document.getElementById('ai-greeting');

    if (u.signedIn) {
      const initial = (u.nickname || u.username || 'D')[0].toUpperCase();
      topBtn.textContent = u.nickname || u.username;
      railAv.textContent = initial;
      railAv.classList.add('signed');
      railAv.style.background = `linear-gradient(135deg, ${u.color1}, ${u.color2})`;
      railName.textContent = u.nickname || u.username;
      railHandle.textContent = '@' + u.username;
      if (aiGreet) aiGreet.textContent = `What's up, ${u.nickname || u.username}?`;
    } else {
      topBtn.textContent = 'Sign in';
      railAv.classList.remove('signed');
      railAv.style.background = '';
      railAv.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      railName.textContent = 'Sign in';
      railHandle.textContent = 'Local profile';
      if (aiGreet) aiGreet.textContent = "What's up?";
    }

    // Settings profile inputs + preview card
    const nickIn = document.getElementById('set-nickname');
    const bioIn = document.getElementById('set-bio');
    const c1 = document.getElementById('set-color-1');
    const c2 = document.getElementById('set-color-2');
    if (nickIn) nickIn.value = u.nickname || u.username;
    if (bioIn) bioIn.value = u.bio || '';
    if (c1) c1.value = u.color1;
    if (c2) c2.value = u.color2;
    updateProfilePreview();
  }

  function updateProfilePreview() {
    const nick = (document.getElementById('set-nickname')?.value || state.user.nickname || 'Guest').trim();
    const bio = (document.getElementById('set-bio')?.value || '').trim();
    const c1 = document.getElementById('set-color-1')?.value || state.user.color1;
    const c2 = document.getElementById('set-color-2')?.value || state.user.color2;

    const hex1 = document.getElementById('set-color-1-hex');
    const hex2 = document.getElementById('set-color-2-hex');
    if (hex1) hex1.textContent = c1.toUpperCase();
    if (hex2) hex2.textContent = c2.toUpperCase();

    const bioCount = document.getElementById('set-bio-count');
    if (bioCount) bioCount.textContent = `${bio.length}/200`;

    const banner = document.getElementById('preview-banner');
    const av = document.getElementById('preview-avatar');
    const sav = document.getElementById('preview-sample-av');
    const pName = document.getElementById('preview-name');
    const sName = document.getElementById('preview-sample-name');
    const pHandle = document.getElementById('preview-handle');
    const pBio = document.getElementById('preview-bio');

    const grad = `linear-gradient(135deg, ${c1}, ${c2})`;
    if (banner) banner.style.background = grad;
    if (av) { av.style.background = grad; av.textContent = (nick[0] || 'G').toUpperCase(); }
    if (sav) { sav.style.background = grad; sav.textContent = (nick[0] || 'G').toUpperCase(); }
    if (pName) { pName.textContent = nick; pName.style.color = c1; }
    if (sName) { sName.textContent = nick; sName.style.color = c1; }
    if (pHandle) pHandle.textContent = '@' + (state.user.username || 'guest');
    if (pBio) pBio.textContent = bio || 'No bio yet.';
  }

  /* ==================== MODALS HELPER ==================== */
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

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
    if (state.user.signedIn) {
      navigate('settings', { settingsTab: 'account' });
    } else {
      openModal('auth-modal');
      setTimeout(() => document.getElementById('auth-username').focus(), 40);
    }
  });
  document.getElementById('rail-user-btn').addEventListener('click', () => {
    if (state.user.signedIn) {
      navigate('settings', { settingsTab: 'account' });
    } else {
      openModal('auth-modal');
    }
  });

  document.getElementById('auth-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const rawUser = document.getElementById('auth-username').value.trim();
    const rawNick = document.getElementById('auth-nickname').value.trim();
    if (!rawUser) return;
    state.user.signedIn = true;
    state.user.username = rawUser.toLowerCase();
    state.user.nickname = rawNick || rawUser;
    saveState();
    syncUserUI();
    closeModal('auth-modal');
    toast(`Signed in as @${state.user.username}`);
  });

  /* ==================== VIEW 1: HUB / SEARCH / TOOLS ==================== */
  function updateClock() {
    const el = document.getElementById('hub-clock');
    if (!el) return;
    el.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  updateClock();
  setInterval(updateClock, 15000);

  function resolveDestination(raw) {
    const q = raw.trim();
    if (!q) return null;
    const isUrl = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/.test(q);
    if (isUrl) {
      return /^https?:\/\//i.test(q) ? q : 'https://' + q;
    }
    const eng = SEARCH_ENGINES[state.settings.searchEngine] || SEARCH_ENGINES.duckduckgo;
    return eng.url + encodeURIComponent(q);
  }

  // Integrated Browser Tabs State
  let browserTabs = [];
  let activeBrowserTabId = null;

  function openInBrowserStage(url, label) {
    const id = 'bt_' + Date.now();
    browserTabs.push({ id, url, label: label || url.replace(/^https?:\/\//, '').slice(0, 24) });
    activeBrowserTabId = id;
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
          renderBrowserStage();
          return;
        }
        activeBrowserTabId = tab.id;
        renderBrowserStage();
      });
      list.appendChild(btn);
    });

    document.getElementById('browser-url-input').value = activeTab.url;
    document.getElementById('browser-iframe').src = activeTab.url;
    document.getElementById('browser-fallback-link').href = activeTab.url;
  }

  document.getElementById('hub-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('hub-search-input');
    const url = resolveDestination(input.value);
    if (!url) return;
    if (state.settings.openMode === 'stage') {
      openInBrowserStage(url, input.value.trim().slice(0, 22));
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    input.value = '';
  });

  document.getElementById('browser-exit-btn').addEventListener('click', () => {
    document.getElementById('browser-stage').classList.add('hidden');
  });
  document.getElementById('browser-new-tab').addEventListener('click', () => {
    openInBrowserStage('https://en.wikipedia.org/wiki/Special:Random', 'Wikipedia');
  });
  document.getElementById('browser-reload').addEventListener('click', () => {
    const iframe = document.getElementById('browser-iframe');
    if (iframe.src) iframe.src = iframe.src;
  });
  document.getElementById('browser-ext-open').addEventListener('click', () => {
    const url = document.getElementById('browser-url-input').value;
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  });
  document.getElementById('browser-url-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const url = resolveDestination(document.getElementById('browser-url-input').value);
    if (!url) return;
    const activeTab = browserTabs.find((t) => t.id === activeBrowserTabId);
    if (activeTab) {
      activeTab.url = url;
      activeTab.label = url.replace(/^https?:\/\//, '').slice(0, 22);
      renderBrowserStage();
    }
  });

  // Hub Shield Orb Toggle
  const hubShieldBtn = document.getElementById('hub-shield-btn');
  function syncShieldUI() {
    const on = state.settings.shieldLevel !== 'off';
    hubShieldBtn.classList.toggle('active', on);
    hubShieldBtn.title = `Shield: ${state.settings.shieldLevel.toUpperCase()} (click to cycle)`;
    document.querySelectorAll('#set-shield-level .seg-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === state.settings.shieldLevel);
    });
  }
  hubShieldBtn.addEventListener('click', () => {
    const order = ['off', 'basic', 'optimal', 'complete'];
    const idx = (order.indexOf(state.settings.shieldLevel) + 1) % order.length;
    state.settings.shieldLevel = order[idx];
    saveState();
    syncShieldUI();
    toast(`Shield set to ${state.settings.shieldLevel.toUpperCase()}`);
  });

  // Quick Study Tools Drawer (Pomodoro / Scratchpad / Calculator)
  const toolDrawer = document.getElementById('tool-drawer');
  const toolTitle = document.getElementById('tool-drawer-title');
  const toolBody = document.getElementById('tool-drawer-body');
  let activeTool = null;
  let pomoSeconds = 25 * 60;
  let pomoTimer = null;
  let calcExpr = '';

  function formatMMSS(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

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
        </div>
      `;
      const disp = document.getElementById('pomo-display');
      const tog = document.getElementById('pomo-toggle');
      tog.addEventListener('click', () => {
        if (pomoTimer) {
          clearInterval(pomoTimer);
          pomoTimer = null;
          tog.textContent = 'Start';
        } else {
          tog.textContent = 'Pause';
          pomoTimer = setInterval(() => {
            if (pomoSeconds > 0) {
              pomoSeconds--;
              if (document.getElementById('pomo-display')) {
                document.getElementById('pomo-display').textContent = formatMMSS(pomoSeconds);
              }
            } else {
              clearInterval(pomoTimer);
              pomoTimer = null;
              toast('Focus session complete!');
            }
          }, 1000);
        }
      });
      document.getElementById('pomo-25').addEventListener('click', () => {
        clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 25 * 60;
        disp.textContent = formatMMSS(pomoSeconds); tog.textContent = 'Start';
      });
      document.getElementById('pomo-5').addEventListener('click', () => {
        clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 5 * 60;
        disp.textContent = formatMMSS(pomoSeconds); tog.textContent = 'Start';
      });
      document.getElementById('pomo-reset').addEventListener('click', () => {
        clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 25 * 60;
        disp.textContent = formatMMSS(pomoSeconds); tog.textContent = 'Start';
      });
    } else if (tool === 'notes') {
      toolTitle.textContent = 'Quick Scratchpad (auto-saved)';
      toolBody.innerHTML = `
        <textarea class="scratch-area" id="scratch-input" placeholder="Jot down homework notes, due dates, or formulas..."></textarea>
        <div class="scratch-foot">
          <span id="scratch-chars">0 characters</span>
          <button type="button" class="inline-accent-btn" id="scratch-clear">Clear</button>
        </div>
      `;
      const area = document.getElementById('scratch-input');
      const count = document.getElementById('scratch-chars');
      area.value = state.scratchpad || '';
      count.textContent = `${area.value.length} characters`;
      area.addEventListener('input', () => {
        state.scratchpad = area.value;
        count.textContent = `${area.value.length} characters`;
        saveState();
      });
      document.getElementById('scratch-clear').addEventListener('click', () => {
        area.value = '';
        state.scratchpad = '';
        count.textContent = '0 characters';
        saveState();
      });
    } else if (tool === 'calc') {
      toolTitle.textContent = 'Quick Calculator';
      const keys = ['7','8','9','/','4','5','6','*','1','2','3','-','0','.','C','+','(',')','⌫','='];
      toolBody.innerHTML = `
        <div class="calc-display" id="calc-display">${calcExpr || '0'}</div>
        <div class="calc-grid" id="calc-grid"></div>
      `;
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
            } catch (_) {
              calcExpr = 'Error';
            }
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

  document.querySelectorAll('[data-open-tool]').forEach((btn) => {
    btn.addEventListener('click', () => renderToolDrawer(btn.dataset.openTool));
  });
  document.getElementById('close-tool-drawer').addEventListener('click', () => {
    toolDrawer.classList.add('hidden');
    activeTool = null;
    document.querySelectorAll('[data-open-tool]').forEach((b) => b.classList.remove('active'));
  });

  document.getElementById('hub-disguise-quick').addEventListener('click', () => openModal('disguise-modal'));
  document.getElementById('footer-cloak-btn').addEventListener('click', () => openModal('disguise-modal'));
  document.getElementById('footer-shortcuts').addEventListener('click', () => openCmdPalette());

  /* ==================== VIEW 2: GAMES ==================== */
  const gamesGrid = document.getElementById('games-grid');
  let activeGameId = null;

  function renderGames() {
    const q = (document.getElementById('games-search').value || '').trim().toLowerCase();
    const cat = document.getElementById('games-category').value;
    const sort = document.getElementById('games-sort').value;
    const builtinOnly = document.getElementById('games-playable-only').checked;

    let list = window.DustGames.GAMES.map((g) => ({
      ...g,
      totalPlays: g.plays + (state.gamePlays[g.id] || 0),
      faved: state.favoriteGames.includes(g.id)
    }));

    if (q) list = list.filter((g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q));
    if (cat !== 'all') list = list.filter((g) => g.category === cat);
    if (builtinOnly) list = list.filter((g) => g.builtin);

    if (sort === 'popular') list.sort((a, b) => b.totalPlays - a.totalPlays);
    else if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
    else if (sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === 'favorites') list.sort((a, b) => Number(b.faved) - Number(a.faved));

    const totalLocalPlays = Object.values(state.gamePlays).reduce((a, b) => a + b, 0);
    document.getElementById('games-total-count').textContent = window.DustGames.GAMES.length;
    document.getElementById('games-total-plays').textContent = totalLocalPlays.toLocaleString();
    document.getElementById('games-shown-count').textContent = `${list.length} shown`;

    gamesGrid.innerHTML = '';
    if (!list.length) {
      gamesGrid.innerHTML = '<p class="empty-hint">No games matched those filters.</p>';
      return;
    }

    list.forEach((g) => {
      const card = document.createElement('div');
      card.className = 'game-card';
      card.innerHTML = `
        <div class="game-art" style="background:${g.gradient}">
          <span class="game-art-symbol">${g.symbol}</span>
          <span class="game-art-title">${escapeHtml(g.title)}</span>
        </div>
        <span class="game-badge">${g.builtin ? 'Playable' : 'Phase 2'}</span>
        <button type="button" class="game-fav-btn ${g.faved ? 'faved' : ''}" title="Favorite">${g.faved ? '★' : '☆'}</button>
        <div class="game-overlay">
          <strong>${escapeHtml(g.title)}</strong>
          <div class="game-overlay-meta">
            <span>▶ ${g.totalPlays}</span>
            <span class="star">★ ${g.rating}</span>
            <span>${g.category}</span>
          </div>
        </div>
      `;

      card.querySelector('.game-fav-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.favoriteGames.includes(g.id)) {
          state.favoriteGames = state.favoriteGames.filter((id) => id !== g.id);
        } else {
          state.favoriteGames.push(g.id);
        }
        saveState();
        renderGames();
      });

      card.addEventListener('click', () => launchGame(g));
      gamesGrid.appendChild(card);
    });
  }

  function launchGame(game) {
    activeGameId = game.id;
    state.gamePlays[game.id] = (state.gamePlays[game.id] || 0) + 1;
    saveState();
    renderGames();

    document.getElementById('game-modal-title').textContent = game.title;
    document.getElementById('game-modal-sub').textContent = game.controls;
    const scorePill = document.getElementById('game-score-pill');
    const stage = document.getElementById('game-stage-container');

    openModal('game-modal');
    window.DustGames.mount(game.id, stage, (txt) => { scorePill.textContent = txt; });
  }

  document.getElementById('close-game-modal').addEventListener('click', () => {
    window.DustGames.teardown();
    closeModal('game-modal');
  });
  document.getElementById('game-restart-btn').addEventListener('click', () => {
    const g = window.DustGames.GAMES.find((x) => x.id === activeGameId);
    if (g) {
      window.DustGames.mount(
        g.id,
        document.getElementById('game-stage-container'),
        (txt) => { document.getElementById('game-score-pill').textContent = txt; }
      );
    }
  });

  document.getElementById('random-game-btn').addEventListener('click', () => {
    const playable = window.DustGames.GAMES.filter((g) => g.builtin);
    const pick = playable[Math.floor(Math.random() * playable.length)];
    if (pick) launchGame(pick);
  });

  document.getElementById('request-game-btn').addEventListener('click', () => {
    toast('Noted — tell me which games you want added in Phase 2!');
  });

  ['games-search', 'games-category', 'games-sort', 'games-playable-only'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderGames);
    document.getElementById(id).addEventListener('change', renderGames);
  });

  /* ==================== VIEW 3: MUSIC ==================== */
  let musicMode = 'discover'; // discover | library
  const featuredTrack = window.DustAudio.TRACKS[0];

  function renderMusic() {
    const q = (document.getElementById('music-search').value || '').trim().toLowerCase();
    const audioState = window.DustAudio.getState();

    document.getElementById('liked-count').textContent = state.likedTracks.length;
    document.getElementById('music-tab-discover').className = musicMode === 'discover' ? 'ember-btn active' : 'ghost-btn';
    document.getElementById('music-tab-library').className = musicMode === 'library' ? 'ember-btn active' : 'ghost-btn';

    // Featured Hero Card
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
    document.getElementById('music-grid-sub').textContent =
      musicMode === 'library' ? 'Saved locally to your browser' : 'Curated synth & ambient channels built directly into Dust';

    let tracks = window.DustAudio.TRACKS;
    if (musicMode === 'library') {
      tracks = tracks.filter((t) => state.likedTracks.includes(t.id));
    }
    if (q) {
      tracks = tracks.filter((t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.mood.toLowerCase().includes(q)
      );
    }

    const grid = document.getElementById('music-grid');
    grid.innerHTML = '';
    if (!tracks.length) {
      grid.innerHTML = '<p class="empty-hint">No tracks found. Heart any track to save it to your Library.</p>';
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
    renderMusic();
  });

  // Mini-Player Sync
  window.DustAudio.subscribe(({ track, isPlaying }) => {
    const bar = document.getElementById('mini-player');
    if (!track) {
      bar.classList.add('hidden');
      renderMusic();
      return;
    }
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
  document.getElementById('mini-volume').addEventListener('input', (e) => {
    window.DustAudio.setVolume(Number(e.target.value) / 100);
  });

  /* ==================== VIEW 4: AI STUDIO ==================== */
  function generateLocalStudyReply(prompt, model) {
    const low = prompt.toLowerCase();
    const who = state.user.signedIn ? state.user.nickname : 'there';

    if (low.includes('pomodoro') || low.includes('study plan')) {
      return `Here is a crisp 25-minute Pomodoro block (${model}):\n\n1. 00:00 – 05:00  Skim chapter headings & highlight the 3 hardest concepts.\n2. 05:00 – 18:00  Active recall: close your notes and write down what you remember.\n3. 18:00 – 25:00  Check gaps & run 5 quick self-test questions.\n4. 05:00 Break    Step away from the screen, grab water.\n\nTip: You can launch Dust's built-in Focus Timer right from the Hub dock.`;
    }
    if (low.includes('photosynthesis')) {
      return `Photosynthesis in 5 crisp points:\n\n• Plants absorb sunlight using chlorophyll inside chloroplasts.\n• Roots pull in water (H₂O) while leaves take in carbon dioxide (CO₂).\n• Light energy splits water and powers the conversion of CO₂ into glucose (C₆H₁₂O₆).\n• Oxygen (O₂) is released as a byproduct into the air.\n• Overall equation: 6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂.`;
    }
    if (low.includes('quiz') || low.includes('history')) {
      return `Quick 3-question check:\n\n1. Which invention around 1440 dramatically accelerated the spread of books in Europe?\n   A) Steam engine  B) Movable-type printing press  C) Telegraph\n\n2. Which ancient civilization built Machu Picchu?\n   A) Maya  B) Aztec  C) Inca\n\n3. What year did the Apollo 11 Moon landing take place?\n   A) 1965  B) 1969  C) 1973\n\nReply with your letters (e.g. "B, C, B") and I'll check them!`;
    }
    if (low.includes('outline') || low.includes('essay')) {
      return `Five-Paragraph Essay Outline:\n\nI. Introduction\n   • Hook: Why the topic matters today\n   • Context: 1–2 sentences of background\n   • Thesis: Your clear 3-part claim\n\nII. Body Paragraph 1 — Main Point A + Evidence + Analysis\nIII. Body Paragraph 2 — Main Point B + Evidence + Analysis\nIV. Body Paragraph 3 — Counterargument & Rebuttal\n\nV. Conclusion\n   • Restate thesis in fresh words + closing takeaway.`;
    }
    if (/^(hi|hey|yo|hello|sup)\b/.test(low)) {
      return `Hey ${who}! I'm running in Phase 1 local study mode (${model}). Ask for an essay outline, a Pomodoro plan, flashcards, or plug in a live API backend in Phase 2.`;
    }
    return `[${model} — Phase 1 Local Mode]\n\nGot your prompt: "${prompt.slice(0, 120)}${prompt.length > 120 ? '...' : ''}"\n\nHere's a quick structure to tackle it:\n• Break the question into 2–3 core sub-parts.\n• Draft your key definitions first in the Hub Scratchpad.\n• Once Phase 2 connects an AI API endpoint, this exact chat UI will stream live answers here.`;
  }

  function renderAi() {
    document.getElementById('ai-model-label').textContent = state.aiModel;
    document.getElementById('ai-token-count').textContent = `${state.aiTokens.toLocaleString()} / 100,000`;
    document.getElementById('ai-quota-fill').style.width = `${Math.min(100, Math.max(2, (state.aiTokens / 100000) * 100))}%`;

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
        btn.addEventListener('click', () => {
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
        if (m.role === 'assistant') {
          row.innerHTML = `<span class="ai-avatar">✦</span><div class="ai-bubble">${escapeHtml(m.text)}</div>`;
        } else {
          row.innerHTML = `<div class="ai-bubble">${escapeHtml(m.text)}</div>`;
        }
        msgsEl.appendChild(row);
      });
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
  }

  function sendAiMessage(text) {
    const clean = text.trim();
    if (!clean) return;
    let chat = state.aiChats.find((c) => c.id === state.activeAiChatId);
    if (!chat) {
      chat = {
        id: 'ai_' + Date.now(),
        title: clean.slice(0, 32),
        updated: 'now',
        messages: []
      };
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
  document.getElementById('ai-model-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    aiModelMenu.classList.toggle('hidden');
  });
  aiModelMenu.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => {
      state.aiModel = b.dataset.model;
      aiModelMenu.classList.add('hidden');
      saveState();
      renderAi();
    });
  });
  window.addEventListener('click', () => aiModelMenu.classList.add('hidden'));

  document.getElementById('ai-new-chat-btn').addEventListener('click', () => {
    state.activeAiChatId = null;
    saveState();
    renderAi();
    document.getElementById('ai-input').focus();
  });

  document.querySelectorAll('.prompt-card').forEach((card) => {
    card.addEventListener('click', () => sendAiMessage(card.dataset.prompt));
  });

  const aiInput = document.getElementById('ai-input');
  document.getElementById('ai-composer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    sendAiMessage(aiInput.value);
    aiInput.value = '';
  });
  aiInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendAiMessage(aiInput.value);
      aiInput.value = '';
    }
  });

  /* ==================== VIEW 5: LOUNGE / CHAT ==================== */
  function renderChat() {
    // Custom rooms
    const roomsList = document.getElementById('custom-rooms-list');
    roomsList.innerHTML = '';
    if (!state.chatRooms.length) {
      roomsList.innerHTML = '<p class="empty-hint">No custom rooms yet.</p>';
    } else {
      state.chatRooms.forEach((r) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'channel-item' + (state.activeChannel === r.id ? ' active' : '');
        btn.innerHTML = `
          <span class="chan-badge">#</span>
          <span class="chan-meta">
            <strong>${escapeHtml(r.name)}</strong>
            <small>${escapeHtml(r.topic || 'custom room')}</small>
          </span>
        `;
        btn.addEventListener('click', () => {
          state.activeChannel = r.id;
          saveState();
          renderChat();
        });
        roomsList.appendChild(btn);
      });
    }

    document.querySelectorAll('.channel-group .channel-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.channel === state.activeChannel);
    });

    let activeName = 'Lobby';
    let activeTopic = 'Everyone on Dust. Messages save locally in Phase 1.';
    let activeIcon = '#';
    if (state.activeChannel === 'study') {
      activeName = 'Study Hall';
      activeTopic = 'Drop study notes, formulas, and assignment checklists.';
      activeIcon = '✦';
    } else if (state.activeChannel !== 'lobby') {
      const room = state.chatRooms.find((r) => r.id === state.activeChannel);
      if (room) {
        activeName = room.name;
        activeTopic = room.topic || 'Custom Lounge room.';
      }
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
      row.innerHTML = `
        <div class="chat-msg-av" style="background:${grad}">${escapeHtml((m.author || 'G')[0].toUpperCase())}</div>
        <div>
          <div class="chat-msg-head">
            <span class="chat-msg-name" style="color:${m.color1 || '#f59e0b'}">${escapeHtml(m.author)}</span>
            <span class="chat-msg-handle">@${escapeHtml(m.handle)}</span>
            <span class="chat-msg-time">${escapeHtml(m.time)}</span>
          </div>
          <div class="chat-msg-text">${escapeHtml(m.text)}</div>
        </div>
      `;
      feed.appendChild(row);
    });
    feed.scrollTop = feed.scrollHeight;
  }

  document.querySelectorAll('.channel-group .channel-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeChannel = btn.dataset.channel;
      saveState();
      renderChat();
    });
  });

  document.getElementById('chat-composer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('chat-input');
    const txt = inp.value.trim();
    if (!txt) return;
    if (!state.chatMessages[state.activeChannel]) state.chatMessages[state.activeChannel] = [];
    state.chatMessages[state.activeChannel].push({
      id: 'cm_' + Date.now(),
      author: state.user.nickname || 'Guest',
      handle: state.user.username || 'guest',
      color1: state.user.color1,
      color2: state.user.color2,
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      text: txt
    });
    inp.value = '';
    saveState();
    renderChat();
  });

  document.getElementById('new-room-btn').addEventListener('click', () => {
    openModal('room-modal');
    setTimeout(() => document.getElementById('room-name-input').focus(), 40);
  });

  document.getElementById('room-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('room-name-input').value.trim();
    const topic = document.getElementById('room-topic-input').value.trim();
    if (!name) return;
    const id = 'room_' + Date.now();
    state.chatRooms.push({ id, name, topic });
    state.chatMessages[id] = [
      {
        id: 'sys_' + Date.now(),
        author: 'Dust System',
        handle: 'dust',
        color1: '#fde68a',
        color2: '#f59e0b',
        time: 'now',
        text: `Room #${name} created.`
      }
    ];
    state.activeChannel = id;
    document.getElementById('room-name-input').value = '';
    document.getElementById('room-topic-input').value = '';
    saveState();
    renderChat();
    closeModal('room-modal');
    toast(`Created room #${name}`);
  });

  /* ==================== VIEW 6: SETTINGS ==================== */
  function switchSettingsTab(tabName) {
    document.querySelectorAll('.settings-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.stab === tabName);
    });
    document.querySelectorAll('.settings-pane').forEach((p) => {
      p.classList.toggle('active', p.id === 'stab-' + tabName);
    });
  }

  document.querySelectorAll('.settings-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchSettingsTab(btn.dataset.stab));
  });

  ['set-nickname', 'set-bio', 'set-color-1', 'set-color-2'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateProfilePreview);
  });

  document.getElementById('save-profile-btn').addEventListener('click', () => {
    state.user.nickname = document.getElementById('set-nickname').value.trim() || state.user.username || 'Guest';
    state.user.bio = document.getElementById('set-bio').value.trim();
    state.user.color1 = document.getElementById('set-color-1').value;
    state.user.color2 = document.getElementById('set-color-2').value;
    state.user.signedIn = true;
    saveState();
    syncUserUI();
    toast('Profile saved');
  });

  // Search Engine & Open Mode & Particles
  const engineSel = document.getElementById('set-search-engine');
  engineSel.value = state.settings.searchEngine;
  function syncHubEngineLabel() {
    const eng = SEARCH_ENGINES[state.settings.searchEngine] || SEARCH_ENGINES.duckduckgo;
    document.getElementById('hub-engine-label').textContent = 'Engine: ' + eng.name;
  }
  syncHubEngineLabel();
  engineSel.addEventListener('change', () => {
    state.settings.searchEngine = engineSel.value;
    saveState();
    syncHubEngineLabel();
    toast('Search engine updated');
  });

  document.querySelectorAll('#set-open-mode .seg-opt').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.val === state.settings.openMode);
    btn.addEventListener('click', () => {
      state.settings.openMode = btn.dataset.val;
      document.querySelectorAll('#set-open-mode .seg-opt').forEach((b) => b.classList.toggle('active', b === btn));
      saveState();
    });
  });

  document.querySelectorAll('#set-shield-level .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.shieldLevel = btn.dataset.val;
      saveState();
      syncShieldUI();
    });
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
      const t = btn.dataset.presetTitle;
      const iconKey = btn.dataset.presetIcon;
      applyCloak(t, PRESET_ICONS[iconKey] || '');
      closeModal('disguise-modal');
      toast(`Tab disguised as "${t}"`);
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

  // Panic URL
  const panicInput = document.getElementById('set-panic-url');
  panicInput.value = state.settings.panicUrl;
  panicInput.addEventListener('change', () => {
    state.settings.panicUrl = panicInput.value.trim() || 'https://classroom.google.com';
    saveState();
    toast('Panic URL saved');
  });

  // Accent Swatches
  document.querySelectorAll('#accent-swatches .swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyAccent(btn.dataset.accent);
      toast(`Accent switched to ${btn.textContent.trim()}`);
    });
  });

  // Data Export / Import / Reset
  document.getElementById('export-data-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dust-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Backup exported');
  });

  document.getElementById('import-data-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(imported));
        state = loadState();
        initAllViews();
        toast('Backup imported');
      } catch (_) {
        toast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('reset-data-btn').addEventListener('click', () => {
    if (!confirm('Reset all Dust settings, notes, and local chats?')) return;
    localStorage.removeItem(STORAGE_KEY);
    state = loadState();
    initAllViews();
    toast('All local data reset');
  });

  /* ==================== COMMAND PALETTE (CTRL + K) & PANIC KEY ==================== */
  const cmdInput = document.getElementById('cmd-input');
  const cmdResults = document.getElementById('cmd-results');

  function getCommands() {
    return [
      { label: 'Go to Hub', hint: '#/home', run: () => navigate('home') },
      { label: 'Go to Games Arcade', hint: '#/games', run: () => navigate('games') },
      { label: 'Go to Focus Music', hint: '#/music', run: () => navigate('music') },
      { label: 'Go to AI Studio', hint: '#/ai', run: () => navigate('ai') },
      { label: 'Go to Lounge Chat', hint: '#/chat', run: () => navigate('chat') },
      { label: 'Go to Settings', hint: '#/settings', run: () => navigate('settings') },
      { label: 'Disguise Tab: Google Docs', hint: 'Cloak', run: () => { applyCloak('Untitled document - Google Docs', PRESET_ICONS.docs); toast('Tab disguised as Google Docs'); } },
      { label: 'Disguise Tab: Google Classroom', hint: 'Cloak', run: () => { applyCloak('Classes', PRESET_ICONS.classroom); toast('Tab disguised as Google Classroom'); } },
      { label: 'Reset Tab Disguise to Dust', hint: 'Cloak', run: () => { applyCloak('Dust', ''); toast('Tab reset to Dust'); } },
      { label: 'Launch Dust Snake', hint: 'Game', run: () => { navigate('games'); launchGame(window.DustGames.GAMES[0]); } },
      { label: 'Launch Ember 2048', hint: 'Game', run: () => { navigate('games'); launchGame(window.DustGames.GAMES[1]); } },
      { label: 'Toggle Focus Music Playback', hint: 'Audio', run: () => window.DustAudio.togglePlay() },
      { label: 'Open Focus Timer (Pomodoro)', hint: 'Tool', run: () => { navigate('home'); renderToolDrawer('pomodoro'); } },
      { label: 'Theme: Solar Ember', hint: 'Accent', run: () => applyAccent('ember') },
      { label: 'Theme: Frost Cyan', hint: 'Accent', run: () => applyAccent('frost') },
      { label: 'Theme: Emerald', hint: 'Accent', run: () => applyAccent('emerald') }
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
      btn.addEventListener('click', () => {
        closeModal('cmd-modal');
        item.run();
      });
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
  cmdInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = cmdResults.querySelector('.cmd-item');
      if (first) first.click();
    }
  });

  let lastBacktick = 0;
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCmdPalette();
      return;
    }
    if (e.key === 'Escape') {
      window.DustGames.teardown();
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (e.key === '`' && tag !== 'input' && tag !== 'textarea') {
      const now = Date.now();
      if (now - lastBacktick < 450) {
        window.location.href = state.settings.panicUrl || 'https://classroom.google.com';
      }
      lastBacktick = now;
    }
  });

  /* ==================== UTILS & BOOT ==================== */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initAllViews() {
    applyAccent(state.settings.accent);
    applyCloak(state.settings.cloakTitle, state.settings.cloakIcon);
    syncUserUI();
    syncShieldUI();
    renderGames();
    renderMusic();
    renderAi();
    renderChat();
    syncRouteFromHash();
  }

  initAllViews();
})();
