'use client'

import { useId, useState, type FormEvent } from 'react'
import PersonaImage from './PersonaImage'
import { createClient } from '@/lib/supabase'
import { portraitBucket, portraitDerivative, portraitFields, portraitPath, type PortraitField } from '@/lib/persona-portrait'

import { encodePortrait, hasTransparentBackground, inspectPortrait, portraitEncoding, portraitMaxBytes } from '@/lib/persona-portrait-encoding'

const storage = () => createClient().storage.from(portraitBucket)

async function readSource(path: string) {
  const { data, error } = await storage().download(path)
  if (error || !data) throw new Error('Dosya bu Storage yolunda okunamadı.')
  return data
}

async function saveDerivative(path: string, data: Blob) {
  const bucket = storage()
  const { error } = await bucket.upload(path, data, { contentType: 'image/webp', cacheControl: '300', upsert: false })
  if (error) {
    // A previous attempt may already have uploaded this immutable version.
    const { data: existing, error: readError } = await bucket.download(path)
    if (readError || existing?.type !== 'image/webp' || !existing.size) throw new Error('WebP türevi yüklenemedi.')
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
  const [file, setFile] = useState<File>()
  const [fileInputVersion, setFileInputVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [approvedOpaque, setApprovedOpaque] = useState<string>()

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const candidate = draft.trim()
    const path = file
      ? `${personaId}/${crypto.randomUUID()}.${file.name.toLowerCase().endsWith('.png') ? 'png' : 'webp'}`
      : portraitPath(candidate, personaId)
    if (!file && candidate && !path) {
      setMessage('Bu personanın klasöründeki PNG veya WebP dosyasının kalıcı yolunu gir.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      if (path) {
        if (file && (!/\.(png|webp)$/i.test(file.name) || file.size > portraitMaxBytes)) {
          throw new Error('En fazla 20 MiB boyutunda bir PNG veya WebP seç.')
        }
        const source = file ?? await readSource(path)
        const image = await inspectPortrait(source, path, field)
        try {
          const opaque = spec.alpha && !hasTransparentBackground(image)
          if (opaque && file) throw new Error('Bu portre türü şeffaf arka plan gerektirir.')
          if (opaque && approvedOpaque !== path) {
            setApprovedOpaque(path)
            setMessage('Şeffaf arka plan bulunamadı. Mevcut dosyayı türev üretmeden bağlamak için tekrar Kaydet’e bas.')
            return
          }
          if (!opaque) {
            const { width, budget } = portraitEncoding[field]
            const display = await encodePortrait(image, width, budget)
            const avatar = field === 'kimlik_portresi_url' ? await encodePortrait(image, 128, 30_000) : null
            if (file) {
              const { error } = await storage().upload(path, source, {
                contentType: path.endsWith('.png') ? 'image/png' : 'image/webp', upsert: false,
              })
              if (error) throw new Error('Kaynak dosya yüklenemedi.')
            }
            await saveDerivative(portraitDerivative(path, 'display'), display)
            if (avatar) await saveDerivative(portraitDerivative(path, 'avatar'), avatar)
          }
        } finally {
          image.close()
        }
      }
      await onSave(field, path)
      setDraft(path ?? '')
      setFile(undefined)
      setFileInputVersion(version => version + 1)
      setMessage('Kaydedildi.')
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
      <label className="grid gap-1 text-xs">
        Yeni dosya yükle
        <input key={fileInputVersion} type="file" accept="image/png,image/webp" disabled={busy} onChange={event => {
          setFile(event.target.files?.[0])
          setMessage('')
        }} />
      </label>
      <div className="flex flex-wrap gap-2">
        <input id={id} disabled={busy || Boolean(file)} value={draft} onChange={event => {
          setDraft(event.target.value)
          setApprovedOpaque(undefined)
          setMessage('')
        }} placeholder={personaId + '/dosya.png'} className="min-w-0 flex-1 border border-white/20 bg-black/40 px-2 py-1" />
        <button type="submit" disabled={busy || (!file && draft.trim() === (value ?? ''))} className="border border-white/20 px-3 py-1 disabled:opacity-40">
          {busy ? 'Denetleniyor…' : 'Kaydet'}
        </button>
      </div>
      {message && <p role="status" className="text-xs text-amber-200">{message}</p>}
    </form>
  )
}
