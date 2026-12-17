'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState, type FormEvent } from 'react'
import PersonaImage from '@/components/persona/PersonaImage'
import { PortalHeader } from '@/components/portal/PortalNavigation'
import { portalFontClass } from '@/components/portal/portalFonts'
import { TheiaButton, TheiaEmptyState } from '@/components/ui/TheiaControls'
import { TheiaPanel } from '@/components/ui/TheiaPanel'
import { createClient } from '@/lib/supabase'
import '@/styles/theme.css'
import '@/styles/portal-v2.css'
import './atlas.css'

type Atlas = {
  persona_id: string
  karakter_adi: string | null
  tur: string | null
  koken: string | null
  tam_boy_portre_url: string | null
  sahip: boolean
  revizyon: number | null
  kisisel_unvan: string | null
  varolus_sozu: string | null
  fiziksel_betimleme: string | null
  unvan_paylas: boolean | null
  soz_paylas: boolean | null
  betimleme_paylas: boolean | null
}

const sections = [
  ['genel-bakis', 'Kimlik Atlası'],
  ['pusula', 'Varoluşsal Pusula'],
  ['arketipler', 'Arketipler'],
  ['unsurlar', 'Kozmik Unsurlar'],
  ['muhur', 'Persona Mührü'],
  ['tezahur', 'Fiziksel Tezahür'],
  ['evrim', 'Kimlik Evrimi'],
] as const

const fields = [
  ['kisisel_unvan', 'unvan_paylas', 'Kişisel unvan', 80],
  ['varolus_sozu', 'soz_paylas', 'Varoluş sözü', 240],
  ['fiziksel_betimleme', 'betimleme_paylas', 'Fiziksel betimleme', 2000],
] as const

