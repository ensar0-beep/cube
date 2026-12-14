import { Cube, invertAlg, isValidAlg, seeded } from '../engine/cube';
import { ALL_LESSONS, MODULES, SEQUENCE, lessonById } from './index';
import { ALGS } from './algs';
import { makeTask } from '../tutor/tasks';

const whiteEdgesOk = (c: Cube) => ['UF', 'UR', 'UB', 'UL'].every((e) => c.pieceSolved(c.piece(e)));
const firstLayerOk = (c: Cube) => c.cubies.filter((q) => q.st.some((s) => s.c === 'U')).every((q) => c.pieceSolved(q));

describe('müfredat', () => {
  it('benzersiz kimlikler, sıra zinciri', () => {
    expect(new Set(SEQUENCE).size).toBe(SEQUENCE.length);
    expect(SEQUENCE[0]).toBe('1.1');
  });
  it('tüm dizi ve kurulumlar geçerli notasyon', () => {
    for (const l of ALL_LESSONS) {
      if (l.show.setup) expect(isValidAlg(l.show.setup)).toBe(true);
      if (l.show.alg) expect(isValidAlg(l.show.alg)).toBe(true);
      for (const r of l.recall) expect(r.answer).toBeLessThan(r.options.length);
    }
    for (const a of ALGS) expect(isValidAlg(a.alg)).toBe(true);
  });
  it('her dersin tüm üreticileri görev üretir', () => {
    for (const l of ALL_LESSONS) for (const g of [l.guided, l.variant, l.faded, ...l.solo.gens]) for (let s = 1; s < 4; s++) expect(makeTask(g, seeded(s))).toBeTruthy();
    for (const m of MODULES) if (m.exam) for (const g of m.exam.gens) expect(makeTask(g, seeded(1))).toBeTruthy();
  });
  it('gösterim dizileri anlattıkları işi yapıyor', () => {
    const s51 = lessonById('5.1')!.show; const a = new Cube().apply(s51.setup!); expect(whiteEdgesOk(a)).toBe(false); a.apply(s51.alg!); expect(whiteEdgesOk(a)).toBe(true);
    const s52 = lessonById('5.2')!.show; const b = new Cube().apply(s52.setup!); expect(whiteEdgesOk(b)).toBe(false); b.apply(s52.alg!); expect(whiteEdgesOk(b)).toBe(true);
    for (const id of ['6.2', '6.3']) { const s = lessonById(id)!.show; const c = new Cube().apply(s.setup!); expect(firstLayerOk(c)).toBe(false); c.apply(s.alg!); expect(firstLayerOk(c)).toBe(true); }
    const s61 = lessonById('6.1')!.show; const d = new Cube().apply(s61.setup! + ' ' + s61.alg!); expect(d.cubies[d.piece('UFL').id].pos).toEqual([1, 1, 1]);
  });
  it('kütüphane algoritmaları kendi durumlarını çözer', () => {
    for (const a of ALGS) { const c = new Cube().apply('z2 ' + invertAlg(a.alg)); c.apply(a.alg); expect(c.isSolved()).toBe(true); }
  });
});
