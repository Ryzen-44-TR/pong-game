# Gökyüzü Feneri — Kod İncelemesi ve Sürüm Notları

**Tarih:** 26 Aralık 2026  
**Kapsam:** Web oyunu (`src/`), açılış deneyimi, Android WebView kabuğu (`android/`) ve imzalı AAB üretimi  
**Sonuç:** Yayın adayı (release candidate) hazır; aşağıdaki P0 maddeleri kapatıldı, P1/P2 maddeleri sonraki sürümler için öneri olarak bırakıldı.

---

## 1. Yönetici özeti

Bu turda oyunun **ilk açılış deneyimi**, **Android uyumluluğu** ve **paketleme hattı** tamamlandı:

- Tam ekran, sanat yönetimiyle uyumlu **yükleme/başlangıç perdesi** eklendi. Doku ön yüklemesi gerçek ilerlemeyi bildiriyor; hata durumunda boş ekran yerine Türkçe açıklama ve **Yeniden dene** düğmesi gösteriliyor.
- Android hedefi **API 36**'ya çekildi. Bu, 31 Ağustos 2026'dan itibaren Google Play'in yeni uygulama ve güncellemeler için zorunlu tuttuğu seviye.
- Android 13+ **öngörülü geri tuşu** için `OnBackInvokedCallback` eklendi; eski sürümlerde `onBackPressed` fallback'i korundu. Geri tuşu, JavaScript'teki `__gokyuzuBack()` sözleşmesiyle oyun içi ekranları kapatıyor veya uygulamadan çıkıyor.
- Kare başına dizi/vektör üretimi azaltıldı; huzme hedefleri, ada bağlamı ve parçacık renkleri yeniden kullanılıyor.
- Çevrimdışı altının iki kez verilmesine yol açabilecek kayıt zaman damgası yarışı kapatıldı; uygulama arka plana geçerken kayıt zorlanıyor.
- **Düşük FPS'te oyun başlamıyor gibi görünme** sorunu giderildi: kamera girişi simülasyon zamanına bağlıydı ve `dt` sınırı yüzünden yavaş cihazda onlarca saniye sürebiliyordu. Artık gerçek süreyle en fazla 1,6 saniye.
- Oyun içi **SİNYAL / KALKAN / ULTİ** düğmeleri ekranın ortasından alt kenara, ortalanmış tek sıraya taşındı; mola ekranına ilerlemeyi kaydeden **Ana menüye dön** düğmesi eklendi.
- Oynanış hissi turu: ışık takibi hızlandırıldı ve bırakınca süzülüyor; kamera dönüşü %50 arttı ve 0,5 sn gecikmeli geri dönüyor; nişan yardımı kademesiz; şarj affı 0,6 sn; boş gökyüzünde 0,5 sn'de gemi; kenarlarda yumuşak fren; gemi/akıncı animasyonları, teslimat parlaması, ısınan hüzme ve titreşim eklendi.
- **Prosedürel müzik yenilendi:** ilk dokunuşta başlayan, duyulabilir seviyede D hicaz ezgisi; ney, saz tınısı, çerçeve davulu ve taş oda yankısı. Başlık/oyun/fırtına/duraklatma/ödül modları ile hava durumuna uyum sağlıyor.
- **Hareket azaltma yeni efektlere de uygulandı:** kamera eğilmesi, gemi/akıncı süs salınımları, teslimat "pat"ı ve pencere parlaması %65 kısılıyor; oynanış bilgisi korunuyor.
- **İmzalı ve doğrulanmış AAB** ve doğrudan kurulabilen **imzalı APK** üretildi: `com.gokyuzufeneri.game`, sürüm 1.0.3 (versionCode 4), minSdk 24, targetSdk 36.

**Kalan en önemli risk:** Paketleme ve imza doğrulaması otomatik araçlarla yapıldı; arayüz gerçek Chromium'da (WebGL, 390×844 / 360×640 / 844×390) üretim derlemesi üzerinden görsel olarak doğrulandı, ancak bu ortamda **gerçek Android cihaz/emülatör yok**. Yayından önce Play Console iç test kanalında en az bir gerçek cihazda WebGL2, çentikli ekran, geri tuşu ve arka plana alma senaryoları elle doğrulanmalı.

