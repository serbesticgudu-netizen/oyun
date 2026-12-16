'use client'

import Image, { type ImageProps } from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'
import { portraitPath } from '@/lib/persona-portrait'
import { portraitLoaded, recoverPortrait, subscribePortrait } from '@/lib/persona-portrait-session'

type Props = Omit<ImageProps, 'src' | 'onError'> & {
  path?: string | null
  fallback?: ReactNode
}

function PortraitRequest({ path, fallback, alt, onLoad, ...imageProps }: Props & { path: string }) {
  const [resolved, setResolved] = useState<string | null>(null)
  const [failedUrl, setFailedUrl] = useState<string>()

  useEffect(() => subscribePortrait(path, setResolved), [path])

  if (!resolved || failedUrl === resolved) return fallback ?? null
  return <Image {...imageProps} alt={alt} src={resolved} unoptimized
    onLoad={event => {
      portraitLoaded(path, resolved)
      onLoad?.(event)
    }}
    onError={() => {
      setFailedUrl(resolved)
      recoverPortrait(path, resolved)
    }}
  />
}

export default function PersonaImage({ path, fallback, ...props }: Props) {
  const objectPath = portraitPath(path)
  return objectPath ? <PortraitRequest key={objectPath} path={objectPath} fallback={fallback} {...props} /> : fallback ?? null
}
