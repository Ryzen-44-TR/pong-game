# Gökyüzü Feneri

Bulutların üstünde geçen, **tek elle oynanan dikey 3B bulut adası tycoon oyunu**.
Küçük bir gökyüzü adasının fener bekçisisin: altın ışık hüzmenle hava gemilerini
selamla, altın ve yıldız taşı topla; adayı ve feneri her bölümde biraz daha büyüt.

## Çalıştırma

```bash
npm install
npm run dev        # http://localhost:5173
```

Üretim derlemesi:

```bash
npm run build      # dist/
npm run preview
```

Tarayıcıda WebGL2 gerekir. Oyun mobil öncelikli tasarlandı; masaüstünde de
dikey 9:16 sahne olarak açılır. Üretim derlemesi **ES2018** hedefler; böylece
Android WebView'lerde `?.` / `??` sözdizimi sorun çıkarmaz.

## Açılış deneyimi

İlk açılışta tam ekran bir **Gökyüzü Feneri** perdesi görünür: yıldızlı gökyüzü,
sürüklenen bulutlar, ufuktaki fener ve nabız atan bir ışık huzmesi. Altında
`TAŞLAR → AHŞAP → PİRİNÇ → BULUTLAR → ADA → FENER → HAZIR` aşamaları, yüzde
göstergesi, dönen ipuçları ve `aria-live` durum metni bulunur. Doku ön yüklemesi
gerçek ilerlemeyi bildirir; 3B sahne kurulunca perde en az 900 ms görünür
kaldıktan sonra yumuşakça kapanır. WebGL2 veya doku yüklemesi başarısız olursa
perde hata durumuna geçer, Türkçe bir açıklama ve **YENİDEN DENE** düğmesi
gösterir; oyun boş bir siyah ekranda kalmaz.

## Dört ekran

Alt sekmedeki dört düğme tek elle gezinir:

| Ekran | İçerik |
| --- | --- |
| **Ana Menü** | Sabit kamera, ada dioraması, tek büyük **OYNA** düğmesi, üstte altın ve yıldız; ilk dokunuşta müzik başlar. |
| **Tycoon** | Ada gelişimi paneli: Rüzgar Gülü, Kristal Ayna, Yakıt Deposu ve tek dokunuşla **TOPLA**. |
| **Fenerler** | Dönen 3B fener vitrini, dört istatistik, yatay 10 fener şeridi, **KUŞAN** / **GELİŞTİR**. |
| **Bölümler** | Gökyüzü rotası, sıradaki gemi türleri, kilitli bölümler ve **OYNA** düğmesi. |

Bölüm içinde üstte yalnızca **bölüm numarası**, **fener can barı** ve fırtına
çizgisi kalır; alt kenarda ortalanmış tek sırada sinyal, acil kalkan ve **ulti**
düğmeleri bulunur.
Fırtına çizgisi son 5 saniyede turuncu renkte nabız atar ve sesli uyarı verir.
Eski HUD kutuları kaldırıldı.

## Fener sistemi

On efsane fener vardır: Güneş, Bakır Kıvılcım, Buz Kristali, Rüzgar Prizması,
Fırtına Bobini, Kehribar Yakıcı, Ay Gölgesi, Yıldız Çekirdeği, Kuzey Işığı ve
Şafak Hükümdarı. Her fenerin kendi hüzme rengi, hasarı, kritik şansı, ışın
genişliği, şarj hızı ve yıldız taşı açılış bedeli vardır.

- Seviye **1–20**; her seviye **+%14 hasar** ve **+%4 şarj hızı** verir.
- Yükseltmeler altınla yapılır; **her 5. seviye** ayrıca yıldız taşı ister.
- Kritik vuruşlar altın, buz vuruşları açık mavi hasar sayısı olarak geminin
  üstünde uçar; fener hasarı kırmızı sayı ve kamera sarsıntısı üretir.
- Kuşanılan fenerin rengi oyun içi hüzmeye ve menü vitrinine yansır.
- **Fener ultisi:** Her fenerin elementine göre bir ulti vardır (Gün Patlaması,
  Zincir Şimşeği, Buz Halkası...). Sağ alttaki **ULTİ** düğmesi şarjla dolar;
  teslimat, akıncı düşürme ve kritik vuruşlar şarj kazandırır. Hazır olduğunda
  düğme parlar ve tek dokunuşla tüm gemilere şarj, akıncılara hasar, yavaşlatma,
  savurma veya can onarımı uygular.
