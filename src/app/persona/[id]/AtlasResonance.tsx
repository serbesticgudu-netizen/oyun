'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase'
import { TheiaButton } from '@/components/ui/TheiaControls'
import { archetypes, archetypeIds, archetypeRoles, elementIds, elements, families, manualStates,
  type Archetype, type ManualState } from '@/lib/identity/catalog'

type Identity = {
  sahip: boolean; revizyon: number | null
  arketipler: (Archetype | null)[]; arketip_paylas: boolean[] | null
  unsurlar: (ManualState | null)[] | null; unsur_paylas: boolean | null
}
type Values = {
  roles: (Archetype | null)[]; sharedRoles: boolean[]
  elements: (ManualState | null)[]; shareElements: boolean
}
type Draft = { base: Values; values: Values; revision: number }
type Section = 'arketipler' | 'unsurlar'

const savedDrafts = new Map<string, Draft>()

function valuesOf(data: Identity): Values {
  return { roles: data.arketipler, sharedRoles: data.arketip_paylas ?? [false, false, false],
    elements: data.unsurlar ?? elementIds.map(() => null), shareElements: data.unsur_paylas ?? false }
}

async function readIdentity(id: string) {
  const { data, error } = await createClient().rpc('persona_atlas_rezonans_oku', { hedef: id })
    .maybeSingle().overrideTypes<Identity, { merge: false }>()
  if (error || !data) throw new Error('Atlas okunamadı.')
  return data
}

function summary(values: Values, section: Section, preview: boolean) {
  if (section === 'arketipler') return archetypeRoles.flatMap((label, i) => {
    const role = values.roles[i]
    return role && (!preview || values.sharedRoles[i]) ? [[label, archetypes[role][0]]] : []
  })
  if (preview && !values.shareElements) return []
  return elementIds.flatMap((key, i) => {
    const state = values.elements[i]
    return state ? [[elements[key][1], manualStates[state]]] : []
  })
}

