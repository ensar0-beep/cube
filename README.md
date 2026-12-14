# Cube Academy

3×3 küpü hiç bilmeyen birini ilk bağımsız çözüme, sonra 15–30 saniyelik çözümlere götüren Türkçe, mobil öncelikli bir öğretmen uygulaması.

## Bağlantılar

- Web uygulaması: https://ensar0-beep.github.io/cube/
- Gizlilik politikası: https://ensar0-beep.github.io/cube/gizlilik.html

## Klasörler

| Klasör | İçerik |
|---|---|
| `app/` | Uygulama: React + TypeScript + Vite; Capacitor ile Android (`app/android`) ve iOS (`app/ios`) |
| `app/src/engine` | Küp motoru (çizimden bağımsız, testli) |
| `app/src/tutor` | Çözücü, görev üreticileri, öğrenci modeli (BKT), aralıklı tekrar (SM-2), aşama algılama |
| `app/src/curriculum` | 21 modüllük müfredat (1–6 hazır) ve algoritma kütüphanesi |
| `app/src/render` | CSS 3D küp görünümü |
| `app/src/ui` | Ekranlar: Bugün, Yol, Antrenman, Kütüphane, İlerleme ve 8 aşamalı ders oynatıcı |
| `store/` | Mağaza yayın rehberi, metinler, gizlilik politikası, ekran görüntüleri |
| `site/` | İlk tasarım prototipleri, örnek ders ve strateji belgesi |
| `engine/`, `tests/` | Prototiplerin JavaScript motoru ve testleri |

## Geliştirme

```bash
cd app
npm ci
npm run dev       # tarayıcıda çalıştır
npm test          # testler
npm run build     # üretim derlemesi (dist/)
npm run android   # derle, Android'e aktar, Android Studio'yu aç
npm run ios       # derle, iOS'a aktar, Xcode'u aç (Mac gerekir)
```

GitHub Actions her `main` gönderiminde Android APK/AAB'yi derler ve iOS simülatör derlemesini doğrular. Mağazaya çıkış adımları için `store/README.md` dosyasına bak.
