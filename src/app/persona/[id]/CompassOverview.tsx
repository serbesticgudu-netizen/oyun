
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import CompassDiagram from './CompassDiagram'

import {
  isCompassValues,
  hasCompassValues,
  type CompassValues,
} from '@/lib/identity/compass'

export default function CompassOverview({
  id,
}: {
  id: string
}) {
  const [values, setValues] =
    useState<CompassValues | null>(null)

  const [status, setStatus] =
    useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const { data, error } = await createClient()
          .rpc('persona_atlas_pusula_oku', {
            hedef: id,
          })
          .maybeSingle()
          .overrideTypes<{
            pusula: CompassValues | null
          }, { merge: false }>()

        if (!active) return

        if (error || !data) {
          setStatus('error')
          return
        }

        if (
          data.pusula !== null &&
          !isCompassValues(data.pusula)
        ) {
          setStatus('error')
          return
        }

        setValues(data.pusula)
        setStatus('ready')
      } catch {
        if (active) setStatus('error')
      }
    }

    void load()

    return () => { active = false }
  }, [id])

  const visible = values && hasCompassValues(values)

  return (
    <div className="atlas-frame-content">
      <div className="atlas-compass-medallion">
        {visible && (
          <CompassDiagram values={values} />
        )}
      </div>

      <p>
        {status === 'loading'
          ? 'Pusula yükleniyor…'
          : status === 'error'
            ? 'Pusula yüklenemedi.'
            : visible
              ? 'Varoluşun yedi ekseni'
              : 'Gösterilecek pusula yok.'}
      </p>
    </div>
  )
}
