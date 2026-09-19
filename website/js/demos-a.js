/* Ternix website — feature mini demos (set A)
 * split · sftp · vault · monitor · tunnel · record
 * Each mounts into [data-demo="<name>"]. Runs only while visible, honours
 * prefers-reduced-motion, and returns {destroy()} from initDemosA().
 */

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

const CSS = `
[data-demo]{font-family:var(--font-mono,'JetBrains Mono',ui-monospace,monospace);font-size:11.5px;line-height:1.5;color:var(--term-text,#dfe4f2);background:var(--term-bg,#0a0c12);position:relative;overflow:hidden;user-select:none;-webkit-user-select:none}
[data-demo] *{box-sizing:border-box}
[data-demo] canvas{display:block;position:absolute;inset:0;width:100%;height:100%}
[data-demo] .da-chip{position:absolute;top:8px;right:8px;font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#6b7390);border:1px solid var(--border,rgba(255,255,255,.08));border-radius:4px;padding:2px 6px;background:rgba(255,255,255,.02);z-index:3;pointer-events:none}
[data-demo="monitor"] .da-chip{top:auto;bottom:8px}
[data-demo] .da-chip.on{color:var(--green,#7ee787);border-color:color-mix(in srgb,var(--green,#7ee787) 40%,transparent);text-shadow:0 0 8px color-mix(in srgb,var(--green,#7ee787) 50%,transparent)}
/* ---- split ---- */
[data-demo="split"] .da-win{position:absolute;inset:12px 12px 28px;border:1px solid var(--border-strong,rgba(255,255,255,.16));border-radius:6px;background:#0c0f17;overflow:hidden}
[data-demo="split"] .da-tabs{height:20px;border-bottom:1px solid var(--border,rgba(255,255,255,.08));display:flex;align-items:center;padding:0 6px;gap:6px;font-size:9.5px;color:var(--muted,#6b7390)}
[data-demo="split"] .da-tab{padding:1px 7px;border-radius:3px;background:rgba(255,255,255,.04)}
[data-demo="split"] .da-tab.act{color:var(--text,#e6e9f2);background:rgba(137,180,250,.14)}
[data-demo="split"] .da-panes{position:absolute;top:21px;left:0;right:0;bottom:0}
[data-demo="split"] .da-pane{position:absolute;padding:5px 7px;overflow:hidden;white-space:nowrap;font-size:10.5px;transition:opacity .35s;border:1px solid transparent}
[data-demo="split"] .da-pane.act{border-color:color-mix(in srgb,var(--accent,#89b4fa) 55%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent,#89b4fa) 25%,transparent)}
[data-demo="split"] .da-pane .u{color:var(--green,#7ee787)}
[data-demo="split"] .da-pane .p{color:var(--accent,#89b4fa)}
[data-demo="split"] .da-pane .c{display:inline-block;width:6px;height:11px;background:var(--term-text,#dfe4f2);vertical-align:-2px;animation:daBlink 1s steps(2) infinite;opacity:.8}
[data-demo="split"] .da-div{position:absolute;background:var(--border-strong,rgba(255,255,255,.16));transition:background .2s}
[data-demo="split"] .da-div.drag{background:var(--accent,#89b4fa);box-shadow:0 0 10px var(--accent,#89b4fa)}
[data-demo="split"] .da-hud{position:absolute;left:12px;bottom:7px;font-size:9.5px;color:var(--muted,#6b7390);z-index:3;pointer-events:none}
[data-demo="split"] .da-hud b{color:var(--amber,#f9e2af);font-weight:500}
[data-demo="split"] .da-bc{position:absolute;left:0;right:0;bottom:0;height:22px;background:linear-gradient(90deg,color-mix(in srgb,var(--amber,#f9e2af) 16%,transparent),transparent);border-top:1px solid color-mix(in srgb,var(--amber,#f9e2af) 45%,transparent);display:flex;align-items:center;gap:8px;padding:0 8px;font-size:10px;transform:translateY(100%);transition:transform .3s}
[data-demo="split"] .da-bc.show{transform:none}
[data-demo="split"] .da-bc .tag{color:var(--amber,#f9e2af);letter-spacing:.08em;font-size:9px}
@keyframes daBlink{50%{opacity:0}}
/* ---- vault ---- */
[data-demo="vault"] .da-v{position:absolute;inset:0;padding:14px 16px;display:flex;flex-direction:column;gap:9px}
[data-demo="vault"] .da-row{display:flex;align-items:center;gap:8px;white-space:nowrap}
[data-demo="vault"] .k{color:var(--muted,#6b7390);width:84px;flex:none;font-size:10.5px}
[data-demo="vault"] .plain{color:var(--amber,#f9e2af)}
[data-demo="vault"] .arrow{color:var(--muted,#6b7390);font-size:10px;padding-left:84px}
[data-demo="vault"] .arrow b{color:var(--accent-2,#cba6f7);font-weight:500}
[data-demo="vault"] .blob{display:flex;gap:3px;flex:1;min-width:0;font-size:10.5px;letter-spacing:.02em}
[data-demo="vault"] .seg{padding:3px 6px;border:1px solid;border-radius:4px;overflow:hidden;white-space:nowrap;position:relative;min-width:0;text-overflow:ellipsis}
[data-demo="vault"] .seg.iv::after,[data-demo="vault"] .seg.tag::after{content:'…';opacity:.6}
[data-demo="vault"] .seg.iv{color:var(--cyan,#94e2d5);border-color:color-mix(in srgb,var(--cyan,#94e2d5) 45%,transparent);background:color-mix(in srgb,var(--cyan,#94e2d5) 8%,transparent)}
[data-demo="vault"] .seg.tag{color:var(--accent-2,#cba6f7);border-color:color-mix(in srgb,var(--accent-2,#cba6f7) 45%,transparent);background:color-mix(in srgb,var(--accent-2,#cba6f7) 8%,transparent)}
[data-demo="vault"] .seg.ct{color:var(--accent,#89b4fa);border-color:color-mix(in srgb,var(--accent,#89b4fa) 45%,transparent);background:color-mix(in srgb,var(--accent,#89b4fa) 8%,transparent);flex:1;text-overflow:ellipsis}
[data-demo="vault"] .lbl{display:flex;gap:3px;padding-left:92px;font-size:9px;color:var(--muted,#6b7390);letter-spacing:.06em;text-transform:uppercase}
[data-demo="vault"] .lbl span{flex:none}
[data-demo="vault"] .lock{position:absolute;right:16px;bottom:12px;width:34px;height:40px}
[data-demo="vault"] .lock svg{width:34px;height:40px;overflow:visible}
[data-demo="vault"] .lock .sh{transform-origin:9px 17px;transition:transform .45s cubic-bezier(.3,1.4,.5,1)}
[data-demo="vault"] .lock.open .sh{transform:translateY(-5px) rotate(-18deg)}
[data-demo="vault"] .lock .bd{fill:color-mix(in srgb,var(--green,#7ee787) 16%,transparent);stroke:var(--green,#7ee787);transition:filter .3s}
[data-demo="vault"] .lock.open .bd{fill:color-mix(in srgb,var(--amber,#f9e2af) 12%,transparent);stroke:var(--amber,#f9e2af)}
[data-demo="vault"] .lock.flash .bd{filter:drop-shadow(0 0 10px var(--green,#7ee787))}
[data-demo="vault"] .note{position:absolute;left:16px;right:62px;bottom:12px;font-size:10px;color:var(--muted,#6b7390);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
[data-demo="vault"] .note b{color:var(--green,#7ee787);font-weight:500}
/* ---- record ---- */
[data-demo="record"] .da-scr{position:absolute;left:14px;right:14px;top:12px;bottom:52px;padding:8px 10px;border:1px solid var(--border,rgba(255,255,255,.08));border-radius:6px;background:#0c0f17;overflow:hidden;white-space:pre;font-size:10.5px;line-height:1.45}
[data-demo="record"] .da-scr .u{color:var(--green,#7ee787)}
[data-demo="record"] .da-scr .d{color:var(--muted,#6b7390)}
[data-demo="record"] .da-scr .a{color:var(--accent,#89b4fa)}
[data-demo="record"] .da-scr .o{color:var(--green,#7ee787)}
[data-demo="record"] .da-badge{position:absolute;top:8px;right:8px;font-size:9.5px;color:var(--red,#f38ba8);border:1px solid color-mix(in srgb,var(--red,#f38ba8) 45%,transparent);border-radius:4px;padding:1px 6px;background:rgba(0,0,0,.35);z-index:2}
[data-demo="record"] .da-badge i{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--red,#f38ba8);margin-right:5px;box-shadow:0 0 6px var(--red,#f38ba8);animation:daBlink 1.2s steps(2) infinite}
[data-demo="record"] .da-ctl{position:absolute;left:14px;right:14px;bottom:12px;height:30px;display:flex;align-items:center;gap:10px}
[data-demo="record"] .da-play{width:18px;height:18px;flex:none;color:var(--text,#e6e9f2);cursor:pointer;display:grid;place-items:center}
[data-demo="record"] .da-play svg{width:12px;height:12px;fill:currentColor}
[data-demo="record"] .da-tl{flex:1;height:100%;position:relative;cursor:pointer;touch-action:none}
[data-demo="record"] .da-tl .tr{position:absolute;left:0;right:0;top:13px;height:4px;border-radius:2px;background:rgba(255,255,255,.1)}
[data-demo="record"] .da-tl .fl{position:absolute;left:0;top:13px;height:4px;border-radius:2px;background:linear-gradient(90deg,var(--accent,#89b4fa),var(--accent-2,#cba6f7))}
[data-demo="record"] .da-tl .gap{position:absolute;top:10px;height:10px;width:2px;background:var(--amber,#f9e2af);opacity:.7}
[data-demo="record"] .da-tl .gap::after{content:attr(data-l);position:absolute;top:-11px;left:-6px;font-size:8px;color:var(--amber,#f9e2af)}
[data-demo="record"] .da-tl .hd{position:absolute;top:9px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--text,#e6e9f2);box-shadow:0 0 8px var(--accent,#89b4fa)}
[data-demo="record"] .da-time{font-size:9.5px;color:var(--muted,#6b7390);flex:none;width:84px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
`;