function AtlasEditor({ atlas, onSaved }: { atlas: Atlas; onSaved: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const { error } = await createClient().rpc('persona_atlas_kaydet', {
        hedef: atlas.persona_id,
        beklenen: atlas.revizyon,
        unvan: form.get('kisisel_unvan'),
        soz: form.get('varolus_sozu'),
        betimleme: form.get('fiziksel_betimleme'),
        paylas_unvan: form.has('unvan_paylas'),
        paylas_soz: form.has('soz_paylas'),
        paylas_betimleme: form.has('betimleme_paylas'),
      })
      if (!error) onSaved()
      else if (error.code === 'PT409') {
        setConflict(true)
        setError('Atlas başka bir oturumda güncellendi. Yeni sürümü açmadan önce taslağını kopyalayabilirsin.')
      } else setError('Atlas kaydedilemedi. Alan sınırlarını kontrol edip tekrar dene.')
    } catch {
      setError('Atlas kaydedilemedi. Bağlantını kontrol edip tekrar dene.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="atlas-editor" onSubmit={save}>
    <p>Her alanı ayrı ayrı paylaşabilirsin. Başlangıçta tüm alanlar özeldir.</p>
    {fields.map(([value, shared, label, limit]) => <div key={value}>
      <label className="atlas-field">
        {label}
        <textarea name={value} rows={value === 'kisisel_unvan' ? 1 : 3} maxLength={limit} defaultValue={atlas[value] ?? ''} disabled={busy} />
      </label>
      <label className="atlas-checkbox">
        <input type="checkbox" name={shared} defaultChecked={atlas[shared] ?? false} disabled={busy} />
        {label} alanını ziyaretçilerle paylaş
      </label>
    </div>)}
    {error && <p role="alert">{error}</p>}
    {conflict
      ? <TheiaButton onClick={onSaved}>Güncel sürümü aç</TheiaButton>
      : <TheiaButton type="submit" variant="primary" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Atlası kaydet'}</TheiaButton>}
  </form>
}

export default function IdentityAtlas({ id }: { id: string | null }) {
  const [atlas, setAtlas] = useState<Atlas | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error' | 'login'>('loading')
  const [request, setRequest] = useState(0)
  const [editing, setEditing] = useState(false)
  const [section, setSection] = useState<(typeof sections)[number][0]>('genel-bakis')

  useEffect(() => {
    let active = true
    async function load() {
      if (!id) { setStatus('missing'); return }
      const supabase = createClient()
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (!active) return
        if (!user) { setStatus(authError && authError.status !== 401 && authError.name !== 'AuthSessionMissingError' ? 'error' : 'login'); return }
        const { data, error } = await supabase.rpc('persona_atlas_oku', { hedef: id })
          .maybeSingle().overrideTypes<Atlas, { merge: false }>()
        if (!active) return
        setAtlas(data)
        setStatus(error ? 'error' : data ? 'ready' : 'missing')
      } catch {
        if (active) setStatus('error')
      }
    }
    void load()
    return () => { active = false }
  }, [id, request])

  function reload() {
    setEditing(false)
    setStatus('loading')
    setRequest(value => value + 1)
  }

  const sectionTitle = sections.find(([key]) => key === section)?.[1] ?? 'Kimlik Atlası'
  const name = atlas?.karakter_adi?.trim() || 'İsimsiz persona'

  return <div data-theia-theme="portal" className={`theia-portal-v2 atlas-shell ${portalFontClass}`}>
    {status !== 'login' && <PortalHeader visitor activePortal={false} unread={0} onLogout={() => undefined} />}
    <main className="atlas-layout">
      {status === 'loading' && <p role="status">Kimlik Atlası yükleniyor…</p>}
      {status === 'login' && <p>Kimlik Atlası’nı görmek için <Link href="/giris">giriş yap</Link>.</p>}
      {status === 'missing' && <p>Kimlik Atlası bulunamadı veya erişime açık değil.</p>}
      {status === 'error' && <div><p role="alert">Kimlik Atlası yüklenemedi.</p><TheiaButton onClick={reload}>Tekrar dene</TheiaButton></div>}
      {status === 'ready' && atlas && <>
        <aside className="atlas-rail">
          <nav aria-label="Kimlik Atlası bölümleri">
            {sections.map(([key, label]) => <TheiaButton key={key} aria-pressed={section === key}
              onClick={() => setSection(key)}>{label}</TheiaButton>)}
          </nav>
          <Link href={`/portal/${atlas.persona_id}`}>Persona Portalı</Link>
        </aside>
        <article className={section === 'tezahur' ? "atlas-content atlas-physical" : "atlas-content"} aria-label={sectionTitle}>
          <header className="atlas-title"><p>Kimlik Atlası</p><h1>{name}</h1></header>
          {section === 'genel-bakis' ? <TheiaPanel title="Öz Kimlik" icon="persona" action={atlas.sahip && !editing &&
            <TheiaButton className="theia-panel-action" onClick={() => setEditing(true)}>
              {atlas.revizyon ? 'Atlası düzenle' : 'Atlası oluştur'}
            </TheiaButton>}>
            <dl className="atlas-identity">
              {atlas.tur && <div><dt>Tür</dt><dd>{atlas.tur}</dd></div>}
              {atlas.koken && <div><dt>Köken</dt><dd>{atlas.koken}</dd></div>}
              {atlas.kisisel_unvan && <div><dt>Kişisel unvan</dt><dd>{atlas.kisisel_unvan}</dd></div>}
              {atlas.varolus_sozu && <div><dt>Varoluş sözü</dt><dd>{atlas.varolus_sozu}</dd></div>}
            </dl>
            {editing && atlas.sahip ? <AtlasEditor atlas={atlas} onSaved={reload} /> :
              !atlas.kisisel_unvan && !atlas.varolus_sozu && <TheiaEmptyState>{atlas.sahip ? 'Henüz ek kimlik bilgisi belirlenmedi.' : 'Paylaşılan ek kimlik bilgisi yok.'}</TheiaEmptyState>}
          </TheiaPanel> : section === 'tezahur' ? <TheiaPanel title={sectionTitle} icon="persona">
            <div className={atlas.tam_boy_portre_url ? "atlas-manifestation atlas-niche" : "atlas-manifestation"}>
              <PersonaImage path={atlas.tam_boy_portre_url} width={480} height={720} alt={`${name} tam boy portresi`}
                fallback={<TheiaEmptyState>Tam boy portre eklenmemiş.</TheiaEmptyState>} />
            </div>
            {atlas.fiziksel_betimleme && <p className="atlas-description">{atlas.fiziksel_betimleme}</p>}
          </TheiaPanel> : <TheiaPanel title={sectionTitle}>
            {(section === 'pusula' || section === 'muhur') && <Image className="atlas-frame" unoptimized width={320} height={320} alt=""
              src={`/theia/ui/identity-atlas/${section === 'pusula' ? 'existential-compass-frame' : 'persona-seal-frame'}-640w.webp`} />}
            <TheiaEmptyState>Bu bölüm henüz kullanıma açık değil.</TheiaEmptyState>
          </TheiaPanel>}
        </article>
      </>}
    </main>
  </div>
}
