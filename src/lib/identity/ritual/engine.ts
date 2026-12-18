
import {
  families,
  elements,
  type Family,
  type ElementId,
} from '../catalog'

import {
  isCompassValue,
  type CompassValue,
} from '../compass'

import {
  ritualVersion,
  ritualMatrixVersion,
  ritualSteps,
  realmContexts,
  type RitualStep,
  type RitualDraft,
  type RitualAnswers,
  type RitualApproval,
  type RitualObject,
  type RitualEncounter,
  type RitualEncounterChoice,
  type RealmContext,
  type CompletedRitualAnswers,
} from './types'

import {
  ritualObjects,
  ritualEncounters,
  ritualEncounterOrder,
} from './content'


export const totalRitualChoices = 19

const objectIds = new Set(
  ritualObjects.map(object => object.id)
)


// Initial state

export function emptyRitualAnswers(): RitualAnswers {
  return {
    calling: null,

    objects: [null, null],

    realms: {},

    encounters: {},

    compass: [
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ],
  }
}


export function emptyRitualApproval(): RitualApproval {
  return {
    archetypes: false,
    elements: false,
    compass: false,
    seal: false,
  }
}


export function createRitualDraft(
  personaId: string,
  baseRevision: number | null = null,
): RitualDraft {

  const now = new Date().toISOString()

  return {
    id: crypto.randomUUID(),

    personaId,

    version: ritualVersion,

    matrixVersion: ritualMatrixVersion,

    currentStep: 'calling',

    answers: emptyRitualAnswers(),

    reflection: null,

    identity: null,

    approval: emptyRitualApproval(),

    baseRevision,

    createdAt: now,

    updatedAt: now,
  }
}


// Choice validation

export function isRitualCalling(
  value: unknown,
): value is Family {
  return (
    typeof value === 'string' &&
    Object.hasOwn(families, value)
  )
}


export function isRitualObject(
  value: unknown,
): value is RitualObject {
  return (
    typeof value === 'string' &&
    objectIds.has(value as RitualObject)
  )
}


export function isRitualRealm(
  value: unknown,
): value is ElementId {
  return (
    typeof value === 'string' &&
    Object.hasOwn(elements, value)
  )
}


export function isRitualEncounterChoice<
  K extends RitualEncounter
>(
  encounter: K,
  value: unknown,
): value is RitualEncounterChoice<K> {

  if (
    !Object.hasOwn(
      ritualEncounters,
      encounter,
    )
  ) return false

  return ritualEncounters[encounter]
    .choices
    .some(choice => choice.id === value)
}


// Any meaningful answer change invalidates
// previously generated reflection and approval.

function updateAnswers(
  draft: RitualDraft,
  answers: RitualAnswers,
): RitualDraft {

  return {
    ...draft,

    answers,

    reflection: null,

    identity: null,

    approval: emptyRitualApproval(),

    updatedAt: new Date().toISOString(),
  }
}


// I — Calling

export function chooseCalling(
  draft: RitualDraft,
  calling: Family,
): RitualDraft {

  if (!isRitualCalling(calling)) {
    throw new RangeError('Geçersiz çağrı.')
  }

  if (draft.answers.calling === calling) {
    return draft
  }

  return updateAnswers(draft, {
    ...draft.answers,
    calling,
  })
}


// II — Ancient Objects

export function chooseObject(
  draft: RitualDraft,
  slot: 0 | 1,
  object: RitualObject | null,
): RitualDraft {

  if (slot !== 0 && slot !== 1) {
    throw new RangeError('Geçersiz nesne alanı.')
  }

  if (
    object !== null &&
    !isRitualObject(object)
  ) {
    throw new RangeError('Geçersiz nesne.')
  }

  const otherSlot = slot === 0 ? 1 : 0

  if (
    object !== null &&
    draft.answers.objects[otherSlot] === object
  ) {
    throw new RangeError(
      'İki farklı kadim nesne seçmelisin.'
    )
  }

  if (draft.answers.objects[slot] === object) {
    return draft
  }

  const objects: RitualAnswers['objects'] = [
    ...draft.answers.objects,
  ]

  objects[slot] = object

  return updateAnswers(draft, {
    ...draft.answers,
    objects,
  })
}


// III — Seven Realms

export function chooseRealm(
  draft: RitualDraft,
  context: RealmContext,
  realm: ElementId,
): RitualDraft {

  if (!realmContexts.includes(context)) {
    throw new RangeError('Geçersiz diyar bağı.')
  }

  if (!isRitualRealm(realm)) {
    throw new RangeError('Geçersiz diyar.')
  }

  if (draft.answers.realms[context] === realm) {
    return draft
  }

  return updateAnswers(draft, {
    ...draft.answers,

    realms: {
      ...draft.answers.realms,
      [context]: realm,
    },
  })
}


// IV — Pantheon

export function chooseEncounter<
  K extends RitualEncounter
>(
  draft: RitualDraft,
  encounter: K,
  choice: RitualEncounterChoice<K>,
): RitualDraft {

  if (
    !isRitualEncounterChoice(
      encounter,
      choice,
    )
  ) {
    throw new RangeError(
      'Geçersiz karşılaşma seçimi.'
    )
  }

  if (
    draft.answers.encounters[encounter] ===
    choice
  ) {
    return draft
  }

  return updateAnswers(draft, {
    ...draft.answers,

    encounters: {
      ...draft.answers.encounters,
      [encounter]: choice,
    },
  })
}


// V — Paths

