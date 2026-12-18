
import type {
  Archetype,
  ElementId,
  Family,
} from '../catalog'

import type {
  ArchetypeChoices,
  MatrixVersion,
} from '../resonance'

import type {
  CompassValue,
  CompassValues,
} from '../compass'

import type {
  SealComposition,
} from '../seal'


// Ritual and scoring versions are independent.

export const ritualVersion = '1.0' as const

export const ritualMatrixVersion: MatrixVersion =
  '1.0'


// The Seven Thresholds.

export const ritualSteps = [
  'calling',
  'objects',
  'realms',
  'encounters',
  'paths',
  'reflection',
  'sealing',
] as const

export type RitualStep =
  (typeof ritualSteps)[number]

export const ritualStepNames: Record<
  RitualStep,
  string
> = {
  calling: 'Çağrı',
  objects: 'Kadim Nesneler',
  realms: 'Yedi Diyar',
  encounters: 'Panteon',
  paths: 'Yolların Ayrımı',
  reflection: 'Ayna',
  sealing: 'Mühürleme',
}


// Ritual choices use the existing resonance model.

export type RitualObject =
  ArchetypeChoices['objects'][number]

export type RitualEncounters =
  ArchetypeChoices['encounters']

export type RitualEncounter =
  keyof RitualEncounters

export type RitualEncounterChoice<
  K extends RitualEncounter
> = RitualEncounters[K]


// The Three Bonds with the Seven Realms.

export const realmContexts = [
  'yasamak',
  'yaratmak',
  'yenidenKesfetmek',
] as const

export type RealmContext =
  (typeof realmContexts)[number]

export type RealmChoices = Record<
  RealmContext,
  ElementId
>


// Undefined means unanswered.
// Null is an intentional undiscovered compass axis.

export type RitualCompassAnswers = [
  CompassValue | undefined,
  CompassValue | undefined,
  CompassValue | undefined,
  CompassValue | undefined,
  CompassValue | undefined,
  CompassValue | undefined,
  CompassValue | undefined,
]


// Incomplete choices are allowed in a draft.

export type RitualAnswers = {
  calling: Family | null

  objects: [
    RitualObject | null,
    RitualObject | null,
  ]

  realms: Partial<RealmChoices>

  encounters: Partial<RitualEncounters>

  compass: RitualCompassAnswers
}


// Complete answers required for reflection.

export type CompletedRitualAnswers = {
  calling: Family

  objects: [
    RitualObject,
    RitualObject,
  ]

  realms: RealmChoices

  encounters: RitualEncounters

  compass: CompassValues
}


// Content model.

export type RitualVisual = {
  src: string
  alt: string
}

export type RitualContent = {
  title: string
  description: string
  visual?: RitualVisual
}

export type CallingContent =
  RitualContent & {
    family: Family
  }

export type ObjectContent =
  RitualContent & {
    id: RitualObject
  }

export type RealmContent =
  RitualContent & {
    id: ElementId
  }

export type EncounterContent<
  K extends RitualEncounter
> = RitualContent & {
  id: K

  choices: {
    id: RitualEncounterChoice<K>
    title: string
    description: string
  }[]
}

export type EncounterCatalog = {
  [K in RitualEncounter]:
    EncounterContent<K>
}


// Reflection suggestions.

export type RitualArchetypeReflection = {
  scores: Record<Archetype, number>

  leaders: Archetype[]

  alternatives: Archetype[]

  gap: number

  interpretation: string
}

export type RitualElementReflection = {
  scores: Record<ElementId, number>

  interpretation: Record<ElementId, string>
}

export type RitualReflection = {
  matrixVersion: MatrixVersion

  archetypes: RitualArchetypeReflection

  elements: RitualElementReflection

  compass: CompassValues
}


// Player-approved identity.

export type RitualElementLevel =
  | 'dominant'
  | 'accompanying'
  | 'latent'
  | 'developing'

export type RitualIdentity = {
  dominantArchetype: Archetype | null

  secondaryArchetype: Archetype | null

  developingArchetype: Archetype | null

  elements: Record<
    ElementId,
    RitualElementLevel | null
  >

  compass: CompassValues

  seal: SealComposition | null
}


// Each identity section is approved independently.
// An unapproved section must not overwrite the Atlas.

export type RitualApproval = {
  archetypes: boolean
  elements: boolean
  compass: boolean
  seal: boolean
}


// Draft lifecycle.

export type RitualDraft = {
  id: string

  personaId: string

  version: typeof ritualVersion

  matrixVersion: MatrixVersion

  currentStep: RitualStep

  answers: RitualAnswers

  reflection: RitualReflection | null

  identity: RitualIdentity | null

  approval: RitualApproval

  baseRevision: number | null

  createdAt: string

  updatedAt: string
}


// Persistent representation.
// JSON cannot preserve undefined inside arrays.

export type StoredCompassAnswer =
  | { answered: false }
  | {
      answered: true
      value: CompassValue
    }

export type StoredRitualAnswers =
  Omit<RitualAnswers, 'compass'> & {
    compass: [
      StoredCompassAnswer,
      StoredCompassAnswer,
      StoredCompassAnswer,
      StoredCompassAnswer,
      StoredCompassAnswer,
      StoredCompassAnswer,
      StoredCompassAnswer,
    ]
  }

export type StoredRitualDraft =
  Omit<RitualDraft, 'answers'> & {
    answers: StoredRitualAnswers
  }
