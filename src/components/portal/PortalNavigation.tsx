import Link from 'next/link'
import { TheiaIcon } from '@/components/ui/TheiaPanel'

import { TheiaButton, TheiaNavigationItem } from '@/components/ui/TheiaControls'

const destinations = [
  { href: '/portal', label: 'Portal', icon: 'portal' },
  { href: '/harita', label: 'Harita', icon: 'harita' },
  { href: '/arsiv/tabletler', label: 'Tabletler', icon: 'kadim-tabletler' },
  { href: '/bulusmalar', label: 'Buluşmalar', icon: 'bulusmalar' },
  { href: '/gorevler', label: 'Görevler', icon: 'gorevler' },
  { href: '/oyun-arkadaslari', label: 'Topluluk', icon: 'oyun-arkadaslari' },
  { href: '/magaza', label: 'Pazar', icon: 'pazar' },
]

export function PortalHeader({ visitor, unread, account, onLogout, activePortal = true, activeBulusmalar = false }: {
  visitor: boolean
  activePortal?: boolean
  activeBulusmalar?: boolean
  unread: number
  account?: React.ReactNode
  onLogout: () => void
}) {
  return (
    <header className="theia-masthead">
      <span className="theia-header-arch" aria-hidden="true" />
      <span className="theia-header-bougainvillea" aria-hidden="true" />
      <div className="theia-masthead-line">
        <Link href="/portal" className="theia-brand" aria-label="THEIA Portal">THEIA</Link>
        <div className="theia-header-actions">
          {account}
          <Link href="/chat" className="theia-header-link">
            <TheiaIcon name="sohbet" /> Sohbet {unread > 0 && <span className="theia-unread" aria-label={unread + ' okunmamış mesaj'}>{unread}</span>}
          </Link>
          {visitor
            ? <Link href="/portal" className="theia-header-link">Portalım</Link>
            : <TheiaButton onClick={onLogout} className="theia-header-link">Çıkış</TheiaButton>}
        </div>
      </div>
      <nav aria-label="Ana navigasyon" className="theia-top-nav">
        {destinations.map(({ href, label }) => (
          <TheiaNavigationItem key={href} href={href} current={activeBulusmalar && href === '/bulusmalar' ? 'location' : activePortal && href === '/portal' ? (visitor ? 'location' : 'page') : undefined}>
            {label}
          </TheiaNavigationItem>
        ))}
      </nav>
    </header>
  )
}

export function PortalPersonalNavigation({ visitor, admin, personaId }: { visitor: boolean; admin?: boolean; personaId?: string }) {
  return (
    <nav className="theia-personal-nav" aria-label="Kişisel navigasyon">
      {!visitor && <TheiaNavigationItem href="/portal" icon="portal" current="page">Genel Bakış</TheiaNavigationItem>}
      {!visitor && <TheiaNavigationItem href="/karakter" icon="persona">Persona Başvurusu</TheiaNavigationItem>}
      {personaId && <TheiaNavigationItem href={`/persona/${personaId}`} icon="persona">Kimlik Atlası</TheiaNavigationItem>}
      <TheiaNavigationItem href="/arsiv/kisisel" icon="kisisel-arsiv">Kişisel Arşiv</TheiaNavigationItem>
      <TheiaNavigationItem href="/arsiv" icon="arsiv">Kadim Arşiv</TheiaNavigationItem>
      {!visitor && admin && <TheiaNavigationItem href="/admin" icon="yonetim">Yönetim</TheiaNavigationItem>}
    </nav>
  )
}