---

## 2. Öncelikli bulgular

| # | Öncelik | Durum | Bulgu | Kanıt / öneri |
| --- | --- | --- | --- | --- |
| 1 | **P0** | **Kapatıldı** | 3B sahne veya doku yüklemesi başarısız olduğunda kullanıcı boş/yarım ekranda kalıyordu. | `src/ui.js:302-314` hata durumu, `src/game.js:296` boot catch; `loading.mjs` çıktısı `.failed`, retry görünür. |
| 2 | **P0** | **Kapatıldı** | Android hedefi 35'ti; 31 Ağustos 2026 sonrası Play yeni uygulamalarda API 36 istiyor. | `android/AndroidManifest.xml:7`, `android/build.sh:99`; `aapt2 dump badging` → `targetSdkVersion:'36'`. |
| 3 | **P0** | **Kapatıldı** | API 36'da `onBackPressed` güvenilir değil; geri tuşu uygulamayı beklenmedik şekilde kapatabilirdi. | `android/src/.../MainActivity.java:107-116` kayıt, `:196-212` tek giriş noktası; `src/main.js:16` JS sözleşmesi. |
| 4 | **P0** | **Kapatıldı** | Çevrimdışı altın hesaplanıp `idle.at` yalnızca bellekte güncelleniyordu; uygulama 6 saniyelik otomatik kayıttan önce öldürülürse aynı süre tekrar ödül üretebiliyordu. | `src/game.js:99-120`; `idle.at` güncellenince `saveState(..., true)`. |
| 4b | **P0** | **Kapatıldı** | Düşük FPS'te kamera girişi `dt` sınırı yüzünden çok uzuyor; oyun "OYNA" sonrası boş adada takılı görünüyordu. | `src/game.js:543, 1610-1622`; 1,6 sn gerçek süre sonunda `World.finishIntro()` (`src/world/scene.js:568`). |
| 4c | **P1** | **Kapatıldı** | SİNYAL / KALKAN / ULTİ düğmeleri `#stage` içinde `bottom: calc(38% + 12px)` ile ekranın ortasında yüzüyor, ada ufkuyla çakışıyordu; mola ekranından ana menüye dönüş yoktu. | `index.html:265-284` `.battle-actions` alt kenarda ortalanmış tek sıra (güvenli alan dahil); düğmeler artık `position: relative` olduğu için `inset: -5px` halkaları kendi kutularına göre çizilir. `src/game.js:1156` `quitToMenu()`, `index.html:554` `#pauseMenuBtn`. |
| 5 | **P1** | **Kapatıldı** | Kare başına yeni hedef dizisi, vektör ve renk üretimi GC baskısı yaratıyordu. | `src/world/scene.js:231, 881-896`; `src/world/raiders.js:343-349`; `src/world/ships.js:986-989`; `src/game/play.js:14-23`; `src/world/beam.js` yeniden kullanılan `_aimDir`. |
| 6 | **P1** | **Kapatıldı** | Android arka plana alınca JS kaydı garanti değildi; süreç öldürülürse son ilerleme kaybolabilirdi. | `src/game.js:280-289` görünürlük kaydı, `:130-132` `saveNow()`, `MainActivity.java:176-182` `onPause` köprüsü. |
| 7 | **P1** | **Kapatıldı** | Eski Android WebView'lerde `?.` / `??` sözdizimi ve `100dvh` birimi sorun çıkarabiliyordu. | `vite.config.js:15-18` → `target: "es2018"`; `src/style.css:6-17, 39, 65-74` → `100vh` tabanı + `@supports (height: 100dvh)` yükseltmesi. |
| 8 | **P1** | Açık | WebGL bağlam kaybı (`webglcontextlost`) için geri kazanım yok. GPU sürücüsü veya bellek baskısı canvas'ı kalıcı olarak dondurabilir. | `src/game.js` yalnızca `resize` ve `visibilitychange` dinliyor. Öneri: `webglcontextlost` olayında `preventDefault()` + sahneyi yeniden kur veya kontrollü `location.reload()`; kullanıcıya bilgi ver. |
| 9 | **P2** | Açık | `Game` sınıfı 1776 satıra ve 55 olay dinleyicisine ulaştı; tek sorumluluk sınırı zayıf. | `src/game.js:37`, `:1435` `_bindEvents`. Öneri: `InputController`, `BootSequence`, `ScreenRouter` ayrı modüllere; `dispose()` ile dinleyici temizliği. |
| 10 | **P2** | Açık | `innerHTML` ile üretilen 12 arayüz parçası var. Bugün veriler sabit tablolardan/sayılardan geliyor; yine de şablon enjeksiyonuna açık bir yüzey. | `src/ui.js:133, 137, 146, 167, 253, 270, 704, 734, 762, 807, 809, 907`. Öneri: `document.createElement` + `textContent` yardımcıları veya `<template>`; en azından tek bir `escapeHtml()` noktası. |
| 11 | **P2** | Açık | Otomatik testler depoda değil; jsdom koşumları `/tmp/browsertest` altında kaldı. CI'da tekrarlanamıyor. | Öneri: `tests/` altına Vitest + jsdom; kritik akışlar için Playwright (gerçek WebGL için Chromium). `package.json` içine `test` betiği. |
| 12 | **P2** | Açık | Bozuk kayıt sessizce siliniyor; kullanıcı ilerlemesini kaybettiğini yalnızca konsoldan görebilir. | `src/core/save.js:158-166`. Öneri: ham JSON'u `...-bozuk` anahtarına yedekle ve ilk açılışta nazik bir bildirim göster. |
| 13 | **P2** | Açık | `resetProgress()` tarayıcı `window.confirm` kutusuna bağlı; Android WebView'de görsel olarak tutarsız. | `src/game.js:1334-1339`. Öneri: mevcut modal diliyle özel onay ekranı. |
| 14 | **P3** | Açık | `style.css` 2957 satır ve eski ekranlardan kalan yinelenen kurallar içeriyor. | Yeni yükleme kuralları EOF'ta değil, ilgili bölümde; yine de ölü `.overlay`/`.screen` kuralları temizlenmeli. |
| 15 | **P3** | Açık | `save.js` modül düzeyinde tek `pending`/`pendingTimer` tutuyor; aynı sayfada birden fazla `Game` örneği olursa yarışır. | `src/core/save.js:169-189`. Tek örnekli üretimde sorun değil; test/hot-reload için `WeakMap<state, timer>` daha güvenli. |

