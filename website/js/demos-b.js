/* Ternix website — feature-card mini demos (set B)
   phone · snippets · palette · keys · themes · import
   Each demo mounts into [data-demo="<name>"], loops while visible,
   honours prefers-reduced-motion, and is torn down by destroy(). */

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

const STYLE = `
[data-demo]{font-family:var(--font-mono,ui-monospace,monospace);font-size:11.5px;line-height:1.5;color:var(--term-text,#dfe4f2);background:var(--term-bg,#0a0c12);overflow:hidden;position:relative;user-select:none}
[data-demo] *{box-sizing:border-box}
[data-demo] .db-fill{position:absolute;inset:0}
[data-demo] .db-dim{color:var(--muted,#6b7390)}
[data-demo] .db-acc{color:var(--accent,#89b4fa)}
[data-demo] .db-acc2{color:var(--accent-2,#cba6f7)}
[data-demo] .db-ok{color:var(--green,#7ee787)}
[data-demo] .db-amb{color:var(--amber,#f9e2af)}
[data-demo] .db-cyan{color:var(--cyan,#94e2d5)}
[data-demo] .db-cur{display:inline-block;width:7px;height:13px;vertical-align:-2px;background:var(--green,#7ee787);animation:db-blink 1s steps(1) infinite}
@keyframes db-blink{50%{opacity:0}}
[data-demo] .db-chip{position:absolute;top:8px;right:8px;font-size:10px;padding:2px 7px;border:1px solid var(--border-strong,rgba(255,255,255,.16));border-radius:999px;color:var(--text-2,#b7bdd0);background:rgba(0,0,0,.35);backdrop-filter:blur(4px)}
[data-demo] .db-line{white-space:pre;overflow:hidden;text-overflow:clip}
[data-demo] .db-win{position:absolute;border:1px solid var(--border-strong,rgba(255,255,255,.16));border-radius:6px;background:var(--term-bg,#0a0c12);box-shadow:0 0 0 1px rgba(0,0,0,.4),0 8px 24px rgba(0,0,0,.45)}
[data-demo] .db-bar{height:20px;border-bottom:1px solid var(--border,rgba(255,255,255,.08));display:flex;align-items:center;gap:5px;padding:0 8px;font-size:10px;color:var(--muted,#6b7390)}
[data-demo] .db-bar i{width:7px;height:7px;border-radius:50%;background:var(--border-strong,rgba(255,255,255,.16))}
[data-demo] .db-bar i:nth-child(1){background:#f38ba8}[data-demo] .db-bar i:nth-child(2){background:#f9e2af}[data-demo] .db-bar i:nth-child(3){background:#7ee787}
[data-demo] .db-body{padding:6px 8px;overflow:hidden}

/* phone */
[data-demo="phone"] .ph-desk{left:12px;top:14px;width:calc(100% - 140px);height:calc(100% - 28px)}
[data-demo="phone"] .ph-desk .db-body{height:calc(100% - 44px)}
[data-demo="phone"] .ph-phone{position:absolute;right:16px;top:12px;width:96px;height:calc(100% - 24px);border:2px solid var(--border-strong,rgba(255,255,255,.16));border-radius:14px;background:#000;box-shadow:0 0 0 1px rgba(0,0,0,.6),0 0 24px rgba(137,180,250,.12);overflow:hidden}
[data-demo="phone"] .ph-notch{position:absolute;left:50%;top:5px;width:34px;height:5px;margin-left:-17px;border-radius:3px;background:var(--border-strong,rgba(255,255,255,.16))}
[data-demo="phone"] .ph-screen{position:absolute;inset:14px 6px 8px;font-size:8.5px;line-height:1.45;overflow:hidden}
[data-demo="phone"] .ph-qr{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;grid-template-columns:repeat(21,3px);gap:0;padding:4px;background:#fff;transition:opacity .4s}
[data-demo="phone"] .ph-qr b{width:3px;height:3px;background:#000}
[data-demo="phone"] .ph-qr b.w{background:#fff}
[data-demo="phone"] .ph-link{position:absolute;left:calc(100% - 128px);top:50%;width:14px;height:1px;background:var(--accent,#89b4fa);opacity:0;box-shadow:0 0 6px var(--accent,#89b4fa)}
[data-demo="phone"] .ph-chip{top:auto;bottom:8px;right:auto;left:12px;color:var(--green,#7ee787);border-color:rgba(126,231,135,.35)}
[data-demo="phone"] .ph-mirror{top:auto;bottom:8px;right:136px;color:var(--accent-2,#cba6f7);border-color:rgba(203,166,247,.35)}

/* snippets */
[data-demo="snippets"] .sn-card{position:absolute;left:12px;top:12px;width:calc(50% - 18px);border:1px solid var(--border-strong,rgba(255,255,255,.16));border-radius:6px;padding:7px 9px;background:var(--surface,#0f121b)}
[data-demo="snippets"] .sn-name{font-weight:600;color:var(--text,#e6e9f2);display:flex;justify-content:space-between;align-items:center}
[data-demo="snippets"] .sn-tag{font-size:9px;padding:0 5px;border-radius:3px;background:rgba(137,180,250,.15);color:var(--accent,#89b4fa)}
[data-demo="snippets"] .sn-cmd{margin-top:5px;font-size:10.5px;white-space:pre;color:var(--text-2,#b7bdd0)}
[data-demo="snippets"] .sn-var{color:var(--accent-2,#cba6f7);transition:color .3s}
[data-demo="snippets"] .sn-var.filled{color:var(--green,#7ee787)}
[data-demo="snippets"] .sn-run{margin-top:7px;font-size:10px;padding:3px 8px;border-radius:4px;border:1px solid var(--accent,#89b4fa);color:var(--accent,#89b4fa);display:inline-block;transition:background .2s,color .2s}
[data-demo="snippets"] .sn-run.hot{background:var(--accent,#89b4fa);color:#0a0c12}
[data-demo="snippets"] .sn-prompt{position:absolute;left:12px;top:118px;width:calc(50% - 18px);border:1px solid var(--accent-2,#cba6f7);border-radius:6px;padding:6px 9px;background:var(--surface-2,#151927);box-shadow:0 8px 20px rgba(0,0,0,.5);opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s}
[data-demo="snippets"] .sn-prompt.show{opacity:1;transform:none}
[data-demo="snippets"] .sn-prompt .db-dim{font-size:10px}
[data-demo="snippets"] .sn-input{margin-top:3px;border-bottom:1px solid var(--border-strong,rgba(255,255,255,.16));padding-bottom:2px;min-height:16px}
[data-demo="snippets"] .sn-term{left:calc(50% + 6px);top:12px;width:calc(50% - 18px);height:calc(100% - 24px)}
[data-demo="snippets"] .sn-term .db-body{font-size:10.5px}

/* palette */
[data-demo="palette"] .pl-keys{position:absolute;left:12px;top:14px;display:flex;gap:6px;align-items:center}
[data-demo="palette"] .pl-key{padding:2px 8px;border:1px solid var(--border-strong,rgba(255,255,255,.16));border-bottom-width:3px;border-radius:5px;font-size:10.5px;color:var(--text-2,#b7bdd0);background:var(--surface-2,#151927);transition:transform .08s,background .08s,border-color .08s}
[data-demo="palette"] .pl-key.down{transform:translateY(2px);border-bottom-width:1px;background:var(--accent,#89b4fa);color:#0a0c12;border-color:var(--accent,#89b4fa)}
[data-demo="palette"] .pl-box{position:absolute;left:50%;top:42px;width:min(340px,calc(100% - 24px));transform:translateX(-50%) translateY(-6px) scale(.98);opacity:0;border:1px solid var(--border-strong,rgba(255,255,255,.16));border-radius:8px;background:var(--surface,#0f121b);box-shadow:0 16px 40px rgba(0,0,0,.6),0 0 0 1px rgba(0,0,0,.5);transition:opacity .2s,transform .2s;overflow:hidden}
[data-demo="palette"] .pl-box.show{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}
[data-demo="palette"] .pl-in{padding:6px 10px;border-bottom:1px solid var(--border,rgba(255,255,255,.08));display:flex;gap:6px;align-items:center}
[data-demo="palette"] .pl-in .db-cur{background:var(--accent,#89b4fa)}
[data-demo="palette"] .pl-list{padding:3px 0}
[data-demo="palette"] .pl-row{display:flex;justify-content:space-between;padding:3px 10px;font-size:11px;transition:background .15s;height:21px;overflow:hidden}
[data-demo="palette"] .pl-row.sel{background:rgba(137,180,250,.14)}
[data-demo="palette"] .pl-row.gone{display:none}
[data-demo="palette"] .pl-row .m{color:var(--accent,#89b4fa);font-weight:700}
[data-demo="palette"] .pl-row .k{color:var(--muted,#6b7390);font-size:10px}
[data-demo="palette"] .pl-row.sel .k{color:var(--green,#7ee787)}

/* keys */
[data-demo="keys"] .ky-head{position:absolute;left:12px;right:12px;top:10px;display:flex;justify-content:space-between;align-items:center;font-size:10px;color:var(--muted,#6b7390)}
[data-demo="keys"] .ky-btn{padding:2px 8px;border:1px solid var(--accent,#89b4fa);border-radius:4px;color:var(--accent,#89b4fa);font-size:10px;transition:background .2s,color .2s}
[data-demo="keys"] .ky-btn.hot{background:var(--accent,#89b4fa);color:#0a0c12}
[data-demo="keys"] .ky-list{position:absolute;left:12px;right:12px;top:34px}
[data-demo="keys"] .ky-row{display:grid;grid-template-columns:16px minmax(0,124px) minmax(40px,1fr) auto;gap:8px;align-items:center;padding:4px 8px;white-space:nowrap;border:1px solid var(--border,rgba(255,255,255,.08));border-radius:5px;margin-bottom:5px;background:var(--surface,#0f121b);transition:opacity .3s,transform .3s,border-color .3s,max-height .3s}
[data-demo="keys"] .ky-row.new{opacity:0;transform:translateY(-6px)}
[data-demo="keys"] .ky-row.hi{border-color:var(--accent-2,#cba6f7);box-shadow:0 0 12px rgba(203,166,247,.15)}
[data-demo="keys"] .ky-ico{color:var(--amber,#f9e2af)}
[data-demo="keys"] .ky-row>span:nth-child(2){min-width:0;overflow:hidden;text-overflow:ellipsis}
[data-demo="keys"] .ky-fp{color:var(--muted,#6b7390);font-size:10px;white-space:nowrap;overflow:hidden;min-width:0;text-overflow:ellipsis}
[data-demo="keys"] .ky-fp b{font-weight:400;color:var(--text-2,#b7bdd0)}
[data-demo="keys"] .ky-use{font-size:9.5px;color:var(--muted,#6b7390);white-space:nowrap}
[data-demo="keys"] .ky-log{position:absolute;left:12px;right:12px;bottom:8px;font-size:10.5px;white-space:pre;overflow:hidden;min-height:32px}

/* themes */
[data-demo="themes"] .th-win{left:12px;top:12px;right:12px;bottom:12px;transition:background .6s,border-color .6s}
[data-demo="themes"] .th-body{transition:color .6s;font-size:11px;padding:6px 10px}
[data-demo="themes"] .th-body span{transition:color .6s}
[data-demo="themes"] .th-name{position:absolute;right:10px;bottom:8px;font-size:10px;padding:2px 8px;border-radius:999px;border:1px solid;transition:color .6s,border-color .6s,background .6s}
[data-demo="themes"] .th-sw{position:absolute;left:10px;bottom:10px;display:flex;gap:3px}
[data-demo="themes"] .th-sw i{width:9px;height:9px;border-radius:2px;transition:background .6s}
[data-demo="themes"] .th-dots{position:absolute;right:10px;top:7px;display:flex;gap:4px}
[data-demo="themes"] .th-dots i{width:5px;height:5px;border-radius:50%;background:var(--border-strong,rgba(255,255,255,.16));transition:background .3s}
[data-demo="themes"] .th-dots i.on{background:var(--accent,#89b4fa)}

/* import */
[data-demo="import"] .im-files{position:absolute;left:12px;top:12px;width:140px}
[data-demo="import"] .im-file{position:absolute;left:0;padding:3px 8px;border:1px solid var(--border-strong,rgba(255,255,255,.16));border-radius:4px;background:var(--surface-2,#151927);font-size:10.5px;white-space:nowrap;transition:transform .7s cubic-bezier(.4,0,.2,1),opacity .5s;color:var(--text-2,#b7bdd0)}
[data-demo="import"] .im-file .db-dim{font-size:9px;margin-left:4px}
[data-demo="import"] .im-file.fly{transform:translate(160px,var(--dy)) scale(.6);opacity:0}
[data-demo="import"] .im-tree{position:absolute;left:160px;top:12px;right:12px;bottom:8px;border-left:1px solid var(--border,rgba(255,255,255,.08));padding-left:12px;font-size:11px;line-height:1.6;overflow:hidden}
[data-demo="import"] .im-node{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;transform:translateX(-8px);transition:opacity .3s,transform .3s;max-height:0}
[data-demo="import"] .im-node.on{opacity:1;transform:none;max-height:20px}
[data-demo="import"] .im-node.sess{padding-left:14px}
[data-demo="import"] .im-node .db-dim{font-size:10px}
[data-demo="import"] .im-key{color:var(--amber,#f9e2af);font-size:10px;margin-left:6px}
`;

