# THEIA · Kimlik Atlası Faz C.2

## Başlangıç ve kapsam

`fix/password-recovery` dalında temiz `2ba2382` doğrulandı. Faz A ve Faz B erişim
belgeleri, mevcut Atlas migration'ı, V2 tasarım sistemi ve görsel envanteri
temel alındı. Portal V2.4 bileşenleri ve Kişisel Arşiv politikaları korundu.

## Veri modeli ve erişim

`20261221100000_add_atlas_resonance_choices.sql` mevcut Atlas tablosuna
üç konumlu arketip dizisi, üç paylaşım tercihi, yedi konumlu unsur durum
dizisi ve bölüm paylaşım tercihi ekler. Arketip dizisinin sırası baskın,
ikincil, gelişen. Unsur sırası Gaia, Hydor, Aer, Pyr, Phos, Skia, Aither.
Postgres enum'ları katalog kimliklerini ve manuel durumları doğrular.
Boş konum null, açıkça seçilmiş örtük konum `ortuk`. Arketipler
tekil olmalı. Başlangıçta atamalar boş ve paylaşım kapalıdır.

`persona_atlas_rezonans_oku` mevcut `persona_atlas_oku` görünürlük
kararını kullanır. Sahip bütün alanlarını görür, izinli ziyaretçi yalnızca
paylaşılmış arketip rollerini ve paylaşılmış unsur bölümünü görür.
Yönetici için özel bir okuma veya yazma istisnası yoktur. Anonim çağrı
ve doğrudan Atlas tablo erişimi kapalıdır. Sahipliği doğrulayan yazma RPC'si
mevcut persona kilidini ve ortak Atlas revizyon numarasını kullanır.
Güncel kayıt ve revizyon anlık görüntüsü atomik yazılır. Eski revizyonlar
yeniden yazılmaz. Sonuç aynıysa yeni revizyon üretilmez. Eski sürüm
HTTP 409 ile reddedilir. Kimlik metinleri eski RPC üzerinden çalışmayı
sürdürür ve yeni revizyonlar her iki alan takımının anlık görüntüsüdür.

## Katalog ve motor

`src/lib/identity/catalog.ts` katalog sürümünü, dört aileyi, kimlikleri,
Türkçe etiketleri ve öğreti açıklamalarını taşır. Medya dosyaları sabit
kimliklerle eşleştirilir. Arketip ve unsur arayüzleri persona seçimleriyle
keşif kataloglarını ayrı sunar. Düzenleme ve ziyaretçi önizlemesi ilgili
bölümde çalışır. Özel taslak mevcut sekmede korunur. Çakışmada sunucu
sürümü ayrı gösterilir ve yeni kayıt açık bir kaydetme işlemi gerektirir.

`scoreArchetypes(version, input)` çağrı ailesi, iki ayrı nesne ve altı
karşılaşmanın her biri için bir seçim alır. 51 puan verir.
`scoreElements(input)` yaşamak, yaratmak ve yeniden keşfetmek için
üç unsur kimliği alır ve 8 puan verir. Her iki fonksiyon saftır.
Ritüel puanları, manuel durumlar ve persona kayıtları ayrı kalır.
Eşit liderlerin tümü döner. Seçim veya gelişen rol otomatik atanmaz.

Tekrarlanabilir test ve kalibrasyon:

```bash
atlas_test_dir="$(mktemp -d)"
./node_modules/.bin/tsc src/lib/identity/{catalog,resonance}.ts --strict --skipLibCheck --target es2022 --module commonjs --outDir "$atlas_test_dir"
node tests/identity/resonance.mjs "$atlas_test_dir"
```

## Tam tarama ve kalibrasyon

Dört çağrı × 66 sırasız nesne çifti × 4096 karşılaşma kombinasyonu.
Her matris için 1.081.344 kombinasyon. Temsil sütunları nesne ve
karşılaşma ağırlıklarında +3/+2/+1 görülme sayılarıdır. Her arketip
ayrıca kendi çağrı ailesinde bir kez +1 alır. Eşit birincilik
payı lider sayısına bölünür. Tablodaki pay tüm kombinasyonlara göre
birincilik payıdır. Beraber lider sütunu, en az iki lider olan
kombinasyonlarda ilgili arketipin bulunma sayısıdır.

### Matris 1.0

Eşit birincilik 272,387 / 1,081,344 (%25.190).

| Arketip | +3/+2/+1 | Azami | Ortalama | Tek lider | Beraber lider | Ağırlıklı pay |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| sage | 3/3/3 | 17 | 4.2500 | 69062 | 52414 | %8.477 |
| mystic | 3/3/2 | 15 | 4.0833 | 56583 | 50993 | %7.254 |
| explorer | 3/3/3 | 18 | 4.2500 | 82198 | 50659 | %9.628 |
| ruler | 3/3/3 | 15 | 4.2500 | 57382 | 45279 | %7.111 |
| warrior | 3/2/4 | 13 | 4.0833 | 45502 | 44221 | %5.952 |
| rebel | 3/3/3 | 15 | 4.1667 | 62413 | 48755 | %7.711 |
| lover | 3/3/3 | 15 | 4.2500 | 51188 | 55188 | %6.950 |
| healer | 3/3/3 | 18 | 4.2500 | 77121 | 57564 | %9.436 |
| guardian | 3/4/3 | 15 | 4.5833 | 93856 | 60778 | %11.120 |
| creator | 3/3/3 | 16 | 4.2500 | 59480 | 53040 | %7.624 |
| alchemist | 3/3/2 | 17 | 4.0833 | 77558 | 49516 | %9.149 |
| jester | 3/3/4 | 16 | 4.5000 | 76614 | 62422 | %9.589 |

