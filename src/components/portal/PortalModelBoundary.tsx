'use client'

import { Component, type ReactNode } from 'react'

export function PortalModelError() {
  return <p className="theia-model-status" role="alert">
    3B model yüklenemedi. Sayfayı yenileyip önizlemeyi tekrar açabilirsin.
  </p>
}

export default class PortalModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <PortalModelError /> : this.props.children
  }
}
