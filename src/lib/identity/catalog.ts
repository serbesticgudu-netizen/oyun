export const identityCatalogVersion = '1.0' as const

export const archetypes = {
  sage: ['Bilge', 'idrak', 'Bilgi ve kavrayış.'],
  mystic: ['Mistik', 'idrak', 'Sezgi ve sembolik anlam.'],
  explorer: ['Gezgin', 'idrak', 'Özgürlük ve keşif.'],
  ruler: ['Hükümdar', 'irade', 'Düzen ve sorumluluk.'],
  warrior: ['Savaşçı', 'irade', 'Cesaret ve disiplin.'],
  rebel: ['Asi', 'irade', 'Sorgulama ve özgürleşme.'],
  lover: ['Âşık', 'bag', 'Tutku ve bağ.'],
  healer: ['Şifacı', 'bag', 'Şefkat ve onarım.'],
  guardian: ['Muhafız', 'bag', 'Sadakat ve koruma.'],
  creator: ['Yaratıcı', 'yaratim', 'Hayal gücü ve yaratım.'],
  alchemist: ['Simyacı', 'yaratim', 'Dönüşüm ve sentez.'],
  jester: ['Hokkabaz', 'yaratim', 'Oyun ve mizah.'],
} as const

export const families = { idrak: 'İdrak', irade: 'İrade', bag: 'Bağ', yaratim: 'Yaratım' } as const
export type Archetype = keyof typeof archetypes
export type Family = keyof typeof families
export const archetypeIds = Object.keys(archetypes) as Archetype[]

export const elements = {
  gaia: ['Gaia', 'Toprak', 'Köklenme ve süreklilik.'],
  hydor: ['Hydor', 'Su', 'Akış ve uyum.'],
  aer: ['Aer', 'Hava', 'Hareket ve düşünce.'],
  pyr: ['Pyr', 'Ateş', 'İrade ve dönüşüm.'],
  phos: ['Phos', 'Işık', 'Berraklık ve açığa çıkış.'],
  skia: ['Skia', 'Gölge', 'Derinlik ve mahremiyet.'],
  aither: ['Aither', 'Eter', 'Bütünleşme ve bağ.'],
} as const
export type ElementId = keyof typeof elements
export const elementIds = Object.keys(elements) as ElementId[]

export const manualStates = {
  ortuk: 'Örtük', eslik: 'Eşlik eden', baskin: 'Baskın', gelisen: 'Gelişen',
} as const
export type ManualState = keyof typeof manualStates
export const archetypeRoles = ['Baskın arketip', 'İkincil arketip', 'Gelişen arketip'] as const
