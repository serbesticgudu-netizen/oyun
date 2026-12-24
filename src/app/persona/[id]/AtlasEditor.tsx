'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase'
import { TheiaButton } from '@/components/ui/TheiaControls'

const fields = [
  ['kisisel_unvan', 'unvan_paylas', 'Kişisel unvan', 80, 'Personanın kendisi için seçtiği hitap. Resmî yönetim unvanı veya sistem yetkisi vermez.'],
  ['varolus_sozu', 'soz_paylas', 'Varoluş sözü', 240, 'Personanın kendine hatırlatmak istediği kısa bir söz.'],
  ['fiziksel_betimleme', 'betimleme_paylas', 'Fiziksel betimleme', 2000, 'Personanın görünüşünü, duruşunu veya ayırt edici ayrıntılarını kendi sözlerinle anlat.'],
] as const

type Field = (typeof fields)[number]
type Values = Record<Field[0], string> & Record<Field[1], boolean>
export type AtlasEditable = { persona_id: string; sahip: boolean; revizyon: number | null }
  & Record<Field[0], string | null> & Record<Field[1], boolean | null>
type Draft = { base: Values; values: Values; revision: number }

// A private draft stays in this tab's memory across Next.js navigation.
const drafts = new Map<string, Draft>()

function valuesFrom(atlas: AtlasEditable): Values {
  return {
    kisisel_unvan: atlas.kisisel_unvan ?? '', unvan_paylas: atlas.unvan_paylas ?? false,
    varolus_sozu: atlas.varolus_sozu ?? '', soz_paylas: atlas.soz_paylas ?? false,
    fiziksel_betimleme: atlas.fiziksel_betimleme ?? '', betimleme_paylas: atlas.betimleme_paylas ?? false,
  }
}

function shared(values: Values, [text, flag]: Field) {
  return values[flag] && Boolean(values[text].trim())
}

function changed(a: Values, b: Values) {
  return fields.some(field => a[field[0]].trim() !== b[field[0]].trim() || shared(a, field) !== shared(b, field))
}

