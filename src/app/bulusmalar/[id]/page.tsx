"use client"

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { BulusmaGorsel } from '@/components/bulusmalar/BulusmaGorsel'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { bulusmaApi, BulusmaApiHatasi } from '@/lib/bulusmalar/api'
import { TUR_ETIKETLERI, DURUM_ETIKETLERI, ORTAM_ETIKETLERI, KOSUL_ETIKETLERI, BASVURU_ETIKETLERI, KATILIM_ETIKETLERI, tarihGoster, uygunlukMesaji } from '@/lib/bulusmalar/constants'
import type { BulusmaKesif, KontenjanOzeti } from '@/lib/bulusmalar/types'
import { PortalHeader } from '@/components/portal/PortalNavigation'
import { portalFontClass } from '@/components/portal/portalFonts'
import { TheiaButton, TheiaStatusBadge } from '@/components/ui/TheiaControls'
import { TheiaModal } from '@/components/ui/TheiaModal'
import '@/styles/theme.css'
import '@/styles/portal-v2.css'
import '@/styles/bulusmalar.css'
import '@/styles/bulusma-detay.css'

type Sonuc = {
  yuklemeAni: number
  id: string
  kayit: BulusmaKesif | null
  kontenjan: KontenjanOzeti | null
  kimlik: string | null
  yonetebilir: boolean
  okunmamis: number
  hata: string
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function BulusmaDetayPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [sonuc, setSonuc] = useState<Sonuc | null>(null)
  const [yenile, setYenile] = useState(0)
  const [cikisHatasi, setCikisHatasi] = useState('')
  const [islem, setIslem] = useState(false)
  const kilit = useRef(false)
  const nesil = useRef({ deger: 0 })
  const [onay, setOnay] = useState<Sonuc | null>(null)
  const [bildirim, setBildirim] = useState<{ id: string; kimlik: string; mesaj: string; hata: boolean } | null>(null)
  useEffect(() => {
    const nesilSayaci = nesil.current
    const client = createClient()
    let aktif = true
    let sira = 0
    async function yukle() {
      const istek = ++sira
      const gecerli = () => aktif && istek === sira
      try {
        const { data: { session }, error } = await client.auth.getSession()
        if (error) throw error
        const user = session ? (await client.auth.getUser()).data.user : null
        if (session && !user) throw new Error('Oturum doğrulanamadı.')
        if (!gecerli()) return
        const api = bulusmaApi(client)
        const kayit = uuid.test(id) ? await api.detay(id) : null
        const kontenjan = kayit
  ? (await api.kontenjanOzeti()).find(k => k.bulusma_id === id) ?? null
  : null
        if (!gecerli()) return
        let yonetebilir = false
        let okunmamis = 0
        if (user) {
          const [profil, mesaj] = await Promise.all([
            client.from('profiles').select('rol,is_admin').eq('id', user.id).maybeSingle(),
            client.from('private_mesajlar').select('*', { count: 'exact', head: true }).eq('alici_id', user.id).eq('okundu', false),
          ])
          okunmamis = mesaj.count ?? 0
          if (kayit && (profil.data?.is_admin === true || profil.data?.rol === 'kabileli')) {
            try { yonetebilir = (await api.sorumluListele()).some(b => b.id === id) } catch { yonetebilir = false }
          }
        }
        if (gecerli()) setSonuc({ yuklemeAni: Date.now(), id, kayit, kontenjan, kimlik: user?.id ?? null, yonetebilir, okunmamis, hata: '' })
      } catch {
        if (gecerli()) setSonuc({ yuklemeAni: Date.now(), id, kayit: null, kontenjan: null, kimlik: null, yonetebilir: false, okunmamis: 0, hata: 'Buluşma yüklenemedi. Yeniden dene.' })
      }
    }
    const { data: { subscription } } = client.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        ++sira
        ++nesilSayaci.deger
        setOnay(null)
        setBildirim(null)
        setSonuc(null)
        setYenile(v => v + 1)
      }
    })
    void yukle()
    return () => { aktif = false; ++nesilSayaci.deger; subscription.unsubscribe() }
  }, [id, yenile])
  const guncel = sonuc?.id === id ? sonuc : null
  const b = guncel?.kayit
  function tekrar() { setSonuc(null); setYenile(v => v + 1) }
  const kontenjan = guncel?.kontenjan
