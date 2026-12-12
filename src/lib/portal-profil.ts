export const kullaniciIdDeseni = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

export function portalProfilAdresi(
  kullaniciId: string,
  karakterAdi: string | null | undefined,
  karakterler: { kullanici_id: string; karakter_adi: string | null }[],
) {
  if (!karakterAdi || !karakterAdi.trim() || karakterAdi === '.' || karakterAdi === '..') {
    return `/portal/${encodeURIComponent(kullaniciId)}`
  }

  const adres = `/portal/${encodeURIComponent(karakterAdi)}`
  return karakterler.some(k => k.kullanici_id !== kullaniciId && k.karakter_adi === karakterAdi)
    ? `${adres}?profil=${encodeURIComponent(kullaniciId)}`
    : adres
}
