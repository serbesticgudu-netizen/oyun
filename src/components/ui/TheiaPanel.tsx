import type { ReactNode } from 'react'

export function TheiaPanel({ title, icon, children, action, variant = 'stone' }: {
  title: string
  icon?: string
  children: ReactNode
  action?: ReactNode
  variant?: 'stone' | 'tablet'
}) {
  return (
    <section className={`theia-panel theia-panel--${variant}`}>
      <TheiaPanelHeader title={title} icon={icon} action={action} />
      <div className="theia-panel-body">{children}</div>
    </section>
  )
}

export function TheiaPanelHeader({ title, icon, action }: { title: string; icon?: string; action?: ReactNode }) {
  return <header className="theia-panel-heading">
    {icon && <TheiaIcon name={icon} />}
    <h2>{title}</h2>
    {action}
  </header>
}

export function TheiaIcon({ name }: { name: string }) {
  return <span aria-hidden="true" className="theia-icon" style={{ backgroundImage: `url(/theia/ui/icons/sections/ikon-${name}.svg)` }} />
}
