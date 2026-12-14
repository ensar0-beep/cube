import type { GenRef } from '../tutor/tasks';

export interface Recall { q: string; options: string[]; answer: number; explain: string }
export interface Lesson {
  id: string;
  module: number;
  title: string;
  en: string;
  minutes: number;
  /** 1 · Anlat */
  explain: { title: string; paras: string[]; terms?: [string, string, string][] };
  /** 2 · Göster */
  show: { title: string; paras: string[]; setup?: string; alg?: string; legend?: boolean; callout?: string };
  /** 3 · Birlikte yap (ipucu sınırsız) */
  guided: GenRef & { count: number };
  /** 4 · Benzer ama farklı */
  variant: GenRef & { count: number };
  /** 5 · İpucu azalır: her turdaki ipucu hakkı */
  faded: GenRef & { rounds: number[] };
  /** 6 · Yardımsız */
  solo: { gens: GenRef[]; count: number; targetSec: number };
  recall: Recall[];
  /** 7 · Ölçüm eşikleri */
  mastery: { acc: number; medianSec: number };
  algs?: string[];
}
export interface Exam { id: string; module: number; gens: GenRef[]; count: number; acc: number; targetSec: number }
export interface Module {
  n: number; title: string; en: string; phase: number; summary: string;
  lessons: Lesson[]; exam?: Exam;
}
export const PHASES = ['Temeller', 'Başlangıç yöntemi', 'Akıcılık', 'CFOP', 'Speedcubing'];

const M1: Lesson[] = [
  {
    id: '1.1', module: 1, title: 'Merkez, kenar, köşe', en: 'Center, edge, corner', minutes: 8,
    explain: {
      title: 'Küp 54 çıkartma değil, 26 parçadır',
      paras: [
        'Küpü çözerken tek tek renkli karelerle (**sticker**) değil, onları taşıyan **parçalarla** (*piece*) uğraşırsın. Bir parça hareket ettiğinde bütün renkleri birlikte gider.',
        '**Merkezler birbirine göre hiç yer değiştirmez.** Bu yüzden her yüzün rengini merkezi belirler: beyaz merkez neredeyse beyaz yüz oradadır.',
        '“Beyaz-kırmızı kenarı yerleştir” dediğimizde iki renkli **tek bir parçadan** söz ederiz. Bu ders bitince istediğin parçayı karışık bir küpte birkaç saniyede bulabileceksin.'
      ],
      terms: [['6', 'Merkez', 'Center · 1 renk'], ['12', 'Kenar', 'Edge · 2 renk'], ['8', 'Köşe', 'Corner · 3 renk']]
    },
    show: {
      title: 'Üç parça türünü küpte gör', legend: true, alg: "R U R' U'",
      paras: ['Düğmelerle her türü vurgula ve küpü çevirip arka tarafa da bak.', 'Sonra hamleleri oynat: merkezler yerinde kalır, kenar hep kenar, köşe hep köşe olarak kalır.'],
      callout: 'Bir parça yalnızca kendi türünün yerlerine gidebilir.'
    },
    guided: { gen: 'tapType', o: { k: 3, all: true }, count: 1 },
    variant: { gen: 'findPiece', o: { colors: 'UR' }, count: 1 },
    faded: { gen: 'findPiece', o: {}, rounds: [3, 2, 1, 0] },
    solo: { gens: [{ gen: 'findPiece', o: { types: [2] } }, { gen: 'findPiece', o: { types: [3] } }, { gen: 'findPiece', o: { types: [1, 3] } }], count: 6, targetSec: 6 },
    recall: [
      { q: 'Bir 3×3 küpte kaç kenar parçası vardır?', options: ['6', '8', '12', '24'], answer: 2, explain: '6 merkez + 12 kenar + 8 köşe = 26 parça.' },
      { q: 'Hamleler yapıldıkça merkezlere ne olur?', options: ['Başka yüzlere taşınırlar', 'Birbirlerine göre yerleri değişmez', 'Kenarlarla yer değiştirirler'], answer: 1, explain: 'Bu yüzden merkez, o yüzün rengini belirler.' }
    ],
    mastery: { acc: 0.8, medianSec: 6 }
  },
  {
    id: '1.2', module: 1, title: 'Parçayı renkleriyle bul', en: 'Piece finding', minutes: 7,
    explain: {
      title: 'Önce tür, sonra renk',
      paras: [
        'Karışık bir küpte parça ararken iki adımda düşün: önce **türü** (kaç renk?), sonra **renkleri**.',
        'Beyaz ya da sarı içeren parçaları ararken önce o rengin çıkartmalarını tara. Her beyaz çıkartmanın yanındaki renklere bakmak, bütün küpü taramaktan çok daha hızlıdır.',
        'Bu, ileride “bakarak bir sonraki parçayı bulma” (**lookahead**) becerisinin ilk adımı.'
      ]
    },
    show: { title: 'Tarama stratejisi', setup: "R U F' L2 D B'", legend: true, paras: ['Bu küp karışık. Kenarları vurgula ve beyaz içeren kenarları say: 4 tane olmalı.', 'Küpü çevirerek hepsini bulmaya çalış.'], callout: 'Her renkten 9 çıkartma vardır; beyaz 4 kenarda, 4 köşede ve 1 merkezde bulunur.' },
    guided: { gen: 'findPiece', o: { types: [2] }, count: 2 },
    variant: { gen: 'findPiece', o: { types: [3] }, count: 1 },
    faded: { gen: 'findPiece', o: { types: [2, 3] }, rounds: [2, 1, 1, 0] },
    solo: { gens: [{ gen: 'findPiece', o: { types: [2, 3] } }], count: 8, targetSec: 5 },
    recall: [
      { q: 'Beyaz renk kaç köşe parçasında bulunur?', options: ['2', '4', '6', '8'], answer: 1, explain: 'Beyaz yüzün 4 köşesi var; her biri ayrı bir köşe parçası.' },
      { q: 'Beyaz-yeşil-sarı köşe var mı?', options: ['Evet', 'Hayır'], answer: 1, explain: 'Karşıt renkler (beyaz–sarı) aynı parçada bulunmaz.' }
    ],
    mastery: { acc: 0.85, medianSec: 5 }
  }
];

