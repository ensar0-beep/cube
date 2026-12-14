import { Cube, MOVES, FACES, invertAlg, nameTurn, parseAlg, scramble, seeded, simplify } from './cube';

const SOLVED = new Cube().toString();
const at = (alg: string) => new Cube().apply(alg);

describe('küp motoru', () => {
  it('çözülmüş başlangıç', () => {
    expect(new Cube().isSolved()).toBe(true);
    expect(SOLVED).toBe('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
  });
  it('R: F→U→B→D', () => {
    const f = at('R').facelets();
    expect([2, 5, 8].map((i) => f.U[i])).toEqual(['F', 'F', 'F']);
    expect([2, 5, 8].map((i) => f.F[i])).toEqual(['D', 'D', 'D']);
    expect([0, 3, 6].map((i) => f.B[i])).toEqual(['U', 'U', 'U']);
  });
  it('U: sağ yüz öne gelir; F: sol yüz üste', () => {
    expect(at('U').facelets().F.slice(0, 3)).toEqual(['R', 'R', 'R']);
    expect(at('F').facelets().U.slice(6, 9)).toEqual(['L', 'L', 'L']);
  });
  it('her hareket: ×4, ters, 2', () => {
    for (const m of Object.keys(MOVES)) {
      expect(at(`${m} ${m} ${m} ${m}`).toString()).toBe(SOLVED);
      expect(at(`${m} ${m}'`).toString()).toBe(SOLVED);
      expect(at(`${m} ${m}`).toString()).toBe(at(`${m}2`).toString());
    }
  });
  it('algoritma periyotları', () => {
    const order = (alg: string) => { const c = new Cube(); for (let i = 1; i <= 200; i++) { c.apply(alg); if (c.isSolved()) return i; } return -1; };
    expect(order("R U R' U'")).toBe(6);
    expect(order("R U R' U R U2 R'")).toBe(6);
    expect(order("R U R' U' R' F R2 U' R' U' R U R' F'")).toBe(2);
    expect(order('R U')).toBe(105);
  });
  it('geniş/orta katman denklikleri', () => {
    expect(at('r').toString()).toBe(at("R M'").toString());
    expect(at('x').toString()).toBe(at("r L'").toString());
    expect(at('f').toString()).toBe(at('F S').toString());
  });
  it('key() küp döndürmesinden bağımsız', () => {
    expect(at('y').key()).toBe(new Cube().key());
    expect(at("z2 R U R'").key()).toBe(at("L D L'").key());
  });
  it('karıştırma + ters = çözülmüş; renk sayısı korunur', () => {
    for (let s = 1; s <= 300; s++) {
      const scr = scramble(25, seeded(s));
      const c = at(scr); for (const f of FACES) expect([...c.toString()].filter((x) => x === f).length).toBe(9);
      c.apply(invertAlg(scr)); expect(c.isSolved()).toBe(true);
    }
  });
  it('nameTurn ve parse', () => {
    expect(nameTurn(0, 1, -1)).toBe('R'); expect(nameTurn(0, 1, 1)).toBe("R'"); expect(nameTurn(0, 0, 1)).toBe('M'); expect(nameTurn(1, -1, 2)).toBe('D2');
    expect(parseAlg("(R U R' U') R2' Rw’")).toEqual(['R', 'U', "R'", "U'", "R2'", "r'"]);
    expect(() => parseAlg('Q')).toThrow();
  });
  it('simplify', () => {
    expect(simplify(['R', 'R'])).toEqual(['R2']);
    expect(simplify(['U', "U'"])).toEqual([]);
    expect(simplify(['R2', 'R'])).toEqual(["R'"]);
  });
});
