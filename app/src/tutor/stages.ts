import { Cube, Face } from '../engine/cube';

/** Başlangıç yöntemi aşamaları (sanal küpte otomatik ölçülür). Beyaz üstte ya da altta olabilir: merkezlere göre. */
export const STAGES = ['Beyaz artı', 'İlk katman', 'İkinci katman', 'Sarı artı', 'Çözüm'] as const;
const has = (c: { st: { c: Face }[] }, f: Face) => c.st.some((s) => s.c === f);

/** Kaç aşama tamamlandı? (0–5) Aşamalar sırayla sayılır. */
export function stageReached(cube: Cube): number {
  const cen = cube.centers();
  const pcs = cube.cubies;
  const solved = (f: (c: (typeof pcs)[number]) => boolean) => pcs.filter(f).every((c) => cube.pieceSolved(c, cen));
  if (cube.isSolved()) return 5;
  if (!solved((c) => c.st.length === 2 && has(c, 'U'))) return 0;
  if (!solved((c) => c.st.length === 3 && has(c, 'U'))) return 1;
  if (!solved((c) => c.st.length === 2 && !has(c, 'U') && !has(c, 'D'))) return 2;
  const yellowUp = pcs.filter((c) => c.st.length === 2 && has(c, 'D')).every((c) => cube.faceOfColor(c, 'D') === cen.D);
  return yellowUp ? 4 : 3;
}
