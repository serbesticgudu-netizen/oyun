'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'

type Chronicle = {
  id: string
  baslik: string
  anlati: string
  olay_tarihi: string | null
  paylasiliyor: boolean
  revizyon: number | null
  created_at: string
  updated_at: string
}

type Draft = {
  id: string | null
  baslik: string
  anlati: string
  olay_tarihi: string
  paylasiliyor: boolean
  revizyon: number
}

const emptyDraft = (): Draft => ({
  id: null,
  baslik: '',
  anlati: '',
  olay_tarihi: '',
  paylasiliyor: false,
  revizyon: 0,
})

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Tarih bilinmiyor'
  }

  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'long',
  }).format(date)
}

export default function AtlasChronicle({
  id,
  owner,
  expectedAccount,
  onDirtyChange,
}: {
  id: string
  owner: boolean
  expectedAccount: string
  onDirtyChange: (dirty: boolean) => void
}) {
  const [entries, setEntries] = useState<Chronicle[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'error' | 'forbidden'
  >('loading')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [request, setRequest] = useState(0)
  const generation = useRef(0)
  const invalid = useRef(false)
  useEffect(() => {
    onDirtyChange(draft !== null || busy)
    return () => { onDirtyChange(false) }
  }, [draft, busy, onDirtyChange])

  useEffect(() => {
    const supabase = createClient()
    let active = true
    let invalidated = false
    const currentAccount = expectedAccount
    const epoch = ++generation.current

    function invalidate() {
      invalidated = true
      invalid.current = true
      generation.current += 1

      if (!active) return

      setEntries([])
      setDraft(null)
      setAccountId(null)
      setMessage('')
      setBusy(false)
      setStatus('forbidden')
    }

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((event, session) => {
        if (
          event === 'SIGNED_OUT' ||
          (
            currentAccount !== null &&
            session?.user.id !== currentAccount
          )
        ) {
          invalidate()
        }
      })

    async function load() {
      try {
        const { data: auth, error: authError } =
          await supabase.auth.getUser()

        if (!active || invalidated) return

        if (authError || auth.user?.id !== currentAccount) {
          invalidate()
          return
        }

        const { data, error } = await supabase
          .rpc('persona_kronik_oku', { hedef: id })
          .overrideTypes<Chronicle[], { merge: false }>()

        const { data: verified, error: verifyError } =
          await supabase.auth.getUser()

        if (!active || invalidated) return

        if (
          verifyError ||
          verified.user?.id !== currentAccount
        ) {
          invalidate()
          return
        }

        if (error || !Array.isArray(data)) {
          setStatus('error')
          return
        }

        setEntries(data)
        setAccountId(currentAccount)
        setStatus('ready')
      } catch {
        if (active && !invalidated) {
          setStatus('error')
        }
      }
    }

    if (!invalid.current && generation.current === epoch) void load()

    return () => {
      active = false
      generation.current += 1
      subscription.unsubscribe()
    }
  }, [id, request, expectedAccount])

  const latestDraftEntry = draft?.id
    ? entries.find(entry => entry.id === draft.id)
    : undefined
  const draftConflict = Boolean(draft?.id && (
    !latestDraftEntry || latestDraftEntry.revizyon !== draft.revizyon
  ))

  function rebaseDraft() {
    if (!owner || !draft?.id || busy || status !== 'ready') return

    const latest = entries.find(entry => entry.id === draft.id)

    if (!latest || latest.revizyon === null) {
      setMessage('Güncel kayıt bulunamadı. Taslağın korunuyor.')
      return
    }

    if (!window.confirm(
      'Güncel kayıt yerine kendi taslağını kullanmak istediğine emin misin? Paylaşım tercihini yeniden belirlemelisin.'
    )) return

    setDraft({
      ...draft,
      revizyon: latest.revizyon,
      paylasiliyor: false,
    })

    setMessage('Taslak güncel revizyona bağlandı. Kontrol edip kaydedebilirsin.')
  }

  function edit(entry: Chronicle) {
    if (!owner || entry.revizyon === null || busy) return

    setMessage('')
    setDraft({
      id: entry.id,
      baslik: entry.baslik,
      anlati: entry.anlati,
      olay_tarihi: entry.olay_tarihi ?? '',
      paylasiliyor: entry.paylasiliyor,
      revizyon: entry.revizyon,
    })
  }

  function refresh() {
    if (invalid.current) return
    setStatus('loading')
    setRequest(value => value + 1)
  }

  async function save() {
    if (!owner || !draft || !accountId || busy || draftConflict || status !== 'ready') return

    const title = draft.baslik.trim()
    const narrative = draft.anlati.trim()

    if (
      !title ||
      title.length > 120 ||
      !narrative ||
      narrative.length > 10000
    ) {
      setMessage('Başlık ve anlatı alanlarını kontrol et.')
      return
    }

    if (invalid.current || accountId !== expectedAccount) return
    const epoch = generation.current
    const live = () => !invalid.current && generation.current === epoch
    setBusy(true)
    setMessage('')

    try {
      const supabase = createClient()

      const { data: auth, error: authError } =
        await supabase.auth.getUser()

      if (!live()) return
      if (authError || auth.user?.id !== accountId) {
        invalid.current = true
        setEntries([])
        setDraft(null)
        setAccountId(null)
        setBusy(false)
        setStatus('forbidden')
        return
      }

      const payload = {
        hedef: id,
        yeni_baslik: title,
        yeni_anlati: narrative,
        yeni_olay_tarihi: draft.olay_tarihi || null,
        yeni_paylasim: draft.paylasiliyor,
      }

      const result = draft.id
        ? await supabase.rpc('persona_kronik_guncelle', {
            ...payload,
            kayit: draft.id,
            beklenen: draft.revizyon,
          })
        : await supabase.rpc(
            'persona_kronik_olustur',
            payload
          )

      const { data: verified, error: verifyError } = await supabase.auth.getUser()
      if (!live()) return
      if (verifyError || verified.user?.id !== accountId) {
        invalid.current = true
        setEntries([])
        setDraft(null)
        setAccountId(null)
        setBusy(false)
        setStatus('forbidden')
        return
      }

      if (result.error) {
        if (result.error.code === 'PT409') {
          setMessage('Kronik başka bir oturumda değiştirildi. Taslağın korunuyor. Güncel kaydı incele.')
          refresh()
        } else {
          setMessage('Kronik kaydedilemedi.')
        }
        return
      }

      setDraft(null)
      refresh()
    } catch {
      if (!live()) return
      setMessage(
        'Kaydetme sonucu doğrulanamadı. Tekrar denemeden önce kayıtları kontrol et.'
      )
    } finally {
      if (live()) setBusy(false)
    }
  }

  async function remove(entry: Chronicle) {
    if (
      !owner ||
      !accountId ||
      entry.revizyon === null ||
      busy ||
      draft
    ) return

    if (!window.confirm(
      `"${entry.baslik}" kroniği kalıcı olarak silinsin mi?`
    )) return

    if (invalid.current || accountId !== expectedAccount) return
    const epoch = generation.current
    const live = () => !invalid.current && generation.current === epoch
    setBusy(true)
    setMessage('')

    try {
      const supabase = createClient()

      const { data: auth, error: authError } =
        await supabase.auth.getUser()

      if (!live()) return
      if (authError || auth.user?.id !== accountId) {
        invalid.current = true
        setEntries([])
        setDraft(null)
        setAccountId(null)
        setBusy(false)
        setStatus('forbidden')
        return
      }

      const { error } = await supabase.rpc(
        'persona_kronik_sil',
        {
          hedef: id,
          kayit: entry.id,
          beklenen: entry.revizyon,
        }
      )

      const { data: verified, error: verifyError } = await supabase.auth.getUser()
      if (!live()) return
      if (verifyError || verified.user?.id !== accountId) {
        invalid.current = true
        setEntries([])
        setDraft(null)
        setAccountId(null)
        setBusy(false)
        setStatus('forbidden')
        return
      }

      if (error) {
        setMessage(
          error.code === 'PT409'
            ? 'Kronik değiştirildi. Güncel kaydı kontrol et.'
            : 'Kronik silinemedi.'
        )
        return
      }

      refresh()
    } catch {
      if (!live()) return
      setMessage(
        'Silme sonucu doğrulanamadı. Kayıtları kontrol et.'
      )
    } finally {
      if (live()) setBusy(false)
    }
  }

  if (status === 'forbidden') {
    return (
      <p className="atlas-caption">
        Kronik erişimi doğrulanamadı.
      </p>
    )
  }

  return (
    <section className="atlas-chronicle">
      <h3>Kimlik Kroniği</h3>

      <p className="atlas-caption">
        {owner
          ? 'Yaşadığın dönüşümleri kendi sözlerinle anlat.'
          : 'Personanın paylaşmayı seçtiği dönüşüm anlatıları.'}
      </p>

      {status === 'loading' && (
        <p>Kronikler yükleniyor...</p>
      )}

      {status === 'error' && (
        <p>Kronikler yüklenemedi.</p>
      )}

      {status !== 'loading' && (
        <button
          type="button"
          disabled={busy}
          onClick={refresh}
        >
          Kayıtları Yenile
        </button>
      )}

      {status === 'ready' && owner && !draft && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setMessage('')
            setDraft(emptyDraft())
          }}
        >
          + Yeni Kronik Yaz
        </button>
      )}

      {message && (
        <p role="status" className="atlas-caption">
          {message}
        </p>
      )}

      {owner && draft && status === 'ready' && (
        <form
          className="atlas-chronicle-form"
          onSubmit={event => {
            event.preventDefault()
            void save()
          }}
        >
          <h4>
            {draft.id
              ? 'Kroniği Düzenle'
              : 'Yeni Kronik'}
          </h4>

          <label>
            Başlık
            <input
              required
              maxLength={120}
              disabled={busy}
              value={draft.baslik}
              onChange={event => setDraft({
                ...draft,
                baslik: event.target.value,
              })}
            />
          </label>

          <label>
            Olay tarihi (isteğe bağlı)
            <input
              type="date"
              disabled={busy}
              value={draft.olay_tarihi}
              onChange={event => setDraft({
                ...draft,
                olay_tarihi: event.target.value,
              })}
            />
          </label>

          <label>
            Anlatın
            <textarea
              required
              rows={8}
              maxLength={10000}
              disabled={busy}
              value={draft.anlati}
              onChange={event => setDraft({
                ...draft,
                anlati: event.target.value,
              })}
            />
          </label>

          <p className="atlas-caption">
            {draft.anlati.length} / 10000
          </p>

          <label className="atlas-chronicle-sharing">
            <input
              type="checkbox"
              disabled={busy}
              checked={draft.paylasiliyor}
              onChange={event => setDraft({
                ...draft,
                paylasiliyor: event.target.checked,
              })}
            />
            Yetkili ziyaretçilerle paylaş
          </label>

          <p className="atlas-caption">
            {draft.paylasiliyor
              ? 'Bu kronik, Atlas erişim yetkisi bulunan ziyaretçilere gösterilecek.'
              : 'Bu kroniği yalnızca sen görebilirsin.'}
          </p>

          {draftConflict && (
            <div className="atlas-chronicle-actions">
              <p className="atlas-caption">
                {latestDraftEntry
                  ? 'Bu kroniğin daha yeni bir sürümü var. Aşağıdaki güncel kaydı incele.'
                  : 'Kronik artık bulunamıyor. Taslağını kopyalayabilir veya vazgeçebilirsin.'}
              </p>
              {latestDraftEntry && latestDraftEntry.revizyon !== null && (
                <button type="button" disabled={busy} onClick={rebaseDraft}>
                  Taslağımı Güncel Revizyona Bağla
                </button>
              )}
            </div>
          )}

          <div className="atlas-chronicle-actions">
            <button type="submit" disabled={busy || draftConflict}>
              {busy ? 'Kaydediliyor...' : 'Kroniği Kaydet'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!window.confirm('Kaydedilmemiş kronik taslağın silinsin mi?')) return
                setDraft(null)
                setMessage('')
              }}
            >
              Vazgeç
            </button>
          </div>
        </form>
      )}

      {status === 'ready' && entries.length === 0 && (
        <p className="atlas-caption">
          {owner
            ? 'Henüz bir kimlik kroniği yazmadın.'
            : 'Henüz paylaşılmış bir kimlik kroniği yok.'}
        </p>
      )}

      {status === 'ready' && (
        <div className="atlas-chronicle-list">
          {entries.map(entry => (
            <article
              key={entry.id}
              className="atlas-chronicle-entry"
            >
              <h4>{entry.baslik}</h4>

              <p className="atlas-caption">
                {entry.olay_tarihi
                  ? `Olay tarihi: ${formatDate(
                      `${entry.olay_tarihi}T12:00:00`
                    )}`
                  : `Kayıt tarihi: ${formatDate(
                      entry.created_at
                    )}`}
              </p>

              <p className="atlas-chronicle-narrative">
                {entry.anlati}
              </p>

              {owner && entry.revizyon !== null && (
                <>
                  <p className="atlas-caption">
                    {entry.paylasiliyor
                      ? 'Paylaşılıyor'
                      : 'Gizli — Yalnızca sen görebilirsin'}
                  </p>

                  <div className="atlas-chronicle-actions">
                    <button
                      type="button"
                      disabled={busy || draft !== null}
                      onClick={() => edit(entry)}
                    >
                      Düzenle
                    </button>

                    <button
                      type="button"
                      disabled={busy || draft !== null}
                      onClick={() => void remove(entry)}
                    >
                      Sil
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
