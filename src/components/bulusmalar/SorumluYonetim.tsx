'use client'
import { oturumIzle } from '@/lib/bulusmalar/oturum'

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { bulusmaApi, BulusmaApiHatasi } from '@/lib/bulusmalar/api'
import { BASVURU_ETIKETLERI, DURUM_ETIKETLERI, KATILIM_ETIKETLERI, TUR_ETIKETLERI, tarihGoster, uygunlukMesaji } from '@/lib/bulusmalar/constants'
import type { Bulusma, SorumluDetay, BasvuruDurumu, SorumluBasvuru, Gorevli, KabileliAday, KatilimDurumu } from '@/lib/bulusmalar/types'
import { PortalHeader } from '@/components/portal/PortalNavigation'
import { portalFontClass } from '@/components/portal/portalFonts'
import { TheiaButton, TheiaEmptyState, TheiaStatusBadge } from '@/components/ui/TheiaControls'
import '@/styles/theme.css'
import '@/styles/portal-v2.css'
import '@/styles/bulusmalar.css'
import '@/styles/bulusma-yonetim.css'

import { Kapasite, GorevMetni } from './Alanlar'
import { Kimlik, Takim } from './Kisiler'
import { BulusmaGorsel } from './BulusmaGorsel'
import type { Ekip, Kisiler, KararKaydi } from '@/lib/bulusmalar/types'

type Karar = Extract<BasvuruDurumu, 'kabul_edildi' | 'yedek' | 'reddedildi' | 'beklemede'>
type Snapshot = { kisiler:Kisiler|null; gecmis:KararKaydi[]; ekipler:Record<string,Ekip>; kimlik: string; admin: boolean; okunmamis: number; an: number; liste: Bulusma[]; detay: SorumluDetay | null; adaylar: KabileliAday[]; adayHatasi: string }
type Sonuc = { durum: 'hazir'; veri: Snapshot } | { durum: 'giris' | 'yetkisiz' | 'hata'; mesaj: string }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const kararlar: readonly Karar[] = ['kabul_edildi', 'yedek', 'beklemede']
const rolEtiketi: Record<string, string> = { ziyaretci: 'Ziyaretçi', aday: 'Aday', oyun_arkadasi: 'Oyun Arkadaşı', kabileli: 'Kabileli' }
const personaEtiketi: Record<string, string> = { beklemede: 'Beklemede', hazirlaniyor: 'Hazırlanıyor', tamamlandi: 'Onaylı', reddedildi: 'Reddedildi' }