- **Koleksiyon bonusu:** 3/6/10 fener açtığında kalıcı sırasıyla **+%5 şarj**,
  **+%8 hasar**, **+%10 altın · +%1 kritik** kazanırsın. Fenerler ekranında
  ilerleme ve sıradaki eşik görünür.

## Nasıl oynanır?

- **Sürükle:** Parmağını sahne üzerinde sürükleyerek fenerin ışığını döndür.
  Işık parmağı çevik bir hızla izler, bırakınca yarım saniyelik yumuşak bir
  süzülmeyle durur. Ekran kenarlarında adım küçülür; gemiye yaklaşınca nişan
  yardımı kademesiz artar, ani çekilme olmaz. (Masaüstü: sol tık + sürükle veya
  ok tuşları.)
- **Kamera:** Sürüklerken ışığa doğru yaklaşık **%50 daha fazla** eğilir; parmak
  kalkınca **0,5 saniye** bekleyip yumuşakça geri döner. **Hareket: Azaltılmış**
  seçiliyse eğilme %65 kısılır ve bekleme 0,16 saniyeye iner.
- **Halkayı doldur:** Işığı bir geminin üzerinde tut; şarj halkası dolunca gemi
  altın ve yıldız taşı bırakır, ardından iskeleye doğru süzülür. Işık ayrılsa
  bile şarj **0,6 saniye** korunur; gemiler arasında rahatça gezebilirsin.
