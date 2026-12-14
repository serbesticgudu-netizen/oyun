export const personaDurumEtiketleri = {
  beklemede: 'İnceleme bekliyor',
  hazirlaniyor: 'Hazırlanıyor',
  tamamlandi: 'Onaylandı',
  reddedildi: 'Reddedildi',
} as const

export type PersonaDurumu = keyof typeof personaDurumEtiketleri
