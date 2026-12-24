'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'

const button = 'border border-white/20 rounded px-2 py-1 text-sm'
const field = 'bg-black border border-white/20 p-2 text-white'
type Kaynak = { id: string; tur: string; baslik: string; durum: string }
type Oturum = { id: string; baslik: string; kapali: boolean }
type Kuyruk = { hedef: string; hata: string | null; deneme: number; tekrar_at: string }
type Devir = { id: string; esya: string; gonderen: string; alici: string; tamamlandi: boolean; iptal: boolean; alici_onay: boolean; muhur: boolean }
type Uretim = { id: string; ad: string; anlati: string; esya?: string }

export function KaynakPanel() {
  const [state, setState] = useState<{ olaylar: Kaynak[]; oturumlar: Oturum[]; bekleyen: Kuyruk[] }>()
  const [message, setMessage] = useState('')
  async function load() {
    const { data, error } = await createClient().rpc('e4_kaynak_yonetim')
    if (error) setMessage(error.message)
    else setState(data)
  }
  async function call(name: string, args: Record<string, unknown>) {
    const { error } = await createClient().rpc(name, args)
    setMessage(error?.message ?? 'Kaydedildi')
    if (!error) await load()
  }
  return <details className="border border-white/20 p-3 text-white/80" onToggle={e => { if (e.currentTarget.open) void load() }}>
    <summary>Buluşma ve Ruh Geçidi Hafıza kaynakları</summary>
    {state?.bekleyen.map(q => <p key={q.hedef} className="break-all">{q.hedef} · {q.hata ?? 'Bekliyor'} · {q.deneme} deneme
      <button className={button} onClick={() => call('e4_kaynak_tekrar', { hedef: q.hedef })}>Tekrar işle</button></p>)}
    {state?.olaylar.map(o => <p key={o.id}>{o.baslik} · {o.durum}
      <button className={button} onClick={() => {
        const yeni_baslik = prompt('Düzeltilmiş başlık', o.baslik)
        const yeni_durum = prompt('gecerli / baglanti_kapali / iptal', o.durum)
        const neden = prompt('Gerekçe')
        if (yeni_baslik && yeni_durum && neden) void call('e4_olay_duzelt', { hedef: o.id, yeni_baslik, yeni_durum, neden })
      }}>Düzelt</button></p>)}
    <form className="grid gap-2 my-2" onSubmit={e => {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      void call('e4_ruh_dogrula', { oturum: f.get('oturum'), persona: f.get('persona'), kanit: f.get('kanit'), gecerli: f.get('durum') === 'evet' })
    }}>
      <label>Ruh Geçidi oturumu<select required name="oturum" className={field}><option value="">Seç</option>{state?.oturumlar.map(o => <option key={o.id} value={o.id}>{o.baslik} · {o.kapali ? 'Kapalı' : 'Açık'}</option>)}</select></label>
      <input required name="persona" placeholder="Persona UUID" className={field}/>
      <textarea required name="kanit" placeholder="Bağımsız katılım kanıtı" className={field}/>
      <select name="durum" className={field}><option value="evet">Doğrula</option><option value="hayir">Geçersiz say</option></select>
      <button className={button}>Kaydet</button>
    </form>
    {message && <p role="status">{message}</p>}
  </details>
}

