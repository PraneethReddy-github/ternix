/* ============================================================
   Ternix website — main
   Boot · theme · nav · hero text · reveals · counters · keys wall
   · QR · palette · cursor glow · GitHub release + stars · modules
   ============================================================ */
import { initHeroScene } from './hero-scene.js';
import { initVaultScene } from './vault-scene.js';
import { initTerminal } from './terminal.js';
import { initDemosA } from './demos-a.js';
import { initDemosB } from './demos-b.js';

const OWNER = 'PraneethReddy-github';
const REPO = 'ternix';
const REPO_URL = `https://github.com/${OWNER}/${REPO}`;
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const html = document.documentElement;

/* ---------- Theme ---------- */
function setTheme(theme, persist = true) {
  html.dataset.theme = theme;
  if (persist) { try { localStorage.setItem('ternix_theme', theme); } catch { } }
  $('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#07080c' : '#f6f7fb');
  window.dispatchEvent(new CustomEvent('ternix:theme', { detail: { theme } }));
}
function toggleTheme() { setTheme(html.dataset.theme === 'dark' ? 'light' : 'dark'); }
{
  const q = new URLSearchParams(location.search).get('theme');
  if (q === 'light' || q === 'dark') setTheme(q, false);
}
$('#theme-toggle').addEventListener('click', toggleTheme);
window.addEventListener('ternix:theme-toggle', toggleTheme);
window.addEventListener('ternix:navigate', (e) => {
  const el = e.detail?.hash && $(e.detail.hash);
  if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
});

/* ---------- Boot screen ---------- */
async function boot() {
  const boot = $('#boot');
  const log = $('#boot-log');
  const bar = $('#boot-bar-fill');
  let seen = false;
  try { seen = sessionStorage.getItem('ternix_booted') === '1'; } catch { }
  if (seen || reduced) { boot.classList.add('done'); return; }
  const lines = [
    ['ternix', 'init'], ['load', 'xterm.js · webgl renderer'], ['load', 'ssh2 · sftp · telnet · serial'],
    ['load', 'guacd probe · noVNC bridge'], ['vault', 'AES-256-GCM · keychain ok'], ['phone', 'pairing gate armed'],
    ['ready', ''],
  ];
  const skip = () => boot.classList.add('done');
  boot.addEventListener('click', skip, { once: true });
  for (let i = 0; i < lines.length; i++) {
    const [k, v] = lines[i];
    const ok = k === 'ready';
    log.innerHTML += `<span class="${ok ? 'ok' : ''}">[${ok ? ' ok ' : String(k).padEnd(5)}]</span> ${v || 'ternix ready'}\n`;
    bar.style.width = `${Math.round(((i + 1) / lines.length) * 100)}%`;
    await sleep(ok ? 260 : 90 + Math.random() * 110);
  }
  await sleep(180);
  skip();
  try { sessionStorage.setItem('ternix_booted', '1'); } catch { }
}

