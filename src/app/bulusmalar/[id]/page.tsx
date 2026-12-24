"use client"
import { oturumIzle } from '@/lib/bulusmalar/oturum'

import { useEffect, useState, useRef } from 'react'
import { durumMetni, katilimMesaji, katilimSecimi, useKatilimAni, doluUyarisi } from '@/lib/bulusmalar/katilim'
import Link from 'next/link'
import { BulusmaGorsel } from '@/components/bulusmalar/BulusmaGorsel'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { bulusmaApi, BulusmaApiHatasi } from '@/lib/bulusmalar/api'
import { TUR_ETIKETLERI, DURUM_ETIKETLERI, ORTAM_ETIKETLERI, KOSUL_ETIKETLERI, KATILIM_ETIKETLERI, tarihGoster } from '@/lib/bulusmalar/constants'
import type { BulusmaKesif, KontenjanOzeti } from '@/lib/bulusmalar/types'
import { PortalHeader } from '@/components/portal/PortalNavigation'
import { portalFontClass } from '@/components/portal/portalFonts'
import { TheiaButton, TheiaStatusBadge } from '@/components/ui/TheiaControls'
import { TheiaModal } from '@/components/ui/TheiaModal'
import '@/styles/theme.css'
import '@/styles/portal-v2.css'
import '@/styles/bulusmalar.css'
import '@/styles/bulusma-detay.css'

