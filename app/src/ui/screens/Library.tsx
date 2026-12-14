import { useRef, useState } from 'react';
import { Alg, ALGS } from '../../curriculum/algs';
import { MODULES } from '../../curriculum';
import { Cube, Face, invertAlg } from '../../engine/cube';
import { Cube3D } from '../../render/Cube3D';
import { COLORS, CubeView } from '../../render/CubeView';
import { ALG_STATUS, algStatus, fmtTime, median } from '../../tutor/learner';
import { useApp } from '../hooks';
import { Icon } from '../icons';
import { algUnlocked, itemTitle } from '../plan';

/** Algoritmanın başlangıç durumu: beyaz altta, sarı üstte (z2) */
export const startCube = (a: Alg) => new Cube().apply('z2 ' + invertAlg(a.alg));
export const endCube = () => new Cube().apply('z2');

/** İzometrik küp çizimi: üst, ön, sağ yüzler */
export function IsoCube({ cube, size = 64, label }: { cube: Cube; size?: number; label: string }) {
  const f = cube.facelets();
  const s = 10, cx = 50, cy = 50;
  const U = (r: number, k: number) => [cx + (k - r) * s * 0.87, cy - 30 + (k + r) * s * 0.5];
  const poly = (pts: number[][], c: Face, key: string) => <polygon key={key} points={pts.map((p) => p.join(',')).join(' ')} fill={COLORS[c]} stroke="#16161a" strokeWidth="1.2" strokeLinejoin="round" />;
  const out: JSX.Element[] = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
    const a = U(r, k), b = U(r, k + 1), c = U(r + 1, k + 1), d = U(r + 1, k);
    out.push(poly([a, b, c, d], f.U[r * 3 + k], `u${r}${k}`));
  }
  const F0 = U(3, 0); // ön yüzün sol üst köşesi
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
    const p = (rr: number, kk: number) => [F0[0] + kk * s * 0.87, F0[1] + kk * s * 0.5 + rr * s];
    out.push(poly([p(r, k), p(r, k + 1), p(r + 1, k + 1), p(r + 1, k)], f.F[r * 3 + k], `f${r}${k}`));
  }
  const R0 = U(3, 3);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
    const p = (rr: number, kk: number) => [R0[0] + kk * s * 0.87, R0[1] - kk * s * 0.5 + rr * s];
    out.push(poly([p(r, k), p(r, k + 1), p(r + 1, k + 1), p(r + 1, k)], f.R[r * 3 + k], `r${r}${k}`));
  }
  return <svg viewBox="20 12 60 74" width={size} height={size} role="img" aria-label={label}>{out}</svg>;
}
/** Son katman diyagramı: üst yüz + yan şeritler */
export function LLDiagram({ cube, size = 64, label }: { cube: Cube; size?: number; label: string }) {
  const f = cube.facelets();
  const c = (x: number, y: number, w: number, h: number, col: Face, k: string) => <rect key={k} x={x} y={y} width={w} height={h} rx="1.5" fill={COLORS[col]} stroke="#16161a" strokeWidth="1" />;
  const out: JSX.Element[] = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) out.push(c(14 + k * 24, 14 + r * 24, 24, 24, f.U[r * 3 + k], `u${r}${k}`));
  for (let k = 0; k < 3; k++) {
    out.push(c(14 + k * 24, 89, 24, 9, f.F[k], `f${k}`));
    out.push(c(14 + (2 - k) * 24, 2, 24, 9, f.B[k], `b${k}`));
    out.push(c(89, 14 + (2 - k) * 24, 9, 24, f.R[k], `r${k}`));
    out.push(c(2, 14 + k * 24, 9, 24, f.L[k], `l${k}`));
  }
  return <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={label}>{out}</svg>;
}
const Diagram = ({ a, cube, size, label }: { a: Alg; cube: Cube; size?: number; label: string }) =>
  a.view === 'll' ? <LLDiagram cube={cube} size={size} label={label} /> : <IsoCube cube={cube} size={size} label={label} />;

