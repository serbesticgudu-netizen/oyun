
'use client'

import {
  archetypes,
  elements,
  elementIds,
} from '@/lib/identity/catalog'

import {
  compassAxisIds,
  compassAxes,
  compassLabel,
} from '@/lib/identity/compass'

import {
  type RitualDraft,
  type RitualApproval,
  type RitualElementLevel,
} from '@/lib/identity/ritual/types'

import {
  ritualSealingContent,
} from '@/lib/identity/ritual/content'

import {
  approveRitualSection,
  hasRitualApproval,
} from '@/lib/identity/ritual/reflection'


type Props = {
  draft: RitualDraft

  onChange: (
    updater: (current: RitualDraft) => RitualDraft
  ) => void
}


const levelLabels: Record<
  RitualElementLevel,
  string
> = {
  dominant: 'Baskın',
  accompanying: 'Eşlik eden',
  latent: 'Örtük',
  developing: 'Gelişen',
}


const approvalSections = [
  {
    key: 'archetypes',
    title: 'Arketipsel Kimlik',
  },
  {
    key: 'elements',
    title: 'Kozmik Unsurlar',
  },
  {
    key: 'compass',
    title: 'Varoluşsal Pusula',
  },
] as const


type ApprovalCardProps = {
  section: keyof RitualApproval
  title: string
  description: string
  approved: boolean
  children: React.ReactNode
  onApprove: (approved: boolean) => void
}


function ApprovalCard({
  section,
  title,
  description,
  approved,
  children,
  onApprove,
}: ApprovalCardProps) {

  return (
    <section
      className="ritual-approval-card"
      data-section={section}
      data-approved={approved}
    >

      <header className="ritual-approval-heading">

        <div>

          <h3>{title}</h3>

          <p>{description}</p>

        </div>

        <span className="ritual-approval-status">

          {approved
            ? 'Benimsendi'
            : 'Onay bekliyor'}

        </span>

      </header>


      <div className="ritual-approval-content">

        {children}

      </div>


      <label className="ritual-approval-control">

        <input
          type="checkbox"
          checked={approved}
          onChange={event =>
            onApprove(event.target.checked)
          }
        />

        <span>
          Bu kimlik bileşenini Atlas’ıma
          aktarmayı seçiyorum.
        </span>

      </label>


      <p className="ritual-caption">

        {approved
          ? 'Aktarım sırasında bu alan güncellenecek.'
          : 'Atlasındaki mevcut değerler korunacak.'}

      </p>

    </section>
  )
}


