'use client'

import { useId, useState, type FormEvent } from 'react'
import PersonaImage from './PersonaImage'
import { createClient } from '@/lib/supabase'
import { portraitBucket, portraitFields, portraitPath, type PortraitField } from '@/lib/persona-portrait'

async function inspectPortrait(path: string, field: PortraitField) {
  const { data, error } = await createClient().storage.from(portraitBucket).download(path)
  if (error || !data) throw new Error('Dosya bu Storage yolunda okunamadı.')
  const bytes = new Uint8Array(await data.slice(0, 12).arrayBuffer())
  const marker = new TextDecoder().decode(bytes)
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
  const webp = marker.startsWith('RIFF') && marker.slice(8) === 'WEBP'
  if (!(path.endsWith('.png') ? png : webp)) throw new Error('Dosya biçimi uzantısıyla eşleşmiyor. PNG veya WebP kullan.')

  const image = await createImageBitmap(data).catch(() => { throw new Error('Görsel açılamadı.') })
  try {
    const { ratio: [width, height], alpha } = portraitFields[field]
    if (Math.abs(image.width * height / width - image.height) > 1) {
      throw new Error(`Görsel ${image.width} × ${image.height}. Beklenen oran ${width}:${height}.`)
    }
    if (!alpha) return null
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Görselin şeffaflığı denetlenemedi.')
    context.drawImage(image, 0, 0)
    const rgba = context.getImageData(0, 0, image.width, image.height).data
    for (let index = 3; index < rgba.length; index += 4) {
      if (rgba[index] === 0) return null
    }
    return 'Şeffaf arka plan bulunamadı. Uygun dosyayla değiştirmen önerilir.'
  } finally {
    image.close()
  }
}

export default function PersonaPortraitEditor({ personaId, field, value, onSave }: {
  personaId: string
  field: PortraitField
  value: string | null | undefined
  onSave: (field: PortraitField, path: string | null) => Promise<void>
}) {
  const id = useId()
  const spec = portraitFields[field]
  const [draft, setDraft] = useState(value ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [approvedOpaque, setApprovedOpaque] = useState<string>()

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const candidate = draft.trim()
    const path = portraitPath(candidate, personaId)
    if (candidate && !path) {
      setMessage('Bu personanın klasöründeki PNG veya WebP dosyasının kalıcı yolunu gir.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const warning = path && await inspectPortrait(path, field)
      if (warning && approvedOpaque !== path) {
        setApprovedOpaque(path)
        setMessage(warning + ' Yine de bağlamak için Kaydet’e tekrar bas.')
        return
      }
      await onSave(field, path)
      setMessage(warning ? 'Kaydedildi. ' + warning : 'Kaydedildi.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Görsel kaydedilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="grid gap-2 border border-white/10 p-3 text-sm text-white/80">
      <label htmlFor={id}>{spec.label} · {spec.ratio.join(':')}</label>
      <p className="text-xs">Önerilen {spec.target} · PNG veya WebP</p>
      <PersonaImage path={value} alt={spec.label} width={120} height={150}
        className="h-24 w-auto object-contain" fallback={<span className="text-xs">Bu tür için görsel yok.</span>} />
      <div className="flex flex-wrap gap-2">
        <input id={id} value={draft} onChange={event => {
          setDraft(event.target.value)
          setApprovedOpaque(undefined)
          setMessage('')
        }} placeholder={personaId + '/dosya.png'} className="min-w-0 flex-1 border border-white/20 bg-black/40 px-2 py-1" />
        <button type="submit" disabled={busy || draft.trim() === (value ?? '')} className="border border-white/20 px-3 py-1 disabled:opacity-40">
          {busy ? 'Denetleniyor…' : 'Kaydet'}
        </button>
      </div>
      {message && <p role="status" className="text-xs text-amber-200">{message}</p>}
    </form>
  )
}
