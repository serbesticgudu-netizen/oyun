
import { createClient } from '@/lib/supabase'

import {
  elementIds,
  type Archetype,
  type ManualState,
} from '../catalog'

import {
  isCompassValues,
  type CompassValues,
} from '../compass'

import {
  type RitualDraft,
  type RitualElementLevel,
} from './types'

import {
  answersComplete,
} from './engine'

import {
  isRitualIdentity,
} from './reflection'


const elementLevelMap: Record<
  RitualElementLevel,
  ManualState
> = {
  dominant: 'baskin',
  accompanying: 'eslik',
  latent: 'ortuk',
  developing: 'gelisen',
}


export type RitualCommitPayload = {
  hedef: string

  beklenen: number

  secilen_arketipler:
    | (Archetype | null)[]
    | null

  secilen_unsurlar:
    | (ManualState | null)[]
    | null

  secilen_pusula:
    | CompassValues
    | null
}


export type RitualCommitResult =
  | {
      status: 'pending'
      revision: number
    }
  | {
      status: 'saved'
      revision: number
    }
  | {
      status: 'unchanged'
      revision: number
    }
  | {
      status: 'conflict'
      message: string
    }
  | {
      status: 'forbidden'
      message: string
    }
  | {
      status: 'invalid'
      message: string
    }
  | {
      status: 'error'
      message: string
    }


// Convert approved identity into RPC arguments.

export function buildRitualCommitPayload(
  draft: RitualDraft,
): RitualCommitPayload {

  if (
    draft.currentStep !== 'sealing' ||
    !answersComplete(draft.answers) ||
    !draft.reflection ||
    !draft.identity ||
    !isRitualIdentity(draft.identity)
  ) {
    throw new Error(
      'Ritüel henüz tamamlanmadı.',
    )
  }


  if (
    draft.baseRevision === null ||
    !Number.isSafeInteger(draft.baseRevision) ||
    draft.baseRevision < 0
  ) {
    throw new Error(
      'Atlas revizyonu doğrulanamadı.',
    )
  }


  if (
    !draft.approval.archetypes &&
    !draft.approval.elements &&
    !draft.approval.compass
  ) {
    throw new Error(
      'Aktarılacak bir bileşen seçilmedi.',
    )
  }


  // Seal persistence is not enabled in this version.

  if (draft.approval.seal) {
    throw new Error(
      'Persona Mührü aktarımı henüz desteklenmiyor.',
    )
  }


  const identity = draft.identity


  const archetypes = draft.approval.archetypes
    ? [
        identity.dominantArchetype,
        identity.secondaryArchetype,
        identity.developingArchetype,
      ]
    : null


  const elements = draft.approval.elements
    ? elementIds.map(id => {

        const level = identity.elements[id]

        return level === null
          ? null
          : elementLevelMap[level]

      })
    : null


  const compass: CompassValues | null =
    draft.approval.compass
      ? [...identity.compass]
      : null


  if (
    compass !== null &&
    !isCompassValues(compass)
  ) {
    throw new Error(
      'Varoluşsal Pusula değerleri geçersiz.',
    )
  }


  return {
    hedef: draft.personaId,
    beklenen: draft.baseRevision,
    secilen_arketipler: archetypes,
    secilen_unsurlar: elements,
    secilen_pusula: compass,
  }
}


// Execute one atomic database operation.

export async function commitRitual(
  draft: RitualDraft,
  expectedAccountId: string,
): Promise<RitualCommitResult> {

  let payload: RitualCommitPayload


  try {

    payload = buildRitualCommitPayload(draft)

  } catch (error) {

    return {
      status: 'invalid',
      message:
        error instanceof Error
          ? error.message
          : 'Ritüel verileri geçersiz.',
    }
  }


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
          'Oturum doğrulanamadı. Kimliğini yeniden doğrula.',
      }
    }


    const { data, error } = await supabase.rpc(
      'persona_atlas_rituel_kaydet',
      payload,
    )


    if (error) {
      if(error.message==='THEIA_EVOLUTION_REQUIRED'){
        const atlas={
          ...(payload.secilen_arketipler?{arketipler:payload.secilen_arketipler,arketip_paylas:[false,false,false]}:{}),
          ...(payload.secilen_unsurlar?{unsurlar:payload.secilen_unsurlar,unsur_paylas:false}:{}),
          ...(payload.secilen_pusula?{pusula:payload.secilen_pusula,pusula_paylas:false}:{})
        }
        const pending=await supabase.rpc('e4_evrim_atlas_sun',{hedef:payload.hedef,beklenen:payload.beklenen,atlas})
        if(pending.error)return {status:'error',message:pending.error.message}
        return {status:'pending',revision:payload.beklenen}
      }

      switch (error.code) {

        case 'PT409':

          return {
            status: 'conflict',
            message:
              'Atlasın başka bir oturumda değişti. Taslağın korunuyor. Güncel kimliğini yeniden incele.',
          }


        case '42501':

          return {
            status: 'forbidden',
            message:
              'Bu Persona Atlasını değiştirme yetkin bulunmuyor.',
          }


        case '22023':
        case '22P02':
        case '23514':

          return {
            status: 'invalid',
            message:
              'Kimlik bileşenleri doğrulanamadı. Seçimlerini yeniden incele.',
          }


        default:

          return {
            status: 'error',
            message:
              'Atlas aktarımı doğrulanamadı. Yeniden denemeden önce güncel Atlasını kontrol et.',
          }
      }
    }


    if (
      typeof data !== 'number' ||
      !Number.isSafeInteger(data) ||
      (
        data !== payload.beklenen &&
        data !== payload.beklenen + 1
      )
    ) {

      return {
        status: 'error',
        message:
          'Kayıt sonucu doğrulanamadı. Güncel Atlasını kontrol et.',
      }
    }


    if (data === payload.beklenen) {

      return {
        status: 'unchanged',
        revision: data,
      }
    }


    return {
      status: 'saved',
      revision: data,
    }


  } catch {

    return {
      status: 'error',
      message:
        'Bağlantı sırasında bir sorun oluştu. Taslağın korunuyor. Yeniden denemeden önce Atlasını kontrol et.',
    }
  }
}
