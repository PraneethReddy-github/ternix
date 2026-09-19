/* Ternix website — hero terminal module.
 * Autoplays a scripted Ternix session; becomes an interactive fake shell on click/keypress.
 * API: initTerminal(root) → { destroy() }
 */

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX_LINES = 300;
const REPO_URL = 'https://github.com/PraneethReddy-github/ternix';

const STYLE = `
.term-screen{position:relative;font-family:var(--font-mono,ui-monospace,monospace);font-size:13px;line-height:1.55;
  color:var(--term-text,#dfe4f2);background:var(--term-bg,#0a0c12);padding:14px 16px;height:100%;min-height:360px;
  overflow:hidden;outline:none;cursor:text;user-select:text;-webkit-user-select:text;white-space:pre-wrap;
  overflow-wrap:anywhere;word-break:break-word;transition:opacity .45s ease}
.term-screen.is-fading{opacity:0}
.term-screen .t-line{min-height:1.55em}
.term-screen .t-prompt{color:var(--green,#7ee787)}
.term-screen .t-path{color:var(--accent,#89b4fa)}
.term-screen .t-ok{color:var(--green,#7ee787)}
.term-screen .t-warn{color:var(--amber,#f9e2af)}
.term-screen .t-err{color:var(--red,#f38ba8)}
.term-screen .t-dim{color:var(--muted,#6b7390)}
.term-screen .t-accent{color:var(--accent,#89b4fa)}
.term-screen .t-accent2{color:var(--accent-2,#cba6f7)}
.term-screen .t-cyan{color:var(--cyan,#94e2d5)}
.term-screen .t-bar{color:var(--accent,#89b4fa)}
.term-screen .t-logo{color:var(--accent,#89b4fa);text-shadow:0 0 12px rgba(137,180,250,.45)}
.term-screen .t-cursor{display:inline-block;width:.6em;height:1.15em;vertical-align:-.2em;background:var(--term-text,#dfe4f2);
  animation:t-blink 1.05s steps(1) infinite;box-shadow:0 0 8px rgba(223,228,242,.5)}
.term-screen.is-interactive .t-cursor{background:var(--green,#7ee787);box-shadow:0 0 8px rgba(126,231,135,.5)}
.term-screen .t-input{position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;border:0;padding:0;margin:0;
  pointer-events:none;font-size:16px}
.term-screen .t-hint{position:absolute;right:12px;bottom:10px;font-size:10px;letter-spacing:.08em;text-transform:uppercase;
  color:var(--muted,#6b7390);border:1px solid var(--border,rgba(255,255,255,.08));border-radius:999px;padding:3px 9px;
  background:rgba(0,0,0,.35);pointer-events:none;transition:opacity .3s}
.term-screen.is-interactive .t-hint{display:none}
@keyframes t-blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.term-screen .t-cursor{animation:none}}
`;

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const span = (cls, s) => `<span class="${cls}">${esc(s)}</span>`;
const prompt = (user, host, path = '~') =>
  `${span('t-prompt', `${user}@${host}`)}${span('t-dim', ':')}${span('t-path', path)}${span('t-dim', '$')} `;
const rnd = (a, b) => a + Math.random() * (b - a);
const bar = (pct, w = 18) => {
  const n = Math.round((pct / 100) * w);
  return '█'.repeat(n) + '░'.repeat(w - n);
};
const fp = () => {
  const cs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let s = '';
  for (let i = 0; i < 43; i++) s += cs[(Math.random() * cs.length) | 0];
  return 'SHA256:' + s;
};

const HELP = [
  ['help', 'this list'],
  ['features', 'what Ternix does'],
  ['protocols', 'the six protocols'],
  ['download', 'jump to the downloads'],
  ['github', 'open the source'],
  ['neofetch', 'about this terminal'],
  ['themes', 'the 12 built-in themes'],
  ['shortcuts', 'default keybindings'],
  ['keys', 'the key vault'],
  ['ssh <host>', 'connect (demo)'],
  ['sftp', 'a pipelined transfer (demo)'],
  ['theme', 'toggle the site theme'],
  ['version', 'latest release'],
  ['clear', 'clear the screen'],
  ['exit', 'back to the demo'],
];
const COMMANDS = ['help', 'features', 'protocols', 'download', 'install', 'github', 'source', 'theme', 'neofetch',
  'whoami', 'uname', 'ls', 'ssh', 'sftp', 'keys', 'themes', 'shortcuts', 'version', 'clear', 'exit', 'sudo', 'rm', 'pwd', 'echo', 'cat', 'date'];

