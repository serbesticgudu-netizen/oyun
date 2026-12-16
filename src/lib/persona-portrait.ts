export const portraitBucket = 'persona-portreleri'

export const portraitFields = {
  kimlik_portresi_url: { label: 'Kimlik portresi', ratio: [1, 1], target: '1024 × 1024', alpha: false },
  portal_portresi_url: { label: 'Portal portresi', ratio: [4, 5], target: '1600 × 2000', alpha: true },
  tam_boy_portre_url: { label: 'Tam boy persona', ratio: [2, 3], target: '1600 × 2400', alpha: true },
} as const

export type PortraitField = keyof typeof portraitFields
export type PersonaPortraits = Partial<Record<PortraitField | 'gorsel_url', string | null>>

export function portraitPath(path: string | null | undefined, personaId?: string) {
  if (!path || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|webp)$/.test(path)) return null
  return !personaId || path.startsWith(personaId + '/') ? path : null
}

export function legacyPortraitUrl(value: string | null | undefined) {
  const url = value?.trim()
  if (!url) return null
  if (url.startsWith('/') && !/^\/[\/\\]/.test(url)) return url
  try {
    const parsed = new URL(url)
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? url : null
  } catch {
    return null
  }
}