const kabileli = kontenjan?.kendi_kabileli === true
const yedekAday = !!kontenjan && !kabileli && kontenjan.kontenjan_dolu

const basvurabilir =
  !!guncel?.kimlik &&
  !!b &&
  !!kontenjan &&
  !b.kendi_basvuru_durumu &&
  b.basvuru_uygunluk_durumu === 'uygun'

const basvuruButonu = kabileli
  ? 'KATIL'
  : yedekAday
    ? 'YEDEK ADAY'
    : 'BAŞVUR'
  const cekebilir = !!guncel?.kimlik && !!b && b.durum === 'yayinlandi' && Date.parse(b.baslangic_at) > guncel.yuklemeAni && b.kendi_katilim_durumu === 'bekleniyor' && ['beklemede', 'kabul_edildi', 'yedek'].includes(b.kendi_basvuru_durumu ?? '')
  async function basvuruIslemi(geri: boolean) {
    if (kilit.current || !guncel?.kimlik || !b || (geri ? !cekebilir || onay !== guncel : !basvurabilir)) return
    if (geri && Date.parse(b.baslangic_at) <= Date.now()) { setOnay(null); tekrar(); return }
    const kimlik = guncel.kimlik
    const hedef = b.id
    const an = nesil.current.deger
    kilit.current = true
    setIslem(true)
    setOnay(null)
    setBildirim(null)
    try {
      const client = createClient()
      const { data, error } = await client.auth.getUser()
      if (error || data.user?.id !== kimlik || an !== nesil.current.deger) throw new Error('Oturum değişti. Bilgileri yenile.')
      const api = bulusmaApi(client)
      if (geri) {
        if (await api.geriCek(hedef) !== true) throw new BulusmaApiHatasi('EMPTY_RESPONSE', '', true)
      } else {
  const basvuruId = yedekAday
    ? await api.yedekBasvur(hedef)
    : await api.basvur(hedef)


        if (!uuid.test(basvuruId)) {
          throw new BulusmaApiHatasi('EMPTY_RESPONSE', '', true)
        }
      }
      if (an === nesil.current.deger) {
        setBildirim({
          id: hedef,
          kimlik,
          mesaj: geri
            ? 'Başvurun geri çekildi.'
            : kabileli
              ? 'Buluşmaya katılımın onaylandı.'
              : yedekAday
                ? 'Yedek aday listesine eklendin.'
                : 'Başvurun alındı.',
          hata: false,
        })
      }
    } catch (error) {
      if (an === nesil.current.deger) setBildirim({ id: hedef, kimlik, mesaj: error instanceof BulusmaApiHatasi ? error.message : 'İşlem doğrulanamadı. Güncel bilgileri kontrol et.', hata: true })
    } finally {
      kilit.current = false
      setIslem(false)
      if (an === nesil.current.deger) tekrar()
    }
  }
  async function cikis() {
    if (kilit.current) return
    setCikisHatasi('')
    const { error } = await createClient().auth.signOut()
    if (error) { setCikisHatasi('Çıkış yapılamadı. Yeniden dene.'); return }
    router.replace('/')
    router.refresh()
  }

  return <div data-theia-theme="portal" className={`theia-portal theia-portal-v2 theia-bulusmalar ${portalFontClass}`}>
    <PortalHeader visitor={!guncel?.kimlik} unread={guncel?.okunmamis ?? 0} onLogout={cikis} activePortal={false} activeBulusmalar account={guncel && !guncel.kimlik && <Link className="theia-header-link" href="/giris">Giriş</Link>} />
    <main className="bulusma-icerik bulusma-detay" aria-busy={!guncel}>
      <Link className="theia-header-link" href="/bulusmalar">← Buluşmalar</Link>
      {cikisHatasi && <p role="alert">{cikisHatasi}</p>}
      {!guncel ? <p role="status">Buluşma yükleniyor…</p> : guncel.hata ? <section role="alert"><p>{guncel.hata}</p><TheiaButton onClick={tekrar}>Yeniden yükle</TheiaButton></section> : !b ? <section className="bulusma-liste"><h1>Buluşma bulunamadı</h1><p>Bu buluşma mevcut olmayabilir veya görüntüleme yetkin olmayabilir.</p></section> : <>
        <header className="bulusma-baslik"><BulusmaGorsel url={b.gorsel_url} tur="banner" /><p>{TUR_ETIKETLERI[b.tur]}</p><h1>{b.baslik}</h1><TheiaStatusBadge>{DURUM_ETIKETLERI[b.durum]}</TheiaStatusBadge></header>
        <div className="bulusma-detay-grid">
          <section className="bulusma-liste"><h2>Buluşma hakkında</h2><p className="bulusma-aciklama">{b.aciklama || 'Açıklama belirtilmedi.'}</p><h2>Buluşma bilgileri</h2><dl>
            <dt>Başlangıç</dt><dd><time dateTime={b.baslangic_at}>{tarihGoster(b.baslangic_at)}</time></dd>
            <dt>Bitiş</dt><dd>{tarihGoster(b.bitis_at)}</dd>
            <dt>Ortam</dt><dd>{ORTAM_ETIKETLERI[b.ortam]}</dd>
            <dt>Mekân</dt><dd>{b.mekan_aciklamasi || 'Belirtilmedi'}</dd>
            <dt>Geçit Noktası</dt><dd>{b.gecit_noktasi_adi || '—'}</dd>
            <dt>Kontenjan doluluğu</dt>
<dd>
  {kontenjan
    ? `${kontenjan.doluluk} / ${kontenjan.kapasite ?? 'Sınırsız'}`
    : 'Doğrulanamadı'}
</dd>
            <dt>Ruh Geçidi</dt><dd>{b.ruh_gecidi_planli ? 'Geçit Açılacak' : 'Geçit Açılmayacak'}</dd>
            <dt>Katılım koşulu</dt><dd>{KOSUL_ETIKETLERI[b.katilim_kosulu]}</dd>
          </dl><small>Tarihler İstanbul saat dilimindedir.</small></section>
          <section className="bulusma-liste"><h2>Başvuru ve katılım</h2><dl>
            <dt>Başvuru başlangıcı</dt><dd>{tarihGoster(b.basvuru_baslangic_at)}</dd>
            <dt>Başvuru bitişi</dt><dd>{tarihGoster(b.basvuru_bitis_at)}</dd>
            <dt>Başvurun</dt><dd>{b.kendi_basvuru_durumu ? BASVURU_ETIKETLERI[b.kendi_basvuru_durumu] : 'Başvuru yok'}</dd>
            <dt>Katılımın</dt><dd>{b.kendi_katilim_durumu ? KATILIM_ETIKETLERI[b.kendi_katilim_durumu] : 'Kayıt yok'}</dd>
            <dt>Yeni başvuru uygunluğu</dt><dd>{uygunlukMesaji(b.basvuru_uygunluk_durumu)}</dd>
          </dl>{!guncel.kimlik && <Link className="theia-header-link" href="/giris">Giriş yap</Link>}
          {bildirim?.id === b.id && bildirim.kimlik === guncel.kimlik && <p role={bildirim.hata ? 'alert' : 'status'}>{bildirim.mesaj}</p>}
          {basvurabilir && yedekAday && (
  <p role="status">
    Kontenjan doludur, yedek listesine katılabilirsiniz.
  </p>
)}

{basvurabilir && (
  <TheiaButton
    variant="primary"
    disabled={islem}
    onClick={() => void basvuruIslemi(false)}
  >
    {basvuruButonu}
  </TheiaButton>
)}
          {cekebilir && <TheiaButton disabled={islem} onClick={() => setOnay(guncel)}>Başvuruyu geri çek</TheiaButton>}
          {islem && <p role="status">İşlem sürüyor…</p>}
          {onay === guncel && <TheiaModal title="Başvuruyu geri çek" onClose={() => setOnay(null)}><p>Başvurunu geri çekersen aynı buluşmaya yeniden başvuramazsın. Devam etmek istiyor musun?</p><TheiaButton onClick={() => setOnay(null)}>Vazgeç</TheiaButton><TheiaButton variant="primary" disabled={islem} onClick={() => void basvuruIslemi(true)}>Geri çekmeyi onayla</TheiaButton></TheiaModal>}
          <TheiaButton disabled={islem} onClick={tekrar}>Bilgileri yenile</TheiaButton>
          {guncel.yonetebilir && <Link className="theia-header-link" href={`/bulusmalar/yonetim/${b.id}`}>Buluşmayı yönet</Link>}</section>
        </div>
      </>}
    </main>
  </div>
}
