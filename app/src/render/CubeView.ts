/* 3D küp görünümü (CSS 3D, kütüphanesiz). Durumu motor tutar; görünüm yalnızca çizer. */
import { Axis, Cube, Cubie, Face, Vec, invertMove, moveParts, nameTurn, parseAlg } from '../engine/cube';

export const COLORS: Record<Face, string> = { U: '#f4f4f1', D: '#ffd23f', F: '#12a454', B: '#1d5fd1', R: '#d62839', L: '#ff7a1a' };
const FACE_T: { n: Vec; t: string }[] = [
  { n: [1, 0, 0], t: 'rotateY(90deg)' }, { n: [-1, 0, 0], t: 'rotateY(-90deg)' },
  { n: [0, 1, 0], t: 'rotateX(90deg)' }, { n: [0, -1, 0], t: 'rotateX(-90deg)' },
  { n: [0, 0, 1], t: '' }, { n: [0, 0, -1], t: 'rotateY(180deg)' }
];
const rot = (v: Vec, ax: Axis, th: number): Vec => {
  const c = Math.cos(th), s = Math.sin(th); const [x, y, z] = v;
  if (ax === 0) return [x, y * c - z * s, y * s + z * c];
  if (ax === 1) return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
};
export interface ViewOpts {
  onMove?: (m: string, v: CubeView) => void;
  onTap?: (c: Cubie, face: Face, v: CubeView) => void;
  turnByDrag?: boolean;
  locked?: boolean;
  vx?: number; vy?: number;
  label?: string;
}
interface Q { t: string; opt: PlayOpt; done: (() => void) | null }
export interface PlayOpt { arrows?: boolean; slow?: boolean; silent?: boolean; noHist?: boolean; redo?: boolean; instant?: boolean }

export class CubeView {
  el: HTMLElement; o: ViewOpts; cube: Cube; speed = 1; vx: number; vy: number;
  queue: Q[] = []; busy = false; hist: string[] = []; redoStack: string[] = [];
  private scene: HTMLDivElement; private els: Record<number, HTMLDivElement> = {}; private arrow!: HTMLDivElement;
  private S = 40; private arrowMove: string | null = null; private ro: ResizeObserver; private alive = true;

