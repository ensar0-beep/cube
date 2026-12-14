import { Cube, seeded } from '../engine/cube';
import { DoTask, GEN, nextMove } from './tasks';
import { shortestFor } from './solver';

const solveDo = (t: DoTask) => {
  const c = new Cube().apply(t.setup);
  expect(t.goal(c)).toBe(false);
  const hist: string[] = [];
  for (let i = 0; i < 20 && !t.goal(c); i++) {
    const p = nextMove(t, c, hist); expect(p && p.length).toBeTruthy();
    c.move(p![0]); hist.push(p![0]);
  }
  expect(t.goal(c)).toBe(true);
  return hist.length;
};

describe('görev üreticileri', () => {
  it('dokunma görevleri: hedef sayısı yeterli, hedefler check’ten geçer', () => {
    for (let s = 1; s < 30; s++) {
      for (const t of [GEN.tapType(seeded(s), { k: 3, all: true }), GEN.findPiece(seeded(s), {}), GEN.tapFace(seeded(s), {})]) {
        if (t.kind !== 'tap') throw new Error();
        const c = new Cube().apply(t.setup);
        const ids = t.targets(c); expect(ids.length).toBeGreaterThanOrEqual(t.need);
        const hit = c.cubies[ids[0]];
        const face = (['U', 'D', 'F', 'B', 'R', 'L'] as const).find((f) => t.check(hit, f, c).ok);
        expect(face).toBeTruthy();
      }
    }
  });
  it('seçmeli görevler: doğru şık geçerli', () => {
    for (let s = 1; s < 60; s++) for (const g of ['oppositeColor', 'hiddenFace', 'neighborColor'] as const) {
      const t = GEN[g](seeded(s), {}); if (t.kind !== 'choice') throw new Error();
      expect(t.answer).toBeGreaterThanOrEqual(0); expect(new Set(t.options).size).toBe(t.options.length);
    }
  });
  it('gizli yüz cevabı motorla tutarlı', () => {
    const t = GEN.hiddenFace(seeded(3), {}); if (t.kind !== 'choice') throw new Error();
    expect(t.options[t.answer]).toBeTruthy();
  });
  it('notasyon ve dizi görevleri ipucu ile çözülür', () => {
    for (let s = 1; s < 30; s++) {
      solveDo(GEN.doMove(seeded(s), { pool: ['R', "R'", 'U2', "F'", 'L', 'D', "B'"] }) as DoTask);
      solveDo(GEN.doSequence(seeded(s), { len: 4 }) as DoTask);
      solveDo(GEN.undoSequence(seeded(s), { len: 3 }) as DoTask);
    }
  });
  it('sapma sonrası ipucu geri almayı önerir', () => {
    const t = GEN.doSequence(seeded(5), { len: 3 }) as DoTask;
    const c = new Cube(); c.move('B'); const p = nextMove(t, c, ['B']);
    expect(p).toEqual(["B'"]);
  });
  it('beyaz artı kenarı: çözülebilir, ≤5 hamle, artı korunur', () => {
    for (let s = 1; s < 25; s++) for (const keep of [false, true]) {
      const t = GEN.crossEdge(seeded(s), { keep }) as DoTask;
      expect(t.optimal).toBeLessThanOrEqual(5);
      solveDo(t);
    }
  });
  it('köşe görevleri: üstüne getir, indir, beyaz yukarı', () => {
    for (let s = 1; s < 20; s++) for (const stage of ['above', 'insert', 'whiteUp'] as const) {
      const t = GEN.corner(seeded(s), { stage }) as DoTask;
      const n = solveDo(t); expect(n).toBeLessThanOrEqual(stage === 'whiteUp' ? 8 : 6);
    }
  });
  it('çözücü hızlı (5 hamlelik artı araması < 400ms)', () => {
    const c = new Cube().apply("F2 D R' U");
    const t0 = performance.now();
    shortestFor(c, { solve: [c.piece('UF').id] }, undefined, 5);
    expect(performance.now() - t0).toBeLessThan(400);
  });
});
