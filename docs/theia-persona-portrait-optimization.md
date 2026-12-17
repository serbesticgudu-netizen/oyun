# Persona portrelerinin WebP türevleri

Asıl referans üç mevcut persona alanında saklanan özel Storage nesne yoludur.
Türevler de `persona-portreleri` içinde aynı UUID klasöründe durur.
Örneğin `<uuid>/caelith1-1.png` için `caelith1-1.png.v1-display.webp`
ve `caelith1-1.png.v1-avatar.webp` kullanılır. Kaynak uzantısı dosya adına
dahildir. Yeni kaynak yeni nesne adı alır. Kodlayıcı standardı değişirse
yeni bir sürüm eki kullanılır. Mevcut nesnelerin üzerine yazılmaz.

| Tür | Üst genişlik | Boyut hedefi |
| --- | ---: | ---: |
| Kimlik, 1:1 | 1024 | 100–250 KB |
| Avatar, 1:1 | 128 | 15–30 KB |
| Portal, 4:5 | 1600 | 300–800 KB |
| Tam boy, 2:3 | 1600 | 500–1200 KB |

Girdi küçülürken kaynak en-boy oranı ve kadrajı korunur. Küçük kaynaklar
büyütülmez. Renkler sRGB olarak işlenir. WebP kalite sırası 92, 88, 84 ve 80.
İlk hedef altı sonuç seçilir ve alt kalite sınırında hedef aşılabilir.
Şeffaf Portal ve tam boy görselleri alfa kanalıyla kodlanır. Mevcut iki
persona toplu dönüşümünde libwebp ve Lanczos kullanıldı. Yönetim paneli
tarayıcının yüksek kaliteli Canvas örnekleyicisini ve WebP kodlayıcısını
kullanır. Kodlayıcı çıktıları platforma göre farklı boyutta olabilir.

Yönetici yeni PNG veya WebP seçebilir ya da mevcut Storage yolunu girebilir.
Biçim ve oran denetlenir. Üst sınırlar 20 MiB ve 16 megapikseldir. Yeni
Portal ve tam boy yüklemeleri şeffaf arka plan gerektirir. Önceden yüklenmiş
opak bir dosya yalnızca ikinci onayla, türevsiz bağlanabilir. Dosya yükleme ve
türev üretimi başarıyla tamamlanınca mevcut referans değiştirilir. Bir hata
olduğunda önceki referans korunur. Kısmi yüklenen, bağlanmamış dosyalar yalnızca
yöneticiye görünür ve yeniden denemede kullanılabilir veya ayrıca denetlenebilir.

Storage politikası türevi, personanın görünür olması ve kaynak yolunun
ilgili alanda işaretli olması koşuluyla okumaya açar. Eski okuma/yazma
politikaları korunur. Küçük ilişki ve sohbet avatarları önce 128 piksellik
türevi dener. Büyük kimlik alanları ve daha geniş dizin kartları görüntüleme
türevini kullanır. Türev bulunamazsa geçerli kaynak denenir. Geçerli nesne
bulunamazsa bileşen yer tutucuya döner.

İmzalı URL'ler 300 saniye geçerlidir, yenileme 25 saniye önce başlar.
Aynı nesnenin ekranda çözülmüş görüntüsü yenileme sırasında korunur.
Yeni bağlanan bileşen en güncel URL'yi alır. Oturum değişiminde veya yeniden
imzalama reddedildiğinde ekrandaki bağlantı kaldırılır.
