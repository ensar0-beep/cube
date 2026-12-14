import { Cube } from '../engine/cube';
import { stageReached } from '../tutor/stages';
import { algDrill, nextMove } from '../tutor/tasks';
import { ALGS } from '../curriculum/algs';
import { fresh } from '../storage/store';
import { dailyPlan, itemState, nextItem } from './plan';

describe('aşama algılama', () => {
  it('çözülmüş = 5, D çevrilmiş = 4, R = 0', () => {
    expect(stageReached(new Cube())).toBe(5);
    expect(stageReached(new Cube().apply('D'))).toBe(4);
    expect(stageReached(new Cube().apply('R'))).toBe(0);
    expect(stageReached(new Cube().apply("z2 F R U R' U' F'"))).toBeLessThan(5);
  });
  it('küp döndürmesinden bağımsız', () => { expect(stageReached(new Cube().apply('D x y'))).toBe(4); });
});
describe('algoritma tekrarı', () => {
  it.each(ALGS.map((a) => [a.id, a.alg]))('%s kendi başlangıcını çözer ve ipucu ilk hamleyi verir', (_id, alg) => {
    const t = algDrill(Math.random, { alg });
    const c = new Cube().apply(t.setup);
    expect(t.goal(c)).toBe(false);
    expect(nextMove(t, c, [])![0]).toBe(alg.split(' ')[0]);
    expect(t.goal(c.apply(alg))).toBe(true);
  });
});
describe('kilit zinciri ve plan', () => {
  it('ilk ders açık, ikincisi kilitli; ustalıkla açılır', () => {
    const s = fresh();
    expect(itemState(s, '1.1')).toBe('open');
    expect(itemState(s, '1.2')).toBe('locked');
    s.lessons['1.1'] = { status: 'mastered', runs: 1 };
    expect(itemState(s, '1.2')).toBe('open');
    expect(nextItem(s)).toBe('1.2');
  });
  it('yeni kullanıcının planında ilk ders var', () => {
    const p = dailyPlan(fresh());
    expect(p[0].kind).toBe('lesson');
    expect(p[0].ref).toBe('1.1');
  });
});