export default function RitualSealing({
  draft,
  onChange,
}: Props) {

  const identity = draft.identity

  if (!identity || !draft.reflection) {

    return (
      <p role="alert">
        Mühürleme için önce Ayna’yı tamamla.
      </p>
    )
  }


  function approve(
    section: keyof RitualApproval,
    approved: boolean,
  ) {

    onChange(current =>
      approveRitualSection(
        current,
        section,
        approved,
      )
    )
  }


  const approvedCount =
    approvalSections.filter(
      section =>
        draft.approval[section.key]
    ).length


  return (
    <div className="ritual-sealing">

      <header className="ritual-sealing-intro">

        <span
          className="ritual-sealing-symbol"
          aria-hidden="true"
        >
          ◎
        </span>

        <p className="ritual-eyebrow">
          SON EŞİK
        </p>

        <h2>
          {ritualSealingContent.title}
        </h2>

        <p>
          {ritualSealingContent.description}
        </p>

      </header>


      <aside className="ritual-privacy-note">

        <h3>Kimliğin sana aittir.</h3>

        <p>
          {ritualSealingContent.privacy}
        </p>

        <p>
          Bu yolculukta yaptığın seçimler
          ve hesaplanan rezonans puanları
          diğer oyuncularla paylaşılmaz.
        </p>

      </aside>


      <ApprovalCard
        section="archetypes"
        title="Arketipsel Kimlik"
        description="Varoluşunun benimsediğin yüzleri."
        approved={draft.approval.archetypes}
        onApprove={value =>
          approve('archetypes', value)
        }
      >

        <dl className="ritual-identity-summary">

          <div>

            <dt>Baskın Arketip</dt>

            <dd>
              {identity.dominantArchetype
                ? archetypes[
                    identity.dominantArchetype
                  ][0]
                : 'Henüz belirlenmedi'}
            </dd>

          </div>


          <div>

            <dt>İkincil Arketip</dt>

            <dd>
              {identity.secondaryArchetype
                ? archetypes[
                    identity.secondaryArchetype
                  ][0]
                : 'Henüz belirlenmedi'}
            </dd>

          </div>


          <div>

            <dt>Gelişen Arketip</dt>

            <dd>
              {identity.developingArchetype
                ? archetypes[
                    identity.developingArchetype
                  ][0]
                : 'Henüz belirlenmedi'}
            </dd>

          </div>

        </dl>

      </ApprovalCard>


      <ApprovalCard
        section="elements"
        title="Kozmik Unsurlar"
        description="Dünya ile kurduğun sembolik bağlar."
        approved={draft.approval.elements}
        onApprove={value =>
          approve('elements', value)
        }
      >

        <dl className="ritual-identity-summary">

          {elementIds.map(id => {

            const level =
              identity.elements[id]

            return (
              <div key={id}>

                <dt>
                  {elements[id][0]}
                  {' · '}
                  {elements[id][1]}
                </dt>

                <dd>
                  {level
                    ? levelLabels[level]
                    : 'Henüz belirlenmedi'}
                </dd>

              </div>
            )
          })}

        </dl>

      </ApprovalCard>


      <ApprovalCard
        section="compass"
        title="Varoluşsal Pusula"
        description="Varoluşunun yedi bağımsız yönelimi."
        approved={draft.approval.compass}
        onApprove={value =>
          approve('compass', value)
        }
      >

        <dl className="ritual-identity-summary">

          {compassAxisIds.map((axis, index) => (

            <div key={axis}>

              <dt>
                {compassAxes[axis].name}
              </dt>

              <dd>
                {compassLabel(
                  axis,
                  identity.compass[index],
                )}
              </dd>

            </div>

          ))}

        </dl>

      </ApprovalCard>


      <section className="ritual-approval-card ritual-seal-preserved">

        <header className="ritual-approval-heading">

          <div>

            <h3>Persona Mührü</h3>

            <p>
              Kimliğinin sembolik imzası.
            </p>

          </div>

          <span className="ritual-approval-status">
            Korunuyor
          </span>

        </header>


        <div className="ritual-approval-content">

          <p>
            Bu ritüel mevcut Persona Mührünü
            değiştirmeyecek.
          </p>

          <p>
            Mührünü Kimlik Atlasındaki
            mühür atölyesinde bağımsız olarak
            biçimlendirebilirsin.
          </p>

        </div>

      </section>


      <section className="ritual-final-review">

        <p className="ritual-eyebrow">
          SON DEĞERLENDİRME
        </p>

        <h3>
          {approvedCount}/3 bileşen benimsendi
        </h3>

        <div className="ritual-review-list">

          {approvalSections.map(section => (

            <div key={section.key}>

              <span>{section.title}</span>

              <span
                data-approved={
                  draft.approval[section.key]
                }
              >
                {draft.approval[section.key]
                  ? 'Aktarım için seçildi'
                  : 'Mevcut hâli korunacak'}
              </span>

            </div>

          ))}

        </div>


        {hasRitualApproval(draft) ? (

          <p className="ritual-notice">

            Kimlik bileşenlerini seçtin.
            Ancak Atlas aktarımı henüz
            etkinleştirilmedi.
            Mevcut kimliğinde hiçbir
            değişiklik yapılmadı.

          </p>

        ) : (

          <p className="ritual-caption">

            Hiçbir bileşeni benimsemek
            zorunda değilsin.

          </p>

        )}


        <button
          type="button"
          className="ritual-button primary"
          disabled
        >
          Kimliğimi Mühürle
        </button>


        <p className="ritual-caption">

          Güvenli Atlas aktarımı
          sonraki geliştirme aşamasında
          etkinleştirilecek.

        </p>

      </section>

    </div>
  )
}