/* ------------------------------------------------------------------ utils */
function cssVar(name, fb) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fb;
}
function colors() {
  return {
    text: cssVar('--term-text', '#dfe4f2'), muted: cssVar('--muted', '#6b7390'),
    accent: cssVar('--accent', '#89b4fa'), accent2: cssVar('--accent-2', '#cba6f7'),
    green: cssVar('--green', '#7ee787'), amber: cssVar('--amber', '#f9e2af'),
    red: cssVar('--red', '#f38ba8'), cyan: cssVar('--cyan', '#94e2d5'),
    border: cssVar('--border-strong', 'rgba(255,255,255,.16)'), bg: cssVar('--term-bg', '#0a0c12'),
  };
}
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
const hex = (n) => Array.from({ length: n }, () => (Math.random() * 256 | 0).toString(16).padStart(2, '0')).join('');
const fmtMB = (b) => (b / 1048576).toFixed(1) + ' MB';

/* A demo runner: visibility-gated rAF loop + timers, all cleaned up. */
function runner(root, { frame, start, stop }) {
  let raf = 0, running = false, visible = false, timers = new Set();
  const loop = (t) => { if (!running) return; frame && frame(t); raf = requestAnimationFrame(loop); };
  const wait = (ms) => new Promise((res) => {
    const id = setTimeout(() => { timers.delete(id); res(); }, ms); timers.add(id);
  });
  const api = {
    wait,
    get running() { return running; },
    resume() {
      if (running || !visible || document.hidden) return;
      running = true; start && start(); raf = requestAnimationFrame(loop);
    },
    pause() {
      if (!running) return;
      running = false; cancelAnimationFrame(raf);
      timers.forEach(clearTimeout); timers.clear(); stop && stop();
    },
    destroy() { api.pause(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); },
  };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? api.resume() : api.pause(); }, { threshold: 0.05 });
  io.observe(root);
  const onVis = () => (document.hidden ? api.pause() : api.resume());
  document.addEventListener('visibilitychange', onVis);
  return api;
}

