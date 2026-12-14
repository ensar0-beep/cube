import { Fragment, ReactNode, useState as useS } from 'react';
/** **kalın** ve *İngilizce terim* biçimlendirmesi */
export function Md({ t }: { t: string }): ReactNode {
  const parts = t.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return <>{parts.map((p, i) => p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith('*') && p.length > 2 ? <i key={i} className="en">{p.slice(1, -1)}</i> : <Fragment key={i}>{p}</Fragment>)}</>;
}
export const SKILL_LABEL: Record<string, string> = {
  'parca-turu': 'Parça türleri', 'parca-bulma': 'Parça bulma', 'renk-karsit': 'Karşıt renkler', 'renk-komsu': 'Komşu renkler',
  'notasyon-yuz': 'Yüz harfleri', 'notasyon-yon': 'Saat yönü hamle', 'notasyon-ters': "Ters hamle (')", 'notasyon-cift': 'Çift hamle (2)',
  'dizi-okuma': 'Dizi okuma', 'dizi-ters': 'Diziyi geri alma', 'arti-kenar': 'Artı kenarı', 'arti-koru': 'Artıyı koruma',
  'kose-konum': 'Köşeyi yuvaya getirme', 'kose-indir': 'Köşe indirme', 'kose-beyaz-ust': 'Beyaz yukarı köşe', 'algoritma': 'Algoritma tekrarı', 'hatirlama': 'Kavram hatırlama'
};

/** İki adımlı onay (çerçevede confirm() çalışmaz) */
export function ConfirmButton({ label, ask, onYes }: { label: string; ask: string; onYes: () => void }) {
  const [armed, setArmed] = useS(false);
  return armed
    ? <><button className="ghost" style={{ color: 'var(--bad)', borderColor: 'var(--bad)' }} onClick={() => { setArmed(false); onYes(); }}>{ask}</button><button className="ghost" onClick={() => setArmed(false)}>Vazgeç</button></>
    : <button className="ghost" onClick={() => setArmed(true)}>{label}</button>;
}
