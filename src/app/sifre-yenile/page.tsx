'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function SifreYenile() {
  const [sifre, setSifre] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [hazir, setHazir] = useState(false)
  const [mesaj, setMesaj] = useState('Bağlantı doğrulanıyor…')
  const [yukleniyor, setYukleniyor] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === 'PASSWORD_RECOVERY' && session) {
        setHazir(true)
        setMesaj('')
      }
    })
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (data.session && !error) {
        setHazir(true)
        setMesaj('')
      } else {
        setMesaj('Bağlantı geçersiz veya süresi dolmuş. Giriş ekranından yeni bağlantı iste.')
      }
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  async function guncelle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!hazir || yukleniyor) return
    if (sifre !== tekrar || sifre.length < 8) {
      setMesaj('Şifreler eşleşmeli ve en az 8 karakter olmalı.')
      return
    }
    setYukleniyor(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password: sifre })
    if (error) {
      setMesaj('Şifre güncellenemedi. Bağlantını ve şifre koşullarını kontrol et.')
      setYukleniyor(false)
      return
    }
    await supabase.auth.signOut({ scope: 'local' })
    router.replace('/giris')
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center" style={{ backgroundImage: "url('/theia-bg.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div className="absolute inset-0 bg-black/70" />
      <div className="relative z-10 w-full max-w-sm flex flex-col items-center gap-6 p-8 border border-white/10 bg-black/60">
        <h1 className="text-white text-2xl tracking-widest uppercase">Şifre Yenile</h1>
        {hazir && <form onSubmit={guncelle} className="w-full flex flex-col gap-6">
          <input aria-label="Yeni şifre" type="password" autoComplete="new-password" required minLength={8} placeholder="Yeni şifre" value={sifre} onChange={e => setSifre(e.target.value)} className="w-full bg-transparent border border-white/20 text-white px-4 py-3" />
          <input aria-label="Yeni şifre tekrar" type="password" autoComplete="new-password" required minLength={8} placeholder="Yeni şifre tekrar" value={tekrar} onChange={e => setTekrar(e.target.value)} className="w-full bg-transparent border border-white/20 text-white px-4 py-3" />
          <button disabled={yukleniyor} className="w-full border border-white/40 text-white py-3 uppercase disabled:opacity-40">Şifreyi Güncelle</button>
        </form>}
        {mesaj && <p role="status" className="text-white/70 text-sm text-center">{mesaj}</p>}
        <a href="/giris" className="text-white/60 text-xs">Girişe dön</a>
      </div>
    </main>
  )
}
