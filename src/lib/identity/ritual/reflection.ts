
import {
  archetypeIds,
  elementIds,
  type Archetype,
  type ElementId,
} from '../catalog'

import {
  scoreArchetypes,
  scoreElements,
} from '../resonance'

import {
  isCompassValues,
  type CompassValues,
} from '../compass'

import {
  isSealComposition,
  type SealComposition,
} from '../seal'

import {
  type RitualDraft,
  type RitualReflection,
  type RitualIdentity,
  type RitualElementLevel,
  type RitualApproval,
} from './types'

import {
  requireCompletedAnswers,
  emptyRitualApproval,
} from './engine'


// Archetype interpretation

function archetypeInterpretation(
  gap: number,
): string {

  if (gap === 0) {
    return (
      'Birden fazla arketip seçimlerinde ' +
      'eşit biçimde yankılanıyor. ' +
      'Bunlardan birini seçmek zorunda değilsin.'
    )
  }

  if (gap <= 2) {
    return (
      'Birbirine yakın arketipsel yönelimlerin var. ' +
      'Bu yönelimler farklı karşılaşmalarda ' +
      'öne çıkabilir.'
    )
  }

  if (gap <= 4) {
    return (
      'Seçimlerinde belirgin bir arketipsel ' +
      'yönelim ortaya çıkıyor. Diğer yönelimler ' +
      'de kimliğinin parçaları olabilir.'
    )
  }

  return (
    'Bu yolculukta bir arketip güçlü biçimde ' +
    'yankılanıyor. Bu sonuç değişmez bir ' +
    'kimlik tanımı değildir.'
  )
}


// Element interpretation

function elementInterpretation(
  score: number,
): string {

  if (score === 0) {
    return 'Bu yolculukta henüz belirgin değil.'
  }

  if (score <= 2) {
    return 'Yolculuğuna eşlik eden bir unsur.'
  }

  if (score === 3) {
    return 'Belirgin biçimde yankılanan bir unsur.'
  }

  return 'Güçlü biçimde yankılanan bir unsur.'
}


// Calculate independent reflections.

export function calculateReflection(
  draft: RitualDraft,
): RitualReflection {

  const answers = requireCompletedAnswers(
    draft.answers
  )

  const archetypeResult = scoreArchetypes(
    draft.matrixVersion,
    {
      calling: answers.calling,
      objects: answers.objects,
      encounters: answers.encounters,
    },
  )

  const elementResult = scoreElements(
    answers.realms
  )

  const maximum = Math.max(
    ...Object.values(archetypeResult.scores)
  )

  const alternatives = archetypeIds.filter(
    id =>
      archetypeResult.scores[id] > 0 &&
      maximum - archetypeResult.scores[id] <= 2 &&
      !archetypeResult.leaders.includes(id)
  )

  const interpretation = Object.fromEntries(
    elementIds.map(id => [
      id,
      elementInterpretation(
        elementResult.scores[id]
      ),
    ])
  ) as Record<ElementId, string>

  return {
    matrixVersion: draft.matrixVersion,

    archetypes: {
      scores: archetypeResult.scores,

      leaders: [
        ...archetypeResult.leaders,
      ],

      alternatives,

      gap: archetypeResult.gap,

      interpretation:
        archetypeInterpretation(
          archetypeResult.gap
        ),
    },

    elements: {
      scores: elementResult.scores,
      interpretation,
    },

    compass: [...answers.compass],
  }
}


// Suggested identity is not an approved identity.

export function suggestIdentity(
  reflection: RitualReflection,
): RitualIdentity {

  const leaders =
    reflection.archetypes.leaders

  // Never break a tie automatically.

  const dominantArchetype =
    leaders.length === 1
      ? leaders[0]
      : null

  const elements = Object.fromEntries(
    elementIds.map(id => {

      const score =
        reflection.elements.scores[id]

      const level: RitualElementLevel | null =
        score === 0
          ? null
          : score <= 3
            ? 'accompanying'
            : 'dominant'

      return [id, level]
    })
  ) as RitualIdentity['elements']

  return {
    dominantArchetype,

    secondaryArchetype: null,

    developingArchetype: null,

    elements,

    compass: [...reflection.compass],

    // Never assign a seal automatically.
    seal: null,
  }
}


// Enter the Mirror.

export function prepareReflection(
  draft: RitualDraft,
): RitualDraft {

  requireCompletedAnswers(draft.answers)

  // Preserve player edits when returning
  // to an unchanged reflection.

  if (draft.reflection && draft.identity) {
    return draft
  }

  const reflection =
    calculateReflection(draft)

  return {
    ...draft,

    reflection,

    identity: suggestIdentity(reflection),

    approval: emptyRitualApproval(),

    updatedAt: new Date().toISOString(),
  }
}


// Identity validation

const elementLevels =
  new Set<RitualElementLevel>([
    'dominant',
    'accompanying',
    'latent',
    'developing',
  ])


function isArchetype(
  value: unknown,
): value is Archetype {

  return (
    typeof value === 'string' &&
    archetypeIds.includes(
      value as Archetype
    )
  )
}


