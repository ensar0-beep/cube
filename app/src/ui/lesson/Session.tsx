import { useRef, useState } from 'react';
import { seeded } from '../../engine/cube';
import { median } from '../../tutor/learner';
import type { Attempt } from '../../tutor/learner';
import { makeTask, Task } from '../../tutor/tasks';
import { recordAttempt } from '../../storage/store';
import { Icon } from '../icons';
import { ERR_LABEL } from '../plan';
import { TaskResult, TaskRunner } from './TaskRunner';

export interface SessionItem { task: Task; lesson: string; budget: number }
export interface SessionSummary { acc: number; med: number; results: (TaskResult & { lesson: string })[] }
interface Props {
  title: string;
  /** Görevleri üreten işlev (tohumlu rastgele ile) */
  build: (rnd: () => number) => SessionItem[];
  stage: Attempt['stage'];
  /** Oturum bitince çağrılır; dönen metin sonuç ekranında gösterilir */
  onFinish: (s: SessionSummary) => { pass?: boolean; text: string };
  onExit: () => void;
  intro?: string;
}

/** Sınav, aralıklı tekrar, pratik ve algoritma tekrarı için ortak oturum */
export function Session({ title, build, stage, onFinish, onExit, intro }: Props) {
  const [items] = useState(() => build(seeded(Date.now() & 0xffff)));
  const [idx, setIdx] = useState(intro ? -1 : 0);
  const res = useRef<(TaskResult & { lesson: string })[]>([]);
  const [end, setEnd] = useState<null | { s: SessionSummary; pass?: boolean; text: string }>(null);

  const done = (r: TaskResult) => {
    const it = items[idx];
    recordAttempt({ at: Date.now(), lesson: it.lesson, stage, ok: r.ok, hints: r.hints, ms: r.ms, moves: r.moves, optimal: r.optimal, errors: r.errors, tags: r.tags });
    res.current.push({ ...r, lesson: it.lesson });
    if (idx + 1 < items.length) { setIdx(idx + 1); return; }
    const rs = res.current;
    const s = { acc: rs.filter((x) => x.ok).length / rs.length, med: median(rs.map((x) => x.ms)) / 1000, results: rs };
    setEnd({ s, ...onFinish(s) });
  };
  const errs: Record<string, number> = {};
  for (const r of end?.s.results ?? []) for (const e of r.errors) errs[e] = (errs[e] || 0) + 1;

  return (
    <div className="full" role="dialog" aria-label={title}>
      <div className="lhead">
        <button className="back" onClick={onExit} aria-label="Çık"><Icon n="close" /></button>
        <div className="steps" aria-label={`${Math.max(0, idx) + 1}/${items.length}`}>
          {items.map((_, i) => <i key={i} className={end || i < idx ? 'd' : i === idx ? 'c' : ''} />)}
        </div>
      </div>
      <div className="lbody">
        {idx === -1 && (
          <>
            <div className="lscroll"><h2>{title}</h2><p>{intro}</p><p className="mu sm">{items.length} görev · ipucu hakkı: {items[0]?.budget === 0 ? 'yok' : items[0]?.budget}</p></div>
            <button className="cta" onClick={() => setIdx(0)}>Başla</button>
          </>
        )}
        {idx >= 0 && !end && items[idx] && (
          <TaskRunner key={idx} task={items[idx].task} budget={items[idx].budget} onDone={done}
            label={<>{title}<span>{idx + 1}/{items.length}</span></>} next={idx + 1 < items.length ? 'Sonraki' : 'Sonuç'} />
        )}
        {end && (
          <>
            <div className="lscroll res">
              {end.pass !== undefined && <div className={'badge ' + (end.pass ? 'ok' : 'no')} aria-hidden="true">{end.pass ? '✓' : '…'}</div>}
              <h2 style={{ textAlign: 'center' }}>{end.pass === undefined ? 'Bitti' : end.pass ? 'Geçtin' : 'Henüz değil'}</h2>
              <div className="kv">
                <div><b>%{Math.round(end.s.acc * 100)}</b><span>İpucusuz doğru</span></div>
                <div><b>{end.s.med.toFixed(1)} sn</b><span>Ortanca süre</span></div>
                <div><b>{end.s.results.reduce((a, r) => a + r.hints, 0)}</b><span>İpucu</span></div>
              </div>
              <p>{end.text}</p>
              {Object.entries(errs).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => <p key={k} className="sm mu">• {ERR_LABEL[k] || k}: {n}</p>)}
            </div>
            <button className="cta" onClick={onExit}>Tamam</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Kısayol: bir GenRef listesinden oturum görevleri */
export const fromGens = (gens: Parameters<typeof makeTask>[0][], count: number, lesson: string | ((i: number) => string), budget: number) =>
  (rnd: () => number): SessionItem[] => Array.from({ length: count }, (_, i) => ({ task: makeTask(gens[i % gens.length], rnd), lesson: typeof lesson === 'string' ? lesson : lesson(i), budget }));
