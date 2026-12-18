
'use client'

import {
  archetypes,
  archetypeIds,
  elements,
  elementIds,
  type Archetype,
} from '@/lib/identity/catalog'

import {
  compassAxes,
  compassAxisIds,
  compassPositions,
  compassLabel,
  isCompassValue,
  type CompassValues,
} from '@/lib/identity/compass'

import {
  type RitualDraft,
  type RitualElementLevel,
} from '@/lib/identity/ritual/types'

import {
  ritualReflectionContent,
} from '@/lib/identity/ritual/content'

import {
  setRitualArchetype,
  setRitualElement,
  setRitualCompass,
} from '@/lib/identity/ritual/reflection'


type Props = {
  draft: RitualDraft

  onChange: (
    updater: (current: RitualDraft) => RitualDraft
  ) => void
}


const archetypeRoles = [
  {
    key: 'dominantArchetype',
    title: 'Baskın Arketip',
    description:
      'Bugünkü kimliğinde en güçlü biçimde benimsediğin yön.',
  },

  {
    key: 'secondaryArchetype',
    title: 'İkincil Arketip',
    description:
      'Baskın yönüne eşlik eden diğer varoluş biçimi.',
  },

  {
    key: 'developingArchetype',
    title: 'Gelişen Arketip',
    description:
      'Gelecekte geliştirmek istediğin yön.',
  },
] as const


const elementLevels: {
  value: RitualElementLevel
  label: string
}[] = [
  {
    value: 'dominant',
    label: 'Baskın',
  },
  {
    value: 'accompanying',
    label: 'Eşlik eden',
  },
  {
    value: 'latent',
    label: 'Örtük',
  },
  {
    value: 'developing',
    label: 'Gelişen',
  },
]


// Archetypal reflection

function ArchetypeMirror({
  draft,
  onChange,
}: Props) {

  const reflection = draft.reflection
  const identity = draft.identity

  if (!reflection || !identity) {
    return null
  }

  const result = reflection.archetypes

  const maximum = Math.max(
    1,
    ...Object.values(result.scores),
  )

  const ranked = [...archetypeIds].sort(
    (first, second) =>
      result.scores[second] -
      result.scores[first],
  )


  return (
    <section className="ritual-mirror-section">

      <header className="ritual-selection-heading">

        <p className="ritual-eyebrow">
          ARKETİPSEL YANKILAR
        </p>

        <h2>Varoluşunun Yüzleri</h2>

        <p>
          {ritualReflectionContent.archetypes}
        </p>

      </header>


      <div className="ritual-mirror-highlight">

        <p className="ritual-eyebrow">
          {result.leaders.length > 1
            ? 'Eşit rezonans'
            : 'En güçlü rezonans'}
        </p>

        <div className="ritual-leaders">

          {result.leaders.map(id => (

            <div
              className="ritual-leader"
              key={id}
            >

              <span
                className="ritual-choice-symbol"
                aria-hidden="true"
              >
                ◇
              </span>

              <h3>{archetypes[id][0]}</h3>

              <p>{archetypes[id][2]}</p>

            </div>

          ))}

        </div>

        <p>{result.interpretation}</p>

        {result.alternatives.length > 0 && (
          <p className="ritual-caption">
            Yakın rezonanslar:{' '}
            {result.alternatives
              .map(id => archetypes[id][0])
              .join(', ')}
          </p>
        )}

      </div>


      <details className="ritual-score-details">

        <summary>
          Bütün arketipsel yankıları incele
        </summary>

        <div className="ritual-score-list">

          {ranked.map(id => (

            <div
              className="ritual-score-row"
              key={id}
              data-leader={
                result.leaders.includes(id)
              }
            >

              <span>{archetypes[id][0]}</span>

              <div
                className="ritual-score-track"
                aria-hidden="true"
              >
                <div
                  className="ritual-score-fill"
                  style={{
                    width:
                      `${
                        result.scores[id] /
                        maximum * 100
                      }%`,
                  }}
                />
              </div>

              <span>
                {result.scores[id]}
              </span>

            </div>

          ))}

        </div>

        <p className="ritual-caption">
          Bunlar ritüel seçimlerinin rezonans
          ağırlıklarıdır. Yetenek, kişisel değer
          veya psikolojik ölçüm değildir.
        </p>

      </details>


      <div className="ritual-mirror-editor">

        <h3>Arketipsel Kimliğini Biçimlendir</h3>

        <p>
          Ayna sana öneriler sunar.
          Son karar sana aittir.
        </p>

        {archetypeRoles.map(role => {

          const selected = identity[role.key]

          const occupied = archetypeRoles
            .filter(item => item.key !== role.key)
            .map(item => identity[item.key])

          return (
            <label
              className="ritual-field"
              key={role.key}
            >

              <span>{role.title}</span>

              <small>{role.description}</small>

              <select
                value={selected ?? ''}
                onChange={event => {

                  const value =
                    event.target.value

                  const archetype =
                    archetypeIds.find(
                      id => id === value
                    ) ?? null

                  onChange(current =>
                    setRitualArchetype(
                      current,
                      role.key,
                      archetype,
                    )
                  )
                }}
              >

                <option value="">
                  Henüz belirlenmedi
                </option>

                {archetypeIds.map(id => (

                  <option
                    key={id}
                    value={id}
                    disabled={
                      occupied.includes(
                        id as Archetype
                      )
                    }
                  >
                    {archetypes[id][0]}
                  </option>

                ))}

              </select>

            </label>
          )
        })}

      </div>

    </section>
  )
}


