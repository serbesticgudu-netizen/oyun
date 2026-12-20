
'use client'

import { useState, type ReactNode } from 'react'
import Image from 'next/image'

import {
  compassAxes,
  compassAxisIds,
  compassPositions,
  compassLabel,
} from '@/lib/identity/compass'

import {
  realmContexts,
  type RitualDraft,
  type RitualContent,
} from '@/lib/identity/ritual/types'

import {
  ritualCallings,
  ritualObjects,
  ritualObjectPrompts,
  ritualRealms,
  ritualRealmPrompts,
  ritualEncounters,
  ritualEncounterOrder,
  ritualPathContent,
} from '@/lib/identity/ritual/content'

import {
  chooseCalling,
  chooseObject,
  chooseRealm,
  chooseEncounter,
  chooseCompass,
} from '@/lib/identity/ritual/engine'


type Props = {
  draft: RitualDraft
  onChange: (
    updater: (current: RitualDraft) => RitualDraft
  ) => void
}


type ChoiceCardProps = {
  content: RitualContent
  selected: boolean
  disabled?: boolean
  onSelect: () => void
  symbol?: string
  image?: string
  compact?: boolean
}


function ChoiceCard({
  content,
  selected,
  disabled = false,
  onSelect,
  symbol,
  image,
  compact = false,
}: ChoiceCardProps) {

  const [failed, setFailed] = useState(false)
  return (
    <button
      type="button"
      className="ritual-choice-card"
      aria-pressed={selected}
      disabled={disabled}
      data-selected={selected}
      onClick={onSelect}
    >

      {image && !failed ? (
        <span className="ritual-choice-art"><Image src={image} alt="" fill sizes="(max-width: 700px) 45vw, 240px" onError={() => setFailed(true)} /></span>
      ) : symbol && (
        <span
          className="ritual-choice-symbol"
          aria-hidden="true"
        >
          {symbol}
        </span>
      )}

      <span className="ritual-choice-title">
        {content.title}
      </span>

      {!compact && <span className="ritual-choice-description">
        {content.description}
      </span>}

      {selected && (
        <span className="ritual-choice-mark">
          Seçildi
        </span>
      )}

    </button>
  )
}


function SelectionHeading({
  title,
  description,
  completed,
}: {
  title: string
  description: string
  completed?: boolean
}) {

  return (
    <header className="ritual-selection-heading">

      <h2>{title}</h2>

      <p>{description}</p>

      {completed && (
        <span className="ritual-selection-complete">
          Seçim tamamlandı
        </span>
      )}

    </header>
  )
}


function SceneSequence({ children, completed }: { children: ReactNode[]; completed: boolean[] }) {
  const [index, setIndex] = useState(() => {
    const first = completed.findIndex(value => !value)
    return first < 0 ? 0 : first
  })
  return (
    <div className="ritual-scene-sequence">
      <nav className="ritual-scene-nav" aria-label="Eşik içindeki sahneler">
        {children.map((_, i) => (
          <button key={i} type="button" aria-current={i === index ? 'step' : undefined}
            aria-label={`Sahne ${i + 1}${completed[i] ? ', tamamlandı' : ''}`}
            data-complete={completed[i]} onClick={() => setIndex(i)}>{i + 1}{completed[i] ? ' ✓' : ''}</button>
        ))}
      </nav>
      <div className="ritual-scene-frame" key={index}>{children[index]}</div>
      <div className="ritual-scene-controls">
        <button type="button" className="ritual-button" disabled={index === 0} onClick={() => setIndex(i => i - 1)}>← Önceki sahne</button>
        <span aria-live="polite">{index + 1} / {children.length}</span>
        <button type="button" className="ritual-button primary" disabled={index === children.length - 1 || !completed[index]} onClick={() => setIndex(i => i + 1)}>Sonraki sahne →</button>
      </div>
    </div>
  )
}

// I — Calling

function CallingThreshold({
  draft,
  onChange,
}: Props) {

  const symbols = {
    idrak: '◇',
    irade: '△',
    bag: '◎',
    yaratim: '✧',
  }

  return (
    <div className="ritual-choice-grid ritual-calling-grid">

      {ritualCallings.map(calling => (

        <ChoiceCard
          key={calling.family}
          content={calling}
          symbol={symbols[calling.family]}
          image={`/theia/identity-ritual/calls/call-${calling.family}.webp`}
          selected={
            draft.answers.calling ===
            calling.family
          }
          onSelect={() =>
            onChange(current =>
              chooseCalling(
                current,
                calling.family,
              )
            )
          }
        />

      ))}

    </div>
  )
}


// II — Ancient Objects

