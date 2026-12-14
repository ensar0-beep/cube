/**
 * Öğrenci modeli: beceri bilme olasılıkları (Bayesian Knowledge Tracing),
 * aralıklı tekrar (SM-2 türevi, not performanstan otomatik), deneme kayıtları.
 */

export interface Attempt {
  at: number;            // zaman damgası (ms)
  lesson: string;        // ders/sınav/antrenman kimliği
  stage: 'guided' | 'variant' | 'faded' | 'solo' | 'recall' | 'exam' | 'review' | 'train';
  ok: boolean;           // ilk denemede ve ipuçsuz doğru mu
  hints: number;
  ms: number;            // görevi bitirme süresi
  moves?: number;
  optimal?: number;
  errors: string[];      // hata sınıfları
  tags: string[];
}

/* ——— BKT ——— */
const P = { init: 0.1, learn: 0.15, slip: 0.1, guess: 0.2 };
export function bkt(p: number, correct: boolean, guess = P.guess): number {
  const post = correct
    ? (p * (1 - P.slip)) / (p * (1 - P.slip) + (1 - p) * guess)
    : (p * P.slip) / (p * P.slip + (1 - p) * (1 - guess));
  return post + (1 - post) * P.learn;
}
export function updateSkills(skills: Record<string, number>, a: Attempt): Record<string, number> {
  // İpuçlu ya da rehberli denemeler zayıf kanıttır: yalnızca bağımsız aşamalar güncellenir
  if (!['solo', 'exam', 'review', 'recall', 'faded', 'train'].includes(a.stage)) return skills;
  const out = { ...skills };
  const correct = a.ok && a.hints === 0;
  for (const t of a.tags) out[t] = bkt(out[t] ?? P.init, correct);
  return out;
}

/* ——— SM-2 ——— */
export interface SrsItem { ef: number; interval: number; reps: number; due: number; last: number; q: number[] }
export const DAY = 86400000;
export function newSrs(now: number): SrsItem { return { ef: 2.5, interval: 0, reps: 0, due: now + DAY, last: now, q: [] }; }
/** Performanstan kalite notu (0–5): doğruluk, ipucu, hedef süreye oran */
export function quality(acc: number, hints: number, msMedian: number, targetMs: number): number {
  if (acc < 0.5) return 1;
  if (acc < 0.8) return 2;
  if (hints > 0) return 3;
  return msMedian <= targetMs ? 5 : 4;
}
export function review(it: SrsItem, q: number, now: number): SrsItem {
  const n = { ...it, q: [...it.q, q].slice(-10), last: now };
  if (q < 3) { n.reps = 0; n.interval = 1; }
  else {
    n.reps += 1;
    n.interval = n.reps === 1 ? 1 : n.reps === 2 ? 3 : Math.round(it.interval * it.ef);
    n.ef = Math.max(1.3, it.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  }
  n.due = now + n.interval * DAY;
  return n;
}

/* ——— Algoritma ezber durumu ——— */
export type AlgStatus = 0 | 1 | 2 | 3 | 4;
export const ALG_STATUS = ['Öğrenilmedi', 'Öğreniliyor', 'Tekrar gerekli', 'Öğrenildi', 'Otomatikleşti'] as const;
export function algStatus(it: SrsItem | undefined, attempts: Attempt[], now: number): AlgStatus {
  if (!it && !attempts.length) return 0;
  if (!it) return 1;
  if (it.due <= now) return 2;
  const recent = attempts.slice(-8);
  const okRate = recent.filter((a) => a.ok).length / Math.max(1, recent.length);
  const ms = recent.map((a) => a.ms).sort((a, b) => a - b);
  const med = ms[Math.floor(ms.length / 2)] ?? Infinity;
  const spread = ms.length > 3 ? (ms[ms.length - 2] - ms[1]) / med : 1;
  if (it.reps >= 4 && okRate >= 0.95 && spread < 0.35) return 4;
  return it.reps >= 2 && okRate >= 0.85 ? 3 : 1;
}

/* ——— İstatistik ——— */
export function aoN(times: (number | null)[], n: number): number | null {
  if (times.length < n) return null;
  const s = times.slice(-n), cut = n >= 100 ? Math.ceil(n * 0.05) : 1;
  if (s.filter((t) => t == null).length > cut) return Infinity;
  const v = s.map((t) => (t == null ? Infinity : t)).sort((a, b) => a - b).slice(cut, n - cut);
  return v.reduce((a, b) => a + b, 0) / v.length;
}
export function fmtTime(ms: number | null | undefined): string {
  if (ms == null) return '—';
  if (ms === Infinity) return 'DNF';
  const s = ms / 1000; if (s < 60) return s.toFixed(2);
  const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}`;
}
export const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
