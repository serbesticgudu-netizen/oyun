'use client'

import Image, { type ImageProps } from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase'
import { legacyPortraitUrl, portraitBucket, portraitPath } from '@/lib/persona-portrait'

type Props = Omit<ImageProps, 'src' | 'onError'> & {
  path?: string | null
  legacy?: string | null
  fallback?: ReactNode
}

const signedLifetime = 300

function PortraitRequest({ path, legacy, fallback, alt, ...imageProps }: Props) {
  const [resolved, setResolved] = useState<string | null>()
  const [failedUrl, setFailedUrl] = useState<string>()
  const [legacyFailed, setLegacyFailed] = useState(false)

  useEffect(() => {
    if (!path) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function sign(objectPath: string) {
      const { data } = await createClient().storage.from(portraitBucket).createSignedUrl(objectPath, signedLifetime)
      if (!active) return
      setResolved(data?.signedUrl ?? null)
      if (data) timer = setTimeout(() => void sign(objectPath), (signedLifetime - 25) * 1000)
    }
    void sign(path)
    return () => { active = false; clearTimeout(timer) }
  }, [path])

  const url = resolved && resolved !== failedUrl ? resolved
    : (path && resolved === undefined) || legacyFailed ? null : legacy
  if (!url) return fallback ?? null
  return <Image {...imageProps} alt={alt} src={url} unoptimized onError={() => {
    if (url === legacy) setLegacyFailed(true)
    else setFailedUrl(url)
  }} />
}

export default function PersonaImage({ path, legacy, ...props }: Props) {
  const objectPath = portraitPath(path)
  const legacyUrl = legacyPortraitUrl(legacy)
  return <PortraitRequest key={JSON.stringify([objectPath, legacyUrl])} path={objectPath} legacy={legacyUrl} {...props} />
}
