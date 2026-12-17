# Kimlik Atlası · Faz B

`/persona/[id]`, `karakterler.id` ile açılır. Portal ve dizinden
Atlas'a giden yeni bağlantılar mevcut profil ziyaretlerini korur.
Genel bakış ve Fiziksel Tezahür kullanılabilir. Diğer bölümlerin seçicileri
bölümün gerçek boş durumunu açar.

## Veri ve erişim

- `persona_atlaslari.persona_id` birincil ve dış anahtardır. İlk anlamlı
  kayda kadar Atlas satırı oluşmaz. Ad, tür, köken ve portre mevcut
  personadan okunur. Anlatı alanlarının sahibi mevcut persona tablosudur.
- Yazılabilir alanlar kişisel unvan (80), varoluş sözü (240) ve fiziksel
  betimlemedir (2000 karakter). Paylaşım tercihleri alan başına ve
  varsayılan olarak kapalıdır. Boş alanın paylaşım tercihi kapatılır.
- Her iki tablo RLS ile API rollerine kapalıdır. `persona_atlas_oku`
  sahibi doğrular veya onaylı persona ile izinli oyuncu rolünü denetler.
  Ziyaretçi çıktısı paylaşılmayan alanları, tercihleri ve revizyonu null
  döndürür. Yönetici rolü özel okuma yetkisi sağlamaz.
- `persona_atlas_kaydet` persona satırını kilitler, beklenen revizyonu
  doğrular ve güncel kayıtla sunucuda üretilen geçmişi aynı işlemde yazar.
  İlk sürüm beklentisi 0, çakışma HTTP 409. Aynı içerik yeni revizyon açmaz.
  `persona_atlas_gecmisi` geçmişi yalnızca sahibine okutur.
- Uygulama yöneticisi normal Auth oturumu ile çalışır. Veritabanı sahibi,
  yetkili altyapı operatörü ve RLS atlayabilen servis bağlantıları altyapı
  güven sınırına dahildir. Bunlar uygulama yöneticisi yetkisi değildir.
  Tarayıcıya servis anahtarı verilmez. Kişisel Arşiv politikası korunur.

## Sonraki fazlar

Mühür, arketip, kozmik unsur ve eksen tanımları persona UUID'si üzerinden
ayrı tipli ilişkiler olarak değerlendirilebilir. Pusula gövdesi dekoratif,
eksen katmanı ileride SVG ile eklenebilir. Resmî unvan, AI önerisi ve
oyun kazanımı kendi kaynağında tutulur. Benimseme, açık onayla ileride
ayrı bir revizyon olayına dönüşebilir.

Geçmiş için süreli saklama, oyuncu tarafından seçili silme ve hesabın
silinmesiyle birlikte kontrollü silme kararları açık. Şimdilik silme
otomasyonu ve istemciden geçmiş silme yolu yok. Dış anahtarlar zincirleme
silme kullanmaz. Atlas bağlı bir persona için hesap silme akışı,
ürün politikası belirlenince Atlas ve geçmişi sıralı ele almalıdır.

## Test envanteri

QA persona `d677a5b9-da93-412e-b344-7c4bd2c2b9ba` için bir Atlas ve bir
geçmiş kaydı oluşturuldu. Tablo anahtarı persona UUID'si, geçmiş anahtarı
aynı UUID ve revizyon 1. QA unvanı paylaşılır, diğer iki QA alanı özeldir.
Yeni Auth hesabı yok. Phicone ve Caelith verileri ve portreleri korunmuştur.

Gerçek bağımsız kabileli oturumu ve reddedilmiş persona erişimi
Faz A'dan gelen doğrulama borcudur.
