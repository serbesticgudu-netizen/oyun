'use client'
import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { TheiaModal } from '@/components/ui/TheiaModal'
import { BulusmaGorsel } from './BulusmaGorsel'

type Secim = { value:string|null; change:(v:string|null)=>void }
export function Gecit({value,change,noktalar}:Secim & {noktalar:{id:string;isim:string}[]}) {
  const [open,setOpen]=useState(false)
  const [id,setId]=useState(value)
  return <div className="grid gap-2">
    <button type="button" onClick={()=>{setId(value);setOpen(true)}}>Ruh Geçidi seç · {noktalar.find(n=>n.id===value)?.isim || 'Seçilmedi'}</button>
    <Link href="/harita">+ Yeni Geçit Noktası</Link>
    {open && <TheiaModal title="Ruh Geçidi" onClose={()=>setOpen(false)}>
      <div className="grid gap-3 max-h-[55dvh] overflow-auto">
        {!noktalar.length && <p>Geçit noktası yok.</p>}
        {[{id:null,isim:'Yok'},...noktalar].map(n=><label key={n.id??'none'}><input type="radio" name="gecit" checked={n.id===id} onChange={()=>setId(n.id)}/> {n.isim}</label>)}
      </div>
      <button type="button" onClick={()=>{change(id);setOpen(false)}}>Seç</button>
      <button type="button" onClick={()=>setOpen(false)}>İptal</button>
    </TheiaModal>}
  </div>
}

const limit=24
const bucket=()=>createClient().storage.from('Bulusmalar')
const url=(path:string)=>bucket().getPublicUrl(path).data.publicUrl
type Dosya={name:string;id:string|null}
function Galeri({sec,kapat}:{sec:(v:string)=>void;kapat:()=>void}) {
  const [{dir,page},go]=useState({dir:'',page:0})
  const [result,set]=useState<Dosya[]|null|false>(null)
  function git(dir:string,page=0){set(null);go({dir,page})}
  useEffect(()=>{
    let active=true
    bucket().list(dir,{limit:limit+1,offset:page*limit,sortBy:{column:'name',order:'asc'}})
      .then(({data,error})=>{if(active)set(error?false:data)})
      .catch(()=>{if(active)set(false)})
    return ()=>{active=false}
  },[dir,page])
  const items=result && result.slice(0,limit).filter(f=>!/[\\/]/.test(f.name) && !f.name.startsWith('.') && !/%2e|%2f|%5c/i.test(f.name) && (!f.id || /.(jpe?g|png|webp|gif|avif)$/i.test(f.name)))
  return <TheiaModal title="Görsel galerisi" onClose={kapat}>
    {dir && <button type="button" onClick={()=>git(dir.split('/').slice(0,-1).join('/'))}>↑ Üst klasör</button>}
    <p>/{dir} · Sayfa {page+1}</p>
    {result===false?<p role="alert">Galeri yüklenemedi.</p>:!items?<p>Yükleniyor…</p>:!items.length?<p>Bu sayfada görsel yok.</p>:
      <div className="grid grid-cols-2 gap-2 max-h-[55dvh] overflow-auto">{items.map(f=>{
        const path=dir?dir+'/'+f.name:f.name
        return <button type="button" key={path} onClick={()=>f.id?sec(url(path)):git(path)}>
          {f.id?<BulusmaGorsel url={url(path)} tur="onizleme"/>:'Klasör · '}{f.name}
        </button>
      })}</div>}
    <button type="button" disabled={!page} onClick={()=>git(dir,page-1)}>Önceki</button>
    <button type="button" disabled={!result||result.length<=limit} onClick={()=>git(dir,page+1)}>Sonraki</button>
  </TheiaModal>
}

export function ResimSec({value,change,busy,setBusy}:Secim & {busy:boolean;setBusy:(v:boolean)=>void}) {
  const [open,setOpen]=useState(false)
  const [error,setError]=useState('')
  const lock=useRef(false)
  const alive=useRef(false)
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[])
  async function upload(file:File){
    if(lock.current)return
    const ext=file.name.match(/.(jpe?g|png|webp)$/i)?.[1].toLowerCase()
    if(!ext || file.type!=='image/'+(ext==='jpg'?'jpeg':ext) || !file.size || file.size>10*1024*1024){
      setError('JPEG, PNG veya WebP seç. Uzantı ve dosya türü eşleşmeli, boyut en fazla 10 MiB olmalı.')
      return
    }
    lock.current=true
    setBusy(true)
    setError('')
    try {
      const path='uploads/'+crypto.randomUUID()+'.'+ext
      const {error}=await bucket().upload(path,file,{upsert:false,contentType:file.type})
      if(error)throw error
      if(alive.current)change(url(path))
    } catch {
      if(alive.current)setError('Görsel yüklenemedi. Yetkini ve bağlantını kontrol et.')
    } finally {
      lock.current=false
      if(alive.current)setBusy(false)
    }
  }
  return <div className="grid gap-2 min-w-0">
    <p>Görseller herkese açıktır. Hassas görsel yükleme.</p>
    <button type="button" onClick={()=>setOpen(true)}>Galeriden Seç</button>
    <label>Görsel Yükle<input className="block w-full" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
      const f=e.target.files?.[0]
      e.target.value=''
      if(f)void upload(f)
    }}/></label>
    {busy && <p role="status">Yükleniyor…</p>}
    {error && <p role="alert">{error}</p>}
    {value && <button type="button" onClick={()=>change(null)}>Seçimi kaldır</button>}
    {open && <Galeri kapat={()=>setOpen(false)} sec={v=>{change(v);setOpen(false);setError('')}}/>}
  </div>
}