function Summary({ entries, empty }: { entries: string[][]; empty: string }) {
  return entries.length ? <dl className="atlas-identity">
    {entries.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
  </dl> : <p className="atlas-caption">{empty}</p>
}

export default function AtlasResonance({ id, section, onDirty, onSaved }: { id: string; section: Section; onDirty: (dirty: boolean) => void; onSaved: () => void }) {
  const [data, setData] = useState<Identity | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [conflict, setConflict] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const key = id + ':' + section
  const dirty = !!draft && editing && JSON.stringify(draft.values) !== JSON.stringify(draft.base)

  useEffect(() => {
    let active = true
    void readIdentity(id).then(value => { if (active) setData(value) })
      .catch(() => { if (active) setError('Rezonans bilgileri yüklenemedi.') })
    return () => { active = false }
  }, [id])

  useEffect(() => {
    onDirty(dirty)
    if (editing && draft) {
      if (dirty) savedDrafts.set(key, draft)
      else savedDrafts.delete(key)
    }
    return () => onDirty(false)
  }, [dirty, draft, editing, key, onDirty])

  function openEditor() {
    if (!data?.sahip || data.revizyon === null) return
    const base = valuesOf(data)
    const next = savedDrafts.get(key) ?? { base, values: base, revision: data.revizyon }
    setDraft(next)
    setConflict(next.revision !== data.revizyon)
    setEditing(true)
  }

  function change(values: Values) {
    setDraft(prev => prev && { ...prev, values })
  }

  function cancel() {
    if (dirty && !window.confirm('Kaydedilmemiş taslağı silip düzenlemeyi kapatmak istiyor musun?')) return
    savedDrafts.delete(key)
    setEditing(false)
    setError('')
    setNotice('')
  }

  async function refresh() {
    if (!draft) return
    setBusy(true)
    setError('')
    try {
      const latest = await readIdentity(id)
      if (!latest.sahip || latest.revizyon === null) throw new Error('Sahiplik gerekli.')
      const base = valuesOf(latest)
      const values = section === 'arketipler'
        ? { ...base, roles: base.roles.map((value, i) => draft.values.roles[i] !== draft.base.roles[i]
             || draft.values.sharedRoles[i] !== draft.base.sharedRoles[i] ? draft.values.roles[i] : value),
            sharedRoles: base.sharedRoles.map((value, i) => draft.values.roles[i] !== draft.base.roles[i]
             || draft.values.sharedRoles[i] !== draft.base.sharedRoles[i] ? draft.values.sharedRoles[i] : value) }
        // A section-level sharing choice belongs to the entire local set.
        : { ...base, elements: draft.values.elements, shareElements: draft.values.shareElements }
      setData(latest)
      setDraft({ base, values, revision: latest.revizyon })
      setConflict(false)
      setNotice('Son sürüm alındı. Taslağını sunucudaki değerlerle karşılaştırıp kaydedebilirsin.')
    } catch {
      setError('Güncel sürüm alınamadı. Taslağın korunuyor.')
    } finally {
      setBusy(false)
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || busy || conflict || !dirty) return
    const v = draft.values
    const roles = v.roles.filter(Boolean)
    if (new Set(roles).size !== roles.length) {
      setError('Aynı arketip birden fazla rolü dolduramaz.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const { error } = await createClient().rpc('persona_atlas_rezonans_kaydet', {
        hedef: id, beklenen: draft.revision, secilen_arketipler: v.roles,
        paylas_arketipler: v.sharedRoles, secilen_unsurlar: v.elements, paylas_unsurlar: v.shareElements,
      })
      if (error?.code === 'PT409') {
        setConflict(true)
        setError('Atlas başka bir oturumda güncellendi. Taslağın korunuyor.')
      } else if (error?.message==='THEIA_EVOLUTION_REQUIRED') {
        const {error: pending}=await createClient().rpc('e4_evrim_atlas_sun',{hedef:id,beklenen:draft.revision,atlas:{arketipler:v.roles,arketip_paylas:v.sharedRoles,unsurlar:v.elements,unsur_paylas:v.shareElements}})
        if(pending)setError(pending.message)
        else {savedDrafts.delete(key);setEditing(false);onSaved();setData(await readIdentity(id));setNotice('Dönüşüm incelemeye sunuldu.')}
      } else if (error) {
        setError('Seçimler kaydedilemedi. Alanları kontrol edip tekrar dene.')
      } else {
        savedDrafts.delete(key)
        setEditing(false)
        onSaved()
        setData(await readIdentity(id))
        setNotice('Seçimlerin kaydedildi.')
      }
    } catch {
      setError('Atlas durumu alınamadı. Bağlantını kontrol et.')
    } finally {
      setBusy(false)
    }
  }

  if (!data) return error ? <p role="alert">{error}</p> : <p role="status">Rezonans bilgileri yükleniyor…</p>
  const values = draft?.values
  return <div className="atlas-resonance">
    {editing && values ? <form className="atlas-editor" onSubmit={save}>
      <div className="atlas-editor-grid">
        <div className="atlas-editor-fields">
          {section === 'arketipler' ? archetypeRoles.map((label, i) => <fieldset key={label}>
            <legend>{label}</legend>
            <label className="atlas-field">Arketip seç
              <select aria-label={label} value={values.roles[i] ?? ''} disabled={busy} onChange={event => {
                const value = event.target.value as Archetype | ''
                change({ ...values, roles: values.roles.map((old, index) => index === i ? value || null : old),
                  sharedRoles: values.sharedRoles.map((old, index) => index === i && !value ? false : old) })
              }}>
                <option value="">Henüz belirlenmedi</option>
                {archetypeIds.map(key => <option key={key} value={key}>{archetypes[key][0]} · {families[archetypes[key][1]]}</option>)}
              </select>
            </label>
            <label className="atlas-checkbox"><input type="checkbox" checked={values.sharedRoles[i]} disabled={busy || !values.roles[i]}
              onChange={event => change({ ...values, sharedRoles: values.sharedRoles.map((old, index) => index === i ? event.target.checked : old) })} />
              {label} rolünü ziyaretçilerle paylaş</label>
          </fieldset>) : <fieldset>
            <legend>Manuel unsur durumları</legend>
            {elementIds.map((key, i) => <label className="atlas-field" key={key}>{elements[key][1]}
              <select value={values.elements[i] ?? ''} disabled={busy} onChange={event => change({ ...values,
                elements: values.elements.map((old, index) => index === i ? (event.target.value as ManualState | '') || null : old) })}>
                <option value="">Henüz belirlenmedi</option>
                {Object.entries(manualStates).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>)}
            <label className="atlas-checkbox"><input type="checkbox" checked={values.shareElements} disabled={busy}
              onChange={event => change({ ...values, shareElements: event.target.checked })} />
              Unsur durumlarını ziyaretçilerle paylaş</label>
          </fieldset>}
        </div>
        <aside className="atlas-visitor-preview" aria-label="Ziyaretçi görünümü önizlemesi">
          <h3>Ziyaretçi görünümü</h3>
          <Summary entries={summary(values, section, true)} empty="Taslakta paylaşılacak seçim yok." />
          {notice && <><h4>Sunucudaki seçimler</h4>
            <Summary entries={summary(valuesOf(data), section, false)} empty="Sunucuda seçim yok." /></>}
        </aside>
      </div>
      {conflict && <TheiaButton onClick={refresh} disabled={busy}>Son sürümü al, taslağımı koru</TheiaButton>}
      <div className="atlas-editor-actions">
        <TheiaButton type="submit" variant="primary" disabled={busy || conflict || !dirty}>Seçimleri kaydet</TheiaButton>
        <TheiaButton onClick={cancel} disabled={busy}>Düzenlemeyi kapat</TheiaButton>
      </div>
    </form> : <>
      <h3>{section === 'arketipler' ? 'Persona arketipleri' : 'Persona unsur durumları'}</h3>
      <Summary entries={summary(valuesOf(data), section, false)} empty="Gösterilecek seçim yok." />
      {data.sahip && <TheiaButton onClick={openEditor} disabled={busy}>
        {section === 'arketipler' ? 'Arketiplerimi düzenle' : 'Unsur durumlarımı düzenle'}
      </TheiaButton>}
    </>}
    {error && <p role="alert">{error}</p>}
    {conflict && !error && <p role="alert">Taslak daha eski bir Atlas sürümüne dayanıyor.</p>}
    {notice && <p role="status">{notice}</p>}
  </div>
}
