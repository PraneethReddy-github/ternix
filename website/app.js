/* ==========================================================
   THEME TOGGLE
   ========================================================== */
const themeToggle = document.getElementById('theme-toggle');
const htmlEl = document.documentElement;

// The initial theme (saved choice, else system preference) is set by the inline script in <head>.

themeToggle.addEventListener('click', () => {
  const currentTheme = htmlEl.getAttribute('data-theme');
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  htmlEl.setAttribute('data-theme', newTheme);
  localStorage.setItem('ternix_theme', newTheme);
  drawMimic();
});

/* ==========================================================
   GITHUB RELEASES (DOWNLOADS)
   ========================================================== */
const OWNER = 'PraneethReddy-github';
const REPO  = 'ternix';
const API   = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`;

function formatSize(bytes) {
  if (!bytes) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

const DL_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10M5 9l5 5 5-5M4 17h12"/></svg>';

function makeDownloadItem(os, name, meta, url) {
  return `
    <a href="${url}" class="dl">
      <span class="lamp" aria-hidden="true"></span>
      <span class="dl-os">${os}</span>
      <span class="dl-name">${name}</span>
      <span class="dl-meta">${meta}</span>
      ${DL_ICON}
    </a>`;
}

async function loadRelease() {
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const tag     = data.tag_name || '';
    const date    = data.published_at ? formatDate(data.published_at) : '';
    const assets  = data.assets || [];

    document.getElementById('download-date').textContent =
      `${tag}${date ? `, released ${date}` : ''}. Free, MIT licensed, straight from GitHub Releases.`;
    document.getElementById('hero-version').textContent = `${tag} · free`;

    // Categorise assets
    const find = (patterns) => assets.find(a => patterns.some(p => a.name.match(p)));

    const setup    = find([/Setup-[\d.]+\.exe$/i]);
    const portable = find([/^Ternix-[\d.]+\.exe$/i, /^Ternix\.[\d.]+\.exe$/i]);
    const setupArm    = find([/Setup-[\d.]+-arm64\.exe$/i]);
    const portableArm = find([/^Ternix-[\d.]+-arm64\.exe$/i]);
    const appimage    = find([/^Ternix-[\d.]+\.AppImage$/i]);
    const appimageArm = find([/-arm64\.AppImage$/i]);
    const deb         = find([/_amd64\.deb$/i]);
    const debArm      = find([/_arm64\.deb$/i]);
    const macArm      = find([/-mac-arm64\.dmg$/i]);
    const macIntel    = find([/-mac-x64\.dmg$/i]);

    // Windows
    const winEl = document.getElementById('windows-options');
    let win = '';
    if (setup)    win += makeDownloadItem('Windows · x64', 'Installer (.exe)', `${formatSize(setup.size)} · NSIS`, setup.browser_download_url);
    if (portable) win += makeDownloadItem('Windows · x64', 'Portable (.exe)', `${formatSize(portable.size)} · no install`, portable.browser_download_url);
    if (setupArm)    win += makeDownloadItem('Windows · ARM64', 'Installer (.exe)', `${formatSize(setupArm.size)} · NSIS`, setupArm.browser_download_url);
    if (portableArm) win += makeDownloadItem('Windows · ARM64', 'Portable (.exe)', `${formatSize(portableArm.size)} · no install`, portableArm.browser_download_url);
    winEl.innerHTML = win || '<p class="dl-hint">No Windows files in this release.</p>';

    // Linux
    const linuxEl = document.getElementById('linux-options');
    let lin = '';
    if (deb)      lin += makeDownloadItem('Linux · x64', '.deb package', `${formatSize(deb.size)} · Debian, Ubuntu`, deb.browser_download_url);
    if (appimage) lin += makeDownloadItem('Linux · x64', 'AppImage', `${formatSize(appimage.size)} · any distro`, appimage.browser_download_url);
    if (debArm)      lin += makeDownloadItem('Linux · ARM64', '.deb package', `${formatSize(debArm.size)} · Debian, Ubuntu`, debArm.browser_download_url);
    if (appimageArm) lin += makeDownloadItem('Linux · ARM64', 'AppImage', `${formatSize(appimageArm.size)} · any distro`, appimageArm.browser_download_url);
    linuxEl.innerHTML = lin || '<p class="dl-hint">No Linux files in this release.</p>';

    // macOS
    let mac = '';
    if (macArm)   mac += makeDownloadItem('macOS · ARM64', 'Apple Silicon', `${formatSize(macArm.size)} · .dmg`, macArm.browser_download_url);
    if (macIntel) mac += makeDownloadItem('macOS · x64', 'Intel Mac', `${formatSize(macIntel.size)} · .dmg`, macIntel.browser_download_url);
    document.getElementById('macos-options').innerHTML = mac || '<p class="dl-hint">No macOS files in this release.</p>';

    document.getElementById('loading-state').hidden = true;
    document.getElementById('download-grid').hidden = false;
  } catch (err) {
    console.warn('Release fetch failed:', err);
    document.getElementById('loading-state').hidden = true;
    document.getElementById('download-date').textContent = 'The release list is on GitHub.';
    document.getElementById('error-state').hidden = false;
  }
  layoutTrack();
}

/* ==========================================================
   HERO DOWNLOAD LABEL
   ========================================================== */
// Phones and unknown systems get the plain label.
const ua = navigator.userAgent;
const visitorOS = /Windows/i.test(ua) ? 'windows'
  : /Macintosh/i.test(ua) ? 'macos'
  : (/Linux|X11/i.test(ua) && !/Android/i.test(ua)) ? 'linux' : null;
if (visitorOS) {
  document.getElementById('hero-download-label').textContent =
    `Download for ${{ windows: 'Windows', macos: 'macOS', linux: 'Linux' }[visitorOS]}`;
  const card = document.getElementById(`card-${visitorOS}`);
  card.classList.add('is-yours');
  card.parentNode.prepend(card);
}

/* ==========================================================
   HERO: MIMIC PANEL
   ========================================================== */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hero = document.getElementById('top');
const canvas = document.getElementById('mimic');
const ctx = canvas.getContext('2d');
const box = document.getElementById('box');
const dests = [...document.querySelectorAll('.dest')];
const readout = document.getElementById('readout');
const readHead = readout.querySelector('.readout-head');
const readBody = readout.querySelector('.readout-body');
const wide = matchMedia('(min-width: 1100px)');

let routes = [];          // [{ pts, len }]
let progress = dests.map(() => (reduceMotion ? 1 : 0));
let startAt = 0;
let hot = -1;             // route lit by a hovered or focused destination
let near = -1;            // route lit by the pointer being close to its line
let raf = 0;
let cw = 0, ch = 0;

const cssVar = (n) => getComputedStyle(htmlEl).getPropertyValue(n).trim();

function rel(el) {
  const h = hero.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { l: r.left - h.left, t: r.top - h.top, r: r.right - h.left, b: r.bottom - h.top, cy: (r.top + r.bottom) / 2 - h.top };
}

function lengthOf(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return s;
}

// Wide panel: SSH sits on the main line, four routes climb above it, serial drops below.
// The climb is capped so the first 45-degree branch clears the headline plate.
const plate = document.querySelector('.hero-plate');
function placeDests() {
  const b = rel(box), p = rel(plate), d0 = rel(dests[0]);
  const H = hero.clientHeight, half = d0.b - d0.t > 0 ? (d0.b - d0.t) / 2 : 22;
  const main = b.cy, end = d0.l - 30;
  const xsMin = Math.max(b.r + 40, p.r + 20 - (main - p.b));
  const span = Math.max(180, Math.min(end - xsMin, main - 40 - half));
  const ups = [1, 2, 3, 4];
  const step = span / (ups.length);
  const ys = { 0: main, 5: Math.max(main + 2 * half + 12, Math.min(H - 40 - half, main + 96)) };
  ups.forEach((k, i) => { ys[k] = main - span + i * step; });
  dests.forEach((el, k) => { el.style.top = `${Math.round(ys[k] - half)}px`; });
}

// Routes leave the box along one main line and branch off at 45 degrees, like a ladder of points.
function buildRoutes() {
  if (wide.matches) placeDests();
  else dests.forEach((el) => { el.style.top = ''; });
  const b = rel(box);
  const d = dests.map(rel);
  if (wide.matches) {
    const S = { x: b.r, y: b.cy };
    const gap = 34;
    const plan = (list, sign) => {
      list.sort((p, q) => Math.abs(q.dy) - Math.abs(p.dy));
      const span = list.length ? Math.abs(list[0].dy) : 0;
      list.forEach((o, i) => {
        const end = o.D.x - 30;
        const xs = Math.max(S.x + 24, end - span - (sign > 0 ? gap / 2 : 0) + i * gap);
        const rise = Math.abs(o.dy);
        o.pts = [S, { x: xs, y: S.y }, { x: xs + rise, y: o.D.y }, o.D];
      });
    };
    const all = d.map((r) => ({ D: { x: r.l, y: r.cy }, dy: r.cy - S.y }));
    const ups = all.filter((o) => o.dy < -3), downs = all.filter((o) => o.dy > 3);
    all.filter((o) => Math.abs(o.dy) <= 3).forEach((o) => { o.pts = [S, { x: o.D.x, y: S.y }]; });
    plan(ups, -1); plan(downs, 1);
    routes = all.map((o) => ({ pts: o.pts, len: lengthOf(o.pts) }));
  } else {
    // Stacked: one trunk runs down from the box, each destination branches off it.
    const tx = b.l + 22;
    routes = d.map((r) => {
      const run = Math.max(12, r.l - 14 - tx);
      const pts = [{ x: tx, y: b.b }, { x: tx, y: r.cy - run }, { x: r.l - 14, y: r.cy }, { x: r.l, y: r.cy }];
      return { pts, len: lengthOf(pts) };
    });
  }
}

function sizeMimic() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cw = hero.clientWidth; ch = hero.clientHeight;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildRoutes();
  drawMimic();
}

// Stroke a polyline from distance a to distance b along it.
function strokeSpan(pts, a, b) {
  let walked = 0, started = false;
  ctx.beginPath();
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    const seg = Math.hypot(q.x - p.x, q.y - p.y);
    const s0 = Math.max(a, walked), s1 = Math.min(b, walked + seg);
    if (s1 > s0 && seg > 0) {
      const f0 = (s0 - walked) / seg, f1 = (s1 - walked) / seg;
      const x0 = p.x + (q.x - p.x) * f0, y0 = p.y + (q.y - p.y) * f0;
      if (!started) { ctx.moveTo(x0, y0); started = true; }
      ctx.lineTo(p.x + (q.x - p.x) * f1, p.y + (q.y - p.y) * f1);
    }
    walked += seg;
    if (walked >= b) break;
  }
  ctx.stroke();
}

// Insulated rail joints: short gaps every so often, so each route reads as track sections.
function joints(pts, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  let walked = 0, next = 90;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    const seg = Math.hypot(q.x - p.x, q.y - p.y);
    if (!seg) continue;
    const ux = (q.x - p.x) / seg, uy = (q.y - p.y) / seg;
    while (next < walked + seg - 10) {
      const t = next - walked;
      const x = p.x + ux * t, y = p.y + uy * t;
      ctx.beginPath(); ctx.moveTo(x - uy * 5, y + ux * 5); ctx.lineTo(x + uy * 5, y - ux * 5); ctx.stroke();
      next += 120;
    }
    walked += seg;
  }
}

function drawMimic(now = performance.now()) {
  if (!cw) return;
  const C = { bg: cssVar('--bg'), rule: cssVar('--rule'), steel: cssVar('--steel'), set: cssVar('--set') };
  ctx.clearRect(0, 0, cw, ch);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';

  // Panel frame with four screws.
  const m = 12;
  ctx.strokeStyle = C.rule; ctx.lineWidth = 1;
  ctx.strokeRect(m + 0.5, m + 0.5, cw - 2 * m - 1, ch - 2 * m - 1);
  ctx.strokeStyle = C.steel;
  [[m + 12, m + 12], [cw - m - 12, m + 12], [m + 12, ch - m - 12], [cw - m - 12, ch - m - 12]].forEach(([x, y], i) => {
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); const a = 0.6 + i; ctx.moveTo(x - Math.cos(a) * 3, y - Math.sin(a) * 3); ctx.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); ctx.stroke();
  });

  const lit = hot >= 0 ? hot : near;

  // Idle track first, then set routes over it.
  ctx.strokeStyle = C.steel; ctx.lineWidth = 2;
  routes.forEach((r) => strokeSpan(r.pts, 0, r.len));

  routes.forEach((r, i) => {
    if (i === lit || progress[i] <= 0) return;
    ctx.globalAlpha = lit >= 0 ? 0.4 : 1;
    ctx.strokeStyle = C.set; ctx.lineWidth = 3;
    strokeSpan(r.pts, 0, r.len * progress[i]);
    ctx.globalAlpha = 1;
  });
  routes.forEach((r) => joints(r.pts, C.bg));

  if (lit >= 0) {
    const r = routes[lit];
    ctx.strokeStyle = C.set; ctx.lineWidth = 4;
    strokeSpan(r.pts, 0, r.len);
    joints(r.pts, C.bg);
    // A hollow block marker runs down the route. Neutral, since lamp colours mean status.
    const blk = 26;
    const at = reduceMotion ? r.len - blk - 6 : ((now / 1800) % 1) * (r.len - blk);
    ctx.strokeStyle = C.set; ctx.lineWidth = 10;
    strokeSpan(r.pts, at, at + blk);
    ctx.strokeStyle = C.bg; ctx.lineWidth = 5;
    strokeSpan(r.pts, at + 2, at + blk - 2);
  }
}

const easeOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

function tick(now) {
  raf = 0;
  let busy = false;
  if (!reduceMotion) {
    dests.forEach((_, i) => {
      const t = (now - startAt - i * 420) / 760;
      const p = Math.max(0, Math.min(1, easeOut(Math.max(0, t))));
      if (p !== progress[i]) progress[i] = p;
      if (t < 1) busy = true;
    });
  }
  dests.forEach((d, i) => d.querySelector('.lamp').classList.toggle('is-set', progress[i] >= 1));
  drawMimic(now);
  if (busy || (!reduceMotion && (hot >= 0 || near >= 0))) loop();
}

function loop() {
  if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
}

function setReadout(i) {
  if (i < 0) {
    readHead.textContent = 'Six routes set.';
    readBody.textContent = 'Point at one to see what is down the line.';
    return;
  }
  const d = dests[i];
  readHead.textContent = `${d.querySelector('.dest-id').textContent} · ${d.querySelector('.dest-proto').textContent} · ${d.querySelector('.dest-name').textContent}`;
  readBody.textContent = d.dataset.what;
}

function refreshHot() {
  const lit = hot >= 0 ? hot : near;
  dests.forEach((d, i) => d.classList.toggle('is-hot', i === lit));
  setReadout(lit);
  hero.style.cursor = hot < 0 && near >= 0 ? 'pointer' : '';
  loop();
}

dests.forEach((d, i) => {
  const on = () => { hot = i; refreshHot(); };
  const off = () => { if (hot === i) { hot = -1; refreshHot(); } };
  d.addEventListener('pointerenter', on);
  d.addEventListener('pointerleave', () => { if (document.activeElement !== d) off(); });
  d.addEventListener('focus', on);
  d.addEventListener('blur', off);
});

function distToSeg(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / L2)) : 0;
  return Math.hypot(px - a.x - dx * t, py - a.y - dy * t);
}

hero.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const h = hero.getBoundingClientRect();
  const x = e.clientX - h.left, y = e.clientY - h.top;
  let best = -1, bestD = 16;
  routes.forEach((r, i) => {
    // Shared trunk segments belong to no single route, so skip the first leg.
    for (let k = 2; k < r.pts.length; k++) {
      const dd = distToSeg(x, y, r.pts[k - 1], r.pts[k]);
      if (dd < bestD) { bestD = dd; best = i; }
    }
  });
  if (best !== near) { near = best; refreshHot(); }
});
hero.addEventListener('pointerleave', () => { if (near !== -1) { near = -1; refreshHot(); } });
hero.addEventListener('click', (e) => {
  if (near >= 0 && hot < 0 && !e.target.closest('a, button')) dests[near].click();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
  else loop();
});
wide.addEventListener('change', sizeMimic);
new ResizeObserver(sizeMimic).observe(hero);

// Set the routes once the fonts have settled the layout.
document.fonts.ready.then(() => {
  sizeMimic();
  startAt = performance.now() + 250;
  loop();
});

/* ==========================================================
   MARGIN TRACK: a route line that runs down the page as you scroll
   ========================================================== */
const line = document.querySelector('.line');
const track = document.getElementById('track');
const NS = 'http://www.w3.org/2000/svg';
let stops = [], trunkX = 0, trunkEnd = 0, litLine = null, head = null, scrollQueued = false;

function svg(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return track.appendChild(el);
}

function layoutTrack() {
  const lr = line.getBoundingClientRect();
  const wrapL = line.querySelector('.wrap').getBoundingClientRect().left - lr.left;
  const cx = wrapL - 14;
  trunkX = Math.round(cx - Math.min(26, cx - 10)) + 0.5;
  const heads = [...line.querySelectorAll('.sec h2')];
  stops = heads.map((h) => {
    const r = h.getBoundingClientRect();
    return Math.round(r.top - lr.top + parseFloat(getComputedStyle(h).fontSize) * 0.5);
  });
  trunkEnd = stops[stops.length - 1] + 40;

  track.replaceChildren();
  svg('path', { class: 't-idle', d: `M${trunkX} 0V${trunkEnd}M${trunkX - 9} ${trunkEnd}h18` });
  stops.forEach((y) => {
    const dx = cx - 6 - trunkX;
    svg('path', { class: 't-idle', d: `M${trunkX} ${y - dx}L${cx - 6} ${y}` });
  });
  litLine = svg('line', { class: 't-lit', x1: trunkX, y1: 0, x2: trunkX, y2: 0 });
  stops.forEach((y) => {
    const dx = cx - 6 - trunkX;
    svg('path', { class: 't-lit t-spur', d: `M${trunkX} ${y - dx}L${cx - 6} ${y}`, visibility: 'hidden' });
  });
  for (let y = 90; y < trunkEnd - 20; y += 150) svg('path', { class: 't-joint', d: `M${trunkX - 5} ${y}h10` });
  stops.forEach((y) => svg('circle', { class: 't-lamp', cx, cy: y, r: 6 }));
  head = svg('rect', { class: 't-head', x: trunkX - 3, y: 0, width: 6, height: 16 });
  updateTrack();
}

function updateTrack() {
  scrollQueued = false;
  if (!litLine) return;
  const top = line.getBoundingClientRect().top;
  const y = Math.max(0, Math.min(trunkEnd, window.innerHeight * 0.55 - top));
  litLine.setAttribute('y2', y);
  head.setAttribute('y', Math.max(0, y - 16));
  head.style.visibility = y > 0 && y < trunkEnd ? 'visible' : 'hidden';
  const spurs = track.querySelectorAll('.t-spur'), lamps = track.querySelectorAll('.t-lamp');
  stops.forEach((s, i) => {
    const on = y >= s;
    spurs[i].setAttribute('visibility', on ? 'visible' : 'hidden');
    lamps[i].classList.toggle('on', on);
  });
}

window.addEventListener('scroll', () => {
  if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(updateTrack); }
}, { passive: true });
new ResizeObserver(layoutTrack).observe(line);

/* ==========================================================
   LIGHTBOX
   ========================================================== */
const lightbox = document.getElementById('lightbox');
const lightboxStage = document.getElementById('lightbox-stage');
const lightboxCaption = document.getElementById('lightbox-caption');
let opener = null;

document.querySelectorAll('.shot-btn').forEach((btn) => {
  const img = btn.querySelector('img');
  btn.setAttribute('aria-label', `Enlarge screenshot: ${img.alt}`);
  btn.addEventListener('click', () => {
    opener = btn;
    const big = new Image();
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    lightboxStage.replaceChildren(big);
    lightboxCaption.textContent = img.alt;
    lightbox.showModal();
  });
});
lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.close(); });
lightbox.addEventListener('close', () => { if (opener) opener.focus(); });

/* ==========================================================
   AGENT LEGEND: hover, focus or press a state to light its panes
   ========================================================== */
const panemap = document.getElementById('panemap');
const panes = [...panemap.querySelectorAll('.pane')];
const legendButtons = [...document.querySelectorAll('.legend button')];
let pinned = null;

function highlight(state) {
  panemap.classList.toggle('has-active', !!state);
  panes.forEach((p) => p.classList.toggle('is-on', p.dataset.state === state));
}

legendButtons.forEach((btn) => {
  const state = btn.dataset.state;
  btn.addEventListener('mouseenter', () => highlight(state));
  btn.addEventListener('focus', () => highlight(state));
  btn.addEventListener('mouseleave', () => highlight(pinned));
  btn.addEventListener('blur', () => highlight(pinned));
  btn.addEventListener('click', () => {
    pinned = pinned === state ? null : state;
    legendButtons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.state === pinned));
    highlight(pinned);
  });
});

/* ==========================================================
   INIT
   ========================================================== */
window.addEventListener('DOMContentLoaded', loadRelease);
