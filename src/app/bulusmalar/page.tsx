'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BulusmaGorsel } from '@/components/bulusmalar/BulusmaGorsel'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { bulusmaApi } from '@/lib/bulusmalar/api'
import { TUR_SIRASI, TUR_ETIKETLERI, DURUM_ETIKETLERI, ORTAM_ETIKETLERI, BASVURU_ETIKETLERI, tarihGoster, uygunlukMesaji } from '@/lib/bulusmalar/constants'
import type { BulusmaKesif, BulusmaTuru, KontenjanOzeti } from '@/lib/bulusmalar/types'
import { PortalHeader } from '@/components/portal/PortalNavigation'
import { portalFontClass } from '@/components/portal/portalFonts'
import { TheiaButton, TheiaEmptyState, TheiaStatusBadge } from '@/components/ui/TheiaControls'
import '@/styles/theme.css'
import '@/styles/portal-v2.css'
import '@/styles/bulusmalar.css'

type Filtre = 'yaklasan' | 'gerceklesiyor' | 'gecmis' | 'basvurularim'
const filtreler: readonly [Filtre, string][] = [['yaklasan','Yaklaşan'], ['gerceklesiyor','Gerçekleşen'], ['gecmis','Geçmiş'], ['basvurularim','Başvurularım']]
const simgeler = ['◇', '◎', '☾', '☀', '✧', '◈', '✦']

