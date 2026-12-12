# Güvenlik migration’ları

Migration’lar, THEIA’nın mevcut Supabase şemasına uygulanacak ek değişikliklerdir. Boş bir Supabase projesini kuran başlangıç şeması değildir.

## Deneme ortamı

1. Mevcut şema ve politikaların bir kopyasını ayrı bir Supabase ortamına al. Önizleme ortamının URL’sinin de bu deneme ortamına işaret ettiğini doğrula. Üretim verisi veya kişisel veri kopyalamadan test hesapları oluştur.
2. Normal oyuncu, yönetici ve ayrı bir sipariş sahibiyle bağlantılı akışları kontrol et. Karakter tablosundaki telefon okuma yetkisi kaldırıldığı için güncel uygulama kodu ile migration’ları birlikte sınamak gerekir. Eski arayüzdeki `karakterler.select('*')` çağrıları izin hatası verebilir.
3. Deneme veritabanında sırasıyla `20261212115149_harden_profile_and_character_access.sql` ve `20261212115150_validate_shop_prices.sql` migration’larını uygula. Ardından kayıt, karakter oluşturma, yönetici rol değişikliği, sipariş ve sipariş yönetimini gerçek test hesaplarıyla kontrol et.
4. Yetki değişikliği geçmişini ve mevcut yönetici hesaplarını güvenilir kayıtlara göre gözden geçir. Migration daha önce atanmış yetkileri veya eski sipariş fiyatlarını geriye dönük düzeltmez. Üretime uygulama ve yayın ayrı bir karar gerektirir.

Karakter telefonları mevcut sütunda kalır. Web istemcisi telefonu yazabilir fakat okuyamaz. İhtiyaç varsa kayıtları yalnızca yetkili sunucu veya veritabanı operatörü okur. Sipariş iletişim bilgileri sipariş sahibine ve siparişleri yöneten yöneticilere görünür.

Sipariş isteğindeki tutar, oyuncunun gördüğü fiyatı temsil eder. Katalogla uyuşmazsa sepetin tamamı reddedilir. Kaydedilen fiyat ve ürün adı katalogdan alınır. Stok ve ödeme süreçleri bu değişikliğin kapsamı dışındadır.

## Yerel PostgreSQL testi

PostgreSQL 17 üzerinde temiz ve atılabilir bir veritabanında, veritabanı sahibi rolüyle aşağıdaki dosyaları sırayla çalıştır. Örnek komut yerel soketi ve `theia_security_test` adında yeni bir veritabanını kullanır.

```sh
psql -X -v ON_ERROR_STOP=1 -d theia_security_test \
  -f tests/sql/security-fixture.sql \
  -f supabase/migrations/20261212115149_harden_profile_and_character_access.sql \
  -f supabase/migrations/20261212115150_validate_shop_prices.sql \
  -f tests/sql/security-checks.sql
```

Fixture, mevcut politikalardan ilgili olanları ve örnek hesapları taklit eder. Supabase Auth, PostgREST ve e-posta teslimi için ayrı ortamda uçtan uca test gerekir.

## Görev durumu yetkileri

`20261212123411_restrict_task_status_management.sql` migration’ını ilk iki güvenlik migration’ından sonra sıraya al. Oyuncu kendi görevini yalnızca `aktif` durumunda kabul edebilir. Yönetici görev kabul kayıtlarını okuyabilir ve sadece `durum` sütununu güncelleyebilir. Güncel istemci tekrar kabul isteklerinde mevcut durumu koruduğu için migration ile uyumlu uygulama sürümünü birlikte doğrula.

Atılabilir test veritabanında `security-fixture.sql` sonrasında sırayla `tests/sql/task-status-fixture.sql`, görev durumu migration’ı ve `tests/sql/task-status-checks.sql` dosyalarını çalıştır.

## Kişisel Arşiv’in eksik bağımlılığı

Bağlı Supabase projesinde `public.kisisel_arsiv` ilişkisi bulunamadı. Mevcut ekran oyuncunun kayıtlarını `kullanici_id` ile okuyor. Arayüz `id`, `tip`, `baslik`, `aciklama` ve `created_at` alanlarını kullanıyor. Kadim Tabletler kategori ziyareti, Görevler görev kabulü kaydı oluşturmaya çalışıyor. Görev yazması ayrıca `referans_id` gönderiyor. Bu isteklerin hata yönetimi eksik. Bağımlılıkların giderilmesi için ilişki, erişim kuralları ve kayıtların yaşam döngüsü daha sonra kararlaştırılmalı. Bu çalışma tablo veya veri modeli tanımlamıyor.
