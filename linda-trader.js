/* ════════════════════════════════════════════════════════════
   LINDA G. TRADER — motion engine + deck controller
   ════════════════════════════════════════════════════════════ */

/* ───────────────────────────────────────────
   CANDLESTICK CHART (animated, cinematic)
   ─────────────────────────────────────────── */
class CandleChart {
  constructor(canvas, opts = {}) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.n = opts.n || 30;
    this.bias = opts.bias ?? 1.0;          // upward drift strength
    this.heightFactor = opts.heightFactor ?? 0.62; // portion of canvas used by chart band
    this.seed = opts.seed ?? 7;
    this.series = this._gen();
    this.reveal = 0;                       // 0..1 entrance progress
    this.t = 0;                            // continuous time
    this._running = false;
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _rand() { // deterministic-ish prng
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }

  _gen() {
    const out = [];
    let price = 100;
    for (let i = 0; i < this.n; i++) {
      const drift = (this._rand() - 0.42) * 6 * this.bias;
      const open = price;
      let close = open + drift + (this._rand() - 0.5) * 4;
      const high = Math.max(open, close) + this._rand() * 3.2;
      const low = Math.min(open, close) - this._rand() * 3.2;
      out.push({ open, close, high, low, up: close >= open });
      price = close;
    }
    // normalize to 0..1
    const hs = out.map(d => d.high), ls = out.map(d => d.low);
    const max = Math.max(...hs), min = Math.min(...ls), range = max - min || 1;
    out.forEach(d => {
      d.o = (d.open - min) / range; d.cl = (d.close - min) / range;
      d.h = (d.high - min) / range; d.l = (d.low - min) / range;
    });
    return out;
  }

  _resize() {
    const r = this.c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(r.width, 100);
    this.h = Math.max(r.height, 100);
    this.c.width = this.w * dpr;
    this.c.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  play() { this.reveal = 0; if (!this._running) { this._running = true; this._loop(); } }

  _loop() {
    this.t += 0.016;
    if (this.reveal < 1) this.reveal = Math.min(1, this.reveal + 0.018);
    this._draw();
    requestAnimationFrame(() => this._loop());
  }

  _draw() {
    const ctx = this.ctx, W = this.w, H = this.h, N = this.n;
    ctx.clearRect(0, 0, W, H);
    const band = H * this.heightFactor;
    const top = H - band - H * 0.06;        // chart band sits toward bottom
    const slot = W / N;
    const cw = slot * 0.52;
    const y = v => top + (1 - v) * band;    // map normalized price→y

    const shown = this.reveal * N;

    // ── glowing trend line (EMA-ish through closes) ──
    ctx.save();
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < N; i++) {
      if (i > shown) break;
      const x = i * slot + slot / 2;
      const py = y(this.series[i].cl);
      if (!started) { ctx.moveTo(x, py); started = true; }
      else ctx.lineTo(x, py);
    }
    ctx.strokeStyle = 'rgba(201,169,110,0.55)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(201,169,110,0.7)';
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();

    // ── candles ──
    for (let i = 0; i < N; i++) {
      const appear = shown - i;
      if (appear <= 0) continue;
      const grow = Math.min(1, appear);      // per-candle grow-in
      const d = this.series[i];
      const x = i * slot + slot / 2;
      const isLast = i === N - 1;

      // live flicker on the leading candle
      let clv = d.cl;
      if (isLast && this.reveal >= 1) clv = d.cl + Math.sin(this.t * 3) * 0.012;

      const yo = y(d.o), yc = y(clv), yh = y(d.h), yl = y(d.l);
      const bodyTop = Math.min(yo, yc), bodyBot = Math.max(yo, yc);
      // grow from body center
      const cy = (bodyTop + bodyBot) / 2;
      const col = d.up ? '#C9A96E' : '#6E5536';
      const wickCol = d.up ? 'rgba(201,169,110,0.6)' : 'rgba(110,85,54,0.7)';

      ctx.save();
      ctx.globalAlpha = grow;
      // wick
      ctx.strokeStyle = wickCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, cy + (yh - cy) * grow);
      ctx.lineTo(x, cy + (yl - cy) * grow);
      ctx.stroke();
      // body
      const bh = Math.max(2, (bodyBot - bodyTop)) * grow;
      ctx.fillStyle = col;
      if (d.up) {
        ctx.shadowColor = 'rgba(201,169,110,0.45)';
        ctx.shadowBlur = isLast ? 22 : 8;
      }
      ctx.fillRect(x - cw / 2, cy - bh / 2, cw, bh);
      ctx.restore();
    }
  }
}

