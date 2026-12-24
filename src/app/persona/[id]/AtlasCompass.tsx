
'use client'

import {
  useEffect,
  useState,
  type FormEvent,
} from 'react'

import { createClient } from '@/lib/supabase'
import { TheiaButton } from '@/components/ui/TheiaControls'
import CompassDiagram from './CompassDiagram'

import {
  compassAxes,
  compassAxisIds,
  compassPositions,
  compassLabel,
  emptyCompass,
  hasCompassValues,
  isCompassValues,
  type CompassValues,
  type CompassValue,
} from '@/lib/identity/compass'

type CompassData = {
  sahip: boolean
  revizyon: number | null
  pusula: CompassValues | null
  pusula_paylas: boolean | null
}

type Values = {
  compass: CompassValues
  shared: boolean
}

type Draft = {
  base: Values
  values: Values
  revision: number
}

const savedDrafts = new Map<string, Draft>()

function valuesOf(data: CompassData): Values {
  return {
    compass: data.pusula ?? emptyCompass(),
    shared: data.pusula_paylas ?? false,
  }
}

async function readCompass(id: string) {
  const { data, error } = await createClient()
    .rpc('persona_atlas_pusula_oku', { hedef: id })
    .maybeSingle()
    .overrideTypes<CompassData, { merge: false }>()

  if (
    error ||
    !data ||
    (data.pusula !== null &&
      !isCompassValues(data.pusula))
  ) {
    throw new Error('Pusula okunamadı.')
  }

  return data
}