export function Library() {
  const app = useApp();
  const [open, setOpen] = useState<Alg | null>(null);
  const groups = [...new Set(ALGS.map((a) => a.group))];
  return (
    <>
      <header className="top" style={{ padding: '14px 0 4px' }}><h1>Kütüphane</h1></header>
      <p className="mu sm">Algoritmalar ilgili dersi geçince açılır. Durum, tekrar performansından hesaplanır.</p>
      {groups.map((g) => (
        <section key={g}>
          <h3 style={{ marginTop: 14 }}>{g}</h3>
          {ALGS.filter((a) => a.group === g).map((a) => {
            const on = algUnlocked(app, a.id);
            const st = algStatus(app.srs['A:' + a.id], app.attempts.filter((x) => x.lesson === 'A:' + a.id), Date.now());
            return (
              <button key={a.id} className={'alg' + (on ? '' : ' lock')} onClick={() => setOpen(a)}>
                <Diagram a={a} cube={startCube(a)} label={`${a.name} başlangıç durumu`} />
                <span>
                  <b>{a.name}</b>
                  <code>{a.alg}</code>
                  <span className="row" style={{ marginTop: 4 }}>
                    {on ? <span className={'pill ' + ['', 'b', 'y', 'ok', 'ok'][st]}>{ALG_STATUS[st]}</span>
                      : <span className="pill"><Icon n="lock" /> {a.unlockedBy ? `${itemTitle(a.unlockedBy).split(' · ')[0]} dersiyle açılır` : `Modül ${a.lockedUntil}: ${MODULES[a.lockedUntil! - 1].title}`}</span>}
                  </span>
                </span>
              </button>
            );
          })}
        </section>
      ))}
      {open && <AlgSheet a={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function AlgSheet({ a, onClose }: { a: Alg; onClose: () => void }) {
  const app = useApp();
  const v = useRef<CubeView | null>(null);
  const [busy, setBusy] = useState(false);
  const on = algUnlocked(app, a.id);
  const it = app.srs['A:' + a.id];
  const at = app.attempts.filter((x) => x.lesson === 'A:' + a.id);
  const st = algStatus(it, at, Date.now());
  const ok = at.filter((x) => x.ok).length;
  const play = async () => {
    if (!v.current || busy) return;
    setBusy(true); v.current.setState('z2 ' + invertAlg(a.alg));
    await v.current.play(a.alg, { arrows: true, slow: true, silent: true }); setBusy(false);
  };
  const d = (t?: number) => (t ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '—');
  return (
    <div className="sheet-ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={a.name}>
        <div className="grab" />
        <div className="row"><h2 className="grow">{a.name}</h2><button className="back" onClick={onClose} aria-label="Kapat"><Icon n="close" /></button></div>
        <p className="mu sm" style={{ margin: 0 }}><i className="en">{a.en}</i> · {a.group}</p>
        <p style={{ marginTop: 8 }}>{a.use}</p>
        <div className="row" style={{ justifyContent: 'center', gap: 18 }}>
          <figure style={{ margin: 0, textAlign: 'center' }}><Diagram a={a} cube={startCube(a)} size={110} label="Başlangıç" /><figcaption className="xs mu">Başlangıç</figcaption></figure>
          <span aria-hidden="true" style={{ fontSize: 24 }}>→</span>
          <figure style={{ margin: 0, textAlign: 'center' }}><Diagram a={a} cube={endCube()} size={110} label="Hedef" /><figcaption className="xs mu">Hedef</figcaption></figure>
        </div>
        <p className="mono" style={{ fontSize: 20, fontWeight: 700, textAlign: 'center', margin: '10px 0' }}>{a.alg}</p>
        <div style={{ height: 220 }}><Cube3D ref={v} setup={'z2 ' + invertAlg(a.alg)} turnByDrag={false} locked speed={app.settings.speed} /></div>
        <div className="row" style={{ justifyContent: 'center', marginBottom: 10 }}>
          <button className="ghost" onClick={play} disabled={busy}><Icon n="play" />Yavaş oynat</button>
          <button className="ghost" onClick={() => v.current?.setState('z2 ' + invertAlg(a.alg))} disabled={busy}><Icon n="reset" />Baştan</button>
        </div>
        <div className="card"><h3>Parmak hareketleri</h3><p className="sm" style={{ margin: 0 }}>{a.finger}</p></div>
        {a.alts.length > 0 && <div className="card"><h3>Alternatifler</h3>{a.alts.map((x) => <p key={x} className="mono sm" style={{ margin: '2px 0' }}>{x}</p>)}</div>}
        <div className="kv" style={{ marginBottom: 12 }}>
          <div><b>{at.length ? `%${Math.round((ok / at.length) * 100)}` : '—'}</b><span>Başarı ({at.length} deneme)</span></div>
          <div><b>{at.length ? fmtTime(median(at.map((x) => x.ms))) : '—'}</b><span>Ortanca süre</span></div>
          <div><b style={{ fontSize: 15 }}>{on ? ALG_STATUS[st] : 'Kilitli'}</b><span>Durum</span></div>
          <div><b style={{ fontSize: 17 }}>{d(it?.last)}</b><span>Son tekrar</span></div>
          <div><b style={{ fontSize: 17 }}>{d(it?.due)}</b><span>Sonraki tekrar</span></div>
        </div>
        {on ? <a className="cta" href={'#alg-' + a.id} onClick={onClose} style={{ textDecoration: 'none' }}>Pratik yap</a>
          : <p className="empty">Bu algoritma, ilgili dersi yardımsız geçtiğinde açılır.</p>}
      </div>
    </div>
  );
}