/* Sequenced scripts: run(step) with cancellation when paused. */
function sequencer(root, script) {
  let gen = 0;
  const r = runner(root, {
    start: () => { const my = ++gen; (async () => { while (my === gen) await script(r, () => my !== gen); })(); },
    stop: () => { gen++; },
  });
  return r;
}

/* canvas helper with DPR + ResizeObserver */
function canvasFor(root) {
  const c = document.createElement('canvas');
  root.appendChild(c);
  const ctx = c.getContext('2d');
  let w = 0, h = 0;
  const fit = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = root.clientWidth; h = root.clientHeight;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();
  const ro = new ResizeObserver(fit); ro.observe(root);
  return { c, ctx, get w() { return w; }, get h() { return h; }, destroy: () => ro.disconnect() };
}
function alpha(col, a) {
  if (col.startsWith('#')) {
    const n = col.length === 4 ? col.slice(1).split('').map((x) => x + x).join('') : col.slice(1);
    const v = parseInt(n, 16);
    return `rgba(${v >> 16 & 255},${v >> 8 & 255},${v & 255},${a})`;
  }
  return col;
}

/* ================================================================== split */
function demoSplit(root) {
  root.innerHTML = '';
  const win = el('div', 'da-win');
  win.innerHTML = `<div class="da-tabs"><span class="da-tab act">prod-01</span><span class="da-tab">bastion</span><span class="da-tab">local</span></div><div class="da-panes"></div><div class="da-bc"><span class="tag">BROADCAST</span><span class="txt"></span></div>`;
  root.appendChild(win);
  const hud = el('div', 'da-hud', '');
  root.appendChild(hud);
  const panes = win.querySelector('.da-panes');
  const bc = win.querySelector('.da-bc');
  const bcTxt = bc.querySelector('.txt');

  const hosts = ['prod-01', 'prod-02', 'staging', 'db-primary', 'bastion', 'edge-eu'];
  const cmds = ['tail -f /var/log/nginx/access.log', 'journalctl -fu app', 'git pull && npm ci', 'psql -c "select now()"', 'htop', 'docker stats'];
  const paneEls = [], divEls = [];

  // layout: array of rows, each an array of col fractions
  function layout(rows, colsPerRow, dragIdx) {
    const W = panes.clientWidth, H = panes.clientHeight;
    let i = 0;
    divEls.forEach((d) => d.remove()); divEls.length = 0;
    const rh = H / rows.length;
    rows.forEach((cols, r) => {
      let x = 0;
      cols.forEach((f, c) => {
        const p = paneEls[i] || makePane(i);
        i++;
        const w = W * f;
        p.style.left = x + 'px'; p.style.top = r * rh + 'px';
        p.style.width = w + 'px'; p.style.height = rh + 'px';
        p.style.opacity = 1;
        if (c < cols.length - 1) {
          const d = el('div', 'da-div'); d.style.left = (x + w - 1) + 'px'; d.style.top = r * rh + 'px'; d.style.width = '2px'; d.style.height = rh + 'px';
          if (dragIdx === `v${r}${c}`) d.classList.add('drag');
          panes.appendChild(d); divEls.push(d);
        }
        x += w;
      });
      if (r < rows.length - 1) {
        const d = el('div', 'da-div'); d.style.left = 0; d.style.top = ((r + 1) * rh - 1) + 'px'; d.style.width = '100%'; d.style.height = '2px';
        if (dragIdx === `h${r}`) d.classList.add('drag');
        panes.appendChild(d); divEls.push(d);
      }
    });
    for (; i < paneEls.length; i++) paneEls[i].style.opacity = 0;
    paneEls.forEach((p, k) => p.classList.toggle('act', k === i - 1 && i > 1));
  }
  function makePane(i) {
    const p = el('div', 'da-pane', `<span class="u">deploy@${hosts[i]}</span><span class="p">:~$</span> <span class="cmd"></span><span class="c"></span>`);
    panes.appendChild(p); paneEls.push(p); return p;
  }

  const ro = new ResizeObserver(() => current && layout(...current));
  ro.observe(panes);
  let current = null;
  const set = (rows, drag) => { current = [rows, drag]; layout(rows, drag); };

  const r = sequencer(root, async (rn, cancelled) => {
    bc.classList.remove('show'); bcTxt.textContent = '';
    paneEls.forEach((p) => (p.querySelector('.cmd').textContent = ''));
    hud.innerHTML = '1 pane';
    set([[1]]);
    await rn.wait(900); if (cancelled()) return;
    hud.innerHTML = '<b>Ctrl+Shift+D</b> split right';
    set([[0.5, 0.5]], 'v00');
    for (let f = 0.5; f < 0.58; f += 0.02) { await rn.wait(40); set([[f, 1 - f]], 'v00'); }
    set([[0.58, 0.42]]);
    await rn.wait(800); if (cancelled()) return;
    hud.innerHTML = '<b>Ctrl+Shift+E</b> split down';
    set([[0.58, 0.42], [0.58, 0.42]], 'h0');
    await rn.wait(900); if (cancelled()) return;
    hud.innerHTML = '6 panes · 2 × 3';
    set([[0.4, 0.3, 0.3], [0.4, 0.3, 0.3]]);
    await rn.wait(600); if (cancelled()) return;
    // type commands into panes
    for (let i = 0; i < 6; i++) {
      const c = paneEls[i].querySelector('.cmd');
      const text = cmds[i];
      for (let k = 0; k <= text.length; k += 3) { c.textContent = text.slice(0, k); await rn.wait(18); if (cancelled()) return; }
      c.textContent = text;
    }
    await rn.wait(700); if (cancelled()) return;
    hud.innerHTML = '<b>Ctrl+Shift+B</b> broadcast — type once, send everywhere';
    paneEls.forEach((p) => (p.querySelector('.cmd').textContent = ''));
    bc.classList.add('show');
    await rn.wait(500); if (cancelled()) return;
    const text = 'sudo apt update';
    for (let k = 1; k <= text.length; k++) {
      bcTxt.textContent = text.slice(0, k);
      paneEls.forEach((p) => (p.querySelector('.cmd').textContent = text.slice(0, k)));
      await rn.wait(70); if (cancelled()) return;
    }
    await rn.wait(2200);
  });
  if (REDUCED) {
    r.pause();
    set([[0.4, 0.3, 0.3], [0.4, 0.3, 0.3]]);
    paneEls.forEach((p, i) => (p.querySelector('.cmd').textContent = cmds[i]));
    hud.innerHTML = '6 panes · 2 × 3 · <b>Ctrl+Shift+B</b> broadcast';
    bc.classList.add('show'); bcTxt.textContent = 'sudo apt update';
    return { destroy: () => { ro.disconnect(); r.destroy(); } };
  }
  return { destroy: () => { ro.disconnect(); r.destroy(); } };
}

