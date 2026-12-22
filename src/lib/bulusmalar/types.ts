export type UUID = string
export type Tarih = string
export type BulusmaTuru = 'ilk_gecis' | 'kiz_kardeslerin_bayramlari' | 'selenenin_cagrisi' | 'kabile_meclisi' | 'gaia_bulusmalari' | 'yaratim_meclisi' | 'oyun'
export type Ortam = 'fiziksel' | 'dijital' | 'karma'
export type KatilimKosulu = 'herkes' | 'ilk_gecis' | 'gecis_yapmis' | 'kabileli'
export type Gizlilik = 'herkese_acik' | 'oyun_arkadasi' | 'kabileli'
export type BulusmaDurumu = 'taslak' | 'yayinlandi' | 'gerceklesiyor' | 'tamamlandi' | 'iptal'
export type BasvuruDurumu = 'beklemede' | 'kabul_edildi' | 'yedek' | 'reddedildi' | 'geri_cekildi'
export type KatilimDurumu = 'bekleniyor' | 'katildi' | 'katilmadi'
export type OyuncuRolu = 'ziyaretci' | 'aday' | 'oyun_arkadasi' | 'kabileli'
export type PersonaDurumu = 'beklemede' | 'hazirlaniyor' | 'tamamlandi' | 'reddedildi'
export interface BulusmaAlanlari {
  baslik: string; aciklama: string; tur: BulusmaTuru; ortam: Ortam
  mekan_aciklamasi: string | null; baslangic_at: Tarih; bitis_at: Tarih | null
  basvuru_baslangic_at: Tarih | null; basvuru_bitis_at: Tarih | null
  kapasite: number | null; ruh_gecidi_planli: boolean; katilim_kosulu: KatilimKosulu
  gizlilik_seviyesi: Gizlilik; gorsel_url: string | null
}
export interface BulusmaKesif extends BulusmaAlanlari {
  gecit_noktasi_adi?: string | null
  id: UUID; durum: BulusmaDurumu
  kendi_basvuru_durumu: BasvuruDurumu | null; kendi_katilim_durumu: KatilimDurumu | null
  basvuru_uygunluk_durumu: string
}
export interface BulusmaDuzenleme extends BulusmaAlanlari {
  gecit_noktasi_id: UUID | null; sorumlu_id: UUID | null
}
export interface Bulusma extends BulusmaDuzenleme {
  id: UUID; durum: BulusmaDurumu; revizyon: number; created_at: Tarih; updated_at: Tarih
  iptal_gerekcesi: string | null
}
export interface Basvuru {
  id: UUID; bulusma_id: UUID; kullanici_id: UUID; persona_id: UUID | null
  persona_adi: string | null; persona_durumu: PersonaDurumu | null; oyuncu_rolu: OyuncuRolu
  basvuru_durumu: BasvuruDurumu; katilim_durumu: KatilimDurumu; basvuru_at: Tarih
  degerlendiren_id: UUID | null; degerlendirme_at: Tarih | null
  ilk_gecis_tamamlandi: boolean; revizyon: number
}
export interface SorumluBasvuru extends Basvuru {
  ret_gerekcesi: string | null
  katilim_onaylayan_id: UUID | null; katilim_onay_at: Tarih | null
  ilk_gecis_oturum_id: UUID | null; guncel_kabul_uygunlugu: string
  otomatik_kabul: boolean
}
export interface BasvuruOzeti {
  bulusma_id: UUID; kapasite: number | null; toplam_basvuru: number; aktif_basvuru: number
  bekleyen: number; kabul_edilen: number; yedek: number; reddedilen: number; geri_cekilen: number
  bos_kontenjan: number | null; kontenjan_dolu: boolean
}
export interface Gorevli {
  bulusma_id: UUID; kullanici_id: UUID; gorev: string | null; hazir_bulundu: boolean
  hazirlik_onay_at: Tarih | null; onaylayan_id: UUID | null; revizyon: number
  gorevlendiren_id: UUID | null; gorevlendirme_at: Tarih | null
  otomatik_katilim: boolean
  manuel_gorevlendirme: boolean
}
export interface RuhGecidiOturumu {
  id: UUID; bulusma_id: UUID; acilis_at: Tarih; acilisi_onaylayan_id: UUID
  acan_kabileliler: UUID[]; kapanis_at: Tarih | null; kapanisi_onaylayan_id: UUID | null
}
export interface DurumGecmisi {
  id: UUID; bulusma_id: UUID; onceki_durum: BulusmaDurumu; yeni_durum: BulusmaDurumu
  islem_yapan_id: UUID; islem_at: Tarih; gerekce: string | null
}
export interface SorumluDetay {
  bulusma: Bulusma; doluluk: number; basvurular: SorumluBasvuru[]
  gorevliler: Gorevli[]; oturumlar: RuhGecidiOturumu[]; durum_gecmisi: DurumGecmisi[]
}


export interface KabileliAday {
  kullanici_id: UUID; persona_adi: string | null; atanabilir: boolean
}
export interface KontenjanOzeti {
  bulusma_id: UUID
  kapasite: number | null
  doluluk: number
  kontenjan_dolu: boolean
  kendi_kabileli: boolean
}
export type Kisi = { persona_id:string|null; persona_adi:string|null; kimlik_portresi_url:string|null; kullanici_id?:string }
export type Aday = Kisi & { kullanici_id:string; rol:string; is_admin:boolean }
export type Ekip = { sorumlu:Kisi|null; gorevliler:Kisi[] }
export type Kisiler = Ekip & {
  katilimcilari_gorebilir:boolean
  katilimcilar:Kisi[]
  yonetim_gorevlileri?:Kisi[]
  yonetim_basvurulari?:(Kisi & {basvuru_id:string})[]
}
export type KararKaydi = {
  id:string; bulusma_id:string; basvuru_id:string; islem_yapan_id:string; islem_at:string
  onceki_durum:BasvuruDurumu; yeni_durum:BasvuruDurumu
  onceki_basvuru_at?: Tarih|null
  yeni_basvuru_at?: Tarih|null
  onceki_degerlendiren_id?: UUID|null
  onceki_degerlendirme_at?: Tarih|null
  onceki_persona_id?: UUID|null
  onceki_ret_gerekcesi:string|null; ret_gerekcesi:string|null; onceki_otomatik_kabul:boolean
  onceki_revizyon:number; yeni_revizyon:number
}
