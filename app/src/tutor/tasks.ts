import {
  COLOR_NAME, Cube, Cubie, FACE_NAME, FACE_NAME_EN, Face, OPPOSITE, Rng, Vec, faceOf, invertAlg, moveParts, parseAlg, pick, pieceName, pieceType, scramble
} from '../engine/cube';
import { FACE_MOVES, Goal, Mini, shortestFor } from './solver';

/* ——— Görev türleri ——— */
export interface View { vx: number; vy: number }
interface Base {
  /** Talimat (kısa, kalın kısım ** ile) */
  prompt: string;
  /** Küp başlangıç durumu */
  setup: string;
  view?: View;
  /** Beceri etiketleri: öğrenci modeli için */
  tags: string[];
  /** 1. ve 2. kademe ipucu metinleri */
  hints: [string, string];
}
export interface TapTask extends Base {
  kind: 'tap';
  /** Kaç farklı doğru hedef bulunmalı (ör. 8 köşe) */
  need: number;
  /** Dokunulan parça/yüz doğru mu? Değilse hata sınıfı ve açıklama */
  check: (c: Cubie, face: Face, cube: Cube) => { ok: boolean; key?: string; msg: string; err?: string };
  /** Hedef parça kimlikleri (3. ve 4. kademe vurgu için) */
  targets: (cube: Cube) => number[];
  /** 3. kademede vurgulanacak aday bölge */
  candidates?: (cube: Cube) => number[];
}
export interface DoTask extends Base {
  kind: 'do';
  goal: (cube: Cube) => boolean;
  /** Çözücü tabanlı ipucu için hedef (yoksa expected dizisi kullanılır) */
  solver?: { goal: (cube: Cube) => Goal; moves: string[]; maxD: number };
  /** Beklenen dizi (notasyon görevleri): ipucu bu diziden ilerler */
  expected?: string;
  focus?: (cube: Cube) => number[];
  slot?: Vec;
  /** Hareket düğmeleri */
  pad: string[];
  /** En kısa çözüm uzunluğu (verimlilik ölçümü) */
  optimal: number;
}
export interface ChoiceTask extends Base {
  kind: 'choice';
  options: string[];
  answer: number;
  explain: string;
  showCube: boolean;
}
export type Task = TapTask | DoTask | ChoiceTask;

