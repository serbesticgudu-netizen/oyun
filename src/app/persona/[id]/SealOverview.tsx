
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'

import SealRenderer from './SealRenderer'

import {
  isSealComposition,
  sealSymbols,
  type SealComposition,
} from '@/lib/identity/seal'

export default function SealOverview({
  id,
}: {
  id: string
}) {
  const [seal, setSeal] =
    useState<SealComposition | null>(null)

  const [status, setStatus] =
    useState<'loading' | 'ready' | 'error'>(
      'loading'
    )

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const { data, error } = await createClient()
          .rpc('persona_atlas_muhur_oku', {
            hedef: id,
          })
          .maybeSingle()
          .overrideTypes<{
            muhur: SealComposition | null
          }, { merge: false }>()

        if (!active) return

        if (
          error ||
          !data ||
          (
            data.muhur !== null &&
            !isSealComposition(data.muhur)
          )
        ) {
          setSeal(null)
          setStatus('error')
          return
        }

        setSeal(data.muhur)
        setStatus('ready')
      } catch {
        if (active) {
          setSeal(null)
          setStatus('error')
        }
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [id])

  return (
    <div className="atlas-frame-content">
      <div
        className="atlas-seal-medallion"
        data-filled={seal !== null}
      >
        {seal && status === 'ready' && (
          <SealRenderer seal={seal} />
        )}
      </div>

      <p>
        {status === 'loading'
          ? 'Mühür yükleniyor…'
          : status === 'error'
            ? 'Mühür yüklenemedi.'
            : seal
              ? sealSymbols[seal.center].name
              : 'Gösterilecek mühür yok.'}
      </p>
    </div>
  )
}
