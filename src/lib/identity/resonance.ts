import { archetypes, archetypeIds, elementIds, elements, families, type Archetype, type ElementId, type Family } from './catalog'

type Weights = readonly [Archetype, Archetype, Archetype]

const candidateObjects = {
  'ancient-lantern': ['sage', 'mystic', 'explorer'],
  'bronze-sword': ['warrior', 'guardian', 'rebel'],
  'silver-mirror': ['mystic', 'sage', 'lover'],
  'sacred-chalice': ['lover', 'healer', 'jester'],
  'theatre-mask': ['jester', 'creator', 'mystic'],
  'threshold-key': ['explorer', 'rebel', 'sage'],
  'ancient-staff': ['ruler', 'warrior', 'alchemist'],
  'sculptor-chisel': ['creator', 'alchemist', 'ruler'],
  'healing-bowl': ['healer', 'lover', 'guardian'],
  'broken-chain': ['rebel', 'explorer', 'warrior'],
  'bronze-shield': ['guardian', 'ruler', 'healer'],
  'alchemy-orb': ['alchemist', 'jester', 'creator'],
} as const satisfies Record<string, Weights>

const candidateEncounters = {
  'forgotten-temple': {
    decipher: ['sage', 'mystic', 'alchemist'], explore: ['explorer', 'rebel', 'warrior'],
    protect: ['guardian', 'ruler', 'healer'], recreate: ['creator', 'alchemist', 'rebel'],
  },
  'crownless-kingdom': {
    govern: ['ruler', 'guardian', 'sage'], liberate: ['rebel', 'explorer', 'jester'],
    defend: ['warrior', 'ruler', 'guardian'], unite: ['lover', 'healer', 'creator'],
  },
  'broken-statue': {
    restore: ['healer', 'lover', 'guardian'], transform: ['alchemist', 'creator', 'rebel'],
    interpret: ['mystic', 'sage', 'lover'], sculpt: ['creator', 'jester', 'explorer'],
  },
  'festival-of-masks': {
    entertain: ['jester', 'rebel', 'creator'], connect: ['lover', 'jester', 'healer'],
    discover: ['explorer', 'lover', 'mystic'], reinterpret: ['rebel', 'alchemist', 'warrior'],
  },
  'silent-oracle': {
    research: ['sage', 'explorer', 'ruler'], intuit: ['mystic', 'healer', 'sage'],
    synthesize: ['alchemist', 'mystic', 'jester'], question: ['jester', 'creator', 'mystic'],
  },
  'last-bridge': {
    protect: ['guardian', 'warrior', 'ruler'], labor: ['warrior', 'guardian', 'alchemist'],
    organize: ['ruler', 'sage', 'explorer'], heal: ['healer', 'warrior', 'lover'],
  },
} as const satisfies Record<string, Record<string, Weights>>

type ObjectId = keyof typeof candidateObjects
type Encounter = keyof typeof candidateEncounters
type Matrix = { objects: Record<ObjectId, Weights>; encounters: Record<Encounter, Record<string, Weights>> }
export type MatrixVersion = '1.0' | '1.1-candidate'
export const resonanceMatrices: Readonly<Record<MatrixVersion, Matrix>> = {
  '1.0': {
    objects: { ...candidateObjects, 'ancient-staff': ['ruler', 'guardian', 'warrior'], 'theatre-mask': ['jester', 'creator', 'rebel'] },
    encounters: { ...candidateEncounters, 'forgotten-temple': { ...candidateEncounters['forgotten-temple'], recreate: ['creator', 'alchemist', 'jester'] } },
  },
  '1.1-candidate': { objects: candidateObjects, encounters: candidateEncounters },
}

export type ArchetypeChoices = {
  calling: Family
  objects: readonly [ObjectId, ObjectId]
  encounters: { [K in Encounter]: keyof (typeof candidateEncounters)[K] }
}

export function scoreArchetypes(version: MatrixVersion, input: ArchetypeChoices) {
  if (!Object.hasOwn(resonanceMatrices, version) || !input || !Object.hasOwn(families, input.calling)
    || !Array.isArray(input.objects) || input.objects.length !== 2 || input.objects[0] === input.objects[1]
    || !input.encounters) throw new RangeError('Geçersiz arketip seçimi.')
  const matrix = resonanceMatrices[version]
  const scores = Object.fromEntries(archetypeIds.map(id => [id, Number(archetypes[id][1] === input.calling)])) as Record<Archetype, number>
  function add(weights: Weights) { weights.forEach((id, index) => { scores[id] += 3 - index }) }
  for (const key of input.objects) {
    if (!Object.hasOwn(matrix.objects, key)) throw new RangeError('Geçersiz nesne.')
    add(matrix.objects[key as ObjectId])
  }
  const encounters = Object.keys(matrix.encounters) as Encounter[]
  if (Object.keys(input.encounters).length !== encounters.length) throw new RangeError('Eksik veya fazla karşılaşma.')
  for (const key of encounters) {
    const choice = input.encounters[key]
    if (!Object.hasOwn(matrix.encounters[key], choice)) throw new RangeError('Geçersiz karşılaşma seçimi.')
    add(matrix.encounters[key][choice])
  }
  const points = Object.values(scores).sort((a, b) => b - a)
  const gap = points[0] - points[1]
  return { version, scores, leaders: archetypeIds.filter(id => scores[id] === points[0]), gap,
    interpretation: gap === 0 ? 'eşit rezonans' : gap <= 2 ? 'yakın rezonans' : gap <= 4 ? 'belirgin baskınlık' : 'güçlü baskınlık' }
}

export function scoreElements(input: { yasamak: ElementId; yaratmak: ElementId; yenidenKesfetmek: ElementId }) {
  if (!input || Object.keys(input).length !== 3) throw new RangeError('Üç unsur seçimi gerekli.')
  const scores = Object.fromEntries(elementIds.map(id => [id, 0])) as Record<ElementId, number>
  const weights = [['yasamak', 2], ['yaratmak', 3], ['yenidenKesfetmek', 3]] as const
  for (const [context, points] of weights) {
    const id = input[context]
    if (!Object.hasOwn(elements, id)) throw new RangeError('Geçersiz unsur seçimi.')
    scores[id] += points
  }
  const interpretation = Object.fromEntries(elementIds.map(id => [id,
    scores[id] === 0 ? 'Henüz belirgin değil' : scores[id] <= 2 ? 'Eşlik eden' : scores[id] === 3 ? 'Belirgin' : 'Güçlü']))
  return { version: '1.0', scores, interpretation }
}
