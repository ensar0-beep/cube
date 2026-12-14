import { aoN, bkt, quality, review, newSrs, DAY, algStatus } from './learner';

describe('öğrenci modeli', () => {
  it('BKT: doğru cevap olasılığı artırır, yanlış azaltır', () => {
    expect(bkt(0.3, true)).toBeGreaterThan(0.3);
    expect(bkt(0.9, false)).toBeLessThan(0.9);
    let p = 0.1; for (let i = 0; i < 6; i++) p = bkt(p, true); expect(p).toBeGreaterThan(0.95);
  });
  it('SM-2: başarı aralığı uzatır, başarısızlık sıfırlar', () => {
    let it = newSrs(0);
    it = review(it, 5, 0); expect(it.interval).toBe(1);
    it = review(it, 5, DAY); expect(it.interval).toBe(3);
    it = review(it, 4, 4 * DAY); expect(it.interval).toBeGreaterThan(3);
    it = review(it, 1, 10 * DAY); expect(it.interval).toBe(1); expect(it.reps).toBe(0);
  });
  it('kalite notu', () => {
    expect(quality(1, 0, 1000, 2000)).toBe(5);
    expect(quality(1, 0, 3000, 2000)).toBe(4);
    expect(quality(1, 2, 1000, 2000)).toBe(3);
    expect(quality(0.4, 0, 1000, 2000)).toBe(1);
  });
  it('AoN', () => {
    expect(aoN([10, 20, 30, 40, 50], 5)).toBe(30);
    expect(aoN([10, null, 30, 40, 50], 5)).toBe(40);
    expect(aoN([null, null, 30, 40, 50], 5)).toBe(Infinity);
    expect(aoN([1, 2], 5)).toBe(null);
  });
  it('algoritma durumu', () => {
    expect(algStatus(undefined, [], 0)).toBe(0);
    const it = { ...newSrs(0), due: -1 }; expect(algStatus(it, [], 0)).toBe(2);
  });
});
