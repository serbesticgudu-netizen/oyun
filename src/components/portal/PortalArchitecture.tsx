import Image from 'next/image'
import PersonaImage from '@/components/persona/PersonaImage'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { TheiaIcon } from '@/components/ui/TheiaPanel'

const ornaments = '/theia/ui/ornaments'

export function PortalShell({ children, fontClass }: { children: ReactNode; fontClass: string }) {
  return <div data-theia-theme="portal" className={`theia-portal theia-portal-v2 ${fontClass}`}>{children}</div>
}

export function PortalMedallion({ portrait, legacy }: { portrait?: string | null; legacy?: string | null }) {
  return (
    <div className="theia-avatar theia-avatar-large">
      <PersonaImage width={160} height={160} path={portrait} legacy={legacy} alt="" fallback={<TheiaIcon name="persona" />} />
    </div>
  )
}

export function PortalStage({ portrait, legacy, name }: { portrait?: string | null; legacy?: string | null; name?: string }) {
  return (
    <section className="theia-stage" aria-label="Persona görünümü">
      <div className="theia-stage-opening">
        <div className="theia-stage-view">
          <div className="theia-scenery" aria-hidden="true" />
          <div className="theia-stage-portrait">
            <PersonaImage fill sizes="(max-width: 767px) 80vw, 38vw" path={portrait} legacy={legacy} alt={name ?? ''}
              fallback={<div className="theia-stage-seal" aria-hidden="true"><TheiaIcon name="persona" /></div>}
              onLoad={event => {
                const image = event.currentTarget
                image.dataset.portrait = String(image.naturalHeight > image.naturalWidth * 1.18)
              }}
            />
          </div>
          <div className="theia-stage-caption">{name || <Link href="/karakter">Karakterini oluştur →</Link>}</div>
        </div>
        <span className="theia-stage-arch" aria-hidden="true" />
      </div>
      <span className="theia-stage-vase" aria-hidden="true" />
      <span className="theia-stage-olive" aria-hidden="true" />
    </section>
  )
}

const routes = [
  { href: '/arsiv/kisisel', title: 'Kişisel Arşiv', description: 'Ziyaretlerin ve görev geçmişin', symbol: 'amfora-fresk-sembolu-128w' },
  { href: '/arsiv/tabletler', title: 'Kadim Tabletler', description: 'Theia’nın kadim kayıtları', symbol: 'pusula-fresk-128w' },
  { href: '/magaza', title: 'Theia Pazarı', description: 'Kostüm ve artefaktlar', symbol: 'defne-fresk-sembolu-128w' },
]

export function PortalQuickAccess() {
  return (
    <nav className="theia-quick" aria-label="Hızlı erişim">
      {routes.map(({ href, title, description, symbol }) => (
        <Link key={href} href={href}>
          <Image unoptimized width={54} height={54} src={`${ornaments}/symbols/${symbol}.webp`} alt="" />
          <span className="theia-quick-copy"><strong>{title}</strong><small>{description}</small></span>
          <span className="theia-quick-arrow" aria-hidden="true">→</span>
        </Link>
      ))}
    </nav>
  )
}
