
import {
  archetypes,
  elements,
  elementIds,
  manualStates,
  type Archetype,
  type ManualState,
} from '../catalog'

import {
  compassAxisIds,
  compassAxes,
  type CompassValues,
} from '../compass'

import type {
  RitualDraft,
  RitualElementLevel,
} from './types'


export type AtlasIdentitySnapshot = {
  personaId: string
  revision: number

  archetypes: [
    Archetype | null,
    Archetype | null,
    Archetype | null,
  ]

  archetypeSharing: [
    boolean,
    boolean,
    boolean,
  ]

  elements: (ManualState | null)[]
  elementSharing: boolean

  compass: CompassValues
  compassSharing: boolean
}


export type ComparisonSection =
  | 'archetypes'
  | 'elements'
  | 'compass'


export type ComparisonChange =
  | 'unchanged'
  | 'added'
  | 'changed'
  | 'removed'


export type IdentityComparisonRow = {
  id: string
  label: string
  before: string
  after: string
  change: ComparisonChange
  wasShared: boolean
  becomesPrivate: boolean
}


export type IdentityComparisonSection = {
  id: ComparisonSection
  title: string
  approved: boolean
  rows: IdentityComparisonRow[]
  changed: boolean
  removals: number
  privacyChanges: number
}


export type RitualComparison = {
  revision: number
  stale: boolean
  sections: IdentityComparisonSection[]
  approvedChanges: number
  approvedRemovals: number
  approvedPrivacyChanges: number
}


const elementLevelMap: Record<
  RitualElementLevel,
  ManualState
> = {
  dominant: 'baskin',
  accompanying: 'eslik',
  latent: 'ortuk',
  developing: 'gelisen',
}


const roleNames = [
  'Baskın arketip',
  'İkincil arketip',
  'Gelişen arketip',
] as const


function describeChange<T>(
  before: T | null,
  after: T | null,
): ComparisonChange {

  if (before === after) {
    return 'unchanged'
  }

  if (before === null) {
    return 'added'
  }

  if (after === null) {
    return 'removed'
  }

  return 'changed'
}


function archetypeLabel(
  value: Archetype | null,
): string {

  return value === null
    ? 'Belirlenmedi'
    : archetypes[value][0]
}


function elementLabel(
  value: ManualState | null,
): string {

  return value === null
    ? 'Belirlenmedi'
    : manualStates[value]
}


function compassValueLabel(
  value: number | null,
  first: string,
  second: string,
): string {

  switch (value) {

    case -100:
      return first

    case -50:
      return `${first} yönelimli`

    case 0:
      return 'Denge'

    case 50:
      return `${second} yönelimli`

    case 100:
      return second

    default:
      return 'Henüz keşfedilmedi'
  }
}


function summarizeSection(
  id: ComparisonSection,
  title: string,
  approved: boolean,
  rows: IdentityComparisonRow[],
): IdentityComparisonSection {

  return {
    id,
    title,
    approved,
    rows,

    changed: rows.some(
      row => row.change !== 'unchanged',
    ),

    removals: rows.filter(
      row => row.change === 'removed',
    ).length,

    privacyChanges: rows.filter(
      row => row.becomesPrivate,
    ).length,
  }
}


export function compareRitualIdentity(
  snapshot: AtlasIdentitySnapshot,
  draft: RitualDraft,
): RitualComparison {

  if (!draft.identity) {
    throw new Error(
      'Karşılaştırılacak ritüel kimliği bulunamadı.',
    )
  }

  if (snapshot.personaId !== draft.personaId) {
    throw new Error(
      'Atlas ve ritüel personası eşleşmiyor.',
    )
  }

  const identity = draft.identity


  // Archetypes.

  const proposedArchetypes = [
    identity.dominantArchetype,
    identity.secondaryArchetype,
    identity.developingArchetype,
  ] as const


  const archetypeRows: IdentityComparisonRow[] =
    roleNames.map((label, index) => {

      const before = snapshot.archetypes[index]
      const after = proposedArchetypes[index]

      const change = describeChange(
        before,
        after,
      )

      const wasShared =
        snapshot.archetypeSharing[index]

      return {
        id: `archetype-${index}`,
        label,

        before: archetypeLabel(before),
        after: archetypeLabel(after),

        change,
        wasShared,

        becomesPrivate:
          wasShared && change !== 'unchanged',
      }
    })


  // Cosmic elements.

  const proposedElements = elementIds.map(id => {

    const level = identity.elements[id]

    return level === null
      ? null
      : elementLevelMap[level]

  })


  const elementsChanged = proposedElements.some(
    (value, index) =>
      value !== snapshot.elements[index],
  )


  const elementRows: IdentityComparisonRow[] =
    elementIds.map((id, index) => {

      const before = snapshot.elements[index]
      const after = proposedElements[index]

      return {
        id,
        label: elements[id][0],

        before: elementLabel(before),
        after: elementLabel(after),

        change: describeChange(before, after),

        wasShared:
          snapshot.elementSharing &&
          before !== null,

        becomesPrivate:
          snapshot.elementSharing &&
          elementsChanged &&
          before !== null,
      }
    })


  // Existential compass.

  const compassChanged = identity.compass.some(
    (value, index) =>
      value !== snapshot.compass[index],
  )


  const compassRows: IdentityComparisonRow[] =
    compassAxisIds.map((id, index) => {

      const definition = compassAxes[id]

      const before = snapshot.compass[index]
      const after = identity.compass[index]

      return {
        id,
        label: definition.name,

        before: compassValueLabel(
          before,
          definition.first,
          definition.second,
        ),

        after: compassValueLabel(
          after,
          definition.first,
          definition.second,
        ),

        change: describeChange(before, after),

        wasShared:
          snapshot.compassSharing &&
          before !== null,

        becomesPrivate:
          snapshot.compassSharing &&
          compassChanged &&
          before !== null,
      }
    })


  const sections = [

    summarizeSection(
      'archetypes',
      'Arketipsel Kimlik',
      draft.approval.archetypes,
      archetypeRows,
    ),

    summarizeSection(
      'elements',
      'Kozmik Unsurlar',
      draft.approval.elements,
      elementRows,
    ),

    summarizeSection(
      'compass',
      'Varoluşsal Pusula',
      draft.approval.compass,
      compassRows,
    ),

  ]


  const approved = sections.filter(
    section => section.approved,
  )


  return {

    revision: snapshot.revision,

    stale:
      draft.baseRevision !== snapshot.revision,

    sections,

    approvedChanges: approved.reduce(
      (total, section) =>
        total + section.rows.filter(
          row => row.change !== 'unchanged',
        ).length,
      0,
    ),

    approvedRemovals: approved.reduce(
      (total, section) =>
        total + section.removals,
      0,
    ),

    approvedPrivacyChanges: approved.reduce(
      (total, section) =>
        total + section.privacyChanges,
      0,
    ),
  }
}