const lc = (s: string) => s.toLocaleLowerCase('tr-TR');
const colorName = (f: Face) => lc(COLOR_NAME[f]);
const shuffle = <T,>(a: T[], rnd: Rng) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const TYPE_RULE: Record<number, string> = { 1: 'Merkezin tek rengi vardır ve yüzün ortasındadır.', 2: 'Kenarın iki rengi vardır; iki yüzün arasında durur.', 3: 'Köşenin üç rengi vardır; üç yüzün birleştiği yerdedir.' };
const ALL_FACES: Face[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/* ——— Modül 1: anatomi ——— */
export function tapType(rnd: Rng, o: { k: 1 | 2 | 3; all?: boolean; scrambled?: boolean }): TapTask {
  const setup = o.scrambled ? scramble(18, rnd) : '';
  const name = pieceType({ st: Array(o.k) } as unknown as Cubie);
  const ids = (cube: Cube) => cube.cubies.filter((c) => c.st.length === o.k).map((c) => c.id);
  const need = o.all ? { 1: 6, 2: 12, 3: 8 }[o.k] : 1;
  return {
    kind: 'tap', setup, need, tags: ['parca-turu'],
    prompt: o.all ? `**${need} ${name}** parçasının hepsine dokun. Arkadakiler için küpü çevir.` : `Bir **${name}** parçasına dokun.`,
    hints: [TYPE_RULE[o.k], o.k === 3 ? 'Her yüzün dört köşesi var: üst yüzde 4, alt yüzde 4.' : o.k === 2 ? 'Her yüzün kenar ortalarında 4 kenar parçası var.' : 'Her yüzün tam ortasına bak.'],
    targets: ids, candidates: ids,
    check: (c) => c.st.length === o.k
      ? { ok: true, key: String(c.id), msg: `Doğru: ${pieceName(c)} ${name}.` }
      : { ok: false, err: 'parca-turu', msg: `Bu bir ${pieceType(c)}: ${c.st.length} rengi var. Aradığın parçanın ${o.k} rengi olmalı.` }
  };
}
export function findPiece(rnd: Rng, o: { types?: number[]; colors?: string } = {}): TapTask {
  const setup = scramble(20, rnd);
  const ref = new Cube();
  const pool = ref.cubies.filter((c) => (o.types || [1, 2, 3]).includes(c.st.length));
  const want = o.colors ? ref.piece(o.colors) : pick(pool, rnd);
  const id = want.id, k = want.st.length, name = `${pieceName(want)} ${pieceType(want)}`;
  const hasWhite = want.st.some((s) => s.c === 'U'), hasYellow = want.st.some((s) => s.c === 'D');
  return {
    kind: 'tap', setup, need: 1, tags: ['parca-bulma'],
    prompt: `Bul: **${name}**`,
    hints: [TYPE_RULE[k], hasWhite ? 'Önce beyaz çıkartmaları tara; her birinin yanındaki renklere bak.' : hasYellow ? 'Önce sarı çıkartmaları tara; her birinin yanındaki renklere bak.' : `Önce ${colorName(want.st[0].c)} çıkartmaları tara.`],
    targets: () => [id],
    candidates: (cube) => cube.cubies.filter((c) => c.st.length === k).map((c) => c.id),
    check: (c) => c.id === id
      ? { ok: true, key: String(c.id), msg: `Buldun: ${name}.` }
      : { ok: false, err: c.st.length !== k ? 'parca-turu' : 'renk-cifti', msg: c.st.length !== k ? `Bu bir ${pieceType(c)}. Aradığın parçanın ${k} rengi var.` : `Bu ${pieceName(c)} ${pieceType(c)}. Tür doğru, renkler farklı.` }
  };
}

/* ——— Modül 2: renkler ——— */
export function oppositeColor(rnd: Rng): ChoiceTask {
  const f = pick(ALL_FACES, rnd);
  const ans = OPPOSITE[f];
  const opts = shuffle([ans, ...shuffle(ALL_FACES.filter((x) => x !== f && x !== ans), rnd).slice(0, 3)], rnd);
  return {
    kind: 'choice', setup: '', showCube: false, tags: ['renk-karsit'],
    prompt: `**${COLOR_NAME[f]}** merkezin tam karşısında hangi renk var?`,
    options: opts.map((x) => COLOR_NAME[x]), answer: opts.indexOf(ans),
    explain: 'Karşıt çiftler sabittir: beyaz–sarı, yeşil–mavi, kırmızı–turuncu.',
    hints: ['Karşıt renkler üç çifttir ve hiç değişmez.', 'Açık renk karşısında koyu tonu: beyaz–sarı; yeşil–mavi; kırmızı–turuncu.']
  };
}
const ROTS = ['', 'y', 'y2', "y'", 'x', "x'", 'x2', 'z', "z'", 'x y', "x' y'", 'z y2', 'x2 y', "z y'", 'x y2', "z' y"];
export function hiddenFace(rnd: Rng): ChoiceTask {
  const rot = pick(ROTS, rnd);
  const cube = new Cube().apply(rot);
  const cen = cube.centers();
  const colorAt = (face: Face) => (Object.keys(cen) as Face[]).find((k) => cen[k] === face)!;
  const ask = pick<Face>(['B', 'L', 'D'], rnd);
  const ans = colorAt(ask);
  const opts = shuffle([ans, ...shuffle(ALL_FACES.filter((x) => x !== ans), rnd).slice(0, 3)], rnd);
  const vis = ({ B: 'F', L: 'R', D: 'U' } as Record<Face, Face>)[ask];
  return {
    kind: 'choice', setup: rot, showCube: true, tags: ['renk-karsit', 'renk-komsu'],
    prompt: `Küpü çevirmeden söyle: **${FACE_NAME[ask]} yüzün** rengi ne?`,
    options: opts.map((x) => COLOR_NAME[x]), answer: opts.indexOf(ans),
    explain: `${FACE_NAME[ask][0].toLocaleUpperCase('tr-TR') + FACE_NAME[ask].slice(1)} yüz, ${FACE_NAME[vis]} yüzün karşısıdır. ${COLOR_NAME[colorAt(vis)]} merkezin karşısı ${lc(COLOR_NAME[ans])}.`,
    hints: [`Görünmeyen yüz, gördüğün bir yüzün tam karşısında: ${FACE_NAME[vis]} yüze bak.`, `${COLOR_NAME[colorAt(vis)]} merkezin karşıt rengi hangisi?`]
  };
}
/** Beyaz üstte, X önde → sağdaki renk? (renk düzeni) */
export function neighborColor(rnd: Rng): ChoiceTask {
  // 24 yönelimden birini bul: üst ve ön renklerini seç
  const up = pick(ALL_FACES, rnd);
  const fronts = ALL_FACES.filter((f) => f !== up && f !== OPPOSITE[up]);
  const front = pick(fronts, rnd);
  let found: Cube | null = null;
  for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) {
    const c = new Cube().apply(`${a} ${b}`); const cen = c.centers();
    const at = (face: Face) => (Object.keys(cen) as Face[]).find((k) => cen[k] === face);
    if (at('U') === up && at('F') === front) found = c;
  }
  const cen = found!.centers();
  const ans = (Object.keys(cen) as Face[]).find((k) => cen[k] === 'R')!;
  const opts = shuffle([ans, OPPOSITE[ans], ...shuffle(ALL_FACES.filter((x) => x !== ans && x !== OPPOSITE[ans] && x !== up && x !== front), rnd).slice(0, 1), up].slice(0, 4), rnd);
  return {
    kind: 'choice', setup: '', showCube: false, tags: ['renk-komsu'],
    prompt: `${COLOR_NAME[up]} üstte, ${lc(COLOR_NAME[front])} önde tutuyorsun. **Sağ yüzün** rengi ne?`,
    options: opts.map((x) => COLOR_NAME[x]), answer: opts.indexOf(ans),
    explain: `Standart düzende beyaz üst, yeşil ön iken sağ kırmızıdır. Diğer tüm yönler bu düzenden çevrilerek bulunur. Cevap: ${lc(COLOR_NAME[ans])}.`,
    hints: ['Sağ ve sol renkler karşıt çifttir; seçenek iki renge iner.', 'Referans: beyaz üst, yeşil ön → kırmızı sağ, turuncu sol.']
  };
}

