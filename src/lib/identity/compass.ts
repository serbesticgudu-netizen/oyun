
export const compassVersion = '1.0' as const

export const compassAxes = {
  insight: {
    name: 'İdrak',
    first: 'Akıl',
    second: 'Sezgi',
  },
  sovereignty: {
    name: 'Egemenlik',
    first: 'Düzen',
    second: 'Özgürlük',
  },
  belonging: {
    name: 'Aidiyet',
    first: 'Bireysellik',
    second: 'Birliktelik',
  },
  continuity: {
    name: 'Süreklilik',
    first: 'Muhafaza',
    second: 'Dönüşüm',
  },
  volition: {
    name: 'İrade',
    first: 'Tefekkür',
    second: 'Eylem',
  },
  manifestation: {
    name: 'Tezahür',
    first: 'Görünürlük',
    second: 'Mahremiyet',
  },
  truth: {
    name: 'Hakikat',
    first: 'Madde',
    second: 'Aşkınlık',
  },
} as const

export type CompassAxis = keyof typeof compassAxes

export const compassAxisIds = [
  'insight',
  'sovereignty',
  'belonging',
  'continuity',
  'volition',
  'manifestation',
  'truth',
] as const satisfies readonly CompassAxis[]

export const compassPositions = [
  -100, -50, 0, 50, 100,
] as const

export type CompassPosition =
  typeof compassPositions[number]

export type CompassValue = CompassPosition | null

export type CompassValues = [
  CompassValue,
  CompassValue,
  CompassValue,
  CompassValue,
  CompassValue,
  CompassValue,
  CompassValue,
]

export function emptyCompass(): CompassValues {
  return [null, null, null, null, null, null, null]
}

export function isCompassValue(
  value: unknown,
): value is CompassValue {
  return value === null
    || compassPositions.some(position => position === value)
}

export function isCompassValues(
  value: unknown,
): value is CompassValues {
  return Array.isArray(value)
    && value.length === compassAxisIds.length
    && Array.from(value).every(isCompassValue)
}

export function compassLabel(
  axis: CompassAxis,
  value: CompassValue,
): string {
  const { first, second } = compassAxes[axis]

  switch (value) {
    case -100:
      return first
    case -50:
      return `${first} ağırlıklı`
    case 0:
      return `${first} ve ${second}`
    case 50:
      return `${second} ağırlıklı`
    case 100:
      return second
    case null:
      return 'Henüz keşfedilmedi'
  }
}

export function hasCompassValues(
  values: CompassValues,
): boolean {
  return values.some(value => value !== null)
}

export function isCompassComplete(
  values: CompassValues,
): boolean {
  return values.every(value => value !== null)
}

export function compassRadius(
  value: CompassPosition,
): number {
  return 0.2 + ((value + 100) / 200) * 0.8
}