export default function AtlasCompass({
  id,
  onDirty,
  onSaved,
}: {
  id: string
  onDirty: (dirty: boolean) => void
  onSaved: () => void
}) {
  const [data, setData] =
    useState<CompassData | null>(null)

  const [draft, setDraft] =
    useState<Draft | null>(null)

  const [editing, setEditing] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const dirty = !!draft && editing &&
    JSON.stringify(draft.base) !==
    JSON.stringify(draft.values)

  useEffect(() => {
    let active = true

    void readCompass(id)
      .then(value => {
        if (active) setData(value)
      })
      .catch(() => {
        if (active) setError('Pusula yüklenemedi.')
      })

    return () => { active = false }
  }, [id])

  useEffect(() => {
    onDirty(dirty)

    if (editing && draft) {
      if (dirty) savedDrafts.set(id, draft)
      else savedDrafts.delete(id)
    }

    return () => onDirty(false)
  }, [id, dirty, editing, draft, onDirty])

  function openEditor() {
    if (!data?.sahip || data.revizyon === null) return

    const base = valuesOf(data)

    const next = savedDrafts.get(id) ?? {
      base,
      values: base,
      revision: data.revizyon,
    }

    setDraft(next)
    setConflict(next.revision !== data.revizyon)
    setEditing(true)
    setError('')
    setNotice('')
  }

  function changeAxis(
    index: number,
    value: CompassValue,
  ) {
    setDraft(previous => {
      if (!previous) return previous

      const compass = [
        ...previous.values.compass,
      ] as CompassValues

      compass[index] = value

      return {
        ...previous,
        values: {
          compass,
          shared: hasCompassValues(compass)
            && previous.values.shared,
        },
      }
    })
  }

  function cancel() {
    if (dirty && !window.confirm(
      'Kaydedilmemiş pusula taslağını silmek istiyor musun?'
    )) return

    savedDrafts.delete(id)
    setDraft(null)
    setEditing(false)
    setConflict(false)
    setError('')
    setNotice('')
  }

  async function refresh() {
    if (!draft || busy) return

    setBusy(true)
    setError('')

    try {
      const latest = await readCompass(id)

      if (!latest.sahip || latest.revizyon === null) {
        throw new Error('Sahiplik gerekli.')
      }

      setData(latest)

      setDraft({
        base: valuesOf(latest),
        values: draft.values,
        revision: latest.revizyon,
      })

      setConflict(false)
      setNotice(
        'Son sürüm alındı. Sunucudaki pusulayı taslağınla karşılaştır.'
      )
    } catch {
      setError('Son sürüm alınamadı. Taslağın korunuyor.')
    } finally {
      setBusy(false)
    }
  }

  async function save(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!draft || busy || conflict || !dirty) return

    setBusy(true)
    setError('')

    try {
      const { error: saveError } =
        await createClient().rpc(
          'persona_atlas_pusula_kaydet',
          {
            hedef: id,
            beklenen: draft.revision,
            secilen_pusula: draft.values.compass,
            paylas_pusula: draft.values.shared,
          },
        )

      if (saveError?.code === 'PT409') {
        setConflict(true)
        setError(
          'Atlas başka bir oturumda güncellendi. Taslağın korunuyor.'
        )
        return
      }

      if (saveError) {
        if(saveError.message==='THEIA_EVOLUTION_REQUIRED'){
          const {error}=await createClient().rpc('e4_evrim_atlas_sun',{hedef:id,beklenen:draft.revision,atlas:{pusula:draft.values.compass,pusula_paylas:draft.values.shared}})
          if(error)setError(error.message)
          else {savedDrafts.delete(id);setEditing(false);setDraft(null);setNotice('Pusula dönüşümü incelemeye sunuldu.');onSaved()}
          return
        }
        setError('Pusula kaydedilemedi.')
        return
      }

      savedDrafts.delete(id)
      setEditing(false)
      setDraft(null)
      onSaved()

      setData(await readCompass(id))
      setNotice('Varoluş Pusulan kaydedildi.')
    } catch {
      setError(
        'İşlem sonucu doğrulanamadı. Bağlantını kontrol et.'
      )
    } finally {
      setBusy(false)
    }
  }

  if (!data) {
    return error
      ? <p role="alert">{error}</p>
      : <p role="status">Pusula yükleniyor…</p>
  }

  const values = draft?.values

  return (
    <div className="atlas-compass">
      {editing && values ? (
        <form className="atlas-editor" onSubmit={save}>
          <div className="atlas-editor-grid">
            <div className="atlas-editor-fields">
              <fieldset>
                <legend>Varoluşun yedi ekseni</legend>

                <p className="atlas-caption">
                  Burada doğru veya yanlış yönelim yoktur.
                  Her eksen bağımsızdır.
                </p>

                {compassAxisIds.map((axis, index) => (
                  <label
                    className="atlas-field"
                    key={axis}
                  >
                    {compassAxes[axis].name}

                    <select
                      value={values.compass[index] ?? ''}
                      disabled={busy}
                      onChange={event => {
                        const raw = event.target.value

                        changeAxis(
                          index,
                          raw === ''
                            ? null
                            : Number(raw) as CompassValue,
                        )
                      }}
                    >
                      <option value="">
                        Henüz keşfedilmedi
                      </option>

                      {compassPositions.map(position => (
                        <option
                          key={position}
                          value={position}
                        >
                          {compassLabel(axis, position)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}

                <label className="atlas-checkbox">
                  <input
                    type="checkbox"
                    checked={values.shared}
                    disabled={
                      busy ||
                      !hasCompassValues(values.compass)
                    }
                    onChange={event => {
                      const shared = event.target.checked

                      setDraft(previous =>
                        previous && {
                          ...previous,
                          values: {
                            ...previous.values,
                            shared,
                          },
                        }
                      )
                    }}
                  />
                  Pusulamı ziyaretçilerle paylaş
                </label>
              </fieldset>
            </div>

            <aside className="atlas-visitor-preview">
              <h3>Taslak pusulan</h3>

              <CompassDiagram values={values.compass} />

              <div
  className="atlas-compass-visibility"
  data-shared={values.shared}
>
  <span aria-hidden="true">
    {values.shared ? '◉' : '◈'}
  </span>

  <span>
    {values.shared
      ? 'Pusula ziyaretçilere açık olacak.'
      : 'Pusula yalnızca sana görünür olacak.'}
  </span>
</div>

              {notice && (
                <>
                  <h3>Sunucudaki pusula</h3>
                  <CompassDiagram
                    values={valuesOf(data).compass}
                  />
                </>
              )}
            </aside>
          </div>

          {conflict && (
            <TheiaButton
              onClick={refresh}
              disabled={busy}
            >
              Son sürümü al, taslağımı koru
            </TheiaButton>
          )}

          <div className="atlas-editor-actions">
            <TheiaButton
              type="submit"
              variant="primary"
              disabled={busy || conflict || !dirty}
            >
              Pusulamı kaydet
            </TheiaButton>

            <TheiaButton
              onClick={cancel}
              disabled={busy}
            >
              Düzenlemeyi kapat
            </TheiaButton>
          </div>
        </form>
      ) : (
        <>
          {data.pusula &&
          hasCompassValues(data.pusula) ? (
              <div className="atlas-compass-result">
  <div className="atlas-compass-result-visual">
    <CompassDiagram values={data.pusula} />
  </div>

  <dl className="atlas-identity atlas-compass-values">
                {compassAxisIds.map((axis, index) => (
                  <div key={axis}>
                    <dt>{compassAxes[axis].name}</dt>
                    <dd>
                      {compassLabel(
                        axis,
                        data.pusula![index],
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : (
            <p className="atlas-caption">
              Gösterilecek pusula yönelimi yok.
            </p>
          )}

          {data.sahip && (
            <TheiaButton
              onClick={openEditor}
              disabled={busy}
            >
              Pusulamı düzenle
            </TheiaButton>
          )}
        </>
      )}

      {error && <p role="alert">{error}</p>}

      {conflict && !error && (
        <p role="alert">
          Taslak eski bir Atlas sürümüne dayanıyor.
        </p>
      )}

      {notice && <p role="status">{notice}</p>}
    </div>
  )
}
