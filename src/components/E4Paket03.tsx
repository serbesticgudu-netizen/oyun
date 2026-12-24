'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'

const button='border border-white/20 rounded px-3 py-1 text-sm'
const input='bg-black border border-white/20 p-2 text-white text-sm'
type Persona={id:string;karakter_adi:string}
type BagTuru={id:string;ad:string;yapi:string}
type Uye={persona:string;ad:string;rol:string;onay_at?:string;baslangic_at?:string;bitis_at?:string}
type Bag={id:string;tur:string;ad?:string;yapi:string;durum:string;ant:string;hikaye?:string;uyeler:Uye[]}
type Evrim={id:string;persona:string;durum:string;degisiklik:Record<string,unknown>;onceki:unknown;sonuc?:unknown;gerekce?:string;basvuru_at:string;muhur_at?:string}

export function KozmikBagPanel({admin=false,persona}:{admin?:boolean;persona?:string}) {
 const [turler,setTurler]=useState<BagTuru[]>([])
 const [kisiler,setKisiler]=useState<Persona[]>([])
 const [baglar,setBaglar]=useState<Bag[]>([])
 const [kimlik,setKimlik]=useState('')
 const [mesaj,setMesaj]=useState('')
 const [antlar,setAntlar]=useState<Record<string,{id:string;ant:string;kosullar:string;durum:string}[]>>({})
 async function load(){
  const c=createClient()
  const [t,p,b,k]=await Promise.all([c.rpc('e4_bag_turleri'),c.from('karakterler').select('id,karakter_adi').eq('durum','tamamlandi'),c.rpc('e4_bag_liste',persona?{hedef:persona}:{}),c.rpc('e4_kimlik')])
  setTurler(t.data??[]);setKisiler(p.data??[]);setBaglar(b.data??[]);setKimlik(k.data?.persona??'');setMesaj(b.error?.message??'')
 }
 async function call(name:string,args:Record<string,unknown>){const {error}=await createClient().rpc(name,args);if(error)setMesaj(error.message);else{await load();setMesaj('İşlem kaydedildi.')}}
 return <details className="border border-violet-400/20 p-3 text-white/80" onToggle={e=>{if(e.currentTarget.open)void load()}}>
 <summary>Kozmik Bağlar</summary>
 {!admin&&!persona&&<form className="grid gap-2 my-3" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void call('e4_bag_teklif',{tur:f.get('tur'),kisiler:f.getAll('kisiler'),ant:f.get('ant'),ad:f.get('ad')||null,hikaye:f.get('hikaye')||null,sembol:f.get('sembol')||null})}}>
   <select name="tur" required className={input}><option value="">Bağ türünü seç</option>{turler.map(t=><option key={t.id} value={t.id}>{t.ad} · {t.yapi}</option>)}</select>
   <label>Taraflar<select name="kisiler" multiple className={input+' w-full'}>{kisiler.filter(k=>k.id!==kimlik).map(k=><option key={k.id} value={k.id}>{k.karakter_adi}</option>)}</select></label>
   <input name="ad" placeholder="Kolektif kimlik adı (gerekiyorsa)" className={input}/><input name="sembol" placeholder="Sembol" className={input}/>
   <textarea name="ant" required placeholder="Ant ve kabul edilen koşullar" className={input}/><textarea name="hikaye" placeholder="İsteğe bağlı anlatı" className={input}/>
   <button className={button}>Bağ teklif et</button>
 </form>}
 {admin&&<div className="flex flex-wrap gap-2"><button className={button} onClick={()=>{const a=prompt('İlk bağ türü UUID');const b=prompt('İkinci bağ türü UUID');if(a&&b)void call('e4_bag_uyumsuzluk',{a,b,engelle:confirm('Birlikte kurulmalarını engelle?')})}}>Tür uyumu</button>
 <button className={button} onClick={()=>{const tur=prompt('Bağ türü UUID');const gorev=prompt('Görev UUID');if(tur&&gorev)void call('e4_bag_gorev',{tur,gorev})}}>Görev ayrıcalığı bağla</button>
 <button className={button} onClick={()=>{const hedef=prompt('Önceki onaylı bağ UUID');const tur=prompt('Yeni bağ türü UUID');const neden=prompt('Doğrulanmış tarihsel kayıt gerekçesi');const tarih=prompt('Kanıtlanan başlangıç tarihi (ISO)');if(hedef&&tur&&neden&&tarih)void call('e4_bag_eski_muhur',{hedef,tur,neden,tarih})}}>Tarihsel bağı mühürle</button></div>}
 {admin&&<form className="grid gap-2 my-3" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void call('e4_bag_tur_ekle',{ad:f.get('ad'),kategori:f.get('kategori'),yapi:f.get('yapi'),simetrik:f.has('simetrik'),roller:String(f.get('roller')).split(',').map(s=>s.trim()).filter(Boolean),rituel:f.get('rituel')||null,kurulus:f.get('kurulus'),kimlik:f.get('kimlik'),coklu:f.has('coklu'),kosullar:f.get('kosullar')})}}>
 <input name="ad" required placeholder="Bağ türü" className={input}/><select name="kategori" className={input}>{['dayanisma','ruhsal_yakinlik','koruma','bilgi_aktarimi','karsitlik','kolektif'].map(k=><option key={k}>{k}</option>)}</select>
 <select name="yapi" className={input}><option>ikili</option><option>kolektif</option><option>beyan</option></select>
 <label><input type="checkbox" name="simetrik" defaultChecked/> Simetrik</label><input required name="roller" placeholder="Roller, virgülle ayır" className={input}/>
 <select name="rituel" className={input}><option value="">Ritüel koşulu yok</option><option>fiziksel</option><option>dijital</option><option>karma</option></select>
 <select name="kurulus" className={input}><option>tum_kurucular</option><option>kurucu_sonra</option></select><select name="kimlik" className={input}><option>standart</option><option>ozgun</option></select>
 <label><input name="coklu" type="checkbox"/> Aynı türden çoklu bağ</label><textarea name="kosullar" placeholder="Kabul edilecek koşullar" className={input}/><button className={button}>Tür oluştur</button>
 </form>}
 {baglar.map(b=><article key={b.id} className="border border-white/10 p-2 my-2"><h3>{b.ad||b.tur} · {b.durum}</h3><p>{b.ant}</p>{b.hikaye&&<p>{b.hikaye}</p>}
 {b.uyeler?.map(u=><p key={u.persona+(u.bitis_at??'')}>{u.ad} · {u.rol} · {u.bitis_at?'Ayrıldı':u.baslangic_at?'Etkin':u.onay_at?'Onay verdi':'Onay bekliyor'}</p>)}
 <button className={button} onClick={async()=>{const {data,error}=await createClient().rpc('e4_bag_ant_liste',{hedef:b.id});if(error)setMesaj(error.message);else setAntlar(x=>({...x,[b.id]:data??[]}))}}>Ant geçmişi</button>
 {antlar[b.id]?.map(d=><p key={d.id}>{d.ant} · {d.kosullar} · {d.durum}{d.durum==='bekliyor'&&<button className={button} onClick={()=>call(admin?'e4_bag_ant_muhur':'e4_bag_ant_onay',{hedef:d.id})}>{admin?'Mühürle':'Onayla'}</button>}</p>)}
 {admin&&b.durum==='beyan_kapaniyor'&&<button className={button} onClick={()=>call('e4_bag_muhur',{hedef:b.id,karar:'sona_erdi',neden:prompt('Kapanış gerekçesi')})}>Beyan kapanışını mühürle</button>}
 {admin&&['muhurlu','sona_erdi'].includes(b.durum)&&<button className={button} onClick={()=>{const yeni=prompt('kisisel / kabile / genel');if(yeni)void call('e4_bag_kapsam',{hedef:b.id,yeni})}}>Ortak görünürlük</button>}
 {!admin&&b.durum==='iade'&&<button className={button} onClick={()=>{const ant=prompt('Düzeltilen ant',b.ant);const hikaye=prompt('Anlatı',b.hikaye??'');if(ant)void call('e4_bag_yeniden_sun',{hedef:b.id,ant,hikaye})}}>Yeniden sun</button>}
 {!admin&&b.durum==='muhurlu'&&b.uyeler?.some(u=>u.persona===kimlik&&u.baslangic_at&&!u.bitis_at)&&<button className={button} onClick={()=>{const ant=prompt('Yeni ant');const kosullar=prompt('Yeni koşullar');if(ant&&kosullar!==null)void call('e4_bag_ant_teklif',{hedef:b.id,ant,kosullar})}}>Ant değişikliği öner</button>}
 {!admin&&b.uyeler?.some(u=>u.persona===kimlik&&!u.baslangic_at&&!u.bitis_at)&&<><button className={button} onClick={()=>call('e4_bag_onay',{hedef:b.id,onay:true})}>Onayla</button><button className={button} onClick={()=>call('e4_bag_onay',{hedef:b.id,onay:false})}>Reddet</button></>}
 {!admin&&b.durum==='muhurlu'&&b.uyeler?.some(u=>u.persona===kimlik&&u.baslangic_at&&!u.bitis_at)&&<button className={button} onClick={()=>{if(confirm('Bağdan ayrılmak istiyor musunuz?'))void call('e4_bag_ayril',{hedef:b.id,neden:prompt('İsteğe bağlı gerekçe')})}}>Ayrıl</button>}
 {admin&&b.durum==='bekliyor'&&<><button className={button} onClick={()=>{const kanit=prompt('Ritüelin doğrulanabilir kanıtı');const tarih=prompt('Ritüel tarihi (ISO)');const bulusma=prompt('Buluşma UUID (varsa)')||null;if(kanit&&tarih)void call('e4_bag_rituel',{hedef:b.id,tarih,kanit,bulusma})}}>Ritüel doğrula</button>
 <button className={button} onClick={()=>call('e4_bag_muhur',{hedef:b.id,karar:'muhurlu'})}>Mühürle</button><button className={button} onClick={()=>{const neden=prompt('İade gerekçesi');if(neden)void call('e4_bag_muhur',{hedef:b.id,karar:'iade',neden})}}>İade</button></>}
 {admin&&b.durum==='muhurlu'&&b.yapi==='kolektif'&&<><select className={input} value="" onChange={e=>{if(e.target.value)void call('e4_bag_katilim',{hedef:b.id,persona:e.target.value})}}><option value="">Üye davet et</option>{kisiler.map(k=><option key={k.id} value={k.id}>{k.karakter_adi}</option>)}</select>{b.uyeler?.filter(u=>u.onay_at&&!u.baslangic_at&&!u.bitis_at).map(u=><button className={button} key={u.persona} onClick={()=>{const kanit=prompt('Üyelik kanıtı');if(kanit)void call('e4_bag_uye_muhur',{hedef:b.id,kisi:u.persona,kanit})}}>Mühürle · {u.ad}</button>)}</>}
 </article>)}
 {mesaj&&<p role="status">{mesaj}</p>}
 </details>
}

