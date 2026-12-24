
'use client'

import Link from 'next/link'

import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { createClient } from '@/lib/supabase'

import {
  portalFontClass,
} from '@/components/portal/portalFonts'

import {
  ritualSteps,
  ritualStepNames,
  type RitualDraft,
  type RitualStep,
} from '@/lib/identity/ritual/types'

import {
  ritualIntroduction,
  ritualThresholds,
} from '@/lib/identity/ritual/content'

import {
  createRitualDraft,
  ritualChoiceCount,
  ritualProgress,
  totalRitualChoices,
  stepComplete,
  canEnterStep,
  goToStep,
  nextStep,
  previousStep,
} from '@/lib/identity/ritual/engine'

import {
  prepareReflection,
} from '@/lib/identity/ritual/reflection'

import {
  loadRitualDraft,
  saveRitualDraft,
  deleteRitualDraft,
} from '@/lib/identity/ritual/storage'

import { commitRitual } from '@/lib/identity/ritual/persistence'
import { rebaseRitualDraft } from '@/lib/identity/ritual/snapshot'
import { compareRitualIdentity, type AtlasIdentitySnapshot } from '@/lib/identity/ritual/comparison'

import RitualThresholds from './RitualThresholds'
import RitualMirror from './RitualMirror'
import RitualSealing from './RitualSealing'

import '@/styles/theme.css'
import './ritual.css'


type RitualOwner = {
  persona_id: string
  karakter_adi: string | null
  sahip: boolean
  revizyon: number | null
}

type AccessStatus =
  | 'loading'
  | 'ready'
  | 'login'
  | 'forbidden'
  | 'error'

type DraftUpdater =
  (current: RitualDraft) => RitualDraft


const romanNumbers = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII',
]


function RitualEmblem() {
  return (
    <svg
      className="ritual-emblem"
      viewBox="0 0 160 160"
      aria-hidden="true"
    >
      <circle
        cx="80"
        cy="80"
        r="73"
        fill="none"
        stroke="currentColor"
      />

      <circle
        cx="80"
        cy="80"
        r="65"
        fill="none"
        stroke="currentColor"
        strokeWidth=".6"
      />

      <circle
        cx="80"
        cy="80"
        r="40"
        fill="none"
        stroke="currentColor"
        strokeWidth=".6"
      />

      {romanNumbers.map((number, index) => (
        <g
          key={number}
          transform={
            `rotate(${index * 360 / 7} 80 80)`
          }
        >
          <path
            d="M80 12 L86 23 L80 34 L74 23 Z"
            fill="currentColor"
          />

          <path
            d="M80 40 V62"
            stroke="currentColor"
          />
        </g>
      ))}

      <path
        d="M80 52 L88 72 L108 80 L88 88
           L80 108 L72 88 L52 80 L72 72 Z"
        fill="currentColor"
      />

      <circle
        cx="80"
        cy="80"
        r="8"
        fill="#15191e"
      />
    </svg>
  )
}