- **Seriyi koru:** Gemileri 6 saniye içinde üst üste teslim edersen **seri**
  büyür (×9'a kadar). Seri, teslimat altınını çoğaltır, ışığı giderek ısıtır ve
  bölüm sonu bonusuna eklenir. Işığı kaldırırsan veya acil kargo kaçarsa seri
  bozulur.
- **Boş gökyüzü:** Yeni gemiler normalde **2,5–4 saniyede**, fırtınada daha sık
  gelir; ekranda hiç gemi kalmazsa yenisi **0,5 saniyede** belirir.
- **Acil kargo:** Turuncu halkalı gemiler 9 saniye içinde teslim edilmeli; ödül
  **×1,5 altın + 1 yıldız**. Süresi dolan gemi kaçar ve seriyi bozar.
- **Fener seç:** Fenerler ekranında yatay şeritten bir fener seç; KUŞAN ile
  hüzme rengini ve istatistiklerini değiştir, GELİŞTİR ile 20. seviyeye çıkar.
- **Fener sinyali:** Alt sıradaki SİNYAL düğmesi, **4 saniye** boyunca şarjı
  **%85 hızlandırır**; **18 saniyede** bir kullanılabilir. Acil kargo veya son
  bir gemiyi yetiştirmek için sakla.
- **Liman talebi:** Arka planda ilerleyen liman talebi, istenen gemi türünden
  **2 teslimat** yapınca ekstra altın ve **+1 yıldız** verir; tamamlanmazsa ceza
  yoktur. Günlük sözleşme de her gün **3 teslimat** ister ve **+3 yıldız** verir.
- **Yükselt:** Tycoon ekranında altınla Rüzgar Gülü (pasif ve boşta gelir),
  Kristal Ayna (ikinci gemiye yan ışın) ve Yakıt Deposu (ışık gücü + fener canı)
  geliştir. Kartın herhangi bir yerine dokunmak yeterli. Rüzgar Gülü ayrıca
  **TOPLA** ile alınan boşta altın biriktirir (çevrimdışı en fazla 4 saat).
  Altın kazanımı bölüm ilerledikçe yavaşlar; her yükseltme uzun vadeli yatırımdır.
- **Akıncılar:** 4. bölümden itibaren karanlık hava araçları fenere dalış
  yapar. Fenerin canı azalır; ışığı akıncının üzerinde tutarak onu düşür
  (altın ödülü) veya üstteki altın düğmesiyle onar. Akıncılar varış noktasında
  geniş bir daire çizerek süzülür; ışık altında yana kaçma manevrası yapar ve
  yatarlar. Can biterse bölüm baştan başlar; altın, yıldız ve gemi günlüğü
  korunur. 6. bölümden sonra akıncılar V düzeni ve eskortlu karışık konvoylar
  halinde de gelebilir.
- **Hasarlı ışık:** Fenerin canı düştükçe hüzme gücü ve demeti zayıflar;
  onarım yalnızca canı değil, ışığın toplama hızını da geri getirir.
- **Acil kalkan:** 4. bölümden itibaren SİNYAL düğmesinin yanındaki kalkan
  **6 saniye** boyunca akıncı hasarını keser. **32 saniyelik** bekleme süresi
  vardır; fırtına öncesi saklamak işe yarar.
- **Kaçak Altın Kurye:** 5. bölümden sonra altın halkalı, hızlı bir gemi
  geçebilir. Yakalanırsa **1,7× altın + 2 yıldız**, kaçarsa seri bozulur.
- **Gemi Günlüğü 10/10:** On gemi türünün tamamını keşfedince kalıcı
  **+%12 altın** bonusu açılır.
- **Yıldız Atölyesi:** Yıldız taşlarıyla kalıcı geliştirmeler al: Fener Merceği,
  Ada Rüzgarlığı, Yıldız Çekimi. **Gemi Günlüğü** de burada: her gemi türünün
  kaç kez teslim edildiğini gösterir; ilk keşif **+2 yıldız** kazandırır.
- **Bölüm rotası:** Bölümler ekranında 10 gemi türü sırayla açılır: Posta Balonu, Bakır Zeplin,
  Cam Kurye, Yıldız Gemisi, Hayalet Kalyon, Bulut Balinası, Sis Vapuru,
  Fırtına Şahini, Altın Ejder ve Kutup Kalyonu. Her üç bölümde
  yeni bir hava durumu açılır. Her 5. bölümde bir güç kartı seçersin. Her 10.
  bölümde 25 saniyelik **Kara Fırtına** başlar; ışığı kesintisiz tutarak yıldız taşları ve büyük altın ödülü
  kazanırsın. Fırtınanın başında **Amiral Akıncı** gelir: önce kalkanını kır,
  sonra gövdesine yüklen. Şimşek çaktığında mercek kısa süre sersemler;
  şarj ve akıncı hasarı yavaşlar.
- **Bölüm hedefleri:** Her bölümün üç hedefi vardır (teslimat, seri ve süre;
  4. bölümden itibaren süre yerine fener canı; fırtına bölümlerinde süreklilik ve
  can). Tamamlanan her hedef **1 yıldız taşı** verir; bölüm sonu ekranında
  hedefler ve kazanılan yıldızlar gösterilir, en iyi sonuç kayda işlenir.
  Bölümler ekranındaki rota düğümlerinde 3 yıldız göstergesi bulunur.
- **Duraklat:** Üstteki menü düğmesi, `Esc` veya `Space`. `M` sesi kapatır.
  Mola ekranındaki **Ana menüye dön** ilerlemeyi kaydedip başlık ekranına döner.
- **Ayarlar:** Sağ üstteki dişli düğmesi ses, grafik kalitesi, **hareketi
  azaltma**, **titreşim** ve yolculuğu sıfırlama seçeneklerini açar. Titreşim
  teslimatta hafif, hasar alınca daha güçlü bir dokunsal geri bildirim verir.
  Hareket azaltma; kamera sarsıntısını ve giriş kamera uçuşunu kapatır;
  ışık eğilmesini, gemi/akıncı süs salınımlarını ve teslimat "pat"ını %65
  kısar. Oynanış için gerekli konum ve okunabilirlik korunur.

### Canlı sahne

- Işık vurdukça gemilerin pervaneleri hızlanır, gövde ışığa doğru hafifçe
  yatar; şarj arttıkça halka ve aura parlar.
- Teslimatta gemi iskeleye dönerken kısa bir **"pat" büyümesi** olur ve adanın
  pencereleri bir an parlar. Seri yükseldikçe hüzme daha sıcak turuncuya kayar.
- Akıncılar ışık altında kaçınma manevrası yapar; ışık gidince süzülerek
  yerlerine döner. **Hareket: Azaltılmış** bu süs hareketlerini %65 kısar;
  geminin konumu ve hedef bilgisi değişmez.

Oyun her teslimatta ve düzenli aralıklarla cihaza otomatik kaydedilir
(`localStorage`, `gokyuzu-feneri-save-v1`, kayıt biçimi v3; fenerler, bölüm
yıldızları, hareket tercihi ve boşta altın dahil). Yolculuğu duraklatma
menüsünden sıfırlayabilirsin.

## Teknik yapı

| Yol | İçerik |
| --- | --- |
| `index.html` | Sahne iskeleti, SVG ikon kütüphanesi, HUD ve katmanlar |
| `src/style.css` | Mobil öncelikli arayüz, 9:16 sahne, güvenli alanlar |
| `src/main.js` | Giriş: fontlar, `Game.boot()` |
| `src/game.js` | Oyun akışı, modlar, girişler, RAF döngüsü, otomatik kalite |
| `src/game/play.js` | Gemi üretimi, huzme isabeti, şarj/teslimat, ulti, fırtına |
| `src/game/content.js` | İstasyonlar, ışık modları, kalıcı geliştirmeler, güç kartları, ekonomi |
| `src/game/lighthouses.js` | 10 fenerin renk/istatistik/açılış/yükseltme tablosu |
| `src/world/lighthouseShowcase.js` | Fenerler ekranındaki dönen 3B vitrin |
| `src/world/scene.js` | Sahne, ışıklar, tema geçişleri, kamera, fırtına |
| `src/world/*.js` | Ada, gemi filosu, akıncılar, fener huzmesi, gökyüzü, bulut denizi, parçacıklar |
| `src/core/*.js` | Yardımcılar, prosedürel dokular, WebAudio, müzik, kayıt |
| `src/ui.js` | Dört ekran, fener şeridi, bölüm rotası, sade savaş HUD'u, bildirimler |

- **Three.js** (r188) ile prosedürel 3B sahne; tüm dokular çalışma anında
  Canvas2D ile üretilir, harici görsel dosyası yoktur.
- Hava durumları (gün batımı, alacakaranlık, kutup ışıkları, fırtına) arasında
  yumuşak geçiş; güneş, sis, bulut denizi ve ortam haritası birlikte değişir.
- Seri, acil kargo, ışık modu, günlük sözleşme ve gemi günlüğü tamamlanması
  kayda (`lightMode`, `bestCombo`, `codex`, `codexComplete`, `daily`) dahil edilir.
- Fener kuşanımı, seviyeleri, bölüm başına en iyi yıldızlar (`levelStars`),
  hareket tercihi (`reduceMotion`) ve boşta altın (`lanterns`, `idle`) v3
  kayıtta saklanır; eski kayıtlar otomatik taşınır.
- Ada istasyonları seviyeyle büyür: 3/6/9 kademelerinde yeni yelken, kristal
  ve yakıt tankları görünür; ayna huzmesi büyüyen ankraja bağlı kalır.
- WebAudio ile prosedürel rüzgar, fener uğultusu, şarj tınıları, teslimat zili
  ve gök gürültüsü.
- **Uyarlanabilir müzik:** `src/core/music.js` içinde dosyasız, prosedürel bir
  **D hicaz** ezgisi üretilir: nefesli ney, kısa saz tıngırtısı, çerçeve davulu,
  alçak pedal ve taş oda yankısı. Ezgi D–Bb–Gm–Eb yürüyüşünde yükselip son
  akorda çözülmez; fırtına modunda pes ve gerginleşir. Başlık, oyun, fırtına,
  duraklatma ve ödül modlarına; hava durumuna ve seri enerjisine göre açılır,
  kısılır ve filtrelenir. Tarayıcı ses kilidi yüzünden müzik **ilk dokunuşta**
  başlar; ses düğmesi tüm sesi (müzik dahil) kapatır.
- FPS düşerse grafik otomatik olarak dengeli moda alınır (gölge ve bloom kapanır).
- Kare başına dizi/vektör üretimi azaltıldı: huzme hedefleri ve ada bağlamı
  yeniden kullanılır, gemi/akıncı listeleri geriye doğru gezilir, parçacık
  renkleri modül düzeyinde sabittir.

## Android kabuğu

`android/` klasörü, web derlemesini tek aktiviteli bir WebView kabuğunda paketler.
Ayrı bir Gradle/AndroidX bağımlılığı yoktur; araçlar `android/build.sh` içinde
ortam değişkenleriyle verilir.

| Özellik | Değer |
| --- | --- |
| Paket | `com.gokyuzufeneri.game` |
| Sürüm | `versionCode 4`, `versionName 1.0.3` |
| Min / hedef SDK | **24 / 36** (Play'in 31 Ağustos 2026 sonrası zorunlu hedefi) |
| Yönlendirme | Dikey, `singleTask`, `appCategory="game"` |
| Varlıklar | `assets/public/`; `https://appassets.androidplatform.net/assets/public/index.html` üzerinden |
| İzinler | İnternet izni yok; yalnızca yerel varlıklar, `usesCleartextTraffic="false"`; titreşim için `VIBRATE` |
| Simge | `res/mipmap-*` (uyarlanabilir + legacy), kaynak `art/icon-512.png` |

Web varlıkları güvenli bir özel kökenden sunulduğu için `localStorage` çalışır.
`MainActivity`, yalnızca bu kökü gezinmeye açar; dış bağlantılar uygulama içinde
açılmaz. Android 13+ **öngörülü geri tuşu** `OnBackInvokedCallback` ile, eski
sürümler `onBackPressed` ile aynı JavaScript sözleşmesine bağlanır:

```js
window.__gokyuzuBack(); // "handled" | "exit"
```

`handled` oyun içi bir ekranı kapattı; `exit` ise kabuğun `finish()` çağırması
gerektiği anlamına gelir. Başlık ekranında geri tuşu uygulamadan çıkar.

Kamera girişi gerçek süreyle en fazla **1,6 saniye** sürer; çok düşük FPS'li
cihazlarda bile oyun boş adada takılı kalmaz. İlk gemi giriş bitince doğar.

### AAB üretimi

Gerekli araçlar: JDK 8 `tools.jar` (veya uyumlu `javac`/`jarsigner`), Android
API 36 `android.jar`, `aapt2`, `dx.jar`, `bundletool.jar`, `keytool` ve
imzalama için `python3` + `openssl` (JDK 21'de `jarsigner` çalışmadığında
otomatik yedek). Örnek:

```bash
export JAVA=/opt/jdk8/bin/java
export TOOLS_JAR=/opt/jdk8/tools.jar
export ANDROID_JAR=$ANDROID_HOME/platforms/android-36/android.jar
export AAPT2=$ANDROID_HOME/build-tools/36.0.0/aapt2
export DX_JAR=$ANDROID_HOME/build-tools/30.0.3/lib/dx.jar
export BUNDLETOOL_JAR=/opt/bundletool.jar
export KEYTOOL=/opt/jdk8/bin/keytool
export KEYSTORE=/secure/gokyuzu-upload.keystore
export KEYSTORE_PASS='...'
export KEY_ALIAS=upload
./android/build.sh
```

Betik `npm run build` → `aapt2` → `javac`/`dx` → modül zip'i → `bundletool
build-bundle` → imza → JAR imza doğrulaması → `bundletool validate` sırasını
izler ve `android/build/Gokyuzu-Feneri-1.0.3.aab` üretir. `jarsigner` bu JDK'de
başarısız olursa `android/sign_aab.py` devreye girer; bu yol `KEY_PASS` ile
`KEYSTORE_PASS`in aynı olmasını gerektirir. Üretim anahtarını depoya koyma.

### APK (doğrudan kurulum)

`.aab` Play Console'a yüklenir; telefondan doğrudan kurulamaz. Cihazda denemek
için aynı modülden üretilen, **APK Signature Scheme v2/v3** ile imzalanmış
evrensel APK teslim edilir:

```
gokyuzu-feneri-1.0.3.apk
```

APK, AAB ile aynı paket adı/sürümü taşır (`com.gokyuzufeneri.game`, 1.0.3).
Android 7.0 ve üzeri (minSdk 24) cihazlara kurulabilir. Play Console'a AAB,
telefon testi için APK kullanılmalıdır; ikisini aynı anahtarla imzala.

`android/build/` ve `android/assets/public/` üretilen çıktılardır; `.gitignore`
ile dışlanır ve yeniden üretilebilir.

`legacy-pong/` klasörü, deponun ilk halindeki klasik Pong oyununu arşiv olarak
korur; yeni oyunun derlemesine dahil değildir.
