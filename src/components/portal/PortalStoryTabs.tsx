import { TheiaTabs } from '@/components/ui/TheiaTabs'

export type PortalPanel = 'hikaye' | 'gucler' | 'zayifliklar' | 'motivasyon'

export const portalStoryLabels: Record<PortalPanel, string> = {
  hikaye: 'Köken Hikâyesi',
  gucler: 'Güçler',
  zayifliklar: 'Zayıflıklar',
  motivasyon: 'Motivasyon',
}

const items = Object.entries(portalStoryLabels) as [PortalPanel, string][]

export default function PortalStoryTabs({ aktifPanel, onPanelChange, id }: {
  aktifPanel: PortalPanel
  onPanelChange: (panel: PortalPanel) => void
  id: string
}) {
  return <TheiaTabs items={items} active={aktifPanel} onChange={onPanelChange} id={id} label="Persona bilgileri" />
}