const M2: Lesson[] = [
  {
    id: '2.1', module: 2, title: 'Karşıt renkler', en: 'Opposite colors', minutes: 5,
    explain: {
      title: 'Üç çift, hiç değişmez',
      paras: ['Standart küpte karşıt renkler sabittir: **beyaz–sarı**, **yeşil–mavi**, **kırmızı–turuncu**.', 'Bu bilgi sayesinde görmediğin yüzün rengini bilirsin: önde yeşil varsa arkada mavi vardır.', 'Bir parça hiçbir zaman karşıt iki rengi birlikte taşımaz. Bu, parça ararken seçenekleri hızla azaltır.'],
      terms: [['W–Y', 'Beyaz–sarı', 'White–Yellow'], ['G–B', 'Yeşil–mavi', 'Green–Blue'], ['R–O', 'Kırmızı–turuncu', 'Red–Orange']]
    },
    show: { title: 'Küpü çevir, çiftleri gör', paras: ['Küpü sürükleyerek her yüze bak. Her merkezin tam karşısındaki merkezi bul.'], callout: 'Açık–koyu eşleşmesi akılda kalır: beyazın karşısı sarı, yeşilin karşısı mavi, kırmızının karşısı turuncu.' },
    guided: { gen: 'oppositeColor', count: 3 },
    variant: { gen: 'hiddenFace', count: 1 },
    faded: { gen: 'hiddenFace', rounds: [2, 1, 1, 0] },
    solo: { gens: [{ gen: 'oppositeColor' }, { gen: 'hiddenFace' }], count: 6, targetSec: 4 },
    recall: [{ q: 'Kırmızının karşısı?', options: ['Turuncu', 'Sarı', 'Mavi', 'Yeşil'], answer: 0, explain: 'Kırmızı–turuncu bir çifttir.' }],
    mastery: { acc: 0.9, medianSec: 4 }
  },
  {
    id: '2.2', module: 2, title: 'Komşu renkler ve düzen', en: 'Color scheme', minutes: 6,
    explain: {
      title: 'Beyaz üstte, yeşil önde: kırmızı sağda',
      paras: ['Renklerin yan yana diziliş sırası da sabittir. Referans tutuş: **beyaz üst, yeşil ön → kırmızı sağ, turuncu sol, mavi arka, sarı alt**.', 'Tüm başlangıç yöntemi bu düzene dayanır: beyaz-kırmızı kenar, beyaz ve kırmızı merkezlerin arasına gider.'],
      terms: [['U', 'Beyaz', 'Üst'], ['F', 'Yeşil', 'Ön'], ['R', 'Kırmızı', 'Sağ']]
    },
    show: { title: 'Referans tutuş', paras: ['Küp şu an referans tutuşta: beyaz üst, yeşil ön, kırmızı sağ. Çevirip doğrula.'], callout: 'Saat yönünde üstten bakınca: yeşil → turuncu → mavi → kırmızı.' },
    guided: { gen: 'neighborColor', count: 3 },
    variant: { gen: 'hiddenFace', count: 1 },
    faded: { gen: 'neighborColor', rounds: [2, 1, 0, 0] },
    solo: { gens: [{ gen: 'neighborColor' }, { gen: 'hiddenFace' }], count: 6, targetSec: 6 },
    recall: [{ q: 'Beyaz üstte, yeşil önde: solda hangi renk var?', options: ['Kırmızı', 'Turuncu', 'Mavi', 'Sarı'], answer: 1, explain: 'Sağ kırmızıysa sol onun karşıtı: turuncu.' }],
    mastery: { acc: 0.85, medianSec: 6 }
  }
];

