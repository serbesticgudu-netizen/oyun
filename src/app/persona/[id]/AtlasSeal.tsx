
'use client'

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'

import { createClient } from '@/lib/supabase'
import { TheiaButton } from '@/components/ui/TheiaControls'

import SealRenderer from './SealRenderer'
import SealWorkshop from './SealWorkshop'

import {
  createSealDraft,
  isSealComposition,
  sealsEqual,
  sealSymbols,
  sealFrames,
  sealMaterials,
  sealAccents,
  sealCosmicMarks,
  sealLayouts,
  type SealComposition,
} from '@/lib/identity/seal'

type SealData = {
  sahip: boolean
  revizyon: number | null
  muhur: SealComposition | null
  muhur_paylas: boolean | null
}

type Values = {
  seal: SealComposition | null
  shared: boolean
}

type Draft = {
  base: Values
  values: Values
  revision: number
}

const savedDrafts = new Map<string, Draft>()

function valuesOf(data: SealData): Values {
  return {
    seal: data.muhur,
    shared: data.muhur_paylas === true,
  }
}

function valuesEqual(
  first: Values,
  second: Values,
): boolean {
  return (
    sealsEqual(first.seal, second.seal) &&
    first.shared === second.shared
  )
}

async function readSeal(id: string) {
  const { data, error } = await createClient()
    .rpc('persona_atlas_muhur_oku', {
      hedef: id,
    })
    .maybeSingle()
    .overrideTypes<SealData, { merge: false }>()

  if (
    error ||
    !data ||
    (
      data.muhur !== null &&
      !isSealComposition(data.muhur)
    )
  ) {
    throw new Error('Mühür okunamadı.')
  }

  return data
}

