'use client'

import Image from 'next/image'
import '@/styles/theme.css'
import { TheiaIcon, TheiaPanel } from '@/components/ui/TheiaPanel'
import { PortalHeader, PortalPersonalNavigation } from '@/components/portal/PortalNavigation'
import PortalStoryTabs, { portalStoryLabels, type PortalPanel } from '@/components/portal/PortalStoryTabs'

import { ayFaziniHesapla, AyFazi } from '@/lib/ay'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import Link from 'next/link'
import { personaDurumEtiketleri, type PersonaDurumu } from '@/lib/persona'
import { kullaniciIdDeseni, portalProfilAdresi } from '@/lib/portal-profil'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import dynamic from 'next/dynamic'

// 3D Büst Bileşeni (SSR Engelleyici) — bu sefer eksiksiz eklendi
const CharacterBust = dynamic(() => import('@/components/CharacterBust'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-black/40">
      <span className="text-fuchsia-400/30 text-xs tracking-widest uppercase animate-pulse">3D Büst Yükleniyor...</span>
    </div>
  )
})

type Profil = { rol?: string; is_admin?: boolean; yildiz_tozu: number }
type Karakter = {
  id: string; kullanici_id: string; karakter_adi: string; tur: string; koken: string
  koken_hikayesi: string; gucler: string; zayifliklar: string
  motivasyon: string; durum: string; gorsel_url: string
}

type Bag = {
  id: string
  bag_tipi: 'muttefik' | 'es' | 'ikiz_ruh' | 'koruyucu' | 'dusman'
  diger_karakter_adi: string
  diger_gorsel_url: string | null
  profil_adresi: string
}

type EnvanterItem = {
  id: string
  isim: string
  tip: 'maske' | 'dekor' | 'aksesuar' | 'run'
  aciklama: string
  gorsel_url?: string | null
  is3D: boolean
  model_url?: string | null
}
type EnvanterSatiri = {
  id: string
  takili_mi: boolean | null
  magaza_urunleri: {
    isim: string
    esya_tipi: EnvanterItem['tip']
    aciklama: string
    gorsel_url: string | null
    model_url: string | null
  } | null
}


const bagUnvanlari: Record<string, string> = {
  muttefik: "Müttefik",
  es: "Eş",
  ikiz_ruh: "İkiz Ruh",
  koruyucu: "Koruyucu",
  dusman: "Düşman"
}

const MarkdownComponents = {
  a: ({ ...props }) => <a target="_blank" rel="noopener noreferrer" {...props} />,
}

const EquipmentPreview = dynamic(() => import('@/components/portal/PortalEquipmentPreview'), { ssr: false })

const profilKarakterAlanlari = 'id, kullanici_id, karakter_adi, tur, koken, koken_hikayesi, gucler, zayifliklar, motivasyon, durum, gorsel_url'