const LOGO = [
  '  \\\\   ____   //  ',
  '   \\\\   ||   //   ',
  '    >>   ||   <<    ',
  '   //    ||    \\\\   ',
  '  //     ||     \\\\  ',
  '        ‾‾          ',
];

export function initTerminal(root) {
  if (!root) return { destroy() {} };
  let screen = root.querySelector('.term-screen');
  if (!screen) {
    screen = document.createElement('div');
    screen.className = 'term-screen';
    root.appendChild(screen);
  }
  const style = document.createElement('style');
  style.textContent = STYLE;
  root.prepend(style);

  screen.innerHTML = '';
  screen.tabIndex = 0;
  screen.setAttribute('role', 'application');
  screen.setAttribute('aria-label', 'Ternix demo terminal. Click and type "help".');

  const out = document.createElement('div');
  out.className = 't-out';
  const input = document.createElement('input');
  input.className = 't-input';
  input.setAttribute('aria-hidden', 'true');
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  const hint = document.createElement('div');
  hint.className = 't-hint';
  hint.textContent = 'click to type';
  screen.append(out, input, hint);

  /* ---------- state ---------- */
  let mode = 'auto';
  let destroyed = false;
  let visible = true;
  let runId = 0;             // increments to cancel an in-flight script
  let curLine = null;        // the line currently being typed into
  let cursor = null;
  let buffer = '';
  const history = [];
  let hIdx = -1;
  let promptHtml = prompt('guest', 'ternix');

  root.dataset.mode = mode;

  /* ---------- rendering ---------- */
  function trim() {
    while (out.childElementCount > MAX_LINES) out.removeChild(out.firstChild);
  }
  function scroll() {
    screen.scrollTop = screen.scrollHeight;
    // keep the bottom visible even with overflow:hidden
    const over = out.offsetHeight + 28 - screen.clientHeight;
    out.style.transform = over > 0 ? `translateY(${-over}px)` : '';
  }
  function newLine(html = '') {
    const el = document.createElement('div');
    el.className = 't-line';
    el.innerHTML = html;
    out.appendChild(el);
    trim();
    scroll();
    return el;
  }
  function makeCursor() {
    const c = document.createElement('span');
    c.className = 't-cursor';
    return c;
  }
  function placeCursor(line) {
    if (cursor) cursor.remove();
    cursor = makeCursor();
    line.appendChild(cursor);
  }
  function print(html) { return newLine(html); }
  function printText(s, cls) { return newLine(cls ? span(cls, s) : esc(s)); }
  function printMany(lines) { for (const l of lines) newLine(l); }

  /* ---------- timing ---------- */
  const sleep = (ms) => new Promise((r) => {
    if (REDUCED) ms = Math.min(ms, 120);
    const id = runId;
    const t0 = performance.now();
    const tick = () => {
      if (destroyed || id !== runId) return r(false);
      if (!visible) return setTimeout(tick, 200);
      if (performance.now() - t0 >= ms) return r(true);
      setTimeout(tick, Math.min(40, ms));
    };
    tick();
  });
  const charDelay = (ch, prev) => {
    if (REDUCED) return 0;
    let d = rnd(28, 80);
    if (ch === ' ') d += rnd(30, 90);
    if (/[.,;:\-]/.test(prev)) d += rnd(60, 140);
    if (Math.random() < 0.06) d += rnd(120, 260);
    return d;
  };

  /** Type `text` into the current line (after the prompt). */
  async function type(text, cls = '') {
    const id = runId;
    if (!curLine) curLine = newLine('');
    const holder = document.createElement('span');
    if (cls) holder.className = cls;
    curLine.insertBefore(holder, cursor);
    if (REDUCED) { holder.textContent = text; return id === runId; }
    let prev = '';
    for (const ch of text) {
      if (id !== runId || destroyed) return false;
      holder.textContent += ch;
      prev = ch;
      if (!(await sleep(charDelay(ch, prev)))) return false;
    }
    return true;
  }
  function endLine() {
    if (cursor) cursor.remove();
    curLine = null;
  }
  async function cmd(promptH, text, pauseAfter = 400) {
    curLine = newLine(promptH);
    placeCursor(curLine);
    if (!(await sleep(rnd(200, 450)))) return false;
    if (!(await type(text))) return false;
    if (!(await sleep(pauseAfter))) return false;
    endLine();
    return true;
  }
  async function lines(arr, gap = 45) {
    for (const l of arr) {
      newLine(l);
      if (!(await sleep(gap))) return false;
    }
    return true;
  }
  /** Animated progress bar; returns false if cancelled. */
  async function progress(label, totalMB, mbps, inFlight) {
    const line = newLine('');
    let done = 0;
    const step = REDUCED ? totalMB : mbps * 0.1;
    while (done < totalMB) {
      done = Math.min(totalMB, done + step * rnd(0.85, 1.15));
      const pct = (done / totalMB) * 100;
      const eta = Math.max(0, (totalMB - done) / mbps);
      line.innerHTML = `${span('t-dim', label.padEnd(12))}${span('t-bar', bar(pct))} ${span('t-accent', String(Math.round(pct)).padStart(3) + '%')}`
        + `  ${span('t-dim', `${inFlight} in flight · ${(mbps * rnd(0.94, 1.06)).toFixed(1)} MB/s · ${eta.toFixed(0)}s`)}`;
      if (!(await sleep(100))) return false;
    }
    line.innerHTML = `${span('t-dim', label.padEnd(12))}${span('t-ok', bar(100))} ${span('t-ok', '100%')}  ${span('t-dim', `${totalMB} MB · done in ${(totalMB / mbps).toFixed(1)}s`)}`;
    return true;
  }
  const hud = (key, text) => `${span('t-dim', '[')}${span('t-accent2', key)}${span('t-dim', ']')} ${span('t-dim', text)}`;

  /* ---------- autoplay script ---------- */
  async function demo() {
    const id = runId;
    const P = prompt('praneeth', 'devbox');
    const R = prompt('deploy', 'prod-01', '/srv/app');
    out.innerHTML = '';
    out.style.transform = '';
    curLine = null;

    if (!(await sleep(500))) return;
    if (!(await cmd(P, 'ssh deploy@prod-01 -J bastion'))) return;
    if (!(await lines([
      `${span('t-dim', '→ bastion.corp')} ${span('t-ok', '23 ms')}  ${span('t-dim', '→ prod-01')} ${span('t-ok', '41 ms')}`,
      `${span('t-dim', 'host key')} ${span('t-cyan', 'SHA256:u7Xk1QeR9pZ/3FaBt0LsMvC2yHjW8nKdE5oGqIrTxYc')} ${span('t-ok', 'pinned ✓')}`,
    ], 260))) return;
    curLine = newLine(span('t-warn', 'MFA code: '));
    placeCursor(curLine);
    if (!(await sleep(700))) return;
    if (!(await type('••••••'))) return;
    if (!(await sleep(350))) return;
    endLine();
    if (!(await lines([
      span('t-ok', 'Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-45-generic x86_64)'),
      span('t-dim', 'Last login: Thu Aug 27 09:12:44 2026 from 10.0.1.42'),
    ], 120))) return;

    if (!(await sleep(700))) return;
    newLine(hud('Ctrl+Shift+D', 'split right → pane 2 inherits session'));
    if (!(await sleep(900))) return;

    if (!(await cmd(R, 'sftp put ./build/app-1.3.0.tar.gz'))) return;
    if (!(await progress('app-1.3.0', 42, 14.2, 64))) return;
    if (!(await sleep(900))) return;

    if (!(await cmd(P, 'ternix phone --pair'))) return;
    if (!(await lines([
      span('t-accent', ' ▄▄▄▄▄ ▄ ▄▄  ▄▄▄▄▄ '),
      span('t-accent', ' █ ▄ █ ▀▄▀█  █ ▄ █ '),
      span('t-accent', ' █▄▄▄█ █▀▄▀  █▄▄▄█ '),
      span('t-accent', ' ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄ '),
      `${span('t-dim', 'single-use · expires in 120 s · key never leaves the QR')}`,
    ], 90))) return;
    if (!(await sleep(1600))) return;
    newLine(`${span('t-ok', '● phone linked')} ${span('t-dim', '· E2E XSalsa20-Poly1305 · mirroring pane 1')}`);
    if (!(await sleep(1100))) return;

    if (!(await cmd(P, 'rec start'))) return;
    newLine(`${span('t-err', '● recording')} ${span('t-dim', '→ ~/recordings/prod-01.cast')} ${span('t-dim', '(asciinema v2)')}`);
    if (!(await sleep(900))) return;

    if (!(await cmd(R, 'htop'))) return;
    const cpuL = newLine(''), memL = newLine('');
    const t0 = performance.now();
    while (performance.now() - t0 < (REDUCED ? 100 : 3200)) {
      const c = 28 + Math.sin(performance.now() / 380) * 9 + rnd(-3, 3);
      const m = 41 + rnd(-1, 1);
      cpuL.innerHTML = `${span('t-dim', 'CPU ')}${span('t-bar', bar(c, 26))} ${span('t-accent', c.toFixed(1).padStart(5) + '%')}  ${span('t-dim', 'load 0.84 0.71 0.66')}`;
      memL.innerHTML = `${span('t-dim', 'MEM ')}${span('t-accent2', bar(m, 26))} ${span('t-accent2', m.toFixed(1).padStart(5) + '%')}  ${span('t-dim', '6.6G / 16G · 214 procs')}`;
      if (!(await sleep(260))) return;
    }
    if (!(await sleep(900))) return;
    newLine(hud('Ctrl+Shift+B', 'broadcast → typing to every pane'));
    curLine = newLine(R);
    placeCursor(curLine);
    if (!(await sleep(3200))) return;

    // fade and loop
    if (id !== runId) return;
    screen.classList.add('is-fading');
    await sleep(REDUCED ? 100 : 500);
    if (id !== runId) { screen.classList.remove('is-fading'); return; }
    screen.classList.remove('is-fading');
    if (mode === 'auto' && !destroyed) demo();
  }

  /* ---------- interactive shell ---------- */
  function setMode(m) {
    mode = m;
    root.dataset.mode = m;
    screen.classList.toggle('is-interactive', m === 'interactive');
  }
  function renderInput() {
    if (!curLine) return;
    curLine.innerHTML = promptHtml + esc(buffer);
    placeCursor(curLine);
    scroll();
  }
  function newPrompt() {
    buffer = '';
    hIdx = -1;
    curLine = newLine(promptHtml);
    placeCursor(curLine);
    scroll();
  }
  function enterInteractive() {
    if (mode === 'interactive') return;
    runId++;                     // cancel autoplay
    screen.classList.remove('is-fading');
    setMode('interactive');
    out.innerHTML = '';
    out.style.transform = '';
    print(`${span('t-logo', '>T<')} ${span('t-accent', 'Ternix')} ${span('t-dim', 'demo shell · type')} ${span('t-ok', 'help')} ${span('t-dim', 'to begin · exit to return')}`);
    newPrompt();
    input.focus({ preventScroll: true });
  }
  function exitInteractive() {
    runId++;
    setMode('auto');
    buffer = '';
    curLine = null;
    if (cursor) cursor.remove();
    input.blur();
    demo();
  }

  let busy = false;
  async function run(raw) {
    const line = raw.trim();
    endLine();
    if (line) { history.push(line); if (history.length > 50) history.shift(); }
    if (line) {
      busy = true;
      try { await exec(line); } catch (e) { printText(String(e), 't-err'); }
      busy = false;
    }
    if (mode === 'interactive' && !destroyed) newPrompt();
  }

  const rel = () => window.TERNIX_RELEASE;
  async function exec(line) {
    const [c0, ...args] = line.split(/\s+/);
    const c = c0.toLowerCase();
    switch (c) {
      case 'help':
        print(span('t-dim', 'Ternix demo shell — available commands:'));
        for (const [k, v] of HELP) print(`  ${span('t-ok', k.padEnd(12))}${span('t-dim', v)}`);
        return;
      case 'features':
        printMany([
          span('t-accent2', 'Connect   ') + 'SSH · Telnet · Serial · local shells · RDP · VNC, one window',
          span('t-dim', '          ') + span('t-dim', 'jump-host chains, host-key pinning, MFA, -L/-R/-D tunnels'),
          span('t-accent2', 'Files     ') + 'dual-pane SFTP, 64 requests in flight, drag & drop,',
          span('t-dim', '          ') + span('t-dim', 'view & edit remote files in place, pause/resume per file'),
          span('t-accent2', 'Security  ') + 'AES-256-GCM vault, OS keychain or master password',
          span('t-dim', '          ') + span('t-dim', '(PBKDF2 · 100k · SHA-512), key vault + ssh-copy-id, no cloud'),
          span('t-accent2', 'Workspace ') + 'up to 6 panes/tab, tear-off windows, broadcast, Ctrl+P palette,',
          span('t-dim', '          ') + span('t-dim', 'snippets with ${VAR}, .cast recording, live system monitor'),
          span('t-accent2', 'Phone     ') + 'scan a QR, get your terminal on your phone — E2E encrypted,',
          span('t-dim', '          ') + span('t-dim', 'over Wi-Fi or a Cloudflare tunnel; mirror a desktop pane'),
          span('t-accent2', 'Yours     ') + '12 themes + builder, 21 rebindable keys, 7 import formats',
        ]);
        return;
      case 'protocols':
        printMany([
          `${span('t-ok', 'SSH     ')} password · key · agent · keyboard-interactive · ProxyJump · pinning`,
          `${span('t-ok', 'Telnet  ')} IAC negotiation (NAWS, TTYPE, SGA, ECHO) · auto-login`,
          `${span('t-ok', 'Serial  ')} 300–921600 baud · 7/8 bits · parity · RTS/CTS · XON/XOFF`,
          `${span('t-ok', 'Local   ')} native PTY (node-pty) · $SHELL / PowerShell · custom env`,
          `${span('t-ok', 'VNC     ')} embedded noVNC over a token-gated loopback bridge`,
          `${span('t-ok', 'RDP     ')} embedded via guacd on Linux · mstsc / xfreerdp fallback`,
        ]);
        return;
      case 'download': case 'install': {
        const r = rel();
        print(r ? `${span('t-ok', `Ternix ${r.tag}`)} ${span('t-dim', `· released ${r.date} · Windows & Linux`)}`
                : span('t-dim', 'fetching the latest release…'));
        print(span('t-dim', '↓ taking you to the downloads'));
        window.dispatchEvent(new CustomEvent('ternix:navigate', { detail: { hash: '#download' } }));
        return;
      }
      case 'github': case 'source':
        print(`${span('t-dim', 'opening')} ${span('t-accent', REPO_URL)}`);
        window.open(REPO_URL, '_blank', 'noopener');
        return;
      case 'theme': {
        window.dispatchEvent(new CustomEvent('ternix:theme-toggle'));
        await sleep(30);
        print(`${span('t-dim', 'site theme →')} ${span('t-ok', document.documentElement.dataset.theme || 'dark')}`);
        return;
      }
      case 'neofetch': {
        const r = rel();
        const kv = [
          ['Ternix', r ? r.version : '1.x'],
          ['Protocols', '6 · SSH Telnet Serial Local RDP VNC'],
          ['Themes', '12 built-in + theme builder'],
          ['Import', '7 formats · Export 5'],
          ['Vault', 'AES-256-GCM · PBKDF2-SHA512'],
          ['Phone link', 'X25519 + XSalsa20-Poly1305'],
          ['Telemetry', 'none'],
          ['Platforms', 'Linux · Windows'],
          ['License', 'MIT'],
        ];
        const rows = Math.max(LOGO.length, kv.length);
        for (let i = 0; i < rows; i++) {
          const l = LOGO[i] ? span('t-logo', LOGO[i]) : esc(' '.repeat(20));
          const k = kv[i] ? `  ${span('t-accent2', kv[i][0].padEnd(11))}${esc(kv[i][1])}` : '';
          print(l + k);
        }
        print('  ' + ['#0d1117', '#f38ba8', '#7ee787', '#f9e2af', '#89b4fa', '#cba6f7', '#94e2d5', '#e6e9f2']
          .map((h) => `<span style="color:${h}">███</span>`).join(''));
        return;
      }
      case 'whoami': print('guest'); return;
      case 'pwd': print('/home/guest'); return;
      case 'date': print(new Date().toString()); return;
      case 'echo': print(esc(args.join(' '))); return;
      case 'uname': print('Ternix 1.x ternix.dev #1 SMP one-terminal-everything x86_64 GNU/Linux'); return;
      case 'ls':
        print(`${span('t-accent', 'keys/')}  ${span('t-accent', 'recordings/')}  ${span('t-accent', 'snippets/')}  README.md  sessions.db  ${span('t-ok', 'ternix.AppImage')}`);
        return;
      case 'cat':
        if (args[0] === 'README.md') { print(span('t-dim', 'One terminal. Everything. — see `features`')); return; }
        if (args[0] === 'sessions.db') { print(span('t-err', 'binary file — and the secrets in it are AES-256-GCM anyway')); return; }
        print(span('t-err', `cat: ${esc(args[0] || '')}: No such file or directory`)); return;
      case 'ssh': {
        const host = args.find((a) => !a.startsWith('-')) || 'prod-01';
        const [user, h] = host.includes('@') ? host.split('@') : ['deploy', host];
        print(span('t-dim', `connecting to ${h}…`));
        await sleep(500);
        print(`${span('t-dim', 'latency')} ${span('t-ok', `${(rnd(9, 60) | 0)} ms`)}  ${span('t-dim', 'host key')} ${span('t-cyan', fp())} ${span('t-ok', 'pinned ✓')}`);
        await sleep(450);
        print(span('t-ok', `Welcome, ${user}. Last login: just now from 10.0.1.42`));
        await sleep(300);
        print(span('t-dim', '(this is a demo — download Ternix for the real thing)'));
        return;
      }
      case 'sftp':
        print(span('t-dim', 'put ./dataset.tar.gz → prod-01:/srv/data  (150 ms RTT link)'));
        await progress('dataset', 128, 14.2, 64);
        print(span('t-dim', 'a plain stream tops out at ~1.7 MB/s here. Ternix keeps 64 requests in flight.'));
        return;
      case 'keys':
        printMany([
          `${span('t-accent2', 'ed25519  ')} ${span('t-cyan', fp())}  ${span('t-dim', 'used by 4 sessions')}`,
          `${span('t-accent2', 'rsa-4096 ')} ${span('t-cyan', fp())}  ${span('t-dim', 'used by 2 sessions')}`,
          `${span('t-accent2', 'ecdsa-521')} ${span('t-cyan', fp())}  ${span('t-dim', 'unused')}`,
          span('t-dim', 'private keys encrypted at rest · deploy to any session = ssh-copy-id'),
        ]);
        return;
      case 'themes':
        printMany([
          'Default Dark · Default Light · Dracula · Nord',
          'Solarized Dark · Solarized Light · Tokyo Night · Gruvbox Dark',
          'Monokai · One Dark Pro · Catppuccin Mocha · Catppuccin Latte',
          span('t-dim', '+ a theme builder with all 16 ANSI colours and JSON import/export'),
        ]);
        return;
      case 'shortcuts':
        printMany([
          `${span('t-ok', 'Ctrl+P      ')} command palette     ${span('t-ok', 'Ctrl+Shift+D')} split right`,
          `${span('t-ok', 'Ctrl+Shift+N')} new SSH session     ${span('t-ok', 'Ctrl+Shift+E')} split down`,
          `${span('t-ok', 'Ctrl+Shift+F')} SFTP panel          ${span('t-ok', 'Ctrl+Shift+B')} broadcast`,
          `${span('t-ok', 'Ctrl+Shift+K')} key vault           ${span('t-ok', 'Ctrl+Shift+R')} record`,
          span('t-dim', 'all 21 are rebindable in Settings → Keyboard'),
        ]);
        return;
      case 'version': {
        const r = rel();
        print(r ? `${span('t-ok', `Ternix ${r.tag}`)} ${span('t-dim', `· ${r.date}`)}` : span('t-dim', 'fetching the latest release…'));
        return;
      }
      case 'clear': out.innerHTML = ''; out.style.transform = ''; return;
      case 'exit': case 'logout': case 'quit': exitInteractive(); return;
      case 'sudo': print(span('t-err', 'guest is not in the sudoers file. This incident will be reported.')); return;
      case 'rm':
        if (/-rf?\s*\/?$/.test(line) || args.includes('/')) { print(span('t-warn', 'Nice try. This terminal is sandboxed. Also: no.')); return; }
        print(span('t-err', `rm: cannot remove '${esc(args[0] || '')}': Permission denied`)); return;
      case 'vim': case 'nano': case 'emacs': print(span('t-dim', `${c}: this is a demo shell — but Ternix opens remote files in your real editor.`)); return;
      case 'exec': case 'sh': case 'bash': print(span('t-dim', 'you are already in the only shell here.')); return;
      default:
        print(`${span('t-err', `bash: ${esc(c0)}: command not found`)} ${span('t-dim', "— try 'help'")}`);
    }
  }

  /* ---------- input handling ---------- */
  function onKey(e) {
    if (mode !== 'interactive') {
      if (e.key.length === 1 || e.key === 'Enter') { enterInteractive(); if (e.key.length === 1) { buffer = e.key; renderInput(); } e.preventDefault(); }
      return;
    }
    if (busy) { if (e.ctrlKey && e.key.toLowerCase() === 'c') { runId++; busy = false; } e.preventDefault(); return; }
    if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); out.innerHTML = ''; out.style.transform = ''; newPrompt(); return; }
    if (e.ctrlKey && e.key.toLowerCase() === 'c') { e.preventDefault(); if (curLine) curLine.innerHTML = promptHtml + esc(buffer) + '^C'; endLine(); newPrompt(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'Enter': e.preventDefault(); run(buffer); break;
      case 'Backspace': e.preventDefault(); buffer = buffer.slice(0, -1); renderInput(); break;
      case 'ArrowUp': e.preventDefault(); if (history.length) { hIdx = hIdx < 0 ? history.length - 1 : Math.max(0, hIdx - 1); buffer = history[hIdx]; renderInput(); } break;
      case 'ArrowDown': e.preventDefault(); if (hIdx >= 0) { hIdx++; buffer = hIdx >= history.length ? (hIdx = -1, '') : history[hIdx]; renderInput(); } break;
      case 'Tab': {
        e.preventDefault();
        const w = buffer.toLowerCase();
        if (!w || w.includes(' ')) break;
        const m = COMMANDS.filter((x) => x.startsWith(w));
        if (m.length === 1) { buffer = m[0] + ' '; renderInput(); }
        else if (m.length > 1) { endLine(); print(span('t-dim', m.join('  '))); curLine = newLine(promptHtml + esc(buffer)); placeCursor(curLine); }
        break;
      }
      case 'Escape': e.preventDefault(); input.blur(); break;
      default:
        if (e.key.length === 1) { e.preventDefault(); buffer += e.key; renderInput(); }
    }
  }
  // Mobile keyboards: characters arrive through the hidden input's value.
  function onInput() {
    const v = input.value;
    if (!v) return;
    input.value = '';
    if (mode !== 'interactive') enterInteractive();
    buffer += v;
    renderInput();
  }
  function onClick() {
    if (mode !== 'interactive') enterInteractive();
    input.focus({ preventScroll: true });
  }
  function onPaste(e) {
    if (mode !== 'interactive') return;
    const t = (e.clipboardData || window.clipboardData)?.getData('text');
    if (!t) return;
    e.preventDefault();
    buffer += t.split('\n')[0];
    renderInput();
  }

  screen.addEventListener('click', onClick);
  screen.addEventListener('keydown', onKey);
  input.addEventListener('keydown', onKey);
  input.addEventListener('input', onInput);
  screen.addEventListener('paste', onPaste);
  input.addEventListener('paste', onPaste);

  /* ---------- visibility ---------- */
  const io = new IntersectionObserver((es) => { for (const en of es) visible = en.isIntersecting && !document.hidden; }, { threshold: 0.05 });
  io.observe(root);
  const onVis = () => { visible = !document.hidden; };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(scroll);
  ro.observe(screen);

  demo();

  return {
    destroy() {
      destroyed = true;
      runId++;
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      screen.removeEventListener('click', onClick);
      screen.removeEventListener('keydown', onKey);
      input.removeEventListener('keydown', onKey);
      input.removeEventListener('input', onInput);
      screen.removeEventListener('paste', onPaste);
      input.removeEventListener('paste', onPaste);
      style.remove();
      screen.innerHTML = '';
    },
  };
}

export default initTerminal;