/* ——— Modül 3: notasyon ——— */
export function tapFace(rnd: Rng): TapTask {
  const f = pick(ALL_FACES, rnd);
  return {
    kind: 'tap', setup: '', need: 1, tags: ['notasyon-yuz'],
    prompt: `**${f}** yüzündeki herhangi bir kareye dokun.`,
    hints: [`${f} = ${FACE_NAME_EN[f]} = ${FACE_NAME[f]} yüz. Renge göre değil, küpü tuttuğun yöne göre adlandırılır.`, f === 'L' || f === 'B' || f === 'D' ? 'Bu yüz şu an görünmüyor: küpü sürükleyerek çevir.' : 'Bu yüz şu an görünüyor.'],
    targets: (cube) => cube.cubies.filter((c) => c.pos[{ U: 1, D: 1, R: 0, L: 0, F: 2, B: 2 }[f]] === ({ U: 1, D: -1, R: 1, L: -1, F: 1, B: -1 }[f])).map((c) => c.id),
    check: (_c, face) => face === f ? { ok: true, key: 'face', msg: `Doğru: ${f}, ${FACE_NAME[f]} yüz.` } : { ok: false, err: OPPOSITE[f] === face ? 'karsit-yuz' : 'yanlis-yuz', msg: `Bu ${face} (${FACE_NAME[face]}) yüz.${OPPOSITE[f] === face ? ' Tam karşısı!' : ''}` }
  };
}
const layerIds = (cube: Cube, tok: string) => { const p = moveParts(tok); return cube.cubies.filter((c) => p.layers.includes(c.pos[p.axis])).map((c) => c.id); };
/** Tek hareket yap: R / R' / R2 … */
export function doMove(rnd: Rng, o: { pool: string[] }): DoTask {
  const t = pick(o.pool, rnd);
  const target = new Cube().apply(t).key();
  const { times } = moveParts(t);
  const dir = times === 2 ? 'iki kez (180°)' : times === 1 ? 'saat yönünde' : 'saat yönünün tersine';
  return {
    kind: 'do', setup: '', tags: [times === 1 ? 'notasyon-yon' : times === 2 ? 'notasyon-cift' : 'notasyon-ters'],
    prompt: `Hareketi yap: **${t}**`,
    hints: [`${t[0]} = ${FACE_NAME[t[0] as Face]} yüz, ${dir}. Yönü o yüze karşıdan bakarak düşün.`, 'Vurgulanan katmanı çevireceksin.'],
    goal: (c) => c.key() === target, expected: t, focus: (c) => layerIds(c, t), pad: padFor(t), optimal: 1
  };
}
function padFor(t: string | string[]): string[] {
  const faces = [...new Set((Array.isArray(t) ? t : parseAlg(t)).map((x) => x[0]))];
  const base = ['R', 'U', 'F', 'L', 'D', 'B'].filter((f) => faces.includes(f) || faces.length < 3);
  const extra = ['R', 'U', 'F'].filter((f) => !base.includes(f));
  return [...base, ...extra].slice(0, 3).flatMap((f) => [f, f + "'"]);
}
/** Dizi uygula */
export function doSequence(rnd: Rng, o: { len: number; alg?: string }): DoTask {
  const alg = o.alg || randSeq(rnd, o.len);
  const target = new Cube().apply(alg).key();
  return {
    kind: 'do', setup: '', tags: ['dizi-okuma'],
    prompt: `Diziyi uygula: **${alg}**`,
    hints: ['Soldan sağa, birer birer. Her harften sonra küpü aynı tutuşta bırak.', 'Kaçıncı harftesin? Hamle geçmişine bak.'],
    goal: (c) => c.key() === target, expected: alg, pad: padFor(alg), optimal: parseAlg(alg).length
  };
}
/** Diziyi geri al: küp verilen diziyle karıştırıldı, ters diziyi bul */
export function undoSequence(rnd: Rng, o: { len: number }): DoTask {
  const alg = randSeq(rnd, o.len);
  return {
    kind: 'do', setup: alg, tags: ['dizi-ters'],
    prompt: `Küpe **${alg}** uygulandı. Küpü çözülmüş hâline döndür.`,
    hints: ['Son yapılan hareketi ilk geri al: diziyi sondan başa, ters yönde oku.', `İlk hareketin: ${parseAlg(alg).slice(-1)[0]} hareketinin tersi.`],
    goal: (c) => c.isSolved(), expected: invertAlg(alg), pad: padFor(alg), optimal: parseAlg(alg).length
  };
}
function randSeq(rnd: Rng, n: number): string {
  return scramble(n, rnd, ['R', 'U', 'F', 'L']).split(' ').map((t) => (t.endsWith('2') && rnd() < 0.6 ? t[0] : t)).join(' ');
}

