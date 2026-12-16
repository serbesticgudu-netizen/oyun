# Persona portreleri

Yeni görseller özel Supabase Storage bucket’ı `persona-portreleri` içinde, persona kaydının UUID klasörüne yüklenir. Veritabanı sütunları kalıcı nesne yolunu saklar. Görüntüleme sırasında oturumla yetkilendirilen kısa ömürlü bağlantı oluşturulur. Her portre alanı kendi görselini kullanır. Eksik veya açılamayan dosyada yer tutucu gösterilir.

| Persona | Klasör | Kimlik | Portal | Tam boy |
| --- | --- | --- | --- | --- |
| Caelith | `17cbb359-eafc-4352-a66c-63061c3143f9/` | `caelith1-1.png` | `caelith4-5.png` | `caelith2-3.png` |
| Phicone | `43fa69ee-50b4-491c-acb0-777326e1f97a/` | `phicone1-1.png` | `phicone4-5.png` | `phicone2-3.png` |

Supabase Dashboard’da doğru proje ve bucket’ı aç. Yeni sürümü UUID klasörüne yeni bir PNG veya WebP adıyla yükle. Yönetim panelindeki ilgili alana `<persona-uuid>/<dosya-adi>` yaz. Boş kaydetmek ilgili referansı kaldırır ve ekranda yer tutucu görünür. Kaynak dosya Storage’da kalır.

| Alan | Oran | Öneri | Kullanım |
| --- | --- | --- | --- |
| Kimlik portresi | 1:1 | 1024 × 1024, arka planlı | Madalyon, dizin, bağlar, sohbet |
| Portal portresi | 4:5 | 1600 × 2000, belden yukarı, şeffaf | Portal sahnesi, karakter detayı |
| Tam boy persona | 2:3 | 1600 × 2400, ayakta, şeffaf | Karakter detayındaki isteğe bağlı tam boy görünüm |

Portal portresinde şeffaflık olmadığında arayüz bunu bildirir, görüntü kendi opak zeminiyle gösterilir. Oran doğrulaması çözünürlükten bağımsızdır ve boyut yuvarlamasından gelen en fazla bir piksel farkı kabul eder. Yönetici paneli dosya içeriğini denetler. Veritabanı rolü, UUID eşleşmesini ve Storage nesnesinin varlığını denetler.


## İmzalı bağlantı döngüsü

Bağlantı beş dakika geçerlidir. Aynı oturumda bir Storage yolunun eşzamanlı istekleri paylaşılır. Görsel ekrandayken bağlantı sona ermeden yaklaşık 25 saniye önce yenilenir. Oturum değiştiğinde önbellek temizlenir. Yeni imza Storage erişim politikasına tabidir. Önceden verilmiş bağlantı kendi süresi dolana kadar kullanılabilir.

## Eski Storage dosyalarının denetimi

Sekiz test persona kaydından ikisinde eski tekil bağlantı vardı. Bu iki URL `Gemini_Generated_Image_3umtvr3umtvr3umt-Photoroom.png` ve `Gemini_Generated_Image_sawdavsawdavsawd-Photoroom.png` dosyalarını gösteriyordu. İkisi de Storage kataloğunda bulunmadı ve public uç noktada nesne hatası döndürdü. Caelith ve Phicone’un üçer özel portre referansı eksiksizdi. Yeni bir aktarım gerekmedi.

`karakter-gorselleri` kökünde aşağıdaki dosyaların özel kopyaları mevcut. Test projesindeki uygulama tablolarında ve repo ekranlarında public dosyalara bağlantı bulunmadı. Bu liste harici bağlantıları kapsamaz.

- `karakter-gorselleri/caelith1-1.png`
- `karakter-gorselleri/caelith4-5.png`
- `karakter-gorselleri/caelith2-3.png`
- `karakter-gorselleri/phicone1-1.png`
- `karakter-gorselleri/phicone4-5.png`
- `karakter-gorselleri/phicone2-3.png`