export function isRitualIdentity(
  value: unknown,
): value is RitualIdentity {

  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) return false

  const identity =
    value as Partial<RitualIdentity>

  const roles = [
    identity.dominantArchetype,
    identity.secondaryArchetype,
    identity.developingArchetype,
  ]

  if (
    !roles.every(
      role =>
        role === null ||
        isArchetype(role)
    )
  ) return false

  const assigned = roles.filter(
    role => role !== null
  )

  if (
    new Set(assigned).size !==
    assigned.length
  ) return false

  if (
    !identity.elements ||
    typeof identity.elements !== 'object' ||
    Array.isArray(identity.elements)
  ) return false

  const keys = Object.keys(
    identity.elements
  )

  if (
    keys.length !== elementIds.length
  ) return false

  if (
    !elementIds.every(id => {

      if (
        !Object.hasOwn(
          identity.elements!,
          id
        )
      ) return false

      const level =
        identity.elements![id]

      return (
        level === null ||
        elementLevels.has(level)
      )
    })
  ) return false

  if (
    !isCompassValues(identity.compass)
  ) return false

  if (
    identity.seal !== null &&
    !isSealComposition(identity.seal)
  ) return false

  return true
}


// Player-controlled identity edits

function updateIdentity(
  draft: RitualDraft,
  identity: RitualIdentity,
  section: keyof RitualApproval,
): RitualDraft {

  if (!draft.reflection || !draft.identity) {
    throw new Error(
      'Önce Ayna hazırlanmalı.'
    )
  }

  if (!isRitualIdentity(identity)) {
    throw new RangeError(
      'Geçersiz kimlik bileşimi.'
    )
  }

  if (
    JSON.stringify(draft.identity) ===
    JSON.stringify(identity)
  ) return draft

  return {
    ...draft,

    identity,

    approval: {
      ...draft.approval,
      [section]: false,
    },

    updatedAt: new Date().toISOString(),
  }
}


type ArchetypeRole =
  | 'dominantArchetype'
  | 'secondaryArchetype'
  | 'developingArchetype'


export function setRitualArchetype(
  draft: RitualDraft,
  role: ArchetypeRole,
  archetype: Archetype | null,
): RitualDraft {

  if (!draft.identity) {
    throw new Error(
      'Kimlik henüz hazırlanmadı.'
    )
  }

  if (
    ![
      'dominantArchetype',
      'secondaryArchetype',
      'developingArchetype',
    ].includes(role)
  ) {
    throw new RangeError(
      'Geçersiz arketip rolü.'
    )
  }

  return updateIdentity(
    draft,
    {
      ...draft.identity,
      [role]: archetype,
    },
    'archetypes',
  )
}


export function setRitualElement(
  draft: RitualDraft,
  element: ElementId,
  level: RitualElementLevel | null,
): RitualDraft {

  if (!draft.identity) {
    throw new Error(
      'Kimlik henüz hazırlanmadı.'
    )
  }

  if (!elementIds.includes(element)) {
    throw new RangeError(
      'Geçersiz kozmik unsur.'
    )
  }

  return updateIdentity(
    draft,
    {
      ...draft.identity,

      elements: {
        ...draft.identity.elements,
        [element]: level,
      },
    },
    'elements',
  )
}


export function setRitualCompass(
  draft: RitualDraft,
  compass: CompassValues,
): RitualDraft {

  if (!draft.identity) {
    throw new Error(
      'Kimlik henüz hazırlanmadı.'
    )
  }

  return updateIdentity(
    draft,
    {
      ...draft.identity,
      compass: [...compass],
    },
    'compass',
  )
}


export function setRitualSeal(
  draft: RitualDraft,
  seal: SealComposition | null,
): RitualDraft {

  if (!draft.identity) {
    throw new Error(
      'Kimlik henüz hazırlanmadı.'
    )
  }

  return updateIdentity(
    draft,
    {
      ...draft.identity,
      seal: seal
        ? {
            ...seal,
            companions: [
              ...seal.companions,
            ],
          }
        : null,
    },
    'seal',
  )
}


// Explicit section approval.

export function approveRitualSection(
  draft: RitualDraft,
  section: keyof RitualApproval,
  approved: boolean,
): RitualDraft {

  requireCompletedAnswers(draft.answers)

  if (
    !draft.reflection ||
    !isRitualIdentity(draft.identity)
  ) {
    throw new Error(
      'Onaylanabilir kimlik bulunamadı.'
    )
  }

  if (
    !Object.hasOwn(draft.approval, section) ||
    typeof approved !== 'boolean'
  ) {
    throw new RangeError(
      'Geçersiz kimlik onayı.'
    )
  }

  if (draft.approval[section] === approved) {
    return draft
  }

  return {
    ...draft,

    approval: {
      ...draft.approval,
      [section]: approved,
    },

    updatedAt: new Date().toISOString(),
  }
}


export function hasRitualApproval(
  draft: RitualDraft,
): boolean {

  return Object.values(
    draft.approval
  ).some(value => value === true)
}


// Only approved sections are included.
// Unapproved sections remain absent.

export function approvedIdentity(
  draft: RitualDraft,
): Partial<RitualIdentity> {

  requireCompletedAnswers(draft.answers)

  if (
    !draft.reflection ||
    !isRitualIdentity(draft.identity) ||
    !hasRitualApproval(draft)
  ) {
    throw new Error(
      'Onaylanmış kimlik bileşeni bulunamadı.'
    )
  }

  const identity = draft.identity

  const result: Partial<RitualIdentity> = {}

  if (draft.approval.archetypes) {
    result.dominantArchetype =
      identity.dominantArchetype

    result.secondaryArchetype =
      identity.secondaryArchetype

    result.developingArchetype =
      identity.developingArchetype
  }

  if (draft.approval.elements) {
    result.elements = {
      ...identity.elements,
    }
  }

  if (draft.approval.compass) {
    result.compass = [
      ...identity.compass,
    ]
  }

  if (draft.approval.seal) {
    result.seal = identity.seal
      ? {
          ...identity.seal,
          companions: [
            ...identity.seal.companions,
          ],
        }
      : null
  }

  return result
}
