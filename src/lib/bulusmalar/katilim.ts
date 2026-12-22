import { useEffect, useState } from 'react'
import { BASVURU_ETIKETLERI, uygunlukMesaji } from './constants'
import type { BasvuruDurumu, BulusmaKesif, KontenjanOzeti } from './types'

const kabileDurumu: Record<BasvuruDurumu,string> = {
  beklemede: 'Katılımın beklemede',
  kabul_edildi: 'Katılımın onaylandı',
  yedek: 'Yedek listedesin',
  reddedildi: 'Katılımın reddedildi',
  geri_cekildi: 'Katılımdan vazgeçtin',
}

const kabileMesaji: Record<string,string> = {
  basvuru_kapali: 'Katılım kapalı.',
  basvuru_baslamadi: 'Katılım henüz başlamadı.',
  mevcut_basvuru: 'Bu buluşmada zaten bir katılım kaydın var.',
  geri_cekme_kapali: 'Katılımdan vazgeçme süresi sona erdi.',
  geri_cekme_uygun_degil: 'Bu katılımdan vazgeçemezsin.',
  basvuru_bulunamadi: 'Katılım kaydı bulunamadı.',
}

export function katilimMesaji(kod:string, kabileli:boolean, varsayilan=uygunlukMesaji(kod)) {
  return kabileli ? kabileMesaji[kod] ?? varsayilan : varsayilan
}

export function durumMetni(durum:BasvuruDurumu|null, kabileli:boolean) {
  if (!durum) return kabileli ? 'Henüz katılmadın' : 'Başvuru yok'
  return kabileli ? kabileDurumu[durum] : BASVURU_ETIKETLERI[durum]
}

export const doluUyarisi = 'Kontenjan doludur, yedek listesine katılabilirsiniz.'

export function katilimSecimi(b:BulusmaKesif, o:KontenjanOzeti|undefined|null, an:number) {
  const tekrar = b.kendi_basvuru_durumu === 'geri_cekildi'
  const acik = b.durum === 'yayinlandi' && Date.parse(b.baslangic_at) > an &&
    (!b.basvuru_bitis_at || Date.parse(b.basvuru_bitis_at) > an)
  const kod = !acik ? 'basvuru_kapali'
    : b.basvuru_baslangic_at && Date.parse(b.basvuru_baslangic_at) > an
      ? 'basvuru_baslamadi' : b.basvuru_uygunluk_durumu
  const aday = b.kendi_basvuru_durumu === null || tekrar
  const uygun = aday && kod === 'uygun' && o && (!tekrar || b.kendi_katilim_durumu === 'bekleniyor')
  const yedek = !!o && !o.kendi_kabileli && o.kontenjan_dolu
  const etiket = !uygun ? null : o.kendi_kabileli ? (tekrar ? 'TEKRAR KATIL' : 'KATIL')
    : yedek ? 'YEDEK ADAY' : tekrar ? 'TEKRAR BAŞVUR' : 'BAŞVUR'
  return { aday, kod, yedek, etiket }
}

// Açık kalan sayfada yalnızca yaklaşan zaman sınırında görünümü güncelle.
export function useKatilimAni(kayitlar: BulusmaKesif[]) {
  const [an,setAn] = useState(()=>Date.now())
  const sinir = kayitlar.reduce((min,b)=>Math.min(min,...[b.baslangic_at,b.basvuru_bitis_at,b.basvuru_baslangic_at]
    .map(t=>t ? Date.parse(t) : Infinity).filter(t=>t>an)),Infinity)
  useEffect(()=>{
    if (!Number.isFinite(sinir)) return
    const timer = setTimeout(()=>setAn(Date.now()),Math.min(2147483647, Math.max(0,sinir-Date.now())))
    return ()=>clearTimeout(timer)
  },[sinir,an])
  return an
}
