import type { Attempt, SrsItem } from '../tutor/learner';
import { newSrs, review, updateSkills } from '../tutor/learner';

export interface LessonProgress {
  status: 'started' | 'mastered';
  runs: number;
  best?: { acc: number; med: number; at: number };
  masteredAt?: number;
  /** Son ölçümde karıştırılan hata sınıfı (tekrar planı için) */
  weak?: string;
}
export interface Solve {
  id: string;
  at: number;
  /** null = DNF */
  ms: number | null;
  plus2?: boolean;
  src: 'sanal' | 'fiziksel';
  scramble: string;
  /** Yalnızca sanal küpte ölçülür */
  moves?: number;
  /** Aşama bitiş anları (ms): artı, ilk katman, ikinci katman, sarı artı, çözüm — sanal küpte */
  splits?: (number | null)[];
}
export interface AppState {
  v: 1;
  createdAt: number;
  updatedAt: number;
  profile: { onboarded: boolean; dailyMin: number; hasCube: boolean };
  lessons: Record<string, LessonProgress>;
  skills: Record<string, number>;
  srs: Record<string, SrsItem>;
  attempts: Attempt[];
  days: Record<string, { ms: number; done: string[] }>;
  settings: { speed: number; inspection: boolean };
  solves: Solve[];
}

export const fresh = (now = Date.now()): AppState => ({
  v: 1, createdAt: now, updatedAt: now,
  profile: { onboarded: false, dailyMin: 20, hasCube: true },
  lessons: {}, skills: {}, srs: {}, attempts: [], days: {},
  settings: { speed: 1, inspection: false }, solves: []
});

/** Yerel tarih anahtarı (YYYY-MM-DD), UTC değil */
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const monthKey = (t: number) => dayKey(t).slice(0, 7);

/* ——— Basit gözlemlenebilir depo ——— */
type Listener = () => void;
const LS = 'cube-academy-v1';
let state: AppState = loadLocal();
const listeners = new Set<Listener>();
export type SyncStatus = 'yerel' | 'bağlanıyor' | 'eşitlendi' | 'hata';
let syncStatus: SyncStatus = 'yerel';

function loadLocal(): AppState {
  try { const raw = localStorage.getItem(LS); if (raw) return migrate(JSON.parse(raw)); } catch { /* yok */ }
  return fresh();
}
function migrate(s: Partial<AppState>): AppState { return { ...fresh(s.createdAt), ...s, settings: { ...fresh().settings, ...(s.settings || {}) }, profile: { ...fresh().profile, ...(s.profile || {}) } } as AppState; }
function saveLocal() { try { localStorage.setItem(LS, JSON.stringify(state)); } catch { /* dolu ya da kapalı */ } }

export const store = {
  get: () => state,
  sync: () => syncStatus,
  subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; },
  update(fn: (s: AppState) => AppState, opts: { solvesChanged?: number } = {}) {
    state = { ...fn(state), updatedAt: Date.now() };
    saveLocal(); listeners.forEach((l) => l());
    remote.schedule(opts.solvesChanged);
  },
  replace(s: AppState) { state = migrate(s); saveLocal(); listeners.forEach((l) => l()); },
  setSync(s: SyncStatus) { syncStatus = s; listeners.forEach((l) => l()); }
};

/* ——— Eylemler ——— */
export function recordAttempt(a: Attempt) {
  store.update((s) => ({ ...s, attempts: [...s.attempts, a].slice(-400), skills: updateSkills(s.skills, a), days: addDayTime(s.days, a.ms) }));
}
function addDayTime(days: AppState['days'], ms: number) {
  const k = dayKey(); const d = days[k] || { ms: 0, done: [] };
  return { ...days, [k]: { ...d, ms: d.ms + Math.min(ms, 5 * 60000) } };
}
export function markDone(item: string) {
  store.update((s) => { const k = dayKey(); const d = s.days[k] || { ms: 0, done: [] }; return d.done.includes(item) ? s : { ...s, days: { ...s.days, [k]: { ...d, done: [...d.done, item] } } }; });
}
export function finishLesson(id: string, r: { acc: number; med: number; pass: boolean; weak?: string; quality: number; algs?: string[] }) {
  const now = Date.now();
  store.update((s) => {
    const prev = s.lessons[id] || { status: 'started', runs: 0 };
    const best = !prev.best || r.acc > prev.best.acc || (r.acc === prev.best.acc && r.med < prev.best.med) ? { acc: r.acc, med: r.med, at: now } : prev.best;
    const lessons = { ...s.lessons, [id]: { ...prev, runs: prev.runs + 1, best, weak: r.weak, status: prev.status === 'mastered' || r.pass ? 'mastered' : 'started', masteredAt: prev.masteredAt || (r.pass ? now : undefined) } as LessonProgress };
    const srs = { ...s.srs };
    const key = 'L:' + id;
    if (r.pass || srs[key]) srs[key] = review(srs[key] || newSrs(now), r.quality, now);
    if (r.pass) for (const a of r.algs || []) if (!srs['A:' + a]) srs['A:' + a] = review(newSrs(now), 4, now);
    return { ...s, lessons, srs };
  });
}
export function reviewItem(key: string, q: number) {
  const now = Date.now();
  store.update((s) => ({ ...s, srs: { ...s.srs, [key]: review(s.srs[key] || newSrs(now), q, now) } }));
}
export function addSolve(x: Solve) { store.update((s) => ({ ...s, solves: [...s.solves, x] }), { solvesChanged: x.at }); }
export function editSolve(id: string, patch: Partial<Solve>) {
  const at = state.solves.find((x) => x.id === id)?.at;
  store.update((s) => ({ ...s, solves: s.solves.map((x) => (x.id === id ? { ...x, ...patch } : x)) }), { solvesChanged: at });
}
export function deleteSolve(id: string) {
  const at = state.solves.find((x) => x.id === id)?.at;
  store.update((s) => ({ ...s, solves: s.solves.filter((x) => x.id !== id) }), { solvesChanged: at });
}

