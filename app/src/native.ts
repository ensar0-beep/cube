/**
 * Mağaza sürümü (Capacitor) için yerel köprü. Web'de hiçbir şey yapmaz.
 * - İlerleme, işletim sisteminin silebileceği WebView depolamasına ek olarak kalıcı Preferences'a yazılır.
 * - Android geri tuşu: etkinlikten sekmeye, sekmeden uygulamadan çıkış.
 */
import { Capacitor } from '@capacitor/core';
import { store } from './storage/store';
import type { AppState } from './storage/store';

const KEY = 'cube-academy-state';
const TABS = ['bugun', 'yol', 'antrenman', 'kutuphane', 'ilerleme'];

export async function startNative() {
  if (!Capacitor.isNativePlatform()) return;
  const [{ Preferences }, { App }, { SplashScreen }, { StatusBar, Style }] = await Promise.all([
    import('@capacitor/preferences'), import('@capacitor/app'), import('@capacitor/splash-screen'), import('@capacitor/status-bar')
  ]);
  // 1) Kalıcı kopyayı yükle (daha yeniyse)
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value) {
      const saved = JSON.parse(value) as AppState;
      if ((saved.updatedAt || 0) > (store.get().updatedAt || 0)) store.replace(saved);
    }
  } catch { /* bozuk kopya: yerel durum kalır */ }
  // 2) Her değişiklikte (gecikmeli, tek seferde bir yazma) kaydet
  let t: ReturnType<typeof setTimeout> | undefined, writing = false, again = false;
  const save = async () => {
    if (writing) { again = true; return; }
    writing = true;
    try { await Preferences.set({ key: KEY, value: JSON.stringify(store.get()) }); } catch { /* yer yok */ }
    writing = false;
    if (again) { again = false; void save(); }
  };
  store.subscribe(() => { clearTimeout(t); t = setTimeout(save, 800); });
  App.addListener('pause', () => { clearTimeout(t); void save(); });
  // 3) Geri tuşu
  App.addListener('backButton', () => {
    const h = location.hash.replace('#', '');
    if (!h || h === 'bugun') void App.exitApp();
    else if (TABS.includes(h)) location.hash = 'bugun';
    else history.back();
  });
  try { await StatusBar.setStyle({ style: Style.Light }); } catch { /* iOS/Android farkı */ }
  await SplashScreen.hide();
}