/* ---------- utilities ---------- */
const sleep = (ms, sig) => new Promise((res, rej) => {
  if (sig.aborted) return rej(sig.reason);
  const t = setTimeout(() => { sig.removeEventListener('abort', onAbort); res(); }, ms);
  const onAbort = () => { clearTimeout(t); rej(sig.reason); };
  sig.addEventListener('abort', onAbort, { once: true });
});
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

async function typeInto(node, text, sig, speed = 45) {
  for (const ch of text) {
    node.textContent += ch;
    await sleep(speed + Math.random() * speed * 0.6, sig);
  }
}

/* Runs `loopFn(signal)` repeatedly while `root` is visible; restarts cleanly. */
function runner(root, loopFn, staticFn) {
  if (REDUCED) { staticFn(); return () => {}; }
  let ctrl = null, visible = false, running = false;
  const start = () => {
    if (running || !visible || document.hidden) return;
    running = true;
    ctrl = new AbortController();
    (async () => {
      try { while (!ctrl.signal.aborted) await loopFn(ctrl.signal); }
      catch (e) { if (!ctrl.signal.aborted) console.error(e); }
      finally { running = false; }
    })();
  };
  const stop = () => { if (ctrl) ctrl.abort(new DOMException('demo paused', 'AbortError')); ctrl = null; };
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible ? start() : stop(); }, { threshold: 0.15 });
  io.observe(root);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', onVis);
  return () => { stop(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); };
}

