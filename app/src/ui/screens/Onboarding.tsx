import { useState } from 'react';
import { Cube3D } from '../../render/Cube3D';
import { store } from '../../storage/store';

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [hasCube, setHasCube] = useState(true);
  const [min, setMin] = useState(20);
  const finish = () => { store.update((s) => ({ ...s, profile: { onboarded: true, hasCube, dailyMin: min } })); onDone(); };
  return (
    <div className="onb">
      {step === 0 && <>
        <p style={{ fontWeight: 800, margin: 0, color: '#fff' }}>Cube Academy</p>
        <h1>Küpü çözmeyi, gerçekten öğrenerek.</h1>
        <p>Notasyon bilmeden başla. Her konuyu önce birlikte yaparız; ipuçları azalır, sonra yardımsız ölçeriz. Geçmeden bir sonrakine geçmeyiz.</p>
        <div className="stage"><Cube3D setup="R U R' U' F2 D" turnByDrag label="Deneme küpü: sürükleyerek çevir" /></div>
        <p className="sm" style={{ textAlign: 'center' }}>Küpü sürükle: dene, bir şey bozulmaz.</p>
        <button className="cta" onClick={() => setStep(1)}>Başlayalım</button>
      </>}
      {step === 1 && <>
        <h1>Elinde fiziksel bir küp var mı?</h1>
        <p>Sanal küple de öğrenebilirsin. Fiziksel küple çalışırsan kronometre ölçümleri ayrı tutulur; ölçemediğimiz hiçbir şeyi tahmin etmeyiz.</p>
        <div className="opts" role="group" style={{ marginTop: 'auto' }}>
          <button aria-pressed={hasCube} onClick={() => setHasCube(true)}>Evet, 3×3 küpüm var</button>
          <button aria-pressed={!hasCube} onClick={() => setHasCube(false)}>Hayır, şimdilik sanal küp</button>
        </div>
        <button className="cta" style={{ marginTop: 16 }} onClick={() => setStep(2)}>Devam</button>
      </>}
      {step === 2 && <>
        <h1>Günde ne kadar zaman ayırırsın?</h1>
        <p>Plan bu süreye göre kurulur: ısınma, yeni ders, tekrar ve odaklı pratik.</p>
        <div className="opts" role="group" style={{ marginTop: 'auto' }}>
          {[10, 20, 30].map((m) => <button key={m} aria-pressed={min === m} onClick={() => setMin(m)}>{m} dakika{m === 20 ? ' · önerilen' : ''}</button>)}
        </div>
        <button className="cta" style={{ marginTop: 16 }} onClick={finish}>İlk derse başla</button>
      </>}
    </div>
  );
}