/* ——— Modül 5: beyaz artı (beyaz üstte) ——— */
const WHITE_EDGES = ['UF', 'UR', 'UB', 'UL'];
const CROSS_INSERTS = ['F2', 'F', "F'", 'D F2', "D' F2", 'D2 F2', "R F", "L' F'", "F U' R U", "F' U' R U", "U' R U", "U L' U'", "F2 D R F' R'", "R' F R", "L F' L'"];
const CROSS_MOVES = FACE_MOVES.filter((m) => m[0] !== 'B');
export function crossEdge(rnd: Rng, o: { keep: boolean }): DoTask {
  const which = Math.floor(rnd() * 4);
  const ys = ['', 'y', 'y2', "y'"][which], yi = ['', "y'", 'y2', 'y'][which];
  // UF kenarını hedefleyen ekleme dizilerinin tersi, y ile başka kenara taşınır
  for (let tries = 0; tries < 40; tries++) {
    const ins = pick(CROSS_INSERTS, rnd);
    const setup = `${ys} ${invertAlg(ins)} ${pick(['', 'D', "D'", 'D2'], rnd)} ${yi}`.replace(/\s+/g, ' ').trim();
    const c = new Cube().apply(setup);
    // y ile döndürülmüş hedef: hangi kenar bozulduysa o hedeftir
    const broken = WHITE_EDGES.map((e) => c.piece(e)).filter((q) => !c.pieceSolved(q));
    if (broken.length !== 1) continue;
    const tgt = broken[0];
    const keepIds = o.keep ? WHITE_EDGES.map((e) => c.piece(e).id).filter((id) => id !== tgt.id) : [];
    const sol = shortestFor(c, { solve: [tgt.id, ...keepIds] }, CROSS_MOVES, 5);
    if (!sol || !sol.length) continue;
    const other = tgt.st.find((s) => s.c !== 'U')!.c;
    return {
      kind: 'do', setup, tags: o.keep ? ['arti-koru', 'arti-kenar'] : ['arti-kenar'],
      prompt: o.keep ? `**Beyaz-${colorName(other)} kenarı** yerine koy. Diğer üç kenar bozulmadan kalsın.` : `**Beyaz-${colorName(other)} kenarı** beyaz merkezin yanına, ${colorName(other)} merkezle eşleşecek şekilde koy.`,
      hints: [`Beyaz-${colorName(other)} kenarı bul. Beyaz yüzü nereye bakıyor?`, `Hedef: üst yüzde, ${colorName(other)} merkezin hemen üstü. Beyaz yukarı, ${colorName(other)} yandaki merkezle aynı tarafa bakmalı.`],
      goal: (cb) => { const cen = cb.centers(); return [tgt.id, ...keepIds].every((id) => cb.pieceSolved(cb.cubies[id], cen)); },
      solver: { goal: () => ({ solve: [tgt.id, ...keepIds] }), moves: CROSS_MOVES, maxD: 5 },
      focus: () => [tgt.id], slot: tgt.home,
      pad: ['F', "F'", 'F2', 'U', "U'", 'R', "R'", 'L', "L'", 'D', "D'"], optimal: sol.length
    };
  }
  return crossEdge(rnd, o);
}

