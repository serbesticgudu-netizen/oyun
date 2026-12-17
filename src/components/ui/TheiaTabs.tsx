'use client'

import type { KeyboardEvent } from 'react'

export function TheiaTabs<T extends string>({ items, active, onChange, id, label }: {
  items: readonly (readonly [T, string])[]
  active: T
  onChange: (value: T) => void
  id: string
  label: string
}) {
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = items.length - 1
    const destinations: Record<string, number> = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }
    const next = destinations[event.key]
    if (next === undefined) return
    event.preventDefault()
    const [value] = items[next]
    event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
    onChange(value)
  }

  return <div className="theia-story-tabs" role="tablist" aria-label={label}>
    {items.map(([value, text], index) => (
      <button key={value} type="button" role="tab" id={`${id}-${value}`}
        aria-controls={`${id}-panel-${value}`} aria-selected={active === value}
        tabIndex={active === value ? 0 : -1}
        onClick={() => onChange(value)} onKeyDown={event => navigate(event, index)}>{text}</button>
    ))}
  </div>
}
