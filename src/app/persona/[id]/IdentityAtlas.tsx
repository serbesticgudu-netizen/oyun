'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import PersonaImage from '@/components/persona/PersonaImage'
import { PortalHeader } from '@/components/portal/PortalNavigation'
import { portalFontClass } from '@/components/portal/portalFonts'
import { TheiaButton } from '@/components/ui/TheiaControls'
import { TheiaIcon } from '@/components/ui/TheiaPanel'
import { AtlasFrame, AtlasGallery, AtlasPanel } from './AtlasGalleries'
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
  ['genel-bakis', 'Kimlik Atlası', 'portal'],
  ['oz-kimlik', 'Öz Kimlik', 'persona'],
  ['pusula', 'Varoluşsal Pusula', 'harita'],
  ['arketipler', 'Arketipler', 'oyun-arkadaslari'],
  ['unsurlar', 'Kozmik Unsurlar', 'kozmogenez'],
  ['muhur', 'Persona Mührü', 'kadim-tabletler'],
  ['tezahur', 'Fiziksel Tezahür', 'persona'],
  ['evrim', 'Kimlik Evrimi', 'arsiv'],
] as const

type AtlasSection = (typeof sections)[number][0]

function CoreIdentity({ atlas }: { atlas: Atlas }) {
  return <dl className="atlas-identity">
    {atlas.tur && <div><dt>Tür</dt><dd>{atlas.tur}</dd></div>}
    {atlas.koken && <div><dt>Köken</dt><dd>{atlas.koken}</dd></div>}
    {atlas.kisisel_unvan && <div><dt>Kişisel unvan</dt><dd>{atlas.kisisel_unvan}</dd></div>}
    {atlas.varolus_sozu && <div className="atlas-motto"><dt>Varoluş sözü</dt><dd>{atlas.varolus_sozu}</dd></div>}
  </dl>
}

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
  const [section, setSection] = useState<AtlasSection>('genel-bakis')
  const [identityPortrait, setIdentityPortrait] = useState<string | null>(null)
  const sectionHeading = useRef<HTMLHeadingElement>(null)

  function openSection(next: AtlasSection) {
    setSection(next)
    requestAnimationFrame(() => sectionHeading.current?.focus())
  }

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
        if (!error && data) {
          const { data: identity } = await supabase.from('karakterler')
            .select('kimlik_portresi_url').eq('id', data.persona_id).maybeSingle()
          if (active) setIdentityPortrait(identity?.kimlik_portresi_url ?? null)
        }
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
          <div className="atlas-rail-identity">
            <div className="atlas-medallion">
              <PersonaImage path={identityPortrait} variant="avatar" width={128} height={128} alt=""
                fallback={<TheiaIcon name="persona" />} />
            </div>
            <p>{name}</p>
          </div>
          <nav aria-label="Kimlik Atlası bölümleri">
            {sections.map(([key, label, icon]) => <button type="button" key={key} aria-current={section === key ? 'location' : undefined}
              onClick={() => openSection(key)}><TheiaIcon name={icon} />{label}</button>)}
          </nav>
          <Link href={`/portal/${atlas.persona_id}`}>← Persona Portalı</Link>
        </aside>
        <article className="atlas-content" aria-labelledby="atlas-title" data-section={section}>
          <header className="atlas-title">
            <p>Persona Kimlik Atlası</p>
            <h1 id="atlas-title" ref={sectionHeading} tabIndex={-1}>{section === 'genel-bakis' ? name : sectionTitle}</h1>
          </header>
          <div className="atlas-work">
            <figure className="atlas-exhibit" hidden={section !== 'genel-bakis' && section !== 'tezahur'}>
              <div className="atlas-niche">
                <PersonaImage path={atlas.tam_boy_portre_url} width={480} height={720} alt={`${name} tam boy portresi`}
                  fallback={<p>Tam boy portre eklenmemiş.</p>} />
              </div>
              <figcaption>{section === 'genel-bakis'
                ? <button type="button" onClick={() => openSection('tezahur')}>Fiziksel Tezahür <span aria-hidden="true">↗</span></button>
                : name}</figcaption>
            </figure>

            {section === 'genel-bakis' && <div className="atlas-overview">
              <AtlasPanel title="Varoluşsal Pusula" icon="harita" onOpen={() => openSection('pusula')}>
                <AtlasFrame kind="pusula" compact />
              </AtlasPanel>
              <AtlasPanel title="Öz Kimlik" icon="persona" onOpen={() => openSection('oz-kimlik')}>
                <CoreIdentity atlas={atlas} />
                {atlas.sahip && <TheiaButton onClick={() => { setEditing(true); openSection('oz-kimlik') }}>
                  {atlas.revizyon ? 'Atlası düzenle' : 'Atlası oluştur'}
                </TheiaButton>}
              </AtlasPanel>
              <AtlasPanel title="Persona Mührü" icon="kadim-tabletler" onOpen={() => openSection('muhur')}>
                <AtlasFrame kind="muhur" compact />
              </AtlasPanel>
              <AtlasPanel className="atlas-wide" title="Arketipler Panteonu" icon="oyun-arkadaslari" onOpen={() => openSection('arketipler')}>
                <AtlasGallery kind="archetype" compact />
              </AtlasPanel>
              <AtlasPanel className="atlas-wide" title="Kozmik Unsurlar" icon="kozmogenez" onOpen={() => openSection('unsurlar')}>
                <AtlasGallery kind="element" compact />
              </AtlasPanel>
              <AtlasPanel className="atlas-wide atlas-evolution" title="Kimlik Evrimi" icon="arsiv" onOpen={() => openSection('evrim')} />
            </div>}
            {section === 'oz-kimlik' && <AtlasPanel title="Öz Kimlik" icon="persona">
              <CoreIdentity atlas={atlas} />
              {atlas.sahip && (editing ? <AtlasEditor atlas={atlas} onSaved={reload} />
                : <TheiaButton onClick={() => setEditing(true)}>{atlas.revizyon ? 'Atlası düzenle' : 'Atlası oluştur'}</TheiaButton>)}
            </AtlasPanel>}
            {section === 'tezahur' && atlas.fiziksel_betimleme && <AtlasPanel title="Fiziksel betimleme" icon="persona">
              <p className="atlas-description">{atlas.fiziksel_betimleme}</p>
            </AtlasPanel>}
            {(section === 'pusula' || section === 'muhur') && <AtlasPanel title={sectionTitle} icon="harita">
              <AtlasFrame kind={section} />
            </AtlasPanel>}
            {(section === 'arketipler' || section === 'unsurlar') && <AtlasPanel title={sectionTitle} icon="kozmogenez">
              <AtlasGallery kind={section === 'arketipler' ? 'archetype' : 'element'} />
            </AtlasPanel>}
            {section === 'evrim' && <AtlasPanel title="Kimlik Evrimi" icon="arsiv">
              <p className="atlas-caption">Kimlik evrimi bu aşamada gösterilmiyor.</p>
            </AtlasPanel>}
          </div>
        </article>
      </>}
    </main>
  </div>
}