/* ---------- Nav ---------- */
const nav = $('#nav');
const progress = $('#scroll-progress');
const sections = ['protocols', 'features', 'security', 'phone', 'download'].map((id) => $(`#${id}`)).filter(Boolean);
const navLinks = $$('.nav-links a');
function onScroll() {
  const y = window.scrollY;
  nav.classList.toggle('scrolled', y > 8);
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  let active = null;
  for (const s of sections) if (s.getBoundingClientRect().top <= innerHeight * 0.4) active = s.id;
  navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${active}`));
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- Cursor glow (pointer devices only) ---------- */
(() => {
  const glow = $('#cursor-glow');
  if (reduced || !matchMedia('(pointer: fine)').matches) return;
  let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0;
  const tick = () => {
    x += (tx - x) * 0.12; y += (ty - y) * 0.12;
    glow.style.transform = `translate(${x - 260}px, ${y - 260}px)`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0;
  };
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; glow.style.opacity = '1'; if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  document.addEventListener('pointerleave', () => { glow.style.opacity = '0'; });
})();

/* ---------- Hero headline scramble ---------- */
function scramble(el, delay = 0) {
  const final = el.textContent;
  if (reduced) return;
  const glyphs = '>_<{}[]/\\|=+*#%$@01';
  const start = performance.now() + delay;
  const dur = 900;
  el.style.opacity = '0';
  const frame = (now) => {
    const t = now - start;
    if (t < 0) return requestAnimationFrame(frame);
    el.style.opacity = '1';
    const p = Math.min(1, t / dur);
    let out = '';
    for (let i = 0; i < final.length; i++) {
      const ch = final[i];
      if (ch === ' ' || ch === '.') { out += ch; continue; }
      const reveal = (i / final.length) * 0.75;
      out += p > reveal + 0.2 ? ch : glyphs[(Math.random() * glyphs.length) | 0];
    }
    el.textContent = out;
    if (p < 1) requestAnimationFrame(frame); else el.textContent = final;
  };
  requestAnimationFrame(frame);
}

/* ---------- Hero typed line ---------- */
async function typedLoop() {
  const el = $('#hero-typed');
  const items = [
    'ssh deploy@prod-01 -J bastion',
    'ternix --split right --broadcast',
    'sftp put ./build/ prod-01:/srv/app   # 64 in flight',
    'ternix phone --pair   # scan, done',
    'screen /dev/ttyUSB0 115200',
    'ternix rec start   # → session.cast',
  ];
  let i = 0;
  if (reduced) { el.textContent = items[0]; return; }
  for (; ;) {
    const s = items[i++ % items.length];
    for (let c = 1; c <= s.length; c++) { el.textContent = s.slice(0, c); await sleep(28 + Math.random() * 40); }
    await sleep(2200);
    for (let c = s.length; c >= 0; c--) { el.textContent = s.slice(0, c); await sleep(12); }
    await sleep(350);
  }
}

/* ---------- Reveal on scroll ---------- */
(() => {
  const els = $$('[data-reveal]');
  if (reduced || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      const siblings = Array.from(el.parentElement?.children ?? []).filter((c) => c.hasAttribute('data-reveal'));
      const idx = Math.max(0, siblings.indexOf(el));
      el.style.transitionDelay = `${Math.min(idx, 8) * 70}ms`;
      el.classList.add('in');
      io.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  els.forEach((e) => io.observe(e));
})();

/* ---------- Counters ---------- */
(() => {
  const els = $$('[data-count]');
  const run = (el) => {
    const target = +el.dataset.count;
    if (reduced) { el.textContent = target; return; }
    const t0 = performance.now(), dur = 1400;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } }), { threshold: 0.5 });
  els.forEach((e) => io.observe(e));
})();

/* ---------- Keys wall: random key presses ---------- */
(() => {
  const rows = $$('#keys-wall .key-row');
  if (!rows.length || reduced) return;
  let timer = 0, visible = false;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !timer) loop(); }, { threshold: 0.2 });
  io.observe($('#keys-wall'));
  function loop() {
    if (!visible) { timer = 0; return; }
    const r = rows[(Math.random() * rows.length) | 0];
    r.classList.add('hit');
    setTimeout(() => r.classList.remove('hit'), 650);
    timer = setTimeout(loop, 700 + Math.random() * 900);
  }
})();

/* ---------- QR-ish pattern (decorative, animated) ---------- */
(() => {
  const qr = $('#flow-qr');
  if (!qr) return;
  const N = 21, cells = [];
  for (let i = 0; i < N * N; i++) { const c = document.createElement('i'); qr.appendChild(c); cells.push(c); }
  const finder = (x, y) => (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7);
  const finderOn = (x, y) => {
    const fx = x >= N - 7 ? x - (N - 7) : x, fy = y >= N - 7 ? y - (N - 7) : y;
    const edge = fx === 0 || fy === 0 || fx === 6 || fy === 6;
    const core = fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4;
    return edge || core;
  };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  function paint() {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const on = finder(x, y) ? finderOn(x, y) : rnd() < 0.42;
      cells[y * N + x].classList.toggle('on', on);
    }
  }
  paint();
  if (!reduced) setInterval(() => { seed = (Date.now() / 3000) | 0; paint(); }, 3000);
})();

/* ---------- Command palette ---------- */
(() => {
  const pal = $('#palette'), q = $('#palette-q'), list = $('#palette-list');
  const items = [
    { k: 'goto', label: 'Protocols', hint: 'SSH · Telnet · Serial · RDP · VNC', run: () => go('#protocols') },
    { k: 'goto', label: 'Features', hint: 'live miniatures', run: () => go('#features') },
    { k: 'goto', label: 'Security', hint: 'AES-256-GCM · keychain', run: () => go('#security') },
    { k: 'goto', label: 'Phone access', hint: 'QR pairing · E2E', run: () => go('#phone') },
    { k: 'goto', label: 'Keyboard shortcuts', hint: '21 rebindable', run: () => go('#workflow') },
    { k: 'goto', label: 'Download Ternix', hint: 'Windows · Linux', run: () => go('#download') },
    { k: 'goto', label: 'Try the terminal', hint: 'type help', run: () => { go('#hero-terminal'); setTimeout(() => $('#hero-terminal .term-screen')?.click(), 500); } },
    { k: 'theme', label: 'Toggle light / dark theme', hint: 'ctrl+k → theme', run: toggleTheme },
    { k: 'open', label: 'GitHub repository', hint: REPO_URL.replace('https://', ''), run: () => open(REPO_URL, '_blank', 'noopener') },
    { k: 'open', label: 'All releases', hint: 'github.com/…/releases', run: () => open(`${REPO_URL}/releases`, '_blank', 'noopener') },
    { k: 'open', label: 'Report an issue', hint: 'github.com/…/issues', run: () => open(`${REPO_URL}/issues`, '_blank', 'noopener') },
    { k: 'open', label: 'Security notes', hint: 'README', run: () => open(`${REPO_URL}#-security-notes`, '_blank', 'noopener') },
  ];
  let sel = 0, filtered = items;
  function go(hash) { $(hash)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }
  function fuzzy(text, query) {
    const t = text.toLowerCase(), qs = query.toLowerCase();
    let ti = 0; const idx = [];
    for (const ch of qs) { const f = t.indexOf(ch, ti); if (f < 0) return null; idx.push(f); ti = f + 1; }
    return idx;
  }
  function render() {
    const query = q.value.trim();
    filtered = items.map((it) => ({ it, m: query ? fuzzy(it.label, query) : [] })).filter((x) => x.m);
    sel = Math.min(sel, Math.max(0, filtered.length - 1));
    if (!filtered.length) { list.innerHTML = `<li class="palette-empty">no match — try "download"</li>`; return; }
    list.innerHTML = filtered.map(({ it, m }, i) => {
      const chars = it.label.split('').map((c, ci) => (m.includes(ci) ? `<mark>${c}</mark>` : c)).join('');
      return `<li role="option" class="${i === sel ? 'sel' : ''}" data-i="${i}"><span class="pi">${it.k}</span><span>${chars}</span><span class="ph">${it.hint}</span></li>`;
    }).join('');
  }
  function openPal() { pal.hidden = false; q.value = ''; sel = 0; render(); requestAnimationFrame(() => q.focus()); }
  function closePal() { pal.hidden = true; q.blur(); }
  function choose() { const f = filtered[sel]; if (!f) return; closePal(); f.it.run(); }
  $('#palette-btn').addEventListener('click', openPal);
  $('#palette-backdrop').addEventListener('click', closePal);
  window.addEventListener('ternix:palette', openPal);
  q.addEventListener('input', () => { sel = 0; render(); });
  list.addEventListener('mousemove', (e) => { const li = e.target.closest('li[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; render(); } });
  list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) { sel = +li.dataset.i; choose(); } });
  addEventListener('keydown', (e) => {
    const inTerm = e.target.closest?.('#hero-terminal');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? openPal() : closePal(); return; }
    if (pal.hidden) {
      if (e.key === '/' && !inTerm && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !e.target.isContentEditable) { e.preventDefault(); openPal(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); closePal(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, filtered.length); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + filtered.length) % Math.max(1, filtered.length); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(); }
  });
})();

