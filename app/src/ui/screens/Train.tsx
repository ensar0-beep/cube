import { useEffect, useRef, useState } from 'react';
import { lessonById } from '../../curriculum';
import { ALGS } from '../../curriculum/algs';
import { scramble } from '../../engine/cube';
import { Cube3D } from '../../render/Cube3D';
import type { CubeView } from '../../render/CubeView';
import { aoN, fmtTime } from '../../tutor/learner';
import { STAGES, stageReached } from '../../tutor/stages';
import { addSolve, deleteSolve, editSolve, markDone, Solve, store } from '../../storage/store';
import { idToHash, useApp } from '../hooks';
import { Icon } from '../icons';
import { ConfirmButton } from '../md';
import { algUnlocked, isMastered, weakestLesson } from '../plan';

type Tab = 'modlar' | 'fiziksel' | 'sanal';
const solveMs = (s: Solve) => (s.ms == null ? null : s.ms + (s.plus2 ? 2000 : 0));

export function Train() {
  const app = useApp();
  const [tab, setTab] = useState<Tab>('modlar');
  return (
    <>
      <header className="top" style={{ padding: '14px 0 8px' }}><h1>Antrenman</h1></header>
      <div className="seg" role="group" aria-label="Antrenman türü" style={{ marginBottom: 14 }}>
        {(['modlar', 'fiziksel', 'sanal'] as Tab[]).map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'modlar' ? 'Modlar' : t === 'fiziksel' ? 'Fiziksel küp' : 'Sanal küp'}</button>
        ))}
      </div>
      {tab === 'modlar' && <Modes />}
      {tab === 'fiziksel' && <PhysicalTimer key="f" />}
      {tab === 'sanal' && <VirtualTimer key={'s' + app.settings.speed} />}
    </>
  );
}

function Modes() {
  const app = useApp();
  const weak = weakestLesson(app);
  const mastered = (id: string) => isMastered(app, id);
  const algs = ALGS.filter((a) => algUnlocked(app, a.id));
  const modes: { href: string; t: string; s: string; on: boolean; why?: string }[] = [
    { href: weak ? '#pratik-' + idToHash(weak) : '', t: 'Zayıf nokta', s: weak ? `${lessonById(weak)?.title}: son denemelerde zorlandığın konu` : 'Henüz belirgin bir zayıf nokta yok', on: !!weak },
    { href: '#pratik-3-3', t: 'Notasyon refleksi', s: "R, R', R2… tek hamleleri hızla oku ve yap", on: mastered('3.3'), why: '3.3 dersinden sonra açılır' },
    { href: '#pratik-4-2', t: 'Diziyi geri alma', s: 'Ters diziyi kafadan çıkar', on: mastered('4.2'), why: '4.2 dersinden sonra açılır' },
    { href: '#pratik-5-2', t: 'Beyaz artı', s: 'Rastgele durumlarda artı kenarı, artıyı bozmadan', on: mastered('5.2'), why: '5.2 dersinden sonra açılır' },
    { href: '#pratik-6-3', t: 'Beyaz köşeler', s: 'Köşe indirme ve beyaz-yukarı durumlar', on: mastered('6.3'), why: '6.3 dersinden sonra açılır' },
    { href: '#alg-hepsi', t: 'Algoritma tekrarı', s: algs.length ? `${algs.length} algoritma: durumdan algoritmaya` : 'Algoritmalar derslerle açılır', on: algs.length > 0, why: '4.3 dersinden sonra açılır' }
  ];
  return (
    <ul className="list">
      {modes.map((m) => (
        <li key={m.t}>
          {m.on
            ? <a className="item" href={m.href} style={{ color: 'inherit', textDecoration: 'none' }}><span className="ic" aria-hidden="true"><Icon n="cube" /></span><span><b>{m.t}</b><small>{m.s}</small></span><Icon n="play" /></a>
            : <div className="item" style={{ opacity: 0.55 }}><span className="ic" aria-hidden="true"><Icon n="lock" /></span><span><b>{m.t}</b><small>{m.why || m.s}</small></span><span /></div>}
        </li>
      ))}
    </ul>
  );
}

