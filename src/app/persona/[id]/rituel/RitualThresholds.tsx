
'use client'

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
}


function ChoiceCard({
  content,
  selected,
  disabled = false,
  onSelect,
  symbol,
}: ChoiceCardProps) {

  return (
    <button
      type="button"
      className="ritual-choice-card"
      aria-pressed={selected}
      disabled={disabled}
      data-selected={selected}
      onClick={onSelect}
    >

      {symbol && (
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

      <span className="ritual-choice-description">
        {content.description}
      </span>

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
    <div className="ritual-selection-groups">

      {([0, 1] as const).map(slot => {

        const selected =
          draft.answers.objects[slot]

        const other =
          draft.answers.objects[
            slot === 0 ? 1 : 0
          ]

        return (
          <section
            className="ritual-selection-group"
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

    </div>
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


function RealmsThreshold({
  draft,
  onChange,
}: Props) {

  return (
    <div className="ritual-selection-groups">

      {realmContexts.map(context => (

        <section
          className="ritual-selection-group"
          key={context}
        >

          <SelectionHeading
            title={
              ritualRealmPrompts[context].title
            }
            description={
              ritualRealmPrompts[context]
                .description
            }
            completed={
              draft.answers.realms[context]
                !== undefined
            }
          />

          <div className="ritual-choice-grid ritual-realm-grid">

            {ritualRealms.map(realm => (

              <ChoiceCard
                key={realm.id}
                content={realm}
                symbol={realmSymbols[realm.id]}
                selected={
                  draft.answers.realms[context]
                    === realm.id
                }
                onSelect={() =>
                  onChange(current =>
                    chooseRealm(
                      current,
                      context,
                      realm.id,
                    )
                  )
                }
              />

            ))}

          </div>

        </section>

      ))}

      <p className="ritual-caption">
        Aynı diyarla farklı biçimlerde
        bağ kurabilirsin.
      </p>

    </div>
  )
}


// IV — Pantheon

function EncountersThreshold({
  draft,
  onChange,
}: Props) {

  return (
    <div className="ritual-selection-groups">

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

              <p className="ritual-eyebrow">
                Karşılaşma {index + 1}/
                {ritualEncounterOrder.length}
              </p>

              <SelectionHeading
                title={encounter.title}
                description={encounter.description}
                completed={selected !== undefined}
              />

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

    </div>
  )
}


// V — Paths

function PathsThreshold({
  draft,
  onChange,
}: Props) {

  return (
    <div className="ritual-selection-groups">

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

                <span
                  className="ritual-choice-symbol"
                  aria-hidden="true"
                >
                  ◇
                </span>

                <h3>{content.first}</h3>

                <p>{content.firstDescription}</p>

              </div>


              <div className="ritual-path-pole">

                <span
                  className="ritual-choice-symbol"
                  aria-hidden="true"
                >
                  ✧
                </span>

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

    </div>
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
