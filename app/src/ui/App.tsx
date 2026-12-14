import { useEffect, useState } from 'react';
import { examById, lessonById } from '../curriculum';
import { algById } from '../curriculum/algs';
import { algDrill } from '../tutor/tasks';
import { finishLesson, markDone, reviewItem, store } from '../storage/store';
import { quality } from '../tutor/learner';
import { hashToId, idToHash, useApp, useHash } from './hooks';
import { Icon } from './icons';
import { LessonPlayer } from './lesson/LessonPlayer';
import { fromGens, Session, SessionItem } from './lesson/Session';
import { algUnlocked, dueItems, isMastered, itemState } from './plan';
import { Onboarding } from './screens/Onboarding';
import { Today } from './screens/Today';
import { PathScreen } from './screens/Path';
import { Train } from './screens/Train';
import { Library } from './screens/Library';
import { ProgressScreen } from './screens/Progress';
import { ALGS } from '../curriculum/algs';

const TABS = [
  { id: 'bugun', label: 'Bugün', icon: 'today' },
  { id: 'yol', label: 'Yol', icon: 'path' },
  { id: 'antrenman', label: 'Antrenman', icon: 'train' },
  { id: 'kutuphane', label: 'Kütüphane', icon: 'lib' },
  { id: 'ilerleme', label: 'İlerleme', icon: 'stats' }
] as const;

/** Etkinlik bağlantısı: ders, sınav, tekrar… (düz #ad biçiminde) */
export const openItem = (id: string) => { location.hash = /^S\d+$/.test(id) ? 'sinav-' + id.slice(1) : 'ders-' + idToHash(id); };