function Stats({ src }: { src: Solve['src'] }) {
  const app = useApp();
  const list = app.solves.filter((s) => s.src === src);
  const times = list.map(solveMs);
  const ok = times.filter((t): t is number => t != null);
  return (
    <>
      <div className="kv" style={{ margin: '12px 0' }}>
        <div><b>{fmtTime(ok.length ? Math.min(...ok) : null)}</b><span>En iyi</span></div>
        <div><b>{fmtTime(aoN(times, 5))}</b><span>Ao5</span></div>
        <div><b>{fmtTime(aoN(times, 12))}</b><span>Ao12</span></div>
      </div>
      {list.length > 0 && <div className="solves" aria-label="Son çözümler">
        {list.slice(-24).reverse().map((s) => <SolveChip key={s.id} s={s} />)}
      </div>}
    </>
  );
}
function SolveChip({ s }: { s: Solve }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="card" style={{ gridColumn: '1/-1', margin: 0 }}>
      <p className="mono sm" style={{ margin: '0 0 8px' }}>{fmtTime(solveMs(s))}{s.plus2 ? ' (+2)' : ''} · {new Date(s.at).toLocaleString('tr-TR')}<br /><span className="mu">{s.scramble}</span>{s.moves != null && <><br />{s.moves} hamle · {(s.moves / ((s.ms || 1) / 1000)).toFixed(2)} TPS</>}</p>
      <div className="row wrap">
        <button className="ghost" onClick={() => editSolve(s.id, { plus2: !s.plus2 })}>+2</button>
        <button className="ghost" onClick={() => editSolve(s.id, { ms: null })}>DNF</button>
        <ConfirmButton label="Sil" ask="Evet, sil" onYes={() => deleteSolve(s.id)} />
        <button className="ghost" onClick={() => setOpen(false)}>Kapat</button>
      </div>
    </div>
  ) : <button onClick={() => setOpen(true)}>{fmtTime(solveMs(s))}{s.plus2 ? '+' : ''}</button>;
}

/** Fiziksel küp kronometresi: basılı tut → yeşil → bırak = başla; dokun = dur */
function PhysicalTimer() {
  const app = useApp();
  const [scr, setScr] = useState(() => scramble(20));
  const [phase, setPhase] = useState<'idle' | 'inspect' | 'hold' | 'ready' | 'run'>('idle');
  const [now, setNow] = useState(0);
  const [last, setLast] = useState<number | null>(null);
  const t0 = useRef(0), insp0 = useRef(0), holdT = useRef<ReturnType<typeof setTimeout>>(), ph = useRef(phase);
  ph.current = phase;
  const raf = useRef(0);
  useEffect(() => {
    const tick = () => { setNow(performance.now()); raf.current = requestAnimationFrame(tick); };
    if (phase === 'run' || phase === 'inspect') raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [phase]);

  const down = () => {
    const p = ph.current;
    if (p === 'run') { stop(); return; }
    if (p === 'idle' && app.settings.inspection) { insp0.current = performance.now(); setPhase('inspect'); return; }
    if (p === 'idle' || p === 'inspect') { setPhase('hold'); holdT.current = setTimeout(() => setPhase('ready'), 350); }
  };
  const up = () => {
    const p = ph.current;
    clearTimeout(holdT.current);
    if (p === 'ready') { t0.current = performance.now(); setPhase('run'); }
    else if (p === 'hold') setPhase(insp0.current ? 'inspect' : 'idle');
  };
  const stop = () => {
    const ms = Math.round(performance.now() - t0.current);
    const inspMs = insp0.current ? t0.current - insp0.current : 0;
    const penalty = inspMs > 17000 ? 'dnf' : inspMs > 15000 ? 'p2' : '';
    addSolve({ id: Math.random().toString(36).slice(2, 10), at: Date.now(), ms: penalty === 'dnf' ? null : ms, plus2: penalty === 'p2' || undefined, src: 'fiziksel', scramble: scr });
    markDone('sure');
    insp0.current = 0; setLast(ms); setPhase('idle'); setScr(scramble(20));
  };
  useEffect(() => {
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat && !(e.target as HTMLElement).closest('button,input,select')) { e.preventDefault(); down(); } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); up(); } };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
  });
  const shown = phase === 'run' ? now - t0.current : phase === 'inspect' ? null : last;
  const insp = phase === 'inspect' ? Math.max(0, 15 - Math.floor((now - insp0.current) / 1000)) : null;
  return (
    <>
      <p className="scr" aria-label="Karıştırma">{scr}</p>
      <button className={'timer ' + (phase === 'hold' ? 'hold' : phase === 'ready' ? 'ready' : phase === 'run' ? 'run' : '')}
        onPointerDown={(e) => { e.preventDefault(); down(); }} onPointerUp={up} onPointerCancel={up}
        aria-label={phase === 'run' ? 'Durdurmak için dokun' : 'Başlatmak için basılı tut, yeşil olunca bırak'}>
        <span>
          <span className="t">{insp != null ? insp : fmtTime(shown ?? 0)}</span>
          <span className="mu sm" style={{ display: 'block', marginTop: 8 }}>
            {phase === 'run' ? 'Dokun ya da boşluk: dur' : phase === 'inspect' ? 'İnceleme · başlamak için basılı tut' : phase === 'ready' ? 'Bırak!' : 'Basılı tut, yeşil olunca bırak (boşluk tuşu da olur)'}
          </span>
        </span>
      </button>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="ghost" onClick={() => setScr(scramble(20))} disabled={phase !== 'idle'}><Icon n="reset" />Yeni karıştırma</button>
        <label className="row sm grow" style={{ justifyContent: 'flex-end' }}>
          <input type="checkbox" checked={app.settings.inspection} onChange={(e) => store.update((s) => ({ ...s, settings: { ...s.settings, inspection: e.target.checked } }))} /> 15 sn inceleme
        </label>
      </div>
      <p className="xs mu" style={{ marginTop: 8 }}>Fiziksel küpte yalnızca süre ölçülür; hamle sayısı ve TPS ölçülemediği için gösterilmez.</p>
      <Stats src="fiziksel" />
    </>
  );
}

