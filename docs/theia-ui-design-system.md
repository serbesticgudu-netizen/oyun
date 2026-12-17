# THEIA arayüz tasarım sistemi

Ana Portal V2.4, THEIA tasarım sisteminin referans uygulamasıdır. `PortalShell` tema kökünü
ve font değişkenlerini sağlar. `src/styles/theme.css` temel yüzey ve tipografi
kurallarını, `src/styles/portal-v2.css` Portal bileşenleri ve yerleşimi tanımlar.

| Renk | Değişken | Değer |
| --- | --- | --- |
| Obsidyen | `--theia-obsidyen` | `#0F1419` |
| İndigo taş | `--theia-indigo-tas` | `#1F2B33` |
| Mermer | `--theia-mermer` | `#E8D7B8` |
| Parşömen | `--theia-parsomen` | `#F4E6CA` |
| Antik bronz | `--theia-bronz` | `#B07D49` |
| Altın | `--theia-altin` | `#D9B36A` |

Cinzel 500 marka, Cormorant Garamond 600 başlık, Lora 400 okuma ve Inter 400
arayüz yazısı için kullanılır. Marka dışındaki metin fontları Latin Extended
karakterlerini kapsar. Ölçek adımları `--theia-space-1`–`4` için
.25, .5, .75 ve 1 rem. `--theia-ui-border`, `--theia-shadow` ve
`--theia-focus` ortak etkileşim ve çerçeve değişkenleridir.

| Bileşen | Kullanım |
| --- | --- |
| `TheiaPanel` ve `TheiaPanelHeader` | Koyu başlıklı `stone` bilgi paneli, açık başlıklı `tablet` okuma paneli. İsteğe bağlı ikon ve eylem. |
| `TheiaButton` | `primary` kaydetme gibi ana eylemler, `secondary` düzenleme, iptal veya önizleme. Native `disabled`. |
| `TheiaTabs` | Kontrollü sekme ve ilişkili panel. Aktif sekme tek Tab durağıdır. Oklar, Home ve End seçim yapar. |
| `TheiaNavigationItem` | Bağlantı, isteğe bağlı ikon, `aria-current` ile sayfa veya bölüm belirtme. |
| `PortalMedallion` | Büyük kimlik portresi ve eksik görsel simgesi. Ölçeği Portal kabuğu yönetir. |
| `TheiaAccessCard` | Bölüm ikonu, başlık, kısa açıklama ve bağlantı. |
| `TheiaEmptyState` ve `TheiaStatusBadge` | Kısa boş durum ve açık metinli durum etiketi. |
| `TheiaModal` | Native dialog. Escape ve kapatma düğmesiyle kapanır, odağı açan elemana iade eder. |
| `.theia-input` | Etiketli native input ve textarea. |

```tsx
<TheiaPanel variant="tablet" title="Köken Hikâyesi" icon="kadim-tabletler"
  action={<TheiaButton className="theia-panel-action" onClick={edit}>Düzenle</TheiaButton>}>
  <TheiaEmptyState>Bu bölüm henüz yazılmadı.</TheiaEmptyState>
</TheiaPanel>
```

Yeni ekranlarda önce bileşenleri gerçek veri ve bağlantılarla kullan. Tooltip
ve ilerleme çubuğu için Portal'da kullanım bulunmadığından bileşen ayrılmadı.
Canlı bileşen örnekleri bu belge ve Portal üzerinden incelenebilir.

Dokular ve ikonlar `public/theia/ui` altında. Panel köşesi altın köşe WebP'si,
aktif navigasyon ve sekme bej mermer tablet, erişim kartları özgün bölüm
SVG'lerini kullanır. Kabukta obsidyen, indigo ve Minos bordürü; sahnede mevcut
kemer ve Ege manzarası kullanılır.

1050 px ve üzerinde üç sütun kullanılır. Masaüstünde hikâye paneli işlem ve
sekme değişimlerinde sabit kalır, uzun metin panel içinde kayar. Daha dar
ekranlarda hikâye metni bütünüyle sayfa akışındadır. 767 px ve altında
ana menü ve sekmeler satırlara bölünür, erişim kartları tek sütunda yatay
ikon ve metin dizilimiyle gösterilir, temel kontrollerin hedefi en az 44 px.
Uzun kimlik bilgisi açılabilir ve klavyeyle kaydırılabilir. Odağı görünür tut,
geçerli durumu metin veya semantikle belirt, dekorları etkileşim ağacından
ve işaretçi olaylarından çıkar. Azaltılmış hareket tercihini koru.

### Diğer ekranlarda kullanım

- Görevler, Kişisel Arşiv ve Kadim Tabletler için `TheiaPanel`,
  `TheiaTabs`, `TheiaStatusBadge` ve `TheiaEmptyState`.
- Topluluk ve persona profilinde `TheiaNavigationItem` ve mevcut
  `PortalMedallion` kimlik portresi örneği.
- Pazar önizlemeleri için `TheiaModal`, `TheiaButton` ve gerekli yerde
  Portal'daki 3B hata durumu örneği. 3B sahne kullanıcı modalı açınca yüklenir.
- Bölüm girişlerinde `TheiaAccessCard`. Düğümlerde başlık ve kısa açıklama,
  mevcut bölüm yollarına yönlendirme için kullanılır.