---

## 3. Açılış deneyimi

**Amaç:** Oyunun ilk saniyesinde bile "Gökyüzü Feneri" hissini vermek; yükleme sırasında boş ekran göstermemek.

**Yapı:**

- `index.html:284-318`: `#loading.overlay.loading-screen`; yıldızlar, aurora, üç bulut katmanı, bulut denizi, ada ve fener silüeti, huzme, ilerleme çubuğu, ipucu ve retry düğmesi.
- `src/game.js:38-49`: `LOADING_STEPS`; doku satırı ile "03 / 07" etiketi aynı indeksten gelir, metin/aşama kayması olmaz.
- `src/style.css:767-1127`: sahne katmanları, `loadingDriftA/B`, `loadingPulse`, `loadingBeamSweep`, `loadingBarShimmer`, `loadingRing` animasyonları; `prefers-reduced-motion` desteği.
- `src/ui.js:286-327`: `loadingProgress()` yüzdeyi, `aria-valuenow` ve isteğe bağlı aşama etiketini günceller; `hideLoading()` en az **900 ms** görünür kalır, sonra `.done` ve **+700 ms** `.hidden`.
- `src/game.js:156-296`: gerçek ilerleme sırası:

  `0.02 → 0.05–0.67 (doku ön yüklemesi) → 0.72 (ada) → 0.94 (fener) → 1.00 (hazır)`

  Doku bankası ilerlemesi `LOADING_LINES` ve `LOADING_STEPS` ile aynı indeksten eşlenir; 3B sahne kurulduktan sonra başlık ekranı açılır.

