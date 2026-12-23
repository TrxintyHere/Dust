// c:\Users\corde\Documents\Dust\js\games.js
// Language: JavaScript (ES2020) / HTML5 Canvas & DOM / Target: Dust Built-In Arcade

(function () {
  const GAMES = [
    {
      id: 'dust-snake',
      title: 'Dust Snake',
      category: 'Classics',
      rating: 4.9,
      plays: 420,
      builtin: true,
      symbol: '🐍',
      controls: 'Use Arrow Keys or WASD to collect ember orbs.',
      gradient: 'linear-gradient(135deg, #451a03, #f59e0b 65%, #18181b)'
    },
    {
      id: 'ember-2048',
      title: 'Ember 2048',
      category: 'Puzzle',
      rating: 4.8,
      plays: 385,
      builtin: true,
      symbol: '◈',
      controls: 'Use Arrow Keys or WASD to merge matching tiles.',
      gradient: 'linear-gradient(135deg, #7c2d12, #ea580c 60%, #09090b)'
    },
    {
      id: 'solar-dodge',
      title: 'Solar Dodge',
      category: 'Arcade',
      rating: 4.8,
      plays: 312,
      builtin: true,
      symbol: '☄',
      controls: 'Move Left / Right (Arrow Keys, A/D, or Mouse) to survive falling meteors.',
      gradient: 'linear-gradient(135deg, #1e1b4b, #6366f1 58%, #09090b)'
    },
    {
      id: 'neon-reflex',
      title: 'Neon Reflex',
      category: 'Action',
      rating: 4.7,
      plays: 278,
      builtin: true,
      symbol: '⚡',
      controls: 'Wait for the pad to flash gold, then click as fast as possible.',
      gradient: 'linear-gradient(135deg, #064e3b, #10b981 60%, #09090b)'
    },
    {
      id: 'memory-pulse',
      title: 'Memory Pulse',
      category: 'Puzzle',
      rating: 4.6,
      plays: 214,
      builtin: true,
      symbol: '✦',
      controls: 'Flip cards to match all 8 symbol pairs in the fewest moves.',
      gradient: 'linear-gradient(135deg, #581c87, #a855f7 60%, #09090b)'
    },
    {
      id: 'tic-tac-ai',
      title: 'Grid Duel',
      category: 'Strategy',
      rating: 4.5,
      plays: 196,
      builtin: true,
      symbol: '✕',
      controls: 'Outsmart the Dust Bot in classic 3×3 Grid Duel.',
      gradient: 'linear-gradient(135deg, #881337, #f43f5e 60%, #09090b)'
    },
    {
      id: 'drift-runner',
      title: 'Drift Runner',
      category: 'Arcade',
      rating: 4.7,
      plays: 164,
      builtin: false,
      symbol: '🏎',
      controls: 'Phase 2 external slot ready for custom WebGL / HTML5 embed.',
      gradient: 'linear-gradient(135deg, #0c4a6e, #0284c7 60%, #09090b)'
    },
    {
      id: 'voxel-craft',
      title: 'Voxel Sandbox',
      category: 'Classics',
      rating: 4.9,
      plays: 510,
      builtin: false,
      symbol: '🧊',
      controls: 'Phase 2 external slot ready for custom WebGL / HTML5 embed.',
      gradient: 'linear-gradient(135deg, #14532d, #22c55e 60%, #09090b)'
    },
    {
      id: 'orbit-dash',
      title: 'Orbit Dash',
      category: 'Action',
      rating: 4.6,
      plays: 229,
      builtin: false,
      symbol: '🪐',
      controls: 'Phase 2 external slot ready for custom WebGL / HTML5 embed.',
      gradient: 'linear-gradient(135deg, #312e81, #818cf8 60%, #09090b)'
    },
    {
      id: 'chess-club',
      title: 'Obsidian Chess',
      category: 'Strategy',
      rating: 4.8,
      plays: 271,
      builtin: false,
      symbol: '♞',
      controls: 'Phase 2 external slot ready for custom WebGL / HTML5 embed.',
      gradient: 'linear-gradient(135deg, #27272a, #71717a 60%, #09090b)'
    },
    {
      id: 'slice-stack',
      title: 'Stack Cut',
      category: 'Arcade',
      rating: 4.4,
      plays: 145,
      builtin: false,
      symbol: '🔪',
      controls: 'Phase 2 external slot ready for custom WebGL / HTML5 embed.',
      gradient: 'linear-gradient(135deg, #164e63, #06b6d4 60%, #09090b)'
    },
    {
      id: 'word-forge',
      title: 'Word Forge',
      category: 'Puzzle',
      rating: 4.7,
      plays: 188,
      builtin: false,
      symbol: 'Aa',
      controls: 'Phase 2 external slot ready for custom WebGL / HTML5 embed.',
      gradient: 'linear-gradient(135deg, #713f12, #eab308 60%, #09090b)'
    }
  ];

  let activeCleanup = null;

  function teardown() {
    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }
  }

  function mount(gameId, container, setScore) {
    teardown();
    container.innerHTML = '';
    setScore('Score: 0');

    switch (gameId) {
      case 'dust-snake':
        activeCleanup = runSnake(container, setScore);
        break;
      case 'ember-2048':
        activeCleanup = run2048(container, setScore);
        break;
      case 'solar-dodge':
        activeCleanup = runSolarDodge(container, setScore);
        break;
      case 'neon-reflex':
        activeCleanup = runReflex(container, setScore);
        break;
      case 'memory-pulse':
        activeCleanup = runMemory(container, setScore);
        break;
      case 'tic-tac-ai':
        activeCleanup = runTicTac(container, setScore);
        break;
      default:
        container.innerHTML = `
          <div style="text-align:center;max-width:360px;padding:20px;">
            <div style="font-size:40px;margin-bottom:10px;">✦</div>
            <h4 style="font-size:17px;margin-bottom:6px;">Phase 2 Game Slot Ready</h4>
            <p style="font-size:13px;color:#8b8b98;line-height:1.5;">
              This card is wired into the Dust Arcade catalog. In Phase 2, point it to your self-hosted HTML5 game bundle or embed URL — try any of the 6 <strong>Built-in</strong> games right now!
            </p>
          </div>
        `;
        break;
    }
  }

  /* 1. DUST SNAKE */
  function runSnake(container, setScore) {
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 360;
    canvas.className = 'game-canvas';
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const cell = 18;
    const grid = 20;

    let snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    let dir = { x: 1, y: 0 };
    let nextDir = { x: 1, y: 0 };
    let food = spawnFood();
    let score = 0;
    let over = false;

    function spawnFood() {
      let pt;
      do {
        pt = { x: Math.floor(Math.random() * grid), y: Math.floor(Math.random() * grid) };
      } while (snake.some((s) => s.x === pt.x && s.y === pt.y));
      return pt;
    }

    function onKey(e) {
      const k = e.key.toLowerCase();
      if ((k === 'arrowup' || k === 'w') && dir.y === 0) nextDir = { x: 0, y: -1 };
      else if ((k === 'arrowdown' || k === 's') && dir.y === 0) nextDir = { x: 0, y: 1 };
      else if ((k === 'arrowleft' || k === 'a') && dir.x === 0) nextDir = { x: -1, y: 0 };
      else if ((k === 'arrowright' || k === 'd') && dir.x === 0) nextDir = { x: 1, y: 0 };
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);

    function draw() {
      ctx.fillStyle = '#07070b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle grid dots
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let gx = 0; gx < grid; gx++) {
        for (let gy = 0; gy < grid; gy++) {
          ctx.fillRect(gx * cell + 8, gy * cell + 8, 2, 2);
        }
      }

      // Food orb
      ctx.fillStyle = '#fde68a';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(food.x * cell + cell / 2, food.y * cell + cell / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Snake
      snake.forEach((seg, i) => {
        ctx.fillStyle = i === 0 ? '#fde68a' : i % 2 === 0 ? '#f59e0b' : '#d97706';
        ctx.fillRect(seg.x * cell + 2, seg.y * cell + 2, cell - 4, cell - 4);
      });

      if (over) {
        ctx.fillStyle = 'rgba(4,4,6,0.75)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#fff';
        ctx.font = '700 22px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Game Over', canvas.width / 2, canvas.height / 2 - 6);
        ctx.fillStyle = '#a1a1aa';
        ctx.font = '500 13px Inter, sans-serif';
        ctx.fillText('Click Restart to play again', canvas.width / 2, canvas.height / 2 + 18);
      }
    }

    const tick = setInterval(() => {
      if (over) return;
      dir = nextDir;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (
        head.x < 0 || head.x >= grid || head.y < 0 || head.y >= grid ||
        snake.some((s) => s.x === head.x && s.y === head.y)
      ) {
        over = true;
        draw();
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10;
        setScore('Score: ' + score);
        food = spawnFood();
      } else {
        snake.pop();
      }
      draw();
    }, 110);

    draw();
    return () => {
      clearInterval(tick);
      window.removeEventListener('keydown', onKey);
    };
  }

  /* 2. EMBER 2048 */
  function run2048(container, setScore) {
    const gridEl = document.createElement('div');
    gridEl.className = 'g2048-grid';
    container.appendChild(gridEl);

    let board = Array(16).fill(0);
    let score = 0;

    const palette = {
      0: ['#14141c', '#52525b'],
      2: ['#27272f', '#f4f4f6'],
      4: ['#3f2e18', '#fde68a'],
      8: ['#78350f', '#fef3c7'],
      16: ['#b45309', '#fff'],
      32: ['#d97706', '#fff'],
      64: ['#ea580c', '#fff'],
      128: ['#f59e0b', '#09090b'],
      256: ['#fbbf24', '#09090b'],
      512: ['#fde047', '#09090b'],
      1024: ['#f43f5e', '#fff'],
      2048: ['#a855f7', '#fff']
    };

    function addTile() {
      const empties = board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i !== -1);
      if (!empties.length) return;
      const pick = empties[Math.floor(Math.random() * empties.length)];
      board[pick] = Math.random() < 0.9 ? 2 : 4;
    }

    function render() {
      gridEl.innerHTML = '';
      board.forEach((v) => {
        const cell = document.createElement('div');
        cell.className = 'g2048-cell';
        const [bg, fg] = palette[v] || ['#f59e0b', '#09090b'];
        cell.style.background = bg;
        cell.style.color = fg;
        cell.textContent = v || '';
        gridEl.appendChild(cell);
      });
      setScore('Score: ' + score);
    }

    function slideLine(line) {
      const nums = line.filter((v) => v !== 0);
      for (let i = 0; i < nums.length - 1; i++) {
        if (nums[i] === nums[i + 1]) {
          nums[i] *= 2;
          score += nums[i];
          nums.splice(i + 1, 1);
        }
      }
      while (nums.length < 4) nums.push(0);
      return nums;
    }

    function move(dir) {
      const prev = board.join(',');
      for (let i = 0; i < 4; i++) {
        let line = [];
        for (let j = 0; j < 4; j++) {
          const idx = dir === 'left' || dir === 'right' ? i * 4 + j : j * 4 + i;
          line.push(board[idx]);
        }
        if (dir === 'right' || dir === 'down') line.reverse();
        line = slideLine(line);
        if (dir === 'right' || dir === 'down') line.reverse();
        for (let j = 0; j < 4; j++) {
          const idx = dir === 'left' || dir === 'right' ? i * 4 + j : j * 4 + i;
          board[idx] = line[j];
        }
      }
      if (board.join(',') !== prev) {
        addTile();
        render();
      }
    }

    function onKey(e) {
      const map = {
        arrowleft: 'left', a: 'left',
        arrowright: 'right', d: 'right',
        arrowup: 'up', w: 'up',
        arrowdown: 'down', s: 'down'
      };
      const d = map[e.key.toLowerCase()];
      if (!d) return;
      e.preventDefault();
      move(d);
    }

    addTile();
    addTile();
    render();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }

  /* 3. SOLAR DODGE */
  function runSolarDodge(container, setScore) {
    const canvas = document.createElement('canvas');
    canvas.width = 460;
    canvas.height = 340;
    canvas.className = 'game-canvas';
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let playerX = 230;
    const keys = {};
    let meteors = [];
    let score = 0;
    let alive = true;
    let raf = null;

    function onDown(e) { keys[e.key.toLowerCase()] = true; }
    function onUp(e) { keys[e.key.toLowerCase()] = false; }
    function onMove(e) {
      const rect = canvas.getBoundingClientRect();
      playerX = Math.max(18, Math.min(canvas.width - 18, ((e.clientX - rect.left) / rect.width) * canvas.width));
    }
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    canvas.addEventListener('mousemove', onMove);

    function loop() {
      ctx.fillStyle = '#07070c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (alive) {
        if (keys['arrowleft'] || keys['a']) playerX -= 5.2;
        if (keys['arrowright'] || keys['d']) playerX += 5.2;
        playerX = Math.max(18, Math.min(canvas.width - 18, playerX));

        if (Math.random() < 0.065) {
          meteors.push({
            x: 16 + Math.random() * (canvas.width - 32),
            y: -14,
            r: 7 + Math.random() * 10,
            vy: 2.6 + Math.random() * 2.8 + score * 0.002
          });
        }

        score++;
        if (score % 6 === 0) setScore('Score: ' + Math.floor(score / 6));

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.y += m.vy;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fillStyle = '#fb923c';
          ctx.fill();

          if (Math.hypot(m.x - playerX, m.y - 304) < m.r + 11) {
            alive = false;
          }
          if (m.y > canvas.height + 24) meteors.splice(i, 1);
        }
      }

      // Player ship
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(playerX, 290);
      ctx.lineTo(playerX - 13, 316);
      ctx.lineTo(playerX + 13, 316);
      ctx.closePath();
      ctx.fill();

      if (!alive) {
        ctx.fillStyle = 'rgba(4,4,6,0.72)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#fff';
        ctx.font = '700 22px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Impact! Score: ' + Math.floor(score / 6), canvas.width / 2, 165);
        ctx.fillStyle = '#a1a1aa';
        ctx.font = '500 13px Inter, sans-serif';
        ctx.fillText('Click Restart to fly again', canvas.width / 2, 190);
        return;
      }
      raf = requestAnimationFrame(loop);
    }

    raf = requestAnimationFrame(loop);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      canvas.removeEventListener('mousemove', onMove);
    };
  }

  /* 4. NEON REFLEX */
  function runReflex(container, setScore) {
    const pad = document.createElement('div');
    pad.className = 'reflex-pad';
    pad.style.background = '#12121a';
    pad.innerHTML = '<span>Click anywhere to start</span><small style="font-size:13px;color:#8b8b98;">Test your reaction time in milliseconds</small>';
    container.appendChild(pad);

    let state = 'idle'; // idle | waiting | ready
    let timer = null;
    let startTime = 0;
    let best = null;

    function trigger() {
      if (state === 'idle') {
        state = 'waiting';
        pad.style.background = '#2a1215';
        pad.innerHTML = '<span>Wait for gold...</span><small style="font-size:13px;color:#fca5a5;">Do not click early</small>';
        timer = setTimeout(() => {
          state = 'ready';
          startTime = performance.now();
          pad.style.background = '#d97706';
          pad.innerHTML = '<span style="color:#09090b;">CLICK NOW!</span>';
        }, 1200 + Math.random() * 2600);
      } else if (state === 'waiting') {
        clearTimeout(timer);
        state = 'idle';
        pad.style.background = '#181822';
        pad.innerHTML = '<span>Too early!</span><small style="font-size:13px;color:#8b8b98;">Click to try again</small>';
      } else if (state === 'ready') {
        const ms = Math.round(performance.now() - startTime);
        if (best === null || ms < best) best = ms;
        setScore('Best: ' + best + ' ms');
        state = 'idle';
        pad.style.background = '#12121a';
        pad.innerHTML = `<span>${ms} ms</span><small style="font-size:13px;color:#fde68a;">Click to go again</small>`;
      }
    }

    pad.addEventListener('mousedown', trigger);
    return () => {
      clearTimeout(timer);
      pad.removeEventListener('mousedown', trigger);
    };
  }

  /* 5. MEMORY PULSE */
  function runMemory(container, setScore) {
    const icons = ['☀', '☄', '✦', '◈', '⚡', '🪐', '✿', '♞'];
    const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
    const gridEl = document.createElement('div');
    gridEl.className = 'memory-grid';
    container.appendChild(gridEl);

    let flipped = [];
    let matched = 0;
    let moves = 0;
    let locked = false;

    deck.forEach((sym, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mem-card';
      btn.textContent = '?';
      btn.addEventListener('click', () => {
        if (locked || btn.classList.contains('revealed') || btn.classList.contains('matched')) return;
        btn.classList.add('revealed');
        btn.textContent = sym;
        flipped.push({ btn, sym });
        if (flipped.length === 2) {
          moves++;
          setScore('Moves: ' + moves);
          const [a, b] = flipped;
          if (a.sym === b.sym) {
            a.btn.classList.add('matched');
            b.btn.classList.add('matched');
            flipped = [];
            matched++;
            if (matched === icons.length) setScore(`Cleared in ${moves} moves!`);
          } else {
            locked = true;
            setTimeout(() => {
              a.btn.classList.remove('revealed');
              b.btn.classList.remove('revealed');
              a.btn.textContent = '?';
              b.btn.textContent = '?';
              flipped = [];
              locked = false;
            }, 620);
          }
        }
      });
      gridEl.appendChild(btn);
    });

    return () => {};
  }

  /* 6. TIC-TAC-TOE AI */
  function runTicTac(container, setScore) {
    const wrap = document.createElement('div');
    wrap.style.textAlign = 'center';
    const gridEl = document.createElement('div');
    gridEl.className = 'ttt-grid';
    const statusEl = document.createElement('p');
    statusEl.style.marginTop = '14px';
    statusEl.style.color = '#a1a1aa';
    statusEl.textContent = 'Your turn (X)';
    wrap.appendChild(gridEl);
    wrap.appendChild(statusEl);
    container.appendChild(wrap);

    const cells = Array(9).fill('');
    let done = false;
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

    function checkWin(mark) {
      return wins.some((line) => line.every((idx) => cells[idx] === mark));
    }

    function botMove() {
      const empties = cells.map((v, i) => (v === '' ? i : -1)).filter((i) => i !== -1);
      if (!empties.length) return;
      // Try winning or blocking first
      for (const target of ['O', 'X']) {
        for (const i of empties) {
          cells[i] = target;
          const ok = checkWin(target);
          cells[i] = '';
          if (ok) return place(i, 'O');
        }
      }
      const pick = cells[4] === '' ? 4 : empties[Math.floor(Math.random() * empties.length)];
      place(pick, 'O');
    }

    function place(idx, mark) {
      cells[idx] = mark;
      render();
      if (checkWin(mark)) {
        done = true;
        statusEl.textContent = mark === 'X' ? 'You win!' : 'Dust Bot wins!';
        setScore(mark === 'X' ? 'Win!' : 'Bot Win');
      } else if (cells.every((c) => c !== '')) {
        done = true;
        statusEl.textContent = 'Draw game.';
        setScore('Draw');
      }
    }

    function render() {
      gridEl.innerHTML = '';
      cells.forEach((v, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ttt-cell';
        b.textContent = v;
        if (v === 'O') b.style.color = '#a1a1aa';
        b.addEventListener('click', () => {
          if (done || cells[i] !== '') return;
          place(i, 'X');
          if (!done) setTimeout(botMove, 240);
        });
        gridEl.appendChild(b);
      });
    }

    render();
    return () => {};
  }

  window.DustGames = { GAMES, mount, teardown };
})();