/* ───────────────────────────────────────────
   COUNT-UP
   ─────────────────────────────────────────── */
function countUp(el) {
  const to = parseFloat(el.dataset.count);
  const pre = el.dataset.prefix || '';
  const suf = el.dataset.suffix || '';
  // robust fallback: show final value immediately so it's never blank
  el.textContent = pre + to + suf;
  const dur = 1100;
  const start = performance.now();
  function step(now) {
    const p = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    const val = Math.round(to * e);
    el.textContent = pre + val + suf;
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* ───────────────────────────────────────────
   DECK CONTROLLER
   ─────────────────────────────────────────── */
(function () {
  const slides = Array.from(document.querySelectorAll('.slide'));
  const TOTAL = slides.length;
  const stage = document.querySelector('.deck');
  let current = parseInt(localStorage.getItem('lt_slide') || '0', 10);
  if (isNaN(current) || current < 0 || current >= TOTAL) current = 0;

  // build dots
  const dotsEl = document.getElementById('dots');
  for (let i = 0; i < TOTAL; i++) {
    const d = document.createElement('div');
    d.className = 'nav-dot';
    d.onclick = () => goTo(i);
    dotsEl.appendChild(d);
  }

  // candle charts
  const charts = {};
  document.querySelectorAll('canvas[data-candle]').forEach(cv => {
    charts[cv.closest('.slide').id] = new CandleChart(cv, {
      n: parseInt(cv.dataset.n || '30', 10),
      bias: parseFloat(cv.dataset.bias || '1'),
      seed: parseInt(cv.dataset.seed || '7', 10),
      heightFactor: parseFloat(cv.dataset.hf || '0.62'),
    });
  });

  function activate(n) {
    const s = slides[n];
    // count-ups
    s.querySelectorAll('[data-count]').forEach(el => { countUp(el); });
    // candle chart
    if (charts[s.id]) charts[s.id].play();
  }

  function render(prev, next) {
    if (prev != null && prev !== next) {
      slides[prev].classList.remove('active');
      slides[prev].classList.add('exit');
      setTimeout(() => slides[prev].classList.remove('exit'), 900);
    }
    slides[next].classList.add('active');
    // force reflow so reveal animations restart
    void slides[next].offsetWidth;
    activate(next);

    document.querySelectorAll('.nav-dot').forEach((d, i) => d.classList.toggle('active', i === next));
    document.getElementById('count').textContent = String(next + 1).padStart(2, '0') + ' / ' + String(TOTAL).padStart(2, '0');
    document.getElementById('prevBtn').disabled = next === 0;
    document.getElementById('nextBtn').disabled = next === TOTAL - 1;
    localStorage.setItem('lt_slide', String(next));
  }

  function goTo(n) {
    if (n < 0 || n >= TOTAL || n === current) return;
    const prev = current;
    current = n;
    render(prev, current);
  }
  function go(dir) { goTo(current + dir); }
  window.go = go; window.goTo = goTo;

  // initial — clear any markup-active state, then show current
  slides.forEach(s => s.classList.remove('active', 'exit'));
  render(null, current);

  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
    if (e.key === 'Home') goTo(0);
    if (e.key === 'End') goTo(TOTAL - 1);
  });

  // touch
  let tx = 0;
  document.body.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  document.body.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  }, { passive: true });

  // hide hint after first nav
  let navHint = document.querySelector('.key-hint');
  document.addEventListener('keydown', () => { if (navHint) { navHint.style.opacity = '0'; navHint = null; } }, { once: true });

  // ── scaling ──
  function scale() {
    const vw = window.innerWidth, vh = window.innerHeight - 60;
    const s = Math.min(vw / 1920, vh / 1080);
    stage.style.transform = `scale(${s})`;
  }
  window.addEventListener('resize', scale);
  scale();

  // re-init lucide icons after load
  if (window.lucide) window.lucide.createIcons();
})();
