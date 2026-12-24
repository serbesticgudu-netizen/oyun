'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase'

type Anlati = { id:string; tur:string; metin:string; durum:string; gerekce?:string; etkin:boolean; iz?:string; olay_at?:string }
type Gorev = { maliyet:number; mod:string; id:string; baslik:string; onbilgi:string; icerik?:string; deneme?:string; durum?:string; son?:string }
const button='border border-white/30 rounded p-2 text-sm text-white'
export function HafizaPanel({ admin=false }: {admin?:boolean}) {
 const [rows,setRows]=useState<Anlati[]>([])
 const [message,setMessage]=useState('')
 const [itiraz,setItiraz]=useState<{id:string;tur:string;metin:string;sonuc?:string}[]>([])
 async function load(){ const c=createClient(); const {data,error}=await c.rpc('e4_anlati_liste'); setRows(data??[]);setMessage(error?.message??'');if(admin){const r=await c.rpc('e4_itiraz_liste');setItiraz(r.data??[])} }
 async function call(name:string,args:Record<string,unknown>){const {error}=await createClient().rpc(name,args);if(error){setMessage(error.message);return}await load()}
 return <details className="border border-white/15 p-3 text-white/80" onToggle={e=>{if(e.currentTarget.open)void load()}}>
 <summary>Kişisel Anılar {admin?'· İnceleme':''}</summary>
 {!admin && <form className="grid gap-2 my-3" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await call('e4_anlati_yaz',{tur:f.get('tur'),metin:f.get('metin'),tarih:f.get('tarih')?new Date(String(f.get('tarih'))).toISOString():null})}}>
 <select name="tur" className="bg-black p-2"><option value="ani">Anı</option><option value="niyet">Niyet</option></select><input name="tarih" type="date" className="bg-black p-2"/><textarea required name="metin" className="bg-black p-2" placeholder="Anlatı"/><button className={button}>Taslak oluştur</button></form>}
 {rows.map(a=><article key={a.id} className="my-2 border border-white/15 p-2"><p>{a.tur} · {a.durum} {!a.etkin && '· Önceki sürüm'}</p><p className="whitespace-pre-wrap">{a.metin}</p>{a.gerekce&&<p>{a.gerekce}</p>}
 {!admin&&a.etkin&&['muhurlu','ozel','iade'].includes(a.durum)&&<button className={button} onClick={()=>{const metin=prompt('Yeni anlatı sürümü',a.metin);if(metin)void call('e4_anlati_yaz',{tur:a.tur,metin,tarih:a.olay_at??null,iz:a.iz??null,onceki:a.id})}}>Yeni sürüm</button>}
 {!admin&&['taslak','iade','ozel'].includes(a.durum)&&<button className={button} onClick={()=>{if(confirm('Bu mühürsüz taslak silinsin mi?'))void call('e4_anlati_sil',{hedef:a.id})}}>Sil</button>}
 {!admin&&['taslak','iade','ozel'].includes(a.durum)&&<button className={button} onClick={()=>call('e4_anlati_sun',{hedef:a.id,kapsam:'kabile'})}>Kabileye paylaşmak için gönder</button>}
 {admin&&['bekliyor','geri_inceleme'].includes(a.durum)&&<><button className={button} onClick={()=>call('e4_anlati_karar',{hedef:a.id,karar:'muhurlu'})}>Mühürle</button><button className={button} onClick={()=>{const neden=prompt('İade gerekçesi');if(neden)void call('e4_anlati_karar',{hedef:a.id,karar:'iade',neden})}}>İade</button></>}
 {!admin&&['taslak','iade','ozel'].includes(a.durum)&&<><button className={button} onClick={()=>call('e4_anlati_sun',{hedef:a.id,kapsam:'kisisel'})}>Özel olarak gönder</button><button className={button} onClick={()=>call('e4_anlati_sun',{hedef:a.id,kapsam:'genel'})}>Paylaşım için gönder</button></>}
 {!admin&&a.durum==='muhurlu'&&<button className={button} onClick={()=>{const metin=prompt('İtirazınız');if(metin)void call('e4_itiraz_yaz',{hedef:a.id,tur:'itiraz',metin})}}>İtiraz</button>}</article>)}
 {admin&&itiraz.map(i=><article key={i.id} className="my-2"><p>{i.tur} · {i.metin} · {i.sonuc??'Bekliyor'}</p>{!i.sonuc&&['ret','iade','geri_inceleme','daralt'].map(karar=><button key={karar} className={button} onClick={()=>{const neden=prompt('Gerekçe');if(neden)void call('e4_itiraz_karar',{hedef:i.id,karar,neden})}}>{karar}</button>)}</article>)}
 {message&&<p role="alert">{message}</p>}</details>
}
export function GorevPanel({admin=false}:{admin?:boolean}) {
 const [rows,setRows]=useState<Gorev[]>([]);const [message,setMessage]=useState('')
 const [review,setReview]=useState<{id:string;baslik:string;durum:string;kanitlar?:string[]}[]>([])
 async function load(){const c=createClient();const r=await c.rpc('e4_gorev_liste');setRows(r.data??[]);setMessage(r.error?.message??'');if(admin){const q=await c.rpc('e4_gorev_yonetim');setReview(q.data??[])}}
 async function call(name:string,args:Record<string,unknown>){const {error}=await createClient().rpc(name,args);if(error)setMessage(error.message);else await load()}
 return <details className="border border-white/15 p-3 text-white/80" onToggle={e=>{if(e.currentTarget.open)void load()}}><summary>Yeni Görevler</summary>
 {admin&&<form className="grid gap-2 my-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void call('e4_gorev_yayinla',{baslik:f.get('baslik'),onbilgi:f.get('onbilgi'),icerik:f.get('icerik'),mod:f.get('mod'),tekrar:f.has('tekrar'),sabit_son:f.get('sabit')?new Date(String(f.get('sabit'))).toISOString():null,sure_saat:f.get('sabit')?null:Number(f.get('sure')),maliyet:Number(f.get('maliyet')),terk:f.has('terk'),odul:Number(f.get('odul')),kapsam:'genel'})}}><input required name="baslik" placeholder="Başlık" className="bg-black p-2"/><textarea required name="onbilgi" placeholder="Ön bilgi, risk ve maliyet" className="bg-black p-2"/><textarea required name="icerik" placeholder="Görev içeriği" className="bg-black p-2"/><select name="mod" className="bg-black"><option value="kabul">Kabul</option><option value="basvuru">Başvuru</option><option value="atama">Atama</option></select><label>Sabit son tarih<input name="sabit" type="datetime-local" className="bg-black"/></label><label>Giriş maliyeti<input name="maliyet" type="number" min="0" defaultValue="0" className="bg-black"/></label><label>Süre (saat)<input name="sure" type="number" min="1" defaultValue="24" className="bg-black"/></label><label>Ödül<input name="odul" type="number" min="0" defaultValue="0" className="bg-black"/></label><label><input type="checkbox" name="tekrar"/> Tekrarlanabilir</label><label><input type="checkbox" name="terk"/> Terk edilebilir</label><button className={button}>Yayınla</button></form>}
 {rows.map(g=><article key={g.id} className="my-2 border border-white/10 p-2"><h3>{g.baslik}</h3><p>{g.onbilgi}</p><p>Giriş maliyeti {g.maliyet} Yıldız Tozu</p><p>{g.icerik}</p><p>{g.durum} {g.son&&new Date(g.son).toLocaleString('tr-TR')}</p>{!g.deneme&&g.mod!=='atama'&&<button className={button} onClick={()=>call('e4_gorev_basla',{hedef:g.id})}>{g.mod==='basvuru'?'Başvur':'Kabul et'}</button>}{g.durum==='aktif'&&<><button className={button} onClick={()=>{const metin=prompt('Kanıt');if(metin)void call('e4_gorev_kanit',{hedef:g.deneme,metin})}}>Kanıt gönder</button><button className={button} onClick={()=>call('e4_gorev_terk',{hedef:g.deneme})}>Terk et</button></>}</article>)}
 {admin&&review.map(r=><article key={r.id}><p>{r.baslik} · {r.durum}</p>{r.kanitlar?.map((k,i)=><p key={i}>{k}</p>)}{(r.durum==='basvuru'?['aktif','ret']:r.durum==='kanit'?['aktif','tamamlandi','basarisiz','iptal']:[]).map(yeni=><button className={button} key={yeni} onClick={()=>{const neden=prompt('Gerekçe');if(neden)void call('e4_gorev_karar',{hedef:r.id,yeni,neden})}}>{yeni}</button>)}</article>)}
 {message&&<p role="alert">{message}</p>}</details>
}
