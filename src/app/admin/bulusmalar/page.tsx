'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { BulusmaGorsel, gorselAdresi } from '@/components/bulusmalar/BulusmaGorsel'
import { createClient } from '@/lib/supabase'
import { bulusmaApi } from '@/lib/bulusmalar/api'
import { TUR_ETIKETLERI, ORTAM_ETIKETLERI, KOSUL_ETIKETLERI, GIZLILIK_ETIKETLERI, DURUM_ETIKETLERI, tarihGoster } from '@/lib/bulusmalar/constants'
import type { Bulusma, BulusmaDuzenleme, BulusmaTuru, Ortam } from '@/lib/bulusmalar/types'
import { portalFontClass } from '@/components/portal/portalFonts'
import '@/styles/theme.css'
import '@/styles/portal-v2.css'

type Kisi = { id: string; rol: string; is_admin: boolean }
type Nokta = { id: string; isim: string }
type Veri = { kimlik: string; kayitlar: Bulusma[]; kisiler: Kisi[]; noktalar: Nokta[] }
const alan = 'w-full border border-[#87613d] bg-[#10171d] text-[#f4e6ca] p-2 rounded-sm'
const dugme = 'border border-[#b07d49] px-3 py-2 disabled:opacity-40 hover:bg-[#453326]'
function yerel(t: string | null) { return t ? new Date(Date.parse(t) + 10800000).toISOString().slice(0,16) : '' }
function tarih(t: string) { return t ? new Date(t + ':00+03:00').toISOString() : null }
function Secim<T extends string>({ etiket, deger, secenek, degistir }: { etiket: string; deger: T; secenek: Record<T,string>; degistir: (v:T)=>void }) {
  return <label>{etiket}<select className={alan} value={deger} onChange={e=>degistir(e.target.value as T)}>{Object.entries(secenek).map(([k,v])=><option key={k} value={k}>{String(v)}</option>)}</select></label>
}
export default function Page() {
  const [veri,setVeri]=useState<Veri|null>(null)
  const [hata,setHata]=useState('')
  const [mesaj,setMesaj]=useState('')
  const [yenile,setYenile]=useState(0)
  const [secili,setSecili]=useState<Bulusma|null>(null)
  const [form,setForm]=useState<BulusmaDuzenleme|null>(null)
  const [baslik,setBaslik]=useState('')
  const [tur,setTur]=useState<BulusmaTuru>('gaia_bulusmalari')
  const [ortam,setOrtam]=useState<Ortam>('fiziksel')
  const [baslangic,setBaslangic]=useState('')
  const [mesgul,setMesgul]=useState(false)
  const [onay,setOnay]=useState(false)
  const kilit=useRef(false)
  const nesil=useRef({deger:0})
  useEffect(()=>{
    const client=createClient(); const sayac=nesil.current; let aktif=true
    async function yukle(){
      const n=++sayac.deger
      try {
        const {data:{user},error}=await client.auth.getUser()
        if(error||!user) throw new Error('Yönetici oturumu gerekli.')
        const kayitlar=await bulusmaApi(client).yonetimListele()
        const [p,g]=await Promise.all([client.from('profiles').select('id,rol,is_admin').or('is_admin.eq.true,rol.eq.kabileli'),client.from('gecit_noktalari').select('id,isim').order('isim')])
        if(p.error||g.error) throw new Error('Sorumlu veya geçit noktaları yüklenemedi.')
        if(aktif&&n===sayac.deger) setVeri({kimlik:user.id,kayitlar,kisiler:p.data??[],noktalar:g.data??[]})
      } catch(e){if(aktif&&n===sayac.deger)setHata(e instanceof Error?e.message:'Yükleme başarısız.')}
    }
    const {data:{subscription}}=client.auth.onAuthStateChange(event=>{if(['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event)){++sayac.deger;setVeri(null);setSecili(null);setForm(null);setOnay(false);setMesaj('');setHata('');setYenile(v=>v+1)}})
    void yukle(); return()=>{aktif=false;++sayac.deger;subscription.unsubscribe()}
  },[yenile])
  function sec(b:Bulusma){setSecili(b);setForm({...b});setOnay(false);setMesaj('');setHata('')}
  function degistir<K extends keyof BulusmaDuzenleme>(k:K,v:BulusmaDuzenleme[K]){setForm(f=>f?{...f,[k]:v}:null);setOnay(false)}
  function tekrar(){setVeri(null);setSecili(null);setForm(null);setOnay(false);setHata('');setYenile(v=>v+1)}
  async function islem(t:'olustur'|'kaydet'|'yayinla'){
    if(kilit.current||!veri)return
    kilit.current=true;setMesgul(true);setHata('');setMesaj('');setOnay(false)
    const n=nesil.current.deger
    try{
      const client=createClient(); const {data:{user},error}=await client.auth.getUser()
      if(error||user?.id!==veri.kimlik||n!==nesil.current.deger)throw new Error('Oturum değişti. Yeniden yükle.')
      const api=bulusmaApi(client)
      let id=secili?.id
      if(t==='olustur'){const at=tarih(baslangic);if(!at||!baslik.trim())throw new Error('Başlık ve başlangıç gerekli.');id=await api.olustur(baslik.trim(),tur,ortam,at)}
      else if(secili&&form){
        if(t==='kaydet'){if(form.gorsel_url?.trim()&&!gorselAdresi(form.gorsel_url))throw new Error('Geçerli bir HTTPS görsel adresi gir.');await api.guncelle(secili.id,secili.revizyon,{...form,gorsel_url:form.gorsel_url?.trim()||null})}
        else {if(secili.durum!=='taslak'||!onay||JSON.stringify(form)!==JSON.stringify(secili))throw new Error('Önce değişiklikleri kaydet.');await api.yayinla(secili.id,secili.revizyon)}
      }else return
      if(n!==nesil.current.deger)return
      setMesaj('İşlem başarılı.');setVeri(null);setSecili(null);setForm(null)
      const kayitlar=await api.yonetimListele()
      if(n!==nesil.current.deger)return
      setVeri({...veri,kayitlar});const b=kayitlar.find(x=>x.id===id);if(b){setSecili(b);setForm({...b})}
      if(t==='olustur'){setBaslik('');setBaslangic('')}
    }catch(e){if(n===nesil.current.deger){setHata(e instanceof Error?e.message:'İşlem doğrulanamadı.');setVeri(null);setSecili(null);setForm(null)}}finally{kilit.current=false;setMesgul(false)}
  }
  const kirli=JSON.stringify(form)!==JSON.stringify(secili)
  return <main data-theia-theme="portal" className={`${portalFontClass} theia-portal theia-portal-v2 min-h-screen`}><div className="max-w-6xl mx-auto p-5 space-y-4">
    <nav className="flex gap-4"><Link href="/admin">← Admin</Link><Link href="/bulusmalar">Buluşmalar</Link></nav><h1 className="text-3xl">Buluşma yönetimi</h1>
    {hata&&<p role="alert">{hata}</p>}{mesaj&&<p role="status">{mesaj}</p>}
    <button className={dugme} disabled={mesgul} onClick={()=>{if(!kirli||window.confirm('Kaydedilmemiş değişiklikler silinsin mi?'))tekrar()}}>Yeniden yükle</button>
    {!veri&&!hata&&<p>Yükleniyor…</p>}
    {veri&&<><fieldset disabled={mesgul} className="border border-[#87613d] p-4 space-y-3"><legend>Yeni taslak</legend><form className="grid gap-3 md:grid-cols-2" onSubmit={e=>{e.preventDefault();if(!kirli||window.confirm('Kaydedilmemiş değişiklikler silinsin mi?'))void islem('olustur')}}><label>Başlık<input className={alan} required maxLength={160} value={baslik} onChange={e=>setBaslik(e.target.value)}/></label><Secim etiket="Tür" deger={tur} secenek={TUR_ETIKETLERI} degistir={setTur}/><Secim etiket="Ortam" deger={ortam} secenek={ORTAM_ETIKETLERI} degistir={setOrtam}/><label>Başlangıç (İstanbul)<input className={alan} type="datetime-local" required value={baslangic} onChange={e=>setBaslangic(e.target.value)}/></label><button className={dugme}>Taslak oluştur</button></form></fieldset>
    <section className="grid gap-3 md:grid-cols-[1fr_2fr]"><div className="space-y-2"><h2>Buluşmalar</h2>{!veri.kayitlar.length&&<p>Henüz buluşma yok.</p>}{veri.kayitlar.map(b=><button key={b.id} disabled={mesgul} aria-pressed={secili?.id===b.id} className={`${dugme} block w-full text-left`} onClick={()=>{if(!kirli||window.confirm('Kaydedilmemiş değişiklikler silinsin mi?'))sec(b)}}>{b.baslik}<br/>{DURUM_ETIKETLERI[b.durum]} · {tarihGoster(b.baslangic_at)}</button>)}</div>
    {secili&&form&&<div className="border border-[#87613d] p-4 space-y-3"><h2 className="text-xl">{secili.baslik} · {DURUM_ETIKETLERI[secili.durum]}</h2><p>Revizyon: {secili.revizyon}</p>{secili.durum!=='taslak'&&<Link href={`/bulusmalar/yonetim/${secili.id}`}>Sorumlu yönetimi</Link>}
    <form onSubmit={e=>{e.preventDefault();if(secili.durum==='taslak'||window.confirm('Buluşmanın kayıtlı bilgileri değiştirilecek. Onaylıyor musun?'))void islem('kaydet')}}><fieldset disabled={mesgul} className="grid gap-3 md:grid-cols-2"><label className="md:col-span-2">Başlık<input className={alan} required maxLength={160} value={form.baslik} onChange={e=>degistir('baslik',e.target.value)}/></label><label className="md:col-span-2">Açıklama<textarea className={alan} rows={5} value={form.aciklama} onChange={e=>degistir('aciklama',e.target.value)}/></label>
    <Secim etiket="Tür" deger={form.tur} secenek={TUR_ETIKETLERI} degistir={v=>degistir('tur',v)}/><Secim etiket="Ortam" deger={form.ortam} secenek={ORTAM_ETIKETLERI} degistir={v=>degistir('ortam',v)}/>
    {(['baslangic_at','bitis_at','basvuru_baslangic_at','basvuru_bitis_at'] as const).map((k,i)=><label key={k}>{['Başlangıç','Bitiş','Başvuru başlangıcı','Başvuru bitişi'][i]} (İstanbul)<input className={alan} type="datetime-local" required={i===0} value={yerel(form[k])} onChange={e=>{const v=tarih(e.target.value);if(k==='baslangic_at'){if(v)degistir(k,v)}else degistir(k,v)}}/></label>)}
    <label>Mekân<input className={alan} value={form.mekan_aciklamasi??''} onChange={e=>degistir('mekan_aciklamasi',e.target.value||null)}/></label><label>Geçit noktası<select className={alan} value={form.gecit_noktasi_id??''} onChange={e=>degistir('gecit_noktasi_id',e.target.value||null)}><option value="">Yok</option>{veri.noktalar.map(p=><option key={p.id} value={p.id}>{p.isim}</option>)}</select></label>

    <label>
      Kontenjan (boş = sınırsız)
      <input
        className={alan}
        type="number"
        min={1}
        max={2147483647}
        step={1}
        value={form.kapasite ?? ''}
        onChange={e => degistir('kapasite', e.target.value ? Number(e.target.value) : null)}
      />
      <small>
        Kabileliler doluluğa dahildir ancak kapasite üst sınırından muaftır.
      </small>
    </label>
    <label>
      Sorumlu
      <select
        className={alan}
        value={form.sorumlu_id ?? ''}
        onChange={e => degistir('sorumlu_id', e.target.value || null)}
      >
        <option value="">Seç</option>
        {veri.kisiler.map(p => (
          <option key={p.id} value={p.id}>
            {p.id === veri.kimlik ? 'Ben' : p.id} · {p.rol}
          </option>
        ))}
      </select>
    </label>

    <Secim etiket="Katılım koşulu" deger={form.katilim_kosulu} secenek={KOSUL_ETIKETLERI} degistir={v=>degistir('katilim_kosulu',v)}/><Secim etiket="Görünürlük" deger={form.gizlilik_seviyesi} secenek={GIZLILIK_ETIKETLERI} degistir={v=>degistir('gizlilik_seviyesi',v)}/><label><input type="checkbox" checked={form.ruh_gecidi_planli} onChange={e=>degistir('ruh_gecidi_planli',e.target.checked)}/> Ruh Geçidi planlı</label><label>Görsel URL<input className={alan} maxLength={2048} value={form.gorsel_url??''} onChange={e=>degistir('gorsel_url',e.target.value||null)}/></label><button className={dugme} disabled={!kirli||!!form.gorsel_url?.trim()&&!gorselAdresi(form.gorsel_url)}>Değişiklikleri kaydet</button></fieldset></form>
    <BulusmaGorsel url={form.gorsel_url} tur="onizleme" />
    {secili.durum==='taslak'&&<div className="space-y-2"><button className={dugme} disabled={mesgul||kirli} onClick={()=>setOnay(true)}>Yayımla</button>{kirli&&<p>Yayımlamadan önce değişiklikleri kaydet.</p>}{onay&&<div role="alert"><p>Bu buluşma seçilen görünürlük düzeyinde yayımlanacak. Onaylıyor musun?</p><button className={dugme} disabled={mesgul} onClick={()=>void islem('yayinla')}>Evet, yayımla</button><button className={dugme} onClick={()=>setOnay(false)}>Vazgeç</button></div>}</div>}</div>}</section></>}
  </div></main>
}
