import { Cube, Face, MOVES, Vec, faceOf, moveParts, rotVec } from '../engine/cube';

/**
 * Hedefe yönelik en kısa yol araması (IDDFS).
 * Yalnızca ilgili parçaları izler: hedefteki parçalar (çözülecek ve korunacak).
 * Merkezlerin sabit kaldığı varsayılır (yalnızca yüz hareketleri: R L U D F B).
 */
interface Mini { pos: Vec; m: [Vec, Vec, Vec]; st: { n: Vec; c: Face }[] }

export const FACE_MOVES = ['R', "R'", 'R2', 'L', "L'", 'L2', 'U', "U'", 'U2', 'D', "D'", 'D2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
const OPP: Record<string, string> = { R: 'L', L: 'R', U: 'D', D: 'U', F: 'B', B: 'F' };

export function solvedPieces(cube: Cube, ids: number[]): boolean {
  const cen = cube.centers();
  return ids.every((id) => cube.pieceSolved(cube.cubies[id], cen));
}

export interface Goal {
  /** Merkezlere göre çözülmüş olması gereken parçalar */
  solve: number[];
  /** Ek koşulda kullanılacak, çözülmesi gerekmeyen parçalar */
  track?: number[];
  /** Ek koşul: izlenen parçalar (solve + track sırasıyla) üzerinde */
  extra?: (pieces: Mini[]) => boolean;
}

/** Hedefi sağlayan en kısa yüz hareketi dizisi; bulunamazsa null. */
export function shortestFor(cube: Cube, goal: Goal, moves: string[] = FACE_MOVES, maxD = 6): string[] | null {
  for (const t of moves) if (!'RLUDFB'.includes(t[0])) throw new Error('Arama yalnızca yüz hareketleri ile çalışır');
  const cen = cube.centers();
  const ids = [...goal.solve, ...(goal.track || [])];
  const P: Mini[] = ids.map((id) => { const c = cube.cubies[id]; return { pos: [...c.pos] as Vec, m: c.m.map((v) => [...v]) as [Vec, Vec, Vec], st: c.st }; });
  const nSolve = goal.solve.length;
  const done = () => {
    for (let i = 0; i < nSolve; i++) { const p = P[i]; for (const s of p.st) if (faceOf(wn(p, s.n)) !== cen[s.c]) return false; }
    return goal.extra ? goal.extra(P) : true;
  };
  const parts = moves.map((t) => ({ t, ...moveParts(t) }));
  const path: string[] = [];
  const turn = (axis: 0 | 1 | 2, layers: number[], q: number) => {
    for (const p of P) if (layers.includes(p.pos[axis])) { p.pos = rotVec(p.pos, axis, q); p.m = p.m.map((v) => rotVec(v, axis, q)) as [Vec, Vec, Vec]; }
  };
  const dfs = (d: number, last: string): boolean => {
    if (done()) return true;
    if (!d) return false;
    for (const mv of parts) {
      const f = mv.t[0];
      if (f === last) continue;
      if (OPP[f] === last && f < last) continue; // karşıt yüzler bağımsız: tek sıra yeter
      turn(mv.axis, mv.layers, mv.q); path.push(mv.t);
      if (dfs(d - 1, f)) return true;
      turn(mv.axis, mv.layers, -mv.q); path.pop();
    }
    return false;
  };
  for (let d = 0; d <= maxD; d++) if (dfs(d, '')) return path.slice();
  return null;
}
function wn(p: Mini, n: Vec): Vec {
  const r: Vec = [0, 0, 0];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) r[k] += p.m[i][k] * n[i];
  return r;
}
/** Mini parçanın konumu, extra koşullarında kullanmak için */
export const miniPos = (p: Mini): Vec => p.pos;
export const miniColorFace = (p: Mini, c: Face): Face | null => { const s = p.st.find((x) => x.c === c); return s ? faceOf(wn(p, s.n)) : null; };
export type { Mini };

/** Bir hareketin hangi yüze ait olduğunu ve yönünü açıklar (ipucu ve hata sınıflandırma için) */
export function describeMove(t: string): { face: string; dir: 'saat' | 'ters' | 'çift' } {
  const { times } = moveParts(t);
  return { face: t[0], dir: times === 2 ? 'çift' : times === 1 ? 'saat' : 'ters' };
}
export const isFaceMove = (t: string) => t[0] in MOVES && 'RLUDFB'.includes(t[0]);