export function chooseCompass(
  draft: RitualDraft,
  axisIndex: number,
  value: CompassValue | undefined,
): RitualDraft {

  if (
    !Number.isInteger(axisIndex) ||
    axisIndex < 0 ||
    axisIndex >= 7
  ) {
    throw new RangeError(
      'Geçersiz pusula ekseni.'
    )
  }

  if (
    value !== undefined &&
    !isCompassValue(value)
  ) {
    throw new RangeError(
      'Geçersiz pusula yönelimi.'
    )
  }

  if (
    draft.answers.compass[axisIndex] === value
  ) {
    return draft
  }

  const compass: RitualAnswers['compass'] = [
    ...draft.answers.compass,
  ]

  compass[axisIndex] = value

  return updateAnswers(draft, {
    ...draft.answers,
    compass,
  })
}


// Completion helpers

export function objectsComplete(
  answers: RitualAnswers,
): boolean {

  const [first, second] = answers.objects

  return (
    isRitualObject(first) &&
    isRitualObject(second) &&
    first !== second
  )
}


export function realmsComplete(
  answers: RitualAnswers,
): boolean {

  return realmContexts.every(
    context =>
      isRitualRealm(answers.realms[context])
  )
}


export function encountersComplete(
  answers: RitualAnswers,
): boolean {

  return ritualEncounterOrder.every(
    encounter =>
      isRitualEncounterChoice(
        encounter,
        answers.encounters[encounter],
      )
  )
}


export function compassComplete(
  answers: RitualAnswers,
): boolean {

  return (
    answers.compass.length === 7 &&

    Array.from(answers.compass).every(
      value =>
        value !== undefined &&
        isCompassValue(value)
    )
  )
}


// Progress is independent from the current step.

export function ritualChoiceCount(
  answers: RitualAnswers,
): number {

  const calling = Number(
    isRitualCalling(answers.calling)
  )

  const objects = new Set(
    answers.objects.filter(isRitualObject)
  ).size

  const realms = realmContexts.filter(
    context =>
      isRitualRealm(answers.realms[context])
  ).length

  const encounters =
    ritualEncounterOrder.filter(
      encounter =>
        isRitualEncounterChoice(
          encounter,
          answers.encounters[encounter],
        )
    ).length

  const compass =
    Array.from(answers.compass)
      .slice(0, 7)
      .filter(
        value =>
          value !== undefined &&
          isCompassValue(value)
      ).length

  return (
    calling +
    objects +
    realms +
    encounters +
    compass
  )
}


export function ritualProgress(
  answers: RitualAnswers,
): number {

  return Math.min(
    100,
    Math.round(
      ritualChoiceCount(answers) /
      totalRitualChoices *
      100
    )
  )
}


// Reflection requires all 19 choices.

export function answersComplete(
  answers: RitualAnswers,
): answers is CompletedRitualAnswers {

  return (
    isRitualCalling(answers.calling) &&
    objectsComplete(answers) &&
    realmsComplete(answers) &&
    encountersComplete(answers) &&
    compassComplete(answers)
  )
}


export function requireCompletedAnswers(
  answers: RitualAnswers,
): CompletedRitualAnswers {

  if (!answersComplete(answers)) {
    throw new Error(
      'Ritüelin bütün seçimleri tamamlanmadı.'
    )
  }

  return answers
}


// Threshold completion

export function stepComplete(
  draft: RitualDraft,
  step: RitualStep,
): boolean {

  const answers = draft.answers

  switch (step) {

    case 'calling':
      return isRitualCalling(
        answers.calling
      )

    case 'objects':
      return objectsComplete(answers)

    case 'realms':
      return realmsComplete(answers)

    case 'encounters':
      return encountersComplete(answers)

    case 'paths':
      return compassComplete(answers)

    case 'reflection':
      return (
        answersComplete(answers) &&
        draft.reflection !== null &&
        draft.identity !== null
      )

    case 'sealing':
      return false
  }
}


// A threshold is accessible only if every
// preceding threshold is complete.

export function canEnterStep(
  draft: RitualDraft,
  step: RitualStep,
): boolean {

  const index = ritualSteps.indexOf(step)

  if (index < 0) return false

  return ritualSteps
    .slice(0, index)
    .every(
      previous =>
        stepComplete(draft, previous)
    )
}


export function goToStep(
  draft: RitualDraft,
  step: RitualStep,
): RitualDraft {

  if (!canEnterStep(draft, step)) {
    throw new Error(
      'Önce önceki eşikleri tamamlamalısın.'
    )
  }

  if (draft.currentStep === step) {
    return draft
  }

  return {
    ...draft,
    currentStep: step,
    updatedAt: new Date().toISOString(),
  }
}


export function nextStep(
  draft: RitualDraft,
): RitualDraft {

  const index = ritualSteps.indexOf(
    draft.currentStep
  )

  if (
    index < 0 ||
    index >= ritualSteps.length - 1
  ) {
    return draft
  }

  if (
    !stepComplete(
      draft,
      draft.currentStep,
    )
  ) {
    throw new Error(
      'Bu eşik henüz tamamlanmadı.'
    )
  }

  return goToStep(
    draft,
    ritualSteps[index + 1],
  )
}


export function previousStep(
  draft: RitualDraft,
): RitualDraft {

  const index = ritualSteps.indexOf(
    draft.currentStep
  )

  if (index <= 0) return draft

  return goToStep(
    draft,
    ritualSteps[index - 1],
  )
}


export function firstIncompleteStep(
  draft: RitualDraft,
): RitualStep {

  return ritualSteps.find(
    step => !stepComplete(draft, step)
  ) ?? 'sealing'
}