function termWindow(cls, title) {
  const w = el('div', 'db-win ' + cls);
  w.innerHTML = `<div class="db-bar"><i></i><i></i><i></i><span>${esc(title)}</span></div><div class="db-body"></div>`;
  return w;
}

/* ---------- 1. phone ---------- */
function phoneDemo(root) {
  root.innerHTML = '';
  const desk = termWindow('ph-desk', 'ternix — deploy@prod-01');
  const deskBody = desk.querySelector('.db-body');
  const phone = el('div', 'ph-phone', '<div class="ph-notch"></div><div class="ph-screen"></div>');
  const screen = phone.querySelector('.ph-screen');
  const qr = el('div', 'ph-qr');
  // deterministic 21×21 pseudo-QR with finder squares
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const inFinder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    let black;
    if (inFinder) {
      const fx = x < 7 ? x : x - 14, fy = y < 7 ? y : y - 14;
      black = fx === 0 || fy === 0 || fx === 6 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4);
    } else black = rnd() < 0.45;
    qr.appendChild(el('b', black ? '' : 'w'));
  }
  const link = el('div', 'ph-link');
  const chip = el('span', 'db-chip ph-chip', 'E2E · XSalsa20-Poly1305');
  const mirror = el('span', 'db-chip ph-mirror', 'mirrored pane');
  root.append(desk, phone, link, qr, chip, mirror);

  const promptHtml = '<span class="db-ok">deploy@prod-01</span><span class="db-dim">:</span><span class="db-acc">~</span><span class="db-dim">$</span> ';
  const both = (fn) => { fn(deskBody); fn(screen); };
  const addLine = (target, html) => { const l = el('div', 'db-line', html); target.appendChild(l); const max = target === deskBody ? 7 : 11; while (target.children.length > max) target.firstChild.remove(); return l; };

  const lines = [
    ['ls -la /var/log/app', [
      ['db-dim', 'total 48'],
      ['', 'drwxr-xr-x  app  app   4096 error.log'],
      ['', '-rw-r--r--  app  app  18712 access.log'],
      ['', '-rw-r--r--  app  app   2311 deploy.log'],
    ]],
    ['tail -n2 deploy.log', [
      ['db-ok', '[ok] migrated 14 tables'],
      ['db-ok', '[ok] restarted api · 312 ms'],
    ]],
    ['uptime', [['', ' 09:41:07 up 41 days,  load: 0.21 0.18 0.11']]],
  ];

  const reset = () => { deskBody.innerHTML = ''; screen.innerHTML = ''; };

  async function loop(sig) {
    reset();
    qr.style.opacity = '1'; link.style.opacity = '0'; chip.style.opacity = '0'; mirror.style.opacity = '0';
    addLine(deskBody, '<span class="db-acc2">▣ phone access</span> <span class="db-dim">· scan to link</span>');
    addLine(deskBody, '<span class="db-dim">key travels in the URL fragment — never over the network</span>');
    await sleep(1400, sig);
    qr.style.opacity = '0';
    link.style.opacity = '1';
    addLine(deskBody, '<span class="db-ok">✓ phone linked</span> <span class="db-dim">· Pixel 9 · 192.168.1.42</span>');
    screen.innerHTML = '<div class="db-line db-ok">✓ linked</div>';
    chip.style.opacity = '1';
    await sleep(900, sig);
    reset(); mirror.style.opacity = '1';
    both((t) => addLine(t, '<span class="db-dim">— scrollback replayed —</span>'));
    for (const [cmd, out] of lines) {
      const p = [];
      both((t) => { const l = addLine(t, promptHtml); const s = el('span'); l.appendChild(s); l.appendChild(el('span', 'db-cur')); p.push(s); });
      for (const ch of cmd) { p.forEach((s) => (s.textContent += ch)); await sleep(60 + Math.random() * 50, sig); }
      await sleep(250, sig);
      both((t) => t.querySelectorAll('.db-cur').forEach((c) => c.remove()));
      for (const [cls, txt] of out) { both((t) => addLine(t, `<span class="${cls}">${esc(txt)}</span>`)); await sleep(90, sig); }
      await sleep(700, sig);
    }
    both((t) => { const l = addLine(t, promptHtml); l.appendChild(el('span', 'db-cur')); });
    await sleep(2200, sig);
  }
  const stat = () => {
    qr.style.opacity = '0'; link.style.opacity = '1';
    both((t) => addLine(t, '<span class="db-dim">— scrollback replayed —</span>'));
    for (const [cmd, out] of lines.slice(0, 2)) {
      both((t) => addLine(t, promptHtml + esc(cmd)));
      out.forEach(([cls, txt]) => both((t) => addLine(t, `<span class="${cls}">${esc(txt)}</span>`)));
    }
  };
  return runner(root, loop, stat);
}

