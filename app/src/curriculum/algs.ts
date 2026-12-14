export interface Alg {
  id: string;
  name: string;
  en: string;
  group: string;
  use: string;
  alg: string;
  alts: string[];
  finger: string;
  /** Hangi dersle açılır; yoksa ilgili modülün adı */
  unlockedBy?: string;
  lockedUntil?: number;
  /** Durum görünümü: 'll' son katman (sarı üst), 'f2l' beyaz altta yan görünüm */
  view: 'll' | 'f2l';
}

export const ALGS: Alg[] = [
  { id: 'trig', name: 'Sağ el tetikleyicisi', en: 'Right trigger / sexy move', group: 'Temel', view: 'f2l', unlockedBy: '4.3',
    use: 'Birçok algoritmanın yapı taşı; 6 tekrarda küp başa döner.', alg: "R U R' U'", alts: ["L' U' L U (sol el)"],
    finger: "R: sağ bilek yukarı · U: sağ işaret parmağı iter · R': bilek geri · U': sol işaret parmağı" },
  { id: 'kose-sag', name: 'Köşe indirme · sağ', en: 'Corner insert (right)', group: 'Başlangıç', view: 'f2l', unlockedBy: '6.2',
    use: 'Köşe yuvasının üstünde, beyaz sağa bakıyor.', alg: "R U R'", alts: ["U R U' R' (beyaz öndeyken, ters köşe)"],
    finger: "R: bilek · U: sağ işaret parmağı · R': bilek geri" },
  { id: 'kose-on', name: 'Köşe indirme · ön', en: 'Corner insert (front)', group: 'Başlangıç', view: 'f2l', unlockedBy: '6.2',
    use: 'Köşe yuvasının üstünde, beyaz öne bakıyor.', alg: "F' U' F", alts: ["y' R' U' R"],
    finger: "F': sağ başparmak çeker · U': sol işaret parmağı · F: sağ işaret parmağı" },
  { id: 'kose-ust', name: 'Beyaz yukarı köşe', en: 'White-up corner', group: 'Başlangıç', view: 'f2l', unlockedBy: '6.3',
    use: 'Köşe yuvanın üstünde, beyaz yukarı bakıyor.', alg: "R U2 R' U' R U R'", alts: ["(R U R' U') ×3"],
    finger: 'U2: sağ işaret + orta parmak, iki ardışık itiş.' },
  { id: 'e2-sag', name: 'İkinci katman · sağa', en: 'Second layer (right)', group: 'Başlangıç', view: 'f2l', lockedUntil: 7,
    use: 'Üstteki kenarı ön-sağ yuvaya indirir.', alg: "U R U' R' U' F' U F", alts: [], finger: 'Tetikleyici + ön tetikleyici.' },
  { id: 'sari-arti', name: 'Sarı artı', en: 'Yellow cross (EO)', group: 'Başlangıç', view: 'll', lockedUntil: 8,
    use: 'Sarı nokta, L ya da çizgiden sarı artıya.', alg: "F R U R' U' F'", alts: ["f R U R' U' f'"], finger: 'F sağ işaret parmağı; içte tetikleyici.' },
  { id: 'sune', name: 'Sune', en: 'Sune (OLL 27)', group: '2-look OLL', view: 'll', lockedUntil: 13,
    use: 'Bir sarı köşe yukarı bakıyor, diğerleri saat yönünde.', alg: "R U R' U R U2 R'", alts: ["y' R' U2 R U R' U R"], finger: 'Tamamı sağ el.' },
  { id: 'tperm', name: 'T-perm', en: 'T permutation (PLL)', group: '2-look PLL', view: 'll', lockedUntil: 14,
    use: 'İki kenar ve iki köşe yer değiştirir.', alg: "R U R' U' R' F R2 U' R' U' R U R' F'", alts: [], finger: "Tetikleyici → R' F → R2." }
];
export const algById = (id: string) => ALGS.find((a) => a.id === id);
