'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase'

type Anlati = { id:string; tur:string; metin:string; durum:string; gerekce?:string; etkin:boolean; iz?:string; olay_at?:string; etiketler?:string[]; onem?:boolean; baglar?:string[] }
type Gorev = { maliyet:number; mod:string; id:string; baslik:string; onbilgi:string; icerik?:string; deneme?:string; durum?:string; son?:string; asamalar?:{no:number;baslik:string;mod:string;durum?:string}[] }
const button='border border-white/30 rounded p-2 text-sm text-white'
export function HafizaPanel({ admin=false }: {admin?:boolean}) {
 const [rows,setRows]=useState<Anlati[]>([])
 const [message,setMessage]=useState('')
 const [itiraz,setItiraz]=useState<{id:string;tur:string;metin:string;sonuc?:string}[]>([])
 const [etiketler,setEtiketler]=useState<{id:string;ad:string}[]>([])
 const [personalar,setPersonalar]=useState<{id:string;karakter_adi:string}[]>([])
 const [hedefPersona,setHedefPersona]=useState('')
 const [izler,setIzler]=useState<{id:string;baslik:string;aile:string;olay_at:string}[]>([])
 const [kronikler,setKronikler]=useState<{id:string;baslik:string;anlati:string;olay_tarihi:string}[]>([])
 const [secili,setSecili]=useState<string[]>([])
 const [detay,setDetay]=useState<Record<string,unknown>>({})
 async function load(){
   const c=createClient()
   const {data,error}=await c.rpc('e4_anlati_liste',hedefPersona?{hedef:hedefPersona}:{})
   setRows(data??[]);setMessage(error?.message??'')
   const [r,t,p,k]=await Promise.all([c.rpc('e4_itiraz_liste'),c.rpc('e4_etiketler'),c.from('karakterler').select('id,karakter_adi').eq('durum','tamamlandi'),c.rpc('e4_kimlik')])
   setItiraz(r.data??[]);setEtiketler(t.data??[]);setPersonalar(p.data??[])
   const persona=hedefPersona||k.data?.persona
   if(persona){const [i,kr]=await Promise.all([c.rpc('e4_hafiza',{hedef_persona:persona}),c.rpc('persona_kronik_oku',{hedef:persona})]);setIzler(i.data??[]);setKronikler(kr.data??[])}
 }
 async function call(name:string,args:Record<string,unknown>){const {error}=await createClient().rpc(name,args);if(error){setMessage(error.message);return}await load()}
 return <details className="border border-white/15 p-3 text-white/80" onToggle={e=>{if(e.currentTarget.open)void load()}}>
 <summary>Kişisel Anılar {admin?'· İnceleme':''}</summary>
 {kronikler.length>0&&<details className="my-2"><summary>Önceki Kimlik Kronikleri</summary>{kronikler.map(k=><article key={k.id} className="my-2"><h3>{k.baslik}</h3><p>{k.olay_tarihi}</p><p className="whitespace-pre-wrap">{k.anlati}</p></article>)}</details>}
 <div className="flex gap-2 my-2"><select aria-label="İncelenecek persona" className="bg-black" value={hedefPersona} onChange={e=>setHedefPersona(e.target.value)}><option value="">Kendi arşivim / yönetim</option>{personalar.map(p=><option key={p.id} value={p.id}>{p.karakter_adi}</option>)}</select><button className={button} onClick={()=>load()}>Arşivi göster</button></div>
 {izler.map(i=><p key={i.id}>{i.aile} · {i.baslik} · {new Date(i.olay_at).toLocaleDateString('tr-TR')} <button className={button} onClick={()=>{navigator.clipboard.writeText(i.id).catch(()=>setMessage(i.id))}}>İz kimliğini kopyala</button>{!admin&&!hedefPersona&&<button className={button} onClick={()=>{const metin=prompt('Kişisel anlatı');if(metin)void call('e4_anlati_yaz',{tur:'yorum',metin,tarih:i.olay_at,iz:i.id})}}>Anlatı ekle</button>}</p>)}
 {!admin&&!hedefPersona&&<fieldset className="my-2"><legend>Seçili paylaşım için varlıklar</legend><select multiple className="bg-black w-full" value={secili} onChange={e=>setSecili(Array.from(e.target.selectedOptions,o=>o.value))}>{personalar.map(p=><option key={p.id} value={p.id}>{p.karakter_adi}</option>)}</select></fieldset>}
 {admin&&<button className={button} onClick={()=>{const ad=prompt('Yeni etiket adı');if(ad?.trim())void call('e4_etiketler',{ad})}}>Etiket oluştur</button>}
 {!admin && <form className="grid gap-2 my-3" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await call('e4_anlati_yaz',{tur:f.get('tur'),metin:f.get('metin'),tarih:f.get('tarih')?new Date(String(f.get('tarih'))).toISOString():null})}}>
 <select name="tur" className="bg-black p-2"><option value="ani">Anı</option><option value="niyet">Niyet</option></select><input name="tarih" type="date" className="bg-black p-2"/><textarea required name="metin" className="bg-black p-2" placeholder="Anlatı"/><button className={button}>Taslak oluştur</button></form>}
 {rows.map(a=><article key={a.id} className="my-2 border border-white/15 p-2"><p>{a.tur} · {a.durum} {a.etkin ? '· Etkin sürüm' : ['muhurlu','ozel'].includes(a.durum) ? '· Önceki sürüm' : ''}</p><p className="whitespace-pre-wrap">{a.metin}</p>{a.gerekce&&<p>{a.gerekce}</p>}
 {a.onem&&<p>Önemli</p>}{a.etiketler?.map(t=><span key={t} className="mr-2 text-amber-200">{t}</span>)}
 <button className={button} onClick={async()=>{const {data,error}=await createClient().rpc('e4_anlati_iliskiler',{hedef:a.id});if(error)setMessage(error.message);else setDetay(d=>({...d,[a.id]:data}))}}>Şerhler ve kararlar</button>
 {Object.hasOwn(detay,a.id)&&<pre className="whitespace-pre-wrap text-xs">{JSON.stringify(detay[a.id],null,2)}</pre>}
 {!admin&&<><button className={button} onClick={()=>call('e4_anlati_onem',{hedef:a.id,gorunur:confirm('Önem işareti diğer yetkili varlıklara gösterilsin mi?')})}>Önemli işaretle</button>
 <select aria-label="Etiket" className="bg-black" value="" onChange={e=>{if(e.target.value)void call('e4_anlati_isaret',{hedef:a.id,onem:!!a.onem,etiket:e.target.value})}}><option value="">Etiket seç</option>{etiketler.map(t=><option key={t.id} value={t.id}>{t.ad}</option>)}</select>
 <button className={button} onClick={()=>{const bag=prompt('Bağlanacak anlatı UUID');if(bag)void call('e4_anlati_isaret',{hedef:a.id,onem:!!a.onem,bag,aciklama:prompt('Bağlantı açıklaması')})}}>Bağla</button>
 {a.tur==='niyet'&&<button className={button} onClick={()=>{const iz=prompt('Gerçekleşen olayın Hafıza iz UUID');if(iz)void call('e4_niyet_bagla',{hedef:a.id,iz})}}>Gerçekleşen olaya bağla</button>}
 {a.durum==='muhurlu'&&<button className={button} onClick={()=>{const metin=prompt('Şerh');if(metin)void call('e4_serh_yaz',{hedef:a.id,metin})}}>Şerh yaz</button>}</>}
 {!admin&&!hedefPersona&&['taslak','iade','ozel'].includes(a.durum)&&<button className={button} disabled={!secili.length} onClick={()=>call('e4_anlati_sun',{hedef:a.id,kapsam:'secili',kisiler:secili})}>Seçili paylaşım</button>}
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
 const [ek,setEk]=useState<{asamalar:{deneme:string;no:number;durum:string;kanit?:string}[];hakedis:{id:string;deneme:string;teslim_at?:string;gecersiz:boolean;hata?:string;pay?:number}[];oduller:{id:string;gorev:string;tur:string;dagitim:string;miktar:number}[];inceleme:{deneme:string;hareket:string;tur:string;sonuc?:string;gerekce:string}[];ortak:{id:string;ad:string;sonuc_modu:string}[]}>()
 const [medya,setMedya]=useState<string[]>([])
 async function load(){const c=createClient();const r=await c.rpc('e4_gorev_liste');setRows(r.data??[]);setMessage(r.error?.message??'');if(admin){const [q,x]=await Promise.all([c.rpc('e4_gorev_yonetim'),c.rpc('e4_gorev_yonetim_ek')]);setReview(q.data??[]);setEk(x.data??undefined)}}
 async function call(name:string,args:Record<string,unknown>){const {error}=await createClient().rpc(name,args);if(error)setMessage(error.message);else await load()}
 async function yukle(deneme:string,dosya:File){
   if(!['image/png','image/jpeg','image/webp'].includes(dosya.type)||dosya.size>10*1024*1024){setMessage('10 MB altında PNG, JPEG veya WebP seçin.');return}
   const c=createClient();const {data:yol,error}=await c.rpc('e4_gorev_medya_ayir',{hedef:deneme,tip:dosya.type})
   if(error||!yol){setMessage(error?.message??'Yükleme izni alınamadı.');return}
   const r=await c.storage.from('e4-private').upload(yol,dosya,{upsert:false,cacheControl:'0',contentType:dosya.type})
   setMessage(r.error?.message??'Kanıt yükleme tamamlandı. Kanıt göndererek incelemeye sunun.')
 }
 async function medyaListe(hedef:string){
   const {data,error}=await createClient().rpc('e4_gorev_medya_liste',{hedef});if(error)setMessage(error.message);else setMedya(data??[])
 }
 return <details className="border border-white/15 p-3 text-white/80" onToggle={e=>{if(e.currentTarget.open)void load()}}><summary>Yeni Görevler</summary>
 {admin&&<form className="grid gap-2 my-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void call('e4_gorev_yayinla',{baslik:f.get('baslik'),onbilgi:f.get('onbilgi'),icerik:f.get('icerik'),mod:f.get('mod'),tekrar:f.has('tekrar'),sabit_son:f.get('sabit')?new Date(String(f.get('sabit'))).toISOString():null,sure_saat:f.get('sabit')?null:Number(f.get('sure')),maliyet:Number(f.get('maliyet')),terk:f.has('terk'),odul:Number(f.get('odul')),kapsam:'genel'})}}><input required name="baslik" placeholder="Başlık" className="bg-black p-2"/><textarea required name="onbilgi" placeholder="Ön bilgi, risk ve maliyet" className="bg-black p-2"/><textarea required name="icerik" placeholder="Görev içeriği" className="bg-black p-2"/><select name="mod" className="bg-black"><option value="kabul">Kabul</option><option value="basvuru">Başvuru</option><option value="atama">Atama</option></select><label>Sabit son tarih<input name="sabit" type="datetime-local" className="bg-black"/></label><label>Giriş maliyeti<input name="maliyet" type="number" min="0" defaultValue="0" className="bg-black"/></label><label>Süre (saat)<input name="sure" type="number" min="1" defaultValue="24" className="bg-black"/></label><label>Ödül<input name="odul" type="number" min="0" defaultValue="0" className="bg-black"/></label><label><input type="checkbox" name="tekrar"/> Tekrarlanabilir</label><label><input type="checkbox" name="terk"/> Terk edilebilir</label><button className={button}>Yayınla</button></form>}
 {rows.map(g=><article key={g.id} className="my-2 border border-white/10 p-2"><h3>{g.baslik}</h3><p>{g.onbilgi}</p><p>Giriş maliyeti {g.maliyet} Yıldız Tozu</p><p>{g.icerik}</p><p>{g.durum} {g.son&&new Date(g.son).toLocaleString('tr-TR')}</p>{!g.deneme&&g.mod!=='atama'&&<button className={button} onClick={()=>call('e4_gorev_basla',{hedef:g.id})}>{g.mod==='basvuru'?'Başvur':'Kabul et'}</button>}{g.durum==='aktif'&&<><button className={button} onClick={()=>{const metin=prompt('Kanıt');if(metin)void call('e4_gorev_kanit',{hedef:g.deneme,metin})}}>Kanıt gönder</button><button className={button} onClick={()=>call('e4_gorev_terk',{hedef:g.deneme})}>Terk et</button></>}</article>)}
 {admin&&review.map(r=><article key={r.id}><p>{r.baslik} · {r.durum}</p>{r.kanitlar?.map((k,i)=><p key={i}>{k}</p>)}{(r.durum==='basvuru'?['aktif','ret']:r.durum==='kanit'?['aktif','tamamlandi','basarisiz','iptal']:[]).map(yeni=><button className={button} key={yeni} onClick={()=>{const neden=prompt('Gerekçe');if(neden)void call('e4_gorev_karar',{hedef:r.id,yeni,neden})}}>{yeni}</button>)}</article>)}
 {rows.map(g=><div key={'ek-'+g.id} className="border border-white/15 p-2 my-2"><p>{g.baslik} · Aşamalar ve ek işlemler</p>
  {g.asamalar?.map(a=><p key={a.no}>{a.no}. {a.baslik} · {a.durum??'Bekliyor'}
   {!admin&&g.deneme&&g.durum==='aktif'&&!['onay','bekliyor'].includes(a.durum??'')&&<button className={button} onClick={()=>{const metin=a.mod==='otomatik'?null:prompt('Aşama kanıtı');if(a.mod==='otomatik'||metin)void call('e4_gorev_asama_sun',{hedef:g.deneme,asama:a.no,metin})}}>Aşamayı sun</button>}</p>)}
  {!admin&&g.deneme&&<><button className={button} onClick={()=>medyaListe(g.deneme!)}>Kanıt dosyaları</button><button className={button} onClick={()=>{const yeni=prompt('Kanıt görünürlüğü: kisisel / kabile / genel');if(yeni)void call('e4_gorev_kanit_kapsam',{hedef:g.deneme,yeni})}}>Kanıt görünürlüğü</button>
  {g.durum==='aktif'&&<label className="block">Görsel kanıt<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const dosya=e.target.files?.[0];if(dosya&&g.deneme)void yukle(g.deneme,dosya)}}/></label>}</>}
  {admin&&<><button className={button} onClick={()=>{const baslik=prompt('Aşama başlığı');const mod=prompt('manuel / otomatik','manuel');const onkosul=mod==='otomatik'?prompt('Ön görev UUID'):null;if(baslik&&mod)void call('e4_gorev_asama_ekle',{hedef:g.id,baslik,mod,onkosul})}}>Aşama ekle</button>
  <button className={button} onClick={()=>{const atama=prompt('Atanacak persona UUID');if(atama)void call('e4_gorev_basla',{hedef:g.id,atama})}}>Ata</button>
  <button className={button} onClick={()=>{const kisi=prompt('Persona UUID');const neden=prompt('Tekrar gerekçesi');if(kisi&&neden)void call('e4_gorev_tekrar_izin',{hedef:g.id,kisi,neden})}}>Tekrar izni</button>
  <button className={button} onClick={()=>{const ortam=prompt('fiziksel / dijital / karma');const kabile=confirm('Kabile üyeliği gerekli mi?');const urun=prompt('Gerekli ürün UUID (boş olabilir)')||null;const toz=Number(prompt('Asgari Yıldız Tozu','0'));const sure_sonucu=prompt('Süre dolumu: inceleme / basarisiz');const sonuc_kapsam=prompt('Sonuç kapsamı: kisisel / kabile / genel');if(ortam&&sure_sonucu&&sonuc_kapsam)void call('e4_gorev_ayar',{hedef:g.id,ortam,harita:null,kabile,urun,toz,sure_sonucu,sonuc_kapsam})}}>Görev koşulları</button>
  <button className={button} onClick={()=>{const tur=prompt('toz / esya / gorev');if(!tur)return;const miktar=Number(prompt('Miktar','1'));const urun=tur==='esya'?prompt('Ürün UUID'):null;const hedef_gorev=tur==='gorev'?prompt('Görev UUID'):null;const teslim=prompt('otomatik / manuel');const asama=prompt('Aşama numarası (final ödülü için boş)');if(teslim)void call('e4_gorev_odul_ekle',{hedef:g.id,tur,miktar,urun,hedef_gorev,teslim,asama:asama?Number(asama):null})}}>Ödül ekle</button>
  <button className={button} onClick={()=>{const ad=prompt('Ortak görev adı');const sonuc_modu=prompt('ortak / bireysel');if(ad&&sonuc_modu)void call('e4_gorev_ortak_olustur',{hedef:g.id,ad,sonuc_modu})}}>Ortak grup oluştur</button></>}
 </div>)}
 {admin&&review.map(r=><div key={'incele-'+r.id} className="my-2"><p>{r.baslik} · {r.id} · {r.durum}</p><button className={button} onClick={()=>medyaListe(r.id)}>Kanıt dosyaları</button>{['tamamlandi','basarisiz','terk','iptal','ret'].includes(r.durum)&&<button className={button} onClick={()=>{const yeni=prompt('tamamlandi / basarisiz / iptal');const neden=prompt('Teknik düzeltme gerekçesi');if(yeni&&neden)void call('e4_gorev_sonuc_duzelt',{hedef:r.id,yeni,neden})}}>Sonucu düzelt</button>}</div>)}
 {ek?.asamalar.filter(a=>a.durum==='bekliyor').map(a=><p key={a.deneme+a.no}>{a.deneme} · Aşama {a.no} · {a.kanit}{[true,false].map(onay=><button key={String(onay)} className={button} onClick={()=>{const neden=prompt('Gerekçe');if(neden)void call('e4_gorev_asama_karar',{hedef:a.deneme,asama:a.no,onay,neden})}}>{onay?'Onay':'İade'}</button>)}</p>)}
 {ek?.oduller.map(o=><p key={o.id}>{o.gorev} · {o.tur} {o.miktar} · {o.dagitim}<button className={button} onClick={()=>{const dagitim=prompt('esit / kisisel / paylastirilmis',o.dagitim);if(dagitim)void call('e4_gorev_odul_dagitim',{hedef:o.id,dagitim})}}>Dağıtım</button></p>)}
 {ek?.hakedis.filter(h=>!h.teslim_at&&!h.gecersiz).map(h=><p key={h.id}>{h.deneme} · Ödül bekliyor {h.hata} · Pay {h.pay??'—'}<button className={button} onClick={()=>{const pay=prompt('Katılımcı payı');if(pay!==null)void call('e4_gorev_odul_pay',{hedef:h.id,pay:Number(pay)})}}>Pay belirle</button><button className={button} onClick={()=>call('e4_gorev_odul_teslim',{hedef:h.id})}>Teslim et</button></p>)}
 {ek?.inceleme.filter(i=>!i.sonuc).map(i=><p key={i.deneme+i.hareket}>{i.tur} · {i.gerekce} · {i.hareket}{['koru','duzelt'].map(karar=><button className={button} key={karar} onClick={()=>{const neden=prompt('Ödül inceleme gerekçesi');if(neden)void call('e4_gorev_odul_incele',{hedef:i.deneme,hareket:i.hareket,tur:i.tur,karar,neden})}}>{karar}</button>)}</p>)}
 {ek?.ortak.map(o=><p key={o.id}>{o.ad} · {o.sonuc_modu}<button className={button} onClick={()=>{const ids=prompt('Deneme UUID listesi (virgülle)');if(ids)void call('e4_gorev_ortak_ekle',{hedef:o.id,denemeler:ids.split(',').map(x=>x.trim())})}}>Katılımcıları bağla</button>{o.sonuc_modu==='ortak'&&<button className={button} onClick={()=>{const yeni=prompt('tamamlandi / basarisiz / iptal');const neden=prompt('Gerekçe');if(yeni&&neden)void call('e4_gorev_ortak_sonuc',{hedef:o.id,yeni,neden})}}>Ortak sonuç</button>}</p>)}
 {admin&&<button className={button} onClick={()=>call('e4_gorev_sure_dolumu',{})}>Süre dolumlarını işle</button>}
 {medya.map(yol=><button className={button} key={yol} onClick={async()=>{const {data,error}=await createClient().storage.from('e4-private').download(yol);if(error||!data){setMessage(error?.message??'Dosya açılamadı');return}const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url;a.download=yol.split('/').pop()??'kanit';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}>Kanıt indir · {yol.split('/').pop()}</button>)}
 {message&&<p role="alert">{message}</p>}</details>
}