/** Sanal küp: ilk hamleyle başlar, çözülünce durur; hamle, TPS ve aşama süreleri gerçek ölçüm */
function VirtualTimer() {
  const app = useApp();
  const [scr, setScr] = useState(() => scramble(20));
  const v = useRef<CubeView | null>(null);
  const [run, setRun] = useState<{ t0: number; moves: number; splits: (number | null)[]; stage: number } | null>(null);
  const [res, setRes] = useState<{ ms: number; moves: number; splits: (number | null)[] } | null>(null);
  const [, force] = useState(0);
  const runRef = useRef(run); runRef.current = run;
  useEffect(() => { if (!run) return; const t = setInterval(() => force((x) => x + 1), 100); return () => clearInterval(t); }, [run]);

  const onMove = (_m: string, view: CubeView) => {
    let r = runRef.current;
    if (!r) { if (res) return; r = { t0: performance.now(), moves: 0, splits: [null, null, null, null, null], stage: 0 }; }
    const now = performance.now();
    const st = stageReached(view.cube);
    const splits = [...r.splits];
    for (let k = r.stage; k < st; k++) splits[k] = Math.round(now - r.t0);
    const nr = { ...r, moves: r.moves + 1, splits, stage: Math.max(r.stage, st) };
    if (view.cube.isSolved()) {
      const ms = Math.round(now - r.t0);
      addSolve({ id: Math.random().toString(36).slice(2, 10), at: Date.now(), ms, src: 'sanal', scramble: scr, moves: nr.moves, splits });
      markDone('sure');
      setRes({ ms, moves: nr.moves, splits }); setRun(null); view.o.locked = true; return;
    }
    setRun(nr);
  };
  const fresh = () => { const s = scramble(20); setScr(s); setRun(null); setRes(null); if (v.current) { v.current.o.locked = false; v.current.setState(s); } };
  const ms = run ? performance.now() - run.t0 : res?.ms ?? 0;
  return (
    <>
      <p className="scr" aria-label="Karıştırma">{scr}</p>
      <div className="row" style={{ alignItems: 'baseline' }}>
        <span className="big mono grow">{fmtTime(ms)}</span>
        <span className="mu sm">{run ? `${run.moves} hamle` : res ? `${res.moves} hamle · ${(res.moves / (res.ms / 1000)).toFixed(2)} TPS` : 'İlk hamlede başlar'}</span>
      </div>
      <div style={{ height: 300, margin: '0 -18px' }}><Cube3D ref={v} setup={scr} speed={Math.max(2, app.settings.speed * 2)} onMove={onMove} label="Sanal küp: sürükle ya da harf tuşları" /></div>
      <div className="row wrap" style={{ gap: 6 }}>
        {STAGES.map((n, i) => {
          const sp = (run || res)?.splits[i];
          return <span key={n} className={'pill' + (sp != null ? ' ok' : '')}>{n}{sp != null ? ' ' + fmtTime(sp) : ''}</span>;
        })}
      </div>
      <button className="cta b" style={{ marginTop: 12 }} onClick={fresh}>{res ? 'Yeni çözüm' : 'Yeniden karıştır'}</button>
      <p className="xs mu" style={{ marginTop: 8 }}>Aşama süreleri başlangıç yöntemine göre otomatik algılanır (beyaz artı → ilk katman → ikinci katman → sarı artı → çözüm).</p>
      <Stats src="sanal" />
    </>
  );
}
