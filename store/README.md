# Cube Academy · Mağazaya çıkış rehberi

Uygulama Capacitor ile yerel uygulamaya sarıldı: aynı React kodu hem Android (`app/android`) hem iOS (`app/ios`) projesinde çalışır. Kod internete ihtiyaç duymaz; fontlar ve her şey uygulamanın içindedir.

## Senin yapman gerekenler (yalnızca sen yapabilirsin)

| Adım | Android (Google Play) | iOS (App Store) |
|---|---|---|
| Geliştirici hesabı | Google Play Console, tek seferlik 25 $ | Apple Developer Program, yıllık 99 $ |
| Kimlik doğrulama | Kimlik + adres doğrulaması (birkaç gün) | Kişisel hesapta Apple ID ile; şirket hesabında D-U-N-S numarası |
| Derleme makinesi | Gerekmez: GitHub Actions derler | Bir Mac + Xcode, ya da GitHub Actions'ta imzalama kurulumu |
| Zorunlu test | **Yeni kişisel hesaplarda: en az 12 test kullanıcısıyla 14 gün kapalı test**, sonra üretime başvuru | TestFlight isteğe bağlı, inceleme genelde 1–3 gün |

## Kesinleşmesi gereken kararlar

1. **Uygulama kimliği** (`app/capacitor.config.ts` → `appId`, şu an `com.cubeacademy.app`). Mağazaya ilk yüklemeden sonra **asla değişmez**. Kendi alan adın varsa onu ters yaz (ör. `com.alanadin.cubeacademy`).
2. **Uygulama adı.** "Cube Academy" başka bir uygulamada kullanılıyor olabilir; iki mağazada da aratıp kontrol et.
3. **Marka uyarısı.** "Rubik" ve "Rubik's Cube" tescilli markadır. Uygulama adında, alt başlıkta, anahtar kelimelerde ve görsellerde kullanma; mağazalar bu yüzden reddedebilir. Uygulama içi metinlerden kaldırıldı; "3×3 küp / zekâ küpü" kullanılıyor.
4. **Gizlilik politikası adresi.** İki mağaza da herkese açık bir bağlantı ister. `gizlilik.html` GitHub Pages'te yayımlanıyor: https://ensar0-beep.github.io/cube/gizlilik.html. Mağaza formlarına bu adresi yaz. İletişim e-postasını sayfaya kendin ekle.

## Android: adım adım

1. **Yükleme anahtarı üret (bir kez, kendi bilgisayarında):**
   ```bash
   keytool -genkey -v -keystore upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```
   Bu dosyayı ve şifreleri güvenli bir yerde sakla. Kaybedersen Play'den "yükleme anahtarını sıfırlama" istemen gerekir.
2. **GitHub deposunda gizli değişkenleri ekle** (Settings → Secrets and variables → Actions):
   - `ANDROID_KEYSTORE_BASE64`: `base64 -w0 upload.jks` çıktısı (macOS'ta `base64 -i upload.jks`)
   - `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload`), `ANDROID_KEY_PASSWORD`
3. `main` dalına gönderince **Android** iş akışı çalışır:
   - `cube-academy-debug-apk`: telefona doğrudan kurup denemek için
   - `cube-academy-release-aab`: Play Console'a yüklenecek imzalı paket (anahtarlar tanımlıysa)
4. Play Console: uygulama oluştur → "Uygulama içeriği" formlarını `listeleme.md`'deki yanıtlarla doldur → AAB'yi **kapalı teste** yükle → 12 test kullanıcısı ekle → 14 gün sonra üretime başvur.
5. Sürüm numarası her derlemede otomatik artar (`versionCode` = iş akışı çalıştırma numarası).

## iOS: adım adım

**Mac ile (en kolay yol):**
1. `cd app && npm ci && npm run ios`: Xcode açılır.
2. Xcode → App hedefi → Signing & Capabilities → kendi Team'ini seç; Bundle Identifier'ı `appId` ile aynı yap.
3. App Store Connect'te aynı Bundle ID ile uygulamayı oluştur.
4. Xcode → Product → Archive → Distribute App → App Store Connect.
5. TestFlight ile kendi telefonunda dene, sonra incelemeye gönder.

**Mac olmadan:** GitHub Actions'taki **iOS** iş akışı şu an yalnızca imzasız simülatör derlemesi yapıyor, yani kodun derlendiğini kontrol ediyor. App Store'a yükleme için şunlar gerekir: App Store Connect API anahtarı, dağıtım sertifikası (.p12) ve provisioning profile. Bunlar gizli değişken olarak eklendiğinde imzalı yükleme adımı eklenebilir.

## Apple incelemesine dair

- Apple, "web sitesini paketlemiş" uygulamaları (kural 4.2) reddedebilir. Cube Academy tamamen çevrimdışı çalışan, etkileşimli bir öğrenme uygulaması olduğu için risk düşük. İnceleme notuna şunu yaz: "Tüm içerik uygulamanın içinde; internet bağlantısı gerekmez; 3D küp yerel olarak işlenir."
- Şifreleme kullanılmadığı Info.plist'te belirtildi (`ITSAppUsesNonExemptEncryption = NO`); ihracat uyum sorusu otomatik geçilir.
- Gizlilik bildirimi (`PrivacyInfo.xcprivacy`) eklendi: izleme yok, veri toplama yok, cihazda ayar saklama nedeni CA92.1.

## Web sürümüyle farkı

- Claude'daki web sürümü ilerlemeyi Claude hesabınla cihazlar arasında eşitler.
- Mağaza sürümünde bu eşitleme yok: ilerleme yalnızca telefonda saklanır (WebView + kalıcı depolama). Yedeği "İlerleme → Yedeği kopyala / yapıştır" ile taşıyabilirsin.
- Hesaplar arası eşitleme ileride kendi sunucusuyla eklenebilir; o zaman gizlilik yanıtları da değişir.

## Dosyalar

- `listeleme.md`: mağaza metinleri, anahtar kelimeler, yaş derecesi, veri güvenliği yanıtları
- `gizlilik.html`: gizlilik politikası
- `ekran-goruntuleri/`: iPhone 6.9" (1320×2868), Android telefon (1082×2402) ve Play öne çıkan görseli (1024×500)
