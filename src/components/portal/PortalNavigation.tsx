import Link from 'next/link'
import { TheiaIcon } from '@/components/ui/TheiaPanel'

const destinations = [
  { href: '/portal', label: 'Portal', icon: 'portal' },
  { href: '/harita', label: 'Harita', icon: 'harita' },
  { href: '/arsiv/tabletler', label: 'Tabletler', icon: 'kadim-tabletler' },
  { href: '/gorevler', label: 'Görevler', icon: 'gorevler' },
  { href: '/oyun-arkadaslari', label: 'Topluluk', icon: 'oyun-arkadaslari' },
  { href: '/magaza', label: 'Pazar', icon: 'pazar' },
]

export function PortalHeader({ visitor, unread, account, onLogout }: {
  visitor: boolean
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
            : <button onClick={onLogout} className="theia-header-link">Çıkış</button>}
        </div>
      </div>
      <nav aria-label="Ana navigasyon" className="theia-top-nav">
        {destinations.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={href === '/portal' && !visitor ? 'page' : undefined}>
            {label}
          </Link>
        ))}
      </nav>
    </header>
  )
}

export function PortalPersonalNavigation({ visitor, admin }: { visitor: boolean; admin?: boolean }) {
  return (
    <nav className="theia-personal-nav" aria-label="Kişisel navigasyon">
      {!visitor && <Link href="/portal" aria-current="page"><TheiaIcon name="portal" /> Genel Bakış</Link>}
      {!visitor && <Link href="/karakter"><TheiaIcon name="persona" /> Persona Başvurusu</Link>}
      <Link href="/arsiv/kisisel"><TheiaIcon name="kisisel-arsiv" /> Kişisel Arşiv</Link>
      <Link href="/arsiv"><TheiaIcon name="arsiv" /> Kadim Arşiv</Link>
      {!visitor && admin && <Link href="/admin"><TheiaIcon name="yonetim" /> Yönetim</Link>}
    </nav>
  )
}
