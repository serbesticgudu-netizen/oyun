import Image from 'next/image'
import { TheiaIcon } from '@/components/ui/TheiaPanel'
import { archetypeIds, archetypes, elementIds, elements, families } from '@/lib/identity/catalog'
import type { ReactNode } from 'react'

const assets = '/theia/ui/identity-atlas'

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
  const catalog = kind === 'archetype'
    ? archetypeIds.map(id => ({ id, name: archetypes[id][0], family: families[archetypes[id][1]], description: archetypes[id][2] }))
    : elementIds.map(id => ({ id, name: compact ? elements[id][1] : `${elements[id][0]} — ${elements[id][1]}`, family: null, description: elements[id][2] }))
  const items = compact && kind === 'archetype' ? catalog.slice(0, 6) : catalog
  const size = compact ? 256 : 640
  return <>
    <p className="atlas-caption">{kind === 'archetype'
      ? 'Keşif galerisi. Arketipler kurgusal persona doğasını anlatır.'
      : 'Unsur galerisi. Işık ve Gölge ahlaki derece, Eter üstünlük ifade etmez.'}</p>
    <ul className={`atlas-gallery atlas-gallery--${kind}${compact ? ' atlas-gallery--compact' : ''}`}>
      {items.map(({ id, name, family, description }) => <li key={id}>
        <picture>
          {!compact && <source media="(max-width: 767px)" srcSet={`${assets}/${kind}-${id}-256w.webp`} />}
          <Image unoptimized loading="lazy" width={size} height={size} alt=""
            src={`${assets}/${kind}-${id}-${size}w.webp`} />
        </picture>
        <span>{name}</span>
        {!compact && <p className="atlas-caption">{family && <>{family}<br /></>}{description}</p>}
      </li>)}
    </ul>
  </>
}
