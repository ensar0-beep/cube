import { useRef, useState } from 'react';
import { ALL_LESSONS } from '../../curriculum';
import { aoN, fmtTime, median } from '../../tutor/learner';
import { STAGES } from '../../tutor/stages';
import { dayKey, exportJSON, importJSON, resetAll, Solve, store } from '../../storage/store';
import { useApp, useSync } from '../hooks';
import { ConfirmButton, SKILL_LABEL } from '../md';
import { ERR_LABEL, streak, weakErrors } from '../plan';
import { toast } from '../App';

const solveMs = (s: Solve) => (s.ms == null ? null : s.ms + (s.plus2 ? 2000 : 0));

/** Tek seri çubuk grafik (son 7 gün, dakika). Değerler başlıkta; tablo görünümü ayrıca var. */
function DayBars({ data }: { data: { label: string; v: number; today: boolean }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 320, H = 130, pad = 22, max = Math.max(1, ...data.map((d) => d.v));
  const bw = (W - 8) / data.length;
  return (
    <div style={{ position: 'relative' }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Son 7 günde çalışma dakikaları">
        <line x1="0" x2={W} y1={H - pad} y2={H - pad} stroke="var(--ln)" strokeWidth="1" />
        {data.map((d, i) => {
          const h = (d.v / max) * (H - pad - 14), x = 4 + i * bw + 3, w = bw - 6, y = H - pad - h;
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={4 + i * bw} y="0" width={bw} height={H} fill="transparent" />
              {h > 0 && <path d={`M${x},${H - pad} V${y + Math.min(4, h)} q0,-4 4,-4 h${w - 8} q4,0 4,4 V${H - pad} Z`} fill={d.today ? 'var(--y)' : 'var(--f)'} />}
              <text x={x + w / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--mu)" fontWeight="700">{d.label}</text>
            </g>
          );
        })}
      </svg>
      {hover != null && <div className="pill" style={{ position: 'absolute', top: 0, left: `${((hover + 0.5) / data.length) * 100}%`, transform: 'translateX(-50%)', background: 'var(--ink)', color: 'var(--ph)' }}>{data[hover].v} dk</div>}
    </div>
  );
}

/** Tek seri çizgi: çözüm süreleri (eski → yeni) */
function TimeLine({ list }: { list: Solve[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = list.slice(-50).map((s) => ({ s, t: solveMs(s) })).filter((p): p is { s: Solve; t: number } => p.t != null);
  if (pts.length < 2) return null;
  const W = 320, H = 120, L = 34, B = 16;
  const lo = Math.min(...pts.map((p) => p.t)), hi = Math.max(...pts.map((p) => p.t));
  const y = (t: number) => 8 + (1 - (t - lo) / Math.max(1, hi - lo)) * (H - B - 16);
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - 8);
  return (
    <div style={{ position: 'relative' }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Son ${pts.length} çözümün süresi`}
        onPointerMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(pts.length - 1, Math.round(((px - L) / (W - L - 8)) * (pts.length - 1))))); }}
        onPointerLeave={() => setHover(null)}>
        {[lo, hi].map((t) => <g key={t}><line x1={L} x2={W - 8} y1={y(t)} y2={y(t)} stroke="var(--ln)" /><text x={L - 4} y={y(t) + 4} fontSize="10" textAnchor="end" fill="var(--mu)">{(t / 1000).toFixed(0)}s</text></g>)}
        <polyline points={pts.map((p, i) => `${x(i)},${y(p.t)}`).join(' ')} fill="none" stroke="var(--f)" strokeWidth="2" strokeLinejoin="round" />
        {hover != null && <><line x1={x(hover)} x2={x(hover)} y1="4" y2={H - B} stroke="var(--mu)" strokeDasharray="3 3" /><circle cx={x(hover)} cy={y(pts[hover].t)} r="5" fill="var(--f)" stroke="var(--ph)" strokeWidth="2" /></>}
      </svg>
      {hover != null && <div className="pill" style={{ position: 'absolute', top: 0, right: 0, background: 'var(--ink)', color: 'var(--ph)' }}>{fmtTime(pts[hover].t)} · {new Date(pts[hover].s.at).toLocaleDateString('tr-TR')}</div>}
    </div>
  );
}

export function ProgressScreen() {
  const app = useApp();
  const sync = useSync();
  const [src, setSrc] = useState<Solve['src']>('sanal');
  const file = useRef<HTMLInputElement>(null);
  const [box, setBox] = useState<string | null>(null);
  const ready = ALL_LESSONS.length;
  const mastered = ALL_LESSONS.filter((l) => app.lessons[l.id]?.status === 'mastered').length;
  const totalMs = Object.values(app.days).reduce((a, d) => a + d.ms, 0);
  const totalMin = Math.round(totalMs / 60000);
  const days = Array.from({ length: 7 }, (_, i) => { const t = Date.now() - (6 - i) * 86400000; return { label: new Date(t).toLocaleDateString('tr-TR', { weekday: 'short' }), v: Math.round((app.days[dayKey(t)]?.ms || 0) / 6000) / 10, today: i === 6 }; });
  const indep = app.attempts.filter((a) => ['solo', 'exam', 'review'].includes(a.stage));
  const recent = indep.slice(-40);
  const skills = Object.entries(app.skills).sort((a, b) => b[1] - a[1]);
  const errs = weakErrors(app).slice(0, 4);
  const list = app.solves.filter((s) => s.src === src);
  const times = list.map(solveMs);
  const ok = times.filter((t): t is number => t != null);
  const vm = list.filter((s) => s.moves != null && s.ms != null);
  const settings = (p: Partial<typeof app.settings>) => store.update((s) => ({ ...s, settings: { ...s.settings, ...p } }));

  return (
    <>
      <header className="top" style={{ padding: '14px 0 8px' }}><h1>İlerleme</h1></header>
      <div className="kv" style={{ marginBottom: 12 }}>
        <div><b>{mastered}/{ready}</b><span>Ustalaşılan ders</span></div>
        <div><b>{totalMs && totalMin < 1 ? '<1' : totalMin} dk</b><span>Toplam çalışma</span></div>
        <div><b>{streak(app)}</b><span>Gün serisi</span></div>
      </div>

      <div className="card">
        <h3>Son 7 gün</h3>
        {totalMs === 0 ? <p className="empty">İlk görevini yaptığında burada günlük çalışma süren görünecek.</p> : <>
          <DayBars data={days} />
          <details className="xs mu"><summary>Tablo</summary><table><tbody>{days.map((d) => <tr key={d.label}><td>{d.label}</td><td>{d.v} dk</td></tr>)}</tbody></table></details>
        </>}
      </div>

      <div className="card">
        <h3>Yardımsız doğruluk</h3>
        {recent.length < 3 ? <p className="empty sm">Yardımsız aşamalarda en az 3 görev yapınca hesaplanır.</p> : (
          <p style={{ margin: 0 }}><span className="big">%{Math.round((recent.filter((a) => a.ok).length / recent.length) * 100)}</span> <span className="mu sm">son {recent.length} yardımsız görev · ortanca {(median(recent.map((a) => a.ms)) / 1000).toFixed(1)} sn</span></p>
        )}
      </div>

      <div className="card">
        <h3>Beceriler</h3>
        <p className="xs mu">Her beceri için “öğrenmiş olma olasılığı”: yalnızca yardımsız denemelerle güncellenir.</p>
        {skills.length === 0 ? <p className="empty sm">Henüz ölçülmüş beceri yok.</p> : skills.map(([k, p]) => (
          <div key={k} style={{ margin: '8px 0' }}>
            <div className="row sm"><span className="grow" style={{ fontWeight: 700 }}>{SKILL_LABEL[k] || k}</span><span className="mu">%{Math.round(p * 100)}</span></div>
            <div className="bar" role="progressbar" aria-label={SKILL_LABEL[k] || k} aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${p * 100}%`, background: p >= 0.95 ? 'var(--ok)' : 'var(--f)' }} /></div>
          </div>
        ))}
      </div>

      {errs.length > 0 && <div className="card">
        <h3>Sık yapılan hatalar</h3>
        {errs.map(([k, n]) => <p key={k} className="sm" style={{ margin: '4px 0' }}>{ERR_LABEL[k] || k} <span className="mu">· {n} kez</span></p>)}
        <p className="xs mu" style={{ margin: '6px 0 0' }}>Bunlar tekrar ve odaklı pratik seçiminde kullanılır.</p>
      </div>}

      <div className="card">
        <div className="row" style={{ marginBottom: 8 }}><h3 className="grow" style={{ margin: 0 }}>Çözümler</h3>
          <div className="seg" role="group" aria-label="Kaynak">{(['sanal', 'fiziksel'] as const).map((s) => <button key={s} aria-pressed={src === s} onClick={() => setSrc(s)}>{s === 'sanal' ? 'Sanal' : 'Fiziksel'}</button>)}</div>
        </div>
        {list.length === 0 ? <p className="empty sm">{src === 'sanal' ? 'Henüz sanal küp çözümü yok. Antrenman → Sanal küp.' : 'Henüz fiziksel çözüm yok. Antrenman → Fiziksel küp kronometresi.'}</p> : <>
          <div className="kv">
            <div><b>{fmtTime(ok.length ? Math.min(...ok) : null)}</b><span>En iyi</span></div>
            <div><b>{fmtTime(ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null)}</b><span>Ortalama ({list.length})</span></div>
            <div><b>{fmtTime(aoN(times, 5))}</b><span>Ao5</span></div>
            <div><b>{fmtTime(aoN(times, 12))}</b><span>Ao12</span></div>
            <div><b>{fmtTime(aoN(times, 100))}</b><span>Ao100</span></div>
            {src === 'sanal' && vm.length > 0 && <div><b>{(vm.reduce((a, s) => a + s.moves! / (s.ms! / 1000), 0) / vm.length).toFixed(2)}</b><span>TPS · {Math.round(vm.reduce((a, s) => a + s.moves!, 0) / vm.length)} hamle</span></div>}
          </div>
          <div style={{ marginTop: 10 }}><TimeLine list={list} /></div>
          {src === 'sanal' && vm.length > 0 && <div style={{ marginTop: 8 }}>
            <p className="xs mu" style={{ margin: '0 0 4px' }}>Aşama başına ortanca süre</p>
            {STAGES.map((n, i) => {
              const d = vm.map((s) => s.splits?.[i] != null ? s.splits![i]! - (i ? s.splits![i - 1] ?? 0 : 0) : null).filter((x): x is number => x != null);
              return <p key={n} className="sm row" style={{ margin: '2px 0' }}><span className="grow">{n}</span><span className="mono">{d.length ? fmtTime(median(d)) : '—'}</span></p>;
            })}
          </div>}
          {src === 'fiziksel' && <p className="xs mu" style={{ marginTop: 8 }}>Fiziksel küpte hamle sayısı ve TPS ölçülemez; bu yüzden gösterilmez.</p>}
        </>}
      </div>

      <div className="card">
        <h3>Ayarlar</h3>
        <label className="row sm" style={{ margin: '8px 0' }}><span className="grow">Günlük hedef</span>
          <select value={app.profile.dailyMin} onChange={(e) => store.update((s) => ({ ...s, profile: { ...s.profile, dailyMin: +e.target.value } }))}>{[10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} dk</option>)}</select></label>
        <label className="row sm" style={{ margin: '8px 0' }}><span className="grow">Animasyon hızı</span>
          <input type="range" min="0.5" max="3" step="0.25" value={app.settings.speed} onChange={(e) => settings({ speed: +e.target.value })} aria-valuetext={`${app.settings.speed}×`} /><span className="mono xs">{app.settings.speed}×</span></label>
        <label className="row sm" style={{ margin: '8px 0' }}><span className="grow">15 sn inceleme (kronometre)</span><input type="checkbox" checked={app.settings.inspection} onChange={(e) => settings({ inspection: e.target.checked })} /></label>
        <p className="xs mu">Kayıt: {sync === 'eşitlendi' ? 'hesabınla eşitlendi (cihazlar arası).' : sync === 'hata' ? 'eşitleme hatası; veriler bu cihazda güvende.' : 'bu cihazda. Yedeği kopyalayıp saklayabilirsin.'}</p>
        <div className="row wrap">
          <button className="ghost" onClick={async () => { try { await navigator.clipboard.writeText(exportJSON()); toast('Yedek panoya kopyalandı.'); } catch { setBox(exportJSON()); } }}>Yedeği kopyala</button>
          <button className="ghost" onClick={() => setBox(box === null ? '' : null)}>Yedeği yapıştır</button>
          <button className="ghost" onClick={() => file.current?.click()}>Dosyadan yükle</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) toast(importJSON(await f.text()) ? 'Veriler yüklendi.' : 'Dosya okunamadı.'); e.target.value = ''; }} />
          <ConfirmButton label="Sıfırla" ask="Tüm ilerlemeyi sil" onYes={resetAll} />
        </div>
        {box !== null && <div style={{ marginTop: 10 }}>
          <textarea value={box} onChange={(e) => setBox(e.target.value)} rows={4} style={{ width: '100%', fontSize: 13, fontFamily: 'var(--mono)', borderRadius: 12, padding: 8, border: '1px solid var(--ln)', background: 'var(--ph)' }} aria-label="Yedek metni" placeholder="Yedek metnini buraya yapıştır" />
          <div className="row" style={{ marginTop: 6 }}>
            <button className="ghost" disabled={!box.trim()} onClick={() => { if (importJSON(box)) { toast('Veriler yüklendi.'); setBox(null); } else toast('Metin okunamadı.'); }}>Yükle</button>
            <button className="ghost" onClick={() => setBox(null)}>Kapat</button>
          </div>
        </div>}
      </div>
    </>
  );
}
