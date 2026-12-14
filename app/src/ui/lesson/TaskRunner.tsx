import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { parseAlg } from '../../engine/cube';
import { Cube3D } from '../../render/Cube3D';
import type { CubeView } from '../../render/CubeView';
import { ChoiceTask, DoTask, TapTask, Task, classifyMove, nextMove } from '../../tutor/tasks';
import { useApp } from '../hooks';
import { Icon } from '../icons';
import { Md } from '../md';

export interface TaskResult { ok: boolean; hints: number; ms: number; moves?: number; optimal?: number; errors: string[]; tags: string[] }
interface Props {
  task: Task;
  /** Bu görevde kullanılabilecek ipucu sayısı (Infinity = sınırsız) */
  budget: number;
  onDone: (r: TaskResult) => void;
  /** Görev başlığının üstündeki küçük etiket (ör. "Birlikte yap · 1/2") */
  label?: ReactNode;
  /** Başarıdan sonra devam düğmesi metni */
  next?: string;
}
type Msg = { t: string; k?: 'ok' | 'warn' | 'bad' };
const LADDER = ['Odak parça', 'Hedef', 'Yön', 'Hamle'];

/** Tek bir görevi çalıştırır: küp, talimat, 4 kademeli ipucu, hata sınıflandırma, ölçüm. */
export function TaskRunner({ task, budget, onDone, label, next = 'Devam' }: Props) {
  const app = useApp();
  const view = useRef<CubeView | null>(null);
  const t0 = useRef(performance.now());
  const [hints, setHints] = useState(0);
  const [level, setLevel] = useState(0);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [hist, setHist] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<number[]>([]);
  const [hidden, setHidden] = useState<number[]>([]);
  const [result, setResult] = useState<TaskResult | null>(null);
  const histRef = useRef<string[]>([]);
  const expectNext = useRef<string | null>(null);

  const isDo = task.kind === 'do';
  const flagDeviation = isDo && !!(task as DoTask).expected && !task.tags.includes('algoritma');
  const showCube = task.kind !== 'choice' || (task as ChoiceTask).showCube;
  const left = budget - hints;

  useEffect(() => {
    if (flagDeviation) expectNext.current = parseAlg((task as DoTask).expected!)[0] ?? null;
    if (task.view && view.current) view.current.setView(task.view.vx, task.view.vy);
  }, [task, flagDeviation]);

  const finish = (extraErr: string[] = []) => {
    const ms = Math.round(performance.now() - t0.current);
    const errs = [...errors, ...extraErr];
    const r: TaskResult = { ok: errs.length === 0 && hints === 0, hints, ms, errors: errs, tags: task.tags };
    if (task.kind === 'do') { r.moves = histRef.current.length; r.optimal = task.optimal; }
    setResult(r);
    view.current?.hideArrow(); view.current?.highlight(null);
    if (view.current) view.current.o.locked = true;
  };

  const addErr = (e: string) => setErrors((x) => [...x, e]);

  /* ——— hamle (do) ——— */
  const onMove = (m: string, v: CubeView) => {
    if (task.kind !== 'do' || result) return;
    histRef.current = [...histRef.current, m]; setHist(histRef.current); setMoves((n) => n + 1);
    setLevel(0); v.highlight(null);
    if (task.goal(v.cube)) {
      const extra = moves + 1 > task.optimal * 2 + 4 ? `${histRef.current.length} hamlede bitti; en kısa yol ${task.optimal} hamle.` : '';
      setMsg({ t: 'Doğru! ' + extra, k: 'ok' });
      finish();
      return;
    }
    if (flagDeviation && expectNext.current) {
      if (m !== expectNext.current) {
        const cls = classifyMove(expectNext.current, m) || 'sapma';
        addErr(cls);
        const why: Record<string, string> = {
          'ters-yon': `Bu ${m}: yön ters oldu. Kesme işareti (') saat yönünün tersi demek.`,
          'notasyon-cift': `Bu ${m}: “2” iki kez (180°) çevirmek demek; tek çeyrek değil.`,
          'karsit-yuz': `Bu ${m}: karşı yüzü çevirdin. Harf hangi yüzü söylüyor?`,
          'yanlis-yuz': `Bu ${m}: farklı bir yüz.`,
          sapma: `Bu ${m}: diziden çıktın.`
        };
        setMsg({ t: why[cls] + ' Geri al (↶) ve tekrar dene.', k: 'warn' });
      } else setMsg(null);
      const nm = nextMove(task, v.cube, histRef.current);
      expectNext.current = nm?.[0] ?? null;
    } else setMsg(null);
  };

  const undo = () => {
    const v = view.current; if (!v || result) return;
    const t = v.undo(); if (!t) return;
    histRef.current = histRef.current.slice(0, -1); setHist(histRef.current);
    setTimeout(() => { if (flagDeviation && task.kind === 'do') expectNext.current = nextMove(task, v.cube, histRef.current)?.[0] ?? null; }, 400);
  };
  const reset = () => {
    const v = view.current; if (!v || result) return;
    v.setState(task.setup); histRef.current = []; setHist([]); setLevel(0); setMsg(null);
    if (flagDeviation) expectNext.current = parseAlg((task as DoTask).expected!)[0] ?? null;
  };

  /* ——— dokunma (tap) ——— */
  const onTap = (c: Parameters<NonNullable<TapTask['check']>>[0], face: Parameters<TapTask['check']>[1], v: CubeView) => {
    if (task.kind !== 'tap' || result) return;
    const r = task.check(c, face, v.cube);
    if (r.ok) {
      if (found.has(r.key!)) { setMsg({ t: 'Bunu zaten buldun. Başka bir tane ara.', k: 'warn' }); return; }
      const nf = new Set(found).add(r.key!); setFound(nf);
      const ids = [...nf].filter((k) => /^\d+$/.test(k)).map(Number);
      v.highlight(ids.length ? ids : null, false);
      if (nf.size >= task.need) { setMsg({ t: r.msg, k: 'ok' }); finish(); }
      else setMsg({ t: `${r.msg} ${nf.size}/${task.need}`, k: 'ok' });
    } else { addErr(r.err || 'yanlis'); setMsg({ t: r.msg, k: 'bad' }); }
  };

  /* ——— seçim (choice) ——— */
  const choose = (i: number) => {
    if (task.kind !== 'choice' || result || picked.includes(i)) return;
    setPicked((p) => [...p, i]);
    if (i === task.answer) { setMsg({ t: task.explain, k: 'ok' }); finish(); }
    else { addErr('secim'); setMsg({ t: 'Değil. Tekrar düşün.', k: 'bad' }); }
  };

  /* ——— ipucu merdiveni ——— */
  const hint = () => {
    if (result || left <= 0) return;
    const L = Math.min(4, level + 1);
    setLevel(L); setHints((h) => h + 1);
    const v = view.current;
    if (task.kind === 'do' && v) {
      const nm = L >= 3 ? nextMove(task, v.cube, histRef.current) : null;
      if (L === 1) { const f = task.focus?.(v.cube); if (f?.length) v.highlight(f); setMsg({ t: task.hints[0] }); }
      else if (L === 2) setMsg({ t: task.hints[1] });
      else if (!nm || !nm.length) setMsg({ t: 'Bu durumdan kısa bir yol bulamadım: geri al ya da baştan başla.', k: 'warn' });
      else if (L === 3) { v.showArrow(nm[0]); setMsg({ t: 'Ok, sıradaki hamlenin yönünü gösteriyor.' }); }
      else { v.showArrow(nm[0]); setMsg({ t: `Sıradaki hamle: **${nm[0]}**` + (nm.length > 1 ? ` (kalan ${nm.length} hamle)` : '') }); }
    } else if (task.kind === 'tap' && v) {
      if (L <= 2) setMsg({ t: task.hints[L - 1] });
      else if (L === 3) { const c = task.candidates?.(v.cube) ?? task.targets(v.cube); v.highlight(c); setMsg({ t: 'Aday parçalar vurgulandı.' }); }
      else { const t = task.targets(v.cube).filter((id) => !found.has(String(id))); v.highlight(t); setMsg({ t: 'Hedef vurgulandı: ona dokun.' }); }
    } else if (task.kind === 'choice') {
      if (L <= 2) setMsg({ t: task.hints[L - 1] });
      else {
        const wrong = task.options.map((_, i) => i).filter((i) => i !== task.answer && !hidden.includes(i) && !picked.includes(i));
        const drop = L === 3 ? wrong.slice(0, 1) : wrong;
        setHidden((h) => [...h, ...drop]); setMsg({ t: L === 3 ? 'Bir yanlış seçenek elendi.' : 'Yanlışlar elendi.' });
      }
    }
  };

  // Uçtan uca test kancası (yalnızca ca-debug bayrağıyla)
  useEffect(() => { try { if (localStorage.getItem('ca-debug')) (window as unknown as Record<string, unknown>).__ca = { task, view: view.current, nextMove, hist: () => histRef.current }; } catch { /* yok */ } });
  const doT = task.kind === 'do' ? task : null;
  const padMoves = useMemo(() => doT?.pad ?? [], [doT]);
  return (
    <>
      <div className="ltitle">{label}</div>
      <p className="prompt"><Md t={task.prompt} /></p>
      {showCube ? (
        <div className="stage">
          <Cube3D ref={view} setup={task.setup} onMove={onMove} onTap={onTap} turnByDrag={task.kind === 'do'} locked={task.kind !== 'do'} speed={app.settings.speed}
            label={task.kind === 'tap' ? '3D küp. Parçaya dokun; sürükleyerek küpü döndür.' : undefined} />
        </div>
      ) : <div style={{ flex: 1 }} />}
      {task.kind === 'do' && (
        <div className="tools">
          <button className="ghost" onClick={undo} aria-label="Son hamleyi geri al" disabled={!hist.length || !!result}><Icon n="undo" /></button>
          <button className="ghost" onClick={reset} aria-label="Baştan başla" disabled={!!result}><Icon n="reset" /></button>
          <span className="log grow" aria-live="off">{hist.join(' ') || 'Sürükle ya da düğmelere bas'}</span>
        </div>
      )}
      <div className="sheet">
        {task.kind === 'choice' && (
          <div className="opts" role="group" aria-label="Seçenekler">
            {task.options.map((o, i) => (
              <button key={i} onClick={() => choose(i)} disabled={!!result && i !== task.answer}
                className={picked.includes(i) ? (i === task.answer ? 'ok' : 'bad') : hidden.includes(i) ? 'x' : ''}
                aria-hidden={hidden.includes(i) || undefined}>{o}</button>
            ))}
          </div>
        )}
        {msg && <div className={'msg ' + (msg.k || '')} role="status"><Md t={msg.t} /></div>}
        {result ? (
          <button className="cta" onClick={() => onDone(result)} autoFocus>{next}</button>
        ) : (
          <>
            <div className="hrow">
              <ol className="ladder" aria-label={`İpucu kademesi ${level}/4`}>
                {LADDER.map((n, i) => <li key={n} title={n} className={i < level ? 'on' : budget !== Infinity && i >= level + Math.max(0, left) ? 'x' : ''} />)}
              </ol>
              <button className="cta in s" onClick={hint} disabled={left <= 0}>
                {budget === 0 ? 'Yardımsız' : left <= 0 ? 'İpucu bitti' : budget === Infinity ? 'İpucu' : `İpucu · ${left}`}
              </button>
            </div>
            {doT && (
              <div className="pad" role="group" aria-label="Hamle düğmeleri">
                {padMoves.map((m) => <button key={m} onClick={() => view.current && !view.current.busy && void view.current.play(m)}>{m}</button>)}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

/** Ders hatırlama sorusunu seçim görevine çevir */
export const recallTask = (r: { q: string; options: string[]; answer: number; explain: string }): ChoiceTask => ({
  kind: 'choice', prompt: r.q, options: r.options, answer: r.answer, explain: r.explain, showCube: false, setup: '', tags: ['hatirlama'],
  hints: ['Dersin başındaki anlatımı düşün.', 'Kesinlikle yanlış olanı ele, sonra kalanları karşılaştır.']
});
