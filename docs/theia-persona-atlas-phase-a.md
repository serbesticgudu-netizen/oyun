# Persona Kimlik Atlası · Faz A

Temel tablonun doğrudan okuma izin listesi UUID, ad, tür, köken, anlatılar,
durum ve üç özel Storage referansını kapsar. Hesap UUID'si mevcut konuşma,
Portal ve envanter bağlantıları için tutulur. Dizin kartı ve detay sorgusu
hesap UUID'sini taşımaz. Onaylı kayıtlar oyun arkadaşı ve kabileli rollerine
açıktır. Sahip ve yönetici satır erişimi korunur.

Başvuru metadatası yalnızca kimliği doğrulanmış sahibi veya yetkili
yöneticiyi kabul eden `persona_basvuru_kayitlari` RPC'sinden okunur.
Telefon RPC çıktısının dışındadır. Tablo yazma denetimleri ve portre
Storage politikaları korunur.

## Faz B için kayıtlı kararlar

- UUID tabanlı `/persona/[id]` ve persona başına bir aktif Atlas.
- Varsayılan özel alanlar, alan bazında paylaşım ve özel revizyon geçmişi.
- Özel Atlas alanlarına yönetimin varsayılan olarak erişmemesi.
- AI önerisinin açık oyuncu onayıyla benimsenmesi.
- Kişisel unvan ve resmî unvanın farklı kaynaklardan yönetilmesi.
- Güncel kayıt ve revizyonun atomik yazılması, eşzamanlı düzenlemede sürüm denetimi.

## Geri dönüş

Önceki uygulama sürümleri hassas sütunları doğrudan seçer. Önceki
migration'ın sütun grant'lerini geri yüklemek başvuru verisi erişimini
yeniden açar. Uygulama geri alınacaksa sahibi ve yöneticiyi doğrulayan
RPC uyumluluğu korunarak düzeltme commit'i hazırlanmalıdır. Faz A
migration'ı tablo verisi veya Storage dosyası taşımaz ve silmez.