/* ================================================================== sftp */
function demoSftp(root) {
  root.innerHTML = '';
  const cv = canvasFor(root);
  const chip = el('div', 'da-chip', '150 ms RTT · 254 KiB chunks');
  root.appendChild(chip);
  const TOTAL = 48 * 1048576; // 48 MB file
  const RATE_PLAIN = 1.7 * 1048576, RATE_TX = 14.2 * 1048576;
  let t0 = 0, last = 0;
  const lanes = [
    { name: 'plain stream', sub: '1 request in flight', rate: RATE_PLAIN, packets: [], col: 'muted', done: 0 },
    { name: 'Ternix', sub: '64 in flight', rate: RATE_TX, packets: [], col: 'accent', done: 0 },
  ];
  const CYCLE = 5.4; // seconds until restart
  function draw(now) {
    const C = colors();
    const { ctx, w, h } = cv;
    if (!t0) t0 = now;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    let t = (now - t0) / 1000;
    if (t > CYCLE) { t0 = now; t = 0; lanes.forEach((l) => { l.done = 0; l.packets = []; }); }
    ctx.clearRect(0, 0, w, h);
    ctx.font = '11px ' + cssVar('--font-mono', 'monospace');
    const lx = 74, rx = w - 74, top = 44, gapY = (h - top - 20) / 2;
    lanes.forEach((l, i) => {
      const y = top + i * gapY + 22;
      const col = C[l.col];
      // labels
      ctx.fillStyle = C.text; ctx.textAlign = 'left'; ctx.fillText(l.name, 16, y - 26);
      ctx.fillStyle = C.muted; ctx.font = '9.5px ' + cssVar('--font-mono', 'monospace');
      ctx.fillText(l.sub, 16, y - 14); ctx.font = '11px ' + cssVar('--font-mono', 'monospace');
      // endpoints
      ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.fillText('local', lx - 10, y + 4);
      ctx.textAlign = 'left'; ctx.fillText('remote', rx + 10, y + 4);
      // wire
      ctx.strokeStyle = alpha(C.text, 0.12); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(lx, y); ctx.lineTo(rx, y); ctx.stroke();
      ctx.fillStyle = alpha(C.text, 0.4); ctx.fillRect(lx - 3, y - 3, 6, 6); ctx.fillRect(rx - 3, y - 3, 6, 6);
      // progress
      if (t > 0.6) l.done = Math.min(TOTAL, l.done + l.rate * dt);
      const frac = l.done / TOTAL;
      // packets: spawn
      const flight = i === 0 ? 1 : 64;
      const span = rx - lx;
      if (frac < 1 && t > 0.5) {
        const spd = 1 / 0.9; // 1 RTT ≈ 0.9s screen time (round trip)
        if (i === 0) {
          if (!l.packets.length) l.packets.push({ p: 0, dir: 1 });
        } else {
          while (l.packets.length < flight) l.packets.push({ p: Math.random() * 0.5, dir: 1 });
        }
        l.packets.forEach((pk) => {
          pk.p += spd * dt * (i === 0 ? 1 : 1.2);
          if (pk.p > 1) { pk.p = 0; if (i === 0) pk.dir *= 1; }
        });
        l.packets.forEach((pk) => {
          const ph = pk.p; // 0..0.5 request going right, 0.5..1 reply coming back
          const x = ph < 0.5 ? lx + span * (ph * 2) : rx - span * ((ph - 0.5) * 2);
          const bright = ph >= 0.5;
          ctx.fillStyle = bright ? col : alpha(col, 0.55);
          ctx.shadowColor = col; ctx.shadowBlur = bright ? 8 : 0;
          ctx.beginPath(); ctx.arc(x, y, bright ? 2.4 : 1.6, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        });
      } else {
        l.packets = [];
      }
      // bar
      const by = y + 14, bw = rx - lx;
      ctx.fillStyle = alpha(C.text, 0.07); ctx.fillRect(lx, by, bw, 5);
      const g = ctx.createLinearGradient(lx, 0, rx, 0);
      g.addColorStop(0, col); g.addColorStop(1, i ? C.accent2 : col);
      ctx.fillStyle = g; ctx.fillRect(lx, by, bw * frac, 5);
      ctx.fillStyle = frac >= 1 ? C.green : C.muted; ctx.font = '10px ' + cssVar('--font-mono', 'monospace'); ctx.textAlign = 'left';
      const eta = frac >= 1 ? 'done ✓' : t < 0.6 ? 'connecting…' : `ETA ${Math.ceil((TOTAL - l.done) / l.rate)}s`;
      const rateTxt = frac >= 1 ? '' : t < 0.6 ? '' : `${(l.rate / 1048576).toFixed(1)} MB/s · `;
      ctx.fillText(`${fmtMB(l.done)} / ${fmtMB(TOTAL)} · ${rateTxt}${eta}`, lx, by + 17);
      ctx.font = '11px ' + cssVar('--font-mono', 'monospace');
    });
  }
  const r = runner(root, { frame: draw, start: () => { t0 = 0; last = 0; } });
  if (REDUCED) {
    r.pause(); lanes[0].done = TOTAL * 0.12; lanes[1].done = TOTAL; t0 = 1; last = 0; draw(3000);
  }
  return { destroy: () => { r.destroy(); cv.destroy(); } };
}

/* ================================================================== vault */
function demoVault(root) {
  root.innerHTML = '';
  const v = el('div', 'da-v');
  v.innerHTML = `
    <div class="da-row"><span class="k">passphrase</span><span class="plain">hunter2</span></div>
    <div class="arrow">↓ AES-256-GCM · <b>fresh random IV</b></div>
    <div class="da-row"><span class="k">stored blob</span><div class="blob"><span class="seg iv"></span><span class="seg tag"></span><span class="seg ct"></span></div></div>
    <div class="lbl"><span style="width:72px">12-byte IV</span><span style="width:74px">16-byte tag</span><span>ciphertext</span></div>
    <div class="note"></div>
    <div class="lock open"><svg viewBox="0 0 34 40"><path class="sh" d="M9 17 V11 a8 8 0 0 1 16 0 V17" fill="none" stroke="currentColor" stroke-width="2.5" style="color:var(--green)"/><rect class="bd" x="4" y="17" width="26" height="20" rx="4" stroke-width="2"/><circle cx="17" cy="27" r="2.5" fill="var(--term-bg,#0a0c12)"/></svg></div>`;
  root.appendChild(v);
  const iv = v.querySelector('.iv'), tag = v.querySelector('.tag'), ct = v.querySelector('.ct'), lock = v.querySelector('.lock'), note = v.querySelector('.note');
  const secrets = ['hunter2', 'correct-horse-battery', 'Tr0ub4dor&3', 'hunter2'];
  const plain = v.querySelector('.plain');

  async function scramble(target, n, rn, cancelled, ms = 520) {
    const steps = 9;
    for (let s = 0; s < steps; s++) { target.textContent = hex(n); await rn.wait(ms / steps); if (cancelled()) return; }
  }
  const r = sequencer(root, async (rn, cancelled) => {
    for (const s of secrets) {
      plain.textContent = s;
      lock.classList.add('open'); lock.classList.remove('flash');
      note.innerHTML = 'encrypting…';
      iv.textContent = ''; tag.textContent = ''; ct.textContent = '';
      await rn.wait(700); if (cancelled()) return;
      await scramble(iv, 4, rn, cancelled); if (cancelled()) return;
      await scramble(ct, 14, rn, cancelled); if (cancelled()) return;
      await scramble(tag, 4, rn, cancelled); if (cancelled()) return;
      lock.classList.remove('open'); lock.classList.add('flash');
      note.innerHTML = '<b>sealed</b> · same secret, different bytes every time';
      await rn.wait(2400); if (cancelled()) return;
    }
  });
  if (REDUCED) {
    r.pause(); iv.textContent = hex(4); tag.textContent = hex(4); ct.textContent = hex(14);
    lock.classList.remove('open'); note.innerHTML = '<b>sealed</b> · fresh IV every encryption';
  }
  return { destroy: () => r.destroy() };
}

/* ================================================================ monitor */
function demoMonitor(root) {
  root.innerHTML = '';
  const cv = canvasFor(root);
  const chip = el('div', 'da-chip on', 'live · 3 s poll');
  root.appendChild(chip);
  const N = 60;
  const cpu = Array.from({ length: N }, () => 30), rx = Array.from({ length: N }, () => 200), tx = Array.from({ length: N }, () => 80);
  let mem = 42, swap = 3, load = [0.82, 0.71, 0.66], up = 17 * 86400 + 4 * 3600 + 12 * 60, tick = 0, acc = 0, last = 0;
  const walk = (v, lo, hi, k) => Math.max(lo, Math.min(hi, v + (Math.random() - 0.5) * k));
  function step() {
    tick++;
    const spike = tick % 23 === 0;
    cpu.push(spike ? 85 + Math.random() * 12 : walk(cpu[cpu.length - 1], 8, 70, 18)); cpu.shift();
    rx.push(walk(rx[rx.length - 1], 20, 1200, 220)); rx.shift();
    tx.push(walk(tx[tx.length - 1], 10, 600, 120)); tx.shift();
    mem = walk(mem, 30, 78, 2.5); swap = walk(swap, 0, 12, 0.8);
    load = load.map((l, i) => walk(l, 0.2, 2.4, 0.2 / (i + 1)));
    up += 3;
  }
  const heat = (val, C) => val < 50 ? C.green : val < 75 ? C.amber : C.red;
  function spark(ctx, arr, x, y, w, h, colFn, max) {
    ctx.beginPath();
    arr.forEach((v, i) => { const px = x + (i / (arr.length - 1)) * w, py = y + h - (v / max) * h; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.strokeStyle = colFn; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, alpha(colFn, 0.28)); g.addColorStop(1, alpha(colFn, 0));
    ctx.fillStyle = g; ctx.fill();
  }
  function draw(now) {
    if (!last) last = now;
    acc += now - last; last = now;
    while (acc > 500) { acc -= 500; step(); }
    const C = colors(); const { ctx, w, h } = cv;
    ctx.clearRect(0, 0, w, h);
    const mono = cssVar('--font-mono', 'monospace');
    const pad = 14, colW = (w - pad * 3) / 2;
    // CPU
    const c = cpu[cpu.length - 1], cc = heat(c, C);
    ctx.font = '10px ' + mono; ctx.fillStyle = C.muted; ctx.textAlign = 'left';
    ctx.fillText('CPU', pad, 20);
    ctx.fillStyle = cc; ctx.font = '600 15px ' + mono; ctx.textAlign = 'right'; ctx.fillText(c.toFixed(1) + '%', pad + colW, 22);
    // heat-coloured sparkline: draw segments by value
    const sx = pad, sy = 28, sw = colW, sh = 54;
    for (let i = 1; i < N; i++) {
      const x0 = sx + ((i - 1) / (N - 1)) * sw, x1 = sx + (i / (N - 1)) * sw;
      const y0 = sy + sh - (cpu[i - 1] / 100) * sh, y1 = sy + sh - (cpu[i] / 100) * sh;
      ctx.strokeStyle = heat(cpu[i], C); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.fillStyle = alpha(heat(cpu[i], C), 0.12); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, sy + sh); ctx.lineTo(x0, sy + sh); ctx.fill();
    }
    ctx.strokeStyle = alpha(C.text, 0.1); ctx.beginPath(); ctx.moveTo(sx, sy + sh + 0.5); ctx.lineTo(sx + sw, sy + sh + 0.5); ctx.stroke();
    ctx.font = '9.5px ' + mono; ctx.fillStyle = C.muted; ctx.textAlign = 'left';
    ctx.fillText(`load ${load.map((l) => l.toFixed(2)).join(' ')} · 312 procs`, sx, sy + sh + 14);
    // MEM
    const my = sy + sh + 30;
    ctx.fillStyle = C.muted; ctx.font = '10px ' + mono; ctx.fillText('MEM', pad, my);
    ctx.textAlign = 'right'; ctx.fillStyle = C.text; ctx.fillText(`${(mem * 0.32).toFixed(1)} / 32.0 GiB`, pad + colW, my);
    ctx.fillStyle = alpha(C.text, 0.08); ctx.fillRect(pad, my + 6, colW, 6);
    ctx.fillStyle = C.accent; ctx.fillRect(pad, my + 6, colW * mem / 100, 6);
    ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.font = '10px ' + mono; ctx.fillText('SWAP', pad, my + 26);
    ctx.textAlign = 'right'; ctx.fillStyle = C.text; ctx.fillText(`${(swap * 0.08).toFixed(2)} / 8.0 GiB`, pad + colW, my + 26);
    ctx.fillStyle = alpha(C.text, 0.08); ctx.fillRect(pad, my + 32, colW, 6);
    ctx.fillStyle = C.accent2; ctx.fillRect(pad, my + 32, colW * swap / 100, 6);
    // NET
    const nx = pad * 2 + colW;
    ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = '10px ' + mono; ctx.fillText('NET', nx, 20);
    ctx.textAlign = 'right'; ctx.font = '9.5px ' + mono;
    const rxT = `↓ ${(rx[N - 1]).toFixed(0)} KB/s`, txT = `↑ ${(tx[N - 1]).toFixed(0)} KB/s`;
    ctx.fillStyle = C.accent2; ctx.fillText(txT, nx + colW, 20);
    ctx.fillStyle = C.cyan; ctx.fillText(rxT, nx + colW - ctx.measureText(txT).width - 10, 20);
    spark(ctx, rx, nx, 28, colW, 40, C.cyan, 1300);
    spark(ctx, tx, nx, 74, colW, 30, C.accent2, 700);
    ctx.strokeStyle = alpha(C.text, 0.1); ctx.beginPath(); ctx.moveTo(nx, 104.5); ctx.lineTo(nx + colW, 104.5); ctx.stroke();
    // disks + uptime
    ctx.textAlign = 'left'; ctx.font = '9.5px ' + mono; ctx.fillStyle = C.muted;
    const d = Math.floor(up / 86400), hh = Math.floor((up % 86400) / 3600), mm = Math.floor((up % 3600) / 60);
    ctx.fillText(`up ${d}d ${hh}h ${mm}m · cpu 58°C`, nx, 118);
    const disks = [['/', 63], ['/home', 41], ['/data', 87]];
    disks.forEach(([m, p], i) => {
      const y = 134 + i * 16;
      ctx.fillStyle = C.muted; ctx.fillText(m, nx, y + 4);
      ctx.fillStyle = alpha(C.text, 0.08); ctx.fillRect(nx + 44, y - 2, colW - 76, 5);
      ctx.fillStyle = p > 80 ? C.red : p > 60 ? C.amber : C.green; ctx.fillRect(nx + 44, y - 2, (colW - 76) * p / 100, 5);
      ctx.fillStyle = C.text; ctx.textAlign = 'right'; ctx.fillText(p + '%', nx + colW, y + 4); ctx.textAlign = 'left';
    });
  }
  const r = runner(root, { frame: draw, start: () => { last = 0; } });
  if (REDUCED) { r.pause(); for (let i = 0; i < N; i++) step(); draw(1); }
  return { destroy: () => { r.destroy(); cv.destroy(); } };
}

/* ================================================================= tunnel */
function demoTunnel(root) {
  root.innerHTML = '';
  const cv = canvasFor(root);
  const chip = el('div', 'da-chip on', '● connected');
  root.appendChild(chip);
  const modes = [
    { flag: '-L', name: 'local', left: 'localhost:5432', right: 'db.internal:5432', dir: 1 },
    { flag: '-R', name: 'remote', left: 'localhost:3000', right: 'bastion:8080', dir: -1 },
    { flag: '-D', name: 'SOCKS5', left: 'localhost:1080', right: '*:*', dir: 1 },
  ];
  let mi = 0, modeT = 0, bytes = 1284 * 1024, last = 0, dots = [];
  for (let i = 0; i < 26; i++) dots.push({ p: i / 26, s: 0.32 + Math.random() * 0.25, o: Math.random() });
  function draw(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    modeT += dt;
    if (modeT > 4.5) { modeT = 0; mi = (mi + 1) % modes.length; }
    const m = modes[mi];
    bytes += dt * (180 + Math.random() * 900) * 1024;
    const C = colors(); const { ctx, w, h } = cv; const mono = cssVar('--font-mono', 'monospace');
    ctx.clearRect(0, 0, w, h);
    const y = h * 0.47, lx = 24, rx = w - 24, mx = w / 2;
    // nodes
    const node = (x, label, sub, colr) => {
      ctx.fillStyle = alpha(colr, 0.12); ctx.strokeStyle = alpha(colr, 0.7); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x - 34, y - 16, 68, 32, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.text; ctx.font = '10px ' + mono; ctx.textAlign = 'center'; ctx.fillText(label, x, y + 4);
      ctx.fillStyle = C.muted; ctx.font = '9px ' + mono; ctx.fillText(sub, x, y + 34);
    };
    // pipe
    const pipe = (x0, x1) => {
      ctx.strokeStyle = alpha(C.accent, 0.18); ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.strokeStyle = alpha(C.accent, 0.35); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, y - 5); ctx.lineTo(x1, y - 5); ctx.moveTo(x0, y + 5); ctx.lineTo(x1, y + 5); ctx.stroke();
    };
    pipe(lx + 40, mx - 40); pipe(mx + 40, rx - 40);
    // dots
    const span = rx - lx - 80;
    dots.forEach((d) => {
      d.p += d.s * dt * m.dir; if (d.p > 1) d.p -= 1; if (d.p < 0) d.p += 1;
      let x = lx + 40 + d.p * (span + 80);
      if ((x > mx - 40 && x < mx + 40) || x < lx + 54 || x > rx - 54) return; // hidden behind nodes
      const col = d.o > 0.5 ? C.accent : C.cyan;
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(x, y + Math.sin(d.p * 40) * 1.5, 2, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    });
    node(lx + 20, 'local', m.left, C.green);
    node(mx, 'bastion', 'ssh · jump', C.accent);
    node(rx - 20, m.name === 'SOCKS5' ? 'anywhere' : 'remote', m.right, C.accent2);
    // mode label
    ctx.textAlign = 'left'; ctx.font = '600 12px ' + mono; ctx.fillStyle = C.amber;
    ctx.fillText(`ssh ${m.flag}`, 16, 22);
    ctx.font = '10px ' + mono; ctx.fillStyle = C.muted;
    ctx.fillText(`${m.name} forward`, 16 + 62, 22);
    // bytes counter
    const kb = bytes / 1024, txt = kb > 1024 ? (kb / 1024).toFixed(2) + ' MiB' : kb.toFixed(0) + ' KiB';
    ctx.textAlign = 'left'; ctx.font = '10px ' + mono;
    ctx.fillStyle = C.muted; ctx.fillText('transferred', 16, h - 14);
    ctx.fillStyle = C.text; ctx.fillText(txt, 16 + 80, h - 14);
    ctx.textAlign = 'right'; ctx.fillStyle = C.muted; ctx.fillText(`${m.dir > 0 ? '→' : '←'} auto-start on connect`, w - 16, h - 14);
    // mode progress ticks
    modes.forEach((mm, i) => { ctx.fillStyle = i === mi ? C.amber : alpha(C.text, 0.15); ctx.fillRect(16 + i * 12, 30, 8, 3); });
  }
  const r = runner(root, { frame: draw, start: () => { last = 0; } });
  if (REDUCED) { r.pause(); draw(1); }
  return { destroy: () => { r.destroy(); cv.destroy(); } };
}

/* ================================================================= record */
function demoRecord(root) {
  root.innerHTML = '';
  const scr = el('div', 'da-scr');
  const badge = el('div', 'da-badge', '<i></i>REC · prod-01.cast');
  const ctl = el('div', 'da-ctl');
  ctl.innerHTML = `<div class="da-play"><svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg></div><div class="da-tl"><div class="tr"></div><div class="fl"></div><div class="hd"></div></div><div class="da-time">00:00 / 00:00</div>`;
  root.append(scr, badge, ctl);
  const tl = ctl.querySelector('.da-tl'), fl = tl.querySelector('.fl'), hd = tl.querySelector('.hd'), tm = ctl.querySelector('.da-time'), play = ctl.querySelector('.da-play');
  // events: [t seconds, html]
  const ev = [
    [0.0, '<span class="u">deploy@prod-01</span><span class="a">:~$</span> git pull'],
    [0.9, '<span class="d">Updating 3f1c2a9..8b2c099</span>'],
    [1.3, '<span class="d">Fast-forward · 14 files changed</span>'],
    [2.0, '<span class="u">deploy@prod-01</span><span class="a">:~$</span> npm run build'],
    [3.1, '<span class="d">vite v6 building for production…</span>'],
    [9.0, '<span class="o">✓ built in 5.6s</span>'],          // idle gap compressed
    [9.6, '<span class="u">deploy@prod-01</span><span class="a">:~$</span> systemctl restart app'],
    [10.4, '<span class="u">deploy@prod-01</span><span class="a">:~$</span> curl -s localhost:3000/health'],
    [11.0, '<span class="o">{"status":"ok","version":"1.3.0"}</span>'],
    [12.2, '<span class="u">deploy@prod-01</span><span class="a">:~$</span> <span class="d">▌</span>'],
  ];
  // compress idle gaps > 2s to 2s (asciinema-style playback)
  const times = []; let acc = 0, gaps = [];
  ev.forEach(([t], i) => { if (i) { const g = t - ev[i - 1][0]; if (g > 2) gaps.push({ at: acc + 2 }); acc += Math.min(g, 2); } times.push(acc); });
  const DUR = acc + 1.5;
  gaps.forEach((g) => { const m = el('div', 'gap'); m.dataset.l = '2s'; m.style.left = (g.at / DUR * 100) + '%'; tl.appendChild(m); });
  let pos = 0, playing = true, last = 0, scrubbing = false, shown = -1;
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function render() {
    const n = times.filter((t) => t <= pos).length;
    if (n !== shown) { shown = n; scr.innerHTML = ev.slice(0, n).map((e) => e[1]).join('\n'); scr.scrollTop = scr.scrollHeight; }
    const f = Math.min(1, pos / DUR) * 100;
    fl.style.width = f + '%'; hd.style.left = f + '%';
    tm.textContent = `${fmt(pos)} / ${fmt(DUR)}`;
    play.innerHTML = playing ? '<svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>' : '<svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg>';
  }
  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing && !scrubbing) { pos += dt; if (pos > DUR + 1.2) pos = 0; }
    render();
  }
  const setFromX = (clientX) => { const b = tl.getBoundingClientRect(); pos = Math.max(0, Math.min(1, (clientX - b.left) / b.width)) * DUR; render(); };
  const onDown = (e) => { scrubbing = true; tl.setPointerCapture(e.pointerId); setFromX(e.clientX); e.preventDefault(); };
  const onMove = (e) => { if (scrubbing) setFromX(e.clientX); };
  const onUp = () => { scrubbing = false; };
  const onPlay = () => { playing = !playing; render(); };
  tl.addEventListener('pointerdown', onDown); tl.addEventListener('pointermove', onMove);
  tl.addEventListener('pointerup', onUp); tl.addEventListener('pointercancel', onUp);
  play.addEventListener('click', onPlay);
  const r = runner(root, { frame, start: () => { last = 0; } });
  if (REDUCED) { r.pause(); playing = false; pos = times[5]; render(); }
  return {
    destroy: () => {
      r.destroy();
      tl.removeEventListener('pointerdown', onDown); tl.removeEventListener('pointermove', onMove);
      tl.removeEventListener('pointerup', onUp); tl.removeEventListener('pointercancel', onUp); play.removeEventListener('click', onPlay);
    },
  };
}

/* ================================================================== init */
const DEMOS = { split: demoSplit, sftp: demoSftp, vault: demoVault, monitor: demoMonitor, tunnel: demoTunnel, record: demoRecord };

export function initDemosA() {
  const style = document.createElement('style');
  style.dataset.demosA = '';
  style.textContent = CSS;
  document.head.appendChild(style);
  const mounted = [];
  for (const [name, fn] of Object.entries(DEMOS)) {
    document.querySelectorAll(`[data-demo="${name}"]`).forEach((root) => {
      try { mounted.push(fn(root)); } catch (e) { console.error(`[demos-a] ${name} failed`, e); }
    });
  }
  return { destroy() { mounted.forEach((m) => m.destroy()); style.remove(); } };
}
