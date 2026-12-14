import { useMemo, useRef, useState } from 'react';
import { Lesson, lessonById, SEQUENCE } from '../../curriculum';
import { algById } from '../../curriculum/algs';
import { seeded } from '../../engine/cube';
import { Cube3D } from '../../render/Cube3D';
import type { CubeView } from '../../render/CubeView';
import { median, quality } from '../../tutor/learner';
import { makeTask, Task } from '../../tutor/tasks';
import { finishLesson, markDone, recordAttempt, store } from '../../storage/store';
import { useApp } from '../hooks';
import { Icon } from '../icons';
import { Md } from '../md';
import { ERR_LABEL } from '../plan';
import { recallTask, TaskResult, TaskRunner } from './TaskRunner';

export const STAGE_NAMES = ['Anlat', 'Göster', 'Birlikte yap', 'Benzer örnek', 'İpucu azalıyor', 'Yardımsız', 'Ölçüm', 'Tekrar planı'];
type Stage = 'guided' | 'variant' | 'faded' | 'solo';
interface Item { task: Task; budget: number; stage: Stage | 'recall' }

function buildItems(l: Lesson, st: number, seed: number): Item[] {
  const rnd = seeded(seed);
  if (st === 2) return Array.from({ length: l.guided.count }, () => ({ task: makeTask(l.guided, rnd), budget: Infinity, stage: 'guided' as const }));
  if (st === 3) return Array.from({ length: l.variant.count }, () => ({ task: makeTask(l.variant, rnd), budget: Infinity, stage: 'variant' as const }));
  if (st === 4) return l.faded.rounds.map((b) => ({ task: makeTask(l.faded, rnd), budget: b, stage: 'faded' as const }));
  if (st === 5) return [
    ...Array.from({ length: l.solo.count }, (_, i) => ({ task: makeTask(l.solo.gens[i % l.solo.gens.length], rnd), budget: 0, stage: 'solo' as const })),
    ...l.recall.map((r) => ({ task: recallTask(r), budget: 0, stage: 'recall' as const }))
  ];
  return [];
}

export function LessonPlayer({ id, onExit, onOpen }: { id: string; onExit: () => void; onOpen: (id: string) => void }) {
  const l = lessonById(id)!;
  const [st, setSt] = useState(0);
  const [idx, setIdx] = useState(0);
  const [seed, setSeed] = useState(() => Date.now() & 0xffff);
  const items = useMemo(() => buildItems(l, st, seed + st * 101), [l, st, seed]);
  const solo = useRef<(TaskResult & { stage: string })[]>([]);
  const [outcome, setOutcome] = useState<null | { acc: number; med: number; recall: number; pass: boolean; weak?: string; why: string[] }>(null);

  const go = (s: number) => { setSt(s); setIdx(0); setSeed((x) => x + 7); if (s === 5) solo.current = []; };

  const done = (r: TaskResult) => {
    const it = items[idx];
    recordAttempt({ at: Date.now(), lesson: l.id, stage: it.stage, ok: r.ok, hints: r.hints, ms: r.ms, moves: r.moves, optimal: r.optimal, errors: r.errors, tags: r.tags });
    if (st === 5) solo.current.push({ ...r, stage: it.stage });
    if (idx + 1 < items.length) { setIdx(idx + 1); return; }
    if (st === 5) measure(); else go(st + 1);
  };

  const measure = () => {
    const s = solo.current.filter((x) => x.stage === 'solo'), rc = solo.current.filter((x) => x.stage === 'recall');
    const acc = s.filter((x) => x.ok).length / Math.max(1, s.length);
    const med = median(s.map((x) => x.ms)) / 1000;
    const recall = rc.length ? rc.filter((x) => x.ok).length / rc.length : 1;
    const why: string[] = [];
    if (acc < l.mastery.acc) why.push(`Yardımsız doğruluk %${Math.round(acc * 100)}; hedef %${Math.round(l.mastery.acc * 100)}.`);
    if (med > l.mastery.medianSec * 2) why.push(`Ortanca süre ${med.toFixed(1)} sn; şimdilik sınır ${l.mastery.medianSec * 2} sn.`);
    if (recall < 0.5) why.push('Kavram sorularının yarısından azı doğru.');
    const pass = why.length === 0;
    const cnt: Record<string, number> = {};
    for (const x of solo.current) for (const e of x.errors) cnt[e] = (cnt[e] || 0) + 1;
    const weak = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0];
    finishLesson(l.id, { acc, med, pass, weak, quality: quality(acc, 0, med * 1000, l.mastery.medianSec * 1000), algs: l.algs });
    if (pass) markDone('ders:' + l.id);
    setOutcome({ acc, med, recall, pass, weak, why });
    go(6);
  };

  const nextId = SEQUENCE[SEQUENCE.indexOf(l.id) + 1];
  return (
    <div className="full" role="dialog" aria-label={`Ders ${l.id}: ${l.title}`}>
      <div className="lhead">
        <button className="back" onClick={onExit} aria-label="Dersten çık"><Icon n="close" /></button>
        <div className="steps" aria-label={`Aşama ${st + 1}/8: ${STAGE_NAMES[st]}`}>
          {STAGE_NAMES.map((n, i) => <i key={n} className={i < st ? 'd' : i === st ? 'c' : ''} />)}
        </div>
        <span className="pill">{st + 1}/8</span>
      </div>
      <div className="lbody">
        {st === 0 && <Explain l={l} onNext={() => go(1)} />}
        {st === 1 && <Show l={l} onNext={() => go(2)} />}
        {st >= 2 && st <= 5 && items[idx] && (
          <TaskRunner key={`${st}-${idx}-${seed}`} task={items[idx].task} budget={items[idx].budget} onDone={done}
            label={<>{STAGE_NAMES[st]}{items[idx].stage === 'recall' ? ' · hatırla' : ''}<span>{idx + 1}/{items.length}{st === 4 ? ` · ${items[idx].budget} ipucu` : ''}</span></>}
            next={idx + 1 < items.length ? 'Sonraki' : st === 5 ? 'Sonucu gör' : 'Sonraki aşama'} />
        )}
        {st === 6 && outcome && <Measure l={l} o={outcome} onNext={() => go(7)} />}
        {st === 7 && outcome && <Plan l={l} o={outcome} retry={(s) => go(s)} next={nextId} onOpen={onOpen} onExit={onExit} />}
      </div>
    </div>
  );
}

