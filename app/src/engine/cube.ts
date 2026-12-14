/**
 * Küp motoru: görsel katmandan bağımsız, saf TypeScript.
 * Koordinatlar: x sağ, y yukarı, z öne (izleyiciye doğru). Parçalar -1..1 kafesinde.
 * q: +1 = +eksen etrafında sağ el kuralına göre +90°.
 */

export type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';
export type Vec = [number, number, number];
export type Axis = 0 | 1 | 2;

export interface Sticker { n: Vec; c: Face }
export interface Cubie {
  id: number;
  home: Vec;
  pos: Vec;
  /** Yerel eksenlerin dünyadaki görüntüsü (yönelim). */
  m: [Vec, Vec, Vec];
  st: Sticker[];
}

export const FACES: Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
export const NORMAL: Record<Face, Vec> = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
export const OPPOSITE: Record<Face, Face> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
export const COLOR_NAME: Record<Face, string> = { U: 'Beyaz', D: 'Sarı', F: 'Yeşil', B: 'Mavi', R: 'Kırmızı', L: 'Turuncu' };
export const FACE_NAME: Record<Face, string> = { U: 'üst', D: 'alt', F: 'ön', B: 'arka', R: 'sağ', L: 'sol' };
export const FACE_NAME_EN: Record<Face, string> = { U: 'Up', D: 'Down', F: 'Front', B: 'Back', R: 'Right', L: 'Left' };

type MoveDef = [Axis, number[], number];
/** Notasyon tanımları: [eksen, katmanlar, temel çeyrek dönüş yönü] */
export const MOVES: Record<string, MoveDef> = {
  R: [0, [1], -1], L: [0, [-1], 1], U: [1, [1], -1], D: [1, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1],
  M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1],
  r: [0, [0, 1], -1], l: [0, [-1, 0], 1], u: [1, [0, 1], -1], d: [1, [-1, 0], 1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1],
  x: [0, [-1, 0, 1], -1], y: [1, [-1, 0, 1], -1], z: [2, [-1, 0, 1], -1]
};

export function rotVec(v: Vec, axis: Axis, q: number): Vec {
  q = ((q % 4) + 4) % 4;
  let [a, b, c] = v;
  for (let i = 0; i < q; i++) {
    if (axis === 0) [b, c] = [-c, b];
    else if (axis === 1) [a, c] = [c, -a];
    else [a, b] = [-b, a];
  }
  return [a + 0, b + 0, c + 0];
}
const eq = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
export const faceOf = (n: Vec): Face => FACES.find((f) => eq(NORMAL[f], n))!;

