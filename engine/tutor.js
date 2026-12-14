/* Cube Academy — öğretmen katmanı: görev üretimi, en kısa yol arama, kademeli ipucu, istatistik, algoritma verisi. */
(function (root) {
  'use strict';
  const E = root.CubeEngine;
  const { Cube } = E;

  /** Sınırlı derinlikte en kısa hareket dizisini bulur (IDDFS). goal(cube) → bool */
  function shortest(cube, goal, moves, maxD = 6) {
    const c = cube.clone(), path = [];
    const dfs = (d, last) => {
      if (goal(c)) return true; if (!d) return false;
      for (const m of moves) {
        if (m[0] === last) continue;
        c.move(m); path.push(m);
        if (dfs(d - 1, m[0])) return true;
        c.move(E.invertMove(m)); path.pop();
      }
      return false;
    };
    for (let d = 0; d <= maxD; d++) if (dfs(d, '')) return path.slice();
    return null;
  }

  /** Beyaz köşe yerleştirme görevi (beyaz alta). */
  const CORNER_SETUPS = ["R U R'", "F' U' F"];
  function cornerTask(rnd = Math.random) {
    const base = CORNER_SETUPS[Math.floor(rnd() * CORNER_SETUPS.length)];
    const k = Math.floor(rnd() * 4);
    const setup = 'z2 ' + E.invertAlg(base) + ' ' + ['', 'U', 'U2', "U'"][k];
    const cube = new Cube().apply(setup);
    const piece = cube.findPiece('UFL'); // z2 sonrası: beyaz-yeşil-turuncu, hedef ön-sağ-alt
    const others = cube.cubies.filter((q) => q.id !== piece.id && q.st.some((x) => x.c === 'U'));
    return {
      setup, pieceId: piece.id,
      title: 'Beyaz-yeşil-turuncu köşeyi yerleştir',
      goal: (c) => c.pieceSolved(c.cubies[piece.id]) && others.every((o) => c.pieceSolved(c.cubies[o.id])),
      moves: ['R', "R'", 'U', "U'", 'U2', 'F', "F'"],
      slot: [1, -1, 1]
    };
  }

  /** Kademeli ipucu merdiveni */
  const HINTS = [
    { k: 'Odak', t: 'Hangi parçaya bakmalısın?' },
    { k: 'Hedef', t: 'Parça nereye gidecek?' },
    { k: 'Yön', t: 'Hangi yöne döndürmelisin?' },
    { k: 'Hareket', t: 'Doğru hareketi göster' }
  ];

  /** csTimer tarzı ortalama: AoN (5 ve 12 için en iyi/en kötü 1'er, 100 için %5) */
  function aoN(times, n) {
    if (times.length < n) return null;
    const s = times.slice(-n), cut = n >= 100 ? Math.ceil(n * 0.05) : 1;
    const dnf = s.filter((t) => t == null).length; if (dnf > cut) return Infinity;
    const v = s.map((t) => (t == null ? Infinity : t)).sort((a, b) => a - b).slice(cut, n - cut);
    return v.reduce((a, b) => a + b, 0) / v.length;
  }
  const fmt = (ms) => {
    if (ms == null) return '—'; if (ms === Infinity) return 'DNF';
    const s = ms / 1000; if (s < 60) return s.toFixed(2);
    const m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0');
  };

  /** Algoritma kütüphanesi (örnek ilerleme verisi ile) */
  const ALGS = [
    { id: 'trig', name: 'Sağ el tetikleyicisi', en: 'Sexy move / right trigger', group: 'Başlangıç', use: 'Beyaz köşeleri yerleştirme; birçok algoritmanın yapı taşı.', alg: "R U R' U'", alts: ["(R U R' U') ×3 — beyaz yukarı bakıyorsa"], finger: "R: sağ bilek · U: sağ işaret parmağı iter · R': bilek geri · U': sol işaret parmağı", status: 4, success: 98, avg: 0.9, last: '12 Ara', next: '19 Ara' },
    { id: 'e2r', name: 'İkinci katman — sağa', en: 'Second layer edge (right)', group: 'Başlangıç', use: 'Üst katmandaki kenarı ön-sağ yuvaya indirir.', alg: "U R U' R' U' F' U F", alts: ["y' U' L' U L U F U' F' (sola simetrik)"], finger: 'Tetikleyici + ön yüz tetikleyicisi; F için sağ başparmak.', status: 3, success: 91, avg: 2.4, last: '11 Ara', next: '15 Ara' },
    { id: 'ycross', name: 'Sarı artı', en: 'Yellow cross (EO)', group: 'Başlangıç', use: 'Sarı nokta, L ya da çizgiden sarı artıya geçiş.', alg: "F R U R' U' F'", alts: ["f R U R' U' f' (L şekli için)"], finger: 'F: sağ işaret parmağı · içte tetikleyici.', status: 2, success: 74, avg: 3.1, last: '10 Ara', next: '13 Ara' },
    { id: 'corner', name: 'Köşe çevirme', en: 'Corner twist', group: 'Başlangıç', use: 'Son katman köşelerini yönlendirir (başlangıç yöntemi).', alg: "R' D' R D", alts: ['(R U R\' U\') — küp ters tutularak'], finger: "R': sağ bilek aşağı · D': sağ yüzük parmağı", status: 1, success: 52, avg: 4.6, last: '13 Ara', next: '13 Ara' },
    { id: 'sune', name: 'Sune', en: 'Sune (OLL 27)', group: '2-look OLL', use: 'Bir sarı köşe yukarı bakıyor, diğerleri saat yönünde.', alg: "R U R' U R U2 R'", alts: ["y' R' U2 R U R' U R (sol el)"], finger: 'Tamamı sağ el: U için işaret parmağı, U2 için iki parmak.', status: 0, success: null, avg: null, last: '—', next: '—' },
    { id: 'tperm', name: 'T-perm', en: 'T permutation (PLL)', group: '2-look PLL', use: 'İki kenar ve iki köşe yer değiştirir; başlıklar yanda.', alg: "R U R' U' R' F R2 U' R' U' R U R' F'", alts: [], finger: "Tetikleyici → R' F (sol işaret F) → R2 sağ bilek.", status: 0, success: null, avg: null, last: '—', next: '—' }
  ];
  const STATUS = ['Öğrenilmedi', 'Öğreniliyor', 'Tekrar gerekli', 'Öğrenildi', 'Otomatikleşti'];

  /** Son katman diyagramı (sarı üstte). Algoritmanın başlangıç durumunu gösterir. */
  function llDiagram(alg, opt = {}) {
    const c = new Cube().apply('z2'); if (alg) c.apply(E.invertAlg(alg));
    const f = c.facelets(), C = root.CubeView ? root.CubeView.COLORS : {};
    const col = (x) => (opt.ollOnly && x !== 'U' ? '#c9cbd1' : C[x] || '#888');
    const s = 20, g = 2, o = 9; let r = '';
    for (let i = 0; i < 9; i++) r += `<rect x="${o + (i % 3) * s + g}" y="${o + Math.floor(i / 3) * s + g}" width="${s - g * 2 + 1}" height="${s - g * 2 + 1}" rx="3" fill="${col(f.U[i])}"/>`;
    // yanlar: B üst (ters sıra), F alt, L sol, R sağ
    const side = (arr, fn) => arr.forEach((x, i) => { const [X, Y, W, H] = fn(i); r += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="2" fill="${col(x)}"/>`; });
    side(f.B.slice(0, 3).reverse(), (i) => [o + i * s + g, 1, s - g * 2 + 1, 6]);
    side(f.F.slice(0, 3), (i) => [o + i * s + g, o + 3 * s + 2, s - g * 2 + 1, 6]);
    side(f.L.slice(0, 3), (i) => [1, o + i * s + g, 6, s - g * 2 + 1]);
    side(f.R.slice(0, 3).reverse(), (i) => [o + 3 * s + 2, o + i * s + g, 6, s - g * 2 + 1]);
    return `<svg viewBox="0 0 ${o * 2 + 3 * s} ${o * 2 + 3 * s}" width="${opt.size || 78}" height="${opt.size || 78}" role="img" aria-label="${opt.label || 'Son katman görünümü'}">${r}</svg>`;
  }

  /** Küp açınımı (net) — fiziksel küp modu ve karıştırma önizlemesi için */
  function netSVG(cube, size = 12) {
    const f = cube.facelets(), C = root.CubeView.COLORS, pos = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
    let r = '';
    for (const [k, [X, Y]] of Object.entries(pos)) f[k].forEach((c, i) => {
      r += `<rect x="${X * 3 * size + (i % 3) * size + X * 2}" y="${Y * 3 * size + Math.floor(i / 3) * size + Y * 2}" width="${size - 1}" height="${size - 1}" rx="1.5" fill="${C[c]}"/>`;
    });
    return `<svg viewBox="0 0 ${12 * size + 8} ${9 * size + 6}" role="img" aria-label="Karıştırmanın açınımı" style="width:100%;height:auto">${r}</svg>`;
  }

  root.Tutor = { shortest, cornerTask, HINTS, aoN, fmt, ALGS, STATUS, llDiagram, netSVG };
})(typeof self !== 'undefined' ? self : this);
