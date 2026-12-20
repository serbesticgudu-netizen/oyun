'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import {
  archetypes,
  archetypeRoles,
  elements,
  elementIds,
  manualStates,
  type Archetype,
  type ManualState,
} from '@/lib/identity/catalog'

import {
  compassAxes,
  compassAxisIds,
  compassLabel,
  isCompassValue,
} from '@/lib/identity/compass'

import {
  isSealComposition,
  sealDescription,
} from '@/lib/identity/seal'

type Revision = {
  revizyon: number
  created_at: string
  icerik: Record<string, unknown>
}

const identityFields = {
  kisisel_unvan: 'Kişisel unvan',
  varolus_sozu: 'Varoluş sözü',
  fiziksel_betimleme: 'Fiziksel betimleme',
  arketipler: 'Arketipler',
  unsurlar: 'Kozmik unsurlar',
  pusula: 'Varoluşsal pusula',
  muhur: 'Persona mührü',
} as const

const privacyFields = {
  unvan_paylas: 'Kişisel unvan',
  soz_paylas: 'Varoluş sözü',
  betimleme_paylas: 'Fiziksel betimleme',
  arketip_paylas: 'Arketipler',
  unsur_paylas: 'Kozmik unsurlar',
  pusula_paylas: 'Varoluşsal pusula',
  muhur_paylas: 'Persona mührü',
} as const

function formatValue(
  value: unknown,
  field: string,
  index?: number
): string {
  if (value === null || value === undefined) {
    return 'Belirlenmemiş'
  }

  if (typeof value === 'boolean') {
    return value ? 'Paylaşılıyor' : 'Gizli'
  }

  if (field === 'arketipler' && typeof value === 'string') {
    if (Object.hasOwn(archetypes, value)) {
      return archetypes[value as Archetype][0]
    }
  }

  if (field === 'unsurlar' && typeof value === 'string') {
    if (Object.hasOwn(manualStates, value)) {
      return manualStates[value as ManualState]
    }
  }

  if (
    field === 'pusula' &&
    index !== undefined &&
    compassAxisIds[index] &&
    isCompassValue(value)
  ) {
    return compassLabel(compassAxisIds[index], value)
  }

  if (field === 'muhur') {
    return isSealComposition(value)
      ? sealDescription(value)
      : 'Desteklenmeyen mühür biçimi'
  }

  if (Array.isArray(value)) {
    return value.map((item, i) =>
      formatValue(item, field, i)
    ).join(' · ')
  }

  if (typeof value === 'object') {
    return 'Desteklenmeyen kayıt biçimi'
  }

  return String(value)
}

function fieldItemLabel(
  field: string,
  index: number
): string {
  if (
    field === 'arketipler' ||
    field === 'arketip_paylas'
  ) {
    return archetypeRoles[index] ?? `Bileşen ${index + 1}`
  }

  if (field === 'unsurlar') {
    const id = elementIds[index]

    if (id) {
      return `${elements[id][0]} — ${elements[id][1]}`
    }
  }

  if (field === 'pusula') {
    const id = compassAxisIds[index]

    if (id) {
      return compassAxes[id].name
    }
  }

  return `Bileşen ${index + 1}`
}

function equalValues(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true

  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length &&
      a.every((value, index) => equalValues(value, b[index]))
  }

  if (
    a && b &&
    typeof a === 'object' &&
    typeof b === 'object' &&
    !Array.isArray(a) &&
    !Array.isArray(b)
  ) {
    const first = a as Record<string, unknown>
    const second = b as Record<string, unknown>
    const keys = Object.keys(first)

    return keys.length === Object.keys(second).length &&
      keys.every(key =>
        Object.hasOwn(second, key) &&
        equalValues(first[key], second[key])
      )
  }

  return false
}

function getChanges(
  current: Revision,
  previous: Revision | undefined,
  fields: Record<string, string>
) {
  type Change = {
    key: string
    label: string
    before: string
    after: string
    comparable: boolean
  }

  const changes: Change[] = []

  for (const [key, label] of Object.entries(fields)) {
    if (!Object.hasOwn(current.icerik, key)) continue

    const after = current.icerik[key]
    const before = previous?.icerik[key]

    const comparable =
      !!previous &&
      previous.revizyon === current.revizyon - 1 &&
      Object.hasOwn(previous.icerik, key)

    if (comparable && equalValues(before, after)) continue

    if (
      Array.isArray(after) &&
      ['arketipler', 'unsurlar', 'pusula', 'arketip_paylas']
        .includes(key)
    ) {
      after.forEach((value, index) => {
        const itemComparable =
          comparable &&
          Array.isArray(before) &&
          index < before.length

        const oldValue = Array.isArray(before)
          ? before[index]
          : undefined

        if (
          itemComparable &&
          equalValues(oldValue, value)
        ) return

        if (
          !itemComparable &&
          (value === null || value === false)
        ) return

        changes.push({
          key: `${key}-${index}`,
          label: fieldItemLabel(key, index),
          before: formatValue(oldValue, key, index),
          after: formatValue(value, key, index),
          comparable: itemComparable,
        })
      })

      continue
    }

    if (
      !comparable &&
      (after === null || after === false)
    ) continue

    changes.push({
      key,
      label,
      before: formatValue(before, key),
      after: formatValue(after, key),
      comparable,
    })
  }

  return changes
}

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Tarih bilinmiyor'

  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(date)
}