export function App() {
  const app = useApp();
  const [h, nav] = useHash();
  const [toast, setToast] = useState('');
  const [lastTab, setLastTab] = useState('bugun');
  useEffect(() => { if (TABS.some((t) => t.id === h)) setLastTab(h); }, [h]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t); }, [toast]);
  (window as unknown as { toast: (s: string) => void }).toast = setToast;

  const exit = () => nav(lastTab);
  const tab = TABS.some((t) => t.id === h) ? h : null;

  let activity: JSX.Element | null = null;
  const m = h.match(/^(ders|sinav|pratik|alg)-(.+)$/);
  if (m) {
    const [, kind, arg] = m;
    if (kind === 'ders') {
      const id = hashToId(arg);
      if (lessonById(id) && itemState(app, id) !== 'locked') activity = <LessonPlayer key={id} id={id} onExit={exit} onOpen={(x) => openItem(x)} />;
    } else if (kind === 'sinav') {
      const ex = examById('S' + arg);
      if (ex && itemState(app, ex.id) !== 'locked') activity = (
        <Session key={h} title={`Modül ${ex.module} sınavı`} stage="exam" onExit={exit}
          intro={`Yardımsız ${ex.count} görev. Geçmek için en az %${Math.round(ex.acc * 100)} doğruluk gerekiyor. Geçince sonraki modül açılır.`}
          build={fromGens(ex.gens, ex.count, ex.id, 0)}
          onFinish={(s) => {
            const pass = s.acc >= ex.acc && s.med <= ex.targetSec * 2;
            finishLesson(ex.id, { acc: s.acc, med: s.med, pass, quality: quality(s.acc, 0, s.med * 1000, ex.targetSec * 1000) });
            if (pass) markDone('sinav:' + ex.id);
            return { pass, text: pass ? `Modül ${ex.module} tamam. Yol’da sonraki modül açıldı.` : `Hedef: %${Math.round(ex.acc * 100)} doğruluk ve ortanca ${ex.targetSec * 2} sn altı. Zorlandığın dersi Antrenman’da çalışıp yeniden dene.` };
          }} />
      );
    } else if (kind === 'pratik') {
      const id = hashToId(arg);
      const l = lessonById(id);
      if (l && isMastered(app, id)) activity = (
        <Session key={h} title={`Pratik · ${l.title}`} stage="train" onExit={exit} build={fromGens(l.solo.gens, 5, l.id, 1)}
          onFinish={(s) => { markDone('odak'); return { text: s.acc >= l.mastery.acc ? 'İyi gidiyor. Bu beceri tekrar planında kalmaya devam edecek.' : 'Hâlâ zorlanıyorsun; dersi baştan almak iyi bir fikir olabilir.' }; }} />
      );
    } else if (kind === 'alg') activity = <AlgRun key={h} arg={arg} onExit={exit} />;
  } else if (h === 'tekrar') activity = <ReviewRun key={h} onExit={exit} />;
  // Var olmayan ya da kilitli bağlantı: sekmeye dön
  useEffect(() => { if (h && !tab && !activity) nav(lastTab); });

  if (!app.profile.onboarded) return <div className="app"><Onboarding onDone={() => { openItem('1.1'); }} /></div>;
  const cur = tab || lastTab;
  return (
    <div className="app">
      <main className="body" style={{ paddingTop: 0 }} id="ana">
        {cur === 'bugun' && <Today />}
        {cur === 'yol' && <PathScreen />}
        {cur === 'antrenman' && <Train />}
        {cur === 'kutuphane' && <Library />}
        {cur === 'ilerleme' && <ProgressScreen />}
      </main>
      <nav className="tabs" aria-label="Ana bölümler">
        {TABS.map((t) => (
          <button key={t.id} aria-current={cur === t.id ? 'page' : undefined} onClick={() => nav(t.id)}>
            <Icon n={t.icon} />{t.label}
          </button>
        ))}
      </nav>
      {activity}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
export const toast = (s: string) => (window as unknown as { toast?: (s: string) => void }).toast?.(s);

/** Algoritma tekrarı: liste açılışta sabitlenir (tekrar bitince "vadesi gelen" boşalır) */
function AlgRun({ arg, onExit }: { arg: string; onExit: () => void }) {
  const [algs] = useState(() => {
    const app = store.get();
    const ids = arg === 'tekrar' ? dueItems(app).filter((k) => k.startsWith('A:')).map((k) => k.slice(2)) : arg === 'hepsi' ? ALGS.filter((a) => algUnlocked(app, a.id)).map((a) => a.id) : [arg];
    return ids.map(algById).filter((a): a is NonNullable<typeof a> => !!a && algUnlocked(app, a.id));
  });
  useEffect(() => { if (!algs.length) onExit(); });
  if (!algs.length) return null;
  return (
    <Session title={algs.length === 1 ? algs[0].name : 'Algoritma tekrarı'} stage="review" onExit={onExit}
      build={(rnd) => algs.flatMap((a) => [0, 1].map((): SessionItem => ({ task: algDrill(rnd, { alg: a.alg, use: a.use }), lesson: 'A:' + a.id, budget: 1 })))}
      onFinish={(s) => {
        for (const a of algs) {
          const rs = s.results.filter((r) => r.lesson === 'A:' + a.id);
          const acc = rs.filter((r) => r.ok).length / rs.length;
          reviewItem('A:' + a.id, quality(acc, rs.reduce((x, r) => x + r.hints, 0), Math.max(...rs.map((r) => r.ms)), 4000));
        }
        markDone('alg');
        return { text: 'Tekrar kaydedildi. Sonraki tekrar tarihi performansına göre ayarlandı (Kütüphane’de görünür).' };
      }} />
  );
}

/** Aralıklı tekrar: vadesi gelen en fazla 3 ders, her birinden 3 yardımsız görev */
function ReviewRun({ onExit }: { onExit: () => void }) {
  const [keys] = useState(() => dueItems(store.get()).filter((k) => k.startsWith('L:')).slice(0, 3).map((k) => k.slice(2)).filter((id) => lessonById(id)));
  useEffect(() => { if (!keys.length) onExit(); });
  if (!keys.length) return null;
  return (
    <Session title="Aralıklı tekrar" stage="review" onExit={onExit}
      intro="Daha önce ustalaştığın konular, unutmadan hemen önce. İpucu yok: ne kadar hatırladığını ölçüyoruz."
      build={(rnd) => keys.flatMap((id) => fromGens(lessonById(id)!.solo.gens, 3, id, 0)(rnd))}
      onFinish={(s) => {
        for (const id of keys) {
          const l = lessonById(id)!; const rs = s.results.filter((r) => r.lesson === id);
          const acc = rs.filter((r) => r.ok).length / rs.length;
          const med = [...rs.map((r) => r.ms)].sort((a, b) => a - b)[Math.floor(rs.length / 2)];
          reviewItem('L:' + id, quality(acc, 0, med, l.mastery.medianSec * 1000));
        }
        markDone('tekrar');
        return { text: s.acc >= 0.8 ? 'Hafızan sağlam: tekrar aralıkları uzadı.' : 'Bazı konular silikleşmiş; onlar yakında yeniden sorulacak.' };
      }} />
  );
}