**Başlatma takılması:** `startLevel()` giriş animasyonunu başlatır; kamera girişi normalde 1,5 s simülasyon süresidir. `dt` 0,05 ile sınırlı olduğundan 2–5 FPS'li bir cihazda bu 15–30 s'ye çıkabiliyor, oyun boş adada donmuş gibi görünüyordu. `Game.tick()` artık `performance.now()` ile 1,6 s'yi aşınca `World.finishIntro()` çağırır ve ilk gemiyi hemen doğurur. Gerçek Chromium testinde (SwiftShader, ~1–2 FPS) tıklamadan 3 s sonra `ships: 1` doğrulandı.

**Erişilebilirlik:**

- `role="progressbar"`, `aria-valuemin/max/now`, `aria-label="Oyun yükleniyor"`.
- `#loadingText` → `aria-live="polite"`, `aria-atomic="true"`.
- Hata durumunda `aria-busy="false"`; retry düğmesi klavye ve dokunmayla erişilebilir.
- `prefers-reduced-motion` açıksa bulut/aurora/huzme animasyonları durur.

**Doğrulama:** `/tmp/browsertest/loading.mjs` (jsdom + sahte WebGL) çıktısı:

```text
initial      → aria-busy="true", role="progressbar", aria-valuenow="0"
progress 42%  → bar "42%", step "03 / 07 · PİRİNÇ"
mid-fade 801  → done=false, hidden=false
after 1703    → done=true, hidden=true, busy="false"
error         → failed=true, retryHidden=false, step="BAĞLANTI HATASI"
```

> Not: Bu ortamda Chromium/headless tarayıcı bulunmadığı için ekran görüntüsü alınamadı. Görsel yerleşim CSS ve jsdom durum testleriyle doğrulandı; yayın öncesi 9:16 gerçek cihazda son bir bakış önerilir.

---

## 4. Android kabuğu ve paketleme

### 4.1 Mimari

- Tek aktivite: `com.gokyuzufeneri.game.MainActivity`.
- Gradle/AndroidX yok; `WebView` doğrudan `android.jar` + `dx` ile derleniyor.
- Web varlıkları `assets/public/` altında; `https://appassets.androidplatform.net/assets/public/index.html` üzerinden `shouldInterceptRequest` ile sunuluyor.
  - Güvenli özel köken → `localStorage`, fontlar ve ES modülleri aynı kaynak politikasıyla çalışır.
  - Dış gezinme ana makine kilidiyle reddedilir; internet izni **yok**.
- `usesCleartextTraffic="false"`, `hardwareAccelerated="true"`, `appCategory="game"`, `isGame="true"`.
- Dikey yönlendirme; `configChanges` ile dönüşte aktivite yeniden yaratılmaz.
- Çentik/güvenli alan: `setOnApplyWindowInsetsListener` + `root.setPadding(...)`.
- Android 12 splash: `Theme.Gokyuzu.Splash` + `values-v31/styles.xml`.
- Hata durumunda Türkçe yükleme hatası sayfası ve "Yeniden dene" bağlantısı.

### 4.2 Geri tuşu sözleşmesi

```js
window.__gokyuzuBack(); // "handled" | "exit"
```

`handled`: oyun içi bir katman (duraklatma, ayarlar, atölye, bölüm sonucu, başlık alt ekranı) kapatıldı.  
`exit`: kabuk `finish()` çağırmalı.

- Android 13+: `OnBackInvokedDispatcher.PRIORITY_DEFAULT` + `OnBackInvokedCallback`.
- Android 12 ve altı: `onBackPressed()` aynı `handleBack()` metoduna bağlı.
- WebView boşsa veya aktivite bitiyorsa doğrudan `finish()`.
- `onPause()` içinde `__gokyuzuSave()` çağrılarak kayıt garanti edilir.

### 4.3 Üretilen paket