export default function RitualExperience({
  id,
}: {
  id: string
}) {

  const [status, setStatus] =
    useState<AccessStatus>('loading')

  const [owner, setOwner] =
    useState<RitualOwner | null>(null)

  const [accountId, setAccountId] =
    useState<string | null>(null)

  const [draft, setDraft] =
    useState<RitualDraft | null>(null)

  const [availableDraft, setAvailableDraft] =
    useState<RitualDraft | null>(null)

  const [remember, setRemember] =
    useState(false)

  const [notice, setNotice] =
    useState('')

  const [error, setError] =
    useState('')

  const [request, setRequest] =
    useState(0)

  const [busy, setBusy] = useState(false)
  const [completed, setCompleted] = useState<string | null>(null)
  const operation = useRef(false)
  const accessEpoch = useRef(0)

  const headingRef =
    useRef<HTMLHeadingElement>(null)


  // Access verification.
  // Local drafts are read only after
  // authenticated ownership is confirmed.

  useEffect(() => {

    let active = true

    const supabase = createClient()

    let verifiedAccount: string | null = null

    let accessLost = false

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, session) => {

        if (!active) return

        if (
          event === 'SIGNED_OUT' ||
          (
            verifiedAccount &&
            session?.user.id !== verifiedAccount
          )
        ) {

          accessLost = true
          accessEpoch.current++
          setCompleted(null)
          setBusy(false)
          operation.current = false

          setDraft(null)
          setAvailableDraft(null)
          setAccountId(null)
          setOwner(null)
          setStatus('login')
        }
      }
    )


    async function load() {

      try {

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser()

        if (!active || accessLost) return

        if (!user) {

          setStatus(
            authError &&
            authError.status !== 401 &&
            authError.name !==
              'AuthSessionMissingError'
              ? 'error'
              : 'login'
          )

          return
        }

        verifiedAccount = user.id

        const {
          data,
          error: atlasError,
        } = await supabase
          .rpc('persona_atlas_oku', {
            hedef: id,
          })
          .maybeSingle()
          .overrideTypes<
            RitualOwner,
            { merge: false }
          >()

        if (!active || accessLost) return

        if (atlasError) {
          setStatus('error')
          return
        }

        if (!data || !data.sahip) {
          setStatus('forbidden')
          return
        }

        setOwner(data)
        setAccountId(user.id)

        const stored = loadRitualDraft(
          user.id,
          data.persona_id,
        )

        if (stored.status === 'ready') {

          setAvailableDraft(stored.draft)
          setRemember(true)

        } else if (
          stored.status === 'expired'
        ) {

          setNotice(
            'Önceki ritüel taslağının süresi dolmuş.'
          )

        } else if (
          stored.status === 'invalid'
        ) {

          setNotice(
            'Önceki ritüel taslağı geri yüklenemedi.'
          )

        } else if (
          stored.status === 'unavailable'
        ) {

          setNotice(
            'Bu tarayıcıda taslak saklama kullanılamıyor.'
          )
        }

        setStatus('ready')

      } catch {

        if (active && !accessLost) {
          setStatus('error')
        }
      }
    }

    void load()

    return () => {
      active = false
      // Invalidate pending operations on effect cleanup.
// eslint-disable-next-line react-hooks/exhaustive-deps
accessEpoch.current++
      subscription.unsubscribe()
    }

  }, [id, request])


  // Optional local persistence.

  useEffect(() => {

    if (
      status !== 'ready' ||
      !draft ||
      !accountId ||
      !remember
    ) return

    const saved = saveRitualDraft(
      accountId,
      draft,
    )

    if (!saved) {

      const timer = window.setTimeout(() => {
        setNotice(
          'Taslak saklanamadı. ' +
          'Sayfadan ayrılırsan seçimlerin kaybolabilir.'
        )
      }, 0)

      return () => window.clearTimeout(timer)
    }

  }, [status, draft, accountId, remember])


  // Warn before leaving a non-persisted ritual.

  useEffect(() => {

    if (!draft) return

    function guard(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener(
      'beforeunload',
      guard,
    )

    return () => {
      window.removeEventListener(
        'beforeunload',
        guard,
      )
    }

  }, [draft])


  useEffect(() => {

    headingRef.current?.focus()

  }, [draft?.currentStep, status])


  function updateDraft(
    updater: DraftUpdater,
  ) {

    if (operation.current || !draft || status !== 'ready') {
      return
    }

    try {

      const updated = updater(draft)

      setDraft(updated)
      setError('')

    } catch (cause) {

      setError(
        cause instanceof Error
          ? cause.message
          : 'İşlem gerçekleştirilemedi.'
      )
    }
  }


  function begin() {

    if (operation.current || !owner || !accountId) return

    if (availableDraft) {

      if (!window.confirm(
        'Önceki taslağın silinecek. ' +
        'Yeni bir yolculuk başlatmak istiyor musun?'
      )) return

      if (!deleteRitualDraft(
        accountId,
        owner.persona_id,
      )) {

        setError(
          'Önceki taslak silinemedi.'
        )

        return
      }
    }

    setAvailableDraft(null)
    setCompleted(null)
    setNotice('')
    setError('')

    setDraft(
      createRitualDraft(
        owner.persona_id,
        owner.revizyon ?? 0,
      )
    )
  }


  function resume() {

    if (!availableDraft) return

    setDraft(availableDraft)
    setAvailableDraft(null)
    setError('')

    if (
      availableDraft.baseRevision !==
      (owner?.revizyon ?? 0)
    ) {

      setNotice(
        'Atlas’ın bu yolculuk sırasında değişmiş. ' +
        'Aktarımdan önce güncel kimliğinle ' +
        'karşılaştırman gerekecek.'
      )
    }
  }


  function discard() {

    if (operation.current || !owner || !accountId) return

    if (!window.confirm(
      'Ritüel taslağını silmek istiyor musun? ' +
      'Mevcut Kimlik Atlasın değişmeyecek.'
    )) return

    if (!deleteRitualDraft(
      accountId,
      owner.persona_id,
    )) {

      setError('Taslak silinemedi.')
      return
    }

    setDraft(null)
    setAvailableDraft(null)
    setNotice('')
    setError('')
  }


  function changeRemember(value: boolean) {

    if (operation.current || !owner || !accountId) return

    if (!value) {

      if (!deleteRitualDraft(
        accountId,
        owner.persona_id,
      )) {

        setError(
          'Yerel taslak silinemedi.'
        )

        return
      }

      setAvailableDraft(null)
    }

    setRemember(value)
    setNotice('')
    setError('')
  }


  function navigate(step: RitualStep) {

    updateDraft(current => {

      const updated =
        goToStep(current, step)

      return step === 'reflection'
        ? prepareReflection(updated)
        : updated
    })
  }


  function advance() {

    updateDraft(current => {

      const updated = nextStep(current)

      return updated.currentStep === 'reflection'
        ? prepareReflection(updated)
        : updated
    })
  }


  function back() {
    updateDraft(previousStep)
  }


  async function save(snapshot: AtlasIdentitySnapshot) {
    if (operation.current || !draft || !accountId || !owner) return
    const comparison = compareRitualIdentity(snapshot, draft)
    if (comparison.stale || !comparison.sections.some(section => section.approved)) return
    if (!window.confirm(`Seçilen bileşenler Atlasına aktarılacak. ${comparison.approvedRemovals} değer kaldırılacak; değişen paylaşım izinleri kapatılacak. Onaylıyor musun?`)) return
    operation.current = true
    setBusy(true)
    setError('')
    const epoch = accessEpoch.current
    try {
      const result = await commitRitual(draft, accountId)
      if (epoch !== accessEpoch.current) return
      if (result.status === 'saved' || result.status === 'unchanged' || result.status === 'pending') {
        setDraft(null)
        setAvailableDraft(null)
        setRemember(false)
        setOwner({ ...owner, revizyon: result.revision })
        const deleted = deleteRitualDraft(accountId, draft.personaId)
        setNotice(deleted ? '' : 'Kayıt tamamlandı ancak yerel taslak silinemedi. Tarayıcıdaki taslağı ayrıca temizle.')
        setCompleted(result.status === 'pending' ? 'Dönüşüm incelemeye sunuldu. Etkin Atlas korunuyor.' : result.status === 'saved' ? 'Kimliğin Atlasına aktarıldı.' : 'Kimliğin zaten güncel. Yeni revizyon oluşturulmadı.')
      } else {
        setError(result.message)
        setDraft(current => current ? { ...current, approval: { archetypes: false, elements: false, compass: false, seal: false } } : current)
      }
    } finally {
      if (epoch === accessEpoch.current) {
        operation.current = false
        setBusy(false)
      }
    }
  }

  function retry() {

    setStatus('loading')
    setDraft(null)
    setAvailableDraft(null)
    setOwner(null)
    setAccountId(null)
    setRemember(false)
    setError('')
    setNotice('')
    setRequest(value => value + 1)
  }


  const step = draft?.currentStep

  const progress = draft
    ? ritualProgress(draft.answers)
    : 0

  const choiceCount = draft
    ? ritualChoiceCount(draft.answers)
    : 0


  return (
    <div
      data-theia-theme="portal"
      className={`ritual-shell ${portalFontClass}`}
    >

      <header className="ritual-header">

        <span className="ritual-wordmark">
          THEIA
        </span>

        <Link
          href={`/persona/${id}`}
          onClick={event => {

            if (operation.current) { event.preventDefault(); return }
            if (
              draft &&
              !window.confirm(
                'Ritüelden ayrılmak istiyor musun?'
              )
            ) {
              event.preventDefault()
            }
          }}
        >
          ← Kimlik Atlası
        </Link>

      </header>


      <main className="ritual-main">

        {status === 'loading' && (
          <p role="status">
            Ritüelin kapıları açılıyor…
          </p>
        )}


        {status === 'login' && (
          <section className="ritual-message">

            <h1>Yolculuğa giriş</h1>

            <p>
              Ritüele katılmak için
              oturum açmalısın.
            </p>

            <Link href="/giris">
              Giriş yap
            </Link>

          </section>
        )}


        {status === 'forbidden' && (
          <section className="ritual-message">

            <h1>Bu eşik sana ait değil.</h1>

            <p>
              Varoluş ritüeli yalnızca
              persona sahibine açıktır.
            </p>

          </section>
        )}


        {status === 'error' && (
          <section className="ritual-message">

            <h1>Ritüel yüklenemedi.</h1>

            <button
              type="button"
              className="ritual-button"
              onClick={retry}
            >
              Tekrar dene
            </button>

          </section>
        )}


        {status === 'ready' && owner && (

          <>

            {notice && (
              <p
                className="ritual-notice"
                role="status"
              >
                {notice}
              </p>
            )}

            {error && (
              <p
                className="ritual-error"
                role="alert"
              >
                {error}
              </p>
            )}


            {completed && (
              <section className="ritual-message" role="status">
                <h1>{completed}</h1>
                <p>Persona Mührün ve onaylamadığın bileşenler korundu.</p>
                <Link href={`/persona/${id}`}>Kimlik Atlasına dön</Link>
              </section>
            )}
            {!draft && !completed && (
              <section className="ritual-intro">

                <RitualEmblem />

                <p className="ritual-eyebrow">
                  KİMLİĞİN KEŞFİ
                </p>

                <h1>
                  {ritualIntroduction.title}
                </h1>

                <p className="ritual-subtitle">
                  {ritualIntroduction.subtitle}
                </p>

                <p className="ritual-intro-copy">
                  {ritualIntroduction.description}
                </p>

                <blockquote>
                  {ritualIntroduction.invitation}
                </blockquote>


                <div className="ritual-intro-steps">

                  {ritualSteps.map(
                    (item, index) => (

                      <div key={item}>

                        <span>
                          {romanNumbers[index]}
                        </span>

                        <small>
                          {ritualStepNames[item]}
                        </small>

                      </div>
                    )
                  )}

                </div>


                {availableDraft && (
                  <div className="ritual-resume">

                    <p>
                      Yarım kalan bir yolculuğun var.
                    </p>

                    <p>
                      {
                        ritualChoiceCount(
                          availableDraft.answers
                        )
                      }
                      /{totalRitualChoices} seçim
                    </p>

                    <button
                      type="button"
                      className="ritual-button primary"
                      onClick={resume}
                    >
                      Kaldığım Yerden Devam Et
                    </button>

                  </div>
                )}


                <label className="ritual-consent">

                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={event =>
                      changeRemember(
                        event.target.checked
                      )
                    }
                  />

                  Taslağımı bu tarayıcıda sakla.

                </label>

                <p className="ritual-caption">
                  Ham seçimlerin sunucuya gönderilmez.
                  Yerel taslaklar şifreli değildir.
                </p>


                <div className="ritual-actions">

                  <button
                    type="button"
                    className={
                      availableDraft
                        ? 'ritual-button'
                        : 'ritual-button primary'
                    }
                    onClick={begin}
                  >
                    {availableDraft
                      ? 'Yeni Yolculuk Başlat'
                      : 'Yolculuğa Başla'}
                  </button>

                  {availableDraft && (
                    <button
                      type="button"
                      className="ritual-text-button"
                      onClick={discard}
                      disabled={busy}
                    >
                      Önceki taslağı sil
                    </button>
                  )}

                </div>

                <p className="ritual-caption">
                  19 seçim · 7 eşik · Kendi ritminde
                </p>

              </section>
            )}


            {draft && step && (

              <section className="ritual-experience">

                <div className="ritual-progress">

                  <div className="ritual-progress-label">

                    <span>
                      {owner.karakter_adi ||
                        'Persona'}
                    </span>

                    <span>
                      {choiceCount}/
                      {totalRitualChoices} seçim
                    </span>

                  </div>

                  <progress
                    value={progress}
                    max={100}
                    aria-label="Keşif ilerlemesi"
                  />

                </div>


                <nav
                  className="ritual-step-navigation"
                  aria-label="Ritüelin eşikleri"
                >

                  {ritualSteps.map(
                    (item, index) => (

                      <button
                        key={item}
                        type="button"
                        disabled={
                          busy || !canEnterStep(
                            draft,
                            item,
                          )
                        }
                        aria-current={
                          item === step
                            ? 'step'
                            : undefined
                        }
                        data-complete={
                          stepComplete(
                            draft,
                            item,
                          )
                        }
                        onClick={() =>
                          navigate(item)
                        }
                      >

                        <span>
                          {romanNumbers[index]}
                        </span>

                        <small>
                          {ritualStepNames[item]}
                        </small>

                      </button>
                    )
                  )}

                </nav>


                <header className="ritual-threshold-heading">

                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                  >
                    {ritualThresholds[step].title}
                  </h1>

                  <p>
                    {
                      ritualThresholds[step]
                        .description
                    }
                  </p>

                </header>


                <div className="ritual-stage">

                  {step !== 'reflection' &&
                    step !== 'sealing' && (

                    <RitualThresholds
                      draft={draft}
                      onChange={updateDraft}
                    />
                  )}


                  {step === 'reflection' && (
                    <RitualMirror
                      draft={draft}
                      onChange={updateDraft}
                    />
                  )}


                  {step === 'sealing' && accountId && (
                    <RitualSealing
                      key={`${draft.id}:${accountId}`}
                      draft={draft}
                      onChange={updateDraft}
                      accountId={accountId}
                      busy={busy}
                      onSave={save}
                      onRebase={snapshot => updateDraft(current => rebaseRitualDraft(current, snapshot))}
                    />
                  )}

                </div>


                <footer className="ritual-footer">

                  <div className="ritual-actions">

                    <button
                      type="button"
                      className="ritual-button"
                      disabled={busy || step === 'calling'}
                      onClick={back}
                    >
                      ← Önceki Eşik
                    </button>

                    {step !== 'sealing' && (
                      <button
                        type="button"
                        className="ritual-button primary"
                        disabled={
                          !stepComplete(draft, step)
                        }
                        onClick={advance}
                      >
                        {step === 'reflection'
                          ? 'Mühürlemeye Geç'
                          : 'Sonraki Eşik →'}
                      </button>
                    )}

                  </div>


                  <div className="ritual-draft-controls">

                    <label className="ritual-consent">

                      <input
                        type="checkbox"
                        checked={remember}
                        disabled={busy}
                        onChange={event =>
                          changeRemember(
                            event.target.checked
                          )
                        }
                      />

                      Taslağımı sakla

                    </label>

                    <button
                      type="button"
                      className="ritual-text-button"
                      onClick={discard}
                      disabled={busy}
                    >
                      Yolculuğu sıfırla
                    </button>

                  </div>

                </footer>

              </section>
            )}

          </>
        )}

      </main>

    </div>
  )
}
