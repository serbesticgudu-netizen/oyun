export type PortalPanel = 'hikaye' | 'gucler' | 'zayifliklar' | 'motivasyon'

export const portalStoryLabels: Record<PortalPanel, string> = {
  hikaye: 'Köken Hikâyesi',
  gucler: 'Güçler',
  zayifliklar: 'Zayıflıklar',
  motivasyon: 'Motivasyon',
}

export default function PortalStoryTabs({ aktifPanel, onPanelChange }: {
  aktifPanel: PortalPanel
  onPanelChange: (panel: PortalPanel) => void
}) {
  return (
    <div className="theia-story-tabs" role="group" aria-label="Persona bilgileri">
      {(Object.keys(portalStoryLabels) as PortalPanel[]).map(panel => (
        <button key={panel} type="button" aria-pressed={aktifPanel === panel} onClick={() => onPanelChange(panel)}>
          {portalStoryLabels[panel]}
        </button>
      ))}
    </div>
  )
}