export function SorumluYonetim({ id }: { id?: string }) {
  const router = useRouter()
  const [sonuc, setSonuc] = useState<Sonuc | null>(null)
  const [yenile, setYenile] = useState(0)
  const [islem, setIslem] = useState(false)
  const [bildirim, setBildirim] = useState<{ mesaj: string; hata: boolean } | null>(null)
  const [filtre, setFiltre] = useState<BasvuruDurumu | 'tumu'>('tumu')
  const nesil = useRef({ deger: 0 })
  const kilit = useRef(false)

  useEffect(() => {
    const client = createClient()
    const sayac = nesil.current
    let aktif = true
    let sira = 0
    async function yukle() {
      const istek = ++sira
      const gecerli = () => aktif && istek === sira
      try {
        const { data: { session }, error: oturumHatasi } = await client.auth.getSession()
        if (oturumHatasi) throw oturumHatasi
        if (!gecerli()) return
        if (!session) { setSonuc({ durum: 'giris', mesaj: 'Yönetim ekranı için giriş yap.' }); return }
        const { data, error } = await client.auth.getUser()
        if (error || !data.user) throw new Error('Oturum doğrulanamadı.')
        const user = data.user
        if (!gecerli()) return
        const [profil, mesaj] = await Promise.all([
          client.from('profiles').select('rol,is_admin').eq('id', user.id).maybeSingle(),
          client.from('private_mesajlar').select('*', { count: 'exact', head: true }).eq('alici_id', user.id).eq('okundu', false),
        ])
        if (!gecerli()) return
        if (profil.error) throw profil.error
        const admin = profil.data?.is_admin === true
        if (!admin && profil.data?.rol !== 'kabileli') {
          setSonuc({ durum: 'yetkisiz', mesaj: 'Bu yönetim ekranına erişim yetkin yok.' }); return
        }
        if (id && !uuid.test(id)) {
          setSonuc({ durum: 'yetkisiz', mesaj: 'Buluşma bulunamadı.' }); return
        }
        const api = bulusmaApi(client)
        const detay = id ? await api.sorumluDetay(id) : null
        const liste = id ? [] : await api.sorumluListele()
        const [kisiler,gecmis,ozet] = await Promise.all([
          id ? api.kisiler(id) : null, id ? api.gecmis(id) : [], id ? [] : api.ekipler()
        ])
        const ekipler = Object.fromEntries(ozet.map(o=>[o.bulusma_id,o]))
        let adaylar: KabileliAday[] = []
        let adayHatasi = ''
        if (id && detay) {
          try { adaylar = await api.kabileliAdaylari(id) }
          catch { adayHatasi = 'Kabileli adayları yüklenemedi. Bilgileri yenile.' }
        }
        if (!gecerli()) return
        if (detay && (detay.bulusma.id !== id || (!admin && detay.bulusma.sorumlu_id !== user.id))) {
          setSonuc({ durum: 'yetkisiz', mesaj: 'Bu buluşmayı yönetme yetkin yok.' }); return
        }
        setSonuc({ durum: 'hazir', veri: { kisiler, gecmis, ekipler, kimlik: user.id, admin, okunmamis: mesaj.count ?? 0, an: Date.now(), liste, detay, adaylar, adayHatasi } })
      } catch (e) {
        if (gecerli()) setSonuc({ durum: e instanceof BulusmaApiHatasi && e.kod === '42501' ? 'yetkisiz' : 'hata', mesaj: e instanceof BulusmaApiHatasi ? e.message : 'Bilgiler yüklenemedi. Yeniden dene.' })
      }
    }
    const { data: { subscription } } = oturumIzle(client, () => {
        ++sira
        ++sayac.deger
        setSonuc(null)
        setBildirim(null)
        setYenile(v => v + 1)
    })
    void yukle()
    return () => { aktif = false; ++sayac.deger; subscription.unsubscribe() }
  }, [id, yenile])

  const veri = sonuc?.durum === 'hazir' ? sonuc.veri : null
  const detay = veri?.detay
  const b = detay?.bulusma
  const kararDonemi = !!veri && b?.durum === 'yayinlandi' && Date.parse(b.baslangic_at) > veri.an
  const duzenlenebilir = kararDonemi && veri.admin
  const gorevAcik = !!veri && !!b && (b.durum === 'taslak' || b.durum === 'yayinlandi') && Date.parse(b.baslangic_at) > veri.an
  const hazirlikAcik = !!veri && !!b && (b.durum === 'yayinlandi' || b.durum === 'gerceklesiyor') && (b.ortam === 'fiziksel' || b.ortam === 'karma') && (!b.bitis_at || Date.parse(b.bitis_at) > veri.an)
  const acikOturum = detay?.oturumlar.find(o => !o.kapanis_at)
  const zamanGeldi = !!veri && !!b && Date.parse(b.baslangic_at) <= veri.an
  const baslatAcik = !!b && b.durum === 'yayinlandi' && !b.ruh_gecidi_planli && zamanGeldi
  const gecitAcik = !!veri && !!b && b.ruh_gecidi_planli && (b.ortam === 'fiziksel' || b.ortam === 'karma') && ['yayinlandi','gerceklesiyor'].includes(b.durum) && zamanGeldi && (!b.bitis_at || Date.parse(b.bitis_at) > veri.an) && !acikOturum
  const hazirKabileliler = (detay?.gorevliler ?? []).filter(g => g.hazir_bulundu && veri?.adaylar.some(a => a.kullanici_id === g.kullanici_id && a.atanabilir))
  const eksikKatilim = (detay?.basvurular ?? []).filter(k => k.basvuru_durumu === 'kabul_edildi' && k.katilim_durumu === 'bekleniyor').length
  const tamamlaAcik = !!b && b.durum === 'gerceklesiyor' && !acikOturum && eksikKatilim === 0
  const iptalAcik = !!b && ['taslak','yayinlandi','gerceklesiyor'].includes(b.durum) && !acikOturum
  const katilimAcik = !!b && b.durum === 'gerceklesiyor' && zamanGeldi
  const ilkGecisBulusmasi = !!b && b.tur === 'ilk_gecis' && b.ruh_gecidi_planli && ['fiziksel','karma'].includes(b.ortam)
  const dogrulamaAcik = ilkGecisBulusmasi && !!b && ['gerceklesiyor','tamamlandi'].includes(b.durum) && zamanGeldi
  const kapaliOturumlar = (detay?.oturumlar ?? []).filter(o => !!o.kapanis_at && !!veri && Date.parse(o.kapanis_at) <= veri.an)
  function tekrar() { setSonuc(null); setYenile(v => v + 1) }

  async function yaz(is: (api: ReturnType<typeof bulusmaApi>) => Promise<number | boolean | string>, mesaj: string, izin: boolean = duzenlenebilir) {
    if (kilit.current || !veri || !b || !izin) return
    const kimlik = veri.kimlik
    const an = nesil.current.deger
    kilit.current = true
    setIslem(true)
    setBildirim(null)
    try {
      const client = createClient()
      const { data, error } = await client.auth.getUser()
      if (error || data.user?.id !== kimlik || an !== nesil.current.deger) throw new Error('Oturum değişti.')
      const sonuc = await is(bulusmaApi(client))
      if (sonuc !== true && !(typeof sonuc === 'number' && Number.isSafeInteger(sonuc) && sonuc > 0) && !(typeof sonuc === 'string' && uuid.test(sonuc))) throw new BulusmaApiHatasi('EMPTY_RESPONSE', '', true)
      if (an === nesil.current.deger) { setBildirim({ mesaj, hata: false }); tekrar() }
    } catch (e) {
      if (an === nesil.current.deger && e instanceof BulusmaApiHatasi && e.kod==='42501') tekrar()
      if (an === nesil.current.deger) setBildirim({ mesaj: e instanceof BulusmaApiHatasi ? e.message : 'İşlem doğrulanamadı. Güncel bilgileri kontrol et.', hata: true })
    } finally {
      kilit.current = false
      setIslem(false)
    }
  }


  function kapasiteKaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!b || !detay || !duzenlenebilir || kilit.current) return

    const metin = String(new FormData(e.currentTarget).get('kapasite') ?? '').trim()
    const kapasite = metin === '' ? null : Number(metin)

    if (kapasite === b.kapasite) {
      setBildirim({ mesaj: 'Kapasite değişmedi.', hata: false })
      return
    }

    if (
      kapasite !== null &&
      (!/^\d+$/.test(metin) ||
        !Number.isSafeInteger(kapasite) ||
        kapasite < 1 ||
        kapasite > 2147483647 ||
        kapasite < detay.doluluk)
    ) {
      setBildirim({
        mesaj: 'Yeni kapasite pozitif bir tam sayı olmalı ve mevcut doluluğun altında kalmamalı.',
        hata: true,
      })
      return
    }

    void yaz(
      api => api.kapasiteGuncelle(b.id, b.revizyon, kapasite),
      'Kapasite güncellendi.'
    )
  }


  function degerlendir(k: SorumluBasvuru, karar: Karar, gerekce:string|null=null) {
    if (!b || !kararDonemi || kilit.current || k.katilim_durumu !== 'bekleniyor' || k.ilk_gecis_tamamlandi || !['beklemede', 'kabul_edildi', 'yedek','reddedildi'].includes(k.basvuru_durumu) || karar === k.basvuru_durumu) return
    if (karar === 'kabul_edildi' && k.guncel_kabul_uygunlugu !== 'uygun') return
    if (karar==='reddedildi' && (!gerekce || gerekce.length>2000)) return
    void yaz(api => api.degerlendir(b.id,k.id,k.revizyon,karar,gerekce), 'Başvuru kararı kaydedildi.', kararDonemi)
  }

  function gorevKaydet(e: FormEvent<HTMLFormElement>, mevcut?: Gorevli) {
    e.preventDefault()
    if (!b || !veri || !gorevAcik || kilit.current) return
    const form = new FormData(e.currentTarget)
    const kisi = mevcut?.kullanici_id ?? String(form.get('kisi') ?? '')
    const metin = String(form.get('gorev') ?? '').trim()
    if (!uuid.test(kisi) || !veri.adaylar.some(a => a.kullanici_id === kisi && a.atanabilir) || metin.length > 500) {
      setBildirim({ mesaj: 'Geçerli bir Kabileli seç; görev en fazla 500 karakter olabilir.', hata: true }); return
    }
    void yaz(api => api.gorevlendir(b.id, kisi, mevcut?.revizyon ?? 0, metin || null), mevcut ? 'Görev güncellendi.' : 'Kabileli görevlendirildi.', gorevAcik)
  }

  function oturumaBagli(kisi: string) {
    return !!detay?.oturumlar.some(o => o.acan_kabileliler.includes(kisi))
  }


  function gorevdenAl(g: Gorevli) {
    if (!b || !gorevAcik || !g.manuel_gorevlendirme || g.hazir_bulundu || oturumaBagli(g.kullanici_id) || kilit.current) return

    const soru = g.otomatik_katilim
      ? 'Manuel görevlendirme kaldırılsın mı? Kabilelinin kendi katılımı korunacak.'
      : 'Bu Kabilelinin görevlendirmesi kaldırılsın mı?'

    if (!window.confirm(soru)) return

    void yaz(
      api => api.gorevdenAl(b.id, g.kullanici_id, g.revizyon),
      g.otomatik_katilim
        ? 'Manuel görevlendirme kaldırıldı. Kabilelinin katılımı korundu.'
        : 'Görevlendirme kaldırıldı.',
      gorevAcik
    )
  }


  function hazirlikDegistir(g: Gorevli) {
    if (!b || !hazirlikAcik || oturumaBagli(g.kullanici_id) || kilit.current) return
    void yaz(api => api.hazirlikOnayla(b.id, g.kullanici_id, g.revizyon, !g.hazir_bulundu), g.hazir_bulundu ? 'Hazır bulunma onayı kaldırıldı.' : 'Hazır bulunma onaylandı.', hazirlikAcik)
  }

  function gecitAcilisi(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!b || !gecitAcik || kilit.current) return
    const secilenler = [...new Set(new FormData(e.currentTarget).getAll('kabileli').map(String))]
    if (secilenler.length < 2 || !secilenler.every(kisi => hazirKabileliler.some(g => g.kullanici_id === kisi))) {
      setBildirim({ mesaj: 'En az iki farklı, hazır bulunması onaylanmış Kabileli seç.', hata: true }); return
    }
    if (!window.confirm('Ruh Geçidi şimdi açılsın mı? Buluşma henüz başlamadıysa gerçekleşiyor durumuna geçer.')) return
    void yaz(api => api.gecitAc(b.id, b.revizyon, secilenler), 'Ruh Geçidi açıldı.', gecitAcik)
  }

  function gecitKapanisi() {
    if (!b || !acikOturum || kilit.current) return
    if (!window.confirm('Açık Ruh Geçidi oturumu kapatılsın mı? Buluşma devam edebilir.')) return
    void yaz(api => api.gecitKapat(b.id, acikOturum.id), 'Ruh Geçidi kapatıldı.', true)
  }

  function bulusmaBaslat() {
    if (!b || !baslatAcik || kilit.current) return
    if (!window.confirm('Buluşma başlatılsın mı?')) return
    void yaz(api => api.baslat(b.id, b.revizyon), 'Buluşma başlatıldı.', baslatAcik)
  }

  function bulusmaTamamla() {
    if (!b || !tamamlaAcik || kilit.current) return
    if (!window.confirm('Buluşma tamamlandı olarak kaydedilsin mi? Bu işlem geri alınamaz.')) return
    void yaz(api => api.tamamla(b.id, b.revizyon), 'Buluşma tamamlandı.', tamamlaAcik)
  }

  function bulusmaIptal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!b || !iptalAcik || kilit.current) return
    const gerekce = String(new FormData(e.currentTarget).get('gerekce') ?? '').trim()
    if (!gerekce || gerekce.length > 2000) {
      setBildirim({ mesaj: 'İptal gerekçesi zorunlu ve en fazla 2000 karakter olabilir.', hata: true }); return
    }
    if (!window.confirm('Buluşma iptal edilsin mi? Bu işlem geri alınamaz.')) return
    void yaz(api => api.iptalEt(b.id, b.revizyon, gerekce), 'Buluşma iptal edildi.', iptalAcik)
  }

  function katilimKaydedilebilir(k: SorumluBasvuru) {
    return katilimAcik && k.basvuru_durumu === 'kabul_edildi' && k.katilim_durumu === 'bekleniyor' && !k.ilk_gecis_tamamlandi
  }

  function dogrulanabilir(k: SorumluBasvuru) {
    return dogrulamaAcik && k.basvuru_durumu === 'kabul_edildi' && k.katilim_durumu === 'katildi' && !k.ilk_gecis_tamamlandi && k.oyuncu_rolu === 'oyun_arkadasi' && k.guncel_kabul_uygunlugu === 'uygun' && kapaliOturumlar.length > 0
  }

  function katilimKaydet(k: SorumluBasvuru, durum: Exclude<KatilimDurumu, 'bekleniyor'>) {
    if (!b || !katilimKaydedilebilir(k) || kilit.current) return
    if (durum === 'katildi' && k.guncel_kabul_uygunlugu !== 'uygun') return
    if (!window.confirm(`${k.persona_adi || 'Bu katılımcı'}: ${KATILIM_ETIKETLERI[durum]}. Kaydedilen katılım sonucu bu ekrandan değiştirilemez. Onaylıyor musun?`)) return
    void yaz(api => api.katilimOnayla(b.id, k.id, k.revizyon, durum), 'Katılım sonucu kaydedildi.', katilimAcik)
  }

  function ilkGecisKaydet(e: FormEvent<HTMLFormElement>, k: SorumluBasvuru) {
    e.preventDefault()
    if (!b || !dogrulanabilir(k) || kilit.current) return
    const oturum = String(new FormData(e.currentTarget).get('oturum') ?? '')
    if (!kapaliOturumlar.some(o => o.id === oturum)) return
    if (!window.confirm('Bu katılımcının seçilen Ruh Geçidi oturumunda İlk Geçişi tamamladığını doğruluyor musun?')) return
    void yaz(api => api.ilkGecisDogrula(b.id, k.id, oturum, k.revizyon), 'İlk Geçiş doğrulandı.', dogrulamaAcik)
  }

  function ilkGecisIptal(e: FormEvent<HTMLFormElement>, k: SorumluBasvuru) {
    e.preventDefault()
    if (!b || !veri?.admin || b.tur !== 'ilk_gecis' || !k.ilk_gecis_tamamlandi || !k.ilk_gecis_oturum_id || kilit.current) return
    const gerekce = String(new FormData(e.currentTarget).get('gerekce') ?? '').trim()
    if (!gerekce || gerekce.length > 2000) {
      setBildirim({ mesaj: 'İptal gerekçesi zorunlu ve en fazla 2000 karakter olabilir.', hata: true }); return
    }
    if (!window.confirm('İlk Geçiş doğrulaması iptal edilsin mi? Fiziksel katılım kaydı korunur. Bu başvuru üzerinden yeniden doğrulama yapılamaz.')) return
    void yaz(api => api.ilkGecisIptalEt(b.id, k.id, k.revizyon, gerekce), 'İlk Geçiş doğrulaması iptal edildi. Katılım kaydı korundu.', true)
  }

  async function cikis() {
    if (kilit.current) return
    const { error } = await createClient().auth.signOut()
    if (error) { setBildirim({ mesaj: 'Çıkış yapılamadı.', hata: true }); return }
    router.replace('/')
    router.refresh()
  }

  const basvurular = detay?.basvurular ?? []
  const bosAdaylar = (veri?.adaylar ?? []).filter(a => a.atanabilir && !detay?.gorevliler.some(g => g.kullanici_id === a.kullanici_id))
  const gorunen = basvurular.filter(k => filtre === 'tumu' || k.basvuru_durumu === filtre)
  return <div data-theia-theme="portal" className={`theia-portal theia-portal-v2 theia-bulusmalar ${portalFontClass}`}>
    <PortalHeader visitor={!veri} unread={veri?.okunmamis ?? 0} onLogout={cikis} activePortal={false} activeBulusmalar account={sonuc?.durum === 'giris' && <Link className="theia-header-link" href="/giris">Giriş</Link>} />
    <main className="bulusma-icerik bulusma-yonetim" aria-busy={!sonuc || islem}>
      <nav className="bulusma-yonetim-actions"><Link className="theia-header-link" href={id ? '/bulusmalar/yonetim' : '/bulusmalar'}>← {id ? 'Sorumlu yönetimi' : 'Buluşmalar'}</Link>{b && b.durum !== 'taslak' && <Link className="theia-header-link" href={`/bulusmalar/${b.id}`}>Buluşmayı incele</Link>}<TheiaButton disabled={islem || !sonuc} onClick={tekrar}>Bilgileri yenile</TheiaButton></nav>
      <header className="bulusma-baslik"><h1>{b?.baslik ?? 'Sorumlu yönetimi'}</h1>{b && <TheiaStatusBadge>{DURUM_ETIKETLERI[b.durum]}</TheiaStatusBadge>}</header>
      {bildirim && <p className="bulusma-liste" role={bildirim.hata ? 'alert' : 'status'}>{bildirim.mesaj}</p>}
      {islem && <p role="status">İşlem sürüyor…</p>}
      {!sonuc ? <p role="status">Bilgiler yükleniyor…</p>
        : sonuc.durum !== 'hazir' ? <section className="bulusma-liste" role="alert"><p>{sonuc.mesaj}</p>{sonuc.durum === 'giris' && <Link className="theia-header-link" href="/giris">Giriş yap</Link>}{sonuc.durum === 'hata' && <TheiaButton disabled={islem} onClick={tekrar}>Yeniden dene</TheiaButton>}</section>
        : !id ? <section className="bulusma-liste"><h2>{sonuc.veri.admin ? 'Tüm buluşmalar' : 'Sorumlu olduğun buluşmalar'}</h2>
          {!sonuc.veri.liste.length ? <TheiaEmptyState>Yönetebileceğin buluşma bulunmuyor.</TheiaEmptyState> : <div className="bulusma-kartlar">{sonuc.veri.liste.map(k => <Link key={k.id} href={`/bulusmalar/yonetim/${k.id}`} className="bulusma-kart ekip-kart"><BulusmaGorsel url={k.gorsel_url} tur="banner"/><div className="bulusma-kart-ust"><span>{TUR_ETIKETLERI[k.tur]}</span><TheiaStatusBadge>{DURUM_ETIKETLERI[k.durum]}</TheiaStatusBadge></div><h2>{k.baslik}</h2><time dateTime={k.baslangic_at}>{tarihGoster(k.baslangic_at)}</time><p>Kapasite: {k.kapasite ?? 'Sınırsız'}</p>{sonuc.veri.ekipler[k.id] && <Takim kart veri={sonuc.veri.ekipler[k.id]}/> }Buluşmayı yönet</Link>)}</div>}
        </section> : b && detay ? <>
          <section className="bulusma-liste">
            <h2>Buluşma operasyonu</h2>
            <p>Başlangıç: {tarihGoster(b.baslangic_at)} · Bitiş: {tarihGoster(b.bitis_at)}</p>
            <div className="bulusma-yonetim-actions">
              <TheiaStatusBadge>{DURUM_ETIKETLERI[b.durum]}</TheiaStatusBadge>
              <TheiaStatusBadge>{acikOturum ? 'Ruh Geçidi açık' : b.ruh_gecidi_planli ? 'Ruh Geçidi kapalı' : 'Ruh Geçidi planlanmamış'}</TheiaStatusBadge>
              {baslatAcik && <TheiaButton variant="primary" disabled={islem} onClick={bulusmaBaslat}>Buluşmayı başlat</TheiaButton>}
              {tamamlaAcik && <TheiaButton variant="primary" disabled={islem} onClick={bulusmaTamamla}>Buluşmayı tamamla</TheiaButton>}
            </div>
            {b.durum === 'yayinlandi' && !zamanGeldi && <p>Başlangıç zamanı henüz gelmedi. Saat geldiğinde bilgileri yenile.</p>}
            {b.durum === 'yayinlandi' && b.ruh_gecidi_planli && <p>Ruh Geçidi açıldığında buluşma otomatik olarak başlar.</p>}
            {b.durum === 'gerceklesiyor' && (acikOturum || eksikKatilim > 0) && <p> Buluşmayı tamamlamak için {acikOturum && 'açık Ruh Geçidini kapat'}{acikOturum && eksikKatilim > 0 && ' ve '}{eksikKatilim > 0 && `bekleyen ${eksikKatilim} katılım sonucunu kaydet`}.</p>}
            {acikOturum ? <div className="bulusma-kart">
              <h3>Açık Ruh Geçidi oturumu</h3>
              <p>Açılış: {tarihGoster(acikOturum.acilis_at)}</p>
              <p>Açan Kabileliler: {acikOturum.acan_kabileliler.map(kisi => veri?.adaylar.find(a => a.kullanici_id === kisi)?.persona_adi || kisi.slice(0, 8)).join(' · ')}</p>
              <TheiaButton disabled={islem} onClick={gecitKapanisi}>Ruh Geçidini kapat</TheiaButton>
            </div> : gecitAcik ? <div className="bulusma-kart">
              <h3>Ruh Geçidi açılışı</h3>
              {hazirKabileliler.length < 2 ? <p>Ruh Geçidini açmak için en az iki hazır Kabileli gerekiyor.</p> : <form className="bulusma-yonetim-form" onSubmit={gecitAcilisi}>
                <fieldset disabled={islem}><legend>Geçidi açacak Kabileliler (en az 2)</legend>{hazirKabileliler.map(g => <label key={g.kullanici_id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><input type="checkbox" name="kabileli" value={g.kullanici_id}/>{veri?.adaylar.find(a => a.kullanici_id === g.kullanici_id)?.persona_adi || g.kullanici_id.slice(0, 8)}</label>)}</fieldset>
                <TheiaButton variant="primary" type="submit" disabled={islem}>Ruh Geçidini aç</TheiaButton>
              </form>}
            </div> : b.ruh_gecidi_planli && ['yayinlandi','gerceklesiyor'].includes(b.durum) && <p>Ruh Geçidi şu anda açılamaz. Başlangıç, bitiş ve ortam koşullarını kontrol et.</p>}
            <p>Kaydedilen Ruh Geçidi oturumu: {detay.oturumlar.length}</p>
            {iptalAcik && <details><summary>Buluşmayı iptal et</summary><form className="bulusma-yonetim-form" onSubmit={bulusmaIptal}><label>İptal gerekçesi<textarea name="gerekce" required maxLength={2000} rows={3} disabled={islem}/></label><TheiaButton type="submit" disabled={islem}>İptali onayla</TheiaButton></form></details>}
            {b.durum === 'iptal' && <p>İptal gerekçesi: {b.iptal_gerekcesi || '—'}</p>}
          </section>
          <section className="bulusma-liste">
            <h2>Kontenjan</h2>
            <div className="bulusma-yonetim-summary">
              <div>Toplam kapasite<strong>{b.kapasite ?? 'Sınırsız'}</strong></div>
              <div>Toplam doluluk<strong>{detay.doluluk}</strong></div>
              <div>Boş kontenjan<strong>{b.kapasite === null ? 'Sınırsız' : Math.max(0, b.kapasite - detay.doluluk)}</strong></div>
              <div>Kabul edilen başvuru<strong>{basvurular.filter(k => k.basvuru_durumu === 'kabul_edildi').length}</strong></div>
            </div>

<p>
  Doluluk, kabul edilen katılımcılar ile Kabilelileri birlikte kapsar.
  Aynı kişi iki kez sayılmaz. Kabileliler kapasite üst sınırından muaftır.
</p>

<p>
  Kontenjan doluluğu: <strong>{detay.doluluk} / {b.kapasite ?? 'Sınırsız'}</strong>
</p>

{b.kapasite !== null && detay.doluluk > b.kapasite && (
  <p role="status">
    Kapasite {detay.doluluk - b.kapasite} kişi aşılmıştır.
    Kabilelilerin katılımı kapasite üst sınırından muaftır.
  </p>
)}

            {duzenlenebilir && <form className="bulusma-yonetim-actions" onSubmit={kapasiteKaydet}><label htmlFor="kapasite">Yeni kapasite (boş = sınırsız)</label><Kapasite value={b.kapasite} disabled={islem}/><TheiaButton type="submit" disabled={islem}>Kaydet</TheiaButton></form>}
            {!veri?.admin ? <p>Kapasiteyi yalnızca yöneticiler değiştirebilir.</p> : !duzenlenebilir && <p>Bu buluşmanın başvuru ve kontenjan değerlendirme dönemi kapalı.</p>}
            {veri?.admin && <Link className="theia-header-link" href={`/admin/bulusmalar/${b.id}`}>Yönetici düzenleme ekranı</Link>}
          </section>
          <section className="bulusma-liste">

<h2>Kabileli katılımları ve görevlendirmeleri ({detay.gorevliler.length})</h2>

<div className="bulusma-yonetim-summary">
  <div>
    Kendi katılan
    <strong>{detay.gorevliler.filter(g => g.otomatik_katilim).length}</strong>
  </div>
  <div>
    Manuel görevlendirilen
    <strong>{detay.gorevliler.filter(g => g.manuel_gorevlendirme).length}</strong>
  </div>
  <div>
    Her iki kaynak
    <strong>{detay.gorevliler.filter(g => g.otomatik_katilim && g.manuel_gorevlendirme).length}</strong>
  </div>
</div>

            <p>Hazır bulunanlar: {detay.gorevliler.filter(g => g.hazir_bulundu).length}</p>
            {veri?.adayHatasi && <p role="alert">{veri.adayHatasi}</p>}
            {gorevAcik && veri && !veri.adayHatasi && (bosAdaylar.length ? <form className="bulusma-yonetim-form" onSubmit={e => gorevKaydet(e)}>
                <label>Kabileli<select name="kisi" defaultValue="" required disabled={islem}><option value="" disabled>Kabileli seç</option>{bosAdaylar.map(a => <option key={a.kullanici_id} value={a.kullanici_id}>{a.persona_adi || 'Persona belirtilmemiş'} · {a.kullanici_id.slice(0, 8)}</option>)}</select></label>
                <label>Görev açıklaması<GorevMetni name="gorev" maxLength={500} rows={2} disabled={islem}/></label>
                <TheiaButton type="submit" disabled={islem}>Görevlendir</TheiaButton>
              </form> : <p>Görevlendirilebilecek başka Kabileli bulunmuyor.</p>)}
            {!detay.gorevliler.length ? <TheiaEmptyState>Henüz Kabileli görevlendirilmemiş.</TheiaEmptyState> : <div className="bulusma-kartlar">{detay.gorevliler.map(g => {
              const aday = veri?.adaylar.find(a => a.kullanici_id === g.kullanici_id)
              const bagli = oturumaBagli(g.kullanici_id)
              return <article className="bulusma-kart" key={g.kullanici_id}>
                <div className="bulusma-kart-ust"><span>Kabileli</span><TheiaStatusBadge>{g.hazir_bulundu ? 'Hazır bulundu' : 'Hazır değil'}</TheiaStatusBadge></div>
                <Kimlik kisi={veri?.kisiler?.yonetim_gorevlileri?.find(x=>x.kullanici_id===g.kullanici_id)}/>
                {aday && !aday.atanabilir && <p>Kabileli rolü artık etkin değil.</p>}

<p>
  Katılım kaynağı: <strong>
    {g.otomatik_katilim && g.manuel_gorevlendirme
      ? 'Otomatik katılım + manuel görevlendirme'
      : g.otomatik_katilim
        ? 'Otomatik katılım'
        : 'Manuel görevlendirme'}
  </strong>
</p>

{g.manuel_gorevlendirme && (
  <>
    <p>{g.gorev || 'Görev açıklaması yok.'}</p>
    <p>Görevlendirme: {tarihGoster(g.gorevlendirme_at)}</p>
  </>
)}

                {g.hazir_bulundu && <p>Hazırlık onayı: {tarihGoster(g.hazirlik_onay_at)}</p>}

{gorevAcik && aday?.atanabilir && (
  <form
    className="bulusma-yonetim-form"
    onSubmit={e => gorevKaydet(e, g)}
  >
    <label>
      {g.manuel_gorevlendirme
        ? 'Görev açıklamasını düzenle'
        : 'Manuel görev ekle'}
      <GorevMetni
        name="gorev"
        defaultValue={g.gorev ?? ''}
        maxLength={500}
        rows={2}
        disabled={islem}
      />
    </label>
    <TheiaButton type="submit" disabled={islem}>
      {g.manuel_gorevlendirme ? 'Görevi kaydet' : 'Görevlendir'}
    </TheiaButton>
  </form>
)}

                {bagli && <small>Ruh Geçidi oturum geçmişine bağlı; hazır bulunma ve görevden alma kilitli.</small>}
                <div className="bulusma-yonetim-actions">
                  {hazirlikAcik && !bagli && (g.hazir_bulundu || aday?.atanabilir) && <TheiaButton disabled={islem} onClick={() => hazirlikDegistir(g)}>{g.hazir_bulundu ? 'Hazır onayını kaldır' : 'Hazır bulunduğunu onayla'}</TheiaButton>}

{gorevAcik && g.manuel_gorevlendirme && !bagli && !g.hazir_bulundu && (
  <TheiaButton disabled={islem} onClick={() => gorevdenAl(g)}>
    {g.otomatik_katilim
      ? 'Manuel görevi kaldır'
      : 'Görevden al'}
  </TheiaButton>
)}

                </div>
              </article>
            })}</div>}
          </section>
          <section className="bulusma-liste">
            <details><summary>Karar geçmişi</summary>
              {!veri?.gecmis.length && <p>Kayıt yok.</p>}
              {veri?.gecmis.map(h=>{
                const kisi = veri.kisiler?.yonetim_basvurulari?.find(x=>x.basvuru_id===h.basvuru_id)
                const sahibi = basvurular.find(k=>k.id===h.basvuru_id)?.kullanici_id === h.islem_yapan_id
                const tekrar = h.onceki_durum === 'geri_cekildi'
                const islemAdi = tekrar ? (h.yeni_durum==='kabul_edildi' ? 'Yeniden katılım' : 'Yeniden başvuru')
                  : h.yeni_durum==='geri_cekildi' ? (h.onceki_otomatik_kabul ? 'Katılımdan vazgeçme' : 'Başvuruyu geri çekme')
                  : 'Başvuru kararı'
                const yapan = sahibi ? (kisi?.persona_adi || 'Başvuru sahibi')
                  : veri.adaylar.find(x=>x.kullanici_id===h.islem_yapan_id)?.persona_adi || h.islem_yapan_id.slice(0,8)
                return <article key={h.id} className="bulusma-kart">
                <Kimlik kisi={kisi}/>
                <strong>{islemAdi}</strong>
                <p>{BASVURU_ETIKETLERI[h.onceki_durum]} → {BASVURU_ETIKETLERI[h.yeni_durum]} · Revizyon {h.onceki_revizyon} → {h.yeni_revizyon}</p>
                <p>{tarihGoster(h.islem_at)} · İşlemi yapan: {yapan}</p>
                {tekrar && h.onceki_basvuru_at && h.yeni_basvuru_at && <p>Başvuru zamanı: {tarihGoster(h.onceki_basvuru_at)} → {tarihGoster(h.yeni_basvuru_at)}</p>}
                {h.onceki_ret_gerekcesi && <p>Önceki gerekçe: {h.onceki_ret_gerekcesi}</p>}
                {h.ret_gerekcesi && <p>{h.ret_gerekcesi}</p>}
              </article>})}
            </details>
            <h2>Başvurular ({basvurular.length})</h2>
            <div className="bulusma-yonetim-summary">
              <div>Katıldı<strong>{basvurular.filter(k => k.katilim_durumu === 'katildi').length}</strong></div>
              <div>Katılmadı<strong>{basvurular.filter(k => k.katilim_durumu === 'katilmadi').length}</strong></div>
              <div>Katılım sonucu bekleyen<strong>{eksikKatilim}</strong></div>
              {ilkGecisBulusmasi && <div>Geçerli İlk Geçiş<strong>{basvurular.filter(k => k.ilk_gecis_tamamlandi).length}</strong></div>}
            </div>
            {b.durum === 'yayinlandi' && <p>Katılım sonuçları buluşma başladıktan sonra kaydedilir.</p>}
            {ilkGecisBulusmasi && dogrulamaAcik && !kapaliOturumlar.length && <p>İlk Geçiş doğrulaması için en az bir Ruh Geçidi oturumu kapatılmalıdır.</p>}

            <div className="bulusma-yonetim-actions"><label htmlFor="basvuru-filtre">Başvuru durumu</label><select id="basvuru-filtre" value={filtre} onChange={e => setFiltre(e.target.value as BasvuruDurumu | 'tumu')}><option value="tumu">Tümü</option>{(Object.keys(BASVURU_ETIKETLERI) as BasvuruDurumu[]).map(d => <option key={d} value={d}>{BASVURU_ETIKETLERI[d]}</option>)}</select></div>
            {!gorunen.length ? <TheiaEmptyState>Bu duruma uygun başvuru bulunmuyor.</TheiaEmptyState> : <div className="bulusma-kartlar">{gorunen.map(k => {
              const kararAcik = kararDonemi && k.katilim_durumu === 'bekleniyor' && !k.ilk_gecis_tamamlandi && ['beklemede','kabul_edildi','yedek','reddedildi'].includes(k.basvuru_durumu)
              return <article className="bulusma-kart" key={k.id}>
                <div className="bulusma-kart-ust"><span>{rolEtiketi[k.oyuncu_rolu] ?? k.oyuncu_rolu}</span><TheiaStatusBadge>{BASVURU_ETIKETLERI[k.basvuru_durumu]}</TheiaStatusBadge></div>
                <Kimlik kisi={veri?.kisiler?.yonetim_basvurulari?.find(x=>x.basvuru_id===k.id)}/>
                {k.ret_gerekcesi && <p>Ret gerekçesi: {k.ret_gerekcesi}</p>}
                <p>Persona durumu: {k.persona_durumu ? personaEtiketi[k.persona_durumu] ?? k.persona_durumu : '—'}</p>

<p>
  {k.otomatik_kabul ? 'Katılım tarihi' : 'Başvuru tarihi'}: {tarihGoster(k.basvuru_at)}
</p>

{k.otomatik_kabul && (
  <p>
    <TheiaStatusBadge>Otomatik kabul</TheiaStatusBadge>
  </p>
)}

                <p>Katılım: {KATILIM_ETIKETLERI[k.katilim_durumu]}</p>
                <p>Güncel uygunluk: {uygunlukMesaji(k.guncel_kabul_uygunlugu)}</p>
                {k.katilim_onay_at && <p>Katılım onayı: {tarihGoster(k.katilim_onay_at)}</p>}
                {katilimKaydedilebilir(k) && <div className="bulusma-yonetim-actions">
                  <TheiaButton disabled={islem || k.guncel_kabul_uygunlugu !== 'uygun'} onClick={() => katilimKaydet(k, 'katildi')}>Katıldı</TheiaButton>
                  <TheiaButton disabled={islem} onClick={() => katilimKaydet(k, 'katilmadi')}>Katılmadı</TheiaButton>
                </div>}
                {ilkGecisBulusmasi && k.basvuru_durumu === 'kabul_edildi' && <div>
                  <p>İlk Geçiş: <TheiaStatusBadge>{k.ilk_gecis_tamamlandi ? 'Doğrulandı' : 'Geçerli doğrulama yok'}</TheiaStatusBadge></p>
                  {k.ilk_gecis_tamamlandi && <p>Ruh Geçidi oturumu: {tarihGoster(detay.oturumlar.find(o => o.id === k.ilk_gecis_oturum_id)?.acilis_at ?? null)}</p>}
                  {dogrulanabilir(k) && <form className="bulusma-yonetim-form" onSubmit={e => ilkGecisKaydet(e, k)}>
                    <label>Tamamlanan Ruh Geçidi oturumu<select name="oturum" required defaultValue="" disabled={islem}>
                      <option value="" disabled>Oturum seç</option>
                      {kapaliOturumlar.map(o => <option key={o.id} value={o.id}>{tarihGoster(o.acilis_at)} — {tarihGoster(o.kapanis_at)} · {o.id.slice(0, 8)}</option>)}
                    </select></label>
                    <TheiaButton variant="primary" type="submit" disabled={islem}>İlk Geçişi doğrula</TheiaButton>
                  </form>}
                  {veri?.admin && k.ilk_gecis_tamamlandi && k.ilk_gecis_oturum_id && <details><summary>İlk Geçiş doğrulamasını iptal et</summary>
                    <form className="bulusma-yonetim-form" onSubmit={e => ilkGecisIptal(e, k)}>
                      <label>İptal gerekçesi<textarea name="gerekce" required maxLength={2000} rows={3} disabled={islem}/></label>
                      <TheiaButton type="submit" disabled={islem}>Doğrulamayı iptal et</TheiaButton>
                    </form>
                  </details>}
                </div>}

                {kararAcik && <div className="bulusma-yonetim-actions">{kararlar.filter(v=>v!=='beklemede'||k.basvuru_durumu==='reddedildi').map(karar => <TheiaButton key={karar} disabled={islem || karar === k.basvuru_durumu || (karar === 'kabul_edildi' && k.guncel_kabul_uygunlugu !== 'uygun')} onClick={() => degerlendir(k, karar)}>{karar === 'kabul_edildi' ? 'Kabul et' : karar === 'yedek' ? 'Yedeğe al' : 'Beklemeye al'}</TheiaButton>)}</div>}
                {kararAcik && k.basvuru_durumu!=='reddedildi' && <details><summary>Reddet</summary>
                  <form className="bulusma-yonetim-form" onSubmit={e=>{
                    e.preventDefault()
                    degerlendir(k,'reddedildi',String(new FormData(e.currentTarget).get('ret')).trim())
                  }}>
                    <label>Ret gerekçesi (1–2000 karakter)<textarea required name="ret" disabled={islem} maxLength={2000} onInput={e=>e.currentTarget.setCustomValidity(e.currentTarget.value.trim()?'':'Ret gerekçesi boş olamaz.')}/></label>
                    <TheiaButton type="submit" disabled={islem}>Reddet</TheiaButton>
                  </form>
                </details>}
              </article>
            })}</div>}
          </section>
        </> : <p role="alert">Buluşma bulunamadı.</p>}
    </main>
  </div>
}