// Cosmic element reflection

function ElementMirror({
  draft,
  onChange,
}: Props) {

  const reflection = draft.reflection
  const identity = draft.identity

  if (!reflection || !identity) {
    return null
  }

  return (
    <section className="ritual-mirror-section">

      <header className="ritual-selection-heading">

        <p className="ritual-eyebrow">
          KOZMİK YANKILAR
        </p>

        <h2>Varoluşunun Unsurları</h2>

        <p>
          {ritualReflectionContent.elements}
        </p>

      </header>


      <div className="ritual-element-grid">

        {elementIds.map(id => (

          <article
            className="ritual-element-card"
            key={id}
            data-element={id}
          >

            <div className="ritual-element-heading">

              <span
                className="ritual-element-symbol"
                aria-hidden="true"
              >
                {
                  {
                    gaia: '◇',
                    hydor: '≈',
                    aer: '≋',
                    pyr: '△',
                    phos: '☉',
                    skia: '☾',
                    aither: '✧',
                  }[id]
                }
              </span>

              <div>

                <h3>{elements[id][0]}</h3>

                <p>{elements[id][1]}</p>

              </div>

            </div>


            <p>{elements[id][2]}</p>


            <div className="ritual-element-resonance">

              <div
                className="ritual-score-track"
                aria-hidden="true"
              >

                <div
                  className="ritual-score-fill"
                  style={{
                    width:
                      `${
                        reflection.elements
                          .scores[id] / 8 * 100
                      }%`,
                  }}
                />

              </div>

              <small>
                {
                  reflection.elements
                    .interpretation[id]
                }
              </small>

            </div>


            <label className="ritual-field">

              <span>Kimliğimdeki yeri</span>

              <select
                value={identity.elements[id] ?? ''}
                onChange={event => {

                  const level =
                    elementLevels.find(
                      item =>
                        item.value ===
                        event.target.value
                    )?.value ?? null

                  onChange(current =>
                    setRitualElement(
                      current,
                      id,
                      level,
                    )
                  )
                }}
              >

                <option value="">
                  Henüz belirlenmedi
                </option>

                {elementLevels.map(level => (

                  <option
                    key={level.value}
                    value={level.value}
                  >
                    {level.label}
                  </option>

                ))}

              </select>

            </label>

          </article>

        ))}

      </div>


      <p className="ritual-caption">
        Unsurlar birbirinden bağımsızdır.
        Bir unsurun güçlenmesi diğerinin
        zayıflamasını gerektirmez.
      </p>

    </section>
  )
}


