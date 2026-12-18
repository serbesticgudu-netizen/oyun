
'use client'

import { useState } from 'react'

import {
  sealFrames,
  sealSymbols,
  sealMaterials,
  sealAccents,
  sealCosmicMarks,
  sealLayouts,
  type SealComposition,
  type SealSymbol,
  type SealFrame,
  type SealMaterial,
  type SealAccent,
  type SealCosmicMark,
  type SealLayout,
} from '@/lib/identity/seal'

import {
  sealSymbolGeometry,
} from '@/lib/identity/seal-symbols'

import SealRenderer from './SealRenderer'

type Props = {
  value: SealComposition
  onChange: (value: SealComposition) => void
  disabled?: boolean
}

type WorkshopTab =
  | 'center'
  | 'frame'
  | 'companions'
  | 'material'
  | 'cosmic'

const tabs: {
  id: WorkshopTab
  name: string
  icon: string
}[] = [
  { id: 'center', name: 'Merkez', icon: '✧' },
  { id: 'frame', name: 'Çerçeve', icon: '◎' },
  { id: 'companions', name: 'Eşlikçiler', icon: '❖' },
  { id: 'material', name: 'Materyal', icon: '◈' },
  { id: 'cosmic', name: 'Kozmik', icon: '✦' },
]

const symbolIds = Object.keys(sealSymbols) as SealSymbol[]

function SymbolIcon({
  symbol,
}: {
  symbol: SealSymbol
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="seal-symbol-icon"
    >
      {sealSymbolGeometry[symbol].map((geometry, index) => (
        <path
          key={index}
          d={geometry.d}
          fill={geometry.fill ? 'currentColor' : 'none'}
          stroke={
            geometry.fill
              ? 'currentColor'
              : '#E8D7B8'
          }
          strokeWidth={
            geometry.strokeWidth ??
            (geometry.fill ? 0.5 : 2)
          }
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={geometry.opacity ?? 1}
        />
      ))}
    </svg>
  )
}

function SymbolPicker({
  selected,
  onSelect,
  disabled,
}: {
  selected: SealSymbol | null
  onSelect: (symbol: SealSymbol) => void
  disabled: boolean
}) {
  return (
    <div className="seal-symbol-grid">
      {symbolIds.map(symbol => (
        <button
          key={symbol}
          type="button"
          className="seal-symbol-option"
          aria-pressed={selected === symbol}
          data-selected={selected === symbol}
          title={sealSymbols[symbol].meaning}
          disabled={disabled}
          onClick={() => onSelect(symbol)}
        >
          <SymbolIcon symbol={symbol} />
          <span>{sealSymbols[symbol].name}</span>
        </button>
      ))}
    </div>
  )
}

