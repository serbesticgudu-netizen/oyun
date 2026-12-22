import { createClient } from '@/lib/supabase'
import { MESAJLAR } from './constants'
import type { Aday, Kisiler, Ekip, KararKaydi, UUID, Bulusma, BulusmaKesif, BulusmaDuzenleme, BulusmaTuru, Ortam, Tarih, Basvuru, BasvuruOzeti, Gorevli, RuhGecidiOturumu, SorumluDetay, KabileliAday, BasvuruDurumu, KatilimDurumu, KontenjanOzeti } from './types'

type Client = ReturnType<typeof createClient>
export class BulusmaApiHatasi extends Error {
  constructor(public readonly kod: string, public readonly sunucuMesaji: string, public readonly sonucBelirsiz: boolean) {
    super(sonucBelirsiz ? 'İşlemin sonucu doğrulanamadı. Tekrar denemeden önce güncel bilgileri yükle.' : MESAJLAR[sunucuMesaji] ?? (kod === '42501' ? 'Bu işlem için yetkin yok.' : kod === 'P0002' ? 'Kayıt bulunamadı.' : kod === '22023' || kod === '23514' ? 'Bilgileri ve işlem koşullarını kontrol et.' : 'İşlem gerçekleştirilemedi.'))
    this.name = 'BulusmaApiHatasi'
  }
  get revizyonCakismasi() { return this.sunucuMesaji === 'revizyon_cakismasi' || this.sunucuMesaji === 'Bulusma baska bir islemde degistirildi' }
}
// Her çağrı mevcut oturumla çalışır; otomatik yazma tekrarı yapılmaz.
export function bulusmaApi(client: Client = createClient()) {
  async function rpc<T>(ad: string, args: Record<string, unknown> = {}, yazma = false, nullable = false): Promise<T> {
    try {
      const { data, error, status } = await client.rpc(ad, args)
      if (error) throw new BulusmaApiHatasi(error.code, error.message, yazma && (status < 400 || status >= 500))
      if ((!nullable && data === null) || data === undefined) throw new BulusmaApiHatasi('EMPTY_RESPONSE', '', yazma)
      return data as T
    } catch (error) {
      if (error instanceof BulusmaApiHatasi) throw error
      throw new BulusmaApiHatasi('NETWORK', '', yazma)
    }
  }
  return {
    kisiler: (hedef:UUID) => rpc<Kisiler|null>('bulusma_kisiler',{hedef},false,true),
    ret: (hedef:UUID) => rpc<string|null>('bulusma_kendi_ret_gerekcesi',{hedef},false,true),
    gecmis: (hedef:UUID) => rpc<KararKaydi[]>('bulusma_basvuru_karar_gecmisi_oku',{hedef}),
    ekipler: () => rpc<(Ekip & {bulusma_id:string})[]>('bulusma_yonetim_kisi_ozetleri'),
    adaylar: () => rpc<Aday[]>('bulusma_sorumlu_adaylari'),
    listele: () => rpc<BulusmaKesif[]>('bulusma_listele'),
    detay: async (hedef: UUID) => (await rpc<BulusmaKesif[]>('bulusma_detay_gecitli', { hedef }))[0] ?? null,
    basvur: (hedef: UUID) => rpc<UUID>('bulusma_basvur', { hedef }, true),
    yedekBasvur: (hedef: UUID) =>
    rpc<UUID>('bulusma_yedek_basvur', { hedef }, true),
    kontenjanOzeti: () =>
    rpc<KontenjanOzeti[]>('bulusma_kontenjan_ozeti'),
    geriCek: (hedef: UUID) => rpc<boolean>('bulusma_basvuru_geri_cek', { hedef }, true),
    yonetimListele: () => rpc<Bulusma[]>('bulusma_yonetim_listele'),
    olustur: (yeni_baslik: string, yeni_tur: BulusmaTuru, yeni_ortam: Ortam, yeni_baslangic_at: Tarih) => rpc<UUID>('bulusma_olustur', { yeni_baslik, yeni_tur, yeni_ortam, yeni_baslangic_at }, true),
    guncelle: (hedef: UUID, beklenen: number, v: BulusmaDuzenleme) => rpc<number>('bulusma_guncelle', { hedef, beklenen, yeni_baslik: v.baslik, yeni_aciklama: v.aciklama, yeni_tur: v.tur, yeni_ortam: v.ortam, yeni_gecit_noktasi_id: v.gecit_noktasi_id, yeni_mekan_aciklamasi: v.mekan_aciklamasi, yeni_baslangic_at: v.baslangic_at, yeni_bitis_at: v.bitis_at, yeni_basvuru_baslangic_at: v.basvuru_baslangic_at, yeni_basvuru_bitis_at: v.basvuru_bitis_at, yeni_kapasite: v.kapasite, yeni_ruh_gecidi_planli: v.ruh_gecidi_planli, yeni_katilim_kosulu: v.katilim_kosulu, yeni_gizlilik_seviyesi: v.gizlilik_seviyesi, yeni_sorumlu_id: v.sorumlu_id, yeni_gorsel_url: v.gorsel_url }, true),
    gorselGuncelle: (hedef: UUID, beklenen: number, yeni_gorsel_url: string | null) => rpc<number>('bulusma_gorsel_guncelle', { hedef, beklenen, yeni_gorsel_url }, true),
    yayinla: (hedef: UUID, beklenen: number) => rpc<number>('bulusma_yayinla', { hedef, beklenen }, true),
    basvurulariListele: (hedef: UUID) => rpc<Basvuru[]>('bulusma_basvurulari_listele', { hedef }),
    basvuruOzeti: async (hedef: UUID) => (await rpc<BasvuruOzeti[]>('bulusma_basvuru_ozeti', { hedef }))[0] ?? null,
    degerlendir: (hedef: UUID, basvuru: UUID, beklenen: number, yeni_durum: Extract<BasvuruDurumu, 'kabul_edildi' | 'yedek' | 'reddedildi' | 'beklemede'>, gerekce:string|null) => rpc<number>('bulusma_basvuru_degerlendir', { hedef, basvuru, beklenen, yeni_durum, gerekce }, true),
    kapasiteGuncelle: (hedef: UUID, beklenen: number, yeni_kapasite: number | null) => rpc<number>('bulusma_kapasite_guncelle', { hedef, beklenen, yeni_kapasite }, true),
    kabileliAdaylari: (hedef: UUID) => rpc<KabileliAday[]>('bulusma_kabileli_adaylari', { hedef }),
    gorevlileriListele: (hedef: UUID) => rpc<Gorevli[]>('bulusma_kabilelileri_listele', { hedef }),
    gorevlendir: (hedef: UUID, kisi: UUID, beklenen: number, yeni_gorev: string | null) => rpc<number>('bulusma_kabileli_gorevlendir', { hedef, kisi, beklenen, yeni_gorev }, true),
    gorevdenAl: (hedef: UUID, kisi: UUID, beklenen: number) => rpc<boolean>('bulusma_kabileli_gorevden_al', { hedef, kisi, beklenen }, true),
    hazirlikOnayla: (hedef: UUID, kisi: UUID, beklenen: number, hazir: boolean) => rpc<number>('bulusma_kabileli_hazirlik_onayla', { hedef, kisi, beklenen, hazir }, true),
    gecitAc: (hedef: UUID, beklenen: number, kabileliler: UUID[]) => rpc<UUID>('ruh_gecidi_ac', { hedef, beklenen, kabileliler }, true),
    gecitKapat: (hedef: UUID, oturum: UUID) => rpc<boolean>('ruh_gecidi_kapat', { hedef, oturum }, true),
    oturumlariListele: (hedef: UUID) => rpc<RuhGecidiOturumu[]>('ruh_gecidi_oturumlari_listele', { hedef }),
    katilimOnayla: (hedef: UUID, basvuru: UUID, beklenen: number, yeni_durum: Exclude<KatilimDurumu, 'bekleniyor'>) => rpc<number>('bulusma_katilim_onayla', { hedef, basvuru, beklenen, yeni_durum }, true),
    ilkGecisDogrula: (hedef: UUID, basvuru: UUID, oturum: UUID, beklenen: number) => rpc<number>('ilk_gecis_dogrula', { hedef, basvuru, oturum, beklenen }, true),
    ilkGecisIptalEt: (hedef: UUID, basvuru: UUID, beklenen: number, gerekce: string) => rpc<number>('ilk_gecis_iptal_et', { hedef, basvuru, beklenen, gerekce }, true),
    baslat: (hedef: UUID, beklenen: number) => rpc<number>('bulusma_baslat', { hedef, beklenen }, true),
    tamamla: (hedef: UUID, beklenen: number) => rpc<number>('bulusma_tamamla', { hedef, beklenen }, true),
    iptalEt: (hedef: UUID, beklenen: number, gerekce: string) => rpc<number>('bulusma_iptal_et', { hedef, beklenen, gerekce }, true),
    sorumluListele: () => rpc<Bulusma[]>('bulusma_sorumlu_listele'),
    sorumluDetay: (hedef: UUID) => rpc<SorumluDetay>('bulusma_sorumlu_detay', { hedef }),
  }
}