import { Kimlik, Takim } from '@/components/bulusmalar/Kisiler'
import type { Kisiler } from '@/lib/bulusmalar/types'
import { GIZLILIK_ETIKETLERI } from '@/lib/bulusmalar/constants'
type Sonuc = {
  kisiler?:Kisiler|null
  ret?:string|null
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
        const [kisiler,ret] = await Promise.all([
          kayit ? api.kisiler(id) : null,
          user && kayit?.kendi_basvuru_durumu==='reddedildi' ? api.ret(id) : null
        ])
        if (gecerli()) setSonuc({ kisiler, ret, id, kayit, kontenjan, kimlik: user?.id ?? null, yonetebilir, okunmamis, hata: '' })
      } catch {
        if (gecerli()) setSonuc({ id, kayit: null, kontenjan: null, kimlik: null, yonetebilir: false, okunmamis: 0, hata: 'Buluşma yüklenemedi. Yeniden dene.' })
      }
    }
    const { data: { subscription } } = oturumIzle(client, () => {
        ++sira
        ++nesilSayaci.deger
        setOnay(null)
        setBildirim(null)
        setSonuc(null)
        setYenile(v => v + 1)
    })
    void yukle()
    return () => { aktif = false; ++nesilSayaci.deger; subscription.unsubscribe() }
  }, [id, yenile])
  const guncel = sonuc?.id === id ? sonuc : null
  const b = guncel?.kayit
  function tekrar() { setSonuc(null); setYenile(v => v + 1) }
  const kontenjan = guncel?.kontenjan
  const anlik = useKatilimAni(b ? [b] : [])
  const kabileli = kontenjan?.kendi_kabileli === true
  const secim = b && katilimSecimi(b,kontenjan,anlik)
  const basvurabilir = !!guncel?.kimlik && !!secim?.etiket
  const yedekAday = secim?.yedek
  const geriEtiketi = kabileli ? 'Katılımdan vazgeç' : 'Başvuruyu geri çek'
  const cekebilir = !!guncel?.kimlik && !!b && b.durum === 'yayinlandi' && Date.parse(b.baslangic_at) > anlik && b.kendi_katilim_durumu === 'bekleniyor' && ['beklemede', 'kabul_edildi', 'yedek'].includes(b.kendi_basvuru_durumu ?? '')
  async function basvuruIslemi(geri: boolean) {
    if (kilit.current || !guncel?.kimlik || !b || (geri ? !cekebilir || onay !== guncel : !basvurabilir)) return
    if (geri ? Date.parse(b.baslangic_at) <= Date.now() : !katilimSecimi(b,kontenjan,Date.now()).etiket) { setOnay(null); tekrar(); return }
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
            ? (kabileli ? durumMetni('geri_cekildi',true) : 'Başvurun geri çekildi.')
            : kabileli
              ? durumMetni('kabul_edildi',true)
              : yedekAday
                ? 'Yedek aday listesine eklendin.'
                : 'Başvurun alındı.',
          hata: false,
        })
      }
    } catch (error) {
      if (an === nesil.current.deger) setBildirim({ id: hedef, kimlik, mesaj: error instanceof BulusmaApiHatasi ? katilimMesaji(error.sunucuMesaji,kabileli,error.message) : 'İşlem doğrulanamadı. Güncel bilgileri kontrol et.', hata: true })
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
        {guncel.kisiler && <Takim veri={guncel.kisiler} anonim={!guncel.kimlik}/>}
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
            <dt>Görünürlük</dt><dd>{GIZLILIK_ETIKETLERI[b.gizlilik_seviyesi]}</dd>
            <dt>Katılım koşulu</dt><dd>{KOSUL_ETIKETLERI[b.katilim_kosulu]}</dd>
          </dl><small>Tarihler İstanbul saat dilimindedir.</small></section>
          <section className="bulusma-liste"><h2>{kabileli ? 'Katılım' : 'Başvuru ve katılım'}</h2><dl>
            <dt>{kabileli ? 'Katılım' : 'Başvuru'} başlangıcı</dt><dd>{tarihGoster(b.basvuru_baslangic_at)}</dd>
            <dt>{kabileli ? 'Katılım' : 'Başvuru'} bitişi</dt><dd>{tarihGoster(b.basvuru_bitis_at)}</dd>
            <dt>{kabileli ? 'Katılım durumun' : 'Başvurun'}</dt><dd>{durumMetni(b.kendi_basvuru_durumu,kabileli)}</dd>
            <dt>{kabileli ? 'Fiziksel katılım sonucu' : 'Katılımın'}</dt><dd>{b.kendi_katilim_durumu ? KATILIM_ETIKETLERI[b.kendi_katilim_durumu] : 'Kayıt yok'}</dd>
            {!kabileli && secim?.aday && <><dt>Yeni başvuru uygunluğu</dt><dd>{katilimMesaji(secim.kod,kabileli)}</dd></>}
            {b.kendi_basvuru_durumu==='reddedildi' && <><dt>Ret gerekçesi</dt><dd>{guncel.ret || 'Ret gerekçesi belirtilmemiş.'}</dd></>}
          </dl>{kabileli && secim?.aday && secim.kod!=="uygun" && <p>{katilimMesaji(secim.kod,kabileli)}</p>}{!guncel.kimlik && <Link className="theia-header-link" href="/giris">Giriş yap</Link>}
          {bildirim?.id === b.id && bildirim.kimlik === guncel.kimlik && <p role={bildirim.hata ? 'alert' : 'status'}>{bildirim.mesaj}</p>}
          {b.ortam==='dijital' && b.kendi_katilim_durumu==='katildi' && guncel.kimlik && <TheiaButton onClick={async()=>{
            const isteniyor=confirm('Çevrim içi deneyim Hafızana eklensin mi? İptal seçeneği mevcut tercihi kapatır.')
            const {error}=await createClient().rpc('e4_bulusma_hafiza_tercih',{hedef:b.id,isteniyor})
            alert(error?.message ?? 'Hafıza tercihi kaydedildi.')
          }}>Hafıza tercihi</TheiaButton>}
          {basvurabilir && yedekAday && (
  <p role="status">
    {doluUyarisi}
  </p>
)}

{basvurabilir && (
  <TheiaButton
    variant="primary"
    disabled={islem}
    onClick={() => void basvuruIslemi(false)}
  >
    {secim?.etiket}
  </TheiaButton>
)}
          {cekebilir && <TheiaButton disabled={islem} onClick={() => setOnay(guncel)}>{geriEtiketi}</TheiaButton>}
          {islem && <p role="status">İşlem sürüyor…</p>}
          {onay === guncel && <TheiaModal title={geriEtiketi} onClose={() => setOnay(null)}><p>{kabileli ? 'Katılımdan vazgeçmek istiyor musun? Koşullar uygunsa tekrar katılabilirsin.' : 'Başvurunu geri çekmek istiyor musun? Koşullar uygunsa tekrar başvurabilirsin.'}</p><TheiaButton onClick={() => setOnay(null)}>{kabileli ? 'İptal' : 'Vazgeç'}</TheiaButton><TheiaButton variant="primary" disabled={islem} onClick={() => void basvuruIslemi(true)}>{kabileli ? geriEtiketi : 'Geri çekmeyi onayla'}</TheiaButton></TheiaModal>}
          <TheiaButton disabled={islem} onClick={tekrar}>Bilgileri yenile</TheiaButton>
          {guncel.yonetebilir && <Link className="theia-header-link" href={`/bulusmalar/yonetim/${b.id}`}>Buluşmayı yönet</Link>}</section>
        </div>
        {guncel.kisiler?.katilimcilari_gorebilir && <section className="bulusma-liste">
          <h2>Kabul edilen katılımcılar</h2>
          <div className="flex gap-3 flex-wrap">{guncel.kisiler.katilimcilar.length ? guncel.kisiler.katilimcilar.map((k,i)=><Kimlik kisi={k} key={i} boy={32}/>) : 'Henüz katılımcı yok.'}</div>
        </section>}
      </>}
    </main>
  </div>
}
