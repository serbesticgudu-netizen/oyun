import type { ReactNode } from 'react'

export function TheiaPanel({ title, icon, children, action }: {
  title: string
  icon?: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="theia-panel">
      <header className="theia-panel-heading">
        {icon && <TheiaIcon name={icon} />}
        <h2>{title}</h2>
        {action}
      </header>
      <div className="theia-panel-body">{children}</div>
    </section>
  )
}

export function TheiaIcon({ name }: { name: string }) {
  return <span aria-hidden="true" className="theia-icon" style={{ backgroundImage: `url(/theia/ui/icons/sections/ikon-${name}.svg)` }} />
}