function Explain({ l, onNext }: { l: Lesson; onNext: () => void }) {
  return (
    <>
      <div className="lscroll">
        <p className="xs mu" style={{ margin: '6px 0 2px', fontWeight: 800 }}>DERS {l.id} · {l.en.toUpperCase()}</p>
        <h2>{l.explain.title}</h2>
        {l.explain.terms && <div className="terms">{l.explain.terms.map(([n, a, b]) => <div key={a}><b>{n}</b><span>{a}</span><small>{b}</small></div>)}</div>}
        {l.explain.paras.map((p, i) => <p key={i}><Md t={p} /></p>)}
      </div>
      <button className="cta" onClick={onNext}>Küpte göster</button>
    </>
  );
}

function Show({ l, onNext }: { l: Lesson; onNext: () => void }) {
  const app = useApp();
  const v = useRef<CubeView | null>(null);
  const [played, setPlayed] = useState(!l.show.alg);
  const [busy, setBusy] = useState(false);
  const play = async () => {
    if (!v.current || busy || !l.show.alg) return;
    setBusy(true); v.current.setState(l.show.setup || ''); v.current.highlight(null);
    await v.current.play(l.show.alg, { arrows: true, slow: true, silent: true });
    setBusy(false); setPlayed(true);
  };
  const hl = (k: number) => v.current?.highlight(v.current.cube.cubies.filter((c) => c.st.length === k).map((c) => c.id));
  return (
    <>
      <div className="ltitle">{l.show.title}<span>Göster</span></div>
      {l.show.paras.map((p, i) => <p key={i} className="sm" style={{ margin: '2px 0' }}><Md t={p} /></p>)}
      <div className="stage"><Cube3D ref={v} setup={l.show.setup} turnByDrag={false} locked speed={app.settings.speed} /></div>
      {l.show.callout && <div className="callout" style={{ margin: '0 0 8px' }}><Md t={l.show.callout} /></div>}
      <div className="tools">
        {l.show.legend && <>
          <button className="ghost" onClick={() => hl(1)}>Merkez</button>
          <button className="ghost" onClick={() => hl(2)}>Kenar</button>
          <button className="ghost" onClick={() => hl(3)}>Köşe</button>
          <button className="ghost" onClick={() => v.current?.highlight(null)} aria-label="Vurguyu kaldır"><Icon n="close" /></button>
        </>}
        <span className="grow" />
        {l.show.alg && <button className="ghost" onClick={play} disabled={busy}><Icon n="play" />{played ? 'Tekrar' : 'Oynat'}</button>}
      </div>
      {l.show.alg && <p className="log" style={{ margin: '0 0 8px' }}>{l.show.alg}</p>}
      <button className="cta" onClick={onNext} disabled={!played}>{played ? 'Birlikte yapalım' : 'Önce hareketi izle'}</button>
    </>
  );
}

