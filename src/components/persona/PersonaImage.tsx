'use client'

import Image, { type ImageProps } from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'
import { portraitDerivative, portraitPath, type PortraitVariant } from '@/lib/persona-portrait'
import { portraitLoaded, recoverPortrait, subscribePortrait } from '@/lib/persona-portrait-session'

type Props = Omit<ImageProps, 'src' | 'onError'> & {
  path?: string | null
  fallback?: ReactNode
  variant?: PortraitVariant
}

function PortraitRequest({ path, variant = 'display', fallback, alt, onLoad, ...imageProps }: Props & { path: string }) {
  const [resolved, setResolved] = useState<string | null>(null)
  const [loadedUrl, setLoadedUrl] = useState<string>()
  const [failedUrl, setFailedUrl] = useState<string>()

  const requestKey = portraitDerivative(path, variant)
  useEffect(() => subscribePortrait(path, variant, url => {
    setResolved(url)
    if (!url) setLoadedUrl(undefined)
  }), [path, variant])

  if (!resolved || failedUrl === resolved) return fallback ?? null
  // Keep decoded pixels on screen when the same object gets a new lease.
  const displayed = loadedUrl?.split('?')[0] === resolved.split('?')[0] ? loadedUrl : resolved
  return <Image {...imageProps} alt={alt} src={displayed} unoptimized
    onLoad={event => {
      setLoadedUrl(displayed)
      portraitLoaded(requestKey, displayed)
      onLoad?.(event)
    }}
    onError={() => {
      setLoadedUrl(undefined)
      if (displayed !== resolved) return
      setFailedUrl(resolved)
      recoverPortrait(requestKey, resolved)
    }}
  />
}

export default function PersonaImage({ path, fallback, ...props }: Props) {
  const objectPath = portraitPath(path)
  return objectPath ? <PortraitRequest key={portraitDerivative(objectPath, props.variant ?? 'display')} path={objectPath} fallback={fallback} {...props} /> : fallback ?? null
}