/* ---------- GitHub: release + stars ---------- */
const OS = (() => {
  const ua = navigator.userAgent;
  const plat = navigator.userAgentData?.platform || navigator.platform || '';
  if (/Windows/i.test(plat) || /Windows/i.test(ua)) return 'win';
  if (/Android/i.test(ua)) return 'android';
  if (/Linux|X11|CrOS/i.test(plat) || /Linux/i.test(ua)) return 'linux';
  if (/Mac|iPhone|iPad/i.test(plat) || /Mac|iPhone|iPad/i.test(ua)) return 'mac';
  return 'unknown';
})();

const fmtSize = (b) => (b ? `${(b / 1048576).toFixed(1)} MB` : '');
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function cachedJson(url, key, ttlMs) {
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (hit && Date.now() - hit.t < ttlMs) return hit.v;
  } catch { }
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const v = await res.json();
  try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch { }
  return v;
}

/** Minimal Markdown → HTML for release bodies (bold, code, bullets, headings). */
function renderMarkdown(md) {
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const out = []; let inList = false;
  const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
  for (const raw of md.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { closeList(); continue; }
    const m = line.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
    if (m) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    closeList();
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) { out.push(`<h4>${inline(h[1])}</h4>`); continue; }
    if (/^\*\*.+\*\*$/.test(line)) { out.push(`<h4>${inline(line.slice(2, -2))}</h4>`); continue; }
    out.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  return out.join('');
}

function dlItem(a, name, meta, primary) {
  return `<a class="dl-item ${primary ? 'primary' : ''}" href="${a.browser_download_url}" data-asset="${esc(a.name)}">
    <span><span class="dl-item-name">${name}</span><span class="dl-item-meta">${meta} · ${fmtSize(a.size)}</span></span>
    <span class="dl-item-dl" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></span>
  </a>`;
}