const TOKEN = /^([RLUDFBMESrludfbxyz])(w?)(2'|2|')?$/;
export function parseAlg(str: string): string[] {
  if (!str) return [];
  return String(str).replace(/[()[\]]/g, ' ').replace(/[’`´]/g, "'").trim().split(/\s+/).filter(Boolean).map((t) => {
    const m = TOKEN.exec(t);
    if (!m) throw new Error('Geçersiz hareket: ' + t);
    const base = m[2] ? m[1].toLowerCase() : m[1];
    return base + (m[3] || '');
  });
}
export function isValidAlg(str: string): boolean {
  try { parseAlg(str); return true; } catch { return false; }
}
export interface MoveParts { base: string; axis: Axis; layers: number[]; q: number; times: number }
export function moveParts(tok: string): MoveParts {
  const base = tok[0];
  const suf = tok.slice(1);
  const def = MOVES[base];
  if (!def) throw new Error('Geçersiz hareket: ' + tok);
  const times = suf === "'" ? -1 : suf.startsWith('2') ? 2 : 1;
  return { base, axis: def[0], layers: def[1], q: def[2] * times, times };
}
export function invertMove(tok: string): string {
  const { base, times } = moveParts(tok);
  return times === 2 ? base + '2' : times === 1 ? base + "'" : base;
}
export function invertAlg(alg: string): string {
  return parseAlg(alg).reverse().map(invertMove).join(' ');
}
/** (eksen, tek katman, q) → notasyon. Sürükleme ile yapılan hareketleri adlandırır. */
export function nameTurn(axis: Axis, layer: number, q: number): string {
  const base = Object.keys(MOVES).find((k) => MOVES[k][0] === axis && MOVES[k][1].length === 1 && MOVES[k][1][0] === layer)!;
  const qq = ((q % 4) + 4) % 4;
  if (qq === 2) return base + '2';
  return (qq === 1 ? 1 : -1) === MOVES[base][2] ? base : base + "'";
}
/** Ardışık aynı katman hareketlerini birleştirir: "R R" → "R2", "U U'" → "" */
export function simplify(moves: string[]): string[] {
  const out: string[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last[0] === m[0]) {
      const a = moveParts(last), b = moveParts(m);
      const q = (((a.q * MOVES[a.base][2]) + (b.q * MOVES[b.base][2])) % 4 + 4) % 4;
      out.pop();
      if (q === 1) out.push(m[0]); else if (q === 2) out.push(m[0] + '2'); else if (q === 3) out.push(m[0] + "'");
    } else out.push(m);
  }
  return out;
}

export class Cube {
  cubies: Cubie[] = [];
  constructor() { this.reset(); }
  reset(): this {
    this.cubies = [];
    let id = 0;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const home: Vec = [x, y, z];
      const st: Sticker[] = [];
      if (x) st.push({ n: [x, 0, 0], c: x > 0 ? 'R' : 'L' });
      if (y) st.push({ n: [0, y, 0], c: y > 0 ? 'U' : 'D' });
      if (z) st.push({ n: [0, 0, z], c: z > 0 ? 'F' : 'B' });
      this.cubies.push({ id: id++, home, pos: [x, y, z], m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], st });
    }
    return this;
  }
  clone(): Cube {
    const c = new Cube();
    c.cubies = this.cubies.map((q) => ({ id: q.id, home: q.home, pos: [...q.pos] as Vec, m: q.m.map((v) => [...v]) as [Vec, Vec, Vec], st: q.st }));
    return c;
  }
  turn(axis: Axis, layers: number[], q: number): this {
    for (const c of this.cubies) {
      if (layers.includes(c.pos[axis])) {
        c.pos = rotVec(c.pos, axis, q);
        c.m = c.m.map((v) => rotVec(v, axis, q)) as [Vec, Vec, Vec];
      }
    }
    return this;
  }
  move(tok: string): this { const p = moveParts(tok); return this.turn(p.axis, p.layers, p.q); }
  apply(alg: string): this { parseAlg(alg).forEach((t) => this.move(t)); return this; }
  worldNormal(c: Cubie, s: Sticker): Vec {
    const n: Vec = [0, 0, 0];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) n[k] += c.m[i][k] * s.n[i];
    return n;
  }
  /** Bir parçanın belirli renginin şu an baktığı yüz */
  faceOfColor(c: Cubie, color: Face): Face | null {
    const s = c.st.find((x) => x.c === color);
    return s ? faceOf(this.worldNormal(c, s)) : null;
  }
  piece(colors: string): Cubie {
    const set = [...colors].sort().join('');
    const p = this.cubies.find((c) => c.st.map((s) => s.c).sort().join('') === set);
    if (!p) throw new Error('Parça yok: ' + colors);
    return p;
  }
  /** Merkezlerin şu anki yüzleri: renk → yüz */
  centers(): Record<Face, Face> {
    const out = {} as Record<Face, Face>;
    for (const q of this.cubies) if (q.st.length === 1) out[q.st[0].c] = faceOf(this.worldNormal(q, q.st[0]));
    return out;
  }
  /** Parça, merkezlere göre yerinde ve doğru yönde mi? */
  pieceSolved(c: Cubie, centers = this.centers()): boolean {
    return c.st.every((s) => faceOf(this.worldNormal(c, s)) === centers[s.c]);
  }
  /** Yüz → 9 renk, dışarıdan bakıldığında okuma sırasıyla */
  facelets(): Record<Face, Face[]> {
    const out = {} as Record<Face, Face[]>;
    FACES.forEach((f) => (out[f] = Array(9).fill('?')));
    for (const c of this.cubies) for (const s of c.st) {
      const f = faceOf(this.worldNormal(c, s));
      const [x, y, z] = c.pos;
      let r = 0, k = 0;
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
  toString(): string { const f = this.facelets(); return FACES.map((x) => f[x].join('')).join(''); }
  isSolved(): boolean {
    const f = this.facelets();
    return FACES.every((x) => f[x].every((c) => c === f[x][0]));
  }
  /** Küp döndürmesinden bağımsız durum anahtarı (merkezlere göre) */
  key(): string {
    const cen = this.centers();
    return this.cubies.filter((c) => c.st.length > 1).map((c) => c.st.map((s) => s.c + ((Object.keys(cen) as Face[]).find((k) => cen[k] === faceOf(this.worldNormal(c, s))))).join('')).join('|');
  }
}

export const pieceType = (c: Cubie): 'merkez' | 'kenar' | 'köşe' => (['', 'merkez', 'kenar', 'köşe'] as const)[c.st.length] as 'merkez' | 'kenar' | 'köşe';
const ORDER = 'UDFBRL';
export const pieceName = (c: Cubie): string =>
  c.st.map((s) => s.c).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map((x) => COLOR_NAME[x].toLocaleLowerCase('tr-TR')).join('-');

export type Rng = () => number;
export function seeded(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export const pick = <T>(arr: T[], rnd: Rng = Math.random): T => arr[Math.floor(rnd() * arr.length)];

/** Geçerli rastgele karıştırma (ardışık aynı yüz ve aynı eksende tekrar yok). */
export function scramble(n = 20, rnd: Rng = Math.random, faces = ['R', 'L', 'U', 'D', 'F', 'B']): string {
  const out: string[] = []; let lastAxis = -1; let lastFaces: string[] = [];
  while (out.length < n) {
    const f = pick(faces, rnd);
    const ax = MOVES[f][0];
    if (ax === lastAxis && lastFaces.includes(f)) continue;
    if (ax !== lastAxis) lastFaces = [];
    lastAxis = ax; lastFaces.push(f);
    out.push(f + pick(['', "'", '2'], rnd));
  }
  return out.join(' ');
}