export default function AtlasSeal({
  id,
  onDirty,
  onSaved,
}: {
  id: string
  onDirty: (dirty: boolean) => void
  onSaved: () => void
}) {
  const [data, setData] =
    useState<SealData | null>(null)

  const [draft, setDraft] =
    useState<Draft | null>(null)

  const [editing, setEditing] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [accountId, setAccountId] =
    useState<string | null>(null)

  const mounted = useRef(false)
  const operation = useRef(false)

  const draftKey = accountId
    ? `${accountId}:${id}`
    : null

  const dirty =
    editing &&
    draft !== null &&
    !valuesEqual(draft.base, draft.values)

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const client = createClient()

        const { data: authData, error: authError } =
          await client.auth.getUser()

        if (authError || !authData.user) {
          throw new Error('Oturum gerekli.')
        }

        const result = await readSeal(id)

        if (!active) return

        setAccountId(authData.user.id)
        setData(result)
      } catch {
        if (active) {
          setError('Persona Mührü yüklenemedi.')
        }
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    onDirty(dirty || busy)

    if (draftKey && editing && draft) {
      if (dirty) {
        savedDrafts.set(draftKey, draft)
      } else {
        savedDrafts.delete(draftKey)
      }
    }

    return () => onDirty(false)
  }, [
    draftKey,
    draft,
    editing,
    dirty,
    busy,
    onDirty,
  ])

  function openEditor() {
    if (
      !data?.sahip ||
      data.revizyon === null ||
      !draftKey ||
      operation.current
    ) return

    const base = valuesOf(data)

    const next = savedDrafts.get(draftKey) ?? {
      base,
      values: {
        seal: base.seal ?? createSealDraft(),
        shared: base.shared,
      },
      revision: data.revizyon,
    }

    setDraft(next)
    setConflict(next.revision !== data.revizyon)
    setEditing(true)
    setError('')
    setNotice('')
  }

  function updateValues(patch: Partial<Values>) {
    if (operation.current) return

    setDraft(previous => {
      if (!previous) return previous

      const values = {
        ...previous.values,
        ...patch,
      }

      if (values.seal === null) {
        values.shared = false
      }

      return {
        ...previous,
        values,
      }
    })
  }

  function removeSeal() {
    if (operation.current) return

    if (!window.confirm(
      'Mührünü kaldırmak istiyor musun? Bu değişiklik kaydettiğinde uygulanacak.'
    )) return

    updateValues({
      seal: null,
      shared: false,
    })
  }

  function cancel() {
    if (operation.current) return

    if (
      dirty &&
      !window.confirm(
        'Kaydedilmemiş mühür taslağını silmek istiyor musun?'
      )
    ) return

    if (draftKey) {
      savedDrafts.delete(draftKey)
    }

    setDraft(null)
    setEditing(false)
    setConflict(false)
    setError('')
    setNotice('')
  }

  async function refresh() {
    if (
      !draft ||
      !draftKey ||
      operation.current
    ) return

    operation.current = true
    setBusy(true)
    setError('')

    try {
      const latest = await readSeal(id)

      if (
        !latest.sahip ||
        latest.revizyon === null
      ) {
        throw new Error('Sahiplik gerekli.')
      }

      const server = valuesOf(latest)

      const localSealChanged = !sealsEqual(
        draft.base.seal,
        draft.values.seal,
      )

      const serverSealChanged = !sealsEqual(
        draft.base.seal,
        server.seal,
      )

      const sharingChanged =
        draft.base.shared !== server.shared

      const seal = localSealChanged
        ? draft.values.seal
        : server.seal

      // A conflict must never silently publish a seal.
      const shared =
        seal !== null &&
        !sharingChanged &&
        !serverSealChanged &&
        draft.values.shared

      const next: Draft = {
        base: server,
        values: {
          seal,
          shared,
        },
        revision: latest.revizyon,
      }

      if (!valuesEqual(next.base, next.values)) {
        savedDrafts.set(draftKey, next)
      } else {
        savedDrafts.delete(draftKey)
      }

      if (!mounted.current) return

      setData(latest)
      setDraft(next)
      setConflict(false)

      setNotice(
        serverSealChanged || sharingChanged
          ? 'Sunucudaki mühür veya paylaşım tercihi değişmiş. Taslağını son sürümle karşılaştır. Paylaşım yeniden onaylanmalı.'
          : 'Son Atlas sürümü alındı. Taslağın korunuyor.'
      )
    } catch {
      if (mounted.current) {
        setError(
          'Son sürüm alınamadı. Taslağın korunuyor.'
        )
      }
    } finally {
      operation.current = false

      if (mounted.current) {
        setBusy(false)
      }
    }
  }

  async function save(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (
      !draft ||
      !draftKey ||
      !dirty ||
      conflict ||
      operation.current ||
      !data?.sahip
    ) return

    if (
      draft.values.seal !== null &&
      !isSealComposition(draft.values.seal)
    ) {
      setError('Mühür kompozisyonu geçersiz.')
      return
    }

    operation.current = true
    setBusy(true)
    setError('')

    const submitted = draft

    try {
      const {
        data: revision,
        error: saveError,
      } = await createClient().rpc(
        'persona_atlas_muhur_kaydet',
        {
          hedef: id,
          beklenen: submitted.revision,
          secilen_muhur: submitted.values.seal,
          paylas_muhur: submitted.values.shared,
        },
      )

      if (saveError?.code === 'PT409') {
        if (mounted.current) {
          setConflict(true)
          setError(
            'Atlas başka bir oturumda güncellendi. Taslağın korunuyor.'
          )
        }

        return
      }

      if (saveError) {
        if(saveError.message==='THEIA_EVOLUTION_REQUIRED'){
          const {error}=await createClient().rpc('e4_evrim_atlas_sun',{hedef:id,beklenen:submitted.revision,atlas:{muhur:submitted.values.seal,muhur_paylas:submitted.values.seal!==null&&submitted.values.shared}})
          if(mounted.current){
            if(error)setError(error.message)
            else {savedDrafts.delete(draftKey);setEditing(false);setDraft(null);setNotice('Mühür dönüşümü incelemeye sunuldu.');onSaved()}
          }
          return
        }
        if (mounted.current) {
          setError('Mühür kaydedilemedi.')
        }

        return
      }

      if (
        typeof revision !== 'number' ||
        !Number.isInteger(revision)
      ) {
        throw new Error('Geçersiz revizyon.')
      }

      savedDrafts.delete(draftKey)

      if (mounted.current) {
        setData({
          sahip: true,
          revizyon: revision,
          muhur: submitted.values.seal,
          muhur_paylas:
            submitted.values.seal !== null &&
            submitted.values.shared,
        })

        setDraft(null)
        setEditing(false)
        setConflict(false)

        setNotice(
          submitted.values.seal
            ? 'Persona Mührün kaydedildi.'
            : 'Persona Mührün kaldırıldı.'
        )
      }

      onSaved()
    } catch {
      if (mounted.current) {
        setError(
          'İşlem sonucu doğrulanamadı. Taslağın korunuyor.'
        )
      }
    } finally {
      operation.current = false

      if (mounted.current) {
        setBusy(false)
      }
    }
  }

  if (!data) {
    return error
      ? <p role="alert">{error}</p>
      : <p role="status">Mühür yükleniyor…</p>
  }

  const values = draft?.values
  const seal = data.muhur

  return (
    <div className="atlas-seal">

      {editing && values ? (
        <form
          className="atlas-editor"
          onSubmit={save}
        >
          {values.seal ? (
            <SealWorkshop
              value={values.seal}
              disabled={busy}
              onChange={next =>
                updateValues({ seal: next })
              }
            />
          ) : (
            <div className="seal-empty">
              <span aria-hidden="true">◎</span>

              <p>
                Mühür kaldırılmak üzere işaretlendi.
              </p>

              <TheiaButton
                type="button"
                disabled={busy}
                onClick={() =>
                  updateValues({
                    seal:
                      draft?.base.seal ??
                      createSealDraft(),
                    shared: false,
                  })
                }
              >
                Mühür oluşturmaya dön
              </TheiaButton>
            </div>
          )}

          <div className="seal-privacy-panel">
            <label className="atlas-checkbox">
              <input
                type="checkbox"
                checked={values.shared}
                disabled={busy || !values.seal}
                onChange={event =>
                  updateValues({
                    shared: event.target.checked,
                  })
                }
              />

              Mührümü ziyaretçilerle paylaş
            </label>

            <div
              className="atlas-compass-visibility"
              data-shared={values.shared}
            >
              <span aria-hidden="true">
                {values.shared ? '◉' : '◈'}
              </span>

              <span>
                {values.shared
                  ? 'Kaydettiğinde mühür ziyaretçilere açık olacak.'
                  : 'Mühür yalnızca sana görünür olacak.'}
              </span>
            </div>
          </div>

          {notice && (
            <div className="seal-server-version">
              <h3>Sunucudaki mevcut mühür</h3>

              {data.muhur ? (
                <SealRenderer seal={data.muhur} />
              ) : (
                <p>Mevcut mühür yok.</p>
              )}

              <p>
                {data.muhur_paylas
                  ? 'Sunucuda paylaşılıyor.'
                  : 'Sunucuda özel.'}
              </p>
            </div>
          )}

          {conflict && (
            <TheiaButton
              type="button"
              disabled={busy}
              onClick={refresh}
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
              {busy
                ? 'İşleniyor…'
                : 'Mührümü kaydet'}
            </TheiaButton>

            <TheiaButton
              type="button"
              disabled={busy}
              onClick={cancel}
            >
              Düzenlemeyi kapat
            </TheiaButton>

            {values.seal && (
              <TheiaButton
                type="button"
                disabled={busy}
                onClick={removeSeal}
              >
                Mührü kaldır
              </TheiaButton>
            )}
          </div>
        </form>
      ) : (
        <>
          {seal ? (
            <div className="seal-result">
              <div className="seal-result-visual">
                <SealRenderer seal={seal} />
              </div>

              <dl className="atlas-identity seal-result-values">
                <div>
                  <dt>Merkez Sembol</dt>
                  <dd>{sealSymbols[seal.center].name}</dd>
                </div>

                <div>
                  <dt>Sembolik Anlam</dt>
                  <dd>{sealSymbols[seal.center].meaning}</dd>
                </div>

                <div>
                  <dt>Dış Çerçeve</dt>
                  <dd>{sealFrames[seal.frame]}</dd>
                </div>

                <div>
                  <dt>Materyal</dt>
                  <dd>{sealMaterials[seal.material].name}</dd>
                </div>

                <div>
                  <dt>Eşlikçi Semboller</dt>
                  <dd>
                    {seal.companions.length
                      ? seal.companions
                          .map(symbol =>
                            sealSymbols[symbol].name
                          )
                          .join(' · ')
                      : 'Yok'}
                  </dd>
                </div>

                <div>
                  <dt>Vurgu Rengi</dt>
                  <dd>{sealAccents[seal.accent].name}</dd>
                </div>

                <div>
                  <dt>Kozmik İşaret</dt>
                  <dd>{sealCosmicMarks[seal.cosmicMark]}</dd>
                </div>

                <div>
                  <dt>Yerleşim</dt>
                  <dd>{sealLayouts[seal.layout]}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="seal-empty">
              <span aria-hidden="true">◎</span>

              <p>
                {data.sahip
                  ? 'Persona Mührün henüz oluşturulmadı.'
                  : 'Gösterilecek Persona Mührü yok.'}
              </p>
            </div>
          )}

          {data.sahip && (
            <>
              {seal && (
                <div
                  className="atlas-compass-visibility"
                  data-shared={data.muhur_paylas === true}
                >
                  <span aria-hidden="true">
                    {data.muhur_paylas ? '◉' : '◈'}
                  </span>

                  <span>
                    {data.muhur_paylas
                      ? 'Mühür ziyaretçilerle paylaşılıyor.'
                      : 'Mühür yalnızca sana görünür.'}
                  </span>
                </div>
              )}

              <div className="atlas-editor-actions">
                <TheiaButton
                  type="button"
                  variant="primary"
                  disabled={busy}
                  onClick={openEditor}
                >
                  {seal
                    ? 'Mührümü düzenle'
                    : 'Mührümü oluştur'}
                </TheiaButton>
              </div>
            </>
          )}
        </>
      )}

      {error && (
        <p role="alert">{error}</p>
      )}

      {conflict && !error && (
        <p role="alert">
          Taslak eski bir Atlas sürümüne dayanıyor.
        </p>
      )}

      {notice && (
        <p role="status">{notice}</p>
      )}
    </div>
  )
}