const alanlar=['karakter_adi','tur','koken','koken_hikayesi','gucler','zayifliklar','motivasyon','kisisel_unvan','varolus_sozu','fiziksel_betimleme','arketipler','unsurlar','pusula','muhur']
export function EvrimPanel({admin=false,persona,sahip=true}:{admin?:boolean;persona?:string;sahip?:boolean}){
 const [rows,setRows]=useState<Evrim[]>([]);const [kisiler,setKisiler]=useState<Persona[]>([]);const [mesaj,setMesaj]=useState('')
 async function load(){const c=createClient();const [r,p]=await Promise.all([c.rpc('e4_evrim_liste',persona?{hedef:persona}:{}),c.from('karakterler').select('id,karakter_adi').eq('durum','tamamlandi')]);setRows(r.data??[]);setKisiler(p.data??[]);setMesaj(r.error?.message??'')}
 async function call(name:string,args:Record<string,unknown>){const {error}=await createClient().rpc(name,args);if(error)setMesaj(error.message);else{await load();setMesaj('İşlem kaydedildi.')}}
 return <details className="border border-white/20 p-3 text-white/80" onToggle={e=>{if(e.currentTarget.open)void load()}}><summary>Kimlik dönüşümleri</summary>
 {(admin||sahip)&&<form className="grid gap-2 my-2" onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);const karakter:Record<string,unknown>={};const atlas:Record<string,unknown>={}
  try{for(const [i,a] of alanlar.entries()){const v=String(f.get(a)??'');if(!v.trim())continue;(i<7?karakter:atlas)[a]=['arketipler','unsurlar','pusula','muhur'].includes(a)?JSON.parse(v):v}
  void call('e4_evrim_taslak',{hedef:persona??f.get('persona'),degisiklik:{...(Object.keys(karakter).length?{karakter}:{}),...(Object.keys(atlas).length?{atlas}:{})},anlatim:f.get('anlatim'),mudahale:admin})
  }catch{setMesaj('Atlas dizi ve mühür alanlarını geçerli JSON biçiminde girin.')}
 }}>
 {admin&&<select name="persona" required className={input}><option value="">Persona seç</option>{kisiler.map(k=><option key={k.id} value={k.id}>{k.karakter_adi}</option>)}</select>}
 {alanlar.filter(a=>admin||a!=='koken').map(a=><label key={a} className="grid gap-1">{a.replaceAll('_',' ')}<textarea name={a} className={input} placeholder="Değişmeyecekse boş bırak"/></label>)}
 <textarea name="anlatim" placeholder="Dönüşüm anlatısı" className={input}/><button className={button}>Taslak oluştur</button></form>}
 {rows.map(r=><article key={r.id} className="border border-white/10 p-2 my-2"><p>{new Date(r.basvuru_at).toLocaleDateString('tr-TR')} · {r.durum} {r.muhur_at&&'· Mühürlü'}</p>
 <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(r.degisiklik,null,2)}</pre>{r.gerekce&&<p>{r.gerekce}</p>}
 {r.sonuc!=null&&<details><summary>Önceki ve sonraki kimlik</summary><pre className="whitespace-pre-wrap text-xs">{JSON.stringify({onceki:r.onceki,sonuc:r.sonuc},null,2)}</pre></details>}
 {(admin||sahip)&&['taslak','iade'].includes(r.durum)&&<>{['kisisel','kabile','genel'].map(kapsam=><button className={button} key={kapsam} onClick={()=>call('e4_evrim_sun',{hedef:r.id,kapsam})}>{kapsam} · Sun</button>)}</>}
 {admin&&r.durum==='bekliyor'&&<><button className={button} onClick={()=>{const kanit=prompt('Ritüel kanıtı');const tarih=prompt('Ritüel tarihi (ISO)');if(kanit&&tarih)void call('e4_evrim_rituel',{hedef:r.id,kanit,tarih})}}>Ritüel doğrula</button>{['muhurlu','iade','ret'].map(karar=><button className={button} key={karar} onClick={()=>{const neden=prompt('Karar gerekçesi');void call('e4_evrim_karar',{hedef:r.id,karar,neden})}}>{karar}</button>)}</>}
 {!admin&&sahip&&r.durum==='muhurlu'&&<button className={button} onClick={()=>call('e4_evrim_geri',{hedef:r.id})}>Önceki kimliği yeni dönüşüm olarak sun</button>}
 {!admin&&sahip&&['muhurlu','iade','ret'].includes(r.durum)&&<button className={button} onClick={()=>{const neden=prompt('İtiraz gerekçesi');if(neden)void call('e4_evrim_itiraz',{hedef:r.id,neden})}}>İtiraz</button>}</article>)}
 {mesaj&&<p role="status">{mesaj}</p>}</details>
}

