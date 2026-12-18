
import {
  isCompassValue,
} from '../compass'

import {
  ritualVersion,
  ritualMatrixVersion,
  ritualSteps,
  realmContexts,
  type RitualDraft,
  type RitualAnswers,  
  type RitualCompassAnswers,
  type StoredRitualAnswers,
  type StoredRitualDraft,
} from './types'

import {
  isRitualCalling,
  isRitualObject,
  isRitualRealm,
  isRitualEncounterChoice,
  answersComplete,
  canEnterStep,
  firstIncompleteStep,
  emptyRitualApproval,
} from './engine'

import {
  calculateReflection,
  suggestIdentity,
  isRitualIdentity,
} from './reflection'

import {
  ritualEncounterOrder,
} from './content'


const storagePrefix =
  'theia:identity:ritual:'

export const ritualDraftLifetime =
  30 * 24 * 60 * 60 * 1000


type DraftLoadResult =
  | {
      status: 'ready'
      draft: RitualDraft
    }
  | {
      status:
        | 'empty'
        | 'expired'
        | 'invalid'
        | 'unavailable'
      draft: null
    }


function isRecord(
  value: unknown,
): value is Record<string, unknown> {

  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  )
}


function hasExactKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {

  return (
    Object.keys(value).length ===
      keys.length &&

    keys.every(
      key => Object.hasOwn(value, key)
    )
  )
}


function draftKey(
  accountId: string,
  personaId: string,
): string {

  if (!accountId || !personaId) {
    throw new Error(
      'Taslak için hesap ve persona gerekli.'
    )
  }

  return (
    storagePrefix +
    encodeURIComponent(accountId) +
    ':' +
    encodeURIComponent(personaId)
  )
}


// Preserve unanswered versus intentionally
// undiscovered compass axes.

export function serializeRitualDraft(
  draft: RitualDraft,
): StoredRitualDraft {

  const compass =
    draft.answers.compass.map(value =>
      value === undefined
        ? { answered: false as const }
        : {
            answered: true as const,
            value,
          }
    ) as StoredRitualAnswers['compass']

  return {
    ...draft,

    answers: {
      ...draft.answers,
      compass,
    },
  }
}


// Validate persisted answers.

function decodeAnswers(
  value: unknown,
): RitualAnswers | null {

  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      'calling',
      'objects',
      'realms',
      'encounters',
      'compass',
    ])
  ) return null

  if (
    value.calling !== null &&
    !isRitualCalling(value.calling)
  ) return null

  if (
    !Array.isArray(value.objects) ||
    value.objects.length !== 2
  ) return null

  const [first, second] = value.objects

  if (
    first !== null &&
    !isRitualObject(first)
  ) return null

  if (
    second !== null &&
    !isRitualObject(second)
  ) return null

  if (
    first !== null &&
    first === second
  ) return null


  if (!isRecord(value.realms)) {
    return null
  }

  for (
    const [context, realm]
    of Object.entries(value.realms)
  ) {

    if (
      !realmContexts.some(
        item => item === context
      ) ||
      !isRitualRealm(realm)
    ) return null
  }


  if (!isRecord(value.encounters)) {
    return null
  }

  for (
    const [key, choice]
    of Object.entries(value.encounters)
  ) {

    const encounter =
      ritualEncounterOrder.find(
        item => item === key
      )

    if (
      !encounter ||
      !isRitualEncounterChoice(
        encounter,
        choice,
      )
    ) return null
  }


  if (
    !Array.isArray(value.compass) ||
    value.compass.length !== 7
  ) return null

  const compass: RitualCompassAnswers = [
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
  ]

  for (let index = 0; index < 7; index++) {

    const entry = value.compass[index]

    if (!isRecord(entry)) return null

    if (entry.answered === false) {

      if (
        !hasExactKeys(entry, ['answered'])
      ) return null

      compass[index] = undefined

    } else if (entry.answered === true) {

      if (
        !hasExactKeys(
          entry,
          ['answered', 'value'],
        ) ||
        !isCompassValue(entry.value)
      ) return null

      compass[index] = entry.value

    } else {
      return null
    }
  }


  return {
    calling: value.calling,

    objects: [first, second],

    realms:
      value.realms as RitualAnswers['realms'],

    encounters:
      value.encounters as
        RitualAnswers['encounters'],

    compass,
  }
}


