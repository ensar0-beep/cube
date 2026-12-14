const test = require('node:test');
const assert = require('node:assert');
global.self = global;
self.CubeEngine = require('../engine/cube-engine.js');
require('../engine/tutor.js');
const { Cube } = self.CubeEngine; const T = self.Tutor;

test('köşe görevi: her varyant çözülebilir ve başlangıçta çözülmemiş', () => {
  for (let s = 1; s <= 40; s++) {
    const task = T.cornerTask(self.CubeEngine.seeded(s));
    const c = new Cube().apply(task.setup);
    assert.ok(!task.goal(c));
    const p = T.shortest(c, task.goal, task.moves, 6);
    assert.ok(p && p.length <= 5, task.setup + ' → ' + p);
    c.apply(p.join(' ')); assert.ok(task.goal(c));
  }
});
test('alternatif yol da hedefe ulaşır (hata sayılmaz)', () => {
  const task = { ...T.cornerTask(() => 0) };
  const c = new Cube().apply(task.setup);
  c.apply("U U'"); // gereksiz ama geçerli
  const p = T.shortest(c, task.goal, task.moves, 6); c.apply(p.join(' '));
  assert.ok(task.goal(c));
});
test('AoN hesapları', () => {
  assert.strictEqual(T.aoN([10, 20, 30, 40, 50], 5), 30);
  assert.strictEqual(T.aoN([10, null, 30, 40, 50], 5), 40);
  assert.strictEqual(T.aoN([null, null, 30, 40, 50], 5), Infinity);
  assert.strictEqual(T.aoN([1, 2, 3], 5), null);
});
test('kütüphanedeki tüm algoritmalar geçerli notasyon', () => {
  for (const a of T.ALGS) assert.ok(self.CubeEngine.parseAlg(a.alg).length > 0);
});