export function EkonomiPanel({ admin = false }: { admin?: boolean }) {
  const [devirler, setDevirler] = useState<Devir[]>([])
  const [uretimler, setUretimler] = useState<Uretim[]>([])
  const [message, setMessage] = useState('')
  const [hesap, setHesap] = useState('')
  const [gecmis, setGecmis] = useState<{toz: {id:string;miktar:number;tur:string;gerekce:string}[]; esya:{id:string;esya:string;tur:string}[]}>()
  async function load() {
    const client = createClient()
    const {data:{user}} = await client.auth.getUser()
    setHesap(user?.id ?? '')
    const [d,u] = await Promise.all([client.rpc('e4_devir_liste'), client.rpc('e4_uretim_liste')])
    setDevirler(d.data ?? [])
    setUretimler(u.data ?? [])
    setMessage(d.error?.message ?? u.error?.message ?? '')
  }
  async function call(name:string,args:Record<string,unknown>) {
    const {error} = await createClient().rpc(name,args)
    if(error) setMessage(error.message)
    else { await load(); setMessage('İşlem tamamlandı') }
  }
  return <details className="border border-white/20 p-3 text-white/80" onToggle={e=>{if(e.currentTarget.open)void load()}}>
    <summary>Sandık işlemleri ve geçmiş</summary>
    {!admin && <form className="grid gap-2 my-2" onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget)
      void call('e4_uretim_taslak',{ad:f.get('ad'),anlati:f.get('anlati')})
    }}><input name="ad" required placeholder="Eşya adı" className={field}/><textarea name="anlati" required placeholder="Üretim anlatısı" className={field}/><button className={button}>Üretim taslağı</button></form>}
    {uretimler.map(u=><p key={u.id}>{u.ad} · {u.esya?'Mühürlü':'Bekliyor'} · {u.anlati}
      {admin&&!u.esya&&<button className={button} onClick={()=>{const urun=prompt('Eşya katalog UUID');if(urun)void call('e4_uretim_muhur',{hedef:u.id,urun})}}>Mühürle</button>}</p>)}
    {admin&&<form className="grid gap-2 my-2" onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget)
      void call('e4_esya_edin',{anahtar:crypto.randomUUID(),kisi:f.get('kisi'),urun:f.get('urun'),adet:Number(f.get('adet')),neden:f.get('neden')})
    }}><input name="kisi" required placeholder="Alıcı hesap UUID" className={field}/><input required name="urun" placeholder="Ürün UUID" className={field}/><input required name="adet" type="number" min="1" defaultValue="1" className={field}/><input required name="neden" placeholder="Edinim gerekçesi" className={field}/><button className={button}>Teslim et</button></form>}
    {devirler.map(d=><p className="break-all" key={d.id}>{d.esya} · {d.iptal?'İptal':d.tamamlandi?'Tamamlandı':'Bekliyor'}
      {!d.iptal&&!d.tamamlandi&&<>{(admin||d.alici===hesap)&&<button className={button} onClick={()=>call('e4_devir_onay',{hedef:d.id})}>{admin?'Mühürle':'Kabul et'}</button>}<button className={button} onClick={()=>call('e4_devir_iptal',{hedef:d.id})}>İptal et</button></>}</p>)}
    <button className={button} onClick={async()=>{const hedef=admin?prompt('Hesap UUID',hesap):hesap;if(hedef){const {data,error}=await createClient().rpc('e4_ekonomi_gecmis',{hedef});if(error)setMessage(error.message);else setGecmis(data)}}}>Hareket geçmişi</button>
    {gecmis?.toz.map(h=><p key={h.id}>{h.tur} · {h.miktar} · {h.gerekce}
      {admin && h.tur!=='duzeltme' && <button className={button} onClick={()=>{
        const neden=prompt('Düzeltme gerekçesi')
        if(neden)void call('e4_toz_duzelt',{hedef:h.id,anahtar:crypto.randomUUID(),neden})
      }}>Düzelt</button>}</p>)}
    {gecmis?.esya.map(h=><p key={h.id}>{h.tur} · {h.esya}
      {admin && h.tur==='yok' && <button className={button} onClick={()=>{
        const kisi=prompt('Yeni sahip hesap UUID')
        const neden=prompt('Yeniden var etme gerekçesi')
        if(kisi&&neden)void call('e4_esya_yeniden',{hedef:h.esya,kisi,anahtar:crypto.randomUUID(),neden})
      }}>Yeniden var et</button>}</p>)}
    {message&&<p role="status">{message}</p>}
  </details>
}
