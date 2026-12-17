import PersonaImage from '@/components/persona/PersonaImage'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { TheiaIcon } from '@/components/ui/TheiaPanel'

import { TheiaAccessCard } from '@/components/ui/TheiaControls'

export function PortalShell({ children, fontClass }: { children: ReactNode; fontClass: string }) {
  return <div data-theia-theme="portal" className={`theia-portal theia-portal-v2 ${fontClass}`}>{children}</div>
}

export function PortalMedallion({ portrait }: { portrait?: string | null }) {
  return (
    <div className="theia-avatar theia-avatar-large">
      <PersonaImage width={160} height={160} path={portrait} alt="" fallback={<TheiaIcon name="persona" />} />
    </div>
  )
}

export function PortalStage({ portrait, name }: { portrait?: string | null; name?: string }) {
  return (
    <section className="theia-stage" aria-label="Persona görünümü">
      <div className="theia-stage-opening">
        <div className="theia-stage-view">
          <div className="theia-scenery" aria-hidden="true" />
        </div>
        <div className="theia-stage-portrait">
          <PersonaImage fill sizes="(max-width: 767px) 80vw, 38vw" path={portrait} alt={name ?? ''}
            fallback={<div className="theia-stage-seal" aria-hidden="true"><TheiaIcon name="persona" /></div>}
          />
        </div>
        {!name && <div className="theia-stage-caption"><Link href="/karakter">Karakterini oluştur →</Link></div>}
        <span className="theia-stage-arch" aria-hidden="true" />
      </div>
      <span className="theia-stage-vase" aria-hidden="true" />
    </section>
  )
}

const routes = [
  { href: '/arsiv/kisisel', title: 'Kişisel Arşiv', description: 'Ziyaretlerin ve görev geçmişin', icon: 'kisisel-arsiv' },
  { href: '/arsiv/tabletler', title: 'Kadim Tabletler', description: 'Theia’nın kadim kayıtları', icon: 'kadim-tabletler' },
  { href: '/magaza', title: 'Theia Pazarı', description: 'Kostüm ve artefaktlar', icon: 'pazar' },
]

export function PortalQuickAccess() {
  return (
    <nav className="theia-quick" aria-label="Hızlı erişim">
      {routes.map(route => <TheiaAccessCard key={route.href} {...route} />)}
    </nav>
  )
}
