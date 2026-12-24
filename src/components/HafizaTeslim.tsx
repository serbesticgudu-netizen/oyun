'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'

type Durum = {
  bekleyen: number
  gorev: number
  hatalar: { olay: string; persona: string; deneme: number; hata: string; tekrar_at: string }[]
}

export function TeslimYonetimi() {
  const [durum, goster] = useState<Durum>()
  const [mesgul, bekle] = useState(false)
  const [hata, bildir] = useState(false)
  async function kontrol(yeniden: boolean) {
    bekle(true)
    const { data, error } = await createClient().rpc('e4_teslimat_yonet', { yeniden })
    bildir(!!error)
    if (!error) goster(data)
    bekle(false)
  }
  return <details className="my-3 rounded border border-white/15 p-3 text-sm text-white/80"
    onToggle={e => { if (e.currentTarget.open) void kontrol(false) }}>
    <summary className="cursor-pointer">Hafıza teslimatları</summary>
    {hata && <p role="alert">Teslimat bilgileri alınamadı.</p>}
    {durum && <>
      <p className="my-2" aria-live="polite">Bekleyen iz sayısı {durum.bekleyen} · Görev arşivi {durum.gorev}</p>
      {durum.hatalar.map(h => <p className="break-all" key={h.olay + h.persona}>
        Olay {h.olay} · Persona {h.persona} · {h.deneme} deneme · Hata {h.hata} · Sonraki deneme {new Date(h.tekrar_at).toLocaleString('tr-TR')}
      </p>)}
    </>}
    <button type="button" disabled={mesgul} className="mt-2 rounded border border-white/30 p-2" onClick={() => kontrol(true)}>
      {mesgul ? 'İşleniyor…' : 'Bekleyenleri yeniden işle'}
    </button>
  </details>
}

export function HafizaBildirimleri() {
  const [izler, goster] = useState<string[]>([])
  useEffect(() => {
    let aktif = true
    createClient().rpc('e4_bildirimler').then(({ data }) => {
      if (aktif && data) goster(data.map((b: { iz_id: string }) => b.iz_id))
    })
    return () => { aktif = false }
  }, [])
  if (!izler.length) return null
  return <button type="button" className="text-xs text-amber-200" onClick={async () => {
    const { data, error } = await createClient().rpc('e4_bildirimler', { okunan: izler })
    if (!error) goster(data.map((b: { iz_id: string }) => b.iz_id))
  }}>{izler.length} yeni Hafıza kaydı · Okundu işaretle</button>
}