| Alan | Değer |
| --- | --- |
| Paket adı | `com.gokyuzufeneri.game` |
| Sürüm | `1.0.3` / versionCode `4` |
| Min SDK | `24` (Android 7.0) |
| Hedef SDK | `36` (Android 16) |
| Yönlendirme | `portrait`, `singleTask` |
| İzin | Yalnızca `android.permission.VIBRATE` (normal izin; ağ izni yok) |
| İmza | Upload anahtarı, RSA 2048; JAR özetleri SHA-256, sertifika SHA384withRSA |
| AAB boyutu | **1.263.406 bayt (≈1,2 MiB)** |
| APK boyutu | **1.268.657 bayt (≈1,2 MiB)** |
| Giriş sayısı | **36** |
| AAB SHA-256 | `ed6ecb9008eea6960248f1ba7298b6dc9321bf0b49c4fb32b9c94b8c64846379` |
| APK SHA-256 | `3f0a3a134dbb841c5fb1818deb0c0c79732a4bb52064ff14d365ee9ae36756f9` |

**Doğrulamalar:**

- `VerifyJar` (Java `JarFile` ile tüm girişlerin okunması): **36 giriş, imza geçerli**.
- `keytool -printcert -jarfile`: `CN=Gokyuzu Feneri`, 2048-bit RSA, geçerlilik 2054'e kadar.
- `openssl smime -verify`: imza bütünlüğü doğrulandı.
- `bundletool validate`: temiz.
- **APK imzası:** `ApkVerifier` → `verified=true`, `v2=true`, `v3=true`; hata/uyarı yok; sertifika upload anahtarıyla eşleşiyor.
- `aapt2 dump badging`: paket, sürüm, min/target SDK, oyun kategorisi, dikey yönlendirme doğru.
- Elle birleştirilmiş evrensel APK üzerinde `aapt2 dump xmltree`: `MainActivity`, `targetSdkVersion=36`, `screenOrientation=1`, `exported=true`.

> `bundletool build-apks`, bu sandbox'ta kendi çıkardığı `aapt2` dosyasına çalıştırma izni verilemediği için tamamlanamadı (`Permission denied`). Bu bir paket hatası değil, ortam kısıtıdır; AAB `validate` ve elle APK rozet doğrulaması geçti. Gerçek cihaz kurulumu Play Console iç test kanalında yapılmalı.

### 4.4 İmzalama hattı

`android/build.sh` sırası:

1. `npm run build` (isteğe bağlı `SKIP_WEB_BUILD=1`)
2. `aapt2 compile` + `aapt2 link --proto-format`
3. `javac` (Java 6 hedefi) + `dx`
4. Modül zip'i → `bundletool build-bundle`
5. `validate`
6. İmza:
   - Önce `jarsigner` denenir.
   - Bu JDK 21 ortamında `jarsigner` çalışmadığı için otomatik olarak `android/sign_aab.py` devreye girer.
   - Python imzalayıcı `openssl` ile PKCS#7 üretir; `MANIFEST.MF`, `CERT.SF`, `CERT.RSA` yazar.
   - `KEY_PASS` ile `KEYSTORE_PASS` aynı olmalıdır (Python yolu).
7. `VerifyJar.java` ile JAR imzası doğrulanır.
8. Son `bundletool validate`, boyut ve SHA-256.

> Üretim anahtarını depoya koymayın. Çıktı `android/build/` altında üretilir ve `.gitignore` ile dışlanır.

---

## 5. Oynanış hissi ve müzik

