export type PortalPanel = 'hikaye' | 'gucler' | 'zayifliklar' | 'motivasyon'

type PortalStoryTabsProps = {
  aktifPanel: PortalPanel
  onPanelChange: (panel: PortalPanel) => void
}

export default function PortalStoryTabs({ aktifPanel, onPanelChange }: PortalStoryTabsProps) {
  return (
    <div className="flex justify-between md:justify-start gap-1 md:gap-0 border-b border-cyan-500/15 overflow-x-auto shrink-0 no-scrollbar">
      {([
        { key: 'hikaye', label: 'Köken', renk: 'fuchsia' },
        { key: 'gucler', label: 'Güçler', renk: 'cyan' },
        { key: 'zayifliklar', label: 'Zayıflıklar', renk: 'rose' },
        { key: 'motivasyon', label: 'Motivasyon', renk: 'amber' },
      ] as const).map(t => (
        <button key={t.key} onClick={() => onPanelChange(t.key)}
          className={`px-2.5 sm:px-4 md:px-5 py-2 md:py-3 text-[10px] sm:text-xs md:text-sm tracking-widest uppercase transition-all border-b-2 whitespace-nowrap flex-1 md:flex-initial text-center ${
            aktifPanel === t.key
              ? t.renk === 'fuchsia' ? 'text-fuchsia-400/80 border-fuchsia-400/50'
              : t.renk === 'cyan' ? 'text-cyan-400/80 border-cyan-400/50'
              : t.renk === 'rose' ? 'text-rose-400/80 border-rose-400/50'
              : 'text-amber-400/80 border-amber-400/50'
              : 'text-white/20 border-transparent hover:text-white/40'
          }`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
