import Portal from '../Portal'

export default async function ProfilePortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ profil?: string | string[] }>
}) {
  const [{ id }, { profil }] = await Promise.all([params, searchParams])
  const profilId = typeof profil === 'string' ? profil : undefined
  return <Portal key={JSON.stringify([id, profilId])} profilAdi={id} profilId={profilId} />
}
