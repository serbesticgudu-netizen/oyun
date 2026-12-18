
import RitualExperience from './RitualExperience'

export const metadata = {
  title: 'Varoluşun Yedi Eşiği | THEIA',
  description:
    'THEIA dünyasında kendine doğru bir yolculuk.',
}

export default async function RitualPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return <RitualExperience id={id} />
}
