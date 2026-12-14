/** Türetilmiş ilerleme: kilitler, sıradaki adım, günlük plan, zayıf noktalar. Saf işlevler. */
import { MODULES, SEQUENCE, examById, lessonById } from '../curriculum';
import type { AppState } from '../storage/store';
import { dayKey } from '../storage/store';
import { ALGS } from '../curriculum/algs';

export type ItemState = 'mastered' | 'open' | 'locked';
export const isMastered = (s: AppState, id: string) => s.lessons[id]?.status === 'mastered';
export function itemState(s: AppState, id: string): ItemState {
  if (isMastered(s, id)) return 'mastered';
  const i = SEQUENCE.indexOf(id);
  return SEQUENCE.slice(0, i).every((x) => isMastered(s, x)) ? 'open' : 'locked';
}
export const nextItem = (s: AppState): string | null => SEQUENCE.find((id) => !isMastered(s, id)) ?? null;
export const itemTitle = (id: string) => {
  const l = lessonById(id); if (l) return `${l.id} · ${l.title}`;
  const e = examById(id); return e ? `Modül ${e.module} sınavı` : id;
};
export const moduleOf = (id: string) => lessonById(id)?.module ?? examById(id)?.module ?? 0;
export const modulesDone = (s: AppState) => MODULES.filter((m) => (m.lessons.length || m.exam) && m.lessons.every((l) => isMastered(s, l.id)) && (!m.exam || isMastered(s, m.exam.id))).map((m) => m.n);

export const ERR_LABEL: Record<string, string> = {
  'parca-turu': 'Parça türünü karıştırma (kenar/köşe)',
  'renk-cifti': 'Renk çiftini karıştırma',
  'karsit-yuz': 'Karşıt yüzü karıştırma',
  'yanlis-yuz': 'Yanlış yüz',
  'ters-yon': "Yön karıştırma (R ↔ R')",
  'notasyon-cift': 'Çift hamle (2) karıştırma',
  'secim': 'Yanlış seçenek',
  'sapma': 'Diziden sapma',
  'uzun-yol': 'Gereğinden uzun çözüm'
};

/** Son denemelerdeki hata sınıfları (sayıya göre) */
export function weakErrors(s: AppState, n = 120) {
  const cnt: Record<string, number> = {};
  for (const a of s.attempts.slice(-n)) for (const e of a.errors) cnt[e] = (cnt[e] || 0) + 1;
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]);
}
/** Ustalaşılmış dersler içinde en zayıfı: son denemelerde başarı oranı en düşük */
export function weakestLesson(s: AppState): string | null {
  const rate: Record<string, [number, number]> = {};
  for (const a of s.attempts.slice(-150)) {
    if (!lessonById(a.lesson) || !isMastered(s, a.lesson)) continue;
    const r = (rate[a.lesson] ||= [0, 0]); r[1]++; if (a.ok) r[0]++;
  }
  const list = Object.entries(rate).filter(([, [, t]]) => t >= 3).map(([id, [ok, t]]) => [id, ok / t] as const).sort((a, b) => a[1] - b[1]);
  return list.length && list[0][1] < 0.9 ? list[0][0] : null;
}
export function dueItems(s: AppState, now = Date.now()) {
  return Object.entries(s.srs).filter(([, it]) => it.due <= now).sort((a, b) => a[1].due - b[1].due).map(([k]) => k);
}
export const algUnlocked = (s: AppState, id: string) => {
  const a = ALGS.find((x) => x.id === id)!;
  if (a.unlockedBy) return isMastered(s, a.unlockedBy);
  return modulesDone(s).includes(a.lockedUntil!);
};

export interface PlanItem { id: string; kind: 'review' | 'alg' | 'lesson' | 'exam' | 'practice' | 'timer' | 'done'; title: string; sub: string; min: number; ref: string }
/** Bugünün planı (dailyMin dakikaya sığacak şekilde) */
export function dailyPlan(s: AppState, now = Date.now()): PlanItem[] {
  const out: PlanItem[] = [];
  const due = dueItems(s, now);
  const lessonsDue = due.filter((k) => k.startsWith('L:')).slice(0, 3);
  const algsDue = due.filter((k) => k.startsWith('A:'));
  if (lessonsDue.length) out.push({ id: 'tekrar', kind: 'review', title: 'Isınma: aralıklı tekrar', sub: lessonsDue.map((k) => itemTitle(k.slice(2)).split(' · ')[1] || k).join(', '), min: 3 * lessonsDue.length, ref: lessonsDue.join(',') });
  if (algsDue.length) out.push({ id: 'alg', kind: 'alg', title: 'Algoritma tekrarı', sub: `${algsDue.length} algoritma`, min: Math.min(5, 1 + algsDue.length), ref: algsDue.join(',') });
  const nx = nextItem(s);
  if (nx) {
    const l = lessonById(nx);
    if (l) out.push({ id: 'ders', kind: 'lesson', title: (s.lessons[nx] ? 'Devam: ' : 'Yeni ders: ') + l.title, sub: `${l.id} · ${l.en} · ~${l.minutes} dk`, min: l.minutes, ref: nx });
    else if (/^S\d+$/.test(nx)) out.push({ id: 'sinav', kind: 'exam', title: `Modül ${moduleOf(nx)} sınavı`, sub: 'Yardımsız; geçince sonraki modül açılır', min: 4, ref: nx });
  } else out.push({ id: 'bitti', kind: 'done', title: 'Hazır modüllerin hepsi tamam', sub: 'Yeni modüller hazırlanıyor; bu arada tekrar et.', min: 0, ref: '' });
  const weak = weakestLesson(s);
  if (weak) out.push({ id: 'odak', kind: 'practice', title: 'Odaklı pratik', sub: `${itemTitle(weak)}: son denemelerde zorlandın`, min: 4, ref: weak });
  if (modulesDone(s).includes(10)) out.push({ id: 'sure', kind: 'timer', title: 'Süreli çözümler', sub: '5 çözüm · Ao5', min: 6, ref: '' });
  // dakika bütçesine sığdır (ders her zaman kalır)
  let total = 0; const budget = s.profile.dailyMin;
  return out.filter((x) => { if (x.kind === 'lesson' || x.kind === 'exam' || total + x.min <= budget) { total += x.min; return true; } return false; });
}
export const todayStats = (s: AppState) => s.days[dayKey()] || { ms: 0, done: [] };
export function streak(s: AppState, now = Date.now()) {
  let n = 0; let t = now;
  if (!(s.days[dayKey(t)]?.ms > 0)) t -= 86400000; // bugün henüz çalışılmadıysa dünden say
  while (s.days[dayKey(t)]?.ms > 0) { n++; t -= 86400000; }
  return n;
}
