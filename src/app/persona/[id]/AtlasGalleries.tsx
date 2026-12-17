import Image from 'next/image'
import { TheiaIcon } from '@/components/ui/TheiaPanel'
import type { ReactNode } from 'react'

const assets = '/theia/ui/identity-atlas'

const archetypes = [
  ['sage', 'Bilge'], ['ruler', 'Hükümdar'], ['warrior', 'Savaşçı'], ['explorer', 'Gezgin'],
  ['creator', 'Yaratıcı'], ['healer', 'Şifacı'], ['mystic', 'Mistik'], ['lover', 'Âşık'],
  ['rebel', 'Asi'], ['guardian', 'Muhafız'], ['jester', 'Hokkabaz'], ['alchemist', 'Simyacı'],
] as const

const elements = [
  ['gaia', 'Toprak'], ['hydor', 'Su'], ['aer', 'Hava'], ['pyr', 'Ateş'],
  ['phos', 'Işık'], ['skia', 'Gölge'], ['aither', 'Eter'],
] as const

export function AtlasPanel({ title, icon, children, onOpen, className = '' }: {
  title: string; icon: string; children?: ReactNode; onOpen?: () => void; className?: string
}) {
  return <section className={`atlas-panel ${className}`}>
    <h2>{onOpen
      ? <button type="button" onClick={onOpen}><TheiaIcon name={icon} />{title}<span aria-hidden="true">↗</span></button>
      : <><TheiaIcon name={icon} />{title}</>}</h2>
    {children}
  </section>
}

export function AtlasFrame({ kind, compact = false }: { kind: 'pusula' | 'muhur'; compact?: boolean }) {
  const frame = kind === 'pusula' ? 'existential-compass-frame' : 'persona-seal-frame'
  return <div className="atlas-frame-content">
    <Image unoptimized width={compact ? 256 : 640} height={compact ? 256 : 640} alt=""
      src={`${assets}/${frame}-${compact ? 256 : 640}w.webp`} />
    <p>{kind === 'pusula' ? 'Pusula henüz tanımlanmadı.' : 'Henüz persona mührü yok.'}</p>
  </div>
}

export function AtlasGallery({ kind, compact = false }: { kind: 'archetype' | 'element'; compact?: boolean }) {
  const catalog = kind === 'archetype' ? archetypes : elements
  const items = compact && kind === 'archetype' ? catalog.slice(0, 6) : catalog
  const size = compact ? 256 : 640
  return <>
    <p className="atlas-caption">{kind === 'archetype'
      ? 'Keşif galerisi · Persona ataması içermez.'
      : 'Unsur galerisi · Persona dağılımı içermez.'}</p>
    <ul className={`atlas-gallery atlas-gallery--${kind}${compact ? ' atlas-gallery--compact' : ''}`}>
      {items.map(([key, name]) => <li key={key}>
        <picture>
          {!compact && <source media="(max-width: 767px)" srcSet={`${assets}/${kind}-${key}-256w.webp`} />}
          <Image unoptimized loading="lazy" width={size} height={size} alt=""
            src={`${assets}/${kind}-${key}-${size}w.webp`} />
        </picture>
        <span>{name}</span>
      </li>)}
    </ul>
  </>
}