export default function AtlasEditor({ atlas, onSaved, onCancel, onDirty }: {
  atlas: AtlasEditable; onSaved: () => void; onCancel: () => void; onDirty: (value: boolean) => void
}) {
  const [draft, setDraft] = useState<Draft>(() => {
    const base = valuesFrom(atlas)
    return drafts.get(atlas.persona_id) ?? { base, values: base, revision: atlas.revizyon ?? 0 }
  })
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState(draft.revision !== atlas.revizyon)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [overlaps, setOverlaps] = useState<Field[]>([])
  const dirty = changed(draft.base, draft.values)

  useEffect(() => {
    onDirty(dirty)
    if (dirty) drafts.set(atlas.persona_id, draft)
    else drafts.delete(atlas.persona_id)
    return () => onDirty(false)
  }, [atlas.persona_id, dirty, draft, onDirty])

  function change<K extends keyof Values>(key: K, value: Values[K]) {
    setDraft(prev => ({ ...prev, values: { ...prev.values, [key]: value } }))
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || conflict || !dirty) return
    const { values } = draft
    setBusy(true)
    setError('')
    try {
      const { error } = await createClient().rpc('persona_atlas_kaydet', {
        hedef: atlas.persona_id, beklenen: draft.revision,
        unvan: values.kisisel_unvan, soz: values.varolus_sozu, betimleme: values.fiziksel_betimleme,
        paylas_unvan: shared(values, fields[0]), paylas_soz: shared(values, fields[1]),
        paylas_betimleme: shared(values, fields[2]),
      })
      if (error?.message === 'THEIA_EVOLUTION_REQUIRED') {
        const { error: pending } = await createClient().rpc('e4_evrim_atlas_sun', {
          hedef: atlas.persona_id, beklenen: draft.revision,
          atlas: { kisisel_unvan: values.kisisel_unvan || null, varolus_sozu: values.varolus_sozu || null,
            fiziksel_betimleme: values.fiziksel_betimleme || null, unvan_paylas: shared(values, fields[0]), soz_paylas: shared(values, fields[1]), betimleme_paylas: shared(values, fields[2]) },
        })
        if (pending) setError(pending.message)
        else { drafts.delete(atlas.persona_id); setMessage('Dönüşüm incelemeye sunuldu. Etkin Atlas korunuyor.'); onSaved() }
      } else if (!error) {
        drafts.delete(atlas.persona_id)
        onSaved()
      } else if (error.code === 'PT409') {
        setConflict(true)
        setError('Atlas başka bir oturumda güncellendi. Yazdıkların ve paylaşım seçimlerin taslakta duruyor.')
      } else setError('Atlas kaydedilemedi. Alan sınırlarını kontrol edip tekrar dene.')
    } catch {
      setError('Atlas kaydedilemedi. Bağlantını kontrol edip tekrar dene.')
    } finally {
      setBusy(false)
    }
  }

  async function refreshKeepingDraft() {
    setBusy(true)
    setError('')
    try {
      const { data, error } = await createClient().rpc('persona_atlas_oku', { hedef: atlas.persona_id })
        .maybeSingle().overrideTypes<AtlasEditable, { merge: false }>()
      if (error || !data?.sahip || data.revizyon === null) {
        setError('Güncel sürüm alınamadı. Taslağın korunuyor.')
        return
      }
      const base = valuesFrom(data)
      const values = { ...base }
      const overlaps = fields.filter(([text, flag]) => {
        const edited = draft.values[text] !== draft.base[text] || draft.values[flag] !== draft.base[flag]
        if (!edited) return false
        // Keep the visibility choice attached to its draft content.
        values[text] = draft.values[text]
        values[flag] = draft.values[flag]
        return (base[text] !== draft.base[text] || base[flag] !== draft.base[flag])
          && (values[text] !== base[text] || values[flag] !== base[flag])
      })
      setDraft({ base, values, revision: data.revizyon })
      setOverlaps(overlaps)
      setConflict(false)
      setMessage('Son sürüm alındı. Taslağını ve paylaşım seçimlerini gözden geçirdikten sonra kaydedebilirsin.')
    } catch {
      setError('Güncel sürüm alınamadı. Taslağın korunuyor.')
    } finally {
      setBusy(false)
    }
  }

  function cancel() {
    if (dirty && !window.confirm('Kaydedilmemiş taslağı silip düzenlemeyi kapatmak istiyor musun?')) return
    drafts.delete(atlas.persona_id)
    onCancel()
  }

  const preview = fields.filter(field => shared(draft.values, field))

  return <form className="atlas-editor" onSubmit={save}>
    <div className="atlas-editor-heading">
      <h3>Kimliğimi Düzenle</h3>
      <p>Her alanı kendi sözlerinle biçimlendir. Paylaşım kararını alan bazında verebilirsin.</p>
    </div>
    <div className="atlas-editor-grid">
      <div className="atlas-editor-fields">
        {fields.map(([value, flag, label, limit, help], index) => <fieldset key={value}>
          <legend>{label}</legend>
          <p id={`atlas-help-${value}`}>{help}</p>
          <textarea aria-label={label} aria-describedby={`atlas-help-${value}`} rows={index === 0 ? 1 : index === 1 ? 2 : 4}
            maxLength={limit} value={draft.values[value]} disabled={busy} onChange={event => change(value, event.target.value)} />
          <div className="atlas-visibility">
            <label className="atlas-checkbox">
              <input type="checkbox" checked={draft.values[flag]} disabled={busy} onChange={event => change(flag, event.target.checked)} />
              {label} alanını ziyaretçilerle paylaş
            </label>
            <span>{!draft.values[value].trim() ? 'Boş alan' : draft.values[flag] ? 'Taslakta paylaşılıyor' : 'Özel'}</span>
          </div>
        </fieldset>)}
      </div>
      <aside className="atlas-visitor-preview" aria-label="Ziyaretçi görünümü önizlemesi">
        <h3>Ziyaretçi görünümü</h3>
        <p>Kaydedilmemiş önizleme. Onaylı personanı ziyaret edebilen oyuncular yalnızca burada görünen Atlas alanlarını okuyabilir.</p>
        {preview.length ? <dl className="atlas-identity">
          {preview.map(([value, , label]) => <div key={value}><dt>{label}</dt><dd>{draft.values[value].trim()}</dd></div>)}
        </dl> : <p>Taslakta paylaşılacak kimlik bilgisi yok.</p>}
      </aside>
    </div>
    {error && <p role="alert">{error}</p>}
    {!error && conflict && <p role="alert">Saklanan taslağın sunucudaki sürümden daha eski.</p>}
    {message && <p role="status">{message}</p>}
    {overlaps.length > 0 && <ul className="atlas-conflict-values" aria-label="Sunucuda da değişen alanlar">
      {overlaps.map(([value, flag, label]) => <li key={value}>
        <strong>{label} · Sunucudaki değer</strong>
        <p>{draft.base[value] || 'Alan boş.'} · {draft.base[flag] ? 'Paylaşılıyor' : 'Özel'}</p>
      </li>)}
    </ul>}
    <div className="atlas-editor-actions">
      {conflict ? <TheiaButton disabled={busy} onClick={refreshKeepingDraft}>Son sürümü al, taslağımı koru</TheiaButton>
        : <TheiaButton type="submit" variant="primary" disabled={busy || !dirty}>{busy ? 'Kaydediliyor…' : 'Atlası kaydet'}</TheiaButton>}
      <TheiaButton disabled={busy} onClick={cancel}>Düzenlemeyi kapat</TheiaButton>
      {!dirty && !conflict && <p>Kaydedilecek değişiklik yok.</p>}
    </div>
  </form>
}
