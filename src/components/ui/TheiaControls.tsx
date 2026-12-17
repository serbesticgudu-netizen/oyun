import Link from 'next/link'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { TheiaIcon } from './TheiaPanel'

type ButtonProps = ComponentPropsWithoutRef<'button'> & { variant?: 'primary' | 'secondary' }

export function TheiaButton({ variant = 'secondary', type = 'button', className = '', ...props }: ButtonProps) {
  return <button type={type} className={`theia-button theia-button--${variant} ${className}`} {...props} />
}

export function TheiaNavigationItem({ href, icon, children, current }: {
  href: string
  icon?: string
  children: ReactNode
  current?: 'page' | 'location'
}) {
  return <Link href={href} className="theia-navigation-item" aria-current={current}>
    {icon && <TheiaIcon name={icon} />}{children}
  </Link>
}

export function TheiaAccessCard({ href, title, description, icon }: {
  href: string
  title: string
  description: string
  icon: string
}) {
  return <Link href={href} className="theia-access-card">
    <span className="theia-access-icon"><TheiaIcon name={icon} /></span>
    <span className="theia-quick-copy"><strong>{title}</strong><small>{description}</small></span>
    <span className="theia-quick-arrow" aria-hidden="true">→</span>
  </Link>
}

export function TheiaStatusBadge({ children }: { children: ReactNode }) {
  return <span className="theia-status-badge">{children}</span>
}

export function TheiaEmptyState({ children }: { children: ReactNode }) {
  return <p className="theia-empty-state">{children}</p>
}