const M3: Lesson[] = [
  {
    id: '3.1', module: 3, title: 'Yüzlerin adları', en: 'Face names', minutes: 5,
    explain: {
      title: 'Yüzler renge değil, tutuşa göre adlandırılır',
      paras: ['Her yüzün bir harfi vardır: **R** sağ, **L** sol, **U** üst, **D** alt, **F** ön, **B** arka. Harfler İngilizce adlardan gelir.', 'Önemli: **R her zaman sağdaki yüzdür**, rengi ne olursa olsun. Küpü çevirirsen R yüzü de değişir.'],
      terms: [['R', 'Sağ', 'Right'], ['L', 'Sol', 'Left'], ['U', 'Üst', 'Up'], ['D', 'Alt', 'Down'], ['F', 'Ön', 'Front'], ['B', 'Arka', 'Back']]
    },
    show: { title: 'Altı yüz', paras: ['Görünen üç yüz: U (üst), F (ön), R (sağ). Diğer üçünü görmek için küpü çevir.'], callout: 'B yüzü arkadadır, sana bakmaz. Bu yüzden ileride en az kullanılan yüz olacak.' },
    guided: { gen: 'tapFace', count: 3 },
    variant: { gen: 'tapFace', count: 2 },
    faded: { gen: 'tapFace', rounds: [2, 1, 0, 0] },
    solo: { gens: [{ gen: 'tapFace' }], count: 6, targetSec: 3 },
    recall: [{ q: 'D harfi hangi yüzü belirtir?', options: ['Sağ', 'Alt', 'Arka', 'Ön'], answer: 1, explain: 'D = Down = alt.' }],
    mastery: { acc: 0.9, medianSec: 3 }
  },
  {
    id: '3.2', module: 3, title: 'Saat yönünde çevirme', en: 'Clockwise turns', minutes: 7,
    explain: {
      title: 'Harf tek başına: o yüzü saat yönünde çevir',
      paras: ['**R** demek “sağ yüzü saat yönünde 90° çevir” demektir. Saat yönü, **o yüze karşıdan bakıyormuş gibi** belirlenir.', 'Bu yüzden R yukarı doğru, L ise aşağı doğru döner: ikisi de kendi yüzlerine göre saat yönünde.'],
      terms: [['R', 'Sağ, saat yönü', 'ön sütun yukarı'], ['U', 'Üst, saat yönü', 'ön sıra sola'], ['F', 'Ön, saat yönü', 'üst sıra sağa']]
    },
    show: { title: 'R, U ve F', alg: 'R U F L D B', paras: ['Altı temel hareketi yavaşça izle. Okların yönüne dikkat et.'], callout: 'L ve D, R ve U’nun ayna görüntüsüdür; yön, yüze göre düşünülür.' },
    guided: { gen: 'doMove', o: { pool: ['R', 'U', 'F'] }, count: 3 },
    variant: { gen: 'doMove', o: { pool: ['L', 'D', 'B'] }, count: 2 },
    faded: { gen: 'doMove', o: { pool: ['R', 'U', 'F', 'L', 'D'] }, rounds: [3, 2, 1, 0] },
    solo: { gens: [{ gen: 'doMove', o: { pool: ['R', 'U', 'F', 'L', 'D', 'B'] } }], count: 6, targetSec: 3 },
    recall: [{ q: 'R hareketinde ön yüzün sağ sütunu nereye gider?', options: ['Yukarı', 'Aşağı', 'Sola', 'Sağa'], answer: 0, explain: 'R saat yönündedir: sağ yüze karşıdan bakınca ön sütun yukarı çıkar.' }],
    mastery: { acc: 0.85, medianSec: 3 }
  },
  {
    id: '3.3', module: 3, title: 'Ters ve çift hareketler', en: "Prime (') and double (2)", minutes: 7,
    explain: {
      title: "Kesme işareti ters, 2 çift demek",
      paras: ["**R'** (“R prime” ya da “R ters”): sağ yüzü saat yönünün tersine çevir. **R2**: iki kez çevir (180°); yönü önemli değil.", "En sık hata R ile R'yi karıştırmaktır. Hareketi yapmadan önce kendine sor: “ön sütun yukarı mı, aşağı mı gidecek?”"],
      terms: [["R'", 'Ters', 'Prime / counter-clockwise'], ['R2', 'Çift', 'Double / 180°']]
    },
    show: { title: "R, R' ve R2", alg: "R R' R2", paras: ['Üç hareketi sırayla izle: R yukarı, R\' aşağı, R2 yarım tur.'] },
    guided: { gen: 'doMove', o: { pool: ["R'", "U'", "F'"] }, count: 3 },
    variant: { gen: 'doMove', o: { pool: ['R2', 'U2', "L'", "D'"] }, count: 2 },
    faded: { gen: 'doMove', o: { pool: ["R'", "U'", "F'", "L'", 'R2', 'U2'] }, rounds: [3, 2, 1, 0] },
    solo: { gens: [{ gen: 'doMove', o: { pool: ["R'", "U'", "F'", "L'", "D'", 'R2', 'U2', 'F2', 'R', 'U'] } }], count: 8, targetSec: 3 },
    recall: [{ q: "U' hareketinde ön yüzün üst sırası nereye gider?", options: ['Sola', 'Sağa', 'Yukarı', 'Aşağı'], answer: 1, explain: "U öndeki sırayı sola götürür; U' tersine, sağa." }],
    mastery: { acc: 0.85, medianSec: 3 }
  }
];