// Compass reflection

function CompassMirror({
  draft,
  onChange,
}: Props) {

  const reflection = draft.reflection
  const identity = draft.identity

  if (!reflection || !identity) {
    return null
  }

  return (
    <section className="ritual-mirror-section">

      <header className="ritual-selection-heading">

        <p className="ritual-eyebrow">
          VAROLUŞSAL YÖNELİMLER
        </p>

        <h2>İçsel Pusulan</h2>

        <p>
          {ritualReflectionContent.compass}
        </p>

      </header>


      <div className="ritual-compass-editor">

        {compassAxisIds.map((axis, index) => {

          const definition = compassAxes[axis]

          const original =
            reflection.compass[index]

          const selected =
            identity.compass[index]

          return (
            <article
              className="ritual-compass-axis"
              key={axis}
            >

              <h3>{definition.name}</h3>

              <p className="ritual-caption">
                Ritüeldeki seçimin:{' '}
                {compassLabel(axis, original)}
              </p>

              <div className="ritual-axis-labels">

                <span>{definition.first}</span>

                <span>{definition.second}</span>

              </div>


              <div
                className="ritual-compass-scale"
                role="group"
                aria-label={definition.name}
              >

                {compassPositions.map(position => (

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

                      onChange(current => {

                        if (!current.identity) {
                          return current
                        }

                        const values: CompassValues = [
                          ...current.identity.compass,
                        ]

                        values[index] = position

                        return setRitualCompass(
                          current,
                          values,
                        )
                      })
                    }
                  >

                    <span
                      className="ritual-scale-dot"
                      aria-hidden="true"
                    />

                    <span>
                      {compassLabel(axis, position)}
                    </span>

                  </button>

                ))}

              </div>


              <button
                type="button"
                className="ritual-button"
                aria-pressed={selected === null}
                data-selected={selected === null}
                onClick={() =>

                  onChange(current => {

                    if (!current.identity) {
                      return current
                    }

                    const values: CompassValues = [
                      ...current.identity.compass,
                    ]

                    values[index] = null

                    return setRitualCompass(
                      current,
                      values,
                    )
                  })
                }
              >
                Henüz keşfedilmedi
              </button>


              <p
                className="ritual-caption"
                aria-live="polite"
              >
                Benimsediğin yönelim:{' '}
                {isCompassValue(selected)
                  ? compassLabel(axis, selected)
                  : 'Belirlenmedi'}
              </p>

            </article>
          )
        })}

      </div>

    </section>
  )
}


// Mirror composition

export default function RitualMirror(
  props: Props,
) {

  if (
    !props.draft.reflection ||
    !props.draft.identity
  ) {

    return (
      <p role="alert">
        Ayna henüz hazırlanmadı.
        Önce keşif eşiklerini tamamla.
      </p>
    )
  }


  return (
    <div className="ritual-mirror">

      <div className="ritual-mirror-intro">

        <span
          className="ritual-choice-symbol"
          aria-hidden="true"
        >
          ◎
        </span>

        <h2>
          {ritualReflectionContent.title}
        </h2>

        <p>
          {ritualReflectionContent.description}
        </p>

      </div>


      <ArchetypeMirror {...props} />

      <ElementMirror {...props} />

      <CompassMirror {...props} />


      <aside className="ritual-notice">

        Burada yaptığın düzenlemeler henüz
        Kimlik Atlası’na işlenmedi.
        Sonraki eşikte hangi bileşenleri
        benimseyeceğine karar vereceksin.

      </aside>

    </div>
  )
}