/* ---------- 2. snippets ---------- */
function snippetsDemo(root) {
  root.innerHTML = '';
  const card = el('div', 'sn-card');
  card.innerHTML = `<div class="sn-name">deploy <span class="sn-tag">global</span></div>
<div class="sn-cmd">cd /srv/app
git fetch --tags
git checkout <span class="sn-var" data-v="TAG">\${TAG}</span>
./deploy.sh --env <span class="sn-var" data-v="ENV">\${ENV}</span></div>
<span class="sn-run">▶ Run</span>`;
  const prompt = el('div', 'sn-prompt', '<div class="db-dim">value for <b class="db-acc2">${ENV}</b></div><div class="sn-input"><span class="v"></span><span class="db-cur"></span></div>');
  const term = termWindow('sn-term', 'staging-02');
  const body = term.querySelector('.db-body');
  root.append(card, prompt, term);
  const run = card.querySelector('.sn-run');
  const vars = { ENV: card.querySelector('[data-v="ENV"]'), TAG: card.querySelector('[data-v="TAG"]') };
  const P = '<span class="db-ok">app@staging-02</span><span class="db-dim">:~$</span> ';
  const line = (html) => { const l = el('div', 'db-line', html); body.appendChild(l); if (body.children.length > 9) body.firstChild.remove(); return l; };
  const script = [
    ['cd /srv/app', []],
    ['git fetch --tags', ['<span class="db-dim">From github.com:acme/app</span>', '<span class="db-dim"> * [new tag]  v1.3.0 -> v1.3.0</span>']],
    ['git checkout v1.3.0', ['<span class="db-dim">HEAD is now at 8b2c099 release v1.3.0</span>']],
    ['./deploy.sh --env prod', ['<span class="db-amb">» building…</span>', '<span class="db-ok">✓ deployed v1.3.0 → prod</span>']],
  ];
  const resetVars = () => Object.values(vars).forEach((v) => { v.textContent = '${' + v.dataset.v + '}'; v.classList.remove('filled'); });

  async function ask(name, value, sig) {
    prompt.querySelector('b').textContent = '${' + name + '}';
    const v = prompt.querySelector('.v'); v.textContent = '';
    prompt.classList.add('show');
    await sleep(400, sig);
    await typeInto(v, value, sig, 70);
    await sleep(350, sig);
    prompt.classList.remove('show');
    vars[name].textContent = value; vars[name].classList.add('filled');
    await sleep(350, sig);
  }

  async function loop(sig) {
    body.innerHTML = ''; resetVars(); run.classList.remove('hot');
    line(P + '<span class="db-cur"></span>');
    await sleep(900, sig);
    run.classList.add('hot'); await sleep(250, sig); run.classList.remove('hot');
    await ask('TAG', 'v1.3.0', sig);
    await ask('ENV', 'prod', sig);
    line('<span class="db-dim">· each line waits for the prompt to return</span>');
    for (const [cmd, out] of script) {
      body.querySelector('.db-cur')?.remove();
      const l = line(P); const s = el('span'); l.appendChild(s);
      await typeInto(s, cmd, sig, 18);
      await sleep(200, sig);
      for (const o of out) { await sleep(260, sig); line(o); }
      await sleep(320, sig);
      line(P + '<span class="db-cur"></span>');
    }
    await sleep(2600, sig);
  }
  const stat = () => {
    vars.TAG.textContent = 'v1.3.0'; vars.ENV.textContent = 'prod'; Object.values(vars).forEach((v) => v.classList.add('filled'));
    script.forEach(([c, o]) => { line(P + esc(c)); o.forEach(line); });
  };
  return runner(root, loop, stat);
}