async function loadRelease() {
  const primary = $('#hero-primary'), primaryLabel = $('#hero-primary-label');
  primary.dataset.os = OS === 'win' ? 'win' : 'linux';
  primaryLabel.textContent = OS === 'win' ? 'Download for Windows' : OS === 'linux' ? 'Download for Linux' : 'Download';
  if (OS === 'win') $('#dl-win').classList.add('detected'); else if (OS === 'linux') $('#dl-linux').classList.add('detected');
  $(`#dl-${OS === 'win' ? 'win' : 'linux'} .dl-detected`).hidden = !(OS === 'win' || OS === 'linux');

  try {
    const rel = await cachedJson(`${API}/releases/latest`, 'ternix_release', 10 * 60 * 1000);
    const tag = rel.tag_name || '';
    const version = tag.replace(/^v/, '');
    const assets = rel.assets || [];
    const find = (...ps) => assets.find((a) => ps.some((p) => p.test(a.name)));
    const setup = find(/Setup.*\.exe$/i);
    const portable = find(/^Ternix[-.][\d.]+\.exe$/i);
    const appimage = find(/\.AppImage$/i);
    const deb = find(/\.deb$/i);

    window.TERNIX_RELEASE = { tag, version, date: rel.published_at, url: rel.html_url, assets: assets.map((a) => ({ name: a.name, url: a.browser_download_url, size: a.size })) };
    window.dispatchEvent(new CustomEvent('ternix:release', { detail: window.TERNIX_RELEASE }));

    $('#nav-version').textContent = tag;
    $('#hero-release-text').textContent = `${tag} · released ${fmtDate(rel.published_at)}`;
    $('#download-title').textContent = `Get Ternix ${tag}`;
    $('#download-sub').textContent = `Released ${fmtDate(rel.published_at)} · free & open source · no account needed`;

    const winList = $('#dl-win-list'), linList = $('#dl-linux-list');
    winList.innerHTML = [setup && dlItem(setup, 'Installer', 'NSIS · .exe', true), portable && dlItem(portable, 'Portable', 'no install · .exe')].filter(Boolean).join('')
      || `<p class="t-dim">No Windows build in this release.</p>`;
    linList.innerHTML = [appimage && dlItem(appimage, 'AppImage', 'universal · x86_64', true), deb && dlItem(deb, '.deb package', 'Debian / Ubuntu · amd64')].filter(Boolean).join('')
      || `<p class="t-dim">No Linux build in this release.</p>`;

    const direct = OS === 'win' ? setup : OS === 'linux' ? appimage : null;
    if (direct) { primary.href = direct.browser_download_url; primary.removeAttribute('target'); $('#nav-download').href = '#download'; }

    if (rel.body && rel.body.trim()) {
      $('#changelog-ver').textContent = tag;
      $('#changelog-body').innerHTML = renderMarkdown(rel.body);
      $('#changelog').hidden = false;
      $('#changelog').classList.add('in');
    }
  } catch (err) {
    console.warn('release fetch failed', err);
    $('#dl-error').hidden = false;
    $('#hero-release-text').textContent = 'latest release on GitHub';
    $('#download-sub').textContent = 'Free & open source.';
    $$('.dl-skel').forEach((s) => s.remove());
    $('#dl-win-list').innerHTML = `<a class="dl-item" href="${REPO_URL}/releases/latest" target="_blank" rel="noopener"><span><span class="dl-item-name">Windows builds</span><span class="dl-item-meta">on GitHub Releases</span></span></a>`;
    $('#dl-linux-list').innerHTML = `<a class="dl-item" href="${REPO_URL}/releases/latest" target="_blank" rel="noopener"><span><span class="dl-item-name">Linux builds</span><span class="dl-item-meta">on GitHub Releases</span></span></a>`;
  }
}

async function loadStars() {
  try {
    const repo = await cachedJson(API, 'ternix_repo', 30 * 60 * 1000);
    const n = repo.stargazers_count ?? 0;
    const s = n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
    $('#gh-stars').textContent = `★ ${s}`;
    $('#cta-stars').textContent = `· ★ ${s}`;
  } catch { $('#gh-stars').textContent = '★'; }
}

/* ---------- Vault caption state ---------- */
(() => {
  const el = $('#vault-state');
  if (!el) return;
  const states = ['scattered · plaintext', 'sealing…', 'sealed · AES-256-GCM', 'holding', 'rotating IV'];
  if (reduced) { el.textContent = states[2]; return; }
  let i = 0; setInterval(() => { el.textContent = states[i++ % states.length]; }, 1500);
})();

/* ---------- Start ---------- */
$('#year').textContent = String(new Date().getFullYear());
boot();
$$('[data-scramble]').forEach((el, i) => scramble(el, 350 + i * 220));
typedLoop();
loadRelease();
loadStars();

try { initHeroScene($('#hero-canvas')); } catch (e) { console.warn('hero scene', e); }
try { initVaultScene($('#vault-canvas')); } catch (e) { console.warn('vault scene', e); }
try { initTerminal($('#hero-terminal')); } catch (e) { console.warn('terminal', e); }
try { initDemosA(); } catch (e) { console.warn('demos a', e); }
try { initDemosB(); } catch (e) { console.warn('demos b', e); }
