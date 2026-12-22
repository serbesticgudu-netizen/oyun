import PersonaImage from '@/components/persona/PersonaImage'
import type { Kisi, Ekip } from '@/lib/bulusmalar/types'

export function Kimlik({kisi, boy=48, ekip=false}:{kisi?:Kisi|null; boy?:number; ekip?:boolean}) {
  return <span className="inline-flex items-center gap-2 max-w-full">
    <span className="shrink-0 rounded-full overflow-hidden bg-stone-700 grid place-items-center" style={{width:boy,height:boy}}>
      <PersonaImage publicEventStaff={ekip} variant="avatar" path={kisi?.kimlik_portresi_url} alt="" width={boy} height={boy} className="size-full object-cover" fallback={<span aria-hidden>◇</span>}/>
    </span>{kisi?.persona_adi || 'Persona belirtilmemiş'}
  </span>
}

export function Takim({veri,kart=false,anonim=false}:{veri:Ekip;kart?:boolean;anonim?:boolean}) {
  const ortak = veri.sorumlu?.persona_id && veri.gorevliler.some(g=>g.persona_id===veri.sorumlu?.persona_id)
  const diger = veri.gorevliler.filter(g=>!ortak || g.persona_id!==veri.sorumlu?.persona_id)
  return <div className="grid gap-3 py-2">
    {veri.sorumlu && <div className={kart?'justify-self-end':''}>Sorumlu{ortak && ' · Görevli'}<br/><Kimlik kisi={veri.sorumlu} ekip={anonim} boy={kart?72:56}/></div>}
    {diger.length>0 && <div>Görevliler<div className="flex flex-wrap gap-3">{diger.map((g,i)=><Kimlik key={i} kisi={g} ekip={anonim} boy={kart?34:48}/>)}</div></div>}
  </div>
}
