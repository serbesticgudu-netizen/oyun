import IdentityAtlas from './IdentityAtlas'
import { kullaniciIdDeseni } from '@/lib/portal-profil'

export default async function PersonaAtlasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <IdentityAtlas key={id} id={kullaniciIdDeseni.test(id) ? id : null} />
}