const M4: Lesson[] = [
  {
    id: '4.1', module: 4, title: 'Diziyi oku ve uygula', en: 'Reading sequences', minutes: 7,
    explain: { title: 'Dizi, soldan sağa okunan hareketlerdir', paras: ['“R U R\' U\'” dört hareketlik bir **dizidir** (*sequence*). Soldan sağa, birer birer uygulanır.', 'Her hareketten sonra küpü aynı tutuşta bırak. Küpü elinde döndürürsen R ve F’nin anlamı değişir ve dizi bozulur.'] },
    show: { title: 'Bir dizi', alg: "R U R' U'", paras: ['Diziyi yavaşça izle ve her harfi okla eşleştir.'] },
    guided: { gen: 'doSequence', o: { len: 3 }, count: 2 },
    variant: { gen: 'doSequence', o: { len: 4 }, count: 1 },
    faded: { gen: 'doSequence', o: { len: 4 }, rounds: [2, 1, 1, 0] },
    solo: { gens: [{ gen: 'doSequence', o: { len: 5 } }], count: 4, targetSec: 10 },
    recall: [{ q: 'Bir dizi uygularken küpün tutuşu ne olmalı?', options: ['Her hamleden sonra çevrilmeli', 'Sabit kalmalı', 'Önemli değil'], answer: 1, explain: 'Tutuş değişirse harflerin anlamı da değişir.' }],
    mastery: { acc: 0.8, medianSec: 10 }
  },
  {
    id: '4.2', module: 4, title: 'Diziyi geri al', en: 'Inverse sequences', minutes: 7,
    explain: { title: 'Sondan başa, ters yönde', paras: ['Bir diziyi geri almak için **son hareketten başlarsın** ve her hareketin tersini yaparsın.', '“R U F” dizisinin tersi “F\' U\' R\'” olur. Bu beceri, yanlış bir hamleyi düzeltmeni ve algoritmaların nasıl çalıştığını anlamanı sağlar.'] },
    show: { title: 'Gidiş ve dönüş', alg: "R U F F' U' R'", paras: ['Önce dizi, sonra tersi: küp başladığı yere döner.'] },
    guided: { gen: 'undoSequence', o: { len: 2 }, count: 2 },
    variant: { gen: 'undoSequence', o: { len: 3 }, count: 1 },
    faded: { gen: 'undoSequence', o: { len: 3 }, rounds: [2, 1, 1, 0] },
    solo: { gens: [{ gen: 'undoSequence', o: { len: 4 } }], count: 4, targetSec: 12 },
    recall: [{ q: "R U' F2 dizisinin tersi hangisi?", options: ["F2 U R'", "R' U F2", "F2 U' R", "R' U' F2"], answer: 0, explain: "Sondan başa: F2 (kendisinin tersi), U' → U, R → R'." }],
    mastery: { acc: 0.8, medianSec: 12 }
  },
  {
    id: '4.3', module: 4, title: 'Tetikleyici: R U R\' U\'', en: 'Right trigger', minutes: 6, algs: ['trig'],
    explain: { title: 'İlk “kelimen”', paras: ['**R U R\' U\'** o kadar sık kullanılır ki tek bir kelime gibi öğrenilir (*sexy move*, sağ tetikleyici).', 'Altı kez arka arkaya yaparsan küp başladığı yere döner. Yani bu dizi küpü bozar ama **kontrollü** bozar. Algoritmaların hepsi böyle çalışır.', 'Parmaklar: R sağ bilek, U sağ işaret parmağı iter, R\' bilek geri, U\' sol işaret parmağı.'] },
    show: { title: 'Altı tekrar = başa dönüş', alg: "R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'", paras: ['Altı tekrarı izle: sonunda küp çözülmüş olur.'] },
    guided: { gen: 'doSequence', o: { alg: "R U R' U'" }, count: 2 },
    variant: { gen: 'doSequence', o: { alg: "R U R' U' R U R' U'" }, count: 1 },
    faded: { gen: 'doSequence', o: { alg: "R U R' U'" }, rounds: [2, 1, 0, 0] },
    solo: { gens: [{ gen: 'doSequence', o: { alg: "R U R' U'" } }], count: 5, targetSec: 4 },
    recall: [{ q: "R U R' U' kaç kez tekrarlanınca küp başa döner?", options: ['2', '4', '6', '12'], answer: 2, explain: 'Altı tekrar: bu dizinin “periyodu” 6’dır.' }],
    mastery: { acc: 0.8, medianSec: 4 }
  }
];