| Konu | Uygulama | Kanıt |
| --- | --- | --- |
| Işık ağırlığı | Sürüklerken takip 9 → **13,5**; bırakınca 0,5 sn süren, hızla sönümlenen süzülme; 90 ms'den eski harekette süzülme yok. | `src/world/beam.js:407-422, 457-472` |
| Kamera | Işık eğilmesi ×1,5 (az 0,13→0,195, yükseklik 0,055→0,0825, roll 0,055→0,0825); parmak kalkınca `tiltHold = 0.5`. | `src/world/scene.js:594-599, 752-762` |
| Nişan yardımı | 0,18 rad sabit eşik ve 0,45 sabit çekim yerine 0,30 rad içinde smoothstep ile 0→0,6 artan çekim. | `src/world/beam.js:474-501` |
| Şarj kaybı | Işık ayrılınca af süresi 0,25 → **0,6 sn** (`LIT_GRACE`); ana, yay, aurora ve ayna hedeflerinde ortak. | `src/game/play.js:37, 887, 918, 931, 959` |
| Boş gökyüzü | Görünür gemi yoksa zamanlayıcı en fazla 0,5 sn'ye indirilir; normal aralık 2,5–4 sn, fırtınada 1,5–2,7 sn. | `src/game/play.js:676-701` |
| Kenar freni | `softAimStep`: kenara kalan boşluk kadar adım kısalır ve 0,12–1 arası faktörle yavaşlar; ±1,15 yaw / −0,2…0,9 pitch. | `src/world/beam.js:12-22, 424-441` |
| Gemiler | Işık altında pervane 14 → 48 rad/s, gövde ışığa yatıyor, şarjla aura büyüyüp nabız atıyor; dönüşte %18 "pat" büyümesi. | `src/world/ships.js:993-1059` |
| Akıncılar | Varışta geniş daire süzülmesi; ışık altında `evade`/`dodge` ile yana kaçış, yatış ve hızlanan pervane. | `src/world/raiders.js:309-310, 406-439` |
| Teslimat | Ada pencerelerinde `pulseWindows`, hüzme sıcaklığı `setWarmth(combo/9)`; teslimat ve hasar titreşimi. | `src/game/play.js:995, 1044`; `src/world/island.js:984-1012` |
| Titreşim | `src/core/haptics.js`; teslimat **12 ms**, hasar **26/28/46 ms**; ayarlardan kapatılabilir ve kayda yazılır; Android `VIBRATE` izni. | `src/game.js:688, 890, 1347-1360`; `src/ui.js:548-552`; `src/core/save.js:45, 78` |
| Müzik | İlk dokunuşta başlayan prosedürel **D hicaz** ezgisi; ney + saz tıngırtısı + çerçeve davulu + alçak pedal, 2,2 sn taş oda yankısı ve yumuşak limiter. Oyun modunda hedef gain **0,648**, başlıkta **0,518**; mod/hava/seri enerjisiyle filtre ve yoğunluk değişiyor. | `src/core/music.js:64-516`; `src/core/audio.js:127-131`; `src/game.js:1439-1454` |
| Hareket azaltma | `Hareket: Azaltılmış`ta `motionScale = 0.35`: kamera eğilmesi 0,195 → ~0,068, ışık tutuşu 0,5 → 0,16 sn; gemi/akıncı süs salınımları ve teslimat "pat"ı %65 kısılır; pencere parlaması %55'e iner. | `src/world/scene.js:584-591, 753-762`; `src/world/ships.js:818, 994-1060`; `src/world/raiders.js:199, 385-442`; `src/world/island.js:989, 1012-1017` |

Tüm yeni animasyonlar kare başına nesne üretmiyor: hüzme sıcaklığı yalnızca değişince renk kopyalıyor, gemi/akıncı konumları mevcut vektörlerle güncelleniyor. Müzik zamanlayıcısı 1 saniye ileriye bakıp nota üretiyor; kare başına ses düğümü oluşturmuyor.

## 6. Performans notları

| Değişiklik | Dosya | Kazanç |
| --- | --- | --- |
| Huzme hedef dizisi yeniden kullanımı | `src/world/scene.js:231, 881-896` | Kare başına `[]` ve hedef nesnesi üretimi kalktı. |
| Ada bağlamı yeniden kullanımı | `src/world/scene.js:232, 881-887` | Kare başına nesne kopyası yok. |
| Akıncı hedeflerini dışarıdan doldurma | `src/world/raiders.js:343-349` | `appendAimTargets(out)`; geçici dizi yok. |
| Gemi/akıncı listelerinde geriye dönüş | `src/world/ships.js:986-989`, `src/world/raiders.js:374` | `filter`/`slice` kopyası yok. |
| Parçacık renkleri modül sabiti | `src/game/play.js:14-23` | Olay anında `new THREE.Color()` yok. |
| Huzme yönü için yeniden kullanılan vektörler | `src/world/beam.js` (`_aimDir`, `_aimBest`) | Kare başına vektör üretimi yok. |
| `es2018` hedefi | `vite.config.js:15-18` | Eski WebView uyumluluğu; modern sözdizimi aşağıya derlenir. |