export default function SealWorkshop({
  value,
  onChange,
  disabled = false,
}: Props) {
  const [tab, setTab] =
    useState<WorkshopTab>('center')

  const [companionSlot, setCompanionSlot] =
    useState<0 | 1>(0)

  function update(
    patch: Partial<SealComposition>,
  ) {
    if (disabled) return

    onChange({
      ...value,
      ...patch,
    })
  }

  function selectCompanion(symbol: SealSymbol) {
    const companions = [...value.companions]

    if (companionSlot >= companions.length) {
      if (companions.length < 2) {
        companions.push(symbol)
      }
    } else {
      companions[companionSlot] = symbol
    }

    update({ companions })
  }

  function removeCompanion(index: number) {
    update({
      companions: value.companions.filter(
        (_, current) => current !== index,
      ),
    })

    setCompanionSlot(0)
  }

  return (
    <div className="seal-workshop">
      <div className="seal-workshop-controls">

        <nav
          className="seal-workshop-tabs"
          aria-label="Mühür bileşenleri"
        >
          {tabs.map(item => (
            <button
              key={item.id}
              type="button"
              data-active={tab === item.id}
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
            >
              <span aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="seal-workshop-panel">

          {tab === 'center' && (
            <>
              <h3>Merkez Sembol</h3>

              <p>
                Kimliğinin merkezinde hangi sembol
                yer alıyor?
              </p>

              <SymbolPicker
                selected={value.center}
                disabled={disabled}
                onSelect={center => update({ center })}
              />

              <div className="seal-symbol-meaning">
                <strong>
                  {sealSymbols[value.center].name}
                </strong>

                <span>
                  {sealSymbols[value.center].meaning}
                </span>
              </div>
            </>
          )}

          {tab === 'frame' && (
            <>
              <h3>Dış Çerçeve</h3>

              <p>
                Mührünün sınırlarını ve görsel
                karakterini belirle.
              </p>

              <div className="seal-frame-grid">
                {(
                  Object.keys(sealFrames) as SealFrame[]
                ).map(frame => (
                  <button
                    key={frame}
                    type="button"
                    className="seal-frame-option"
                    aria-pressed={value.frame === frame}
                    data-selected={value.frame === frame}
                    disabled={disabled}
                    onClick={() => update({ frame })}
                  >
                    <SealRenderer
                      seal={{
                        ...value,
                        frame,
                        companions: [],
                        cosmicMark: 'none',
                      }}
                    />

                    <span>{sealFrames[frame]}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'companions' && (
            <>
              <h3>Eşlikçi Semboller</h3>

              <p>
                Merkez sembolüne en fazla iki
                sembol eşlik edebilir.
              </p>

              <div className="seal-companion-slots">
                {([0, 1] as const).map(index => {
                  const symbol = value.companions[index]

                  return (
                    <div
                      key={index}
                      className="seal-companion-slot"
                      data-active={companionSlot === index}
                    >
                      <button
                        type="button"
                        aria-pressed={companionSlot === index}
                        disabled={
                          disabled ||
                          index > value.companions.length
                        }
                        onClick={() =>
                          setCompanionSlot(index)
                        }
                      >
                        {symbol && (
                          <SymbolIcon symbol={symbol} />
                        )}

                        <span>
                          {symbol
                            ? sealSymbols[symbol].name
                            : `${index + 1}. Eşlikçi`}
                        </span>
                      </button>

                      {symbol && (
                        <button
                          type="button"
                          className="seal-remove-companion"
                          aria-label={`${sealSymbols[symbol].name} sembolünü kaldır`}
                          disabled={disabled}
                          onClick={() =>
                            removeCompanion(index)
                          }
                        >
                          ×
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              <SymbolPicker
                selected={
                  value.companions[companionSlot] ?? null
                }
                disabled={disabled}
                onSelect={selectCompanion}
              />

              {value.companions[companionSlot] && (
                <div className="seal-symbol-meaning">
                  <strong>
                    {
                      sealSymbols[
                        value.companions[companionSlot]
                      ].name
                    }
                  </strong>
                  <span>
                    {
                      sealSymbols[
                        value.companions[companionSlot]
                      ].meaning
                    }
                  </span>
                </div>
              )}

              <label className="seal-select-field">
                Yerleşim

                <select
                  value={value.layout}
                  disabled={disabled}
                  onChange={event =>
                    update({
                      layout:
                        event.target.value as SealLayout,
                    })
                  }
                >
                  {(
                    Object.keys(sealLayouts) as SealLayout[]
                  ).map(layout => (
                    <option key={layout} value={layout}>
                      {sealLayouts[layout]}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {tab === 'material' && (
            <>
              <h3>Materyal ve Renk</h3>

              <p>
                Mührünün hangi maddeden işlenmiş
                gibi görüneceğini belirle.
              </p>

              <div className="seal-material-grid">
                {(
                  Object.keys(
                    sealMaterials,
                  ) as SealMaterial[]
                ).map(material => {
                  const colors = sealMaterials[material]

                  return (
                    <button
                      key={material}
                      type="button"
                      className="seal-material-option"
                      data-selected={
                        value.material === material
                      }
                      aria-pressed={
                        value.material === material
                      }
                      disabled={disabled}
                      onClick={() =>
                        update({ material })
                      }
                    >
                      <span
                        className="seal-material-swatch"
                        style={{
                          background:
                            `linear-gradient(135deg,
                            ${colors.light},
                            ${colors.base},
                            ${colors.dark},
                            ${colors.light})`,
                        }}
                      />

                      <span>{colors.name}</span>
                    </button>
                  )
                })}
              </div>

              <h4>Vurgu Rengi</h4>

              <div className="seal-accent-grid">
                {(
                  Object.keys(sealAccents) as SealAccent[]
                ).map(accent => (
                  <button
                    key={accent}
                    type="button"
                    className="seal-accent-option"
                    aria-pressed={value.accent === accent}
                    data-selected={value.accent === accent}
                    disabled={disabled}
                    onClick={() => update({ accent })}
                  >
                    <span
                      className="seal-accent-swatch"
                      style={{
                        background:
                          sealAccents[accent].color ??
                          'transparent',
                      }}
                    >
                      {accent === 'none' ? '×' : ''}
                    </span>

                    <span>
                      {sealAccents[accent].name}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'cosmic' && (
            <>
              <h3>Kozmik İşaretler</h3>

              <p>
                Mührüne göksel bir iz ekleyebilirsin.
                Bu seçim zorunlu değildir.
              </p>

              <div className="seal-frame-grid">
                {(
                  Object.keys(
                    sealCosmicMarks,
                  ) as SealCosmicMark[]
                ).map(cosmicMark => (
                  <button
                    key={cosmicMark}
                    type="button"
                    className="seal-frame-option"
                    aria-pressed={
                      value.cosmicMark === cosmicMark
                    }
                    data-selected={
                      value.cosmicMark === cosmicMark
                    }
                    disabled={disabled}
                    onClick={() =>
                      update({ cosmicMark })
                    }
                  >
                    <SealRenderer
                      seal={{
                        ...value,
                        cosmicMark,
                        companions: [],
                      }}
                    />

                    <span>
                      {sealCosmicMarks[cosmicMark]}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <aside className="seal-workshop-preview">
        <span className="seal-preview-eyebrow">
          Persona Mührü
        </span>

        <div className="seal-preview-stage">
          <SealRenderer
            seal={value}
            className="seal-main-render"
          />
        </div>

        <h3>{sealSymbols[value.center].name}</h3>

        <p>{sealSymbols[value.center].meaning}</p>

        <dl className="seal-preview-summary">
          <div>
            <dt>Çerçeve</dt>
            <dd>{sealFrames[value.frame]}</dd>
          </div>

          <div>
            <dt>Materyal</dt>
            <dd>{sealMaterials[value.material].name}</dd>
          </div>

          <div>
            <dt>Eşlikçiler</dt>
            <dd>
              {value.companions.length
                ? value.companions
                    .map(symbol => sealSymbols[symbol].name)
                    .join(' · ')
                : 'Yok'}
            </dd>
          </div>

          <div>
            <dt>Kozmik İşaret</dt>
            <dd>{sealCosmicMarks[value.cosmicMark]}</dd>
          </div>
        </dl>

        <span className="seal-preview-note">
          Taslak kompozisyon
        </span>
      </aside>
    </div>
  )
}