export default function AtlasEvolution({ id }: { id: string }) {
  const [revisions, setRevisions] = useState<Revision[]>([])
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'error' | 'forbidden'
  >('loading')
  const [request, setRequest] = useState(0)

  useEffect(() => {
    let active = true
    let invalidated = false
    let accountId: string | null = null

    const supabase = createClient()

    function invalidate() {
      invalidated = true
      if (active) {
        setRevisions([])
        setStatus('forbidden')
      }
    }

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((event, session) => {
        if (
          event === 'SIGNED_OUT' ||
          (accountId !== null && session?.user.id !== accountId)
        ) {
          invalidate()
        }
      })

    async function load() {
      try {
        const { data: { user }, error: authError } =
          await supabase.auth.getUser()

        if (!active || invalidated) return

        if (authError || !user) {
          invalidate()
          return
        }

        accountId = user.id

        const { data, error } = await supabase
          .rpc('persona_atlas_gecmisi', { hedef: id })
          .overrideTypes<Revision[], { merge: false }>()

        if (!active || invalidated) return

        if (error || !Array.isArray(data)) {
          setStatus('error')
          return
        }

        const { data: { user: currentUser }, error: sessionError } =
          await supabase.auth.getUser()

        if (!active || invalidated) return

        if (sessionError || currentUser?.id !== accountId) {
          invalidate()
          return
        }

        if (!data.every(row =>
          Number.isSafeInteger(row.revizyon) &&
          row.revizyon > 0 &&
          typeof row.created_at === 'string' &&
          row.icerik !== null &&
          typeof row.icerik === 'object' &&
          !Array.isArray(row.icerik)
        )) {
          setStatus('error')
          return
        }

        setRevisions(
          [...data].sort((a, b) => b.revizyon - a.revizyon)
        )

        setStatus('ready')
      } catch {
        if (active && !invalidated) setStatus('error')
      }
    }

    void load()

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [id, request])

  if (status === 'loading') {
    return <p role="status">Kimlik geçmişi yükleniyor…</p>
  }

  if (status === 'forbidden') {
    return <p>Kimlik geçmişine erişilemiyor.</p>
  }

  if (status === 'error') {
    return (
      <div>
        <p role="alert">Kimlik geçmişi yüklenemedi.</p>
        <button
          type="button"
          onClick={() => {
            setStatus('loading')
            setRequest(value => value + 1)
          }}
        >
          Tekrar dene
        </button>
      </div>
    )
  }

  return (
    <section className="atlas-evolution-history">
      <h3>Varoluşun İzleri</h3>

      <p className="atlas-caption">
        Kimliğinin zaman içinde bıraktığı izler.
        Bu kayıtları yalnızca sen görebilirsin.
      </p>

      {revisions.length === 0 ? (
        <p>Henüz kaydedilmiş bir kimlik geçmişin yok.</p>
      ) : (
        <div className="atlas-evolution-timeline">
          {revisions.map((revision, index) => {
            const previous = revisions[index + 1]

            const identityChanges = getChanges(
              revision,
              previous,
              identityFields
            )

            const privacyChanges = getChanges(
              revision,
              previous,
              privacyFields
            )

            return (
              <details
                key={revision.revizyon}
                className="atlas-evolution-revision"
              >
                <summary>
                  {revision.revizyon === 1
                    ? 'İlk kimlik kaydı'
                    : `Kimlik kaydı ${revision.revizyon}`}
                  {' — '}
                  {formatDate(revision.created_at)}
                </summary>

                {identityChanges.length > 0 && (
                  <div className="atlas-evolution-changes">
                    <h4>Kimlik bileşenleri</h4>

                    {identityChanges.map(change => (
                      <div key={change.key}>
                        <strong>{change.label}</strong>

                        {change.comparable ? (
                          <>
                            <p>Önce: {change.before}</p>
                            <p>Sonra: {change.after}</p>
                          </>
                        ) : (
                          <p>
                            Kaydedilen değer: {change.after}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {privacyChanges.length > 0 && (
                  <div className="atlas-evolution-changes">
                    <h4>Paylaşım tercihleri</h4>

                    {privacyChanges.map(change => (
                      <div key={change.key}>
                        <strong>{change.label}</strong>

                        {change.comparable ? (
                          <>
                            <p>Önce: {change.before}</p>
                            <p>Sonra: {change.after}</p>
                          </>
                        ) : (
                          <p>
                            Kaydedilen tercih: {change.after}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {identityChanges.length === 0 &&
                  privacyChanges.length === 0 && (
                    <p>Gösterilebilir bir değişiklik bulunmuyor.</p>
                  )}
              </details>
            )
          })}
        </div>
      )}
    </section>
  )
}