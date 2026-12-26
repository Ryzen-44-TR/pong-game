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
dikey 9:16 sahne olarak açılır.

## Nasıl oynanır?

- **Sürükle:** Parmağını sahne üzerinde sürükleyerek fenerin ışığını döndür.
  Kamera değil, yalnızca ışık hareket eder. (Masaüstü: sol tık + sürükle veya
  ok tuşları.)
- **Halkayı doldur:** Işığı bir geminin üzerinde tut; şarj halkası dolunca gemi
  altın ve yıldız taşı bırakır, ardından iskeleye doğru süzülür.
- **Seriyi koru:** Gemileri 6 saniye içinde üst üste teslim edersen **seri**
  büyür (×9'a kadar). Seri, teslimat altınını çoğaltır ve bölüm sonu bonusuna
  eklenir. Işığı kaldırırsan veya acil kargo kaçarsa seri bozulur.
- **Acil kargo:** Turuncu halkalı gemiler 9 saniye içinde teslim edilmeli; ödül
  **×1,5 altın + 1 yıldız**. Süresi dolan gemi kaçar ve seriyi bozar.
- **Işık modu:** HUD'daki mercek düğmesiyle **Geniş** (kolay nişan, geniş hüzme)
  ve **Odak** (dar hüzme, hızlı şarj, bol altın) arasında geçiş yap.
- **Fener sinyali:** Sol alttaki yuvarlak düğme, **4 saniye** boyunca şarjı
  **%85 hızlandırır**; **18 saniyede** bir kullanılabilir. Acil kargo veya son
  bir gemiyi yetiştirmek için sakla.
- **Liman talebi:** Üstteki talepte istenen gemi türünden **2 teslimat** yap;
  ekstra altın ve **+1 yıldız** kazan. Talep tamamlanmazsa ceza yoktur, süre
  dolunca yenisi gelir.
- **Yükselt:** Altınla Rüzgar Gülü (pasif gelir), Kristal Ayna (ikinci gemiye
  yan ışın), Yakıt Deposu (ışık gücü) ve Kule Zırhı (fener canı + onarım)
  istasyonlarını geliştir. Kartın herhangi bir yerine dokunmak yeterli. Altın
  kazanımı bölüm ilerledikçe yavaşlar; her yükseltme uzun vadeli bir yatırımdır.
- **Akıncılar:** 4. bölümden itibaren karanlık hava araçları fenere dalış
  yapar. Fenerin canı azalır; ışığı akıncının üzerinde tutarak onu düşür
  (altın ödülü) veya Kule Zırhı ile onar. Can biterse bölüm baştan başlar;
  altın, yıldız ve gemi günlüğü korunur. 6. bölümden sonra akıncılar V düzeni
  ve eskortlu karışık konvoylar halinde de gelebilir.
- **Hasarlı ışık:** Fenerin canı düştükçe hüzme gücü ve demeti zayıflar;
  onarım yalnızca canı değil, ışığın toplama hızını da geri getirir.
- **Acil kalkan:** 4. bölümden itibaren SİNYAL düğmesinin yanındaki kalkan
  **6 saniye** boyunca akıncı hasarını keser. **32 saniyelik** bekleme süresi
  vardır; fırtına öncesi saklamak işe yarar.
- **Kaçak Altın Kurye:** 5. bölümden sonra altın halkalı, hızlı bir gemi
  geçebilir. Yakalanırsa **1,7× altın + 2 yıldız**, kaçarsa seri bozulur.
- **Günlük liman sözleşmesi:** Her gün **3 teslimat** yap; **+3 yıldız** ve
  gün serisi kazan. Günlük sözleşme HUD'da takip edilir ve kayda yazılır.
- **Gemi Günlüğü 10/10:** On gemi türünün tamamını keşfedince kalıcı
  **+%12 altın** bonusu açılır.
- **Yıldız Atölyesi:** Yıldız taşlarıyla kalıcı geliştirmeler al: Fener Merceği,
  Ada Rüzgarlığı, Yıldız Çekimi. **Gemi Günlüğü** de burada: her gemi türünün
  kaç kez teslim edildiğini gösterir; ilk keşif **+2 yıldız** kazandırır.
- **Bölümler:** 10 gemi türü sırayla açılır: Posta Balonu, Bakır Zeplin,
  Cam Kurye, Yıldız Gemisi, Hayalet Kalyon, Bulut Balinası, Sis Vapuru,
  Fırtına Şahini, Altın Ejder ve Kutup Kalyonu. Her üç bölümde
  yeni bir hava durumu açılır. Her 5. bölümde bir güç kartı seçersin. Her 10.
  bölümde 25 saniyelik **Kara Fırtına** başlar; ışığı kesintisiz tutarak yıldız taşları ve büyük altın ödülü
  kazanırsın. Fırtınanın başında **Amiral Akıncı** gelir: önce kalkanını kır,
  sonra gövdesine yüklen. Şimşek çaktığında mercek kısa süre sersemler;
  şarj ve akıncı hasarı yavaşlar.
- **Duraklat:** Sağ üstteki menü, `Esc` veya `Space`. `M` sesi kapatır.
- **Kamera:** Sağ üstteki kamera düğmesi geniş gökyüzü / yakın ada arasında
  geçiş yapar.

Oyun her teslimatta ve düzenli aralıklarla cihaza otomatik kaydedilir
(`localStorage`, `gokyuzu-feneri-save-v1`). Yolculuğu duraklatma menüsünden
sıfırlayabilirsin.

## Teknik yapı

| Yol | İçerik |
| --- | --- |
| `index.html` | Sahne iskeleti, SVG ikon kütüphanesi, HUD ve katmanlar |
| `src/style.css` | Mobil öncelikli arayüz, 9:16 sahne, güvenli alanlar |
| `src/main.js` | Giriş: fontlar, `Game.boot()` |
| `src/game.js` | Oyun akışı, modlar, girişler, RAF döngüsü, otomatik kalite |
| `src/game/play.js` | Gemi üretimi, huzme isabeti, şarj/teslimat, fırtına |
| `src/game/content.js` | İstasyonlar, ışık modları, kalıcı geliştirmeler, güç kartları, ekonomi |
| `src/world/scene.js` | Sahne, ışıklar, tema geçişleri, kamera, fırtına |
| `src/world/*.js` | Ada, gemi filosu, akıncılar, fener huzmesi, gökyüzü, bulut denizi, parçacıklar |
| `src/core/*.js` | Yardımcılar, prosedürel dokular, WebAudio, müzik, kayıt |
| `src/ui.js` | HUD, seri/ışık göstergeleri, gemi günlüğü, paneller, bildirimler |

- **Three.js** (r188) ile prosedürel 3B sahne; tüm dokular çalışma anında
  Canvas2D ile üretilir, harici görsel dosyası yoktur.
- Hava durumları (gün batımı, alacakaranlık, kutup ışıkları, fırtına) arasında
  yumuşak geçiş; güneş, sis, bulut denizi ve ortam haritası birlikte değişir.
- Seri, acil kargo, ışık modu, günlük sözleşme ve gemi günlüğü tamamlanması
  kayda (`lightMode`, `bestCombo`, `codex`, `codexComplete`, `daily`) dahil edilir.
- WebAudio ile prosedürel rüzgar, fener uğultusu, şarj tınıları, teslimat zili
  ve gök gürültüsü.
- **Uyarlanabilir müzik:** `src/core/music.js` içinde dosyasız, prosedürel bir
  Am–F–C–G pad/arp/bas döngüsü üretilir. Başlık, oyun, fırtına, duraklatma ve
  ödül modlarına; gün batımı/alacakaranlık/kutup ışıkları/fırtına havasına ve
  seri enerjisine göre açılır, kısılır ve filtrelenir. Ses düğmesi tüm sesi
  (müzik dahil) kapatır.
- FPS düşerse grafik otomatik olarak dengeli moda alınır (gölge ve bloom kapanır).

`legacy-pong/` klasörü, deponun ilk halindeki klasik Pong oyununu arşiv olarak
korur; yeni oyunun derlemesine dahil değildir.
