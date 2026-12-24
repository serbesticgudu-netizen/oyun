import { createClient } from './supabase'

export type E4Kimlik = { hesap: string; persona: string | null; onayli: boolean; kabileli: boolean; yonetici: boolean }
export type Iz = {
  id: string; grup: string; aile: 'yasanmislik' | 'donusum' | 'theia_izi'
  baslik: string; olay_at: string; kayit_at: string; kaynak_turu: string; kaynak_id: string | null
}
export const kimlikOku = () => createClient().rpc('e4_kimlik').overrideTypes<E4Kimlik, { merge: false }>()
export const hafizaOku = (persona: string) => createClient().rpc('e4_hafiza', { hedef_persona: persona }).overrideTypes<Iz[], { merge: false }>()

const bucket = 'e4-private'
export async function ozelGorselYukle(iz: string, dosya: File) {
  if (!dosya.size || dosya.size > 10 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(dosya.type))
    throw new Error('En fazla 10 MB JPEG, PNG veya WebP yükleyin.')
  const client = createClient()
  const { data: yol, error } = await client.rpc('e4_medya_ayir', { hedef: iz, tip: dosya.type })
  if (error || !yol) throw new Error('Yükleme yetkisi doğrulanamadı.')
  const sonuc = await client.storage.from(bucket).upload(yol, dosya, { upsert: false, cacheControl: '0', contentType: dosya.type })
  if (sonuc.error) throw sonuc.error
  return sonuc.data.path
}

// Paylaşılabilir adres üretmeden her indirmede oturumun güncel erişimi sınanır.
export const ozelGorselOku = (yol: string) => createClient().storage.from(bucket).download(yol)
export const ozelGorseller = (iz: string) => createClient().rpc('e4_medya_liste', { hedef: iz })
