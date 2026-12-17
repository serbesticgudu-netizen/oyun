'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { TheiaButton } from './TheiaControls'

export function TheiaModal({ title, onClose, children }: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    if (element && !element.open) element.showModal()
    return () => {
      if (element?.open) element.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return <dialog ref={dialog} className="theia-modal" aria-label={title} onCancel={event => {
    event.preventDefault()
    onClose()
  }} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="theia-modal-inner">
      <header><h2>{title}</h2><TheiaButton autoFocus aria-label="Önizlemeyi kapat" onClick={onClose}>×</TheiaButton></header>
      {children}
    </div>
  </dialog>
}