**Ölçüm:** Üretim derlemesi 44 modül, ~349 ms; JS **873,16 kB** (gzip **228,20 kB**), CSS **90,38 kB** (gzip 28,54 kB), HTML 35,49 kB. İlk yüklemede prosedürel dokular üretildiği için JS boyutu baskın; doku üretimi yükleme perdesiyle örtülüyor.

---

## 7. Test ve doğrulama özeti

### Geçenler

- `loading.mjs` — yükleme durumları, aria, hata/retry.
- `ui4.mjs`, `logic.mjs`, `save3.mjs`, `daily.mjs`, `migrate.mjs`, `settings.mjs`, `uihit2.mjs`, `features.mjs` — jsdom regresyonları.
- Chromium (SwiftShader) üretim önizlemesi — SİNYAL/KALKAN/ULTİ alt sırası üç farklı ekranda ortalanmış, koşum halkaları 70–72 px; mola → **Ana menüye dön** → başlık ve yeniden oyun akışı; konsol hatası yok.
- Chromium oynanış hissi testi — kamera 0,5 sn tutuşu, süzülme ve 0,3 sn sonunda hedefe dönüş, kenar adımlarının 0,052 → 0,004 rad'a küçülmesi, boş gökyüzünde 0,5 sn spawn, 0,6 sn şarj affı, pencere parlaması, gemi `litMix`, akıncı `dodge`, 12 ms/26-28-46 ms titreşim desenleri ve ayarın kayda yazılması doğrulandı.
- Chromium müzik testi — ilk dokunuşta AudioContext `running`, başlıkta müzik modu `title`; oyun modunda RMS ≈ **0,041**, tepe ≈ **0,14**; fırtına/ödül/duraklatma geçişleri ve konsol hatası yok. Eski müzik aynı ölçümde RMS ≈ 0,024 ve 0,072 tepeyle duyulmuyordu.
- Chromium hareket testi — `Hareket: Azaltılmış`ta kamera eğilmesi 0,183 → 0,066, gemi yatışı 0,062 → 0,022 rad; akıncı yatışı ve pencere parlaması da ölçülen oranda azaldı.
- `npm run build` — temiz.
- `android/build.sh` — temiz, AAB üretildi.
- `VerifyJar`, `keytool`, `openssl smime -verify`, `bundletool validate`, `aapt2 dump badging`.

### Kısıtlar

- jsdom harness'ı `@drawcall/webgl` ile sahte bağlam kullanıyor; `e2e.mjs` bu nedenle `unsupported texture source` hatası veriyor. Gerçek WebGL doğrulaması Chromium/SwiftShader ile ayrıca yapıldı.
- **Android emülatörü/cihazı yok.** AAB kurulumu ve dokunma/geri tuşu deneyimi fiziksel olarak test edilmedi.
- **`bundletool build-apks`** sandbox `aapt2` izin hatası nedeniyle çalıştırılamadı; APK manifesti elle doğrulandı.

---

## 8. Yayın öncesi kontrol listesi

1. Play Console'da **uygulama imzalama** ve yükleme anahtarı olarak `gokyuzu-upload.keystore` kullan.
2. İç test kanalına `gokyuzu-feneri-1.0.3.aab` yükle; en az bir gerçek cihazda:
   - WebGL2 sahnesi ve yükleme perdesi,
   - çentikli ekran güvenli alanı,
   - Android geri tuşu (başlık → çıkış, oyun → duraklat, ayarlar → kapat),
   - arka plana alıp geri dönüşte kayıt,
   - titreşim (teslimat hafif, hasar güçlü) ve ayarlardan kapatma,
   - 9:16 ve geniş ekran yerleşimi.