const M5: Lesson[] = [
  {
    id: '5.1', module: 5, title: 'Kenarı merkezle eşleştir', en: 'Cross edge', minutes: 9,
    explain: {
      title: 'Beyaz artı: dört kenar, iki koşul',
      paras: ['İlk hedef üst yüzde **beyaz artı**: beyaz merkezin çevresinde dört beyaz kenar.', 'Her kenar için **iki koşul** var: beyaz yüzü yukarı bakacak ve diğer rengi yandaki aynı renk merkezle eşleşecek.', 'Algoritma yok: kenarı bul, nerede olduğuna bak, birkaç hamlede yerine getir. Öğretmen her durumda en kısa yolu bilir ama sana önce yalnızca **neye bakman gerektiğini** söyler.']
    },
    show: { title: 'Bir kenar yerine gidiyor', setup: "F2", alg: 'F2', paras: ['Beyaz-yeşil kenar altta, beyazı aşağı bakıyor. F2 onu yukarı, yeşil merkezin üstüne taşır.'], callout: 'Alt katmandaki kenarı önce kendi rengindeki merkezin altına getir (D ile), sonra iki kez çevir.' },
    guided: { gen: 'crossEdge', o: { keep: false }, count: 2 },
    variant: { gen: 'crossEdge', o: { keep: false }, count: 1 },
    faded: { gen: 'crossEdge', o: { keep: false }, rounds: [4, 3, 2, 0] },
    solo: { gens: [{ gen: 'crossEdge', o: { keep: false } }], count: 4, targetSec: 25 },
    recall: [{ q: 'Bir artı kenarı ne zaman doğru yerindedir?', options: ['Beyaz yukarı baktığında', 'Diğer rengi merkezle eşleştiğinde', 'İkisi birlikte sağlandığında'], answer: 2, explain: 'İki koşul birlikte: beyaz yukarı ve yan renk eşleşik.' }],
    mastery: { acc: 0.75, medianSec: 25 }
  },
  {
    id: '5.2', module: 5, title: 'Artıyı bozmadan ekle', en: 'Cross, preserving', minutes: 10,
    explain: { title: 'Yerleşmiş kenarları koru', paras: ['Son kenarları eklerken önceki kenarları bozmak çok kolay: üst yüzü çeviren her U hareketi hepsini birlikte döndürür.', 'Kural: üst katmanı çevirdiysen **geri çevirmeyi unutma** ya da kenarı alttan getir.', 'Bozarsan hata sayılmaz; öğretmen hangi kenarın bozulduğunu gösterir.'] },
    show: { title: 'Bozup geri yapma', setup: "U' R' U F'", alg: "F U' R U", paras: ['Beyaz-yeşil kenar yerinde ama ters: beyazı öne bakıyor. F kenarı yana indirir, U\' diğer kenarları kenara çeker, R kenarı beyaz yukarı gelecek şekilde yerleştirir, U artıyı geri döndürür.'], callout: 'Bir şeyi bozduğun anda onu nasıl geri getireceğini düşün: “aç, koy, kapat”.' },
    guided: { gen: 'crossEdge', o: { keep: true }, count: 2 },
    variant: { gen: 'crossEdge', o: { keep: true }, count: 1 },
    faded: { gen: 'crossEdge', o: { keep: true }, rounds: [4, 3, 1, 0] },
    solo: { gens: [{ gen: 'crossEdge', o: { keep: true } }], count: 4, targetSec: 30 },
    recall: [{ q: 'U hareketi artıya ne yapar?', options: ['Hiçbir şey', 'Kenarları merkezlerden ayırır', 'Beyazı aşağı çevirir'], answer: 1, explain: 'U dört kenarı birlikte döndürür; merkezlerle eşleşme bozulur.' }],
    mastery: { acc: 0.75, medianSec: 30 }
  }
];

