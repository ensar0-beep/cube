/* Cube Academy — küp motoru (görsel katmandan bağımsız).
 * Koordinatlar: x sağ, y yukarı, z öne (kullanıcıya doğru). Parçalar -1..1 kafesinde.
 * Her parça (cubie) konumunu ve yönelimini (yerel eksenlerin dünyadaki görüntüsü) taşır.
 * q: +1 = +eksen etrafında sağ el kuralına göre +90°.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CubeEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  const NORMAL = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
  const COLOR_NAME = { U: 'Beyaz', D: 'Sarı', F: 'Yeşil', B: 'Mavi', R: 'Kırmızı', L: 'Turuncu' };

  // [eksen, katmanlar, çeyrek dönüş yönü]
  const MOVES = {
    R: [0, [1], -1], L: [0, [-1], 1], U: [1, [1], -1], D: [1, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1],
    M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1],
    r: [0, [0, 1], -1], l: [0, [-1, 0], 1], u: [1, [0, 1], -1], d: [1, [-1, 0], 1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1],
    x: [0, [-1, 0, 1], -1], y: [1, [-1, 0, 1], -1], z: [2, [-1, 0, 1], -1]
  };

  function rotVec(v, axis, q) {
    q = ((q % 4) + 4) % 4;
    let [a, b, c] = v;
    for (let i = 0; i < q; i++) {
      if (axis === 0) [b, c] = [-c, b];
      else if (axis === 1) [a, c] = [c, -a];
      else [a, b] = [-b, a];
    }
    return [a + 0, b + 0, c + 0];
  }
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const faceOf = (n) => FACES.find((f) => eq(NORMAL[f], n));

  function parseAlg(str) {
    if (!str) return [];
    const toks = String(str).replace(/[()\[\]]/g, ' ').replace(/’/g, "'").trim().split(/\s+/).filter(Boolean);
    return toks.map((t) => {
      const m = /^([RLUDFBMESrludfbxyz])w?(2'|2|')?$/.exec(t);
      if (!m) throw new Error('Geçersiz hareket: ' + t);
      const base = /w/.test(t) ? m[1].toLowerCase() : m[1];
      return base + (m[2] || '');
    });
  }
  function moveParts(tok) {
    const base = tok[0];
    const suf = tok.slice(1);
    const def = MOVES[base];
    const times = suf === "'" ? -1 : suf.startsWith('2') ? 2 : 1;
    return { base, axis: def[0], layers: def[1], q: def[2] * times, times };
  }
  function invertMove(tok) {
    const { base, times } = moveParts(tok);
    return times === 2 ? base + '2' : times === 1 ? base + "'" : base;
  }
  function invertAlg(alg) {
    return parseAlg(alg).reverse().map(invertMove).join(' ');
  }
  /** (eksen, katman, q) → notasyon. Sürükleme ile yapılan hareketleri adlandırmak için. */
  function nameTurn(axis, layer, q) {
    const base = Object.keys(MOVES).find((k) => MOVES[k][0] === axis && MOVES[k][1].length === 1 && MOVES[k][1][0] === layer);
    const qq = ((q % 4) + 4) % 4;
    const dir = MOVES[base][2];
    if (qq === 2) return base + '2';
    const cw = (qq === 1 ? 1 : -1) === dir;
    return cw ? base : base + "'";
  }

  class Cube {
    constructor() { this.reset(); }
    reset() {
      this.cubies = [];
      let id = 0;
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
        if (!x && !y && !z) continue;
        const home = [x, y, z];
        const st = [];
        if (x) st.push({ n: [x, 0, 0], c: x > 0 ? 'R' : 'L' });
        if (y) st.push({ n: [0, y, 0], c: y > 0 ? 'U' : 'D' });
        if (z) st.push({ n: [0, 0, z], c: z > 0 ? 'F' : 'B' });
        this.cubies.push({ id: id++, home, pos: home.slice(), m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], st });
      }
      return this;
    }
    clone() {
      const c = new Cube();
      c.cubies = this.cubies.map((q) => ({ id: q.id, home: q.home, pos: q.pos.slice(), m: q.m.map((v) => v.slice()), st: q.st }));
      return c;
    }
    turn(axis, layers, q) {
      for (const c of this.cubies) {
        if (layers.includes(c.pos[axis])) {
          c.pos = rotVec(c.pos, axis, q);
          c.m = c.m.map((v) => rotVec(v, axis, q));
        }
      }
      return this;
    }
    move(tok) {
      const p = moveParts(tok);
      return this.turn(p.axis, p.layers, p.q);
    }
    apply(alg) { parseAlg(alg).forEach((t) => this.move(t)); return this; }
    worldNormal(c, s) {
      const n = [0, 0, 0];
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) n[k] += c.m[i][k] * s.n[i];
      return n;
    }
    type(c) { return ['', 'merkez', 'kenar', 'köşe'][c.st.length]; }
    /** Parçanın renk adı: örn. "Beyaz-Kırmızı-Yeşil" */
    pieceName(c) { return c.st.map((s) => COLOR_NAME[s.c]).join('-'); }
    findPiece(colors) {
      const set = [...colors].sort().join('');
      return this.cubies.find((c) => c.st.map((s) => s.c).sort().join('') === set);
    }
    /** Yüz → 9 renk, dışarıdan bakıldığında okuma sırasıyla. */
    facelets() {
      const out = {}; FACES.forEach((f) => (out[f] = Array(9).fill('?')));
      for (const c of this.cubies) for (const s of c.st) {
        const n = this.worldNormal(c, s); const f = faceOf(n); const [x, y, z] = c.pos;
        let r, k;
        switch (f) {
          case 'U': r = z + 1; k = x + 1; break;
          case 'D': r = 1 - z; k = x + 1; break;
          case 'F': r = 1 - y; k = x + 1; break;
          case 'B': r = 1 - y; k = 1 - x; break;
          case 'R': r = 1 - y; k = 1 - z; break;
          case 'L': r = 1 - y; k = z + 1; break;
        }
        out[f][r * 3 + k] = s.c;
      }
      return out;
    }
    toString() { const f = this.facelets(); return FACES.map((x) => f[x].join('')).join(''); }
    isSolved() {
      const f = this.facelets();
      return FACES.every((x) => f[x].every((c) => c === f[x][0]));
    }
    /** Parça yerinde ve doğru yönde mi? (merkez yönelimine göre) */
    pieceSolved(c) {
      const centers = {};
      for (const q of this.cubies) if (q.st.length === 1) centers[q.st[0].c] = faceOf(this.worldNormal(q, q.st[0]));
      return c.st.every((s) => faceOf(this.worldNormal(c, s)) === centers[s.c]);
    }
  }

  const SCR_FACES = ['R', 'L', 'U', 'D', 'F', 'B'];
  function scramble(n = 20, rnd = Math.random) {
    const out = []; let lastAxis = -1, lastFaces = [];
    while (out.length < n) {
      const f = SCR_FACES[Math.floor(rnd() * 6)];
      const ax = MOVES[f][0];
      if (ax === lastAxis && lastFaces.includes(f)) continue;
      if (ax !== lastAxis) lastFaces = [];
      lastAxis = ax; lastFaces.push(f);
      out.push(f + ['', "'", '2'][Math.floor(rnd() * 3)]);
    }
    return out.join(' ');
  }
  function seeded(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }

  return { Cube, MOVES, FACES, NORMAL, COLOR_NAME, parseAlg, invertAlg, invertMove, moveParts, nameTurn, scramble, seeded, rotVec };
});
