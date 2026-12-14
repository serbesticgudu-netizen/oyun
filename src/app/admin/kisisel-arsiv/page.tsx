'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'

type ArsivKaydi = {
  id: string
  kullanici_id: string
  tip: 'tablet' | 'gorev'
  referans_id: string
  created_at: string
}

export default function YonetimKisiselArsiv() {
  const [sayfa, setSayfa] = useState(0)
  const [deneme, setDeneme] = useState(0)
  const [sonuc, setSonuc] = useState<{
    sayfa: number
    deneme: number
    kayitlar: ArsivKaydi[]
    hata: string | null
  } | null>(null)

  useEffect(() => {
    let guncel = true
    async function yukle() {
      const { data, error } = await createClient().rpc('yonetim_kisisel_arsiv', { p_sayfa: sayfa })
      if (!guncel) return
      setSonuc({
        sayfa, deneme, kayitlar: data ?? [],
        hata: error?.code === '42501' ? 'Yönetici yetkisi gerekli.' : error ? 'Arşivler yüklenemedi.' : null,
      })
    }
    void yukle()
    return () => { guncel = false }
  }, [sayfa, deneme])

  const gorunum = sonuc?.sayfa === sayfa && sonuc.deneme === deneme ? sonuc : null

  return (
    <main className="mx-auto max-w-4xl p-6 text-white">
      <Link href="/admin" className="underline">Yönetim Paneli</Link>
      <h1 className="my-4 text-xl">Kişisel Arşivler</h1>
      {!gorunum ? <p role="status">Yükleniyor…</p> : gorunum.hata ? (
        <p role="alert">
          {gorunum.hata}{' '}
          <button className="underline" onClick={() => setDeneme(deger => deger + 1)}>Tekrar dene</button>
        </p>
      ) : (
        <>
          {gorunum.kayitlar.length === 0 && <p>Bu sayfada kayıt yok.</p>}
          <ul className="space-y-2">
            {gorunum.kayitlar.map(kayit => (
              <li key={kayit.id} className="break-all border-b border-white/10 py-2">
                <p>{kayit.tip === 'tablet' ? kayit.referans_id + ' kategorisi ziyaret edildi' : 'Görev kabul edildi'}</p>
                <p className="text-xs text-white/60">
                  {new Date(kayit.created_at).toLocaleString('tr-TR')} · Oyuncu {kayit.kullanici_id}
                  {kayit.tip === 'gorev' && ' · Görev ' + kayit.referans_id}
                </p>
              </li>
            ))}
          </ul>
          <nav aria-label="Arşiv sayfaları" className="mt-4 flex gap-4">
            <button disabled={sayfa === 0} onClick={() => setSayfa(deger => deger - 1)}>Önceki</button>
            <span>{sayfa + 1}</span>
            <button disabled={gorunum.kayitlar.length < 50} onClick={() => setSayfa(deger => deger + 1)}>Sonraki</button>
          </nav>
        </>
      )}
    </main>
  )
}