const M6: Lesson[] = [
  {
    id: '6.1', module: 6, title: 'Köşeyi yuvanın üstüne getir', en: 'Corner positioning', minutes: 6,
    explain: { title: 'Artı tamam: küpü çevir, beyaz alta', paras: ['Artıyı bitirdikten sonra küpü ters çevir: **beyaz artı alta** gelir. Köşeler artık alttan doldurulur.', 'Bir köşe, renklerinin merkezleriyle buluştuğu yuvaya gider. Beyaz-yeşil-turuncu köşe, **yeşil ve turuncu merkezlerin arasındaki** alt köşeye.', 'İlk adım: köşeyi U ile **yuvasının tam üstüne** getirmek.'] },
    show: { title: 'Yuvanın üstü', setup: "z2 R U' R' U", alg: "U'", paras: ['Köşe üst katmanda. U\' ile ön-sağ-üst konuma, yuvasının tam üstüne gelir.'] },
    guided: { gen: 'corner', o: { stage: 'above' }, count: 2 },
    variant: { gen: 'corner', o: { stage: 'above' }, count: 1 },
    faded: { gen: 'corner', o: { stage: 'above' }, rounds: [3, 2, 1, 0] },
    solo: { gens: [{ gen: 'corner', o: { stage: 'above' } }], count: 4, targetSec: 6 },
    recall: [{ q: 'Beyaz-kırmızı-mavi köşenin yuvası nerede?', options: ['Kırmızı ve mavi merkezlerin arasında, beyaz katmanda', 'Sarı yüzde', 'Kırmızı ve yeşilin arasında'], answer: 0, explain: 'Köşe, kendi üç renginin merkezlerinin buluştuğu yere gider.' }],
    mastery: { acc: 0.85, medianSec: 6 }
  },
  {
    id: '6.2', module: 6, title: 'Köşeyi yerine indir', en: 'Corner insertion', minutes: 9, algs: ['kose-sag', 'kose-on'],
    explain: { title: 'Aç, koy, kapat', paras: ['Köşe yuvasının üstündeyken: **R U R\'**. R yuvayı yukarı kaldırır, U köşeyi içine taşır, R\' yuvayı geri indirir.', 'Beyaz öne bakıyorsa aynı fikrin ön yüz versiyonu: **F\' U\' F**.', 'Hangisinin gerektiğini beyaz çıkartmanın yönü söyler: beyaz sağa bakıyorsa R U R\', öne bakıyorsa F\' U\' F.'] },
    show: { title: 'R U R\'', setup: "z2 R U' R'", alg: "R U R'", paras: ['Yavaşça izle: alttaki beyaz katman bir an bozulur ve geri gelir.'], callout: 'Algoritma bozar ama geri yapar: R ile açılan yuva R\' ile kapanır.' },
    guided: { gen: 'corner', o: { stage: 'insert' }, count: 2 },
    variant: { gen: 'corner', o: { stage: 'insert' }, count: 1 },
    faded: { gen: 'corner', o: { stage: 'insert' }, rounds: [4, 3, 1, 0] },
    solo: { gens: [{ gen: 'corner', o: { stage: 'insert' } }], count: 4, targetSec: 12 },
    recall: [{ q: "Beyaz öne bakıyorsa hangi dizi?", options: ["R U R'", "F' U' F", "R U2 R'"], answer: 1, explain: "Beyaz öne bakarken ön yüz versiyonu: F' U' F." }],
    mastery: { acc: 0.8, medianSec: 12 }
  },
  {
    id: '6.3', module: 6, title: 'Beyaz yukarı bakıyorsa', en: 'White facing up', minutes: 9, algs: ['kose-ust'],
    explain: { title: 'Önce yana çevir, sonra indir', paras: ['Beyaz yukarı bakıyorsa tek indirme yetmez. **R U2 R\'** köşeyi çevirip beyazı yana getirir.', 'Sonra artık bildiğin durum: **U\' R U R\'**. Toplam: R U2 R\' U\' R U R\'.'] },
    show: { title: 'İki parçalı çözüm', setup: "z2 R U' R' U R U2 R'", alg: "R U2 R' U' R U R'", paras: ['Önce çevirme, sonra indirme.'] },
    guided: { gen: 'corner', o: { stage: 'whiteUp' }, count: 2 },
    variant: { gen: 'corner', o: { stage: 'whiteUp' }, count: 1 },
    faded: { gen: 'corner', o: { stage: 'whiteUp' }, rounds: [4, 2, 1, 0] },
    solo: { gens: [{ gen: 'corner', o: { stage: 'whiteUp' } }, { gen: 'corner', o: { stage: 'insert' } }], count: 4, targetSec: 15 },
    recall: [{ q: "R U2 R' ne işe yarar?", options: ['Köşeyi yuvaya indirir', 'Beyazı yukarıdan yana çevirir', 'Artıyı çözer'], answer: 1, explain: 'Beyaz yukarı bakan köşeyi, indirilebilir bir duruma getirir.' }],
    mastery: { acc: 0.75, medianSec: 15 }
  }
];

