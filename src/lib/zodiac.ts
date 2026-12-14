// KADİM TABLET: Güneş'in Tropikal Zodyak Konumu
// Sapien takviminin klasik burç aralıklarına göre hesaplanır.

export interface ZodiacInfo {
  isim: string
  turkce: string
}

/**
 * Verilen ay/gün için Güneş'in o an içinde bulunduğu burcu döndürür.
 * md karşılaştırması: ay*100 + gün formatı kullanılır (örn. 22 Temmuz -> 722)
 */
export function getSunZodiacSign(month: number, day: number): ZodiacInfo {
  const md = month * 100 + day

  if (md >= 321 && md <= 419) return { isim: 'Koc', turkce: 'Koç' }
  if (md >= 420 && md <= 520) return { isim: 'Boga', turkce: 'Boğa' }
  if (md >= 521 && md <= 620) return { isim: 'Ikizler', turkce: 'İkizler' }
  if (md >= 621 && md <= 722) return { isim: 'Yengec', turkce: 'Yengeç' }
  if (md >= 723 && md <= 822) return { isim: 'Aslan', turkce: 'Aslan' }
  if (md >= 823 && md <= 922) return { isim: 'Basak', turkce: 'Başak' }
  if (md >= 923 && md <= 1022) return { isim: 'Terazi', turkce: 'Terazi' }
  if (md >= 1023 && md <= 1121) return { isim: 'Akrep', turkce: 'Akrep' }
  if (md >= 1122 && md <= 1221) return { isim: 'Yay', turkce: 'Yay' }
  if (md >= 1222 || md <= 119) return { isim: 'Oglak', turkce: 'Oğlak' }
  if (md >= 120 && md <= 218) return { isim: 'Kova', turkce: 'Kova' }
  return { isim: 'Balik', turkce: 'Balık' } // 219 - 320
}