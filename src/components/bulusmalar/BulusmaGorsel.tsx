'use client'
import { useState } from 'react'
import '@/styles/bulusma-gorsel.css'
export function gorselAdresi(v: string | null | undefined): string | null {
  const s = v?.trim()
  if (!s || s.length > 2048 || !/^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*(:443)?\/[^\s<>"\\]*$/.test(s)) return null
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null } catch { return null }
}
function Resim({ src, tur }: { src: string; tur: 'kart' | 'banner' | 'onizleme' }) {
  const [hata, setHata] = useState(false)
  if (hata) return tur === 'onizleme' ? <p role="status">Görsel yüklenemedi.</p> : null
  // Arbitrary HTTPS sources are loaded directly, not through a server-side image proxy.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`bulusma-gorsel bulusma-gorsel-${tur}`} src={src} alt="" referrerPolicy="no-referrer" loading={tur === 'banner' ? 'eager' : 'lazy'} onError={() => setHata(true)} />
}
export function BulusmaGorsel({ url, tur }: { url: string | null | undefined; tur: 'kart' | 'banner' | 'onizleme' }) {
  const src = gorselAdresi(url)
  return src ? <Resim key={src} src={src} tur={tur} /> : tur === 'onizleme' && url?.trim() ? <p role="status">Geçerli bir HTTPS görsel adresi gir.</p> : null
}
