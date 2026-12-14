/* Cube Academy — 3D görünüm (CSS 3D, kütüphanesiz). Motor durumunu çizer; durumu asla kendisi tutmaz.
 * new CubeView(el, {cube, speed, onMove, onTap, keyboard})
 */
(function (root) {
  'use strict';
  const E = root.CubeEngine;
  const COLORS = { U: '#f4f4f1', D: '#ffd23f', F: '#12a454', B: '#1d5fd1', R: '#d62839', L: '#ff7a1a' };

  const css = `
.cv{position:relative;perspective:1000px;touch-action:none;user-select:none;-webkit-user-select:none;outline:none;cursor:grab}
.cv:focus-visible{box-shadow:0 0 0 3px var(--focus,#5b8cff);border-radius:12px}
.cv-scene{position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d}
.cv-c,.cv-arrow{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}
.cv-f{position:absolute;background:#16161a;border-radius:9%;backface-visibility:hidden}
.cv-s{position:absolute;inset:5.5%;border-radius:14%;transition:opacity .25s,filter .25s}
.cv-c.dim .cv-s{opacity:.38;filter:saturate(.12) brightness(1.15)}
.cv-c.hl .cv-s{box-shadow:inset 0 0 0 3px rgba(0,0,0,.55),0 0 0 2px #fff}
.cv-arrow svg{position:absolute;overflow:visible;pointer-events:none}
@media (prefers-reduced-motion:reduce){.cv-s{transition:none}}`;
  if (typeof document !== 'undefined' && !document.getElementById('cv-css')) {
    const st = document.createElement('style'); st.id = 'cv-css'; st.textContent = css; document.head.appendChild(st);
  }

  // yerel yüz yönleri (CSS koordinatlarında: y aşağı)
  const FACE_T = [
    { n: [1, 0, 0], t: 'rotateY(90deg)' }, { n: [-1, 0, 0], t: 'rotateY(-90deg)' },
    { n: [0, 1, 0], t: 'rotateX(90deg)' }, { n: [0, -1, 0], t: 'rotateX(-90deg)' },
    { n: [0, 0, 1], t: '' }, { n: [0, 0, -1], t: 'rotateY(180deg)' }
  ];
  const rot = (v, ax, th) => {
    const c = Math.cos(th), s = Math.sin(th); let [x, y, z] = v;
    if (ax === 0) return [x, y * c - z * s, y * s + z * c];
    if (ax === 1) return [x * c + z * s, y, -x * s + z * c];
    return [x * c - y * s, x * s + y * c, z];
  };

  class CubeView {
    constructor(el, o = {}) {
      this.el = el; this.o = o; this.cube = o.cube || new E.Cube();
      this.speed = o.speed || 1; this.vx = o.vx ?? -24; this.vy = o.vy ?? -34;
      this.queue = []; this.busy = false; this.hist = []; this.redo = [];
      el.classList.add('cv'); el.tabIndex = 0; el.setAttribute('role', 'application');
      el.setAttribute('aria-label', o.label || '3D Rubik küpü. Harf tuşları ile hareket, Shift ters yön, ok tuşları ile çevirme.');
      this.scene = document.createElement('div'); this.scene.className = 'cv-scene'; el.appendChild(this.scene);
      this.build(); this.layout(); this.bind();
      this._ro = new ResizeObserver(() => this.layout()); this._ro.observe(el);
    }
    build() {
      this.scene.innerHTML = ''; this.els = {};
      for (const c of this.cube.cubies) {
        const d = document.createElement('div'); d.className = 'cv-c'; d.dataset.id = c.id;
        for (const f of FACE_T) {
          const fd = document.createElement('div'); fd.className = 'cv-f'; fd.dataset.n = f.n.join(','); fd._t = f.t;
          const st = c.st.find((s) => s.n.join() === f.n.join());
          if (st) { const s = document.createElement('div'); s.className = 'cv-s'; s.style.background = COLORS[st.c]; fd.appendChild(s); fd.dataset.c = st.c; }
          d.appendChild(fd);
        }
        this.scene.appendChild(d); this.els[c.id] = d;
      }
      this.arrow = document.createElement('div'); this.arrow.className = 'cv-arrow'; this.scene.appendChild(this.arrow);
    }
    layout() {
      const r = this.el.getBoundingClientRect();
      this.S = Math.max(18, Math.min(r.width, r.height) / (this.o.fit || 5.3));
      const S = this.S;
      for (const d of Object.values(this.els)) for (const fd of d.children) {
        fd.style.width = fd.style.height = S + 'px'; fd.style.left = fd.style.top = -S / 2 + 'px';
        fd.style.transform = `${fd._t} translateZ(${S / 2}px)`;
      }
      this.draw(); this.view();
      if (this._arrowMove) this.showArrow(this._arrowMove);
    }
    view() { this.scene.style.transform = `rotateX(${this.vx}deg) rotateY(${this.vy}deg)`; }
    mat(c, anim) {
      let b = c.m, p = c.pos;
      if (anim) { b = b.map((v) => rot(v, anim.axis, anim.th)); p = rot(p, anim.axis, anim.th); }
      const S = this.S, F = (v) => [v[0], -v[1], v[2]];
      const c0 = F(b[0]), c1 = F(b[1]).map((x) => -x), c2 = F(b[2]), t = F(p).map((x) => x * S);
      return `matrix3d(${c0[0]},${c0[1]},${c0[2]},0,${c1[0]},${c1[1]},${c1[2]},0,${c2[0]},${c2[1]},${c2[2]},0,${t[0]},${t[1]},${t[2]},1)`;
    }
    draw(anim) {
      for (const c of this.cube.cubies) {
        const a = anim && anim.layers.includes(c.pos[anim.axis]) ? anim : null;
        this.els[c.id].style.transform = this.mat(c, a);
      }
    }
    setState(alg, keepHist) { this.cube.reset(); if (alg) this.cube.apply(alg); if (!keepHist) { this.hist = []; this.redo = []; } this.queue = []; this.draw(); }
    /** Hareket(ler)i sıraya ekler; Promise döner. */
    play(alg, opt = {}) {
      const toks = E.parseAlg(alg);
      return new Promise((res) => {
        toks.forEach((t, i) => this.queue.push({ t, opt, done: i === toks.length - 1 ? res : null }));
        if (!toks.length) res();
        this.pump();
      });
    }
    pump() {
      if (this.busy || !this.queue.length) return;
      const { t, opt, done } = this.queue.shift();
      const p = E.moveParts(t); this.busy = true;
      if (opt.arrows) this.showArrow(t);
      const dur = (opt.instant ? 0 : (Math.abs(p.q) === 2 ? 330 : 240)) / (this.speed || 1) * (opt.slow ? 2.6 : 1);
      const finish = () => {
        this.cube.turn(p.axis, p.layers, p.q); this.draw(); this.busy = false;
        if (!opt.noHist) { this.hist.push(t); if (!opt.redo) this.redo = []; }
        if (opt.arrows && !this.queue.length) setTimeout(() => this.hideArrow(), 350);
        this.o.onMove && !opt.silent && this.o.onMove(t, this);
        done && done(); this.pump();
      };
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (dur <= 0 || reduce) return finish();
      const t0 = performance.now(), target = p.q * Math.PI / 2;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        this.draw({ axis: p.axis, layers: p.layers, th: target * e });
        k < 1 ? requestAnimationFrame(step) : finish();
      };
      requestAnimationFrame(step);
    }
    undo() { if (this.busy || !this.hist.length) return; const t = this.hist.pop(); this.redo.push(t); this.play(E.invertMove(t), { noHist: true, silent: true }); }
    redoMove() { if (this.busy || !this.redo.length) return; this.play(this.redo.pop(), { redo: true }); }
    async replay(fromAlg, opt = {}) { const h = this.hist.slice(); this.setState(fromAlg || ''); for (const t of h) await this.play(t, { ...opt, silent: true }); }
    /** Parça kimlikleri dizisi ya da null; dim: diğerlerini soluklaştır */
    highlight(ids, dim = true) {
      for (const [id, d] of Object.entries(this.els)) {
        const on = ids && ids.includes(+id);
        d.classList.toggle('hl', !!on && this.o.ring !== false);
        d.classList.toggle('dim', !!ids && dim && !on);
      }
    }
    /** Hareket yönünü küp üzerinde ok ile gösterir (F / U yüzleri). */
    showArrow(tok) {
      this._arrowMove = tok; const p = E.moveParts(tok), S = this.S, q = Math.sign(p.q) * (Math.abs(p.q) === 2 ? 1 : 1);
      const L = p.layers.length === 1 ? p.layers[0] : 0, all = p.layers.length === 3;
      let face, x1, y1, x2, y2;
      if (p.axis === 0) { face = 'F'; const u = L + 1.5, d = q; [x1, y1, x2, y2] = [u, d > 0 ? 0.35 : 2.65, u, d > 0 ? 2.65 : 0.35]; }
      else if (p.axis === 1) { face = 'F'; const v = 1.5 - L, d = q; [x1, y1, x2, y2] = [d > 0 ? 0.35 : 2.65, v, d > 0 ? 2.65 : 0.35, v]; }
      else { face = 'U'; const v = L + 1.5, d = -q; [x1, y1, x2, y2] = [d > 0 ? 0.35 : 2.65, v, d > 0 ? 2.65 : 0.35, v]; }
      const tf = face === 'F' ? `translateZ(${1.5 * S + 3}px)` : `rotateX(90deg) translateZ(${1.5 * S + 3}px)`;
      const w = 3 * S, sw = all ? 0.34 : 0.2, dbl = Math.abs(p.q) === 2;
      const ang = Math.atan2(y2 - y1, x2 - x1), hx = (k) => x2 - 0.42 * Math.cos(ang + k), hy = (k) => y2 - 0.42 * Math.sin(ang + k);
      this.arrow.style.transform = tf;
      this.arrow.innerHTML = `<svg width="${w}" height="${w}" viewBox="0 0 3 3" style="left:${-w / 2}px;top:${-w / 2}px">
        <g stroke="#111" stroke-width="${sw + 0.1}" stroke-linecap="round" fill="none" opacity=".55"><path d="M${x1} ${y1}L${x2} ${y2}M${hx(0.55)} ${hy(0.55)}L${x2} ${y2}L${hx(-0.55)} ${hy(-0.55)}"/></g>
        <g stroke="#fff" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M${x1} ${y1}L${x2} ${y2}M${hx(0.55)} ${hy(0.55)}L${x2} ${y2}L${hx(-0.55)} ${hy(-0.55)}"/></g>
        ${dbl ? `<text x="${(x1 + x2) / 2 + 0.25}" y="${(y1 + y2) / 2 - 0.2}" font-size=".5" font-weight="700" fill="#fff" stroke="#111" stroke-width=".05">2×</text>` : ''}</svg>`;
    }
    hideArrow() { this._arrowMove = null; this.arrow.innerHTML = ''; }
    screenOf(w) {
      const a = this.vx * Math.PI / 180, b = this.vy * Math.PI / 180; let [x, y, z] = [w[0], -w[1], w[2]];
      const x1 = x * Math.cos(b) + z * Math.sin(b), z1 = -x * Math.sin(b) + z * Math.cos(b);
      const y2 = y * Math.cos(a) - z1 * Math.sin(a); return [x1, y2];
    }
    bind() {
      const el = this.el; let st = null;
      el.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        const fd = e.target.closest('.cv-f'); const cd = e.target.closest('.cv-c');
        st = { x: e.clientX, y: e.clientY, vx: this.vx, vy: this.vy, fd: fd && fd.dataset.c ? fd : null, cid: cd ? +cd.dataset.id : null, moved: false };
        el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing';
      });
      el.addEventListener('pointermove', (e) => {
        if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
        if (Math.hypot(dx, dy) > 9) st.moved = true;
        if (!st.moved) return;
        if (st.fd && this.o.turnByDrag !== false && !st.done) {
          st.done = true; const c = this.cube.cubies.find((q) => q.id === st.cid);
          const ln = st.fd.dataset.n.split(',').map(Number);
          const n = [0, 0, 0]; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) n[k] += c.m[i][k] * ln[i];
          let best = null;
          for (let k = 0; k < 3; k++) { if (n[k]) continue; for (const sg of [1, -1]) {
            const t = [0, 0, 0]; t[k] = sg; const s = this.screenOf(t), l = Math.hypot(s[0], s[1]) || 1;
            const sc = (s[0] * dx + s[1] * dy) / l; if (!best || sc > best.sc) best = { sc, t }; } }
          const a = [n[1] * best.t[2] - n[2] * best.t[1], n[2] * best.t[0] - n[0] * best.t[2], n[0] * best.t[1] - n[1] * best.t[0]];
          const ax = a.findIndex((v) => v !== 0), q = a[ax];
          if (this.o.locked) return;
          this.play(E.nameTurn(ax, c.pos[ax], q));
        } else if (!st.fd || this.o.turnByDrag === false) {
          this.vy = st.vy + dx * 0.4; this.vx = Math.max(-85, Math.min(85, st.vx - dy * 0.4)); this.view();
        }
      });
      const end = () => {
        if (st && !st.moved && st.cid != null && this.o.onTap) {
          const c = this.cube.cubies.find((q) => q.id === st.cid); this.o.onTap(c, st.fd && st.fd.dataset.c, this);
        }
        st = null; el.style.cursor = '';
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { st = null; });
      if (this.o.keyboard !== false) el.addEventListener('keydown', (e) => this.key(e));
    }
    key(e) {
      if (e.metaKey || e.altKey) return;
      if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); return this.undo(); }
      if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); return this.redoMove(); }
      if (e.ctrlKey) return;
      const k = e.key.toUpperCase();
      if ('RLUDFBMES'.includes(k) && k.length === 1) { e.preventDefault(); if (!this.o.locked) this.play(k + (e.shiftKey ? "'" : '')); return; }
      if ('XYZ'.includes(k) && k.length === 1) { e.preventDefault(); if (!this.o.locked) this.play(k.toLowerCase() + (e.shiftKey ? "'" : '')); return; }
      const arr = { ArrowLeft: [0, -15], ArrowRight: [0, 15], ArrowUp: [-12, 0], ArrowDown: [12, 0] }[e.key];
      if (arr) { e.preventDefault(); this.vx = Math.max(-85, Math.min(85, this.vx + arr[0])); this.vy += arr[1]; this.view(); }
    }
  }
  CubeView.COLORS = COLORS;
  root.CubeView = CubeView;
})(typeof self !== 'undefined' ? self : this);