export default function Portal({ profilAdi, profilId }: { profilAdi?: string; profilId?: string }) {
  const ziyaret = profilAdi !== undefined
  const [profil, setProfil] = useState<Profil | null>(null)
  const [karakter, setKarakter] = useState<Karakter | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [ayFazi, setAyFazi] = useState<AyFazi | null>(null)
  const [aktifPanel, setAktifPanel] = useState<PortalPanel>('hikaye')
  const [isEditing, setIsEditing] = useState(false)
  const [editedKarakter, setEditedKarakter] = useState<Partial<Karakter> | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [okunmamis, setOkunmamis] = useState(0)

  const [showBust, setShowBust] = useState(false)

  const [muhurler, setMuhurler] = useState<Bag[]>([])
  const [takiliMaske, setTakiliMaske] = useState<EnvanterItem | null>(null)
  const [takiliAksesuar, setTakiliAksesuar] = useState<EnvanterItem | null>(null)
  const [seciliEsya, setSeciliEsya] = useState<EnvanterItem | null>(null)

  const supabase = createClient()

  useEffect(() => {
    async function yukle() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/giris'; return }

      let hedefId: string
      if (profilAdi !== undefined) {
        if (profilId && !kullaniciIdDeseni.test(profilId)) {
          setYukleniyor(false)
          return
        }
        function karakterAra(ad: string) {
          const sorgu = supabase.from('karakterler').select(profilKarakterAlanlari).eq('karakter_adi', ad)
          if (profilId) sorgu.eq('kullanici_id', profilId)
          return sorgu.limit(2)
        }

        let { data: eslesenler, error } = await karakterAra(profilAdi)
        if (!error && !eslesenler?.length && profilAdi.includes('%')) {
          // Client navigation can supply an encoded segment, while a direct visit can supply a decoded one.
          let cozulmusAd = profilAdi
          try { cozulmusAd = decodeURIComponent(profilAdi) } catch { /* The name contains a literal percent sign. */ }
          if (cozulmusAd !== profilAdi) {
            const sonuc = await karakterAra(cozulmusAd)
            eslesenler = sonuc.data
            error = sonuc.error
          }
        }
        let hedef = eslesenler?.length === 1 ? eslesenler[0] : null

        if (!error && !hedef && !eslesenler?.length && !profilId && kullaniciIdDeseni.test(profilAdi)) {
          const { data } = await supabase.from('karakterler').select(profilKarakterAlanlari)
            .eq('kullanici_id', profilAdi).maybeSingle()
          hedef = data
        }
        if (!hedef) { setYukleniyor(false); return }
        hedefId = hedef.kullanici_id
        setKarakter(hedef)
      } else {
        hedefId = user.id

        const { data: p } = await supabase.from('profiles').select('rol, is_admin, yildiz_tozu').eq('id', hedefId).single()
        if (!p) { setYukleniyor(false); return }
        if (p.rol === 'aday') { window.location.href = '/karakter'; return }
        setProfil(p)

        const { data: k } = await supabase.from('karakterler').select(profilKarakterAlanlari).eq('kullanici_id', hedefId).single()
        setKarakter(k)
      }
      setAyFazi(ayFaziniHesapla())

      const { data: baglarData } = await supabase
        .from('karakter_baglari')
        .select('*')
        .eq('durum', 'onaylandi')
        .or(`gonderen_id.eq.${hedefId},alici_id.eq.${hedefId}`)

      if (baglarData) {
        const { data: tumKarakterler } = await supabase.from('karakterler').select('id, kullanici_id, karakter_adi, gorsel_url')
        const eslesmisBaglar = baglarData.map(bag => {
          const digerId = bag.gonderen_id === hedefId ? bag.alici_id : bag.gonderen_id
          const digerPersonaId = bag.gonderen_id === hedefId ? bag.alici_persona_id : bag.gonderen_persona_id
          const digerKarakter = tumKarakterler?.find(c => c.id === digerPersonaId)
          return {
            id: bag.id,
            bag_tipi: bag.bag_tipi,
            diger_karakter_adi: digerKarakter?.karakter_adi ?? "Kabile Dostu",
            diger_gorsel_url: digerKarakter?.gorsel_url ?? null,
            profil_adresi: portalProfilAdresi(digerId, digerKarakter?.karakter_adi, tumKarakterler ?? [])
          }
        })
        setMuhurler(eslesmisBaglar as Bag[])
      }

      const { data: envanterData } = await supabase
        .from('karakter_envanteri')
        .select('id, takili_mi, urun_id, magaza_urunleri(id, isim, aciklama, esya_tipi, gorsel_url, model_url)')
        .eq('kullanici_id', hedefId)
        .eq('takili_mi', true)
        .overrideTypes<EnvanterSatiri[], { merge: false }>()

      if (envanterData) {
        const formatliEkipmanlar: EnvanterItem[] = envanterData
          .flatMap(e => e.magaza_urunleri ? [{
            id: e.id,
            isim: e.magaza_urunleri.isim,
            tip: e.magaza_urunleri.esya_tipi,
            aciklama: e.magaza_urunleri.aciklama,
            gorsel_url: e.magaza_urunleri.gorsel_url,
            is3D: !!e.magaza_urunleri.model_url,
            model_url: e.magaza_urunleri.model_url
          }] : [])

        const maskeObj = formatliEkipmanlar.find(e => e.tip === 'maske')
        const aksesuarObj = formatliEkipmanlar.find(e => e.tip === 'aksesuar')

        if (maskeObj) setTakiliMaske(maskeObj)
        if (aksesuarObj) setTakiliAksesuar(aksesuarObj)
      }

      if (!ziyaret) {
        const { count } = await supabase.from('private_mesajlar').select('*', { count: 'exact', head: true }).eq('alici_id', hedefId).eq('okundu', false)
        setOkunmamis(count ?? 0)
      }

      setYukleniyor(false)
    }
    yukle()
  }, [profilAdi, profilId, supabase, ziyaret])

  async function cikisYap() {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  function handleEditToggle() {
    if (!isEditing) setEditedKarakter(karakter)
    else setEditedKarakter(null)
    setIsEditing(!isEditing)
  }

  async function handleSave() {
    if (ziyaret || !editedKarakter || !karakter) return
    setIsSaving(true)
    const { data, error } = await supabase
      .from('karakterler')
      .update({
        tur: editedKarakter.tur,
        koken: editedKarakter.koken,
        koken_hikayesi: editedKarakter.koken_hikayesi,
        gucler: editedKarakter.gucler,
        zayifliklar: editedKarakter.zayifliklar,
        motivasyon: editedKarakter.motivasyon,
      })
      .eq('id', karakter.id)
      .select(profilKarakterAlanlari)
      .single()

    if (error) {
      alert('Kaydederken bir hata oluştu: ' + error.message)
    } else if (data) {
      setKarakter(data as Karakter)
      setIsEditing(false)
    }
    setIsSaving(false)
  }

  if (yukleniyor) return (
    <main className="min-h-screen bg-black flex items-center justify-center">
      <p className="text-white/20 text-xs tracking-widest uppercase animate-pulse">Geçit açılıyor...</p>
    </main>
  )

  if (ziyaret && !karakter) return (
    <main className="min-h-dvh bg-black flex flex-col items-center justify-center gap-5 px-4 text-center">
      <p className="text-white/70">Bu profil bulunamadı veya görüntülenemiyor.</p>
      <Link href="/portal" className="text-fuchsia-300">← Portalım</Link>
    </main>
  )

  if (!ziyaret && profil?.rol === 'ziyaretci') return (
    <main className="min-h-screen flex items-center justify-center"
      style={{ backgroundImage: "url('/theia-bg.jpg')", backgroundSize: 'cover' }}>
      <div className="fixed inset-0 bg-black/80" />
      <div className="relative z-10 flex flex-col items-center gap-6 text-center max-w-lg px-8">
        <p className="text-white/50 text-sm tracking-wider leading-relaxed">
          Henüz Theia Kabilesi Oyun Arkadaşı Adaylığınızı Gözden Geçirmemiştir.<br />
          Bu Süreçte Theia Arşivlerini İnceleyebilirsiniz.
        </p>
        <Link href="/arsiv" className="border border-white/20 text-white/60 px-8 py-3 text-xs tracking-widest uppercase hover:border-white/40 transition-all">Arşive Git</Link>
        <button onClick={cikisYap} className="text-white/20 text-xs tracking-widest uppercase hover:text-white/40 transition-all">Çıkış Yap</button>
      </div>
    </main>
  )

  const personaAdi = karakter?.karakter_adi?.trim() || 'İsimsiz persona'
  const storyFields = {
    hikaye: karakter?.koken_hikayesi,
    gucler: karakter?.gucler,
    zayifliklar: karakter?.zayifliklar,
    motivasyon: karakter?.motivasyon,
  }
  const storyKeys = { hikaye: 'koken_hikayesi', gucler: 'gucler', zayifliklar: 'zayifliklar', motivasyon: 'motivasyon' } as const

  return (
    <div data-theia-theme="portal" className="theia-portal">
      <PortalHeader visitor={ziyaret} unread={okunmamis} onLogout={cikisYap}
        account={!ziyaret && profil && <span className="theia-wallet">{profil.yildiz_tozu} <span>Yıldız Tozu</span></span>}
      />
      <main className="theia-chambers">
        <aside className="theia-identity theia-scroll" aria-label="Persona ve kişisel navigasyon">
          <div className="theia-identity-content">
            {ziyaret && <Link href="/portal" className="theia-return">← Portal’a dön</Link>}
            <div className="theia-avatar theia-avatar-large">
              {karakter?.gorsel_url
                ? <Image unoptimized width={140} height={140} src={karakter.gorsel_url} alt="" />
                : <TheiaIcon name="persona" />}
            </div>
            <h1>{karakter ? personaAdi : 'Persona'}</h1>
            {karakter && <p className="theia-identity-meta">{[karakter.tur, karakter.koken].filter(Boolean).join(' · ')}</p>}
            {karakter && <p className="theia-identity-status">{personaDurumEtiketleri[karakter.durum as PersonaDurumu] ?? 'İnceleme bekliyor'}</p>}
          </div>
          <PortalPersonalNavigation visitor={ziyaret} admin={profil?.is_admin} />
          {ayFazi && <p className="theia-moon"><span aria-hidden="true">{ayFazi.sembol}</span> {ayFazi.isim}</p>}
        </aside>

        <div className="theia-center">
          <section className="theia-stage" aria-label="Persona görünümü">
            <div className="theia-stage-view">
              <picture className="theia-scenery">
                <source media="(max-width: 767px)" srcSet="/theia/ui/backgrounds/aegean/ege-tapinak-gunbatimi-mobil-720w.avif" />
                <Image unoptimized loading="eager" fetchPriority="high" fill sizes="(max-width: 767px) 100vw, 55vw" src="/theia/ui/backgrounds/aegean/ege-tapinak-gunbatimi-masaustu-1920w.avif" alt="" />
              </picture>
              {karakter?.gorsel_url ? (
                <div className="theia-stage-portrait">
                  <Image unoptimized fill sizes="(max-width: 767px) 75vw, 32vw" src={karakter.gorsel_url} alt={personaAdi} />
                </div>
              ) : (
                <div className="theia-stage-seal" aria-hidden="true"><TheiaIcon name="persona" /></div>
              )}
              <div className="theia-stage-caption">{karakter ? personaAdi : <Link href="/karakter">Karakterini oluştur →</Link>}</div>
            </div>
            <div className="theia-stage-column theia-stage-column-left" aria-hidden="true" />
            <div className="theia-stage-column theia-stage-column-right" aria-hidden="true" />
          </section>

          {karakter && (
            <div className="theia-story">
              <TheiaPanel title={portalStoryLabels[aktifPanel]} icon="kadim-tabletler"
                action={!ziyaret && profil?.is_admin && !isEditing
                  ? <button className="theia-panel-action" onClick={handleEditToggle}>Düzenle</button>
                  : undefined}>
                <PortalStoryTabs aktifPanel={aktifPanel} onPanelChange={setAktifPanel} />
                <div className="theia-story-copy theia-scroll" tabIndex={0} role="region" aria-label={portalStoryLabels[aktifPanel]}>
                  {isEditing && editedKarakter ? (
                    <div className="theia-edit">
                      <label>Tür<input value={editedKarakter.tur ?? ''} onChange={e => setEditedKarakter({ ...editedKarakter, tur: e.target.value })} /></label>
                      <label>Köken<input value={editedKarakter.koken ?? ''} onChange={e => setEditedKarakter({ ...editedKarakter, koken: e.target.value })} /></label>
                      <label className="theia-edit-story">{portalStoryLabels[aktifPanel]}<textarea rows={4} value={editedKarakter[storyKeys[aktifPanel]] ?? ''} onChange={e => setEditedKarakter({ ...editedKarakter, [storyKeys[aktifPanel]]: e.target.value })} /></label>
                      <div className="theia-edit-actions">
                        <button disabled={isSaving} onClick={handleSave}>{isSaving ? 'Kaydediliyor…' : 'Kaydet'}</button>
                        <button onClick={handleEditToggle}>İptal</button>
                      </div>
                    </div>
                  ) : storyFields[aktifPanel] ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={MarkdownComponents}>{storyFields[aktifPanel]}</ReactMarkdown>
                  ) : <p>Bu bölüm henüz yazılmadı.</p>}
                </div>
              </TheiaPanel>
            </div>
          )}

          <nav className="theia-quick" aria-label="Hızlı erişim">
            <Link href="/arsiv/kisisel"><TheiaIcon name="kisisel-arsiv" /><span>Kişisel Arşiv</span><span aria-hidden="true">→</span></Link>
            <Link href="/arsiv/tabletler"><TheiaIcon name="kadim-tabletler" /><span>Kadim Tabletler</span><span aria-hidden="true">→</span></Link>
            <Link href="/magaza"><TheiaIcon name="pazar" /><span>Theia Pazarı</span><span aria-hidden="true">→</span></Link>
          </nav>
        </div>

        <aside className="theia-world theia-scroll" aria-label="Bağlar ve dünya">
          <TheiaPanel title={ziyaret ? 'Mühürlü Kozmik Bağlar' : 'İlişkilerim'} icon="oyun-arkadaslari"
            action={!ziyaret && <Link className="theia-panel-action" href="/arsiv/kisisel">Bağlara git →</Link>}>
            {muhurler.length ? <ul className="theia-bonds">
              {muhurler.map(bag => (
                <li key={bag.id}>
                  <Link href={bag.profil_adresi}>
                    <span className="theia-avatar">{bag.diger_gorsel_url
                      ? <Image unoptimized width={48} height={48} loading="lazy" src={bag.diger_gorsel_url} alt="" />
                      : <TheiaIcon name="persona" />}</span>
                    <span><strong>{bag.diger_karakter_adi}</strong><small>{bagUnvanlari[bag.bag_tipi]}</small></span>
                    <span aria-hidden="true">›</span>
                  </Link>
                </li>
              ))}
            </ul> : <p>Henüz mühürlü bağ yok.</p>}
          </TheiaPanel>

          <TheiaPanel title="Görevler" icon="gorevler">
            <Link className="theia-panel-link" href="/gorevler">Görev panosunu aç <span aria-hidden="true">→</span></Link>
          </TheiaPanel>

          {!ziyaret && okunmamis > 0 && (
            <TheiaPanel title="Mesajlar" icon="sohbet">
              <Link className="theia-panel-link" href="/chat">{okunmamis} okunmamış mesaj <span aria-hidden="true">→</span></Link>
            </TheiaPanel>
          )}

          <TheiaPanel title="Kuşanılan Dekorlar" icon="persona">
            <div className="theia-equipment">
              {[{ item: takiliMaske, label: 'Maske' }, { item: takiliAksesuar, label: 'Aksesuar' }].map(({ item, label }) =>
                item ? <button key={label} onClick={() => setSeciliEsya(item)}>{item.isim} →</button>
                  : <span key={label}>{label} yuvası boş</span>
              )}
            </div>
            <button className="theia-bust-toggle" aria-expanded={showBust} onClick={() => setShowBust(value => !value)}>
              {showBust ? 'Büstü kapat' : '3B büstü göster'}
            </button>
            {showBust && <div className="theia-bust"><CharacterBust bodyUrl={null} maskeUrl={takiliMaske?.model_url} aksesuarUrl={takiliAksesuar?.model_url} /></div>}
          </TheiaPanel>
        </aside>
      </main>

      {seciliEsya && (
        <EquipmentPreview name={seciliEsya.isim} description={seciliEsya.aciklama}
          modelUrl={seciliEsya.model_url} onClose={() => setSeciliEsya(null)}
          imageSlot={seciliEsya.gorsel_url && <Image unoptimized width={480} height={320} src={seciliEsya.gorsel_url} alt="" />}
        />
      )}
    </div>
  )
}