function ObjectsThreshold({
  draft,
  onChange,
}: Props) {

  return (
    <SceneSequence completed={draft.answers.objects.map(value => value !== null)}>

      {([0, 1] as const).map(slot => {

        const selected =
          draft.answers.objects[slot]

        const other =
          draft.answers.objects[
            slot === 0 ? 1 : 0
          ]

        return (
          <section
            className="ritual-selection-group ritual-treasury"
            key={slot}
          >

            <SelectionHeading
              title={ritualObjectPrompts[slot].title}
              description={
                ritualObjectPrompts[slot]
                  .description
              }
              completed={selected !== null}
            />

            <div className="ritual-choice-grid ritual-object-grid">

              {ritualObjects.map(object => (

                <ChoiceCard
                  key={object.id}
                  content={object}
                  compact
                  image={`/theia/identity-ritual/artifacts/${object.id}.webp`}
                  symbol="◇"
                  selected={
                    selected === object.id
                  }
                  disabled={
                    other === object.id
                  }
                  onSelect={() =>
                    onChange(current =>
                      chooseObject(
                        current,
                        slot,
                        current.answers.objects[slot]
                          === object.id
                          ? null
                          : object.id,
                      )
                    )
                  }
                />

              ))}

            </div>

            <div className="ritual-treasury-detail" aria-live="polite">
              {selected ? ritualObjects.find(object => object.id === selected)?.description : "Bir nesne seç; anlamı burada belirecek."}
            </div>
            {selected && (
              <button
                type="button"
                className="ritual-text-button"
                onClick={() =>
                  onChange(current =>
                    chooseObject(
                      current,
                      slot,
                      null,
                    )
                  )
                }
              >
                Bu seçimi kaldır
              </button>
            )}

          </section>
        )
      })}

    </SceneSequence>
  )
}


// III — Seven Realms

const realmSymbols = {
  gaia: '◇',
  hydor: '≈',
  aer: '≋',
  pyr: '△',
  phos: '☉',
  skia: '☾',
  aither: '✧',
}


function RealmScene({ draft, onChange, context }: Props & { context: typeof realmContexts[number] }) {
  const selected = draft.answers.realms[context]
  const [preview, setPreview] = useState(selected ?? ritualRealms[0].id)
  const realm = ritualRealms.find(item => item.id === preview) ?? ritualRealms[0]
  return (
    <section className="ritual-selection-group ritual-realm-explorer">
      <SelectionHeading title={ritualRealmPrompts[context].title} description={ritualRealmPrompts[context].description} completed={selected !== undefined} />
      <div className="ritual-realm-hero">
        <Image src={`/theia/identity-ritual/realms/realm-${realm.id}.webp`} alt="" fill sizes="(max-width: 700px) 95vw, 1400px" />
        <div className="ritual-realm-story" aria-live="polite">
          <h3>{realm.title}</h3><p>{realm.description}</p>
          <button type="button" className="ritual-button primary" aria-pressed={selected === realm.id} onClick={() => onChange(current => chooseRealm(current, context, realm.id))}>{selected === realm.id ? 'Bu diyar seçildi' : 'Bu diyarı seç'}</button>
        </div>
      </div>
      <div className="ritual-realm-strip" aria-label="Diyarları keşfet">
        {ritualRealms.map(item => <button key={item.id} type="button" aria-pressed={preview === item.id} data-selected={selected === item.id} onClick={() => setPreview(item.id)}>
          <span className="ritual-realm-thumb"><Image src={`/theia/identity-ritual/realms/realm-${item.id}.webp`} alt="" fill sizes="180px" /></span>
          <span>{realmSymbols[item.id]} {item.title}{selected === item.id ? ' ✓' : ''}</span>
        </button>)}
      </div>
    </section>
  )
}

function RealmsThreshold({ draft, onChange }: Props) {
  return <SceneSequence completed={realmContexts.map(context => draft.answers.realms[context] !== undefined)}>
    {realmContexts.map(context => <RealmScene key={context} context={context} draft={draft} onChange={onChange} />)}
  </SceneSequence>
}


// IV — Pantheon

function EncountersThreshold({
  draft,
  onChange,
}: Props) {

  return (
    <SceneSequence completed={ritualEncounterOrder.map(id => draft.answers.encounters[id] !== undefined)}>

      {ritualEncounterOrder.map(
        (encounterId, index) => {

          const encounter =
            ritualEncounters[encounterId]

          const selected =
            draft.answers.encounters[encounterId]

          return (
            <section
              key={encounterId}
              className="ritual-selection-group ritual-encounter"
            >

              <div className="ritual-encounter-hero">
                <Image
                  src={`/theia/identity-ritual/encounters/${encounterId}.webp`}
                  alt=""
                  fill
                  sizes="(max-width: 700px) 100vw, 1400px"
                />
                <div className="ritual-encounter-story">
                  <p className="ritual-eyebrow">Karşılaşma {index + 1}/{ritualEncounterOrder.length}</p>
                  <SelectionHeading
                    title={encounter.title}
                    description={encounter.description}
                    completed={selected !== undefined}
                  />
                </div>
              </div>

              <div className="ritual-choice-grid ritual-encounter-grid">

                {encounter.choices.map(choice => (

                  <ChoiceCard
                    key={choice.id}
                    content={choice}
                    selected={
                      selected === choice.id
                    }
                    onSelect={() =>
                      onChange(current =>
                        chooseEncounter(
                          current,
                          encounterId,
                          choice.id,
                        )
                      )
                    }
                  />

                ))}

              </div>

            </section>
          )
        }
      )}

    </SceneSequence>
  )
}