function Measure({ l, o, onNext }: { l: Lesson; o: { acc: number; med: number; recall: number; pass: boolean; why: string[] }; onNext: () => void }) {
  return (
    <>
      <div className="lscroll res">
        <div className={'badge ' + (o.pass ? 'ok' : 'no')} aria-hidden="true">{o.pass ? '✓' : '…'}</div>
        <h2 style={{ textAlign: 'center' }}>{o.pass ? 'Ustalık kazandın' : 'Henüz değil'}</h2>
        <p className="mu" style={{ textAlign: 'center' }}>{o.pass ? 'Yardımsız ölçüm eşiği geçildi.' : 'Bir sonraki derse geçmek için yardımsız ölçümü geçmen gerekiyor.'}</p>
        <div className="kv">
          <div><b>%{Math.round(o.acc * 100)}</b><span>Doğruluk · hedef %{Math.round(l.mastery.acc * 100)}</span></div>
          <div><b>{o.med.toFixed(1)} sn</b><span>Ortanca süre · hedef {l.mastery.medianSec} sn</span></div>
          <div><b>%{Math.round(o.recall * 100)}</b><span>Kavram soruları</span></div>
        </div>
        {o.why.map((w) => <p key={w} className="msg warn">{w}</p>)}
        {o.pass && o.med > l.mastery.medianSec && <p className="sm mu">Doğruluk tamam; hız hedefin üstünde. Bu ders tekrar planında daha erken karşına çıkacak.</p>}
      </div>
      <button className="cta" onClick={onNext}>Tekrar planını gör</button>
    </>
  );
}

function Plan({ l, o, retry, next, onOpen, onExit }: { l: Lesson; o: { pass: boolean; weak?: string }; retry: (s: number) => void; next?: string; onOpen: (id: string) => void; onExit: () => void }) {
  const srs = store.get().srs['L:' + l.id];
  const due = srs ? new Date(srs.due).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }) : null;
  return (
    <>
      <div className="lscroll">
        <h2>Kişisel tekrar planı</h2>
        {o.weak && <div className="card"><h3>Dikkat edeceğin nokta</h3><p className="sm">{ERR_LABEL[o.weak] || o.weak}. Bu hata sınıfı tekrarlarda ve odaklı pratikte daha sık sorulacak.</p></div>}
        {o.pass ? (
          <>
            {due && <div className="card"><h3>Sonraki tekrar</h3><p className="sm">{due}. Kısa bir yardımsız tekrar (3 görev) “Bugün” planına kendiliğinden eklenecek.</p></div>}
            {!!l.algs?.length && <div className="card"><h3>Kütüphaneye eklendi</h3>{l.algs.map((a) => <p key={a} className="sm"><b>{algById(a)?.name}</b> · <code>{algById(a)?.alg}</code></p>)}</div>}
          </>
        ) : (
          <div className="card"><h3>Önerilen yol</h3><p className="sm">İpuçlarının azaldığı aşamayı bir kez daha yap, sonra yardımsız ölçümü yeniden dene. Görevler her seferinde farklı üretilir.</p></div>
        )}
      </div>
      {o.pass ? (
        <div className="row">
          <button className="cta s" onClick={onExit}>Bugün</button>
          {next && <button className="cta" onClick={() => onOpen(next)}>{/^S/.test(next) ? 'Modül sınavı' : `Sıradaki: ${next}`}</button>}
        </div>
      ) : (
        <div className="row">
          <button className="cta s" onClick={() => retry(4)}>İpuçlu tekrar</button>
          <button className="cta" onClick={() => retry(5)}>Yeniden ölç</button>
        </div>
      )}
    </>
  );
}
