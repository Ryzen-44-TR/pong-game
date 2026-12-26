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
- **Yükselt:** Altınla Rüzgar Gülü (pasif gelir), Kristal Ayna (ikinci gemiye
  yan ışın) ve Yakıt Deposu (ışık gücü) istasyonlarını geliştir. Kartın herhangi
  bir yerine dokunmak yeterli.
- **Yıldız Atölyesi:** Yıldız taşlarıyla kalıcı geliştirmeler al: Fener Merceği,
  Ada Rüzgarlığı, Yıldız Çekimi.
- **Bölümler:** İlk beş bölümde sırayla yeni bir hava gemisi, her üç bölümde
  yeni bir hava durumu açılır. Her 5. bölümde bir güç kartı seçersin. Her 10.
  bölümde 25 saniyelik **Kara Fırtına** başlar; ışığı kesintisiz tutarak yıldız taşları ve büyük altın ödülü
  kazanırsın.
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
| `src/game/content.js` | İstasyonlar, kalıcı geliştirmeler, güç kartları, ekonomi |
| `src/world/scene.js` | Sahne, ışıklar, tema geçişleri, kamera, fırtına |
| `src/world/*.js` | Ada, gemi filosu, fener huzmesi, gökyüzü, bulut denizi, parçacıklar |
| `src/core/*.js` | Yardımcılar, prosedürel dokular, WebAudio, kayıt |
| `src/ui.js` | HUD, paneller, kartlar, bildirimler |

- **Three.js** (r188) ile prosedürel 3B sahne; tüm dokular çalışma anında
  Canvas2D ile üretilir, harici görsel dosyası yoktur.
- Hava durumları (gün batımı, alacakaranlık, kutup ışıkları, fırtına) arasında
  yumuşak geçiş; güneş, sis, bulut denizi ve ortam haritası birlikte değişir.
- WebAudio ile prosedürel rüzgar, fener uğultusu, şarj tınıları, teslimat zili
  ve gök gürültüsü.
- FPS düşerse grafik otomatik olarak dengeli moda alınır (gölge ve bloom kapanır).

`legacy-pong/` klasörü, deponun ilk halindeki klasik Pong oyununu arşiv olarak
korur; yeni oyunun derlemesine dahil değildir.