/* ---------- 3. palette ---------- */
function paletteDemo(root) {
  root.innerHTML = '';
  const keys = el('div', 'pl-keys', '<span class="pl-key" data-k="ctrl">Ctrl</span><span class="db-dim">+</span><span class="pl-key" data-k="p">P</span><span class="db-dim" style="margin-left:8px">command palette</span>');
  const box = el('div', 'pl-box');
  const items = [
    ['prod-01', 'ssh · deploy@10.0.1.11'], ['prod-02', 'ssh · deploy@10.0.1.12'], ['prod-db', 'ssh · postgres via bastion'],
    ['staging-02', 'ssh · app@staging'], ['router-lab', 'serial · /dev/ttyUSB0 115200'], ['New SSH session', 'action'],
    ['Open SFTP panel', 'action'], ['Toggle broadcast', 'action'],
  ];
  box.innerHTML = `<div class="pl-in"><span class="db-dim">›</span><span class="q"></span><span class="db-cur"></span></div><div class="pl-list">${items.map(([n, k]) => `<div class="pl-row" data-n="${esc(n)}"><span class="n">${esc(n)}</span><span class="k">${esc(k)}</span></div>`).join('')}</div>`;
  root.append(keys, box);
  const q = box.querySelector('.q');
  const rows = [...box.querySelectorAll('.pl-row')];
  const kctrl = keys.querySelector('[data-k=ctrl]'), kp = keys.querySelector('[data-k=p]');

  function filter(query) {
    let first = true;
    for (const r of rows) {
      const name = r.dataset.n, lower = name.toLowerCase();
      let i = 0, html = '';
      for (const ch of name) {
        if (i < query.length && ch.toLowerCase() === query[i]) { html += `<span class="m">${esc(ch)}</span>`; i++; }
        else html += esc(ch);
      }
      const match = i === query.length;
      r.classList.toggle('gone', !match);
      r.querySelector('.n').innerHTML = html;
      r.classList.toggle('sel', match && first);
      if (match) first = false;
      void lower;
    }
  }

  async function loop(sig) {
    box.classList.remove('show'); q.textContent = ''; filter('');
    await sleep(700, sig);
    kctrl.classList.add('down'); await sleep(160, sig); kp.classList.add('down'); await sleep(180, sig);
    box.classList.add('show');
    kctrl.classList.remove('down'); kp.classList.remove('down');
    await sleep(700, sig);
    for (const ch of 'prod') { q.textContent += ch; filter(q.textContent); await sleep(220, sig); }
    await sleep(700, sig);
    const sel = rows.find((r) => r.classList.contains('sel'));
    if (sel) { sel.querySelector('.k').textContent = '↵ connecting…'; }
    await sleep(600, sig);
    if (sel) sel.querySelector('.k').textContent = '✓ connected';
    await sleep(900, sig);
    box.classList.remove('show');
    if (sel) sel.querySelector('.k').textContent = 'ssh · deploy@10.0.1.11';
    await sleep(800, sig);
  }
  const stat = () => { box.classList.add('show'); q.textContent = 'prod'; filter('prod'); };
  return runner(root, loop, stat);
}

