'use client'

import { useEffect, useState } from 'react'
import type { RitualDraft } from '@/lib/identity/ritual/types'
import { ritualSealingContent } from '@/lib/identity/ritual/content'
import { approveRitualSection } from '@/lib/identity/ritual/reflection'
import { compareRitualIdentity, type AtlasIdentitySnapshot } from '@/lib/identity/ritual/comparison'
import { readAtlasIdentitySnapshot, type SnapshotResult } from '@/lib/identity/ritual/snapshot'

type Props = {
  draft: RitualDraft
  accountId: string
  busy: boolean
  onChange: (updater: (current: RitualDraft) => RitualDraft) => void
  onSave: (snapshot: AtlasIdentitySnapshot) => Promise<void>
  onRebase: (snapshot: AtlasIdentitySnapshot) => void
}

export default function RitualSealing({ draft, accountId, busy, onChange, onSave, onRebase }: Props) {
  const [result, setResult] = useState<SnapshotResult | null>(null)
  const [request, setRequest] = useState(0)
  const [loading, setLoading] = useState(true)
  const personaId = draft.personaId

  useEffect(() => {
    let active = true
    void readAtlasIdentitySnapshot(personaId, accountId).then(value => {
      if (active) { setResult(value); setLoading(false) }
    })
    return () => { active = false }
  }, [personaId, accountId, request])

  function refresh() {
    if (busy || loading) return
    onChange(current => ({ ...current, approval: { archetypes: false, elements: false, compass: false, seal: false } }))
    setLoading(true)
    setResult(null)
    setRequest(value => value + 1)
  }

  if (!draft.identity || !draft.reflection) return <p role="alert">Önce Ayna’yı tamamla.</p>
  const snapshot = result?.status === 'ready' ? result.snapshot : null
  const comparison = snapshot ? compareRitualIdentity(snapshot, draft) : null
  const count = comparison?.sections.filter(section => section.approved).length ?? 0

  return (
    <div className="ritual-sealing" aria-busy={busy || loading}>
      <header className="ritual-sealing-intro">
        <span className="ritual-sealing-symbol" aria-hidden="true">◎</span>
        <p className="ritual-eyebrow">SON EŞİK</p>
        <h2>{ritualSealingContent.title}</h2>
        <p>{ritualSealingContent.description}</p>
      </header>
      <aside className="ritual-privacy-note">
        <h3>Kimliğin sana aittir.</h3>
        <p>Ham seçimlerin ve rezonans puanların sunucuya gönderilmez. Yalnızca onayladığın bileşenler aktarılır.</p>
        <p>Değişen arketip rollerinin paylaşımı kapanır. Unsurlar veya pusula değişirse ilgili bölümün tamamı gizlenir.</p>
      </aside>
      {loading && <p role="status">Güncel Atlas okunuyor…</p>}
      {result && result.status !== 'ready' && <p role="alert" className="ritual-error">{result.message}</p>}
      <button type="button" className="ritual-button" disabled={busy || loading} onClick={refresh}>Güncel Atlası yeniden oku</button>
      {comparison && snapshot && <>
        <div className="ritual-sealing-overview">
          <div><span className="ritual-caption">Atlas revizyonu</span><strong>{comparison.revision}</strong></div>
          <div><span className="ritual-caption">Benimsediğin bileşenler</span><strong>{count} / 3</strong></div>
          <div><span className="ritual-caption">Onaylanan değişiklikler</span><strong>{comparison.approvedChanges}</strong></div>
        </div>
        {comparison.stale && <aside className="ritual-privacy-note" role="alert">
          <h3>Atlasın değişmiş.</h3>
          <p>Aşağıdaki güncel farkları incele. Yeni revizyonu kabul ettiğinde önceki aktarım onayların sıfırlanacak; ritüel seçimlerin korunacak.</p>
        </aside>}
        {comparison.sections.map(section => <section key={section.id} className="ritual-approval-card" data-approved={section.approved}>
          <header className="ritual-approval-heading"><h3>{section.title}</h3><span className="ritual-approval-status">{section.approved ? 'Benimsendi' : 'Onay bekliyor'}</span></header>
          <div className="ritual-approval-content">
            <dl className="ritual-identity-summary">
              {section.rows.map(row => <div key={row.id}>
                <dt>{row.label}</dt>
                <dd className="ritual-comparison-values" data-change={row.change}>
                  <div className="ritual-comparison-before">
                    <span className="ritual-caption">Mevcut</span>
                    <span>{row.before}</span>
                  </div>
                  <span className="ritual-comparison-arrow" aria-hidden="true">→</span>
                  <div className="ritual-comparison-after">
                    <span className="ritual-caption">Ritüel önerisi</span>
                    <span>{row.after}</span>
                  </div>
                  {(row.change === 'removed' || row.change === 'unchanged' || row.becomesPrivate) && (
                    <div className="ritual-comparison-notes">
                      {row.change === 'removed' && <strong>Kaldırılacak</strong>}
                      {row.change === 'unchanged' && <small>Değişmedi</small>}
                      {row.becomesPrivate && <small>Paylaşım kapanacak</small>}
                    </div>
                  )}
                </dd>
              </div>)}
            </dl>
          </div>
          <label className="ritual-approval-control">
            <input type="checkbox" checked={section.approved} disabled={busy || loading || comparison.stale} onChange={event => { const checked = event.target.checked; onChange(current => approveRitualSection(current, section.id, checked)) }} />
            <span>Bu bileşeni, gösterilen tüm değişiklikler ve kaldırmalar dahil, Atlasıma aktarmayı seçiyorum.</span>
          </label>
          <p className="ritual-caption">{section.approved ? 'Aktarım için seçildi.' : 'Mevcut değerler korunacak.'}</p>
        </section>)}
        {comparison.stale && <button type="button" className="ritual-button" disabled={busy || loading} onClick={() => onRebase(snapshot)}>Güncel revizyonu kabul et ve yeniden onayla</button>}
        <section className="ritual-approval-card ritual-seal-preserved"><h3>Persona Mührü</h3><p>Mevcut mühür ve paylaşım izni korunacak.</p></section>
        <section className="ritual-final-review">
          <h3>{count}/3 bileşen benimsendi</h3>
          <p>{comparison.approvedChanges} değişiklik · {comparison.approvedRemovals} kaldırma</p>
          <button type="button" className="ritual-button primary" disabled={busy || loading || comparison.stale || count === 0} onClick={() => void onSave(snapshot).then(() => { setResult(null); setLoading(true); setRequest(value => value + 1) })}>{busy ? 'Atlas kaydediliyor…' : 'Kimliğimi Mühürle'}</button>
          <p className="ritual-caption">Hiçbir bileşeni benimsemek zorunda değilsin.</p>
        </section>
      </>}
    </div>
  )
}