/* ——— Modül 6: beyaz köşeler (beyaz altta: z2) ——— */
const FIRST_LAYER = (c: Cube) => c.cubies.filter((q) => q.st.some((s) => s.c === 'U') && q.st.length > 1).map((q) => q.id);
const CORNER_SETUPS: Record<string, string[]> = { above: ["R U R'", "F' U' F"], insert: ["R U R'", "F' U' F"], whiteUp: ["R U2 R' U' R U R'"] };
export function corner(rnd: Rng, o: { stage: 'above' | 'insert' | 'whiteUp' }): DoTask {
  const base = pick(CORNER_SETUPS[o.stage], rnd);
  const k = Math.floor(rnd() * 4);
  const setup = `z2 ${invertAlg(base)} ${['', 'U', 'U2', "U'"][o.stage === 'above' ? (k || 1) : k]}`.trim();
  const cube = new Cube().apply(setup);
  const piece = cube.piece('UFL'); // z2 sonrası hedef: ön-sağ-alt
  const keep = FIRST_LAYER(cube).filter((id) => id !== piece.id);
  const slot: Vec = [1, -1, 1];
  if (o.stage === 'above') {
    const above = (P: Mini[]) => P[0].pos[0] === 1 && P[0].pos[1] === 1 && P[0].pos[2] === 1;
    const sol = shortestFor(cube, { solve: [], track: [piece.id], extra: above }, ['U', "U'", 'U2'], 2)!;
    return {
      kind: 'do', setup, tags: ['kose-konum'],
      prompt: '**Beyaz-yeşil-turuncu köşeyi**, yerleşeceği yuvanın tam üstüne getir. Yalnızca U kullan.',
      hints: ['Köşenin renklerine bak: yeşil ve turuncu. Bu iki merkezin buluştuğu köşe yuvası nerede?', 'Hedef: ön-sağ-üst konum. U ile üst katmanı çevir.'],
      goal: (c) => { const p = c.cubies[piece.id]; return p.pos.join() === '1,1,1'; },
      solver: { goal: () => ({ solve: [], track: [piece.id], extra: above }), moves: ['U', "U'", 'U2'], maxD: 2 },
      focus: () => [piece.id], slot: [1, 1, 1], pad: ['U', "U'", 'U2'], optimal: sol.length
    };
  }
  const moves = o.stage === 'whiteUp' ? ['R', "R'", 'U', "U'", 'U2'] : ['R', "R'", 'U', "U'", 'U2', 'F', "F'"];
  const maxD = o.stage === 'whiteUp' ? 8 : 6;
  const sol = shortestFor(cube, { solve: [piece.id, ...keep] }, moves, maxD);
  return {
    kind: 'do', setup, tags: o.stage === 'whiteUp' ? ['kose-beyaz-ust', 'kose-indir'] : ['kose-indir'],
    prompt: o.stage === 'whiteUp'
      ? '**Beyaz yukarı bakan köşeyi** ön-sağ-alt yuvaya yerleştir. Önce beyazı yana çevir, sonra indir.'
      : '**Beyaz-yeşil-turuncu köşeyi** alttaki ön-sağ yuvaya yerleştir. Beyaz katman bozulmadan kalsın.',
    hints: [o.stage === 'whiteUp' ? 'Beyaz yukarı bakıyorsa tek indirme yetmez: R U2 R\' ile köşeyi yana çevirirsin.' : 'Köşenin beyaz yüzü hangi yöne bakıyor: sağa mı, öne mi?', 'Hedef: alt katmanda, yeşil ve turuncu merkezlerin arasındaki ön-sağ köşe.'],
    goal: (c) => { const cen = c.centers(); return [piece.id, ...keep].every((id) => c.pieceSolved(c.cubies[id], cen)); },
    solver: { goal: () => ({ solve: [piece.id, ...keep] }), moves, maxD },
    focus: () => [piece.id], slot, pad: moves, optimal: sol ? sol.length : 7
  };
}