export default function BulusmalarPage() {
  const router = useRouter()
  const [kayitlar, setKayitlar] = useState<BulusmaKesif[]>([])
  const [kontenjanlar, setKontenjanlar] = useState<Record<string, KontenjanOzeti>>({})
  const [filtre, setFiltre] = useState<Filtre>('yaklasan')
  const [tur, setTur] = useState<BulusmaTuru | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState('')
  const [kimlik, setKimlik] = useState<string | null>(null)
  const [yetki, setYetki] = useState({ admin: false, kabileli: false })
  const [yenile, setYenile] = useState(0)
  const [okunmamis, setOkunmamis] = useState(0)
  useEffect(() => {
    const client = createClient()
    let aktif = true
    let sira = 0
    async function yukle() {
      const istek = ++sira
      const gecerli = () => aktif && istek === sira
      if (!aktif) return
      setYukleniyor(true); setHata(''); setKayitlar([]); setKontenjanlar({}); setKimlik(null); setYetki({admin:false,kabileli:false}); setOkunmamis(0)
      try {
        const { data: { session }, error: oturumHatasi } = await client.auth.getSession()
        if (oturumHatasi) throw oturumHatasi
        const user = session ? (await client.auth.getUser()).data.user : null
        if (session && !user) throw new Error('Oturum doğrulanamadı.')
        if (!gecerli()) return
        setKimlik(user?.id ?? null)
        const api = bulusmaApi(client)
        const [liste, ozetler] = await Promise.all([
           api.listele(),
           api.kontenjanOzeti(),
        ])

        if (!gecerli()) return

         setKayitlar(liste)
         setKontenjanlar(
           Object.fromEntries(
           ozetler.map(k => [k.bulusma_id, k])
            )
          )
        if (user) {
          const [profil, mesaj] = await Promise.all([
            client.from('profiles').select('rol,is_admin').eq('id',user.id).maybeSingle(),
            client.from('private_mesajlar').select('*',{count:'exact',head:true}).eq('alici_id',user.id).eq('okundu',false)
          ])
          if (!gecerli()) return
          setYetki({admin: profil.data?.is_admin === true, kabileli: profil.data?.rol === 'kabileli'})
          setOkunmamis(mesaj.count ?? 0)
        }
      } catch {
        if (gecerli()) { setKayitlar([]); setKontenjanlar({}); setHata('Buluşmalar yüklenemedi. Bağlantını kontrol edip yeniden dene.') }
      } finally { if (gecerli()) setYukleniyor(false) }
    }
    const { data: { subscription } } = client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        ++sira
        setKayitlar([]); setKontenjanlar({}); setKimlik(null); setYetki({admin:false,kabileli:false}); setOkunmamis(0); setYukleniyor(true)
        setYenile(v => v + 1)
      }
    })
    void yukle()
    return () => { aktif = false; subscription.unsubscribe() }
  }, [yenile])
  async function cikis() {
    const { error } = await createClient().auth.signOut()
    if (error) { setHata('Çıkış yapılamadı. Yeniden dene.'); return }
    router.replace('/')
    router.refresh()
  }
  const gorunen = kayitlar.filter(b => (!tur || b.tur === tur) && (filtre === 'basvurularim' ? !!b.kendi_basvuru_durumu : filtre === 'yaklasan' ? b.durum === 'yayinlandi' : filtre === 'gerceklesiyor' ? b.durum === 'gerceklesiyor' : b.durum === 'tamamlandi' || b.durum === 'iptal'))
  return <div data-theia-theme="portal" className={`theia-portal theia-portal-v2 theia-bulusmalar ${portalFontClass}`}>
    <PortalHeader visitor={!kimlik} unread={okunmamis} onLogout={cikis} activePortal={false} activeBulusmalar account={!kimlik && <Link className="theia-header-link" href="/giris">Giriş</Link>} />
    <main className="bulusma-icerik">
      <header className="bulusma-baslik"><p>THEIA’NIN YAŞAYAN DÜNYASI</p><h1>Buluşmalar</h1><div>Dünyalar arasındaki yollar, bir araya geldiğimizde anlam kazanır.</div></header>
      <div className="bulusma-duzen">
        <aside className="bulusma-turler" aria-label="Buluşma türleri">
          <h2>Buluşma türleri</h2>
          <TheiaButton aria-pressed={tur === null} onClick={() => setTur(null)}>Tüm türler</TheiaButton>
          <div className="bulusma-tur-grid">{TUR_SIRASI.map((t,i) => <button key={t} type="button" aria-pressed={tur === t} onClick={() => setTur(tur === t ? null : t)}><span aria-hidden="true">{simgeler[i]}</span>{TUR_ETIKETLERI[t]}</button>)}</div>
          {(yetki.admin || yetki.kabileli) && <Link className="theia-header-link" href="/bulusmalar/yonetim">Sorumlu yönetimi</Link>}
          {yetki.admin && <Link className="theia-header-link" href="/admin/bulusmalar">Buluşma yönetimi</Link>}
        </aside>
        <section className="bulusma-liste" aria-label="Buluşmalar" aria-busy={yukleniyor}>
          <div className="bulusma-filtre" aria-label="Durum filtreleri">{filtreler.map(([f,etiket]) => <TheiaButton key={f} aria-pressed={filtre === f} onClick={() => setFiltre(f)}>{etiket}</TheiaButton>)}</div>
          {yukleniyor ? <p role="status">Buluşmalar yükleniyor…</p> : hata ? <div role="alert"><p>{hata}</p><TheiaButton onClick={() => setYenile(v => v+1)}>Yeniden yükle</TheiaButton></div> : filtre === 'basvurularim' && !kimlik ? <TheiaEmptyState>Başvurularını görmek için giriş yap.</TheiaEmptyState> : !gorunen.length ? <TheiaEmptyState>Bu seçime uygun buluşma bulunmuyor.</TheiaEmptyState> : <div className="bulusma-kartlar">{gorunen.map(b => <article className="bulusma-kart" key={b.id}>
            <BulusmaGorsel url={b.gorsel_url} tur="kart" />
            <div className="bulusma-kart-icerik"><div className="bulusma-kart-ust"><span>{TUR_ETIKETLERI[b.tur]}</span><TheiaStatusBadge>{DURUM_ETIKETLERI[b.durum]}</TheiaStatusBadge></div>
            <h2>{b.baslik}</h2><p>{b.aciklama}</p><time dateTime={b.baslangic_at}>{tarihGoster(b.baslangic_at)}</time><div>{ORTAM_ETIKETLERI[b.ortam]}{b.mekan_aciklamasi ? ` · ${b.mekan_aciklamasi}` : ''}</div>

{kontenjanlar[b.id] ? (
  <p>
    Kontenjan: {kontenjanlar[b.id].doluluk} / {kontenjanlar[b.id].kapasite ?? 'Sınırsız'}
  </p>
) : (
  <p>Kontenjan bilgisi doğrulanamadı.</p>
)}

{b.kendi_basvuru_durumu ? (
  <p>Başvurun: {BASVURU_ETIKETLERI[b.kendi_basvuru_durumu]}</p>
) : b.durum === 'yayinlandi' && (
  <p>
    {b.basvuru_uygunluk_durumu === 'uygun' && kontenjanlar[b.id]
      ? kontenjanlar[b.id].kendi_kabileli
        ? 'Doğrudan katılabilirsin.'
        : kontenjanlar[b.id].kontenjan_dolu
          ? 'Kontenjan doludur, yedek listesine katılabilirsiniz.'
          : 'Başvuruya açık.'
      : uygunlukMesaji(b.basvuru_uygunluk_durumu)}
  </p>
)}

<Link className="theia-header-link" href={`/bulusmalar/${b.id}`}>Buluşmayı incele</Link>

          </div></article>)}</div>}
        </section>
      </div>
    </main>
  </div>
}