/* ---------- 4. keys ---------- */
function keysDemo(root) {
  root.innerHTML = '';
  const head = el('div', 'ky-head', '<span>SSH KEY VAULT <span class="db-dim">· AES-256-GCM at rest</span></span><span class="ky-btn">+ Generate</span>');
  const list = el('div', 'ky-list');
  const log = el('div', 'ky-log');
  root.append(head, list, log);
  const btn = head.querySelector('.ky-btn');
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let seed = 42;
  const fp = (n = 43) => { let s = ''; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; s += B64[seed % 64]; } return s; };
  const row = (name, type, f, use) => el('div', 'ky-row', `<span class="ky-ico">⚿</span><span>${esc(name)} <span class="db-dim">${type}</span></span><span class="ky-fp">SHA256:<b>${esc(f)}</b></span><span class="ky-use">${esc(use)}</span>`);
  const base = () => { list.innerHTML = ''; list.append(row('id_ed25519', 'ed25519', fp(), '4 sessions'), row('legacy-rsa', 'rsa 4096', fp(), '1 session')); };

  async function loop(sig) {
    base(); log.textContent = ''; btn.classList.remove('hot');
    await sleep(1200, sig);
    btn.classList.add('hot'); await sleep(220, sig); btn.classList.remove('hot');
    const r = row('deploy-2026', 'ed25519', '', '—'); r.classList.add('new');
    list.appendChild(r); r.offsetHeight; r.classList.remove('new');
    const b = r.querySelector('b'); const full = fp();
    log.innerHTML = '<span class="db-dim">$ generating ed25519 · passphrase aes256-cbc</span>';
    for (const ch of full) { b.textContent += ch; await sleep(14, sig); }
    await sleep(500, sig);
    r.classList.add('hi');
    log.innerHTML = '<span class="db-acc">→ deploy to prod-01</span> <span class="db-dim">(ssh-copy-id, without leaving the app)</span>';
    await sleep(700, sig);
    log.innerHTML += '\n<span class="db-dim">  appending to ~/.ssh/authorized_keys …</span>';
    await sleep(900, sig);
    log.innerHTML = '<span class="db-ok">✓ public key deployed to deploy@prod-01</span>\n<span class="db-dim">  private key never left the vault</span>';
    r.querySelector('.ky-use').textContent = '1 session';
    await sleep(2400, sig);
    r.classList.remove('hi');
    await sleep(400, sig);
  }
  const stat = () => { base(); const r = row('deploy-2026', 'ed25519', fp(), '1 session'); r.classList.add('hi'); list.appendChild(r); log.innerHTML = '<span class="db-ok">✓ public key deployed to deploy@prod-01</span>'; };
  return runner(root, loop, stat);
}

