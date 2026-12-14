import { MODULES, PHASES } from '../../curriculum';
import { toast } from '../App';
import { idToHash, useApp } from '../hooks';
import { itemState, itemTitle, nextItem } from '../plan';

export function PathScreen() {
  const app = useApp();
  const nx = nextItem(app);
  let lastPhase = -1;
  return (
    <>
      <header className="top" style={{ padding: '14px 0 4px' }}><h1>Yol</h1></header>
      <p className="mu sm">21 modül, 5 evre. Bir sonraki adım, öncekinde yardımsız ölçümü geçince açılır.</p>
      {MODULES.map((m) => {
        const ph = m.phase !== lastPhase ? (lastPhase = m.phase, PHASES[m.phase]) : null;
        const ready = m.lessons.length > 0;
        const ids = [...m.lessons.map((l) => l.id), ...(m.exam ? [m.exam.id] : [])];
        const mastered = ids.filter((id) => itemState(app, id) === 'mastered').length;
        return (
          <section key={m.n} aria-label={`Modül ${m.n}: ${m.title}`}>
            {ph && <p className="xs" style={{ fontWeight: 800, color: 'var(--f)', margin: '18px 0 0', letterSpacing: '.06em' }}>EVRE {m.phase + 1} · {ph.toUpperCase()}</p>}
            <div className={'unit' + (ready ? '' : ' lock')}>
              <div className="row"><b className="grow">{m.n}. {m.title}</b>{ready ? <span className={'pill' + (mastered === ids.length ? ' ok' : '')}>{mastered}/{ids.length}</span> : <span className="pill">Hazırlanıyor</span>}</div>
              <small>{m.en !== m.title ? <i className="en">{m.en}</i> : null}{m.en !== m.title ? ' · ' : ''}{m.summary}</small>
            </div>
            {ready && (
              <div className="nodes">
                {ids.map((id) => {
                  const s = itemState(app, id);
                  const ex = id.startsWith('S');
                  const l = m.lessons.find((x) => x.id === id);
                  return (
                    <button key={id} className={'node' + (s === 'mastered' ? ' m' : '') + (id === nx ? ' cur' : '') + (ex ? ' ex' : '')} aria-disabled={s === 'locked'}
                      onClick={() => { if (s === 'locked') toast(`Önce ${itemTitle(nx || '')} adımını tamamla.`); else location.hash = ex ? 'sinav-' + id.slice(1) : 'ders-' + idToHash(id); }}>
                      <span className="dot" aria-hidden="true">{s === 'mastered' ? '✓' : ex ? 'S' : id}</span>
                      <span><b>{ex ? 'Modül sınavı' : l!.title}</b><span>{ex ? 'Yardımsız' : `${l!.en} · ${l!.minutes} dk`}{s === 'locked' ? ' · kilitli' : ''}{app.lessons[id]?.best ? ` · en iyi %${Math.round(app.lessons[id].best!.acc * 100)}` : ''}</span></span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
