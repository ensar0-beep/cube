import { lessonById } from '../../curriculum';
import { useApp } from '../hooks';
import { Icon } from '../icons';
import { dailyPlan, PlanItem, streak, todayStats } from '../plan';
import { idToHash, useSync } from '../hooks';

const hrefOf = (p: PlanItem) => ({
  review: '#tekrar', alg: '#alg-tekrar', lesson: '#ders-' + idToHash(p.ref), exam: '#sinav-' + p.ref.slice(1),
  practice: '#pratik-' + idToHash(p.ref), timer: '#antrenman', done: '#yol'
}[p.kind]);
const doneKey = (p: PlanItem) => ({ review: 'tekrar', alg: 'alg', lesson: 'ders:' + p.ref, exam: 'sinav:' + p.ref, practice: 'odak', timer: 'sure', done: '' }[p.kind]);

export function Today() {
  const app = useApp();
  const sync = useSync();
  const plan = dailyPlan(app);
  const t = todayStats(app);
  const min = Math.round(t.ms / 60000);
  const pct = Math.min(1, t.ms / (app.profile.dailyMin * 60000));
  const st = streak(app);
  const first = plan.find((p) => !t.done.includes(doneKey(p)) && p.kind !== 'done');
  const h = new Date().getHours();
  return (
    <>
      <header className="top" style={{ padding: '14px 0 4px' }}>
        <h1>{h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar'}</h1>
        <span className="chip" title="Art arda çalışılan gün"><Icon n="flame" /> {st} gün</span>
        <span className="chip" title="Veri eşitleme durumu">{sync === 'eşitlendi' ? 'Eşitlendi' : sync === 'bağlanıyor' ? 'Bağlanıyor' : sync === 'hata' ? 'Eşitleme hatası' : 'Bu cihazda'}</span>
      </header>
      <div className="card">
        <div className="row"><b className="grow">Bugünkü hedef</b><span className="mu sm">{min} / {app.profile.dailyMin} dk</span></div>
        <div className="bar" style={{ marginTop: 8 }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}><i style={{ width: `${pct * 100}%` }} /></div>
        <p className="xs mu" style={{ margin: '6px 0 0' }}>Süre, görevleri çözerken geçen gerçek zamandan sayılır.</p>
      </div>
      <h2 style={{ marginTop: 16 }}>Bugünün planı</h2>
      <p className="mu sm">Sırayla git: önce hatırla, sonra yeni konu, en son zayıf nokta.</p>
      <ul className="list">
        {plan.map((p, i) => {
          const done = t.done.includes(doneKey(p));
          return (
            <li key={p.id}>
              <a href={hrefOf(p)} className={'item' + (done ? ' done' : '') + (p === first ? ' now' : '')} style={{ color: 'inherit', textDecoration: 'none' }}>
                <span className="ic" aria-hidden="true">{done ? <Icon n="check" /> : i + 1}</span>
                <span><b>{p.title}</b><small>{p.sub}</small></span>
                <span className="pill">{p.min ? `${p.min} dk` : ''}{done ? ' ✓' : ''}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {first && <a className="cta" href={hrefOf(first)} style={{ marginTop: 16, textDecoration: 'none' }}>{first.kind === 'lesson' ? (lessonById(first.ref) && app.lessons[first.ref] ? 'Derse devam' : 'Derse başla') : 'Başla'}</a>}
      {!first && plan.length > 0 && <p className="empty">Bugünlük plan tamam. Yarın tekrarların hazır olacak.</p>}
    </>
  );
}
