
export const sealVersion = '1.0' as const

export const sealFrames = {
  circle: 'Yalın Çember',
  laurel: 'Defne Tacı',
  spiral: 'Minos Spirali',
  meander: 'Meander',
  solar: 'Güneş Halkası',
  orbit: 'Yıldız Yörüngesi',
} as const

export const sealSymbols = {
  sun: { name: 'Güneş', meaning: 'Yaşam, açıklık' },
  crescent: { name: 'Hilal', meaning: 'Döngü, sezgi' },
  star: { name: 'Yıldız', meaning: 'Yön, umut' },
  eye: { name: 'Göz', meaning: 'İdrak, farkındalık' },
  tree: { name: 'Ağaç', meaning: 'Kökler, süreklilik' },
  vine: { name: 'Asma', meaning: 'Bereket, coşku' },
  flame: { name: 'Alev', meaning: 'İrade, dönüşüm' },
  wave: { name: 'Dalga', meaning: 'Akış, uyum' },
  mountain: { name: 'Dağ', meaning: 'Dayanıklılık' },
  key: { name: 'Anahtar', meaning: 'Keşif, eşik' },
  staff: { name: 'Asa', meaning: 'Rehberlik, otorite' },
  sword: { name: 'Kılıç', meaning: 'Kararlılık' },
  shield: { name: 'Kalkan', meaning: 'Koruma' },
  chalice: { name: 'Kadeh', meaning: 'Kabul, paylaşım' },
  mirror: { name: 'Ayna', meaning: 'Kendini tanıma' },
  lantern: { name: 'Fener', meaning: 'Arayış, aydınlanma' },
  crown: { name: 'Taç', meaning: 'Egemenlik' },
  mask: { name: 'Maske', meaning: 'Tezahür, kimlik' },
  owl: { name: 'Baykuş', meaning: 'Bilgelik' },
  raven: { name: 'Kuzgun', meaning: 'Gizem, dönüşüm' },
  butterfly: { name: 'Kelebek', meaning: 'Başkalaşım' },
  feather: { name: 'Tüy', meaning: 'Hafiflik, ifade' },
  lotus: { name: 'Lotus', meaning: 'Yenilenme' },
  labyrinth: { name: 'Labirent', meaning: 'Yolculuk, keşif' },
} as const

export const sealMaterials = {
  'ancient-gold': {
    name: 'Antik Altın',
    dark: '#765022',
    base: '#D9B36A',
    light: '#F5E0AD',
  },
  'aged-bronze': {
    name: 'Eskitilmiş Bronz',
    dark: '#49382A',
    base: '#A77C50',
    light: '#D2AE7A',
  },
  'moon-silver': {
    name: 'Ay Gümüşü',
    dark: '#59636E',
    base: '#B6C4D3',
    light: '#F1F4F7',
  },
  obsidian: {
    name: 'Obsidyen',
    dark: '#08090C',
    base: '#33333E',
    light: '#898696',
  },
  amethyst: {
    name: 'Ametist',
    dark: '#281A40',
    base: '#805D9C',
    light: '#BBA1D0',
  },
  marble: {
    name: 'Kadim Mermer',
    dark: '#8F806A',
    base: '#DED0B6',
    light: '#F5EDDD',
  },
} as const

export const sealAccents = {
  none: { name: 'Vurgu Yok', color: null },
  gold: { name: 'Altın', color: '#D9B36A' },
  silver: { name: 'Gümüş', color: '#C6D4E4' },
  burgundy: { name: 'Bordo', color: '#803544' },
  amethyst: { name: 'Ametist', color: '#A582C2' },
  aegean: { name: 'Ege Mavisi', color: '#548DA5' },
  olive: { name: 'Zeytin Yeşili', color: '#879263' },
  ivory: { name: 'Fildişi', color: '#F4E6CA' },
} as const

export const sealCosmicMarks = {
  none: 'İşaret Yok',
  stars: 'Yıldızlar',
  phases: 'Ay Evreleri',
  rays: 'Güneş Işınları',
  constellation: 'Takımyıldız',
} as const

export const sealLayouts = {
  symmetric: 'Simetrik',
  asymmetric: 'Asimetrik',
} as const

export type SealFrame = keyof typeof sealFrames
export type SealSymbol = keyof typeof sealSymbols
export type SealMaterial = keyof typeof sealMaterials
export type SealAccent = keyof typeof sealAccents
export type SealCosmicMark = keyof typeof sealCosmicMarks
export type SealLayout = keyof typeof sealLayouts

export type SealComposition = {
  version: typeof sealVersion
  frame: SealFrame
  center: SealSymbol
  companions: SealSymbol[]
  cosmicMark: SealCosmicMark
  material: SealMaterial
  accent: SealAccent
  layout: SealLayout
}

export function createSealDraft(): SealComposition {
  return {
    version: sealVersion,
    frame: 'circle',
    center: 'star',
    companions: [],
    cosmicMark: 'none',
    material: 'aged-bronze',
    accent: 'none',
    layout: 'symmetric',
  }
}

function isCatalogKey<T extends object>(
  catalog: T,
  value: unknown,
): value is keyof T {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(catalog, value)
  )
}

const compositionKeys = [
  'version',
  'frame',
  'center',
  'companions',
  'cosmicMark',
  'material',
  'accent',
  'layout',
] as const

export function isSealComposition(
  value: unknown,
): value is SealComposition {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    return false
  }

  const seal = value as Record<string, unknown>

  if (
    Object.keys(seal).length !== compositionKeys.length ||
    !compositionKeys.every(key =>
      Object.prototype.hasOwnProperty.call(seal, key),
    )
  ) {
    return false
  }

  return (
    seal.version === sealVersion &&
    isCatalogKey(sealFrames, seal.frame) &&
    isCatalogKey(sealSymbols, seal.center) &&
    Array.isArray(seal.companions) &&
    seal.companions.length <= 2 &&
    Array.from(seal.companions).every(symbol =>
      isCatalogKey(sealSymbols, symbol),
    ) &&
    isCatalogKey(sealCosmicMarks, seal.cosmicMark) &&
    isCatalogKey(sealMaterials, seal.material) &&
    isCatalogKey(sealAccents, seal.accent) &&
    isCatalogKey(sealLayouts, seal.layout)
  )
}

export function sealsEqual(
  first: SealComposition | null,
  second: SealComposition | null,
): boolean {
  if (first === null || second === null) {
    return first === second
  }

  return (
    first.version === second.version &&
    first.frame === second.frame &&
    first.center === second.center &&
    first.cosmicMark === second.cosmicMark &&
    first.material === second.material &&
    first.accent === second.accent &&
    first.layout === second.layout &&
    first.companions.length === second.companions.length &&
    first.companions.every(
      (symbol, index) => symbol === second.companions[index],
    )
  )
}

export function sealDescription(
  seal: SealComposition,
): string {
  return [
    sealSymbols[seal.center].name,
    sealFrames[seal.frame],
    ...seal.companions.map(symbol => sealSymbols[symbol].name),
    sealMaterials[seal.material].name,
    sealAccents[seal.accent].name,
    sealCosmicMarks[seal.cosmicMark],
    sealLayouts[seal.layout],
  ].join(' · ')
}