const exam = (n: number, gens: GenRef[], count: number, acc: number, targetSec: number): Exam => ({ id: `S${n}`, module: n, gens, count, acc, targetSec });

export const MODULES: Module[] = [
  { n: 1, phase: 0, title: 'Küp anatomisi', en: 'Cube anatomy', summary: 'Merkez, kenar, köşe; parça bulma.', lessons: M1, exam: exam(1, [{ gen: 'findPiece', o: { types: [2, 3] } }, { gen: 'tapType', o: { k: 1, scrambled: true } }], 6, 0.85, 6) },
  { n: 2, phase: 0, title: 'Renklerin ilişkisi', en: 'Color scheme', summary: 'Karşıt ve komşu renkler.', lessons: M2, exam: exam(2, [{ gen: 'hiddenFace' }, { gen: 'neighborColor' }, { gen: 'oppositeColor' }], 6, 0.85, 6) },
  { n: 3, phase: 0, title: 'Yönler ve notasyon', en: 'Notation', summary: "R L U D F B, ters ('), çift (2).", lessons: M3, exam: exam(3, [{ gen: 'tapFace' }, { gen: 'doMove', o: { pool: ['R', "R'", 'U', "U'", 'F', "F'", 'L', "D'", 'R2', 'U2'] } }], 8, 0.85, 3) },
  { n: 4, phase: 0, title: 'Hareket dizileri', en: 'Move sequences', summary: 'Okuma, geri alma, tetikleyici.', lessons: M4, exam: exam(4, [{ gen: 'doSequence', o: { len: 5 } }, { gen: 'undoSequence', o: { len: 4 } }], 4, 0.75, 14) },
  { n: 5, phase: 1, title: 'Beyaz artı', en: 'White cross', summary: 'Dört kenar, iki koşul, algoritmasız.', lessons: M5, exam: exam(5, [{ gen: 'crossEdge', o: { keep: true } }], 4, 0.75, 30) },
  { n: 6, phase: 1, title: 'Beyaz köşeler', en: 'First layer corners', summary: "Yuvanın üstü, R U R', beyaz yukarı.", lessons: M6, exam: exam(6, [{ gen: 'corner', o: { stage: 'insert' } }, { gen: 'corner', o: { stage: 'whiteUp' } }], 4, 0.75, 15) },
  ...([
    [7, 1, 'İkinci katman', 'Second layer'], [8, 1, 'Sarı artı', 'Yellow cross'], [9, 1, 'Son katmanı tamamlama', 'Last layer'], [10, 1, 'İlk bağımsız çözüm', 'First solve'],
    [11, 2, 'Başlangıç yönteminde hızlanma', 'Beginner speed-up'], [12, 2, 'Intuitive F2L', 'Intuitive F2L'], [13, 2, '2-look OLL', '2-look OLL'], [14, 2, '2-look PLL', '2-look PLL'],
    [15, 3, 'Full PLL', 'Full PLL'], [16, 3, 'Full OLL', 'Full OLL'], [17, 3, 'Finger tricks', 'Finger tricks'],
    [18, 4, 'Lookahead', 'Lookahead'], [19, 4, 'Cross planning', 'Cross planning'], [20, 4, 'Turn efficiency', 'Turn efficiency'], [21, 4, 'İleri seviye speedcubing', 'Advanced']
  ] as [number, number, string, string][]).map(([n, phase, title, en]) => ({ n, phase, title, en, summary: 'Hazırlanıyor', lessons: [] }))
];

export const ALL_LESSONS: Lesson[] = MODULES.flatMap((m) => m.lessons);
export const lessonById = (id: string) => ALL_LESSONS.find((l) => l.id === id);
export const examById = (id: string) => MODULES.find((m) => m.exam?.id === id)?.exam;
/** Ders + sınav sırası (kilit zinciri) */
export const SEQUENCE: string[] = MODULES.flatMap((m) => [...m.lessons.map((l) => l.id), ...(m.exam ? [m.exam.id] : [])]);