/* ——— Hesapla eşitleme (Claude artifact db, kişiye özel alan) ——— */
interface DocRef { get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean } }>; set(d: Record<string, unknown>): Promise<void> }
interface DB { doc(p: string): DocRef }
type ClaudeWin = { claude?: { use(n: string): Promise<unknown> } };

const remote = {
  db: null as DB | null, base: '', ready: false, timer: 0 as unknown as ReturnType<typeof setTimeout>, dirtyMonths: new Set<string>(), writing: false,
  async start() {
    const w = window as unknown as ClaudeWin;
    // Çalışma ortamı sayfadan biraz sonra gelebilir: en fazla 3 sn bekle
    for (let i = 0; i < 15 && !w.claude?.use; i++) await new Promise((r) => setTimeout(r, 200));
    if (!w.claude?.use) return;
    store.setSync('bağlanıyor');
    const slow = setTimeout(() => { if (!this.ready) store.setSync('yerel'); }, 10000);
    try {
      const [db, user] = await Promise.all([w.claude.use('db'), w.claude.use('user')]) as [DB | null, { id(): Promise<string | null> } | null];
      const id = user ? await user.id() : null;
      if (!db || !id) { store.setSync('yerel'); return; }
      this.db = db; this.base = `data/users/${id}`;
      const snap = await db.doc(`${this.base}/state`).get();
      if (snap.exists) {
        const r = snap.data() as unknown as Omit<AppState, 'solves'> & { months?: string[] };
        const months = r.months || [];
        const remoteSolves = (await Promise.all(months.map(async (m) => { const d = await db.doc(`${this.base}/solves-${m}`).get(); return (d.exists ? (d.data()!.list as Solve[]) : []) || []; }))).flat();
        const local = store.get();
        const byId = new Map<string, Solve>(); [...remoteSolves, ...local.solves].forEach((x) => byId.set(x.id, x));
        const solves = [...byId.values()].sort((a, b) => a.at - b.at);
        const base = r.updatedAt > local.updatedAt ? ({ ...r } as unknown as AppState) : local;
        store.replace({ ...base, solves });
        // yerelde olup uzakta olmayan aylar
        solves.forEach((x) => { if (!months.includes(monthKey(x.at)) || !remoteSolves.some((y) => y.id === x.id)) this.dirtyMonths.add(monthKey(x.at)); });
        this.ready = true;
        if (local.updatedAt > r.updatedAt || this.dirtyMonths.size) this.schedule();
      } else if (!snap.metadata.fromCache) {
        // Uzakta kayıt yok (kesin): yerel durumu yükle
        this.ready = true;
        store.get().solves.forEach((x) => this.dirtyMonths.add(monthKey(x.at)));
        this.schedule();
      }
      store.setSync(this.ready ? 'eşitlendi' : 'yerel');
    } catch { store.setSync('hata'); }
    clearTimeout(slow);
  },
  schedule(solveAt?: number) {
    if (solveAt) this.dirtyMonths.add(monthKey(solveAt));
    if (!this.ready || !this.db) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 1500);
  },
  async flush() {
    if (!this.db || this.writing) { this.schedule(); return; }
    this.writing = true;
    try {
      const s = store.get();
      const months = [...new Set(s.solves.map((x) => monthKey(x.at)))].sort();
      for (const m of [...this.dirtyMonths]) {
        await this.db.doc(`${this.base}/solves-${m}`).set({ list: s.solves.filter((x) => monthKey(x.at) === m) });
        this.dirtyMonths.delete(m);
      }
      const { solves: _omit, ...rest } = s; void _omit;
      await this.db.doc(`${this.base}/state`).set({ ...rest, months } as unknown as Record<string, unknown>);
      store.setSync('eşitlendi');
    } catch { store.setSync('hata'); }
    this.writing = false;
  }
};
export const startSync = () => { void remote.start(); };

/* ——— Dışa/içe aktarma ——— */
export const exportJSON = () => JSON.stringify(store.get());
export function importJSON(text: string): boolean {
  try { const s = JSON.parse(text); if (s?.v !== 1) return false; store.update(() => migrate(s), { solvesChanged: Date.now() }); (s.solves as Solve[] || []).forEach((x) => remote.dirtyMonths.add(monthKey(x.at))); return true; } catch { return false; }
}
export function resetAll() { store.update(() => fresh()); }