### Matris 1.1-candidate

Eşit birincilik 269,216 / 1,081,344 (%24.896).

| Arketip | +3/+2/+1 | Azami | Ortalama | Tek lider | Beraber lider | Ağırlıklı pay |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| sage | 3/3/3 | 17 | 4.2500 | 67870 | 51195 | %8.322 |
| mystic | 3/3/3 | 15 | 4.2500 | 63621 | 53936 | %8.033 |
| explorer | 3/3/3 | 18 | 4.2500 | 81522 | 50218 | %9.550 |
| ruler | 3/3/3 | 15 | 4.2500 | 63213 | 46654 | %7.713 |
| warrior | 3/3/3 | 14 | 4.2500 | 56460 | 48340 | %7.139 |
| rebel | 3/3/3 | 15 | 4.2500 | 64938 | 50884 | %8.033 |
| lover | 3/3/3 | 15 | 4.2500 | 51748 | 55321 | %7.004 |
| healer | 3/3/3 | 18 | 4.2500 | 76924 | 57762 | %9.429 |
| guardian | 3/3/3 | 15 | 4.2500 | 72578 | 50793 | %8.746 |
| creator | 3/3/3 | 16 | 4.2500 | 66436 | 51868 | %8.228 |
| alchemist | 3/3/3 | 17 | 4.2500 | 83194 | 52852 | %9.810 |
| jester | 3/3/3 | 15 | 4.2500 | 63624 | 52713 | %7.992 |

V1.0'da ağırlıklı pay %5,952–%11,120 aralığındadır. V1.1 adayında
%7,004–%9,810. Muhafızın payı düşer, Savaşçının payı yükselir, en yüksek
pay Simyacıya geçer. Eşit oran %25,190 düzeyinden %24,896 düzeyine iner. Yaklaşma
görülse de hedef dağılım ürün kararıdır. V1.1 aday statüsündedir.

## Gerçek doğrulama

- Chrome test oturumunda mevcut QA sahibi ilk kez arketip seçti,
  arketip değiştirdi, rolü boşalttı; çift seçimi arayüz reddetti.
  Birden çok unsur Örtük seçildi, diğerleri belirlenmemiş kaldı.
- Ayrı ziyaretçi ve yönetici oturumları paylaşılan ve geri çekilen
  alanları API ve arayüzde doğruladı. Yönetici başkasının özel alanını,
  geçmişini ve yazma RPC'sini kullanamadı. Anonim, wildcard ve
  doğrudan tablo yazma girişimleri reddedildi.
- Gerçek RPC geçersiz enum, çift arketip, yanlış dizi boyutu ve eski
  revizyonu reddetti. Değişikliksiz kayıt revizyonu korudu. Gerçek
  409 sonrasında tarayıcı taslağı korundu ve son sürüm alındı.
- SQL hata enjeksiyonu ayrı bir testtir. Geçici kısıtla revizyon 11
  engellendi. Revizyon 10 ve aktif değerler korundu. İşlem geri alındı.
- Eski revizyon yükleri karşılaştırıldı. Portal, sohbet, görev
  yönlendirmesi, ilişkiler, kişisel ve yönetici arşiv erişimi
  gerçek tarayıcı oturumlarında okuma/gezinme düzeyinde geçti.
- 1920×1080, 1366×768 ve 1280×720 Atlas Genel Bakış'ta gereksiz
  kaydırma olmadı. 390×844 ve 360×800 doğal dikey akış ve yatay taşma
  kontrolünden geçti. Portal sekme geometrisi masaüstünde 0 CSS px.
  Lint, TypeScript ve production build geçti.

QA persona `812d8e98-1df5-4b5a-93e1-dba436c9e7d8`, revizyon 6–10.
Son durumda arketip ve unsur paylaşımı kapalı. Diğer QA Atlas'ı
`d677a5b9-da93-412e-b344-7c4bd2c2b9ba` revizyon 1 olarak kaldı.
Phicone ve Caelith kayıtları korunmuştur. Yeni Auth hesabı yoktur.

## Görseller, maliyet ve açık kararlar

Mevcut WebP dosyaları ve mobil/masaüstü türevleri kullanılır. Genel
Bakış önizlemesi ve detay galerisinin yükleme ayrımı korunur.
Soğuk önbellek görsel aktarımı Phicone'da masaüstünde 1,499 MB
ve mobilde 1,073 MB, Caelith'te 1,836 MB ve 1,410 MB ölçüldü.
640 px arketip büstleri masaüstünde ayrıntı açılınca yaklaşık 1,483 MB
aktardı. Mobilde 640 px büst isteği gerçekleşmedi.
Açık kararlar V1.1 matrisinin kabulü ve gelecekteki ritüel ile tarihçe
politikalarıdır. Faz A'dan kalan gerçek, admin olmayan kabileli oturumu
ve reddedilmiş persona doğrulama borcu devam eder.

Migration `1532bff`. Uygulama, motor ve test `5f43b81`.
Yerel dokümantasyon commit'iyle çalışma ağacı temiz bırakıldı.