/* ---------- 5. themes ---------- */
const THEMES = [
  ['Default Dark', '#0d1117', '#e6edf3', '#58a6ff', '#3fb950'], ['Default Light', '#ffffff', '#1f2328', '#0969da', '#116329'],
  ['Dracula', '#282a36', '#f8f8f2', '#bd93f9', '#50fa7b'], ['Nord', '#2e3440', '#d8dee9', '#88c0d0', '#a3be8c'],
  ['Solarized Dark', '#002b36', '#839496', '#268bd2', '#859900'], ['Solarized Light', '#fdf6e3', '#657b83', '#268bd2', '#859900'],
  ['Tokyo Night', '#1a1b26', '#c0caf5', '#7aa2f7', '#9ece6a'], ['Gruvbox Dark', '#282828', '#ebdbb2', '#fabd2f', '#98971a'],
  ['Monokai', '#272822', '#f8f8f2', '#a6e22e', '#a6e22e'], ['One Dark Pro', '#282c34', '#abb2bf', '#61afef', '#98c379'],
  ['Catppuccin Mocha', '#1e1e2e', '#cdd6f4', '#89b4fa', '#a6e3a1'], ['Catppuccin Latte', '#eff1f5', '#4c4f69', '#1e66f5', '#40a02b'],
];
function themesDemo(root) {
  root.innerHTML = '';
  const win = termWindow('th-win', 'theme preview');
  win.querySelector('.db-body').className = 'db-body th-body';
  const body = win.querySelector('.th-body');
  body.innerHTML = `<div class="db-line"><span class="g">user@host</span><span class="d">:</span><span class="a">~/ternix</span><span class="d">$</span> npm run build</div>
<div class="db-line"><span class="a">vite</span> <span class="d">v5.4.0</span> building for production…</div>
<div class="db-line"><span class="g">✓</span> 184 modules transformed.</div>
<div class="db-line"><span class="d">dist/index.html</span>   <span class="a">0.61 kB</span></div>
<div class="db-line"><span class="d">dist/assets/app.js</span> <span class="a">142.3 kB</span></div>
<div class="db-line"><span class="g">✓ built in 1.32s</span></div>
<div class="db-line"><span class="g">user@host</span><span class="d">:</span><span class="a">~/ternix</span><span class="d">$</span> <span class="db-cur"></span></div>`;
  const name = el('div', 'th-name');
  const sw = el('div', 'th-sw', '<i></i><i></i><i></i><i></i>');
  const dots = el('div', 'th-dots', THEMES.map(() => '<i></i>').join(''));
  win.append(name, sw, dots);
  root.appendChild(win);
  const dotEls = dots.querySelectorAll('i'), swEls = sw.querySelectorAll('i');
  function apply(i) {
    const [n, bg, fg, ac, gr] = THEMES[i];
    const light = parseInt(bg.slice(1, 3), 16) > 128;
    win.style.background = bg; win.style.borderColor = light ? 'rgba(0,0,0,.15)' : 'rgba(255,255,255,.14)';
    body.style.color = fg;
    body.querySelectorAll('.g').forEach((e) => (e.style.color = gr));
    body.querySelectorAll('.a').forEach((e) => (e.style.color = ac));
    body.querySelectorAll('.d').forEach((e) => (e.style.color = fg + '99'));
    body.querySelector('.db-cur').style.background = ac;
    name.textContent = n; name.style.color = ac; name.style.borderColor = ac + '66'; name.style.background = bg;
    [bg, fg, ac, gr].forEach((c, k) => (swEls[k].style.background = c));
    swEls[0].style.outline = `1px solid ${fg}44`;
    dotEls.forEach((d, k) => d.classList.toggle('on', k === i));
  }
  let i = 0; apply(0);
  async function loop(sig) { await sleep(2200, sig); i = (i + 1) % THEMES.length; apply(i); }
  return runner(root, loop, () => apply(10));
}