3. Mağaza girişi: Türkçe açıklama, ekran görüntüleri, 512×512 ikon (`android/art/icon-512.png`), özellik grafiği.
4. Gizlilik politikası ve Veri Güvenliği formu: uygulama **ağ erişimi ve kullanıcı verisi toplamıyor**; yalnızca cihazda `localStorage` kullanıyor.
5. Yaş derecelendirmesi ve oyun kategorisi.
6. Anahtar yedeği: `.keystore` ve parola dosyasını birbirinden ayrı, şifreli ortamlarda sakla.

---

## 9. Dosya haritası (bu turda dokunulanlar)

| Dosya | Değişiklik |
| --- | --- |
| `index.html` | Tam ekran yükleme perdesi, ilerleme çubuğu, ipucu, retry. |
| `src/style.css` | Yükleme sahnesi, aurora/bulut/fener animasyonları, reduced-motion. |
| `src/ui.js` | `loadingProgress`, `loadingError`, `hideLoading`, retry bağlantısı. |
| `src/game.js` | Boot ilerlemesi, hata yakalama, çevrimdışı kayıt, görünürlük kaydı, ilk dokunuşta ses/müzik kilidi açma, `saveNow`, `handleBack`, `quitToMenu`, titreşim olayları/ayarı. |
| `src/core/music.js` | D hicaz ezgisi, ney/saz/çerçeve davulu, yankı ve mod/hava geçişleri. |
| `src/main.js` | `__gokyuzu`, `__gokyuzuBack`, `__gokyuzuSave` köprüleri. |
| `src/world/scene.js` | Huzme hedefi/ada bağlamı yeniden kullanımı; kamera tutuşu, hareket azaltma yayılımı ve pencere parlaması köprüsü. |
| `src/world/beam.js` | Sürükleme süzülmesi, yumuşak kenarlar, kademeli nişan yardımı, ısınan hüzme. |
| `src/world/ships.js` | Işık altında pervane/gövde/aura tepkisi, teslimat "pat"ı ve hareket azaltma. |
| `src/world/raiders.js` | Süzülme dairesi, ışık altında kaçınma manevrası ve hareket azaltma. |
| `src/world/island.js` | Teslimatta pencere parlaması ve hareket azaltmada kısılmış parıltı. |
| `src/core/haptics.js` | Vibration API sarmalayıcısı. |
| `src/world/raiders.js` | `appendAimTargets`, geriye dönüş. |
| `src/world/ships.js` | Geriye dönüşlü güncelleme. |
| `src/world/beam.js` | Yeniden kullanılan aim vektörleri, ölü/ayrılan hedef atlama. |
| `src/game/play.js` | Modül düzeyi parçacık renkleri; şarj affı, boş gökyüzü spawn'ı, teslimat ısısı/parlaması. |
| `vite.config.js` | `target: "es2018"`. |
| `android/AndroidManifest.xml` | targetSdk 36, oyun kategorisi, dikey, cleartext kapalı. |
| `android/src/.../MainActivity.java` | API 36, öngörülü geri tuşu, `onPause` kaydı, asset sunucusu. |
| `android/build.sh` | API 36, Python imza fallback'i, `VerifyJar`. |
| `android/sign_aab.py` | JDK 21'de çalışan openssl tabanlı AAB imzalayıcı. |
| `android/VerifyJar.java` | Tüm JAR girişlerinin imza doğrulaması. |
| `README.md` | Açılış ekranı, Android kabuğu ve AAB üretim belgeleri. |
| `KOD-INCELEMESI.md` | Bu rapor. |

---

### Ek: AAB ve anahtar yolları

- AAB (Play): `/home/user/Downloads/gokyuzu-feneri-1.0.3.aab`
- APK (doğrudan kurulum): `/home/user/Downloads/gokyuzu-feneri-1.0.3.apk`
- Keystore: `/home/user/Downloads/gokyuzu-upload.keystore`
- Parola/parmak izi notu: `/home/user/Downloads/gokyuzu-feneri-imza-bilgileri.txt`

> Parola dosyası `chmod 600`; anahtarı ve parolayı ayrı yedekleyin. Bu anahtar yalnızca **upload key**'dir; Play App Signing etkinleştirilirse uygulama imzalama anahtarı Google tarafından yönetilir.