export function PortreGecmisPanel({persona,admin=false}:{persona:string;admin?:boolean}){
 const [rows,setRows]=useState<{id:string;alan:string;durum:string;onceki?:string;yeni?:string;goster:boolean}[]>([])
 const [mesaj,setMesaj]=useState('')
 async function load(){const {data,error}=await createClient().rpc('e4_portre_liste',{hedef:persona});setRows(data??[]);setMesaj(error?.message??'')}
 return <details className="border border-white/20 p-2" onToggle={e=>{if(e.currentTarget.open)void load()}}><summary>Portre geçmişi ve adaylar</summary>
 {rows.map(p=><p key={p.id} className="text-xs break-all">{p.alan} · {p.durum} · {p.yeni??'Kaldırma'}
 {admin&&p.durum==='bekliyor'&&[true,false].map(onay=><button key={String(onay)} className={button} onClick={async()=>{const {error}=await createClient().rpc('e4_portre_karar',{hedef:p.id,onay});if(error)setMesaj(error.message);else await load()}}>{onay?'Onayla':'Reddet'}</button>)}
 {!admin&&p.durum==='muhurlu'&&<button className={button} onClick={async()=>{const {error}=await createClient().rpc('e4_portre_goster',{hedef:p.id,goster:!p.goster});if(error)setMesaj(error.message);else await load()}}>{p.goster?'Geçmişte gizle':'Geçmişte göster'}</button>}
 </p>)}{mesaj&&<p role="status">{mesaj}</p>}</details>
}