/* ---------- 6. import ---------- */
function importDemo(root) {
  root.innerHTML = '';
  const files = [['~/.ssh/config', 'openssh'], ['putty.reg', 'putty'], ['WinSCP.ini', 'winscp'], ['sessions.mxtsessions', 'mobaxterm'], ['tabby.yaml', 'tabby'], ['hosts.csv', 'csv']];
  const wrap = el('div', 'im-files');
  const chips = files.map(([f, k], i) => { const c = el('div', 'im-file', `${esc(f)}<span class="db-dim">${k}</span>`); c.style.top = i * 30 + 'px'; wrap.appendChild(c); return c; });
  const tree = el('div', 'im-tree');
  const nodes = [
    ['prod/', 'group', null], ['prod-01', 'ssh · deploy', 'key'], ['prod-db', 'ssh · via bastion', 'key'],
    ['staging/', 'group', null], ['staging-02', 'ssh · app', 'key'], ['win-build', 'rdp · builder', null],
    ['lab/', 'group', null], ['router-lab', 'serial · 115200', null], ['pi-cluster', 'ssh · pi', 'key'],
  ];
  const nodeEls = nodes.map(([n, k]) => {
    const isG = k === 'group';
    const e = el('div', 'im-node' + (isG ? '' : ' sess'), isG ? `<span class="db-acc">▸ ${esc(n)}</span>` : `${esc(n)} <span class="db-dim">${esc(k)}</span>`);
    tree.appendChild(e); return e;
  });
  const chip = el('span', 'db-chip', 'IMPORT · 7 formats');
  root.append(wrap, tree, chip);
  const reset = () => { chips.forEach((c) => c.classList.remove('fly')); nodeEls.forEach((n) => { n.classList.remove('on'); n.querySelector('.im-key')?.remove(); }); };
  const order = [[0, 1, 2], [3, 4], [5], [6, 7], [8], []];
  async function loop(sig) {
    reset(); await sleep(900, sig);
    for (let i = 0; i < chips.length; i++) {
      const c = chips[i];
      const target = nodeEls[order[i][0] ?? 8];
      c.style.setProperty('--dy', (target.offsetTop - c.offsetTop - 2) + 'px');
      c.classList.add('fly');
      await sleep(450, sig);
      for (const n of order[i]) {
        nodeEls[n].classList.add('on');
        await sleep(170, sig);
        if (nodes[n][2]) { nodeEls[n].appendChild(el('span', 'im-key', '⚿ key matched')); }
      }
      await sleep(250, sig);
    }
    chip.textContent = '✓ 6 sessions · 4 keys auto-linked';
    await sleep(2600, sig);
    chip.textContent = 'IMPORT · 7 formats';
  }
  const stat = () => { chips.forEach((c) => c.classList.add('fly')); nodeEls.forEach((n, i) => { n.classList.add('on'); if (nodes[i][2]) n.appendChild(el('span', 'im-key', '⚿ key matched')); }); };
  return runner(root, loop, stat);
}

/* ---------- entry ---------- */
const DEMOS = { phone: phoneDemo, snippets: snippetsDemo, palette: paletteDemo, keys: keysDemo, themes: themesDemo, import: importDemo };

export function initDemosB() {
  const style = document.createElement('style');
  style.dataset.demosB = '';
  style.textContent = STYLE;
  document.head.appendChild(style);
  const stops = [];
  for (const [name, fn] of Object.entries(DEMOS)) {
    document.querySelectorAll(`[data-demo="${name}"]`).forEach((root) => {
      try { stops.push(fn(root)); } catch (e) { console.error(`demo ${name}:`, e); }
    });
  }
  return { destroy() { stops.forEach((s) => s()); style.remove(); } };
}