/* ——— Kayıt ——— */
/** Algoritma tekrarı (beyaz altta, sarı üstte: z2): başlangıç durumu verilir, algoritmayla çözülür (başka geçerli yollar da kabul) */
export function algDrill(_rnd: Rng, o: { alg: string; use?: string }): DoTask {
  const toks = parseAlg(o.alg);
  return {
    kind: 'do', setup: 'z2 ' + invertAlg(o.alg), tags: ['algoritma'],
    prompt: 'Bu durumu algoritmayla çöz' + (o.use ? `: ${o.use}` : '.'),
    hints: ['Durumu tanı: hangi algoritma bu başlangıcı çözer?', `İlk hamle: ${toks[0]}`],
    goal: (c) => c.isSolved(), expected: o.alg, pad: padFor(o.alg), optimal: toks.length
  };
}

export type GenId = 'algDrill' | 'tapType' | 'findPiece' | 'oppositeColor' | 'hiddenFace' | 'neighborColor' | 'tapFace' | 'doMove' | 'doSequence' | 'undoSequence' | 'crossEdge' | 'corner';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GEN: Record<GenId, (rnd: Rng, o: any) => Task> = {
  algDrill, tapType, findPiece, oppositeColor, hiddenFace, neighborColor, tapFace, doMove, doSequence, undoSequence, crossEdge, corner
};
export interface GenRef { gen: GenId; o?: Record<string, unknown> }
export const makeTask = (g: GenRef, rnd: Rng): Task => GEN[g.gen](rnd, g.o || {});

/* ——— Sıradaki hamle (ipucu 3–4) ——— */
export function nextMove(task: DoTask, cube: Cube, history: string[]): string[] | null {
  if (task.solver) return shortestFor(cube, task.solver.goal(cube), task.solver.moves, task.solver.maxD);
  if (task.expected) {
    const exp = parseAlg(task.expected);
    // Hamle geçmişi beklenen dizinin öneki mi? (aynı durum karşılaştırması)
    const base = new Cube().apply(task.setup);
    for (let i = exp.length; i >= 0; i--) {
      const s = base.clone().apply(exp.slice(0, i).join(' '));
      if (s.key() === cube.key()) return exp.slice(i);
    }
    // Sapma: son hamleyi geri almak en kısa yol
    if (history.length) return [invertMoveSafe(history[history.length - 1])];
  }
  return null;
}
function invertMoveSafe(t: string) { const p = moveParts(t); return p.times === 2 ? p.base + '2' : p.times === 1 ? p.base + "'" : p.base; }

/** Hatalı hamleyi sınıflandır (notasyon görevlerinde) */
export function classifyMove(expected: string | undefined, made: string): string | null {
  if (!expected) return null;
  const e = moveParts(expected), m = moveParts(made);
  if (e.base === m.base && e.times !== m.times) return e.times === 2 || m.times === 2 ? 'notasyon-cift' : 'ters-yon';
  if (OPPOSITE[e.base as Face] === m.base) return 'karsit-yuz';
  if (e.base !== m.base) return 'yanlis-yuz';
  return null;
}
export const faceOfVec = faceOf;
