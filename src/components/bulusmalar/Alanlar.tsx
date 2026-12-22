'use client'
import { useState, useLayoutEffect, useRef, type ComponentProps } from 'react'

export function Kapasite({value,change,disabled,className}:{
  value:number|null;change?:(n:number|null)=>void;disabled?:boolean;className?:string
}){
  const [local,setLocal]=useState(value)
  const n=change?value:local
  const update=change??setLocal
  const max=2147483647
  return <span className="flex gap-1 items-center">
    <input className={className} type="number" id="kapasite" name="kapasite" aria-label="Kontenjan" min={1} max={max} step={1} disabled={disabled}
      value={n??''} onChange={e=>update(e.target.value?Number(e.target.value):null)}/>
    <button type="button" aria-label="Kontenjanı azalt" disabled={disabled||!n||n<=1} onClick={()=>update((n??1)-1)}>▼</button>
    <button type="button" aria-label="Kontenjanı artır" disabled={disabled||(n??0)>=max} onClick={()=>update((n??0)+1)}>▲</button>
  </span>
}

export function GorevMetni(props:ComponentProps<'textarea'>){
  const ref=useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(()=>{
    const el=ref.current
    if(!el)return
    function resize(){
      if(!el)return
      el.style.height='auto'
      el.style.height=el.scrollHeight+2+'px'
    }
    resize()
    el.addEventListener('input',resize)
    window.addEventListener('resize',resize)
    return ()=>{
      el.removeEventListener('input',resize)
      window.removeEventListener('resize',resize)
    }
  },[])
  return <textarea {...props} ref={ref}/>
}