  constructor(el: HTMLElement, o: ViewOpts = {}, cube = new Cube()) {
    this.el = el; this.o = o; this.cube = cube; this.vx = o.vx ?? -24; this.vy = o.vy ?? -34;
    el.classList.add('cv'); el.tabIndex = 0; el.setAttribute('role', 'application');
    el.setAttribute('aria-label', o.label || "3D küp (3×3). Sürükle: çevir. Harf tuşları: hareket, Shift: ters. Ok tuşları: küpü döndür.");
    this.scene = document.createElement('div'); this.scene.className = 'cv-scene'; el.appendChild(this.scene);
    this.build(); this.layout(); this.bind();
    this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(el);
  }
  destroy() { this.alive = false; this.ro.disconnect(); this.el.innerHTML = ''; this.el.classList.remove('cv'); }
  private build() {
    this.scene.innerHTML = ''; this.els = {};
    for (const c of this.cube.cubies) {
      const d = document.createElement('div'); d.className = 'cv-c'; d.dataset.id = String(c.id);
      for (const f of FACE_T) {
        const fd = document.createElement('div'); fd.className = 'cv-f'; fd.dataset.n = f.n.join(','); fd.dataset.t = f.t;
        const st = c.st.find((s) => s.n.join() === f.n.join());
        if (st) { const s = document.createElement('div'); s.className = 'cv-s'; s.style.background = COLORS[st.c]; fd.appendChild(s); fd.dataset.c = st.c; }
        d.appendChild(fd);
      }
      this.scene.appendChild(d); this.els[c.id] = d;
    }
    this.arrow = document.createElement('div'); this.arrow.className = 'cv-arrow'; this.el.appendChild(this.arrow);
  }
  layout() {
    const r = this.el.getBoundingClientRect();
    this.S = Math.max(16, Math.min(r.width, r.height) / 5.3);
    const S = this.S;
    for (const d of Object.values(this.els)) for (const fd of Array.from(d.children) as HTMLDivElement[]) {
      fd.style.width = fd.style.height = S + 'px'; fd.style.left = fd.style.top = -S / 2 + 'px';
      fd.style.transform = `${fd.dataset.t} translateZ(${S / 2}px)`;
    }
    this.draw(); this.view();
    if (this.arrowMove) this.showArrow(this.arrowMove);
  }
  view() { this.scene.style.transform = `rotateX(${this.vx}deg) rotateY(${this.vy}deg)`; if (this.arrowMove) this.showArrow(this.arrowMove); }
  setView(vx: number, vy: number) { this.vx = vx; this.vy = vy; this.view(); }
  private mat(c: Cubie, anim: { axis: Axis; th: number } | null) {
    let b = c.m as Vec[], p = c.pos as Vec;
    if (anim) { b = b.map((v) => rot(v, anim.axis, anim.th)); p = rot(p, anim.axis, anim.th); }
    const S = this.S, F = (v: Vec): Vec => [v[0], -v[1], v[2]];
    const c0 = F(b[0]), c1 = F(b[1]).map((x) => -x), c2 = F(b[2]), t = F(p).map((x) => x * S);
    return `matrix3d(${c0[0]},${c0[1]},${c0[2]},0,${c1[0]},${c1[1]},${c1[2]},0,${c2[0]},${c2[1]},${c2[2]},0,${t[0]},${t[1]},${t[2]},1)`;
  }
  draw(anim?: { axis: Axis; layers: number[]; th: number }) {
    for (const c of this.cube.cubies) {
      const a = anim && anim.layers.includes(c.pos[anim.axis]) ? anim : null;
      this.els[c.id].style.transform = this.mat(c, a);
    }
  }
  setState(alg: string) { this.queue = []; this.busy = false; this.cube.reset(); if (alg) this.cube.apply(alg); this.hist = []; this.redoStack = []; this.hideArrow(); this.draw(); }
  play(alg: string, opt: PlayOpt = {}): Promise<void> {
    const toks = parseAlg(alg);
    return new Promise((res) => {
      if (!toks.length) return res();
      toks.forEach((t, i) => this.queue.push({ t, opt, done: i === toks.length - 1 ? res : null }));
      this.pump();
    });
  }
  private pump() {
    if (this.busy || !this.queue.length || !this.alive) return;
    const { t, opt, done } = this.queue.shift()!;
    const p = moveParts(t); this.busy = true;
    if (opt.arrows) this.showArrow(t);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = opt.instant || reduce ? 0 : ((Math.abs(p.q) === 2 ? 330 : 230) / (this.speed || 1)) * (opt.slow ? 2.6 : 1);
    const finish = () => {
      this.cube.turn(p.axis, p.layers, p.q); this.draw(); this.busy = false;
      if (!opt.noHist) { this.hist.push(t); if (!opt.redo) this.redoStack = []; }
      if (opt.arrows && !this.queue.length) setTimeout(() => this.hideArrow(), 380);
      if (this.o.onMove && !opt.silent) this.o.onMove(t, this);
      done?.(); this.pump();
    };
    if (dur <= 0) return finish();
    const t0 = performance.now(), target = (p.q * Math.PI) / 2;
    const step = (now: number) => {
      if (!this.alive) return;
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      this.draw({ axis: p.axis, layers: p.layers, th: target * e });
      if (k < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
  }
  undo() { if (this.busy || !this.hist.length) return null; const t = this.hist.pop()!; this.redoStack.push(t); void this.play(invertMove(t), { noHist: true, silent: true }); return t; }
  redo() { if (this.busy || !this.redoStack.length) return; void this.play(this.redoStack.pop()!, { redo: true }); }
  /** ids: vurgulanacak parçalar; dim: diğerlerini soluklaştır */
  highlight(ids: number[] | null, dim = true) {
    for (const [id, d] of Object.entries(this.els)) {
      const on = !!ids && ids.includes(+id);
      d.classList.toggle('hl', on);
      d.classList.toggle('dim', !!ids && dim && !on);
    }
  }
  /** Dünya koordinatını (küp birimi) ekran noktasına izdüşür: sahne dönüşü + CSS perspektifi (1000px) */
  private project(w: Vec): [number, number] {
    const a = (this.vx * Math.PI) / 180, b = (this.vy * Math.PI) / 180, S = this.S;
    const [x, y, z] = [w[0] * S, -w[1] * S, w[2] * S]; // CSS: y aşağı, z izleyiciye
    const x1 = x * Math.cos(b) + z * Math.sin(b), z1 = -x * Math.sin(b) + z * Math.cos(b);
    const y2 = y * Math.cos(a) - z1 * Math.sin(a), z2 = y * Math.sin(a) + z1 * Math.cos(a);
    const k = 1000 / (1000 - z2);
    return [x1 * k, y2 * k];
  }
  /** Hamle oku: 3D katmanda çıkartmaların arkasında kalmasın diye küpün üstüne 2D çizilir */
  showArrow(tok: string) {
    this.arrowMove = tok; const p = moveParts(tok), q = Math.sign(p.q);
    const L = p.layers.length === 1 ? p.layers[0] : 0, all = p.layers.length === 3, e = 1.52;
    // Yüz üzerinde (u,v ∈ [0,3]) başlangıç ve bitiş; ardından dünya koordinatına
    let face: 'F' | 'U'; let u1: number, v1: number, u2: number, v2: number;
    if (p.axis === 0) { face = 'F'; const u = L + 1.5; [u1, v1, u2, v2] = [u, q > 0 ? 0.4 : 2.6, u, q > 0 ? 2.6 : 0.4]; }
    else if (p.axis === 1) { face = 'F'; const v = 1.5 - L; [u1, v1, u2, v2] = [q > 0 ? 0.4 : 2.6, v, q > 0 ? 2.6 : 0.4, v]; }
    else { face = 'U'; const v = L + 1.5, d = -q; [u1, v1, u2, v2] = [d > 0 ? 0.4 : 2.6, v, d > 0 ? 2.6 : 0.4, v]; }
    const W = (u: number, v: number): Vec => face === 'F' ? [u - 1.5, 1.5 - v, e] : [u - 1.5, e, v - 1.5];
    const N = 24, pts = Array.from({ length: N + 1 }, (_, i) => this.project(W(u1 + ((u2 - u1) * i) / N, v1 + ((v2 - v1) * i) / N)));
    const r = this.el.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2;
    const P = pts.map(([x, y]) => [x + cx, y + cy]);
    const [ex, ey] = P[N], [bx, by] = P[N - 3];
    const ang = Math.atan2(ey - by, ex - bx), hl = this.S * 0.42;
    const hx = (k: number) => ex - hl * Math.cos(ang + k), hy = (k: number) => ey - hl * Math.sin(ang + k);
    const d = 'M' + P.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + `M${hx(0.6)} ${hy(0.6)}L${ex} ${ey}L${hx(-0.6)} ${hy(-0.6)}`;
    const sw = this.S * (all ? 0.3 : 0.2), dbl = Math.abs(p.q) === 2;
    const [mx, my] = P[Math.round(N / 2)];
    this.arrow.innerHTML = `<svg width="${r.width}" height="${r.height}" aria-hidden="true">
      <path d="${d}" stroke="#11131a" stroke-width="${sw + this.S * 0.12}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="${d}" stroke="#ffd23f" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      ${dbl ? `<text x="${mx + this.S * 0.3}" y="${my - this.S * 0.3}" font-size="${this.S * 0.5}" font-weight="800" fill="#ffd23f" stroke="#11131a" stroke-width="${this.S * 0.05}" paint-order="stroke">2×</text>` : ''}</svg>`;
  }
  hideArrow() { this.arrowMove = null; this.arrow.innerHTML = ''; }
  private screenOf(w: Vec) {
    const a = (this.vx * Math.PI) / 180, b = (this.vy * Math.PI) / 180; const [x, y, z] = [w[0], -w[1], w[2]];
    const x1 = x * Math.cos(b) + z * Math.sin(b), z1 = -x * Math.sin(b) + z * Math.cos(b);
    return [x1, y * Math.cos(a) - z1 * Math.sin(a)];
  }
  private bind() {
    const el = this.el;
    let st: { x: number; y: number; vx: number; vy: number; fd: HTMLElement | null; cid: number | null; moved: boolean; done?: boolean; pid: number } | null = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const t = e.target as HTMLElement;
      const fd = t.closest('.cv-f') as HTMLElement | null, cd = t.closest('.cv-c') as HTMLElement | null;
      st = { x: e.clientX, y: e.clientY, vx: this.vx, vy: this.vy, fd: fd && fd.dataset.c ? fd : null, cid: cd ? +cd.dataset.id! : null, moved: false, pid: e.pointerId };
      try { el.setPointerCapture(e.pointerId); } catch { /* yok */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.pid) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (Math.hypot(dx, dy) > 10) st.moved = true;
      if (!st.moved) return;
      if (st.fd && this.o.turnByDrag !== false && !this.o.locked) {
        if (st.done) return; st.done = true;
        const c = this.cube.cubies[st.cid!];
        const ln = st.fd.dataset.n!.split(',').map(Number);
        const n: Vec = [0, 0, 0]; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) n[k] += c.m[i][k] * ln[i];
        let best: { sc: number; t: Vec } | null = null;
        for (let k = 0; k < 3; k++) { if (n[k]) continue; for (const sg of [1, -1]) {
          const t: Vec = [0, 0, 0]; t[k] = sg; const s = this.screenOf(t), l = Math.hypot(s[0], s[1]) || 1;
          const sc = (s[0] * dx + s[1] * dy) / l; if (!best || sc > best.sc) best = { sc, t }; } }
        const a = [n[1] * best!.t[2] - n[2] * best!.t[1], n[2] * best!.t[0] - n[0] * best!.t[2], n[0] * best!.t[1] - n[1] * best!.t[0]];
        const ax = a.findIndex((v) => v !== 0) as Axis;
        void this.play(nameTurn(ax, c.pos[ax], a[ax]));
      } else {
        this.vy = st.vy + dx * 0.4; this.vx = Math.max(-85, Math.min(85, st.vx - dy * 0.4)); this.view();
      }
    });
    const end = () => {
      if (st && !st.moved && st.cid != null && st.fd && this.o.onTap) {
        const c = this.cube.cubies[st.cid]; const ln = st.fd.dataset.n!.split(',').map(Number) as Vec;
        const s = c.st.find((x) => x.n.join() === ln.join())!;
        const n = this.cube.worldNormal(c, s);
        const face = (['U', 'D', 'R', 'L', 'F', 'B'] as Face[]).find((f) => ({ U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] }[f].join() === n.join()))!;
        this.o.onTap(c, face, this);
      }
      st = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => { st = null; });
    el.addEventListener('keydown', (e) => this.key(e));
  }
  private key(e: KeyboardEvent) {
    if (e.metaKey || e.altKey) return;
    const k = e.key.toUpperCase();
    if (e.ctrlKey && k === 'Z') { e.preventDefault(); this.undo(); return; }
    if (e.ctrlKey) return;
    if (k.length === 1 && 'RLUDFBMES'.includes(k)) { e.preventDefault(); if (!this.o.locked && this.o.turnByDrag !== false) void this.play(k + (e.shiftKey ? "'" : '')); return; }
    const arr = ({ ArrowLeft: [0, -15], ArrowRight: [0, 15], ArrowUp: [-12, 0], ArrowDown: [12, 0] } as Record<string, number[]>)[e.key];
    if (arr) { e.preventDefault(); this.vx = Math.max(-85, Math.min(85, this.vx + arr[0])); this.vy += arr[1]; this.view(); }
  }
}
