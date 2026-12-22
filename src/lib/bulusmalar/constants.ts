import type { BulusmaTuru, Ortam, KatilimKosulu, Gizlilik, BulusmaDurumu, BasvuruDurumu, KatilimDurumu } from './types'
export const TUR_ETIKETLERI: Record<BulusmaTuru, string> = { ilk_gecis: 'İlk Geçiş', kiz_kardeslerin_bayramlari: 'Kız Kardeşlerin Bayramları', selenenin_cagrisi: "Selene’nin Çağrısı", kabile_meclisi: 'Kabile Meclisi', gaia_bulusmalari: 'Gaia’da Buluşmalar', yaratim_meclisi: 'Yaratım Buluşmaları', oyun: 'Oyunlar' }
export const ORTAM_ETIKETLERI: Record<Ortam, string> = { fiziksel: 'Fiziksel', dijital: 'Dijital', karma: 'Karma' }
export const KOSUL_ETIKETLERI: Record<KatilimKosulu, string> = { herkes: 'Herkes', ilk_gecis: 'İlk Geçiş', gecis_yapmis: 'İlk Geçişi doğrulanmış', kabileli: 'Kabileli' }
export const GIZLILIK_ETIKETLERI: Record<Gizlilik, string> = { herkese_acik: 'Herkese açık', oyun_arkadasi: 'Oyun Arkadaşları ve Kabile', kabileli: 'Kabile' }
export const DURUM_ETIKETLERI: Record<BulusmaDurumu, string> = { taslak: 'Taslak', yayinlandi: 'Yayımlandı', gerceklesiyor: 'Gerçekleşiyor', tamamlandi: 'Tamamlandı', iptal: 'İptal edildi' }
export const BASVURU_ETIKETLERI: Record<BasvuruDurumu, string> = { beklemede: 'Beklemede', kabul_edildi: 'Kabul edildi', yedek: 'Yedek', reddedildi: 'Reddedildi', geri_cekildi: 'Geri çekildi' }
export const KATILIM_ETIKETLERI: Record<KatilimDurumu, string> = { bekleniyor: 'Bekleniyor', katildi: 'Katıldı', katilmadi: 'Katılmadı' }
export const ISTANBUL_SAAT_DILIMI = 'Europe/Istanbul'
export function tarihGoster(tarih: string | null): string {
  if (!tarih) return 'Belirtilmedi'
  const d = new Date(tarih)
  return Number.isNaN(d.getTime()) ? 'Geçersiz tarih' : new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short', timeZone: ISTANBUL_SAAT_DILIMI }).format(d)
}
export const MESAJLAR: Readonly<Record<string, string>> = {
  gecersiz_gorsel_url: "Geçerli bir HTTPS görsel adresi gir.",
  gorsel_duzenleme_kapali: "Bu buluşmanın görseli artık değiştirilemez.",
  basvuru_bulunamadi: 'Başvuru bulunamadı.',
  basvuru_durumu_kilitli: 'Başvuru durumu kilitli.',
  bulusma_bulunamadi: 'Buluşma bulunamadı.',
  degerlendirme_kapali: 'Değerlendirme süresi kapalı.',
  gecerli_dogrulama_gerekli: 'Geçerli doğrulama gerekli.',
  gorev_kaydi_kilitli: 'Görev kaydı kilitli.',
  gorevlendirme_kapali: 'Görevlendirme kapalı.',
  hazirlik_onayi_kapali: 'Hazırlık onayı kapalı.',
  ilk_gecis_bulusmasi_gerekli: 'İlk Geçiş buluşması gerekli.',
  ilk_gecis_dogrulama_kapali: 'İlk Geçiş doğrulaması kapalı.',
  kabul_edilmis_basvuru_gerekli: 'Kabul edilmiş başvuru gerekli.',
  katilim_bulunamadi: 'Katılım bulunamadı.',
  katilim_kaydi_kilitli: 'Katılım kaydı kilitli.',
  oturum_bulunamadi: 'Oturum bulunamadı.',
  oturum_katilim_uyusmazligi: 'Oturum ve katılım eşleşmiyor.',
  oyuncu_bulunamadi: 'Oyuncu bulunamadı.',
  gecersiz_parametre: 'İşlem bilgileri geçersiz.',
  ret_gerekcesi_gerekli: '1–2000 karakterlik ret gerekçesi yaz.',
  ret_gerekcesi_yalnizca_ret: 'Gerekçe yalnızca ret kararında kullanılabilir.',
  yeniden_degerlendirme_uygun_degil: 'Bu başvuru yeniden değerlendirmeye uygun değil.',
  gecersiz_revizyon: 'Revizyon geçersiz.',
  gecersiz_basvuru_durumu: 'Başvuru durumu geçersiz.',
  gecersiz_durum_gecisi: 'Bu durum geçişine izin verilmiyor.',
  gecersiz_durum_revizyonu: 'Durum revizyonu geçersiz.',
  iptal_gerekcesi_kilitli: 'İptal gerekçesi değiştirilemez.',
  durum_gecmisi_degistirilemez: 'Durum geçmişi değiştirilemez.',
  read_committed_gerekli: 'İşlem koşulları sağlanamadı.',
  denetim_dogrulamasi_tutarsiz: 'Denetim kaydı tutarsız. Yöneticiyle iletişime geç.',
  denetim_iptali_tutarsiz: 'Denetim kaydı tutarsız. Yöneticiyle iletişime geç.',
  denetim_oturumu_tutarsiz: 'Denetim kaydı tutarsız. Yöneticiyle iletişime geç.',
  uygun: 'Uygun', oturum_gerekli: 'Önce giriş yapmalısın.', mevcut_basvuru: 'Bu buluşma için bir başvurun zaten var.',
  basvuru_baslamadi: 'Başvurular henüz başlamadı.', basvuru_kapali: 'Başvurular kapalı.',
  bulusma_erisim_disinda: 'Bu buluşmaya erişimin yok.', persona_gerekli: 'Onaylanmış persona gerekli.',
  kabileli_gerekli: 'Kabileli olmak gerekiyor.', oyun_arkadasi_gerekli: 'Oyun Arkadaşı olmak gerekiyor.',
  ilk_gecis_gerekmiyor: 'Kabileliler için İlk Geçiş gerekmiyor.', ilk_gecis_tamamlanmis: 'İlk Geçiş zaten doğrulanmış.',
  gecis_dogrulamasi_bekleniyor: 'Geçerli İlk Geçiş doğrulaması gerekiyor.', kontenjan_dolu: 'Kontenjan dolu.',
  revizyon_cakismasi: 'Kayıt değişti. Güncel bilgileri yeniden yükle.',
  'Bulusma baska bir islemde degistirildi': 'Buluşma değişti. Güncel bilgileri yeniden yükle.',
  gorev_yetkisi_gerekli: 'Bu buluşmayı yönetme yetkin yok.', yonetici_yetkisi_gerekli: 'Yönetici yetkisi gerekiyor.',
  geri_cekme_kapali: 'Başvuru geri çekme süresi sona erdi.', geri_cekme_uygun_degil: 'Bu başvuru geri çekilemez.',
  kapasite_dolulugun_altinda: 'Kapasite mevcut doluluğun altında olamaz.', kapasite_duzenleme_kapali: 'Kapasite artık düzenlenemez.',
  ruh_gecidi_acik: 'Önce Ruh Geçidini kapat.', ruh_gecidi_zaten_acik: 'Ruh Geçidi zaten açık.',
  ruh_gecidi_acilis_kapali: 'Ruh Geçidi şu anda açılamaz.', ruh_gecidi_gerekli: 'Ruh Geçidi gerekiyor.',
  hazir_kabileli_gerekli: 'Seçilen Kabilelilerin hazır olması gerekiyor.', katilim_sonuclari_bekleniyor: 'Önce katılım sonuçlarını tamamla.',
  bulusma_baslamadi: 'Buluşmanın başlangıç zamanı henüz gelmedi.', bulusma_baslatma_kapali: 'Buluşma şu anda başlatılamaz.',
  bulusma_tamamlama_kapali: 'Buluşma şu anda tamamlanamaz.', bulusma_iptal_kapali: 'Buluşma şu anda iptal edilemez.',
  katilim_onayi_kapali: 'Katılım onayı şu anda kapalı.', katilim_onayi_kilitli: 'Katılım sonucu kilitli.',
  ilk_gecis_dogrulamasi_iptal_edilmis: 'Bu katılımın İlk Geçiş doğrulaması iptal edilmiş.',
  oturum_kapanmamis: 'Önce ilgili oturumu kapat.', onaylanmis_katilim_gerekli: 'Onaylanmış katılım gerekiyor.',
  'Yalnizca taslaklar duzenlenebilir': 'Yalnızca taslaklar düzenlenebilir.', 'Yalnizca taslaklar yayinlanabilir': 'Yalnızca taslaklar yayımlanabilir.',
  'Bulusma tarihi gelecekte olmali': 'Buluşma tarihi gelecekte olmalı.', 'Bulusma aciklamasi zorunludur': 'Buluşma açıklaması zorunlu.',
  'Bulusma sorumlusu belirlenmelidir': 'Buluşma sorumlusu belirlenmeli.', 'Gecersiz bulusma sorumlusu': 'Geçersiz buluşma sorumlusu.',
  'Fiziksel mekan belirlenmelidir': 'Fiziksel mekân belirlenmeli.', 'Basvuru suresi gecmis': 'Başvuru süresi geçmiş.',
  kontenjan_musait: 'Kontenjan müsait. Normal başvuru yapabilirsin.',
  kabileli_katil_kullanmali: 'Kabileliler doğrudan katılabilir.',
  manuel_gorev_yok: 'Bu Kabilelinin kaldırılabilecek manuel görevi bulunmuyor.',
}
export function uygunlukMesaji(kod: string): string { return MESAJLAR[kod] ?? 'Uygunluk durumu doğrulanamadı.' }

export const TUR_SIRASI = ['ilk_gecis', 'gaia_bulusmalari', 'selenenin_cagrisi', 'kiz_kardeslerin_bayramlari', 'yaratim_meclisi', 'kabile_meclisi', 'oyun'] as const satisfies readonly BulusmaTuru[]
