# Frekans

[Stüdyoyu aç](https://ardacirit.github.io/frekans/)

Frekans tarayıcıda çalışan, Türkçe arayüzlü bir müzik görselleştiricisidir. Hesap, API anahtarı, ayrı sunucu veya özel alan adı istemez. Seçilen ses dosyasını ağ üzerinden göndermez. Açılıştaki örnek sessiz bir tasarım önizlemesidir. Pakette şarkı dosyası yoktur.

## Kullanım

1. Güncel masaüstü Chrome veya Edge ile `index.html` dosyasını aç. Aynı klasördeki stil ve JavaScript dosyalarını koru. Tek dosyalık sürümün varsa doğrudan onu da açabilirsin.
2. Bir şarkıyı bırak veya dosya seç. Dosya adı “Sanatçı - Şarkı” biçimindeyse başlıklar otomatik doldurulur.
3. Katmanlı, Orijinal kesit veya Tam şarkı seç. Kesit yaklaşık 12 ölçüdür. Ses dalgasını kaydırarak başlangıcı değiştirebilirsin. Tempo yanlışsa İnce ayarlar bölümünden değiştir.
4. Kâğıt, Gece veya Yörünge görünümünü seçip önizlemeyi oynat. Telefonda Önizle düğmesini kullan. Bilgisayarda oynatıcının sağındaki simgeyle görüntüyü büyütüp Esc ile geri dönebilirsin. Ses düğmesi yalnızca önizlemeyi etkiler. MP4 olarak indir düğmesine bas. Tarayıcı otomatik indirmeyi engellerse işlem bitince alttaki indirme bağlantısına bas.
5. Denklem verileri düğmesi, bölüm başlangıçlarını ve katsayıları JSON biçiminde verir.

## GitHub Pages için

Bir depoya bu klasörün içeriğini, `index.html` kökte kalacak biçimde ekle. Statik site olarak depo kökünü yayımla. Varsayılan github.io adresi yeterlidir. Yayın için derleme gerekmez. Müzik veya çıktı videolarını depoya eklemene gerek yoktur.

## Nasıl çalışır?

Ses yerel olarak 44.100 Hz stereo biçiminde çözülür. Tempo ve bölüm seçimi sinyal enerjisi ve tekrarlanan vuruşlardan tahmin edilir. Program 4/4 ritim varsayar. Katmanlı sürümde ilk dört ölçüde sinyal bileşenleri sırayla eklenir, beşinci ölçüde tam miks başlar. Orijinal kesit ve Tam şarkı katmanları kısmaz. Kesit kenarlarına kısa geçiş, gerekirse taşmayı önleyen ortak seviye düzeltmesi uygulanır.

2048 örneklik Hann penceresi ve 512 örneklik adımla kısa zamanlı Fourier dönüşümü yapılır. Frekans, ani değişimler ve stereo merkez kullanılarak beş yaklaşık katman hesaplanır. Bunlar stüdyo kanalları değildir. Tek sesli veya yoğun mikslerde melodi ile vokal karışabilir. Kayıt sessizse ya da beklenen enstrüman yoksa bazı satırlar düz veya boş kalabilir.

Vokal çizgisi, stereo merkezdeki enerjiyi ve baskın harmoniklerden tahmin edilen ses perdesini birlikte izler. Melodi için sağ ve sol kanal farkı ile geriye kalan enstrüman enerjisi kullanılır. Vokalle birlikte değişen stereo bilginin ağırlığı azaltılır. Bas çizgisi düşük frekanslardaki enerji ve bu enerjinin frekans dağılımını gösterir. Değerler kesit düzeyinde ölçeklenir. Eğri yüksekliğinden doğrudan Hertz ya da desibel okunamaz.

Vokalsiz bir kesitte İnce ayarlar bölümündeki Vokalsiz kesit seçeneği dördüncü eğriyi Merkez olarak etiketler. Bu seçenek sesi ve katsayıları değiştirmez. Merkezdeki solo enstrümanlar da bu eğriyi hareket ettirebilir. Dosya değişince seçenek sıfırlanır.

Denklemler sadece bölüm geçişlerinde güncellenir. Eksenlerin merkezi görünür iki saniyenin ortasıdır. JSON içindeki zamanlar, çıkarılan videonun başından itibaren saniye cinsindendir. Her bölümde yerel t = video zamanı − left, T = end − left ve ω = π/T. Sürekli eğriler için coef dizisinin k numaralı elemanı cos(kωt) ile çarpılıp toplanır. Görünümün scale değeriyle çarpılıp ilgili offsets değeri eklenir. Ekranda sabit terim iki ondalığa yuvarlanır. Tiz davulda h satırları başlangıç, genlik ve üstel sönüm katsayısıdır. W ilk 100 milisaniyeyi gösterir. Pes davulda dots zaman ve yükseklik çiftleridir. δ yalnızca ilgili zamanda 1 olur. Yörünge görünümünde açı −π × video zamanı, yarıçap ise denklemin değeridir. Denklemler görsel eğrilere aittir. Ses kullanıcının kaydından gelir.

## Uyumluluk ve geliştirme

MP4 üretimi WebCodecs H.264 desteği gerektirir. Dosyalar ve dışa aktarılan video bellekte tutulur. Uzun şarkılarda masaüstü kullanmak ve 30 fps seçmek daha az kaynak tüketir. Desteklenen giriş biçimlerini tarayıcı belirler. Kısa bir kesitle başlamak faydalıdır.

Kaynak kod `source` içindedir. Değişiklikten sonra yeniden derlemek için bu dizinde `npm ci` ve `sh build.sh` çalıştır. Hazır uygulama için bunlar gerekmez. Yerel HTTP testi için kök dizinde `python3 -m http.server 8080 --bind 127.0.0.1` çalıştırabilirsin. Tarayıcıda localhost üzerinden aç.

Mediabunny, @mediabunny/aac-encoder ve fft.js lisansları LICENCES.txt ve licenses klasöründedir. AAC desteği gerektiğinde paketteki FFmpeg tabanlı WebAssembly kodu kullanılır. Derleme bağımlılıkları ve sürümleri source/package-lock.json içindedir.
