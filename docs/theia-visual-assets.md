# THEIA görsel varlık standardı

## Teslim yapısı

Uygulamanın sabit görselleri `public/theia/ui/` altında. Uygulamadaki URL karşılığı `/theia/ui/`. Oyuncu portreleri ve yönetimden değişen dünya içeriği mevcut Supabase Storage yollarını kullanır. Orijinal üretim dosyalarını ve katmanlı kaynakları `public` dışında tut.

| Alt klasör | Web formatı | Önerilen dışa aktarma | Dosya başına üst sınır |
| --- | --- | --- | --- |
| `tablets/landscape` | WebP, alfa | 960×540, yoğun ekran için 1920×1080 | 250 KB, büyük sürüm 450 KB |
| `tablets/portrait` | WebP, alfa | 640×960, yoğun ekran için 1280×1920 | 250 KB, büyük sürüm 450 KB |
| `architecture/columns` | WebP, alfa | 320×960, yoğun ekran için 640×1920 | 160 KB, büyük sürüm 300 KB |
| `ornaments/corners` | SVG veya WebP, alfa | SVG için viewBox, raster için 96×96 veya 192×192 | 40 KB |
| `ornaments/dividers` | SVG veya WebP, alfa | SVG için viewBox, raster için 640×64 veya 1280×128 | 70 KB |
| `textures/marble`, `textures/dark-stone` | WebP, opak | Dikişsiz 512×512 veya 1024×1024 | 150 KB |
| `backgrounds/aegean` | AVIF, gerektiğinde WebP, opak | Mobil 720×1280, masaüstü 1920×1080, geniş 2560×1440 | 250 KB, 450 KB, 650 KB |
| `icons/sections` | SVG, şeffaf zemin | `viewBox="0 0 32 32"` | 12 KB |

Boyutlar yerleşim hedefidir. Farklı sanat oranları için dosyayı esnetme. Son kullanım boyutunda ayrıntıyı ve okunabilirliği kontrol et. Bütçeler sıkıştırılmış teslim dosyasına aittir.

## Dosya hazırlığı

- Küçük ASCII harf, rakam ve kısa çizgi kullan. Boşluk ve Türkçe karakter kullanma. Adı varlık, görünüm ve çözünürlük sırasıyla kur.
- Örnek adlar `tablet-karanlik-tas-960w.webp`, `sutun-iyon-sol-640w.webp`, `kose-altin-sol-ust.svg`, `ege-gece-mobil-720w.avif`, `ikon-gorevler.svg`.
- Pikselli görselleri sRGB olarak dışa aktar. Alfa gereken görsellerde açık ve koyu zeminde kenar halesini denetle. Opak arka plan ve dokularda alfa kanalı bulundurma.
- SVG’leri dış kaynak, script, gömülü raster ve gereksiz meta veri içermeyecek şekilde dışa aktar. Dosya uzantısı gerçek formata uysun. Başlıkları ve düğme metinlerini arayüzde tut.
- Mobil ve masaüstü arka planlarını ayrı kadrajla hazırla. Odak noktasını ve metnin oturacağı güvenli alanı teslim notunda belirt.

## Portal pilotuna bağlama

1. Varlıkları ilgili klasöre ekle ve ad, gerçek format, çözünürlük, alfa ve dosya boyutunu doğrula.
2. Tema dosyasını pilot başladığında içe aktar. `data-theia-theme="portal"` kapsamını Portal kökünde etkinleştir. Renk ve tipografi değerleri ilk taslaktır.
3. Portal bileşenlerine statik varlık yollarını bağla. Arka planda ekrana uygun tek kadraj seç. Anlamlı görsellere alternatif metin ve boyut, dekorlara boş alternatif metin veya CSS arka planı ver.
4. Aynı yerleşimi kendi Portal’ında ve ziyaret edilen profilde kontrol et. Küçük ekran, klavye odağı, eksik görsel ve yavaş bağlantıyı doğrula. Mevcut görseller pilot doğrulanana kadar geçerli kalır.

## Gelecekteki persona görsel standardı

| Görsel | En-boy oranı | Çözünürlük | Kadraj ve zemin |
| --- | --- | --- | --- |
| Kimlik portresi | 1:1 | 1024 × 1024 | Dairesel kimlik çerçevesine uygun kare kadraj |
| Portal portresi | 4:5 | 1600 × 2000 | Belden yukarı, şeffaf zemin |
| Tam boy persona | 2:3 | 1600 × 2400 | Ayakta, şeffaf zemin |
