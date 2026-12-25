// 1. project filter   2. before/after slider   3. the "page builds itself" animation
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];

/* ---------- 1. project filter ---------- */
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
  $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn));
  $$('.cards article').forEach(a => a.classList.toggle('dim', btn.dataset.filter !== 'all' && a.dataset.kind !== btn.dataset.filter));
}));

/* ---------- 2. before/after slider ---------- */
const range = $('.panes input'), compare = $('.compare');
range.addEventListener('input', () => compare.style.setProperty('--x', range.value + '%'));

/* ---------- 3. build animation ---------- */
const AGENTS = 24;                 // cursors on screen
const STEP = 0.09;                 // seconds between two pieces starting
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const now = () => performance.now() / 1000;

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) startBuild();

function startBuild() {
  const canvas = Object.assign(document.createElement('canvas'), { id: 'build' });
  const pill = Object.assign(document.createElement('div'), { id: 'pill' });
  canvas.setAttribute('aria-hidden', 'true');
  pill.innerHTML = '<span></span><i><b></b></i><button type="button">Skip</button>';
  document.body.append(canvas, pill);
  const g = canvas.getContext('2d'), button = $('button', pill), word = $('.word');
  $$('span', word).forEach((s, i) => s.style.transitionDelay = [4, 3, 5, 2, 6, 1, 7, 0, 8][i] * 0.1 + 's');

  const visible = el => el.offsetParent !== null || el.getClientRects().length > 0;
  const pieces = $$('[data-b]').map(el => ({ el, kind: el.dataset.b, group: el.closest('[data-group]'), state: 'wait' }));
  let agents = [], running = false, lastWork = 0, W, H;

  const resize = () => {
    const d = devicePixelRatio || 1;
    W = innerWidth; H = innerHeight;
    canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  };

  // Split text into letters for typing; the original HTML comes back when the piece is finished.
  function splitText(p) {
    p.html = p.el.innerHTML; p.chars = [];
    const walker = document.createTreeWalker(p.el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const out = document.createDocumentFragment();
      node.data.split(/(\s+)/).forEach(part => {
        if (!part.trim()) return out.append(part);
        const w = document.createElement('span'); w.className = 'wd';
        [...part].forEach(c => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; w.append(s); p.chars.push(s); });
        out.append(w);
      });
      node.replaceWith(out);
    });
  }

  function begin(p, at) {
    p.state = 'run'; p.at = at; p.shown = 0;
    p.hold = p.kind === 'p' ? 0.9 : 0.5;                                    // box and grey block
    p.fill = p.kind === 't' ? clamp(p.el.textContent.length * 0.014, 0.2, 1.3) : 0.4; // content
    if (p.kind === 't') splitText(p);
    // the agent that is free first takes the piece
    const a = agents.reduce((x, y) => (y.free < x.free ? y : x));
    a.job = p; a.free = at + p.hold + p.fill;
  }

  function finish(p) {
    if (p.state === 'done') return;
    if (p.html !== undefined && p.state === 'run' && p.kind === 't') p.el.innerHTML = p.html;
    p.state = 'done'; p.end = now();
    p.el.classList.remove('wait'); p.el.style.opacity = '';
    if (p.kind === 'p') p.el.classList.add('lit');
  }

  function buildGroup(group, delay = 0) {
    const t = now() + delay;
    pieces.filter(p => p.group === group && p.state === 'wait').forEach((p, i) => {
      if (visible(p.el)) begin(p, t + i * STEP); else finish(p);
    });
    if (group.id === 'home') setTimeout(() => word.classList.add('up'), (delay + 1) * 1000);
    wake();
  }

  function finishAll() { pieces.forEach(finish); word.classList.add('up'); wake(); }

  function arrow(x, y, alpha) {
    g.save(); g.translate(x, y); g.globalAlpha = alpha; g.beginPath();
    [[0, 0], [0, 17], [4.4, 13], [7.4, 19.6], [10.4, 18.2], [7.5, 11.8], [13, 11.4]].forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q));
    g.closePath(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 4; g.fillStyle = '#fff'; g.fill(); g.restore();
  }

  function drawPiece(p, t) {
    const u = t - p.at, end = p.hold + p.fill;
    if (u < 0) return;
    const b = p.el.getBoundingClientRect();
    if (p.state === 'run') {
      p.el.classList.remove('wait');
      if (p.kind === 't') {
        const n = Math.floor(p.chars.length * clamp((u - p.hold) / p.fill));
        for (; p.shown < n; p.shown++) p.chars[p.shown].classList.add('on');
      } else p.el.style.opacity = ease((u - p.hold) / p.fill);
      if (u >= end) finish(p);
    }
    const q = ease(u / 0.28), alpha = p.state === 'done' ? 1 - ease((t - p.end) / 0.3) : 1;
    const x = b.left - 3, y = b.top - 2, w = (b.width + 6) * q, h = (b.height + 4) * q;
    g.globalAlpha = alpha;
    if (p.kind !== 'p' && u < p.hold) { g.fillStyle = `rgba(142,152,170,${0.42 * ease((u - 0.12) / 0.2)})`; g.fillRect(x, y, w, h); }
    g.strokeStyle = '#4b9bff'; g.lineWidth = 1.6; g.strokeRect(x, y, w, h);
    g.fillStyle = '#fff'; [[0, 0], [w, 0], [0, h], [w, h]].forEach(([i, j]) => g.fillRect(x + i - 2.6, y + j - 2.6, 5.2, 5.2));
    if (u > 0.2 && u < p.hold + 0.35) {
      const s = `${Math.round(b.width)} × ${Math.round(b.height)}`;
      g.font = '700 11px "Avenir Next", sans-serif';
      const tw = g.measureText(s).width + 12;
      g.fillStyle = '#19c3e6'; g.fillRect(x + w / 2 - tw / 2, y + h + 4, tw, 16);
      g.fillStyle = '#04222b'; g.fillText(s, x + w / 2 - tw / 2 + 6, y + h + 16);
    }
    let tip = [x + w, y + h];
    if (p.state === 'run' && p.kind === 't' && p.shown) {
      const c = p.chars[p.shown - 1].getBoundingClientRect();
      g.fillStyle = '#fff'; g.fillRect(c.right + 2, c.top, 2, c.height); tip = [c.right + 4, c.top + 14];
    }
    p.tip = tip; g.globalAlpha = 1;
  }

  function moveAgents(t, dt, busy) {
    agents.forEach((a, i) => {
      if (a.job && (a.job.state === 'done' || t < a.job.at - 0.3)) { if (a.job.state === 'done') a.job = null; }
      let target;
      if (t < a.intro) { const k = i * 2.4 + t * 2.1, r = 54 + (i * 37 % 62); target = [W / 2 + Math.cos(k) * r, H * 0.48 + Math.sin(k) * r * 0.85]; }
      else if (a.job && a.job.tip) target = a.job.tip;
      else {
        if (!a.idle || t > a.idle[2]) a.idle = [clamp(a.x + (Math.random() - 0.5) * 520, 40, W - 40), clamp(a.y + (Math.random() - 0.5) * 340, 80, H - 80), t + 0.6 + Math.random() * 0.6];
        target = a.idle;
      }
      const k = 1 - Math.exp(-dt * (a.job ? 14 : 5));
      a.x += (target[0] - a.x) * k; a.y += (target[1] - a.y) * k;
      const alpha = busy ? 1 : 1 - ease((t - lastWork - 0.6) / 0.8);
      if (alpha > 0) arrow(a.x, a.y, alpha * (i % 5 === 4 ? 0.55 : 1));
    });
  }

  function updatePill(busy) {
    const done = pieces.filter(p => p.state === 'done').length, all = done === pieces.length;
    const text = busy ? `Building   ${done} / ${pieces.length} layers` : all ? `Assembled · ${pieces.length} layers` : `${done} / ${pieces.length} layers · keep scrolling`;
    const label = all ? 'Replay' : 'Skip';
    if ($('span', pill).textContent !== text) $('span', pill).textContent = text;
    if (button.textContent !== label) button.textContent = label;
    $('b', pill).style.width = done / pieces.length * 100 + '%';
  }

  let last = 0;
  function frame() {
    const t = now(), dt = Math.min(0.05, t - last); last = t;
    g.clearRect(0, 0, W, H);
    pieces.forEach(p => { if (p.state === 'run' || (p.state === 'done' && p.at && t < p.end + 0.3)) drawPiece(p, t); });
    const busy = pieces.some(p => p.state === 'run');
    if (busy) lastWork = t;
    moveAgents(t, dt, busy); updatePill(busy);
    if (busy || t < lastWork + 1.6) requestAnimationFrame(frame);
    else { running = false; g.clearRect(0, 0, W, H); }         // nothing to draw: stop using the CPU
  }
  function wake() { if (!running) { running = true; last = lastWork = now(); requestAnimationFrame(frame); } }

  let watcher;
  function reset() {
    pieces.forEach(p => { finish(p); p.state = 'wait'; p.at = 0; p.el.classList.add('wait'); p.el.classList.remove('lit'); });
    word.classList.remove('up');
    agents = Array.from({ length: AGENTS }, (_, i) => ({ x: W / 2 + Math.cos(i * 2.4) * 520, y: H / 2 + Math.sin(i * 2.4) * 420, free: 0, intro: now() + 1.2 }));
    watcher?.disconnect();
    watcher = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      watcher.unobserve(e.target);
      buildGroup(e.target, ['home'].includes(e.target.id) || e.target.matches('.nav') ? 1.2 : 0.1);
    }), { rootMargin: '0px 0px -22% 0px' });
    $$('[data-group]').forEach(s => watcher.observe(s));
    wake();
  }

  button.addEventListener('click', () => {
    if (button.textContent === 'Skip') return finishAll();
    scrollTo({ top: 0, behavior: 'instant' }); reset();
  });
  // keyboard users never land on something that is still invisible
  document.addEventListener('focusin', e => { const p = pieces.find(p => p.el.contains(e.target) || p.el === e.target); if (p && p.state === 'wait') finish(p); });
  addEventListener('resize', () => { resize(); wake(); });
  resize(); document.fonts.ready.then(reset);
}
