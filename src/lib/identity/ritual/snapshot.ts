
import { createClient } from '@/lib/supabase'

import {
  archetypeIds,
  elementIds,
  manualStates,
  type Archetype,
  type ManualState,
} from '../catalog'

import {
  isCompassValues,
} from '../compass'

import type {
  AtlasIdentitySnapshot,
} from './comparison'

import type {
  RitualDraft,
} from './types'

type ResonanceRpcRow = {
  sahip: unknown
  revizyon: unknown
  arketipler: unknown
  arketip_paylas: unknown
  unsurlar: unknown
  unsur_paylas: unknown
}

type CompassRpcRow = {
  sahip: unknown
  revizyon: unknown
  pusula: unknown
  pusula_paylas: unknown
}

export type SnapshotResult =
  | {
      status: 'ready'
      snapshot: AtlasIdentitySnapshot
    }
  | {
      status: 'forbidden'
      message: string
    }
  | {
      status: 'conflict'
      message: string
    }
  | {
      status: 'error'
      message: string
    }


function validRevision(
  value: unknown,
): value is number {

  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  )
}


function validArchetypes(
  value: unknown,
): value is AtlasIdentitySnapshot['archetypes'] {

  if (
    !Array.isArray(value) ||
    value.length !== 3
  ) {
    return false
  }

  if (!value.every(item =>
    item === null ||
    archetypeIds.includes(item as Archetype),
  )) {
    return false
  }

  const selected = value.filter(
    item => item !== null,
  )

  return (
    new Set(selected).size === selected.length
  )
}


function validArchetypeSharing(
  value: unknown,
): value is [boolean, boolean, boolean] {

  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every(
      item => typeof item === 'boolean',
    )
  )
}


function validElements(
  value: unknown,
): value is (ManualState | null)[] {

  return (
    Array.isArray(value) &&
    value.length === elementIds.length &&
    value.every(item =>
      item === null ||
      (
        typeof item === 'string' &&
        Object.prototype.hasOwnProperty.call(
          manualStates,
          item,
        )
      ),
    )
  )
}


export async function readAtlasIdentitySnapshot(
  personaId: string,
  expectedAccountId: string,
): Promise<SnapshotResult> {

  try {

    const supabase = createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()


    if (
      authError ||
      !user ||
      user.id !== expectedAccountId
    ) {

      return {
        status: 'forbidden',
        message:
          'Oturum doğrulanamadı.',
      }
    }


    // Retry once if the two reads observe
    // different Atlas revisions.

    for (let attempt = 0; attempt < 2; attempt++) {

      const [
        resonanceResult,
        compassResult,
      ] = await Promise.all([

        supabase
  .rpc(
    'persona_atlas_rezonans_oku',
    { hedef: personaId },
  )
  .maybeSingle()
  .overrideTypes<ResonanceRpcRow, { merge: false }>(),

        supabase
  .rpc(
    'persona_atlas_pusula_oku',
    { hedef: personaId },
  )
  .maybeSingle()
  .overrideTypes<CompassRpcRow, { merge: false }>(),

      ])


      const readError =
        resonanceResult.error ??
        compassResult.error


      if (readError) {

        if (readError.code === '42501') {

          return {
            status: 'forbidden',
            message:
              'Bu Atlası inceleme yetkin bulunmuyor.',
          }
        }

        return {
          status: 'error',
          message:
            'Güncel Atlas verileri okunamadı.',
        }
      }


      const resonance = resonanceResult.data
      const compass = compassResult.data


      if (
        !resonance ||
        !compass ||
        resonance.sahip !== true ||
        compass.sahip !== true
      ) {

        return {
          status: 'forbidden',
          message:
            'Ritüel yalnızca persona sahibi tarafından tamamlanabilir.',
        }
      }


      if (
        !validRevision(resonance.revizyon) ||
        !validRevision(compass.revizyon)
      ) {

        return {
          status: 'error',
          message:
            'Atlas revizyonu doğrulanamadı.',
        }
      }


      if (
        resonance.revizyon !== compass.revizyon
      ) {
        continue
      }


      if (
        !validArchetypes(
          resonance.arketipler,
        ) ||

        !validArchetypeSharing(
          resonance.arketip_paylas,
        ) ||

        !validElements(
          resonance.unsurlar,
        ) ||

        typeof resonance.unsur_paylas
          !== 'boolean' ||

        !isCompassValues(
          compass.pusula,
        ) ||

        typeof compass.pusula_paylas
          !== 'boolean'
      ) {

        return {
          status: 'error',
          message:
            'Atlas kimlik verileri doğrulanamadı.',
        }
      }


      const {
        data: { user: currentUser },
        error: currentAuthError,
      } = await supabase.auth.getUser()


      if (
        currentAuthError ||
        currentUser?.id !== expectedAccountId
      ) {

        return {
          status: 'forbidden',
          message:
            'Okuma sırasında oturum değişti.',
        }
      }


      return {

        status: 'ready',

        snapshot: {

          personaId,

          revision: resonance.revizyon,

          archetypes: [
            ...resonance.arketipler,
          ],

          archetypeSharing: [
            ...resonance.arketip_paylas,
          ],

          elements: [
            ...resonance.unsurlar,
          ],

          elementSharing:
            resonance.unsur_paylas,

          compass: [
            ...compass.pusula,
          ],

          compassSharing:
            compass.pusula_paylas,

        },
      }
    }


    return {
      status: 'conflict',
      message:
        'Atlas okunurken değişti. Güncel kimliğini yeniden yükle.',
    }


  } catch {

    return {
      status: 'error',
      message:
        'Atlas bağlantısı kurulamadı. Taslağın korunuyor.',
    }
  }
}


// Call only after the player explicitly
// accepts reviewing against the new revision.

export function rebaseRitualDraft(
  draft: RitualDraft,
  snapshot: AtlasIdentitySnapshot,
): RitualDraft {

  if (
    draft.personaId !== snapshot.personaId ||
    !validRevision(snapshot.revision)
  ) {

    throw new Error(
      'Güncel Atlas ile ritüel eşleşmiyor.',
    )
  }


  return {

    ...draft,

    baseRevision: snapshot.revision,

    approval: {
      archetypes: false,
      elements: false,
      compass: false,
      seal: false,
    },

    updatedAt: new Date().toISOString(),

  }
}
