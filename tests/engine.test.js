const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine/cube-engine.js');
const { Cube } = E;

const SOLVED = new Cube().toString();
const at = (alg) => new Cube().apply(alg);

test('başlangıç durumu çözülmüş', () => {
  assert.ok(new Cube().isSolved());
  assert.strictEqual(SOLVED, 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
});

test('R hareketi doğru çıkartma kaydırır (F→U→B→D)', () => {
  const f = at('R').facelets();
  assert.deepStrictEqual([2, 5, 8].map((i) => f.U[i]), ['F', 'F', 'F']);
  assert.deepStrictEqual([2, 5, 8].map((i) => f.F[i]), ['D', 'D', 'D']);
  assert.deepStrictEqual([0, 3, 6].map((i) => f.B[i]), ['U', 'U', 'U']);
  assert.deepStrictEqual([2, 5, 8].map((i) => f.D[i]), ['B', 'B', 'B']);
  assert.ok(f.R.every((c) => c === 'R'));
});

test('U hareketi: sağ yüz öne gelir', () => {
  const f = at('U').facelets();
  assert.deepStrictEqual(f.F.slice(0, 3), ['R', 'R', 'R']);
  assert.deepStrictEqual(f.L.slice(0, 3), ['F', 'F', 'F']);
});

test('F hareketi: sol yüz üst yüzün alt sırasına gelir', () => {
  const f = at('F').facelets();
  assert.deepStrictEqual(f.U.slice(6, 9), ['L', 'L', 'L']);
  assert.deepStrictEqual([0, 3, 6].map((i) => f.R[i]), ['U', 'U', 'U']);
});

test('her hareketin dört katı ve ters hareketi kimliktir', () => {
  for (const m of Object.keys(E.MOVES)) {
    assert.strictEqual(at(`${m} ${m} ${m} ${m}`).toString(), SOLVED, m + '×4');
    assert.strictEqual(at(`${m} ${m}'`).toString(), SOLVED, m + " m'");
    assert.strictEqual(at(`${m}2 ${m}2`).toString(), SOLVED, m + '2×2');
    assert.strictEqual(at(`${m} ${m}`).toString(), at(`${m}2`).toString(), m + ' ×2 = 2');
  }
});

test('bilinen algoritma periyotları', () => {
  const order = (alg) => { const c = new Cube(); for (let i = 1; i <= 200; i++) { c.apply(alg); if (c.isSolved()) return i; } return -1; };
  assert.strictEqual(order("R U R' U'"), 6);
  assert.strictEqual(order("R U R' U R U2 R'"), 6); // Sune
  assert.strictEqual(order("R U R' U' R' F R2 U' R' U' R U R' F'"), 2); // T-perm
  assert.strictEqual(order("F R U' R' U' R U R' F' R U R' U' R' F R F'"), 2); // Y-perm
  assert.strictEqual(order('R'), 4);
  assert.strictEqual(order('R U'), 105);
});

test('PLL yalnızca son katmanı değiştirir', () => {
  const c = at("R U R' U' R' F R2 U' R' U' R U R' F'");
  for (const q of c.cubies) if (q.pos[1] < 1) assert.ok(c.pieceSolved(q));
  const f = c.facelets();
  assert.ok(f.U.every((x) => x === 'U'));
});

test('geniş ve orta katman denklikleri', () => {
  assert.strictEqual(at('r').toString(), at("R M'").toString());
  assert.strictEqual(at('x').toString(), at("r L'").toString());
  assert.strictEqual(at('u').toString(), at("U E'").toString());
  assert.strictEqual(at('f').toString(), at('F S').toString());
  assert.strictEqual(at('Rw').toString(), at('r').toString());
});

test('superflip: köşeler yerinde, tüm kenarlar ters', () => {
  const c = at("U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
  for (const q of c.cubies) {
    if (q.st.length === 3) assert.ok(c.pieceSolved(q));
    if (q.st.length === 2) { assert.ok(!c.pieceSolved(q)); assert.ok(E.rotVec(q.pos, 0, 0) && q.pos.join() === q.home.join()); }
  }
});

test('karıştırma + ters algoritma = çözülmüş (500 tohum)', () => {
  for (let s = 1; s <= 500; s++) {
    const scr = E.scramble(25, E.seeded(s));
    assert.strictEqual(E.parseAlg(scr).length, 25);
    const c = at(scr);
    c.apply(E.invertAlg(scr));
    assert.ok(c.isSolved(), scr);
  }
});

test('karıştırma ardışık aynı yüzü içermez ve her rengin 9 çıkartması korunur', () => {
  for (let s = 1; s <= 200; s++) {
    const t = E.parseAlg(E.scramble(20, E.seeded(s)));
    for (let i = 1; i < t.length; i++) assert.notStrictEqual(t[i][0], t[i - 1][0]);
    const str = at(t.join(' ')).toString();
    for (const f of E.FACES) assert.strictEqual([...str].filter((x) => x === f).length, 9);
  }
});

test('parça sayıları: 6 merkez, 12 kenar, 8 köşe', () => {
  const c = new Cube();
  const n = (k) => c.cubies.filter((q) => q.st.length === k).length;
  assert.deepStrictEqual([n(1), n(2), n(3)], [6, 12, 8]);
  assert.strictEqual(c.pieceName(c.findPiece('UFR')).split('-').length, 3);
});

test('sürükleme adlandırması', () => {
  assert.strictEqual(E.nameTurn(0, 1, -1), 'R');
  assert.strictEqual(E.nameTurn(0, 1, 1), "R'");
  assert.strictEqual(E.nameTurn(0, -1, 1), 'L');
  assert.strictEqual(E.nameTurn(0, 0, 1), 'M');
  assert.strictEqual(E.nameTurn(2, 1, -1), 'F');
  assert.strictEqual(E.nameTurn(1, -1, 2), 'D2');
  for (const [ax, ly, q] of [[0, 1, -1], [1, 0, 1], [2, -1, 1], [2, 0, -1]]) {
    const a = new Cube().turn(ax, [ly], q).toString();
    assert.strictEqual(at(E.nameTurn(ax, ly, q)).toString(), a);
  }
});

test('notasyon ayrıştırıcı', () => {
  assert.deepStrictEqual(E.parseAlg("(R U R' U') R2' Rw’"), ['R', 'U', "R'", "U'", "R2'", "r'"]);
  assert.throws(() => E.parseAlg('Q'));
  assert.strictEqual(E.invertAlg("R U2 F'"), "F U2 R'");
});