// Reconstruct a validated draft.
// Never trust persisted scores or approvals.

function decodeDraft(
  value: unknown,
  personaId: string,
): DraftLoadResult {

  const invalid: DraftLoadResult = {
    status: 'invalid',
    draft: null,
  }

  if (!isRecord(value)) return invalid

  if (
    value.version !== ritualVersion ||
    value.matrixVersion !==
      ritualMatrixVersion ||
    value.personaId !== personaId ||
    typeof value.id !== 'string' ||
    !value.id
  ) return invalid

  const currentStep = ritualSteps.find(
    step => step === value.currentStep
  )

  if (!currentStep) return invalid

  if (
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string'
  ) return invalid

  const created =
    Date.parse(value.createdAt)

  const updated =
    Date.parse(value.updatedAt)

  const now = Date.now()

  if (
    !Number.isFinite(created) ||
    !Number.isFinite(updated) ||
    created > updated ||
    updated > now + 60_000
  ) return invalid

  if (
    now - updated >= ritualDraftLifetime
  ) {
    return {
      status: 'expired',
      draft: null,
    }
  }


  const revision = value.baseRevision

  if (
    revision !== null &&
    (
      typeof revision !== 'number' ||
      !Number.isSafeInteger(revision) ||
      revision < 0
    )
  ) return invalid


  const answers =
    decodeAnswers(value.answers)

  if (!answers) return invalid


  const draft: RitualDraft = {
    id: value.id,

    personaId,

    version: ritualVersion,

    matrixVersion: ritualMatrixVersion,

    currentStep,

    answers,

    reflection: null,

    identity: null,

    // Approvals must be renewed after reload.
    approval: emptyRitualApproval(),

    baseRevision: revision,

    createdAt: value.createdAt,

    updatedAt: value.updatedAt,
  }


  // Restore identity edits only when all
  // required answers remain valid.

  if (
    answersComplete(answers) &&
    (
      value.identity !== null ||
      currentStep === 'reflection' ||
      currentStep === 'sealing'
    )
  ) {

    draft.reflection =
      calculateReflection(draft)

    draft.identity =
      isRitualIdentity(value.identity)
        ? value.identity
        : suggestIdentity(draft.reflection)
  }


  // Return to a valid threshold if needed.

  if (
    !canEnterStep(
      draft,
      draft.currentStep,
    )
  ) {
    draft.currentStep =
      firstIncompleteStep(draft)
  }

  // Sealing requires a fresh review.
  if (draft.currentStep === 'sealing') {
    draft.currentStep = 'reflection'
  }

  return {
    status: 'ready',
    draft,
  }
}


// Public persistence API.

export function saveRitualDraft(
  accountId: string,
  draft: RitualDraft,
): boolean {

  if (typeof window === 'undefined') {
    return false
  }

  try {

    const key = draftKey(
      accountId,
      draft.personaId,
    )

    const stored =
      serializeRitualDraft(draft)

    // Persist no derived scores or approvals.
    const payload = {
      ...stored,

      reflection: null,

      approval: emptyRitualApproval(),
    }

    window.localStorage.setItem(
      key,
      JSON.stringify(payload),
    )

    return true

  } catch {
    return false
  }
}


export function loadRitualDraft(
  accountId: string,
  personaId: string,
): DraftLoadResult {

  if (typeof window === 'undefined') {
    return {
      status: 'unavailable',
      draft: null,
    }
  }

  try {

    const key = draftKey(
      accountId,
      personaId,
    )

    const raw =
      window.localStorage.getItem(key)

    if (raw === null) {
      return {
        status: 'empty',
        draft: null,
      }
    }

    let result: DraftLoadResult

    try {

      result = decodeDraft(
        JSON.parse(raw),
        personaId,
      )

    } catch {

      result = {
        status: 'invalid',
        draft: null,
      }
    }

    if (
      result.status === 'expired' ||
      result.status === 'invalid'
    ) {
      window.localStorage.removeItem(key)
    }

    return result

  } catch {

    return {
      status: 'unavailable',
      draft: null,
    }
  }
}


export function deleteRitualDraft(
  accountId: string,
  personaId: string,
): boolean {

  if (typeof window === 'undefined') {
    return false
  }

  try {

    window.localStorage.removeItem(
      draftKey(accountId, personaId)
    )

    return true

  } catch {
    return false
  }
}