// V — Paths
const pathVisuals = {
  insight: ['reason', 'intuition'],
  sovereignty: ['order', 'freedom'],
  belonging: ['individuality', 'community'],
  continuity: ['preservation', 'transformation'],
  volition: ['contemplation', 'action'],
  manifestation: ['visibility', 'privacy'],
  truth: ['matter', 'transcendence'],
} as const

function PathsThreshold({
  draft,
  onChange,
}: Props) {

  return (
    <SceneSequence completed={compassAxisIds.map((_, i) => draft.answers.compass[i] !== undefined)}>

      {compassAxisIds.map((axis, index) => {

        const content =
          ritualPathContent.find(
            item => item.axis === axis
          )

        if (!content) return null

        const definition =
          compassAxes[axis]

        const selected =
          draft.answers.compass[index]

        return (
          <section
            className="ritual-selection-group ritual-path"
            key={axis}
          >

            <p className="ritual-eyebrow">
              {definition.name} · {index + 1}/7
            </p>

            <SelectionHeading
              title={content.title}
              description={content.description}
              completed={selected !== undefined}
            />


<div className="ritual-path-poles">

  <div className="ritual-path-pole">
    <div className="ritual-path-art">
      <Image
        src={`/theia/identity-ritual/compass/compass-${pathVisuals[axis][0]}.webp`}
        alt=""
        fill
        sizes="(max-width: 700px) 45vw, 600px"
      />
    </div>

    <h3>{content.first}</h3>
    <p>{content.firstDescription}</p>
  </div>

  <div className="ritual-path-pole">
    <div className="ritual-path-art">
      <Image
        src={`/theia/identity-ritual/compass/compass-${pathVisuals[axis][1]}.webp`}
        alt=""
        fill
        sizes="(max-width: 700px) 45vw, 600px"
      />
    </div>

    <h3>{content.second}</h3>
    <p>{content.secondDescription}</p>
  </div>

</div>


            <div
              className="ritual-compass-scale"
              role="group"
              aria-label={definition.name}
            >

              {compassPositions.map(
                (position, positionIndex) => (

                  <button
                    key={position}
                    type="button"
                    aria-pressed={
                      selected === position
                    }
                    data-selected={
                      selected === position
                    }
                    onClick={() =>
                      onChange(current =>
                        chooseCompass(
                          current,
                          index,
                          position,
                        )
                      )
                    }
                  >

                    <span
                      className="ritual-scale-dot"
                      aria-hidden="true"
                    />

                    <span>
                      {[
                        definition.first,
                        `${definition.first} ağırlıklı`,
                        'Her ikisi',
                        `${definition.second} ağırlıklı`,
                        definition.second,
                      ][positionIndex]}
                    </span>

                  </button>
                )
              )}

            </div>


            <div className="ritual-path-controls">

              <button
                type="button"
                className="ritual-button"
                aria-pressed={selected === null}
                data-selected={selected === null}
                onClick={() =>
                  onChange(current =>
                    chooseCompass(
                      current,
                      index,
                      null,
                    )
                  )
                }
              >
                Henüz keşfetmedim
              </button>


              {selected !== undefined && (
                <button
                  type="button"
                  className="ritual-text-button"
                  onClick={() =>
                    onChange(current =>
                      chooseCompass(
                        current,
                        index,
                        undefined,
                      )
                    )
                  }
                >
                  Cevabı kaldır
                </button>
              )}

            </div>


            <p
              className="ritual-caption"
              aria-live="polite"
            >
              {selected === undefined
                ? 'Henüz cevap verilmedi.'
                : compassLabel(axis, selected)}
            </p>

          </section>
        )
      })}

    </SceneSequence>
  )
}


// Threshold dispatcher.

export default function RitualThresholds(
  props: Props,
) {

  switch (props.draft.currentStep) {

    case 'calling':
      return <CallingThreshold {...props} />

    case 'objects':
      return <ObjectsThreshold {...props} />

    case 'realms':
      return <RealmsThreshold {...props} />

    case 'encounters':
      return <EncountersThreshold {...props} />

    case 'paths':
      return <PathsThreshold {...props} />

    default:
      return null
  }
}
